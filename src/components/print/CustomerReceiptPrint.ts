import { Order } from '../../types/order';
import { calculateOrderBilling, BillingCalculationResult } from '../../utils/billingCalculator';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';

export interface InvoiceBusinessMeta {
  businessName?: string;
  tagline?: string;
  address?: string;
  phone?: string;
  email?: string;
  gstin?: string;
  alterationPolicy?: string;
}

export interface InvoiceLineItem {
  title: string;
  subtitle?: string;
  quantity: number | string;
  rate: number | null;
  amount: number;
  isChargeRow?: boolean;
}

export interface InvoiceViewModel {
  invoiceNumber: string;
  orderNumber: string;
  tokenNumber: string;
  invoiceDateTimeLabel: string;
  bookingDateLabel: string;
  expectedDeliveryLabel: string;
  orderTypeLabel: string;
  orderStatusLabel: string;
  customerName: string;
  relationshipLine: string;
  customerCode: string;
  oldRNo: string;
  phonesLine: string;
  customerAddress: string;
  deliveryNotes: string;
  lineItems: InvoiceLineItem[];
  summary: BillingCalculationResult;
  subtotalBeforeDiscount: number;
  previousBalance: number;
  paymentMethodLabel: string;
  transactionRef: string;
  business: {
    businessName: string;
    tagline: string;
    address: string;
    phone: string;
    email: string;
    gstin: string;
    alterationPolicy: string;
  };
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatInr(amount: number): string {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatInvoiceTimestamp(order: any): string {
  const raw = order?.updatedAt || order?.createdAt;
  const d = raw ? new Date(raw) : new Date();
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const datePart = formatDateDDMMYYYY(safeDate);
  const hh = String(safeDate.getHours()).padStart(2, '0');
  const mm = String(safeDate.getMinutes()).padStart(2, '0');
  return `${datePart} · ${hh}:${mm}`;
}

function cleanOrderStatusLabel(rawStatus?: string): string {
  const s = String(rawStatus || 'NEW').trim().toUpperCase();
  const map: Record<string, string> = {
    NEW: 'Booked',
    IN_CUTTING: 'In Cutting',
    IN_STITCHING: 'In Stitching',
    READY_FOR_TRIAL: 'Ready for Trial',
    READY_FOR_QC: 'Quality Check',
    COMPLETED: 'Ready / Completed',
    DELIVERED: 'Delivered',
    DISPATCHED: 'Dispatched',
  };
  return map[s] || s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function prepareInvoiceViewModel(orderInput: Partial<Order> | any, meta?: InvoiceBusinessMeta): InvoiceViewModel {
  const order = orderInput || {};
  const customer = order.customer || {};
  const billing = order.billing || {};
  const charges = billing.additionalCharges || {};
  const specs: any[] = Array.isArray(order.garmentSpecs) ? order.garmentSpecs : [];
  const rawItems: any[] = Array.isArray(billing.items) ? billing.items : [];

  const summary = calculateOrderBilling({
    items: rawItems,
    additionalCharges: {
      stitchingCharges: charges.stitchingCharges,
      materialCharges: charges.materialCharges,
      designCharges: charges.designCharges,
      otherCharges: charges.otherCharges,
      discount: charges.discount,
    },
    priorityFee: billing.prioritySurcharge,
    gstPercent: billing.gstPercent,
    advanceAmount: billing.advanceAmount,
    amountPaid: billing.amountPaid,
  });

  const lineItems: InvoiceLineItem[] = [];

  if (rawItems.length > 0) {
    rawItems.forEach((item, idx) => {
      const qty = Math.max(1, Number(item?.quantity || 1));
      const rate = Number(item?.rate || 0);
      const amount = Number.isFinite(Number(item?.amount)) && Number(item?.amount) > 0
        ? Number(item.amount)
        : qty * rate;
      const matchedSpec =
        specs.find((s) => s?.id && item?.id && String(item.id).includes(String(s.id))) || specs[idx];
      const specDetail = matchedSpec
        ? [matchedSpec.garmentType, matchedSpec.sleeveType, matchedSpec.neckType, matchedSpec.fitting ? `Fit: ${matchedSpec.fitting}` : '']
            .filter(Boolean)
            .join(' · ')
        : '';
      const subtitle = String(item?.description || specDetail || '').trim();
      lineItems.push({
        title: String(item?.itemName || item?.label || 'Garment Item').trim(),
        subtitle: subtitle || undefined,
        quantity: qty,
        rate,
        amount,
      });
    });
  } else {
    const activeQtys = (Array.isArray(order.garmentQuantities) ? order.garmentQuantities : []).filter(
      (g: any) => Number(g?.quantity || 0) > 0
    );
    activeQtys.forEach((g: any) => {
      lineItems.push({
        title: String(g.label || g.category || 'Garment'),
        subtitle: 'Custom Tailoring Order',
        quantity: Number(g.quantity || 1),
        rate: null,
        amount: 0,
      });
    });

    const bottomWears = (Array.isArray(order.bottomWearRecords) ? order.bottomWearRecords : []).filter(
      (b: any) => Number(b?.quantity || 0) > 0
    );
    bottomWears.forEach((b: any) => {
      lineItems.push({
        title: `${String(b.type || 'Bottom Wear')} (Bottom Wear)`,
        quantity: Number(b.quantity || 1),
        rate: null,
        amount: 0,
      });
    });
  }

  const chargeRows: Array<{ label: string; value: number; subtitle?: string }> = [
    { label: 'Stitching Charges', value: Math.max(0, Number(charges.stitchingCharges || 0)) },
    { label: 'Material Charges', value: Math.max(0, Number(charges.materialCharges || 0)) },
    { label: 'Design Charges', value: Math.max(0, Number(charges.designCharges || 0)) },
    { label: 'Other Charges', value: Math.max(0, Number(charges.otherCharges || 0)) },
    {
      label: `Priority Service (${billing.priority || 'Express'})`,
      value: Math.max(0, Number(billing.prioritySurcharge || 0)),
    },
  ];
  for (const cr of chargeRows) {
    if (cr.value > 0) {
      lineItems.push({
        title: cr.label,
        subtitle: cr.subtitle,
        quantity: 1,
        rate: cr.value,
        amount: cr.value,
        isChargeRow: true,
      });
    }
  }

  const orderNo = String(customer.billNumber || order.id || 'PENDING').trim();
  const customerName = String(
    order.customerName || customer.customerName || customer.name || 'Walk-in Customer'
  ).trim();
  const relType = customer.relationshipType && customer.relationshipType !== 'None' ? String(customer.relationshipType) : '';
  const relName = String(customer.husbandName || customer.fatherName || '').trim();
  const relationshipLine = relType && relName ? `${relType} ${relName}` : relName;

  const phoneCandidates = [
    customer.primaryPhone,
    customer.secondaryPhone,
    ...(Array.isArray(customer.additionalPhones) ? customer.additionalPhones : []),
  ]
    .map((p) => String(p || '').trim())
    .filter(Boolean);
  const phonesLine = Array.from(new Set(phoneCandidates)).join(' · ');

  const composedAddress = [
    customer.doorNo,
    customer.street,
    customer.areaLocation,
    customer.city,
    customer.state,
    customer.pinCode ? `PIN ${customer.pinCode}` : '',
  ]
    .map((s) => String(s || '').trim())
    .filter(Boolean)
    .join(', ');
  const customerAddress = String(customer.fullAddress || composedAddress || '').trim();

  const orderTypeLabel =
    String(order.orderSource || '').toUpperCase() === 'ONLINE'
      ? `Online · ${billing.priority || 'Standard'}`
      : `Bespoke Tailoring · ${billing.priority || 'Normal'}`;

  const subtotalBeforeDiscount = summary.itemsSubtotal + summary.additionalTotal + summary.priorityFee;
  const previousBalance = Math.max(0, Number(billing.previousBalance || 0));

  return {
    invoiceNumber: orderNo,
    orderNumber: String(order.id || orderNo),
    tokenNumber: String(order.serialNumber || '').trim(),
    invoiceDateTimeLabel: formatInvoiceTimestamp(order),
    bookingDateLabel: customer.date ? formatDateDDMMYYYY(customer.date) : formatDateDDMMYYYY(new Date()),
    expectedDeliveryLabel: billing.dueDate
      ? formatDateDDMMYYYY(billing.dueDate)
      : order.dueDate
      ? formatDateDDMMYYYY(order.dueDate)
      : '—',
    orderTypeLabel,
    orderStatusLabel: cleanOrderStatusLabel(order.status),
    customerName,
    relationshipLine,
    customerCode: String(customer.customerId || order.customerId || '').trim(),
    oldRNo: String(customer.oldRNo || order.oldRNo || '').trim(),
    phonesLine,
    customerAddress,
    deliveryNotes: String(billing.deliveryNotes || '').trim(),
    lineItems,
    summary,
    subtotalBeforeDiscount,
    previousBalance,
    paymentMethodLabel: String(billing.paymentMethod || 'Cash').trim(),
    transactionRef: String(billing.transactionRef || '').trim(),
    business: {
      businessName: String(meta?.businessName || 'GIRIRAJ CITY GARMENTS').trim(),
      tagline: String(meta?.tagline || 'Bespoke Tailoring & Fine Garment Boutique').trim(),
      address: String(meta?.address || '').trim(),
      phone: String(meta?.phone || '').trim(),
      email: String(meta?.email || '').trim(),
      gstin: String(meta?.gstin || '').trim(),
      alterationPolicy: String(meta?.alterationPolicy || '').trim(),
    },
  };
}

export interface PrintInvoiceOptions {
  documentMode?: 'PROVISIONAL' | 'FINAL';
  finalInvoice?: any;
}

export function buildCustomerInvoiceHTML(
  order: Partial<Order> | any,
  meta?: InvoiceBusinessMeta,
  options?: PrintInvoiceOptions
): string {
  const vm = prepareInvoiceViewModel(order, meta);
  const s = vm.summary;
  const finalInv = options?.finalInvoice;
  const isFinal = Boolean(options?.documentMode === 'FINAL' && finalInv?.locked);

  const additionalRowsHtml =
    isFinal && Array.isArray(finalInv?.approvedAdditionalItems) && finalInv.approvedAdditionalItems.length > 0
      ? finalInv.approvedAdditionalItems
          .map(
            (add: any) => `
          <tr>
            <td class="col-desc">
              <div class="item-title">${escapeHtml(add.description)}</div>
              <div class="item-sub">Approved Additional Production Work (${escapeHtml(add.approvalMethod || 'APPROVED')})</div>
            </td>
            <td class="col-num">${escapeHtml(add.quantity || 1)}</td>
            <td class="col-num">${formatInr(Number(add.unitCharge || 0))}</td>
            <td class="col-num col-amt">${formatInr(Number(add.totalCharge || 0))}</td>
          </tr>`
          )
          .join('')
      : '';

  const itemRowsHtml =
    (vm.lineItems.length > 0
      ? vm.lineItems
          .map(
            (item) => `
          <tr>
            <td class="col-desc">
              <div class="item-title">${escapeHtml(item.title)}</div>
              ${item.subtitle ? `<div class="item-sub">${escapeHtml(item.subtitle)}</div>` : ''}
            </td>
            <td class="col-num">${escapeHtml(item.quantity)}</td>
            <td class="col-num">${item.rate === null ? '—' : formatInr(item.rate)}</td>
            <td class="col-num col-amt">${item.rate === null && item.amount === 0 ? '—' : formatInr(item.amount)}</td>
          </tr>`
          )
          .join('')
      : `
          <tr>
            <td colspan="4" class="empty-row">No garment items or charges added to this bill yet.</td>
          </tr>`) + additionalRowsHtml;

  const contactBits = [vm.business.address, vm.business.phone, vm.business.email]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' &nbsp;·&nbsp; ');

  const effectiveGrandTotal = isFinal ? Number(finalInv.finalInvoiceAmount || s.grandTotal) : s.grandTotal;
  const effectivePaid = isFinal ? Number(finalInv.totalPaid ?? s.amountReceived) : s.amountReceived;
  const effectiveRemaining = isFinal ? Number(finalInv.outstandingBalance ?? Math.max(0, effectiveGrandTotal - effectivePaid)) : s.remainingBalance;

  const isPaidFull = effectiveRemaining <= 0 && effectiveGrandTotal > 0;
  const totalPayableWithPrev = effectiveGrandTotal + vm.previousBalance;
  const totalBalanceDue = effectiveRemaining + vm.previousBalance;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Invoice #${escapeHtml(vm.invoiceNumber)} — ${escapeHtml(vm.business.businessName)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=EB+Garamond:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 13mm;
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #F8F5EF;
      color: #252525;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
      font-size: 9.75pt;
      line-height: 1.45;
      -webkit-font-smoothing: antialiased;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }

    .invoice-sheet {
      width: 100%;
      max-width: 184mm;
      margin: 10mm auto;
      background: #FFFFFF;
      border: 1px solid #DFD7C8;
      border-radius: 8px;
      padding: 12mm 13mm;
    }

    /* A. Header */
    .inv-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding-bottom: 12px;
      border-bottom: 1.5px solid #571B2A;
      margin-bottom: 14px;
    }

    .brand-block {
      display: flex;
      align-items: flex-start;
      gap: 11px;
    }

    .monogram-box {
      width: 40px;
      height: 40px;
      border: 1px solid #B99A67;
      border-radius: 6px;
      background: #F8F5EF;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 2px;
    }

    .brand-name {
      font-family: 'EB Garamond', Georgia, serif;
      font-size: 19pt;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: #571B2A;
      margin: 0;
      line-height: 1.1;
    }

    .brand-tagline {
      font-size: 8.5pt;
      color: #6B5B45;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      font-weight: 600;
      margin-top: 3px;
    }

    .brand-meta {
      font-size: 8.25pt;
      color: #4A4A4A;
      margin-top: 4px;
      max-width: 105mm;
    }

    .inv-title-block {
      text-align: right;
      flex-shrink: 0;
    }

    .inv-heading {
      font-family: 'EB Garamond', Georgia, serif;
      font-size: 20pt;
      font-weight: 700;
      letter-spacing: 0.12em;
      color: #3E111E;
      margin: 0;
      line-height: 1;
    }

    .inv-meta-list {
      margin-top: 6px;
      font-size: 8.75pt;
      color: #252525;
      font-variant-numeric: tabular-nums;
    }

    .inv-meta-list strong {
      color: #571B2A;
      font-weight: 700;
    }

    /* B. Customer & Order Details */
    .info-grid {
      display: grid;
      grid-template-columns: 1.18fr 0.82fr;
      gap: 12px;
      background: #F8F5EF;
      border: 1px solid #E4DEC9;
      border-radius: 7px;
      padding: 11px 13px;
      margin-bottom: 14px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .info-col-left {
      border-right: 1px solid #E4DEC9;
      padding-right: 12px;
    }

    .section-eyebrow {
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #571B2A;
      margin-bottom: 5px;
    }

    .customer-name {
      font-family: 'EB Garamond', Georgia, serif;
      font-size: 13.5pt;
      font-weight: 700;
      color: #252525;
      line-height: 1.2;
      word-break: break-word;
    }

    .info-line {
      font-size: 8.75pt;
      color: #3A3A3A;
      margin-top: 3px;
      word-break: break-word;
    }

    .order-kv {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      font-size: 8.75pt;
      padding: 2px 0;
      font-variant-numeric: tabular-nums;
    }

    .order-kv .k {
      color: #5C554C;
    }

    .order-kv .v {
      font-weight: 600;
      color: #252525;
      text-align: right;
    }

    /* C. Itemised Table */
    .table-wrap {
      border: 1px solid #DFD7C8;
      border-radius: 7px;
      overflow: hidden;
      margin-bottom: 14px;
    }

    table.items-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9pt;
    }

    table.items-table thead {
      display: table-header-group;
    }

    table.items-table th {
      background: #571B2A;
      color: #FFFFFF;
      font-weight: 600;
      font-size: 8pt;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 8px 10px;
      border-bottom: 1.5px solid #B99A67;
      text-align: left;
    }

    table.items-table th.col-num,
    table.items-table td.col-num {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    table.items-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    table.items-table td {
      padding: 8px 10px;
      border-bottom: 1px solid #EFEAE0;
      vertical-align: top;
    }

    table.items-table tbody tr:nth-child(even) {
      background: #FCFBF8;
    }

    table.items-table tbody tr:last-child td {
      border-bottom: none;
    }

    .item-title {
      font-weight: 600;
      color: #252525;
      word-break: break-word;
    }

    .item-sub {
      font-size: 8pt;
      color: #666058;
      margin-top: 2px;
      word-break: break-word;
    }

    .col-amt {
      font-weight: 700;
      color: #252525;
    }

    .empty-row {
      text-align: center;
      color: #666058;
      padding: 16px 10px;
    }

    /* D. Payment Summary */
    .summary-band {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 16px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .summary-notes {
      flex: 1;
      border: 1px solid #E4DEC9;
      background: #F8F5EF;
      border-radius: 7px;
      padding: 10px 12px;
      font-size: 8.25pt;
      color: #4A443D;
    }

    .summary-card {
      width: 78mm;
      border: 1.25px solid #571B2A;
      border-radius: 7px;
      padding: 10px 13px;
      background: #FFFFFF;
      flex-shrink: 0;
      font-variant-numeric: tabular-nums;
    }

    .sum-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 10px;
      padding: 3px 0;
      font-size: 9pt;
      color: #3A3A3A;
    }

    .sum-row.discount {
      color: #571B2A;
    }

    .sum-row.total {
      border-top: 1px solid #DFD7C8;
      border-bottom: 1px solid #DFD7C8;
      margin: 5px 0;
      padding: 6px 0;
      font-size: 11.25pt;
      font-weight: 700;
      color: #252525;
    }

    .sum-row.received {
      color: #166534;
      font-weight: 600;
      padding: 4px 6px;
      background: #F0FDF4;
      border-radius: 5px;
      margin: 4px 0;
    }

    .sum-row.balance-due {
      margin-top: 5px;
      padding: 7px 8px;
      border-radius: 5px;
      background: #FDF2F4;
      border: 1px solid #E5B9C2;
      color: #3E111E;
      font-size: 10.75pt;
      font-weight: 700;
    }

    .sum-row.balance-settled {
      margin-top: 5px;
      padding: 7px 8px;
      border-radius: 5px;
      background: #F0FDF4;
      border: 1px solid #BBF7D0;
      color: #166534;
      font-size: 10pt;
      font-weight: 700;
    }

    /* E. Footer */
    .inv-footer {
      border-top: 1px solid #B99A67;
      padding-top: 10px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .footer-left {
      font-size: 8.25pt;
      color: #4A443D;
      max-width: 115mm;
    }

    .thank-you {
      font-family: 'EB Garamond', Georgia, serif;
      font-size: 11.5pt;
      font-weight: 700;
      color: #571B2A;
      margin-bottom: 2px;
    }

    .sign-area {
      text-align: center;
      flex-shrink: 0;
    }

    .sign-line {
      width: 44mm;
      border-bottom: 1px solid #571B2A;
      height: 11mm;
      margin-bottom: 4px;
    }

    .sign-label {
      font-size: 7.75pt;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #4A443D;
    }

    .screen-toolbar {
      max-width: 184mm;
      margin: 12px auto 0;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    .screen-btn {
      padding: 8px 16px;
      border-radius: 6px;
      border: 1px solid #571B2A;
      background: #571B2A;
      color: #FFFFFF;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    @media print {
      html, body {
        background: #FFFFFF !important;
      }
      .screen-toolbar {
        display: none !important;
      }
      .invoice-sheet {
        max-width: none !important;
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
      }
    }
  </style>
</head>
<body>
  <div class="screen-toolbar">
    <button type="button" class="screen-btn" onclick="window.print()">Print / Save PDF</button>
  </div>

  <main class="invoice-sheet" aria-label="Customer Invoice">
    <!-- A. Header -->
    <header class="inv-header">
      <div class="brand-block">
        <div class="monogram-box" aria-hidden="true">
          <svg viewBox="0 0 120 120" width="28" height="28" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M84 36H34C27.3726 36 22 41.3726 22 48V72C22 78.6274 27.3726 84 34 84H86C92.6274 84 98 78.6274 98 72V60H64" stroke="#571B2A" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M72 28V24C72 17.3726 66.6274 12 60 12H52C45.3726 12 40 17.3726 40 24V96C40 102.627 45.3726 108 52 108H60C66.6274 108 72 102.627 72 96V60H54" stroke="#571B2A" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div>
          <h1 class="brand-name">${escapeHtml(vm.business.businessName)}</h1>
          <div class="brand-tagline">${escapeHtml(vm.business.tagline)}</div>
          ${contactBits ? `<div class="brand-meta">${contactBits}</div>` : ''}
          ${vm.business.gstin ? `<div class="brand-meta"><strong>GSTIN:</strong> ${escapeHtml(vm.business.gstin)}</div>` : ''}
        </div>
      </div>

      <div class="inv-title-block">
        <h2 class="inv-heading" style="font-size:18px;letter-spacing:0.06em;">${isFinal ? 'FINAL INVOICE' : 'PROVISIONAL ORDER ESTIMATE'}</h2>
        ${!isFinal ? '<div style="display:inline-block;margin-top:4px;padding:2px 6px;border-radius:4px;background:#FEF3C7;border:1px solid #F59E0B;color:#78350F;font-size:10px;font-weight:700;">NOT A FINAL TAX INVOICE</div>' : ''}
        <div class="inv-meta-list">
          <div><strong>${isFinal ? 'Final Invoice No:' : 'Estimate No:'}</strong> #${escapeHtml(isFinal ? finalInv.finalInvoiceNumber : vm.invoiceNumber)}</div>
          <div><strong>Date:</strong> ${escapeHtml(vm.invoiceDateTimeLabel)}</div>
          ${isFinal && finalInv?.finalizedBy ? `<div><strong>Billed By:</strong> ${escapeHtml(finalInv.finalizedBy)}</div>` : ''}
          ${vm.tokenNumber ? `<div><strong>Token No:</strong> ${escapeHtml(vm.tokenNumber)}</div>` : ''}
        </div>
      </div>
    </header>
    ${
      !isFinal
        ? '<div style="margin-bottom:12px;padding:8px 12px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:6px;font-size:11px;color:#78350F;">This is a preliminary estimate based on the requirements and specifications recorded at the time of order placement. The final invoice will be prepared after production is completed and will reflect any approved additional work, alterations, or changes requested during production.</div>'
        : ''
    }

    <!-- B. Customer & Order Details -->
    <section class="info-grid">
      <div class="info-col-left">
        <div class="section-eyebrow">Customer Details</div>
        <div class="customer-name">${escapeHtml(vm.customerName)}</div>
        ${vm.relationshipLine ? `<div class="info-line">${escapeHtml(vm.relationshipLine)}</div>` : ''}
        ${
          vm.customerCode || vm.oldRNo
            ? `<div class="info-line">${vm.customerCode ? `<strong>Customer ID:</strong> ${escapeHtml(vm.customerCode)}` : ''}${vm.customerCode && vm.oldRNo ? ' &nbsp;·&nbsp; ' : ''}${vm.oldRNo ? `<strong>Old R.No:</strong> ${escapeHtml(vm.oldRNo)}` : ''}</div>`
            : ''
        }
        ${vm.phonesLine ? `<div class="info-line"><strong>Phone:</strong> ${escapeHtml(vm.phonesLine)}</div>` : ''}
        ${vm.customerAddress ? `<div class="info-line"><strong>Address:</strong> ${escapeHtml(vm.customerAddress)}</div>` : ''}
      </div>

      <div>
        <div class="section-eyebrow">Order Details</div>
        <div class="order-kv"><span class="k">Order No:</span><span class="v">#${escapeHtml(vm.orderNumber)}</span></div>
        <div class="order-kv"><span class="k">Booking Date:</span><span class="v">${escapeHtml(vm.bookingDateLabel)}</span></div>
        <div class="order-kv"><span class="k">Expected Delivery:</span><span class="v">${escapeHtml(vm.expectedDeliveryLabel)}</span></div>
        <div class="order-kv"><span class="k">Order Type:</span><span class="v">${escapeHtml(vm.orderTypeLabel)}</span></div>
        <div class="order-kv"><span class="k">Order Status:</span><span class="v">${escapeHtml(vm.orderStatusLabel)}</span></div>
      </div>
    </section>

    <!-- C. Itemised Bill -->
    <section class="table-wrap">
      <table class="items-table">
        <thead>
          <tr>
            <th style="width:52%;">Description</th>
            <th class="col-num" style="width:12%;">Qty</th>
            <th class="col-num" style="width:18%;">Rate</th>
            <th class="col-num" style="width:18%;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
        </tbody>
      </table>
    </section>

    <!-- D. Payment Summary -->
    <section class="summary-band">
      <div class="summary-notes">
        <div class="section-eyebrow">Order &amp; Billing Notes</div>
        <div><strong>Payment Status:</strong> ${escapeHtml(s.displayStatus)}</div>
        <div><strong>Payment Method:</strong> ${escapeHtml(vm.paymentMethodLabel)}${vm.transactionRef ? ` (Ref: ${escapeHtml(vm.transactionRef)})` : ''}</div>
        ${vm.deliveryNotes ? `<div style="margin-top:4px;"><strong>Delivery Note:</strong> ${escapeHtml(vm.deliveryNotes)}</div>` : ''}
        ${vm.business.alterationPolicy ? `<div style="margin-top:4px;"><strong>Alteration Policy:</strong> ${escapeHtml(vm.business.alterationPolicy)}</div>` : ''}
      </div>

      <div class="summary-card">
        <div class="section-eyebrow" style="margin-bottom:6px;">Payment Summary</div>
        <div class="sum-row"><span>Subtotal</span><span>${formatInr(vm.subtotalBeforeDiscount)}</span></div>
        ${s.discount > 0 ? `<div class="sum-row discount"><span>Discount</span><span>−${formatInr(s.discount)}</span></div>` : ''}
        ${(s.gstPercent > 0 || s.discount > 0) ? `<div class="sum-row"><span>Taxable Amount</span><span>${formatInr(s.taxableAmount)}</span></div>` : ''}
        ${s.gstPercent > 0 ? `<div class="sum-row"><span>GST (${escapeHtml(s.gstPercent)}%)</span><span>${formatInr(s.gstAmount)}</span></div>` : ''}
        ${vm.previousBalance > 0 ? `<div class="sum-row"><span>Previous Balance</span><span>${formatInr(vm.previousBalance)}</span></div>` : ''}
        <div class="sum-row total"><span>${isFinal ? 'Final Invoice Amount' : 'Estimated Total'}</span><span>${formatInr(totalPayableWithPrev)}</span></div>
        <div class="sum-row received">
          <span>${isFinal ? 'Total Paid' : 'Advance Received'} (${escapeHtml(vm.paymentMethodLabel)})</span>
          <span>${formatInr(effectivePaid)}</span>
        </div>
        ${
          isPaidFull && vm.previousBalance <= 0
            ? `<div class="sum-row balance-settled"><span>Balance Due</span><span>₹0.00 (Paid in Full)</span></div>`
            : `<div class="sum-row balance-due"><span>${isFinal ? 'Outstanding Balance' : 'Estimated Balance'}</span><span>${formatInr(totalBalanceDue)}</span></div>`
        }
      </div>
    </section>

    <!-- E. Footer -->
    <footer class="inv-footer">
      <div class="footer-left">
        <div class="thank-you">Thank you for choosing ${escapeHtml(vm.business.businessName)}.</div>
        ${contactBits ? `<div>${contactBits}</div>` : ''}
        <div style="margin-top:2px;color:#766D62;">GCG Atelier Official Customer Invoice · Retain for trial &amp; handover</div>
      </div>

      <div class="sign-area">
        <div class="sign-line"></div>
        <div class="sign-label">Authorised Signatory</div>
      </div>
    </footer>
  </main>
</body>
</html>`;
}

function printViaHiddenIframe(html: string): boolean {
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => iframe.remove(), 60000);
      }
    }, 250);
    return true;
  } catch {
    return false;
  }
}

export function printCustomerReceipt(
  order: Partial<Order> | any,
  meta?: InvoiceBusinessMeta,
  options?: PrintInvoiceOptions
): boolean {
  const html = buildCustomerInvoiceHTML(order, meta, options);
  if (typeof window === 'undefined') return false;

  const win = window.open('', '_blank', 'width=940,height=780');
  if (!win) {
    return printViaHiddenIframe(html);
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    try {
      win.print();
    } catch {}
  }, 300);
  return true;
}
