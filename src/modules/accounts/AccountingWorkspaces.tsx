import React, { useEffect, useState } from 'react';
import {
  Download,
  Printer,
  Plus,
  RotateCcw,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { fetchWithAuth } from '../inventory/inventoryApi';
import {
  buildAccountingDocumentHtml,
  openPrintOrPdfWindow,
  exportAccountingCsv,
  printCompleteTaxPackage,
  fmtInr,
  PdfBusinessMeta,
} from './AccountingPdfPrint';

export interface WorkspaceSharedProps {
  fy: string;
  dateFrom: string;
  dateTo: string;
  business: PdfBusinessMeta;
  canWrite: boolean;
  onRefreshDashboard: () => Promise<void>;
  notify: (type: 'ok' | 'err', msg: string) => void;
}

function buildQuery(fy: string, dateFrom: string, dateTo: string) {
  const p = new URLSearchParams();
  if (fy) p.set('fy', fy);
  if (dateFrom && dateTo) {
    p.set('from', dateFrom);
    p.set('to', dateTo);
  }
  return p.toString();
}

// ── 1. ACCOUNTING BOOKS (COA, Journals, Ledger, Cash/Bank, Recon, TB, P&L, BS) ─
export const AccountingBooksWorkspace: React.FC<WorkspaceSharedProps> = ({
  fy,
  dateFrom,
  dateTo,
  business,
  canWrite,
  onRefreshDashboard,
  notify,
}) => {
  const [sub, setSub] = useState<'TB' | 'PL' | 'BS' | 'CASHFLOW' | 'PROFIT' | 'JOURNALS' | 'LEDGER' | 'COA' | 'RECON'>('TB');
  const [statements, setStatements] = useState<any>(null);
  const [cashFlow, setCashFlow] = useState<any>(null);
  const [profitability, setProfitability] = useState<any>(null);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [journals, setJournals] = useState<any[]>([]);
  const [ledgerCode, setLedgerCode] = useState('1000');
  const [ledger, setLedger] = useState<any>(null);
  const [recons, setRecons] = useState<any[]>([]);

  // Manual Journal form
  const [jvDate, setJvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [jvType, setJvType] = useState('JOURNAL');
  const [jvParty, setJvParty] = useState('');
  const [jvNarration, setJvNarration] = useState('');
  const [drAcc, setDrAcc] = useState('5200');
  const [crAcc, setCrAcc] = useState('1000');
  const [jvAmount, setJvAmount] = useState('');

  // Bank recon form
  const [recDate, setRecDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recDesc, setRecDesc] = useState('');
  const [recRef, setRecRef] = useState('');
  const [recDep, setRecDep] = useState('');
  const [recWith, setRecWith] = useState('');

  const qs = buildQuery(fy, dateFrom, dateTo);
  const periodLabel = dateFrom && dateTo ? `${dateFrom} to ${dateTo}` : `FY ${fy}`;

  const load = async () => {
    const [stRes, cfRes, prRes, accRes, jvRes, recRes] = await Promise.all([
      fetchWithAuth(`/api/accounting/statements?${qs}`),
      fetchWithAuth(`/api/accounting/cash-flow?${qs}`),
      fetchWithAuth(`/api/accounting/profitability?${qs}`),
      fetchWithAuth('/api/accounting/accounts'),
      fetchWithAuth(`/api/accounting/journals?${qs}`),
      fetchWithAuth('/api/accounting/bank-reconciliation'),
    ]);
    if (stRes.ok) setStatements(await stRes.json());
    if (cfRes.ok) setCashFlow(await cfRes.json());
    if (prRes.ok) setProfitability(await prRes.json());
    if (accRes.ok) setAccounts((await accRes.json()).data || []);
    if (jvRes.ok) setJournals((await jvRes.json()).data || []);
    if (recRes.ok) setRecons((await recRes.json()).data || []);
  };

  const loadLedger = async (code: string) => {
    const res = await fetchWithAuth(`/api/accounting/ledger?accountCode=${encodeURIComponent(code)}&${qs}`);
    if (res.ok) setLedger(await res.json());
  };

  useEffect(() => { void load(); }, [qs]);
  useEffect(() => { if (sub === 'LEDGER') void loadLedger(ledgerCode); }, [sub, ledgerCode, qs]);

  const handlePostJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(jvAmount);
    if (!amt || amt <= 0 || drAcc === crAcc) {
      return notify('err', 'Select distinct Debit & Credit accounts and a positive amount.');
    }
    const res = await fetchWithAuth('/api/accounting/journals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entryDate: jvDate,
        voucherType: jvType,
        partyName: jvParty,
        narration: jvNarration || 'Manual Journal Voucher',
        lines: [
          { accountCode: drAcc, debit: amt, credit: 0 },
          { accountCode: crAcc, debit: 0, credit: amt },
        ],
      }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Failed to post journal');
    notify('ok', `Posted voucher ${d.entry.voucherNo}.`);
    setJvAmount(''); setJvNarration(''); setJvParty('');
    await Promise.all([load(), onRefreshDashboard()]);
  };

  const handleReverse = async (entryId: string, voucherNo: string) => {
    const reason = window.prompt(`Enter mandatory reason to reverse ${voucherNo} (posted entries are never deleted):`);
    if (!reason || !reason.trim()) return;
    const res = await fetchWithAuth(`/api/accounting/journals/${encodeURIComponent(entryId)}/reverse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reason.trim() }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Reversal failed');
    notify('ok', `Reversed ${voucherNo} via ${d.reversal.voucherNo}.`);
    await Promise.all([load(), onRefreshDashboard()]);
  };

  const handleAddRecon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/accounting/bank-reconciliation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        statementDate: recDate,
        description: recDesc,
        referenceNo: recRef,
        depositAmount: Number(recDep) || 0,
        withdrawalAmount: Number(recWith) || 0,
      }),
    });
    if (!res.ok) return notify('err', 'Failed to add bank line');
    setRecDesc(''); setRecRef(''); setRecDep(''); setRecWith('');
    notify('ok', 'Bank statement line added.');
    await load();
  };

  const handleMatchRecon = async (reconId: string, status: 'MATCHED' | 'DISCREPANCY') => {
    const res = await fetchWithAuth(`/api/accounting/bank-reconciliation/${encodeURIComponent(reconId)}/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) { notify('ok', `Bank line marked ${status}.`); await load(); }
  };

  const printStatement = (kind: 'TB' | 'PL' | 'BS' | 'LEDGER') => {
    if (kind === 'TB' && statements?.trialBalance) {
      const tb = statements.trialBalance;
      openPrintOrPdfWindow(
        buildAccountingDocumentHtml({
          reportTitle: 'Trial Balance',
          financialYear: fy,
          periodLabel,
          business,
          sections: [
            {
              title: 'Trial Balance',
              headers: ['Code', 'Account Name', 'Type', 'Period Dr', 'Period Cr', 'Closing Dr', 'Closing Cr'],
              rows: tb.rows.map((r: any) => [r.code, r.name, r.accountType, fmtInr(r.periodDebit), fmtInr(r.periodCredit), fmtInr(r.closingDebit), fmtInr(r.closingCredit)]),
              totalsRow: ['TOTAL', tb.isBalanced ? 'BALANCED' : 'CHECK', '', '', '', fmtInr(tb.totalDebit), fmtInr(tb.totalCredit)],
            },
          ],
        })
      );
    } else if (kind === 'PL' && statements?.profitAndLoss) {
      const pl = statements.profitAndLoss;
      openPrintOrPdfWindow(
        buildAccountingDocumentHtml({
          reportTitle: 'Profit & Loss Statement',
          financialYear: fy,
          periodLabel,
          business,
          sections: [
            {
              title: 'Income & Expenditure',
              headers: ['Account', 'Classification', 'Amount'],
              rows: [
                ...pl.incomeRows.map((r: any) => [r.name, 'Income', fmtInr(r.netBalance)]),
                ...pl.directExpenseRows.map((r: any) => [r.name, 'Direct Cost / COGS', fmtInr(r.netBalance)]),
                ['GROSS PROFIT', 'Summary', fmtInr(pl.grossProfit)],
                ...pl.operatingExpenseRows.map((r: any) => [r.name, 'Operating Expense', fmtInr(r.netBalance)]),
              ],
              totalsRow: ['NET PROFIT / (LOSS)', '', fmtInr(pl.netProfit)],
            },
          ],
        })
      );
    } else if (kind === 'BS' && statements?.balanceSheet) {
      const bs = statements.balanceSheet;
      openPrintOrPdfWindow(
        buildAccountingDocumentHtml({
          reportTitle: 'Balance Sheet',
          financialYear: fy,
          periodLabel,
          business,
          sections: [
            {
              title: 'Assets, Liabilities & Equity',
              headers: ['Code', 'Account Name', 'Group', 'Balance'],
              rows: [
                ...bs.assetRows.map((r: any) => [r.code, r.name, 'ASSET', fmtInr(r.netBalance)]),
                ...bs.liabilityRows.map((r: any) => [r.code, r.name, 'LIABILITY', fmtInr(r.netBalance)]),
                ...bs.equityRows.map((r: any) => [r.code, r.name, 'EQUITY', fmtInr(r.netBalance)]),
                ['—', 'Current Period Net Profit', 'EQUITY', fmtInr(bs.currentPeriodProfit)],
              ],
              totalsRow: ['Totals', bs.isBalanced ? 'BALANCED' : 'CHECK', `Assets: ${fmtInr(bs.totalAssets)}`, `L+E: ${fmtInr(bs.totalLiabilitiesAndEquity)}`],
            },
          ],
        })
      );
    } else if (kind === 'LEDGER' && ledger) {
      openPrintOrPdfWindow(
        buildAccountingDocumentHtml({
          reportTitle: `Ledger Statement — ${ledger.account.code} ${ledger.account.name}`,
          financialYear: fy,
          periodLabel,
          business,
          sections: [
            {
              title: `${ledger.account.code} — ${ledger.account.name}`,
              headers: ['Date', 'Voucher #', 'Type', 'Party', 'Narration', 'Debit', 'Credit', 'Balance'],
              rows: (ledger.rows || []).map((r: any) => [r.date, r.voucherNo, r.voucherType, r.partyName || '—', r.narration, fmtInr(r.debit), fmtInr(r.credit), fmtInr(r.balance)]),
              totalsRow: ['Closing Balance', '', '', '', '', '', '', fmtInr(ledger.closingBalance)],
            },
          ],
        })
      );
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'TB', label: 'Trial Balance' },
            { id: 'PL', label: 'Profit & Loss' },
            { id: 'BS', label: 'Balance Sheet' },
            { id: 'CASHFLOW', label: 'Cash Flow' },
            { id: 'PROFIT', label: 'Garment Profitability' },
            { id: 'JOURNALS', label: 'Journal Entries' },
            { id: 'LEDGER', label: 'General / Cash / Bank Book' },
            { id: 'RECON', label: 'Bank Reconciliation' },
            { id: 'COA', label: 'Chart of Accounts' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSub(t.id)}
            className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg border cursor-pointer ${
              sub === t.id ? 'bg-[#FAF7F0] text-[#111111] border-[#C6A75E]' : 'bg-white text-[#555555] border-[#E5E5E5]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Trial Balance */}
      {sub === 'TB' && statements?.trialBalance && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#F0F0F0] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#111111]">Trial Balance ({periodLabel})</h3>
              <p className="text-xs text-[#666666]">
                Status: <strong className={statements.trialBalance.isBalanced ? 'text-emerald-700' : 'text-red-600'}>{statements.trialBalance.isBalanced ? 'BALANCED (Dr = Cr)' : 'CHECK IMBALANCE'}</strong>
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => exportAccountingCsv(`trial-balance-${fy}.csv`, statements.trialBalance.rows)} className="min-h-[36px] px-3 text-xs font-semibold border border-[#D4D4D4] rounded-lg flex items-center gap-1 cursor-pointer">
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button type="button" onClick={() => printStatement('TB')} className="min-h-[36px] px-3.5 text-xs font-bold bg-[#111111] text-white rounded-lg flex items-center gap-1.5 cursor-pointer">
                <Printer className="w-3.5 h-3.5 text-[#C6A75E]" /> PDF / Print
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#111111] text-white uppercase tracking-wider">
                <tr>
                  <th className="text-left px-3 py-2.5">Code</th>
                  <th className="text-left px-3 py-2.5">Account</th>
                  <th className="text-left px-3 py-2.5">Type</th>
                  <th className="text-right px-3 py-2.5">Period Dr</th>
                  <th className="text-right px-3 py-2.5">Period Cr</th>
                  <th className="text-right px-3 py-2.5">Closing Dr</th>
                  <th className="text-right px-3 py-2.5">Closing Cr</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0]">
                {statements.trialBalance.rows.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-8 text-[#666666]">No posted transactions in this period. Click "Sync ERP Ledger" above to import existing sales, payments &amp; purchases.</td></tr>
                ) : statements.trialBalance.rows.map((r: any) => (
                  <tr key={r.code} className="hover:bg-[#FAF7F0]">
                    <td className="px-3 py-2 font-mono font-bold">{r.code}</td>
                    <td className="px-3 py-2 font-medium text-[#111111]">{r.name}</td>
                    <td className="px-3 py-2 text-[#666666]">{r.accountType}</td>
                    <td className="px-3 py-2 text-right">{fmtInr(r.periodDebit)}</td>
                    <td className="px-3 py-2 text-right">{fmtInr(r.periodCredit)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{fmtInr(r.closingDebit)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{fmtInr(r.closingCredit)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#FAF7F0] font-bold border-t-2 border-[#111111]">
                <tr>
                  <td colSpan={5} className="px-3 py-2.5">TOTAL</td>
                  <td className="px-3 py-2.5 text-right">{fmtInr(statements.trialBalance.totalDebit)}</td>
                  <td className="px-3 py-2.5 text-right">{fmtInr(statements.trialBalance.totalCredit)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Profit & Loss */}
      {sub === 'PL' && statements?.profitAndLoss && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#F0F0F0] flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#111111]">Profit &amp; Loss Statement ({periodLabel})</h3>
            <button type="button" onClick={() => printStatement('PL')} className="min-h-[36px] px-3.5 text-xs font-bold bg-[#111111] text-white rounded-lg flex items-center gap-1.5 cursor-pointer">
              <Printer className="w-3.5 h-3.5 text-[#C6A75E]" /> PDF / Print
            </button>
          </div>
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="border border-[#E5E5E5] rounded-lg p-3 space-y-1.5">
              <div className="font-bold uppercase text-[#111111] border-b pb-1.5">Income</div>
              {statements.profitAndLoss.incomeRows.map((r: any) => (
                <div key={r.code} className="flex justify-between py-1"><span>{r.name}</span><strong className="font-mono">{fmtInr(r.netBalance)}</strong></div>
              ))}
              <div className="flex justify-between pt-2 border-t font-bold text-sm"><span>Total Income</span><span>{fmtInr(statements.profitAndLoss.totalIncome)}</span></div>
            </div>
            <div className="border border-[#E5E5E5] rounded-lg p-3 space-y-1.5">
              <div className="font-bold uppercase text-[#111111] border-b pb-1.5">Expenses</div>
              {[...statements.profitAndLoss.directExpenseRows, ...statements.profitAndLoss.operatingExpenseRows].map((r: any) => (
                <div key={r.code} className="flex justify-between py-1"><span>{r.name}</span><strong className="font-mono">{fmtInr(r.netBalance)}</strong></div>
              ))}
              <div className="flex justify-between pt-2 border-t font-bold text-sm"><span>Total Expenses</span><span>{fmtInr(statements.profitAndLoss.totalExpenses)}</span></div>
            </div>
            <div className="md:col-span-2 bg-[#FAF7F0] border border-[#C6A75E] rounded-lg p-3.5 flex flex-wrap justify-between gap-4 text-sm font-bold">
              <span>Gross Profit: <strong className="text-[#111111]">{fmtInr(statements.profitAndLoss.grossProfit)}</strong></span>
              <span>Net Profit / (Loss): <strong className={statements.profitAndLoss.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}>{fmtInr(statements.profitAndLoss.netProfit)}</strong></span>
            </div>
          </div>
        </div>
      )}

      {/* Balance Sheet */}
      {sub === 'BS' && statements?.balanceSheet && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#F0F0F0] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#111111]">Balance Sheet ({periodLabel})</h3>
              <p className="text-xs text-[#666666]">Equation Check: <strong className={statements.balanceSheet.isBalanced ? 'text-emerald-700' : 'text-red-600'}>{statements.balanceSheet.isBalanced ? 'Assets = Liabilities + Equity (BALANCED)' : 'CHECK'}</strong></p>
            </div>
            <button type="button" onClick={() => printStatement('BS')} className="min-h-[36px] px-3.5 text-xs font-bold bg-[#111111] text-white rounded-lg flex items-center gap-1.5 cursor-pointer">
              <Printer className="w-3.5 h-3.5 text-[#C6A75E]" /> PDF / Print
            </button>
          </div>
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="border border-[#E5E5E5] rounded-lg p-3 space-y-1.5">
              <div className="font-bold uppercase text-[#111111] border-b pb-1.5">Assets</div>
              {statements.balanceSheet.assetRows.map((r: any) => (
                <div key={r.code} className="flex justify-between py-1"><span>{r.code} — {r.name}</span><strong>{fmtInr(r.netBalance)}</strong></div>
              ))}
              <div className="flex justify-between pt-2 border-t font-bold text-sm"><span>Total Assets</span><span>{fmtInr(statements.balanceSheet.totalAssets)}</span></div>
            </div>
            <div className="border border-[#E5E5E5] rounded-lg p-3 space-y-1.5">
              <div className="font-bold uppercase text-[#111111] border-b pb-1.5">Liabilities &amp; Equity</div>
              {statements.balanceSheet.liabilityRows.map((r: any) => (
                <div key={r.code} className="flex justify-between py-1"><span>{r.code} — {r.name}</span><strong>{fmtInr(r.netBalance)}</strong></div>
              ))}
              {statements.balanceSheet.equityRows.map((r: any) => (
                <div key={r.code} className="flex justify-between py-1"><span>{r.code} — {r.name}</span><strong>{fmtInr(r.netBalance)}</strong></div>
              ))}
              <div className="flex justify-between py-1 text-[#9A7B2C]"><span>Current Period Net Profit</span><strong>{fmtInr(statements.balanceSheet.currentPeriodProfit)}</strong></div>
              <div className="flex justify-between pt-2 border-t font-bold text-sm"><span>Total Liabilities &amp; Equity</span><span>{fmtInr(statements.balanceSheet.totalLiabilitiesAndEquity)}</span></div>
            </div>
          </div>
        </div>
      )}

      {/* Cash Flow Statement */}
      {sub === 'CASHFLOW' && cashFlow && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b pb-2">
            <h3 className="text-sm font-bold text-[#111111]">Cash Flow Statement ({periodLabel})</h3>
            <button
              type="button"
              onClick={() =>
                openPrintOrPdfWindow(
                  buildAccountingDocumentHtml({
                    reportTitle: 'Cash Flow Statement',
                    financialYear: fy,
                    periodLabel,
                    business,
                    sections: [
                      {
                        title: 'Cash Flow Activities',
                        headers: ['Activity', 'Amount'],
                        rows: [
                          ['Opening Cash & Bank Balance', fmtInr(cashFlow.openingCashBank)],
                          ['Operating Inflows (Receipts)', fmtInr(cashFlow.operating.inflows)],
                          ['Operating Outflows (Payments/Expenses)', fmtInr(-cashFlow.operating.outflows)],
                          ['Net Cash from Operating Activities', fmtInr(cashFlow.operating.net)],
                          ['Net Cash from Investing Activities (Assets)', fmtInr(cashFlow.investing.net)],
                          ['Net Cash from Financing Activities', fmtInr(cashFlow.financing.net)],
                        ],
                        totalsRow: ['Closing Cash & Bank Balance', fmtInr(cashFlow.closingCashBank)],
                      },
                    ],
                  })
                )
              }
              className="min-h-[36px] px-3.5 text-xs font-bold bg-[#111111] text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#C6A75E]" /> PDF / Print
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg border border-[#E5E5E5]"><div className="text-[#666666]">Operating Activities (Net)</div><div className="text-base font-bold mt-1">{fmtInr(cashFlow.operating.net)}</div></div>
            <div className="p-3 rounded-lg border border-[#E5E5E5]"><div className="text-[#666666]">Investing Activities (Net)</div><div className="text-base font-bold mt-1">{fmtInr(cashFlow.investing.net)}</div></div>
            <div className="p-3 rounded-lg border border-[#C6A75E] bg-[#FAF7F0]"><div className="text-[#666666]">Closing Cash &amp; Bank</div><div className="text-base font-bold mt-1">{fmtInr(cashFlow.closingCashBank)}</div></div>
          </div>
        </div>
      )}

      {/* Garment / Section Profitability */}
      {sub === 'PROFIT' && profitability && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-[#F0F0F0] flex flex-wrap justify-between gap-2 text-xs">
            <span className="font-bold text-sm text-[#111111]">Garment Section Profitability (FY {fy})</span>
            <span>Total Material Cost: <strong>{fmtInr(profitability.totalMaterialCost)}</strong> • Tailor Wages: <strong>{fmtInr(profitability.totalPayrollCost)}</strong></span>
          </div>
          <table className="w-full text-xs">
            <thead className="bg-[#111111] text-white uppercase tracking-wider">
              <tr><th className="text-left px-3 py-2.5">Section</th><th className="text-right px-3 py-2.5">Orders</th><th className="text-right px-3 py-2.5">Revenue</th><th className="text-right px-3 py-2.5">Alloc. Material Cost</th><th className="text-right px-3 py-2.5">Est. Gross Margin</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {(profitability.rows || []).length === 0 ? <tr><td colSpan={5} className="text-center py-8 text-[#666666]">No section orders recorded in this period.</td></tr> : profitability.rows.map((r: any) => (
                <tr key={r.section}><td className="px-3 py-2 font-bold">{r.section}</td><td className="px-3 py-2 text-right">{r.orderCount}</td><td className="px-3 py-2 text-right">{fmtInr(r.revenue)}</td><td className="px-3 py-2 text-right">{fmtInr(r.materialCost)}</td><td className="px-3 py-2 text-right font-bold text-emerald-700">{fmtInr(r.estimatedMargin)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Journal Entries + Reversal-Only */}
      {sub === 'JOURNALS' && (
        <div className="space-y-3">
          {canWrite && (
            <form onSubmit={handlePostJournal} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Date</label>
                <input type="date" value={jvDate} onChange={(e) => setJvDate(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Voucher Type</label>
                <select value={jvType} onChange={(e) => setJvType(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg bg-white">
                  {['JOURNAL', 'CONTRA', 'PAYMENT', 'RECEIPT', 'SALES', 'PURCHASE'].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Debit Account (Dr)</label>
                <select value={drAcc} onChange={(e) => setDrAcc(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg bg-white">
                  {accounts.map((a) => <option key={a.code} value={a.code}>{a.code} — {a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Credit Account (Cr)</label>
                <select value={crAcc} onChange={(e) => setCrAcc(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg bg-white">
                  {accounts.map((a) => <option key={a.code} value={a.code}>{a.code} — {a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Amount (₹)</label>
                <input type="number" step="0.01" min="0.01" value={jvAmount} onChange={(e) => setJvAmount(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required />
              </div>
              <button type="submit" className="min-h-[38px] px-4 text-xs font-bold bg-[#111111] text-white rounded-lg cursor-pointer">Post Voucher</button>
              <div className="md:col-span-2">
                <input value={jvParty} onChange={(e) => setJvParty(e.target.value)} placeholder="Party / Customer / Supplier name" className="w-full min-h-[36px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" />
              </div>
              <div className="md:col-span-4">
                <input value={jvNarration} onChange={(e) => setJvNarration(e.target.value)} placeholder="Narration / Description" className="w-full min-h-[36px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required />
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#111111] text-white uppercase tracking-wider">
                <tr>
                  <th className="text-left px-3 py-2.5">Date</th>
                  <th className="text-left px-3 py-2.5">Voucher #</th>
                  <th className="text-left px-3 py-2.5">Type</th>
                  <th className="text-left px-3 py-2.5">Party &amp; Narration</th>
                  <th className="text-right px-3 py-2.5">Amount</th>
                  <th className="text-left px-3 py-2.5">Status</th>
                  <th className="text-right px-3 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0]">
                {journals.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-8 text-[#666666]">No journal entries yet.</td></tr>
                ) : journals.map((j) => (
                  <tr key={j.entryId} className="hover:bg-[#FAF7F0]">
                    <td className="px-3 py-2 whitespace-nowrap">{String(j.entryDate).slice(0, 10)}</td>
                    <td className="px-3 py-2 font-mono font-bold">{j.voucherNo}</td>
                    <td className="px-3 py-2"><span className="px-2 py-0.5 rounded bg-[#FAF7F0] border border-[#E5D4A6] font-semibold">{j.voucherType}</span></td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-[#111111]">{j.partyName || '—'}</div>
                      <div className="text-[11px] text-[#666666]">{j.narration}</div>
                    </td>
                    <td className="px-3 py-2 text-right font-bold">{fmtInr(j.totalDebit)}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${j.status === 'REVERSED' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{j.status}</span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      {canWrite && j.status === 'POSTED' && j.voucherType !== 'REVERSAL' && (
                        <button type="button" onClick={() => void handleReverse(j.entryId, j.voucherNo)} className="px-2.5 py-1 text-[11px] font-semibold border border-[#D4D4D4] rounded hover:border-red-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer">
                          <RotateCcw className="w-3 h-3" /> Reverse
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* General Ledger / Cash Book / Bank Book */}
      {sub === 'LEDGER' && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-hidden">
          <div className="p-3.5 border-b border-[#F0F0F0] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setLedgerCode('1000')} className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg border cursor-pointer ${ledgerCode === '1000' ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white border-[#D4D4D4]'}`}>Cash Book (1000)</button>
              <button type="button" onClick={() => setLedgerCode('1010')} className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg border cursor-pointer ${ledgerCode === '1010' ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white border-[#D4D4D4]'}`}>Bank Book (1010)</button>
              <select value={ledgerCode} onChange={(e) => setLedgerCode(e.target.value)} className="min-h-[36px] px-3 text-xs border border-[#D4D4D4] rounded-lg bg-white">
                {accounts.map((a) => <option key={a.code} value={a.code}>{a.code} — {a.name}</option>)}
              </select>
            </div>
            <button type="button" onClick={() => printStatement('LEDGER')} className="min-h-[36px] px-3.5 text-xs font-bold bg-[#111111] text-white rounded-lg flex items-center gap-1.5 cursor-pointer">
              <Printer className="w-3.5 h-3.5 text-[#C6A75E]" /> PDF / Print Ledger
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#111111] text-white uppercase tracking-wider">
                <tr>
                  <th className="text-left px-3 py-2.5">Date</th>
                  <th className="text-left px-3 py-2.5">Voucher #</th>
                  <th className="text-left px-3 py-2.5">Party / Narration</th>
                  <th className="text-right px-3 py-2.5">Debit</th>
                  <th className="text-right px-3 py-2.5">Credit</th>
                  <th className="text-right px-3 py-2.5">Running Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0]">
                {(ledger?.rows || []).length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-8 text-[#666666]">No entries for this account in the selected period.</td></tr>
                ) : (ledger?.rows || []).map((r: any, i: number) => (
                  <tr key={i} className="hover:bg-[#FAF7F0]">
                    <td className="px-3 py-2 whitespace-nowrap">{r.date}</td>
                    <td className="px-3 py-2 font-mono font-semibold">{r.voucherNo}</td>
                    <td className="px-3 py-2">{r.partyName ? `${r.partyName} — ` : ''}{r.narration}</td>
                    <td className="px-3 py-2 text-right">{r.debit > 0 ? fmtInr(r.debit) : '—'}</td>
                    <td className="px-3 py-2 text-right">{r.credit > 0 ? fmtInr(r.credit) : '—'}</td>
                    <td className="px-3 py-2 text-right font-bold">{fmtInr(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Bank Reconciliation */}
      {sub === 'RECON' && (
        <div className="space-y-3">
          {canWrite && (
            <form onSubmit={handleAddRecon} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-2.5 items-end">
              <div><label className="block text-[11px] font-semibold mb-1">Statement Date</label><input type="date" value={recDate} onChange={(e) => setRecDate(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div className="md:col-span-2"><label className="block text-[11px] font-semibold mb-1">Bank Description</label><input value={recDesc} onChange={(e) => setRecDesc(e.target.value)} placeholder="UPI / NEFT / Cheque" className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Deposit (₹)</label><input type="number" step="0.01" min="0" value={recDep} onChange={(e) => setRecDep(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Withdrawal (₹)</label><input type="number" step="0.01" min="0" value={recWith} onChange={(e) => setRecWith(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" /></div>
              <button type="submit" className="min-h-[38px] px-4 text-xs font-bold bg-[#111111] text-white rounded-lg cursor-pointer">Add Statement Line</button>
            </form>
          )}
          <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#111111] text-white uppercase tracking-wider">
                <tr>
                  <th className="text-left px-3 py-2.5">Date</th>
                  <th className="text-left px-3 py-2.5">Description</th>
                  <th className="text-right px-3 py-2.5">Deposit</th>
                  <th className="text-right px-3 py-2.5">Withdrawal</th>
                  <th className="text-left px-3 py-2.5">Status</th>
                  <th className="text-right px-3 py-2.5">Reconcile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0]">
                {recons.length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-8 text-[#666666]">No bank statement entries logged yet.</td></tr>
                ) : recons.map((r) => (
                  <tr key={r.reconId}>
                    <td className="px-3 py-2">{String(r.statementDate).slice(0, 10)}</td>
                    <td className="px-3 py-2 font-medium">{r.description}</td>
                    <td className="px-3 py-2 text-right">{r.depositAmount > 0 ? fmtInr(r.depositAmount) : '—'}</td>
                    <td className="px-3 py-2 text-right">{r.withdrawalAmount > 0 ? fmtInr(r.withdrawalAmount) : '—'}</td>
                    <td className="px-3 py-2"><span className="px-2 py-0.5 rounded-full font-bold bg-[#FAF7F0] border border-[#E5D4A6]">{r.status}</span></td>
                    <td className="px-3 py-2 text-right space-x-1">
                      {canWrite && r.status !== 'MATCHED' && (
                        <>
                          <button type="button" onClick={() => void handleMatchRecon(r.reconId, 'MATCHED')} className="px-2.5 py-1 bg-[#111111] text-white rounded text-[11px] font-semibold cursor-pointer">Match</button>
                          <button type="button" onClick={() => void handleMatchRecon(r.reconId, 'DISCREPANCY')} className="px-2.5 py-1 border border-red-300 text-red-600 rounded text-[11px] font-semibold cursor-pointer">Flag</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Chart of Accounts */}
      {sub === 'COA' && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#111111] text-white uppercase tracking-wider">
              <tr>
                <th className="text-left px-3 py-2.5">Code</th>
                <th className="text-left px-3 py-2.5">Account Name</th>
                <th className="text-left px-3 py-2.5">Type</th>
                <th className="text-left px-3 py-2.5">Sub-Type</th>
                <th className="text-right px-3 py-2.5">Opening Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {accounts.map((a) => (
                <tr key={a.code} className="hover:bg-[#FAF7F0]">
                  <td className="px-3 py-2 font-mono font-bold">{a.code}</td>
                  <td className="px-3 py-2 font-semibold text-[#111111]">{a.name}</td>
                  <td className="px-3 py-2">{a.accountType}</td>
                  <td className="px-3 py-2 text-[#666666]">{a.subType}</td>
                  <td className="px-3 py-2 text-right">{fmtInr(a.openingBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ── 2. REGISTERS, EXPENSES & FIXED ASSETS ────────────────────────────────────
export const RegistersAndAssetsWorkspace: React.FC<WorkspaceSharedProps> = ({
  fy,
  dateFrom,
  dateTo,
  canWrite,
  onRefreshDashboard,
  notify,
}) => {
  const [sub, setSub] = useState<'EXPENSES' | 'SALES' | 'PURCHASES' | 'OUTSTANDING' | 'ASSETS' | 'PAYROLL'>('EXPENSES');
  const [regs, setRegs] = useState<any>(null);
  const [assets, setAssets] = useState<any[]>([]);
  const [payroll, setPayroll] = useState<any[]>([]);
  const [payEmp, setPayEmp] = useState('');
  const [payPeriod, setPayPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [payType, setPayType] = useState('PIECE_RATE');
  const [payBase, setPayBase] = useState('');
  const [payPiece, setPayPiece] = useState('');
  const [payDed, setPayDed] = useState('0');

  // Expense form
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expCat, setExpCat] = useState('Shop Rent & Electricity');
  const [expVendor, setExpVendor] = useState('');
  const [expGstin, setExpGstin] = useState('');
  const [expBill, setExpBill] = useState('');
  const [expBase, setExpBase] = useState('');
  const [expGst, setExpGst] = useState('0');
  const [expItc, setExpItc] = useState(false);
  const [expMode, setExpMode] = useState('CASH');

  // Asset form
  const [faName, setFaName] = useState('');
  const [faCost, setFaCost] = useState('');
  const [faRate, setFaRate] = useState('15');
  const [faMethod, setFaMethod] = useState('WDV');

  const qs = buildQuery(fy, dateFrom, dateTo);
  const load = async () => {
    const [rRes, aRes, pRes] = await Promise.all([
      fetchWithAuth(`/api/accounting/registers?${qs}`),
      fetchWithAuth('/api/accounting/fixed-assets'),
      fetchWithAuth(`/api/accounting/payroll?fy=${encodeURIComponent(fy)}`),
    ]);
    if (rRes.ok) setRegs(await rRes.json());
    if (aRes.ok) setAssets((await aRes.json()).data || []);
    if (pRes.ok) setPayroll((await pRes.json()).data || []);
  };
  useEffect(() => { void load(); }, [qs]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/accounting/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expenseDate: expDate,
        category: expCat,
        vendorName: expVendor,
        vendorGstin: expGstin,
        billNumber: expBill,
        baseAmount: Number(expBase),
        gstRate: Number(expGst) || 0,
        isItcEligible: expItc,
        paymentMode: expMode,
      }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Failed to save expense');
    notify('ok', `Expense recorded & posted to double-entry ledger.`);
    setExpVendor(''); setExpBill(''); setExpBase('');
    await Promise.all([load(), onRefreshDashboard()]);
  };

  const handleAddAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/accounting/fixed-assets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: faName, purchaseCost: Number(faCost), depreciationRate: Number(faRate) || 15, depreciationMethod: faMethod }),
    });
    if (!res.ok) return notify('err', 'Failed to add asset');
    setFaName(''); setFaCost('');
    notify('ok', 'Fixed asset added.');
    await load();
  };

  const handleDepreciate = async (assetId: string) => {
    const res = await fetchWithAuth(`/api/accounting/fixed-assets/${encodeURIComponent(assetId)}/depreciate`, { method: 'POST' });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Depreciation failed');
    notify('ok', `Posted depreciation ${fmtInr(d.depAmount)} to ledger.`);
    await Promise.all([load(), onRefreshDashboard()]);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'EXPENSES', label: 'Expense Register' },
            { id: 'SALES', label: 'Sales Register' },
            { id: 'PURCHASES', label: 'Purchase Register' },
            { id: 'OUTSTANDING', label: 'Receivables & Payables' },
            { id: 'ASSETS', label: 'Fixed Assets & Depreciation' },
            { id: 'PAYROLL', label: 'Tailor & Staff Wages' },
          ] as const
        ).map((t) => (
          <button key={t.id} type="button" onClick={() => setSub(t.id)} className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg border cursor-pointer ${sub === t.id ? 'bg-[#FAF7F0] text-[#111111] border-[#C6A75E]' : 'bg-white text-[#555555] border-[#E5E5E5]'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {sub === 'EXPENSES' && (
        <div className="space-y-3">
          {canWrite && (
            <form onSubmit={handleAddExpense} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-2.5 items-end">
              <div><label className="block text-[11px] font-semibold mb-1">Date</label><input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Category</label><input value={expCat} onChange={(e) => setExpCat(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Vendor / Bill #</label><input value={expVendor} onChange={(e) => setExpVendor(e.target.value)} placeholder="Vendor name" className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Base Amount (₹)</label><input type="number" step="0.01" min="0.01" value={expBase} onChange={(e) => setExpBase(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div className="grid grid-cols-2 gap-1.5">
                <div><label className="block text-[11px] font-semibold mb-1">GST %</label><input type="number" step="0.5" min="0" value={expGst} onChange={(e) => setExpGst(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" /></div>
                <div><label className="block text-[11px] font-semibold mb-1">Mode</label><select value={expMode} onChange={(e) => setExpMode(e.target.value)} className="w-full min-h-[38px] px-1.5 text-xs border border-[#D4D4D4] rounded-lg bg-white"><option value="CASH">Cash</option><option value="BANK">Bank</option><option value="UPI">UPI</option></select></div>
              </div>
              <button type="submit" className="min-h-[38px] px-4 text-xs font-bold bg-[#111111] text-white rounded-lg cursor-pointer flex items-center justify-center gap-1"><Plus className="w-3.5 h-3.5 text-[#C6A75E]" /> Add Expense</button>
              <div className="md:col-span-2"><input value={expBill} onChange={(e) => setExpBill(e.target.value)} placeholder="Invoice / Bill Number" className="w-full min-h-[34px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" /></div>
              <div className="md:col-span-2"><input value={expGstin} onChange={(e) => setExpGstin(e.target.value)} placeholder="Vendor GSTIN (optional)" className="w-full min-h-[34px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" /></div>
              <label className="md:col-span-2 flex items-center gap-2 text-xs font-semibold cursor-pointer"><input type="checkbox" checked={expItc} onChange={(e) => setExpItc(e.target.checked)} className="w-4 h-4 accent-[#111111]" /> Eligible for GST Input Tax Credit (ITC)</label>
            </form>
          )}
          <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#111111] text-white uppercase tracking-wider">
                <tr><th className="text-left px-3 py-2.5">Date</th><th className="text-left px-3 py-2.5">Category</th><th className="text-left px-3 py-2.5">Vendor / Bill</th><th className="text-right px-3 py-2.5">Base</th><th className="text-right px-3 py-2.5">GST</th><th className="text-right px-3 py-2.5">Total</th><th className="text-left px-3 py-2.5">Mode</th></tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0]">
                {(regs?.expenseRegister || []).length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-8 text-[#666666]">No expenses recorded for this period.</td></tr>
                ) : (regs?.expenseRegister || []).map((ex: any) => (
                  <tr key={ex.expenseId}>
                    <td className="px-3 py-2">{String(ex.expenseDate).slice(0, 10)}</td>
                    <td className="px-3 py-2 font-semibold">{ex.category}</td>
                    <td className="px-3 py-2">{ex.vendorName || '—'} {ex.billNumber ? `(#${ex.billNumber})` : ''}</td>
                    <td className="px-3 py-2 text-right">{fmtInr(ex.baseAmount)}</td>
                    <td className="px-3 py-2 text-right">{fmtInr(ex.cgstAmount + ex.sgstAmount + ex.igstAmount)}</td>
                    <td className="px-3 py-2 text-right font-bold">{fmtInr(ex.totalAmount)}</td>
                    <td className="px-3 py-2">{ex.paymentMode}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(sub === 'SALES' || sub === 'PURCHASES') && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#111111] text-white uppercase tracking-wider">
              <tr><th className="text-left px-3 py-2.5">Date</th><th className="text-left px-3 py-2.5">Voucher #</th><th className="text-left px-3 py-2.5">Party</th><th className="text-left px-3 py-2.5">Narration</th><th className="text-right px-3 py-2.5">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {((sub === 'SALES' ? regs?.salesRegister : regs?.purchaseRegister) || []).length === 0 ? (
                <tr><td colSpan={5} className="text-center py-8 text-[#666666]">No entries in this register yet.</td></tr>
              ) : ((sub === 'SALES' ? regs?.salesRegister : regs?.purchaseRegister) || []).map((r: any) => (
                <tr key={r.entryId}>
                  <td className="px-3 py-2">{String(r.entryDate).slice(0, 10)}</td>
                  <td className="px-3 py-2 font-mono font-bold">{r.voucherNo}</td>
                  <td className="px-3 py-2 font-medium">{r.partyName || '—'}</td>
                  <td className="px-3 py-2 text-[#555555]">{r.narration}</td>
                  <td className="px-3 py-2 text-right font-bold">{fmtInr(r.totalDebit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'OUTSTANDING' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-4">
            <h4 className="text-sm font-bold text-[#111111] mb-2">Accounts Receivable (Customer Outstanding)</h4>
            {(regs?.customerOutstanding || []).length === 0 ? <p className="text-xs text-[#666666]">No pending customer receivables.</p> : (
              <div className="divide-y divide-[#F0F0F0] text-xs">
                {regs.customerOutstanding.map((c: any, i: number) => (
                  <div key={i} className="py-2 flex justify-between"><span>{c.partyName}</span><strong className="text-amber-700">{fmtInr(c.outstanding)}</strong></div>
                ))}
              </div>
            )}
          </div>
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-4">
            <h4 className="text-sm font-bold text-[#111111] mb-2">Accounts Payable (Supplier Payables)</h4>
            {(regs?.supplierPayables || []).length === 0 ? <p className="text-xs text-[#666666]">No pending supplier payables.</p> : (
              <div className="divide-y divide-[#F0F0F0] text-xs">
                {regs.supplierPayables.map((s: any, i: number) => (
                  <div key={i} className="py-2 flex justify-between"><span>{s.partyName}</span><strong className="text-red-600">{fmtInr(s.outstanding)}</strong></div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {sub === 'ASSETS' && (
        <div className="space-y-3">
          {canWrite && (
            <form onSubmit={handleAddAsset} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-2.5 items-end">
              <div className="md:col-span-2"><label className="block text-[11px] font-semibold mb-1">Asset Name</label><input value={faName} onChange={(e) => setFaName(e.target.value)} placeholder="e.g. Juki Industrial Sewing Machine" className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Purchase Cost (₹)</label><input type="number" min="1" value={faCost} onChange={(e) => setFaCost(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div className="grid grid-cols-2 gap-1.5">
                <div><label className="block text-[11px] font-semibold mb-1">Rate %</label><input type="number" value={faRate} onChange={(e) => setFaRate(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" /></div>
                <div><label className="block text-[11px] font-semibold mb-1">Method</label><select value={faMethod} onChange={(e) => setFaMethod(e.target.value)} className="w-full min-h-[38px] px-1.5 text-xs border border-[#D4D4D4] rounded-lg bg-white"><option value="WDV">WDV</option><option value="SLM">SLM</option></select></div>
              </div>
              <button type="submit" className="min-h-[38px] px-4 text-xs font-bold bg-[#111111] text-white rounded-lg cursor-pointer">Add Asset</button>
            </form>
          )}
          <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#111111] text-white uppercase tracking-wider">
                <tr><th className="text-left px-3 py-2.5">Asset</th><th className="text-right px-3 py-2.5">Cost</th><th className="text-left px-3 py-2.5">Method</th><th className="text-right px-3 py-2.5">Acc. Dep.</th><th className="text-right px-3 py-2.5">Net Book Value</th><th className="text-right px-3 py-2.5">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0]">
                {assets.length === 0 ? <tr><td colSpan={6} className="text-center py-8 text-[#666666]">No fixed assets registered yet.</td></tr> : assets.map((a) => (
                  <tr key={a.assetId}>
                    <td className="px-3 py-2 font-semibold">{a.name}</td>
                    <td className="px-3 py-2 text-right">{fmtInr(a.purchaseCost)}</td>
                    <td className="px-3 py-2">{a.depreciationMethod} @ {a.depreciationRate}%</td>
                    <td className="px-3 py-2 text-right">{fmtInr(a.accumulatedDep)}</td>
                    <td className="px-3 py-2 text-right font-bold">{fmtInr(a.netBookValue)}</td>
                    <td className="px-3 py-2 text-right">
                      {canWrite && <button type="button" onClick={() => void handleDepreciate(a.assetId)} className="px-2.5 py-1 bg-[#111111] text-white rounded text-[11px] font-semibold cursor-pointer">Post Depreciation</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {sub === 'PAYROLL' && (
        <div className="space-y-3">
          {canWrite && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetchWithAuth('/api/accounting/payroll', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ employeeName: payEmp, payPeriod, payType, basePay: Number(payBase) || 0, pieceRatePay: Number(payPiece) || 0, otherDeductions: Number(payDed) || 0 }),
                });
                const d = await res.json();
                if (!res.ok) return notify('err', d.error || 'Failed to record payroll');
                setPayEmp(''); setPayBase(''); setPayPiece(''); setPayDed('0');
                notify('ok', 'Tailor/Staff wage recorded & posted to ledger.');
                await Promise.all([load(), onRefreshDashboard()]);
              }}
              className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-2.5 items-end"
            >
              <div><label className="block text-[11px] font-semibold mb-1">Employee / Tailor</label><input value={payEmp} onChange={(e) => setPayEmp(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Month (YYYY-MM)</label><input type="month" value={payPeriod} onChange={(e) => setPayPeriod(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Wage Type</label><select value={payType} onChange={(e) => setPayType(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg bg-white"><option value="PIECE_RATE">Piece-Rate</option><option value="MONTHLY">Monthly Salary</option><option value="DAILY">Daily Wage</option></select></div>
              <div><label className="block text-[11px] font-semibold mb-1">Base / Piece (₹)</label><div className="flex gap-1"><input type="number" min="0" placeholder="Base" value={payBase} onChange={(e) => setPayBase(e.target.value)} className="w-1/2 min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" /><input type="number" min="0" placeholder="Piece" value={payPiece} onChange={(e) => setPayPiece(e.target.value)} className="w-1/2 min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" /></div></div>
              <div><label className="block text-[11px] font-semibold mb-1">Deductions (₹)</label><input type="number" min="0" value={payDed} onChange={(e) => setPayDed(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" /></div>
              <button type="submit" className="min-h-[38px] px-4 text-xs font-bold bg-[#111111] text-white rounded-lg cursor-pointer">Post Wage</button>
            </form>
          )}
          <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#111111] text-white uppercase tracking-wider">
                <tr><th className="text-left px-3 py-2.5">Period</th><th className="text-left px-3 py-2.5">Employee / Tailor</th><th className="text-left px-3 py-2.5">Type</th><th className="text-right px-3 py-2.5">Base + Piece</th><th className="text-right px-3 py-2.5">Statutory / Ded.</th><th className="text-right px-3 py-2.5">Net Paid</th><th className="text-right px-3 py-2.5">Slip</th></tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0]">
                {payroll.length === 0 ? <tr><td colSpan={7} className="text-center py-8 text-[#666666]">No wage/salary entries posted for FY {fy}.</td></tr> : payroll.map((p) => (
                  <tr key={p.payrollId}>
                    <td className="px-3 py-2 font-mono">{p.payPeriod}</td>
                    <td className="px-3 py-2 font-semibold">{p.employeeName}</td>
                    <td className="px-3 py-2">{p.payType}</td>
                    <td className="px-3 py-2 text-right">{fmtInr(p.basePay + p.pieceRatePay + p.incentivesBonus)}</td>
                    <td className="px-3 py-2 text-right">{fmtInr(p.advancesDeduct + p.epfAmount + p.esiAmount + p.profTaxAmount + p.otherDeductions)}</td>
                    <td className="px-3 py-2 text-right font-bold">{fmtInr(p.netPayable)}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          openPrintOrPdfWindow(
                            buildAccountingDocumentHtml({
                              reportTitle: `Salary / Wage Slip — ${p.employeeName}`,
                              financialYear: fy,
                              periodLabel: p.payPeriod,
                              business: { businessName: 'Giriraj City Garments' },
                              sections: [
                                {
                                  title: `Earnings & Deductions (${p.payType})`,
                                  headers: ['Component', 'Amount'],
                                  rows: [
                                    ['Base Pay', fmtInr(p.basePay)],
                                    ['Piece-Rate Tailoring Earnings', fmtInr(p.pieceRatePay)],
                                    ['Incentives / Bonus', fmtInr(p.incentivesBonus)],
                                    ['Advances Deducted', fmtInr(-p.advancesDeduct)],
                                    ['EPF / ESI / Professional Tax', fmtInr(-(p.epfAmount + p.esiAmount + p.profTaxAmount))],
                                    ['Other Deductions', fmtInr(-p.otherDeductions)],
                                  ],
                                  totalsRow: ['Net Payable', fmtInr(p.netPayable)],
                                },
                              ],
                            })
                          )
                        }
                        className="px-2.5 py-1 bg-[#111111] text-white rounded text-[11px] font-semibold cursor-pointer"
                      >
                        Print Slip
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ── 3. GST & TAXATION (INDIA) ────────────────────────────────────────────────
export const GstTaxationWorkspace: React.FC<WorkspaceSharedProps> = ({
  fy,
  dateFrom,
  dateTo,
  business,
  canWrite,
  onRefreshDashboard,
  notify,
}) => {
  const [sub, setSub] = useState<'SUMMARY' | 'GSTR1' | 'GSTR3B' | 'HSN' | 'NOTES' | 'TDS' | 'INCOME_TAX' | 'SETTINGS'>('SUMMARY');
  const [gst, setGst] = useState<any>(null);
  const [cfg, setCfg] = useState<any>(null);
  const [tdsData, setTdsData] = useState<any>(null);
  const [incomeTax, setIncomeTax] = useState<any>(null);
  const [tdsSec, setTdsSec] = useState('194C');
  const [tdsParty, setTdsParty] = useState('');
  const [tdsPan, setTdsPan] = useState('');
  const [tdsGross, setTdsGross] = useState('');
  const [tdsRate, setTdsRate] = useState('1');
  const [tdsChallan, setTdsChallan] = useState('');

  // Credit/Debit note form
  const [noteType, setNoteType] = useState('CREDIT_NOTE');
  const [noteParty, setNoteParty] = useState('');
  const [noteInv, setNoteInv] = useState('');
  const [noteAmt, setNoteAmt] = useState('');
  const [noteRate, setNoteRate] = useState('5');
  const [noteReason, setNoteReason] = useState('');

  const qs = buildQuery(fy, dateFrom, dateTo);
  const load = async () => {
    const [res, tdsRes, itRes] = await Promise.all([
      fetchWithAuth(`/api/accounting/gst/reports?${qs}`),
      fetchWithAuth(`/api/accounting/tds?fy=${encodeURIComponent(fy)}`),
      fetchWithAuth(`/api/accounting/income-tax?fy=${encodeURIComponent(fy)}`),
    ]);
    if (res.ok) {
      const d = await res.json();
      setGst(d);
      setCfg(d.config);
    }
    if (tdsRes.ok) setTdsData(await tdsRes.json());
    if (itRes.ok) setIncomeTax(await itRes.json());
  };
  useEffect(() => { void load(); }, [qs]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/accounting/gst/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfg),
    });
    if (!res.ok) return notify('err', 'Failed to save GST settings');
    notify('ok', 'GST registration & tax settings saved.');
    await Promise.all([load(), onRefreshDashboard()]);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/accounting/tax-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ noteType, partyName: noteParty, originalInvoiceNo: noteInv, taxableAmount: Number(noteAmt), gstRate: Number(noteRate) || 0, reason: noteReason }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Failed to post tax note');
    notify('ok', `${noteType} ${d.data.noteNumber} posted.`);
    setNoteParty(''); setNoteInv(''); setNoteAmt(''); setNoteReason('');
    await Promise.all([load(), onRefreshDashboard()]);
  };

  const printGst = () => {
    if (!gst) return;
    const s = gst.summary;
    openPrintOrPdfWindow(
      buildAccountingDocumentHtml({
        reportTitle: `GST Preparation Report (GSTR-1 & GSTR-3B Summary)`,
        financialYear: fy,
        periodLabel: `${gst.from} to ${gst.to}`,
        business: gst.config || business,
        notice: gst.portalNotice,
        sections: [
          {
            title: 'GSTR-3B Liability & ITC Summary',
            headers: ['Particulars', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total Tax'],
            rows: [
              ['Outward Taxable Supplies', fmtInr(s.outTaxable), fmtInr(s.outCgst), fmtInr(s.outSgst), fmtInr(s.outIgst), fmtInr(s.totalOutputGst)],
              ['Exempt Outward Supplies', fmtInr(s.outExempt), '₹0.00', '₹0.00', '₹0.00', '₹0.00'],
              ['Eligible Input Tax Credit (ITC)', fmtInr(s.inTaxable), fmtInr(s.inCgst), fmtInr(s.inSgst), fmtInr(s.inIgst), fmtInr(s.totalInputItc)],
              ['Reverse Charge (RCM)', fmtInr(s.rcmTaxable), '—', '—', '—', fmtInr(s.rcmTax)],
            ],
            totalsRow: ['Net GST Payable', '', '', '', '', fmtInr(s.netGstLiability)],
          },
          {
            title: 'HSN / SAC Sales Summary',
            headers: ['HSN / SAC', 'Invoices', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total Tax'],
            rows: (gst.hsnSummary || []).map((h: any) => [h.hsnSac, h.count, fmtInr(h.taxableValue), fmtInr(h.cgst), fmtInr(h.sgst), fmtInr(h.igst), fmtInr(h.totalTax)]),
          },
        ],
      })
    );
  };

  return (
    <div className="space-y-3">
      <div className="bg-[#FAF7F0] border border-[#C6A75E] rounded-lg px-3.5 py-2 text-xs text-[#333333]">
        <strong>GST Preparation Notice:</strong> {gst?.portalNotice || 'Reports are for preparation & CA reconciliation. Official returns must be filed on gst.gov.in.'}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(['SUMMARY', 'GSTR1', 'GSTR3B', 'HSN', 'NOTES', 'TDS', 'INCOME_TAX', 'SETTINGS'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setSub(t)} className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg border cursor-pointer ${sub === t ? 'bg-[#FAF7F0] text-[#111111] border-[#C6A75E]' : 'bg-white text-[#555555] border-[#E5E5E5]'}`}>
              {t === 'SUMMARY' ? 'GST Summary' : t === 'GSTR1' ? 'GSTR-1 Prep' : t === 'GSTR3B' ? 'GSTR-3B Prep' : t === 'HSN' ? 'HSN Summary' : t === 'NOTES' ? 'Credit / Debit Notes' : t === 'TDS' ? 'TDS Register' : t === 'INCOME_TAX' ? 'Income Tax Prep' : 'GST Settings'}
            </button>
          ))}
        </div>
        <button type="button" onClick={printGst} className="min-h-[38px] px-3.5 text-xs font-bold bg-[#111111] text-white rounded-lg flex items-center gap-1.5 cursor-pointer">
          <Printer className="w-3.5 h-3.5 text-[#C6A75E]" /> PDF / Print GST
        </button>
      </div>

      {(sub === 'SUMMARY' || sub === 'GSTR3B') && gst?.summary && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-lg border border-[#E5E5E5]"><div className="text-[#666666]">Output GST</div><div className="text-lg font-bold mt-1">{fmtInr(gst.summary.totalOutputGst)}</div></div>
          <div className="p-3 rounded-lg border border-[#E5E5E5]"><div className="text-[#666666]">Input Tax Credit (ITC)</div><div className="text-lg font-bold text-emerald-700 mt-1">{fmtInr(gst.summary.totalInputItc)}</div></div>
          <div className="p-3 rounded-lg border border-[#E5E5E5]"><div className="text-[#666666]">Net GST Payable</div><div className="text-lg font-bold text-red-600 mt-1">{fmtInr(gst.summary.netGstLiability)}</div></div>
          <div className="p-3 rounded-lg border border-[#E5E5E5]"><div className="text-[#666666]">Reverse Charge (RCM)</div><div className="text-lg font-bold mt-1">{fmtInr(gst.summary.rcmTax)}</div></div>
        </div>
      )}

      {sub === 'GSTR1' && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#111111] text-white uppercase tracking-wider">
              <tr><th className="text-left px-3 py-2.5">Date</th><th className="text-left px-3 py-2.5">Voucher</th><th className="text-left px-3 py-2.5">Party / GSTIN</th><th className="text-left px-3 py-2.5">HSN/SAC</th><th className="text-right px-3 py-2.5">Taxable</th><th className="text-right px-3 py-2.5">CGST</th><th className="text-right px-3 py-2.5">SGST</th><th className="text-right px-3 py-2.5">IGST</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {(gst?.gstr1?.rows || []).length === 0 ? <tr><td colSpan={8} className="text-center py-8 text-[#666666]">No outward GST sales in selected period.</td></tr> : gst.gstr1.rows.map((r: any, i: number) => (
                <tr key={i}><td className="px-3 py-2">{r.date}</td><td className="px-3 py-2 font-mono">{r.voucherNo}</td><td className="px-3 py-2">{r.partyName} ({r.partyGstin})</td><td className="px-3 py-2">{r.hsnSac}</td><td className="px-3 py-2 text-right">{fmtInr(r.taxableValue)}</td><td className="px-3 py-2 text-right">{fmtInr(r.cgst)}</td><td className="px-3 py-2 text-right">{fmtInr(r.sgst)}</td><td className="px-3 py-2 text-right">{fmtInr(r.igst)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'HSN' && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#111111] text-white uppercase tracking-wider">
              <tr><th className="text-left px-3 py-2.5">HSN / SAC</th><th className="text-right px-3 py-2.5">Count</th><th className="text-right px-3 py-2.5">Taxable Value</th><th className="text-right px-3 py-2.5">CGST</th><th className="text-right px-3 py-2.5">SGST</th><th className="text-right px-3 py-2.5">IGST</th><th className="text-right px-3 py-2.5">Total Tax</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {(gst?.hsnSummary || []).length === 0 ? <tr><td colSpan={7} className="text-center py-8 text-[#666666]">No HSN summary rows yet.</td></tr> : gst.hsnSummary.map((h: any) => (
                <tr key={h.hsnSac}><td className="px-3 py-2 font-mono font-bold">{h.hsnSac}</td><td className="px-3 py-2 text-right">{h.count}</td><td className="px-3 py-2 text-right">{fmtInr(h.taxableValue)}</td><td className="px-3 py-2 text-right">{fmtInr(h.cgst)}</td><td className="px-3 py-2 text-right">{fmtInr(h.sgst)}</td><td className="px-3 py-2 text-right">{fmtInr(h.igst)}</td><td className="px-3 py-2 text-right font-bold">{fmtInr(h.totalTax)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'NOTES' && (
        <div className="space-y-3">
          {canWrite && (
            <form onSubmit={handleAddNote} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-2.5 items-end">
              <div><label className="block text-[11px] font-semibold mb-1">Type</label><select value={noteType} onChange={(e) => setNoteType(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg bg-white"><option value="CREDIT_NOTE">Credit Note</option><option value="DEBIT_NOTE">Debit Note</option></select></div>
              <div><label className="block text-[11px] font-semibold mb-1">Party Name</label><input value={noteParty} onChange={(e) => setNoteParty(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Orig. Invoice #</label><input value={noteInv} onChange={(e) => setNoteInv(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Taxable (₹)</label><input type="number" step="0.01" min="0.01" value={noteAmt} onChange={(e) => setNoteAmt(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div><label className="block text-[11px] font-semibold mb-1">GST %</label><input type="number" step="0.5" min="0" value={noteRate} onChange={(e) => setNoteRate(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" /></div>
              <button type="submit" className="min-h-[38px] px-4 text-xs font-bold bg-[#111111] text-white rounded-lg cursor-pointer">Issue Note</button>
              <div className="md:col-span-6"><input value={noteReason} onChange={(e) => setNoteReason(e.target.value)} placeholder="Reason (sales return, rate difference…)" className="w-full min-h-[34px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" /></div>
            </form>
          )}
          <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#111111] text-white uppercase tracking-wider">
                <tr><th className="text-left px-3 py-2.5">Note #</th><th className="text-left px-3 py-2.5">Type</th><th className="text-left px-3 py-2.5">Party</th><th className="text-right px-3 py-2.5">Taxable</th><th className="text-right px-3 py-2.5">Total</th><th className="text-left px-3 py-2.5">Reason</th></tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0]">
                {(gst?.creditDebitNotes || []).length === 0 ? <tr><td colSpan={6} className="text-center py-8 text-[#666666]">No Credit/Debit notes issued.</td></tr> : gst.creditDebitNotes.map((n: any) => (
                  <tr key={n.noteId}><td className="px-3 py-2 font-mono font-bold">{n.noteNumber}</td><td className="px-3 py-2">{n.noteType}</td><td className="px-3 py-2">{n.partyName}</td><td className="px-3 py-2 text-right">{fmtInr(n.taxableAmount)}</td><td className="px-3 py-2 text-right font-bold">{fmtInr(n.totalAmount)}</td><td className="px-3 py-2">{n.reason || '—'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sub === 'TDS' && (
        <div className="space-y-3">
          {canWrite && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetchWithAuth('/api/accounting/tds', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ sectionCode: tdsSec, deducteeName: tdsParty, deducteePan: tdsPan, grossPayment: Number(tdsGross), tdsRate: Number(tdsRate), challanNumber: tdsChallan }),
                });
                const d = await res.json();
                if (!res.ok) return notify('err', d.error || 'Failed to record TDS');
                setTdsParty(''); setTdsPan(''); setTdsGross(''); setTdsChallan('');
                notify('ok', `TDS deduction recorded (${fmtInr(d.data.tdsAmount)}).`);
                await load();
              }}
              className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-2.5 items-end"
            >
              <div><label className="block text-[11px] font-semibold mb-1">Section</label><select value={tdsSec} onChange={(e) => setTdsSec(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg bg-white"><option value="194C">194C (Contractors)</option><option value="194J">194J (Professional)</option><option value="194I">194I (Rent)</option><option value="192">192 (Salary)</option></select></div>
              <div><label className="block text-[11px] font-semibold mb-1">Vendor / Deductee</label><input value={tdsParty} onChange={(e) => setTdsParty(e.target.value)} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div><label className="block text-[11px] font-semibold mb-1">PAN</label><input value={tdsPan} onChange={(e) => setTdsPan(e.target.value.toUpperCase())} className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Gross (₹)</label><input type="number" min="1" value={tdsGross} onChange={(e) => setTdsGross(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
              <div><label className="block text-[11px] font-semibold mb-1">Rate % / Challan</label><div className="flex gap-1"><input type="number" step="0.5" value={tdsRate} onChange={(e) => setTdsRate(e.target.value)} className="w-16 min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" /><input value={tdsChallan} onChange={(e) => setTdsChallan(e.target.value)} placeholder="Challan #" className="flex-1 min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" /></div></div>
              <button type="submit" className="min-h-[38px] px-4 text-xs font-bold bg-[#111111] text-white rounded-lg cursor-pointer">Record TDS</button>
            </form>
          )}
          <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#111111] text-white uppercase tracking-wider">
                <tr><th className="text-left px-3 py-2.5">Date</th><th className="text-left px-3 py-2.5">Section</th><th className="text-left px-3 py-2.5">Deductee / PAN</th><th className="text-right px-3 py-2.5">Gross</th><th className="text-right px-3 py-2.5">TDS</th><th className="text-left px-3 py-2.5">Challan / Status</th></tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0]">
                {(tdsData?.data || []).length === 0 ? <tr><td colSpan={6} className="text-center py-8 text-[#666666]">No TDS entries recorded for FY {fy}.</td></tr> : tdsData.data.map((t: any) => (
                  <tr key={t.tdsId}><td className="px-3 py-2">{String(t.deductionDate).slice(0, 10)}</td><td className="px-3 py-2 font-mono font-bold">{t.sectionCode}</td><td className="px-3 py-2">{t.deducteeName} {t.deducteePan ? `(${t.deducteePan})` : ''}</td><td className="px-3 py-2 text-right">{fmtInr(t.grossPayment)}</td><td className="px-3 py-2 text-right font-bold">{fmtInr(t.tdsAmount)} ({t.tdsRate}%)</td><td className="px-3 py-2">{t.challanNumber || t.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sub === 'INCOME_TAX' && incomeTax?.computation && (
        <div className="bg-white border border-[#E5E5E5] rounded-xl p-4 space-y-3 text-xs">
          <div className="text-xs text-[#666666] bg-[#FAF7F0] border border-[#C6A75E] rounded p-2.5">{incomeTax.portalNotice}</div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg border border-[#E5E5E5]"><div className="text-[#666666]">Book Net Profit</div><div className="text-base font-bold mt-1">{fmtInr(incomeTax.computation.bookNetProfit)}</div></div>
            <div className="p-3 rounded-lg border border-[#E5E5E5]"><div className="text-[#666666]">Allowable Depreciation</div><div className="text-base font-bold mt-1">{fmtInr(incomeTax.computation.lessAllowableDepreciation)}</div></div>
            <div className="p-3 rounded-lg border border-[#C6A75E] bg-[#FAF7F0]"><div className="text-[#666666]">Est. Taxable Business Profit</div><div className="text-base font-bold mt-1">{fmtInr(incomeTax.computation.estimatedTaxableProfit)}</div></div>
          </div>
        </div>
      )}

      {sub === 'SETTINGS' && cfg && (
        <form onSubmit={handleSaveSettings} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div><label className="block font-semibold mb-1">Business Name</label><input value={cfg.businessName || ''} onChange={(e) => setCfg({ ...cfg, businessName: e.target.value })} className="w-full min-h-[38px] px-3 border border-[#D4D4D4] rounded-lg" /></div>
          <div><label className="block font-semibold mb-1">GSTIN</label><input value={cfg.gstin || ''} onChange={(e) => setCfg({ ...cfg, gstin: e.target.value.toUpperCase() })} placeholder="33AAAAA0000A1Z5" className="w-full min-h-[38px] px-3 border border-[#D4D4D4] rounded-lg" /></div>
          <div><label className="block font-semibold mb-1">PAN</label><input value={cfg.pan || ''} onChange={(e) => setCfg({ ...cfg, pan: e.target.value.toUpperCase() })} className="w-full min-h-[38px] px-3 border border-[#D4D4D4] rounded-lg" /></div>
          <div><label className="block font-semibold mb-1">Registration Scheme</label><select value={cfg.registrationType} onChange={(e) => setCfg({ ...cfg, registrationType: e.target.value })} className="w-full min-h-[38px] px-3 border border-[#D4D4D4] rounded-lg bg-white"><option value="REGULAR">Regular GST</option><option value="COMPOSITION">Composition Scheme</option><option value="UNREGISTERED">Unregistered / Exempt</option></select></div>
          <div><label className="block font-semibold mb-1">Filing Frequency</label><select value={cfg.filingFrequency} onChange={(e) => setCfg({ ...cfg, filingFrequency: e.target.value })} className="w-full min-h-[38px] px-3 border border-[#D4D4D4] rounded-lg bg-white"><option value="MONTHLY">Monthly</option><option value="QUARTERLY">Quarterly (QRMP)</option></select></div>
          <div><label className="block font-semibold mb-1">Default HSN/SAC &amp; GST %</label><div className="flex gap-2"><input value={cfg.defaultHsnSac || ''} onChange={(e) => setCfg({ ...cfg, defaultHsnSac: e.target.value })} className="flex-1 min-h-[38px] px-2.5 border border-[#D4D4D4] rounded-lg" /><input type="number" value={cfg.defaultGstRate ?? 5} onChange={(e) => setCfg({ ...cfg, defaultGstRate: Number(e.target.value) })} className="w-20 min-h-[38px] px-2 border border-[#D4D4D4] rounded-lg" /></div></div>
          <div className="md:col-span-3"><label className="block font-semibold mb-1">Registered Business Address</label><input value={cfg.address || ''} onChange={(e) => setCfg({ ...cfg, address: e.target.value })} className="w-full min-h-[38px] px-3 border border-[#D4D4D4] rounded-lg" /></div>
          {canWrite && <div className="md:col-span-3 flex justify-end"><button type="submit" className="min-h-[40px] px-5 font-bold bg-[#111111] text-white rounded-lg cursor-pointer">Save GST Configuration</button></div>}
        </form>
      )}
    </div>
  );
};

// ── 4. TAX FILING PACKAGE WORKSPACE (15 SCHEDULES + 1-CLICK COMPLETE PDF) ────
export const TaxFilingPackageWorkspace: React.FC<WorkspaceSharedProps> = ({ fy, dateFrom, dateTo }) => {
  const [pkg, setPkg] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const qs = buildQuery(fy, dateFrom, dateTo);
  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchWithAuth(`/api/accounting/tax-package?${qs}`);
      if (res.ok) setPkg(await res.json());
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, [qs]);

  const s = pkg?.schedules || {};
  const scheduleCards = [
    { num: 1, title: 'Sales Summary', metric: `${s.s1_salesSummary?.count || 0} vouchers • ${fmtInr(s.s1_salesSummary?.total || 0)}` },
    { num: 2, title: 'Purchase Summary', metric: `${s.s2_purchaseSummary?.count || 0} vouchers • ${fmtInr(s.s2_purchaseSummary?.total || 0)}` },
    { num: 3, title: 'Expense Summary', metric: `${s.s3_expenseSummary?.count || 0} bills • ${fmtInr(s.s3_expenseSummary?.total || 0)}` },
    { num: 4, title: 'GST Summary', metric: `Net Payable: ${fmtInr(s.s4_gstSummary?.netGstLiability || 0)}` },
    { num: 5, title: 'Input Tax Credit (ITC) Statement', metric: `Total ITC: ${fmtInr(s.s5_inputTaxCredit?.totalItc || 0)}` },
    { num: 6, title: 'Output Tax Statement', metric: `Output GST: ${fmtInr(s.s6_outputTaxStatement?.totalOutputGst || 0)}` },
    { num: 7, title: 'Trial Balance', metric: s.s7_trialBalance?.isBalanced ? 'Balanced (Dr = Cr)' : 'Check Balance' },
    { num: 8, title: 'Profit & Loss Statement', metric: `Net Profit: ${fmtInr(s.s8_profitAndLoss?.netProfit || 0)}` },
    { num: 9, title: 'Balance Sheet', metric: `Assets: ${fmtInr(s.s9_balanceSheet?.totalAssets || 0)}` },
    { num: 10, title: 'General Ledger Summary', metric: `${(s.s10_generalLedgerSummary || []).length} active accounts` },
    { num: 11, title: 'Bank & Cash Statements', metric: `Cash ${fmtInr(s.s11_bankAndCash?.cashClosing || 0)} • Bank ${fmtInr(s.s11_bankAndCash?.bankClosing || 0)}` },
    { num: 12, title: 'Outstanding Payments (AR & AP)', metric: `AR ${fmtInr(s.s12_outstandingPayments?.receivables || 0)} • AP ${fmtInr(s.s12_outstandingPayments?.payables || 0)}` },
    { num: 13, title: 'Stock Valuation Report', metric: `${s.s13_stockValuation?.skuCount || 0} SKUs • ${fmtInr(s.s13_stockValuation?.totalValue || 0)}` },
    { num: 14, title: 'Fixed Assets & Depreciation', metric: `NBV: ${fmtInr(s.s14_fixedAssetsAndDepreciation?.totalNetBookValue || 0)}` },
    { num: 15, title: 'Tax Audit Supporting Schedules', metric: `${s.s15_taxAuditSupporting?.discrepancyCount || 0} audit findings` },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E5E5E5] rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#111111] flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#C6A75E]" /> Tax Filing Preparation Package — FY {fy}
          </h3>
          <p className="text-xs text-[#666666] mt-0.5">
            All 15 accountant-ready schedules compiled directly from live MariaDB records. Official GST &amp; Income Tax returns must be filed on the respective Government Portal.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            disabled={!pkg || loading}
            onClick={() => pkg && printCompleteTaxPackage(pkg)}
            className="min-h-[44px] px-4 text-xs font-bold bg-[#111111] text-white hover:bg-[#262626] rounded-lg flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4 text-[#C6A75E]" />
            COMPLETE TAX PACKAGE (PDF)
          </button>
          <button
            type="button"
            onClick={async () => {
              const res = await fetchWithAuth(`/api/accounting/fy-export?${qs}`);
              if (!res.ok) return;
              const blob = await res.blob();
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `GCG-FY-${fy}-Complete-Financial-Package.zip`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="min-h-[44px] px-4 text-xs font-bold bg-[#FAF7F0] text-[#111111] border border-[#C6A75E] hover:border-[#111111] rounded-lg flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#9A7B2C]" />
            EXPORT COMPLETE FY (.ZIP)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {scheduleCards.map((sc) => (
          <div key={sc.num} className="bg-white border border-[#E5E5E5] rounded-xl p-3.5 flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A7B2C]">Schedule {sc.num}</div>
              <div className="text-sm font-bold text-[#111111] mt-0.5">{sc.title}</div>
              <div className="text-xs text-[#555555] mt-1">{sc.metric}</div>
            </div>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
          </div>
        ))}
      </div>
    </div>
  );
};

// ── 5. AUDIT TRAIL & DEDICATED CA / AUDITOR WORKSPACE ────────────────────────
export const AuditAndCaWorkspace: React.FC<WorkspaceSharedProps & { mode: 'AUDIT' | 'CA' }> = ({
  mode,
  fy,
  dateFrom,
  dateTo,
  canWrite,
  notify,
}) => {
  const [logs, setLogs] = useState<any[]>([]);
  const [discrepancies, setDiscrepancies] = useState<any[]>([]);
  const [locks, setLocks] = useState<any[]>([]);
  const [journals, setJournals] = useState<any[]>([]);
  const [lockFrom, setLockFrom] = useState('');
  const [lockTo, setLockTo] = useState('');
  const [lockLabel, setLockLabel] = useState('');

  const qs = buildQuery(fy, dateFrom, dateTo);
  const load = async () => {
    const [aRes, lRes, jRes] = await Promise.all([
      fetchWithAuth(`/api/accounting/audit-trail?${qs}`),
      fetchWithAuth('/api/accounting/period-locks'),
      fetchWithAuth(`/api/accounting/journals?${qs}`),
    ]);
    if (aRes.ok) {
      const d = await aRes.json();
      setLogs(d.logs || []);
      setDiscrepancies(d.discrepancies || []);
    }
    if (lRes.ok) setLocks((await lRes.json()).data || []);
    if (jRes.ok) setJournals((await jRes.json()).data || []);
  };
  useEffect(() => { void load(); }, [qs]);

  const handleLock = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/accounting/period-locks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ financialYear: fy, periodLabel: lockLabel || `${lockFrom} to ${lockTo}`, lockFromDate: lockFrom, lockToDate: lockTo }),
    });
    if (!res.ok) return notify('err', 'Failed to lock period');
    setLockFrom(''); setLockTo(''); setLockLabel('');
    notify('ok', 'Accounting period locked against edits or backdated postings.');
    await load();
  };

  const handleUnlock = async (lockId: string) => {
    const reason = window.prompt('Reason for unlocking finalized period:');
    if (!reason) return;
    const res = await fetchWithAuth(`/api/accounting/period-locks/${encodeURIComponent(lockId)}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    });
    if (res.ok) { notify('ok', 'Period unlocked and logged in immutable audit trail.'); await load(); }
  };

  const handleReview = async (entryId: string, reviewStatus: 'REVIEWED' | 'PENDING' | 'NEEDS_CORRECTION') => {
    const reviewNotes =
      reviewStatus === 'NEEDS_CORRECTION'
        ? window.prompt('Enter CA correction notes:') || ''
        : '';
    const res = await fetchWithAuth(`/api/accounting/journals/${encodeURIComponent(entryId)}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewStatus, reviewNotes }),
    });
    if (res.ok) {
      notify('ok', `Voucher marked ${reviewStatus}.`);
      await load();
    }
  };

  if (mode === 'CA') {
    return (
      <div className="space-y-4">
        <div className="bg-white border border-[#E5E5E5] rounded-xl p-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#111111] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C6A75E]" /> Accountant &amp; Chartered Accountant (CA) Review Workspace
            </h3>
            <p className="text-xs text-[#666666]">Inspect posted vouchers, verify tax entries, and mark documents Reviewed / Pending / Needs Correction.</p>
          </div>
          <button type="button" onClick={() => exportAccountingCsv(`ca-review-vouchers-${fy}.csv`, journals)} className="min-h-[38px] px-3.5 text-xs font-bold bg-[#111111] text-white rounded-lg flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5 text-[#C6A75E]" /> Export Audit CSV
          </button>
        </div>

        <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#111111] text-white uppercase tracking-wider">
              <tr><th className="text-left px-3 py-2.5">Date</th><th className="text-left px-3 py-2.5">Voucher</th><th className="text-left px-3 py-2.5">Party &amp; Narration</th><th className="text-right px-3 py-2.5">Amount</th><th className="text-left px-3 py-2.5">CA Status</th><th className="text-right px-3 py-2.5">Mark Review</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {journals.length === 0 ? <tr><td colSpan={6} className="text-center py-8 text-[#666666]">No vouchers in selected period.</td></tr> : journals.map((j) => (
                <tr key={j.entryId} className="hover:bg-[#FAF7F0]">
                  <td className="px-3 py-2">{String(j.entryDate).slice(0, 10)}</td>
                  <td className="px-3 py-2 font-mono font-bold">{j.voucherNo}</td>
                  <td className="px-3 py-2">
                    <div className="font-semibold">{j.partyName || '—'}</div>
                    <div className="text-[11px] text-[#666666]">{j.narration}</div>
                    {j.reviewNotes && <div className="text-[11px] text-red-600 font-medium mt-0.5">CA Note: {j.reviewNotes}</div>}
                  </td>
                  <td className="px-3 py-2 text-right font-bold">{fmtInr(j.totalDebit)}</td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${j.reviewStatus === 'REVIEWED' ? 'bg-emerald-50 text-emerald-700' : j.reviewStatus === 'NEEDS_CORRECTION' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>
                      {j.reviewStatus}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right space-x-1 whitespace-nowrap">
                    <button type="button" onClick={() => void handleReview(j.entryId, 'REVIEWED')} className="px-2.5 py-1 bg-[#111111] text-white rounded text-[11px] font-semibold cursor-pointer">Reviewed</button>
                    <button type="button" onClick={() => void handleReview(j.entryId, 'NEEDS_CORRECTION')} className="px-2.5 py-1 border border-red-300 text-red-600 rounded text-[11px] font-semibold cursor-pointer">Needs Fix</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Discrepancy Scanner */}
      <div className="bg-white border border-[#E5E5E5] rounded-xl p-4">
        <h3 className="text-sm font-bold text-[#111111] mb-2 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#C6A75E]" /> Automated Discrepancy &amp; Audit Check ({discrepancies.length})
        </h3>
        {discrepancies.length === 0 ? (
          <p className="text-xs text-emerald-700 font-semibold">No missing invoices, duplicate bills, or unmatched discrepancies detected in this period.</p>
        ) : (
          <div className="divide-y divide-[#F0F0F0] text-xs">
            {discrepancies.map((d, i) => (
              <div key={i} className="py-2 flex items-center justify-between gap-2">
                <span><strong className="text-red-600">[{d.severity}]</strong> {d.category}: {d.message}</span>
                <span className="font-mono text-[#666666]">{d.ref}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Period Locking */}
      <div className="bg-white border border-[#E5E5E5] rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-[#111111]">Accounting Period Locks</h3>
        {canWrite && (
          <form onSubmit={handleLock} className="grid grid-cols-1 md:grid-cols-4 gap-2.5 items-end">
            <div><label className="block text-[11px] font-semibold mb-1">Period Label</label><input value={lockLabel} onChange={(e) => setLockLabel(e.target.value)} placeholder="e.g. Q1 FY 2026-27" className="w-full min-h-[38px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg" /></div>
            <div><label className="block text-[11px] font-semibold mb-1">Lock From</label><input type="date" value={lockFrom} onChange={(e) => setLockFrom(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
            <div><label className="block text-[11px] font-semibold mb-1">Lock To</label><input type="date" value={lockTo} onChange={(e) => setLockTo(e.target.value)} className="w-full min-h-[38px] px-2 text-xs border border-[#D4D4D4] rounded-lg" required /></div>
            <button type="submit" className="min-h-[38px] px-4 text-xs font-bold bg-[#111111] text-white rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"><Lock className="w-3.5 h-3.5 text-[#C6A75E]" /> Lock Period</button>
          </form>
        )}
        <div className="divide-y divide-[#F0F0F0] text-xs">
          {locks.map((l) => (
            <div key={l.lockId} className="py-2 flex items-center justify-between">
              <div><strong>{l.periodLabel}</strong> ({String(l.lockFromDate).slice(0, 10)} → {String(l.lockToDate).slice(0, 10)}) • {l.isLocked ? 'LOCKED' : 'UNLOCKED'} by {l.lockedBy}</div>
              {canWrite && l.isLocked && (
                <button type="button" onClick={() => void handleUnlock(l.lockId)} className="px-2.5 py-1 border border-[#D4D4D4] rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"><Unlock className="w-3 h-3" /> Unlock</button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Immutable Audit Log */}
      <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-[#F0F0F0] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#111111]">Immutable Financial Audit Trail</h3>
          <button type="button" onClick={() => exportAccountingCsv(`financial-audit-log-${fy}.csv`, logs)} className="min-h-[34px] px-3 text-xs font-semibold border border-[#D4D4D4] rounded-lg flex items-center gap-1 cursor-pointer"><Download className="w-3.5 h-3.5" /> CSV</button>
        </div>
        <table className="w-full text-xs">
          <thead className="bg-[#111111] text-white uppercase tracking-wider">
            <tr><th className="text-left px-3 py-2.5">Timestamp</th><th className="text-left px-3 py-2.5">Action</th><th className="text-left px-3 py-2.5">Ref</th><th className="text-left px-3 py-2.5">Actor</th><th className="text-left px-3 py-2.5">Reason</th></tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F0]">
            {logs.length === 0 ? <tr><td colSpan={5} className="text-center py-8 text-[#666666]">No financial audit events yet.</td></tr> : logs.map((lg) => (
              <tr key={lg.logId}>
                <td className="px-3 py-2 whitespace-nowrap">{new Date(lg.createdAt).toLocaleString()}</td>
                <td className="px-3 py-2 font-bold">{lg.entityType} • {lg.action}</td>
                <td className="px-3 py-2 font-mono">{lg.transactionRef || lg.entityId}</td>
                <td className="px-3 py-2">{lg.actorUsername} ({lg.actorRole})</td>
                <td className="px-3 py-2 text-[#555555]">{lg.reason || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
