import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { getPrisma } from '../../server/prisma';

async function run() {
  const prisma = getPrisma();
  const reportLines: string[] = [
    '# ERP & E-Commerce Data Separation Report',
    `Generated: ${new Date().toISOString()}`,
    '',
  ];

  let onlineOrdersMigrated = 0;
  let erpRevenueMigrated = 0;
  let quarantinedCount = 0;
  const quarantined: string[] = [];

  const orders = await prisma.order.findMany({
    include: { customer: true, items: true, payments: true },
  });

  for (const ord of orders) {
    if (ord.channel === 'ONLINE') {
      const custPhone = ord.customer?.primaryPhone || `UNKN-${ord.customerId}`;
      const ccId = `CC-${ord.customerId}`;
      await prisma.commerceCustomer.upsert({
        where: { primaryPhone: custPhone },
        update: {},
        create: {
          customerId: ccId,
          customerName: ord.customer?.customerName || 'Online Customer',
          primaryPhone: custPhone,
        },
      });

      const existingCo = await prisma.commerceOrder.findUnique({ where: { orderId: ord.id } });
      if (!existingCo) {
        await prisma.commerceOrder.create({
          data: {
            orderId: ord.id,
            orderNumber: ord.id,
            customerId: ccId,
            customerName: ord.customer?.customerName || 'Online Customer',
            customerPhone: custPhone,
            status: 'NEW',
            paymentStatus: Number(ord.advancePaid) >= Number(ord.totalAmount) ? 'PAID' : 'PARTIALLY_PAID',
            transferStatus: 'NOT_SENT',
            totalAmount: ord.totalAmount,
            advanceAmount: ord.advancePaid,
            balanceAmount: ord.balanceAmount,
          },
        });
        onlineOrdersMigrated++;
      }
    } else if (ord.channel === 'OFFLINE' || ord.channel === 'WHATSAPP') {
      for (const pay of ord.payments) {
        const entryId = `ERPREV-${pay.id}`;
        const existing = await prisma.erpRevenueLedger.findUnique({ where: { entryId } });
        if (!existing) {
          await prisma.erpRevenueLedger.create({
            data: {
              entryId,
              orderId: ord.id,
              paymentId: pay.id,
              branchId: ord.branchId,
              entryType: 'PHYSICAL_SALE',
              amount: pay.amount,
              paymentMethod: pay.method,
              notes: `Classified from ${ord.channel} order`,
            },
          });
          erpRevenueMigrated++;
        }
      }
    } else {
      quarantinedCount++;
      quarantined.push(`- Order ${ord.id}: unknown channel '${ord.channel}'`);
    }
  }

  reportLines.push(`- Total source orders inspected: ${orders.length}`);
  reportLines.push(`- Online orders classified into commerce_orders: ${onlineOrdersMigrated}`);
  reportLines.push(`- Physical payments classified into erp_revenue_ledger: ${erpRevenueMigrated}`);
  reportLines.push(`- Quarantined ambiguous records: ${quarantinedCount}`);
  if (quarantined.length > 0) {
    reportLines.push('', '## Quarantine List', ...quarantined);
  }

  const outDir = path.resolve(process.cwd(), 'scripts/migration/reports');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'erp_commerce_separation_report.md'), reportLines.join('\n'), 'utf8');
  console.log(reportLines.join('\n'));
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
