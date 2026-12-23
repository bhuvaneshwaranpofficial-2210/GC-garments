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

const CATEGORY_LABEL: Record<string, string> = {
  GARMENT: 'Garment',
  DESIGN: 'Blouse Design',
  MATERIAL: 'Shop Lining / Material',
  EMBROIDERY: 'Embroidery Work',
  EXTRA: 'Extra Work',
};

export function printShopBill(data: ShopBillPrintPayload): void {
  const validItems = (data.items || []).filter((it) => Number(it.qty || 0) > 0 || Number(it.unitPrice || 0) > 0);
  const subtotal = validItems.reduce((s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0), 0);
  const discount = Math.max(0, Number(data.discount || 0));
  const finalTotal = Math.max(0, subtotal - discount);
  const advancePaid = Math.max(0, Number(data.advancePaid || 0));
  const deliveryPaid = Math.max(0, Number(data.deliveryPaid || 0));
  const totalPaid = advancePaid + deliveryPaid;
  const balanceDue = Math.max(0, finalTotal - totalPaid);

  const isEstimate = data.mode === 'ESTIMATE';
  const titleBadge = isEstimate ? 'ROUGH ESTIMATE BILL (ORDER INTAKE)' : 'FINAL DELIVERY BILL';

  const rowsHtml =
    validItems.length > 0
      ? validItems
          .map((it, idx) => {
            const lineTotal = Number(it.qty || 0) * Number(it.unitPrice || 0);
            return `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td>
                <strong>${esc(it.label)}</strong>
                <span style="font-size:7.5pt;color:#666;margin-left:5px;">(${esc(CATEGORY_LABEL[it.category] || 'Work')})</span>
              </td>
              <td style="text-align:center;font-weight:800;">${Number(it.qty || 0)}</td>
              <td style="text-align:right;">${money(it.unitPrice)}</td>
              <td style="text-align:right;font-weight:900;">${money(lineTotal)}</td>
            </tr>`;
          })
          .join('')
      : `<tr><td colspan="5" style="text-align:center;color:#666;padding:12px;">No billable items added yet</td></tr>`;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${isEstimate ? 'Rough Estimate' : 'Final Bill'} #${esc(data.billNumber)}</title>
  <style>
    @page { size: A5 portrait; margin: 7mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; font-size: 9.5pt; }
    .bill { width: 100%; border: 1.5px solid #111; padding: 4mm; }
    .hdr { text-align: center; border-bottom: 1.5px solid #111; padding-bottom: 2.5mm; margin-bottom: 3mm; }
    .shop { font-size: 14pt; font-weight: 900; letter-spacing: 0.6px; }
    .sub { font-size: 8pt; color: #444; margin-top: 1mm; }
    .badge { display: inline-block; margin-top: 2mm; padding: 1mm 3mm; font-size: 8.5pt; font-weight: 900; border: 1.2px solid #111; background: ${isEstimate ? '#fef3c7' : '#dcfce7'}; color: #111; }
    table.meta { width: 100%; border-collapse: collapse; margin-bottom: 3mm; font-size: 8.8pt; }
    table.meta td { padding: 1mm 1.5mm; border: 1px solid #cbd5e1; }
    table.items { width: 100%; border-collapse: collapse; margin-bottom: 3mm; font-size: 9pt; }
    table.items th { background: #111; color: #fff; padding: 1.5mm 2mm; font-size: 8pt; text-transform: uppercase; border: 1px solid #111; }
    table.items td { padding: 1.5mm 2mm; border: 1px solid #333; }
    .totals { width: 100%; border-collapse: collapse; margin-top: 2mm; font-size: 9.5pt; }
    .totals td { padding: 1.2mm 2mm; border: 1px solid #333; }
    .totals .grand td { background: #f8fafc; font-size: 11pt; font-weight: 900; }
    .totals .bal td { background: ${balanceDue > 0 ? '#fef2f2' : '#ecfdf5'}; color: ${balanceDue > 0 ? '#991b1b' : '#065f46'}; font-size: 11pt; font-weight: 900; }
    .disclaimer { margin-top: 3.5mm; padding: 2.5mm 3mm; border: 1.5px dashed #b45309; background: #fffbeb; font-size: 8.2pt; line-height: 1.4; color: #78350f; font-weight: 700; }
    .footer { margin-top: 4mm; display: flex; justify-content: space-between; font-size: 8pt; color: #555; }
  </style>
</head>
<body>
  <div class="bill">
    <div class="hdr">
      <div class="shop">GIRIRAJ CITY GARMENTS</div>
      <div class="sub">Ladies Tailoring &amp; Boutique — ${data.section === 'CHUDIDAR' ? 'Chudidar / Kurthi' : 'Blouse / Saree'} Section</div>
      <div class="badge">${titleBadge}</div>
    </div>

    <table class="meta">
      <tr>
        <td><strong>Order / Bill No:</strong> #${esc(data.billNumber)}</td>
        <td><strong>Date:</strong> ${esc(data.orderDate)}</td>
      </tr>
      <tr>
        <td><strong>Customer:</strong> ${esc(data.customerName)}</td>
        <td><strong>R.NO:</strong> ${esc(data.rNo || '—')}${data.oldRNo ? ` (Old: ${esc(data.oldRNo)})` : ''}</td>
      </tr>
      <tr>
        <td><strong>Mobile:</strong> ${esc(data.phone || '—')}</td>
        <td><strong>Due Date:</strong> ${esc(data.dueDate || '—')}</td>
      </tr>
    </table>

    <table class="items">
      <thead>
        <tr>
          <th style="width:9%;">#</th>
          <th style="text-align:left;">Particulars / Work</th>
          <th style="width:12%;">Qty</th>
          <th style="width:19%;text-align:right;">Rate</th>
          <th style="width:22%;text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <table class="totals">
      <tr>
        <td style="width:65%;font-weight:700;">Subtotal</td>
        <td style="text-align:right;font-weight:800;">${money(subtotal)}</td>
      </tr>
      ${
        discount > 0
          ? `<tr>
              <td style="font-weight:700;">Discount</td>
              <td style="text-align:right;font-weight:800;color:#b91c1c;">- ${money(discount)}</td>
            </tr>`
          : ''
      }
      <tr class="grand">
        <td>${isEstimate ? 'Rough Estimated Total' : 'Final Bill Total'}</td>
        <td style="text-align:right;">${money(finalTotal)}</td>
      </tr>
      <tr>
        <td style="font-weight:700;">Advance Paid (${esc(data.paymentMode || 'CASH')})</td>
        <td style="text-align:right;font-weight:800;color:#047857;">${money(advancePaid)}</td>
      </tr>
      ${
        !isEstimate && deliveryPaid > 0
          ? `<tr>
              <td style="font-weight:700;">Paid at Delivery</td>
              <td style="text-align:right;font-weight:800;color:#047857;">${money(deliveryPaid)}</td>
            </tr>`
          : ''
      }
      <tr class="bal">
        <td>${isEstimate ? 'Estimated Balance Payable at Delivery' : 'Remaining Balance Due'}</td>
        <td style="text-align:right;">${money(balanceDue)}</td>
      </tr>
    </table>

    ${
      isEstimate
        ? `<div class="disclaimer">
            NOTE (ROUGH ESTIMATE): This is only a rough calculation taken at Order Intake. The final bill amount may change depending on the actual blouse designs, embroidery work, shop lining materials, and additional tailoring work done. Any difference / extra charges will be adjusted and payable at the time of delivery.<br/>
            குறிப்பு: இது தோராயமான கணக்கீடு மட்டுமே. பிளவுஸ் டிசைன், எம்பிராய்டரி, ஷாப் லைனிங் மற்றும் கூடுதல் வேலைப்பாடுகளுக்கு ஏற்ப இறுதி பில் தொகை டெலிவரியின் போது மாறுபடும்.
          </div>`
        : ''
    }

    ${data.notes ? `<div style="margin-top:2.5mm;font-size:8.2pt;color:#333;"><strong>Billing Note:</strong> ${esc(data.notes)}</div>` : ''}

    <div class="footer">
      <span>Thank you for choosing Giriraj City Garments</span>
      <span>Authorized Signature</span>
    </div>
  </div>
</body>
</html>`;

  printHtmlDocument(html);
}
