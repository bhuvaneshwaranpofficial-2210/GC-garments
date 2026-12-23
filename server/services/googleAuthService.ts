import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { getPrisma } from '../prisma';

export interface VerifiedGoogleProfile {
  sub: string;
  email: string;
  emailVerified: true;
  name: string;
  picture?: string;
}

export class GoogleAuthError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getGoogleClientId(): string {
  return String(process.env.GOOGLE_CLIENT_ID || '').trim();
}

export function isGoogleAuthEnabled(): boolean {
  return process.env.GOOGLE_AUTH_ENABLED === 'true' && getGoogleClientId().length > 0;
}

function getPendingTokenSecret(): string {
  return process.env.JWT_SECRET || 'giriraj_dev_jwt_secret_change_in_production';
}

export type GoogleTokenPayload = {
  sub?: string;
  aud?: string | string[];
  iss?: string;
  exp?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
};

type GoogleTokenVerifier = (idToken: string, clientId: string) => Promise<GoogleTokenPayload | null>;

let testTokenVerifier: GoogleTokenVerifier | null = null;

/**
 * Test-only hook to inject a deterministic Google ID token verifier without
 * bypassing signature/aud/iss/exp/email_verified validation logic.
 */
export function __setGoogleTokenVerifierForTests(verifier: GoogleTokenVerifier | null): void {
  testTokenVerifier = verifier;
}

export async function verifyGoogleIdToken(idToken: string): Promise<VerifiedGoogleProfile> {
  if (!isGoogleAuthEnabled()) {
    throw new GoogleAuthError(503, 'GOOGLE_AUTH_DISABLED', 'Google Sign-In is not enabled yet.');
  }
  const clientId = getGoogleClientId();
  const trimmed = String(idToken || '').trim();
  if (!trimmed) {
    throw new GoogleAuthError(400, 'MISSING_ID_TOKEN', 'Google ID token is required.');
  }

  let payload: GoogleTokenPayload | null | undefined;
  try {
    if (testTokenVerifier) {
      payload = await testTokenVerifier(trimmed, clientId);
    } else {
      const client = new OAuth2Client(clientId);
      const ticket = await client.verifyIdToken({
        idToken: trimmed,
        audience: clientId,
      });
      payload = ticket.getPayload() as GoogleTokenPayload | undefined;
    }
  } catch (err: any) {
    if (err instanceof GoogleAuthError) throw err;
    throw new GoogleAuthError(401, 'INVALID_GOOGLE_TOKEN', 'Invalid or tampered Google ID token.');
  }

  if (!payload || !payload.sub) {
    throw new GoogleAuthError(401, 'INVALID_GOOGLE_TOKEN', 'Google token payload is invalid or missing subject.');
  }

  const audMatch = Array.isArray(payload.aud)
    ? payload.aud.includes(clientId)
    : payload.aud === clientId;
  if (!audMatch) {
    throw new GoogleAuthError(401, 'INVALID_AUDIENCE', 'Google token audience does not match this application.');
  }

  const validIssuers = ['accounts.google.com', 'https://accounts.google.com'];
  if (!payload.iss || !validIssuers.includes(payload.iss)) {
    throw new GoogleAuthError(401, 'INVALID_ISSUER', 'Google token issuer is not trusted.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new GoogleAuthError(401, 'TOKEN_EXPIRED', 'Google ID token has expired. Please sign in again.');
  }

  const email = String(payload.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new GoogleAuthError(400, 'MISSING_EMAIL', 'Google account did not return an email address.');
  }

  if (payload.email_verified !== true) {
    throw new GoogleAuthError(400, 'EMAIL_NOT_VERIFIED', 'Google email address must be verified before signing in.');
  }

  return {
    sub: String(payload.sub),
    email,
    emailVerified: true,
    name: String(payload.name || email.split('@')[0]).trim(),
    picture: payload.picture ? String(payload.picture) : undefined,
  };
}

export function signGooglePendingToken(profile: VerifiedGoogleProfile, kind: 'REGISTER' | 'LINK'): string {
  return jwt.sign(
    {
      kind,
      sub: profile.sub,
      email: profile.email,
      name: profile.name,
      picture: profile.picture || '',
      jti: crypto.randomBytes(8).toString('hex'),
    },
    getPendingTokenSecret(),
    { algorithm: 'HS256', expiresIn: '10m' }
  );
}

export function verifyGooglePendingToken(
  token: string,
  expectedKind: 'REGISTER' | 'LINK'
): VerifiedGoogleProfile {
  try {
    const decoded = jwt.verify(String(token || '').trim(), getPendingTokenSecret(), {
      algorithms: ['HS256'],
    }) as any;
    if (!decoded || decoded.kind !== expectedKind || !decoded.sub || !decoded.email) {
      throw new GoogleAuthError(400, 'INVALID_PENDING_TOKEN', 'Google verification session is invalid.');
    }
    return {
      sub: String(decoded.sub),
      email: String(decoded.email).trim().toLowerCase(),
      emailVerified: true,
      name: String(decoded.name || decoded.email.split('@')[0]).trim(),
      picture: decoded.picture || undefined,
    };
  } catch (err: any) {
    if (err instanceof GoogleAuthError) throw err;
    throw new GoogleAuthError(401, 'EXPIRED_PENDING_TOKEN', 'Google verification session expired. Please try again.');
  }
}

const ensuredPrismaClients = new WeakSet<object>();

/**
 * Idempotently ensures external_auth_accounts and password_reset_sessions exist
 * on the active Prisma connection (used for isolated test DBs without running prod migrations).
 */
export async function ensureCustomerAuthExtTables(): Promise<void> {
  const db = getPrisma();
  if (ensuredPrismaClients.has(db as unknown as object)) return;

  await db.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`external_auth_accounts\` (
      \`id\` BIGINT NOT NULL AUTO_INCREMENT,
      \`customer_id\` VARCHAR(64) NOT NULL,
      \`provider\` VARCHAR(24) NOT NULL,
      \`provider_user_id\` VARCHAR(128) NOT NULL,
      \`email\` VARCHAR(160) NULL,
      \`email_verified\` BOOLEAN NOT NULL DEFAULT false,
      \`linked_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      UNIQUE INDEX \`external_auth_accounts_provider_provider_user_id_key\`(\`provider\`, \`provider_user_id\`),
      INDEX \`external_auth_accounts_customer_id_idx\`(\`customer_id\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  await db.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`password_reset_sessions\` (
      \`id\` BIGINT NOT NULL AUTO_INCREMENT,
      \`token_hash\` VARCHAR(128) NOT NULL,
      \`customer_id\` VARCHAR(64) NOT NULL,
      \`channel\` VARCHAR(24) NOT NULL,
      \`identifier\` VARCHAR(160) NOT NULL,
      \`expires_at\` DATETIME(3) NOT NULL,
      \`consumed_at\` DATETIME(3) NULL,
      \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      UNIQUE INDEX \`password_reset_sessions_token_hash_key\`(\`token_hash\`),
      INDEX \`password_reset_sessions_customer_id_idx\`(\`customer_id\`),
      INDEX \`password_reset_sessions_expires_at_idx\`(\`expires_at\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  ensuredPrismaClients.add(db as unknown as object);
}
