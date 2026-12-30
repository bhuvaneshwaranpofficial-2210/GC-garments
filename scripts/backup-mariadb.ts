/**
 * Giriraj City Garments — Full All-Tables Encrypted MariaDB Backup & Verifier
 *
 * Strictly READ-ONLY against MariaDB.
 * Captures ALL tables in the active schema (100+ tables), compresses with gzip,
 * encrypts with AES-256-GCM (BACKUP_ENCRYPTION_KEY), writes SHA-256 manifest,
 * and optionally uploads off-site to Backblaze B2 (`backups/db/...`).
 *
 * Usage:
 *   npm run backup:db                     # local encrypted full backup
 *   npm run backup:db -- --upload-b2      # local + off-site Backblaze B2 upload
 *   npm run backup:db -- --verify <path>  # decrypt & verify backup integrity (no DB write)
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { getPrisma } from '../server/prisma';
import { isB2Enabled, b2PutObject } from '../server/services/backblazeB2Client';

const BACKUP_DIR = path.resolve(
  process.env.STAGE4_BACKUP_DIR || path.join(process.cwd(), '.private_backups', 'full')
);

function deriveAesKey(): Buffer {
  const raw = String(process.env.BACKUP_ENCRYPTION_KEY || '').trim();
  if (!raw || raw.length < 16) {
    throw new Error('BACKUP_ENCRYPTION_KEY (>= 16 chars) is required for encrypted backups.');
  }
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

function encryptBuffer(plain: Buffer, key: Buffer): Buffer {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Format: [4B magic "GCGB"][12B iv][16B authTag][ciphertext]
  return Buffer.concat([Buffer.from('GCGB', 'ascii'), iv, tag, enc]);
}

function decryptBuffer(payload: Buffer, key: Buffer): Buffer {
  const magic = payload.subarray(0, 4).toString('ascii');
  if (magic !== 'GCGB') throw new Error('Invalid backup archive header (expected GCGB).');
  const iv = payload.subarray(4, 16);
  const tag = payload.subarray(16, 32);
  const ciphertext = payload.subarray(32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function jsonSafeReplacer(_key: string, value: unknown): unknown {
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Buffer || value instanceof Uint8Array) {
    return { __type: 'Buffer', base64: Buffer.from(value).toString('base64') };
  }
  return value;
}

async function verifyBackupArchive(archivePath: string): Promise<void> {
  const abs = path.resolve(archivePath);
  const raw = fs.readFileSync(abs);
  const actualSha256 = crypto.createHash('sha256').update(raw).digest('hex');
  const manifestPath = `${abs}.manifest.json`;
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest.encryptedSha256 !== actualSha256) {
      throw new Error(`SHA-256 mismatch! Expected ${manifest.encryptedSha256}, got ${actualSha256}`);
    }
  }
  const key = deriveAesKey();
  const gz = decryptBuffer(raw, key);
  const jsonBuf = zlib.gunzipSync(gz);
  const snapshot = JSON.parse(jsonBuf.toString('utf8'));
  const tableNames = Object.keys(snapshot.tables || {});
  const totalRows = tableNames.reduce((sum, t) => sum + (Array.isArray(snapshot.tables[t]) ? snapshot.tables[t].length : 0), 0);
  console.log(
    JSON.stringify(
      {
        ok: true,
        verified: true,
        archive: abs,
        encryptedSha256: actualSha256,
        createdAt: snapshot.createdAt,
        database: snapshot.database,
        tableCount: tableNames.length,
        totalRows,
      },
      null,
      2
    )
  );
}

async function runFullBackup(uploadToB2: boolean): Promise<void> {
  const key = deriveAesKey();
  const prisma = getPrisma();
  fs.mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o750 });

  const dbNameRows = await prisma.$queryRaw<Array<{ db: string }>>`SELECT DATABASE() AS db`;
  const database = dbNameRows?.[0]?.db || 'unknown';
  const tableRows = await prisma.$queryRaw<Array<{ TABLE_NAME: string }>>`
    SELECT TABLE_NAME FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
    ORDER BY TABLE_NAME ASC
  `;

  const tables: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  let totalRows = 0;

  for (const row of tableRows) {
    const name = String(row.TABLE_NAME || '').trim();
    if (!/^[a-zA-Z0-9_]+$/.test(name)) continue;
    const rows = await prisma.$queryRawUnsafe<unknown[]>(`SELECT * FROM \`${name}\``);
    tables[name] = rows;
    counts[name] = rows.length;
    totalRows += rows.length;
  }

  const createdAt = new Date().toISOString();
  const stamp = createdAt.replace(/[:.]/g, '-');
  const payload = {
    version: 2,
    application: 'giriraj-garments-erp',
    database,
    createdAt,
    tableCount: Object.keys(tables).length,
    totalRows,
    counts,
    tables,
  };

  const jsonBuf = Buffer.from(JSON.stringify(payload, jsonSafeReplacer), 'utf8');
  const gzBuf = zlib.gzipSync(jsonBuf, { level: 6 });
  const encBuf = encryptBuffer(gzBuf, key);
  const encryptedSha256 = crypto.createHash('sha256').update(encBuf).digest('hex');

  const filename = `gcg-full-backup-${stamp}.json.gz.enc`;
  const archivePath = path.join(BACKUP_DIR, filename);
  const tmpPath = `${archivePath}.tmp`;
  fs.writeFileSync(tmpPath, encBuf, { mode: 0o640 });
  fs.renameSync(tmpPath, archivePath);

  let b2Uploaded = false;
  let b2Key: string | null = null;
  if (uploadToB2 && isB2Enabled()) {
    b2Key = `backups/db/${createdAt.slice(0, 7)}/${filename}`;
    await b2PutObject(b2Key, encBuf, 'application/octet-stream', {
      'backup-database': database,
      'backup-tables': String(Object.keys(tables).length),
      'backup-rows': String(totalRows),
    });
    b2Uploaded = true;
  }

  const manifest = {
    version: 2,
    createdAt,
    database,
    filename,
    tableCount: Object.keys(tables).length,
    totalRows,
    plainBytes: jsonBuf.length,
    gzipBytes: gzBuf.length,
    encryptedBytes: encBuf.length,
    encryptedSha256,
    b2Uploaded,
    b2Key,
  };
  fs.writeFileSync(`${archivePath}.manifest.json`, JSON.stringify(manifest, null, 2), { mode: 0o640 });

  await prisma.$disconnect();
  console.log(JSON.stringify({ ok: true, archivePath, ...manifest }, null, 2));
}

async function main() {
  const args = process.argv.slice(2);
  const verifyIdx = args.indexOf('--verify');
  if (verifyIdx >= 0 && args[verifyIdx + 1]) {
    await verifyBackupArchive(args[verifyIdx + 1]);
    return;
  }
  const uploadToB2 = args.includes('--upload-b2');
  await runFullBackup(uploadToB2);
}

main().catch((err) => {
  console.error('Backup failed:', err?.message || err);
  process.exit(1);
});
