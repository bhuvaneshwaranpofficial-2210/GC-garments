import { DRESS_CONVERSION_RULES } from '../../data/dressConversionRules';
import {
  MAIN_BODY_MEASUREMENTS,
  TOP_TYPE_REFERENCES,
  SLEEVE_CATEGORY_REFERENCES,
  resolveSavedMeasurementValue,
} from '../../data/longDressMeasurements';

const ALL_MEASUREMENT_DEFS = [...MAIN_BODY_MEASUREMENTS, ...TOP_TYPE_REFERENCES];

export function printDedicatedDressSheet(
  order: any,
  subOrderNo: string,
  dressLabel: string,
  quantity: number,
  resolvedValues?: Record<string, string>
): void {
  const rule =
    DRESS_CONVERSION_RULES.find((r) =>
      r.matchesDressLabels.some(
        (t) =>
          dressLabel.toLowerCase().includes(t.toLowerCase()) ||
          t.toLowerCase().includes(dressLabel.toLowerCase())
      )
    ) || DRESS_CONVERSION_RULES[0];

  const m = order?.measurements || {};
  const conv = (order?.conversionRecords && order.conversionRecords[dressLabel]) || {};
  const customerName =
    order?.customerName || order?.customer?.customerName || order?.customer?.name || 'Walk-in';
  const rNo =
    order?.customerId || order?.customer?.customerId || order?.customer?.rNo || 'N/A';
  const parentBill = order?.customer?.billNumber || order?.id || '';
  const dueDate =
    order?.dueDate || order?.customer?.dueDate || order?.deliveryDate || 'N/A';
  const mobile =
    order?.customer?.mobileNumbers?.[0] || order?.customer?.mobile || '';
  const unit = m?.unit === 'cm' ? 'cm' : 'in';
  const isBlouse = dressLabel.toLowerCase().includes('blouse');
  const customerNameColor = isBlouse ? '#DC2626' : '#1D4ED8';

  const getActual = (def: any, code: string) => {
    if (resolvedValues && def?.key && resolvedValues[def.key]) return resolvedValues[def.key];
    if (def?.orderField && m[def.orderField]) return String(m[def.orderField]);
    if (def?.key) {
      const v = resolveSavedMeasurementValue(m?.extraMeasurements || m, def.key, def.legacyKeys);
      if (v) return v;
    }
    return resolveSavedMeasurementValue(m, code) || m[code] || '';
  };

  const rowsHtml = (rule?.codes || [])
    .map((code: string) => {
      const def = ALL_MEASUREMENT_DEFS.find((d) => d.code === code);
      const label = def ? def.label : `Code ${code}`;
      const rawActual = getActual(def, code);
      const actualDisplay = rawActual ? `${rawActual} ${unit}` : '';
      const convertedVal = conv[code] ?? conv[label] ?? '';
      return `
        <tr>
          <td style="border:1px solid #302936;padding:8px 12px;font-weight:700;color:#302936;">${code} · ${label}</td>
          <td style="border:1px solid #302936;padding:8px 12px;text-align:center;font-weight:800;color:#70416F;">${actualDisplay}</td>
          <td style="border:1px solid #302936;padding:8px 12px;text-align:center;font-weight:800;color:#302936;">${convertedVal}</td>
        </tr>
      `;
    })
    .join('');

  const sleeveRowsHtml = rule?.includeAllSleeves
    ? SLEEVE_CATEGORY_REFERENCES.map((sl) => {
        const rawActual = getActual(sl, sl.code);
        const actualDisplay = rawActual ? `${rawActual} ${unit}` : '';
        const convertedVal = conv[sl.code] ?? conv[sl.label] ?? '';
        return `
          <tr>
            <td style="border:1px solid #302936;padding:7px 12px;font-weight:700;color:#302936;">${sl.code} · ${sl.label}</td>
            <td style="border:1px solid #302936;padding:7px 12px;text-align:center;font-weight:800;color:#70416F;">${actualDisplay}</td>
            <td style="border:1px solid #302936;padding:7px 12px;text-align:center;font-weight:800;color:#302936;">${convertedVal}</td>
          </tr>
        `;
      }).join('')
    : '';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${subOrderNo} - ${dressLabel}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: 'DM Sans', Arial, sans-serif; color: #302936; margin: 0; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2.5px solid #70416F; padding-bottom: 10px; margin-bottom: 12px; }
    .title { font-size: 16pt; font-weight: 900; color: #70416F; letter-spacing: 0.3px; }
    .sub { font-size: 10.5pt; font-weight: 700; color: #302936; margin-top: 3px; }
    .meta { display: grid; grid-template-columns: 1.5fr 0.9fr 1.1fr 1.1fr; gap: 10px; background: #F5F1F7; border: 1px solid #E8DFEA; padding: 10px 14px; border-radius: 4px; font-size: 10pt; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 10pt; margin-bottom: 16px; }
    th { background: #70416F; color: #FFFFFF; border: 1px solid #302936; padding: 8px 12px; text-align: left; font-size: 9.5pt; text-transform: uppercase; letter-spacing: 0.4px; }
    .notes { border: 1.5px solid #302936; min-height: 75mm; padding: 10px 14px; font-size: 10pt; background: #FFFFFF; }
    .notes-title { font-weight: 800; color: #70416F; font-size: 9.5pt; margin-bottom: 8px; text-transform: uppercase; border-bottom: 1px solid #E8DFEA; padding-bottom: 4px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">GIRIRAJ CITY GARMENTS — DEPARTMENT JOB SHEET</div>
      <div class="sub">Sub-Order: #${subOrderNo} &nbsp;|&nbsp; Dress: ${dressLabel} (Qty: ${quantity})</div>
    </div>
    <div style="text-align:right;font-size:10pt;line-height:1.4;">
      <div><strong>Parent Bill:</strong> #${parentBill}</div>
      <div><strong>Due Date:</strong> ${dueDate}</div>
    </div>
  </div>

  <div class="meta">
    <div><strong>Customer:</strong> <span style="color:${customerNameColor};font-weight:900;">${customerName}</span></div>
    <div><strong>R.NO:</strong> ${rNo}</div>
    <div><strong>Mobile:</strong> ${mobile || 'N/A'}</div>
    <div><strong>Department:</strong> ${dressLabel}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:46%;">Part Name</th>
        <th style="width:27%;text-align:center;">Actual Measurement</th>
        <th style="width:27%;text-align:center;">Converted Measurement</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
      ${sleeveRowsHtml}
    </tbody>
  </table>

  <div class="notes">
    <div class="notes-title">Notes / Special Instructions</div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}
