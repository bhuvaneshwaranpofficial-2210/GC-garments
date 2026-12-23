import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { printHtmlDocument } from '../../utils/printHtmlDocument';
import {
  resolveSavedMeasurementValue,
} from '../../data/longDressMeasurements';
import { buildDynamicMeasurementPlan } from '../../data/dynamicMeasurementEngine';

export const CONVERSION_WORKSHEET_BOX_KEYS = [
  // Top row (left 3 boxes: box 1, box 2, FC box; right top box)
  'fc_box1',
  'fc_box2',
  'fc_box3',
  'bh_top_box',
  // Second row (left 3 boxes: box 1, box 2, FH box; right BH box)
  'fh_box1',
  'fh_box2',
  'fh_box3',
  'bh_box',
  // Vertical 5 boxes below FH row & 4 horizontal boxes below BH
  'mid_box1',
  'mid_box2',
  'mid_box3',
  'mid_box4',
  'mid_box5',
  'bh_sub1',
  'bh_sub2',
  'bh_sub3',
  'bh_sub4',
  'right_note_box',
  'neck_entry_box',
  // Middle rounded working boxes (AH box & left/right rounded boxes)
  'ah_work_box',
  'ah_entry_box',
  'left_work_box',
  'right_work_box',
  // Bottom main converted numeric/decimal boxes
  'main_fc',
  'main_fh',
  'main_sh',
  'main_ah',
  'main_bh',
  // Bottom 5 sleeve boxes
  'main_s1',
  'main_s2',
  'main_s3',
  'main_s4',
  'main_s5',
] as const;

export type ConversionWorksheetKey = (typeof CONVERSION_WORKSHEET_BOX_KEYS)[number];

function esc(v?: string | number | null): string {
  if (v === undefined || v === null) return '';
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function extractConversionSheetRecord(order: any, mode?: 'BLOUSE' | 'KURTHI'): Record<string, string> {
  const convMap = order?.conversionRecords || {};
  if (mode === 'KURTHI' && convMap.__WORKSHEET_KURTHI__ && typeof convMap.__WORKSHEET_KURTHI__ === 'object') {
    return convMap.__WORKSHEET_KURTHI__;
  }
  if (convMap.__WORKSHEET__ && typeof convMap.__WORKSHEET__ === 'object') {
    return convMap.__WORKSHEET__;
  }
  // Fallback if stored flat or under first key
  const flat: Record<string, string> = {};
  for (const k of CONVERSION_WORKSHEET_BOX_KEYS) {
    if (typeof convMap[k] === 'string') {
      flat[k] = convMap[k];
    }
  }
  return flat;
}

export function buildGarmentConversionHTML(
  order: any,
  resolvedValues?: Record<string, string>,
  options?: { mode?: 'BLOUSE' | 'KURTHI'; includeReferenceImages?: boolean }
): string {
  const isKurthi = options?.mode === 'KURTHI';
  const accentColor = isKurthi ? '#1D4ED8' : '#1E293B';
  const tableAccent = isKurthi ? '#1D4ED8' : '#1e3a5f';
  const sheetTitle = isKurthi
    ? 'GIRIRAJ CITY GARMENTS — KURTHI &amp; OTHER DRESSES CONVERSION SHEET'
    : 'GIRIRAJ CITY GARMENTS — BLOUSE CONVERSION SHEET';
  const c = order?.customer || {};
  const m = order?.measurements || {};
  const sheet = extractConversionSheetRecord(order, options?.mode);
  const customerName = order?.customerName || c.customerName || c.name || 'Walk-in';
  const rNo = order?.customerId || c.customerId || c.rNo || 'N/A';
  const billNo = c.billNumber || order?.id || '';
  const dueDate = formatDateDDMMYYYY(order?.billing?.dueDate || order?.dueDate || c.dueDate, 'N/A');
  const unit = (m?.unit === 'cm' ? 'CM' : '"');

  const getActualVal = (code: string, key: string, orderField?: string, legacyKeys?: string[]): string => {
    if (resolvedValues && resolvedValues[key]) return String(resolvedValues[key]);
    if (orderField && m[orderField] !== undefined && m[orderField] !== '') {
      return String(m[orderField]);
    }
    const v = resolveSavedMeasurementValue(resolvedValues || m, key, [...(legacyKeys || []), code]);
    if (v) return v;
    const fromCust = resolveSavedMeasurementValue(c?.longDressMeasurements, key, [...(legacyKeys || []), code]);
    if (fromCust) return fromCust;
    return resolveSavedMeasurementValue(m, code) || '';
  };

  const renderLeftRow = (code: string, label: string, val: string) => `
    <tr>
      <td style="border:1px solid #475569;padding:4.5px 6px;width:36px;text-align:center;font-weight:700;font-size:10.5pt;color:#1e293b;">${esc(code)}</td>
      <td style="border:1px solid #475569;padding:4.5px 8px;font-weight:600;font-size:10.5pt;color:#0f172a;white-space:nowrap;">${esc(label)}</td>
      <td style="border:1px solid #475569;padding:4.5px 6px;width:72px;text-align:center;font-weight:800;font-size:10.5pt;color:#1e293b;white-space:nowrap;">${val ? `${esc(val)} <span style="font-size:8.5pt;font-weight:700;">${unit}</span>` : ''}</td>
    </tr>
  `;

  const dynamicPlan = buildDynamicMeasurementPlan(
    order?.cuttingOrderType || (isKurthi ? 'KURTHI' : 'BLOUSE'),
    Array.isArray(order?.garmentQuantities) ? order.garmentQuantities : []
  );

  const getCustomFieldVal = (keys: string[]): string => {
    const cfs = Array.isArray(m?.customFields) ? m.customFields : [];
    for (const k of keys) {
      if (resolvedValues && resolvedValues[k] !== undefined && String(resolvedValues[k]).trim() !== '') {
        return String(resolvedValues[k]).trim();
      }
      const cf = cfs.find((f: any) => f && (f.id === k || f.code === k));
      if (cf) {
        const v = cf.note !== undefined && String(cf.note).trim() !== '' ? String(cf.note).trim() : String(cf.value ?? '').trim();
        if (v) return v;
      }
      if (c?.longDressMeasurements && c.longDressMeasurements[k]) {
        return String(c.longDressMeasurements[k]).trim();
      }
    }
    return '';
  };

  const dynamicBodyRows = dynamicPlan.bodyMeasurements
    .map((d) => renderLeftRow(d.code, d.label, getActualVal(d.code, d.key, d.orderField, d.legacyKeys)))
    .join('');

  const dynamicGarmentHeightRows = dynamicPlan.garmentHeightFields
    .map((hf) => {
      const val = getCustomFieldVal(
        hf.fallbackRefKey ? [hf.key, hf.fallbackRefKey] : [hf.key]
      );
      return renderLeftRow(hf.isFullHeight ? 'FH' : 'HT', hf.label, val);
    })
    .join('');

  const dynamicSkirtLengthRows = dynamicPlan.skirtLengthFields
    .map((sf) => renderLeftRow('SK', sf.label, getCustomFieldVal([sf.key])))
    .join('');

  const dynamicSleeveRows = dynamicPlan.includeSleeves
    ? dynamicPlan.sleeveMeasurements
        .map((s) =>
          renderLeftRow(
            s.code,
            s.label,
            getCustomFieldVal([s.key, s.code, ...(s.legacyKeys || [])]) ||
              getActualVal(s.code, s.key, undefined, s.legacyKeys)
          )
        )
        .join('')
    : '';

  const sqBox = (
    val?: string,
    labelAbove?: string,
    width = '46px',
    height = '42px',
    preserveLabelSpace = false
  ) => `
    <div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
      ${
        labelAbove
          ? `<span style="font-size:8.5pt;font-weight:900;color:#111;line-height:1;">${esc(labelAbove)}</span>`
          : preserveLabelSpace
            ? `<span style="font-size:8.5pt;font-weight:900;line-height:1;visibility:hidden;">&nbsp;</span>`
            : ''
      }
      <div style="width:${width};height:${height};border:1.6px solid #111;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#fff;padding:2px;text-align:center;">
        <span style="font-size:10.5pt;font-weight:900;color:#111;line-height:1.1;">${esc(val || '')}</span>
      </div>
    </div>
  `;

  const roundBox = (val?: string, labelAbove?: string, width = '135px', height = '54px') => `
    <div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
      ${labelAbove ? `<span style="font-size:9pt;font-weight:900;color:#111;line-height:1;">${esc(labelAbove)}</span>` : ''}
      <div style="width:${width};height:${height};border:1.4px solid #111;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#fff;padding:4px 8px;text-align:center;">
        <span style="font-size:10.5pt;font-weight:900;color:#111;line-height:1.2;">${esc(val || '')}</span>
      </div>
    </div>
  `;

  return `
    <div class="doc-section" style="font-family:Arial,Helvetica,sans-serif;color:#111;">
      <!-- Top Header Strip -->
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid ${tableAccent};padding-bottom:6px;margin-bottom:10px;">
        <div>
          <div style="font-size:14pt;font-weight:900;color:${accentColor};letter-spacing:0.5px;">${sheetTitle}</div>
          <div style="font-size:13pt;font-weight:800;color:#1e293b;margin-top:3px;">Customer: <strong style="color:#000;">${esc(customerName)}</strong> &nbsp;|&nbsp; R.NO: <strong style="color:${accentColor};">${esc(rNo)}</strong> &nbsp;|&nbsp; Bill: <strong>#${esc(billNo)}</strong> &nbsp;|&nbsp; Due: <strong style="color:#000;">${esc(dueDate)}</strong></div>
        </div>
      </div>

      <!-- Two-Column Approved Layout: Left Existing Measurements Table + Right Box Diagram -->
      <div style="display:grid;grid-template-columns:295px 1fr;gap:14px;align-items:start;">
        
        <!-- LEFT SIDE: Existing Measurements Table (01-08, 09-18, 19 & SL1-SL5, 20-21) -->
        <div>
          <table style="width:100%;border-collapse:collapse;border:1.6px solid ${tableAccent};">
            <thead>
              <tr style="background:${tableAccent};color:#fff;">
                <th colspan="3" style="padding:6px 8px;text-align:left;font-size:9.5pt;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;">
                  MAIN BODY MEASUREMENTS
                </th>
              </tr>
            </thead>
            <tbody>
              ${dynamicBodyRows}
              ${
                dynamicGarmentHeightRows
                  ? `<tr style="background:${tableAccent};color:#fff;">
                <td colspan="3" style="padding:6px 8px;font-size:9.5pt;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;">
                  GARMENT-SPECIFIC HEIGHT
                </td>
              </tr>
              ${dynamicGarmentHeightRows}`
                  : ''
              }
              ${
                dynamicSkirtLengthRows
                  ? `<tr style="background:${tableAccent};color:#fff;">
                <td colspan="3" style="padding:6px 8px;font-size:9.5pt;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;">
                  SKIRT LENGTH
                </td>
              </tr>
              ${dynamicSkirtLengthRows}`
                  : ''
              }
              ${
                dynamicSleeveRows
                  ? `<tr style="background:${tableAccent};color:#fff;">
                <td colspan="3" style="padding:6px 8px;font-size:9.5pt;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;">
                  SLEEVE CATEGORIES (SL1–SL5)
                </td>
              </tr>
              ${dynamicSleeveRows}`
                  : ''
              }
            </tbody>
          </table>
        </div>

        <!-- RIGHT SIDE: Conversion Input Boxes Layout -->
        ${isKurthi ? `
        <div style="display:flex;flex-direction:column;gap:10px;padding-top:2px;">
          <!-- Kurthi Top Section: Left 2x2 + 5 vertical boxes AND Right Top Types + 3+2 Sleeves + 2x3 Extra -->
          <div style="display:grid;grid-template-columns:1fr 220px;gap:12px;align-items:start;">
            <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
              <div style="display:flex;gap:12px;align-items:center;">
                ${sqBox(sheet.fc_box1, 'FC Left')}
                ${sqBox(sheet.fc_box3, 'FC Right')}
              </div>
              <div style="display:flex;gap:12px;align-items:center;">
                ${sqBox(sheet.fh_box1, 'FH Left')}
                ${sqBox(sheet.fh_box3, 'FH Right')}
              </div>
              <div style="display:flex;flex-direction:column;align-items:center;gap:7px;margin-top:2px;">
                ${sqBox(sheet.mid_box1, 'Mid 1')}
                ${sqBox(sheet.mid_box2, 'Mid 2')}
                ${sqBox(sheet.mid_box3, 'Mid 3')}
                ${sqBox(sheet.mid_box4, 'Mid 4')}
                ${sqBox(sheet.mid_box5, 'Mid 5')}
              </div>
            </div>

            <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
              <div style="display:grid;grid-template-columns:repeat(4, 1fr);gap:6px;">
                ${[
                  { label: 'GT', val: sheet.kurthi_top_gt },
                  { label: 'ST', val: sheet.kurthi_top_st },
                  { label: 'JT', val: sheet.kurthi_top_jt },
                  { label: 'KT', val: sheet.kurthi_top_kt },
                  { label: 'SHT', val: sheet.kurthi_top_sht },
                  { label: 'LT', val: sheet.kurthi_top_lt },
                  { label: 'AF', val: sheet.kurthi_top_af },
                  { label: 'FH', val: sheet.kurthi_top_fh },
                ].map((t) => sqBox(t.val, t.label, '44px', '36px')).join('')}
              </div>

              <div style="display:flex;flex-direction:column;align-items:center;margin-top:2px;">
                <div style="display:flex;border:1.6px solid #111;background:#fff;">
                  ${[
                    { label: 'S1', val: sheet.kurthi_top_s1 || sheet.kurthi_sl_1 || getActualVal('SL1', 'S1', undefined, ['SL1']) },
                    { label: 'S2', val: sheet.kurthi_top_s2 || sheet.kurthi_sl_2 || getActualVal('SL2', 'S2', undefined, ['SL2']) },
                    { label: 'S3', val: sheet.kurthi_top_s3 || sheet.kurthi_sl_3 || getActualVal('SL3', 'S3', undefined, ['SL3']) },
                  ].map((c, i) => `
                    <div style="width:52px;height:36px;${i < 2 ? 'border-right:1.4px solid #111;' : ''}display:flex;align-items:center;justify-content:center;font-size:9pt;font-weight:900;">
                      ${!c.val ? `<span style="font-size:11pt;font-weight:900;color:rgba(17,17,17,0.2);">${c.label}</span>` : esc(c.val)}
                    </div>`).join('')}
                </div>
                <div style="display:flex;border-left:1.6px solid #111;border-right:1.6px solid #111;border-bottom:1.6px solid #111;background:#fff;">
                  ${[
                    { label: 'S4', val: sheet.kurthi_top_s4 || sheet.kurthi_sl_4 || getActualVal('SL4', 'S4', undefined, ['SL4']) },
                    { label: 'S5', val: sheet.kurthi_top_s5 || sheet.kurthi_sl_5 || getActualVal('SL5', 'S5', undefined, ['SL5']) },
                  ].map((c, i) => `
                    <div style="width:52px;height:36px;${i === 0 ? 'border-right:1.4px solid #111;' : ''}display:flex;align-items:center;justify-content:center;font-size:9pt;font-weight:900;">
                      ${!c.val ? `<span style="font-size:11pt;font-weight:900;color:rgba(17,17,17,0.2);">${c.label}</span>` : esc(c.val)}
                    </div>`).join('')}
                </div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(2, 1fr);gap:6px;margin-top:2px;">
                ${[
                  sheet.kurthi_extra_r1c1,
                  sheet.kurthi_extra_r1c2,
                  sheet.kurthi_extra_r2c1,
                  sheet.kurthi_extra_r2c2,
                  sheet.kurthi_extra_r3c1,
                  sheet.kurthi_extra_r3c2,
                ].map((v) => sqBox(v, '', '46px', '34px')).join('')}
              </div>
            </div>
          </div>

          <!-- Kurthi Tops (+2 Converted Heights) Row -->
          <div style="display:flex;flex-direction:column;align-items:center;gap:4px;margin-top:4px;">
            <span style="font-size:8.5pt;font-weight:900;color:#1D4ED8;letter-spacing:0.4px;">TOPS (+2 CONVERTED HEIGHTS)</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
              ${[
                { label: 'GT', val: sheet.kurthi_conv_gt },
                { label: 'ST', val: sheet.kurthi_conv_st },
                { label: 'JT', val: sheet.kurthi_conv_jt },
                { label: 'KT', val: sheet.kurthi_conv_kt },
                { label: 'SHT', val: sheet.kurthi_conv_sht },
                { label: 'LT', val: sheet.kurthi_conv_lt },
                { label: 'AF', val: sheet.kurthi_conv_af },
                { label: 'FH', val: sheet.kurthi_conv_fh },
              ].map((t) => sqBox(t.val, t.label, '44px', '36px')).join('')}
            </div>
          </div>

          <!-- Kurthi Sleeves (+2 Converted / Top-Left Box) Row -->
          <div style="display:flex;flex-direction:column;align-items:center;gap:4px;margin-top:2px;">
            <span style="font-size:8.5pt;font-weight:900;color:#1D4ED8;letter-spacing:0.4px;">SLEEVES (+2 CONVERTED / TOP-LEFT BOX)</span>
            <div style="display:flex;gap:8px;justify-content:center;">
              ${[
                { label: 'S1', val: sheet.kurthi_conv_s1 },
                { label: 'S2', val: sheet.kurthi_conv_s2 },
                { label: 'S3', val: sheet.kurthi_conv_s3 },
                { label: 'S4', val: sheet.kurthi_conv_s4 },
                { label: 'S5', val: sheet.kurthi_conv_s5 },
              ].map((sl) => sqBox(sl.val, sl.label, '58px', '36px')).join('')}
            </div>
          </div>

          <!-- Kurthi Bottom Block: Left = First Box, BH, 3+2 Manual Sleeves, Copied First Box | Right = 4 Boxes (FN, BN, 2 Manual) -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:center;margin-top:6px;padding-top:8px;border-top:1px solid #bfdbfe;">
            <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
              ${sqBox(sheet.bh_top_box, '', '126px', '38px')}
              ${sqBox(sheet.bh_box, '', '126px', '38px')}
              <div style="display:flex;flex-direction:column;align-items:center;">
                ${(() => {
                  const formatKurthiBottomLeftSleeve = (idx: 1 | 2 | 3 | 4 | 5): string => {
                    const topSrc = String(
                      sheet[`kurthi_top_s${idx}`] ||
                        sheet[`kurthi_sl_${idx}`] ||
                        getActualVal(`SL${idx}`, `S${idx}`, undefined, [`SL${idx}`]) ||
                        ''
                    ).trim();
                    const rawNum = topSrc.includes('/') ? topSrc.split('/', 2)[0].trim() : topSrc;
                    const topLeftDen = String(sheet[`mid_box${idx}`] || '').trim();
                    if (rawNum && topLeftDen) return `${rawNum}/${topLeftDen}`;
                    return sheet[`bh_sub${idx}`] || rawNum || topLeftDen || '';
                  };
                  return `
                <div style="display:flex;border:1.6px solid #111;background:#fff;">
                  ${[
                    { label: 'S1', val: formatKurthiBottomLeftSleeve(1) },
                    { label: 'S2', val: formatKurthiBottomLeftSleeve(2) },
                    { label: 'S3', val: formatKurthiBottomLeftSleeve(3) },
                  ].map((c, i) => `
                    <div style="width:48px;height:34px;${i < 2 ? 'border-right:1.4px solid #111;' : ''}display:flex;align-items:center;justify-content:center;font-size:9pt;font-weight:900;">
                      ${!c.val ? `<span style="font-size:11pt;font-weight:900;color:rgba(17,17,17,0.2);">${c.label}</span>` : esc(c.val)}
                    </div>`).join('')}
                </div>
                <div style="display:flex;border-left:1.6px solid #111;border-right:1.6px solid #111;border-bottom:1.6px solid #111;background:#fff;">
                  ${[
                    { label: 'S4', val: formatKurthiBottomLeftSleeve(4) },
                    { label: 'S5', val: formatKurthiBottomLeftSleeve(5) },
                  ].map((c, i) => `
                    <div style="width:48px;height:34px;${i === 0 ? 'border-right:1.4px solid #111;' : ''}display:flex;align-items:center;justify-content:center;font-size:9pt;font-weight:900;">
                      ${!c.val ? `<span style="font-size:11pt;font-weight:900;color:rgba(17,17,17,0.2);">${c.label}</span>` : esc(c.val)}
                    </div>`).join('')}
                </div>`;
                })()}
              </div>
              ${sqBox(sheet.bh_bottom_box, '', '126px', '38px')}
            </div>

            <div style="display:flex;align-items:center;justify-content:center;">
              <div style="display:grid;grid-template-columns:repeat(2, 1fr);gap:12px;align-items:end;">
                ${sqBox(
                  sheet.kurthi_front_neck || getActualVal('22', 'frontNeckHeight', 'frontNeckDepth', ['frontNeckDepth', 'frontNeckHeight', '20', '21', '22']),
                  'FN',
                  '64px',
                  '44px'
                )}
                ${sqBox(sheet.kurthi_neck_right1, undefined, '64px', '44px', true)}
                ${sqBox(
                  sheet.kurthi_back_neck || getActualVal('23', 'backNeckHeight', 'backNeckDepth', ['backNeckDepth', 'backNeckHeight', '21', '22', '23']),
                  'BN',
                  '64px',
                  '44px'
                )}
                ${sqBox(sheet.kurthi_neck_right2, undefined, '64px', '44px', true)}
              </div>
            </div>
          </div>
        </div>
        ` : `
        <div style="display:flex;flex-direction:column;gap:10px;padding-top:2px;">
          
          <!-- Top Section: Left 3x2 + 5 vertical boxes AND Right BH column -->
          <div style="display:grid;grid-template-columns:1fr 195px;gap:14px;align-items:start;">
            
            <!-- Left Cluster: Row 1 (3 boxes with FC), Row 2 (3 boxes with FH), Vertical 5 boxes -->
            <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
              <!-- Row 1: [fc_box1] [fc_box2] [FC / fc_box3] -->
              <div style="display:flex;gap:12px;align-items:center;">
                ${sqBox(sheet.fc_box1)}
                ${sqBox(sheet.fc_box2)}
                ${sqBox(sheet.fc_box3, 'FC')}
              </div>

              <!-- Row 2: [fh_box1] [fh_box2] [FH / fh_box3] -->
              <div style="display:flex;gap:12px;align-items:center;">
                ${sqBox(sheet.fh_box1)}
                ${sqBox(sheet.fh_box2)}
                ${sqBox(sheet.fh_box3, 'FH')}
              </div>

              <!-- 5 Vertical Stacked Boxes centered under middle column -->
              <div style="display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:2px;">
                ${sqBox(sheet.mid_box1)}
                ${sqBox(sheet.mid_box2)}
                ${sqBox(sheet.mid_box3)}
                ${sqBox(sheet.mid_box4)}
                ${sqBox(sheet.mid_box5)}
              </div>
            </div>

            <!-- Right Cluster: Top box (3x), BH box (3x, min 3 lines dynamic), 5 joined boxes, Rounded box (3x) -->
            <div style="display:flex;flex-direction:column;align-items:center;gap:10px;">
              ${roundBox(sheet.bh_top_box, '', '126px', '46px').replace('border-radius:14px;', 'border-radius:0;')}
              <div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
                <span style="font-size:8.5pt;font-weight:900;color:#111;line-height:1;">BH</span>
                <div style="width:126px;min-height:66px;border:1.6px solid #111;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4px 6px;box-sizing:border-box;">
                  <span style="font-size:10pt;font-weight:900;color:#111;line-height:1.25;text-align:center;white-space:pre-wrap;word-break:break-word;width:100%;">${esc(sheet.bh_box || '')}</span>
                </div>
              </div>

              <!-- Inverted Pyramid: 3 equal boxes in Row 1 (S1-S3) + 2 equal boxes centered in Row 2 (S4-S5) -->
              <div style="display:flex;flex-direction:column;align-items:center;margin:4px 0 4px -20px;">
                <div style="display:flex;border:1.6px solid #111;background:#fff;">
                  ${[
                    { label: 'S1', val: sheet.bh_sub1 || sheet.main_s1 || '' },
                    { label: 'S2', val: sheet.bh_sub2 || sheet.main_s2 || '' },
                    { label: 'S3', val: sheet.bh_sub3 || sheet.main_s3 || '' },
                  ]
                    .map(
                      (c, i) => `
                    <div style="position:relative;width:54px;height:38px;${i < 2 ? 'border-right:1.4px solid #111;' : ''}display:flex;align-items:center;justify-content:center;font-size:9pt;font-weight:900;overflow:hidden;white-space:nowrap;">
                      ${!c.val ? `<span style="font-size:12pt;font-weight:900;color:rgba(17,17,17,0.2);">${c.label}</span>` : esc(c.val)}
                    </div>`
                    )
                    .join('')}
                </div>
                <div style="display:flex;border-left:1.6px solid #111;border-right:1.6px solid #111;border-bottom:1.6px solid #111;background:#fff;">
                  ${[
                    { label: 'S4', val: sheet.bh_sub4 || sheet.main_s4 || '' },
                    { label: 'S5', val: sheet.bh_sub5 || sheet.main_s5 || '' },
                  ]
                    .map(
                      (c, i) => `
                    <div style="position:relative;width:54px;height:38px;${i === 0 ? 'border-right:1.4px solid #111;' : ''}display:flex;align-items:center;justify-content:center;font-size:9pt;font-weight:900;overflow:hidden;white-space:nowrap;">
                      ${!c.val ? `<span style="font-size:12pt;font-weight:900;color:rgba(17,17,17,0.2);">${c.label}</span>` : esc(c.val)}
                    </div>`
                    )
                    .join('')}
                </div>
              </div>

              <!-- Split Rounded Box under 5 joined boxes: Left = manual, Right = N (FrontNeck/BackNeck) -->
              <div style="width:144px;height:54px;border:1.4px solid #111;border-radius:10px;display:flex;overflow:hidden;background:#fff;">
                <div style="width:50%;border-right:1.4px solid #111;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:3px;">
                  <span style="font-size:7.5pt;font-weight:900;color:#111;line-height:1;margin-bottom:2px;">FN</span>
                  <span style="font-size:10.5pt;font-weight:900;color:#111;line-height:1.1;">${esc(
                    sheet.right_note_box ||
                      getActualVal('22', 'frontNeckHeight', 'frontNeckDepth', ['frontNeckDepth', 'frontNeckHeight', '20', '21', '22']) ||
                      ''
                  )}</span>
                </div>
                <div style="width:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:3px;">
                  <span style="font-size:7.5pt;font-weight:900;color:#111;line-height:1;margin-bottom:2px;">BN</span>
                  <span style="font-size:10.5pt;font-weight:900;color:#111;line-height:1.1;">${esc(
                    sheet.neck_entry_box ||
                      getActualVal('23', 'backNeckHeight', 'backNeckDepth', ['backNeckDepth', 'backNeckHeight', '21', '22', '23']) ||
                      ''
                  )}</span>
                </div>
              </div>
            </div>

          </div>

          <!-- SH & AH Rounded Boxes Side-by-Side -->
          <div style="display:flex;justify-content:center;width:100%;max-width:410px;gap:20px;margin-top:4px;">
            ${roundBox(sheet.left_work_box, 'SH', '155px', '52px')}
            <div style="width:195px;height:52px;border:1.8px solid #111;border-radius:14px;display:flex;overflow:hidden;background:#fff;">
              <div style="width:66.66%;border-right:1.8px solid #111;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px 4px;">
                <span style="font-size:7pt;font-weight:800;color:#555;line-height:1;margin-bottom:2px;">CALC</span>
                <span style="font-size:10.5pt;font-weight:900;color:#111;">${esc(sheet.ah_work_box || '')}</span>
              </div>
              <div style="width:33.34%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px 4px;background:#f8f5ef;">
                <span style="font-size:7.5pt;font-weight:900;color:#111;line-height:1;margin-bottom:2px;">AH</span>
                <span style="font-size:10.5pt;font-weight:900;color:#111;">${esc(sheet.ah_entry_box || sheet.main_ah || '')}</span>
              </div>
            </div>
          </div>

          <!-- Bottom Main Converted Measurements: FC, FH, SH, AH, BH (Numbers / Decimals) -->
          <div style="display:flex;flex-direction:column;align-items:center;gap:6px;margin-top:4px;">
            ${[
              { label: 'FC', val: sheet.main_fc },
              { label: 'FH', val: sheet.main_fh },
              { label: 'SH', val: sheet.main_sh },
              { label: 'AH', val: sheet.main_ah },
              { label: 'BH', val: sheet.main_bh },
            ]
              .map(
                (row) => `
              <div style="display:flex;align-items:center;gap:12px;">
                <span style="width:36px;text-align:right;font-size:13pt;font-weight:800;color:#111;">${row.label}</span>
                ${sqBox(row.val, '', '50px', '38px')}
              </div>`
              )
              .join('')}
          </div>

          <!-- Bottom 5 Sleeve Boxes: S1, S2, S3, S4, S5 (Label Above Box) -->
          <div style="display:flex;justify-content:center;gap:12px;margin-top:6px;">
            ${[
              { label: 'S1', val: sheet.main_s1 || getActualVal('SL1', 'S1', undefined, ['SL1']) },
              { label: 'S2', val: sheet.main_s2 || getActualVal('SL2', 'S2', undefined, ['SL2']) },
              { label: 'S3', val: sheet.main_s3 || getActualVal('SL3', 'S3', undefined, ['SL3']) },
              { label: 'S4', val: sheet.main_s4 || getActualVal('SL4', 'S4', undefined, ['SL4']) },
              { label: 'S5', val: sheet.main_s5 || getActualVal('SL5', 'S5', undefined, ['SL5']) },
            ].map((sl) => `
              <div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
                <span style="font-size:9pt;font-weight:900;color:#111;line-height:1;">${sl.label}</span>
                ${sqBox(sl.val, '', '48px', '38px')}
              </div>
            `).join('')}
          </div>

        </div>
        `}

      </div>

      ${(() => {
        if (options?.includeReferenceImages === false) return '';
        const refs: any[] = [];
        const seen = new Set<string>();
        if (Array.isArray(order?.referenceImages)) {
          for (const r of order.referenceImages) {
            if (r?.url && !seen.has(r.id || r.url)) {
              seen.add(r.id || r.url);
              refs.push(r);
            }
          }
        }
        if (Array.isArray(order?.garmentSpecs)) {
          for (const s of order.garmentSpecs) {
            if (Array.isArray(s.referenceImages)) {
              for (const r of s.referenceImages) {
                if (r?.url && !seen.has(r.id || r.url)) {
                  seen.add(r.id || r.url);
                  refs.push({ ...r, garmentType: r.garmentType || s.category || s.title });
                }
              }
            }
          }
        }
        if (refs.length === 0) return '';
        return `
          <div style="margin-top:14px;padding-top:10px;border-top:2px solid ${tableAccent};page-break-inside:avoid;">
            <div style="font-size:10pt;font-weight:900;color:${accentColor};text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">
              CUSTOMER DESIGN REFERENCE
            </div>
            <div style="display:grid;grid-template-columns:repeat(2, 1fr);gap:10px;">
              ${refs
                .map(
                  (r) => `
                <div style="border:1.4px solid ${tableAccent};border-radius:6px;padding:6px;background:#fff;page-break-inside:avoid;">
                  <div style="font-size:8.5pt;font-weight:900;color:${accentColor};margin-bottom:4px;">${esc(r.garmentType || r.title || 'Garment Reference')}</div>
                  <div style="width:100%;height:175px;display:flex;align-items:center;justify-content:center;background:#f8fafc;">
                    <img src="${esc(r.url)}" alt="Customer Reference" style="max-width:100%;max-height:100%;object-fit:contain;" />
                  </div>
                  ${r.notes ? `<div style="font-size:8pt;color:#222;margin-top:4px;">${esc(r.notes)}</div>` : ''}
                </div>`
                )
                .join('')}
            </div>
          </div>
        `;
      })()}
    </div>
  `;
}

export function buildKurthiConversionOnlyA4HTML(
  order: any,
  resolvedValues?: Record<string, string>
): string {
  const c = order?.customer || {};
  const m = order?.measurements || {};
  const sheet = extractConversionSheetRecord(order, 'KURTHI');
  const customerName = order?.customerName || c.customerName || c.name || 'Walk-in';
  const rNo = order?.customerId || c.customerId || c.rNo || 'N/A';
  const billNo = c.billNumber || order?.id || '';
  const dueDate = formatDateDDMMYYYY(order?.billing?.dueDate || order?.dueDate || c.dueDate, '—');

  const getActualVal = (code: string, key: string, orderField?: string, legacyKeys?: string[]): string => {
    if (resolvedValues && resolvedValues[key]) return String(resolvedValues[key]);
    if (orderField && m[orderField] !== undefined && m[orderField] !== '') {
      return String(m[orderField]);
    }
    const v = resolveSavedMeasurementValue(resolvedValues || m, key, [...(legacyKeys || []), code]);
    if (v) return v;
    const fromCust = resolveSavedMeasurementValue(c?.longDressMeasurements, key, [...(legacyKeys || []), code]);
    if (fromCust) return fromCust;
    return resolveSavedMeasurementValue(m, code) || '';
  };

  const kBox = (val?: string, lbl?: string, w = '15mm', h = '12mm') => `
    <div style="display:flex;flex-direction:column;align-items:center;gap:1mm;">
      ${lbl ? `<span style="font-size:8.5pt;font-weight:900;color:#1B365D;line-height:1;">${lbl}</span>` : ''}
      <div style="width:${w};height:${h};border:1.8px solid #1B365D;background:#fff;display:flex;align-items:center;justify-content:center;font-size:11.5pt;font-weight:900;color:#111;padding:1mm;text-align:center;line-height:1.1;">
        ${esc(val || '')}
      </div>
    </div>`;

  const fnVal =
    sheet.kurthi_front_neck ||
    getActualVal('22', 'frontNeckHeight', 'frontNeckDepth', ['frontNeckDepth', 'frontNeckHeight', '20', '21', '22']);
  const bnVal =
    sheet.kurthi_back_neck ||
    getActualVal('23', 'backNeckHeight', 'backNeckDepth', ['backNeckDepth', 'backNeckHeight', '21', '22', '23']);

  return `
    <div style="border:2px solid #1B365D;padding:6mm;min-height:280mm;display:flex;flex-direction:column;justify-content:space-between;background:#EFF6FF;">
      <div style="border:1.5px solid #1B365D;background:#fff;padding:2.5mm 3.5mm;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-size:13pt;font-weight:900;color:#1B365D;letter-spacing:0.6px;">GIRIRAJ CITY GARMENTS — KURTHI CONVERSION SHEET</div>
          <div style="font-size:10pt;font-weight:700;color:#111;margin-top:0.8mm;">
            NAME: <strong style="color:#1B365D;font-size:11.5pt;">${esc(customerName)}</strong> &nbsp;|&nbsp; R.NO: <strong style="color:#1B365D;">${esc(rNo)}</strong> &nbsp;|&nbsp; BILL: <strong>#${esc(billNo)}</strong> &nbsp;|&nbsp; DUE: <strong>${esc(dueDate || '—')}</strong>
          </div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1.15fr;gap:8mm;align-items:start;padding:2mm 4mm;">
        <div style="display:flex;flex-direction:column;align-items:center;gap:3mm;">
          <div style="display:flex;gap:3.5mm;">${kBox(sheet.fc_box1, '', '16mm', '12.5mm')}${kBox(sheet.fc_box3, '', '16mm', '12.5mm')}</div>
          <div style="display:flex;gap:3.5mm;">${kBox(sheet.fh_box1, '', '16mm', '12.5mm')}${kBox(sheet.fh_box3, '', '16mm', '12.5mm')}</div>
          <div style="display:flex;flex-direction:column;gap:2.5mm;margin-top:1mm;">
            ${kBox(sheet.mid_box1, '', '16mm', '12mm')}
            ${kBox(sheet.mid_box2, '', '16mm', '12mm')}
            ${kBox(sheet.mid_box3, '', '16mm', '12mm')}
            ${kBox(sheet.mid_box4, '', '16mm', '12mm')}
            ${kBox(sheet.mid_box5, '', '16mm', '12mm')}
          </div>
        </div>

        <div style="display:flex;flex-direction:column;align-items:center;gap:4mm;">
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:2.5mm;">
            ${kBox(sheet.kurthi_top_gt, 'GT', '15mm', '11.5mm')}
            ${kBox(sheet.kurthi_top_st, 'ST', '15mm', '11.5mm')}
            ${kBox(sheet.kurthi_top_jt, 'JT', '15mm', '11.5mm')}
            ${kBox(sheet.kurthi_top_kt, 'KT', '15mm', '11.5mm')}
            ${kBox(sheet.kurthi_top_sht, 'SHT', '15mm', '11.5mm')}
            ${kBox(sheet.kurthi_top_lt, 'LT', '15mm', '11.5mm')}
            ${kBox(sheet.kurthi_top_af, 'AF', '15mm', '11.5mm')}
            ${kBox(sheet.kurthi_top_fh, 'FH', '15mm', '11.5mm')}
          </div>
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="display:flex;border:1.8px solid #1B365D;background:#fff;">
              ${[sheet.kurthi_top_s1, sheet.kurthi_top_s2, sheet.kurthi_top_s3].map((v, i) => `<div style="width:16mm;height:11.5mm;${i < 2 ? 'border-right:1.5px solid #1B365D;' : ''}display:flex;align-items:center;justify-content:center;font-size:11pt;font-weight:900;">${esc(v || '')}</div>`).join('')}
            </div>
            <div style="display:flex;border-left:1.8px solid #1B365D;border-right:1.8px solid #1B365D;border-bottom:1.8px solid #1B365D;background:#fff;">
              ${[sheet.kurthi_top_s4, sheet.kurthi_top_s5].map((v, i) => `<div style="width:16mm;height:11.5mm;${i === 0 ? 'border-right:1.5px solid #1B365D;' : ''}display:flex;align-items:center;justify-content:center;font-size:11pt;font-weight:900;">${esc(v || '')}</div>`).join('')}
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:2.5mm;">
            ${[sheet.kurthi_extra_r1c1, sheet.kurthi_extra_r1c2, sheet.kurthi_extra_r2c1, sheet.kurthi_extra_r2c2, sheet.kurthi_extra_r3c1, sheet.kurthi_extra_r3c2].map(v => kBox(v, '', '16mm', '11mm')).join('')}
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;align-items:center;gap:2.5mm;border-top:1.5px solid #93C5FD;padding-top:3mm;">
        <span style="font-size:9.5pt;font-weight:900;color:#1B365D;letter-spacing:0.5px;">TOPS (+2 CONVERTED HEIGHTS)</span>
        <div style="display:flex;gap:2.5mm;justify-content:center;">
          ${[
            { l: 'GT', v: sheet.kurthi_conv_gt },
            { l: 'ST', v: sheet.kurthi_conv_st },
            { l: 'JT', v: sheet.kurthi_conv_jt },
            { l: 'KT', v: sheet.kurthi_conv_kt },
            { l: 'SHT', v: sheet.kurthi_conv_sht },
            { l: 'LT', v: sheet.kurthi_conv_lt },
            { l: 'AF', v: sheet.kurthi_conv_af },
            { l: 'FH', v: sheet.kurthi_conv_fh },
          ].map(t => kBox(t.v, t.l, '15mm', '12mm')).join('')}
        </div>
        <span style="font-size:9.5pt;font-weight:900;color:#1B365D;letter-spacing:0.5px;margin-top:2mm;">SLEEVES (+2 CONVERTED / TOP-LEFT BOX)</span>
        <div style="display:flex;gap:3mm;justify-content:center;">
          ${[
            { l: 'S1', v: sheet.kurthi_conv_s1 },
            { l: 'S2', v: sheet.kurthi_conv_s2 },
            { l: 'S3', v: sheet.kurthi_conv_s3 },
            { l: 'S4', v: sheet.kurthi_conv_s4 },
            { l: 'S5', v: sheet.kurthi_conv_s5 },
          ].map(s => kBox(s.v, s.l, '20mm', '12mm')).join('')}
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6mm;align-items:center;border-top:1.5px solid #93C5FD;padding-top:4mm;padding-bottom:2mm;">
        <div style="display:flex;flex-direction:column;align-items:center;gap:2.5mm;">
          ${kBox(sheet.bh_top_box, '', '42mm', '11.5mm')}
          ${kBox(sheet.bh_box, '', '42mm', '12.5mm')}
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="display:flex;border:1.8px solid #1B365D;background:#fff;">
              ${[sheet.bh_sub1, sheet.bh_sub2, sheet.bh_sub3].map((v, i) => `<div style="width:15mm;height:11mm;${i < 2 ? 'border-right:1.5px solid #1B365D;' : ''}display:flex;align-items:center;justify-content:center;font-size:10.5pt;font-weight:900;">${esc(v || '')}</div>`).join('')}
            </div>
            <div style="display:flex;border-left:1.8px solid #1B365D;border-right:1.8px solid #1B365D;border-bottom:1.8px solid #1B365D;background:#fff;">
              ${[sheet.bh_sub4, sheet.bh_sub5].map((v, i) => `<div style="width:15mm;height:11mm;${i === 0 ? 'border-right:1.5px solid #1B365D;' : ''}display:flex;align-items:center;justify-content:center;font-size:10.5pt;font-weight:900;">${esc(v || '')}</div>`).join('')}
            </div>
          </div>
          ${kBox(sheet.bh_bottom_box || sheet.bh_top_box, '', '42mm', '11.5mm')}
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:5mm;">
          <div style="display:flex;gap:4mm;align-items:end;">
            ${kBox(fnVal, 'FN (FRONT NECK)', '24mm', '13mm')}
            ${kBox(sheet.kurthi_neck_right1 || sheet.right_note_box, '', '24mm', '13mm')}
          </div>
          <div style="display:flex;gap:4mm;align-items:end;">
            ${kBox(bnVal, 'BN (BACK NECK)', '24mm', '13mm')}
            ${kBox(sheet.kurthi_neck_right2 || sheet.neck_entry_box, '', '24mm', '13mm')}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function printKurthiConversionOnlyA4(
  order: any,
  resolvedValues?: Record<string, string>
): void {
  const body = buildKurthiConversionOnlyA4HTML(order, resolvedValues);
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Kurthi Conversion Only #${order?.id || ''}</title>
  <style>
    @page { size: A4 portrait; margin: 6mm; }
    * { box-sizing: border-box; }
    html, body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .a4-sheet { width: 100%; max-width: 198mm; margin: 0 auto; }
    @media print {
      html, body { width: 210mm; height: 297mm; overflow: hidden; }
      .a4-sheet { width: 100%; max-height: 285mm; overflow: hidden; }
    }
  </style>
</head>
<body><div class="a4-sheet">${body}</div></body>
</html>`;

  printHtmlDocument(html, {
    frameId: 'giriraj-kurthi-conversion-only-frame',
    windowFeatures: 'width=940,height=1180,scrollbars=yes',
  });
}

export function printGarmentConversionSheet(
  order: any,
  resolvedValues?: Record<string, string>,
  options?: { mode?: 'BLOUSE' | 'KURTHI'; includeReferenceImages?: boolean }
): void {
  const body = buildGarmentConversionHTML(order, resolvedValues, options);
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Garment Conversion #${order?.id || ''}</title>
  <style>
    @page { size: A4 portrait; margin: 6mm; }
    * { box-sizing: border-box; }
    html, body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .a4-sheet { width: 100%; max-width: 198mm; margin: 0 auto; }
    @media print {
      html, body { width: 210mm; height: auto; overflow: visible; }
      .a4-sheet { width: 100%; overflow: visible; }
    }
  </style>
</head>
<body><div class="a4-sheet">${body}</div></body>
</html>`;

  printHtmlDocument(html, {
    frameId: 'giriraj-conversion-print-frame',
    windowFeatures: 'width=940,height=1180,scrollbars=yes',
  });
}

/**
 * Builds an A6 portrait Stitching Slip (105mm × 148mm) divided into 2 equal folds
 * (top 74mm and bottom 74mm), printing the same horizontal details bar
 * (Order No, Name, R.NO, Due Date) and 2-column measurements (FC–BH | S1–S5)
 * on BOTH the top fold and bottom fold.
 */
export function buildStitchingConversionSlip4x6HTML(
  order: any,
  resolvedValues?: Record<string, string>,
  options?: { theme?: 'BLOUSE' | 'KURTHI' }
): string {
  const isKurthi = options?.theme === 'KURTHI';
  const textColor = isKurthi ? '#1D4ED8' : '#DC2626';
  const borderColor = isKurthi ? '#1D4ED8' : '#DC2626';
  const dividerColor = isKurthi ? '#60A5FA' : '#F87171';

  const c = order?.customer || {};
  const m = order?.measurements || {};
  const sheet = extractConversionSheetRecord(order, options?.theme);
  const customerName = order?.customerName || c.customerName || c.name || 'Walk-in';
  const rNo = order?.customerId || c.customerId || c.rNo || '—';
  const orderNo = order?.id || c.billNumber || '—';
  const dueDate = formatDateDDMMYYYY(order?.billing?.dueDate || order?.dueDate || c.dueDate, '—');

  const getActualVal = (code: string, key: string, orderField?: string, legacyKeys?: string[]): string => {
    if (resolvedValues && resolvedValues[key]) return String(resolvedValues[key]);
    if (orderField && m[orderField] !== undefined && m[orderField] !== '') {
      return String(m[orderField]);
    }
    const v = resolveSavedMeasurementValue(resolvedValues || m, key, [...(legacyKeys || []), code]);
    if (v) return v;
    const fromCust = resolveSavedMeasurementValue(c?.longDressMeasurements, key, [...(legacyKeys || []), code]);
    if (fromCust) return fromCust;
    return resolveSavedMeasurementValue(m, code) || '';
  };

  const leftItems = isKurthi
    ? [
        { label: 'GT', val: sheet.kurthi_conv_gt || '' },
        { label: 'ST', val: sheet.kurthi_conv_st || '' },
        { label: 'JT', val: sheet.kurthi_conv_jt || '' },
        { label: 'KT', val: sheet.kurthi_conv_kt || '' },
        { label: 'SHT', val: sheet.kurthi_conv_sht || '' },
        { label: 'LT', val: sheet.kurthi_conv_lt || '' },
        { label: 'AF', val: sheet.kurthi_conv_af || '' },
        { label: 'FH', val: sheet.kurthi_conv_fh || '' },
      ]
    : [
        { label: 'FC', val: sheet.main_fc || sheet.fc_box3 || '' },
        { label: 'FH', val: sheet.main_fh || sheet.fh_box3 || '' },
        { label: 'SH', val: sheet.main_sh || sheet.left_work_box || '' },
        { label: 'AH', val: sheet.main_ah || sheet.ah_entry_box || '' },
        { label: 'BH', val: sheet.main_bh || sheet.bh_box || '' },
      ];

  const rightItems = isKurthi
    ? [
        { label: 'S1', val: sheet.kurthi_conv_s1 || '' },
        { label: 'S2', val: sheet.kurthi_conv_s2 || '' },
        { label: 'S3', val: sheet.kurthi_conv_s3 || '' },
        { label: 'S4', val: sheet.kurthi_conv_s4 || '' },
        { label: 'S5', val: sheet.kurthi_conv_s5 || '' },
      ]
    : [
        { label: 'S1', val: sheet.main_s1 || getActualVal('SL1', 'S1', undefined, ['SL1']) },
        { label: 'S2', val: sheet.main_s2 || getActualVal('SL2', 'S2', undefined, ['SL2']) },
        { label: 'S3', val: sheet.main_s3 || getActualVal('SL3', 'S3', undefined, ['SL3']) },
        { label: 'S4', val: sheet.main_s4 || getActualVal('SL4', 'S4', undefined, ['SL4']) },
        { label: 'S5', val: sheet.main_s5 || getActualVal('SL5', 'S5', undefined, ['SL5']) },
      ];

  const renderRow = (label: string, val: string, compact = false) => `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:${compact ? '4px' : '6px'};flex:1;">
      <span style="font-size:${compact ? '9.5pt' : '11.5pt'};font-weight:900;color:${textColor};letter-spacing:0.3px;min-width:${compact ? '26px' : '28px'};">${esc(label)}</span>
      <div style="flex:1;height:100%;min-height:${compact ? '16px' : '26px'};border:1.6px solid ${borderColor};border-radius:4px;background:#FFFFFF;display:flex;align-items:center;justify-content:center;padding:1px 5px;">
        <span style="font-size:${compact ? '10.5pt' : '13pt'};font-weight:900;color:${textColor};font-variant-numeric:tabular-nums;line-height:1;">${esc(val || '—')}</span>
      </div>
    </div>
  `;

  const foldContent = `
    <!-- HORIZONTAL DETAILS: ORDER NO | NAME | R.NO | DUE DATE -->
    <div style="border:1.5px solid ${borderColor};padding:4px 6px;display:flex;align-items:center;justify-content:space-between;gap:6px;background:${isKurthi ? '#EFF6FF' : '#FAF5FF'};flex-shrink:0;">
      <div style="flex-shrink:0;">
        <span style="font-size:6.5pt;font-weight:800;color:${textColor};display:block;line-height:1;">ORDER NO</span>
        <span style="font-size:9pt;font-weight:900;color:${textColor};display:block;line-height:1.2;">${esc(orderNo)}</span>
      </div>
      <div style="border-left:1px solid ${dividerColor};padding-left:6px;flex:1.4;min-width:0;">
        <span style="font-size:6.5pt;font-weight:800;color:${textColor};display:block;line-height:1;">NAME</span>
        <span style="font-size:12.5pt;font-weight:900;color:${textColor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;line-height:1.15;">${esc(customerName)}</span>
      </div>
      <div style="border-left:1px solid ${dividerColor};padding-left:6px;flex-shrink:0;">
        <span style="font-size:6.5pt;font-weight:800;color:${textColor};display:block;line-height:1;">R.NO</span>
        <span style="font-size:9pt;font-weight:900;color:${textColor};display:block;line-height:1.2;">${esc(rNo)}</span>
      </div>
      <div style="border-left:1px solid ${dividerColor};padding-left:6px;flex-shrink:0;">
        <span style="font-size:6.5pt;font-weight:800;color:${textColor};display:block;line-height:1;">DUE DATE</span>
        <span style="font-size:9pt;font-weight:900;color:${textColor};display:block;line-height:1.2;">${esc(dueDate)}</span>
      </div>
    </div>

    <!-- 2-COLUMN MEASUREMENTS: LEFT = FC..BH (or GT..FH) | RIGHT = S1..S5 -->
    <div style="flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:stretch;">
      <div class="col-stack" style="border-right:1.2px dashed ${dividerColor};padding-right:8px;${isKurthi ? 'gap:2px;' : ''}">
        ${leftItems.map((item) => renderRow(item.label, item.val, isKurthi)).join('')}
      </div>
      <div class="col-stack" style="padding-left:2px;">
        ${rightItems.map((item) => renderRow(item.label, item.val, false)).join('')}
      </div>
    </div>
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Stitching Slip A6 — ${esc(orderNo)}</title>
  <style>
    @page {
      size: 105mm 148mm;
      margin: 0;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      width: 105mm;
      height: 147.5mm;
      overflow: hidden;
      background: #FFFFFF;
      font-family: Arial, Helvetica, sans-serif;
      color: ${textColor};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet-a6 {
      width: 105mm;
      height: 147.5mm;
      display: flex;
      flex-direction: column;
      background: #FFFFFF;
      overflow: hidden;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .fold-half {
      flex: 1 1 50%;
      height: 50%;
      min-height: 0;
      overflow: hidden;
      width: 100%;
      padding: 3mm 4mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 5px;
      overflow: hidden;
    }
    .fold-top {
      border-bottom: 1px dashed ${dividerColor};
    }
    .col-stack {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 4px;
      height: 100%;
    }
    @media print {
      html, body {
        width: 105mm;
        height: 147.5mm;
        overflow: hidden;
      }
    }
  </style>
</head>
<body>
  <section class="sheet-a6">
    <div class="fold-half fold-top">${foldContent}</div>
    <div class="fold-half">${foldContent}</div>
  </section>
</body>
</html>`;
}

export function printStitchingConversionSlip4x6(
  order: any,
  resolvedValues?: Record<string, string>,
  options?: { theme?: 'BLOUSE' | 'KURTHI' }
): boolean {
  const html = buildStitchingConversionSlip4x6HTML(order, resolvedValues, options);
  return printHtmlDocument(html, {
    frameId: 'giriraj-stitching-slip-print-frame',
    windowFeatures: 'width=520,height=740,scrollbars=yes',
  });
}
