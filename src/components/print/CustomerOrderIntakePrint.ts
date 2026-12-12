import type { GarmentQuantityItem, Order } from '../../types/order';
import { inferGarmentSection } from '../../data/orderIntakeGarments';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { printHtmlDocument } from '../../utils/printHtmlDocument';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanText(value: unknown): string {
  return String(value ?? '').trim();
}

function formatWorkspaceLabel(order: Order): { badge: string; title: string; accent: string; softBg: string } {
  if (order.cuttingOrderType === 'BLOUSE') {
    return {
      badge: 'BLOUSE',
      title: 'Blouse Tailoring Order',
      accent: '#9E2A2B',
      softBg: '#FDF3F2',
    };
  }
  if (order.cuttingOrderType === 'KURTHI') {
    return {
      badge: 'KURTHI & OTHERS',
      title: 'Kurthi, Top & Bottom Wear Order',
      accent: '#B84F35',
      softBg: '#FBF3EF',
    };
  }
  return {
    badge: 'UNCLASSIFIED',
    title: 'Bespoke Tailoring Order',
    accent: '#3B2B25',
    softBg: '#F5F2EE',
  };
}

function collectContactPhones(order: Order): { primary: string; additional: string[] } {
  const c = order.customer || ({} as Order['customer']);
  const primary = cleanText(c.primaryPhone);
  const seen = new Set<string>();
  if (primary) seen.add(primary.replace(/\D/g, '') || primary);

  const additional: string[] = [];
  const rawExtras = [
    c.secondaryPhone,
    ...(Array.isArray(c.additionalPhones) ? c.additionalPhones : []),
  ];
  for (const raw of rawExtras) {
    const val = cleanText(raw);
    if (!val) continue;
    const key = val.replace(/\D/g, '') || val;
    if (seen.has(key)) continue;
    seen.add(key);
    additional.push(val);
  }
  return { primary, additional };
}

function resolveAddress(order: Order): string {
  const c = order.customer || ({} as Order['customer']);
  const direct = cleanText(c.fullAddress);
  if (direct) return direct;

  const parts = [
    c.doorNo ? `No. ${cleanText(c.doorNo)}` : '',
    cleanText(c.street),
    cleanText(c.areaLocation),
    cleanText(c.city),
    cleanText(c.district) && cleanText(c.district) !== cleanText(c.city)
      ? `${cleanText(c.district)} Dt`
      : '',
    cleanText(c.state),
    cleanText(c.pinCode) ? `PIN: ${cleanText(c.pinCode)}` : '',
  ].filter(Boolean);

  return parts.join(', ');
}

function collectOrderNotes(order: Order): string[] {
  const notes: string[] = [];
  const seen = new Set<string>();
  const push = (text: string) => {
    const t = cleanText(text);
    if (!t || seen.has(t.toLowerCase())) return;
    seen.add(t.toLowerCase());
    notes.push(t);
  };

  if (typeof (order as any).notes === 'string') {
    push((order as any).notes);
  }
  if (Array.isArray(order.garmentSpecs)) {
    for (const spec of order.garmentSpecs) {
      const ci = cleanText(spec.customerInstructions);
      if (ci) {
        const prefix = cleanText(spec.title || spec.category);
        push(prefix ? `${prefix}: ${ci}` : ci);
      }
    }
  }
  return notes;
}

interface GroupedGarments {
  blouseItems: GarmentQuantityItem[];
  topItems: GarmentQuantityItem[];
  bottomItems: GarmentQuantityItem[];
  totalBlouseQty: number;
  totalTopQty: number;
  totalBottomQty: number;
  totalOrderQty: number;
}

function groupActiveGarments(order: Order): GroupedGarments {
  const active = (Array.isArray(order.garmentQuantities) ? order.garmentQuantities : [])
    .filter((g) => Math.floor(Number(g?.quantity) || 0) > 0)
    .map((g) => ({
      ...g,
      quantity: Math.max(1, Math.floor(Number(g.quantity) || 0)),
      label: cleanText(g.label || g.category || 'Garment'),
    }));

  const blouseItems: GarmentQuantityItem[] = [];
  const topItems: GarmentQuantityItem[] = [];
  const bottomItems: GarmentQuantityItem[] = [];

  for (const item of active) {
    if (order.cuttingOrderType === 'BLOUSE') {
      blouseItems.push(item);
      continue;
    }
    const sec = inferGarmentSection(item);
    if (sec === 'BLOUSE') {
      blouseItems.push(item);
    } else if (sec === 'BOTTOM_WEAR') {
      bottomItems.push(item);
    } else {
      topItems.push(item);
    }
  }

  const sumQty = (arr: GarmentQuantityItem[]) => arr.reduce((s, i) => s + i.quantity, 0);
  const totalBlouseQty = sumQty(blouseItems);
  const totalTopQty = sumQty(topItems);
  const totalBottomQty = sumQty(bottomItems);

  return {
    blouseItems,
    topItems,
    bottomItems,
    totalBlouseQty,
    totalTopQty,
    totalBottomQty,
    totalOrderQty: totalBlouseQty + totalTopQty + totalBottomQty,
  };
}

function renderGarmentTableRows(items: GarmentQuantityItem[], categoryLabel: string, startIndex: number): string {
  return items
    .map((item, idx) => {
      const subTag =
        item.subGroup === 'SKIRT'
          ? 'Skirt'
          : item.subGroup === 'OTHER_BOTTOM'
            ? 'Bottom Wear'
            : categoryLabel;
      const customBadge = item.isCustom
        ? `<span class="tag-custom">Custom</span>`
        : '';
      return `
        <tr>
          <td class="col-idx">${startIndex + idx}</td>
          <td class="col-name">
            <span class="garment-name">${esc(item.label)}</span>
            ${customBadge}
          </td>
          <td class="col-cat">${esc(subTag)}</td>
          <td class="col-qty">${item.quantity}</td>
        </tr>`;
    })
    .join('');
}

/**
 * Builds the redesigned, standalone Page 1 — Customer Order Intake A4 Printout.
 *
 * Strictly contains ONLY Page 1 order-intake data:
 * - Giriraj City Garments branding
 * - Unique Order / Bill ID, Order Date, Expected Delivery Date, Workspace Category
 * - Customer Name, Customer ID / R.NO, mandatory contact details, optional family/address details
 * - Selected garment category, garment names, individual quantities, and quantity totals
 * - Customer intake notes & special instructions (and design reference photo count, if uploaded)
 *
 * Strictly EXCLUDES:
 * - Measurements, measurement diagrams, measurement tables
 * - Provisional estimates, final billing, prices, totals, taxes, payments, receipts
 * - Cutting, stitching, QC, or dispatch stage information
 */
export function buildCustomerOrderIntakeA4HTML(order: Order): string {
  const c = order.customer || ({} as Order['customer']);
  const billNo = cleanText(c.billNumber || order.id) || 'UNASSIGNED';
  const customerId = cleanText(c.customerId) || 'N/A';
  const oldRNo = cleanText((c as any).oldRNo);
  const customerName = cleanText(c.customerName) || 'Not Specified';

  const orderDateRaw = cleanText(c.date) || (order.createdAt ? String(order.createdAt).slice(0, 10) : '');
  const orderDate = formatDateDDMMYYYY(orderDateRaw, 'Not Set');
  const dueDate = formatDateDDMMYYYY(cleanText(order.billing?.dueDate), 'Not Set');
  const priority = cleanText(order.billing?.priority);

  const workspace = formatWorkspaceLabel(order);
  const phones = collectContactPhones(order);
  const address = resolveAddress(order);
  const fatherName = cleanText(c.fatherName);
  const husbandName = cleanText(c.husbandName);
  const guardianParts: string[] = [];
  if (fatherName) guardianParts.push(`Father: ${fatherName}`);
  if (husbandName) guardianParts.push(`Husband: ${husbandName}`);

  const grouped = groupActiveGarments(order);
  const notes = collectOrderNotes(order);
  const refImageCount = Array.isArray(order.referenceImages) ? order.referenceImages.length : 0;

  let rowCursor = 1;
  const sectionBlocks: string[] = [];

  if (grouped.blouseItems.length > 0) {
    const rows = renderGarmentTableRows(grouped.blouseItems, 'Blouse Model', rowCursor);
    rowCursor += grouped.blouseItems.length;
    sectionBlocks.push(`
      <tr class="group-row">
        <td colspan="3">BLOUSE MODELS</td>
        <td class="col-qty">${grouped.totalBlouseQty}</td>
      </tr>
      ${rows}
    `);
  }

  if (grouped.topItems.length > 0) {
    const rows = renderGarmentTableRows(grouped.topItems, 'Top Wear', rowCursor);
    rowCursor += grouped.topItems.length;
    sectionBlocks.push(`
      <tr class="group-row">
        <td colspan="3">TOP WEAR</td>
        <td class="col-qty">${grouped.totalTopQty}</td>
      </tr>
      ${rows}
    `);
  }

  if (grouped.bottomItems.length > 0) {
    const rows = renderGarmentTableRows(grouped.bottomItems, 'Bottom Wear', rowCursor);
    rowCursor += grouped.bottomItems.length;
    sectionBlocks.push(`
      <tr class="group-row">
        <td colspan="3">BOTTOM WEAR</td>
        <td class="col-qty">${grouped.totalBottomQty}</td>
      </tr>
      ${rows}
    `);
  }

  const quantitySummaryPills: string[] = [];
  if (grouped.totalBlouseQty > 0) {
    quantitySummaryPills.push(`<div class="qty-pill"><span>Blouse Qty</span><strong>${grouped.totalBlouseQty}</strong></div>`);
  }
  if (grouped.totalTopQty > 0) {
    quantitySummaryPills.push(`<div class="qty-pill"><span>Top Wear Qty</span><strong>${grouped.totalTopQty}</strong></div>`);
  }
  if (grouped.totalBottomQty > 0) {
    quantitySummaryPills.push(`<div class="qty-pill"><span>Bottom Wear Qty</span><strong>${grouped.totalBottomQty}</strong></div>`);
  }
  quantitySummaryPills.push(
    `<div class="qty-pill qty-pill-total"><span>Total Garments</span><strong>${grouped.totalOrderQty}</strong></div>`
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Order Intake — #${esc(billNo)} — Giriraj City Garments</title>
<style>
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
@page {
  size: A4 portrait;
  margin: 10mm;
}
html, body {
  font-family: "Manrope", "Segoe UI", -apple-system, BlinkMacSystemFont, Arial, sans-serif;
  color: #2B211E;
  background: #FFFFFF;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.sheet {
  width: 190mm;
  min-height: 277mm;
  max-height: 277mm;
  margin: 0 auto;
  background: #FFFFFF;
  border: 1.2pt solid #3B2B25;
  border-radius: 6pt;
  padding: 8mm 8.5mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
}

/* Header */
.brand-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 6mm;
  padding-bottom: 4.5mm;
  border-bottom: 1.5pt solid #3B2B25;
}
.brand-eyebrow {
  font-size: 7.5pt;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #B84F35;
  margin-bottom: 1mm;
}
.brand-name {
  font-family: "Cormorant Garamond", Georgia, "Times New Roman", serif;
  font-size: 20pt;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #2B211E;
  line-height: 1.05;
}
.brand-sub {
  font-size: 8.5pt;
  color: #706862;
  margin-top: 1mm;
  font-weight: 500;
}
.doc-badge-box {
  text-align: right;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1.5mm;
}
.doc-title-pill {
  display: inline-block;
  padding: 1.5mm 3.5mm;
  border-radius: 4pt;
  background: #2B211E;
  color: #FFFFFF;
  font-size: 7.5pt;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.workspace-pill {
  display: inline-block;
  padding: 1mm 3mm;
  border-radius: 4pt;
  border: 1pt solid ${workspace.accent};
  background: ${workspace.softBg};
  color: ${workspace.accent};
  font-size: 7.8pt;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

/* Order Meta Strip */
.meta-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 2.5mm;
  margin-top: 4.5mm;
}
.meta-card {
  border: 0.8pt solid #D7D1C9;
  border-radius: 5pt;
  background: #FAF8F5;
  padding: 2.4mm 3mm;
}
.meta-card-accent {
  border-color: #B84F35;
  background: #FDF7F4;
}
.meta-label {
  font-size: 6.8pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #706862;
  display: block;
}
.meta-value {
  font-size: 10.5pt;
  font-weight: 800;
  color: #2B211E;
  margin-top: 0.8mm;
  display: block;
}
.meta-card-accent .meta-value {
  color: #9E2A2B;
}

/* Section Headers */
.section {
  margin-top: 4.5mm;
}
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2mm;
  padding-bottom: 1.2mm;
  border-bottom: 0.9pt solid #D7D1C9;
}
.section-title {
  font-size: 8.5pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  color: #3B2B25;
}
.section-sub {
  font-size: 7.5pt;
  font-weight: 600;
  color: #706862;
}

/* Customer Card */
.customer-box {
  border: 0.8pt solid #D7D1C9;
  border-radius: 5pt;
  padding: 3.5mm 4mm;
  background: #FFFFFF;
}
.info-grid {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 2.5mm 6mm;
}
.info-field {
  min-width: 0;
}
.info-field-full {
  grid-column: 1 / -1;
  padding-top: 2mm;
  border-top: 0.6pt dashed #E2DDD6;
}
.field-label {
  font-size: 6.8pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: #706862;
  display: block;
}
.field-val {
  font-size: 9.8pt;
  font-weight: 700;
  color: #2B211E;
  margin-top: 0.5mm;
  line-height: 1.35;
  word-break: break-word;
}
.field-val-lg {
  font-size: 11.2pt;
  font-weight: 800;
}
.muted-inline {
  font-size: 8.2pt;
  font-weight: 600;
  color: #706862;
  margin-left: 1.5mm;
}

/* Garment Table */
.garment-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 9pt;
  border: 0.9pt solid #3B2B25;
  border-radius: 5pt;
  overflow: hidden;
}
.garment-table thead th {
  background: #3B2B25;
  color: #FFFFFF;
  font-size: 7.5pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  padding: 2.2mm 3mm;
  text-align: left;
}
.garment-table thead th.col-idx,
.garment-table thead th.col-qty {
  text-align: center;
}
.garment-table tbody td {
  padding: 2.1mm 3mm;
  border-bottom: 0.6pt solid #E6E1DA;
  vertical-align: middle;
}
.garment-table tbody tr:last-child td {
  border-bottom: none;
}
.group-row td {
  background: #F4EFE9;
  color: #3B2B25;
  font-size: 7.4pt;
  font-weight: 800;
  letter-spacing: 0.08em;
  padding: 1.6mm 3mm !important;
  border-bottom: 0.8pt solid #D7D1C9 !important;
}
.col-idx {
  width: 11mm;
  text-align: center;
  font-weight: 700;
  color: #706862;
}
.col-name {
  font-weight: 700;
  color: #2B211E;
}
.col-cat {
  width: 36mm;
  font-size: 8.2pt;
  color: #5C534E;
  font-weight: 600;
}
.col-qty {
  width: 22mm;
  text-align: center;
  font-weight: 800;
  font-size: 9.8pt;
  color: #2B211E;
}
.tag-custom {
  display: inline-block;
  margin-left: 2mm;
  padding: 0.4mm 1.8mm;
  border-radius: 3pt;
  background: #FEF3C7;
  border: 0.6pt solid #D99B26;
  color: #78350F;
  font-size: 6.5pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  vertical-align: middle;
}
.empty-row {
  text-align: center;
  color: #706862;
  padding: 5mm !important;
  font-style: italic;
}

/* Quantity Summary Strip */
.qty-strip {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 2.5mm;
  margin-top: 2.5mm;
}
.qty-pill {
  display: inline-flex;
  align-items: center;
  gap: 2.5mm;
  padding: 1.6mm 3.5mm;
  border-radius: 4pt;
  border: 0.8pt solid #D7D1C9;
  background: #FAF8F5;
  font-size: 8.2pt;
  color: #5C534E;
}
.qty-pill strong {
  font-size: 9.8pt;
  font-weight: 800;
  color: #2B211E;
}
.qty-pill-total {
  border-color: #3B2B25;
  background: #3B2B25;
  color: #F4EFE9;
}
.qty-pill-total strong {
  color: #FFFFFF;
}

/* Notes Box */
.notes-box {
  border: 0.8pt solid #D7D1C9;
  border-radius: 5pt;
  background: #FAF8F5;
  padding: 3mm 4mm;
  min-height: 24mm;
}
.notes-list {
  list-style: disc;
  padding-left: 4.5mm;
  font-size: 8.8pt;
  line-height: 1.5;
  color: #2B211E;
}
.notes-placeholder {
  font-size: 8.2pt;
  color: #8A817C;
  font-style: italic;
}
.ref-note {
  margin-top: 2mm;
  padding-top: 1.8mm;
  border-top: 0.6pt dashed #D7D1C9;
  font-size: 8pt;
  font-weight: 600;
  color: #5C534E;
}

/* Footer & Sign-off */
.sheet-footer {
  margin-top: auto;
  padding-top: 4mm;
  border-top: 0.9pt solid #D7D1C9;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 8mm;
}
.footer-meta {
  font-size: 7.4pt;
  color: #706862;
  line-height: 1.45;
}
.sig-group {
  display: flex;
  gap: 10mm;
}
.sig-line {
  width: 38mm;
  border-top: 0.8pt solid #3B2B25;
  padding-top: 1.2mm;
  text-align: center;
  font-size: 7.2pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #5C534E;
}
</style>
</head>
<body>
  <div class="sheet">
    <div>
      <!-- Brand Header -->
      <header class="brand-header">
        <div>
          <div class="brand-eyebrow">Bespoke Ladies Tailoring &amp; Fine Garment Atelier</div>
          <h1 class="brand-name">GIRIRAJ CITY GARMENTS</h1>
          <div class="brand-sub">Page 1 — Customer Order Intake Summary</div>
        </div>
        <div class="doc-badge-box">
          <span class="doc-title-pill">Order Intake Form</span>
          <span class="workspace-pill">${esc(workspace.badge)}</span>
        </div>
      </header>

      <!-- Order Identification Strip -->
      <section class="meta-grid" aria-label="Order Identification">
        <div class="meta-card">
          <span class="meta-label">Order / Bill No</span>
          <span class="meta-value">#${esc(billNo)}</span>
        </div>
        <div class="meta-card">
          <span class="meta-label">Order Date</span>
          <span class="meta-value">${esc(orderDate)}</span>
        </div>
        <div class="meta-card meta-card-accent">
          <span class="meta-label">Expected Delivery</span>
          <span class="meta-value">${esc(dueDate)}</span>
        </div>
        <div class="meta-card">
          <span class="meta-label">Total Pieces</span>
          <span class="meta-value">${grouped.totalOrderQty} ${grouped.totalOrderQty === 1 ? 'Piece' : 'Pieces'}</span>
        </div>
      </section>

      <!-- Customer Details -->
      <section class="section" aria-label="Customer Details">
        <div class="section-header">
          <span class="section-title">1. Customer Information</span>
          <span class="section-sub">${esc(workspace.title)}${priority && priority !== 'Normal' ? ` · Priority: ${esc(priority)}` : ''}</span>
        </div>
        <div class="customer-box">
          <div class="info-grid">
            <div class="info-field">
              <span class="field-label">Customer Name</span>
              <div class="field-val field-val-lg">${esc(customerName)}</div>
            </div>
            <div class="info-field">
              <span class="field-label">Customer ID (R.NO)</span>
              <div class="field-val">
                ${esc(customerId)}${oldRNo ? `<span class="muted-inline">(Old R.No: ${esc(oldRNo)})</span>` : ''}
              </div>
            </div>
            <div class="info-field">
              <span class="field-label">Primary Mobile</span>
              <div class="field-val">${esc(phones.primary || 'Not Provided')}</div>
            </div>
            ${
              phones.additional.length > 0
                ? `<div class="info-field">
                    <span class="field-label">Additional Contact</span>
                    <div class="field-val">${esc(phones.additional.join(' · '))}</div>
                  </div>`
                : ''
            }
            ${
              guardianParts.length > 0
                ? `<div class="info-field">
                    <span class="field-label">Family Reference</span>
                    <div class="field-val">${esc(guardianParts.join(' · '))}</div>
                  </div>`
                : ''
            }
            ${
              address
                ? `<div class="info-field info-field-full">
                    <span class="field-label">Address</span>
                    <div class="field-val">${esc(address)}</div>
                  </div>`
                : ''
            }
          </div>
        </div>
      </section>

      <!-- Garment Selection & Quantities -->
      <section class="section" aria-label="Garment Selection and Quantities">
        <div class="section-header">
          <span class="section-title">2. Selected Garments &amp; Quantities</span>
          <span class="section-sub">Category: ${esc(workspace.badge)}</span>
        </div>
        <table class="garment-table">
          <thead>
            <tr>
              <th class="col-idx">#</th>
              <th>Garment Name</th>
              <th class="col-cat">Category</th>
              <th class="col-qty">Quantity</th>
            </tr>
          </thead>
          <tbody>
            ${
              sectionBlocks.length > 0
                ? sectionBlocks.join('')
                : `<tr><td colspan="4" class="empty-row">No garments selected on this order.</td></tr>`
            }
          </tbody>
        </table>
        <div class="qty-strip">
          ${quantitySummaryPills.join('')}
        </div>
      </section>

      <!-- Special Instructions & Notes -->
      <section class="section" aria-label="Order Notes and Special Instructions">
        <div class="section-header">
          <span class="section-title">3. Order Notes &amp; Special Instructions</span>
          ${refImageCount > 0 ? `<span class="section-sub">${refImageCount} Design Reference ${refImageCount === 1 ? 'Photo' : 'Photos'} Attached</span>` : ''}
        </div>
        <div class="notes-box">
          ${
            notes.length > 0
              ? `<ul class="notes-list">${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`
              : `<div class="notes-placeholder">No special intake instructions recorded.</div>`
          }
          ${
            refImageCount > 0
              ? `<div class="ref-note">Customer Design References: ${refImageCount} reference ${refImageCount === 1 ? 'image' : 'images'} stored with Order #${esc(billNo)}.</div>`
              : ''
          }
        </div>
      </section>
    </div>

    <!-- Footer & Sign-off -->
    <footer class="sheet-footer">
      <div class="footer-meta">
        <div><strong>Giriraj City Garments</strong> · Customer Order Intake Copy</div>
        <div>Order #${esc(billNo)} · Customer ID ${esc(customerId)} · Intake Date ${esc(orderDate)}</div>
      </div>
      <div class="sig-group">
        <div class="sig-line">Customer Signature</div>
        <div class="sig-line">Front Desk Staff</div>
      </div>
    </footer>
  </div>
</body>
</html>`;
}

export function printCustomerOrderIntakeA4(order: Order): void {
  const html = buildCustomerOrderIntakeA4HTML(order);
  printHtmlDocument(html, {
    frameId: 'giriraj-order-intake-a4-frame',
    windowFeatures: 'width=940,height=1180,scrollbars=yes',
  });
}
