import { describe, expect, it } from 'vitest';
import { buildProvisionalSnapshot } from '../server/services/orderBillingLifecycleService';
import {
  recordVerifiedOrderPayment,
  PaymentIntegrityError,
} from '../server/services/paymentIntegrityService';

describe('Phase 2.2 — Finance & Accounts Integrity', () => {
  it('buildProvisionalSnapshot does not double-count material/stitching charges already included in subtotal', () => {
    const snap = buildProvisionalSnapshot({
      subtotal: 2500, // already includes 1500 stitching + 1000 shop material
      stitchingCharges: 1500,
      materialCharges: 1000,
      designCharges: 0,
      otherCharges: 0,
      prioritySurcharge: 200,
      discount: 100,
      grandTotal: 2912, // 2600 taxable + 312 GST (12%)
      advanceAmount: 1000,
      prioritySnapshotJson: { gstPercent: 12, gstAmount: 312 },
      items: [{ itemName: 'Bridal Blouse', category: 'Blouse', quantity: 1, rate: 1500, amount: 1500 }],
    });

    expect(snap.subtotal).toBe(2500);
    expect(snap.materialCharges).toBe(1000);
    expect(snap.taxAmount).toBe(312);
    expect(snap.estimatedTotal).toBe(2912);
    expect(snap.estimatedBalance).toBe(1912);
  });

  it('rejects REFUND and allowOverpayment from FRONT_DESK and DISPATCH roles with 403 FINANCE_ROLE_REQUIRED', async () => {
    await expect(
      recordVerifiedOrderPayment({
        orderId: 'ORD-TEST-001',
        amount: 500,
        paymentType: 'REFUND',
        paymentMethod: 'CASH',
        user: {
          userId: 'U-FD-1',
          username: 'frontdesk',
          fullName: 'Front Desk',
          role: 'FRONT_DESK',
          branchIds: ['BR-001'],
          tokenVersion: 1,
        },
      })
    ).rejects.toMatchObject({
      status: 403,
      code: 'FINANCE_ROLE_REQUIRED',
    } as Partial<PaymentIntegrityError>);

    await expect(
      recordVerifiedOrderPayment({
        orderId: 'ORD-TEST-001',
        amount: 500,
        paymentType: 'FINAL',
        paymentMethod: 'UPI',
        allowOverpayment: true,
        user: {
          userId: 'U-DISP-1',
          username: 'dispatch',
          fullName: 'Dispatch',
          role: 'DISPATCH',
          branchIds: ['BR-001'],
          tokenVersion: 1,
        },
      })
    ).rejects.toMatchObject({
      status: 403,
      code: 'FINANCE_ROLE_REQUIRED',
    } as Partial<PaymentIntegrityError>);
  });
});
