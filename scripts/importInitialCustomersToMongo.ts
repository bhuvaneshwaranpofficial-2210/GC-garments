/**
 * Controlled, idempotent server-side customer reconciliation & import script.
 * - Defaults to DRY-RUN mode (no DB writes unless `--apply` is explicitly passed).
 * - Never prints customer PII (names, phones, addresses) to stdout/logs.
 * - Preserves existing/newer MongoDB records (insert-only for missing customerIds, optional safe oldRNo backfill only when blank).
 *
 * Usage:
 *   npx tsx scripts/importInitialCustomersToMongo.ts --dry-run
 *   npx tsx scripts/importInitialCustomersToMongo.ts --apply
 */
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { CustomerModel } from '../server/models/Customer';
import { CatalogProductModel } from '../server/models/CatalogProduct';

dotenv.config();

async function main() {
  const applyMode = process.argv.includes('--apply');
  const sourcePath = path.resolve(process.cwd(), 'src', 'data', 'initialCustomers.json');

  if (!fs.existsSync(sourcePath)) {
    console.error('Source file not found:', sourcePath);
    process.exit(1);
  }

  const rawText = fs.readFileSync(sourcePath, 'utf8');
  const rawRecords: any[] = JSON.parse(rawText);
  if (!Array.isArray(rawRecords)) {
    console.error('Source JSON is not an array');
    process.exit(1);
  }

  // Deduplicate source records by normalized customerId, preserving first occurrence
  const sourceById = new Map<string, any>();
  let skippedInvalidId = 0;
  let duplicateIdsInJson = 0;

  for (const rec of rawRecords) {
    const cid = String(rec?.customerId || '').trim();
    if (!cid) {
      skippedInvalidId++;
      continue;
    }
    const key = cid.toUpperCase();
    if (sourceById.has(key)) {
      duplicateIdsInJson++;
      continue;
    }
    sourceById.set(key, { ...rec, customerId: cid });
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not configured in environment.');
    process.exit(1);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });

  const existingDocs = await CustomerModel.find({}, { customerId: 1, oldRNo: 1, _id: 0 }).lean();
  const dbMap = new Map<string, { customerId: string; oldRNo?: string }>();
  for (const doc of existingDocs) {
    const key = String(doc.customerId || '').trim().toUpperCase();
    if (key) dbMap.set(key, doc as any);
  }

  const missingInDb: any[] = [];
  const needsOldRNoBackfill: Array<{ customerId: string; oldRNo: string }> = [];
  let alreadyInDb = 0;

  for (const [key, rec] of sourceById.entries()) {
    const existing = dbMap.get(key);
    if (!existing) {
      missingInDb.push(rec);
    } else {
      alreadyInDb++;
      if (rec.oldRNo && !existing.oldRNo) {
        needsOldRNoBackfill.push({ customerId: existing.customerId, oldRNo: String(rec.oldRNo) });
      }
    }
  }

  const extraInDb = [...dbMap.keys()].filter((k) => !sourceById.has(k)).length;

  // Also check catalog products for any legacy /uploads/catalog references
  const catalogItems = await CatalogProductModel.find({}, { id: 1, images: 1, _id: 0 }).lean();
  const catalogDiskUploadRefs = catalogItems.filter(
    (p: any) =>
      Array.isArray(p.images) &&
      p.images.some((img: any) => String(img?.url || img || '').includes('/uploads/catalog'))
  ).length;

  const summary = {
    mode: applyMode ? 'APPLY' : 'DRY_RUN',
    jsonTotalRows: rawRecords.length,
    jsonUniqueCustomerIds: sourceById.size,
    jsonDuplicateIdsSkipped: duplicateIdsInJson,
    jsonInvalidIdSkipped: skippedInvalidId,
    dbTotalDocsBefore: existingDocs.length,
    dbUniqueCustomerIdsBefore: dbMap.size,
    alreadyPresentInDb: alreadyInDb,
    missingInDbCount: missingInDb.length,
    extraInDbOnlyCount: extraInDb,
    oldRNoBackfillEligibleCount: needsOldRNoBackfill.length,
    catalogTotalProducts: catalogItems.length,
    catalogDiskUploadRefs,
    insertedCount: 0,
    oldRNoUpdatedCount: 0,
  };

  if (applyMode && missingInDb.length > 0) {
    const ops = missingInDb.map((rec) => ({
      updateOne: {
        filter: { customerId: rec.customerId },
        update: {
          $setOnInsert: {
            ...rec,
            createdAt: rec.createdAt ? new Date(rec.createdAt) : new Date(),
            updatedAt: new Date(),
          },
        },
        upsert: true,
      },
    }));
    const res = await CustomerModel.bulkWrite(ops, { ordered: false });
    summary.insertedCount = res.upsertedCount || 0;
  }

  if (applyMode && needsOldRNoBackfill.length > 0) {
    const ops = needsOldRNoBackfill.map((item) => ({
      updateOne: {
        filter: { customerId: item.customerId, $or: [{ oldRNo: { $exists: false } }, { oldRNo: '' }] },
        update: { $set: { oldRNo: item.oldRNo } },
      },
    }));
    const res = await CustomerModel.bulkWrite(ops, { ordered: false });
    summary.oldRNoUpdatedCount = res.modifiedCount || 0;
  }

  console.log(JSON.stringify(summary, null, 2));
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Reconciliation script error:', err?.message || err);
  process.exit(1);
});
