import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';
import QRCode from 'qrcode';
import { Order, GarmentSpecification } from '../../types/order';
import { resolveSavedMeasurementValue } from '../../data/longDressMeasurements';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';

export interface StitchingJobCardItem {
  dressType: string;
  quantity: number;
  category: string;
  spec?: GarmentSpecification;
  statusLabel: string;
}

export interface JobCardMeasurementRow {
  label: string;
  value: string;
}

function escapeHtml(value: any): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildJobQrSvgMarkup(orderId: string): string {
  try {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://girirajcitygarments.com';
    const targetUrl = `${origin}/staff/job/${encodeURIComponent(String(orderId || '').trim())}`;
    const qr = QRCode.create(targetUrl, { errorCorrectionLevel: 'M' });
    const size = qr.modules.size;
    const data = qr.modules.data;
    let rects = '';
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (data[y * size + x]) {
          rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="#111111" />`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ${size + 2} ${size + 2}" width="44" height="44" shape-rendering="crispEdges" aria-label="Job QR Code" style="display:block;border:1px solid #B99A67;background:#FFFFFF;">${rects}</svg>`;
  } catch {
    return '';
  }
}

export function formatJobStatusLabel(rawStatus?: string): string {
  const s = String(rawStatus || '').trim().toUpperCase();
  if (!s) return 'Pending';
  if (s === 'ON_HOLD') return 'On Hold';
  if (s === 'READY_FOR_QC' || s === 'COMPLETED' || s === 'DELIVERED') return 'Completed';
  if (s === 'STITCHING_IN_PROGRESS' || s === 'IN_STITCHING' || s === 'CUT_PIECES_ALLOCATED' || s === 'OVERLOCK_HEMMING_DONE') {
    return 'In Progress';
  }
  if (s === 'PENDING' || s === 'AWAITING_ALLOCATION' || s === 'NEW' || s === 'READY_FOR_CUTTING' || s === 'CUTTING_COMPLETED') {
    return 'Pending';
  }
  return s
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getSixRelevantMeasurements(order: any, dressType: string): JobCardMeasurementRow[] {
  const m = order?.measurements || {};
  const unit = m?.unit === 'cm' ? 'cm' : 'in';
  const dt = String(dressType || '').toLowerCase();

  const fmt = (raw: any): string => {
    if (raw === null || raw === undefined || String(raw).trim() === '') return '—';
    const str = String(raw).trim();
    return /[a-zA-Z]$/.test(str) ? str : `${str} ${unit}`;
  };

  if (dt.includes('blouse')) {
    return [
      { label: '01 · Shoulder', value: fmt(m.shoulder || resolveSavedMeasurementValue(m, 'shoulder', ['shoulder'])) },
      { label: '02 · Upper Chest', value: fmt(m.upperBust || m.chest || resolveSavedMeasurementValue(m, 'upperChest', ['xFront', 'chest', 'upperBust'])) },
      { label: '06 · Waist', value: fmt(m.waist || resolveSavedMeasurementValue(m, 'waist', ['waist'])) },
      { label: '08 · Blouse Height', value: fmt(m.blouseLength || resolveSavedMeasurementValue(m, 'blouseHeight', ['blouseLength', 'blouseHeight'])) },
      { label: '20 · Armhole', value: fmt(m.armhole || resolveSavedMeasurementValue(m, 'armhole', ['armHole', 'armhole', '18'])) },
      { label: '22 · Front Neck', value: fmt(m.frontNeckDepth || resolveSavedMeasurementValue(m, 'frontNeckHeight', ['frontNeckDepth', 'frontNeckHeight', '20', '22'])) },
    ];
  }

  if (dt.includes('bottom') || dt.includes('salwar') || dt.includes('pant') || dt.includes('pyjama')) {
    return [
      { label: '06 · Waist', value: fmt(m.waist || m.lowerWaist || resolveSavedMeasurementValue(m, 'waist', ['waist'])) },
      { label: '07 · Seating (Butt)', value: fmt(m.hip || m.lowerHip || resolveSavedMeasurementValue(m, 'seating', ['hips', 'hip', 'seating'])) },
      { label: '19 · Bottom Height', value: fmt(m.bottomLength || resolveSavedMeasurementValue(m, 'bottomHeight', ['bottomLength', '17'])) },
      { label: 'Thigh', value: fmt(m.thigh) },
      { label: 'Knee', value: fmt(m.knee) },
      { label: 'Ankle', value: fmt(m.ankle) },
    ];
  }

  return [
    { label: '01 · Shoulder', value: fmt(m.shoulder || resolveSavedMeasurementValue(m, 'shoulder', ['shoulder'])) },
    { label: '02 · Upper Chest', value: fmt(m.upperBust || m.chest || resolveSavedMeasurementValue(m, 'upperChest', ['xFront', 'chest', 'upperBust'])) },
    { label: '06 · Waist', value: fmt(m.waist || resolveSavedMeasurementValue(m, 'waist', ['waist'])) },
    { label: '07 · Seating (Butt)', value: fmt(m.hip || resolveSavedMeasurementValue(m, 'seating', ['hips', 'hip', 'seating'])) },
    { label: '18 · Full Height', value: fmt(m.topLength || resolveSavedMeasurementValue(m, 'bodyHeight', ['length', 'topLength', '16'])) },
    { label: '20 · Armhole', value: fmt(m.armhole || resolveSavedMeasurementValue(m, 'armhole', ['armHole', 'armhole', '18'])) },
  ];
}

export function extractStitchingJobCardItems(order: Order, garmentIndex?: number): StitchingJobCardItem[] {
  const specs = Array.isArray(order?.garmentSpecs) ? order.garmentSpecs : [];
  const activeQuantities = (order?.garmentQuantities || []).filter((g) => Number(g.quantity) > 0);
  const defaultStatus = formatJobStatusLabel(order?.stitchingDetails?.status || order?.status);

  if (typeof garmentIndex === 'number' && specs[garmentIndex]) {
    const spec = specs[garmentIndex];
    const matchedQty = activeQuantities.find(
      (g) => g.category === spec.category || g.label === spec.title
    );
    return [
      {
        dressType: spec.title || spec.category || 'Garment',
        category: spec.category || spec.title || 'Garment',
        quantity: matchedQty ? Number(matchedQty.quantity) : 1,
        spec,
        statusLabel: formatJobStatusLabel((spec as any)?.stitchingStatus || order?.stitchingDetails?.status || order?.status),
      },
    ];
  }

  if (activeQuantities.length > 0) {
    return activeQuantities.map((g, idx) => {
      const spec = specs.find((s) => s.category === g.category || s.title === g.label) || specs[idx];
      return {
        dressType: g.label || g.category,
        category: g.category || g.label,
        quantity: Number(g.quantity),
        spec,
        statusLabel: formatJobStatusLabel((spec as any)?.stitchingStatus || order?.stitchingDetails?.status || order?.status),
      };
    });
  }

  if (specs.length > 0) {
    return specs.map((spec) => ({
      dressType: spec.title || spec.category || 'Garment',
      category: spec.category || spec.title || 'Garment',
      quantity: 1,
      spec,
      statusLabel: formatJobStatusLabel((spec as any)?.stitchingStatus || order?.stitchingDetails?.status || order?.status),
    }));
  }

  return [
    {
      dressType: 'Custom Garment',
      category: 'Custom',
      quantity: 1,
      statusLabel: defaultStatus,
    },
  ];
}

export function buildSingleJobCardMarkup(order: Order, item: StitchingJobCardItem, isLast: boolean): string {
  const orderNo = escapeHtml(order?.id || '—');
  const customerName = escapeHtml(order?.customer?.customerName || '—');
  const rNo = escapeHtml(order?.customer?.customerId || '—');
  const dueDate = escapeHtml(formatDateDDMMYYYY(order?.billing?.dueDate, '—'));
  const dressType = escapeHtml(item.dressType || '—');
  const quantity = escapeHtml(item.quantity ?? 1);
  const measurements = getSixRelevantMeasurements(order, item.dressType || item.category);
  const instructions = escapeHtml(
    item.spec?.tailorInstructions ||
      item.spec?.specialDesignNotes ||
      order?.measurements?.notes ||
      order?.billing?.deliveryNotes ||
      ''
  );
  const statusLabel = escapeHtml(item.statusLabel);

  const measurementRowsHtml = measurements
    .map(
      (m) => `
        <tr>
          <td style="border:1px solid #292625;padding:3.5px 6px;font-size:8.5pt;font-weight:600;color:#111111;">${escapeHtml(m.label)}</td>
          <td style="border:1px solid #292625;padding:3.5px 6px;font-size:8.5pt;font-weight:700;text-align:right;color:#111111;font-variant-numeric:tabular-nums;">${escapeHtml(m.value)}</td>
        </tr>`
    )
    .join('');

  const qrSvg = buildJobQrSvgMarkup(String(order?.id || ''));

  return `
    <section class="job-card" style="${isLast ? 'page-break-after:auto;' : 'page-break-after:always;'}">
      <div>
        <!-- HEADER WITH COMPACT QR -->
        <header style="display:flex;align-items:center;justify-content:space-between;gap:6px;border-bottom:1.5px solid #571B2A;padding-bottom:3px;margin-bottom:5px;">
          <div style="text-align:left;flex:1;">
            <div style="font-size:10.5pt;font-weight:800;letter-spacing:0.5px;color:#571B2A;line-height:1.15;">GIRIRAJ CITY GARMENTS</div>
            <div style="font-size:8pt;font-weight:700;letter-spacing:1px;color:#111111;margin-top:1px;">STITCHING JOB CARD</div>
          </div>
          ${qrSvg ? `<div style="flex-shrink:0;" title="Scan for Staff Job Action">${qrSvg}</div>` : ''}
        </header>

        <!-- ORDER INFORMATION (R.NO strictly directly ABOVE DUE DATE) -->
        <div style="border:1px solid #571B2A;padding:4px 6px;margin-bottom:5px;background:#FFFFFF;">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="font-size:8pt;font-weight:700;color:#571B2A;padding:1.5px 0;width:36%;">ORDER NO:</td>
              <td style="font-size:8.5pt;font-weight:800;color:#111111;padding:1.5px 0;font-variant-numeric:tabular-nums;">${orderNo}</td>
            </tr>
            <tr>
              <td style="font-size:8pt;font-weight:700;color:#571B2A;padding:1.5px 0;">CUSTOMER NAME:</td>
              <td style="font-size:8.5pt;font-weight:700;color:#111111;padding:1.5px 0;">${customerName}</td>
            </tr>
            <tr>
              <td style="font-size:8pt;font-weight:700;color:#571B2A;padding:1.5px 0;">R.NO:</td>
              <td style="font-size:8.5pt;font-weight:800;color:#111111;padding:1.5px 0;font-variant-numeric:tabular-nums;">${rNo}</td>
            </tr>
            <tr>
              <td style="font-size:8pt;font-weight:700;color:#571B2A;padding:1.5px 0;">DUE DATE:</td>
              <td style="font-size:8.5pt;font-weight:800;color:#111111;padding:1.5px 0;font-variant-numeric:tabular-nums;">${dueDate}</td>
            </tr>
          </table>
        </div>

        <!-- GARMENT DETAILS -->
        <div style="border:1px solid #292625;padding:4px 6px;margin-bottom:5px;display:flex;justify-content:space-between;align-items:center;background:#FFFFFF;">
          <div style="font-size:8.5pt;"><strong style="color:#571B2A;">DRESS TYPE:</strong> <strong style="color:#111111;">${dressType}</strong></div>
          <div style="font-size:8.5pt;"><strong style="color:#571B2A;">QTY:</strong> <strong style="color:#111111;font-variant-numeric:tabular-nums;">${quantity}</strong></div>
        </div>

        <!-- MEASUREMENTS (6 relevant measurements) -->
        <div style="margin-bottom:5px;">
          <div style="font-size:7.5pt;font-weight:800;letter-spacing:0.6px;color:#571B2A;text-transform:uppercase;margin-bottom:2px;">MEASUREMENTS</div>
          <table style="width:100%;border-collapse:collapse;">
            ${measurementRowsHtml}
          </table>
        </div>

        <!-- STITCHING INSTRUCTIONS -->
        <div style="border:1px solid #292625;padding:4px 6px;min-height:40px;margin-bottom:5px;background:#FFFFFF;">
          <div style="font-size:7.5pt;font-weight:800;letter-spacing:0.6px;color:#571B2A;text-transform:uppercase;border-bottom:1px solid #B99A67;padding-bottom:2px;margin-bottom:3px;">STITCHING INSTRUCTIONS</div>
          <div style="font-size:8pt;line-height:1.3;color:#111111;white-space:pre-wrap;">${instructions}</div>
        </div>

        ${(() => {
          const allRefs = [
            ...(Array.isArray(item.spec?.referenceImages) ? item.spec!.referenceImages : []),
            ...(Array.isArray(order?.referenceImages) ? order.referenceImages : []),
          ];
          const dtLower = String(item.dressType || '').toLowerCase();
          const matchedRef =
            allRefs.find((r: any) => item.spec?.id && r.garmentItemId === item.spec.id) ||
            allRefs.find((r: any) => r.garmentType && dtLower && String(r.garmentType).toLowerCase().includes(dtLower)) ||
            allRefs[0];
          if (!matchedRef?.url) return '';
          return `
            <div style="border:1px solid #571B2A;padding:3px 5px;margin-bottom:5px;background:#FFFFFF;">
              <div style="font-size:7pt;font-weight:800;letter-spacing:0.4px;color:#571B2A;text-transform:uppercase;margin-bottom:2px;">
                CUSTOMER DESIGN REFERENCE (${escapeHtml(matchedRef.garmentType || item.dressType)})
              </div>
              <div style="width:100%;height:68px;display:flex;align-items:center;justify-content:center;background:#fafafa;">
                <img src="${escapeHtml(matchedRef.url)}" alt="Ref" style="max-width:100%;max-height:100%;object-fit:contain;" />
              </div>
            </div>
          `;
        })()}

        <!-- JOB STATUS -->
        <div style="border:1px solid #571B2A;padding:3px 6px;display:flex;justify-content:space-between;align-items:center;background:#FFFFFF;">
          <span style="font-size:8pt;font-weight:800;color:#571B2A;">JOB STATUS:</span>
          <span style="font-size:8.5pt;font-weight:800;color:#111111;text-transform:uppercase;">${statusLabel}</span>
        </div>
      </div>

      <!-- FOOTER -->
      <footer style="text-align:center;border-top:1px solid #B99A67;padding-top:3px;font-size:7.5pt;font-weight:700;letter-spacing:0.8px;color:#571B2A;">
        GIRIRAJ CITY GARMENTS
      </footer>
    </section>
  `;
}

export function buildStitchingJobCardDocumentHTML(order: Order, garmentIndex?: number): string {
  const items = extractStitchingJobCardItems(order, garmentIndex);
  const cardsHtml = items
    .map((item, idx) => buildSingleJobCardMarkup(order, item, idx === items.length - 1))
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Stitching Job Card — ${escapeHtml(order?.id || '')}</title>
  <style>
    @page {
      size: 4in 6in portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      width: 4in;
      background: #FFFFFF;
      font-family: 'EB Garamond', Georgia, serif;
      color: #111111;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .job-card {
      width: 4in;
      height: 6in;
      padding: 4mm;
      background: #FFFFFF;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
    }
    @media print {
      .no-print { display: none !important; }
      html, body {
        width: 4in;
        height: 6in;
      }
    }
  </style>
</head>
<body>
  ${cardsHtml}
</body>
</html>`;
}

export function printStitchingJobCard(order: Order, garmentIndex?: number): boolean {
  const html = buildStitchingJobCardDocumentHTML(order, garmentIndex);
  const win = window.open('', '_blank', 'width=440,height=660');
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 250);
  return true;
}

interface StitchingJobCardModalProps {
  order: Order;
  garmentIndex?: number;
  onClose: () => void;
}

export const StitchingJobCardModal: React.FC<StitchingJobCardModalProps> = ({
  order,
  garmentIndex,
  onClose,
}) => {
  const items = extractStitchingJobCardItems(order, garmentIndex);
  const [selectedIdx, setSelectedIdx] = useState<number | 'ALL'>(
    typeof garmentIndex === 'number' ? 0 : items.length === 1 ? 0 : 'ALL'
  );

  const activeItems = selectedIdx === 'ALL' ? items : [items[selectedIdx] || items[0]];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
      <div className="bg-white border border-[#E2E8F0] rounded-xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">
              Stitching Job Card Preview (4 × 6 in Portrait)
            </h3>
            <p className="text-xs text-[#475569]">
              Order #{order.id} • {order.customer.customerName}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                printStitchingJobCard(
                  order,
                  selectedIdx === 'ALL' ? undefined : selectedIdx
                )
              }
              className="px-3.5 py-2 rounded-lg bg-[#571B2A] hover:bg-[#3E111E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Stitching Job Card</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close job card preview"
              className="p-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {items.length > 1 && (
          <div className="px-5 py-2 border-b border-[#E2E8F0] flex flex-wrap gap-1.5 bg-white">
            <button
              type="button"
              onClick={() => setSelectedIdx('ALL')}
              className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                selectedIdx === 'ALL'
                  ? 'bg-[#571B2A] text-white border-[#571B2A]'
                  : 'bg-white text-[#0F172A] border-[#E2E8F0]'
              }`}
            >
              All Garments ({items.length})
            </button>
            {items.map((it, idx) => (
              <button
                key={`${it.dressType}-${idx}`}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                  selectedIdx === idx
                    ? 'bg-[#571B2A] text-white border-[#571B2A]'
                    : 'bg-white text-[#0F172A] border-[#E2E8F0]'
                }`}
              >
                {it.dressType} (Qty: {it.quantity})
              </button>
            ))}
          </div>
        )}

        <div className="p-5 overflow-y-auto bg-[#F8FAFC] flex flex-col items-center gap-4">
          {activeItems.map((it, idx) => (
            <div
              key={`${it.dressType}-${idx}`}
              className="shadow-md border border-[#DED5CA] bg-white"
              style={{ width: '4in', height: '6in', padding: '4mm', boxSizing: 'border-box', overflow: 'hidden' }}
              dangerouslySetInnerHTML={{
                __html: buildSingleJobCardMarkup(order, it, idx === activeItems.length - 1),
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
