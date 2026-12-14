import crypto from 'crypto';
import { getPrisma } from '../prisma';
import { ORDER_INCLUDE, toOrderDTO } from '../repositories/orderRepository';
import { canAccessBranch, AuthPayload } from '../middleware/auth';
import { notifyPaymentReceipt } from './whatsapp/whatsappOutboxService';

export class PaymentIntegrityError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = 'PAYMENT_VALIDATION_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export interface RecordPaymentInput {
  orderId: string;
  amount: number;
  paymentType?: string;
  paymentMethod?: string;
  provider?: string;
  transactionReference?: string;
  idempotencyKey?: string;
  notes?: string;
  allowOverpayment?: boolean;
  overpaymentReason?: string;
  user: AuthPayload;
}

export interface RecordPaymentResult {
  payment: Record<string, any>;
  totalPaid: number;
  balance: number;
  paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
  order: Record<string, any>;
  duplicatePrevented: boolean;
}

/**
 * Authoritative transactional payment recording with FOR UPDATE row lock,
 * Idempotency-Key deduplication, duplicate reference guard, and remaining-balance enforcement.
 */
export async function recordVerifiedOrderPayment(
  input: RecordPaymentInput
): Promise<RecordPaymentResult> {
  const prisma = getPrisma();
  const orderId = String(input.orderId || '').trim();
  const numericAmount = Number(input.amount);
  const rawType = String(input.paymentType || 'PARTIAL').trim().toUpperCase();
  const allowedTypes = new Set(['ADVANCE', 'PARTIAL', 'FINAL', 'INSTALLMENT', 'REFUND', 'ADJUSTMENT']);
  const paymentType = allowedTypes.has(rawType) ? rawType : 'PARTIAL';

  if (!orderId || !Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new PaymentIntegrityError(400, 'Valid orderId and positive payment amount are required.');
  }

  const paymentMethod = String(input.paymentMethod || 'CASH').trim().toUpperCase();
  const allowedMethods = new Set(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'RAZORPAY', 'OTHER']);
  if (!allowedMethods.has(paymentMethod)) {
    throw new PaymentIntegrityError(400, `Unsupported payment method "${paymentMethod}".`);
  }

  const cleanRef = String(input.transactionReference || '').trim();
  const payProvider = String(input.provider || 'MANUAL').trim().toUpperCase() || 'MANUAL';
  const idempotencyKey = String(input.idempotencyKey || '').trim() || undefined;
  const notes = String(input.notes || '').trim();
  const allowOverpayment = Boolean(input.allowOverpayment);
  const overpaymentReason = String(input.overpaymentReason || '').trim();

  const PRIVILEGED_FINANCE_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'BRANCH_MANAGER', 'ACCOUNTS']);
  if ((paymentType === 'REFUND' || allowOverpayment) && !PRIVILEGED_FINANCE_ROLES.has(input.user.role)) {
    throw new PaymentIntegrityError(
      403,
      `Forbidden: Only Accounts, Branch Manager, Owner, or Super Admin may record ${paymentType === 'REFUND' ? 'refunds' : 'overpayments'}.`,
      'FINANCE_ROLE_REQUIRED'
    );
  }

  if (idempotencyKey) {
    const existingByIdem = await prisma.payment.findUnique({ where: { idempotencyKey } });
    if (existingByIdem) {
      const existingOrder = await prisma.order.findUnique({ where: { id: existingByIdem.orderId }, include: ORDER_INCLUDE });
      if (existingOrder && !canAccessBranch(input.user, existingOrder.branchId || 'BR-001')) {
        throw new PaymentIntegrityError(403, 'Forbidden: Branch access denied.', 'BRANCH_FORBIDDEN');
      }
      return {
        payment: { ...existingByIdem, amount: Number(existingByIdem.amount) },
        totalPaid: Number(existingOrder?.amountPaid || 0),
        balance: Math.max(0, Number(existingOrder?.balanceAmount || 0)),
        paymentStatus: (existingOrder?.paymentStatus as any) || 'PARTIAL',
        order: existingOrder ? toOrderDTO(existingOrder) : {},
        duplicatePrevented: true,
      };
    }
  }

  if (cleanRef) {
    const dupRef = await prisma.payment.findFirst({
      where: { provider: payProvider, transactionReference: cleanRef },
    });
    if (dupRef) {
      throw new PaymentIntegrityError(
        409,
        `Duplicate transaction reference "${cleanRef}" for provider ${payProvider}.`,
        'DUPLICATE_REFERENCE'
      );
    }
  }

  try {
    const txResult = await prisma.$transaction(async (tx) => {
      // Lock the target order row so concurrent payment requests serialize cleanly
      const lockedRows = await tx.$queryRaw<
        Array<{
          id: string;
          branch_id: string;
          customer_id: string | null;
          grand_total: any;
          amount_paid: any;
          balance_amount: any;
          payment_status: string;
        }>
      >`
        SELECT id, branch_id, customer_id, grand_total, amount_paid, balance_amount, payment_status
        FROM orders
        WHERE id = ${orderId}
        FOR UPDATE
      `;
      const locked = lockedRows[0];
      if (!locked) {
        throw new PaymentIntegrityError(404, 'Order not found.', 'ORDER_NOT_FOUND');
      }
      if (!canAccessBranch(input.user, locked.branch_id || 'BR-001')) {
        throw new PaymentIntegrityError(403, 'Forbidden: Branch access denied for payment collection.', 'BRANCH_FORBIDDEN');
      }

      if (idempotencyKey) {
        const insideTxIdem = await tx.payment.findUnique({ where: { idempotencyKey } });
        if (insideTxIdem) {
          const refreshed = await tx.order.findUnique({ where: { id: locked.id }, include: ORDER_INCLUDE });
          return {
            payment: { ...insideTxIdem, amount: Number(insideTxIdem.amount) },
            totalPaid: Number(refreshed?.amountPaid || 0),
            balance: Math.max(0, Number(refreshed?.balanceAmount || 0)),
            paymentStatus: (refreshed?.paymentStatus as any) || 'PARTIAL',
            order: refreshed ? toOrderDTO(refreshed) : {},
            duplicatePrevented: true,
          };
        }
      }

      const existingPayments = await tx.payment.findMany({
        where: { orderId: locked.id },
        select: { amount: true, paymentType: true, paymentStatus: true },
      });

      const verifiedSumBefore = existingPayments.reduce((sum, p) => {
        if (p.paymentStatus === 'VERIFIED') return sum + Number(p.amount || 0);
        if (p.paymentStatus === 'REFUNDED' || p.paymentType === 'REFUND') return sum - Number(p.amount || 0);
        return sum;
      }, 0);

      const grandTotal = round2(Number(locked.grand_total || 0));
      const paidBefore = round2(Math.max(verifiedSumBefore, Number(locked.amount_paid || 0)));
      const remainingBalance = Math.max(0, round2(grandTotal - paidBefore));
      const roundedAmount = round2(numericAmount);

      if (paymentType === 'REFUND') {
        if (roundedAmount > paidBefore + 0.01) {
          throw new PaymentIntegrityError(
            400,
            `Refund amount ₹${roundedAmount.toLocaleString('en-IN')} exceeds paid amount ₹${paidBefore.toLocaleString('en-IN')}.`,
            'REFUND_EXCEEDS_PAID'
          );
        }
      } else if (paymentType !== 'ADJUSTMENT') {
        if (remainingBalance <= 0.009) {
          if (!allowOverpayment) {
            throw new PaymentIntegrityError(
              409,
              `Order #${locked.id} is already fully paid (remaining balance is ₹0).`,
              'ORDER_ALREADY_PAID'
            );
          }
          if (!overpaymentReason) {
            throw new PaymentIntegrityError(
              400,
              'Recording an authorised credit/overpayment requires an explicit reason.',
              'OVERPAYMENT_REASON_REQUIRED'
            );
          }
        } else if (roundedAmount > remainingBalance + 0.01) {
          if (!allowOverpayment) {
            throw new PaymentIntegrityError(
              400,
              `Payment amount ₹${roundedAmount.toLocaleString('en-IN')} exceeds remaining balance ₹${remainingBalance.toLocaleString('en-IN')}.`,
              'AMOUNT_EXCEEDS_BALANCE'
            );
          }
          if (!overpaymentReason) {
            throw new PaymentIntegrityError(
              400,
              'Recording an authorised credit/overpayment requires an explicit reason.',
              'OVERPAYMENT_REASON_REQUIRED'
            );
          }
        }
      }

      const paymentStatusRow = paymentType === 'REFUND' ? 'REFUNDED' : 'VERIFIED';
      const signedDelta = paymentType === 'REFUND' ? -roundedAmount : roundedAmount;
      const newTotalPaid = Math.max(0, round2(paidBefore + signedDelta));
      const newBalance = Math.max(0, round2(grandTotal - newTotalPaid));
      const newOrderPayStatus: 'PAID' | 'PARTIAL' | 'UNPAID' =
        newBalance <= 0 && grandTotal > 0 ? 'PAID' : newTotalPaid > 0 ? 'PARTIAL' : 'UNPAID';

      const payment = await tx.payment.create({
        data: {
          paymentId: `PAY-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          orderId: locked.id,
          customerId: locked.customer_id || null,
          amount: roundedAmount,
          paymentType,
          paymentMethod,
          provider: payProvider,
          transactionReference: cleanRef || null,
          idempotencyKey: idempotencyKey || null,
          paymentStatus: paymentStatusRow,
          receivedBy: input.user.fullName || input.user.username || 'STAFF',
          branchId: locked.branch_id || 'BR-001',
          notes: allowOverpayment && overpaymentReason
            ? `${notes ? `${notes} | ` : ''}Authorised Overpayment: ${overpaymentReason}`
            : notes,
        },
      });

      const updatedOrder = await tx.order.update({
        where: { id: locked.id },
        data: {
          amountPaid: newTotalPaid,
          balanceAmount: newBalance,
          paymentMethod,
          paymentStatus: newOrderPayStatus,
        },
        include: ORDER_INCLUDE,
      });

      const actorExists = input.user.userId
        ? await tx.staffUser.findUnique({ where: { userId: input.user.userId }, select: { userId: true } })
        : null;

      await tx.activityLog.create({
        data: {
          actorId: actorExists ? actorExists.userId : null,
          actorName: input.user.fullName || input.user.username || 'STAFF',
          actorRole: input.user.role || 'STAFF',
          branchId: locked.branch_id || 'BR-001',
          entityType: 'PAYMENT',
          entityId: locked.id,
          action: paymentType === 'REFUND' ? 'PAYMENT_REFUNDED' : 'PAYMENT_COLLECTED',
          detailsJson: {
            paymentId: payment.paymentId,
            amount: roundedAmount,
            paymentType,
            paymentMethod,
            transactionReference: cleanRef || null,
            idempotencyKey: idempotencyKey || null,
            allowOverpayment,
            overpaymentReason: overpaymentReason || null,
            previousPaid: paidBefore,
            newPaid: newTotalPaid,
            newBalance,
            newPaymentStatus: newOrderPayStatus,
          },
        },
      });

      return {
        payment: { ...payment, amount: Number(payment.amount) },
        totalPaid: newTotalPaid,
        balance: newBalance,
        paymentStatus: newOrderPayStatus,
        order: toOrderDTO(updatedOrder),
        duplicatePrevented: false,
      };
    });

    if (
      !txResult.duplicatePrevented &&
      txResult.payment.paymentStatus === 'VERIFIED' &&
      txResult.payment.paymentType !== 'REFUND'
    ) {
      const custPhone = String((txResult.order as any)?.customer?.primaryPhone || '');
      const custName = String((txResult.order as any)?.customer?.customerName || 'Valued Guest');
      const custId = String((txResult.order as any)?.customer?.customerId || '');
      const custBillNo = String((txResult.order as any)?.customer?.billNumber || txResult.payment.orderId);
      void notifyPaymentReceipt({
        orderId: txResult.payment.orderId,
        orderNumber: custBillNo,
        paymentId: txResult.payment.paymentId,
        paymentStatus: txResult.payment.paymentStatus,
        paymentType: txResult.payment.paymentType,
        customerId: custId,
        customerName: custName,
        customerPhone: custPhone,
        amountPaid: txResult.payment.amount,
        paymentMethod: txResult.payment.paymentMethod,
        totalPaid: txResult.totalPaid,
        balanceDue: txResult.balance,
      }).catch(() => {});
    }

    return txResult;
  } catch (err: any) {
    if (err instanceof PaymentIntegrityError) throw err;
    // Handle concurrent unique constraint collision on idempotencyKey cleanly
    if (err?.code === 'P2002' && idempotencyKey) {
      const existingByIdem = await prisma.payment.findUnique({ where: { idempotencyKey } });
      if (existingByIdem) {
        const existingOrder = await prisma.order.findUnique({ where: { id: existingByIdem.orderId }, include: ORDER_INCLUDE });
        return {
          payment: { ...existingByIdem, amount: Number(existingByIdem.amount) },
          totalPaid: Number(existingOrder?.amountPaid || 0),
          balance: Math.max(0, Number(existingOrder?.balanceAmount || 0)),
          paymentStatus: (existingOrder?.paymentStatus as any) || 'PARTIAL',
          order: existingOrder ? toOrderDTO(existingOrder) : {},
          duplicatePrevented: true,
        };
      }
    }
    throw err;
  }
}
