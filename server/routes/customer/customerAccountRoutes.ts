import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../../prisma';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth';
import { validateStrongPassword } from '../../services/emailOtpService';
import {
  noCache,
  issueCustomerPersistentCookie,
  sanitizeCustomer,
  createRequireCustomerSession,
} from './shared';
import { revokeAllActorSessions } from '../../services/authSessionService';

export function registerCustomerAccountRoutes(router: Router, isDbConnected: () => boolean): void {
  const requireCustomerSession = createRequireCustomerSession(isDbConnected);
  const serializeAddress = (a: any) => ({ ...a, id: String(a.id) });

  router.get('/customer/profile', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const customer = await prisma.commerceCustomer.findUnique({
      where: { customerId: cid },
      include: { addresses: { orderBy: [{ isDefault: 'desc' }, { id: 'desc' }] } },
    });
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    return res.json({
      ok: true,
      customer: sanitizeCustomer(customer),
      addresses: customer.addresses.map(serializeAddress),
    });
  });

  router.put('/customer/profile', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const customerName = String(req.body?.customerName || '').trim();
    if (!customerName) return res.status(400).json({ error: 'Customer name is required.' });
    const updated = await prisma.commerceCustomer.update({
      where: { customerId: cid },
      data: { customerName },
    });
    return res.json({ ok: true, customer: sanitizeCustomer(updated) });
  });

  router.post('/customer/change-password', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const confirmPassword = String(req.body?.confirmPassword || newPassword);
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New passwords do not match.' });
    }
    const pwCheck = validateStrongPassword(newPassword);
    if (!pwCheck.valid) {
      return res.status(400).json({ error: pwCheck.errors[0] || 'Password does not meet complexity requirements.' });
    }

    const customer = await prisma.commerceCustomer.findUnique({ where: { customerId: cid } });
    if (!customer || !customer.passwordHash || !(await bcrypt.compare(currentPassword, customer.passwordHash))) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const updated = await prisma.commerceCustomer.update({
      where: { customerId: cid },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });
    await revokeAllActorSessions('CUSTOMER', cid, 'PASSWORD_CHANGED');
    await issueCustomerPersistentCookie(req, res, updated, true);
    return res.json({ ok: true, message: 'Password updated successfully. Other devices have been signed out.' });
  });

  router.get('/customer/orders', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const orders = await prisma.commerceOrder.findMany({
      where: { customerId: cid },
      include: { items: true, payments: true },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({
      ok: true,
      orders: orders.map((o) => ({
        orderId: o.orderId,
        orderNumber: o.orderNumber,
        status: o.status,
        paymentStatus: o.paymentStatus,
        productionStatus: o.productionStatus,
        totalAmount: Number(o.totalAmount || 0),
        advanceAmount: Number(o.advanceAmount || 0),
        balanceAmount: Number(o.balanceAmount || 0),
        deliveryAddress: o.specialInstructions || '',
        createdAt: o.createdAt,
        items: o.items.map((it) => ({
          id: String(it.id),
          productId: it.productId,
          garmentName: it.garmentName,
          category: it.category,
          quantity: it.quantity,
          unitPrice: Number(it.unitPrice || 0),
          lineTotal: Number(it.lineTotal || 0),
        })),
        payments: o.payments.map((p) => ({
          paymentId: p.paymentId,
          amount: Number(p.amount || 0),
          method: p.method,
          status: p.status,
          paidAt: p.paidAt,
        })),
      })),
    });
  });

  router.get('/customer/addresses', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const addresses = await prisma.commerceCustomerAddress.findMany({
      where: { customerId: cid },
      orderBy: [{ isDefault: 'desc' }, { id: 'desc' }],
    });
    return res.json({ ok: true, addresses: addresses.map(serializeAddress) });
  });

  router.post('/customer/addresses', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const pinCode = String(req.body?.pinCode || '').trim();
    if (!/^\d{6}$/.test(pinCode)) return res.status(400).json({ error: 'Valid 6-digit PIN code is required.' });
    const isDefault = Boolean(req.body?.isDefault);
    if (isDefault) {
      await prisma.commerceCustomerAddress.updateMany({ where: { customerId: cid }, data: { isDefault: false } });
    }
    const composedLine1 =
      String(req.body?.addressLine1 || '').trim() ||
      [req.body?.doorNo, req.body?.street, req.body?.areaLocation, req.body?.district, req.body?.landmark]
        .map((v) => String(v || '').trim())
        .filter(Boolean)
        .join(', ');
    const created = await prisma.commerceCustomerAddress.create({
      data: {
        customerId: cid,
        label: String(req.body?.label || 'HOME').slice(0, 32),
        recipient: String(req.body?.recipient || req.user?.fullName || '').slice(0, 160),
        phone: String(req.body?.phone || '').slice(0, 32),
        addressLine1: composedLine1.slice(0, 255),
        city: String(req.body?.city || '').slice(0, 80),
        state: String(req.body?.state || '').slice(0, 80),
        pinCode,
        isDefault,
      },
    });
    return res.status(201).json({ ok: true, address: serializeAddress(created) });
  });

  router.put('/customer/addresses/:id', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const id = BigInt(String(req.params.id));
    const existing = await prisma.commerceCustomerAddress.findUnique({ where: { id } });
    if (!existing || existing.customerId !== cid) return res.status(404).json({ error: 'Address not found' });
    if (req.body?.isDefault === true) {
      await prisma.commerceCustomerAddress.updateMany({ where: { customerId: cid }, data: { isDefault: false } });
    }
    const composedLine1 =
      req.body?.addressLine1 !== undefined
        ? String(req.body.addressLine1).trim()
        : req.body?.doorNo !== undefined || req.body?.street !== undefined || req.body?.areaLocation !== undefined
        ? [req.body?.doorNo, req.body?.street, req.body?.areaLocation, req.body?.district, req.body?.landmark]
            .map((v) => String(v || '').trim())
            .filter(Boolean)
            .join(', ')
        : undefined;
    const updated = await prisma.commerceCustomerAddress.update({
      where: { id },
      data: {
        ...(req.body?.label !== undefined && { label: String(req.body.label).slice(0, 32) }),
        ...(req.body?.recipient !== undefined && { recipient: String(req.body.recipient).slice(0, 160) }),
        ...(req.body?.phone !== undefined && { phone: String(req.body.phone).slice(0, 32) }),
        ...(composedLine1 !== undefined && { addressLine1: composedLine1.slice(0, 255) }),
        ...(req.body?.city !== undefined && { city: String(req.body.city).slice(0, 80) }),
        ...(req.body?.state !== undefined && { state: String(req.body.state).slice(0, 80) }),
        ...(req.body?.pinCode !== undefined && { pinCode: String(req.body.pinCode).slice(0, 16) }),
        ...(req.body?.isDefault !== undefined && { isDefault: Boolean(req.body.isDefault) }),
      },
    });
    return res.json({ ok: true, address: serializeAddress(updated) });
  });

  router.delete('/customer/addresses/:id', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const id = BigInt(String(req.params.id));
    const existing = await prisma.commerceCustomerAddress.findUnique({ where: { id } });
    if (!existing || existing.customerId !== cid) return res.status(404).json({ error: 'Address not found' });
    await prisma.commerceCustomerAddress.delete({ where: { id } });
    return res.json({ ok: true });
  });
}
