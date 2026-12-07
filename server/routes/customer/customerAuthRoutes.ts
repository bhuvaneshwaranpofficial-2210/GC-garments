import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma, getPrisma } from '../../prisma';
import { createRateLimiter, SESSION_COOKIE_NAME } from '../../middleware/auth';
import {
  validateStrongPassword,
  issueEmailOtp,
  verifyEmailOtp,
} from '../../services/emailOtpService';
import {
  SmsOtpError,
  SmsOtpPurpose,
  extractLocal10,
  isMsg91OtpEnabled,
  normalizeIndianMobile91,
  resendSmsOtp,
  sendSmsOtp,
  verifySmsOtp,
} from '../../services/msg91SmsOtpService';
import {
  GoogleAuthError,
  ensureCustomerAuthExtTables,
  getGoogleClientId,
  isGoogleAuthEnabled,
  signGooglePendingToken,
  verifyGoogleIdToken,
  verifyGooglePendingToken,
} from '../../services/googleAuthService';
import {
  PasswordRecoveryError,
  consumePasswordRecoveryTokenAndReset,
  issuePasswordRecoveryToken,
} from '../../services/passwordRecoveryService';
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

  // ── MSG91 SMS OTP CUSTOMER AUTHENTICATION ──────────────────────────────────

  router.get('/auth/otp/config', noCache, (_req: Request, res: Response) => {
    const googleEnabled = isGoogleAuthEnabled();
    return res.json({
      ok: true,
      enabled: isMsg91OtpEnabled(),
      smsOtpEnabled: isMsg91OtpEnabled(),
      emailOtpEnabled: true,
      googleEnabled,
      googleClientId: googleEnabled ? getGoogleClientId() : '',
      channel: 'SMS',
      otpLength: 6,
      countryCode: '+91',
    });
  });

  router.post('/auth/otp/send', noCache, otpLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const db = getPrisma();
      const purpose = String(req.body?.purpose || 'LOGIN').toUpperCase() as SmsOtpPurpose;
      if (!['REGISTER', 'LOGIN', 'FORGOT_PASSWORD', 'VERIFY_MOBILE'].includes(purpose)) {
        return res.status(400).json({ error: 'Invalid OTP purpose.' });
      }
      const norm = normalizeIndianMobile91(String(req.body?.mobile || req.body?.phone || ''));
      if (!norm) {
        return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      }
      const local10 = extractLocal10(norm);

      if (purpose === 'REGISTER') {
        const existing = await db.commerceCustomer.findUnique({ where: { primaryPhone: local10 } });
        if (existing && existing.isActive) {
          return res.status(409).json({
            error: 'An account with this mobile number already exists. Please sign in.',
          });
        }
      } else if (purpose === 'LOGIN') {
        const existing = await db.commerceCustomer.findUnique({ where: { primaryPhone: local10 } });
        if (!existing || !existing.isActive) {
          return res.status(404).json({
            error: 'No active customer account found for this mobile number. Please register first.',
          });
        }
      } else if (purpose === 'FORGOT_PASSWORD') {
        const existing = await db.commerceCustomer.findUnique({ where: { primaryPhone: local10 } });
        if (!existing || !existing.isActive) {
          // Generic response to prevent account enumeration
          return res.json({
            ok: true,
            message: 'If an active account exists for this mobile number, an SMS OTP has been sent.',
          });
        }
      }

      const sent = await sendSmsOtp({ phone: norm, purpose });
      return res.json({
        ok: true,
        requestToken: sent.requestToken,
        normalizedPhone: sent.normalizedPhone,
        expiresInSeconds: sent.expiresInSeconds,
        resendCooldownSeconds: sent.resendCooldownSeconds,
      });
    } catch (err: any) {
      if (err instanceof SmsOtpError) {
        return res.status(err.status).json({
          ok: false,
          error: err.message,
          code: err.code,
          ...(err.retryAfterSeconds ? { retryAfterSeconds: err.retryAfterSeconds } : {}),
        });
      }
      return res.status(500).json({ error: 'Unable to send SMS OTP right now.' });
    }
  });

  router.post('/auth/otp/resend', noCache, otpLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const requestToken = String(req.body?.requestToken || '').trim();
      if (!requestToken) return res.status(400).json({ error: 'requestToken is required.' });
      const result = await resendSmsOtp({
        requestToken,
        phone: req.body?.mobile || req.body?.phone,
        retryChannel: req.body?.retryChannel,
      });
      return res.json({ ok: true, ...result });
    } catch (err: any) {
      if (err instanceof SmsOtpError) {
        return res.status(err.status).json({
          ok: false,
          error: err.message,
          code: err.code,
          ...(err.retryAfterSeconds ? { retryAfterSeconds: err.retryAfterSeconds } : {}),
        });
      }
      return res.status(500).json({ error: 'Unable to resend SMS OTP right now.' });
    }
  });

  router.post('/auth/otp/verify', noCache, otpLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const db = getPrisma();
      const purpose = String(req.body?.purpose || 'LOGIN').toUpperCase() as SmsOtpPurpose;
      const requestToken = String(req.body?.requestToken || '').trim();
      const otp = String(req.body?.otp || '').trim();
      if (!requestToken || !otp) {
        return res.status(400).json({ error: 'requestToken and OTP are required.' });
      }

      const verified = await verifySmsOtp({
        requestToken,
        otp,
        phone: req.body?.mobile || req.body?.phone,
        expectedPurpose: purpose,
      });
      const local10 = extractLocal10(verified.normalizedPhone);

      if (purpose === 'LOGIN') {
        const customer = await db.commerceCustomer.findUnique({ where: { primaryPhone: local10 } });
        if (!customer || !customer.isActive) {
          return res.status(404).json({ error: 'Customer account not found or inactive.' });
        }
        const sessionMeta = await issueCustomerPersistentCookie(req, res, customer, req.body?.rememberMe !== false);
        await db.commerceCustomerHistory.create({
          data: {
            customerId: customer.customerId,
            eventType: 'SMS_OTP_LOGIN',
            note: `Signed in via MSG91 SMS OTP (${verified.normalizedPhone})`,
          },
        }).catch(() => {});
        return res.json({
          ok: true,
          customer: sanitizeCustomer(customer),
          session: sessionMeta,
          redirectTo: '/account/profile',
        });
      }

      if (purpose === 'REGISTER') {
        const customerName = String(req.body?.customerName || '').trim();
        const email = String(req.body?.email || '').trim().toLowerCase();
        const password = String(req.body?.password || '');
        if (!customerName || !email.includes('@')) {
          return res.status(400).json({ error: 'Full name and valid email address are required.' });
        }
        const pwCheck = validateStrongPassword(password);
        if (!pwCheck.valid) {
          return res.status(400).json({ error: pwCheck.errors.join(' ') });
        }

        const [byPhone, byEmail] = await Promise.all([
          db.commerceCustomer.findUnique({ where: { primaryPhone: local10 } }),
          db.commerceCustomer.findUnique({ where: { email } }),
        ]);
        if (byPhone && byPhone.isActive) {
          return res.status(409).json({ error: 'An account with this mobile number already exists.' });
        }
        if (byEmail && byEmail.isActive && byEmail.primaryPhone !== local10) {
          return res.status(409).json({ error: 'An account with this email address already exists.' });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const existingInactive = byPhone || (byEmail && !byEmail.isActive ? byEmail : null);
        const customer = existingInactive
          ? await db.commerceCustomer.update({
              where: { customerId: existingInactive.customerId },
              data: { customerName, primaryPhone: local10, email, passwordHash, isActive: true },
            })
          : await db.commerceCustomer.create({
              data: {
                customerId: `CC-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
                customerName,
                primaryPhone: local10,
                email,
                passwordHash,
                isActive: true,
                phones: { create: [{ phone: local10, label: 'PRIMARY' }] },
                history: {
                  create: [
                    {
                      eventType: 'MOBILE_VERIFIED_REGISTER',
                      note: `Registered & verified mobile ${verified.normalizedPhone} via MSG91 SMS OTP`,
                    },
                  ],
                },
              },
            });

        const sessionMeta = await issueCustomerPersistentCookie(req, res, customer, true);
        return res.status(201).json({
          ok: true,
          customer: sanitizeCustomer(customer),
          session: sessionMeta,
          redirectTo: '/account/profile',
        });
      }

      if (purpose === 'FORGOT_PASSWORD') {
        const newPassword = String(req.body?.newPassword || '');
        const pwCheck = validateStrongPassword(newPassword);
        if (!pwCheck.valid) {
          return res.status(400).json({ error: pwCheck.errors.join(' ') });
        }
        const customer = await db.commerceCustomer.findUnique({ where: { primaryPhone: local10 } });
        if (!customer || !customer.isActive) {
          return res.status(400).json({ error: 'Invalid password reset request.' });
        }
        const passwordHash = await bcrypt.hash(newPassword, 12);
        await db.commerceCustomer.update({
          where: { customerId: customer.customerId },
          data: { passwordHash, tokenVersion: { increment: 1 } },
        });
        await revokeAllActorSessions('CUSTOMER', customer.customerId, 'PASSWORD_RESET_SMS_OTP');
        res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        res.clearCookie('gcg_customer_refresh', { path: '/' });
        return res.json({
          ok: true,
          message: 'Password reset via SMS OTP successfully. Please sign in with your new password.',
        });
      }

      // VERIFY_MOBILE
      return res.json({
        ok: true,
        verified: true,
        normalizedPhone: verified.normalizedPhone,
      });
    } catch (err: any) {
      if (err instanceof SmsOtpError) {
        return res.status(err.status).json({
          ok: false,
          error: err.message,
          code: err.code,
          ...(err.retryAfterSeconds ? { retryAfterSeconds: err.retryAfterSeconds } : {}),
        });
      }
      return res.status(500).json({ error: 'OTP verification failed.' });
    }
  });

  // ── GOOGLE / GMAIL SIGN-IN & REGISTRATION ─────────────────────────────────

  router.post('/auth/google', noCache, loginLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const idToken = String(req.body?.idToken || '').trim();
      const completeWithoutMobile = Boolean(req.body?.completeWithoutMobile);
      const rememberMe = req.body?.rememberMe !== false;

      const verified = await verifyGoogleIdToken(idToken);
      await ensureCustomerAuthExtTables();
      const db = getPrisma();

      // 1. Resolve existing linked Google account by immutable `sub`
      const existingLink = await db.externalAuthAccount.findUnique({
        where: { provider_providerUserId: { provider: 'GOOGLE', providerUserId: verified.sub } },
        include: { customer: true },
      });

      if (existingLink) {
        if (!existingLink.customer || !existingLink.customer.isActive) {
          return res.status(403).json({ error: 'Customer account is inactive or disabled.' });
        }
        const sessionMeta = await issueCustomerPersistentCookie(req, res, existingLink.customer, rememberMe);
        await db.commerceCustomerHistory.create({
          data: {
            customerId: existingLink.customer.customerId,
            eventType: 'GOOGLE_LOGIN',
            note: `Signed in via Google (${verified.email})`,
          },
        }).catch(() => {});
        return res.json({
          ok: true,
          customer: sanitizeCustomer(existingLink.customer),
          session: sessionMeta,
          redirectTo: '/account/profile',
        });
      }

      // 2. Check for existing account with matching email (DO NOT silently merge)
      const existingByEmail = await db.commerceCustomer.findUnique({
        where: { email: verified.email },
      });
      if (existingByEmail) {
        return res.json({
          ok: true,
          needsLinking: true,
          email: verified.email,
          linkToken: signGooglePendingToken(verified, 'LINK'),
          message:
            'An existing Giriraj City Garments account uses this email. Sign in with your existing method and link Google in Account Security.',
        });
      }

      // 3. Brand-new Google user
      if (!completeWithoutMobile) {
        return res.json({
          ok: true,
          needsMobileRegistration: true,
          googleRegistrationToken: signGooglePendingToken(verified, 'REGISTER'),
          profile: {
            name: verified.name,
            email: verified.email,
            picture: verified.picture,
          },
        });
      }

      const syntheticPhone = `G-${crypto.createHash('sha256').update(verified.sub).digest('hex').slice(0, 14)}`;
      const customer = await db.commerceCustomer.create({
        data: {
          customerId: `CC-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          customerName: verified.name || verified.email.split('@')[0],
          primaryPhone: syntheticPhone,
          email: verified.email,
          passwordHash: null,
          isActive: true,
          externalAccounts: {
            create: [
              {
                provider: 'GOOGLE',
                providerUserId: verified.sub,
                email: verified.email,
                emailVerified: true,
              },
            ],
          },
          history: {
            create: [
              {
                eventType: 'GOOGLE_REGISTER',
                note: `Registered via Google Sign-In (${verified.email})`,
              },
            ],
          },
        },
      });

      const sessionMeta = await issueCustomerPersistentCookie(req, res, customer, rememberMe);
      return res.status(201).json({
        ok: true,
        customer: sanitizeCustomer(customer),
        session: sessionMeta,
        redirectTo: '/account/profile',
      });
    } catch (err: any) {
      if (err instanceof GoogleAuthError) {
        return res.status(err.status).json({ ok: false, error: err.message, code: err.code });
      }
      return res.status(500).json({ error: err?.message || 'Google authentication failed.' });
    }
  });

  router.post('/auth/google/complete-registration', noCache, registerLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const googleRegistrationToken = String(req.body?.googleRegistrationToken || '').trim();
      const requestToken = String(req.body?.requestToken || '').trim();
      const otp = String(req.body?.otp || '').trim();
      const customerNameOverride = String(req.body?.customerName || '').trim();
      if (!googleRegistrationToken || !requestToken || !otp) {
        return res.status(400).json({ error: 'Google registration token, SMS requestToken, and OTP are required.' });
      }

      const googleProfile = verifyGooglePendingToken(googleRegistrationToken, 'REGISTER');
      const verifiedSms = await verifySmsOtp({
        requestToken,
        otp,
        phone: req.body?.mobile || req.body?.phone,
        expectedPurpose: 'VERIFY_MOBILE',
      });
      const local10 = extractLocal10(verifiedSms.normalizedPhone);
      await ensureCustomerAuthExtTables();
      const db = getPrisma();

      const [byPhone, byEmail, bySub] = await Promise.all([
        db.commerceCustomer.findUnique({ where: { primaryPhone: local10 } }),
        db.commerceCustomer.findUnique({ where: { email: googleProfile.email } }),
        db.externalAuthAccount.findUnique({
          where: { provider_providerUserId: { provider: 'GOOGLE', providerUserId: googleProfile.sub } },
        }),
      ]);

      if (bySub) {
        return res.status(409).json({ error: 'This Google account is already registered.' });
      }
      if (byPhone && byPhone.isActive) {
        return res.status(409).json({ error: 'An account with this mobile number already exists. Sign in and link Google in Security.' });
      }
      if (byEmail && byEmail.isActive) {
        return res.status(409).json({ error: 'An account with this email already exists. Sign in and link Google in Security.' });
      }

      const customer = await db.commerceCustomer.create({
        data: {
          customerId: `CC-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          customerName: customerNameOverride || googleProfile.name || googleProfile.email.split('@')[0],
          primaryPhone: local10,
          email: googleProfile.email,
          passwordHash: null,
          isActive: true,
          phones: { create: [{ phone: local10, label: 'PRIMARY' }] },
          externalAccounts: {
            create: [
              {
                provider: 'GOOGLE',
                providerUserId: googleProfile.sub,
                email: googleProfile.email,
                emailVerified: true,
              },
            ],
          },
          history: {
            create: [
              {
                eventType: 'GOOGLE_REGISTER_MOBILE',
                note: `Registered via Google + MSG91 SMS OTP (${verifiedSms.normalizedPhone})`,
              },
            ],
          },
        },
      });

      const sessionMeta = await issueCustomerPersistentCookie(req, res, customer, true);
      return res.status(201).json({
        ok: true,
        customer: sanitizeCustomer(customer),
        session: sessionMeta,
        redirectTo: '/account/profile',
      });
    } catch (err: any) {
      if (err instanceof GoogleAuthError || err instanceof SmsOtpError) {
        return res.status(err.status).json({ ok: false, error: err.message, code: err.code });
      }
      return res.status(500).json({ error: err?.message || 'Could not complete Google registration.' });
    }
  });

  // ── 4-SCREEN FORGOT PASSWORD (SINGLE-USE RECOVERY TOKEN) ──────────────────

  router.post('/auth/forgot-password/verify-otp', noCache, otpLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const db = getPrisma();
      const otp = String(req.body?.otp || '').trim();
      const channel = String(req.body?.channel || (req.body?.requestToken ? 'SMS' : 'EMAIL')).toUpperCase();
      if (!otp) return res.status(400).json({ error: '6-digit OTP is required.' });

      if (channel === 'SMS') {
        const requestToken = String(req.body?.requestToken || '').trim();
        if (!requestToken) return res.status(400).json({ error: 'requestToken is required for SMS OTP verification.' });
        const verified = await verifySmsOtp({
          requestToken,
          otp,
          phone: req.body?.mobile || req.body?.phone,
          expectedPurpose: 'FORGOT_PASSWORD',
        });
        const local10 = extractLocal10(verified.normalizedPhone);
        const customer = await db.commerceCustomer.findUnique({ where: { primaryPhone: local10 } });
        if (!customer || !customer.isActive) {
          return res.status(404).json({ error: 'No active customer account found for this mobile number.' });
        }
        const issued = await issuePasswordRecoveryToken({
          customerId: customer.customerId,
          channel: 'SMS_OTP',
          identifier: local10,
        });
        return res.json({ ok: true, ...issued });
      }

      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'Valid email address is required.' });
      }
      const check = await verifyEmailOtp({ email, purpose: 'RESET_PASSWORD', otp });
      if (!check.ok) return res.status(400).json({ ok: false, error: check.error });

      const customer = await db.commerceCustomer.findUnique({ where: { email } });
      if (!customer || !customer.isActive) {
        return res.status(404).json({ error: 'No active customer account found for this email address.' });
      }
      const issued = await issuePasswordRecoveryToken({
        customerId: customer.customerId,
        channel: 'EMAIL_OTP',
        identifier: email,
      });
      return res.json({ ok: true, ...issued });
    } catch (err: any) {
      if (err instanceof SmsOtpError) {
        return res.status(err.status).json({ ok: false, error: err.message, code: err.code });
      }
      return res.status(500).json({ error: 'OTP verification failed.' });
    }
  });

  router.post('/auth/reset-password/complete', noCache, otpLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const recoveryToken = String(req.body?.recoveryToken || '').trim();
      const newPassword = String(req.body?.newPassword || '');
      const confirmPassword =
        req.body?.confirmPassword !== undefined ? String(req.body.confirmPassword) : undefined;

      await consumePasswordRecoveryTokenAndReset({
        recoveryToken,
        newPassword,
        confirmPassword,
      });

      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      res.clearCookie('gcg_customer_refresh', { path: '/' });
      return res.json({
        ok: true,
        message: 'Password reset successfully. Please sign in with your new password.',
      });
    } catch (err: any) {
      if (err instanceof PasswordRecoveryError) {
        return res.status(err.status).json({ ok: false, error: err.message, code: err.code });
      }
      return res.status(500).json({ error: 'Failed to complete password reset.' });
    }
  });
}
