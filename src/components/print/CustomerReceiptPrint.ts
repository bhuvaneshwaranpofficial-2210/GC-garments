export function printCustomerReceipt(order: any): void {
  const customerName =
    order?.customerName || order?.customer?.customerName || order?.customer?.name || 'Walk-in';
  const rNo =
    order?.customerId || order?.customer?.customerId || order?.customer?.rNo || 'N/A';
  const billNo = order?.customer?.billNumber || order?.id || '';
  const dueDate =
    order?.dueDate || order?.customer?.dueDate || order?.deliveryDate || 'N/A';

  const garments = (order?.garmentQuantities || []).filter((g: any) => g.quantity > 0);
  const bottomWears = (order?.bottomWearRecords || []).filter((b: any) => b.quantity > 0);

  const grandTotal = Number(order?.billing?.grandTotal || 0);
  const amountPaid = Number(order?.billing?.amountPaid || 0);
  const balance = Math.max(0, grandTotal - amountPaid);

  const garmentRows = garments
    .map(
      (g: any) => `
      <tr>
        <td style="border:1px solid #CBD5E1;padding:6px 10px;font-weight:600;">${g.label}</td>
        <td style="border:1px solid #CBD5E1;padding:6px 10px;text-align:center;font-weight:700;">${g.quantity}</td>
      </tr>`
    )
    .join('');

  const bottomRows = bottomWears
    .map((b: any) => {
      const bwColors =
        Array.isArray(b.identificationColors) && b.identificationColors.length > 0
          ? b.identificationColors
          : [b.identificationColor || '#64748B'];
      const dots = bwColors
        .map(
          (hex: string) =>
            `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${hex};border:1px solid #333;margin-right:4px;vertical-align:middle;"></span>`
        )
        .join('');
      return `
      <tr>
        <td style="border:1px solid #CBD5E1;padding:6px 10px;font-weight:600;">
          ${dots}
          ${b.type} (Bottom Wear)
        </td>
        <td style="border:1px solid #CBD5E1;padding:6px 10px;text-align:center;font-weight:700;">${b.quantity}</td>
      </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt #${billNo}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    body { font-family: Arial, sans-serif; color: #111; margin: 0; }
    .header { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid #233B5D; padding-bottom:10px; margin-bottom:14px; }
    .brand { font-size:18pt; font-weight:900; color:#233B5D; }
    .sub { font-size:10pt; color:#147D75; font-weight:700; }
    .meta { display:grid; grid-template-columns:repeat(2,1fr); gap:8px; background:#F8FAFC; border:1px solid #CBD5E1; padding:10px 12px; border-radius:6px; font-size:10pt; margin-bottom:14px; }
    table { width:100%; border-collapse:collapse; font-size:10pt; margin-bottom:16px; }
    th { background:#233B5D; color:#FFF; border:1px solid #233B5D; padding:7px 10px; text-align:left; }
    .totals { width:280px; margin-left:auto; border:1.5px solid #233B5D; border-radius:6px; padding:10px 14px; font-size:10.5pt; }
    .row { display:flex; justify-content:space-between; margin-bottom:6px; }
    .balance { border-top:1.5px solid #CBD5E1; padding-top:6px; font-weight:900; font-size:12pt; color:#7B1113; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">GIRIRAJ CITY GARMENTS</div>
      <div class="sub">CUSTOMER ORDER &amp; PAYMENT RECEIPT</div>
    </div>
    <div style="text-align:right;font-size:10pt;">
      <div><strong>Bill No:</strong> #${billNo}</div>
      <div><strong>Due Date:</strong> ${dueDate}</div>
    </div>
  </div>

  <div class="meta">
    <div><strong>Customer Name:</strong> ${customerName}</div>
    <div><strong>R.NO:</strong> ${rNo}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Garment / Item</th>
        <th style="width:90px;text-align:center;">Qty</th>
      </tr>
    </thead>
    <tbody>
      ${garmentRows || ''}
      ${bottomRows || ''}
    </tbody>
  </table>

  <div class="totals">
    <div class="row"><span>Grand Total:</span><strong>₹${grandTotal.toFixed(2)}</strong></div>
    <div class="row"><span>Paid / Advance:</span><strong style="color:#15803D;">₹${amountPaid.toFixed(2)}</strong></div>
    <div class="row balance"><span>Balance Due:</span><span>₹${balance.toFixed(2)}</span></div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=850,height=700');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}
