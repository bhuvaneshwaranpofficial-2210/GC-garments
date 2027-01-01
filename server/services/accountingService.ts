import { Prisma } from '@prisma/client';
import { getPrisma } from '../prisma';

export const ACCOUNTING_GST_SETTINGS_KEY = 'ACCOUNTING_GST_SETTINGS';

export interface GstTaxConfig {
  businessName: string;
  legalName: string;
  gstin: string;
  pan: string;
  stateCode: string;
  stateName: string;
  address: string;
  registrationType: 'REGULAR' | 'COMPOSITION' | 'UNREGISTERED';
  filingFrequency: 'MONTHLY' | 'QUARTERLY';
  defaultHsnSac: string;
  defaultGstRate: number;
  hsnRates: Array<{ code: string; description: string; gstRate: number; isExempt?: boolean }>;
}

export const DEFAULT_GST_CONFIG: GstTaxConfig = {
  businessName: 'Giriraj City Garments',
  legalName: 'Giriraj City Garments',
  gstin: '',
  pan: '',
  stateCode: '33',
  stateName: 'Tamil Nadu',
  address: 'Giriraj City Garments, Main Market',
  registrationType: 'REGULAR',
  filingFrequency: 'MONTHLY',
  defaultHsnSac: '998822',
  defaultGstRate: 5,
  hsnRates: [
    { code: '998822', description: 'Tailoring & Stitching Services', gstRate: 5 },
    { code: '6206', description: 'Women Blouses, Kurtis & Ethnic Wear (<= ₹1000)', gstRate: 5 },
    { code: '6204', description: 'Ready-made Ethnic Garments (> ₹1000)', gstRate: 12 },
    { code: '5407', description: 'Woven Fabrics & Textiles', gstRate: 5 },
    { code: '5007', description: 'Silk Fabrics', gstRate: 5 },
  ],
};

export const DEFAULT_CHART_OF_ACCOUNTS: Array<{
  code: string;
  name: string;
  accountType: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';
  subType: string;
}> = [
  { code: '1000', name: 'Cash in Hand', accountType: 'ASSET', subType: 'CASH' },
  { code: '1010', name: 'Bank Account', accountType: 'ASSET', subType: 'BANK' },
  { code: '1100', name: 'Accounts Receivable (Customers)', accountType: 'ASSET', subType: 'RECEIVABLE' },
  { code: '1200', name: 'Inventory (Fabrics & Garments)', accountType: 'ASSET', subType: 'INVENTORY' },
  { code: '1310', name: 'Input CGST Receivable (ITC)', accountType: 'ASSET', subType: 'GST_INPUT' },
  { code: '1320', name: 'Input SGST Receivable (ITC)', accountType: 'ASSET', subType: 'GST_INPUT' },
  { code: '1330', name: 'Input IGST Receivable (ITC)', accountType: 'ASSET', subType: 'GST_INPUT' },
  { code: '1500', name: 'Fixed Assets (Machines & Fixtures)', accountType: 'ASSET', subType: 'FIXED_ASSET' },
  { code: '1590', name: 'Accumulated Depreciation', accountType: 'ASSET', subType: 'CONTRA_ASSET' },
  { code: '2000', name: 'Accounts Payable (Suppliers)', accountType: 'LIABILITY', subType: 'PAYABLE' },
  { code: '2110', name: 'Output CGST Payable', accountType: 'LIABILITY', subType: 'GST_OUTPUT' },
  { code: '2120', name: 'Output SGST Payable', accountType: 'LIABILITY', subType: 'GST_OUTPUT' },
  { code: '2130', name: 'Output IGST Payable', accountType: 'LIABILITY', subType: 'GST_OUTPUT' },
  { code: '2200', name: 'Customer Advances', accountType: 'LIABILITY', subType: 'ADVANCE' },
  { code: '3000', name: "Owner's Capital", accountType: 'EQUITY', subType: 'CAPITAL' },
  { code: '3100', name: 'Retained Earnings', accountType: 'EQUITY', subType: 'RETAINED' },
  { code: '4000', name: 'Shop & Custom Tailoring Sales', accountType: 'INCOME', subType: 'SALES' },
  { code: '4100', name: 'E-Commerce Garment Sales', accountType: 'INCOME', subType: 'SALES' },
  { code: '4200', name: 'Other Operating Income', accountType: 'INCOME', subType: 'OTHER_INCOME' },
  { code: '5000', name: 'Fabric & Material Purchases (COGS)', accountType: 'EXPENSE', subType: 'COGS' },
  { code: '5100', name: 'Tailor Wages & Stitching Labour', accountType: 'EXPENSE', subType: 'DIRECT_EXPENSE' },
  { code: '5200', name: 'Shop Operating Expenses', accountType: 'EXPENSE', subType: 'OPERATING_EXPENSE' },
  { code: '5300', name: 'Rent, Electricity & Utilities', accountType: 'EXPENSE', subType: 'OPERATING_EXPENSE' },
  { code: '5400', name: 'Depreciation Expense', accountType: 'EXPENSE', subType: 'DEPRECIATION' },
];

let accountsSeeded = false;

export function round2(v: number): number {
  return Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;
}

export function getIndianFinancialYear(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const year = d.getFullYear();
  const month = d.getMonth(); // 0-indexed (3 = April)
  const startYear = month >= 3 ? year : year - 1;
  const endShort = String(startYear + 1).slice(-2);
  return `${startYear}-${endShort}`;
}

export function getFyDateRange(fy?: string, fromStr?: string, toStr?: string): { from: Date; to: Date; financialYear: string } {
  if (fromStr && toStr) {
    const from = new Date(fromStr);
    const to = new Date(toStr);
    to.setHours(23, 59, 59, 999);
    return { from, to, financialYear: fy || getIndianFinancialYear(from) };
  }
  const resolvedFy = fy && /^\d{4}-\d{2}$/.test(fy) ? fy : getIndianFinancialYear(new Date());
  const startYear = Number(resolvedFy.slice(0, 4));
  const from = new Date(startYear, 3, 1, 0, 0, 0, 0); // April 1
  const to = new Date(startYear + 1, 2, 31, 23, 59, 59, 999); // March 31
  return { from, to, financialYear: resolvedFy };
}

export function computeGstSplit(params: {
  taxableAmount: number;
  gstRate: number;
  isInterState: boolean;
  isExempt?: boolean;
}): { cgstRate: number; cgstAmount: number; sgstRate: number; sgstAmount: number; igstRate: number; igstAmount: number; totalTax: number; grandTotal: number } {
  const base = round2(Math.max(0, Number(params.taxableAmount) || 0));
  if (params.isExempt || !params.gstRate || params.gstRate <= 0) {
    return { cgstRate: 0, cgstAmount: 0, sgstRate: 0, sgstAmount: 0, igstRate: 0, igstAmount: 0, totalTax: 0, grandTotal: base };
  }
  const rate = round2(Number(params.gstRate));
  if (params.isInterState) {
    const igstAmount = round2((base * rate) / 100);
    return { cgstRate: 0, cgstAmount: 0, sgstRate: 0, sgstAmount: 0, igstRate: rate, igstAmount, totalTax: igstAmount, grandTotal: round2(base + igstAmount) };
  }
  const halfRate = round2(rate / 2);
  const cgstAmount = round2((base * halfRate) / 100);
  const sgstAmount = round2((base * halfRate) / 100);
  const totalTax = round2(cgstAmount + sgstAmount);
  return { cgstRate: halfRate, cgstAmount, sgstRate: halfRate, sgstAmount, igstRate: 0, igstAmount: 0, totalTax, grandTotal: round2(base + totalTax) };
}

export async function ensureAccountingDefaults(): Promise<void> {
  if (accountsSeeded) return;
  const prisma = getPrisma();
  for (const acc of DEFAULT_CHART_OF_ACCOUNTS) {
    await prisma.accountingAccount.upsert({
      where: { code: acc.code },
      update: {},
      create: {
        accountId: `ACC-${acc.code}`,
        code: acc.code,
        name: acc.name,
        accountType: acc.accountType,
        subType: acc.subType,
        isSystem: true,
        isActive: true,
      },
    });
  }
  accountsSeeded = true;
}

export async function getGstConfig(): Promise<GstTaxConfig> {
  const prisma = getPrisma();
  const row = await prisma.siteContent.findUnique({ where: { key: ACCOUNTING_GST_SETTINGS_KEY } });
  if (row?.dataJson && typeof row.dataJson === 'object') {
    return { ...DEFAULT_GST_CONFIG, ...(row.dataJson as any) };
  }
  return DEFAULT_GST_CONFIG;
}

export async function writeFinancialAuditLog(
  tx: Prisma.TransactionClient | ReturnType<typeof getPrisma>,
  params: {
    entityType: string;
    entityId: string;
    action: string;
    transactionRef?: string;
    paymentRef?: string;
    previousValue?: any;
    updatedValue?: any;
    reason?: string;
    actorUsername: string;
    actorRole: string;
  }
) {
  await tx.financialAuditLog.create({
    data: {
      logId: `FAUD-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
      entityType: params.entityType,
      entityId: params.entityId,
      action: params.action,
      transactionRef: params.transactionRef || '',
      paymentRef: params.paymentRef || '',
      previousValueJson: params.previousValue ?? undefined,
      updatedValueJson: params.updatedValue ?? undefined,
      reason: params.reason || '',
      actorUsername: params.actorUsername || 'SYSTEM',
      actorRole: params.actorRole || 'SYSTEM',
    },
  });
}

export interface JournalLineInput {
  accountCode: string;
  debit: number;
  credit: number;
  hsnSac?: string;
  taxableAmount?: number;
  cgstRate?: number;
  cgstAmount?: number;
  sgstRate?: number;
  sgstAmount?: number;
  igstRate?: number;
  igstAmount?: number;
  isReverseCharge?: boolean;
  isExempt?: boolean;
  lineNote?: string;
}

export interface PostJournalInput {
  entryDate: Date | string;
  voucherType: string;
  voucherNo?: string;
  referenceType?: string;
  referenceId?: string;
  idempotencyKey?: string;
  partyName?: string;
  partyGstin?: string;
  narration: string;
  lines: JournalLineInput[];
  actorUsername: string;
  actorRole: string;
}

export async function postJournalEntry(input: PostJournalInput) {
  await ensureAccountingDefaults();
  const prisma = getPrisma();

  if (!Array.isArray(input.lines) || input.lines.length < 2) {
    const e: any = new Error('Double-entry journal requires at least 2 lines (debit and credit).');
    e.status = 400;
    throw e;
  }

  let totalDebit = 0;
  let totalCredit = 0;
  for (const l of input.lines) {
    const d = round2(Math.max(0, Number(l.debit) || 0));
    const c = round2(Math.max(0, Number(l.credit) || 0));
    if (d === 0 && c === 0) continue;
    totalDebit = round2(totalDebit + d);
    totalCredit = round2(totalCredit + c);
  }
  if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.01) {
    const e: any = new Error(`Unbalanced journal entry: Total Debit (₹${totalDebit}) must equal Total Credit (₹${totalCredit}).`);
    e.status = 400;
    throw e;
  }

  const entryDate = typeof input.entryDate === 'string' ? new Date(input.entryDate) : input.entryDate;
  const financialYear = getIndianFinancialYear(entryDate);

  return prisma.$transaction(async (tx) => {
    // 1. Idempotency check
    if (input.idempotencyKey) {
      const existing = await tx.accountingJournalEntry.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { lines: true },
      });
      if (existing) {
        return { deduplicated: true, entry: existing };
      }
    }

    // 2. Period Lock Enforcement
    const lock = await tx.accountingPeriodLock.findFirst({
      where: {
        isLocked: true,
        lockFromDate: { lte: entryDate },
        lockToDate: { gte: entryDate },
      },
    });
    if (lock) {
      const e: any = new Error(`Accounting period "${lock.periodLabel}" (${lock.financialYear}) is LOCKED by ${lock.lockedBy}.`);
      e.status = 423;
      throw e;
    }

    const entryId = `JE-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const voucherNo =
      input.voucherNo ||
      `${String(input.voucherType || 'JV').slice(0, 3).toUpperCase()}-${financialYear.replace('-', '')}-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;

    const created = await tx.accountingJournalEntry.create({
      data: {
        entryId,
        voucherNo,
        entryDate,
        financialYear,
        voucherType: String(input.voucherType || 'JOURNAL').toUpperCase(),
        referenceType: input.referenceType || null,
        referenceId: input.referenceId || null,
        idempotencyKey: input.idempotencyKey || null,
        partyName: String(input.partyName || '').slice(0, 160),
        partyGstin: String(input.partyGstin || '').slice(0, 32),
        narration: String(input.narration || ''),
        totalDebit,
        totalCredit,
        status: 'POSTED',
        reviewStatus: 'PENDING',
        createdBy: input.actorUsername || 'SYSTEM',
        lines: {
          create: input.lines
            .filter((l) => round2(l.debit) > 0 || round2(l.credit) > 0)
            .map((l, idx) => ({
              id: `JL-${Date.now()}-${idx}-${Math.floor(Math.random() * 10000)}`,
              accountCode: l.accountCode,
              debit: round2(Math.max(0, Number(l.debit) || 0)),
              credit: round2(Math.max(0, Number(l.credit) || 0)),
              hsnSac: String(l.hsnSac || '').slice(0, 24),
              taxableAmount: round2(Number(l.taxableAmount) || 0),
              cgstRate: round2(Number(l.cgstRate) || 0),
              cgstAmount: round2(Number(l.cgstAmount) || 0),
              sgstRate: round2(Number(l.sgstRate) || 0),
              sgstAmount: round2(Number(l.sgstAmount) || 0),
              igstRate: round2(Number(l.igstRate) || 0),
              igstAmount: round2(Number(l.igstAmount) || 0),
              isReverseCharge: Boolean(l.isReverseCharge),
              isExempt: Boolean(l.isExempt),
              lineNote: String(l.lineNote || '').slice(0, 255),
            })),
        },
      },
      include: { lines: true },
    });

    await writeFinancialAuditLog(tx, {
      entityType: 'JOURNAL_ENTRY',
      entityId: created.entryId,
      action: 'POSTED',
      transactionRef: created.voucherNo,
      paymentRef: created.referenceId || '',
      updatedValue: { voucherNo: created.voucherNo, totalDebit, totalCredit, voucherType: created.voucherType },
      reason: created.narration,
      actorUsername: input.actorUsername,
      actorRole: input.actorRole,
    });

    return { deduplicated: false, entry: created };
  });
}

export async function reverseJournalEntry(params: {
  entryId: string;
  reason: string;
  actorUsername: string;
  actorRole: string;
}) {
  const prisma = getPrisma();
  const reason = String(params.reason || '').trim();
  if (!reason) {
    const e: any = new Error('A mandatory reason is required to reverse a posted journal entry.');
    e.status = 400;
    throw e;
  }

  return prisma.$transaction(async (tx) => {
    const orig = await tx.accountingJournalEntry.findUnique({
      where: { entryId: params.entryId },
      include: { lines: true },
    });
    if (!orig) {
      const e: any = new Error('Journal entry not found');
      e.status = 404;
      throw e;
    }
    if (orig.status === 'REVERSED') {
      const e: any = new Error('Journal entry is already reversed');
      e.status = 400;
      throw e;
    }

    const now = new Date();
    const lock = await tx.accountingPeriodLock.findFirst({
      where: {
        isLocked: true,
        OR: [
          { lockFromDate: { lte: orig.entryDate }, lockToDate: { gte: orig.entryDate } },
          { lockFromDate: { lte: now }, lockToDate: { gte: now } },
        ],
      },
    });
    if (lock) {
      const e: any = new Error(`Cannot reverse entry inside locked period "${lock.periodLabel}".`);
      e.status = 423;
      throw e;
    }

    const revId = `JE-REV-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const revVoucherNo = `REV-${orig.voucherNo}`;
    const fy = getIndianFinancialYear(now);

    const reversal = await tx.accountingJournalEntry.create({
      data: {
        entryId: revId,
        voucherNo: revVoucherNo,
        entryDate: now,
        financialYear: fy,
        voucherType: 'REVERSAL',
        referenceType: 'REVERSAL',
        referenceId: orig.voucherNo,
        partyName: orig.partyName,
        partyGstin: orig.partyGstin,
        narration: `Reversal of ${orig.voucherNo}: ${reason}`,
        totalDebit: orig.totalCredit,
        totalCredit: orig.totalDebit,
        status: 'POSTED',
        reversesEntryId: orig.entryId,
        createdBy: params.actorUsername,
        lines: {
          create: orig.lines.map((l, idx) => ({
            id: `JL-REV-${Date.now()}-${idx}`,
            accountCode: l.accountCode,
            debit: l.credit,
            credit: l.debit,
            hsnSac: l.hsnSac,
            taxableAmount: Number(l.taxableAmount) * -1,
            cgstRate: l.cgstRate,
            cgstAmount: Number(l.cgstAmount) * -1,
            sgstRate: l.sgstRate,
            sgstAmount: Number(l.sgstAmount) * -1,
            igstRate: l.igstRate,
            igstAmount: Number(l.igstAmount) * -1,
            lineNote: `Reversal of ${orig.voucherNo}`,
          })),
        },
      },
      include: { lines: true },
    });

    await tx.accountingJournalEntry.update({
      where: { entryId: orig.entryId },
      data: { status: 'REVERSED', reversedByEntryId: revId, modifiedBy: params.actorUsername },
    });

    await writeFinancialAuditLog(tx, {
      entityType: 'JOURNAL_ENTRY',
      entityId: orig.entryId,
      action: 'REVERSED',
      transactionRef: orig.voucherNo,
      paymentRef: revVoucherNo,
      previousValue: { status: 'POSTED', totalDebit: Number(orig.totalDebit) },
      updatedValue: { status: 'REVERSED', reversedByEntryId: revId, reversalVoucherNo: revVoucherNo },
      reason,
      actorUsername: params.actorUsername,
      actorRole: params.actorRole,
    });

    return { original: orig, reversal };
  });
}

export async function syncErpTransactionsToLedger(actorUsername: string, actorRole: string) {
  await ensureAccountingDefaults();
  const prisma = getPrisma();
  const gstConfig = await getGstConfig();

  let syncedOrders = 0;
  let syncedShopBills = 0;
  let syncedPayments = 0;
  let syncedPurchases = 0;

  // 1. Sync ERP Orders (non-cancelled, grandTotal > 0)
  const orders = await prisma.order.findMany({
    where: { isArchived: false, status: { not: 'Cancelled' }, grandTotal: { gt: 0 } },
    include: { customer: { select: { name: true } } },
    take: 500,
    orderBy: { createdAt: 'desc' },
  });

  for (const ord of orders) {
    const grandTotal = round2(Number(ord.grandTotal || 0));
    if (grandTotal <= 0) continue;
    const taxAmt = round2(Number(ord.taxAmount || 0));
    const taxable = round2(Math.max(0, grandTotal - taxAmt));
    const halfTax = round2(taxAmt / 2);
    const lines: JournalLineInput[] = [
      { accountCode: '1100', debit: grandTotal, credit: 0, lineNote: `ERP Order ${ord.id}` },
      {
        accountCode: '4000',
        debit: 0,
        credit: taxable,
        hsnSac: gstConfig.defaultHsnSac,
        taxableAmount: taxable,
        cgstRate: taxAmt > 0 ? round2((halfTax / Math.max(1, taxable)) * 100) : 0,
        cgstAmount: halfTax,
        sgstRate: taxAmt > 0 ? round2((halfTax / Math.max(1, taxable)) * 100) : 0,
        sgstAmount: round2(taxAmt - halfTax),
        isExempt: taxAmt === 0,
        lineNote: `Sales Revenue — ${ord.billNumber || ord.id}`,
      },
    ];
    if (halfTax > 0) lines.push({ accountCode: '2110', debit: 0, credit: halfTax, lineNote: 'Output CGST' });
    if (round2(taxAmt - halfTax) > 0) lines.push({ accountCode: '2120', debit: 0, credit: round2(taxAmt - halfTax), lineNote: 'Output SGST' });

    const res = await postJournalEntry({
      entryDate: ord.createdAt,
      voucherType: 'SALES',
      referenceType: 'ERP_ORDER',
      referenceId: ord.billNumber || ord.id,
      idempotencyKey: `ERP-ORDER-${ord.id}`,
      partyName: ord.customer?.name || ord.customerId || 'Walk-in Customer',
      narration: `Auto-synced ERP Order ${ord.billNumber || ord.id}`,
      lines,
      actorUsername,
      actorRole,
    }).catch(() => null);
    if (res && !res.deduplicated) syncedOrders++;
  }

  // 2. Sync Shop Counter Bills (SHOP_BILL_* from SiteContent)
  const shopBills = await prisma.siteContent.findMany({
    where: { section: 'SHOP_BILLING' },
    take: 500,
    orderBy: { updatedAt: 'desc' },
  });
  for (const row of shopBills) {
    const data = row.dataJson as any;
    const orderId = String(data?.orderId || row.key.replace(/^SHOP_BILL_/, ''));
    const finalTotal = round2(Number(data?.finalTotal || 0));
    const totalPaid = round2(Number(data?.totalPaid || 0));
    if (finalTotal > 0) {
      const res = await postJournalEntry({
        entryDate: row.updatedAt || new Date(),
        voucherType: 'SALES',
        referenceType: 'SHOP_BILL',
        referenceId: orderId,
        idempotencyKey: `SHOP-BILL-${orderId}`,
        partyName: `Shop Customer (${orderId})`,
        narration: `Auto-synced Shop Bill ${orderId}`,
        lines: [
          { accountCode: '1100', debit: finalTotal, credit: 0, lineNote: `Shop Bill ${orderId}` },
          {
            accountCode: '4000',
            debit: 0,
            credit: finalTotal,
            hsnSac: gstConfig.defaultHsnSac,
            taxableAmount: finalTotal,
            isExempt: gstConfig.registrationType !== 'REGULAR',
            lineNote: `Shop Tailoring/Material Sales ${orderId}`,
          },
        ],
        actorUsername,
        actorRole,
      }).catch(() => null);
      if (res && !res.deduplicated) syncedShopBills++;
    }
    if (totalPaid > 0) {
      const mode = String(data?.paymentMode || 'CASH').toUpperCase();
      const cashOrBank = mode === 'CASH' ? '1000' : '1010';
      const res = await postJournalEntry({
        entryDate: row.updatedAt || new Date(),
        voucherType: 'RECEIPT',
        referenceType: 'SHOP_PAYMENT',
        referenceId: orderId,
        idempotencyKey: `SHOP-PAY-${orderId}`,
        partyName: `Shop Customer (${orderId})`,
        narration: `Auto-synced Shop Payment (${mode}) for ${orderId}`,
        lines: [
          { accountCode: cashOrBank, debit: totalPaid, credit: 0, lineNote: `Payment via ${mode}` },
          { accountCode: '1100', debit: 0, credit: totalPaid, lineNote: `AR Settlement ${orderId}` },
        ],
        actorUsername,
        actorRole,
      }).catch(() => null);
      if (res && !res.deduplicated) syncedPayments++;
    }
  }

  // 3. Sync Verified ERP Payments
  const payments = await prisma.payment.findMany({
    where: { paymentStatus: 'VERIFIED', amount: { gt: 0 } },
    take: 500,
    orderBy: { paymentDate: 'desc' },
  });
  for (const pay of payments) {
    const amt = round2(Number(pay.amount || 0));
    if (amt <= 0) continue;
    const mode = String(pay.paymentMethod || 'CASH').toUpperCase();
    const cashOrBank = mode === 'CASH' ? '1000' : '1010';
    const res = await postJournalEntry({
      entryDate: pay.paymentDate,
      voucherType: 'RECEIPT',
      referenceType: 'ERP_PAYMENT',
      referenceId: pay.paymentId,
      idempotencyKey: `ERP-PAY-${pay.paymentId}`,
      partyName: pay.customerId || pay.orderId,
      narration: `Customer Receipt ${pay.paymentId} for Order ${pay.orderId} (${mode})`,
      lines: [
        { accountCode: cashOrBank, debit: amt, credit: 0, lineNote: `${mode} ${pay.transactionReference || ''}`.trim() },
        { accountCode: '1100', debit: 0, credit: amt, lineNote: `Order ${pay.orderId}` },
      ],
      actorUsername,
      actorRole,
    }).catch(() => null);
    if (res && !res.deduplicated) syncedPayments++;
  }

  // 4. Sync Received Inventory Purchase Orders
  const pos = await prisma.inventoryPurchaseOrder.findMany({
    where: { status: { in: ['RECEIVED', 'PARTIALLY_RECEIVED'] }, totalAmount: { gt: 0 } },
    include: { supplier: true },
    take: 300,
  });
  for (const po of pos) {
    const total = round2(Number(po.totalAmount || 0));
    const tax = round2(Number(po.taxAmount || 0));
    const base = round2(Math.max(0, total - tax));
    const halfTax = round2(tax / 2);
    const lines: JournalLineInput[] = [
      {
        accountCode: '5000',
        debit: base,
        credit: 0,
        hsnSac: '5407',
        taxableAmount: base,
        cgstAmount: halfTax,
        sgstAmount: round2(tax - halfTax),
        lineNote: `Purchase ${po.poNumber}`,
      },
      { accountCode: '2000', debit: 0, credit: total, lineNote: `Supplier Payable ${po.supplier?.name || po.supplierId}` },
    ];
    if (halfTax > 0) lines.push({ accountCode: '1310', debit: halfTax, credit: 0, lineNote: 'Input CGST (ITC)' });
    if (round2(tax - halfTax) > 0) lines.push({ accountCode: '1320', debit: round2(tax - halfTax), credit: 0, lineNote: 'Input SGST (ITC)' });

    const res = await postJournalEntry({
      entryDate: po.receivedAt || po.updatedAt,
      voucherType: 'PURCHASE',
      referenceType: 'PURCHASE_ORDER',
      referenceId: po.poNumber,
      idempotencyKey: `INV-PO-${po.poId}`,
      partyName: po.supplier?.name || po.supplierId,
      partyGstin: po.supplier?.gstNumber || '',
      narration: `Auto-synced Purchase Order ${po.poNumber}${po.supplierInvoiceRef ? ` (Inv: ${po.supplierInvoiceRef})` : ''}`,
      lines,
      actorUsername,
      actorRole,
    }).catch(() => null);
    if (res && !res.deduplicated) syncedPurchases++;
  }

  return { syncedOrders, syncedShopBills, syncedPayments, syncedPurchases };
}

export async function computeFinancialStatements(from: Date, to: Date) {
  await ensureAccountingDefaults();
  const prisma = getPrisma();

  const [accounts, lines] = await Promise.all([
    prisma.accountingAccount.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
    prisma.accountingJournalLine.findMany({
      where: {
        entry: {
          status: 'POSTED',
          entryDate: { gte: from, lte: to },
        },
      },
      include: { entry: { select: { entryDate: true, voucherType: true, voucherNo: true, partyName: true, partyGstin: true, narration: true } } },
    }),
  ]);

  const aggMap = new Map<string, { debit: number; credit: number }>();
  for (const l of lines) {
    const cur = aggMap.get(l.accountCode) || { debit: 0, credit: 0 };
    cur.debit = round2(cur.debit + Number(l.debit || 0));
    cur.credit = round2(cur.credit + Number(l.credit || 0));
    aggMap.set(l.accountCode, cur);
  }

  const trialBalanceRows = accounts.map((a) => {
    const opening = round2(Number(a.openingBalance || 0));
    const mov = aggMap.get(a.code) || { debit: 0, credit: 0 };
    const isDebitNormal = a.accountType === 'ASSET' || a.accountType === 'EXPENSE';
    const rawNet = isDebitNormal ? round2(opening + mov.debit - mov.credit) : round2(opening + mov.credit - mov.debit);
    const closingDebit = isDebitNormal ? (rawNet >= 0 ? rawNet : 0) : (rawNet < 0 ? Math.abs(rawNet) : 0);
    const closingCredit = !isDebitNormal ? (rawNet >= 0 ? rawNet : 0) : (rawNet < 0 ? Math.abs(rawNet) : 0);
    return {
      code: a.code,
      name: a.name,
      accountType: a.accountType,
      subType: a.subType,
      openingBalance: opening,
      periodDebit: mov.debit,
      periodCredit: mov.credit,
      closingDebit: round2(closingDebit),
      closingCredit: round2(closingCredit),
      netBalance: round2(rawNet),
    };
  });

  const tbTotalDebit = round2(trialBalanceRows.reduce((s, r) => s + r.closingDebit, 0));
  const tbTotalCredit = round2(trialBalanceRows.reduce((s, r) => s + r.closingCredit, 0));

  // Profit & Loss
  const incomeRows = trialBalanceRows.filter((r) => r.accountType === 'INCOME');
  const directExpenseRows = trialBalanceRows.filter((r) => r.accountType === 'EXPENSE' && ['COGS', 'DIRECT_EXPENSE'].includes(r.subType));
  const operatingExpenseRows = trialBalanceRows.filter((r) => r.accountType === 'EXPENSE' && !['COGS', 'DIRECT_EXPENSE'].includes(r.subType));

  const totalSales = round2(incomeRows.filter((r) => r.subType === 'SALES').reduce((s, r) => s + r.netBalance, 0));
  const totalIncome = round2(incomeRows.reduce((s, r) => s + r.netBalance, 0));
  const totalDirectCosts = round2(directExpenseRows.reduce((s, r) => s + r.netBalance, 0));
  const grossProfit = round2(totalIncome - totalDirectCosts);
  const totalOperatingExpenses = round2(operatingExpenseRows.reduce((s, r) => s + r.netBalance, 0));
  const totalExpenses = round2(totalDirectCosts + totalOperatingExpenses);
  const netProfit = round2(grossProfit - totalOperatingExpenses);

  // Balance Sheet
  const assetRows = trialBalanceRows.filter((r) => r.accountType === 'ASSET');
  const liabilityRows = trialBalanceRows.filter((r) => r.accountType === 'LIABILITY');
  const equityRows = trialBalanceRows.filter((r) => r.accountType === 'EQUITY');

  const totalAssets = round2(assetRows.reduce((s, r) => s + r.netBalance, 0));
  const totalLiabilities = round2(liabilityRows.reduce((s, r) => s + r.netBalance, 0));
  const baseEquity = round2(equityRows.reduce((s, r) => s + r.netBalance, 0));
  const totalEquityWithProfit = round2(baseEquity + netProfit);
  const totalLiabilitiesAndEquity = round2(totalLiabilities + totalEquityWithProfit);

  const byCode = (c: string) => trialBalanceRows.find((r) => r.code === c)?.netBalance || 0;
  const gstOutput = round2(byCode('2110') + byCode('2120') + byCode('2130'));
  const gstInputItc = round2(byCode('1310') + byCode('1320') + byCode('1330'));
  const netGstPayable = round2(Math.max(0, gstOutput - gstInputItc));

  return {
    kpis: {
      totalSales,
      totalPurchases: round2(byCode('5000')),
      totalExpenses,
      grossProfit,
      netProfit,
      outstandingReceivables: round2(Math.max(0, byCode('1100'))),
      supplierPayables: round2(Math.max(0, byCode('2000'))),
      cashBalance: round2(byCode('1000')),
      bankBalance: round2(byCode('1010')),
      gstOutput,
      gstInputItc,
      gstPayable: netGstPayable,
    },
    trialBalance: {
      rows: trialBalanceRows.filter((r) => r.periodDebit > 0 || r.periodCredit > 0 || r.openingBalance !== 0),
      allRows: trialBalanceRows,
      totalDebit: tbTotalDebit,
      totalCredit: tbTotalCredit,
      isBalanced: Math.abs(tbTotalDebit - tbTotalCredit) < 0.02,
    },
    profitAndLoss: {
      incomeRows,
      directExpenseRows,
      operatingExpenseRows,
      totalSales,
      totalIncome,
      totalDirectCosts,
      grossProfit,
      totalOperatingExpenses,
      totalExpenses,
      netProfit,
    },
    balanceSheet: {
      assetRows,
      liabilityRows,
      equityRows,
      currentPeriodProfit: netProfit,
      totalAssets,
      totalLiabilities,
      totalEquity: totalEquityWithProfit,
      totalLiabilitiesAndEquity,
      isBalanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.02,
    },
  };
}

export async function computeGstReports(from: Date, to: Date) {
  const prisma = getPrisma();
  const [gstConfig, lines, notes] = await Promise.all([
    getGstConfig(),
    prisma.accountingJournalLine.findMany({
      where: {
        entry: { status: 'POSTED', entryDate: { gte: from, lte: to } },
      },
      include: { entry: true },
    }),
    prisma.accountingTaxNote.findMany({
      where: { noteDate: { gte: from, lte: to } },
      orderBy: { noteDate: 'desc' },
    }),
  ]);

  let outTaxable = 0;
  let outExempt = 0;
  let outCgst = 0;
  let outSgst = 0;
  let outIgst = 0;
  let inTaxable = 0;
  let inCgst = 0;
  let inSgst = 0;
  let inIgst = 0;
  let rcmTaxable = 0;
  let rcmTax = 0;

  const hsnMap = new Map<string, { hsnSac: string; taxableValue: number; cgst: number; sgst: number; igst: number; totalTax: number; count: number }>();
  const gstr1Rows: any[] = [];
  const purchaseGstRows: any[] = [];

  for (const l of lines) {
    const vType = l.entry.voucherType;
    const taxable = Number(l.taxableAmount || 0);
    const cgst = Number(l.cgstAmount || 0);
    const sgst = Number(l.sgstAmount || 0);
    const igst = Number(l.igstAmount || 0);

    if (vType === 'SALES' && (taxable > 0 || cgst > 0 || sgst > 0 || igst > 0)) {
      if (l.isExempt) outExempt = round2(outExempt + taxable);
      else outTaxable = round2(outTaxable + taxable);
      outCgst = round2(outCgst + cgst);
      outSgst = round2(outSgst + sgst);
      outIgst = round2(outIgst + igst);

      gstr1Rows.push({
        voucherNo: l.entry.voucherNo,
        date: l.entry.entryDate.toISOString().slice(0, 10),
        partyName: l.entry.partyName || 'Walk-in Customer',
        partyGstin: l.entry.partyGstin || 'B2C',
        hsnSac: l.hsnSac || gstConfig.defaultHsnSac,
        taxableValue: round2(taxable),
        cgst: round2(cgst),
        sgst: round2(sgst),
        igst: round2(igst),
        totalValue: round2(taxable + cgst + sgst + igst),
        isExempt: l.isExempt,
      });

      const hsnKey = l.hsnSac || gstConfig.defaultHsnSac;
      const h = hsnMap.get(hsnKey) || { hsnSac: hsnKey, taxableValue: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0, count: 0 };
      h.taxableValue = round2(h.taxableValue + taxable);
      h.cgst = round2(h.cgst + cgst);
      h.sgst = round2(h.sgst + sgst);
      h.igst = round2(h.igst + igst);
      h.totalTax = round2(h.cgst + h.sgst + h.igst);
      h.count++;
      hsnMap.set(hsnKey, h);
    }

    if ((vType === 'PURCHASE' || vType === 'EXPENSE') && (taxable > 0 || cgst > 0 || sgst > 0 || igst > 0)) {
      inTaxable = round2(inTaxable + taxable);
      inCgst = round2(inCgst + cgst);
      inSgst = round2(inSgst + sgst);
      inIgst = round2(inIgst + igst);
      if (l.isReverseCharge) {
        rcmTaxable = round2(rcmTaxable + taxable);
        rcmTax = round2(rcmTax + cgst + sgst + igst);
      }
      purchaseGstRows.push({
        voucherNo: l.entry.voucherNo,
        date: l.entry.entryDate.toISOString().slice(0, 10),
        vendorName: l.entry.partyName || 'Supplier',
        vendorGstin: l.entry.partyGstin || 'Unregistered',
        hsnSac: l.hsnSac || '',
        taxableValue: round2(taxable),
        cgst: round2(cgst),
        sgst: round2(sgst),
        igst: round2(igst),
        isReverseCharge: l.isReverseCharge,
      });
    }
  }

  // Factor in Credit Notes (reduce output tax) & Debit Notes (increase output/input)
  for (const n of notes) {
    const sign = n.noteType === 'CREDIT_NOTE' ? -1 : 1;
    outTaxable = round2(outTaxable + sign * Number(n.taxableAmount));
    outCgst = round2(outCgst + sign * Number(n.cgstAmount));
    outSgst = round2(outSgst + sign * Number(n.sgstAmount));
    outIgst = round2(outIgst + sign * Number(n.igstAmount));
  }

  const totalOutputGst = round2(outCgst + outSgst + outIgst);
  const totalInputItc = round2(inCgst + inSgst + inIgst);
  const netGstLiability = round2(Math.max(0, totalOutputGst - totalInputItc));
  const excessItcCredit = round2(Math.max(0, totalInputItc - totalOutputGst));

  return {
    preparationOnly: true,
    portalNotice: 'Preparation & reconciliation report only. Official GST returns (GSTR-1 / GSTR-3B) must be filed on the Government GST Portal (gst.gov.in) by an authorized representative or CA.',
    config: gstConfig,
    summary: {
      outTaxable,
      outExempt,
      outCgst,
      outSgst,
      outIgst,
      totalOutputGst,
      inTaxable,
      inCgst,
      inSgst,
      inIgst,
      totalInputItc,
      rcmTaxable,
      rcmTax,
      netGstLiability,
      excessItcCredit,
    },
    gstr1: {
      b2bCount: gstr1Rows.filter((r) => r.partyGstin && r.partyGstin !== 'B2C').length,
      b2cCount: gstr1Rows.filter((r) => !r.partyGstin || r.partyGstin === 'B2C').length,
      rows: gstr1Rows,
    },
    gstr3b: {
      table3_1_a_outwardTaxable: { taxableValue: outTaxable, igst: outIgst, cgst: outCgst, sgst: outSgst },
      table3_1_c_exemptOutward: { taxableValue: outExempt },
      table3_1_d_reverseCharge: { taxableValue: rcmTaxable, totalTax: rcmTax },
      table4_itcAvailable: { igst: inIgst, cgst: inCgst, sgst: inSgst, totalItc: totalInputItc },
      table6_taxPayable: { totalOutputGst, totalInputItc, netCashPayable: netGstLiability, carryForwardItc: excessItcCredit },
    },
    hsnSummary: Array.from(hsnMap.values()),
    purchaseGstReconciliation: purchaseGstRows,
    creditDebitNotes: notes.map((n) => ({
      ...n,
      taxableAmount: Number(n.taxableAmount),
      gstRate: Number(n.gstRate),
      cgstAmount: Number(n.cgstAmount),
      sgstAmount: Number(n.sgstAmount),
      igstAmount: Number(n.igstAmount),
      totalAmount: Number(n.totalAmount),
    })),
  };
}

export async function scanFinancialDiscrepancies(from: Date, to: Date) {
  const prisma = getPrisma();
  const [entries, expenses, reconUnmatched] = await Promise.all([
    prisma.accountingJournalEntry.findMany({
      where: { entryDate: { gte: from, lte: to }, status: 'POSTED' },
      orderBy: { entryDate: 'desc' },
    }),
    prisma.accountingExpense.findMany({
      where: { expenseDate: { gte: from, lte: to } },
    }),
    prisma.accountingBankReconciliation.findMany({
      where: { status: { in: ['UNMATCHED', 'DISCREPANCY'] } },
    }),
  ]);

  const discrepancies: Array<{ severity: 'HIGH' | 'MEDIUM' | 'LOW'; category: string; message: string; ref: string }> = [];

  // 1. Check duplicate expense bills (same vendor + billNumber + totalAmount)
  const billKeyMap = new Map<string, number>();
  for (const ex of expenses) {
    if (!ex.billNumber) continue;
    const k = `${ex.vendorName.toLowerCase()}|${ex.billNumber.toLowerCase()}|${Number(ex.totalAmount)}`;
    const count = (billKeyMap.get(k) || 0) + 1;
    billKeyMap.set(k, count);
    if (count === 2) {
      discrepancies.push({
        severity: 'HIGH',
        category: 'DUPLICATE_BILL',
        message: `Potential duplicate expense bill #${ex.billNumber} from ${ex.vendorName} (₹${Number(ex.totalAmount)})`,
        ref: ex.expenseId,
      });
    }
  }

  // 2. Check receipt vouchers without a matching sales reference in the period
  const salesRefs = new Set(entries.filter((e) => e.voucherType === 'SALES').map((e) => e.referenceId).filter(Boolean));
  for (const e of entries.filter((x) => x.voucherType === 'RECEIPT')) {
    if (e.referenceId && e.referenceType === 'SHOP_PAYMENT' && !salesRefs.has(e.referenceId)) {
      discrepancies.push({
        severity: 'MEDIUM',
        category: 'MISSING_INVOICE',
        message: `Receipt ${e.voucherNo} (₹${Number(e.totalDebit)}) references ${e.referenceId} with no Sales voucher in selected period`,
        ref: e.voucherNo,
      });
    }
    if (Math.abs(Number(e.totalDebit) - Number(e.totalCredit)) > 0.01) {
      discrepancies.push({
        severity: 'HIGH',
        category: 'UNBALANCED_ENTRY',
        message: `Journal ${e.voucherNo} has debit/credit mismatch`,
        ref: e.voucherNo,
      });
    }
  }

  // 3. Unmatched bank reconciliation lines
  for (const r of reconUnmatched) {
    discrepancies.push({
      severity: r.status === 'DISCREPANCY' ? 'HIGH' : 'LOW',
      category: 'BANK_RECONCILIATION',
      message: `${r.status} bank statement line "${r.description}" (₹${Number(r.depositAmount) || Number(r.withdrawalAmount)}) on ${r.statementDate.toISOString().slice(0, 10)}`,
      ref: r.reconId,
    });
  }

  // 4. Needs correction CA reviews
  for (const e of entries.filter((x) => x.reviewStatus === 'NEEDS_CORRECTION')) {
    discrepancies.push({
      severity: 'HIGH',
      category: 'CA_NEEDS_CORRECTION',
      message: `Voucher ${e.voucherNo} flagged NEEDS CORRECTION by ${e.reviewedBy || 'CA'}: ${e.reviewNotes || 'Review required'}`,
      ref: e.voucherNo,
    });
  }

  return discrepancies;
}
