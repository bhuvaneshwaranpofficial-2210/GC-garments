import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  resolveMediaStorageRoot,
  resolveSafeMediaPath,
  detectImageMimeFromBytes,
} from '../server/services/mediaStorageService';
import {
  assertB2Configured,
  buildB2ObjectKey,
  b2PutObject,
  b2HeadObject,
  b2GetObject,
  getSanitizedB2Status,
} from '../server/services/backblazeB2Client';

interface InventoryEntry {
  sourceType: 'PRIVATE_MEDIA_ROOT' | 'PUBLIC_ASSET';
  fileId: string;
  originalFilename: string;
  relativePath: string;
  absolutePath: string;
  category: string;
  subCategory: string;
  mimeType: string;
  fileSize: number;
  sha256: string;
  targetB2Key: string;
  migrationStatus: 'PENDING_MIGRATION' | 'MIGRATED_TO_B2' | 'DUPLICATE_OF_CANONICAL';
  duplicateOf?: string;
}

function walkImages(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkImages(full, out);
    } else if (/\.(png|jpe?g|webp|gif)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function inferPublicCategory(relPath: string): { category: string; subCategory: string } {
  const norm = relPath.replace(/\\/g, '/').toLowerCase();
  if (norm.startsWith('images/')) {
    return { category: 'MEASUREMENT_REFERENCE', subCategory: 'diagrams' };
  }
  if (norm.startsWith('brand/')) {
    return { category: 'BRAND_ASSET', subCategory: 'brand' };
  }
  if (norm.startsWith('assets/fashion/hero/')) {
    return { category: 'HERO_BANNER', subCategory: 'hero' };
  }
  if (norm.startsWith('assets/fashion/categories/')) {
    return { category: 'CATEGORY_BANNER', subCategory: 'categories' };
  }
  if (norm.startsWith('assets/fashion/products/')) {
    const parts = norm.split('/');
    const sub = parts[3] || 'general';
    return { category: 'CATALOG_PRODUCT', subCategory: sub };
  }
  return { category: 'CATALOG_PRODUCT', subCategory: 'general' };
}

function inferPrivateMediaCategory(relPath: string): { category: string; subCategory: string; fileId: string } {
  const norm = relPath.replace(/\\/g, '/');
  const parts = norm.split('/');
  const folder = (parts[0] || '').toLowerCase();
  const base = path.basename(norm, path.extname(norm));
  const map: Record<string, string> = {
    products: 'CATALOG_PRODUCT',
    categories: 'CATEGORY_BANNER',
    hero: 'HERO_BANNER',
    collections: 'COLLECTION_COVER',
    promotions: 'PROMO_BANNER',
    editorial: 'EDITORIAL',
    brand: 'BRAND_ASSET',
    customer_references: 'ORDER_REFERENCE',
    design_studio: 'DESIGN_STUDIO',
    attachments: 'ATTACHMENT',
    inventory_references: 'INVENTORY_REFERENCE',
  };
  return {
    category: map[folder] || 'ATTACHMENT',
    subCategory: folder || 'general',
    fileId: base,
  };
}

export function buildLocalImageInventory() {
  const entries: InventoryEntry[] = [];
  const privateRoot = resolveMediaStorageRoot();
  const publicRoot = path.resolve(process.cwd(), 'public');

  const privateFiles = walkImages(privateRoot);
  for (const abs of privateFiles) {
    const rel = path.relative(privateRoot, abs).replace(/\\/g, '/');
    const buf = fs.readFileSync(abs);
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    const mime = detectImageMimeFromBytes(buf) || 'application/octet-stream';
    const ext = path.extname(abs).replace('.', '').toLowerCase() || 'jpg';
    const meta = inferPrivateMediaCategory(rel);
    const targetB2Key = buildB2ObjectKey({
      category: meta.category,
      fileId: meta.fileId,
      ext,
      subCategory: meta.subCategory,
    });
    entries.push({
      sourceType: 'PRIVATE_MEDIA_ROOT',
      fileId: meta.fileId,
      originalFilename: path.basename(abs),
      relativePath: rel,
      absolutePath: abs,
      category: meta.category,
      subCategory: meta.subCategory,
      mimeType: mime,
      fileSize: buf.length,
      sha256,
      targetB2Key,
      migrationStatus: 'PENDING_MIGRATION',
    });
  }

  const publicFiles = walkImages(publicRoot);
  for (const abs of publicFiles) {
    const rel = path.relative(publicRoot, abs).replace(/\\/g, '/');
    const buf = fs.readFileSync(abs);
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    const mime = detectImageMimeFromBytes(buf) || 'application/octet-stream';
    const ext = path.extname(abs).replace('.', '').toLowerCase() || 'jpg';
    const meta = inferPublicCategory(rel);
    const fileId = path.basename(abs, path.extname(abs));
    const targetB2Key = buildB2ObjectKey({
      category: meta.category,
      fileId,
      ext,
      subCategory: meta.subCategory,
    });
    entries.push({
      sourceType: 'PUBLIC_ASSET',
      fileId,
      originalFilename: path.basename(abs),
      relativePath: `public/${rel}`,
      absolutePath: abs,
      category: meta.category,
      subCategory: meta.subCategory,
      mimeType: mime,
      fileSize: buf.length,
      sha256,
      targetB2Key,
      migrationStatus: 'PENDING_MIGRATION',
    });
  }

  const hashToFirst = new Map<string, InventoryEntry>();
  const duplicateGroups: Array<{ sha256: string; fileSize: number; files: string[] }> = [];
  const dupBuckets = new Map<string, InventoryEntry[]>();

  for (const e of entries) {
    if (!dupBuckets.has(e.sha256)) dupBuckets.set(e.sha256, []);
    dupBuckets.get(e.sha256)!.push(e);
    const first = hashToFirst.get(e.sha256);
    if (first) {
      e.migrationStatus = 'DUPLICATE_OF_CANONICAL';
      e.duplicateOf = first.relativePath;
    } else {
      hashToFirst.set(e.sha256, e);
    }
  }

  for (const [sha, group] of dupBuckets.entries()) {
    if (group.length > 1) {
      duplicateGroups.push({
        sha256: sha,
        fileSize: group[0].fileSize,
        files: group.map((g) => g.relativePath),
      });
    }
  }

  const totalBytes = entries.reduce((s, e) => s + e.fileSize, 0);
  const uniqueBytes = Array.from(hashToFirst.values()).reduce((s, e) => s + e.fileSize, 0);

  return {
    generatedAt: new Date().toISOString(),
    privateMediaRoot: privateRoot,
    totalFiles: entries.length,
    uniqueContentFiles: hashToFirst.size,
    duplicateFileCount: entries.length - hashToFirst.size,
    duplicateGroups,
    totalBytes,
    uniqueBytes,
    entries,
  };
}

async function runSampleOrFullMigration(mode: 'sample' | 'migrate') {
  assertB2Configured();
  const { getPrisma } = await import('../server/prisma');
  const prisma = getPrisma();
  const assets = await prisma.mediaAsset.findMany({
    where: { isDeleted: false, storageType: { not: 'BACKBLAZE_B2' } },
    orderBy: { uploadedAt: 'asc' },
  });

  const toProcess =
    mode === 'sample'
      ? Array.from(
          assets.reduce((map, a) => {
            if (!map.has(a.category)) map.set(a.category, a);
            return map;
          }, new Map<string, (typeof assets)[number]>()).values()
        )
      : assets;

  const seenSha256 = new Set<string>();
  let duplicateSha256Count = 0;
  let migrated = 0;
  let failed = 0;

  for (const asset of toProcess) {
    try {
      const localPath = resolveSafeMediaPath(asset.fileKey);
      if (!fs.existsSync(localPath)) {
        failed += 1;
        console.warn(`MISSING ON DISK: ${asset.fileId} (${asset.fileKey})`);
        continue;
      }
      const buffer = fs.readFileSync(localPath);
      const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
      if (seenSha256.has(sha256)) {
        duplicateSha256Count += 1;
      } else {
        seenSha256.add(sha256);
      }
      const ext = path.extname(asset.fileKey).replace('.', '').toLowerCase() || 'jpg';
      const targetKey = buildB2ObjectKey({
        category: asset.category,
        fileId: asset.fileId,
        ext,
        orderId: asset.legacyOrderId || undefined,
        customerId: asset.legacyCustomerId || undefined,
      });

      await b2PutObject(targetKey, buffer, asset.mimeType, {
        fileid: asset.fileId,
        category: asset.category,
      });
      const head = await b2HeadObject(targetKey);
      if (!head.exists || head.contentLength !== buffer.length) {
        throw new Error(`HeadObject verification mismatch for ${targetKey}`);
      }
      const getBack = await b2GetObject(targetKey);
      const remoteSha = getBack
        ? crypto.createHash('sha256').update(getBack.buffer).digest('hex')
        : '';
      if (remoteSha !== sha256) {
        throw new Error(`SHA-256 verification mismatch for ${targetKey}`);
      }

      await prisma.mediaAsset.update({
        where: { fileId: asset.fileId },
        data: {
          storageType: 'BACKBLAZE_B2',
          fileKey: targetKey,
          checksum: sha256,
        },
      });
      migrated += 1;
    } catch (err: any) {
      failed += 1;
      console.error(`MIGRATION ERROR ${asset.fileId}:`, err?.message || err);
    }
  }

  console.log(
    JSON.stringify({ mode, attempted: toProcess.length, migrated, failed, duplicateSha256Count }, null, 2)
  );
}

async function runVerify() {
  assertB2Configured();
  const { getPrisma } = await import('../server/prisma');
  const prisma = getPrisma();
  const b2Assets = await prisma.mediaAsset.findMany({
    where: { isDeleted: false, storageType: 'BACKBLAZE_B2' },
  });

  let verified = 0;
  let mismatches = 0;
  for (const asset of b2Assets) {
    const head = await b2HeadObject(asset.fileKey);
    if (!head.exists || head.contentLength !== asset.fileSize) {
      mismatches += 1;
      console.error(`VERIFY FAILED: ${asset.fileId} (${asset.fileKey})`);
    } else {
      verified += 1;
    }
  }
  console.log(JSON.stringify({ totalB2Assets: b2Assets.length, verified, mismatches }, null, 2));
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has('--inventory')) {
    const inv = buildLocalImageInventory();
    const summary = {
      generatedAt: inv.generatedAt,
      b2Status: getSanitizedB2Status(),
      privateMediaRoot: inv.privateMediaRoot,
      totalFiles: inv.totalFiles,
      uniqueContentFiles: inv.uniqueContentFiles,
      duplicateFileCount: inv.duplicateFileCount,
      totalBytes: inv.totalBytes,
      uniqueBytes: inv.uniqueBytes,
      duplicateGroups: inv.duplicateGroups,
      categoryBreakdown: inv.entries.reduce((acc: Record<string, { count: number; bytes: number }>, e) => {
        if (!acc[e.category]) acc[e.category] = { count: 0, bytes: 0 };
        acc[e.category].count += 1;
        acc[e.category].bytes += e.fileSize;
        return acc;
      }, {}),
    };
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  if (args.has('--sample')) {
    await runSampleOrFullMigration('sample');
    return;
  }

  if (args.has('--migrate')) {
    await runSampleOrFullMigration('migrate');
    return;
  }

  if (args.has('--verify')) {
    await runVerify();
    return;
  }

  console.log('Usage: npx tsx scripts/migrateMediaToB2.ts [--inventory | --sample | --migrate | --verify]');
}

const isCli =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, '/').endsWith('scripts/migrateMediaToB2.ts');
if (isCli) {
  main()
    .then(() => {
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
