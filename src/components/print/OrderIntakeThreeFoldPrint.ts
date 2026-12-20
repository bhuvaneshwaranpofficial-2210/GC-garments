import { printHtmlDocument } from '../../utils/printHtmlDocument';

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
  photos: Array<{ url: string; label?: string }>;
  textNotes?: string;
  drawingPanels?: Array<{ label: string; dataUrl: string }>;
  handwrittenNoteUrl?: string;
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

  const measRowsHtml = measFields
    .map(
      (label) => `
      <tr>
        <td style="border:1px solid #222;padding:1mm 1.8mm;font-size:8.2pt;font-weight:700;color:#111;width:58%;">${esc(label)}</td>
        <td style="border:1px solid #222;padding:1mm 1.8mm;height:5.4mm;background:#fff;"></td>
      </tr>`
    )
    .join('');

  const rNoBadge =
    data.customerIntakeType === 'EXISTING'
      ? `<span style="display:inline-block;margin-left:4px;padding:0.5px 5px;border:1px solid #1d4ed8;border-radius:3px;font-size:7.5pt;font-weight:900;color:#1e3a8a;background:#eff6ff;">EXISTING</span>`
      : `<span style="display:inline-block;margin-left:4px;padding:0.5px 5px;border:1px solid #047857;border-radius:3px;font-size:7.5pt;font-weight:900;color:#065f46;background:#ecfdf5;">NEW</span>`;

  const oldRNoHtml =
    data.customerIntakeType === 'EXISTING' && data.oldRNo
      ? ` <span style="font-size:8.5pt;font-weight:800;color:#111;">(Old: ${esc(data.oldRNo)})</span>`
      : '';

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
    .fold { border: 1.5px solid #111; padding: 3mm; position: relative; }
    .fold-1 { min-height: 92mm; }
    .fold-2 { height: 102mm; border-top: 1.5px dashed #555; margin-top: 1.5mm; display: flex; flex-direction: column; }
    .fold-3 { height: 86mm; border-top: 1.5px dashed #555; margin-top: 1.5mm; display: flex; flex-direction: column; }
    .shop-hdr { text-align: center; border-bottom: 1.5px solid #111; padding-bottom: 1.5mm; margin-bottom: 2mm; }
    .shop-name { font-size: 14pt; font-weight: 900; color: ${accent}; letter-spacing: 0.6px; }
    .shop-sub { font-size: 8.5pt; color: #444; font-weight: 600; }
    table.info { width: 100%; border-collapse: collapse; table-layout: fixed; }
    table.info td { border: 1px solid #111; padding: 1.2mm 2mm; font-size: 9.5pt; vertical-align: middle; }
    .lbl { font-weight: 900; color: #111; background: #fafafa; white-space: nowrap; }
    .red { color: ${accent}; font-weight: 900; }
    .fold2-grid { display: flex; gap: 2.5mm; flex: 1; margin-top: 1.5mm; }
    .fold2-left { flex: 1.08; border: 1.2px solid #111; padding: 2mm; }
    .fold2-right { flex: 0.92; border: 1.2px solid #111; padding: 1.8mm; display: flex; flex-direction: column; justify-content: space-between; gap: 1.5mm; }
    .sec-title { font-size: 8.5pt; font-weight: 900; letter-spacing: 0.4px; color: ${accent}; border-bottom: 1px solid #111; padding-bottom: 1mm; margin-bottom: 1.5mm; display: flex; justify-content: space-between; }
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

    <!-- FOLD 2: BLANK WRITING AREA + EXPANDED CONVERSION & MEASUREMENT BOXES -->
    <div class="fold fold-2">
      <div class="sec-title">
        <span>FOLD 2 — TAILORING NOTES (BLANK FOR HANDWRITING)</span>
        <span>OTHER INSTRUCTIONS :</span>
      </div>
      <div class="fold2-grid">
        <div class="fold2-left" style="display:flex;align-items:center;justify-content:center;overflow:hidden;">
          ${
            data.textNotes && data.textNotes.trim()
              ? `<div style="padding:2mm;font-size:9pt;line-height:1.4;font-weight:700;color:#111;white-space:pre-wrap;word-break:break-word;">${esc(data.textNotes.trim())}</div>`
              : data.handwrittenNoteUrl
                ? `<img src="${esc(data.handwrittenNoteUrl)}" alt="Handwritten Tailoring Notes" style="width:100%;height:100%;object-fit:contain;display:block;" />`
                : ''
          }
        </div>
        <div class="fold2-right">
          <div style="display:flex;align-items:stretch;gap:2.5mm;flex:1;">
            <!-- Compact Vertical FC / FH / SH / AH / BH -->
            <div style="width:24mm;display:flex;flex-direction:column;justify-content:space-between;gap:1.2mm;border-right:1.2px solid #111;padding-right:2mm;">
              ${['FC', 'FH', 'SH', 'AH', 'BH']
                .map(
                  (code) => `
                <div style="display:flex;align-items:center;gap:1.2mm;flex:1;">
                  <span style="width:7mm;font-size:8pt;font-weight:900;color:#111;">${code}</span>
                  <div style="flex:1;height:100%;min-height:7mm;border:1.1px solid #111;background:#fff;"></div>
                </div>`
                )
                .join('')}
            </div>

            <!-- Conversion Diagram (blank middle box) -->
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2mm;">
              <div style="width:74%;height:7.5mm;border:1.2px solid #111;background:#fff;"></div>
              <div style="width:74%;height:15mm;border:1.2px solid #111;background:#fff;"></div>
              <div style="width:100%;display:grid;grid-template-columns:repeat(5,1fr);border:1.2px solid #111;background:#fff;">
                <div style="height:9mm;border-right:1.1px solid #111;"></div>
                <div style="height:9mm;border-right:1.1px solid #111;"></div>
                <div style="height:9mm;border-right:1.1px solid #111;"></div>
                <div style="height:9mm;border-right:1.1px solid #111;"></div>
                <div style="height:9mm;"></div>
              </div>
              <div style="width:74%;height:9mm;border:1.2px solid #111;border-radius:3.5mm;background:#fff;"></div>
            </div>
          </div>

          <!-- Compact Bottom SL row with 5 boxes -->
          <div style="display:flex;align-items:center;gap:1.5mm;padding-top:1.2mm;border-top:1.1px solid #111;">
            <span style="width:7mm;font-size:8.2pt;font-weight:900;color:#111;">SL</span>
            <div style="flex:1;display:grid;grid-template-columns:repeat(5,1fr);border:1.2px solid #111;background:#fff;">
              <div style="height:8.5mm;border-right:1.1px solid #111;"></div>
              <div style="height:8.5mm;border-right:1.1px solid #111;"></div>
              <div style="height:8.5mm;border-right:1.1px solid #111;"></div>
              <div style="height:8.5mm;border-right:1.1px solid #111;"></div>
              <div style="height:8.5mm;"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- FOLD 3: COMPLETELY BLANK -->
    <div class="fold fold-3">
      <div style="display:flex;justify-content:space-between;font-size:9.5pt;font-weight:900;border-bottom:1px solid #111;padding-bottom:1.5mm;">
        <span>NAME : <span class="red">${esc(data.customerName)}</span></span>
        <span>R.NO : <span class="red">${esc(data.rNo || '—')}</span>${oldRNoHtml}</span>
        <span>DUE DATE : ${esc(data.dueDate || '—')}</span>
      </div>
      <div style="flex:1;"></div>
    </div>
  </div>
</body>
</html>`;

  printHtmlDocument(html);
}

export function printOrderIntakePhotosSheet(data: QuickIntakePrintData): void {
  const photos = data.photos.filter((p) => Boolean(p.url));
  if (photos.length === 0) return;

  const pages: Array<Array<{ url: string; label?: string }>> = [];
  for (let i = 0; i < photos.length; i += 4) {
    pages.push(photos.slice(i, i + 4));
  }

  const pagesHtml = pages
    .map(
      (pagePhotos, pageIdx) => `
      <div class="photo-page">
        <div class="page-hdr">
          <div>
            <strong style="font-size:12pt;color:#080808;">GIRIRAJ CITY GARMENTS — ORDER PHOTOS</strong>
            <div style="font-size:9pt;color:#444;margin-top:1mm;">
              <strong>Customer:</strong> ${esc(data.customerName)}${data.nickname ? ` (${esc(data.nickname)})` : ''} ·
              <strong>Bill No:</strong> #${esc(data.billNumber)} ·
              <strong>R.NO:</strong> ${esc(data.rNo || '—')}${data.oldRNo ? ` (Old: ${esc(data.oldRNo)})` : ''} ·
              <strong>Due:</strong> ${esc(data.dueDate || '—')}
            </div>
          </div>
          <div style="font-size:9pt;font-weight:800;color:#444;">Page ${pageIdx + 1} / ${pages.length}</div>
        </div>
        <div class="photo-grid">
          ${pagePhotos
            .map(
              (ph, idx) => `
            <div class="photo-card">
              <div class="photo-frame">
                <img src="${esc(ph.url)}" alt="Photo ${pageIdx * 4 + idx + 1}" />
              </div>
              <div class="photo-cap">Photo ${pageIdx * 4 + idx + 1}${ph.label ? ` — ${esc(ph.label)}` : ''}</div>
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
  <title>Order Photos #${esc(data.billNumber)}</title>
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; }
    .photo-page { width: 194mm; height: 266mm; max-height: 266mm; overflow: hidden; margin: 0 auto; display: flex; flex-direction: column; break-inside: avoid; page-break-inside: avoid; page-break-after: always; }
    .photo-page:last-child { page-break-after: auto; }
    .page-hdr { flex: 0 0 auto; display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1.5px solid #111; padding-bottom: 1.8mm; margin-bottom: 3mm; }
    .photo-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 4mm; }
    .photo-card { min-height: 0; border: 1.2px solid #222; border-radius: 3mm; overflow: hidden; display: flex; flex-direction: column; background: #fafafa; break-inside: avoid; page-break-inside: avoid; }
    .photo-frame { flex: 1; min-height: 0; width: 100%; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #111; }
    .photo-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .photo-cap { flex: 0 0 auto; padding: 1.4mm 2mm; font-size: 8.8pt; font-weight: 800; text-align: center; border-top: 1px solid #ddd; background: #fff; line-height: 1.2; }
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

  // Multiple garment drawings -> 4-in-1 on A4 Portrait (2x2 grid per sheet)
  const pages: Array<Array<{ label: string; dataUrl: string }>> = [];
  for (let i = 0; i < drawings.length; i += 4) {
    pages.push(drawings.slice(i, i + 4));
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
    .draw-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 4mm; }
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
