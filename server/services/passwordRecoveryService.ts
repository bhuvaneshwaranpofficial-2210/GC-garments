import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { getPrisma } from '../prisma';
import { validateStrongPassword } from './emailOtpService';
import { ensureCustomerAuthExtTables } from './googleAuthService';
import { revokeAllActorSessions } from './authSessionService';

export class PasswordRecoveryError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface PasswordValidationResult {
  valid: boolean;
  errors: string[];
  strength: 'weak' | 'fair' | 'strong';
}

/**
 * Validates customer passwords with backward compatibility for existing tests,
 * confirm-password matching, whitespace-only rejection, and support for long passwords (up to 128 chars).
 */
export function validateCustomerPassword(
  password: string,
  confirmPassword?: string
): PasswordValidationResult {
  const errors: string[] = [];
  if (!password || !password.trim()) {
    errors.push('Password cannot be blank or whitespace only.');
  }
  if (password.length > 128) {
    errors.push('Password must be 128 characters or fewer.');
  }
  const base = validateStrongPassword(password);
  for (const e of base.errors) {
    if (!errors.includes(e)) errors.push(e);
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    errors.push('Password and Confirm Password do not match.');
  }

  let strength: 'weak' | 'fair' | 'strong' = 'weak';
  if (base.valid && password.length >= 12 && /[A-Z]/.test(password)) {
    strength = 'strong';
  } else if (base.valid) {
    strength = 'fair';
  }

  return {
    valid: errors.length === 0,
    errors,
    strength,
  };
}

function hashRecoveryToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function issuePasswordRecoveryToken(params: {
  customerId: string;
  channel: 'SMS_OTP' | 'EMAIL_OTP';
  identifier: string;
  ttlSeconds?: number;
}): Promise<{ recoveryToken: string; expiresInSeconds: number }> {
  await ensureCustomerAuthExtTables();
  const db = getPrisma();
  const ttlSeconds = params.ttlSeconds ?? 600; // 10 minutes
  const recoveryToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashRecoveryToken(recoveryToken);
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

  await db.passwordResetSession.create({
    data: {
      tokenHash,
      customerId: params.customerId,
      channel: params.channel,
      identifier: params.identifier.slice(0, 160),
      expiresAt,
    },
  });

  return { recoveryToken, expiresInSeconds: ttlSeconds };
}

export async function consumePasswordRecoveryTokenAndReset(params: {
  recoveryToken: string;
  newPassword: string;
  confirmPassword?: string;
}): Promise<{ ok: true; customerId: string }> {
  const token = String(params.recoveryToken || '').trim();
  if (!token) {
    throw new PasswordRecoveryError(400, 'MISSING_RECOVERY_TOKEN', 'Recovery token is required.');
  }

  const pwCheck = validateCustomerPassword(
    String(params.newPassword || ''),
    params.confirmPassword !== undefined ? String(params.confirmPassword) : undefined
  );
  if (!pwCheck.valid) {
    throw new PasswordRecoveryError(400, 'WEAK_PASSWORD', pwCheck.errors.join(' '));
  }

  await ensureCustomerAuthExtTables();
  const db = getPrisma();
  const tokenHash = hashRecoveryToken(token);
  const now = new Date();

  const session = await db.passwordResetSession.findUnique({ where: { tokenHash } });
  if (!session) {
    throw new PasswordRecoveryError(400, 'INVALID_RECOVERY_TOKEN', 'Invalid password recovery token.');
  }
  if (session.consumedAt) {
    throw new PasswordRecoveryError(400, 'RECOVERY_TOKEN_USED', 'This password recovery link has already been used.');
  }
  if (session.expiresAt.getTime() <= now.getTime()) {
    throw new PasswordRecoveryError(400, 'RECOVERY_TOKEN_EXPIRED', 'Password recovery session expired. Please verify OTP again.');
  }

  // Atomic single-use claim to prevent replay races
  const claimed = await db.passwordResetSession.updateMany({
    where: { id: session.id, consumedAt: null },
    data: { consumedAt: now },
  });
  if (claimed.count === 0) {
    throw new PasswordRecoveryError(400, 'RECOVERY_TOKEN_USED', 'This password recovery session has already been used.');
  }

  const customer = await db.commerceCustomer.findUnique({
    where: { customerId: session.customerId },
  });
  if (!customer || !customer.isActive) {
    throw new PasswordRecoveryError(404, 'CUSTOMER_NOT_FOUND', 'Customer account not found or inactive.');
  }

  const passwordHash = await bcrypt.hash(String(params.newPassword), 12);
  await db.commerceCustomer.update({
    where: { customerId: customer.customerId },
    data: { passwordHash, tokenVersion: { increment: 1 } },
  });

  await db.commerceCustomerHistory.create({
    data: {
      customerId: customer.customerId,
      eventType: 'PASSWORD_RESET_RECOVERY',
      note: `Password reset via ${session.channel} recovery token`,
    },
  }).catch(() => {});

  await revokeAllActorSessions('CUSTOMER', customer.customerId, 'PASSWORD_RESET_RECOVERY');
  return { ok: true, customerId: customer.customerId };
}
