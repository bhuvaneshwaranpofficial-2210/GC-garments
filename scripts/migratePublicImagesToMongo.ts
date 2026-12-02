import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { uri } from '../server/db';
import { MediaAssetModel } from '../server/models/MediaAsset';
import { CatalogProductModel } from '../server/models/CatalogProduct';
import { saveBinaryImageToMongo, detectImageMimeFromBytes } from '../server/services/mediaStorageService';

dotenv.config();

const PUBLIC_ROOT = path.resolve(process.cwd(), 'public');
const TARGET_DIRS = ['assets', 'images'];
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function walkDir(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkDir(full));
    } else if (IMAGE_EXTS.has(path.extname(entry.name).toLowerCase())) {
      results.push(full);
    }
  }
  return results;
}

async function run() {
  if (uri.includes('<db_password>')) {
    console.error('Missing DB_PASSWORD in .env');
    process.exit(1);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log('✓ Connected to MongoDB Atlas for public image migration');

  const files = TARGET_DIRS.flatMap((d) => walkDir(path.join(PUBLIC_ROOT, d)));
  console.log(`Found ${files.length} image files in public/assets and public/images`);

  const pathToMediaUrl = new Map<string, string>();
  let uploadedCount = 0;
  let reusedCount = 0;

  for (const fullPath of files) {
    const relPath = '/' + path.relative(PUBLIC_ROOT, fullPath).replace(/\\/g, '/');
    const buffer = fs.readFileSync(fullPath);
    if (!detectImageMimeFromBytes(buffer)) {
      console.warn(`Skipping invalid image bytes: ${relPath}`);
      continue;
    }

    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
    const existing = await MediaAssetModel.findOne({ checksum, isDeleted: false }).lean();
    if (existing) {
      // Ensure title records the legacy path for lookup
      if (!existing.title || !existing.title.includes(relPath)) {
        await MediaAssetModel.updateOne(
          { fileId: existing.fileId },
          { $set: { title: relPath } }
        );
      }
      pathToMediaUrl.set(relPath, `/api/media/${encodeURIComponent(existing.fileId)}`);
      reusedCount += 1;
      continue;
    }

    const saved = await saveBinaryImageToMongo({
      buffer,
      originalFilename: path.basename(fullPath),
      uploadedBy: 'MIGRATION_SCRIPT',
      branchId: 'BR-001',
      category: 'CATALOG_PRODUCT',
      title: relPath,
      notes: `Migrated from ${relPath}`,
    });
    pathToMediaUrl.set(relPath, saved.url);
    uploadedCount += 1;
  }

  // Update CatalogProductModel URLs to point to /api/media/:fileId
  const products = await CatalogProductModel.find({});
  let updatedProducts = 0;
  for (const prod of products) {
    let changed = false;
    if (Array.isArray(prod.images)) {
      prod.images = prod.images.map((imgUrl: string) => {
        const mapped = pathToMediaUrl.get(imgUrl);
        if (mapped) {
          changed = true;
          return mapped;
        }
        return imgUrl;
      });
    }
    if (changed) {
      await prod.save();
      updatedProducts += 1;
    }
  }

  console.log(
    `✓ Migration complete: ${uploadedCount} uploaded, ${reusedCount} reused, ${updatedProducts} catalog products updated.`
  );
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
