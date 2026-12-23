import dotenv from 'dotenv';
import { getPrisma, checkPrismaHealth, disconnectPrisma } from './prisma';

dotenv.config();

let dbConnected = false;

export function isDatabaseConnected(): boolean {
  return dbConnected;
}

export async function connectToDatabase() {
  const prisma = getPrisma();
  await prisma.$connect();
  const health = await checkPrismaHealth();
  if (!health.ok) {
    dbConnected = false;
    throw new Error(health.error || 'MariaDB/MySQL health check failed');
  }
  dbConnected = true;
  // Safe, idempotent production schema guard for shop_customers 5-phone support
  await prisma
    .$executeRawUnsafe(
      'ALTER TABLE shop_customers ADD COLUMN IF NOT EXISTS additional_phones_json JSON NULL AFTER secondary_phone'
    )
    .catch(() => {});
  console.log(`✓ Successfully connected to MariaDB/MySQL via Prisma (${health.version})`);
  return prisma;
}

export async function disconnectFromDatabase() {
  dbConnected = false;
  await disconnectPrisma();
}
