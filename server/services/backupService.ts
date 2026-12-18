import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getPrisma } from '../prisma';

const BACKUP_STATUS_KEY = 'STAGE4_BACKUP_STATUS';

export interface BackupRunRecord {
  backupId: string;
  createdAt: string;
  source: 'SCHEDULER' | 'MANUAL' | 'TEST';
  actor: string;
  directoryName: string;
  totalBytes: number;
  mediaFileCount: number;
  tableCounts: Record<string, number>;
  verified: boolean;
  verifiedAt: string | null;
  prunedBackups: string[];
  status: 'VERIFIED' | 'FAILED';
  error?: string;
}

function sha256File(filePath: string): string {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function resolveBackupEncryptionKey(): Buffer | null {
  const raw = String(process.env.BACKUP_ENCRYPTION_KEY || '').trim();
  if (!raw) return null;
  if (/^[a-fA-F0-9]{64}$/.test(raw)) return Buffer.from(raw, 'hex');
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

function encryptSnapshotPayload(plaintext: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    alg: 'aes-256-gcm',
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    data: encrypted.toString('base64'),
  });
}

function decryptSnapshotPayload(payload: string, key: Buffer): string {
  const parsed = JSON.parse(payload);
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(String(parsed.iv || ''), 'hex'),
    { authTagLength: 16 }
  );
  decipher.setAuthTag(Buffer.from(String(parsed.tag || ''), 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(String(parsed.data || ''), 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

function copyDirectoryRecursive(srcDir: string, destDir: string): string[] {
  const copied: string[] = [];
  if (!fs.existsSync(srcDir)) return copied;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copied.push(...copyDirectoryRecursive(srcPath, destPath));
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      copied.push(destPath);
    }
  }
  return copied;
}

export function getBackupRootDir(customBaseDir?: string): string {
  return path.resolve(customBaseDir || process.env.STAGE4_BACKUP_DIR || path.join(process.cwd(), '.private_backups'));
}

export async function verifyBackupIntegrity(
  backupId: string,
  customBaseDir?: string
): Promise<{ ok: boolean; backupId: string; checkedFiles: number; error?: string }> {
  try {
    const root = getBackupRootDir(customBaseDir);
    const safeId = path.basename(String(backupId || '').trim());
    const backupDir = path.join(root, safeId);
    const manifestPath = path.join(backupDir, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      return { ok: false, backupId: safeId, checkedFiles: 0, error: 'manifest.json missing' };
    }

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const checksums = manifest?.checksums as Record<string, string> | undefined;
    if (!checksums || typeof checksums !== 'object') {
      return { ok: false, backupId: safeId, checkedFiles: 0, error: 'Manifest checksums missing' };
    }

    const snapshotEncPath = path.join(backupDir, 'database-snapshot.json.enc');
    const snapshotPlainPath = path.join(backupDir, 'database-snapshot.json');
    let snapshotText = '';
    if (manifest?.encrypted && fs.existsSync(snapshotEncPath)) {
      const key = resolveBackupEncryptionKey();
      if (!key) {
        return { ok: false, backupId: safeId, checkedFiles: 0, error: 'Encrypted backup requires BACKUP_ENCRYPTION_KEY' };
      }
      snapshotText = decryptSnapshotPayload(fs.readFileSync(snapshotEncPath, 'utf8'), key);
    } else if (fs.existsSync(snapshotPlainPath)) {
      snapshotText = fs.readFileSync(snapshotPlainPath, 'utf8');
    } else {
      return { ok: false, backupId: safeId, checkedFiles: 0, error: 'database-snapshot missing' };
    }

    // Dry-run restore validation: parse snapshot JSON & confirm expected shape
    const snapshot = JSON.parse(snapshotText);
    if (!snapshot || typeof snapshot !== 'object' || !snapshot.tables) {
      return { ok: false, backupId: safeId, checkedFiles: 0, error: 'Snapshot tables object invalid' };
    }

    let checkedFiles = 0;
    for (const [relPath, expectedHash] of Object.entries(checksums)) {
      const fullPath = path.join(backupDir, relPath);
      if (!fs.existsSync(fullPath)) {
        return { ok: false, backupId: safeId, checkedFiles, error: `Missing backed up file: ${relPath}` };
      }
      const actualHash = sha256File(fullPath);
      if (actualHash !== expectedHash) {
        return { ok: false, backupId: safeId, checkedFiles, error: `Checksum mismatch for ${relPath}` };
      }
      checkedFiles++;
    }

    manifest.verified = true;
    manifest.verifiedAt = new Date().toISOString();
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

    return { ok: true, backupId: safeId, checkedFiles };
  } catch (err: any) {
    return {
      ok: false,
      backupId,
      checkedFiles: 0,
      error: err?.message || 'Backup integrity verification failed',
    };
  }
}

export async function runAutomatedBackup(options: {
  source?: 'SCHEDULER' | 'MANUAL' | 'TEST';
  actor?: string;
  baseDir?: string;
  mediaDir?: string;
  retentionCount?: number;
  skipDbPersist?: boolean;
} = {}): Promise<{ ok: boolean; run: BackupRunRecord }> {
  const source = options.source || 'SCHEDULER';
  const actor = String(options.actor || 'BACKUP_SCHEDULER').slice(0, 80);
  const retentionCount = Math.max(2, Number(options.retentionCount ?? process.env.BACKUP_RETENTION_COUNT ?? 7));
  const rootDir = getBackupRootDir(options.baseDir);
  const mediaSrcDir = path.resolve(
    options.mediaDir || process.env.LOCAL_MEDIA_ROOT || path.join(process.cwd(), '.local_private_media')
  );

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupId = `backup-${stamp}-${crypto.randomBytes(2).toString('hex')}`;
  const backupDir = path.join(rootDir, backupId);
  fs.mkdirSync(backupDir, { recursive: true });

  const tableCounts: Record<string, number> = {};
  const tables: Record<string, any[]> = {};

  const prisma = getPrisma();
  const tryLoad = async (name: string, fn: () => Promise<any[]>) => {
    try {
      const rows = await fn();
      tables[name] = rows;
      tableCounts[name] = rows.length;
    } catch {
      tables[name] = [];
      tableCounts[name] = 0;
    }
  };

  await tryLoad('customers', () => prisma.customer.findMany({ take: 10000 }));
  await tryLoad('orders', () => prisma.order.findMany({ take: 10000 }));
  await tryLoad('productionJobs', () => prisma.productionJob.findMany({ take: 10000 }));
  await tryLoad('tailors', () => prisma.tailor.findMany({ take: 1000 }));
  await tryLoad('catalogProducts', () => prisma.catalogProduct.findMany({ include: { variants: true }, take: 5000 }));
  await tryLoad('commerceOrders', () => prisma.commerceOrder.findMany({ include: { items: true, payments: true }, take: 10000 }));
  await tryLoad('commerceCustomers', () =>
    prisma.commerceCustomer.findMany({
      select: { customerId: true, customerName: true, primaryPhone: true, email: true, isActive: true, createdAt: true },
      take: 10000,
    })
  );
  await tryLoad('siteContent', () => prisma.siteContent.findMany({ take: 2000 }));

  const encKey = resolveBackupEncryptionKey();
  const snapshotJsonText = JSON.stringify(
    {
      backupId,
      createdAt: new Date().toISOString(),
      schemaVersion: 'stage6',
      tableCounts,
      tables,
    },
    (_k, v) => (typeof v === 'bigint' ? v.toString() : v),
    2
  );
  const snapshotFilename = encKey ? 'database-snapshot.json.enc' : 'database-snapshot.json';
  const snapshotPath = path.join(backupDir, snapshotFilename);
  fs.writeFileSync(
    snapshotPath,
    encKey ? encryptSnapshotPayload(snapshotJsonText, encKey) : snapshotJsonText,
    'utf8'
  );

  const mediaDestDir = path.join(backupDir, 'media');
  const copiedMedia = copyDirectoryRecursive(mediaSrcDir, mediaDestDir);

  const checksums: Record<string, string> = {
    [snapshotFilename]: sha256File(snapshotPath),
  };
  let totalBytes = fs.statSync(snapshotPath).size;

  for (const absFile of copiedMedia) {
    const rel = path.relative(backupDir, absFile).replace(/\\/g, '/');
    checksums[rel] = sha256File(absFile);
    totalBytes += fs.statSync(absFile).size;
  }

  const manifestPath = path.join(backupDir, 'manifest.json');
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        backupId,
        createdAt: new Date().toISOString(),
        source,
        actor,
        encrypted: Boolean(encKey),
        tableCounts,
        mediaFileCount: copiedMedia.length,
        totalBytes,
        verified: false,
        checksums,
      },
      null,
      2
    ),
    'utf8'
  );

  const verification = await verifyBackupIntegrity(backupId, options.baseDir);
  const prunedBackups: string[] = [];

  if (verification.ok) {
    // Prune older verified/stale backup folders ONLY AFTER the new backup passed verification
    const dirs = fs
      .readdirSync(rootDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith('backup-'))
      .map((d) => d.name)
      .sort()
      .reverse();

    for (const oldDir of dirs.slice(retentionCount)) {
      if (oldDir !== backupId) {
        fs.rmSync(path.join(rootDir, oldDir), { recursive: true, force: true });
        prunedBackups.push(oldDir);
      }
    }
  }

  const runRecord: BackupRunRecord = {
    backupId,
    createdAt: new Date().toISOString(),
    source,
    actor,
    directoryName: backupId,
    totalBytes,
    mediaFileCount: copiedMedia.length,
    tableCounts,
    verified: verification.ok,
    verifiedAt: verification.ok ? new Date().toISOString() : null,
    prunedBackups,
    status: verification.ok ? 'VERIFIED' : 'FAILED',
    error: verification.error,
  };

  if (!options.skipDbPersist) {
    try {
      const existing = await prisma.siteContent.findUnique({ where: { key: BACKUP_STATUS_KEY } }).catch(() => null);
      const prevData = (existing?.dataJson as any) || {};
      const prevHistory = Array.isArray(prevData.history) ? prevData.history : [];
      const nextData = {
        lastRun: runRecord,
        retentionCount,
        history: [runRecord, ...prevHistory].slice(0, 20),
      };
      await prisma.siteContent.upsert({
        where: { key: BACKUP_STATUS_KEY },
        update: { dataJson: nextData as any, updatedBy: actor },
        create: {
          key: BACKUP_STATUS_KEY,
          section: 'STAGE4_BACKUP',
          title: 'Automated Database & Media Backup Status',
          dataJson: nextData as any,
          updatedBy: actor,
        },
      });
    } catch {
      // ignore if DB not connected during unit tests
    }
  }

  return { ok: verification.ok, run: runRecord };
}

export async function getBackupStatus(customBaseDir?: string) {
  const rootDir = getBackupRootDir(customBaseDir);
  const localBackups: Array<{ backupId: string; verified: boolean; createdAt: string; totalBytes: number }> = [];
  if (fs.existsSync(rootDir)) {
    const dirs = fs
      .readdirSync(rootDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith('backup-'))
      .map((d) => d.name)
      .sort()
      .reverse()
      .slice(0, 15);
    for (const dir of dirs) {
      const manifestPath = path.join(rootDir, dir, 'manifest.json');
      if (!fs.existsSync(manifestPath)) continue;
      try {
        const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        localBackups.push({
          backupId: m.backupId || dir,
          verified: Boolean(m.verified),
          createdAt: m.createdAt || '',
          totalBytes: Number(m.totalBytes || 0),
        });
      } catch {}
    }
  }

  const prisma = getPrisma();
  const row = await prisma.siteContent.findUnique({ where: { key: BACKUP_STATUS_KEY } }).catch(() => null);
  const data = (row?.dataJson as any) || {};
  return {
    ok: true,
    storageLocation: '.private_backups (private non-public)',
    lastRun: data.lastRun || null,
    retentionCount: Number(data.retentionCount || process.env.BACKUP_RETENTION_COUNT || 7),
    history: Array.isArray(data.history) ? data.history : [],
    localBackups,
  };
}
