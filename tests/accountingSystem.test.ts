import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';
import { getIndianFinancialYear, computeGstSplit } from '../server/services/accountingService';
import { buildAccountingDocumentHtml } from '../src/modules/accounts/AccountingPdfPrint';

describe('GCG Accounting, GST & Auditing — Pure Calculation & PDF Verification', () => {
  it('computes Indian Financial Year (April 1 – March 31) accurately across boundaries', () => {
    expect(getIndianFinancialYear('2026-03-31')).toBe('2025-26');
    expect(getIndianFinancialYear('2026-04-01')).toBe('2026-27');
    expect(getIndianFinancialYear('2027-01-01')).toBe('2026-27');
  });

  it('calculates intra-state CGST/SGST, inter-state IGST, and exempt GST splits accurately', () => {
    const intra = computeGstSplit({ taxableAmount: 1000, gstRate: 5, isInterState: false });
    expect(intra.cgstAmount).toBe(25);
    expect(intra.sgstAmount).toBe(25);
    expect(intra.igstAmount).toBe(0);
    expect(intra.grandTotal).toBe(1050);

    const inter = computeGstSplit({ taxableAmount: 2000, gstRate: 12, isInterState: true });
    expect(inter.cgstAmount).toBe(0);
    expect(inter.sgstAmount).toBe(0);
    expect(inter.igstAmount).toBe(240);
    expect(inter.grandTotal).toBe(2240);

    const exempt = computeGstSplit({ taxableAmount: 1500, gstRate: 5, isInterState: false, isExempt: true });
    expect(exempt.totalTax).toBe(0);
    expect(exempt.grandTotal).toBe(1500);
  });

  it('generates multi-page accounting PDF HTML with business header, GSTIN, totals and signature block', () => {
    const html = buildAccountingDocumentHtml({
      reportTitle: 'Trial Balance',
      financialYear: '2026-27',
      periodLabel: '2026-04-01 to 2027-03-31',
      business: { businessName: 'Giriraj City Garments', gstin: '33AAAAA0000A1Z5', address: 'Main Market' },
      sections: [{ title: 'Trial Balance', headers: ['Code', 'Account', 'Dr', 'Cr'], rows: [['1000', 'Cash', '₹100.00', '₹0.00']], totalsRow: ['TOTAL', '', '₹100.00', '₹100.00'] }],
    });
    expect(html).toContain('Giriraj City Garments');
    expect(html).toContain('33AAAAA0000A1Z5');
    expect(html).toContain('Authorized Signatory');
    expect(html).toContain('counter(page)');
  });
});

describe('GCG Accounting, GST & Auditing — Live Double-Entry, Period Lock, Tax Package & RBAC', () => {
  const prisma = getPrisma();
  const suffix = `AC${Date.now().toString().slice(-6)}`;
  const createdEntryIds: string[] = [];
  const createdLockIds: string[] = [];
  const createdExpenseIds: string[] = [];
  const createdTdsIds: string[] = [];
  const createdPayrollIds: string[] = [];

  const ownerToken = signAuthToken({
    userId: 'USR-ACC-OWNER',
    username: 'acc_test_owner',
    fullName: 'Owner',
    role: 'OWNER',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });

  const auditorToken = signAuthToken({
    userId: 'USR-ACC-CA',
    username: 'ca_auditor',
    fullName: 'External CA',
    role: 'AUDITOR',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });

  const stitchingToken = signAuthToken({
    userId: 'USR-ACC-STITCH',
    username: 'stitch_staff',
    fullName: 'Stitching Staff',
    role: 'STITCHING',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });

  beforeAll(() => {
    setTestDatabaseReadyOverride(true);
  });

  afterAll(async () => {
    for (const id of createdLockIds) {
      await prisma.accountingPeriodLock.deleteMany({ where: { lockId: id } }).catch(() => {});
    }
    for (const id of createdTdsIds) {
      await prisma.accountingTdsEntry.deleteMany({ where: { tdsId: id } }).catch(() => {});
    }
    for (const id of createdPayrollIds) {
      await prisma.accountingPayrollEntry.deleteMany({ where: { payrollId: id } }).catch(() => {});
    }
    for (const id of createdExpenseIds) {
      await prisma.accountingExpense.deleteMany({ where: { expenseId: id } }).catch(() => {});
    }
    for (const id of createdEntryIds) {
      await prisma.accountingJournalEntry.deleteMany({ where: { entryId: id } }).catch(() => {});
    }
    await prisma.financialAuditLog.deleteMany({ where: { actorUsername: { in: ['acc_test_owner', 'ca_auditor'] } } }).catch(() => {});
  });

  it('enforces RBAC: STITCHING denied (403), AUDITOR read-only (403 on post, 200 on read/review)', async () => {
    const denied = await request(app).get('/api/accounting/dashboard?fy=2026-27').set('Authorization', `Bearer ${stitchingToken}`);
    expect(denied.status).toBe(403);

    const caRead = await request(app).get('/api/accounting/statements?fy=2026-27').set('Authorization', `Bearer ${auditorToken}`);
    expect(caRead.status).toBe(200);

    const caWrite = await request(app)
      .post('/api/accounting/journals')
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ entryDate: '2026-10-15', narration: 'Unauthorized CA post', lines: [{ accountCode: '1000', debit: 100, credit: 0 }, { accountCode: '4000', debit: 0, credit: 100 }] });
    expect(caWrite.status).toBe(403);
  });

  it('enforces balanced double-entry, idempotency, reversal-only, CA review and period locking', async () => {
    // 1. Reject unbalanced entry
    const unbal = await request(app)
      .post('/api/accounting/journals')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        entryDate: '2026-10-15',
        narration: 'Unbalanced test',
        lines: [
          { accountCode: '1000', debit: 500, credit: 0 },
          { accountCode: '4000', debit: 0, credit: 400 },
        ],
      });
    expect(unbal.status).toBe(400);

    // 2. Post balanced sales entry with GST
    const idem = `ACC-IDEM-${suffix}`;
    const posted = await request(app)
      .post('/api/accounting/journals')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        entryDate: '2026-10-15',
        voucherType: 'SALES',
        idempotencyKey: idem,
        partyName: `Test Buyer ${suffix}`,
        narration: 'Test GST Sales',
        lines: [
          { accountCode: '1000', debit: 1050, credit: 0 },
          { accountCode: '4000', debit: 0, credit: 1000, hsnSac: '6206', taxableAmount: 1000, cgstRate: 2.5, cgstAmount: 25, sgstRate: 2.5, sgstAmount: 25 },
          { accountCode: '2110', debit: 0, credit: 25 },
          { accountCode: '2120', debit: 0, credit: 25 },
        ],
      });
    expect(posted.status).toBe(201);
    expect(posted.body.deduplicated).toBe(false);
    const entryId = posted.body.entry.entryId;
    createdEntryIds.push(entryId);

    // 3. Duplicate idempotencyKey does NOT create a second entry
    const dup = await request(app)
      .post('/api/accounting/journals')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        entryDate: '2026-10-15',
        voucherType: 'SALES',
        idempotencyKey: idem,
        narration: 'Duplicate retry',
        lines: [
          { accountCode: '1000', debit: 1050, credit: 0 },
          { accountCode: '4000', debit: 0, credit: 1050 },
        ],
      });
    expect(dup.status).toBe(201);
    expect(dup.body.deduplicated).toBe(true);

    // 4. CA marks voucher REVIEWED
    const rev = await request(app)
      .post(`/api/accounting/journals/${entryId}/review`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ reviewStatus: 'REVIEWED', reviewNotes: 'Verified with tax invoice' });
    expect(rev.status).toBe(200);
    expect(rev.body.data.reviewStatus).toBe('REVIEWED');

    // 5. Reversal-only creates mirror entry without deleting original
    const reversed = await request(app)
      .post(`/api/accounting/journals/${entryId}/reverse`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ reason: 'Test reversal verification' });
    expect(reversed.status).toBe(200);
    createdEntryIds.push(reversed.body.reversal.entryId);

    // 6. Period Lock blocks posting inside locked date range (423)
    const lock = await request(app)
      .post('/api/accounting/period-locks')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ financialYear: '2025-26', periodLabel: `Test Lock ${suffix}`, lockFromDate: '2025-04-01', lockToDate: '2025-04-30' });
    expect(lock.status).toBe(201);
    createdLockIds.push(lock.body.data.lockId);

    const blocked = await request(app)
      .post('/api/accounting/journals')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        entryDate: '2025-04-15',
        narration: 'Should be blocked by lock',
        lines: [
          { accountCode: '1000', debit: 100, credit: 0 },
          { accountCode: '4000', debit: 0, credit: 100 },
        ],
      });
    expect(blocked.status).toBe(423);
  });

  it('returns balanced Trial Balance, Balance Sheet, GST preparation reports and all 15 Tax Package schedules', async () => {
    const exp = await request(app)
      .post('/api/accounting/expenses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        expenseDate: '2026-11-05',
        category: 'Electricity',
        vendorName: `Power Co ${suffix}`,
        baseAmount: 1000,
        gstRate: 18,
        isItcEligible: true,
        paymentMode: 'BANK',
      });
    expect(exp.status).toBe(201);
    createdExpenseIds.push(exp.body.data.expenseId);
    createdEntryIds.push(exp.body.journalEntryId);

    const stRes = await request(app).get('/api/accounting/statements?fy=2026-27').set('Authorization', `Bearer ${ownerToken}`);
    expect(stRes.status).toBe(200);
    expect(stRes.body.trialBalance.isBalanced).toBe(true);
    expect(stRes.body.balanceSheet.isBalanced).toBe(true);

    const gstRes = await request(app).get('/api/accounting/gst/reports?fy=2026-27').set('Authorization', `Bearer ${ownerToken}`);
    expect(gstRes.status, JSON.stringify(gstRes.body)).toBe(200);
    expect(gstRes.body.preparationOnly).toBe(true);
    expect(gstRes.body.portalNotice).toContain('gst.gov.in');

    const pkgRes = await request(app).get('/api/accounting/tax-package?fy=2026-27').set('Authorization', `Bearer ${ownerToken}`);
    expect(pkgRes.status, JSON.stringify(pkgRes.body)).toBe(200);
    expect(Object.keys(pkgRes.body.schedules).length).toBe(15);

    // Cash Flow, Profitability, TDS, Income Tax, Payroll & Complete FY ZIP Export
    const cfRes = await request(app).get('/api/accounting/cash-flow?fy=2026-27').set('Authorization', `Bearer ${ownerToken}`);
    expect(cfRes.status).toBe(200);
    expect(typeof cfRes.body.closingCashBank).toBe('number');

    const profRes = await request(app).get('/api/accounting/profitability?fy=2026-27').set('Authorization', `Bearer ${ownerToken}`);
    expect(profRes.status).toBe(200);

    const tdsPost = await request(app)
      .post('/api/accounting/tds')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ sectionCode: '194C', deducteeName: `Contractor ${suffix}`, grossPayment: 10000, tdsRate: 1 });
    expect(tdsPost.status).toBe(201);
    expect(tdsPost.body.data.tdsAmount).toBe(100);
    createdTdsIds.push(tdsPost.body.data.tdsId);

    const itRes = await request(app).get('/api/accounting/income-tax?fy=2026-27').set('Authorization', `Bearer ${ownerToken}`);
    expect(itRes.status).toBe(200);
    expect(itRes.body.preparationOnly).toBe(true);

    const payPost = await request(app)
      .post('/api/accounting/payroll')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ employeeName: `Tailor ${suffix}`, payPeriod: '2026-11', payType: 'PIECE_RATE', pieceRatePay: 5000, otherDeductions: 200 });
    expect(payPost.status).toBe(201);
    expect(payPost.body.data.netPayable).toBe(4800);
    createdPayrollIds.push(payPost.body.data.payrollId);
    createdEntryIds.push(payPost.body.journalEntryId);

    const zipRes = await request(app)
      .get('/api/accounting/fy-export?fy=2026-27')
      .set('Authorization', `Bearer ${ownerToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(zipRes.status).toBe(200);
    expect(zipRes.headers['content-type']).toContain('application/zip');
    expect(Buffer.isBuffer(zipRes.body)).toBe(true);
    // Standard PKZIP magic bytes: 50 4B 03 04 ("PK\x03\x04")
    expect(zipRes.body.subarray(0, 4).toString('hex')).toBe('504b0304');
  });
});
