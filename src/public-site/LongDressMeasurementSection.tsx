import React, { useState } from 'react';
import {
  LongDressIllustration,
  MAIN_BODY_MEASUREMENTS,
  TOP_TYPE_REFERENCES,
  SLEEVE_CATEGORY_REFERENCES,
} from './LongDressIllustration';
import { resolveSavedMeasurementValue } from '../data/longDressMeasurements';
import { HelpCircle, CheckCircle2, AlertCircle, ArrowLeft, ArrowRight } from 'lucide-react';

export type MeasurementUnit = 'in' | 'cm';

export interface LongDressMeasurementValues {
  [key: string]: string;
}

export function validateLongDressMeasurement(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'Required';
  // Allow SL1–SL5 (or S1–S5) sleeve category codes OR positive numbers
  if (/^SL?[1-5]$/i.test(trimmed)) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return 'Enter a valid positive number';
  const num = parseFloat(trimmed);
  if (isNaN(num) || num <= 0) return 'Must be greater than 0';
  return null;
}

export function areAllLongDressMeasurementsValid(values: LongDressMeasurementValues): boolean {
  return MAIN_BODY_MEASUREMENTS.every(
    (m) => validateLongDressMeasurement(resolveSavedMeasurementValue(values, m.key, m.legacyKeys)) === null
  );
}

interface LongDressMeasurementSectionProps {
  values: LongDressMeasurementValues;
  unit: MeasurementUnit;
  onChangeValues: (next: LongDressMeasurementValues) => void;
  onChangeUnit: (unit: MeasurementUnit) => void;
  onBack: () => void;
  onNext: () => void;
}

export const LongDressMeasurementSection: React.FC<LongDressMeasurementSectionProps> = ({
  values,
  unit,
  onChangeValues,
  onChangeUnit,
  onBack,
  onNext,
}) => {
  const [activeCode, setActiveCode] = useState<string>('1');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);

  const completedNums = new Set<number>();
  MAIN_BODY_MEASUREMENTS.forEach((m) => {
    const val = resolveSavedMeasurementValue(values, m.key, m.legacyKeys);
    if (validateLongDressMeasurement(val) === null) {
      completedNums.add(m.num);
    }
  });

  const completedCount = completedNums.size;
  const totalMain = MAIN_BODY_MEASUREMENTS.length;

  const handleInputChange = (key: string, raw: string, allowCode = false) => {
    if (!allowCode && raw !== '' && !/^\d*\.?\d*$/.test(raw)) return;
    onChangeValues({ ...values, [key]: raw });
  };

  const handleContinue = () => {
    setAttemptedSubmit(true);
    const firstInvalid = MAIN_BODY_MEASUREMENTS.find(
      (m) => validateLongDressMeasurement(resolveSavedMeasurementValue(values, m.key, m.legacyKeys)) !== null
    );
    if (firstInvalid) {
      setActiveCode(String(firstInvalid.num));
      return;
    }
    onNext();
  };

  return (
    <div className="space-y-5">
      {/* Header + Single Unit Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8E4DC]">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#242424]">
            Master Measurement Guide
          </h2>
          <p className="text-xs text-[#777777] mt-0.5">
            Follow the Front View (1–9, T1–T7) and Side View (S1–S5) reference chart.
          </p>
        </div>

        <div className="inline-flex rounded-[6px] bg-[#F7F5EF] border border-[#E8E4DC] p-1 self-start sm:self-auto">
          {(['in', 'cm'] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => onChangeUnit(u)}
              className={`px-3 py-1 rounded-[6px] text-xs font-bold transition-colors cursor-pointer ${
                unit === u ? 'bg-[#171717] text-white' : 'text-[#777777] hover:text-[#242424]'
              }`}
            >
              {u === 'in' ? 'Inches (in)' : 'Centimeters (cm)'}
            </button>
          ))}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-[#F7F5EF] rounded-[8px] border border-[#E8E4DC] p-3 flex items-center justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center justify-between text-xs font-semibold mb-1">
            <span className="text-[#242424]">
              Main Body Measurements: <strong className="text-[#171717]">{completedCount} of {totalMain}</strong> completed
            </span>
            <span className="text-[#777777]">{Math.round((completedCount / totalMain) * 100)}%</span>
          </div>
          <div className="h-1.5 rounded-[6px] bg-[#E8E4DC] overflow-hidden">
            <div
              className="h-full bg-[#171717] transition-all duration-300"
              style={{ width: `${(completedCount / totalMain) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Two-Column Layout: Left Locked Diagram, Right Grouped Inputs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 lg:sticky lg:top-20">
          <LongDressIllustration activeNum={null} activeCode={activeCode} />
        </div>

        <div className="lg:col-span-6 space-y-5">
          {/* 1. Main Body Measurements (01–07 · 15–18) */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717]">
              1. Main Body Measurements (01–07 · 15–18) *
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MAIN_BODY_MEASUREMENTS.map((m) => {
                const val = resolveSavedMeasurementValue(values, m.key, m.legacyKeys);
                const err = validateLongDressMeasurement(val);
                const showErr = (touched[m.key] || attemptedSubmit) && err !== null;
                const isValid = err === null;
                const active = activeCode === m.code || activeCode === String(m.num);

                return (
                  <div
                    key={m.key}
                    onClick={() => setActiveCode(m.code)}
                    className={`rounded-[8px] border p-3 transition-all ${
                      active
                        ? 'border-[#171717] bg-[#171717]/[0.03]'
                        : showErr
                        ? 'border-red-300 bg-red-50/40'
                        : 'border-[#E8E4DC] bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-xs font-bold text-[#242424] flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-[#171717] text-white text-[10px] font-bold flex items-center justify-center">
                          {m.code}
                        </span>
                        <span>{m.label} *</span>
                      </label>
                      {isValid && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                    </div>

                    <div className="relative">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={val}
                        onFocus={() => setActiveCode(m.code)}
                        onBlur={() => setTouched((prev) => ({ ...prev, [m.key]: true }))}
                        onChange={(e) =>
                          handleInputChange(m.key, e.target.value, m.key === 'sleeveCategory')
                        }
                        placeholder={m.key === 'sleeveCategory' ? 'e.g. 16 or SL3' : '0.0'}
                        className="w-full h-8 px-2.5 pr-9 rounded-lg border border-[#E8E4DC] focus:border-[#171717] text-xs font-semibold focus:outline-none bg-white"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#777777]">
                        {unit}
                      </span>
                    </div>

                    <p className="text-[10px] text-[#777777] mt-1 flex items-center gap-1 truncate" title={m.guidance}>
                      <HelpCircle className="w-2.5 h-2.5 flex-shrink-0" />
                      <span className="truncate">{m.guidance}</span>
                    </p>
                    {showErr && <p className="text-[10px] text-red-600 font-semibold mt-0.5">{err}</p>}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Top Types (08–14) */}
          <div className="space-y-2 pt-3 border-t border-[#E8E4DC]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717]">
              2. Top Types Reference (08–14)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TOP_TYPE_REFERENCES.map((t) => (
                <div
                  key={t.code}
                  onClick={() => setActiveCode(t.code)}
                  className="rounded-[8px] border border-[#E8E4DC] bg-[#F7F5EF] p-2.5 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-bold text-[#242424]">
                    {t.code} — {t.label}
                  </span>
                  <div className="relative w-24">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={values[t.key] || ''}
                      onFocus={() => setActiveCode(t.code)}
                      onChange={(e) => handleInputChange(t.key, e.target.value)}
                      placeholder="0.0"
                      className="w-full h-7 px-2 pr-7 rounded-md border border-[#E8E4DC] bg-white text-xs font-semibold"
                    />
                    <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] font-bold text-[#777777]">
                      {unit}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. 18 · Sleeve Categories (SL1–SL5) */}
          <div className="space-y-2 pt-3 border-t border-[#E8E4DC]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717]">
              3. 18 · Sleeve Categories Reference (SL1–SL5)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SLEEVE_CATEGORY_REFERENCES.map((s) => (
                <div
                  key={s.code}
                  onClick={() => setActiveCode(s.code)}
                  className="rounded-[8px] border border-[#E8E4DC] bg-[#F7F5EF] p-2.5 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-bold text-[#242424]">
                    {s.code} — {s.label}
                  </span>
                  <div className="relative w-24">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={values[s.key] || ''}
                      onFocus={() => setActiveCode(s.code)}
                      onChange={(e) => handleInputChange(s.key, e.target.value)}
                      placeholder="0.0"
                      className="w-full h-7 px-2 pr-7 rounded-md border border-[#E8E4DC] bg-white text-xs font-semibold"
                    />
                    <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] font-bold text-[#777777]">
                      {unit}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {attemptedSubmit && completedCount < totalMain && (
        <div className="p-3 rounded-[8px] bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>Please complete all 11 Main Body measurements (1–11) before continuing.</span>
        </div>
      )}

      <div className="pt-4 flex justify-between border-t border-[#E8E4DC]">
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2 rounded-[6px] border border-[#E8E4DC] text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <button
          type="button"
          onClick={handleContinue}
          className="px-6 py-2 rounded-[6px] bg-[#171717] hover:bg-[#0D0D0D] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <span>Review Measurements</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
