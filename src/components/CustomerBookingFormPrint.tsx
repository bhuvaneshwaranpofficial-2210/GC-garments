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
import {
  decodeDynamicSpecsFromNeckDepthNotes,
  getGarmentSpecBadges,
  resolveGarmentSpecFamily,
} from '../data/garmentSpecifications';
import { formatDateDDMMYYYY } from '../utils/dateFormat';
import { printHtmlDocument } from '../utils/printHtmlDocument';

export function buildBookingFormHTML(
  order?: Order | null,
  resolvedValues?: Record<string, string>,
  options?: { hideBottomFold?: boolean; includeReferenceImages?: boolean; mode?: 'BLOUSE' | 'KURTHI' }
): string {
  const c = order?.customer;
  const isBlankForm = !order;
  const isKurthi = options?.mode === 'KURTHI' || options?.hideBottomFold === false;
  const primaryAccent = isKurthi ? '#1B365D' : '#dc2626';
  const borderMain = isKurthi ? '#1B365D' : '#000';
  const softBg = isKurthi ? '#EEF2F7' : '#f8fafc';

  const billNo      = c?.billNumber  || order?.id || '';
  const sNo         = order?.serialNumber || '';
  const date        = c?.date        || '';
  const name        = c?.customerName || '';
  const address     = c?.fullAddress || [
    c?.doorNo, c?.street, c?.areaLocation, c?.city,
    c?.state, c?.pinCode ? `PIN ${c.pinCode}` : ''
  ].filter(Boolean).join(', ');

  const fatherName  = c ? (c.fatherName || '') : '';
  const husbandName = c ? (c.husbandName || (c.relationshipType === 'W/O' ? c.fatherName || '' : '')) : '';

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
  const totalSelectedCount = activeGarments.reduce((sum: number, g: any) => sum + Math.max(1, Math.floor(Number(g.quantity) || 0)), 0);

  const classifyGarmentItem = (g: any) => {
    const lbl = String(g.label || g.category || '').toLowerCase();
    const sec = String(g.section || '').toUpperCase();
    const isSareeItem =
      lbl.includes('saree') ||
      lbl.includes('falls') ||
      lbl.includes('pico') ||
      lbl.includes('kuchu') ||
      lbl.includes('tassel') ||
      lbl.includes('lace / border');
    const isBlouseItem =
      !isSareeItem &&
      (sec === 'BLOUSE' || lbl.includes('blouse') || (!isKurthi && sec !== 'BOTTOM_WEAR' && sec !== 'TOP_WEAR'));
    const isBottomItem =
      !isSareeItem &&
      !isBlouseItem &&
      (sec === 'BOTTOM_WEAR' ||
        lbl.includes('skirt') ||
        lbl.includes('salwar') ||
        lbl.includes('pant') ||
        lbl.includes('palazzo') ||
        lbl.includes('pattela') ||
        lbl.includes('punjabi') ||
        lbl.includes('bell bottom') ||
        lbl.includes('gathering'));
    const isTopItem = !isSareeItem && !isBlouseItem && !isBottomItem;
    return { isBlouseItem, isTopItem, isBottomItem, isSareeItem };
  };

  const classifiedGarments = activeGarments.map((g: any) => ({ g, ...classifyGarmentItem(g) }));
  const fold2Garments = classifiedGarments.filter((x) => !x.isBottomItem);
  const fold3BottomGarments = classifiedGarments.filter((x) => x.isBottomItem);
  const showFold2Section = isBlankForm || activeGarments.length === 0 || fold2Garments.length > 0;

  const customMeasFields = Array.isArray(order?.measurements?.customFields) ? order!.measurements.customFields : [];
  const getCustomMeasVal = (key: string): string => {
    const f = customMeasFields.find((cf) => cf.code === key || cf.id === key);
    if (!f) return '';
    if (f.note !== undefined && String(f.note).trim() !== '') return String(f.note).trim();
    if (f.value !== undefined && String(f.value).trim() !== '') return String(f.value).trim();
    return '';
  };

  const specsList = Array.isArray(order?.garmentSpecs) ? order!.garmentSpecs : [];
  const collectSpecNotes = (filterFn: (spec: any) => boolean): string[] => {
    const out: string[] = [];
    const seen = new Set<string>();
    const add = (txt: string) => {
      const clean = String(txt || '').trim();
      if (!clean || seen.has(clean.toLowerCase())) return;
      seen.add(clean.toLowerCase());
      out.push(clean);
    };
    for (const sp of specsList) {
      if (!filterFn(sp)) continue;
      const prefix = String(sp.title || sp.category || '').trim();
      const ci = String(sp.customerInstructions || '').trim();
      const ti = String(sp.tailorInstructions || '').trim();
      if (ci) add(prefix ? `${prefix}: ${ci}` : ci);
      if (ti) add(prefix ? `${prefix}: ${ti}` : ti);
    }
    return out;
  };
  const topInstructionNotes = [
    ...(typeof (order as any)?.notes === 'string' && String((order as any).notes).trim()
      ? [String((order as any).notes).trim()]
      : []),
    ...collectSpecNotes((sp) => !classifyGarmentItem(sp).isBottomItem),
  ];
  const bottomInstructionNotes = collectSpecNotes((sp) => classifyGarmentItem(sp).isBottomItem);

  const relationLabel =
    c?.relationshipType === 'S/O'
      ? 'S/O'
      : c?.relationshipType === 'W/O' || (husbandName && !fatherName)
        ? 'W/O'
        : c?.relationshipType === 'D/O' || fatherName
          ? 'D/O'
          : 'D/O / S/O / W/O';
  const relationValue =
    relationLabel === 'W/O'
      ? husbandName || fatherName
      : relationLabel === 'S/O' || relationLabel === 'D/O'
        ? fatherName
        : husbandName || fatherName || '';
  const formattedDate = date ? formatDateDDMMYYYY(date, date) : '';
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
  font-size: ${isBlankForm ? '9.5pt' : '10.5pt'};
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

/* Fold 1 (Original Blank: 101mm | Populated Order: exact 2 : 2 : 1.3 ratio) */
.fold-1 {
  ${isBlankForm ? 'height: 101mm;\n  max-height: 101mm;' : 'flex: 2 0 0;\n  min-height: 0;'}
  border-bottom: 2px dashed #666;
  padding-bottom: 1.5mm;
  margin-bottom: 1.5mm;
  overflow: hidden;
  position: relative;
}

/* Fold 2 (Original Blank: 109mm | Populated Order: exact 2 : 2 : 1.3 ratio) */
.fold-2 {
  ${isBlankForm ? 'height: 109mm;\n  max-height: 109mm;' : 'flex: 2 0 0;\n  min-height: 0;'}
  border-bottom: 2px dashed #666;
  padding-bottom: 1.5mm;
  margin-bottom: 1.5mm;
  overflow: hidden;
  position: relative;
}

/* Fold 3 (Original Blank: flex 1 | Populated Order: exact 2 : 2 : 1.3 ratio) */
.fold-3 {
  ${isBlankForm ? 'flex: 1;' : 'flex: 1.3 0 0;'}
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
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
.lbl { font-weight: 800; font-size: ${isBlankForm ? '9pt' : '10pt'}; white-space: nowrap; color: ${isKurthi ? '#1e3a8a' : '#000'}; }
.val-block { font-size: ${isBlankForm ? '9.5pt' : '10.5pt'}; font-weight: 700; color: #000; }
.highlight-red {
  color: ${primaryAccent} !important;
  font-weight: 800;
}

.addr-val {
  font-size: ${isBlankForm ? '9.5pt' : '10.5pt'};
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
  font-size: ${isBlankForm ? '9.5pt' : '10.5pt'};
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
  color: ${isKurthi ? '#1B365D' : '#000'};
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
  font-size: ${isBlankForm ? '9.5pt' : '10.5pt'};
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
  color: ${isKurthi ? '#1B365D' : '#000'};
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
    ${
      isBlankForm
        ? `<table class="info-table">
      <!-- ORIGINAL BLANK A4 FORM (PRESERVED UNCHANGED) -->
      <tr>
        <td class="lbl" style="width:20mm;">BILL NO&nbsp;:</td>
        <td style="width:46mm;"><span class="val-block">${billNo}</span></td>
        <td class="lbl" style="width:13mm;">S.NO&nbsp;:</td>
        <td style="width:34mm;"><span class="val-block highlight-red">${sNo}</span></td>
        <td class="lbl" style="width:13mm;">DATE&nbsp;:</td>
        <td><span class="val-block">${date}</span></td>
      </tr>
      <tr>
        <td class="lbl" style="width:16mm;">NAME&nbsp;:</td>
        <td colspan="3"><span class="val-block highlight-red">${name}</span></td>
        <td class="lbl" style="width:16mm;">R.NO&nbsp;:</td>
        <td><span class="val-block highlight-red">${rNo}</span></td>
      </tr>
      <tr>
        <td class="lbl" style="width:30mm;">FATHER NAME&nbsp;:</td>
        <td colspan="5"><span class="val-block">${fatherName}</span></td>
      </tr>
      <tr>
        <td class="lbl" style="width:30mm;">HUSBAND NAME&nbsp;:</td>
        <td colspan="5"><span class="val-block">${husbandName}</span></td>
      </tr>
      <tr>
        <td colspan="4" style="padding:1.5mm 2mm; vertical-align:top; background:#fafafa;">
          <div class="phones-hdr">P.NO (3 REG) :</div>
          <div class="phones-list"><div style="height:5mm;"></div></div>
        </td>
        <td colspan="2" style="padding:1.5mm 2mm; vertical-align:top; background:#fff;">
          <div class="large-items-header">ITEMS :</div>
          <div class="large-items-write"><span class="items-square-blank"></span></div>
        </td>
      </tr>
      <tr>
        <td class="lbl" style="width:20mm; vertical-align:top; padding-top:1.2mm;">ADDRESS&nbsp;:</td>
        <td colspan="5"><span class="addr-val">${address}</span></td>
      </tr>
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
    </table>`
        : `<table class="info-table" style="table-layout:fixed;">
      <!-- ROW 1: BILL NO / R.NO (replaces S.NO, zero duplicates) / DATE -->
      <tr>
        <td class="lbl" style="width:26mm;">BILL NO&nbsp;:</td>
        <td style="width:42mm;"><span class="val-block">${billNo}</span></td>
        <td class="lbl" style="width:16mm;">R.NO&nbsp;:</td>
        <td style="width:35mm;"><span class="val-block highlight-red">${rNo}</span></td>
        <td class="lbl" style="width:15mm;">DATE&nbsp;:</td>
        <td><span class="val-block">${formattedDate}${dueDate ? ` <span style="color:#dc2626;font-size:8.5pt;">(DUE: ${dueDate})</span>` : ''}</span></td>
      </tr>

      <!-- ROW 2: NAME (Full Width, with optional Nickname & Customer Type) -->
      <tr>
        <td class="lbl">NAME&nbsp;:</td>
        <td colspan="5">
          <span class="val-block highlight-red">${name}${order?.customer?.nickname ? ` <span style="color:#444;font-weight:700;font-size:9.5pt;">(${order.customer.nickname})</span>` : ''}${order?.customer?.customerIntakeType ? ` <span style="display:inline-block;margin-left:4px;padding:0.5px 5px;border:1px solid #8F702E;border-radius:3px;font-size:7.5pt;font-weight:800;color:#111;background:#FAF4EB;vertical-align:middle;">${order.customer.customerIntakeType === 'EXISTING' ? 'EXISTING' : 'NEW'}</span>` : ''}</span>
        </td>
      </tr>

      <!-- ROW 3: DYNAMIC D/O OR W/O ROW (ONLY WHEN PROVIDED) -->
      ${
        relationValue
          ? `<tr>
        <td class="lbl">${relationLabel}&nbsp;:</td>
        <td colspan="5"><span class="val-block">${relationValue}</span></td>
      </tr>`
          : ''
      }

      <!-- ROW 4: DYNAMIC SINGLE-LINE PHONE NO (ONLY WHEN PROVIDED) -->
      ${
        recent3Phones.length > 0
          ? `<tr>
        <td class="lbl" style="white-space:nowrap;">PHONE NO&nbsp;:</td>
        <td colspan="5">
          <span class="val-block" style="font-size:11pt; font-weight:800; color:#000;">
            ${recent3Phones.join(', ')}
          </span>
        </td>
      </tr>`
          : ''
      }

      <!-- ROW 5: DYNAMIC COMPACT ADDRESS ROW (ONLY WHEN PROVIDED) -->
      ${
        address
          ? `<tr>
        <td class="lbl" style="vertical-align:top; padding-top:1.5mm;">ADDRESS&nbsp;:</td>
        <td colspan="5" style="padding:1.5mm 2.5mm; vertical-align:top; background:#fafafa;">
          <div style="font-size:9.8pt; font-weight:600; color:#111; line-height:1.35; word-break:break-word;">
            ${address}
          </div>
        </td>
      </tr>`
          : ''
      }
    </table>

    <!-- DYNAMIC MULTI-COLUMN ORDERED MATERIALS TABLE (1–2 items: 2 cols | 3–6 items: 4 cols | 7+ items: 6 cols) -->
    ${(() => {
      const count = activeGarments.length;
      const pairCols = count <= 2 ? 1 : count <= 6 ? 2 : 3;
      const totalCols = pairCols * 2;
      const rowCount = Math.max(1, Math.ceil(count / pairCols));
      const labelW = pairCols === 1 ? '82%' : pairCols === 2 ? '38%' : '25%';
      const qtyW = pairCols === 1 ? '18%' : pairCols === 2 ? '12%' : '8.33%';
      const fontSize = pairCols === 3 ? '9.5pt' : '10.5pt';
      const qtyFontSize = pairCols === 3 ? '10pt' : '11pt';
      const cellPad = pairCols === 3 ? '1mm 1.5mm' : '1.2mm 2.2mm';

      const headerCells = Array.from({ length: pairCols })
        .map(
          () => `
            <th style="border:1px solid ${borderMain}; border-top:none; padding:${cellPad}; text-align:left; font-size:9pt; font-weight:900; color:${primaryAccent}; width:${labelW};">DRESS TYPE</th>
            <th style="border:1px solid ${borderMain}; border-top:none; padding:1mm 1mm; text-align:center; font-size:9pt; font-weight:900; color:${primaryAccent}; width:${qtyW};">QTY</th>`
        )
        .join('');

      const dataRows: string[] = [];
      for (let r = 0; r < rowCount; r++) {
        const cells = Array.from({ length: pairCols })
          .map((_, cIdx) => {
            const item = activeGarments[r * pairCols + cIdx];
            const lbl = item ? String(item.label || item.category || '').trim() : '';
            const qty = item ? Math.max(1, Math.floor(Number(item.quantity) || 0)) : '';
            return `
              <td style="padding:${cellPad}; font-size:${fontSize}; font-weight:700; color:#000; height:5.8mm; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${lbl}</td>
              <td style="padding:1mm 1mm; font-size:${qtyFontSize}; font-weight:800; color:#000; text-align:center; height:5.8mm;">${qty}</td>`;
          })
          .join('');
        dataRows.push(`<tr>${cells}</tr>`);
      }

      const trailingSpan = totalCols - 2;
      return `
      <table class="info-table" data-dynamic-cols="${totalCols}" style="table-layout:fixed; border-top:none;">
        <thead>
          <tr style="background:${softBg};">
            ${headerCells}
          </tr>
        </thead>
        <tbody>
          ${
            count > 0
              ? dataRows.join('')
              : `<tr><td colspan="${totalCols}" style="padding:2mm; text-align:center; font-size:9pt; color:#64748b; font-style:italic;">No garments selected</td></tr>`
          }
          <tr style="background:${softBg};">
            <td style="padding:1.3mm 2.2mm; font-size:9pt; font-weight:900; color:${primaryAccent}; letter-spacing:0.3px;">TOTAL QUANTITY</td>
            <td style="padding:1.3mm 1mm; font-size:10.5pt; font-weight:900; color:#000; text-align:center;">${totalSelectedCount}</td>
            ${
              trailingSpan > 0
                ? `<td colspan="${trailingSpan}" style="padding:1.3mm 2.2mm; font-size:8.6pt; font-weight:700; color:#334155; text-align:right;">
                    ${totalSelectedCount} ${totalSelectedCount === 1 ? 'Piece' : 'Pieces'} Ordered
                  </td>`
                : ''
            }
          </tr>
        </tbody>
      </table>`;
    })()}`
    }

  </div><!-- end fold-1 -->

  <!-- ========================================================
       FOLD 2: TAILORING DETAILS (MIDDLE FOLD — FIXED 109mm PHYSICAL FOLD HEIGHT PRESERVED)
       ======================================================== -->
  <div class="fold-section fold-2">
    <div class="fold-2-inner">
      <div class="fold-2-hdr">
        <span>TAILORING SPECIFICATIONS &amp; CUTTING INSTRUCTIONS</span>
        <span style="font-size:8.5pt; font-weight:700; color:#444;">FOLD 2 – WORKSHOP MASTER INSTRUCTIONS</span>
      </div>

      <div class="two-col-tailoring">

        <!-- LEFT HALF: BLANK FORM = ORIGINAL 5 BOXES | POPULATED ORDER = DYNAMIC GARMENT-SPECIFIC SPEC TABLE -->
        ${
          isBlankForm
            ? `<div class="col-stack-left">
          <div class="section-box" style="flex:1;">
            <div class="section-box-title"><span>LINING :</span></div>
            <span class="write-box-sm"></span>
          </div>
          <div class="section-box" style="flex:1.2;">
            <div class="section-box-title"><span>SLEEVE (SL) :</span></div>
            <span class="write-box-md"></span>
          </div>
          <div class="section-box" style="flex:1.2;">
            <div class="section-box-title"><span>BH :</span></div>
            <span class="write-box-md"></span>
          </div>
          <div class="section-box" style="flex:1;">
            <div class="section-box-title"><span>SLIT :</span></div>
            <span class="write-box-sm"></span>
          </div>
          <div class="section-box" style="flex:1;">
            <div class="section-box-title"><span>FITTING :</span></div>
            <span class="write-box-sm"></span>
          </div>
        </div>`
            : (() => {
                const esc = (s: unknown) =>
                  String(s ?? '')
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');

                const shortenSleeve = (raw: string) =>
                  raw
                    .replace(/\s*Sleeves?/i, '')
                    .trim();

                const TOP_SPEC_FAMILIES = new Set([
                  'LONG_TOP',
                  'ANARKALI',
                  'FROCK',
                  'NIGHTY',
                  'OTHER_TOP',
                ]);

                const decodedSpecs = specsList.map((sp: any) => {
                  const dec = decodeDynamicSpecsFromNeckDepthNotes(sp?.neckDepthNotes);
                  const dyn = (sp?.dynamicSpecs && typeof sp.dynamicSpecs === 'object'
                    ? sp.dynamicSpecs
                    : dec.dynamicSpecs) || null;
                  const fam =
                    dyn?.family ||
                    resolveGarmentSpecFamily(String(sp?.category || sp?.title || ''));
                  return { sp, dyn, fam, plainNote: dec.plainNote };
                });

                // KURTHI FOLD 2: Clear piece-wise specification & instruction table using exact Page 1 V2 specs (no measurements/heights here)
                if (isKurthi) {
                  const topSpecEntries = decodedSpecs.filter(
                    ({ fam }) => TOP_SPEC_FAMILIES.has(fam) || fam === 'SKIRT' || fam === 'BOTTOM'
                  );

                  type KurthiFold2Row = {
                    piece: string;
                    details: string[];
                  };

                  const kurthiRows: KurthiFold2Row[] = [];

                  if (topSpecEntries.length > 0) {
                    for (const { sp, plainNote } of topSpecEntries) {
                      const pieceTitle = String(sp?.title || sp?.category || 'Top').trim();
                      const badges = getGarmentSpecBadges(sp);
                      const parts: string[] = badges.map((b) => `${b.label}: ${b.value}`);

                      const notes = [
                        plainNote,
                        String(sp?.customerInstructions || '').trim(),
                        String(sp?.tailorInstructions || '').trim(),
                      ].filter(Boolean);
                      for (const n of notes) {
                        if (!parts.includes(n)) parts.push(n);
                      }

                      kurthiRows.push({ piece: pieceTitle, details: parts });
                    }
                  } else {
                    const topFallback = fold2Garments.filter((x) => !x.isSareeItem);
                    for (const { g } of topFallback) {
                      const lbl = String(g.label || g.category || 'Top').trim();
                      const qty = Math.max(1, Math.floor(Number(g.quantity) || 0));
                      kurthiRows.push({
                        piece: qty > 1 ? `${lbl} (×${qty})` : lbl,
                        details: [],
                      });
                    }
                  }

                  const dense = kurthiRows.length >= 6;
                  const cellPad = dense ? '1mm 1.5mm' : '1.4mm 2mm';
                  const rowFont = dense ? '8.8pt' : '9.5pt';

                  const kurthiRowsHtml = kurthiRows
                    .map(
                      (r) => `
                      <tr>
                        <td style="border:1px solid ${borderMain}; padding:${cellPad}; font-size:${rowFont}; font-weight:800; color:#000; line-height:1.25; vertical-align:top;">
                          ${esc(r.piece)}
                        </td>
                        <td style="border:1px solid ${borderMain}; padding:${cellPad}; font-size:${rowFont}; font-weight:700; color:#111; line-height:1.35; vertical-align:top;">
                          ${
                            r.details.length > 0
                              ? r.details
                                  .map(
                                    (d) =>
                                      `<span style="display:inline-block; margin-right:2.5mm;">&bull; ${esc(d)}</span>`
                                  )
                                  .join('')
                              : '<span style="color:#94a3b8; font-weight:600;">Standard stitching</span>'
                          }
                        </td>
                      </tr>`
                    )
                    .join('');

                  return `
        <div class="col-stack-left" style="flex:1.5; min-width:0;">
          <table data-fold2-spec-table="true" style="width:100%; border-collapse:collapse; border:1.5px solid ${borderMain}; background:#fff; table-layout:fixed;">
            <thead>
              <tr style="background:${softBg};">
                <th style="border:1px solid ${borderMain}; padding:1.3mm 1.8mm; text-align:left; font-size:8.6pt; font-weight:900; color:${primaryAccent}; width:30%;">PIECE</th>
                <th style="border:1px solid ${borderMain}; padding:1.3mm 1.8mm; text-align:left; font-size:8.6pt; font-weight:900; color:${primaryAccent}; width:70%;">SPECIFICATIONS &amp; INSTRUCTIONS</th>
              </tr>
            </thead>
            <tbody>
              ${
                kurthiRowsHtml ||
                `<tr><td colspan="2" style="border:1px solid ${borderMain}; padding:4mm; text-align:center; font-size:8.5pt; color:#64748b;">No top-wear specifications</td></tr>`
              }
            </tbody>
          </table>
        </div>`;
                }

                // BLOUSE FOLD 2: 5-column Blouse & Half Saree Blouse specification table (Blouse ONLY — Saree/Skirt stay in Fold 3)
                type Fold2Row = {
                  piece: string;
                  lining: string;
                  blouseType: string;
                  sleeve: string;
                  designNeck: string;
                  notes: string;
                };

                const fold2Rows: Fold2Row[] = [];

                const hasV2BlouseSpecs = decodedSpecs.some(
                  ({ fam, dyn }) =>
                    fam === 'BLOUSE' ||
                    fam === 'SAREE' ||
                    (fam === 'OFF_SAREE' &&
                      Array.isArray(dyn?.offSareeComponents) &&
                      dyn.offSareeComponents.includes('Half Saree Blouse'))
                );

                const formatBlouseNotes = (dyn: any, sp?: any): string => {
                  const parts: string[] = [];
                  const dressNote = String(sp?.customerInstructions || '').trim();
                  if (dressNote) parts.push(dressNote);
                  if (dyn?.categoryNotes) {
                    const labelMap: Record<string, string> = {
                      lining: 'Lining',
                      sleeveType: 'Sleeve',
                      neckDesign: 'Neck',
                      knot: 'Knot',
                      blouseType: 'Cut',
                      materialSource: 'Material',
                    };
                    for (const [k, v] of Object.entries(dyn.categoryNotes)) {
                      const trimmed = String(v || '').trim();
                      if (k !== 'sareeFinishing' && k !== 'offSareeSkirtModel' && trimmed) {
                        parts.push(`${labelMap[k] || k}: ${trimmed}`);
                      }
                    }
                  }
                  return parts.join(' | ');
                };

                if (hasV2BlouseSpecs) {
                  for (const { sp, dyn, fam } of decodedSpecs) {
                    const pieceTitle = String(sp?.title || sp?.category || 'Blouse').trim();
                    if (fam === 'BLOUSE' || fam === 'SAREE') {
                      const liningExtras = [dyn?.liningMaterial, dyn?.liningSource].filter(Boolean).join(' · ');
                      const lining =
                        dyn?.lining === 'Lining'
                          ? liningExtras || 'Lining'
                          : dyn?.lining || (sp?.lining ? 'Lining' : '');
                      const sleeveRaw =
                        dyn?.sleeveType ||
                        (sp?.sleeveType && sp.sleeveType !== 'Custom Sleeve' ? String(sp.sleeveType) : '');
                      const neckPriceSuffix =
                        (dyn?.blouseDesign === 'Work Blouse' || dyn?.blouseDesign === 'Hand Work Blouse') &&
                        dyn?.neckDesignPrice &&
                        dyn.neckDesignPrice > 0
                          ? ` (₹${Number(dyn.neckDesignPrice).toLocaleString('en-IN')})`
                          : '';
                      const catSummary =
                        dyn?.blouseDesign === 'Catalogue Design'
                          ? [
                              dyn?.catalogueFrontDesignCode ? `F:${dyn.catalogueFrontDesignCode}` : '',
                              dyn?.catalogueBackDesignCode ? `B:${dyn.catalogueBackDesignCode}` : '',
                            ]
                              .filter(Boolean)
                              .join(' ') || 'Catalogue'
                          : dyn?.blouseDesign
                            ? `${dyn.blouseDesign}${neckPriceSuffix}`
                            : '';
                      const designParts = [
                        catSummary,
                        dyn?.knotOption && dyn.knotOption !== 'Not Selected' ? dyn.knotOption : '',
                        dyn?.neckShapeLabel || '',
                        dyn?.materialSource === 'Shop' ? 'Shop Mat' : '',
                      ].filter(Boolean);
                      fold2Rows.push({
                        piece: pieceTitle,
                        lining,
                        blouseType: dyn?.blouseType || '',
                        sleeve: shortenSleeve(sleeveRaw),
                        designNeck: designParts.join(' · '),
                        notes: formatBlouseNotes(dyn, sp),
                      });
                    } else if (
                      fam === 'OFF_SAREE' &&
                      Array.isArray(dyn?.offSareeComponents) &&
                      dyn.offSareeComponents.includes('Half Saree Blouse')
                    ) {
                      const liningExtras = [dyn?.liningMaterial, dyn?.liningSource].filter(Boolean).join(' · ');
                      const lining =
                        dyn?.lining === 'Lining'
                          ? liningExtras || 'Lining'
                          : dyn?.lining || '';
                      const sleeveRaw = dyn?.sleeveType || '';
                      const neckPriceSuffix =
                        (dyn?.blouseDesign === 'Work Blouse' || dyn?.blouseDesign === 'Hand Work Blouse') &&
                        dyn?.neckDesignPrice &&
                        dyn.neckDesignPrice > 0
                          ? ` (₹${Number(dyn.neckDesignPrice).toLocaleString('en-IN')})`
                          : '';
                      const catSummary =
                        dyn?.blouseDesign === 'Catalogue Design'
                          ? [
                              dyn?.catalogueFrontDesignCode ? `F:${dyn.catalogueFrontDesignCode}` : '',
                              dyn?.catalogueBackDesignCode ? `B:${dyn.catalogueBackDesignCode}` : '',
                            ]
                              .filter(Boolean)
                              .join(' ') || 'Catalogue'
                          : dyn?.blouseDesign
                            ? `${dyn.blouseDesign}${neckPriceSuffix}`
                            : '';
                      const designParts = [
                        catSummary,
                        dyn?.knotOption && dyn.knotOption !== 'Not Selected' ? dyn.knotOption : '',
                        dyn?.neckShapeLabel || '',
                        dyn?.materialSource === 'Shop' ? 'Shop Mat' : '',
                      ].filter(Boolean);
                      fold2Rows.push({
                        piece: `${pieceTitle} (Blouse)`,
                        lining,
                        blouseType: dyn?.blouseType || '',
                        sleeve: shortenSleeve(sleeveRaw),
                        designNeck: designParts.join(' · '),
                        notes: formatBlouseNotes(dyn, sp),
                      });
                    }
                  }
                } else {
                  const blouseFallback = fold2Garments.filter(
                    (x) => !x.isSareeItem || String(x.g?.label || '').toLowerCase().includes('blouse')
                  );
                  for (const { g } of blouseFallback) {
                    const lbl = String(g.label || g.category || 'Blouse').trim();
                    const qty = Math.max(1, Math.floor(Number(g.quantity) || 0));
                    fold2Rows.push({
                      piece: `${lbl} (×${qty})`,
                      lining: '',
                      blouseType: '',
                      sleeve: '',
                      designNeck: '',
                      notes: '',
                    });
                  }
                }

                const dense = fold2Rows.length >= 6;
                const cellPad = dense ? '0.9mm 1.2mm' : '1.3mm 1.6mm';
                const rowFont = dense ? '8.5pt' : '9.2pt';
                const pieceFont = dense ? '8.8pt' : '9.4pt';

                const rowsHtml = fold2Rows
                  .map(
                    (r) => `
                      <tr>
                        <td style="border:1px solid ${borderMain}; padding:${cellPad}; font-size:${pieceFont}; font-weight:800; color:#000; line-height:1.2;">
                          ${esc(r.piece)}
                        </td>
                        ${[r.lining, r.blouseType, r.sleeve, r.designNeck]
                          .map(
                            (v) =>
                              `<td style="border:1px solid ${borderMain}; padding:${cellPad}; text-align:center; color:#000; font-size:${rowFont}; font-weight:700; line-height:1.2; word-break:break-word;">${v ? esc(v) : '<span style="color:#94a3b8;">—</span>'}</td>`
                          )
                          .join('')}
                      </tr>${
                        r.notes
                          ? `<tr>
                        <td colspan="5" style="border:1px solid ${borderMain}; border-top:none; padding:0.8mm 1.6mm; font-size:7.6pt; font-weight:600; color:#222; background:#fafafa; line-height:1.25; word-break:break-word;">
                          <strong>Notes:</strong> ${esc(r.notes)}
                        </td>
                      </tr>`
                          : ''
                      }`
                  )
                  .join('');

                return `
        <div class="col-stack-left" style="flex:1.5; min-width:0;">
          <table data-fold2-spec-table="true" style="width:100%; border-collapse:collapse; border:1.5px solid ${borderMain}; background:#fff; table-layout:fixed;">
            <thead>
              <tr style="background:${softBg};">
                <th style="border:1px solid ${borderMain}; padding:1.3mm 1.6mm; text-align:left; font-size:8.6pt; font-weight:900; color:${primaryAccent}; width:26%;">PIECE</th>
                <th style="border:1px solid ${borderMain}; padding:1.3mm 1mm; text-align:center; font-size:8.4pt; font-weight:900; color:${primaryAccent}; width:16%;">LINING</th>
                <th style="border:1px solid ${borderMain}; padding:1.3mm 1mm; text-align:center; font-size:8.4pt; font-weight:900; color:${primaryAccent}; width:20%;">TYPE</th>
                <th style="border:1px solid ${borderMain}; padding:1.3mm 1mm; text-align:center; font-size:8.4pt; font-weight:900; color:${primaryAccent}; width:16%;">SLEEVE</th>
                <th style="border:1px solid ${borderMain}; padding:1.3mm 1mm; text-align:center; font-size:8.4pt; font-weight:900; color:${primaryAccent}; width:22%;">DESIGN / NECK</th>
              </tr>
            </thead>
            <tbody>
              ${
                rowsHtml ||
                `<tr><td colspan="5" style="border:1px solid ${borderMain}; padding:4mm; text-align:center; font-size:8.5pt; color:#64748b;">No blouse specifications</td></tr>`
              }
            </tbody>
          </table>
        </div>`;
              })()
        }<!-- end left half -->

        <!-- RIGHT HALF: OTHER INSTRUCTIONS -->
        <div class="col-stack-right">
          <div class="other-instructions-full">
            <div class="other-instructions-title">OTHER INSTRUCTIONS :</div>
            ${
              isBlankForm
                ? `<div class="other-instructions-blank" style="flex:1;background:#fff;"></div>`
                : isKurthi
                  ? `<div class="other-instructions-blank" style="flex:1;background:#fff;padding:1.8mm 2.2mm;font-size:8.5pt;line-height:1.4;color:#111;">${topInstructionNotes.map((n) => `<div style="margin-bottom:1mm;">&bull; ${n}</div>`).join('')}</div>`
                  : `<div class="other-instructions-blank" style="padding: 2mm 3mm; display: grid; grid-template-columns: auto 1fr; gap: 3mm; align-items: start;">
              <!-- LEFT SIDE: All 10 Converted Measurements -->
              <div style="display: flex; flex-direction: column; gap: 0.6mm;">
                ${[...convMain, ...convSleeves].map(item => `
                  <div style="font-size: 10.5pt; font-weight: 900; color: #111; line-height: 1.15; border-bottom: 1px dashed #ccc; padding-bottom: 0.5mm; white-space: nowrap;">
                    <span style="color: #1E293B;">${item.label}</span> = ${item.val}
                  </div>
                `).join('')}
              </div>

              <!-- RIGHT SIDE: Entered Right-Cluster Boxes (Larger) -->
              <div style="display: flex; flex-direction: column; align-items: center; gap: 2.5mm; border-left: 1.5px solid #222; padding-left: 2.5mm;">
                <div style="width: 48mm; min-height: 9mm; border: 1.4px solid #111; background: #fff; display: flex; align-items: center; justify-content: center; font-size: 13pt; font-weight: 900; color: #111; padding: 1mm;">
                  ${ws.bh_top_box || ''}
                </div>
                <div style="width: 48mm; min-height: 18mm; border: 1.4px solid #111; background: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 1.5mm;">
                  <span style="font-size: 8pt; font-weight: 800; color: #1E293B; line-height: 1; margin-bottom: 0.8mm;">BH</span>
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
      ${
        isKurthi && !isBlankForm
          ? `<div style="display:flex; justify-content:space-between; align-items:baseline; gap:2mm; padding:0.5mm 0 1.5mm; margin-bottom:1.8mm; border-bottom:1.5px solid ${borderMain}; font-size:8.8pt; line-height:1.2; width:100%;">
        <div style="white-space:nowrap;">
          <span style="font-weight:900; color:#000;">ORDER NO :</span>
          <span style="font-weight:800; color:#000; border-bottom:1px solid #000; padding:0 1.2mm;">${billNo}</span>
        </div>
        <div style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:44mm;">
          <span style="font-weight:900; color:#000;">NAME :</span>
          <span style="font-weight:900; color:${primaryAccent}; border-bottom:1px solid #000; padding:0 1.2mm;">${name}</span>
        </div>
        <div style="white-space:nowrap;">
          <span style="font-weight:900; color:#000;">R.NO :</span>
          <span style="font-weight:900; color:${primaryAccent}; border-bottom:1px solid #000; padding:0 1.2mm;">${rNo}</span>
        </div>
        <div style="white-space:nowrap;">
          <span style="font-weight:900; color:#000;">MOBILE :</span>
          <span style="font-weight:800; color:#000; border-bottom:1px solid #000; padding:0 1.2mm;">${recent3Phones[0] || ''}</span>
        </div>
        <div style="white-space:nowrap;">
          <span style="font-weight:900; color:#000;">DUE DATE :</span>
          <span style="font-weight:800; color:#000; border-bottom:1px solid #000; padding:0 1.2mm;">${dueDate}</span>
        </div>
      </div>`
          : `<div class="bottom-strip">
        <div class="bottom-field">
          <span class="lbl">NAME :</span>
          <span class="populated-val highlight-red">${name}</span>
        </div>
        <div class="bottom-field" style="max-width:45mm;">
          <span class="lbl">R.NO :</span>
          <span class="populated-val highlight-red">${rNo}</span>
        </div>
        <div class="bottom-field" style="max-width:64mm;">
          <span class="lbl" style="white-space:nowrap;">DUE DATE :</span>
          <span class="populated-val" style="white-space:nowrap;">${dueDate}</span>
        </div>
      </div>`
      }

      ${(() => {
        if (isBlankForm) return '';

        const esc = (s: unknown) =>
          String(s ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        const unitLower = String(order?.measurements?.unit || 'in').toLowerCase() === 'cm' ? 'cm' : '"';
        const waistVal = String(
          resolveSavedMeasurementValue(resolvedValues, 'waist', ['06', '6']) ||
            (order?.measurements?.waist !== undefined && order?.measurements?.waist !== ''
              ? order.measurements.waist
              : '') ||
            resolveSavedMeasurementValue(order?.measurements as any, 'waist', ['06', '6']) ||
            ''
        ).trim();
        const seatingVal = String(
          resolveSavedMeasurementValue(resolvedValues, 'seating', ['hip', 'hips', '07', '7']) ||
            (order?.measurements?.hip !== undefined && order?.measurements?.hip !== ''
              ? order.measurements.hip
              : '') ||
            resolveSavedMeasurementValue(order?.measurements as any, 'seating', ['hip', 'hips', '07', '7']) ||
            ''
        ).trim();
        const defaultBottomLen = String(
          resolveSavedMeasurementValue(resolvedValues, 'bottomHeight', ['bottomLength', '19', '17']) ||
            (order?.measurements?.bottomLength !== undefined && order?.measurements?.bottomLength !== ''
              ? order.measurements.bottomLength
              : '') ||
            resolveSavedMeasurementValue(order?.measurements as any, 'bottomHeight', ['bottomLength', '19', '17']) ||
            ''
        ).trim();

        // KURTHI FOLD 3: Clean text summary (no table) with selected bottoms, Waist, Seating, and auto-filled per-garment heights
        if (isKurthi) {
          const selectedBottomGarments = fold3BottomGarments.map((x) => x.g);
          const bottomItems: Array<{ id: string; label: string; qty: number }> =
            selectedBottomGarments.length > 0
              ? selectedBottomGarments.map((g: any) => ({
                  id: String(g.id || ''),
                  label: String(g.label || g.category || 'Bottom Wear').trim(),
                  qty: Math.max(1, Math.floor(Number(g.quantity) || 0)),
                }))
              : showBottomTable
                ? bottomWears.map((b: any) => ({
                    id: '',
                    label: String(b.type || 'Bottom Wear').trim(),
                    qty: Math.max(1, Math.floor(Number(b.quantity) || 0)),
                  }))
                : [];

          if (bottomItems.length === 0) return '';

          const itemListText = bottomItems
            .map((item) => (item.qty > 1 ? `${item.label} (×${item.qty})` : item.label))
            .join(', ');

          const heightEntries = bottomItems.map((item) => {
            const isSkirtItem = item.label.toLowerCase().includes('skirt');
            const customSkirtLen =
              isSkirtItem && item.id
                ? getCustomMeasVal(`skirt_length:${item.id}`) ||
                  String(resolvedValues?.[`skirt_length:${item.id}`] || '').trim()
                : '';
            const val = customSkirtLen || defaultBottomLen;
            return {
              label: item.label,
              val,
            };
          });

          const heightLineHtml = heightEntries
            .map((e) => {
              const formattedVal = e.val ? `${esc(e.val)} ${esc(unitLower)}` : '—';
              return `<span><strong>${esc(e.label)} :</strong> <span style="color:${primaryAccent}; font-weight:900;">${formattedVal}</span></span>`;
            })
            .join('<span style="color:#64748b; margin:0 2mm;">,</span> ');

          return `
      <div data-fold3-kurthi-summary="true" style="display:flex; gap:2.5mm; flex:1; min-height:0; align-items:stretch;">
        <div style="flex:1.45; min-width:0; display:flex; flex-direction:column; gap:1.8mm; padding:0.8mm 1.2mm; font-size:10.3pt; line-height:1.45; color:#111;">
          <div style="font-size:11pt; font-weight:900; color:${primaryAccent}; letter-spacing:0.2px; padding-bottom:1mm; border-bottom:1px dashed #cbd5e1;">
            ${esc(itemListText)}
          </div>
          <div style="display:flex; flex-direction:column; gap:1.1mm; margin-top:0.3mm;">
            <div>
              <strong>Waist :</strong>
              <span style="color:${primaryAccent}; font-weight:900; margin-left:1mm;">${waistVal ? `${esc(waistVal)} ${esc(unitLower)}` : '—'}</span>
            </div>
            <div>
              <strong>Seating :</strong>
              <span style="color:${primaryAccent}; font-weight:900; margin-left:1mm;">${seatingVal ? `${esc(seatingVal)} ${esc(unitLower)}` : '—'}</span>
            </div>
            <div style="margin-top:0.4mm; line-height:1.55;">
              ${heightLineHtml}
            </div>
          </div>
        </div>
        <div style="flex:0.95; min-width:0; border:1.5px solid ${borderMain}; display:flex; flex-direction:column; background:#fff;">
          <div style="background:${softBg}; border-bottom:1.2px solid ${borderMain}; padding:1.2mm 2mm; font-size:9pt; font-weight:900; color:${primaryAccent};">
            INSTRUCTIONS :
          </div>
          <div style="flex:1; background:#fff; padding:1.5mm 2mm; font-size:9pt; line-height:1.35; color:#111;">
            ${bottomInstructionNotes.map((n) => `<div style="margin-bottom:0.8mm;">&bull; ${esc(n)}</div>`).join('')}
          </div>
        </div>
      </div>`;
        }

        type Fold3Row = {
          piece: string;
          workOrModel: string;
          waist: string;
          length: string;
          isSareeOnly: boolean;
        };

        const fold3Rows: Fold3Row[] = [];
        const fold3Notes: string[] = [...bottomInstructionNotes];
        const seenNotes = new Set<string>(fold3Notes.map((n) => n.toLowerCase()));
        const pushNote = (txt: string) => {
          const clean = String(txt || '').trim();
          if (!clean || seenNotes.has(clean.toLowerCase())) return;
          seenNotes.add(clean.toLowerCase());
          fold3Notes.push(clean);
        };

        const decodedSpecs = specsList.map((sp: any) => {
          const dec = decodeDynamicSpecsFromNeckDepthNotes(sp?.neckDepthNotes);
          const dyn = (sp?.dynamicSpecs && typeof sp.dynamicSpecs === 'object'
            ? sp.dynamicSpecs
            : dec.dynamicSpecs) || null;
          const fam =
            dyn?.family ||
            resolveGarmentSpecFamily(String(sp?.category || sp?.title || ''));
          return { sp, dyn, fam };
        });

        const hasV2Fold3Specs = decodedSpecs.some(
          ({ fam }) => fam === 'OFF_SAREE' || fam === 'SAREE' || fam === 'BOTTOM_WEAR'
        );

        if (hasV2Fold3Specs) {
          for (const { sp, dyn, fam } of decodedSpecs) {
            const pieceTitle = String(sp?.title || sp?.category || 'Item').trim();
            if (fam === 'OFF_SAREE') {
              const comps: string[] = Array.isArray(dyn?.offSareeComponents) ? dyn.offSareeComponents : [];
              const hasSkirtComp = comps.includes('Skirt') || Boolean(dyn?.offSareeSkirtModel);
              const hasDrapeComp =
                comps.includes('Half Saree') ||
                (Array.isArray(dyn?.sareeFinishing) && dyn.sareeFinishing.length > 0);

              if (hasSkirtComp) {
                fold3Rows.push({
                  piece: `${pieceTitle} (Skirt)`,
                  workOrModel: dyn?.offSareeSkirtModel || 'Skirt',
                  waist: waistVal,
                  length: defaultBottomLen,
                  isSareeOnly: false,
                });
              }
              if (hasDrapeComp) {
                const fin = Array.isArray(dyn?.sareeFinishing) && dyn.sareeFinishing.length > 0
                  ? dyn.sareeFinishing.join(' + ')
                  : 'Half Saree';
                fold3Rows.push({
                  piece: `${pieceTitle} (Drape)`,
                  workOrModel: fin,
                  waist: '',
                  length: '',
                  isSareeOnly: true,
                });
              }
              if (!hasSkirtComp && !hasDrapeComp && !comps.includes('Half Saree Blouse')) {
                fold3Rows.push({
                  piece: pieceTitle,
                  workOrModel: 'Half Saree',
                  waist: waistVal,
                  length: defaultBottomLen,
                  isSareeOnly: false,
                });
              }
              if (sp?.customerInstructions) pushNote(`${pieceTitle}: ${sp.customerInstructions}`);
              if (sp?.tailorInstructions) pushNote(`${pieceTitle}: ${sp.tailorInstructions}`);
            } else if (fam === 'SAREE') {
              const fin =
                Array.isArray(dyn?.sareeFinishing) && dyn.sareeFinishing.length > 0
                  ? dyn.sareeFinishing.join(' + ')
                  : 'Falls / Zigzag';
              fold3Rows.push({
                piece: pieceTitle,
                workOrModel: fin,
                waist: '',
                length: '',
                isSareeOnly: true,
              });
              if (sp?.customerInstructions) pushNote(`${pieceTitle}: ${sp.customerInstructions}`);
              if (sp?.tailorInstructions) pushNote(`${pieceTitle}: ${sp.tailorInstructions}`);
            } else if (fam === 'BOTTOM_WEAR') {
              const srcId = String(dyn?.sourceGarmentId || '').trim();
              const isSkirtRow = pieceTitle.toLowerCase().includes('skirt');
              const rowLen = (isSkirtRow && srcId ? getCustomMeasVal(`skirt_length:${srcId}`) : '') || defaultBottomLen;
              const workParts = [
                dyn?.skirtModel || '',
                dyn?.bottomModel || '',
                dyn?.waistFinish || '',
                sp?.openingType || '',
              ].filter(Boolean);
              fold3Rows.push({
                piece: pieceTitle,
                workOrModel: workParts.join(' · '),
                waist: waistVal,
                length: rowLen,
                isSareeOnly: false,
              });
            }
          }
        } else {
          // Fallback for orders without V2 specs (e.g. legacy Kurthi bottoms or Saree/Half Saree quantities)
          const sareeQuantities = classifiedGarments.filter((x) => x.isSareeItem);
          for (const { g } of sareeQuantities) {
            const lbl = String(g.label || g.category || 'Saree').trim();
            const qty = Math.max(1, Math.floor(Number(g.quantity) || 0));
            const isHalf = lbl.toLowerCase().includes('half saree') || lbl.toLowerCase().includes('off saree');
            fold3Rows.push({
              piece: `${lbl} (×${qty})`,
              workOrModel: isHalf ? 'Skirt / Drape' : 'Falls / Zigzag',
              waist: isHalf ? waistVal : '',
              length: isHalf ? defaultBottomLen : '',
              isSareeOnly: !isHalf,
            });
          }

          const selectedBottomGarments = fold3BottomGarments.map((x) => x.g);
          const bottomItemsForTable: Array<{ id: string; label: string; qty: number }> =
            selectedBottomGarments.length > 0
              ? selectedBottomGarments.map((g: any) => ({
                  id: String(g.id || ''),
                  label: String(g.label || g.category || 'Bottom Wear').trim(),
                  qty: Math.max(1, Math.floor(Number(g.quantity) || 0)),
                }))
              : showBottomTable
                ? bottomWears.map((b: any) => ({
                    id: '',
                    label: String(b.type || 'Bottom Wear').trim(),
                    qty: Math.max(1, Math.floor(Number(b.quantity) || 0)),
                  }))
                : [];

          for (const item of bottomItemsForTable) {
            const isSkirtRow = item.label.toLowerCase().includes('skirt');
            const sp: any = specsList.find((s) => {
              const t = String(s.title || s.category || '').toLowerCase();
              return t && (t === item.label.toLowerCase() || t.includes(item.label.toLowerCase()));
            });
            const rowLen = (isSkirtRow && item.id ? getCustomMeasVal(`skirt_length:${item.id}`) : '') || defaultBottomLen;
            fold3Rows.push({
              piece: `${item.label} (×${item.qty})`,
              workOrModel: String(sp?.openingType || '').trim(),
              waist: waistVal,
              length: rowLen,
              isSareeOnly: false,
            });
          }
        }

        if (fold3Rows.length === 0) return '';

        const hasMeasurementRows = fold3Rows.some((r) => !r.isSareeOnly);
        const hasSareeOrHalfSareeRows = fold3Rows.some(
          (r) => r.isSareeOnly || r.piece.toLowerCase().includes('half saree')
        );
        const fold3Title = hasSareeOrHalfSareeRows && !isKurthi
          ? 'HALF SAREE SKIRT &amp; SAREE FINISHING (FALLS / ZIGZAG)'
          : 'BOTTOM WEAR SPECIFICATIONS &amp; CUTTING INSTRUCTIONS';
        const fold3SubTitle = hasSareeOrHalfSareeRows && !isKurthi
          ? 'FOLD 3 – BOTTOM / SAREE SECTION'
          : 'FOLD 3 – BOTTOM SECTION';

        const dense = fold3Rows.length >= 5;
        const cellPad = dense ? '0.9mm 1.3mm' : '1.3mm 1.8mm';
        const rowFont = dense ? '8.6pt' : '9.3pt';

        const bRowsHtml = fold3Rows
          .map((r) => {
            const measCols = hasMeasurementRows
              ? r.isSareeOnly
                ? `<td style="border:1px solid ${borderMain}; padding:${cellPad}; text-align:center; color:#94a3b8; background:#f8fafc; font-size:${rowFont};">—</td>
                   <td style="border:1px solid ${borderMain}; padding:${cellPad}; text-align:center; color:#94a3b8; background:#f8fafc; font-size:${rowFont};">—</td>`
                : `<td style="border:1px solid ${borderMain}; padding:${cellPad}; text-align:center; color:#000; font-size:${rowFont}; font-weight:700;">${r.waist ? esc(r.waist) : ''}</td>
                   <td style="border:1px solid ${borderMain}; padding:${cellPad}; text-align:center; color:#000; font-size:${rowFont}; font-weight:700;">${r.length ? esc(r.length) : ''}</td>`
              : '';
            return `
              <tr>
                <td style="border:1px solid ${borderMain}; padding:${cellPad}; font-size:${rowFont}; font-weight:800; color:#000; line-height:1.2;">
                  ${esc(r.piece)}
                </td>
                <td style="border:1px solid ${borderMain}; padding:${cellPad}; text-align:center; color:#000; font-size:${rowFont}; font-weight:700; line-height:1.2;">
                  ${r.workOrModel ? esc(r.workOrModel) : '<span style="color:#94a3b8;">—</span>'}
                </td>
                ${measCols}
              </tr>`;
          })
          .join('');

        return `
      <div style="margin-top:2mm; display:flex; flex-direction:column; flex:1; gap:1.8mm; min-height:0;">
        <div class="fold-2-hdr" style="margin-bottom:0;">
          <span>${fold3Title}</span>
          <span style="font-size:8.5pt; font-weight:700; color:#444;">${fold3SubTitle}</span>
        </div>
        <div style="display:flex; gap:2.5mm; flex:1; min-height:0; align-items:stretch;">
          <div style="flex:1.55; min-width:0;">
            <table data-fold3-bottom-table="true" style="width:100%; border-collapse:collapse; border:1.5px solid ${borderMain}; background:#fff; table-layout:fixed;">
              <thead>
                <tr style="background:${softBg};">
                  <th style="border:1px solid ${borderMain}; padding:1.3mm 1.8mm; text-align:left; font-size:8.6pt; font-weight:900; color:${primaryAccent}; width:${hasMeasurementRows ? '34%' : '45%'};">PIECE / ITEM</th>
                  <th style="border:1px solid ${borderMain}; padding:1.3mm 1mm; text-align:center; font-size:8.4pt; font-weight:900; color:${primaryAccent}; width:${hasMeasurementRows ? '34%' : '55%'};">WORK / MODEL</th>
                  ${
                    hasMeasurementRows
                      ? `<th style="border:1px solid ${borderMain}; padding:1.3mm 1mm; text-align:center; font-size:8.2pt; font-weight:900; color:${primaryAccent}; width:16%;">WAIST (06)</th>
                         <th style="border:1px solid ${borderMain}; padding:1.3mm 1mm; text-align:center; font-size:8.2pt; font-weight:900; color:${primaryAccent}; width:16%;">HEIGHT (19)</th>`
                      : ''
                  }
                </tr>
              </thead>
              <tbody>
                ${bRowsHtml}
              </tbody>
            </table>
          </div>
          <div style="flex:0.95; min-width:0; border:1.5px solid ${borderMain}; display:flex; flex-direction:column; background:#fff;">
            <div style="background:${softBg}; border-bottom:1.2px solid ${borderMain}; padding:1.2mm 2mm; font-size:9pt; font-weight:900; color:${primaryAccent};">
              BOTTOM / SAREE NOTES :
            </div>
            <div style="flex:1; background:#fff; padding:1.5mm 2mm; font-size:9pt; line-height:1.35; color:#111;">
              ${fold3Notes.map((n) => `<div style="margin-bottom:0.8mm;">&bull; ${esc(n)}</div>`).join('')}
            </div>
          </div>
        </div>
      </div>`;
      })()}
      ${
        false && showBottomTable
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
    <div style="border-bottom:2px solid #1E293B;padding-bottom:3mm;display:flex;justify-content:space-between;align-items:flex-end;">
      <div>
        <div style="font-size:13pt;font-weight:900;color:#1E293B;">GIRIRAJ CITY GARMENTS — CUSTOMER DESIGN REFERENCE</div>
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
        <div style="border:1.5px solid #1E293B;border-radius:3mm;padding:3mm;background:#fff;page-break-inside:avoid;">
          <div style="font-size:9pt;font-weight:900;color:#1E293B;margin-bottom:2mm;border-bottom:1px solid #E2E8F0;padding-bottom:1mm;">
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
  printHtmlDocument(html, {
    frameId: 'giriraj-booking-print-frame',
    windowFeatures: 'width=940,height=1180,scrollbars=yes',
  });
}

export function printBlankBookingForm(): void {
  printCustomerBookingForm(null);
}
