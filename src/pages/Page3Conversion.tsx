import React, { useState } from 'react';
import { useOrder } from '../context/OrderContext';
import { RefreshCw, Scissors, CheckCircle2 } from 'lucide-react';
import {
  DRESS_CONVERSION_RULES,
  resolveMeasurementByCode,
} from '../data/dressConversionRules';
import { SLEEVE_CATEGORY_REFERENCES, resolveSavedMeasurementValue } from '../data/longDressMeasurements';
import { BOTTOM_WEAR_OPTIONS } from '../components/print/CustomerMeasurementPrint';

export const Page3Conversion: React.FC = () => {
  const { order, customers, updateMeasurementField } = useOrder();

  const selectedDresses = order.garmentQuantities.filter((g) => (Number(g.quantity) || 0) > 0);
  const linkedCustomer =
    customers.find((c) => c.customerId === order.customer.customerId) || null;
  const customerDict = linkedCustomer?.longDressMeasurements || {};
  const unit = order.measurements.unit || 'in';

  // Persist selected bottom wear & quantities in localStorage keyed by order id so Page 4 & Printout read it seamlessly
  const storageKey = `giriraj_bottom_wear_${order.id}`;
  const [bottomWearQty, setBottomWearQty] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  const saveBottomWear = (next: Record<string, number>) => {
    setBottomWearQty(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
  };

  const toggleBottomWear = (bw: string) => {
    const cur = bottomWearQty[bw] || 0;
    const next = { ...bottomWearQty };
    if (cur > 0) {
      delete next[bw];
    } else {
      next[bw] = 1;
    }
    saveBottomWear(next);
  };

  const setBottomQty = (bw: string, qty: number) => {
    const next = { ...bottomWearQty };
    if (qty <= 0) {
      delete next[bw];
    } else {
      next[bw] = qty;
    }
    saveBottomWear(next);
  };

  // Match conversion rules for the selected dress types
  const matchedRules = DRESS_CONVERSION_RULES.filter((rule) =>
    selectedDresses.some((d) =>
      rule.matchesDressLabels.some(
        (m) => m.toLowerCase() === d.label.toLowerCase()
      )
    )
  );

  // Always show Pants / Bottom Wear section so bottom measurements (06, 07, 17) & bottom type selection are available
  const rulesToRender = matchedRules.some((r) => r.id === 'pants_bottom')
    ? matchedRules
    : [...matchedRules, DRESS_CONVERSION_RULES.find((r) => r.id === 'pants_bottom')!];

  return (
    <div className="w-full flex flex-col gap-4 py-1">
      {Array.isArray((order as any).bottomWearRecords) && (order as any).bottomWearRecords.length > 0 && (
        <div className="bg-white rounded-[8px] border border-[#D7D1C9] shadow-xs p-3.5">
          <div className="text-xs font-bold text-[#2B211E] uppercase tracking-wide mb-2">
            Selected Bottom Wear (Retrieved from Page 1)
          </div>
          <div className="flex flex-wrap gap-2">
            {((order as any).bottomWearRecords as any[]).map((bw, idx) => {
              const bwColors =
                Array.isArray(bw.identificationColors) && bw.identificationColors.length > 0
                  ? bw.identificationColors
                  : [bw.identificationColor || 'grey'];
              return (
                <div
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D7D1C9] bg-[#F0EFEB] text-xs font-semibold text-[#2B211E]"
                >
                  {bwColors.map((hex: string, cIdx: number) => (
                    <span
                      key={cIdx}
                      className="w-3 h-3 rounded-full border border-[#D7D1C9]"
                      style={{ backgroundColor: String(hex).toLowerCase() }}
                    />
                  ))}
                  <span>{bw.type}</span>
                  <span className="text-[#706862]">— {bwColors.join(', ')}</span>
                  <span className="px-1.5 py-0.5 bg-slate-200 rounded text-[11px]">Qty {bw.quantity}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {/* Header */}
      <div className="bg-white rounded-[8px] border border-[#D7D1C9] shadow-xs p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#3B2B25]/10 flex items-center justify-center text-[#3B2B25]">
            <RefreshCw className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block leading-none">
              Page 3 — Auto-Filled Dress Conversion
            </span>
            <h2 className="text-base sm:text-lg font-black text-[#3B2B25] leading-tight mt-0.5">
              Ordered Material &amp; Measurement Conversion ({unit.toUpperCase()})
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {selectedDresses.map((d) => (
            <span
              key={d.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#3B2B25]/10 text-[#3B2B25] text-xs font-bold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{d.label} (Qty: {d.quantity})</span>
            </span>
          ))}
        </div>
      </div>

      {selectedDresses.length === 0 && (
        <div className="bg-[#F0EFEB] border border-[#706862] rounded-[8px] p-4 text-xs font-semibold text-amber-800">
          No dress types selected on Page 1 yet. Select dress types on Page 1 to auto-fill their conversion measurements here.
        </div>
      )}

      {/* Auto-Filled Conversion Cards for Each Matched Dress Type */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {rulesToRender.map((rule) => {
          const resolvedFields = rule.codes.map((code) =>
            resolveMeasurementByCode(code, order.measurements, customerDict)
          );

          return (
            <div
              key={rule.id}
              className="bg-white rounded-[8px] border border-[#D7D1C9] shadow-xs p-4 sm:p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-2">
                <div className="flex items-center gap-2">
                  <Scissors className="w-4 h-4 text-[#3B2B25]" />
                  <h3 className="text-sm font-black text-[#3B2B25] uppercase">
                    {rule.title}
                  </h3>
                </div>
                <span className="text-[11px] font-bold text-slate-400">
                  Codes: {rule.codes.join(', ')}{rule.includeAllSleeves ? ', 19 (All SL)' : ''}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {resolvedFields.map((f) => (
                  <div
                    key={f.code}
                    className="bg-[#F0EFEB] px-2.5 py-2 rounded-lg border border-[#D7D1C9] flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#706862] font-bold truncate">
                      {f.code}. {f.label}
                    </span>
                    <span className="font-black text-[#3B2B25] whitespace-nowrap">
                      {f.value ? `${f.value} ${unit}` : '—'}
                    </span>
                  </div>
                ))}
              </div>

              {rule.includeAllSleeves && (
                <div className="pt-2 border-t border-[#D7D1C9]">
                  <span className="text-[11px] font-black text-[#706862] uppercase block mb-1.5">
                    19 · All Sleeve Categories (SL1–SL5)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {SLEEVE_CATEGORY_REFERENCES.map((sl) => {
                      const val = resolveSavedMeasurementValue(customerDict, sl.key, sl.legacyKeys);
                      return (
                        <div
                          key={sl.code}
                          className="bg-[#F0EFEB] px-2 py-1 rounded border border-[#D7D1C9] flex justify-between text-[11px]"
                        >
                          <span className="font-semibold text-[#706862]">{sl.code}</span>
                          <span className="font-black text-[#2B211E]">
                            {val ? `${val} ${unit}` : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
          );
        })}
      </div>
    </div>
  );
};
