export interface PdfBusinessMeta {
  businessName?: string;
  legalName?: string;
  gstin?: string;
  pan?: string;
  address?: string;
  stateName?: string;
  stateCode?: string;
}

export interface PdfTableSection {
  title: string;
  subtitle?: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  totalsRow?: Array<string | number>;
  pageBreakBefore?: boolean;
}

function escHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function fmtInr(n: number): string {
  const num = Number(n || 0);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function exportAccountingCsv(filename: string, rows: Record<string, any>[]) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: any) => {
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function buildAccountingDocumentHtml(params: {
  reportTitle: string;
  financialYear: string;
  periodLabel: string;
  business: PdfBusinessMeta;
  notice?: string;
  sections: PdfTableSection[];
}): string {
  const generatedOn = new Date().toLocaleString('en-IN');
  const bizName = params.business?.businessName || 'Giriraj City Garments';
  const gstin = params.business?.gstin || 'Not Configured';
  const pan = params.business?.pan || '—';
  const addr = params.business?.address || '';
  const state = params.business?.stateName ? `${params.business.stateName} (${params.business.stateCode || ''})` : '';

  const sectionsHtml = params.sections
    .map((sec) => {
      const thead = `<tr>${sec.headers.map((h) => `<th>${escHtml(h)}</th>`).join('')}</tr>`;
      const tbody =
        sec.rows.length === 0
          ? `<tr><td colspan="${sec.headers.length}" class="empty">No records for this reporting period.</td></tr>`
          : sec.rows
              .map(
                (r) =>
                  `<tr>${r
                    .map((cell, idx) => {
                      const isNum = typeof cell === 'number' || String(cell).startsWith('₹');
                      return `<td class="${isNum && idx > 0 ? 'num' : ''}">${escHtml(cell)}</td>`;
                    })
                    .join('')}</tr>`
              )
              .join('');
      const tfoot = sec.totalsRow
        ? `<tfoot><tr class="total-row">${sec.totalsRow
            .map((cell, idx) => `<td class="${idx > 0 ? 'num' : ''}">${escHtml(cell)}</td>`)
            .join('')}</tr></tfoot>`
        : '';

      return `
        <section class="report-section ${sec.pageBreakBefore ? 'page-break' : ''}">
          <h2>${escHtml(sec.title)}</h2>
          ${sec.subtitle ? `<p class="sec-sub">${escHtml(sec.subtitle)}</p>` : ''}
          <table>
            <thead>${thead}</thead>
            <tbody>${tbody}</tbody>
            ${tfoot}
          </table>
        </section>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escHtml(params.reportTitle)} — ${escHtml(bizName)} (${escHtml(params.financialYear)})</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm 12mm 16mm 12mm;
      @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 9px; color: #555; }
      @bottom-left { content: "${escHtml(bizName)} — Confidential Financial Document"; font-size: 9px; color: #555; }
    }
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #111; margin: 0; padding: 0; font-size: 11px; line-height: 1.4; }
    .doc-header { border-bottom: 2px solid #111; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .biz-name { font-size: 18px; font-weight: 800; letter-spacing: 0.02em; color: #111; margin: 0; }
    .biz-meta { font-size: 10px; color: #444; margin-top: 3px; }
    .doc-title-box { text-align: right; }
    .doc-title { font-size: 14px; font-weight: 800; color: #111; text-transform: uppercase; letter-spacing: 0.04em; margin: 0; }
    .doc-period { font-size: 10px; color: #444; margin-top: 3px; }
    .gold-bar { height: 3px; background: #C6A75E; margin-bottom: 12px; }
    .notice { background: #FAF7F0; border: 1px solid #C6A75E; padding: 8px 10px; font-size: 10px; color: #333; margin-bottom: 14px; border-radius: 4px; }
    .report-section { margin-bottom: 18px; }
    .page-break { page-break-before: always; }
    h2 { font-size: 12.5px; font-weight: 700; color: #111; border-left: 3px solid #C6A75E; padding-left: 8px; margin: 0 0 6px 0; text-transform: uppercase; letter-spacing: 0.03em; }
    .sec-sub { font-size: 10px; color: #555; margin: 0 0 6px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th { background: #111; color: #fff; font-weight: 700; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.04em; padding: 6px 7px; text-align: left; border: 1px solid #111; }
    td { padding: 5px 7px; border: 1px solid #DDD; font-size: 10px; vertical-align: top; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    td.empty { text-align: center; color: #777; font-style: italic; padding: 12px; }
    tr.total-row td { background: #FAF7F0; font-weight: 800; border-top: 2px solid #111; }
    .sig-block { margin-top: 28px; padding-top: 14px; border-top: 1px solid #CCC; display: flex; justify-content: space-between; gap: 24px; break-inside: avoid; }
    .sig-col { width: 42%; font-size: 10px; }
    .sig-line { margin-top: 34px; border-top: 1px solid #111; padding-top: 4px; font-weight: 700; }
    .gen-footer { margin-top: 14px; font-size: 9px; color: #666; text-align: right; }
  </style>
</head>
<body>
  <header class="doc-header">
    <div>
      <h1 class="biz-name">${escHtml(bizName)}</h1>
      <div class="biz-meta">
        ${addr ? `${escHtml(addr)}<br/>` : ''}
        <strong>GSTIN:</strong> ${escHtml(gstin)} &nbsp;|&nbsp; <strong>PAN:</strong> ${escHtml(pan)} ${state ? `&nbsp;|&nbsp; <strong>State:</strong> ${escHtml(state)}` : ''}
      </div>
    </div>
    <div class="doc-title-box">
      <div class="doc-title">${escHtml(params.reportTitle)}</div>
      <div class="doc-period">
        <strong>Financial Year:</strong> ${escHtml(params.financialYear)}<br/>
        <strong>Period:</strong> ${escHtml(params.periodLabel)}
      </div>
    </div>
  </header>
  <div class="gold-bar"></div>
  ${params.notice ? `<div class="notice"><strong>Compliance Notice:</strong> ${escHtml(params.notice)}</div>` : ''}
  ${sectionsHtml}
  <div class="sig-block">
    <div class="sig-col">
      <div>For <strong>${escHtml(bizName)}</strong></div>
      <div class="sig-line">Authorized Signatory / Proprietor</div>
    </div>
    <div class="sig-col">
      <div>Prepared / Reviewed By</div>
      <div class="sig-line">Accountant / Chartered Accountant (CA)</div>
    </div>
  </div>
  <div class="gen-footer">Generated on ${escHtml(generatedOn)} • Giriraj City Garments ERP Accounting &amp; Auditing System</div>
</body>
</html>`;
}

export function openPrintOrPdfWindow(html: string) {
  const win = window.open('', '_blank', 'width=1024,height=768');
  if (!win) {
    alert('Please allow pop-ups in your browser to print or download the PDF report.');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
}

export function printCompleteTaxPackage(pkg: any) {
  const s = pkg?.schedules || {};
  const gst = s.s4_gstSummary || {};
  const tb = s.s7_trialBalance || {};
  const pl = s.s8_profitAndLoss || {};
  const bs = s.s9_balanceSheet || {};
  const stock = s.s13_stockValuation || {};
  const fa = s.s14_fixedAssetsAndDepreciation || {};
  const audit = s.s15_taxAuditSupporting || {};

  const sections: PdfTableSection[] = [
    {
      title: '1. Sales Summary',
      headers: ['Date', 'Voucher #', 'Customer / Party', 'Amount'],
      rows: (s.s1_salesSummary?.rows || []).map((r: any) => [r.date, r.voucherNo, r.party, fmtInr(r.amount)]),
      totalsRow: ['Total Sales', `${s.s1_salesSummary?.count || 0} vouchers`, '', fmtInr(s.s1_salesSummary?.total || 0)],
    },
    {
      title: '2. Purchase Summary',
      headers: ['Date', 'Voucher #', 'Supplier', 'GSTIN', 'Amount'],
      rows: (s.s2_purchaseSummary?.rows || []).map((r: any) => [r.date, r.voucherNo, r.supplier, r.gstin || '—', fmtInr(r.amount)]),
      totalsRow: ['Total Purchases', `${s.s2_purchaseSummary?.count || 0} vouchers`, '', '', fmtInr(s.s2_purchaseSummary?.total || 0)],
    },
    {
      title: '3. Expense Summary',
      headers: ['Date', 'Category', 'Vendor', 'Bill #', 'Base', 'GST', 'Total'],
      rows: (s.s3_expenseSummary?.rows || []).map((r: any) => [r.date, r.category, r.vendor || '—', r.billNo || '—', fmtInr(r.base), fmtInr(r.gst), fmtInr(r.total)]),
      totalsRow: ['Total Expenses', `${s.s3_expenseSummary?.count || 0} entries`, '', '', '', '', fmtInr(s.s3_expenseSummary?.total || 0)],
    },
    {
      title: '4–6. GST Summary, Input Tax Credit (ITC) & Output Tax Statement',
      subtitle: 'Preparation summary for GSTR-1 / GSTR-3B reconciliation',
      pageBreakBefore: true,
      headers: ['GST Component', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total Tax'],
      rows: [
        ['Output GST (Sales)', fmtInr(gst.outTaxable || 0), fmtInr(gst.outCgst || 0), fmtInr(gst.outSgst || 0), fmtInr(gst.outIgst || 0), fmtInr(gst.totalOutputGst || 0)],
        ['Exempt Outward Supplies', fmtInr(gst.outExempt || 0), '₹0.00', '₹0.00', '₹0.00', '₹0.00'],
        ['Input Tax Credit (ITC — Purchases & Expenses)', fmtInr(gst.inTaxable || 0), fmtInr(gst.inCgst || 0), fmtInr(gst.inSgst || 0), fmtInr(gst.inIgst || 0), fmtInr(gst.totalInputItc || 0)],
        ['Reverse Charge Mechanism (RCM)', fmtInr(gst.rcmTaxable || 0), '—', '—', '—', fmtInr(gst.rcmTax || 0)],
      ],
      totalsRow: ['Net GST Payable (Cash)', '', '', '', '', fmtInr(gst.netGstLiability || 0)],
    },
    {
      title: '7. Trial Balance',
      pageBreakBefore: true,
      headers: ['Code', 'Account Name', 'Type', 'Period Debit', 'Period Credit', 'Closing Debit', 'Closing Credit'],
      rows: (tb.rows || []).map((r: any) => [r.code, r.name, r.accountType, fmtInr(r.periodDebit), fmtInr(r.periodCredit), fmtInr(r.closingDebit), fmtInr(r.closingCredit)]),
      totalsRow: ['TOTAL', tb.isBalanced ? 'BALANCED' : 'UNBALANCED', '', '', '', fmtInr(tb.totalDebit || 0), fmtInr(tb.totalCredit || 0)],
    },
    {
      title: '8. Profit & Loss Statement',
      headers: ['Particulars', 'Category', 'Amount'],
      rows: [
        ...(pl.incomeRows || []).map((r: any) => [r.name, 'Income', fmtInr(r.netBalance)]),
        ...(pl.directExpenseRows || []).map((r: any) => [r.name, 'Direct Cost / COGS', fmtInr(r.netBalance)]),
        ['GROSS PROFIT', 'Summary', fmtInr(pl.grossProfit || 0)],
        ...(pl.operatingExpenseRows || []).map((r: any) => [r.name, 'Operating Expense', fmtInr(r.netBalance)]),
      ],
      totalsRow: ['NET PROFIT / (LOSS)', '', fmtInr(pl.netProfit || 0)],
    },
    {
      title: '9. Balance Sheet',
      pageBreakBefore: true,
      headers: ['Code', 'Account', 'Classification', 'Balance'],
      rows: [
        ...(bs.assetRows || []).map((r: any) => [r.code, r.name, 'ASSET', fmtInr(r.netBalance)]),
        ...(bs.liabilityRows || []).map((r: any) => [r.code, r.name, 'LIABILITY', fmtInr(r.netBalance)]),
        ...(bs.equityRows || []).map((r: any) => [r.code, r.name, 'EQUITY', fmtInr(r.netBalance)]),
        ['—', 'Current Period Net Profit / (Loss)', 'EQUITY', fmtInr(bs.currentPeriodProfit || 0)],
      ],
      totalsRow: ['Assets vs Liabilities + Equity', bs.isBalanced ? 'BALANCED' : 'CHECK', `Assets: ${fmtInr(bs.totalAssets || 0)}`, `L+E: ${fmtInr(bs.totalLiabilitiesAndEquity || 0)}`],
    },
    {
      title: '10–12. Cash, Bank & Outstanding Summary',
      headers: ['Metric', 'Closing Balance'],
      rows: [
        ['Cash in Hand (1000)', fmtInr(s.s11_bankAndCash?.cashClosing || 0)],
        ['Bank Account (1010)', fmtInr(s.s11_bankAndCash?.bankClosing || 0)],
        ['Accounts Receivable — Customer Outstanding', fmtInr(s.s12_outstandingPayments?.receivables || 0)],
        ['Accounts Payable — Supplier Payables', fmtInr(s.s12_outstandingPayments?.payables || 0)],
      ],
    },
    {
      title: '13. Stock Valuation Report (Centralized Shop Inventory)',
      pageBreakBefore: true,
      headers: ['SKU', 'Item Name', 'Category', 'Qty', 'Unit Cost', 'Total Value'],
      rows: (stock.rows || []).map((r: any) => [r.sku, r.name, r.category, `${r.qty} ${r.unit}`, fmtInr(r.unitCost), fmtInr(r.totalValue)]),
      totalsRow: ['Total Stock Valuation', `${stock.skuCount || 0} SKUs`, '', '', '', fmtInr(stock.totalValue || 0)],
    },
    {
      title: '14. Fixed Assets & Depreciation Schedule',
      headers: ['Asset', 'Category', 'Purchase Date', 'Cost', 'Method / Rate', 'Acc. Dep.', 'Net Book Value'],
      rows: (fa.rows || []).map((r: any) => [r.name, r.category, r.purchaseDate, fmtInr(r.cost), `${r.method} ${r.rate}%`, fmtInr(r.accumulatedDep), fmtInr(r.netBookValue)]),
      totalsRow: ['Total Fixed Assets', `${fa.count || 0} assets`, '', fmtInr(fa.totalCost || 0), '', fmtInr(fa.totalAccumulatedDep || 0), fmtInr(fa.totalNetBookValue || 0)],
    },
    {
      title: '15. Tax Audit Supporting Schedule & Discrepancy Check',
      headers: ['Severity', 'Category', 'Reference', 'Audit Finding'],
      rows:
        (audit.discrepancies || []).length === 0
          ? [['OK', 'CLEAN', '—', 'No discrepancies detected in selected financial period.']]
          : (audit.discrepancies || []).map((d: any) => [d.severity, d.category, d.ref, d.message]),
    },
  ];

  const html = buildAccountingDocumentHtml({
    reportTitle: 'Complete Annual / Period Tax Filing Package (15 Schedules)',
    financialYear: pkg.financialYear,
    periodLabel: `${pkg.periodFrom} to ${pkg.periodTo}`,
    business: pkg.business || {},
    notice: pkg.portalNotice,
    sections,
  });
  openPrintOrPdfWindow(html);
}
