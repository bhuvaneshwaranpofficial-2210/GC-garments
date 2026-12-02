import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { mongoUri } from './mongoSource';

export function normalizePhone10(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const digits = value.replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits.length > 0 ? digits : null;
}

export async function validateSourceMongo(outputDir = path.resolve(process.cwd(), 'scripts/migration/reports')) {
  fs.mkdirSync(outputDir, { recursive: true });
  const conn = await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  const db = conn.connection.db!;

  const collections = await db.listCollections().toArray();
  const collectionCounts: Record<string, number> = {};
  let totalDocs = 0;
  for (const col of collections.sort((a, b) => a.name.localeCompare(b.name))) {
    const count = await db.collection(col.name).countDocuments({});
    collectionCounts[col.name] = count;
    totalDocs += count;
  }

  const customers = await db.collection('customers').find({}).toArray();
  const customerIdSet = new Set(customers.map((c) => String(c.customerId || '').trim()).filter(Boolean));

  const phoneOwners = new Map<string, Array<{ customerId: string; customerName: string; isArchived: boolean }>>();
  for (const c of customers) {
    const cid = String(c.customerId || '').trim();
    const cname = String(c.customerName || '');
    const isArchived = Boolean(c.isArchived);
    const rawList = [c.primaryPhone, c.secondaryPhone, ...(Array.isArray(c.additionalPhones) ? c.additionalPhones : [])];
    const seen = new Set<string>();
    for (const raw of rawList) {
      const norm = normalizePhone10(raw);
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      const arr = phoneOwners.get(norm) || [];
      arr.push({ customerId: cid, customerName: cname, isArchived });
      phoneOwners.set(norm, arr);
    }
  }

  const duplicatePhones = [...phoneOwners.entries()]
    .filter(([, owners]) => owners.length > 1)
    .map(([normalized10, owners]) => ({
      normalized10Masked: `******${normalized10.slice(-4)}`,
      ownerCount: owners.length,
      customerIds: owners.map((o) => o.customerId),
      allArchived: owners.every((o) => o.isArchived),
    }));

  const orders = await db.collection('orders').find({}).toArray();
  const orderIdSet = new Set(orders.map((o) => String(o.id || '').trim()).filter(Boolean));

  const orphanOrderCustomers = orders
    .filter((o) => o.customer?.customerId && !customerIdSet.has(String(o.customer.customerId).trim()))
    .map((o) => ({
      orderId: o.id,
      rawCustomerId: o.customer?.customerId,
      orderSource: o.orderSource || 'OFFLINE',
    }));

  const payments = await db.collection('payments').find({}).toArray();
  const orphanPaymentOrders = payments.filter((p) => p.orderId && !orderIdSet.has(String(p.orderId).trim())).map((p) => p.paymentId);

  const mediaAssets = await db.collection('media_assets').find({}, { projection: { data: 0 } }).toArray();
  const orphanMediaOrders = mediaAssets.filter((m) => m.orderId && !orderIdSet.has(String(m.orderId).trim())).map((m) => m.fileId);

  const summary = {
    generatedAt: new Date().toISOString(),
    databaseName: conn.connection.name,
    totalCollections: collections.length,
    populatedCollections: Object.values(collectionCounts).filter((n) => n > 0).length,
    totalDocuments: totalDocs,
    collectionCounts,
    phoneUniqueness: {
      unique10DigitPhones: phoneOwners.size,
      duplicatePhoneGroupsCount: duplicatePhones.length,
    },
    orphans: {
      orderCustomersCount: orphanOrderCustomers.length,
      paymentOrdersCount: orphanPaymentOrders.length,
      mediaOrdersCount: orphanMediaOrders.length,
    },
  };

  fs.writeFileSync(path.join(outputDir, 'source_inventory_report.json'), JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(outputDir, 'duplicate_phones_report.json'), JSON.stringify({
    generatedAt: summary.generatedAt,
    totalConflictGroups: duplicatePhones.length,
    note: 'Customers sharing household/family numbers are preserved separately; no automatic merge or deletion performed.',
    conflicts: duplicatePhones,
  }, null, 2));
  fs.writeFileSync(path.join(outputDir, 'orphan_relationships_report.json'), JSON.stringify({
    generatedAt: summary.generatedAt,
    orphanOrderCustomers,
    orphanPaymentOrders,
    orphanMediaOrders,
  }, null, 2));

  await mongoose.disconnect();
  return summary;
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  validateSourceMongo()
    .then((summary) => {
      console.log('Source validation complete:', JSON.stringify(summary, null, 2));
    })
    .catch((err) => {
      console.error('Source validation failed:', err);
      process.exit(1);
    });
}
