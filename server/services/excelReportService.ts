import ExcelJS from 'exceljs';
import { getPrisma } from '../prisma';
import { AuthPayload } from '../middleware/auth';
import {
  resolveReportingPeriod,
  resolveAllowedBranchIds,
  normalizeOrderDateIso,
  getCustomerIntelligence,
  getIstDateStr,
} from './erpAnalyticsService';

const INR_FMT = '₹#,##0.00';

function styleHeaderRow(sheet: ExcelJS.Worksheet, columnCount: number) {
  const row = sheet.getRow(1);
  row.font = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'EB Garamond', size: 11 };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  row.alignment = { vertical: 'middle', horizontal: 'left' };
  row.height = 24;
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columnCount },
  };
}

export async function generateMultiSheetExcelReport(params: {
  user: AuthPayload;
  period?: string;
  startDate?: string;
  endDate?: string;
  branchId?: string;
}): Promise<{ buffer: Buffer; filename: string; periodLabel: string; sheetNames: string[] }> {
  const prisma = getPrisma();
  const periodInfo = resolveReportingPeriod(params.period, params.startDate, params.endDate);
  const branches = await prisma.branch.findMany({ orderBy: { branchId: 'asc' } });
  const branchMap = new Map(branches.map((b) => [b.branchId, b.name]));
  const { scopedBranches } = resolveAllowedBranchIds(
    params.user,
    branches.map((b) => b.branchId),
    params.branchId
  );

  const [orders, payments, expenses, custIntel, wfRows, jobs] = await Promise.all([
    prisma.order.findMany({
      where: { branchId: { in: scopedBranches } },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
      take: 2500,
    }),
    prisma.payment.findMany({
      where: {
        branchId: { in: scopedBranches },
        paymentDate: { gte: periodInfo.startUtc, lte: periodInfo.endUtc },
      },
      include: { order: { select: { billNumber: true } } },
      orderBy: { paymentDate: 'desc' },
      take: 3000,
    }),
    prisma.erpExpense.findMany({
      where: {
        branchId: { in: scopedBranches },
        incurredAt: { gte: periodInfo.startUtc, lte: periodInfo.endUtc },
      },
      orderBy: { incurredAt: 'desc' },
      take: 2500,
    }),
    getCustomerIntelligence({ user: params.user, branchId: params.branchId }),
    prisma.siteContent.findMany({ where: { section: 'PRODUCTION_WORKFLOW' } }),
    prisma.productionJob.findMany({ orderBy: { updatedAt: 'desc' }, take: 2500 }),
  ]);

  const wfMap = new Map<string, any>(wfRows.map((r) => [r.key.replace(/^PROD_WF_/, ''), r.dataJson]));
  const jobByOrder = new Map<string, (typeof jobs)[number]>();
  for (const j of jobs) {
    if (!jobByOrder.has(j.orderId)) jobByOrder.set(j.orderId, j);
  }

  const periodOrders = orders.filter((o) => {
    const dt = normalizeOrderDateIso(o.orderDateStr, o.createdAt);
    return Boolean(dt && dt >= periodInfo.startIso && dt <= periodInfo.endIso);
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Giriraj City Garments ERP';
  workbook.created = new Date();

  // ── Sheet 1: Order Summary ──────────────────────────────────────────────────
  const s1 = workbook.addWorksheet('Order Summary');
  s1.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 20 },
    { header: 'Customer', key: 'customer', width: 24 },
    { header: 'Branch', key: 'branch', width: 18 },
    { header: 'Garment', key: 'garment', width: 24 },
    { header: 'Order Date', key: 'orderDate', width: 14 },
    { header: 'Delivery Date', key: 'deliveryDate', width: 14 },
    { header: 'Status', key: 'status', width: 20 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Order Amount', key: 'amount', width: 16, style: { numFmt: INR_FMT } },
  ];
  for (const o of periodOrders) {
    const garmentText = (o.items || []).map((i) => `${i.itemName} x${i.quantity}`).join(', ') || 'Bespoke Order';
    s1.addRow({
      orderNumber: o.billNumber || o.id,
      customer: o.customerNameSnap,
      branch: branchMap.get(o.branchId) || o.branchId,
      garment: garmentText,
      orderDate: normalizeOrderDateIso(o.orderDateStr, o.createdAt),
      deliveryDate: normalizeOrderDateIso(o.dueDateStr),
      status: o.status,
      priority: o.priority,
      amount: Number(o.grandTotal || 0),
    });
  }
  const s1Total = s1.addRow({
    orderNumber: 'TOTAL',
    customer: `${periodOrders.length} orders`,
    amount: Number(periodOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0).toFixed(2)),
  });
  s1Total.font = { bold: true };
  styleHeaderRow(s1, 9);

  // ── Sheet 2: Revenue ────────────────────────────────────────────────────────
  const s2 = workbook.addWorksheet('Revenue');
  s2.columns = [
    { header: 'Reporting Date', key: 'date', width: 16 },
    { header: 'Order Number', key: 'orderNumber', width: 18 },
    { header: 'Order Value', key: 'orderValue', width: 16, style: { numFmt: INR_FMT } },
    { header: 'Eligible Revenue', key: 'eligibleRevenue', width: 18, style: { numFmt: INR_FMT } },
    { header: 'Branch', key: 'branch', width: 20 },
  ];
  let revOrderVal = 0;
  let revEligible = 0;
  for (const o of periodOrders) {
    const val = Number(o.grandTotal || 0);
    const cancelled = String(o.status).toUpperCase() === 'CANCELLED';
    const elig = cancelled ? 0 : val;
    revOrderVal += val;
    revEligible += elig;
    s2.addRow({
      date: normalizeOrderDateIso(o.orderDateStr, o.createdAt),
      orderNumber: o.billNumber || o.id,
      orderValue: val,
      eligibleRevenue: elig,
      branch: branchMap.get(o.branchId) || o.branchId,
    });
  }
  const s2Total = s2.addRow({
    date: 'TOTAL',
    orderValue: Number(revOrderVal.toFixed(2)),
    eligibleRevenue: Number(revEligible.toFixed(2)),
  });
  s2Total.font = { bold: true };
  styleHeaderRow(s2, 5);

  // ── Sheet 3: Collections ────────────────────────────────────────────────────
  const s3 = workbook.addWorksheet('Collections');
  s3.columns = [
    { header: 'Transaction ID', key: 'paymentId', width: 24 },
    { header: 'Order Number', key: 'orderNumber', width: 18 },
    { header: 'Payment Date', key: 'paymentDate', width: 15 },
    { header: 'Payment Method', key: 'method', width: 16 },
    { header: 'Amount', key: 'amount', width: 16, style: { numFmt: INR_FMT } },
    { header: 'Reference', key: 'reference', width: 22 },
    { header: 'Status', key: 'status', width: 14 },
  ];
  for (const p of payments) {
    s3.addRow({
      paymentId: p.paymentId,
      orderNumber: p.order?.billNumber || p.orderId,
      paymentDate: getIstDateStr(new Date(p.paymentDate)),
      method: p.paymentMethod,
      amount: Number(p.amount || 0),
      reference: p.transactionReference || '—',
      status: p.paymentStatus,
    });
  }
  const verifiedSum = payments
    .filter((p) => p.paymentStatus === 'VERIFIED')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const s3Total = s3.addRow({
    paymentId: 'TOTAL VERIFIED',
    amount: Number(verifiedSum.toFixed(2)),
  });
  s3Total.font = { bold: true };
  styleHeaderRow(s3, 7);

  // ── Sheet 4: Expenses ───────────────────────────────────────────────────────
  const s4 = workbook.addWorksheet('Expenses');
  s4.columns = [
    { header: 'Expense ID', key: 'expenseId', width: 22 },
    { header: 'Date', key: 'date', width: 15 },
    { header: 'Category', key: 'category', width: 18 },
    { header: 'Branch', key: 'branch', width: 20 },
    { header: 'Description', key: 'description', width: 28 },
    { header: 'Amount', key: 'amount', width: 16, style: { numFmt: INR_FMT } },
  ];
  for (const e of expenses) {
    s4.addRow({
      expenseId: e.expenseId,
      date: getIstDateStr(new Date(e.incurredAt)),
      category: e.category,
      branch: branchMap.get(e.branchId) || e.branchId,
      description: e.description,
      amount: Number(e.amount || 0),
    });
  }
  const s4Total = s4.addRow({
    expenseId: 'TOTAL',
    amount: Number(expenses.reduce((s, e) => s + Number(e.amount || 0), 0).toFixed(2)),
  });
  s4Total.font = { bold: true };
  styleHeaderRow(s4, 6);

  // ── Sheet 5: Outstanding Payments ───────────────────────────────────────────
  const s5 = workbook.addWorksheet('Outstanding Payments');
  s5.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 18 },
    { header: 'Customer', key: 'customer', width: 24 },
    { header: 'Total Amount', key: 'totalAmount', width: 16, style: { numFmt: INR_FMT } },
    { header: 'Amount Received', key: 'amountReceived', width: 16, style: { numFmt: INR_FMT } },
    { header: 'Outstanding Amount', key: 'outstanding', width: 18, style: { numFmt: INR_FMT } },
  ];
  const dueOrders = orders.filter(
    (o) => String(o.status).toUpperCase() !== 'CANCELLED' && Number(o.balanceAmount || 0) > 0
  );
  for (const o of dueOrders) {
    s5.addRow({
      orderNumber: o.billNumber || o.id,
      customer: o.customerNameSnap,
      totalAmount: Number(o.grandTotal || 0),
      amountReceived: Number(o.amountPaid || 0),
      outstanding: Number(o.balanceAmount || 0),
    });
  }
  const s5Total = s5.addRow({
    orderNumber: 'TOTAL',
    totalAmount: Number(dueOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0).toFixed(2)),
    amountReceived: Number(dueOrders.reduce((s, o) => s + Number(o.amountPaid || 0), 0).toFixed(2)),
    outstanding: Number(dueOrders.reduce((s, o) => s + Number(o.balanceAmount || 0), 0).toFixed(2)),
  });
  s5Total.font = { bold: true };
  styleHeaderRow(s5, 5);

  // ── Sheet 6: Branch Performance ─────────────────────────────────────────────
  const s6 = workbook.addWorksheet('Branch Performance');
  s6.columns = [
    { header: 'Branch', key: 'branch', width: 24 },
    { header: 'Order Count', key: 'orderCount', width: 14 },
    { header: 'Collections', key: 'collections', width: 16, style: { numFmt: INR_FMT } },
    { header: 'Expenses', key: 'expenses', width: 16, style: { numFmt: INR_FMT } },
    { header: 'Production Status', key: 'prodStatus', width: 28 },
  ];
  for (const brId of scopedBranches) {
    const brOrders = periodOrders.filter((o) => o.branchId === brId);
    const brCols = payments
      .filter((p) => p.branchId === brId && p.paymentStatus === 'VERIFIED')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const brExp = expenses
      .filter((e) => e.branchId === brId)
      .reduce((s, e) => s + Number(e.amount || 0), 0);
    const activeBr = orders.filter((o) => o.branchId === brId && !['CANCELLED', 'DELIVERED'].includes(String(o.status).toUpperCase())).length;
    const deliveredBr = brOrders.filter((o) => String(o.status).toUpperCase() === 'DELIVERED').length;
    s6.addRow({
      branch: branchMap.get(brId) || brId,
      orderCount: brOrders.length,
      collections: Number(brCols.toFixed(2)),
      expenses: Number(brExp.toFixed(2)),
      prodStatus: `${activeBr} active / ${deliveredBr} delivered in period`,
    });
  }
  styleHeaderRow(s6, 5);

  // ── Sheet 7: Customer Analytics ─────────────────────────────────────────────
  const s7 = workbook.addWorksheet('Customer Analytics');
  s7.columns = [
    { header: 'Customer ID', key: 'customerId', width: 16 },
    { header: 'Customer Name', key: 'customerName', width: 24 },
    { header: 'Eligible Order Count', key: 'eligibleOrders', width: 18 },
    { header: 'Lifetime Value', key: 'ltv', width: 18, style: { numFmt: INR_FMT } },
    { header: 'Collected Amount', key: 'collected', width: 18, style: { numFmt: INR_FMT } },
    { header: 'Last Purchase Date', key: 'lastPurchaseDate', width: 16 },
  ];
  for (const c of custIntel.customers) {
    s7.addRow({
      customerId: c.customerId,
      customerName: c.customerName,
      eligibleOrders: c.totalOrders,
      ltv: c.lifetimeValue,
      collected: c.totalCollected,
      lastPurchaseDate: c.lastPurchaseDate || '—',
    });
  }
  const s7Total = s7.addRow({
    customerId: 'TOTAL',
    eligibleOrders: custIntel.customers.reduce((s, c) => s + c.totalOrders, 0),
    ltv: custIntel.totals.totalLifetimeValue,
    collected: custIntel.totals.totalCollected,
  });
  s7Total.font = { bold: true };
  styleHeaderRow(s7, 6);

  // ── Sheet 8: Production Performance ─────────────────────────────────────────
  const s8 = workbook.addWorksheet('Production Performance');
  s8.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 18 },
    { header: 'Current Stage', key: 'stage', width: 22 },
    { header: 'Assigned Tailor', key: 'tailor', width: 20 },
    { header: 'Branch', key: 'branch', width: 20 },
    { header: 'Completion Information', key: 'completion', width: 24 },
    { header: 'QC Status', key: 'qcStatus', width: 18 },
    { header: 'Delay Information', key: 'delayInfo', width: 24 },
  ];
  const todayIso = getIstDateStr();
  for (const o of periodOrders) {
    const wf = wfMap.get(o.id);
    const job = jobByOrder.get(o.id);
    const stJson = (o.stitchingDetailsJson && typeof o.stitchingDetailsJson === 'object' ? o.stitchingDetailsJson : {}) as Record<string, any>;
    const qcJson = (o.qcDetailsJson && typeof o.qcDetailsJson === 'object' ? o.qcDetailsJson : {}) as Record<string, any>;
    const due = normalizeOrderDateIso(o.dueDateStr);
    const delivered = String(o.status).toUpperCase() === 'DELIVERED';
    const isDelayed = !delivered && Boolean(due && due < todayIso);
    s8.addRow({
      orderNumber: o.billNumber || o.id,
      stage: wf?.currentStageName || o.status,
      tailor: job?.assignedEmployee || stJson.tailorName || 'Unassigned',
      branch: branchMap.get(o.branchId) || o.branchId,
      completion: delivered ? `Delivered (${getIstDateStr(new Date(o.updatedAt))})` : `Stage ${wf?.currentStageIndex || o.currentStep}/15`,
      qcStatus: qcJson.reworkRequired ? 'Rework Required' : qcJson.status || o.productionStatus,
      delayInfo: isDelayed ? `Overdue since ${due}` : due ? `Due ${due}` : 'No due date',
    });
  }
  styleHeaderRow(s8, 7);

  const rawBuf = await workbook.xlsx.writeBuffer();
  const buffer = Buffer.isBuffer(rawBuf) ? rawBuf : Buffer.from(rawBuf as ArrayBuffer);
  const sheetNames = workbook.worksheets.map((w) => w.name);

  return {
    buffer,
    filename: `GCG_Business_Report_${periodInfo.startIso}_to_${periodInfo.endIso}.xlsx`,
    periodLabel: periodInfo.label,
    sheetNames,
  };
}
