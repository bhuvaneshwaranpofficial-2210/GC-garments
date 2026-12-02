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
  console.log(`✓ Successfully connected to MariaDB/MySQL via Prisma (${health.version})`);
  return prisma;
}

export async function disconnectFromDatabase() {
  dbConnected = false;
  await disconnectPrisma();
}
