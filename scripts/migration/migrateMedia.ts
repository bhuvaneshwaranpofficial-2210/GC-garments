import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getPrisma, disconnectPrisma } from '../../server/prisma';
import {
  buildMediaFileKey,
  detectImageMimeFromBytes,
  resolveMediaStorageRoot,
  writeMediaBinaryAtomic,
  type MediaCategoryType,
} from '../../server/services/mediaStorageService';

const DEFAULT_SNAPSHOT_DIR = path.resolve(process.cwd(), 'scripts/migration/snapshots/latest');

export async function migrateMediaToFilesystem(
  snapshotDir = DEFAULT_SNAPSHOT_DIR,
  reportPath = path.resolve(process.cwd(), 'scripts/migration/reports/media_migration_report.json')
) {
  const prisma = getPrisma();
  const root = resolveMediaStorageRoot();
  fs.mkdirSync(root, { recursive: true, mode: 0o750 });
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });

  const mediaJsonPath = path.join(snapshotDir, 'media_assets.json');
  if (!fs.existsSync(mediaJsonPath)) {
    throw new Error(`Missing exported media_assets.json at ${mediaJsonPath}. Run exportMongo.ts first.`);
  }
  const assets: any[] = JSON.parse(fs.readFileSync(mediaJsonPath, 'utf8'));
  const binDir = path.join(snapshotDir, 'media_binaries');

  const results: Array<{
    fileId: string;
    fileKey: string;
    sourceSha256: string;
    destSha256: string;
    fileSize: number;
    matched: boolean;
    error?: string;
  }> = [];

  for (const doc of assets) {
    const fileId = String(doc.fileId);
    const binPath = path.join(binDir, `${fileId}.bin`);
    if (!fs.existsSync(binPath)) {
      results.push({
        fileId,
        fileKey: '',
        sourceSha256: String(doc.checksum || ''),
        destSha256: '',
        fileSize: 0,
        matched: false,
        error: 'Missing binary file in snapshot',
      });
      continue;
    }

    const buf = fs.readFileSync(binPath);
    const sourceSha256 = crypto.createHash('sha256').update(buf).digest('hex');
    const detectedMime = detectImageMimeFromBytes(buf) || 'image/jpeg';
    const category = (doc.category || 'ORDER_REFERENCE') as MediaCategoryType;
    const uploadedAt = doc.uploadedAt ? new Date(doc.uploadedAt) : new Date();
    const fileKey = buildMediaFileKey(category, fileId, detectedMime, uploadedAt);

    const destPath = writeMediaBinaryAtomic(fileKey, buf, sourceSha256);
    const destBuf = fs.readFileSync(destPath);
    const destSha256 = crypto.createHash('sha256').update(destBuf).digest('hex');
    const matched = sourceSha256 === destSha256 && buf.length === destBuf.length;

    await prisma.mediaAsset.updateMany({
      where: { fileId },
      data: {
        fileKey,
        checksum: destSha256,
        fileSize: destBuf.length,
        mimeType: detectedMime,
        storageType: 'FILESYSTEM',
      },
    });

    results.push({
      fileId,
      fileKey,
      sourceSha256,
      destSha256,
      fileSize: destBuf.length,
      matched,
    });
  }

  // Audit public/ directory to classify static vs bundled assets (Phase 5.7)
  const publicDir = path.resolve(process.cwd(), 'public');
  const publicFiles: Array<{ relativePath: string; size: number; classification: string }> = [];
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const rel = path.relative(publicDir, full).replace(/\\/g, '/');
        const size = fs.statSync(full).size;
        const isBundledUi =
          rel.includes('neck') ||
          rel.includes('measurement') ||
          rel.includes('icon') ||
          rel.endsWith('.svg') ||
          rel.endsWith('.txt') ||
          rel.endsWith('.json') ||
          rel.endsWith('.xml');
        publicFiles.push({
          relativePath: rel,
          size,
          classification: isBundledUi ? 'KEEP_BUNDLED_APP_ASSET' : 'CATALOG_OR_EDITORIAL_CANDIDATE',
        });
      }
    }
  };
  walk(publicDir);

  const report = {
    migratedAt: new Date().toISOString(),
    mediaStorageRoot: root,
    totalSourceAssets: assets.length,
    migratedCount: results.filter((r) => r.matched).length,
    failedCount: results.filter((r) => !r.matched).length,
    totalBytesMigrated: results.reduce((s, r) => s + r.fileSize, 0),
    allChecksumsMatched: results.every((r) => r.matched),
    publicDirectoryAudit: {
      totalFiles: publicFiles.length,
      keptBundledCount: publicFiles.filter((f) => f.classification === 'KEEP_BUNDLED_APP_ASSET').length,
      candidateStaticAssets: publicFiles.filter((f) => f.classification === 'CATALOG_OR_EDITORIAL_CANDIDATE'),
    },
    items: results,
  };

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  await disconnectPrisma();
  return report;
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  migrateMediaToFilesystem()
    .then((r) => {
      console.log(`Media migration complete: ${r.migratedCount}/${r.totalSourceAssets} matched (${r.totalBytesMigrated} bytes).`);
    })
    .catch(async (err) => {
      console.error('Media migration failed:', err);
      await disconnectPrisma();
      process.exit(1);
    });
}
