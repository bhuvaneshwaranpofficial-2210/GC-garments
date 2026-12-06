import { formatDateDDMMYYYY } from '../../utils/dateFormat';

export function buildCustomerOrderDetailsHTML(order: any): string {
  const c = order?.customer || {};
  const customerName = order?.customerName || c.customerName || c.name || 'Walk-in';
  const rNo = order?.customerId || c.customerId || c.rNo || 'N/A';
  const oldRNo = c.oldRNo ? ` (Old R.No: ${c.oldRNo})` : '';
  const billNo = c.billNumber || order?.id || '';
  const orderDate = formatDateDDMMYYYY(order?.billing?.orderDate || c.date || (order?.createdAt ? String(order.createdAt).slice(0, 10) : new Date().toISOString().slice(0, 10)));
  const dueDate = formatDateDDMMYYYY(order?.billing?.dueDate || order?.dueDate || c.dueDate || order?.deliveryDate, 'Not set');

  const mobiles: string[] = Array.isArray(c.mobileNumbers)
    ? c.mobileNumbers.filter(Boolean)
    : [
        c.primaryPhone,
        c.secondaryPhone,
        ...(Array.isArray(c.additionalPhones) ? c.additionalPhones : []),
        c.mobile,
      ]
        .map((m) => String(m || '').trim())
        .filter(Boolean);

  const addr = c.address || {};
  const addressParts = [
    c.doorNo || addr.doorFlatNo || addr.houseNo,
    c.street || addr.street,
    c.areaLocation || addr.area || addr.areaLocation,
    addr.landmark,
    c.city || addr.city,
    c.district || addr.district,
    c.state || addr.state,
    c.pinCode || addr.pinCode,
    addr.country,
  ].filter(Boolean);
  const fullAddress =
    c.fullAddress || (typeof c.address === 'string' ? c.address : addressParts.join(', ')) || 'Not provided';

  const selectedGarments = (order?.garmentQuantities || []).filter((g: any) => Number(g.quantity) > 0);
  const bottomWears = (order?.bottomWearRecords || []).filter((b: any) => Number(b.quantity) > 0);
  const customerNotes = order?.notes || order?.measurements?.notes || c.notes || '';

  const garmentRows = selectedGarments
    .map(
      (g: any, idx: number) => `
      <tr>
        <td style="border:1px solid #0F172A;padding:7px 10px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #0F172A;padding:7px 10px;font-weight:700;">${g.label}</td>
        <td style="border:1px solid #0F172A;padding:7px 10px;">${g.category || 'Dress'}</td>
        <td style="border:1px solid #0F172A;padding:7px 10px;text-align:center;font-weight:800;">${g.quantity}</td>
      </tr>`
    )
    .join('');

  const bottomRows = bottomWears
    .map((b: any, idx: number) => {
      const bwColors =
        Array.isArray(b.identificationColors) && b.identificationColors.length > 0
          ? b.identificationColors
          : [b.identificationColor || '#64748B'];
      const dots = bwColors
        .map(
          (hex: string) =>
            `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${hex};border:1px solid #0F172A;margin-right:4px;vertical-align:middle;"></span>`
        )
        .join('');
      return `
      <tr>
        <td style="border:1px solid #0F172A;padding:7px 10px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #0F172A;padding:7px 10px;font-weight:700;">
          ${dots}
          ${b.type}
        </td>
        <td style="border:1px solid #0F172A;padding:7px 10px;">Bottom Wear</td>
        <td style="border:1px solid #0F172A;padding:7px 10px;text-align:center;font-weight:800;">${b.quantity}</td>
      </tr>`;
    })
    .join('');

  return `
    <div class="doc-section">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2.5px solid #1E293B;padding-bottom:10px;margin-bottom:14px;">
        <div>
          <div style="font-size:17pt;font-weight:900;color:#1E293B;">GIRIRAJ CITY GARMENTS</div>
          <div style="font-size:10.5pt;font-weight:700;color:#0F172A;">PRINTOUT 1 — CUSTOMER &amp; ORDER DETAILS</div>
        </div>
        <div style="text-align:right;font-size:10pt;line-height:1.45;">
          <div><strong>Order / Bill No:</strong> #${billNo}</div>
          <div><strong>Order Date:</strong> ${orderDate} &nbsp;|&nbsp; <strong>Due Date:</strong> ${dueDate}</div>
        </div>
      </div>

      <div style="background:#F8FAFC;border:1px solid #E2E8F0;padding:12px 14px;border-radius:4px;margin-bottom:16px;font-size:10pt;line-height:1.6;">
        <div style="font-size:9.5pt;font-weight:800;color:#1E293B;text-transform:uppercase;margin-bottom:6px;border-bottom:1px solid #E2E8F0;padding-bottom:4px;">Customer Information</div>
        <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:6px 16px;">
          <div><strong>Customer Name:</strong> ${customerName}</div>
          <div><strong>Customer ID / R.NO:</strong> ${rNo}${oldRNo}</div>
          <div><strong>Mobile Numbers:</strong> ${mobiles.length ? mobiles.join(', ') : 'N/A'}</div>
          <div><strong>Order Source:</strong> ${order?.orderSource || 'OFFLINE'}</div>
        </div>
        <div style="margin-top:6px;"><strong>Complete Address:</strong> ${fullAddress}</div>
      </div>

      <div style="font-size:9.5pt;font-weight:800;color:#1E293B;text-transform:uppercase;margin-bottom:6px;">Ordered Garments &amp; Bottom Wear</div>
      <table style="width:100%;border-collapse:collapse;font-size:10pt;margin-bottom:16px;">
        <thead>
          <tr style="background:#1E293B;color:#FFFFFF;">
            <th style="border:1px solid #0F172A;padding:7px 10px;width:50px;text-align:center;">#</th>
            <th style="border:1px solid #0F172A;padding:7px 10px;text-align:left;">Garment / Bottom Wear Type</th>
            <th style="border:1px solid #0F172A;padding:7px 10px;text-align:left;width:140px;">Category</th>
            <th style="border:1px solid #0F172A;padding:7px 10px;text-align:center;width:80px;">Qty</th>
          </tr>
        </thead>
        <tbody>
          ${garmentRows || ''}
          ${bottomRows || ''}
          ${!garmentRows && !bottomRows ? '<tr><td colspan="4" style="border:1px solid #0F172A;padding:10px;text-align:center;color:#475569;">No garments selected</td></tr>' : ''}
        </tbody>
      </table>

      <div style="border:1.5px solid #0F172A;padding:10px 14px;min-height:38mm;font-size:10pt;">
        <div style="font-size:9.5pt;font-weight:800;color:#1E293B;text-transform:uppercase;margin-bottom:6px;border-bottom:1px solid #E2E8F0;padding-bottom:4px;">Customer Notes &amp; Requirements</div>
        <div>${customerNotes || ''}</div>
      </div>
    </div>
  `;
}

import { buildBookingFormHTML, printCustomerBookingForm } from '../CustomerBookingFormPrint';

export function printCustomerAndOrderDetails(order: any): void {
  printCustomerBookingForm(order);
}

export { buildBookingFormHTML };
