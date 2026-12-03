/**
 * CustomerBookingFormPrint
 *
 * Recreates the Giriraj City Garments physical booking worksheet for A4 portrait printing.
 * Three-Fold paper format:
 *   - FOLD 1 (Top Section - Enriched height ~110mm / +0.5 inch larger):
 *       * GIRIRAJ CITY GARMENTS heading in bold RED.
 *       * DUE DATE in bold black text.
 *       * ROW 1: BILL NO, S.NO (red), DATE.
 *       * ROW 2: NAME (red), R.NO (red), ADDRESS (takes place in the former phone number column).
 *       * ROW 3: FATHER NAME.
 *       * ROW 4: HUSBAND NAME (takes place directly below father name).
 *       * ROW 5: Large square ITEMS box on left, and P.NO (3 REG): box on right (in place of self/shop)
 *                with larger font size for phone numbers (up to 3 numbers).
 *       * ROW 6: NO. OF boxes:
 *                Row 1: TOPS, BOTTOM, DHUPATTA, NIGHTY
 *                Row 2: BLOWS, SAREE, FALLS, OTHERS
 *                All category names in clean BLACK.
 *   - FOLD 2 (Middle Section - Tailoring Details ~110mm):
 *       * Left half: LINING, SLEEVE (SL), BH, SLIT, FITTING (moved below slit).
 *       * Right half: OTHER INSTRUCTIONS (expanded full right half).
 *       * ZIP, NECK, BOTTOM removed as requested.
 *       * Clean blank handwriting lines.
 *   - FOLD 3 (Bottom Section ~67mm):
 *       * Auto-populated NAME (red), R.NO (red), DUE DATE (black), and 3-line SPECIAL WORKSHOP REMARKS / NOTES.
 */

import { Order } from '../types/order';
import { resolveSavedMeasurementValue } from '../data/longDressMeasurements';
import { formatDateDDMMYYYY } from '../utils/dateFormat';

export function buildBookingFormHTML(
  order?: Order | null,
  resolvedValues?: Record<string, string>,
  options?: { hideBottomFold?: boolean; includeReferenceImages?: boolean; mode?: 'BLOUSE' | 'KURTHI' }
): string {
  const c = order?.customer;
  const isKurthi = options?.mode === 'KURTHI' || options?.hideBottomFold === false;
  const primaryAccent = isKurthi ? '#1D4ED8' : '#dc2626';
  const borderMain = isKurthi ? '#1D4ED8' : '#000';
  const softBg = isKurthi ? '#EFF6FF' : '#f8fafc';

  const billNo      = c?.billNumber  || order?.id || '';
  const sNo         = order?.serialNumber || '';
  const date        = c?.date        || '';
  const name        = c?.customerName || '';
  const address     = c?.fullAddress || [
    c?.doorNo, c?.street, c?.areaLocation, c?.city,
    c?.state, c?.pinCode ? `PIN ${c.pinCode}` : ''
  ].filter(Boolean).join(', ');

  const fatherName  = c ? (c.relationshipType === 'D/O' ? (c.fatherName  || '') : (c.fatherName || '')) : '';
  const husbandName = c ? (c.relationshipType === 'W/O' ? (c.husbandName || '') : (c.husbandName || '')) : '';

  const rNo         = c?.customerId || '';
  const dueDate     = order?.billing?.dueDate ? formatDateDDMMYYYY(order.billing.dueDate, '') : '';

  const ws = isKurthi
    ? (order?.conversionRecords?.__WORKSHEET_KURTHI__ || order?.conversionRecords?.__WORKSHEET__ || {})
    : (order?.conversionRecords?.__WORKSHEET__ || {});
  const convMain = [
    { label: 'FC', val: ws.main_fc || ws.fc_box3 || '' },
    { label: 'FH', val: ws.main_fh || ws.fh_box3 || '' },
    { label: 'SH', val: ws.main_sh || ws.left_work_box || '' },
    { label: 'AH', val: ws.main_ah || ws.ah_work_box || '' },
    { label: 'BH', val: ws.main_bh || ws.bh_box || '' },
  ].filter((item) => item.val && String(item.val).trim() !== '');

  const convSleeves = [
    { label: 'S1', val: ws.main_s1 || ws.mid_box1 || (resolvedValues ? resolveSavedMeasurementValue(resolvedValues, 'S1', ['SL1']) : '') },
    { label: 'S2', val: ws.main_s2 || ws.mid_box2 || (resolvedValues ? resolveSavedMeasurementValue(resolvedValues, 'S2', ['SL2']) : '') },
    { label: 'S3', val: ws.main_s3 || ws.mid_box3 || (resolvedValues ? resolveSavedMeasurementValue(resolvedValues, 'S3', ['SL3']) : '') },
    { label: 'S4', val: ws.main_s4 || ws.mid_box4 || (resolvedValues ? resolveSavedMeasurementValue(resolvedValues, 'S4', ['SL4']) : '') },
    { label: 'S5', val: ws.main_s5 || ws.mid_box5 || (resolvedValues ? resolveSavedMeasurementValue(resolvedValues, 'S5', ['SL5']) : '') },
  ].filter((item) => item.val && String(item.val).trim() !== '');

  // Extract up to 3 recent / registered customer mobile numbers
  const allPhones: string[] = [];
  if (c?.primaryPhone && c.primaryPhone.trim()) {
    allPhones.push(c.primaryPhone.trim());
  }
  if (c?.secondaryPhone && c.secondaryPhone.trim()) {
    const secParts = c.secondaryPhone.split(',').map(p => p.trim()).filter(Boolean);
    for (const p of secParts) {
      if (!allPhones.includes(p)) allPhones.push(p);
    }
  }
  if (Array.isArray(c?.additionalPhones)) {
    for (const p of c.additionalPhones) {
      const cleanP = (p || '').trim();
      if (cleanP && !allPhones.includes(cleanP)) allPhones.push(cleanP);
    }
  }
  const recent3Phones = allPhones.slice(0, 3);

  const bottomWears = Array.isArray((order as any)?.bottomWearRecords)
    ? (order as any).bottomWearRecords.filter((b: any) => Number(b.quantity) > 0)
    : [];
  const hasBottoms = bottomWears.length > 0;
  const showBottomTable = hasBottoms && !options?.hideBottomFold;
  const activeGarments = Array.isArray(order?.garmentQuantities)
    ? order!.garmentQuantities.filter((g: any) => Number(g.quantity) > 0)
    : [];
  const hasSaree = activeGarments.some((g: any) =>
    String(g.label || g.category || '').toLowerCase().includes('saree')
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>Booking Form – ${name || billNo}</title>
<style>
/* ── RESET ───────────────────────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  font-family: Arial, Helvetica, sans-serif;
  background: #fff;
  color: #000;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

/* ── PAGE SETUP ──────────────────────────────────────────── */
@page {
  size: A4 portrait;
  margin: 5mm;
}
@media print {
  .no-print { display: none !important; }
  .page { overflow: hidden !important; }
}

/* ── PAGE CONTAINER (A4 Portrait ~287mm total printable height) ── */
.page {
  width: 200mm;
  height: 287mm;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #fff;
  font-size: 9.5pt;
  line-height: 1.25;
  border: 1.5px solid ${borderMain};
  padding: 2mm;
  margin: 0 auto;
}

/* ── THREE-FOLD SECTIONS (PHYSICAL FOLD DIVISIONS) ──────── */
.fold-section {
  width: 100%;
  display: flex;
  flex-direction: column;
}

/* Fold 1: 101mm (reduced by 10mm / 1cm to make folds balanced after printout) */
.fold-1 {
  height: 101mm;
  max-height: 101mm;
  border-bottom: 2px dashed #666;
  padding-bottom: 1.5mm;
  margin-bottom: 1.5mm;
  overflow: hidden;
  position: relative;
}

/* Fold 2: 109mm (balanced middle section) */
.fold-2 {
  height: 109mm;
  max-height: 109mm;
  border-bottom: 2px dashed #666;
  padding-bottom: 1.5mm;
  margin-bottom: 1.5mm;
  overflow: hidden;
  position: relative;
}

/* Fold 3: fills remaining height to bottom border */
.fold-3 {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* ── FOLD 1: HEADER & SHOP BRANDING ──────────────────────── */
.shop-header {
  text-align: center;
  border-bottom: 2px solid ${borderMain};
  padding-bottom: 1mm;
  margin-bottom: 1mm;
  flex-shrink: 0;
}
.shop-name {
  font-size: 16.5pt;
  font-weight: 900;
  letter-spacing: 1.3px;
  text-transform: uppercase;
  line-height: 1.1;
  color: ${primaryAccent} !important;
}
.shop-tagline {
  font-size: 8.5pt;
  margin-top: 0.3mm;
  color: #333;
}

/* ── DUE DATE / FORM 1 ROW ───────────────────────────────── */
.header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1mm 1.5mm;
  border-bottom: 1.8px solid ${borderMain};
  font-size: 10pt;
  font-weight: bold;
  margin-bottom: 1mm;
  background: ${softBg};
  flex-shrink: 0;
}
.due-line {
  display: inline-block;
  min-width: 45mm;
  border-bottom: 1.5px solid #000;
  margin-left: 1mm;
  vertical-align: bottom;
  padding: 0 2mm;
  font-weight: 800;
  color: #000 !important;
}

/* ── CUSTOMER INFO TABLES ────────────────────────────────── */
table { width: 100%; border-collapse: collapse; flex-shrink: 0; }
.info-table { border: 1.8px solid ${borderMain}; }
.info-table + .info-table { border-top: none; }
.info-table td {
  border: 1px solid ${borderMain};
  padding: 1.1mm 2mm;
  vertical-align: middle;
}
.lbl { font-weight: 800; font-size: 9pt; white-space: nowrap; color: ${isKurthi ? '#1e3a8a' : '#000'}; }
.val-block { font-size: 9.5pt; font-weight: 700; color: #000; }
.highlight-red {
  color: ${primaryAccent} !important;
  font-weight: 800;
}

.addr-val {
  font-size: 9.5pt;
  font-weight: 600;
  display: block;
  min-height: 14mm; /* Large spacious box for writing full address */
  word-break: break-word;
  white-space: normal;
  line-height: 1.35;
  color: #000;
}

/* ── ITEMS LARGE SQUARE & P.NO (3 REG) ROW ───────────────── */
.items-phone-row {
  display: flex;
  gap: 2mm;
  margin-top: 1.2mm;
  flex-shrink: 0;
}

/* Large square ITEMS box */
.large-items-box {
  width: 48mm;
  border: 1.8px solid #000;
  padding: 1.5mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: #fff;
  flex-shrink: 0;
  min-height: 18mm;
}
.large-items-header {
  font-size: 9.5pt;
  font-weight: 900;
  color: #000;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  border-bottom: 1px solid #000;
  padding-bottom: 0.5mm;
}
.large-items-write {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
.items-square-blank {
  width: 100%;
  height: 11mm;
}

/* P.NO (3 REG) box taking the place of SELF/SHOP with increased font size */
.phones-box {
  flex: 1;
  border: 1.8px solid #000;
  padding: 1.5mm 2mm;
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: #fafafa;
  min-height: 18mm;
}
.phones-hdr {
  font-size: 9pt;
  font-weight: 900;
  text-transform: uppercase;
  color: #000;
  letter-spacing: 0.4px;
  margin-bottom: 1mm;
  border-bottom: 1.2px solid #000;
  padding-bottom: 0.5mm;
}
.phones-list {
  display: flex;
  gap: 2mm;
  align-items: center;
  flex-wrap: wrap;
}
/* Phone chip: font-size +2 (13pt), bold off (font-weight: normal / 400) */
.phone-chip {
  font-size: 13pt; /* +2 size from 11pt */
  font-weight: 500; /* Bold off (regular clean font) */
  color: #000;
  background: #f8fafc;
  padding: 0.8mm 2.2mm;
  border-radius: 4px;
  border: 1.2px solid #cbd5e1;
  letter-spacing: 0.5px;
}

/* ── NO. OF QUANTITIES (2 ROWS AS REQUESTED) ─────────────── */
.qty-section {
  margin-top: 1.2mm;
  border-top: 1.8px solid #000;
  padding-top: 0.8mm;
  flex-shrink: 0;
}
.qty-hdr {
  font-weight: 900;
  font-size: 9pt;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  margin-bottom: 0.6mm;
  color: #000;
}
.qty-grid-2rows {
  display: flex;
  flex-direction: column;
  gap: 1mm;
}
.qty-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1.5mm;
}
.qty-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 8.5pt;
  border: 1px solid #000;
  padding: 0.8mm 1.5mm;
  background: #fff;
}
.garment-name-black {
  color: #000 !important;
  font-weight: 800;
  letter-spacing: 0.3px;
  text-transform: uppercase;
}
.qty-box {
  width: 9mm;
  height: 5mm;
  border: 1.5px solid #000;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 9pt;
  background: #fff;
  flex-shrink: 0;
}

/* ── FOLD 2: TAILORING DETAILS SECTION ───────────────────── */
.fold-2-inner {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.fold-2-hdr {
  font-size: 10pt;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  padding: 1mm 2mm;
  border-bottom: 1.8px solid ${borderMain};
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.2mm;
  background: ${softBg};
  color: ${isKurthi ? '#1D4ED8' : '#000'};
}
.two-col-tailoring {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2mm;
  flex: 1;
  min-height: 0;
}
.col-stack-left {
  display: flex;
  flex-direction: column;
  gap: 1.5mm;
  height: 100%;
}
.col-stack-right {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.section-box {
  border: 1.5px solid #000;
  padding: 1.2mm 2mm;
  display: flex;
  flex-direction: column;
  background: #fff;
}
.section-box-title {
  font-weight: 900;
  font-size: 9.5pt;
  margin-bottom: 0.5mm;
  color: #000;
  display: flex;
  justify-content: space-between;
}

/* Handwriting blank writing lines */
.write-box-sm {
  width: 100%;
  border-bottom: 1.2px solid #000;
  min-height: 5mm;
  flex: 1;
}
.write-box-md {
  width: 100%;
  border-bottom: 1.2px solid #000;
  min-height: 7mm;
  flex: 1;
}

/* Expanded Other Instructions for 2nd half of Fold 2: Clean open handwriting canvas (lines removed) */
.other-instructions-full {
  border: 1.5px solid ${borderMain};
  padding: 1.5mm 2.5mm;
  display: flex;
  flex-direction: column;
  height: 100%;
  background: ${isKurthi ? '#EFF6FF' : '#fff'};
}
.other-instructions-title {
  font-weight: 900;
  font-size: 10pt;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: ${isKurthi ? '#1D4ED8' : '#000'};
  border-bottom: 1.2px solid ${borderMain};
  padding-bottom: 1mm;
  margin-bottom: 1.5mm;
}
.other-instructions-blank {
  flex: 1;
  width: 100%;
}

/* ── FOLD 3: BOTTOM SECTION (EXPANDED TO FILL FULL FOLD) ── */
.bottom-section {
  border: 2px solid #000;
  margin-top: 1.5mm;
  padding: 2.5mm 3.5mm;
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #fff;
}
.bottom-strip {
  display: flex;
  gap: 6mm;
  padding-bottom: 2.5mm;
}
.bottom-field {
  flex: 1;
  display: flex;
  align-items: baseline;
  gap: 2mm;
}
.bottom-field .lbl {
  font-size: 12.5pt;
  font-weight: 900;
  color: #000;
}
.bottom-field .populated-val {
  font-size: 13pt;
  font-weight: 700;
  color: #000;
  border-bottom: 1.5px solid #000;
  padding: 0.5mm 2mm;
  flex: 1;
  display: inline-block;
}
.bottom-notes-area {
  margin-top: 2mm;
  flex: 1;
  display: flex;
  flex-direction: column;
}
.bottom-notes-lines {
  flex: 1;
  width: 100%;
}
.notes-line {
  border-bottom: 1.2px solid #000;
  height: 6mm;
  width: 100%;
}

/* ── PRINT BUTTON (screen only) ──────────────────────────── */
.no-print {
  text-align: center;
  padding: 10px 16px;
  background: #f1f5f9;
  border-bottom: 2px solid #ccc;
  display: flex;
  gap: 10px;
  justify-content: center;
  align-items: center;
}
.no-print button {
  padding: 8px 26px;
  font-size: 14px;
  font-weight: bold;
  background: #233B5D;
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
}
.no-print button.close-btn { background: #64748b; }
</style>
</head>
<body>

<!-- on-screen buttons only -->
<div class="no-print">
  <button onclick="window.print()">🖨️&nbsp; Print Form</button>
  <button class="close-btn" onclick="window.close()">✕&nbsp; Close</button>
</div>

<div class="page">

  <!-- ========================================================
       FOLD 1: PRIMARY CUSTOMER & ORDER INFORMATION (TOP FOLD)
       (Height enlarged by ~0.5 inch / ~13mm to 111mm)
       ======================================================== -->
  <div class="fold-section fold-1">

    <!-- HEADER: COMPANY NAME IN RED -->
    <div class="shop-header">
      <div class="shop-name">GIRIRAJ CITY GARMENTS</div>
      <div class="shop-tagline">Ladies Tailoring &amp; Garments</div>
    </div>

    <!-- DUE DATE / FORM 1 (DUE DATE IN BLACK) -->
    <div class="header-row">
      <span>DUE DATE :&nbsp;<span class="due-line">${dueDate ? dueDate : '&nbsp;'}</span></span>
      <span style="font-size:10pt; font-weight:900; letter-spacing:0.5px;">FORM 1 (THREE-FOLD WORKSHEET)</span>
    </div>

    <!-- UNIFIED CUSTOMER INFO TABLE (PERFECT GRID ALIGNMENT) -->
    <table class="info-table">
      <!-- ROW 1: BILL NO / S.NO / DATE -->
      <tr>
        <td class="lbl" style="width:20mm;">BILL NO&nbsp;:</td>
        <td style="width:46mm;"><span class="val-block">${billNo}</span></td>
        <td class="lbl" style="width:13mm;">S.NO&nbsp;:</td>
        <td style="width:34mm;"><span class="val-block highlight-red">${sNo}</span></td>
        <td class="lbl" style="width:13mm;">DATE&nbsp;:</td>
        <td><span class="val-block">${date}</span></td>
      </tr>

      <!-- ROW 2: NAME / R.NO -->
      <tr>
        <td class="lbl" style="width:16mm;">NAME&nbsp;:</td>
        <td colspan="3"><span class="val-block highlight-red">${name}</span></td>
        <td class="lbl" style="width:16mm;">R.NO&nbsp;:</td>
        <td><span class="val-block highlight-red">${rNo}</span></td>
      </tr>

      <!-- ROW 3: FATHER NAME -->
      <tr>
        <td class="lbl" style="width:30mm;">FATHER NAME&nbsp;:</td>
        <td colspan="5"><span class="val-block">${fatherName}</span></td>
      </tr>

      <!-- ROW 4: HUSBAND NAME -->
      <tr>
        <td class="lbl" style="width:30mm;">HUSBAND NAME&nbsp;:</td>
        <td colspan="5"><span class="val-block">${husbandName}</span></td>
      </tr>

      <!-- ROW 5: P.NO (3 REG) ON LEFT, ITEMS ON RIGHT -->
      <tr>
        <td colspan="4" style="padding:1.5mm 2mm; vertical-align:top; background:#fafafa;">
          <div class="phones-hdr">P.NO (3 REG) :</div>
          <div class="phones-list">
            ${
              recent3Phones.length > 0
                ? `<span style="font-size:12pt; font-weight:700; color:#000;">${recent3Phones.join(', ')}</span>`
                : '<div style="height:5mm;"></div>'
            }
          </div>
        </td>
        <td colspan="2" style="padding:1.5mm 2mm; vertical-align:top; background:#fff;">
          <div class="large-items-header">ITEMS :</div>
          <div class="large-items-write">
            <span class="items-square-blank"></span>
          </div>
        </td>
      </tr>

      <!-- ROW 6: ADDRESS -->
      <tr>
        <td class="lbl" style="width:20mm; vertical-align:top; padding-top:1.2mm;">ADDRESS&nbsp;:</td>
        <td colspan="5"><span class="addr-val">${address}</span></td>
      </tr>

      <!-- ROW 7 & 8: NO. OF QUANTITIES (PERFECTLY INTEGRATED IN TABLE GRID) -->
      <tr>
        <td class="lbl" rowspan="2" style="width:20mm; vertical-align:middle; text-align:center;">NO. OF&nbsp;:</td>
        <td colspan="5" style="padding: 1mm 1.5mm;">
          <div class="qty-row">
            <div class="qty-item"><span class="garment-name-black">TOPS</span><span class="qty-box"></span></div>
            <div class="qty-item"><span class="garment-name-black">BOTTOM</span><span class="qty-box"></span></div>
            <div class="qty-item"><span class="garment-name-black">DHUPATTA</span><span class="qty-box"></span></div>
            <div class="qty-item"><span class="garment-name-black">NIGHTY</span><span class="qty-box"></span></div>
          </div>
        </td>
      </tr>
      <tr>
        <td colspan="5" style="padding: 1mm 1.5mm;">
          <div class="qty-row">
            <div class="qty-item"><span class="garment-name-black">BLOWS</span><span class="qty-box"></span></div>
            <div class="qty-item"><span class="garment-name-black">SAREE</span><span class="qty-box"></span></div>
            <div class="qty-item"><span class="garment-name-black">FALLS</span><span class="qty-box"></span></div>
            <div class="qty-item"><span class="garment-name-black">OTHERS</span><span class="qty-box"></span></div>
          </div>
        </td>
      </tr>
    </table>

  </div><!-- end fold-1 -->

  <!-- ========================================================
       FOLD 2: TAILORING DETAILS (MIDDLE FOLD)
       - Left Half: LINING, SLEEVE (SL), BH, SLIT, FITTING (below slit)
       - Right Half: OTHER INSTRUCTIONS (full 2nd half)
       - ZIP, NECK, BOTTOM removed
       ======================================================== -->
  <div class="fold-section fold-2">
    <div class="fold-2-inner">
      <div class="fold-2-hdr">
        <span>TAILORING SPECIFICATIONS &amp; CUTTING INSTRUCTIONS</span>
        <span style="font-size:8.5pt; font-weight:700; color:#444;">FOLD 2 – WORKSHOP MASTER INSTRUCTIONS</span>
      </div>

      <div class="two-col-tailoring">

        <!-- LEFT HALF: LINING, SLEEVE, BH, SLIT, FITTING -->
        <div class="col-stack-left">

          <!-- LINING -->
          <div class="section-box" style="flex:1;">
            <div class="section-box-title">
              <span>LINING :</span>
            </div>
            <span class="write-box-sm"></span>
          </div>

          <!-- SLEEVE (SL) -->
          <div class="section-box" style="flex:1.2;">
            <div class="section-box-title">
              <span>SLEEVE (SL) :</span>
            </div>
            <span class="write-box-md"></span>
          </div>

          <!-- BH -->
          <div class="section-box" style="flex:1.2;">
            <div class="section-box-title">
              <span>BH :</span>
            </div>
            <span class="write-box-md"></span>
          </div>

          <!-- SLIT -->
          <div class="section-box" style="flex:1;">
            <div class="section-box-title">
              <span>SLIT :</span>
            </div>
            <span class="write-box-sm"></span>
          </div>

          <!-- FITTING (MOVED BELOW SLIT) -->
          <div class="section-box" style="flex:1;">
            <div class="section-box-title">
              <span>FITTING :</span>
            </div>
            <span class="write-box-sm"></span>
          </div>

        </div><!-- end left half -->

        <!-- RIGHT HALF: OTHER INSTRUCTIONS -->
        <div class="col-stack-right">
          <div class="other-instructions-full">
            <div class="other-instructions-title">OTHER INSTRUCTIONS :</div>
            ${
              isKurthi
                ? (() => {
                    const kBox = (val?: string, lbl?: string, w = '10mm', h = '7mm') => `
                      <div style="display:flex;flex-direction:column;align-items:center;gap:0.4mm;">
                        ${lbl ? `<span style="font-size:5.5pt;font-weight:900;color:#1D4ED8;line-height:1;">${lbl}</span>` : ''}
                        <div style="width:${w};height:${h};border:1.2px solid #1D4ED8;background:#fff;display:flex;align-items:center;justify-content:center;font-size:7pt;font-weight:900;color:#111;padding:0.3mm;text-align:center;line-height:1;">
                          ${val || ''}
                        </div>
                      </div>`;
                    return `
            <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;gap:1mm;padding:0.5mm 0;">
              <!-- Top Left (2x2 + 5 vertical) & Top Right (GT..FH + 3+2 sleeves + 3x2 extra) -->
              <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:1.5mm;align-items:start;">
                <div style="display:flex;flex-direction:column;align-items:center;gap:0.8mm;">
                  <div style="display:flex;gap:1mm;">${kBox(ws.fc_box1, '', '8.5mm', '5.5mm')}${kBox(ws.fc_box3, '', '8.5mm', '5.5mm')}</div>
                  <div style="display:flex;gap:1mm;">${kBox(ws.fh_box1, '', '8.5mm', '5.5mm')}${kBox(ws.fh_box3, '', '8.5mm', '5.5mm')}</div>
                  <div style="display:flex;flex-direction:column;gap:0.6mm;">
                    ${kBox(ws.mid_box1, '', '8.5mm', '5.2mm')}
                    ${kBox(ws.mid_box2, '', '8.5mm', '5.2mm')}
                    ${kBox(ws.mid_box3, '', '8.5mm', '5.2mm')}
                    ${kBox(ws.mid_box4, '', '8.5mm', '5.2mm')}
                    ${kBox(ws.mid_box5, '', '8.5mm', '5.2mm')}
                  </div>
                </div>
                <div style="display:flex;flex-direction:column;align-items:center;gap:1mm;">
                  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.8mm;">
                    ${kBox(ws.kurthi_top_gt, 'GT', '8.5mm', '5.2mm')}
                    ${kBox(ws.kurthi_top_st, 'ST', '8.5mm', '5.2mm')}
                    ${kBox(ws.kurthi_top_jt, 'JT', '8.5mm', '5.2mm')}
                    ${kBox(ws.kurthi_top_kt, 'KT', '8.5mm', '5.2mm')}
                    ${kBox(ws.kurthi_top_sht, 'SHT', '8.5mm', '5.2mm')}
                    ${kBox(ws.kurthi_top_lt, 'LT', '8.5mm', '5.2mm')}
                    ${kBox(ws.kurthi_top_af, 'AF', '8.5mm', '5.2mm')}
                    ${kBox(ws.kurthi_top_fh, 'FH', '8.5mm', '5.2mm')}
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:center;">
                    <div style="display:flex;border:1.2px solid #1D4ED8;background:#fff;">
                      ${[ws.kurthi_top_s1, ws.kurthi_top_s2, ws.kurthi_top_s3].map((v, i) => `<div style="width:9mm;height:5.2mm;${i < 2 ? 'border-right:1px solid #1D4ED8;' : ''}display:flex;align-items:center;justify-content:center;font-size:6.5pt;font-weight:900;">${v || ''}</div>`).join('')}
                    </div>
                    <div style="display:flex;border-left:1.2px solid #1D4ED8;border-right:1.2px solid #1D4ED8;border-bottom:1.2px solid #1D4ED8;background:#fff;">
                      ${[ws.kurthi_top_s4, ws.kurthi_top_s5].map((v, i) => `<div style="width:9mm;height:5.2mm;${i === 0 ? 'border-right:1px solid #1D4ED8;' : ''}display:flex;align-items:center;justify-content:center;font-size:6.5pt;font-weight:900;">${v || ''}</div>`).join('')}
                    </div>
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:0.8mm;">
                    ${[ws.kurthi_extra_r1c1, ws.kurthi_extra_r1c2, ws.kurthi_extra_r2c1, ws.kurthi_extra_r2c2, ws.kurthi_extra_r3c1, ws.kurthi_extra_r3c2].map(v => kBox(v, '', '9mm', '5mm')).join('')}
                  </div>
                </div>
              </div>

              <!-- Middle: Tops (Actual Heights) & Sleeves (Actual / Top-Left Box) -->
              <div style="display:flex;flex-direction:column;align-items:center;gap:0.5mm;border-top:1px solid #bfdbfe;padding-top:0.8mm;">
                <span style="font-size:6pt;font-weight:900;color:#1D4ED8;">TOPS (ACTUAL HEIGHTS)</span>
                <div style="display:flex;gap:0.8mm;justify-content:center;">
                  ${[
                    { l: 'GT', v: ws.kurthi_conv_gt },
                    { l: 'ST', v: ws.kurthi_conv_st },
                    { l: 'JT', v: ws.kurthi_conv_jt },
                    { l: 'KT', v: ws.kurthi_conv_kt },
                    { l: 'SHT', v: ws.kurthi_conv_sht },
                    { l: 'LT', v: ws.kurthi_conv_lt },
                    { l: 'AF', v: ws.kurthi_conv_af },
                    { l: 'FH', v: ws.kurthi_conv_fh },
                  ].map(t => kBox(t.v, t.l, '8.6mm', '5.5mm')).join('')}
                </div>
                <span style="font-size:6pt;font-weight:900;color:#1D4ED8;margin-top:0.4mm;">SLEEVES (ACTUAL / TOP-LEFT)</span>
                <div style="display:flex;gap:1mm;justify-content:center;">
                  ${[
                    { l: 'S1', v: ws.kurthi_conv_s1 },
                    { l: 'S2', v: ws.kurthi_conv_s2 },
                    { l: 'S3', v: ws.kurthi_conv_s3 },
                    { l: 'S4', v: ws.kurthi_conv_s4 },
                    { l: 'S5', v: ws.kurthi_conv_s5 },
                  ].map(s => kBox(s.v, s.l, '12mm', '5.5mm')).join('')}
                </div>
              </div>

              <!-- Bottom: Left (30x, BH, 3+2 manual, top_box) | Right (FN, BN, 2 manual) -->
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:2mm;align-items:center;border-top:1px solid #bfdbfe;padding-top:0.8mm;">
                <div style="display:flex;flex-direction:column;align-items:center;gap:0.7mm;">
                  ${kBox(ws.bh_top_box, '', '22mm', '5mm')}
                  ${kBox(ws.bh_box, '', '22mm', '5.5mm')}
                  <div style="display:flex;flex-direction:column;align-items:center;">
                    <div style="display:flex;border:1.2px solid #1D4ED8;background:#fff;">
                      ${[ws.bh_sub1, ws.bh_sub2, ws.bh_sub3].map((v, i) => `<div style="width:8.5mm;height:5mm;${i < 2 ? 'border-right:1px solid #1D4ED8;' : ''}display:flex;align-items:center;justify-content:center;font-size:6pt;font-weight:900;">${v || ''}</div>`).join('')}
                    </div>
                    <div style="display:flex;border-left:1.2px solid #1D4ED8;border-right:1.2px solid #1D4ED8;border-bottom:1.2px solid #1D4ED8;background:#fff;">
                      ${[ws.bh_sub4, ws.bh_sub5].map((v, i) => `<div style="width:8.5mm;height:5mm;${i === 0 ? 'border-right:1px solid #1D4ED8;' : ''}display:flex;align-items:center;justify-content:center;font-size:6pt;font-weight:900;">${v || ''}</div>`).join('')}
                    </div>
                  </div>
                  ${kBox(ws.bh_top_box, '', '22mm', '5mm')}
                </div>
                <div style="display:flex;flex-direction:column;align-items:center;gap:1.2mm;">
                  <div style="display:flex;gap:1.5mm;align-items:end;">
                    ${kBox(ws.kurthi_front_neck || resolvedValues?.frontNeck || '', 'FN', '11mm', '6mm')}
                    ${kBox(ws.right_note_box, '', '11mm', '6mm')}
                  </div>
                  <div style="display:flex;gap:1.5mm;align-items:end;">
                    ${kBox(ws.kurthi_back_neck || resolvedValues?.backNeck || '', 'BN', '11mm', '6mm')}
                    ${kBox(ws.neck_entry_box, '', '11mm', '6mm')}
                  </div>
                </div>
              </div>
            </div>`;
                  })()
                : `<div class="other-instructions-blank" style="padding: 2mm 3mm; display: grid; grid-template-columns: auto 1fr; gap: 3mm; align-items: start;">
              <!-- LEFT SIDE: All 10 Converted Measurements -->
              <div style="display: flex; flex-direction: column; gap: 0.6mm;">
                ${[...convMain, ...convSleeves].map(item => `
                  <div style="font-size: 10.5pt; font-weight: 900; color: #111; line-height: 1.15; border-bottom: 1px dashed #ccc; padding-bottom: 0.5mm; white-space: nowrap;">
                    <span style="color: #70416F;">${item.label}</span> = ${item.val}
                  </div>
                `).join('')}
              </div>

              <!-- RIGHT SIDE: Entered Right-Cluster Boxes (Larger) -->
              <div style="display: flex; flex-direction: column; align-items: center; gap: 2.5mm; border-left: 1.5px solid #222; padding-left: 2.5mm;">
                <div style="width: 48mm; min-height: 9mm; border: 1.4px solid #111; background: #fff; display: flex; align-items: center; justify-content: center; font-size: 13pt; font-weight: 900; color: #111; padding: 1mm;">
                  ${ws.bh_top_box || ''}
                </div>
                <div style="width: 48mm; min-height: 18mm; border: 1.4px solid #111; background: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 1.5mm;">
                  <span style="font-size: 8pt; font-weight: 800; color: #70416F; line-height: 1; margin-bottom: 0.8mm;">BH</span>
                  <span style="font-size: 12pt; font-weight: 900; color: #111; line-height: 1.25; text-align: center; white-space: pre-wrap; word-break: break-word; width: 100%;">${ws.bh_box || ''}</span>
                </div>
                <div style="display: grid; grid-template-columns: repeat(5, 1fr); width: 100%; border: 1.4px solid #111; background: #fff;">
                  <div style="min-height: 10mm; border-right: 1.2px solid #111; display: flex; align-items: center; justify-content: center; font-size: 10.5pt; font-weight: 900; padding: 0.5mm;">${ws.bh_sub1 || ''}</div>
                  <div style="min-height: 10mm; border-right: 1.2px solid #111; display: flex; align-items: center; justify-content: center; font-size: 10.5pt; font-weight: 900; padding: 0.5mm;">${ws.bh_sub2 || ''}</div>
                  <div style="min-height: 10mm; border-right: 1.2px solid #111; display: flex; align-items: center; justify-content: center; font-size: 10.5pt; font-weight: 900; padding: 0.5mm;">${ws.bh_sub3 || ''}</div>
                  <div style="min-height: 10mm; border-right: 1.2px solid #111; display: flex; align-items: center; justify-content: center; font-size: 10.5pt; font-weight: 900; padding: 0.5mm;">${ws.bh_sub4 || ''}</div>
                  <div style="min-height: 10mm; display: flex; align-items: center; justify-content: center; font-size: 10.5pt; font-weight: 900; padding: 0.5mm;">${ws.bh_sub5 || ''}</div>
                </div>
                <div style="width: 48mm; min-height: 11mm; border: 1.4px solid #111; border-radius: 3.5mm; background: #fff; display: flex; align-items: center; justify-content: center; font-size: 13pt; font-weight: 900; color: #111; padding: 1mm;">
                  ${ws.right_note_box || ''}
                </div>
              </div>
            </div>`
            }
          </div>
        </div><!-- end right half -->

      </div><!-- end two-col-tailoring -->
    </div>
  </div><!-- end fold-2 -->

  <!-- ========================================================
       FOLD 3: BOTTOM SECTION
       ======================================================== -->
  <div class="fold-section fold-3">
    <div class="bottom-section">
      <div class="bottom-strip">
        <div class="bottom-field">
          <span class="lbl">NAME :</span>
          <span class="populated-val highlight-red">${name}</span>
        </div>
        <div class="bottom-field" style="max-width:45mm;">
          <span class="lbl">R.NO :</span>
          <span class="populated-val highlight-red">${rNo}</span>
        </div>
        <div class="bottom-field" style="max-width:55mm;">
          <span class="lbl">DUE DATE :</span>
          <span class="populated-val">${dueDate}</span>
        </div>
      </div>

      ${
        showBottomTable
          ? `<!-- Fold 3 Split Layout: Compact Left ~52% Measurement Table + Selected Bottom Wear | Expanded Right ~48% Writing & Extra Notes Space -->
      <div style="display:flex;gap:3mm;margin-top:2mm;align-items:stretch;flex:1;">
        <!-- LEFT SIDE (COMPACT ~52% WIDTH) -->
        <div style="width:52%;display:flex;flex-direction:column;gap:1.5mm;">
          <table style="width:100%;border-collapse:collapse;font-size:9pt;border:1.5px solid #222;">
            <thead>
              <tr style="background:#233B5D;color:#FFF;">
                <th style="border:1px solid #222;padding:0.9mm 1.5mm;text-align:left;width:44%;font-size:8.5pt;letter-spacing:0.3px;">PART NAME</th>
                <th style="border:1px solid #222;padding:0.9mm 1.5mm;text-align:center;width:28%;font-size:8.5pt;letter-spacing:0.3px;">ACTUAL</th>
                <th style="border:1px solid #222;padding:0.9mm 1.5mm;text-align:center;width:28%;font-size:8.5pt;letter-spacing:0.3px;">CONVERTED</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="border:1px solid #444;padding:0.9mm 1.5mm;font-weight:700;">06 · Waist</td>
                <td style="border:1px solid #444;padding:0.9mm 1.5mm;text-align:center;font-weight:800;color:#7B1113;">${resolvedValues?.waist || order?.measurements?.waist || resolveSavedMeasurementValue(order?.measurements as any, '06') || ''}</td>
                <td style="border:1px solid #444;padding:0.9mm 1.5mm;text-align:center;font-weight:800;color:#233B5D;"></td>
              </tr>
              <tr>
                <td style="border:1px solid #444;padding:0.9mm 1.5mm;font-weight:700;">07 · Seating (Butt)</td>
                <td style="border:1px solid #444;padding:0.9mm 1.5mm;text-align:center;font-weight:800;color:#7B1113;">${resolvedValues?.seating || order?.measurements?.hip || resolveSavedMeasurementValue(order?.measurements as any, '07') || ''}</td>
                <td style="border:1px solid #444;padding:0.9mm 1.5mm;text-align:center;font-weight:800;color:#233B5D;"></td>
              </tr>
              <tr>
                <td style="border:1px solid #444;padding:0.9mm 1.5mm;font-weight:700;">17 · Bottom Height</td>
                <td style="border:1px solid #444;padding:0.9mm 1.5mm;text-align:center;font-weight:800;color:#7B1113;">${resolvedValues?.bottomHeight || order?.measurements?.bottomLength || resolveSavedMeasurementValue(order?.measurements as any, '17') || ''}</td>
                <td style="border:1px solid #444;padding:0.9mm 1.5mm;text-align:center;font-weight:800;color:#233B5D;"></td>
              </tr>
            </tbody>
          </table>

          <!-- Compact Selected Bottom Wear Types (max 5) -->
          <div style="border:1px solid #444;padding:1mm 1.5mm;font-size:8.5pt;min-height:8mm;background:#FAFAFA;">
            <div style="font-weight:800;color:#233B5D;margin-bottom:0.5mm;font-size:8pt;text-transform:uppercase;">Selected Bottom Wear:</div>
            <div style="display:flex;flex-wrap:wrap;gap:1mm 2.5mm;">
              ${bottomWears
                .slice(0, 5)
                .map((bw: any) => {
                  const bwColors =
                    Array.isArray(bw.identificationColors) && bw.identificationColors.length > 0
                      ? bw.identificationColors
                      : [bw.identificationColor || '#64748B'];
                  const dots = bwColors
                    .map(
                      (hex: string) =>
                        `<span style="display:inline-block;width:4mm;height:4mm;border-radius:50%;background:${hex};border:0.4mm solid #333;"></span>`
                    )
                    .join('');
                  return `<span style="display:inline-flex;align-items:center;gap:1mm;font-weight:700;color:#111;">${dots}${bw.type} — Qty: ${bw.quantity}</span>`;
                })
                .join('')}
            </div>
          </div>

          <!-- Extra open writing space below compact left boxes -->
          <div style="flex:1;min-height:10mm;"></div>
        </div>

        <!-- RIGHT SIDE (EXPANDED ~48% WIDTH): SPACIOUS WRITING / EXTRA NOTES BOX -->
        <div style="width:48%;border:1.5px solid #222;display:flex;flex-direction:column;">
          <div style="background:#233B5D;color:#FFF;padding:1mm 2mm;font-size:9pt;font-weight:700;letter-spacing:0.3px;text-align:center;">
            EXTRA NOTES / WRITINGS
          </div>
          <div style="flex:1;min-height:36mm;background:#FFF;padding:2mm;"></div>
        </div>
      </div>`
          : ''
      }
    </div>
  </div><!-- end fold-3 -->

</div><!-- end .page -->

${(() => {
  if (options?.includeReferenceImages === false || !order) return '';
  const allRefs: any[] = [];
  const seen = new Set<string>();
  if (Array.isArray(order.referenceImages)) {
    for (const r of order.referenceImages) {
      if (r?.url && !seen.has(r.id || r.url)) {
        seen.add(r.id || r.url);
        allRefs.push(r);
      }
    }
  }
  if (Array.isArray(order.garmentSpecs)) {
    for (const s of order.garmentSpecs) {
      if (Array.isArray(s.referenceImages)) {
        for (const r of s.referenceImages) {
          if (r?.url && !seen.has(r.id || r.url)) {
            seen.add(r.id || r.url);
            allRefs.push({ ...r, garmentType: (r as any).garmentType || s.category || s.title });
          }
        }
      }
    }
  }
  if (allRefs.length === 0) return '';

  const garmentSummary = activeGarments
    .map((g: any) => `${g.label || g.category} × ${g.quantity}`)
    .join(', ');
  const instr = (order.garmentSpecs || [])
    .map((s) => [s.title || s.category, s.customerInstructions, s.tailorInstructions].filter(Boolean).join(': '))
    .filter(Boolean)
    .join(' | ');

  return `
  <div class="page" style="page-break-before:always;padding:8mm;display:flex;flex-direction:column;gap:4mm;">
    <div style="border-bottom:2px solid #70416F;padding-bottom:3mm;display:flex;justify-content:space-between;align-items:flex-end;">
      <div>
        <div style="font-size:13pt;font-weight:900;color:#70416F;">GIRIRAJ CITY GARMENTS — CUSTOMER DESIGN REFERENCE</div>
        <div style="font-size:10pt;font-weight:700;color:#111;margin-top:1mm;">
          Order: <strong>#${billNo}</strong> &nbsp;|&nbsp; Customer: <strong>${name}</strong> &nbsp;|&nbsp; R.NO: <strong>${rNo}</strong> &nbsp;|&nbsp; Due: <strong>${dueDate || '—'}</strong>
        </div>
        ${garmentSummary ? `<div style="font-size:9pt;font-weight:700;color:#333;margin-top:1mm;">Dress &amp; Qty: ${garmentSummary}</div>` : ''}
        ${instr ? `<div style="font-size:8.5pt;color:#444;margin-top:1mm;">Instructions: ${instr}</div>` : ''}
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(2, 1fr);gap:5mm;align-items:start;">
      ${allRefs
        .map(
          (ref) => `
        <div style="border:1.5px solid #70416F;border-radius:3mm;padding:3mm;background:#fff;page-break-inside:avoid;">
          <div style="font-size:9pt;font-weight:900;color:#70416F;margin-bottom:2mm;border-bottom:1px solid #E8DFEA;padding-bottom:1mm;">
            CUSTOMER DESIGN REFERENCE — ${String(ref.garmentType || ref.title || 'Garment').replace(/</g, '&lt;')}
          </div>
          <div style="width:100%;height:78mm;display:flex;align-items:center;justify-content:center;background:#fafafa;">
            <img src="${ref.url}" alt="Customer Reference" style="max-width:100%;max-height:100%;object-fit:contain;" />
          </div>
          ${ref.notes ? `<div style="font-size:8.5pt;color:#222;margin-top:2mm;font-weight:600;">Notes: ${String(ref.notes).replace(/</g, '&lt;')}</div>` : ''}
        </div>`
        )
        .join('')}
    </div>
  </div>`;
})()}

</body>
</html>`;
}

export function printCustomerBookingForm(
  order?: Order | null,
  resolvedValues?: Record<string, string>,
  options?: { hideBottomFold?: boolean; includeReferenceImages?: boolean; mode?: 'BLOUSE' | 'KURTHI' }
): void {
  const html = buildBookingFormHTML(order, resolvedValues, options);
  const existingFrame = document.getElementById('giriraj-booking-print-frame') as HTMLIFrameElement | null;
  if (existingFrame) {
    existingFrame.remove();
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'giriraj-booking-print-frame';
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = '210mm';
  iframe.style.height = '297mm';
  iframe.style.border = '0';

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) return;
    win.requestAnimationFrame(() => {
      try {
        win.focus();
        win.print();
      } catch {
        const printWindow = window.open('', '_blank', 'width=940,height=1180,scrollbars=yes');
        if (printWindow) {
          printWindow.document.open();
          printWindow.document.write(html);
          printWindow.document.close();
          printWindow.focus();
          printWindow.print();
        }
      }
    });
  };

  document.body.appendChild(iframe);
  iframe.srcdoc = html;
}

export function printBlankBookingForm(): void {
  printCustomerBookingForm(null);
}
