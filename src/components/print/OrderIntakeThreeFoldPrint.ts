import { printHtmlDocument } from '../../utils/printHtmlDocument';
import type { ShopTailoringSpecGroup } from '../ShopTailoringSpecsEditor';

export type { ShopTailoringSpecGroup };

const SPECS_MARKER = '\n---SPECS_JSON---\n';
const FOLD3_MARKER = '\n---FOLD3---\n';

export function encodeShopOrderNotes(
  textNotes: string,
  fold3Notes: string,
  specGroups: ShopTailoringSpecGroup[] = []
): string {
  const cleanText = String(textNotes || '').trim();
  const cleanFold3 = String(fold3Notes || '').trim();
  let combined = cleanFold3 ? `${cleanText}${FOLD3_MARKER}${cleanFold3}` : cleanText;
  if (Array.isArray(specGroups) && specGroups.length > 0) {
    try {
      combined = `${combined}${SPECS_MARKER}${JSON.stringify(specGroups)}`;
    } catch {}
  }
  return combined;
}

export function decodeShopOrderNotes(rawNotes: string | null | undefined): {
  textNotes: string;
  fold3Notes: string;
  specGroups: ShopTailoringSpecGroup[];
} {
  const raw = String(rawNotes || '');
  let bodyPart = raw;
  let specGroups: ShopTailoringSpecGroup[] = [];
  const specIdx = raw.indexOf(SPECS_MARKER);
  if (specIdx >= 0) {
    bodyPart = raw.slice(0, specIdx);
    const jsonStr = raw.slice(specIdx + SPECS_MARKER.length).trim();
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) specGroups = parsed;
    } catch {}
  }
  const [fold2Part, fold3Part] = bodyPart.split(FOLD3_MARKER);
  return {
    textNotes: (fold2Part || '').trim(),
    fold3Notes: (fold3Part || '').trim(),
    specGroups,
  };
}

export interface QuickIntakePrintData {
  billNumber: string;
  rNo: string;
  oldRNo?: string;
  customerIntakeType: 'NEW' | 'EXISTING';
  date: string;
  dueDate: string;
  customerName: string;
  nickname?: string;
  relationshipType?: string;
  relationName?: string;
  phones: string[];
  address: string;
  section: 'BLOUSE' | 'CHUDIDAR';
  items: Array<{ label: string; quantity: number }>;
  specGroups?: ShopTailoringSpecGroup[];
  photos: Array<{ url: string; label?: string; kind?: 'MATERIAL' | 'DESIGN' }>;
  textNotes?: string;
  fold3Notes?: string;
  drawingPanels?: Array<{ label: string; dataUrl: string }>;
  handwrittenNoteUrl?: string;
  measurements?: Record<string, string>;
  measurementUnit?: 'in' | 'cm';
}

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const BLOUSE_MEASUREMENT_ROWS = [
  'Shoulder',
  'Upper Chest',
  'Lower Chest',
  'Upper Hip',
  'Blouse Height',
  'Sh to Centre',
  'Sh to Lower Chest',
  'Armhole',
  'Sleeve Length',
  'Sleeve Round',
  'Front Neck',
  'Back Neck',
];

const CHUDIDAR_MEASUREMENT_ROWS = [
  'Shoulder',
  'Upper Chest',
  'Lower Chest',
  'Waist',
  'Lower Hip / Seat',
  'Top Height',
  'Slit Height',
  'Armhole',
  'Sleeve Length',
  'Sleeve Round',
  'Front Neck',
  'Back Neck',
  'Bottom Height',
  'Bottom Round',
];

const MEAS_ROW_KEYS: Record<string, string[]> = {
  'Shoulder': ['shoulder', '01', 'body_01'],
  'Upper Chest': ['upperChest', 'upper_chest', 'chest', '02', 'body_02'],
  'Lower Chest': ['lowerChest', 'lower_chest', '03', 'body_03'],
  'Upper Hip': ['upperHip', 'upper_hip', '04', 'body_04'],
  'Waist': ['waist', '05', 'body_05'],
  'Lower Hip / Seat': ['lowerHip', 'lower_hip', 'hip', 'seat', '06', 'body_06'],
  'Blouse Height': ['blouseHeight', 'blouse_height', '08', 'body_08'],
  'Top Height': ['topHeight', 'top_height', 'kurthiHeight', 'kurthi_top_kt', '11'],
  'Slit Height': ['slitHeight', 'slit_height', '12'],
  'Sh to Centre': ['shToCentre', 'sh_to_centre', 'shoulderToApex', '09', 'body_09'],
  'Sh to Lower Chest': ['shToLowerChest', 'sh_to_lower_chest', '10', 'body_10'],
  'Armhole': ['armhole', '20', 'body_20'],
  'Sleeve Length': ['sleeveLength', 'sleeve_length', 'sl1', 'sl2', 'sl3', 'sl4', 'sl5', 'SL1', 'SL2', 'SL3', 'SL4', 'SL5'],
  'Sleeve Round': ['sleeveRound', 'sleeve_round', 'armRound'],
  'Front Neck': ['frontNeckHeight', 'front_neck_height', 'frontNeck', '22', 'body_22'],
  'Back Neck': ['backNeckHeight', 'back_neck_height', 'backNeck', '23', 'body_23'],
  'Bottom Height': ['bottomHeight', 'bottom_height', 'pantLength'],
  'Bottom Round': ['bottomRound', 'bottom_round', 'ankleRound'],
};

function resolveMeasRowValue(meas: Record<string, string> | undefined, label: string): string {
  if (!meas || typeof meas !== 'object') return '';
  const candidates = MEAS_ROW_KEYS[label] || [label];
  for (const k of candidates) {
    const raw = meas[k];
    if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
      return String(raw).trim();
    }
  }
  const lowerLabel = label.toLowerCase();
  for (const [k, v] of Object.entries(meas)) {
    if (k.toLowerCase() === lowerLabel && v !== undefined && v !== null && String(v).trim() !== '') {
      return String(v).trim();
    }
  }
  return '';
}

export function printOrderIntakeThreeFold(data: QuickIntakePrintData): void {
  const activeItems = data.items.filter((i) => i.quantity > 0);
  const totalQty = activeItems.reduce((sum, i) => sum + i.quantity, 0);
  const measFields = data.section === 'CHUDIDAR' ? CHUDIDAR_MEASUREMENT_ROWS : BLOUSE_MEASUREMENT_ROWS;
  const accent = data.section === 'CHUDIDAR' ? '#1d4ed8' : '#b91c1c';
  const softBg = data.section === 'CHUDIDAR' ? '#eff6ff' : '#fef2f2';

  const pairCols =
    activeItems.length <= 1
      ? 1
      : activeItems.length <= 4
        ? 2
        : activeItems.length <= 9
          ? 3
          : 4;
  const totalCols = pairCols * 2;
  const rowCount = Math.max(1, Math.ceil(activeItems.length / pairCols));
  const isDense = activeItems.length >= 10;
  const hdrFont = isDense ? '7.2pt' : pairCols === 3 ? '7.8pt' : '8.4pt';
  const itemFont = isDense ? '7.8pt' : pairCols === 3 ? '8.5pt' : '9.2pt';
  const qtyFont = isDense ? '8.4pt' : pairCols === 3 ? '9.2pt' : '9.8pt';
  const cellPad = isDense ? '0.6mm 1.1mm' : '0.9mm 1.6mm';
  const qtyWidth = isDense ? '9mm' : pairCols === 3 ? '11mm' : '14mm';

  const itemHeaderHtml = Array.from({ length: pairCols })
    .map(
      () => `
        <th style="border:1px solid #111;padding:${cellPad};text-align:left;font-size:${hdrFont};font-weight:900;color:${accent};">ITEM</th>
        <th style="border:1px solid #111;padding:${cellPad};text-align:center;font-size:${hdrFont};font-weight:900;color:${accent};width:${qtyWidth};">QTY</th>`
    )
    .join('');

  const itemRowsHtml =
    activeItems.length > 0
      ? Array.from({ length: rowCount })
          .map((_, rIdx) => {
            const cells = Array.from({ length: pairCols })
              .map((__, cIdx) => {
                const item = activeItems[rIdx * pairCols + cIdx];
                if (!item) {
                  return `<td style="border:1px solid #111;padding:${cellPad};"></td><td style="border:1px solid #111;padding:${cellPad};"></td>`;
                }
                return `
                  <td style="border:1px solid #111;padding:${cellPad};font-size:${itemFont};font-weight:700;word-break:break-word;">${esc(item.label)}</td>
                  <td style="border:1px solid #111;padding:${cellPad};font-size:${qtyFont};font-weight:900;text-align:center;width:${qtyWidth};">${item.quantity}</td>`;
              })
              .join('');
            return `<tr>${cells}</tr>`;
          })
          .join('')
      : `<tr><td colspan="${totalCols}" style="border:1px solid #111;padding:1.5mm;text-align:center;color:#666;">No items selected</td></tr>`;

  const unitSuffix = data.measurementUnit === 'cm' ? ' cm' : '"';
  const measRowsHtml = measFields
    .map((label) => {
      const val = resolveMeasRowValue(data.measurements, label);
      return `
      <tr>
        <td style="border:1px solid #222;padding:0.9mm 1.8mm;font-size:8pt;font-weight:700;color:#111;width:58%;">${esc(label)}</td>
        <td style="border:1px solid #222;padding:0.9mm 1.8mm;height:5.3mm;background:#fff;text-align:center;font-size:8.6pt;font-weight:900;color:#111;">${val ? `${esc(val)}${unitSuffix}` : ''}</td>
      </tr>`;
    })
    .join('');

  const rNoBadge =
    data.customerIntakeType === 'EXISTING'
      ? `<span style="display:inline-block;margin-left:4px;padding:0.5px 5px;border:1px solid #1d4ed8;border-radius:3px;font-size:7.5pt;font-weight:900;color:#1e3a8a;background:#eff6ff;">EXISTING</span>`
      : `<span style="display:inline-block;margin-left:4px;padding:0.5px 5px;border:1px solid #047857;border-radius:3px;font-size:7.5pt;font-weight:900;color:#065f46;background:#ecfdf5;">NEW</span>`;

  const oldRNoHtml =
    data.customerIntakeType === 'EXISTING' && data.oldRNo
      ? ` <span style="font-size:8.5pt;font-weight:800;color:#111;">(Old: ${esc(data.oldRNo)})</span>`
      : '';

  const decodedFromText = decodeShopOrderNotes(data.textNotes);
  const decodedFromFold3 = decodeShopOrderNotes(data.fold3Notes);
  const effectiveSpecGroups: ShopTailoringSpecGroup[] =
    Array.isArray(data.specGroups) && data.specGroups.length > 0
      ? data.specGroups
      : decodedFromText.specGroups.length > 0
        ? decodedFromText.specGroups
        : decodedFromFold3.specGroups;
  const cleanTextNotes = decodedFromText.textNotes;
  const cleanFold3Notes = [decodedFromText.fold3Notes, decodedFromFold3.textNotes, decodedFromFold3.fold3Notes]
    .filter(Boolean)
    .join('\n')
    .trim();
  const combinedWritingNotes = [cleanTextNotes, cleanFold3Notes].filter(Boolean).join('\n').trim();

  const hasSpecTable = effectiveSpecGroups.length > 0;
  const specDense = effectiveSpecGroups.length >= 6;
  const specFont = specDense ? '7.8pt' : effectiveSpecGroups.length >= 4 ? '8.4pt' : '9pt';
  const specNoteFont = specDense ? '7.2pt' : '7.8pt';
  const specPad = specDense ? '1mm 1.5mm' : '1.4mm 1.8mm';

  const specTableHtml = hasSpecTable
    ? `<div style="display:flex;flex-direction:column;gap:${specDense ? '1mm' : '1.5mm'};width:100%;">
        ${effectiveSpecGroups
          .map((g, gIdx) => {
            const qty = Math.max(1, Number(g.quantity || 1));
            const baseUnit =
              data.section === 'CHUDIDAR'
                ? qty === 1
                  ? 'Kurti'
                  : 'Kurtis'
                : qty === 1
                  ? 'Blouse'
                  : 'Blouses';
            const liningText =
              g.liningMaterial && g.lining !== 'No Lining'
                ? `${g.lining} (${g.liningMaterial})`
                : g.lining;
            const mainParts = [liningText, g.cutType, g.sleeve, g.neckPreset]
              .map((s) => String(s || '').trim())
              .filter(Boolean);
            const extraParts: string[] = [];
            if (g.frontNeckDetail?.trim()) extraParts.push(`Front: ${g.frontNeckDetail.trim()}`);
            if (g.backNeckDetail?.trim()) extraParts.push(`Back: ${g.backNeckDetail.trim()}`);
            if (g.neckDetail?.trim()) extraParts.push(g.neckDetail.trim());
            if (g.notes?.trim()) extraParts.push(g.notes.trim());

            const rawLabel = String(g.pieceLabel || '').trim();
            const isDefaultLabel =
              !rawLabel ||
              /^(blouse|kurti\s*\/\s*top)\s*(group)?\s*\d+$/i.test(rawLabel);
            const headingPrefix = isDefaultLabel
              ? `Category ${gIdx + 1} (${qty} ${baseUnit})`
              : `Category ${gIdx + 1} · ${rawLabel} (${qty} ${baseUnit})`;

            return `
              <div style="border:1px solid #111;border-radius:3px;padding:${specPad};background:${gIdx % 2 === 0 ? '#fff' : '#fafafa'};line-height:1.38;word-break:break-word;">
                <div style="font-size:${specFont};color:#111;">
                  <span style="font-weight:900;color:${accent};">${esc(headingPrefix)} - </span>
                  <span style="font-weight:700;">${esc(mainParts.join(', ') || '—')}</span>
                </div>
                ${
                  extraParts.length > 0
                    ? `<div style="margin-top:0.5mm;font-size:${specNoteFont};font-weight:700;color:#333;">
                        <span style="font-weight:900;color:${accent};">Notes:</span> ${esc(extraParts.join(', '))}
                      </div>`
                    : ''
                }
              </div>`;
          })
          .join('')}
      </div>`
    : '';

  const activeDrawings = (data.drawingPanels || []).filter((d) => Boolean(d?.dataUrl));
  const unifiedFold2Sketch =
    activeDrawings.length === 1 &&
    (activeDrawings[0].label === 'Fold 2 Sketch' || activeDrawings[0].dataUrl.startsWith('data:image/png'))
      ? activeDrawings[0]
      : null;
  const drawingCols = activeDrawings.length <= 1 ? 1 : activeDrawings.length <= 4 ? 2 : 3;
  const drawingMaxH = activeDrawings.length <= 1 ? '56mm' : activeDrawings.length <= 2 ? '42mm' : '28mm';
  const fold2DrawingsHtml =
    activeDrawings.length > 0 && !unifiedFold2Sketch
      ? `<div style="display:grid;grid-template-columns:repeat(${drawingCols},minmax(0,1fr));gap:1.5mm;width:100%;margin-top:${combinedWritingNotes ? '1.5mm' : '0'};flex:1;min-height:0;align-content:start;">
          ${activeDrawings
            .map(
              (d, idx) => `
            <div style="border:1px solid #cbd5e1;border-radius:3px;padding:1mm;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;">
              <div style="font-size:6.5pt;font-weight:900;color:#444;text-transform:uppercase;width:100%;text-align:left;margin-bottom:0.5mm;">${esc(d.label || `Sketch ${idx + 1}`)}</div>
              <img src="${esc(d.dataUrl)}" alt="${esc(d.label || `Sketch ${idx + 1}`)}" style="width:100%;max-height:${drawingMaxH};object-fit:contain;display:block;" />
            </div>`
            )
            .join('')}
        </div>`
      : '';

  const notesAndDrawingsHtml = `
    <div style="position:relative;flex:1;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;overflow:hidden;gap:1mm;padding:1mm 0.5mm;">
      ${
        combinedWritingNotes
          ? `<div style="position:relative;z-index:1;padding:1mm 1.5mm;font-size:8.8pt;line-height:1.42;font-weight:700;color:#111;white-space:pre-wrap;word-break:break-word;width:100%;text-align:left;${fold2DrawingsHtml ? 'border-bottom:1px dashed #cbd5e1;padding-bottom:1.5mm;' : ''}">${esc(combinedWritingNotes)}</div>`
          : ''
      }
      ${
        unifiedFold2Sketch
          ? `<img src="${esc(unifiedFold2Sketch.dataUrl)}" alt="Writing Notes & Sketch" style="position:absolute;inset:0;z-index:2;width:100%;height:100%;object-fit:contain;pointer-events:none;display:block;" />`
          : ''
      }
      ${fold2DrawingsHtml}
      ${
        !combinedWritingNotes && activeDrawings.length === 0 && data.handwrittenNoteUrl
          ? `<img src="${esc(data.handwrittenNoteUrl)}" alt="Handwritten Tailoring Notes" style="width:100%;height:100%;object-fit:contain;display:block;" />`
          : ''
      }
    </div>
  `;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Order Intake Three-Fold #${esc(data.billNumber)}</title>
  <style>
    @page { size: A4 portrait; margin: 5mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; }
    .sheet { width: 200mm; margin: 0 auto; }
    .fold { border: 1.5px solid #111; padding: 2.8mm; position: relative; }
    .fold-1 { height: ${hasSpecTable ? '95mm' : '108mm'}; overflow: hidden; }
    .fold-2 { height: ${hasSpecTable ? '103mm' : '108mm'}; border-top: 1.5px dashed #555; margin-top: 1.5mm; display: flex; flex-direction: column; overflow: hidden; }
    .fold-3 { height: ${hasSpecTable ? '82mm' : '64mm'}; border-top: 1.5px dashed #555; margin-top: 1.5mm; display: flex; flex-direction: column; overflow: hidden; }
    .shop-hdr { text-align: center; border-bottom: 1.5px solid #111; padding-bottom: 1.5mm; margin-bottom: 2mm; }
    .shop-name { font-size: 14pt; font-weight: 900; color: ${accent}; letter-spacing: 0.6px; }
    .shop-sub { font-size: 8.5pt; color: #444; font-weight: 600; }
    table.info { width: 100%; border-collapse: collapse; table-layout: fixed; }
    table.info td { border: 1px solid #111; padding: 1.1mm 2mm; font-size: 9.2pt; vertical-align: middle; }
    .lbl { font-weight: 900; color: #111; background: #fafafa; white-space: nowrap; }
    .red { color: ${accent}; font-weight: 900; }
    .fold2-grid { display: flex; gap: 2.5mm; flex: 1; margin-top: 1.2mm; min-height: 0; }
    .fold2-left { flex: ${hasSpecTable ? '1.35' : '1.08'}; border: 1.2px solid #111; padding: 1.6mm; overflow: hidden; }
    .fold2-right { flex: ${hasSpecTable ? '0.65' : '0.92'}; border: 1.2px solid #111; padding: 1.4mm; display: flex; flex-direction: column; justify-content: flex-start; gap: 1mm; overflow: hidden; }
    .sec-title { font-size: 8.4pt; font-weight: 900; letter-spacing: 0.4px; color: ${accent}; border-bottom: 1px solid #111; padding-bottom: 0.9mm; margin-bottom: 1.2mm; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="sheet">
    <!-- FOLD 1: FILLED ORDER INTAKE DETAILS -->
    <div class="fold fold-1">
      <div class="shop-hdr">
        <div class="shop-name">GIRIRAJ CITY GARMENTS</div>
        <div class="shop-sub">Ladies Tailoring &amp; Garments — ${data.section === 'CHUDIDAR' ? 'CHUDIDAR / KURTHI' : 'BLOUSE / SAREE'} ORDER INTAKE</div>
      </div>

      <table class="info">
        <tr>
          <td class="lbl" style="width:22mm;">BILL NO :</td>
          <td style="width:36mm;font-weight:900;">${esc(data.billNumber)}</td>
          <td class="lbl" style="width:16mm;">R.NO :</td>
          <td style="width:62mm;"><span class="red">${esc(data.rNo || '—')}</span>${rNoBadge}${oldRNoHtml}</td>
          <td class="lbl" style="width:14mm;">DATE :</td>
          <td style="font-weight:700;font-size:8.8pt;">${esc(data.date)}</td>
        </tr>
        <tr>
          <td class="lbl">NAME :</td>
          <td colspan="3"><span class="red" style="font-size:10.5pt;">${esc(data.customerName)}</span>${data.nickname ? ` <span style="font-weight:700;color:#444;">(${esc(data.nickname)})</span>` : ''}</td>
          <td class="lbl">DUE :</td>
          <td style="font-weight:900;color:${accent};">${esc(data.dueDate || '—')}</td>
        </tr>
        ${
          data.relationName
            ? `<tr>
          <td class="lbl">${esc(data.relationshipType || 'D/O')} :</td>
          <td colspan="5" style="font-weight:700;">${esc(data.relationName)}</td>
        </tr>`
            : ''
        }
        <tr>
          <td class="lbl">PHONE :</td>
          <td colspan="5" style="font-weight:800;font-size:10.5pt;">${esc(data.phones.filter(Boolean).join(', ') || '—')}</td>
        </tr>
        ${
          data.address
            ? `<tr>
          <td class="lbl">ADDRESS :</td>
          <td colspan="5" style="font-size:9pt;font-weight:600;">${esc(data.address)}</td>
        </tr>`
            : ''
        }
      </table>

      <table style="width:100%;border-collapse:collapse;margin-top:1.5mm;">
        <thead>
          <tr style="background:${softBg};">
            ${itemHeaderHtml}
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
          <tr style="background:${softBg};">
            <td colspan="${totalCols - 1}" style="border:1px solid #111;padding:1mm 1.8mm;font-size:8.8pt;font-weight:900;color:${accent};">TOTAL QUANTITY</td>
            <td style="border:1px solid #111;padding:1mm 1.2mm;font-size:10pt;font-weight:900;text-align:center;">${totalQty}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- FOLD 2: TAILORING SPECIFICATIONS TABLE (OR NOTES) & MEASUREMENTS -->
    <div class="fold fold-2">
      <div class="sec-title">
        <span>${hasSpecTable ? 'TAILORING SPECIFICATIONS &amp; CUTTING INSTRUCTIONS' : 'FOLD 2 — TAILORING NOTES &amp; DRAWINGS'}</span>
        <span>MEASUREMENTS (${data.section === 'CHUDIDAR' ? 'CHUDIDAR / KURTHI' : 'BLOUSE'}) :</span>
      </div>
      <div class="fold2-grid">
        <div class="fold2-left" style="position:relative;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;overflow:hidden;gap:1mm;">
          ${hasSpecTable ? specTableHtml : notesAndDrawingsHtml}
        </div>
        <div class="fold2-right" style="padding:1.2mm;overflow:hidden;justify-content:flex-start;">
          <table style="width:100%;border-collapse:collapse;table-layout:fixed;">
            <tbody>
              ${measRowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- FOLD 3: WRITING NOTES & DRAWINGS (replaces old Fold 3) -->
    <div class="fold fold-3">
      <div style="display:flex;justify-content:space-between;font-size:9pt;font-weight:900;border-bottom:1px solid #111;padding-bottom:1.2mm;">
        <span>${hasSpecTable ? 'WRITING NOTES &amp; DRAWINGS — ' : ''}NAME : <span class="red">${esc(data.customerName)}</span></span>
        <span>R.NO : <span class="red">${esc(data.rNo || '—')}</span>${oldRNoHtml}</span>
        <span>DUE : ${esc(data.dueDate || '—')}</span>
      </div>
      ${
        hasSpecTable
          ? notesAndDrawingsHtml
          : `<div style="flex:1;overflow:hidden;padding:2mm 1mm;">
              ${
                cleanFold3Notes
                  ? `<div style="font-size:9.5pt;line-height:1.45;font-weight:700;color:#111;white-space:pre-wrap;word-break:break-word;text-align:left;">${esc(cleanFold3Notes)}</div>`
                  : ''
              }
            </div>`
      }
    </div>
  </div>
</body>
</html>`;

  printHtmlDocument(html);
}

export function printOrderIntakePhotosSheet(data: QuickIntakePrintData): void {
  type CombinedSheetItem = {
    url: string;
    tag: 'DRAWING' | 'DESIGN IMAGE' | 'MATERIAL IMAGE';
    categoryBadge?: string;
    note: string;
    isDrawing: boolean;
  };

  // Map category group photos to their Category Number (Category 1, Category 2, ...)
  const decodedFromText = decodeShopOrderNotes(data.textNotes);
  const decodedFromFold3 = decodeShopOrderNotes(data.fold3Notes);
  const effectiveSpecGroups: ShopTailoringSpecGroup[] =
    Array.isArray(data.specGroups) && data.specGroups.length > 0
      ? data.specGroups
      : decodedFromText.specGroups.length > 0
        ? decodedFromText.specGroups
        : decodedFromFold3.specGroups;

  const urlToCatInfo = new Map<string, { badge: string; caption: string }>();
  effectiveSpecGroups.forEach((g, gIdx) => {
    const qty = Math.max(1, Number(g.quantity || 1));
    const unit =
      data.section === 'CHUDIDAR'
        ? qty === 1
          ? 'Kurti'
          : 'Kurtis'
        : qty === 1
          ? 'Blouse'
          : 'Blouses';
    const badge = `CATEGORY ${gIdx + 1}`;
    const summary = [g.lining, g.cutType, g.sleeve, g.neckPreset].filter(Boolean).join(', ');
    const caption = `Category ${gIdx + 1} (${qty} ${unit})${summary ? ` - ${summary}` : ''}`;
    (Array.isArray(g.photoUrls) ? g.photoUrls : []).forEach((u) => {
      if (u) urlToCatInfo.set(u, { badge, caption });
    });
  });

  const photoItems: CombinedSheetItem[] = (data.photos || [])
    .filter((p) => Boolean(p.url))
    .map((p, idx) => {
      const rawLabel = String(p.label || '').trim();
      const lower = rawLabel.toLowerCase();
      const isDesign =
        p.kind === 'DESIGN' ||
        lower.includes('design') ||
        lower.includes('whatsapp') ||
        lower.includes('ref');
      const tag: 'DESIGN IMAGE' | 'MATERIAL IMAGE' = isDesign ? 'DESIGN IMAGE' : 'MATERIAL IMAGE';
      const catInfo = urlToCatInfo.get(p.url);
      const labelCatMatch = rawLabel.match(/category\s*(\d+)/i);
      const categoryBadge = catInfo?.badge || (labelCatMatch ? `CATEGORY ${labelCatMatch[1]}` : undefined);
      const note =
        catInfo?.caption ||
        rawLabel ||
        `${tag === 'DESIGN IMAGE' ? 'Design Reference' : 'Material Photo'} #${idx + 1}`;
      return {
        url: p.url,
        tag,
        categoryBadge,
        note,
        isDrawing: false,
      };
    });

  const drawingItems: CombinedSheetItem[] = (data.drawingPanels || [])
    .filter((d) => Boolean(d.dataUrl))
    .map((d, idx) => ({
      url: d.dataUrl,
      tag: 'DRAWING' as const,
      note: String(d.label || '').trim() || `Design Sketch #${idx + 1}`,
      isDrawing: true,
    }));

  const combined: CombinedSheetItem[] = [...photoItems, ...drawingItems];
  if (combined.length === 0) return;

  // 6 items per A4 portrait sheet (2 columns x 3 rows)
  const pages: CombinedSheetItem[][] = [];
  for (let i = 0; i < combined.length; i += 6) {
    pages.push(combined.slice(i, i + 6));
  }

  const badgeColors: Record<CombinedSheetItem['tag'], { bg: string; fg: string }> = {
    'DRAWING': { bg: '#080808', fg: '#E8CC86' },
    'DESIGN IMAGE': { bg: '#9F1239', fg: '#FFFFFF' },
    'MATERIAL IMAGE': { bg: '#065F46', fg: '#FFFFFF' },
  };

  const pagesHtml = pages
    .map(
      (pageItems, pageIdx) => `
      <div class="photo-page">
        <div class="page-hdr">
          <div>
            <strong style="font-size:11.5pt;color:#080808;">GIRIRAJ CITY GARMENTS — IMAGES &amp; DRAWINGS REFERENCE SHEET (6 / A4)</strong>
            <div style="font-size:8.8pt;color:#444;margin-top:0.8mm;">
              <strong>Customer:</strong> ${esc(data.customerName)}${data.nickname ? ` (${esc(data.nickname)})` : ''} ·
              <strong>Bill No:</strong> #${esc(data.billNumber)} ·
              <strong>R.NO:</strong> ${esc(data.rNo || '—')}${data.oldRNo ? ` (Old: ${esc(data.oldRNo)})` : ''} ·
              <strong>Due:</strong> ${esc(data.dueDate || '—')}
            </div>
          </div>
          <div style="font-size:8.8pt;font-weight:800;color:#444;">Page ${pageIdx + 1} / ${pages.length}</div>
        </div>
        <div class="photo-grid">
          ${pageItems
            .map((item, idx) => {
              const colors = badgeColors[item.tag];
              return `
            <div class="photo-card">
              <div class="photo-top">
                <div style="display:flex;align-items:center;gap:1.5mm;flex-wrap:wrap;">
                  ${
                    item.categoryBadge
                      ? `<span class="tag-pill" style="background:#b91c1c;color:#fff;">${esc(item.categoryBadge)}</span>`
                      : ''
                  }
                  <span class="tag-pill" style="background:${colors.bg};color:${colors.fg};">${item.tag}</span>
                </div>
                <span class="idx-lbl">#${pageIdx * 6 + idx + 1}</span>
              </div>
              <div class="photo-frame ${item.isDrawing ? 'is-drawing' : ''}">
                <img src="${esc(item.url)}" alt="${esc(item.note)}" />
              </div>
              <div class="photo-cap">${esc(item.note)}</div>
            </div>`;
            })
            .join('')}
        </div>
      </div>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Images & Drawings Sheet #${esc(data.billNumber)}</title>
  <style>
    @page { size: A4 portrait; margin: 7mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; }
    .photo-page { width: 196mm; height: 278mm; max-height: 278mm; overflow: hidden; margin: 0 auto; display: flex; flex-direction: column; break-inside: avoid; page-break-inside: avoid; page-break-after: always; }
    .photo-page:last-child { page-break-after: auto; }
    .page-hdr { flex: 0 0 auto; display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1.5px solid #111; padding-bottom: 1.5mm; margin-bottom: 2.5mm; }
    .photo-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(3, minmax(0, 1fr)); gap: 3mm; }
    .photo-card { min-height: 0; border: 1.2px solid #222; border-radius: 2.5mm; overflow: hidden; display: flex; flex-direction: column; background: #fff; break-inside: avoid; page-break-inside: avoid; }
    .photo-top { flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; padding: 1mm 2mm; background: #f8f6f1; border-bottom: 1px solid #ddd; }
    .tag-pill { display: inline-block; padding: 0.5mm 2mm; border-radius: 1.2mm; font-size: 7.2pt; font-weight: 900; letter-spacing: 0.4px; }
    .idx-lbl { font-size: 7.5pt; font-weight: 800; color: #555; }
    .photo-frame { flex: 1; min-height: 0; width: 100%; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #111; }
    .photo-frame.is-drawing { background: #fff; padding: 1mm; }
    .photo-frame img { width: 100%; height: 100%; object-fit: contain; display: block; }
    .photo-cap { flex: 0 0 auto; padding: 1.2mm 2mm; font-size: 8.2pt; font-weight: 800; text-align: center; border-top: 1px solid #ddd; background: #fff; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;

  printHtmlDocument(html);
}

export function printOrderIntakeDrawings(data: QuickIntakePrintData): void {
  const drawings = (data.drawingPanels || []).filter((d) => Boolean(d.dataUrl));
  if (drawings.length === 0) return;

  // Single garment drawing -> A6 Portrait (105mm x 148mm)
  if (drawings.length === 1) {
    const d = drawings[0];
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Design Sketch #${esc(data.billNumber)} — ${esc(d.label)}</title>
  <style>
    @page { size: A6 portrait; margin: 4mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; }
    .a6-sheet { width: 97mm; height: 140mm; max-height: 140mm; overflow: hidden; margin: 0 auto; display: flex; flex-direction: column; border: 1.5px solid #111; border-radius: 2mm; padding: 2.5mm; }
    .hdr { border-bottom: 1.2px solid #111; padding-bottom: 1.5mm; margin-bottom: 2mm; }
    .title { font-size: 9.5pt; font-weight: 900; letter-spacing: 0.3px; }
    .meta { font-size: 7.5pt; color: #333; margin-top: 0.8mm; line-height: 1.3; }
    .badge { display: inline-block; margin-top: 1.2mm; padding: 0.6mm 2mm; background: #111; color: #fff; font-size: 8pt; font-weight: 900; border-radius: 1.5mm; }
    .canvas-box { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; background: #fff; overflow: hidden; }
    .canvas-box img { width: 100%; height: 100%; object-fit: contain; display: block; }
  </style>
</head>
<body>
  <div class="a6-sheet">
    <div class="hdr">
      <div class="title">GIRIRAJ CITY GARMENTS — DESIGN SKETCH</div>
      <div class="meta">
        <strong>Bill:</strong> #${esc(data.billNumber)} · <strong>R.NO:</strong> ${esc(data.rNo || '—')}<br/>
        <strong>Customer:</strong> ${esc(data.customerName)} · <strong>Due:</strong> ${esc(data.dueDate || '—')}
      </div>
      <div class="badge">${esc(d.label)}</div>
    </div>
    <div class="canvas-box">
      <img src="${esc(d.dataUrl)}" alt="${esc(d.label)}" />
    </div>
  </div>
</body>
</html>`;
    printHtmlDocument(html);
    return;
  }

  // Multiple garment drawings -> 6-in-1 on A4 Portrait (2 cols x 3 rows square grid per sheet)
  const pages: Array<Array<{ label: string; dataUrl: string }>> = [];
  for (let i = 0; i < drawings.length; i += 6) {
    pages.push(drawings.slice(i, i + 6));
  }

  const pagesHtml = pages
    .map(
      (pageDrawings, pageIdx) => `
      <div class="draw-page">
        <div class="page-hdr">
          <div>
            <strong style="font-size:12pt;color:#080808;">GIRIRAJ CITY GARMENTS — GARMENT DESIGN SKETCHES</strong>
            <div style="font-size:9pt;color:#444;margin-top:1mm;">
              <strong>Customer:</strong> ${esc(data.customerName)}${data.nickname ? ` (${esc(data.nickname)})` : ''} ·
              <strong>Bill No:</strong> #${esc(data.billNumber)} ·
              <strong>R.NO:</strong> ${esc(data.rNo || '—')}${data.oldRNo ? ` (Old: ${esc(data.oldRNo)})` : ''} ·
              <strong>Due:</strong> ${esc(data.dueDate || '—')}
            </div>
          </div>
          <div style="font-size:9pt;font-weight:800;color:#444;">Page ${pageIdx + 1} / ${pages.length}</div>
        </div>
        <div class="draw-grid">
          ${pageDrawings
            .map(
              (d) => `
            <div class="draw-card">
              <div class="draw-cap">${esc(d.label)}</div>
              <div class="draw-frame">
                <img src="${esc(d.dataUrl)}" alt="${esc(d.label)}" />
              </div>
            </div>`
            )
            .join('')}
        </div>
      </div>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Design Sketches #${esc(data.billNumber)}</title>
  <style>
    @page { size: A4 portrait; margin: 6mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; }
    .draw-page { width: 198mm; height: 270mm; max-height: 270mm; overflow: hidden; margin: 0 auto; display: flex; flex-direction: column; break-inside: avoid; page-break-inside: avoid; page-break-after: always; }
    .draw-page:last-child { page-break-after: auto; }
    .page-hdr { flex: 0 0 auto; display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1.5px solid #111; padding-bottom: 1.8mm; margin-bottom: 3mm; }
    .draw-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(3, minmax(0, 1fr)); gap: 3.5mm; }
    .draw-card { min-height: 0; border: 1.4px solid #111; border-radius: 3mm; overflow: hidden; display: flex; flex-direction: column; background: #fff; break-inside: avoid; page-break-inside: avoid; }
    .draw-cap { flex: 0 0 auto; padding: 1.5mm 2.5mm; font-size: 9.5pt; font-weight: 900; text-align: left; border-bottom: 1.2px solid #111; background: #f5f5f5; line-height: 1.2; }
    .draw-frame { flex: 1; min-height: 0; width: 100%; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #fff; padding: 1.5mm; }
    .draw-frame img { width: 100%; height: 100%; object-fit: contain; display: block; }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;

  printHtmlDocument(html);
}
