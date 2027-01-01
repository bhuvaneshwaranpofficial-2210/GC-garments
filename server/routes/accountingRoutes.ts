import { Router, Response, NextFunction } from 'express';
import { getPrisma } from '../prisma';
import { AuthenticatedRequest, requireAuth, requireStaff } from '../middleware/auth';
import { buildZipBuffer } from '../utils/zipBuilder';
import {
  ACCOUNTING_GST_SETTINGS_KEY,
  DEFAULT_GST_CONFIG,
  ensureAccountingDefaults,
  getGstConfig,
  getFyDateRange,
  getIndianFinancialYear,
  computeGstSplit,
  postJournalEntry,
  reverseJournalEntry,
  syncErpTransactionsToLedger,
  computeFinancialStatements,
  computeGstReports,
  scanFinancialDiscrepancies,
  writeFinancialAuditLog,
  round2,
  JournalLineInput,
} from '../services/accountingService';

const router = Router();

const VIEW_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'BRANCH_MANAGER', 'ACCOUNTS', 'AUDITOR']);
const WRITE_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'ACCOUNTS']);
const REVIEW_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'ACCOUNTS', 'AUDITOR']);

function requireAccountingView(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const role = String(req.user?.role || '').toUpperCase();
  if (!VIEW_ROLES.has(role)) {
    return res.status(403).json({ error: `Forbidden: Role ${role || 'UNKNOWN'} cannot access Accounting & Auditing.` });
  }
  return next();
}

function requireAccountingWrite(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const role = String(req.user?.role || '').toUpperCase();
  if (!WRITE_ROLES.has(role)) {
    return res.status(403).json({ error: `Forbidden: Role ${role || 'UNKNOWN'} has read-only accounting access.` });
  }
  return next();
}

function requireAuditorOrAccountant(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const role = String(req.user?.role || '').toUpperCase();
  if (!REVIEW_ROLES.has(role)) {
    return res.status(403).json({ error: `Forbidden: Role ${role || 'UNKNOWN'} cannot update review status.` });
  }
  return next();
}

router.use(requireAuth, requireStaff);

// ── 1. ACCOUNTING DASHBOARD ──────────────────────────────────────────────────
router.get('/dashboard', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureAccountingDefaults();
    const { from, to, financialYear } = getFyDateRange(
      req.query.fy ? String(req.query.fy) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );

    const prisma = getPrisma();
    const [statements, gst, discrepancies, entries, locks] = await Promise.all([
      computeFinancialStatements(from, to),
      computeGstReports(from, to),
      scanFinancialDiscrepancies(from, to),
      prisma.accountingJournalEntry.findMany({
        where: { status: 'POSTED', entryDate: { gte: from, lte: to } },
        select: { entryDate: true, voucherType: true, totalDebit: true },
      }),
      prisma.accountingPeriodLock.findMany({ where: { isLocked: true }, orderBy: { lockToDate: 'desc' } }),
    ]);

    // Monthly financial summary (Sales, Purchases, Expenses)
    const monthlyMap = new Map<string, { month: string; sales: number; purchases: number; expenses: number; receipts: number }>();
    for (const e of entries) {
      const m = e.entryDate.toISOString().slice(0, 7);
      const cur = monthlyMap.get(m) || { month: m, sales: 0, purchases: 0, expenses: 0, receipts: 0 };
      const amt = Number(e.totalDebit || 0);
      if (e.voucherType === 'SALES') cur.sales = round2(cur.sales + amt);
      else if (e.voucherType === 'PURCHASE') cur.purchases = round2(cur.purchases + amt);
      else if (e.voucherType === 'EXPENSE') cur.expenses = round2(cur.expenses + amt);
      else if (e.voucherType === 'RECEIPT') cur.receipts = round2(cur.receipts + amt);
      monthlyMap.set(m, cur);
    }

    res.json({
      financialYear,
      from: from.toISOString().slice(0, 10),
      to: to.toISOString().slice(0, 10),
      kpis: {
        ...statements.kpis,
        gstPayable: gst.summary.netGstLiability,
        gstInputItc: gst.summary.totalInputItc,
        gstOutput: gst.summary.totalOutputGst,
      },
      monthlySummary: Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
      discrepancyCount: discrepancies.length,
      lockedPeriodsCount: locks.length,
      gstConfig: gst.config,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 2. IDEMPOTENT ERP SYNC ───────────────────────────────────────────────────
router.post('/sync-erp', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await syncErpTransactionsToLedger(
      req.user?.username || 'STAFF',
      req.user?.role || 'ACCOUNTS'
    );
    res.json({ ok: true, ...result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 3. CHART OF ACCOUNTS ─────────────────────────────────────────────────────
router.get('/accounts', requireAccountingView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureAccountingDefaults();
    const prisma = getPrisma();
    const accounts = await prisma.accountingAccount.findMany({ orderBy: { code: 'asc' } });
    res.json({ data: accounts.map((a) => ({ ...a, openingBalance: Number(a.openingBalance) })) });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/accounts', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const { code, name, accountType, subType, openingBalance } = req.body || {};
    if (!code || !name || !accountType) {
      return res.status(400).json({ error: 'code, name, and accountType are required' });
    }
    const created = await prisma.accountingAccount.create({
      data: {
        accountId: `ACC-${String(code).trim()}`,
        code: String(code).trim(),
        name: String(name).trim(),
        accountType: String(accountType).toUpperCase(),
        subType: String(subType || 'GENERAL').toUpperCase(),
        openingBalance: round2(Number(openingBalance) || 0),
        isSystem: false,
        isActive: true,
      },
    });
    await writeFinancialAuditLog(prisma, {
      entityType: 'ACCOUNT',
      entityId: created.accountId,
      action: 'CREATED',
      transactionRef: created.code,
      updatedValue: created,
      reason: 'Added account to Chart of Accounts',
      actorUsername: req.user?.username || 'STAFF',
      actorRole: req.user?.role || 'ACCOUNTS',
    });
    res.status(201).json({ data: { ...created, openingBalance: Number(created.openingBalance) } });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ── 4. JOURNAL ENTRIES, REVERSAL-ONLY & CA REVIEW ────────────────────────────
router.get('/journals', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureAccountingDefaults();
    const prisma = getPrisma();
    const { from, to } = getFyDateRange(
      req.query.fy ? String(req.query.fy) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );
    const voucherType = String(req.query.voucherType || '').trim();
    const reviewStatus = String(req.query.reviewStatus || '').trim();

    const where: any = { entryDate: { gte: from, lte: to } };
    if (voucherType && voucherType !== 'ALL') where.voucherType = voucherType;
    if (reviewStatus && reviewStatus !== 'ALL') where.reviewStatus = reviewStatus;

    const rows = await prisma.accountingJournalEntry.findMany({
      where,
      include: { lines: { include: { account: { select: { name: true, accountType: true } } } } },
      orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
      take: 300,
    });
    res.json({
      data: rows.map((e) => ({
        ...e,
        totalDebit: Number(e.totalDebit),
        totalCredit: Number(e.totalCredit),
        lines: e.lines.map((l) => ({
          ...l,
          accountName: l.account?.name || l.accountCode,
          debit: Number(l.debit),
          credit: Number(l.credit),
          taxableAmount: Number(l.taxableAmount),
          cgstAmount: Number(l.cgstAmount),
          sgstAmount: Number(l.sgstAmount),
          igstAmount: Number(l.igstAmount),
        })),
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/journals', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const b = req.body || {};
    const result = await postJournalEntry({
      entryDate: b.entryDate || new Date(),
      voucherType: b.voucherType || 'JOURNAL',
      voucherNo: b.voucherNo,
      referenceType: b.referenceType || 'MANUAL',
      referenceId: b.referenceId,
      idempotencyKey: b.idempotencyKey,
      partyName: b.partyName,
      partyGstin: b.partyGstin,
      narration: String(b.narration || 'Manual Journal Entry'),
      lines: b.lines || [],
      actorUsername: req.user?.username || 'STAFF',
      actorRole: req.user?.role || 'ACCOUNTS',
    });
    res.status(201).json(result);
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

router.post('/journals/:entryId/reverse', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await reverseJournalEntry({
      entryId: String(req.params.entryId),
      reason: String(req.body?.reason || ''),
      actorUsername: req.user?.username || 'STAFF',
      actorRole: req.user?.role || 'ACCOUNTS',
    });
    res.json({ ok: true, ...result });
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

router.post('/journals/:entryId/review', requireAuditorOrAccountant, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const entryId = String(req.params.entryId);
    const status = String(req.body?.reviewStatus || 'REVIEWED').toUpperCase();
    if (!['PENDING', 'REVIEWED', 'NEEDS_CORRECTION'].includes(status)) {
      return res.status(400).json({ error: 'Invalid reviewStatus' });
    }
    const prev = await prisma.accountingJournalEntry.findUnique({ where: { entryId } });
    if (!prev) return res.status(404).json({ error: 'Journal entry not found' });

    const updated = await prisma.accountingJournalEntry.update({
      where: { entryId },
      data: {
        reviewStatus: status,
        reviewedBy: req.user?.username || 'CA',
        reviewedAt: new Date(),
        reviewNotes: String(req.body?.reviewNotes || ''),
      },
    });

    await writeFinancialAuditLog(prisma, {
      entityType: 'CA_REVIEW',
      entityId: entryId,
      action: `MARKED_${status}`,
      transactionRef: prev.voucherNo,
      previousValue: { reviewStatus: prev.reviewStatus },
      updatedValue: { reviewStatus: status, reviewNotes: updated.reviewNotes },
      reason: updated.reviewNotes || `Marked ${status} by CA/Auditor`,
      actorUsername: req.user?.username || 'CA',
      actorRole: req.user?.role || 'AUDITOR',
    });

    res.json({ ok: true, data: updated });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ── 5. GENERAL LEDGER / CASH BOOK / BANK BOOK ────────────────────────────────
router.get('/ledger', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureAccountingDefaults();
    const prisma = getPrisma();
    const accountCode = String(req.query.accountCode || '1000').trim();
    const { from, to } = getFyDateRange(
      req.query.fy ? String(req.query.fy) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );

    const account = await prisma.accountingAccount.findUnique({ where: { code: accountCode } });
    if (!account) return res.status(404).json({ error: `Account ${accountCode} not found` });

    const lines = await prisma.accountingJournalLine.findMany({
      where: {
        accountCode,
        entry: { status: 'POSTED', entryDate: { gte: from, lte: to } },
      },
      include: { entry: true },
      orderBy: { entry: { entryDate: 'asc' } },
      take: 500,
    });

    const isDebitNormal = account.accountType === 'ASSET' || account.accountType === 'EXPENSE';
    let running = round2(Number(account.openingBalance || 0));
    const ledgerRows = lines.map((l) => {
      const d = round2(Number(l.debit || 0));
      const c = round2(Number(l.credit || 0));
      running = isDebitNormal ? round2(running + d - c) : round2(running + c - d);
      return {
        date: l.entry.entryDate.toISOString().slice(0, 10),
        voucherNo: l.entry.voucherNo,
        voucherType: l.entry.voucherType,
        partyName: l.entry.partyName,
        narration: l.lineNote || l.entry.narration,
        debit: d,
        credit: c,
        balance: running,
      };
    });

    res.json({
      account: { ...account, openingBalance: Number(account.openingBalance) },
      closingBalance: running,
      rows: ledgerRows,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 6. FINANCIAL STATEMENTS (Trial Balance, P&L, Balance Sheet) ──────────────
router.get('/statements', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { from, to, financialYear } = getFyDateRange(
      req.query.fy ? String(req.query.fy) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );
    const statements = await computeFinancialStatements(from, to);
    res.json({ financialYear, from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10), ...statements });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 7. REGISTERS & EXPENSES ──────────────────────────────────────────────────
router.get('/registers', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureAccountingDefaults();
    const prisma = getPrisma();
    const { from, to, financialYear } = getFyDateRange(
      req.query.fy ? String(req.query.fy) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );

    const [sales, purchases, expenses, arLines, apLines] = await Promise.all([
      prisma.accountingJournalEntry.findMany({
        where: { status: 'POSTED', voucherType: 'SALES', entryDate: { gte: from, lte: to } },
        orderBy: { entryDate: 'desc' },
        take: 300,
      }),
      prisma.accountingJournalEntry.findMany({
        where: { status: 'POSTED', voucherType: 'PURCHASE', entryDate: { gte: from, lte: to } },
        orderBy: { entryDate: 'desc' },
        take: 300,
      }),
      prisma.accountingExpense.findMany({
        where: { expenseDate: { gte: from, lte: to } },
        orderBy: { expenseDate: 'desc' },
        take: 300,
      }),
      prisma.accountingJournalLine.findMany({
        where: { accountCode: '1100', entry: { status: 'POSTED' } },
        include: { entry: { select: { partyName: true, voucherNo: true, entryDate: true } } },
      }),
      prisma.accountingJournalLine.findMany({
        where: { accountCode: '2000', entry: { status: 'POSTED' } },
        include: { entry: { select: { partyName: true, voucherNo: true, entryDate: true } } },
      }),
    ]);

    const partyGroup = (list: typeof arLines, isAr: boolean) => {
      const m = new Map<string, { partyName: string; billed: number; paid: number; outstanding: number }>();
      for (const l of list) {
        const name = l.entry.partyName || 'General';
        const cur = m.get(name) || { partyName: name, billed: 0, paid: 0, outstanding: 0 };
        if (isAr) {
          cur.billed = round2(cur.billed + Number(l.debit));
          cur.paid = round2(cur.paid + Number(l.credit));
          cur.outstanding = round2(cur.billed - cur.paid);
        } else {
          cur.billed = round2(cur.billed + Number(l.credit));
          cur.paid = round2(cur.paid + Number(l.debit));
          cur.outstanding = round2(cur.billed - cur.paid);
        }
        m.set(name, cur);
      }
      return Array.from(m.values()).filter((p) => p.outstanding > 0.01);
    };

    res.json({
      financialYear,
      salesRegister: sales.map((s) => ({ ...s, totalDebit: Number(s.totalDebit), totalCredit: Number(s.totalCredit) })),
      purchaseRegister: purchases.map((p) => ({ ...p, totalDebit: Number(p.totalDebit), totalCredit: Number(p.totalCredit) })),
      expenseRegister: expenses.map((ex) => ({
        ...ex,
        baseAmount: Number(ex.baseAmount),
        gstRate: Number(ex.gstRate),
        cgstAmount: Number(ex.cgstAmount),
        sgstAmount: Number(ex.sgstAmount),
        igstAmount: Number(ex.igstAmount),
        totalAmount: Number(ex.totalAmount),
      })),
      customerOutstanding: partyGroup(arLines, true),
      supplierPayables: partyGroup(apLines, false),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/expenses', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureAccountingDefaults();
    const prisma = getPrisma();
    const b = req.body || {};
    const baseAmount = round2(Number(b.baseAmount || 0));
    if (baseAmount <= 0 || !b.category) {
      return res.status(400).json({ error: 'category and positive baseAmount are required' });
    }
    const gstRate = round2(Number(b.gstRate || 0));
    const isInterState = Boolean(b.isInterState);
    const split = computeGstSplit({ taxableAmount: baseAmount, gstRate, isInterState });
    const expenseDate = b.expenseDate ? new Date(b.expenseDate) : new Date();
    const fy = getIndianFinancialYear(expenseDate);
    const paymentMode = String(b.paymentMode || 'CASH').toUpperCase();
    const paidAccountCode = paymentMode === 'CASH' ? '1000' : '1010';
    const expenseAccountCode = String(b.accountCode || (String(b.category).toLowerCase().includes('rent') ? '5300' : '5200'));
    const isItcEligible = Boolean(b.isItcEligible) && split.totalTax > 0;

    const lines: JournalLineInput[] = [
      {
        accountCode: expenseAccountCode,
        debit: isItcEligible ? baseAmount : split.grandTotal,
        credit: 0,
        hsnSac: String(b.hsnSac || ''),
        taxableAmount: baseAmount,
        cgstRate: split.cgstRate,
        cgstAmount: split.cgstAmount,
        sgstRate: split.sgstRate,
        sgstAmount: split.sgstAmount,
        igstRate: split.igstRate,
        igstAmount: split.igstAmount,
        isReverseCharge: Boolean(b.isReverseCharge),
        lineNote: `${b.category} — ${b.vendorName || 'Expense'}`,
      },
      { accountCode: paidAccountCode, debit: 0, credit: split.grandTotal, lineNote: `Paid via ${paymentMode}` },
    ];
    if (isItcEligible) {
      if (split.cgstAmount > 0) lines.push({ accountCode: '1310', debit: split.cgstAmount, credit: 0, lineNote: 'Input CGST (ITC)' });
      if (split.sgstAmount > 0) lines.push({ accountCode: '1320', debit: split.sgstAmount, credit: 0, lineNote: 'Input SGST (ITC)' });
      if (split.igstAmount > 0) lines.push({ accountCode: '1330', debit: split.igstAmount, credit: 0, lineNote: 'Input IGST (ITC)' });
    }

    const posted = await postJournalEntry({
      entryDate: expenseDate,
      voucherType: 'EXPENSE',
      referenceType: 'EXPENSE',
      referenceId: String(b.billNumber || ''),
      partyName: String(b.vendorName || b.category),
      partyGstin: String(b.vendorGstin || ''),
      narration: `${b.category}${b.vendorName ? ` (${b.vendorName})` : ''}${b.notes ? ` — ${b.notes}` : ''}`,
      lines,
      actorUsername: req.user?.username || 'STAFF',
      actorRole: req.user?.role || 'ACCOUNTS',
    });

    const expense = await prisma.accountingExpense.create({
      data: {
        expenseId: `EXP-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        expenseDate,
        financialYear: fy,
        category: String(b.category).trim(),
        accountCode: expenseAccountCode,
        vendorName: String(b.vendorName || '').trim(),
        vendorGstin: String(b.vendorGstin || '').trim(),
        billNumber: String(b.billNumber || '').trim(),
        hsnSac: String(b.hsnSac || '').trim(),
        baseAmount,
        gstRate,
        cgstAmount: split.cgstAmount,
        sgstAmount: split.sgstAmount,
        igstAmount: split.igstAmount,
        totalAmount: split.grandTotal,
        isItcEligible,
        isReverseCharge: Boolean(b.isReverseCharge),
        paymentMode,
        paidAccountCode,
        journalEntryId: posted.entry.entryId,
        notes: String(b.notes || ''),
        recordedBy: req.user?.username || 'STAFF',
      },
    });

    res.status(201).json({
      data: { ...expense, baseAmount: Number(expense.baseAmount), totalAmount: Number(expense.totalAmount) },
      journalEntryId: posted.entry.entryId,
    });
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

// ── 8. GST SETTINGS, REPORTS & CREDIT/DEBIT NOTES ────────────────────────────
router.get('/gst/settings', requireAccountingView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    res.json({ data: await getGstConfig() });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/gst/settings', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const prev = await getGstConfig();
    const next = { ...DEFAULT_GST_CONFIG, ...prev, ...(req.body || {}) };
    await prisma.siteContent.upsert({
      where: { key: ACCOUNTING_GST_SETTINGS_KEY },
      update: { dataJson: next as any, updatedBy: req.user?.username || 'STAFF' },
      create: {
        key: ACCOUNTING_GST_SETTINGS_KEY,
        section: 'ACCOUNTING_SETTINGS',
        title: 'GST Business Registration & Tax Settings',
        dataJson: next as any,
        updatedBy: req.user?.username || 'STAFF',
      },
    });
    await writeFinancialAuditLog(prisma, {
      entityType: 'GST_SETTINGS',
      entityId: ACCOUNTING_GST_SETTINGS_KEY,
      action: 'UPDATED',
      previousValue: prev,
      updatedValue: next,
      reason: 'Updated GST business registration & tax configuration',
      actorUsername: req.user?.username || 'STAFF',
      actorRole: req.user?.role || 'ACCOUNTS',
    });
    res.json({ ok: true, data: next });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.get('/gst/reports', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { from, to, financialYear } = getFyDateRange(
      req.query.fy ? String(req.query.fy) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );
    const data = await computeGstReports(from, to);
    res.json({ financialYear, from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10), ...data });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/tax-notes', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const b = req.body || {};
    const noteType = String(b.noteType || 'CREDIT_NOTE').toUpperCase() === 'DEBIT_NOTE' ? 'DEBIT_NOTE' : 'CREDIT_NOTE';
    const taxableAmount = round2(Number(b.taxableAmount || 0));
    if (taxableAmount <= 0 || !b.partyName) {
      return res.status(400).json({ error: 'partyName and positive taxableAmount are required' });
    }
    const gstRate = round2(Number(b.gstRate || 0));
    const split = computeGstSplit({ taxableAmount, gstRate, isInterState: Boolean(b.isInterState) });
    const noteDate = b.noteDate ? new Date(b.noteDate) : new Date();
    const fy = getIndianFinancialYear(noteDate);
    const noteNumber = `${noteType === 'CREDIT_NOTE' ? 'CN' : 'DN'}-${fy.replace('-', '')}-${Date.now().toString().slice(-5)}`;

    const isCn = noteType === 'CREDIT_NOTE';
    const lines: JournalLineInput[] = isCn
      ? [
          { accountCode: '4000', debit: taxableAmount, credit: 0, hsnSac: String(b.hsnSac || ''), taxableAmount, lineNote: `Credit Note ${noteNumber}` },
          ...(split.cgstAmount > 0 ? [{ accountCode: '2110', debit: split.cgstAmount, credit: 0 }] : []),
          ...(split.sgstAmount > 0 ? [{ accountCode: '2120', debit: split.sgstAmount, credit: 0 }] : []),
          ...(split.igstAmount > 0 ? [{ accountCode: '2130', debit: split.igstAmount, credit: 0 }] : []),
          { accountCode: '1100', debit: 0, credit: split.grandTotal, lineNote: `AR reduction ${b.partyName}` },
        ]
      : [
          { accountCode: '1100', debit: split.grandTotal, credit: 0, lineNote: `Debit Note ${noteNumber}` },
          { accountCode: '4000', debit: 0, credit: taxableAmount, hsnSac: String(b.hsnSac || ''), taxableAmount },
          ...(split.cgstAmount > 0 ? [{ accountCode: '2110', debit: 0, credit: split.cgstAmount }] : []),
          ...(split.sgstAmount > 0 ? [{ accountCode: '2120', debit: 0, credit: split.sgstAmount }] : []),
          ...(split.igstAmount > 0 ? [{ accountCode: '2130', debit: 0, credit: split.igstAmount }] : []),
        ];

    const posted = await postJournalEntry({
      entryDate: noteDate,
      voucherType: noteType,
      voucherNo: noteNumber,
      referenceType: noteType,
      referenceId: String(b.originalInvoiceNo || ''),
      partyName: String(b.partyName),
      partyGstin: String(b.partyGstin || ''),
      narration: `${noteType} ${noteNumber}: ${b.reason || 'Tax adjustment'}`,
      lines,
      actorUsername: req.user?.username || 'STAFF',
      actorRole: req.user?.role || 'ACCOUNTS',
    });

    const created = await prisma.accountingTaxNote.create({
      data: {
        noteId: `TN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        noteNumber,
        noteType,
        noteDate,
        financialYear: fy,
        originalInvoiceNo: String(b.originalInvoiceNo || ''),
        partyName: String(b.partyName),
        partyGstin: String(b.partyGstin || ''),
        hsnSac: String(b.hsnSac || ''),
        taxableAmount,
        gstRate,
        cgstAmount: split.cgstAmount,
        sgstAmount: split.sgstAmount,
        igstAmount: split.igstAmount,
        totalAmount: split.grandTotal,
        reason: String(b.reason || ''),
        journalEntryId: posted.entry.entryId,
        createdBy: req.user?.username || 'STAFF',
      },
    });
    res.status(201).json({ data: { ...created, totalAmount: Number(created.totalAmount) } });
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

// ── 9. BANK RECONCILIATION ───────────────────────────────────────────────────
router.get('/bank-reconciliation', requireAccountingView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const rows = await prisma.accountingBankReconciliation.findMany({ orderBy: { statementDate: 'desc' }, take: 200 });
    res.json({
      data: rows.map((r) => ({
        ...r,
        depositAmount: Number(r.depositAmount),
        withdrawalAmount: Number(r.withdrawalAmount),
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/bank-reconciliation', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const b = req.body || {};
    const created = await prisma.accountingBankReconciliation.create({
      data: {
        reconId: `REC-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        accountCode: String(b.accountCode || '1010'),
        statementDate: b.statementDate ? new Date(b.statementDate) : new Date(),
        description: String(b.description || 'Bank Entry'),
        referenceNo: String(b.referenceNo || ''),
        depositAmount: round2(Math.max(0, Number(b.depositAmount) || 0)),
        withdrawalAmount: round2(Math.max(0, Number(b.withdrawalAmount) || 0)),
        status: 'UNMATCHED',
      },
    });
    res.status(201).json({ data: created });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/bank-reconciliation/:reconId/match', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const reconId = String(req.params.reconId);
    const status = req.body?.status === 'DISCREPANCY' ? 'DISCREPANCY' : 'MATCHED';
    const updated = await prisma.accountingBankReconciliation.update({
      where: { reconId },
      data: {
        matchedEntryId: req.body?.matchedEntryId ? String(req.body.matchedEntryId) : null,
        status,
        reconciledBy: req.user?.username || 'STAFF',
        reconciledAt: new Date(),
      },
    });
    res.json({ data: updated });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ── 10. FIXED ASSETS & DEPRECIATION ──────────────────────────────────────────
router.get('/fixed-assets', requireAccountingView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const rows = await prisma.accountingFixedAsset.findMany({ where: { isActive: true }, orderBy: { purchaseDate: 'desc' } });
    res.json({
      data: rows.map((a) => ({
        ...a,
        purchaseCost: Number(a.purchaseCost),
        salvageValue: Number(a.salvageValue),
        depreciationRate: Number(a.depreciationRate),
        accumulatedDep: Number(a.accumulatedDep),
        netBookValue: Number(a.netBookValue),
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/fixed-assets', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const b = req.body || {};
    const cost = round2(Number(b.purchaseCost || 0));
    if (!b.name || cost <= 0) return res.status(400).json({ error: 'name and positive purchaseCost are required' });
    const created = await prisma.accountingFixedAsset.create({
      data: {
        assetId: `FA-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: String(b.name).trim(),
        category: String(b.category || 'Sewing Machinery & Equipment'),
        purchaseDate: b.purchaseDate ? new Date(b.purchaseDate) : new Date(),
        purchaseCost: cost,
        salvageValue: round2(Math.max(0, Number(b.salvageValue) || 0)),
        depreciationRate: round2(Math.min(100, Math.max(0, Number(b.depreciationRate) || 15))),
        depreciationMethod: b.depreciationMethod === 'SLM' ? 'SLM' : 'WDV',
        accumulatedDep: 0,
        netBookValue: cost,
        notes: String(b.notes || ''),
      },
    });
    res.status(201).json({ data: { ...created, purchaseCost: Number(created.purchaseCost), netBookValue: Number(created.netBookValue) } });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/fixed-assets/:assetId/depreciate', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const asset = await prisma.accountingFixedAsset.findUnique({ where: { assetId: String(req.params.assetId) } });
    if (!asset) return res.status(404).json({ error: 'Fixed asset not found' });
    const cost = Number(asset.purchaseCost);
    const salvage = Number(asset.salvageValue);
    const nbv = Number(asset.netBookValue);
    const rate = Number(asset.depreciationRate);
    const rawDep = asset.depreciationMethod === 'SLM' ? round2(((cost - salvage) * rate) / 100) : round2((nbv * rate) / 100);
    const depAmount = round2(Math.min(Math.max(0, nbv - salvage), rawDep));
    if (depAmount <= 0) return res.status(400).json({ error: 'Asset is already fully depreciated to salvage value.' });

    await postJournalEntry({
      entryDate: new Date(),
      voucherType: 'DEPRECIATION',
      referenceType: 'FIXED_ASSET',
      referenceId: asset.assetId,
      partyName: asset.name,
      narration: `Annual depreciation (${asset.depreciationMethod} @ ${rate}%) for ${asset.name}`,
      lines: [
        { accountCode: '5400', debit: depAmount, credit: 0, lineNote: `Depreciation — ${asset.name}` },
        { accountCode: '1590', debit: 0, credit: depAmount, lineNote: `Accumulated Depreciation — ${asset.name}` },
      ],
      actorUsername: req.user?.username || 'STAFF',
      actorRole: req.user?.role || 'ACCOUNTS',
    });

    const updated = await prisma.accountingFixedAsset.update({
      where: { assetId: asset.assetId },
      data: {
        accumulatedDep: round2(Number(asset.accumulatedDep) + depAmount),
        netBookValue: round2(nbv - depAmount),
      },
    });
    res.json({ ok: true, depAmount, data: { ...updated, netBookValue: Number(updated.netBookValue), accumulatedDep: Number(updated.accumulatedDep) } });
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

// ── 11. PERIOD LOCKS & IMMUTABLE AUDIT TRAIL ─────────────────────────────────
router.get('/period-locks', requireAccountingView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const rows = await prisma.accountingPeriodLock.findMany({ orderBy: { lockFromDate: 'desc' } });
    res.json({ data: rows });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/period-locks', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const b = req.body || {};
    if (!b.lockFromDate || !b.lockToDate) return res.status(400).json({ error: 'lockFromDate and lockToDate are required' });
    const fromD = new Date(b.lockFromDate);
    const toD = new Date(b.lockToDate);
    toD.setHours(23, 59, 59, 999);
    const fy = String(b.financialYear || getIndianFinancialYear(fromD));
    const created = await prisma.accountingPeriodLock.create({
      data: {
        lockId: `LOCK-${Date.now()}`,
        financialYear: fy,
        periodLabel: String(b.periodLabel || `${b.lockFromDate} to ${b.lockToDate}`),
        lockFromDate: fromD,
        lockToDate: toD,
        isLocked: true,
        lockedBy: req.user?.username || 'STAFF',
        reason: String(b.reason || 'Finalized accounting period'),
      },
    });
    await writeFinancialAuditLog(prisma, {
      entityType: 'PERIOD_LOCK',
      entityId: created.lockId,
      action: 'LOCKED',
      transactionRef: created.periodLabel,
      updatedValue: created,
      reason: created.reason,
      actorUsername: req.user?.username || 'STAFF',
      actorRole: req.user?.role || 'ACCOUNTS',
    });
    res.status(201).json({ data: created });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/period-locks/:lockId/unlock', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const lockId = String(req.params.lockId);
    const updated = await prisma.accountingPeriodLock.update({
      where: { lockId },
      data: { isLocked: false },
    });
    await writeFinancialAuditLog(prisma, {
      entityType: 'PERIOD_LOCK',
      entityId: lockId,
      action: 'UNLOCKED',
      transactionRef: updated.periodLabel,
      reason: String(req.body?.reason || 'Re-opened by authorized owner/admin'),
      actorUsername: req.user?.username || 'STAFF',
      actorRole: req.user?.role || 'ACCOUNTS',
    });
    res.json({ data: updated });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.get('/audit-trail', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const { from, to } = getFyDateRange(
      req.query.fy ? String(req.query.fy) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );
    const [logs, discrepancies] = await Promise.all([
      prisma.financialAuditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 300 }),
      scanFinancialDiscrepancies(from, to),
    ]);
    res.json({ logs, discrepancies });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 12. COMPLETE 15-SCHEDULE TAX FILING PACKAGE ──────────────────────────────
router.get('/tax-package', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureAccountingDefaults();
    const prisma = getPrisma();
    const { from, to, financialYear } = getFyDateRange(
      req.query.fy ? String(req.query.fy) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );

    const [statements, gst, discrepancies, invItems, fixedAssets, expenses, sales, purchases, cashLines, bankLines] =
      await Promise.all([
        computeFinancialStatements(from, to),
        computeGstReports(from, to),
        scanFinancialDiscrepancies(from, to),
        prisma.inventoryItem.findMany({ where: { isArchived: false } }),
        prisma.accountingFixedAsset.findMany({ where: { isActive: true } }),
        prisma.accountingExpense.findMany({ where: { expenseDate: { gte: from, lte: to } }, orderBy: { expenseDate: 'asc' } }),
        prisma.accountingJournalEntry.findMany({ where: { status: 'POSTED', voucherType: 'SALES', entryDate: { gte: from, lte: to } }, orderBy: { entryDate: 'asc' } }),
        prisma.accountingJournalEntry.findMany({ where: { status: 'POSTED', voucherType: 'PURCHASE', entryDate: { gte: from, lte: to } }, orderBy: { entryDate: 'asc' } }),
        prisma.accountingJournalLine.findMany({ where: { accountCode: '1000', entry: { status: 'POSTED', entryDate: { gte: from, lte: to } } }, include: { entry: true } }),
        prisma.accountingJournalLine.findMany({ where: { accountCode: '1010', entry: { status: 'POSTED', entryDate: { gte: from, lte: to } } }, include: { entry: true } }),
      ]);

    const stockValuationRows = invItems.map((i) => ({
      itemId: i.itemId,
      sku: i.sku || i.itemId,
      name: i.name,
      category: i.category,
      qty: Number(i.quantity),
      unit: i.unit,
      unitCost: Number(i.purchasePrice || 0),
      totalValue: round2(Number(i.quantity) * Number(i.purchasePrice || 0)),
    }));

    res.json({
      generatedAt: new Date().toISOString(),
      financialYear,
      periodFrom: from.toISOString().slice(0, 10),
      periodTo: to.toISOString().slice(0, 10),
      preparationOnly: true,
      portalNotice: gst.portalNotice,
      business: gst.config,
      schedules: {
        s1_salesSummary: { count: sales.length, total: round2(sales.reduce((s, r) => s + Number(r.totalDebit), 0)), rows: sales.map((s) => ({ date: s.entryDate.toISOString().slice(0, 10), voucherNo: s.voucherNo, party: s.partyName, amount: Number(s.totalDebit) })) },
        s2_purchaseSummary: { count: purchases.length, total: round2(purchases.reduce((s, r) => s + Number(r.totalDebit), 0)), rows: purchases.map((p) => ({ date: p.entryDate.toISOString().slice(0, 10), voucherNo: p.voucherNo, supplier: p.partyName, gstin: p.partyGstin, amount: Number(p.totalDebit) })) },
        s3_expenseSummary: { count: expenses.length, total: round2(expenses.reduce((s, r) => s + Number(r.totalAmount), 0)), rows: expenses.map((e) => ({ date: e.expenseDate.toISOString().slice(0, 10), category: e.category, vendor: e.vendorName, billNo: e.billNumber, base: Number(e.baseAmount), gst: round2(Number(e.cgstAmount) + Number(e.sgstAmount) + Number(e.igstAmount)), total: Number(e.totalAmount) })) },
        s4_gstSummary: gst.summary,
        s5_inputTaxCredit: { totalItc: gst.summary.totalInputItc, rows: gst.purchaseGstReconciliation },
        s6_outputTaxStatement: { totalOutputGst: gst.summary.totalOutputGst, rows: gst.gstr1.rows, hsnSummary: gst.hsnSummary },
        s7_trialBalance: statements.trialBalance,
        s8_profitAndLoss: statements.profitAndLoss,
        s9_balanceSheet: statements.balanceSheet,
        s10_generalLedgerSummary: statements.trialBalance.rows,
        s11_bankAndCash: {
          cashClosing: statements.kpis.cashBalance,
          bankClosing: statements.kpis.bankBalance,
          cashTxCount: cashLines.length,
          bankTxCount: bankLines.length,
        },
        s12_outstandingPayments: {
          receivables: statements.kpis.outstandingReceivables,
          payables: statements.kpis.supplierPayables,
        },
        s13_stockValuation: {
          skuCount: stockValuationRows.length,
          totalValue: round2(stockValuationRows.reduce((s, r) => s + r.totalValue, 0)),
          rows: stockValuationRows,
        },
        s14_fixedAssetsAndDepreciation: {
          count: fixedAssets.length,
          totalCost: round2(fixedAssets.reduce((s, a) => s + Number(a.purchaseCost), 0)),
          totalAccumulatedDep: round2(fixedAssets.reduce((s, a) => s + Number(a.accumulatedDep), 0)),
          totalNetBookValue: round2(fixedAssets.reduce((s, a) => s + Number(a.netBookValue), 0)),
          rows: fixedAssets.map((a) => ({
            name: a.name,
            category: a.category,
            purchaseDate: a.purchaseDate.toISOString().slice(0, 10),
            cost: Number(a.purchaseCost),
            method: a.depreciationMethod,
            rate: Number(a.depreciationRate),
            accumulatedDep: Number(a.accumulatedDep),
            netBookValue: Number(a.netBookValue),
          })),
        },
        s15_taxAuditSupporting: {
          discrepancyCount: discrepancies.length,
          discrepancies,
          trialBalanceBalanced: statements.trialBalance.isBalanced,
          balanceSheetBalanced: statements.balanceSheet.isBalanced,
        },
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 13. CASH FLOW STATEMENT ──────────────────────────────────────────────────
router.get('/cash-flow', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureAccountingDefaults();
    const prisma = getPrisma();
    const { from, to, financialYear } = getFyDateRange(
      req.query.fy ? String(req.query.fy) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );

    const [cashBankAccounts, cashBankLines, fixedAssets] = await Promise.all([
      prisma.accountingAccount.findMany({ where: { code: { in: ['1000', '1010'] } } }),
      prisma.accountingJournalLine.findMany({
        where: { accountCode: { in: ['1000', '1010'] }, entry: { status: 'POSTED', entryDate: { gte: from, lte: to } } },
        include: { entry: true },
      }),
      prisma.accountingFixedAsset.findMany({ where: { purchaseDate: { gte: from, lte: to }, isActive: true } }),
    ]);

    const openingCashBank = round2(cashBankAccounts.reduce((s, a) => s + Number(a.openingBalance || 0), 0));
    let operatingInflows = 0;
    let operatingOutflows = 0;
    let financingNet = 0;

    for (const l of cashBankLines) {
      const inflow = Number(l.debit || 0);
      const outflow = Number(l.credit || 0);
      if (l.entry.voucherType === 'CONTRA') continue;
      if (l.entry.voucherType === 'JOURNAL' && l.entry.narration.toLowerCase().includes('capital')) {
        financingNet = round2(financingNet + inflow - outflow);
      } else {
        operatingInflows = round2(operatingInflows + inflow);
        operatingOutflows = round2(operatingOutflows + outflow);
      }
    }

    const investingOutflows = round2(fixedAssets.reduce((s, a) => s + Number(a.purchaseCost || 0), 0));
    const netOperating = round2(operatingInflows - operatingOutflows);
    const netInvesting = round2(-investingOutflows);
    const netCashChange = round2(netOperating + netInvesting + financingNet);
    const closingCashBank = round2(openingCashBank + netCashChange);

    res.json({
      financialYear,
      from: from.toISOString().slice(0, 10),
      to: to.toISOString().slice(0, 10),
      openingCashBank,
      operating: { inflows: operatingInflows, outflows: operatingOutflows, net: netOperating },
      investing: { assetPurchases: investingOutflows, net: netInvesting },
      financing: { net: financingNet },
      netCashChange,
      closingCashBank,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 14. GARMENT / CATEGORY PROFITABILITY ─────────────────────────────────────
router.get('/profitability', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const { from, to, financialYear } = getFyDateRange(
      req.query.fy ? String(req.query.fy) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );

    const [shopOrders, consumptions, payrolls] = await Promise.all([
      prisma.shopOrder.findMany({ where: { createdAt: { gte: from, lte: to }, status: { not: 'CANCELLED' } } }),
      prisma.inventoryConsumption.findMany({
        where: { createdAt: { gte: from, lte: to } },
        include: { item: { select: { purchasePrice: true } } },
      }),
      prisma.accountingPayrollEntry.findMany({ where: { financialYear } }),
    ]);

    const billRows = await prisma.siteContent.findMany({ where: { section: 'SHOP_BILLING' } });
    const billByOrder = new Map<string, number>();
    for (const br of billRows) {
      const d = br.dataJson as any;
      billByOrder.set(String(d?.orderId || br.key.replace(/^SHOP_BILL_/, '')), Number(d?.finalTotal || 0));
    }

    const sectionMap = new Map<string, { section: string; orderCount: number; revenue: number; materialCost: number; estimatedMargin: number }>();
    for (const ord of shopOrders) {
      const sec = ord.section || 'BLOUSE';
      const cur = sectionMap.get(sec) || { section: sec, orderCount: 0, revenue: 0, materialCost: 0, estimatedMargin: 0 };
      cur.orderCount++;
      cur.revenue = round2(cur.revenue + (billByOrder.get(ord.id) || 0));
      sectionMap.set(sec, cur);
    }

    const totalMaterialCost = round2(
      consumptions.reduce((s, c) => s + Number(c.netConsumedQty || 0) * Number(c.item?.purchasePrice || 0), 0)
    );
    const totalPayrollCost = round2(payrolls.reduce((s, p) => s + Number(p.netPayable || 0), 0));
    const totalRevenue = round2(Array.from(sectionMap.values()).reduce((s, r) => s + r.revenue, 0));

    const rows = Array.from(sectionMap.values()).map((r) => {
      const share = totalRevenue > 0 ? r.revenue / totalRevenue : 0;
      const allocMat = round2(totalMaterialCost * share);
      return { ...r, materialCost: allocMat, estimatedMargin: round2(r.revenue - allocMat) };
    });

    res.json({ financialYear, totalRevenue, totalMaterialCost, totalPayrollCost, rows });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 15. TDS REGISTER & INCOME TAX PREPARATION ────────────────────────────────
router.get('/tds', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const { financialYear } = getFyDateRange(req.query.fy ? String(req.query.fy) : undefined);
    const rows = await prisma.accountingTdsEntry.findMany({
      where: { financialYear },
      orderBy: { deductionDate: 'desc' },
    });
    const totalDeducted = round2(rows.reduce((s, r) => s + Number(r.tdsAmount), 0));
    const totalDeposited = round2(rows.filter((r) => r.status === 'DEPOSITED').reduce((s, r) => s + Number(r.tdsAmount), 0));
    res.json({
      financialYear,
      preparationOnly: true,
      portalNotice: 'TDS preparation & challan tracking only. Official TDS deposits and returns (24Q/26Q) must be filed via TRACES / Income Tax e-Filing portal.',
      summary: { totalDeducted, totalDeposited, pendingDeposit: round2(totalDeducted - totalDeposited) },
      data: rows.map((r) => ({
        ...r,
        grossPayment: Number(r.grossPayment),
        tdsRate: Number(r.tdsRate),
        tdsAmount: Number(r.tdsAmount),
        netPaid: Number(r.netPaid),
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/tds', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const b = req.body || {};
    const gross = round2(Number(b.grossPayment || 0));
    const rate = round2(Number(b.tdsRate || 0));
    if (!b.deducteeName || gross <= 0 || rate < 0) {
      return res.status(400).json({ error: 'deducteeName, positive grossPayment, and valid tdsRate are required' });
    }
    const tdsAmount = round2((gross * rate) / 100);
    const netPaid = round2(gross - tdsAmount);
    const deductionDate = b.deductionDate ? new Date(b.deductionDate) : new Date();
    const fy = getIndianFinancialYear(deductionDate);

    const created = await prisma.accountingTdsEntry.create({
      data: {
        tdsId: `TDS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        deductionDate,
        financialYear: fy,
        sectionCode: String(b.sectionCode || '194C').toUpperCase(),
        deducteeName: String(b.deducteeName).trim(),
        deducteePan: String(b.deducteePan || '').toUpperCase().trim(),
        grossPayment: gross,
        tdsRate: rate,
        tdsAmount,
        netPaid,
        challanNumber: String(b.challanNumber || ''),
        challanDate: String(b.challanDate || ''),
        status: b.challanNumber ? 'DEPOSITED' : 'DEDUCTED',
        referenceId: String(b.referenceId || ''),
        notes: String(b.notes || ''),
        recordedBy: req.user?.username || 'STAFF',
      },
    });
    await writeFinancialAuditLog(prisma, {
      entityType: 'TDS_ENTRY',
      entityId: created.tdsId,
      action: 'CREATED',
      transactionRef: `${created.sectionCode}-${created.deducteeName}`,
      updatedValue: { grossPayment: gross, tdsAmount, sectionCode: created.sectionCode },
      reason: created.notes || 'TDS deduction recorded',
      actorUsername: req.user?.username || 'STAFF',
      actorRole: req.user?.role || 'ACCOUNTS',
    });
    res.status(201).json({ data: { ...created, grossPayment: gross, tdsAmount, netPaid, tdsRate: rate } });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.get('/income-tax', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const { from, to, financialYear } = getFyDateRange(req.query.fy ? String(req.query.fy) : undefined);
    const [statements, assets, tdsRows] = await Promise.all([
      computeFinancialStatements(from, to),
      prisma.accountingFixedAsset.findMany({ where: { isActive: true } }),
      prisma.accountingTdsEntry.findMany({ where: { financialYear } }),
    ]);

    const bookNetProfit = statements.profitAndLoss.netProfit;
    const bookDepreciation = round2(
      statements.trialBalance.allRows.find((r) => r.code === '5400')?.netBalance || 0
    );
    const allowableAssetDep = round2(assets.reduce((s, a) => s + Number(a.accumulatedDep || 0), 0));
    const estimatedTaxableProfit = round2(Math.max(0, bookNetProfit + bookDepreciation - allowableAssetDep));
    const tdsDeposited = round2(tdsRows.filter((t) => t.status === 'DEPOSITED').reduce((s, t) => s + Number(t.tdsAmount), 0));

    res.json({
      financialYear,
      preparationOnly: true,
      portalNotice: 'Income Tax computation summary for CA review only. Applicable slab/regime rates and official ITR filing must be completed on incometax.gov.in.',
      computation: {
        totalSales: statements.profitAndLoss.totalSales,
        totalExpenses: statements.profitAndLoss.totalExpenses,
        bookNetProfit,
        addBackBookDepreciation: bookDepreciation,
        lessAllowableDepreciation: allowableAssetDep,
        estimatedTaxableProfit,
        tdsCreditDeposited: tdsDeposited,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 16. EMPLOYEE & TAILOR WAGE FINANCE (PAYROLL) ─────────────────────────────
router.get('/payroll', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const { financialYear } = getFyDateRange(req.query.fy ? String(req.query.fy) : undefined);
    const rows = await prisma.accountingPayrollEntry.findMany({
      where: { financialYear },
      orderBy: [{ payPeriod: 'desc' }, { createdAt: 'desc' }],
    });
    const totalNetPaid = round2(rows.reduce((s, r) => s + Number(r.netPayable), 0));
    const totalStatutory = round2(rows.reduce((s, r) => s + Number(r.epfAmount) + Number(r.esiAmount) + Number(r.profTaxAmount), 0));
    res.json({
      financialYear,
      summary: { count: rows.length, totalNetPaid, totalStatutory },
      data: rows.map((r) => ({
        ...r,
        basePay: Number(r.basePay),
        pieceRatePay: Number(r.pieceRatePay),
        incentivesBonus: Number(r.incentivesBonus),
        advancesDeduct: Number(r.advancesDeduct),
        epfAmount: Number(r.epfAmount),
        esiAmount: Number(r.esiAmount),
        profTaxAmount: Number(r.profTaxAmount),
        otherDeductions: Number(r.otherDeductions),
        netPayable: Number(r.netPayable),
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/payroll', requireAccountingWrite, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureAccountingDefaults();
    const prisma = getPrisma();
    const b = req.body || {};
    if (!b.employeeName || !b.payPeriod) {
      return res.status(400).json({ error: 'employeeName and payPeriod (YYYY-MM) are required' });
    }
    const basePay = round2(Math.max(0, Number(b.basePay) || 0));
    const pieceRatePay = round2(Math.max(0, Number(b.pieceRatePay) || 0));
    const incentivesBonus = round2(Math.max(0, Number(b.incentivesBonus) || 0));
    const advancesDeduct = round2(Math.max(0, Number(b.advancesDeduct) || 0));
    const epfAmount = round2(Math.max(0, Number(b.epfAmount) || 0));
    const esiAmount = round2(Math.max(0, Number(b.esiAmount) || 0));
    const profTaxAmount = round2(Math.max(0, Number(b.profTaxAmount) || 0));
    const otherDeductions = round2(Math.max(0, Number(b.otherDeductions) || 0));
    const gross = round2(basePay + pieceRatePay + incentivesBonus);
    const totalDed = round2(advancesDeduct + epfAmount + esiAmount + profTaxAmount + otherDeductions);
    const netPayable = round2(Math.max(0, gross - totalDed));
    if (netPayable <= 0) return res.status(400).json({ error: 'Net payable salary/wage must be > 0' });

    const payDate = new Date();
    const fy = getIndianFinancialYear(payDate);
    const mode = String(b.paymentMode || 'CASH').toUpperCase();
    const cashOrBank = mode === 'CASH' ? '1000' : '1010';

    const posted = await postJournalEntry({
      entryDate: payDate,
      voucherType: 'PAYMENT',
      referenceType: 'PAYROLL',
      referenceId: `${b.employeeName}-${b.payPeriod}`,
      partyName: String(b.employeeName).trim(),
      narration: `Wage / Salary (${b.payType || 'PIECE_RATE'}) for ${b.employeeName} (${b.payPeriod})`,
      lines: [
        { accountCode: '5100', debit: netPayable, credit: 0, lineNote: `Tailor/Staff Wage — ${b.employeeName}` },
        { accountCode: cashOrBank, debit: 0, credit: netPayable, lineNote: `Paid via ${mode}` },
      ],
      actorUsername: req.user?.username || 'STAFF',
      actorRole: req.user?.role || 'ACCOUNTS',
    });

    const created = await prisma.accountingPayrollEntry.create({
      data: {
        payrollId: `PAY-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        payPeriod: String(b.payPeriod),
        financialYear: fy,
        employeeName: String(b.employeeName).trim(),
        employeeRole: String(b.employeeRole || 'TAILOR').toUpperCase(),
        payType: String(b.payType || 'PIECE_RATE').toUpperCase(),
        basePay,
        pieceRatePay,
        incentivesBonus,
        advancesDeduct,
        epfAmount,
        esiAmount,
        profTaxAmount,
        otherDeductions,
        netPayable,
        paymentMode: mode,
        paymentStatus: 'PAID',
        journalEntryId: posted.entry.entryId,
        notes: String(b.notes || ''),
        recordedBy: req.user?.username || 'STAFF',
      },
    });
    res.status(201).json({ data: { ...created, netPayable }, journalEntryId: posted.entry.entryId });
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

// ── 17. COMPLETE FINANCIAL YEAR EXPORT (STANDARD .ZIP ARCHIVE) ───────────────
function toCsvText(rows: Record<string, any>[]): string {
  if (!rows || rows.length === 0) return 'No records\n';
  const headers = Object.keys(rows[0]);
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}

router.get('/fy-export', requireAccountingView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureAccountingDefaults();
    const prisma = getPrisma();
    const { from, to, financialYear } = getFyDateRange(
      req.query.fy ? String(req.query.fy) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );

    const statements = await computeFinancialStatements(from, to);
    const gst = await computeGstReports(from, to);
    const discrepancies = await scanFinancialDiscrepancies(from, to);
    const [sales, purchases, expenses, tdsRows, payrollRows, invItems, assets, auditLogs] = await Promise.all([
      prisma.accountingJournalEntry.findMany({ where: { status: 'POSTED', voucherType: 'SALES', entryDate: { gte: from, lte: to } } }),
      prisma.accountingJournalEntry.findMany({ where: { status: 'POSTED', voucherType: 'PURCHASE', entryDate: { gte: from, lte: to } } }),
      prisma.accountingExpense.findMany({ where: { expenseDate: { gte: from, lte: to } } }),
      prisma.accountingTdsEntry.findMany({ where: { financialYear } }),
      prisma.accountingPayrollEntry.findMany({ where: { financialYear } }),
      prisma.inventoryItem.findMany({ where: { isArchived: false } }),
      prisma.accountingFixedAsset.findMany({ where: { isActive: true } }),
      prisma.financialAuditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 500 }),
    ]);

    const zipBuf = buildZipBuffer([
      {
        name: '00_README_AND_COMPLIANCE_NOTICE.txt',
        content: [
          `GIRIRAJ CITY GARMENTS — COMPLETE FINANCIAL YEAR EXPORT (FY ${financialYear})`,
          `Period: ${from.toISOString().slice(0, 10)} to ${to.toISOString().slice(0, 10)}`,
          `Generated At: ${new Date().toISOString()}`,
          `Business GSTIN: ${gst.config.gstin || 'Not Configured'}`,
          `Trial Balance Balanced: ${statements.trialBalance.isBalanced ? 'YES' : 'NO'}`,
          `Balance Sheet Balanced: ${statements.balanceSheet.isBalanced ? 'YES' : 'NO'}`,
          '',
          `COMPLIANCE NOTICE: ${gst.portalNotice}`,
        ].join('\n'),
      },
      { name: '01_Trial_Balance.csv', content: toCsvText(statements.trialBalance.rows) },
      {
        name: '02_Profit_and_Loss.csv',
        content: toCsvText([
          ...statements.profitAndLoss.incomeRows.map((r: any) => ({ Section: 'Income', Code: r.code, Account: r.name, Amount: r.netBalance })),
          ...statements.profitAndLoss.directExpenseRows.map((r: any) => ({ Section: 'Direct Expense', Code: r.code, Account: r.name, Amount: r.netBalance })),
          ...statements.profitAndLoss.operatingExpenseRows.map((r: any) => ({ Section: 'Operating Expense', Code: r.code, Account: r.name, Amount: r.netBalance })),
          { Section: 'SUMMARY', Code: '', Account: 'Gross Profit', Amount: statements.profitAndLoss.grossProfit },
          { Section: 'SUMMARY', Code: '', Account: 'Net Profit', Amount: statements.profitAndLoss.netProfit },
        ]),
      },
      {
        name: '03_Balance_Sheet.csv',
        content: toCsvText([
          ...statements.balanceSheet.assetRows.map((r: any) => ({ Classification: 'ASSET', Code: r.code, Account: r.name, Balance: r.netBalance })),
          ...statements.balanceSheet.liabilityRows.map((r: any) => ({ Classification: 'LIABILITY', Code: r.code, Account: r.name, Balance: r.netBalance })),
          ...statements.balanceSheet.equityRows.map((r: any) => ({ Classification: 'EQUITY', Code: r.code, Account: r.name, Balance: r.netBalance })),
          { Classification: 'EQUITY', Code: '', Account: 'Current Period Net Profit', Balance: statements.balanceSheet.currentPeriodProfit },
        ]),
      },
      { name: '04_Sales_Register.csv', content: toCsvText(sales.map((s) => ({ Date: s.entryDate.toISOString().slice(0, 10), Voucher: s.voucherNo, Party: s.partyName, Amount: Number(s.totalDebit), Status: s.status }))) },
      { name: '05_Purchase_Register.csv', content: toCsvText(purchases.map((p) => ({ Date: p.entryDate.toISOString().slice(0, 10), Voucher: p.voucherNo, Supplier: p.partyName, GSTIN: p.partyGstin, Amount: Number(p.totalDebit) }))) },
      { name: '06_Expense_Register.csv', content: toCsvText(expenses.map((e) => ({ Date: e.expenseDate.toISOString().slice(0, 10), Category: e.category, Vendor: e.vendorName, BillNo: e.billNumber, Base: Number(e.baseAmount), Total: Number(e.totalAmount) }))) },
      { name: '07_GST_GSTR1_and_HSN.csv', content: toCsvText(gst.gstr1.rows) },
      { name: '08_TDS_Register.csv', content: toCsvText(tdsRows.map((t) => ({ Date: t.deductionDate.toISOString().slice(0, 10), Section: t.sectionCode, Deductee: t.deducteeName, PAN: t.deducteePan, Gross: Number(t.grossPayment), Rate: Number(t.tdsRate), TDS: Number(t.tdsAmount), Challan: t.challanNumber, Status: t.status }))) },
      { name: '09_Payroll_and_Wages.csv', content: toCsvText(payrollRows.map((p) => ({ Period: p.payPeriod, Employee: p.employeeName, Role: p.employeeRole, Type: p.payType, NetPayable: Number(p.netPayable), EPF: Number(p.epfAmount), ESI: Number(p.esiAmount), PT: Number(p.profTaxAmount) }))) },
      { name: '10_Stock_Valuation.csv', content: toCsvText(invItems.map((i) => ({ SKU: i.sku || i.itemId, Name: i.name, Category: i.category, Qty: Number(i.quantity), Unit: i.unit, UnitCost: Number(i.purchasePrice), Value: round2(Number(i.quantity) * Number(i.purchasePrice)) }))) },
      { name: '11_Fixed_Assets.csv', content: toCsvText(assets.map((a) => ({ Name: a.name, Category: a.category, Cost: Number(a.purchaseCost), Method: a.depreciationMethod, AccDep: Number(a.accumulatedDep), NetBookValue: Number(a.netBookValue) }))) },
      { name: '12_Audit_Trail_and_Discrepancies.csv', content: toCsvText([...discrepancies.map((d) => ({ Type: 'DISCREPANCY', Severity: d.severity, Category: d.category, Ref: d.ref, Detail: d.message })), ...auditLogs.map((l) => ({ Type: 'AUDIT_LOG', Severity: l.action, Category: l.entityType, Ref: l.transactionRef || l.entityId, Detail: `${l.actorUsername}: ${l.reason}` }))]) },
    ]);

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="GCG-FY-${financialYear}-Complete-Financial-Package.zip"`);
    res.send(zipBuf);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
