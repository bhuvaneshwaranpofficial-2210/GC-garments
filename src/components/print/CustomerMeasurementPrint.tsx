import React from 'react';
import { CustomerRecord, CuttingOrderType, GarmentQuantityItem, Order } from '../../types/order';
import {
  MAIN_BODY_MEASUREMENTS,
  TOP_TYPE_REFERENCES,
  SLEEVE_CATEGORY_REFERENCES,
  resolveSavedMeasurementValue,
} from '../../data/longDressMeasurements';
import { buildDynamicMeasurementPlan } from '../../data/dynamicMeasurementEngine';
import { buildApprovedMeasurementDiagramSVG } from '../../public-site/LongDressIllustration';
import { Printer, X } from 'lucide-react';
import { printHtmlDocument } from '../../utils/printHtmlDocument';

export const BOTTOM_WEAR_OPTIONS = [
  'Salwar',
  'Pattela',
  'Panjabi',
  'Dhoti Type',
  'Gathering',
  'Pant Type',
  'Narrow Pant',
  'Bell Bottom',
  'Pellaso',
  'Parallel',
  '3/4th Pant',
  'Ankle Pant',
] as const;

export interface MeasurementPrintInput {
  customerName?: string;
  customerId?: string;
  primaryPhone?: string;
  date?: string;
  unit?: 'in' | 'cm';
  values?: Record<string, string>;
  cuttingOrderType?: CuttingOrderType | null;
  garmentQuantities?: GarmentQuantityItem[];
  selectedBottomWear?: string[];
  convertedBottomValues?: Record<string, string>;
}

function escapeHtml(raw?: string | number | null): string {
  if (raw === undefined || raw === null) return '';
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function extractMeasurementPrintInput(
  source?: { customer?: CustomerRecord | null; order?: Order | null }
): MeasurementPrintInput {
  const cust = source?.customer;
  const ord = source?.order;

  const customerName = cust?.customerName || ord?.customer?.customerName || '';
  const customerId = cust?.customerId || ord?.customer?.customerId || '';
  const primaryPhone = cust?.primaryPhone || ord?.customer?.primaryPhone || '';
  const date = ord?.customer?.date || new Date().toISOString().split('T')[0];
  const unit = cust?.measurementUnit || ord?.measurements?.unit || 'in';

  const dict: Record<string, string> = {
    ...(cust?.longDressMeasurements || {}),
  };

  if (ord?.measurements) {
    MAIN_BODY_MEASUREMENTS.forEach((m) => {
      const ordVal = ord.measurements[m.orderField];
      if (ordVal !== undefined && ordVal !== '') {
        dict[m.key] = String(ordVal);
      }
    });
    if (Array.isArray(ord.measurements.customFields)) {
      ord.measurements.customFields.forEach((cf) => {
        const cfId = String(cf.id || '').trim();
        const cfCode = String(cf.code || '').trim();
        const cfVal =
          cf.note !== undefined && cf.note !== ''
            ? String(cf.note)
            : cf.value !== undefined && cf.value !== ''
              ? String(cf.value)
              : '';
        if (cfVal !== '') {
          if (cfId) dict[cfId] = cfVal;
          if (cfCode) dict[cfCode] = cfVal;
        }
      });
    }
  }

  return {
    customerName,
    customerId,
    primaryPhone,
    date,
    unit,
    values: dict,
    cuttingOrderType: ord?.cuttingOrderType ?? null,
    garmentQuantities: ord?.garmentQuantities ?? [],
  };
}

export function buildMeasurementPrintoutHTML(input?: MeasurementPrintInput): string {
  const name = escapeHtml(input?.customerName);
  const custId = escapeHtml(input?.customerId);
  const phone = escapeHtml(input?.primaryPhone);
  const date = escapeHtml(input?.date || new Date().toISOString().split('T')[0]);
  const unit = (input?.unit || 'in') === 'cm' ? 'CM' : '"';
  const dict = input?.values || {};

  const hasDynamicContext = Boolean(
    input?.cuttingOrderType || (Array.isArray(input?.garmentQuantities) && input.garmentQuantities.length > 0)
  );
  const dynamicPlan = hasDynamicContext
    ? buildDynamicMeasurementPlan(input?.cuttingOrderType, input?.garmentQuantities || [])
    : null;

  const diagramSvg = buildApprovedMeasurementDiagramSVG(null, {
    showNeckHeightGuide: dynamicPlan ? dynamicPlan.showNeckHeightGuide : true,
  });

  const renderRow = (code: string, label: string, key: string, legacyKeys?: string[]) => {
    const val = escapeHtml(resolveSavedMeasurementValue(dict, key, legacyKeys));
    return `<tr class="row-plain">
        <td class="col-code">${code}</td>
        <td class="col-label">${escapeHtml(label)}</td>
        <td class="col-val">${val ? `${val} <span class="unit-tag">${unit}</span>` : ''}</td>
      </tr>`;
  };

  // 01–10 Main Body Measurements (includes 08 Blouse Height, 09 SH - Lower Chest, 10 SH - Upper Hip)
  const renderUpperBodyRows = () =>
    MAIN_BODY_MEASUREMENTS.filter((m) => m.num >= 1 && m.num <= 10)
      .map((m) => renderRow(m.code, m.label, m.key, m.legacyKeys))
      .join('\n');

  // 11–17 Top Types
  const renderTopRows = () =>
    TOP_TYPE_REFERENCES.map((t) => renderRow(t.code, t.label, t.key, t.legacyKeys)).join('\n');

  // 18 Body Height, 19 Bottom Height, 20 Armhole
  const renderLowerBodyAndArmholeRows = () =>
    MAIN_BODY_MEASUREMENTS.filter((m) => m.num === 18 || m.num === 19 || m.num === 20)
      .map((m) => renderRow(m.code, m.label, m.key, m.legacyKeys))
      .join('\n');

  // SL1–SL5 Sleeve Types + 22 Front Neck Height + 23 Back Neck Height
  const renderSleeveRows = () => {
    const slRows = SLEEVE_CATEGORY_REFERENCES.map((s) =>
      renderRow(s.code, s.label, s.key, s.legacyKeys)
    ).join('\n');
    const neckRows = MAIN_BODY_MEASUREMENTS.filter((m) => m.num === 22 || m.num === 23)
      .map((m) => renderRow(m.code, m.label, m.key, m.legacyKeys))
      .join('\n');
    return `${slRows}\n${neckRows}`;
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Measurement Chart – ${name || custId || 'Giriraj City Garments'}</title>
<style>
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  font-family: Georgia, "Times New Roman", serif;
  background: #FFFFFF;
  color: #111111;
  font-weight: 400;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
@page {
  size: A4 portrait;
  margin: 6mm;
}
@media print {
  html, body { background: #FFFFFF; }
  .no-print { display: none !important; }
}
.sheet {
  width: 198mm;
  min-height: 282mm;
  max-height: 284mm;
  margin: 0 auto;
  background: #FFFFFF;
  border: 1.5px solid #222222;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
/* Top 3-Column Header Grid (MEASUREMENT CHART | NAME | DATE) */
.hdr-grid {
  display: grid;
  grid-template-columns: 33% 34% 33%;
  border-bottom: 1.5px solid #222222;
  background: #FFFFFF;
}
.hdr-cell {
  padding: 2.2mm 3.5mm;
  border-right: 1.2px dotted #444444;
  font-size: 9.5pt;
  font-weight: 700;
  letter-spacing: 0.4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #FFFFFF;
}
.hdr-cell:last-child { border-right: none; }
.hdr-val {
  font-family: Arial, Helvetica, sans-serif;
  font-size: 9.5pt;
  font-weight: 800;
  color: #7B1113;
}

/* Sub-Header Row with Tape Icon & Brand */
.subhdr-grid {
  display: grid;
  grid-template-columns: 33% 34% 33%;
  border-bottom: 1.5px solid #222222;
  min-height: 13mm;
  background: #FFFFFF;
}
.subhdr-cell {
  padding: 2mm 3.5mm;
  border-right: 1.2px dotted #444444;
  display: flex;
  align-items: center;
  gap: 3mm;
  background: #FFFFFF;
}
.subhdr-cell:last-child { border-right: none; }
.brand-title {
  font-size: 10pt;
  font-weight: 900;
  color: #7B1113;
  letter-spacing: 0.5px;
}
.brand-sub {
  font-family: Arial, Helvetica, sans-serif;
  font-size: 7.5pt;
  color: #444444;
  font-weight: 600;
}

/* Main Content Area: Left/Center Diagram (65%) + Right Measurement Table (35%) */
.main-grid {
  flex: 1;
  display: grid;
  grid-template-columns: 65% 35%;
  background: #FFFFFF;
}
.diagram-pane {
  border-right: 1.5px solid #222222;
  padding: 3mm 3mm 2mm 3mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: #FFFFFF;
}
.diagram-wrap {
  width: 100%;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #FFFFFF;
}
.notes-footer {
  border-top: 1.2px solid #333333;
  padding-top: 2mm;
  margin-top: 2mm;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 8.5pt;
  color: #222222;
  background: #FFFFFF;
}
.notes-line {
  height: 5.5mm;
  border-bottom: 1px dotted #444444;
}

/* Right Column Plain White Table with Darker Outlines */
.table-pane {
  display: flex;
  flex-direction: column;
  background: #FFFFFF;
}
.meas-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 10.8pt;
  font-weight: 400;
  background: #FFFFFF;
  border-bottom: 1.5px solid #222222;
}
.section-hdr td {
  background: #233B5D !important;
  color: #FFFFFF !important;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 9pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  padding: 1.5mm 2.5mm;
  border-top: 1.5px solid #222222;
  border-bottom: 1.5px solid #222222;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.meas-table tr.row-plain {
  background: #FFFFFF;
}
.meas-table tr.row-plain td {
  height: 8.8mm;
  padding: 0.8mm 2mm;
  border-bottom: 1px solid #444444;
  vertical-align: middle;
  font-weight: 400;
  background: #FFFFFF;
}
.col-code {
  width: 11mm;
  font-weight: 400;
  text-align: center;
  border-right: 1px solid #444444;
  color: #111111;
}
.col-label {
  padding-left: 2.5mm !important;
  font-weight: 400;
  color: #111111;
  border-right: 1px solid #444444;
}
.col-val {
  width: 21mm;
  text-align: center;
  font-family: Arial, Helvetica, sans-serif;
  font-weight: 400;
  font-size: 11pt;
  color: #111111;
}
.unit-tag {
  font-size: 8.5pt;
  color: #333333;
  font-weight: 400;
}
</style>
</head>
<body>
<div class="sheet">
  <!-- Row 1: MEASUREMENT CHART | NAME | DATE -->
  <div class="hdr-grid">
    <div class="hdr-cell">
      <span>MEASUREMENT CHART</span>
    </div>
    <div class="hdr-cell">
      <span>NAME</span>
      <span class="hdr-val">${name}${custId ? ` (${custId})` : ''}</span>
    </div>
    <div class="hdr-cell">
      <span>DATE</span>
      <span class="hdr-val">${date}</span>
    </div>
  </div>

  <!-- Row 2: Measuring Tape Icon + Shop Identity | Mobile | Unit -->
  <div class="subhdr-grid">
    <div class="subhdr-cell">
      <svg width="34" height="24" viewBox="0 0 44 30" fill="none" stroke="#222" stroke-width="1.5">
        <ellipse cx="14" cy="10" rx="11" ry="5" fill="#FFF"/>
        <path d="M3 10 V20 C3 22.8 8 25 14 25 C20 25 25 22.8 25 20 V10" fill="#FFF"/>
        <ellipse cx="14" cy="10" rx="4" ry="1.8" />
        <path d="M22 15 H41 V25 H18" fill="#FFF"/>
        <line x1="26" y1="15" x2="26" y2="19" />
        <line x1="30" y1="15" x2="30" y2="21" />
        <line x1="34" y1="15" x2="34" y2="19" />
        <line x1="38" y1="15" x2="38" y2="21" />
      </svg>
      <div>
        <div class="brand-title">GIRIRAJ CITY GARMENTS</div>
        <div class="brand-sub">Approved Master Measurement Sheet</div>
      </div>
    </div>
    <div class="subhdr-cell" style="justify-content:space-between;">
      <span style="font-size:8pt;font-weight:700;color:#444;">MOBILE :</span>
      <span class="hdr-val">${phone || '—'}</span>
    </div>
    <div class="subhdr-cell" style="justify-content:space-between;">
      <span style="font-size:8pt;font-weight:700;color:#444;">UNIT :</span>
      <span class="hdr-val">${unit}</span>
    </div>
  </div>

  <!-- Main Body: Locked Front/Side Diagram + Right Plain White Table -->
  <div class="main-grid">
    <div class="diagram-pane">
      <div class="diagram-wrap">
        ${diagramSvg}
      </div>
      <div class="notes-footer">
        <div style="font-weight:800;color:#7B1113;margin-bottom:1mm;">TAILORING / FITTING REMARKS :</div>
        <div class="notes-line"></div>
        <div class="notes-line"></div>
      </div>
    </div>

    <div class="table-pane">
      ${
        dynamicPlan && dynamicPlan.selectedGarmentsSummary.length > 0
          ? `<div style="padding:1.5mm 2.5mm;border-bottom:1.2px solid #222222;background:#FAF4EB;font-family:Arial,Helvetica,sans-serif;font-size:7.6pt;line-height:1.3;color:#2B211E;">
              <strong style="color:#7B1113;text-transform:uppercase;">Selected Garments (${dynamicPlan.selectedGarmentsSummary.reduce((s, g) => s + g.quantity, 0)} pcs):</strong>
              ${dynamicPlan.selectedGarmentsSummary
                .map((g) => `${escapeHtml(g.label)} &times; ${g.quantity}`)
                .join(' &middot; ')}
            </div>`
          : ''
      }
      <table class="meas-table">
        <tbody>
          ${
            dynamicPlan
              ? `
          <tr class="section-hdr"><td colspan="3">${
            dynamicPlan.mode === 'BLOUSE'
              ? 'Blouse Measurements'
              : dynamicPlan.mode === 'BOTTOM_ONLY'
                ? 'Bottom Wear Measurements'
                : 'Top Wear & Body Measurements'
          }</td></tr>
          ${dynamicPlan.bodyMeasurements
            .map((m) => renderRow(m.code, m.label, m.key, m.legacyKeys))
            .join('\n')}
          ${
            dynamicPlan.garmentHeightFields.length > 0
              ? `<tr class="section-hdr"><td colspan="3">Garment-Specific Height</td></tr>
              ${dynamicPlan.garmentHeightFields
                .map((hf) =>
                  renderRow(
                    hf.isFullHeight ? 'FH' : 'HT',
                    hf.label,
                    hf.key,
                    hf.fallbackRefKey ? [hf.fallbackRefKey] : undefined
                  )
                )
                .join('\n')}`
              : ''
          }
          ${
            dynamicPlan.skirtLengthFields.length > 0
              ? `<tr class="section-hdr"><td colspan="3">Skirt Length (Customer Specified)</td></tr>
              ${dynamicPlan.skirtLengthFields
                .map((sf) => renderRow('SK', sf.label, sf.key))
                .join('\n')}`
              : ''
          }
          ${
            dynamicPlan.includeSleeves
              ? `<tr class="section-hdr"><td colspan="3">Sleeve Categories (SL1–SL5)</td></tr>
              ${dynamicPlan.sleeveMeasurements
                .map((s) => renderRow(s.code, s.label, s.key, s.legacyKeys))
                .join('\n')}`
              : ''
          }
          `
              : `
          <tr class="section-hdr"><td colspan="3">Main Body Measurements</td></tr>
          ${renderUpperBodyRows()}
          <tr class="section-hdr"><td colspan="3">Top Types (11–17)</td></tr>
          ${renderTopRows()}
          ${renderLowerBodyAndArmholeRows()}
          <tr class="section-hdr"><td colspan="3">21 · Sleeve Categories (SL1–SL5)</td></tr>
          ${renderSleeveRows()}
          `
          }
        </tbody>
      </table>
    </div>
  </div>
</div>
</body>
</html>`;
}

export function printBlankMeasurementForm(): void {
  printCustomerMeasurementChart({
    customerName: '',
    customerId: '',
    primaryPhone: '',
    date: ' ',
    unit: 'in',
    values: {},
  });
}

export function printCustomerMeasurementChart(input?: MeasurementPrintInput): void {
  const html = buildMeasurementPrintoutHTML(input);
  printHtmlDocument(html, {
    frameId: 'giriraj-measurement-print-frame',
    windowFeatures: 'width=940,height=1180,scrollbars=yes',
  });
}

interface CustomerMeasurementPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  input: MeasurementPrintInput;
}

export const CustomerMeasurementPrintModal: React.FC<CustomerMeasurementPrintModalProps> = ({
  isOpen,
  onClose,
  input,
}) => {
  if (!isOpen) return null;
  const html = buildMeasurementPrintoutHTML(input);

  return (
    <div className="fixed inset-0 z-70 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[94vh] flex flex-col shadow-2xl border border-slate-300 overflow-hidden">
        <div className="px-5 py-3 bg-[#233B5D] text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black tracking-wide uppercase">
              A4 Measurement Chart Preview — {input.customerName || input.customerId || 'Blank Chart'}
            </h3>
            <p className="text-[11px] text-slate-300">
              Approved Front &amp; Side Diagram (1–11 Main Body · T1–T7 Top Types · S1–S5 Sleeve Categories)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => printCustomerMeasurementChart(input)}
              className="h-8 px-3.5 rounded-lg bg-[#16834A] hover:bg-[#126C3C] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print A4 Chart</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-200 p-4 flex justify-center">
          <iframe
            title="A4 Measurement Printout Preview"
            srcDoc={html}
            className="w-[210mm] min-h-[297mm] bg-white shadow-lg border border-slate-300"
          />
        </div>
      </div>
    </div>
  );
};
