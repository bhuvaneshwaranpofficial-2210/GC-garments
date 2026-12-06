import React, { useState } from 'react';
import { useOrder } from '../context/OrderContext';
import {
  Ruler,
  RotateCcw,
  Sparkles,
  HelpCircle,
  Printer,
  Eye,
} from 'lucide-react';
import { MeasurementRecord } from '../types/order';
import {
  MAIN_BODY_MEASUREMENTS,
  TOP_TYPE_REFERENCES,
  SLEEVE_CATEGORY_REFERENCES,
  resolveSavedMeasurementValue,
  SLASH_MEASUREMENT_KEYS,
  isValidSlashMeasurementInput,
} from '../data/longDressMeasurements';
import { LongDressIllustration } from '../public-site/LongDressIllustration';
import {
  CustomerMeasurementPrintModal,
  printCustomerMeasurementChart,
  extractMeasurementPrintInput,
} from '../components/print/CustomerMeasurementPrint';

const MASTER_BASELINE_INCHES: Partial<Record<keyof MeasurementRecord, number>> = {
  shoulder: 14.5,
  upperBust: 34.5,
  bust: 36.0,
  underBust: 31.0,
  shLowerChest: 10.0,
  shUpperHip: 13.5,
  lowerWaist: 32.5,
  waist: 30.0,
  hip: 38.5,
  blouseLength: 14.5,
  topLength: 54.0,
  bottomLength: 38.0,
  armhole: 16.5,
  sleeveLength: 16.0,
  frontNeckDepth: 6.5,
  backNeckDepth: 8.5,
};

const REF_BASELINE_INCHES: Record<string, number | string> = {
  T1: 15.0,
  T2: 18.0,
  T3: 24.0,
  T4: 36.0,
  T5: 28.0,
  T6: 44.0,
  T7: 52.0,
  S1: '4/13',
  S2: '7/12',
  S3: '11/11',
  S4: '15/10',
  S5: '22/5.5',
};

export const Page2Measurements: React.FC = () => {
  const {
    order,
    customers,
    updateMeasurementField,
    updateCustomerRecord,
    setMeasurementUnit,
    showToast,
  } = useOrder();

  const unit = order.measurements.unit;
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showApplyConfirm, setShowApplyConfirm] = useState(false);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [activeCode, setActiveCode] = useState<string | null>('01');

  const linkedCustomer = customers.find(
    (c) => c.customerId === order.customer.customerId
  ) || null;

  const [refValues, setRefValues] = useState<Record<string, string>>(() => ({
    ...(linkedCustomer?.longDressMeasurements || {}),
  }));

  const handleRefChange = (key: string, val: string) => {
    if (val !== '' && !/^[A-Za-z0-9./\s-]*$/.test(val)) return;
    const next = { ...refValues, [key]: val };
    setRefValues(next);
    if (linkedCustomer) {
      updateCustomerRecord(linkedCustomer.customerId, {
        longDressMeasurements: {
          ...(linkedCustomer.longDressMeasurements || {}),
          ...next,
        },
        measurementUnit: unit,
      }).catch(() => {});
    }
  };

  const executeClearAll = () => {
    MAIN_BODY_MEASUREMENTS.forEach((m) => {
      updateMeasurementField(m.orderField, '');
    });
    setRefValues({});
    updateMeasurementField('notes', '');
    setShowClearConfirm(false);
    showToast('Cleared all master measurements', 'info');
  };

  const executeApplyTemplate = () => {
    const isCm = unit === 'cm';
    const conv = (valIn: number) => (isCm ? Math.round(valIn * 2.54 * 10) / 10 : valIn);

    const nextRefs: Record<string, string> = { ...refValues };

    MAIN_BODY_MEASUREMENTS.forEach((m) => {
      const valIn = MASTER_BASELINE_INCHES[m.orderField];
      if (typeof valIn === 'number') {
        const converted = conv(valIn);
        updateMeasurementField(m.orderField, converted);
        nextRefs[m.key] = String(converted);
      }
    });

    [...TOP_TYPE_REFERENCES, ...SLEEVE_CATEGORY_REFERENCES].forEach((ref) => {
      const valIn = REF_BASELINE_INCHES[ref.key];
      if (typeof valIn === 'number') {
        nextRefs[ref.key] = String(conv(valIn));
      } else if (typeof valIn === 'string' && valIn !== '') {
        if (isCm && valIn.includes('/')) {
          const [n, d] = valIn.split('/', 2);
          const nNum = parseFloat(n);
          const dNum = parseFloat(d);
          nextRefs[ref.key] =
            Number.isFinite(nNum) && Number.isFinite(dNum)
              ? `${conv(nNum)}/${conv(dNum)}`
              : valIn;
        } else {
          nextRefs[ref.key] = valIn;
        }
      }
    });

    setRefValues(nextRefs);
    if (linkedCustomer) {
      updateCustomerRecord(linkedCustomer.customerId, {
        longDressMeasurements: {
          ...(linkedCustomer.longDressMeasurements || {}),
          ...nextRefs,
        },
        measurementUnit: unit,
      }).catch(() => {});
    }

    setShowApplyConfirm(false);
    showToast('Applied standard baseline for all measurements (01–19 & SL1–SL5)!', 'success');
  };

  const buildPrintPayload = () => {
    const base = extractMeasurementPrintInput({ customer: linkedCustomer, order });
    const mergedValues: Record<string, string> = {
      ...(base.values || {}),
      ...refValues,
    };
    MAIN_BODY_MEASUREMENTS.forEach((m) => {
      const v = order.measurements[m.orderField];
      if (v !== undefined && v !== '') {
        mergedValues[m.key] = String(v);
      }
    });
    return {
      ...base,
      unit,
      values: mergedValues,
    };
  };

  return (
    <div className="w-full flex flex-col gap-3.5 py-1">
      {/* Top Control Bar */}
      <div className="bg-white rounded-[10px] border border-[#E2E8F0] shadow-xs p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#1E293B]/10 flex items-center justify-center text-[#1E293B]">
            <Ruler className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block leading-none">
              Final Master Measurement Specification (1–11 · T1–T7 · S1–S5)
            </span>
            <div className="flex items-center gap-2 flex-wrap mt-0.5">
              <h2 className="text-base sm:text-lg font-black text-[#1E293B] leading-tight">
                {order.customer.customerName || 'Customer'}
              </h2>
              <span className="text-[11px] bg-slate-100 text-[#0F172A] px-2 py-0.5 rounded font-mono font-bold">
                #{order.customer.customerId || order.id}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex p-0.5 bg-slate-100 border border-[#E2E8F0] rounded-lg">
            <button
              type="button"
              onClick={() => setMeasurementUnit('in')}
              className={`px-2.5 py-1 rounded-md font-bold text-xs transition-all cursor-pointer ${
                unit === 'in'
                  ? 'bg-[#1E293B] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Inches (in)
            </button>
            <button
              type="button"
              onClick={() => setMeasurementUnit('cm')}
              className={`px-2.5 py-1 rounded-md font-bold text-xs transition-all cursor-pointer ${
                unit === 'cm'
                  ? 'bg-[#1E293B] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Centimeters (cm)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsPrintPreviewOpen(true)}
            className="h-8 px-3 rounded-lg bg-[#F8FAFC] hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            title="Preview A4 Measurement Chart Printout"
          >
            <Eye className="w-3.5 h-3.5 text-[#1E293B]" />
            <span>Preview A4 Chart</span>
          </button>

          <button
            type="button"
            onClick={() => setShowApplyConfirm(true)}
            className="h-8 px-3 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#99F2E8]" />
            <span>Apply Baseline</span>
          </button>

          <button
            type="button"
            onClick={() => setShowClearConfirm(true)}
            className="h-8 px-2.5 rounded-lg bg-slate-100 hover:bg-red-50 text-[#0F172A] hover:text-red-700 text-xs font-bold flex items-center gap-1 border border-[#E2E8F0] hover:border-red-300 transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* SIDE-BY-SIDE DIAGRAM + MEASUREMENT INPUTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Approved Full Body & Sleeve + Arm Hole Measurement Diagram */}
        <div className="lg:col-span-5 lg:sticky lg:top-4">
          <LongDressIllustration activeNum={null} activeCode={activeCode} />
        </div>

        {/* Right: Measurement Input Sections */}
        <div className="lg:col-span-7 flex flex-col gap-3.5">
          {/* SECTION 1: MAIN BODY MEASUREMENTS */}
          <div className="bg-white rounded-[10px] border border-[#E2E8F0] shadow-xs p-4 sm:p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-[8px] bg-[#1E293B] text-white flex items-center justify-center font-black text-xs">
                  11
                </span>
                <h3 className="text-base font-black text-[#1E293B]">
                  1. Main Body Measurements (01–07 · 15–18)
                </h3>
              </div>
              <span className="text-xs text-[#475569] font-bold uppercase tracking-wider">
                {unit === 'in' ? 'Inches (in)' : 'Centimeters (cm)'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
              {MAIN_BODY_MEASUREMENTS.map((m) => {
                const ordVal = order.measurements[m.orderField];
                const fallbackVal = resolveSavedMeasurementValue(refValues, m.key, m.legacyKeys);
                const displayVal = ordVal !== '' && ordVal !== undefined ? ordVal : fallbackVal;

                return (
                  <div
                    key={m.key}
                    className="flex flex-col gap-1 w-full bg-[#F8FAFC] p-3 rounded-[10px] border border-[#E2E8F0] hover:border-[#1E293B] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <label className="text-xs font-bold text-[#1E293B]">
                        {m.code}. {m.label}
                      </label>
                      <span
                        className="text-slate-400 text-[11px] font-medium flex items-center gap-1 truncate max-w-[190px]"
                        title={m.guidance}
                      >
                        <HelpCircle className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{m.guidance}</span>
                      </span>
                    </div>

                    <div className="relative w-full">
                      {SLASH_MEASUREMENT_KEYS.has(m.key) ? (
                        <input
                          type="text"
                          inputMode="text"
                          placeholder="e.g. 5/13"
                          value={displayVal === '' ? '' : String(displayVal)}
                          onFocus={() => setActiveCode(m.code)}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (!isValidSlashMeasurementInput(raw)) return;
                            updateMeasurementField(m.orderField, raw);
                            handleRefChange(m.key, raw);
                          }}
                          className="w-full h-9 pl-3 pr-12 bg-white border border-[#E2E8F0] focus:border-[#1E293B] rounded-lg text-sm font-bold text-[#0F172A] focus:outline-none placeholder:text-slate-300 transition-all"
                        />
                      ) : (
                        <input
                          type="number"
                          step="0.25"
                          placeholder="0.0"
                          value={displayVal === '' ? '' : displayVal}
                          onFocus={() => setActiveCode(m.code)}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const parsed = raw === '' ? '' : parseFloat(raw);
                            updateMeasurementField(m.orderField, parsed);
                            handleRefChange(m.key, raw);
                          }}
                          className="w-full h-9 pl-3 pr-12 bg-white border border-[#E2E8F0] focus:border-[#1E293B] rounded-lg text-sm font-bold text-[#0F172A] focus:outline-none placeholder:text-slate-300 transition-all"
                        />
                      )}
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 bg-slate-100 border border-[#E2E8F0] rounded text-[10px] font-bold text-[#475569] uppercase pointer-events-none">
                        {unit}
                      </div>
                    </div>
                    {SLASH_MEASUREMENT_KEYS.has(m.key) && (
                      <p className="text-[10px] font-medium text-[#475569]">
                        Enter as whole number / fraction (e.g. 4/13)
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* SECTION 2: TOP TYPES (08–14) & SECTION 3: SLEEVE CATEGORIES (18 · SL1–SL5) */}
          <div className="grid grid-cols-1 gap-3.5">
            {/* Top Types 08–14 */}
            <div className="bg-white rounded-[10px] border border-[#E2E8F0] shadow-xs p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <h3 className="text-sm font-black text-[#1E293B] uppercase">
                  2. Top Types Reference (08–14)
                </h3>
                <span className="text-[11px] font-bold text-slate-400">Full Body Measurement</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {TOP_TYPE_REFERENCES.map((t) => (
                  <div key={t.code} className="bg-[#F8FAFC] p-2.5 rounded-[8px] border border-[#E2E8F0] flex flex-col gap-1">
                    <label className="text-xs font-bold text-[#1E293B]">
                      {t.code} — {t.label}
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0.0"
                        value={refValues[t.key] || ''}
                        onFocus={() => setActiveCode(t.code)}
                        onChange={(e) => handleRefChange(t.key, e.target.value)}
                        className="w-full h-8 pl-2.5 pr-10 bg-white border border-[#E2E8F0] focus:border-[#1E293B] rounded-lg text-xs font-bold text-[#0F172A] focus:outline-none"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#475569] uppercase">
                        {unit}
                      </span>
                    </div>
                    <p className="text-[10px] font-medium text-[#475569]">
                      Enter as whole number / fraction (e.g. 4/13)
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Sleeve Categories SL1–SL5 */}
            <div className="bg-white rounded-[10px] border border-[#E2E8F0] shadow-xs p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <h3 className="text-sm font-black text-[#1E293B] uppercase">
                  3. 18 · Sleeve Categories Reference (SL1–SL5)
                </h3>
                <span className="text-[11px] font-bold text-slate-400">Sleeve + Arm Hole Measurement</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SLEEVE_CATEGORY_REFERENCES.map((s) => (
                  <div key={s.code} className="bg-[#F8FAFC] p-2.5 rounded-[8px] border border-[#E2E8F0] flex flex-col gap-1">
                    <label className="text-xs font-bold text-[#1E293B]">
                      {s.code} — {s.label}
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="text"
                        placeholder="e.g. 5/13"
                        value={refValues[s.key] || ''}
                        onFocus={() => setActiveCode(s.code)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (!isValidSlashMeasurementInput(raw)) return;
                          handleRefChange(s.key, raw);
                        }}
                        className="w-full h-8 pl-2.5 pr-10 bg-white border border-[#E2E8F0] focus:border-[#1E293B] rounded-lg text-xs font-bold text-[#0F172A] focus:outline-none"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#475569] uppercase">
                        {unit}
                      </span>
                    </div>
                    <p className="text-[10px] font-medium text-[#475569]">
                      Enter as whole number / fraction (e.g. 4/13)
                    </p>
                  </div>
                ))}
              </div>

              {/* Workshop Notes */}
              <div className="flex flex-col gap-1 pt-2 border-t border-[#E2E8F0] mt-auto">
                <label className="text-xs font-bold text-[#1E293B]">
                  Special Instructions &amp; Fitting Notes (Optional):
                </label>
                <textarea
                  rows={2}
                  value={order.measurements.notes}
                  onChange={(e) => updateMeasurementField('notes', e.target.value)}
                  placeholder="e.g. Keep 2 inches inner margin, preferred sleeve style..."
                  className="w-full p-2 bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#1E293B] rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none resize-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* A4 Print Preview Modal */}
      <CustomerMeasurementPrintModal
        isOpen={isPrintPreviewOpen}
        onClose={() => setIsPrintPreviewOpen(false)}
        input={buildPrintPayload()}
      />

      {/* Apply Baseline Confirmation Modal */}
      {showApplyConfirm && (
        <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[10px] max-w-sm w-full p-5 shadow-xl border border-[#E2E8F0] flex flex-col gap-3">
            <h3 className="text-base font-bold text-[#1E293B]">Apply Master Baseline?</h3>
            <p className="text-xs text-[#475569]">
              This will fill the 11 main body measurement fields with standard baseline values in{' '}
              <strong>{unit === 'in' ? 'Inches' : 'Centimeters'}</strong>.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowApplyConfirm(false)}
                className="h-8 px-3 rounded-lg border border-[#E2E8F0] text-[#0F172A] font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeApplyTemplate}
                className="h-8 px-4 rounded-lg bg-[#1E293B] text-white font-bold text-xs cursor-pointer"
              >
                Apply Baseline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[10px] max-w-sm w-full p-5 shadow-xl border border-[#E2E8F0] flex flex-col gap-3">
            <h3 className="text-base font-bold text-red-700">Clear All Measurements?</h3>
            <p className="text-xs text-[#475569]">
              This will reset all master measurement fields to blank.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="h-8 px-3 rounded-lg border border-[#E2E8F0] text-[#0F172A] font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeClearAll}
                className="h-8 px-4 rounded-lg bg-red-600 text-white font-bold text-xs cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
