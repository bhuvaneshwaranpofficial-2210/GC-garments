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
import { decodeShopOrderNotes } from './print/OrderIntakeThreeFoldPrint';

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
  const oldRNo      = String((c as any)?.oldRNo || '').trim();
  const oldRNoBadge = oldRNo ? ` <span style="color:#111;font-size:8.2pt;font-weight:800;">(Old: ${oldRNo})</span>` : '';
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

  // Decode updated Order Intake notes & category-wise spec groups (if present)
  const decodedNotes = decodeShopOrderNotes(order?.measurements?.notes);
  const effectiveSpecGroups = decodedNotes.specGroups;
  const masterRemarkText = String(order?.cuttingDetails?.cuttingRemarks || '').trim();
  const combinedWritingNotes = [decodedNotes.textNotes, decodedNotes.fold3Notes, masterRemarkText]
    .filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i)
    .join('\n')
    .trim();

  // Separate drawing/sketch items vs regular photo items from order.referenceImages & garmentSpecs
  const allCollectedRefs: any[] = [];
  const seenRefKeys = new Set<string>();
  if (Array.isArray(order?.referenceImages)) {
    for (const r of order!.referenceImages) {
      if (r?.url && !seenRefKeys.has(r.id || r.url)) {
        seenRefKeys.add(r.id || r.url);
        allCollectedRefs.push(r);
      }
    }
  }
  if (Array.isArray(order?.garmentSpecs)) {
    for (const s of order!.garmentSpecs) {
      if (Array.isArray(s.referenceImages)) {
        for (const r of s.referenceImages) {
          if (r?.url && !seenRefKeys.has(r.id || r.url)) {
            seenRefKeys.add(r.id || r.url);
            allCollectedRefs.push({ ...r, garmentType: (r as any).garmentType || s.category || s.title });
          }
        }
      }
    }
  }

  const isDrawingRef = (ref: any): boolean => {
    if (ref?.isDrawing) return true;
    const lbl = String(ref?.title || ref?.label || ref?.garmentType || ref?.notes || '').toLowerCase();
    const urlStr = String(ref?.url || '').toLowerCase();
    return (
      lbl.includes('sketch') ||
      lbl.includes('drawing') ||
      lbl.includes('fold 2 sketch') ||
      lbl.includes('pen note') ||
      urlStr.includes('sketch-')
    );
  };
  const drawingRefs = allCollectedRefs.filter(isDrawingRef);
  const photoRefs = allCollectedRefs.filter((r) => !isDrawingRef(r));

  const escHtml = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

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

/* Fold 1 (Original Blank: 108mm | Populated Order: 92mm so Fold 3 gets full 1:1 drawing height) */
.fold-1 {
  ${isBlankForm ? 'height: 108mm;\n  max-height: 108mm;' : 'height: 92mm;\n  max-height: 92mm;\n  flex-shrink: 0;'}
  border-bottom: 2px dashed #666;
  padding-bottom: 1.5mm;
  margin-bottom: 1.5mm;
  overflow: hidden;
  position: relative;
}

/* Fold 2 (Specs + Conversion & Cutting Specs) */
.fold-2 {
  ${isBlankForm ? 'height: 108mm;\n  max-height: 108mm;' : 'height: 108mm;\n  max-height: 108mm;\n  flex-shrink: 0;'}
  border-bottom: 2px dashed #666;
  padding-bottom: 1.5mm;
  margin-bottom: 1.5mm;
  overflow: hidden;
  position: relative;
}

/* Fold 3 (Full 1:1 Third Fold ~78mm for Blouse Notes & Drawings / Kurthi Bottom Wear) */
.fold-3 {
  flex: 1 0 0;
  display: flex;
  flex-direction: column;
  min-height: ${isBlankForm ? '0' : '78mm'};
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
        <td><span class="val-block highlight-red">${rNo}${oldRNoBadge}</span></td>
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
        <td style="width:42mm;"><span class="val-block highlight-red">${rNo}${oldRNoBadge}</span></td>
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
                // Updated comma-separated Category Specifications (matching Order Intake, NO thumbnails on 3-Fold)
                if (effectiveSpecGroups.length > 0) {
                  const specDense = effectiveSpecGroups.length >= 6;
                  const specFont = specDense ? '7.6pt' : effectiveSpecGroups.length >= 4 ? '8.2pt' : '8.8pt';
                  const specNoteFont = specDense ? '7pt' : '7.5pt';
                  const specPad = specDense ? '0.9mm 1.4mm' : '1.2mm 1.6mm';
                  const rowsHtml = effectiveSpecGroups
                    .map((g, gIdx) => {
                      const qty = Math.max(1, Number(g.quantity || 1));
                      const baseUnit = isKurthi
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
                        !rawLabel || /^(blouse|kurti\s*\/\s*top)\s*(group)?\s*\d+$/i.test(rawLabel);
                      const headingPrefix = isDefaultLabel
                        ? `Category ${gIdx + 1} (${qty} ${baseUnit})`
                        : `Category ${gIdx + 1} · ${rawLabel} (${qty} ${baseUnit})`;

                      return `
                        <div style="border:1px solid #111;border-radius:2.5px;padding:${specPad};background:${gIdx % 2 === 0 ? '#fff' : '#fafafa'};line-height:1.35;word-break:break-word;">
                          <div style="font-size:${specFont};color:#111;">
                            <span style="font-weight:900;color:${primaryAccent};">${escHtml(headingPrefix)} - </span>
                            <span style="font-weight:700;">${escHtml(mainParts.join(', ') || '—')}</span>
                          </div>
                          ${
                            extraParts.length > 0
                              ? `<div style="margin-top:0.4mm;font-size:${specNoteFont};font-weight:700;color:#333;">
                                  <span style="font-weight:900;color:${primaryAccent};">Notes:</span> ${escHtml(extraParts.join(', '))}
                                </div>`
                              : ''
                          }
                        </div>`;
                    })
                    .join('');
                  return `
        <div class="col-stack-left" style="border:1.5px solid ${borderMain}; background:#fff; padding:1.6mm 2mm; display:flex; flex-direction:column; min-height:0; overflow:hidden; gap:1mm;">
          <div style="font-size:8.2pt; font-weight:900; color:${primaryAccent}; border-bottom:1px solid ${borderMain}; padding-bottom:0.8mm; letter-spacing:0.3px;">
            CATEGORY SPECIFICATIONS :
          </div>
          <div style="display:flex;flex-direction:column;gap:${specDense ? '0.9mm' : '1.3mm'};overflow:hidden;">
            ${rowsHtml}
          </div>
        </div>`;
                }

                // Fallback: clean Order Intake notes + spec notes (when no category groups were entered)
                const fallbackNotes = [decodedNotes.textNotes, ...topInstructionNotes]
                  .filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i)
                  .join('\n');
                return `
        <div class="col-stack-left" style="border:1.5px solid ${borderMain}; background:#fff; padding:2mm 2.5mm; display:flex; flex-direction:column; min-height:0; overflow:hidden;">
          <div style="font-size:8.5pt; font-weight:900; color:${primaryAccent}; border-bottom:1px solid ${borderMain}; padding-bottom:1mm; margin-bottom:1.5mm; letter-spacing:0.3px;">
            ORDER INTAKE INSTRUCTIONS / NOTES :
          </div>
          <div style="flex:1; font-size:9.2pt; line-height:1.42; font-weight:700; color:#111; white-space:pre-wrap; word-break:break-word;">
            ${fallbackNotes ? escHtml(fallbackNotes) : ''}
          </div>
        </div>`;
              })()
        }<!-- end left half -->

        <!-- RIGHT HALF: KURTHI = NOTES & DRAWINGS (97×90mm) | BLOUSE = CONVERSION & CUTTING SPECS -->
        <div class="col-stack-right">
          <div class="other-instructions-full">
            ${
              isKurthi && !isBlankForm
                ? (() => {
                    const kurthiFold2Notes = [decodedNotes.textNotes, masterRemarkText]
                      .filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i)
                      .join('\n')
                      .trim();
                    const isSingleKurthiDrawing = drawingRefs.length === 1;
                    const kDrawCols = drawingRefs.length <= 1 ? 1 : 2;
                    const kDrawMaxH = drawingRefs.length <= 1 ? '88mm' : '42mm';
                    const kurthiDrawingsHtml =
                      drawingRefs.length > 0
                        ? isSingleKurthiDrawing
                          ? `<img src="${escHtml(drawingRefs[0].url)}" alt="${escHtml(drawingRefs[0].title || 'Kurthi Design Sketch')}" style="position:absolute;inset:0;z-index:2;width:100%;height:100%;max-height:90mm;object-fit:contain;pointer-events:none;display:block;" />`
                          : `<div style="position:relative;z-index:2;display:grid;grid-template-columns:repeat(${kDrawCols},minmax(0,1fr));gap:1.5mm;width:100%;margin-top:${kurthiFold2Notes ? '1.5mm' : '0'};flex:1;min-height:0;align-content:start;">
                              ${drawingRefs
                                .map(
                                  (d, idx) => `
                                <div style="border:1px solid #cbd5e1;border-radius:3px;padding:0.8mm;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;">
                                  <img src="${escHtml(d.url)}" alt="${escHtml(d.title || `Sketch ${idx + 1}`)}" style="width:100%;max-height:${kDrawMaxH};object-fit:contain;display:block;" />
                                </div>`
                                )
                                .join('')}
                            </div>`
                        : '';
                    return `
            <div class="other-instructions-title">NOTES &amp; DRAWINGS :</div>
            <div class="other-instructions-blank" style="position:relative;flex:1;min-height:84mm;display:flex;flex-direction:column;padding:1.5mm 2mm;background:#fff;overflow:hidden;">
              ${
                kurthiFold2Notes
                  ? `<div style="position:relative;z-index:1;font-size:9.5pt;line-height:1.42;font-weight:700;color:#111;white-space:pre-wrap;word-break:break-word;">${escHtml(kurthiFold2Notes)}</div>`
                  : ''
              }
              ${kurthiDrawingsHtml}
            </div>`;
                  })()
                : `
            <div class="other-instructions-title">CONVERSION &amp; CUTTING SPECS :</div>
            ${
              isBlankForm
                ? `<div class="other-instructions-blank" style="flex:1;background:#fff;"></div>`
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
                <div style="width: 48mm; min-height: 12mm; border: 1.4px solid #111; border-radius: 3.5mm; background: #fff; display: flex; overflow: hidden;">
                  <div style="width: 50%; border-right: 1.2px solid #111; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 0.8mm 1mm;">
                    <span style="font-size: 7pt; font-weight: 800; color: #1E293B; line-height: 1; margin-bottom: 0.5mm;">FN</span>
                    <span style="font-size: 11.5pt; font-weight: 900; color: #111; line-height: 1.1;">${ws.right_note_box || resolvedValues?.frontNeckHeight || order?.measurements?.frontNeckDepth || ''}</span>
                  </div>
                  <div style="width: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 0.8mm 1mm;">
                    <span style="font-size: 7pt; font-weight: 800; color: #1E293B; line-height: 1; margin-bottom: 0.5mm;">BN</span>
                    <span style="font-size: 11.5pt; font-weight: 900; color: #111; line-height: 1.1;">${ws.neck_entry_box || resolvedValues?.backNeckHeight || order?.measurements?.backNeckDepth || ''}</span>
                  </div>
                </div>
              </div>
            </div>`
            }`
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
          ? `<div style="display:flex; justify-content:space-between; align-items:baseline; gap:1.5mm; padding:0.5mm 0 1.2mm; margin-bottom:1.5mm; border-bottom:1.5px solid ${borderMain}; font-size:8.1pt; line-height:1.2; width:100%;">
        <div style="white-space:nowrap;">
          <span style="font-weight:900; color:#000;">ORDER :</span>
          <span style="font-weight:800; color:#000; border-bottom:1px solid #000; padding:0 1mm;">${billNo}</span>
        </div>
        <div style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex:1; min-width:30mm;">
          <span style="font-weight:900; color:#000;">NAME :</span>
          <span style="font-weight:900; color:${primaryAccent}; border-bottom:1px solid #000; padding:0 1mm;">${name}</span>
        </div>
        <div style="white-space:nowrap;">
          <span style="font-weight:900; color:#000;">R.NO :</span>
          <span style="font-weight:900; color:${primaryAccent}; border-bottom:1px solid #000; padding:0 1mm;">${rNo}${oldRNoBadge}</span>
        </div>
        <div style="white-space:nowrap;">
          <span style="font-weight:900; color:#000;">MOB :</span>
          <span style="font-weight:800; color:#000; border-bottom:1px solid #000; padding:0 1mm;">${recent3Phones[0] || ''}</span>
        </div>
        <div style="white-space:nowrap;">
          <span style="font-weight:900; color:#000;">DUE :</span>
          <span style="font-weight:800; color:#000; border-bottom:1px solid #000; padding:0 1mm;">${dueDate}</span>
        </div>
      </div>`
          : `<div class="bottom-strip">
        <div class="bottom-field">
          <span class="lbl">NAME :</span>
          <span class="populated-val highlight-red">${name}</span>
        </div>
        <div class="bottom-field" style="max-width:65mm;">
          <span class="lbl">R.NO :</span>
          <span class="populated-val highlight-red">${rNo}${oldRNoBadge}</span>
        </div>
        <div class="bottom-field" style="max-width:64mm;">
          <span class="lbl" style="white-space:nowrap;">DUE DATE :</span>
          <span class="populated-val" style="white-space:nowrap;">${dueDate}</span>
        </div>
      </div>`
      }

      ${(() => {
        if (isBlankForm) return '';
        // KURTHI MODE: Fold 3 = Separate Bottom Wear Section (drawings go to separate image printout!)
        if (isKurthi) {
          const bottomItemsList =
            bottomWears.length > 0
              ? bottomWears.slice(0, 6).map((bw: any) => {
                  const bwColors =
                    Array.isArray(bw.identificationColors) && bw.identificationColors.length > 0
                      ? bw.identificationColors
                      : [bw.identificationColor || '#64748B'];
                  const dots = bwColors
                    .map(
                      (hex: string) =>
                        `<span style="display:inline-block;width:3.6mm;height:3.6mm;border-radius:50%;background:${hex};border:0.4mm solid #333;"></span>`
                    )
                    .join('');
                  return `<span style="display:inline-flex;align-items:center;gap:1mm;font-weight:700;color:#111;">${dots}${escHtml(bw.type)} — Qty: ${bw.quantity}</span>`;
                })
              : fold3BottomGarments.slice(0, 6).map(
                  (item) =>
                    `<span style="display:inline-flex;align-items:center;gap:1mm;font-weight:700;color:#111;">${escHtml(item.g.label || item.g.category)} — Qty: ${item.g.quantity}</span>`
                );

          const bottomNotesText = [decodedNotes.fold3Notes, ...bottomInstructionNotes]
            .filter(Boolean)
            .join('\n')
            .trim();

          return `
      <!-- KURTHI FOLD 3: SEPARATE BOTTOM WEAR SECTION -->
      <div style="display:flex;gap:3mm;margin-top:1.5mm;align-items:stretch;flex:1;min-height:0;">
        <!-- LEFT SIDE (~54%): Bottom Wear Measurements & Selected Bottom Types -->
        <div style="width:54%;display:flex;flex-direction:column;gap:1.5mm;">
          <table style="width:100%;border-collapse:collapse;font-size:8.6pt;border:1.5px solid #1B365D;">
            <thead>
              <tr style="background:#1B365D;color:#FFF;">
                <th style="border:1px solid #1B365D;padding:0.8mm 1.5mm;text-align:left;width:44%;font-size:8pt;letter-spacing:0.3px;">BOTTOM WEAR PART</th>
                <th style="border:1px solid #1B365D;padding:0.8mm 1.5mm;text-align:center;width:28%;font-size:8pt;letter-spacing:0.3px;">ACTUAL</th>
                <th style="border:1px solid #1B365D;padding:0.8mm 1.5mm;text-align:center;width:28%;font-size:8pt;letter-spacing:0.3px;">CONVERTED</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="border:1px solid #444;padding:0.8mm 1.5mm;font-weight:700;">06 · Waist</td>
                <td style="border:1px solid #444;padding:0.8mm 1.5mm;text-align:center;font-weight:800;color:#7B1113;">${resolvedValues?.waist || order?.measurements?.waist || resolveSavedMeasurementValue(order?.measurements as any, '06') || ''}</td>
                <td style="border:1px solid #444;padding:0.8mm 1.5mm;text-align:center;font-weight:800;color:#1B365D;"></td>
              </tr>
              <tr>
                <td style="border:1px solid #444;padding:0.8mm 1.5mm;font-weight:700;">07 · Seating (Hip)</td>
                <td style="border:1px solid #444;padding:0.8mm 1.5mm;text-align:center;font-weight:800;color:#7B1113;">${resolvedValues?.seating || order?.measurements?.hip || resolveSavedMeasurementValue(order?.measurements as any, '07') || ''}</td>
                <td style="border:1px solid #444;padding:0.8mm 1.5mm;text-align:center;font-weight:800;color:#1B365D;"></td>
              </tr>
              <tr>
                <td style="border:1px solid #444;padding:0.8mm 1.5mm;font-weight:700;">17 · Bottom Height</td>
                <td style="border:1px solid #444;padding:0.8mm 1.5mm;text-align:center;font-weight:800;color:#7B1113;">${resolvedValues?.bottomHeight || order?.measurements?.bottomLength || resolveSavedMeasurementValue(order?.measurements as any, '17') || ''}</td>
                <td style="border:1px solid #444;padding:0.8mm 1.5mm;text-align:center;font-weight:800;color:#1B365D;"></td>
              </tr>
            </tbody>
          </table>

          <div style="border:1px solid #1B365D;padding:1mm 1.5mm;font-size:8.2pt;min-height:8mm;background:#F8FAFC;flex:1;">
            <div style="font-weight:900;color:#1B365D;margin-bottom:0.5mm;font-size:7.8pt;text-transform:uppercase;">Bottom Wear Selected :</div>
            <div style="display:flex;flex-wrap:wrap;gap:1mm 2.5mm;">
              ${bottomItemsList.length > 0 ? bottomItemsList.join('') : '<span style="color:#64748b;font-style:italic;">—</span>'}
            </div>
          </div>
        </div>

        <!-- RIGHT SIDE (~46%): Bottom Wear Notes & Writing Space -->
        <div style="width:46%;border:1.5px solid #1B365D;display:flex;flex-direction:column;">
          <div style="background:#1B365D;color:#FFF;padding:0.8mm 2mm;font-size:8.2pt;font-weight:800;letter-spacing:0.3px;text-align:center;">
            BOTTOM WEAR NOTES / WRITINGS
          </div>
          <div style="flex:1;min-height:28mm;background:#FFF;padding:1.5mm 2mm;font-size:8.8pt;font-weight:700;color:#111;white-space:pre-wrap;word-break:break-word;">${bottomNotesText ? escHtml(bottomNotesText) : ''}</div>
        </div>
      </div>`;
        }

        // BLOUSE MODE: Fold 3 = Writing Notes & Drawings (1:1 Full Fold 3 size ~66mm height)
        const isSingleUnifiedDrawing = drawingRefs.length === 1;
        const drawingCols = drawingRefs.length <= 1 ? 1 : drawingRefs.length <= 4 ? 2 : 3;
        const drawingMaxH = drawingRefs.length <= 1 ? '64mm' : '32mm';
        const blouseDrawingsHtml =
          drawingRefs.length > 0
            ? isSingleUnifiedDrawing
              ? `<img src="${escHtml(drawingRefs[0].url)}" alt="${escHtml(drawingRefs[0].title || 'Design Sketch')}" style="position:absolute;inset:0;z-index:2;width:100%;height:100%;max-height:66mm;object-fit:contain;pointer-events:none;display:block;" />`
              : `<div style="position:relative;z-index:2;display:grid;grid-template-columns:repeat(${drawingCols},minmax(0,1fr));gap:1.5mm;width:100%;margin-top:${combinedWritingNotes ? '1.5mm' : '0'};flex:1;min-height:0;align-content:start;">
                  ${drawingRefs
                    .map(
                      (d, idx) => `
                    <div style="border:1px solid #cbd5e1;border-radius:3px;padding:0.8mm;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;">
                      <img src="${escHtml(d.url)}" alt="${escHtml(d.title || `Sketch ${idx + 1}`)}" style="width:100%;max-height:${drawingMaxH};object-fit:contain;display:block;" />
                    </div>`
                    )
                    .join('')}
                </div>`
            : '';

        return `
      <div style="position:relative;flex:1;min-height:58mm;display:flex;flex-direction:column;padding:1mm 0.5mm;background:#fff;overflow:hidden;">
        ${
          combinedWritingNotes
            ? `<div style="position:relative;z-index:1;font-size:9.5pt;line-height:1.42;font-weight:700;color:#111;white-space:pre-wrap;word-break:break-word;">${escHtml(combinedWritingNotes)}</div>`
            : ''
        }
        ${blouseDrawingsHtml}
      </div>`;
      })()}
    </div>
  </div><!-- end fold-3 -->

</div><!-- end .page -->

${(() => {
  if (options?.includeReferenceImages === false || !order) return '';
  // For Kurthi: include BOTH reference photos AND drawings on the separate image printout page
  // For Blouse: drawings are printed in Fold 3, so separate image printout shows reference photos
  const sheetRefs = isKurthi ? [...photoRefs, ...drawingRefs] : photoRefs;
  if (sheetRefs.length === 0) return '';

  // Map category group photo URLs -> Category Number badge
  const urlToCatBadge = new Map<string, { badge: string; caption: string }>();
  effectiveSpecGroups.forEach((g, gIdx) => {
    const qty = Math.max(1, Number(g.quantity || 1));
    const unit = isKurthi ? (qty === 1 ? 'Kurti' : 'Kurtis') : qty === 1 ? 'Blouse' : 'Blouses';
    const summary = [g.lining, g.cutType, g.sleeve, g.neckPreset].filter(Boolean).join(', ');
    const info = {
      badge: `CATEGORY ${gIdx + 1}`,
      caption: `Category ${gIdx + 1} (${qty} ${unit})${summary ? ` - ${summary}` : ''}`,
    };
    (Array.isArray(g.photoUrls) ? g.photoUrls : []).forEach((u) => {
      if (u) urlToCatBadge.set(u, info);
    });
  });

  const garmentSummary = activeGarments
    .map((g: any) => `${g.label || g.category} × ${g.quantity}`)
    .join(', ');

  return `
  <div class="page" style="page-break-before:always;padding:8mm;display:flex;flex-direction:column;gap:4mm;">
    <div style="border-bottom:2px solid #1E293B;padding-bottom:3mm;display:flex;justify-content:space-between;align-items:flex-end;">
      <div>
        <div style="font-size:13pt;font-weight:900;color:#1E293B;">GIRIRAJ CITY GARMENTS — ${isKurthi ? 'KURTHI REFERENCE IMAGES &amp; DRAWINGS' : 'CUSTOMER DESIGN REFERENCE IMAGES'}</div>
        <div style="font-size:10pt;font-weight:700;color:#111;margin-top:1mm;">
          Order: <strong>#${billNo}</strong> &nbsp;|&nbsp; Customer: <strong>${name}</strong> &nbsp;|&nbsp; R.NO: <strong>${rNo}${oldRNo ? ` (Old: ${oldRNo})` : ''}</strong> &nbsp;|&nbsp; Due: <strong>${dueDate || '—'}</strong>
        </div>
        ${garmentSummary ? `<div style="font-size:9pt;font-weight:700;color:#333;margin-top:1mm;">Dress &amp; Qty: ${garmentSummary}</div>` : ''}
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(2, 1fr);gap:4mm;align-items:start;">
      ${sheetRefs
        .map((ref, rIdx) => {
          const isDrw = isDrawingRef(ref);
          const catInfo = urlToCatBadge.get(ref.url);
          const rawLbl = String(ref.title || ref.label || ref.garmentType || '').trim();
          const catMatch = rawLbl.match(/category\s*(\d+)/i);
          const catBadge = catInfo?.badge || (catMatch ? `CATEGORY ${catMatch[1]}` : '');
          const tagLabel = isDrw ? 'DRAWING' : 'REFERENCE IMAGE';
          const tagBg = isDrw ? '#080808' : '#1E293B';
          const caption = catInfo?.caption || rawLbl || (isDrw ? `Drawing #${rIdx + 1}` : `Reference #${rIdx + 1}`);
          return `
        <div style="border:1.5px solid #1E293B;border-radius:3mm;padding:2.5mm;background:#fff;page-break-inside:avoid;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:2mm;margin-bottom:1.8mm;border-bottom:1px solid #E2E8F0;padding-bottom:1mm;">
            <div style="display:flex;align-items:center;gap:1.5mm;flex-wrap:wrap;">
              ${catBadge ? `<span style="background:#b91c1c;color:#fff;padding:0.5mm 2mm;border-radius:2px;font-size:7.5pt;font-weight:900;">${escHtml(catBadge)}</span>` : ''}
              <span style="background:${tagBg};color:#fff;padding:0.5mm 2mm;border-radius:2px;font-size:7.5pt;font-weight:900;">${tagLabel}</span>
            </div>
            <span style="font-size:8pt;font-weight:800;color:#475569;">#${rIdx + 1}</span>
          </div>
          <div style="width:100%;height:72mm;display:flex;align-items:center;justify-content:center;background:#fafafa;">
            <img src="${escHtml(ref.url)}" alt="${escHtml(caption)}" style="max-width:100%;max-height:100%;object-fit:contain;" />
          </div>
          <div style="font-size:8.2pt;color:#111;margin-top:1.5mm;font-weight:800;">${escHtml(caption)}</div>
          ${ref.notes && ref.notes !== caption ? `<div style="font-size:7.8pt;color:#333;margin-top:0.5mm;font-weight:600;">Notes: ${escHtml(ref.notes)}</div>` : ''}
        </div>`;
        })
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

export function printBlankBookingForm(mode: 'BLOUSE' | 'KURTHI' = 'BLOUSE'): void {
  printCustomerBookingForm(null, undefined, {
    hideBottomFold: mode !== 'KURTHI',
    includeReferenceImages: false,
    mode,
  });
}
