import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { mongoUri } from './mongoSource';
import { getPrisma, disconnectPrisma } from '../../server/prisma';

export async function reconcileDatabases(reportPath = path.resolve(process.cwd(), 'scripts/migration/reports/reconciliation_report.json')) {
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  const conn = await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  const db = conn.connection.db!;
  const prisma = getPrisma();

  const pairs = [
    { entity: 'branches', mongo: () => db.collection('branches').countDocuments({}), sql: () => prisma.branch.count() },
    { entity: 'users', mongo: () => db.collection('users').countDocuments({}), sql: () => prisma.staffUser.count() },
    { entity: 'customers', mongo: () => db.collection('customers').countDocuments({}), sql: () => prisma.customer.count() },
    { entity: 'orders', mongo: () => db.collection('orders').countDocuments({}), sql: () => prisma.order.count() },
    { entity: 'payments', mongo: () => db.collection('payments').countDocuments({}), sql: () => prisma.payment.count() },
    { entity: 'catalogproducts', mongo: () => db.collection('catalogproducts').countDocuments({}), sql: () => prisma.catalogProduct.count() },
    { entity: 'media_assets', mongo: () => db.collection('media_assets').countDocuments({}), sql: () => prisma.mediaAsset.count() },
    { entity: 'tailors', mongo: () => db.collection('tailors').countDocuments({}), sql: () => prisma.tailor.count() },
    { entity: 'production_jobs', mongo: () => db.collection('production_jobs').countDocuments({}), sql: () => prisma.productionJob.count() },
    { entity: 'orderchecklisttasks', mongo: () => db.collection('orderchecklisttasks').countDocuments({}), sql: () => prisma.orderChecklistTask.count() },
    { entity: 'operationalalerts', mongo: () => db.collection('operationalalerts').countDocuments({}), sql: () => prisma.operationalAlert.count() },
  ];

  const results: Array<{ entity: string; mongoCount: number; mysqlCount: number; match: boolean }> = [];
  for (const p of pairs) {
    const [mongoCount, mysqlCount] = await Promise.all([p.mongo(), p.sql()]);
    results.push({ entity: p.entity, mongoCount, mysqlCount, match: mongoCount === mysqlCount });
  }

  // Order billing sum parity check
  const mongoOrders = await db.collection('orders').find({}, { projection: { id: 1, 'billing.grandTotal': 1, 'billing.amountPaid': 1 } }).toArray();
  const sqlOrders = await prisma.order.findMany({ select: { id: true, grandTotal: true, amountPaid: true } });
  const mongoGrandTotal = mongoOrders.reduce((s, o) => s + Number(o.billing?.grandTotal || 0), 0);
  const sqlGrandTotal = sqlOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
  const mongoPaidTotal = mongoOrders.reduce((s, o) => s + Number(o.billing?.amountPaid || 0), 0);
  const sqlPaidTotal = sqlOrders.reduce((s, o) => s + Number(o.amountPaid || 0), 0);

  const report = {
    reconciledAt: new Date().toISOString(),
    allCountsMatch: results.every((r) => r.match),
    entityCounts: results,
    financialParity: {
      mongoGrandTotal: Number(mongoGrandTotal.toFixed(2)),
      mysqlGrandTotal: Number(sqlGrandTotal.toFixed(2)),
      grandTotalMatch: Math.abs(mongoGrandTotal - sqlGrandTotal) < 0.01,
      mongoPaidTotal: Number(mongoPaidTotal.toFixed(2)),
      mysqlPaidTotal: Number(sqlPaidTotal.toFixed(2)),
      paidTotalMatch: Math.abs(mongoPaidTotal - sqlPaidTotal) < 0.01,
    },
  };

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  await mongoose.disconnect();
  await disconnectPrisma();
  return report;
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  reconcileDatabases()
    .then((report) => {
      console.log('Reconciliation complete:', JSON.stringify(report, null, 2));
    })
    .catch(async (err) => {
      console.error('Reconciliation failed:', err);
      await disconnectPrisma();
      process.exit(1);
    });
}
