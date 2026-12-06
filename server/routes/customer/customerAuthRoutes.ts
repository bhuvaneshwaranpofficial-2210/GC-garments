import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../prisma';
import { createRateLimiter, SESSION_COOKIE_NAME } from '../../middleware/auth';
import {
  validateStrongPassword,
  issueEmailOtp,
  verifyEmailOtp,
} from '../../services/emailOtpService';
import {
  noCache,
  issueCustomerPersistentCookie,
  sanitizeCustomer,
} from './shared';
import { revokeAllActorSessions, revokeCurrentCookieSession } from '../../services/authSessionService';

export function registerCustomerAuthRoutes(router: Router, isDbConnected: () => boolean): void {
  const registerLimiter = createRateLimiter(12, 15 * 60 * 1000);
  const otpLimiter = createRateLimiter(12, 15 * 60 * 1000);
  const loginLimiter = createRateLimiter(15, 15 * 60 * 1000);

  router.post('/auth/register', noCache, registerLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const firstName = String(req.body?.firstName || '').trim();
      const lastName = String(req.body?.lastName || '').trim();
      const customerName = String(req.body?.customerName || `${firstName} ${lastName}`).trim();
      const primaryPhone = String(req.body?.primaryPhone || req.body?.mobile || '').replace(/\D/g, '').slice(-10);
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const confirmPassword = String(req.body?.confirmPassword ?? password);

      if (!firstName || !lastName || primaryPhone.length < 10 || !email.includes('@')) {
        return res.status(400).json({ error: 'First name, last name, valid 10-digit mobile number, and email are required.' });
      }
      if (password !== confirmPassword) {
        return res.status(400).json({ error: 'Password and Confirm Password do not match.' });
      }
      const pwCheck = validateStrongPassword(password);
      if (!pwCheck.valid) {
        return res.status(400).json({ error: pwCheck.errors.join(' ') });
      }

      const [byEmail, byPhone] = await Promise.all([
        prisma.commerceCustomer.findUnique({ where: { email } }),
        prisma.commerceCustomer.findUnique({ where: { primaryPhone } }),
      ]);
      if (byEmail && byEmail.isActive) {
        return res.status(409).json({ error: 'An account with this email address already exists.' });
      }
      if (byPhone && byPhone.isActive && byPhone.email !== email) {
        return res.status(409).json({ error: 'An account with this mobile number already exists.' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const existingInactive = byEmail || (byPhone && !byPhone.isActive ? byPhone : null);
      const customer = existingInactive
        ? await prisma.commerceCustomer.update({
            where: { customerId: existingInactive.customerId },
            data: { customerName, primaryPhone, email, passwordHash, isActive: false },
          })
        : await prisma.commerceCustomer.create({
            data: {
              customerId: `CC-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
              customerName,
              primaryPhone,
              email,
              passwordHash,
              isActive: false,
              phones: { create: [{ phone: primaryPhone, label: 'PRIMARY' }] },
              history: { create: [{ eventType: 'SIGNUP_INITIATED', note: 'Pending email OTP verification' }] },
            },
          });

      const otpRes = await issueEmailOtp({ email, purpose: 'REGISTER', customerName });
      return res.status(201).json({
        ok: true,
        otpRequired: true,
        email,
        customerId: customer.customerId,
        emailStatus: otpRes.emailStatus,
        ...(otpRes.otpForTestOnly ? { otpForTestOnly: otpRes.otpForTestOnly } : {}),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Registration failed' });
    }
  });

  router.post('/auth/verify-email', noCache, otpLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const email = String(req.body?.email || '').trim().toLowerCase();
    const otp = String(req.body?.otp || '').trim();
    if (!email || !otp) return res.status(400).json({ error: 'Email and 6-digit OTP are required.' });

    const check = await verifyEmailOtp({ email, purpose: 'REGISTER', otp });
    if (!check.ok) return res.status(400).json({ ok: false, error: check.error });

    const customer = await prisma.commerceCustomer.update({
      where: { email },
      data: { isActive: true },
    });
    await prisma.commerceCustomerHistory.create({
      data: { customerId: customer.customerId, eventType: 'EMAIL_VERIFIED', note: 'Customer account activated via Email OTP' },
    });

    await issueCustomerPersistentCookie(req, res, customer, true);
    return res.json({ ok: true, customer: sanitizeCustomer(customer), redirectTo: '/account/profile' });
  });

  router.post('/auth/resend-otp', noCache, otpLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const email = String(req.body?.email || '').trim().toLowerCase();
    const purpose = (['REGISTER', 'LOGIN', 'RESET_PASSWORD'].includes(String(req.body?.purpose))
      ? String(req.body?.purpose)
      : 'REGISTER') as any;
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    const result = await issueEmailOtp({ email, purpose, forceResend: true });
    if (!result.ok) return res.status(429).json({ ok: false, error: result.error, retryAfterSeconds: result.retryAfterSeconds });
    return res.json({
      ok: true,
      emailStatus: result.emailStatus,
      ...(result.otpForTestOnly ? { otpForTestOnly: result.otpForTestOnly } : {}),
    });
  });

  router.post('/auth/login', noCache, loginLimiter, async (req: Request, res: Response, next: () => void) => {
    if ((!req.body?.email && !req.body?.mobile) || req.body?.username) return next();
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const rawMobile = String(req.body?.mobile || '').replace(/\D/g, '').slice(-10);
    const password = String(req.body?.password || '');
    if ((!rawEmail && rawMobile.length < 10) || !password) {
      return res.status(400).json({ error: 'Email or 10-digit mobile number and password are required.' });
    }

    const customer = rawEmail
      ? await prisma.commerceCustomer.findUnique({ where: { email: rawEmail } })
      : await prisma.commerceCustomer.findUnique({ where: { primaryPhone: rawMobile } });
    if (!customer || !customer.passwordHash || !(await bcrypt.compare(password, customer.passwordHash))) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }
    if (!customer.isActive) {
      return res.status(403).json({ error: 'Please complete Email OTP verification before signing in.', verificationRequired: true });
    }
    if (!customer.email) {
      return res.status(400).json({ error: 'No verified email address linked to this mobile number for OTP delivery.' });
    }

    const otpRes = await issueEmailOtp({ email: customer.email, purpose: 'LOGIN', customerName: customer.customerName });
    if (!otpRes.ok) {
      return res.status(429).json({ error: otpRes.error, retryAfterSeconds: otpRes.retryAfterSeconds });
    }
    return res.json({
      ok: true,
      otpRequired: true,
      email: customer.email,
      deliveryChannel: rawMobile ? 'EMAIL_FOR_MOBILE' : 'EMAIL',
      emailStatus: otpRes.emailStatus,
      ...(otpRes.otpForTestOnly ? { otpForTestOnly: otpRes.otpForTestOnly } : {}),
    });
  });

  router.post('/auth/verify-login-otp', noCache, otpLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const email = String(req.body?.email || '').trim().toLowerCase();
    const otp = String(req.body?.otp || '').trim();
    const rememberMe = Boolean(req.body?.rememberMe);
    if (!email || !otp) return res.status(400).json({ error: 'Email and 6-digit OTP are required.' });

    const check = await verifyEmailOtp({ email, purpose: 'LOGIN', otp });
    if (!check.ok) return res.status(400).json({ ok: false, error: check.error });

    const customer = await prisma.commerceCustomer.findUnique({ where: { email } });
    if (!customer || !customer.isActive) return res.status(401).json({ error: 'Account not found or inactive.' });

    const sessionMeta = await issueCustomerPersistentCookie(req, res, customer, req.body?.rememberMe !== false);
    return res.json({ ok: true, customer: sanitizeCustomer(customer), session: sessionMeta });
  });

  router.post('/auth/forgot-password', noCache, otpLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email address is required.' });
    }

    const customer = await prisma.commerceCustomer.findUnique({ where: { email } });
    let testOtp: string | undefined;
    if (customer) {
      const otpRes = await issueEmailOtp({ email, purpose: 'RESET_PASSWORD', customerName: customer.customerName });
      testOtp = otpRes.otpForTestOnly;
    }

    return res.json({
      ok: true,
      message: 'If an account exists for this email, a verification OTP has been sent.',
      ...(testOtp ? { otpForTestOnly: testOtp } : {}),
    });
  });

  router.post('/auth/reset-password', noCache, otpLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const email = String(req.body?.email || '').trim().toLowerCase();
    const otp = String(req.body?.otp || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    const pwCheck = validateStrongPassword(newPassword);
    if (!pwCheck.valid) return res.status(400).json({ error: pwCheck.errors.join(' ') });

    const check = await verifyEmailOtp({ email, purpose: 'RESET_PASSWORD', otp });
    if (!check.ok) return res.status(400).json({ ok: false, error: check.error });

    const customer = await prisma.commerceCustomer.findUnique({ where: { email } });
    if (!customer) return res.status(400).json({ error: 'Invalid reset request.' });

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.commerceCustomer.update({
      where: { customerId: customer.customerId },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });
    await revokeAllActorSessions('CUSTOMER', customer.customerId, 'PASSWORD_RESET');
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.clearCookie('gcg_customer_refresh', { path: '/' });
    return res.json({ ok: true, message: 'Password reset successfully. Please sign in with your new password.' });
  });

  router.post('/auth/customer/logout', noCache, async (req: Request, res: Response) => {
    await revokeCurrentCookieSession(req, res, 'CUSTOMER', 'CUSTOMER_LOGOUT');
    res.clearCookie('giriraj_customer_session', { path: '/' });
    return res.json({ ok: true, message: 'Customer logged out successfully' });
  });
}
