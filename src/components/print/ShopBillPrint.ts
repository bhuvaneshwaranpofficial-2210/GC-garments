import { printHtmlDocument } from '../../utils/printHtmlDocument';
import type { ShopBillingLineItem } from '../../services/shopApi';

export interface ShopBillPrintPayload {
  billNumber: string;
  rNo: string;
  oldRNo?: string;
  customerName: string;
  phone: string;
  orderDate: string;
  dueDate?: string;
  section: 'BLOUSE' | 'CHUDIDAR';
  mode: 'ESTIMATE' | 'FINAL';
  items: ShopBillingLineItem[];
  roughEstimateTotal?: number;
  discount: number;
  advancePaid: number;
  deliveryPaid: number;
  paymentMode: string;
  notes?: string;
}

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const money = (n: number): string =>
  `₹${Math.round(Number(n || 0)).toLocaleString('en-IN')}`;

const CATEGORY_SHORT: Record<string, string> = {
  GARMENT: 'Garment',
  DESIGN: 'Design',
  MATERIAL: 'Lining/Mat',
  EMBROIDERY: 'Embroidery',
  EXTRA: 'Extra',
};

export function printShopBill(data: ShopBillPrintPayload): void {
  const validItems = (data.items || []).filter(
    (it) => Number(it.qty || 0) > 0 || Number(it.unitPrice || 0) > 0
  );
  const subtotal = validItems.reduce(
    (s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0),
    0
  );
  const discount = Math.max(0, Number(data.discount || 0));
  const finalTotal = Math.max(0, subtotal - discount);
  const advancePaid = Math.max(0, Number(data.advancePaid || 0));
  const deliveryPaid = Math.max(0, Number(data.deliveryPaid || 0));
  const totalPaid = advancePaid + deliveryPaid;
  const balanceDue = Math.max(0, finalTotal - totalPaid);

  const isEstimate = data.mode === 'ESTIMATE';
  const titleBadge = isEstimate ? 'ROUGH ESTIMATE BILL' : 'FINAL DELIVERY BILL';

  // Dynamic density scaling so up to 10+ products fit cleanly in each horizontal half without ever hiding/clipping text
  const count = validItems.length;
  const rowFont = count <= 5 ? '8.6pt' : count <= 8 ? '8pt' : count <= 10 ? '7.5pt' : '7pt';
  const rowPad = count <= 5 ? '1.35mm 1.8mm' : count <= 8 ? '1.05mm 1.5mm' : count <= 10 ? '0.8mm 1.3mm' : '0.6mm 1.1mm';
  const thFont = count <= 8 ? '7.6pt' : '7.1pt';

  const rowsHtml =
    validItems.length > 0
      ? validItems
          .map((it, idx) => {
            const qtyVal = Number(it.qty || 0);
            const unitSuffix = it.unit === 'mtr' ? ' mtr' : '';
            const rateSuffix = it.unit === 'mtr' ? '/m' : '';
            const lineTotal = Math.round(qtyVal * Number(it.unitPrice || 0) * 100) / 100;
            const tag = CATEGORY_SHORT[it.category] || 'Work';
            return `
            <tr>
              <td style="text-align:center;font-weight:700;">${idx + 1}</td>
              <td style="word-break:break-word;">
                <strong>${esc(it.label)}</strong>
                <span style="font-size:6.8pt;color:#555;margin-left:3px;">(${esc(tag)})</span>
              </td>
              <td style="text-align:center;font-weight:800;white-space:nowrap;">${qtyVal}${unitSuffix}</td>
              <td style="text-align:right;white-space:nowrap;">${money(it.unitPrice)}${rateSuffix}</td>
              <td style="text-align:right;font-weight:900;white-space:nowrap;">${money(lineTotal)}</td>
            </tr>`;
          })
          .join('')
      : `<tr><td colspan="5" style="text-align:center;color:#666;padding:6mm;">No billable items added yet</td></tr>`;

  const renderCopy = (copyLabel: 'CUSTOMER COPY' | 'SHOP COPY', copyBg: string) => `
    <div class="bill-half">
      <div class="hdr">
        <div class="hdr-left">
          <div class="shop">GIRIRAJ CITY GARMENTS</div>
          <div class="sub">Ladies Tailoring &amp; Boutique — ${data.section === 'CHUDIDAR' ? 'Chudidar / Kurthi' : 'Blouse / Saree'} Section</div>
        </div>
        <div class="hdr-right">
          <span class="copy-pill" style="background:${copyBg};">${copyLabel}</span>
          <span class="mode-pill">${titleBadge}</span>
        </div>
      </div>

      <table class="meta">
        <tr>
          <td style="width:23%;"><strong>Bill No:</strong> #${esc(data.billNumber)}</td>
          <td style="width:33%;"><strong>Customer:</strong> ${esc(data.customerName)}</td>
          <td style="width:22%;"><strong>R.NO:</strong> ${esc(data.rNo || '—')}${data.oldRNo ? ` (${esc(data.oldRNo)})` : ''}</td>
          <td style="width:22%;"><strong>Date:</strong> ${esc(data.orderDate)}</td>
        </tr>
        <tr>
          <td><strong>Mobile:</strong> ${esc(data.phone || '—')}</td>
          <td><strong>Due Date:</strong> ${esc(data.dueDate || '—')}</td>
          <td><strong>Pay Mode:</strong> ${esc(data.paymentMode || 'CASH')}</td>
          <td><strong>Items:</strong> ${validItems.length} (${validItems.reduce((s, i) => s + Number(i.qty || 0), 0)} pcs)</td>
        </tr>
      </table>

      <div class="body-split">
        <div class="left-items">
          <table class="items">
            <thead>
              <tr>
                <th style="width:7%;">#</th>
                <th style="text-align:left;">Particulars / Work</th>
                <th style="width:11%;">Qty</th>
                <th style="width:19%;text-align:right;">Rate</th>
                <th style="width:22%;text-align:right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>

        <div class="right-summary">
          <table class="totals">
            <tr>
              <td class="t-lbl">Subtotal</td>
              <td class="t-val">${money(subtotal)}</td>
            </tr>
            ${
              discount > 0
                ? `<tr>
                    <td class="t-lbl">Discount</td>
                    <td class="t-val" style="color:#b91c1c;">- ${money(discount)}</td>
                  </tr>`
                : ''
            }
            <tr class="grand">
              <td>${isEstimate ? 'Rough Total' : 'Final Total'}</td>
              <td style="text-align:right;">${money(finalTotal)}</td>
            </tr>
            <tr>
              <td class="t-lbl">Advance Paid</td>
              <td class="t-val" style="color:#047857;">${money(advancePaid)}</td>
            </tr>
            ${
              !isEstimate && deliveryPaid > 0
                ? `<tr>
                    <td class="t-lbl">Delivery Paid</td>
                    <td class="t-val" style="color:#047857;">${money(deliveryPaid)}</td>
                  </tr>`
                : ''
            }
            <tr class="bal">
              <td>${isEstimate ? 'Est. Balance' : 'Balance Due'}</td>
              <td style="text-align:right;">${money(balanceDue)}</td>
            </tr>
          </table>

          ${
            isEstimate
              ? `<div class="disclaimer">
                  <strong>Rough Estimate:</strong> Final bill may change based on actual blouse designs, embroidery, shop lining &amp; extra work; difference payable at delivery.<br/>
                  குறிப்பு: இது தோராயமான கணக்கீடு மட்டுமே; வேலைப்பாடுகளுக்கு ஏற்ப இறுதி தொகை டெலிவரியில் மாறுபடும்.
                </div>`
              : ''
          }

          ${
            data.notes
              ? `<div class="note-box"><strong>Note:</strong> ${esc(data.notes)}</div>`
              : ''
          }

          <div class="sig-row">
            <span>Customer Sign</span>
            <span>Authorized Sign</span>
          </div>
        </div>
      </div>
    </div>
  `;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${isEstimate ? 'Rough Estimate' : 'Final Bill'} #${esc(data.billNumber)} (Customer + Shop Copy)</title>
  <style>
    @page { size: A4 portrait; margin: 5mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; }
    .a4-sheet {
      width: 200mm;
      min-height: 287mm;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 2.5mm;
    }
    .bill-half {
      width: 100%;
      min-height: 138mm;
      border: 1.5px solid #111;
      border-radius: 2mm;
      padding: 2.8mm 3.2mm;
      display: flex;
      flex-direction: column;
      gap: 2mm;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .cut-line {
      width: 100%;
      border-top: 1.4px dashed #555;
      text-align: center;
      font-size: 7.2pt;
      font-weight: 800;
      color: #555;
      letter-spacing: 0.6px;
      line-height: 1;
      padding-top: 1mm;
    }
    .hdr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1.4px solid #111;
      padding-bottom: 1.6mm;
      gap: 3mm;
    }
    .shop { font-size: 12.5pt; font-weight: 900; letter-spacing: 0.5px; line-height: 1.1; }
    .sub { font-size: 7.4pt; color: #444; font-weight: 600; margin-top: 0.4mm; }
    .hdr-right { display: flex; align-items: center; gap: 1.8mm; flex-shrink: 0; }
    .copy-pill {
      display: inline-block;
      padding: 1mm 2.4mm;
      font-size: 7.6pt;
      font-weight: 900;
      border: 1.2px solid #111;
      border-radius: 1.2mm;
      color: #111;
      letter-spacing: 0.4px;
    }
    .mode-pill {
      display: inline-block;
      padding: 1mm 2.4mm;
      font-size: 7.4pt;
      font-weight: 900;
      border: 1.2px solid #111;
      border-radius: 1.2mm;
      background: ${isEstimate ? '#fef3c7' : '#dcfce7'};
      color: #111;
    }
    table.meta { width: 100%; border-collapse: collapse; font-size: 8pt; }
    table.meta td { padding: 0.9mm 1.6mm; border: 1px solid #cbd5e1; }
    .body-split {
      display: flex;
      align-items: stretch;
      gap: 2.5mm;
      flex: 1;
    }
    .left-items {
      flex: 1.9;
      min-width: 0;
    }
    .right-summary {
      flex: 1;
      min-width: 60mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 1.6mm;
    }
    table.items { width: 100%; border-collapse: collapse; font-size: ${rowFont}; }
    table.items th {
      background: #111;
      color: #fff;
      padding: 1.1mm 1.5mm;
      font-size: ${thFont};
      text-transform: uppercase;
      border: 1px solid #111;
    }
    table.items td {
      padding: ${rowPad};
      border: 1px solid #333;
      line-height: 1.2;
    }
    table.totals { width: 100%; border-collapse: collapse; font-size: 8.3pt; }
    table.totals td { padding: 1mm 1.6mm; border: 1px solid #333; }
    .t-lbl { font-weight: 700; }
    .t-val { text-align: right; font-weight: 800; white-space: nowrap; }
    .totals .grand td { background: #f1f5f9; font-size: 9.5pt; font-weight: 900; }
    .totals .bal td {
      background: ${balanceDue > 0 ? '#fef2f2' : '#ecfdf5'};
      color: ${balanceDue > 0 ? '#991b1b' : '#065f46'};
      font-size: 9.8pt;
      font-weight: 900;
    }
    .disclaimer {
      padding: 1.5mm 2mm;
      border: 1.2px dashed #b45309;
      background: #fffbeb;
      font-size: 6.7pt;
      line-height: 1.3;
      color: #78350f;
      font-weight: 700;
    }
    .note-box {
      padding: 1.2mm 1.8mm;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      font-size: 7.3pt;
      line-height: 1.25;
      color: #222;
      word-break: break-word;
    }
    .sig-row {
      margin-top: auto;
      padding-top: 3.5mm;
      display: flex;
      justify-content: space-between;
      font-size: 7.4pt;
      font-weight: 700;
      color: #444;
    }
    .sig-row span {
      border-top: 1px solid #666;
      padding-top: 0.6mm;
      min-width: 24mm;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="a4-sheet">
    ${renderCopy('CUSTOMER COPY', '#e0f2fe')}
    <div class="cut-line">✂ ───────── CUT HERE (CUSTOMER COPY ABOVE · SHOP COPY BELOW) ───────── ✂</div>
    ${renderCopy('SHOP COPY', '#f3e8ff')}
  </div>
</body>
</html>`;

  printHtmlDocument(html);
}
