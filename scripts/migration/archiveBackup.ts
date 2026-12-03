import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';

const SNAPSHOT_DIR = path.resolve(process.cwd(), 'scripts/migration/snapshots/latest');
const BACKUP_DIR = path.resolve(process.cwd(), 'scripts/migration/backups');

export function createEncryptedArchiveBackup() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const files: Array<{ relPath: string; sha256: string; bytes: number; dataB64: string }> = [];

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const buf = fs.readFileSync(full);
        const relPath = path.relative(SNAPSHOT_DIR, full).replace(/\\/g, '/');
        files.push({
          relPath,
          sha256: crypto.createHash('sha256').update(buf).digest('hex'),
          bytes: buf.length,
          dataB64: buf.toString('base64'),
        });
      }
    }
  };
  walk(SNAPSHOT_DIR);
  files.sort((a, b) => a.relPath.localeCompare(b.relPath));

  const bundleJson = JSON.stringify({
    createdAt: new Date().toISOString(),
    sourceDatabase: 'giriraj_garments',
    fileCount: files.length,
    files,
  });
  const compressed = zlib.gzipSync(Buffer.from(bundleJson, 'utf8'));
  const plaintextSha256 = crypto.createHash('sha256').update(compressed).digest('hex');

  const keyMaterial = process.env.BACKUP_ENCRYPTION_KEY || process.env.JWT_SECRET || 'giriraj-garments-archival-key-2026';
  const key = crypto.createHash('sha256').update(keyMaterial).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const archivePayload = Buffer.concat([
    Buffer.from('GCG1', 'ascii'),
    iv,
    authTag,
    encrypted,
  ]);
  const encPath = path.join(BACKUP_DIR, 'giriraj_garments_mongo_final_backup.enc');
  fs.writeFileSync(encPath, archivePayload);
  const encryptedSha256 = crypto.createHash('sha256').update(archivePayload).digest('hex');

  // Verify restore round-trip immediately
  const rawRead = fs.readFileSync(encPath);
  if (rawRead.subarray(0, 4).toString('ascii') !== 'GCG1') throw new Error('Invalid magic header');
  const rIv = rawRead.subarray(4, 16);
  const rTag = rawRead.subarray(16, 32);
  const rCipher = rawRead.subarray(32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, rIv);
  decipher.setAuthTag(rTag);
  const decryptedGz = Buffer.concat([decipher.update(rCipher), decipher.final()]);
  const decryptedPlaintextSha = crypto.createHash('sha256').update(decryptedGz).digest('hex');
  if (decryptedPlaintextSha !== plaintextSha256) {
    throw new Error('Restore verification SHA-256 mismatch');
  }
  const restoredBundle = JSON.parse(zlib.gunzipSync(decryptedGz).toString('utf8'));
  const manifest = {
    createdAt: new Date().toISOString(),
    sourceDatabase: 'giriraj_garments',
    archiveFile: 'scripts/migration/backups/giriraj_garments_mongo_final_backup.enc',
    algorithm: 'aes-256-gcm + gzip',
    encryptedBytes: archivePayload.length,
    encryptedSha256,
    plaintextGzipSha256: plaintextSha256,
    restoreVerified: true,
    restoredFileCount: restoredBundle.fileCount,
    files: files.map((f) => ({ relPath: f.relPath, bytes: f.bytes, sha256: f.sha256 })),
  };
  fs.writeFileSync(
    path.join(BACKUP_DIR, 'giriraj_garments_mongo_final_manifest.json'),
    JSON.stringify(manifest, null, 2)
  );
  return manifest;
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const m = createEncryptedArchiveBackup();
  console.log('Encrypted archival backup + restore verification complete:', {
    archiveFile: m.archiveFile,
    encryptedBytes: m.encryptedBytes,
    encryptedSha256: m.encryptedSha256,
    restoreVerified: m.restoreVerified,
    restoredFileCount: m.restoredFileCount,
  });
}
