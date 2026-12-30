import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma, getPrisma } from '../../prisma';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth';
import { validateCustomerPassword } from '../../services/passwordRecoveryService';
import {
  GoogleAuthError,
  ensureCustomerAuthExtTables,
  verifyGoogleIdToken,
  verifyGooglePendingToken,
} from '../../services/googleAuthService';
import {
  SmsOtpError,
  extractLocal10,
  normalizeIndianMobile91,
  sendSmsOtp,
  verifySmsOtp,
} from '../../services/msg91SmsOtpService';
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
    const db = getPrisma();
    const customer = await db.commerceCustomer.findUnique({
      where: { customerId: cid },
      include: { addresses: { orderBy: [{ isDefault: 'desc' }, { id: 'desc' }] } },
    });
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    const defaultAddr = customer.addresses[0];
    return res.json({
      ok: true,
      customer: {
        ...sanitizeCustomer(customer),
        fullAddress: defaultAddr?.addressLine1 || '',
        pinCode: defaultAddr?.pinCode || '',
      },
      addresses: customer.addresses.map(serializeAddress),
    });
  });

  router.put('/customer/profile', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const customerName = String(req.body?.customerName || '').trim();
    if (!customerName) return res.status(400).json({ error: 'Customer name is required.' });

    const hasAddressField = req.body?.fullAddress !== undefined || req.body?.pinCode !== undefined;
    const fullAddress = String(req.body?.fullAddress || '').trim().slice(0, 255);
    const pinCode = String(req.body?.pinCode || '').replace(/\D/g, '').slice(0, 6);
    if (req.body?.pinCode !== undefined && !/^\d{6}$/.test(pinCode)) {
      return res.status(400).json({ error: 'PIN Code must be a valid 6-digit number.' });
    }

    const db = getPrisma();
    const updated = await db.commerceCustomer.update({
      where: { customerId: cid },
      data: { customerName },
    });

    if (hasAddressField) {
      const existingDefault = await db.commerceCustomerAddress.findFirst({
        where: { customerId: cid },
        orderBy: [{ isDefault: 'desc' }, { id: 'desc' }],
      });
      if (existingDefault) {
        await db.commerceCustomerAddress.update({
          where: { id: existingDefault.id },
          data: {
            recipient: customerName.slice(0, 160),
            ...(req.body?.fullAddress !== undefined && { addressLine1: fullAddress }),
            ...(req.body?.pinCode !== undefined && { pinCode }),
          },
        });
      } else {
        await db.commerceCustomerAddress.create({
          data: {
            customerId: cid,
            label: 'HOME',
            recipient: customerName.slice(0, 160),
            phone: updated.primaryPhone,
            addressLine1: fullAddress,
            pinCode,
            isDefault: true,
          },
        });
      }
    }

    return res.json({
      ok: true,
      customer: {
        ...sanitizeCustomer(updated),
        ...(req.body?.fullAddress !== undefined ? { fullAddress } : {}),
        ...(req.body?.pinCode !== undefined ? { pinCode } : {}),
      },
    });
  });

  router.post('/customer/change-password', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const confirmPassword =
      req.body?.confirmPassword !== undefined ? String(req.body.confirmPassword) : newPassword;
    const db = getPrisma();

    const customer = await db.commerceCustomer.findUnique({ where: { customerId: cid } });
    if (!customer) return res.status(404).json({ error: 'Customer not found.' });
    if (!customer.passwordHash) {
      return res.status(400).json({
        error: 'This account does not have a password yet. Use Set Password instead.',
        code: 'NO_PASSWORD_SET',
      });
    }
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }
    const pwCheck = validateCustomerPassword(newPassword, confirmPassword);
    if (!pwCheck.valid) {
      return res.status(400).json({ error: pwCheck.errors[0] || 'Password does not meet complexity requirements.' });
    }
    if (!(await bcrypt.compare(currentPassword, customer.passwordHash))) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const updated = await db.commerceCustomer.update({
      where: { customerId: cid },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });
    await db.commerceCustomerHistory.create({
      data: { customerId: cid, eventType: 'PASSWORD_CHANGED', note: 'Customer updated account password' },
    }).catch(() => {});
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

  // ── CHANGE MOBILE NUMBER (LOGGED-IN CUSTOMER + MSG91 SMS OTP) ──────────────

  router.post('/customer/change-mobile/send-otp', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const cid = req.user?.customerId;
      if (!cid) return res.status(403).json({ error: 'Customer session required' });

      const norm = normalizeIndianMobile91(String(req.body?.newMobile || ''));
      if (!norm) {
        return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      }
      const local10 = extractLocal10(norm);
      const db = getPrisma();

      const existing = await db.commerceCustomer.findUnique({ where: { primaryPhone: local10 } });
      if (existing && existing.customerId !== cid) {
        return res.status(409).json({
          error: 'This mobile number is already assigned to another customer account.',
        });
      }

      const sent = await sendSmsOtp({
        phone: norm,
        purpose: 'CHANGE_MOBILE',
        actorCustomerId: cid,
      });
      return res.json({ ok: true, ...sent });
    } catch (err: any) {
      if (err instanceof SmsOtpError) {
        return res.status(err.status).json({
          ok: false,
          error: err.message,
          code: err.code,
          ...(err.retryAfterSeconds ? { retryAfterSeconds: err.retryAfterSeconds } : {}),
        });
      }
      return res.status(500).json({ error: 'Failed to send verification OTP.' });
    }
  });

  router.post('/customer/change-mobile/verify-otp', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const cid = req.user?.customerId;
      if (!cid) return res.status(403).json({ error: 'Customer session required' });

      const requestToken = String(req.body?.requestToken || '').trim();
      const otp = String(req.body?.otp || '').trim();
      if (!requestToken || !otp) {
        return res.status(400).json({ error: 'requestToken and OTP are required.' });
      }

      const verified = await verifySmsOtp({
        requestToken,
        otp,
        phone: req.body?.newMobile,
        expectedPurpose: 'CHANGE_MOBILE',
        expectedActorCustomerId: cid,
      });
      const local10 = extractLocal10(verified.normalizedPhone);
      const db = getPrisma();

      const updated = await db.$transaction(async (tx) => {
        const conflict = await tx.commerceCustomer.findUnique({ where: { primaryPhone: local10 } });
        if (conflict && conflict.customerId !== cid) {
          throw new SmsOtpError(409, 'MOBILE_IN_USE', 'This mobile number is already assigned to another account.');
        }

        const current = await tx.commerceCustomer.findUnique({ where: { customerId: cid } });
        if (!current) throw new SmsOtpError(404, 'CUSTOMER_NOT_FOUND', 'Customer account not found.');

        const prevPhone = current.primaryPhone;
        const nextCustomer = await tx.commerceCustomer.update({
          where: { customerId: cid },
          data: { primaryPhone: local10 },
        });

        const existingPhone = await tx.commerceCustomerPhone.findFirst({
          where: { customerId: cid, phone: local10 },
        });
        if (existingPhone) {
          await tx.commerceCustomerPhone.update({
            where: { id: existingPhone.id },
            data: { label: 'PRIMARY' },
          });
        } else {
          await tx.commerceCustomerPhone.create({
            data: { customerId: cid, phone: local10, label: 'PRIMARY' },
          });
        }

        await tx.commerceCustomerHistory.create({
          data: {
            customerId: cid,
            eventType: 'MOBILE_NUMBER_CHANGED',
            note: `Primary mobile changed from ${prevPhone} to ${local10} via MSG91 SMS OTP`,
          },
        });

        return nextCustomer;
      });

      return res.json({
        ok: true,
        customer: sanitizeCustomer(updated),
        message: 'Mobile number updated and verified successfully.',
      });
    } catch (err: any) {
      if (err instanceof SmsOtpError) {
        return res.status(err.status).json({ ok: false, error: err.message, code: err.code });
      }
      return res.status(500).json({ error: 'Failed to update mobile number.' });
    }
  });

  // ── ACCOUNT METHODS, GOOGLE LINKING & SET PASSWORD ───────────────────────

  router.get('/auth/account-methods', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });

    await ensureCustomerAuthExtTables();
    const db = getPrisma();
    const customer = await db.commerceCustomer.findUnique({
      where: { customerId: cid },
      include: { externalAccounts: true },
    });
    if (!customer) return res.status(404).json({ error: 'Customer not found.' });

    const googleAccount = customer.externalAccounts.find((a) => a.provider === 'GOOGLE');
    return res.json({
      ok: true,
      methods: {
        customerId: customer.customerId,
        hasPassword: Boolean(customer.passwordHash),
        email: customer.email || null,
        primaryPhone: customer.primaryPhone,
        hasVerifiedMobile: /^\d{10}$/.test(String(customer.primaryPhone || '')),
        googleLinked: Boolean(googleAccount),
        googleEmail: googleAccount?.email || null,
        linkedProviders: customer.externalAccounts.map((a) => ({
          provider: a.provider,
          email: a.email,
          linkedAt: a.linkedAt,
        })),
      },
    });
  });

  router.post('/auth/set-password', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });

    const newPassword = String(req.body?.newPassword || '');
    const confirmPassword =
      req.body?.confirmPassword !== undefined ? String(req.body.confirmPassword) : undefined;

    const db = getPrisma();
    const customer = await db.commerceCustomer.findUnique({ where: { customerId: cid } });
    if (!customer || !customer.isActive) return res.status(404).json({ error: 'Customer not found.' });

    if (customer.passwordHash) {
      return res.status(400).json({
        error: 'Password is already set on this account. Use Change Password instead.',
        code: 'PASSWORD_ALREADY_SET',
      });
    }

    const pwCheck = validateCustomerPassword(newPassword, confirmPassword);
    if (!pwCheck.valid) {
      return res.status(400).json({ error: pwCheck.errors.join(' ') });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const updated = await db.commerceCustomer.update({
      where: { customerId: cid },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });
    await db.commerceCustomerHistory.create({
      data: {
        customerId: cid,
        eventType: 'PASSWORD_SET',
        note: 'Initial password set for external-auth customer account',
      },
    }).catch(() => {});

    await revokeAllActorSessions('CUSTOMER', cid, 'PASSWORD_SET');
    await issueCustomerPersistentCookie(req, res, updated, true);
    return res.json({
      ok: true,
      hasPassword: true,
      message: 'Password set successfully. You can now also sign in with email and password.',
    });
  });

  router.post('/auth/google/link', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const cid = req.user?.customerId;
      if (!cid) return res.status(403).json({ error: 'Customer session required' });

      const idToken = String(req.body?.idToken || '').trim();
      const linkToken = String(req.body?.linkToken || '').trim();
      if (!idToken && !linkToken) {
        return res.status(400).json({ error: 'Google idToken or linkToken is required.' });
      }

      const googleProfile = idToken
        ? await verifyGoogleIdToken(idToken)
        : verifyGooglePendingToken(linkToken, 'LINK');

      await ensureCustomerAuthExtTables();
      const db = getPrisma();

      const existingSub = await db.externalAuthAccount.findUnique({
        where: { provider_providerUserId: { provider: 'GOOGLE', providerUserId: googleProfile.sub } },
      });
      if (existingSub) {
        if (existingSub.customerId === cid) {
          return res.json({
            ok: true,
            alreadyLinked: true,
            email: existingSub.email,
            message: 'This Google account is already linked to your profile.',
          });
        }
        return res.status(409).json({
          error: 'This Google account is already linked to another Giriraj City Garments account.',
          code: 'GOOGLE_ACCOUNT_IN_USE',
        });
      }

      const customer = await db.commerceCustomer.findUnique({ where: { customerId: cid } });
      if (!customer || !customer.isActive) return res.status(404).json({ error: 'Customer not found.' });

      await db.externalAuthAccount.create({
        data: {
          customerId: cid,
          provider: 'GOOGLE',
          providerUserId: googleProfile.sub,
          email: googleProfile.email,
          emailVerified: true,
        },
      });

      await db.commerceCustomerHistory.create({
        data: {
          customerId: cid,
          eventType: 'GOOGLE_LINKED',
          note: `Linked Google account (${googleProfile.email}) to customer ${cid}`,
        },
      }).catch(() => {});

      return res.json({
        ok: true,
        linked: true,
        email: googleProfile.email,
        message: 'Google account linked successfully.',
      });
    } catch (err: any) {
      if (err instanceof GoogleAuthError) {
        return res.status(err.status).json({ ok: false, error: err.message, code: err.code });
      }
      return res.status(500).json({ error: 'Failed to link Google account.' });
    }
  });

  // ── DB-BACKED CUSTOMER WISHLIST (commerce_wishlists) ──────────────────────
  router.get('/customer/wishlist', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const items = await prisma.commerceWishlist.findMany({
      where: { customerId: cid },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({
      ok: true,
      productIds: items.map((i) => i.productId),
      items: items.map((i) => ({ id: String(i.id), productId: i.productId, createdAt: i.createdAt })),
    });
  });

  router.post('/customer/wishlist', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const productId = String(req.body?.productId || '').trim().slice(0, 48);
    if (!productId) return res.status(400).json({ error: 'productId is required.' });
    await prisma.commerceWishlist.upsert({
      where: { customerId_productId: { customerId: cid, productId } },
      update: {},
      create: { customerId: cid, productId },
    });
    const all = await prisma.commerceWishlist.findMany({ where: { customerId: cid }, orderBy: { createdAt: 'desc' } });
    return res.status(201).json({ ok: true, productIds: all.map((i) => i.productId) });
  });

  router.delete('/customer/wishlist/:productId', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const productId = String(req.params.productId || '').trim().slice(0, 48);
    await prisma.commerceWishlist.deleteMany({ where: { customerId: cid, productId } });
    const all = await prisma.commerceWishlist.findMany({ where: { customerId: cid }, orderBy: { createdAt: 'desc' } });
    return res.json({ ok: true, productIds: all.map((i) => i.productId) });
  });

  // ── CUSTOMER SELF-SERVICE ORDER CANCELLATION REQUEST ──────────────────────
  router.post('/customer/orders/:orderNumber/cancel', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const orderNumber = String(req.params.orderNumber || '').trim();
    const reason = String(req.body?.reason || 'Cancelled by customer').trim().slice(0, 240);
    const order = await prisma.commerceOrder.findFirst({
      where: { customerId: cid, OR: [{ orderNumber }, { orderId: orderNumber }] },
    });
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const cancellableStatuses = new Set(['NEW', 'CONFIRMED', 'PAYMENT_PENDING']);
    if (!cancellableStatuses.has(String(order.status || '').toUpperCase())) {
      return res.status(409).json({
        error: `Order ${order.orderNumber} cannot be cancelled online because it is already ${order.status}. Please contact store support.`,
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.commerceOrder.update({
        where: { orderId: order.orderId },
        data: { status: 'CANCELLED' },
      });
      await tx.commerceOrderStatusHistory.create({
        data: {
          orderId: order.orderId,
          fromState: order.status,
          toState: 'CANCELLED',
          actor: cid,
          note: `Customer cancellation: ${reason}`,
        },
      });
      await tx.commerceCustomerHistory.create({
        data: {
          customerId: cid,
          eventType: 'ORDER_CANCELLED',
          note: `Customer cancelled order ${order.orderNumber}: ${reason}`,
        },
      }).catch(() => {});
      return ord;
    });

    return res.json({
      ok: true,
      orderId: updated.orderId,
      orderNumber: updated.orderNumber,
      status: updated.status,
      message: `Order ${updated.orderNumber} has been cancelled.`,
    });
  });

  // ── CUSTOMER SELF-SERVICE RETURN / REPLACEMENT REQUEST ────────────────────
  router.post('/customer/orders/:orderNumber/return-request', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const orderNumber = String(req.params.orderNumber || '').trim();
    const reason = String(req.body?.reason || '').trim().slice(0, 300);
    const requestType = String(req.body?.requestType || 'RETURN').toUpperCase() === 'REPLACEMENT' ? 'REPLACEMENT' : 'RETURN';
    if (!reason || reason.length < 5) {
      return res.status(400).json({ error: 'Please provide a brief reason (at least 5 characters).' });
    }
    const order = await prisma.commerceOrder.findFirst({
      where: { customerId: cid, OR: [{ orderNumber }, { orderId: orderNumber }] },
      include: { items: true },
    });
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    const eligibleStatuses = new Set(['DELIVERED', 'COMPLETED', 'DISPATCHED']);
    if (!eligibleStatuses.has(String(order.status || '').toUpperCase())) {
      return res.status(409).json({
        error: `Return or replacement requests are only available after delivery (current status: ${order.status}).`,
      });
    }
    const firstItem = order.items[0];
    const requestedSku = String(req.body?.sku || firstItem?.productId || order.orderNumber).slice(0, 64);
    const createdReturn = await prisma.commerceReturn.create({
      data: {
        returnId: `RET-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        orderId: order.orderId,
        sku: requestedSku,
        quantity: Math.max(1, Number(req.body?.quantity || firstItem?.quantity || 1)),
        reason: `[${requestType}] ${reason}`,
        status: 'REQUESTED',
        refundAmount: requestType === 'RETURN' ? Number(order.totalAmount || 0) : 0,
      },
    });
    await prisma.commerceCustomerHistory.create({
      data: {
        customerId: cid,
        eventType: `${requestType}_REQUESTED`,
        note: `Order ${order.orderNumber} (${createdReturn.returnId}): ${reason}`,
      },
    }).catch(() => {});

    return res.status(201).json({
      ok: true,
      returnId: createdReturn.returnId,
      status: createdReturn.status,
      message: `${requestType === 'REPLACEMENT' ? 'Replacement' : 'Return'} request ${createdReturn.returnId} submitted for store review.`,
    });
  });
}
