/**
 * Giriraj City Garments — Staging-Only Encrypted Backup Restore Drill Script
 *
 * SAFETY GUARD: Explicitly REFUSES to run against production database `u728224207_City_garments`.
 * Restores a `.json.gz.enc` backup archive into an isolated staging MariaDB database
 * and verifies table & row count parity.
 *
 * Usage:
 *   STAGING_DATABASE_URL="mysql://..." npx tsx scripts/restore-mariadb-staging.ts <archive.json.gz.enc> --confirm-staging-db=<staging_db_name>
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import mysql from 'mysql2/promise';

const FORBIDDEN_PROD_DBS = ['u728224207_city_garments', 'city_garments', 'giriraj_prod', 'production'];

function deriveAesKey(): Buffer {
  const raw = String(process.env.BACKUP_ENCRYPTION_KEY || '').trim();
  if (!raw || raw.length < 16) {
    throw new Error('BACKUP_ENCRYPTION_KEY (>= 16 chars) is required.');
  }
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

function decryptBuffer(payload: Buffer, key: Buffer): Buffer {
  if (payload.subarray(0, 4).toString('ascii') !== 'GCGB') {
    throw new Error('Invalid backup archive header (expected GCGB).');
  }
  const iv = payload.subarray(4, 16);
  const tag = payload.subarray(16, 32);
  const ciphertext = payload.subarray(32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function reviveValue(val: unknown): unknown {
  if (val && typeof val === 'object' && (val as any).__type === 'Buffer' && typeof (val as any).base64 === 'string') {
    return Buffer.from((val as any).base64, 'base64');
  }
  if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
    return JSON.stringify(val);
  }
  if (Array.isArray(val)) {
    return JSON.stringify(val);
  }
  return val;
}

async function main() {
  const args = process.argv.slice(2);
  const archiveArg = args.find((a) => !a.startsWith('--'));
  const confirmArg = args.find((a) => a.startsWith('--confirm-staging-db='));
  const confirmedDb = confirmArg ? confirmArg.split('=')[1]?.trim() : '';
  const stagingUrl = String(process.env.STAGING_DATABASE_URL || '').trim();

  if (!archiveArg || !confirmedDb || !stagingUrl) {
    console.error(
      'Usage: STAGING_DATABASE_URL="mysql://..." npx tsx scripts/restore-mariadb-staging.ts <archive.json.gz.enc> --confirm-staging-db=<staging_db_name>'
    );
    process.exit(1);
  }

  const parsedUrl = new URL(stagingUrl);
  const targetDb = parsedUrl.pathname.replace(/^\//, '').trim();
  if (
    !targetDb ||
    targetDb !== confirmedDb ||
    FORBIDDEN_PROD_DBS.includes(targetDb.toLowerCase()) ||
    stagingUrl === process.env.DATABASE_URL
  ) {
    console.error(`SAFETY ABORT: Refusing to restore into '${targetDb}'. Must be an isolated non-production staging database.`);
    process.exit(2);
  }

  const abs = path.resolve(archiveArg);
  const raw = fs.readFileSync(abs);
  const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
  const key = deriveAesKey();
  const snapshot = JSON.parse(zlib.gunzipSync(decryptBuffer(raw, key)).toString('utf8'));

  const conn = await mysql.createConnection(stagingUrl);
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    const tables = snapshot.tables as Record<string, any[]>;
    const summary: Record<string, { expected: number; restored: number }> = {};

    for (const [tableName, rows] of Object.entries(tables)) {
      if (!/^[a-zA-Z0-9_]+$/.test(tableName) || tableName === '_prisma_migrations') continue;
      if (!Array.isArray(rows) || rows.length === 0) {
        summary[tableName] = { expected: 0, restored: 0 };
        continue;
      }
      await conn.query(`DELETE FROM \`${tableName}\``);
      const cols = Object.keys(rows[0]).filter((c) => /^[a-zA-Z0-9_]+$/.test(c));
      const colList = cols.map((c) => `\`${c}\``).join(', ');
      const placeholders = cols.map(() => '?').join(', ');
      const sql = `INSERT INTO \`${tableName}\` (${colList}) VALUES (${placeholders})`;
      for (const r of rows) {
        await conn.execute(sql, cols.map((c) => reviveValue(r[c])));
      }
      const [cntRows]: any = await conn.query(`SELECT COUNT(*) AS cnt FROM \`${tableName}\``);
      summary[tableName] = { expected: rows.length, restored: Number(cntRows?.[0]?.cnt || 0) };
    }

    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    const mismatches = Object.entries(summary).filter(([, s]) => s.expected !== s.restored);
    console.log(
      JSON.stringify(
        {
          ok: mismatches.length === 0,
          targetDb,
          archiveSha256: sha256,
          tablesProcessed: Object.keys(summary).length,
          mismatches,
        },
        null,
        2
      )
    );
    if (mismatches.length > 0) process.exit(3);
  } finally {
    await conn.end();
  }
}

main().catch((e) => {
  console.error('Staging restore failed:', e?.message || e);
  process.exit(1);
});
