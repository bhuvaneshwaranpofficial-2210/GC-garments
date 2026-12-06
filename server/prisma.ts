import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

function buildMariaDbAdapter(databaseUrl?: string): PrismaMariaDb {
  const raw = databaseUrl || process.env.DATABASE_URL || '';
  if (!raw) {
    throw new Error('DATABASE_URL environment variable is required for Prisma MariaDB/MySQL connection.');
  }
  const parsed = new URL(raw);
  const database = parsed.pathname.replace(/^\//, '');
  return new PrismaMariaDb({
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database,
    connectionLimit: Number(process.env.PRISMA_POOL_LIMIT || 3),
    idleTimeout: Number(process.env.PRISMA_IDLE_TIMEOUT_MS || 30000),
    minimumIdle: Number(process.env.PRISMA_MIN_IDLE || 1),
    connectTimeout: Number(process.env.PRISMA_CONNECT_TIMEOUT_MS || 10000),
    acquireTimeout: Number(process.env.PRISMA_ACQUIRE_TIMEOUT_MS || 15000),
    allowPublicKeyRetrieval: true,
    collation: 'UTF8MB4_UNICODE_CI',
  } as any);
}

const globalForPrisma = globalThis as unknown as {
  __gcgPrisma?: PrismaClient;
};

export function createPrismaClient(databaseUrl?: string): PrismaClient {
  const adapter = buildMariaDbAdapter(databaseUrl);
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.__gcgPrisma) {
    globalForPrisma.__gcgPrisma = createPrismaClient();
  }
  return globalForPrisma.__gcgPrisma;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrisma();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

export async function checkPrismaHealth(): Promise<{ ok: boolean; version?: string; error?: string }> {
  try {
    const client = getPrisma();
    const rows = await client.$queryRawUnsafe<Array<{ version: string }>>('SELECT VERSION() AS version');
    return { ok: true, version: rows?.[0]?.version || 'unknown' };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Database health check failed' };
  }
}

export async function disconnectPrisma(): Promise<void> {
  if (globalForPrisma.__gcgPrisma) {
    await globalForPrisma.__gcgPrisma.$disconnect();
    globalForPrisma.__gcgPrisma = undefined;
  }
}
