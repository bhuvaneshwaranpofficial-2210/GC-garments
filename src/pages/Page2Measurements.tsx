import React, { useEffect, useRef, useState } from 'react';
import { useOrder } from '../context/OrderContext';
import {
  Ruler,
  RotateCcw,
  Sparkles,
  HelpCircle,
  Printer,
  Eye,
  Save,
  Check,
} from 'lucide-react';
import { MeasurementRecord } from '../types/order';
import {
  MAIN_BODY_MEASUREMENTS,
  TOP_TYPE_REFERENCES,
  SLEEVE_CATEGORY_REFERENCES,
  resolveSavedMeasurementValue,
  SLASH_MEASUREMENT_KEYS,
  isValidSlashMeasurementInput,
  NECK_RANGE_MEASUREMENT_KEYS,
  isValidNeckMeasurementInput,
} from '../data/longDressMeasurements';
import {
  buildDynamicMeasurementPlan,
  getMissingRequiredMeasurements,
} from '../data/dynamicMeasurementEngine';
import {
  reconcileCustomerMeasurements,
  type MeasurementFieldStatus,
} from '../utils/customerMeasurementProfile';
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
    upsertOrderCustomMeasurement,
    fetchCustomerById,
    syncCustomerMeasurements,
    setMeasurementUnit,
    syncStatus,
    showToast,
  } = useOrder();

  const unit = order.measurements.unit;
  const unitSymbol = unit === 'cm' ? 'cm' : '"';
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showApplyConfirm, setShowApplyConfirm] = useState(false);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [activeCode, setActiveCode] = useState<string | null>('01');

  const linkedCustomer = customers.find(
    (c) => c.customerId === order.customer.customerId
  ) || null;

  const plan = buildDynamicMeasurementPlan(order.cuttingOrderType, order.garmentQuantities);

  const [refValues, setRefValues] = useState<Record<string, string>>(() => ({
    ...(linkedCustomer?.longDressMeasurements || {}),
  }));
  const [baselineProfile, setBaselineProfile] = useState<Record<string, string>>(() => ({
    ...(linkedCustomer?.longDressMeasurements || {}),
  }));
  const [showMissingOnly, setShowMissingOnly] = useState(false);

  const [autoSaveState, setAutoSaveState] = useState<'idle' | 'pending' | 'saving' | 'saved'>('idle');
  const measurementsFingerprint = JSON.stringify({
    m: order.measurements,
    r: refValues,
    u: unit,
  });
  const lastSavedFingerprintRef = useRef<string>(measurementsFingerprint);
  const lastCustomerIdRef = useRef<string>(order.customer.customerId || '');
  const hasPendingAutoSaveRef = useRef<boolean>(false);

  const getOrderCustomValue = (key: string): string | undefined => {
    const cf = (order.measurements.customFields || []).find(
      (f) => f.code === key || f.id === key
    );
    if (!cf) return undefined;
    if (cf.note !== undefined && cf.note !== '') return String(cf.note);
    if (cf.value !== undefined && cf.value !== '') return String(cf.value);
    return undefined;
  };

  const collectMeasurementsForCustomerDb = (): Record<string, string> => {
    const patch: Record<string, string> = {};
    for (const [k, v] of Object.entries(refValues)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        patch[k] = String(v).trim();
      }
    }
    for (const m of MAIN_BODY_MEASUREMENTS) {
      const ordVal = order.measurements[m.orderField];
      if (ordVal !== undefined && ordVal !== null && String(ordVal).trim() !== '') {
        patch[m.key] = String(ordVal).trim();
      }
    }
    for (const cf of order.measurements.customFields || []) {
      if (!cf) continue;
      const k = String(cf.id || cf.code || '').trim();
      if (!k || /^cf-\d+$/i.test(k)) continue;
      const v =
        cf.note !== undefined && String(cf.note).trim() !== ''
          ? String(cf.note).trim()
          : cf.value !== undefined && String(cf.value).trim() !== ''
            ? String(cf.value).trim()
            : '';
      if (v) patch[k] = v;
    }
    return patch;
  };

  const syncMeasurementsToCustomerDb = async (options?: { silent?: boolean }) => {
    const isSilent = Boolean(options?.silent);
    const cid = String(order.customer.customerId || '').trim();
    if (!cid) {
      if (!isSilent) {
        showToast('Select or register a customer on Step 1 before syncing measurements to Customer DB.', 'warning');
      }
      return;
    }
    const patch = collectMeasurementsForCustomerDb();
    if (Object.keys(patch).length === 0) {
      setAutoSaveState('idle');
      return;
    }
    setAutoSaveState('saving');
    const res = await syncCustomerMeasurements(cid, patch, unit, order.id);
    if (res.ok && res.customer) {
      const savedDict = { ...(res.customer.longDressMeasurements || {}) };
      setBaselineProfile(savedDict);
      setAutoSaveState('saved');
      if (!isSilent) {
        showToast(
          `✓ Measurements synced to Customer DB (${res.customer.customerName} #${res.customer.customerId})`,
          'success'
        );
      }
    } else {
      setAutoSaveState('idle');
      if (!isSilent) {
        showToast(res.error || 'Could not sync measurements to Customer DB. Please retry.', 'warning');
      }
    }
  };

  const latestCustomerSyncRef = useRef(syncMeasurementsToCustomerDb);
  latestCustomerSyncRef.current = syncMeasurementsToCustomerDb;

  // Hydrate directly from Customer DB (MariaDB `customer_measurements`) for ANY customer ID (all 4,236+ customers)
  useEffect(() => {
    const cid = String(order.customer.customerId || '').trim();
    if (!cid) return;
    let cancelled = false;

    const hydrateFromProfile = (profileDict: Record<string, string>) => {
      const nextRefs = { ...profileDict };
      setBaselineProfile(nextRefs);
      setRefValues((prev) => {
        const merged = { ...nextRefs };
        for (const [k, v] of Object.entries(prev)) {
          if (v !== undefined && v !== null && String(v).trim() !== '' && lastCustomerIdRef.current === cid) {
            merged[k] = v;
          }
        }
        return merged;
      });
      setShowMissingOnly(false);

      if (Object.keys(nextRefs).length === 0) return;

      const currentPlan = buildDynamicMeasurementPlan(order.cuttingOrderType, order.garmentQuantities);

      for (const m of currentPlan.bodyMeasurements) {
        const ordVal = order.measurements[m.orderField];
        const isEmpty = ordVal === '' || ordVal === undefined || ordVal === null;
        if (!isEmpty) continue;
        const savedVal = resolveSavedMeasurementValue(nextRefs, m.key, m.legacyKeys);
        if (savedVal !== '') {
          if (
            SLASH_MEASUREMENT_KEYS.has(m.key) ||
            NECK_RANGE_MEASUREMENT_KEYS.has(m.key) ||
            savedVal.includes('/') ||
            savedVal.includes('-')
          ) {
            updateMeasurementField(m.orderField, savedVal);
          } else {
            const parsed = parseFloat(savedVal);
            updateMeasurementField(m.orderField, Number.isFinite(parsed) ? parsed : savedVal);
          }
        }
      }

      for (const hf of currentPlan.garmentHeightFields) {
        const ordVal = getOrderCustomValue(hf.key);
        if (ordVal !== undefined && String(ordVal).trim() !== '') continue;
        const savedVal =
          (nextRefs[hf.key] && String(nextRefs[hf.key]).trim() !== '' ? String(nextRefs[hf.key]).trim() : '') ||
          (hf.fallbackRefKey && nextRefs[hf.fallbackRefKey] ? String(nextRefs[hf.fallbackRefKey]).trim() : '');
        if (savedVal) {
          upsertOrderCustomMeasurement(hf.key, hf.label, savedVal);
        }
      }

      for (const sf of currentPlan.skirtLengthFields) {
        const ordVal = getOrderCustomValue(sf.key);
        if (ordVal !== undefined && String(ordVal).trim() !== '') continue;
        const savedVal = nextRefs[sf.key] ? String(nextRefs[sf.key]).trim() : '';
        if (savedVal) {
          upsertOrderCustomMeasurement(sf.key, sf.label, savedVal);
        }
      }

      if (currentPlan.includeSleeves) {
        for (const s of currentPlan.sleeveMeasurements) {
          const ordVal = getOrderCustomValue(s.key);
          if (ordVal !== undefined && String(ordVal).trim() !== '') continue;
          const savedVal = resolveSavedMeasurementValue(nextRefs, s.key, s.legacyKeys);
          if (savedVal) {
            upsertOrderCustomMeasurement(s.key, `${s.code} - ${s.label}`, savedVal);
          }
        }
      }
    };

    if (linkedCustomer?.longDressMeasurements) {
      hydrateFromProfile(linkedCustomer.longDressMeasurements);
    }

    fetchCustomerById(cid).then((fresh) => {
      if (cancelled || !fresh) return;
      hydrateFromProfile(fresh.longDressMeasurements || {});
    });

    return () => {
      cancelled = true;
    };
  }, [order.id, order.customer.customerId, order.cuttingOrderType, fetchCustomerById]);

  // Auto-sync measurements directly to Customer DB (MariaDB `customer_measurements`) — NOT Order DB
  useEffect(() => {
    const cid = String(order.customer.customerId || '').trim();
    if (lastCustomerIdRef.current !== cid) {
      lastCustomerIdRef.current = cid;
      lastSavedFingerprintRef.current = measurementsFingerprint;
      hasPendingAutoSaveRef.current = false;
      setAutoSaveState('idle');
      return;
    }

    if (measurementsFingerprint === lastSavedFingerprintRef.current) {
      return;
    }

    if (!cid) {
      return;
    }

    hasPendingAutoSaveRef.current = true;
    setAutoSaveState('pending');

    const timer = window.setTimeout(async () => {
      lastSavedFingerprintRef.current = measurementsFingerprint;
      hasPendingAutoSaveRef.current = false;
      try {
        await latestCustomerSyncRef.current({ silent: true });
      } catch {
        setAutoSaveState('idle');
      }
    }, 800);

    return () => {
      window.clearTimeout(timer);
    };
  }, [measurementsFingerprint, order.customer.customerId]);

  useEffect(() => {
    return () => {
      if (hasPendingAutoSaveRef.current) {
        hasPendingAutoSaveRef.current = false;
        void latestCustomerSyncRef.current({ silent: true });
      }
    };
  }, []);

  const handleOrderScopedRefChange = (key: string, label: string, val: string) => {
    if (val !== '' && !/^[A-Za-z0-9./\s-]*$/.test(val)) return;
    setRefValues((prev) => ({ ...prev, [key]: val }));
    upsertOrderCustomMeasurement(key, label, val);
  };

  const handleRefChange = (key: string, val: string) => {
    if (val !== '' && !/^[A-Za-z0-9./\s-]*$/.test(val)) return;
    setRefValues((prev) => ({ ...prev, [key]: val }));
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

    plan.bodyMeasurements.forEach((m) => {
      const valIn = MASTER_BASELINE_INCHES[m.orderField];
      if (typeof valIn === 'number') {
        const converted = conv(valIn);
        updateMeasurementField(m.orderField, converted);
        nextRefs[m.key] = String(converted);
      }
    });

    plan.garmentHeightFields.forEach((hf) => {
      const baseIn = hf.isFullHeight
        ? 54
        : hf.fallbackRefKey && typeof REF_BASELINE_INCHES[hf.fallbackRefKey] === 'number'
          ? Number(REF_BASELINE_INCHES[hf.fallbackRefKey])
          : 36;
      const converted = String(conv(baseIn));
      nextRefs[hf.key] = converted;
      upsertOrderCustomMeasurement(hf.key, hf.label, converted);
    });

    if (plan.includeSleeves) {
      plan.sleeveMeasurements.forEach((ref) => {
        const valIn = REF_BASELINE_INCHES[ref.key];
        if (typeof valIn === 'string' && valIn !== '') {
          let formattedVal = valIn;
          if (isCm && valIn.includes('/')) {
            const [n, d] = valIn.split('/', 2);
            const nNum = parseFloat(n);
            const dNum = parseFloat(d);
            formattedVal =
              Number.isFinite(nNum) && Number.isFinite(dNum)
                ? `${conv(nNum)}/${conv(dNum)}`
                : valIn;
          }
          nextRefs[ref.key] = formattedVal;
          upsertOrderCustomMeasurement(ref.key, `${ref.code} - ${ref.label}`, formattedVal);
        }
      });
    }

    setRefValues(nextRefs);
    if (order.customer.customerId) {
      void syncCustomerMeasurements(order.customer.customerId, nextRefs, unit, order.id).then((res) => {
        if (res.ok && res.customer) {
          setBaselineProfile({ ...(res.customer.longDressMeasurements || {}) });
          setAutoSaveState('saved');
        }
      });
    }

    setShowApplyConfirm(false);
    showToast('Applied standard baseline & synced to Customer DB!', 'success');
  };

  const buildPrintPayload = () => {
    const base = extractMeasurementPrintInput({ customer: linkedCustomer, order });
    const mergedValues: Record<string, string> = {
      ...refValues,
      ...(base.values || {}),
    };
    plan.bodyMeasurements.forEach((m) => {
      const v = order.measurements[m.orderField];
      if (v !== undefined && v !== '') {
        mergedValues[m.key] = String(v);
      }
    });
    return {
      ...base,
      cuttingOrderType: order.cuttingOrderType,
      garmentQuantities: order.garmentQuantities,
      unit,
      values: mergedValues,
    };
  };

  const totalGarmentPieces = plan.selectedGarmentsSummary.reduce((sum, g) => sum + g.quantity, 0);
  const {
    totalRequired: totalExpectedInputs,
    filledCount: filledTotalCount,
    missingLabels: missingMeasurementLabels,
  } = getMissingRequiredMeasurements(order, { longDressMeasurements: refValues });
  const missingTotalCount = missingMeasurementLabels.length;
  const effectiveCustomFieldsForRecon = [
    ...(order.measurements.customFields || []),
    ...Object.entries(refValues)
      .filter(([, v]) => String(v || '').trim() !== '')
      .map(([k, v]) => ({ id: k, code: k, label: k, value: '' as const, note: String(v).trim() })),
  ];
  const profileReconciliation = reconcileCustomerMeasurements(
    plan,
    baselineProfile,
    {
      ...order.measurements,
      customFields: effectiveCustomFieldsForRecon,
    }
  );

  const renderFieldStatusPill = (status: MeasurementFieldStatus, savedVal?: string) => {
    if (status === 'SAVED') {
      return (
        <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-300 text-emerald-800 text-[9.5px] font-black uppercase">
          Saved
        </span>
      );
    }
    if (status === 'NEW') {
      return (
        <span className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-300 text-sky-800 text-[9.5px] font-black uppercase">
          New
        </span>
      );
    }
    if (status === 'UPDATED') {
      return (
        <span
          className="px-1.5 py-0.5 rounded bg-orange-50 border border-orange-300 text-orange-900 text-[9.5px] font-black uppercase"
          title={savedVal ? `Previous saved value: ${savedVal} ${unitSymbol}` : 'Updated value'}
        >
          Updated{savedVal ? ` · was ${savedVal}` : ''}
        </span>
      );
    }
    return (
      <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[9.5px] font-black uppercase">
        Missing
      </span>
    );
  };

  return (
    <div className="w-full flex flex-col gap-3.5 py-1">
      {/* Top Control Bar */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-xs p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#1A1710]/10 flex items-center justify-center text-[#1A1710]">
            <Ruler className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-[10px] text-[#4A3E2D] uppercase font-bold tracking-wider block leading-none">
              Final Master Measurement Specification (1–11 · T1–T7 · S1–S5)
            </span>
            <div className="flex items-center gap-2 flex-wrap mt-0.5">
              <h2 className="text-base sm:text-lg font-black text-[#1A1710] leading-tight">
                {order.customer.customerName || 'Customer'}
              </h2>
              <span className="text-[11px] bg-[#F5EBD0] text-[#111111] px-2 py-0.5 rounded font-mono font-bold">
                #{order.customer.customerId || order.id}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex p-0.5 bg-[#F5EBD0] border border-[#EFE8D8] rounded-lg">
            <button
              type="button"
              onClick={() => setMeasurementUnit('in')}
              className={`px-2.5 py-1 rounded-md font-bold text-xs transition-all cursor-pointer ${
                unit === 'in'
                  ? 'bg-[#1A1710] text-white shadow-xs'
                  : 'text-[#4A3E2D] hover:text-[#111111]'
              }`}
            >
              Inches (")
            </button>
            <button
              type="button"
              onClick={() => setMeasurementUnit('cm')}
              className={`px-2.5 py-1 rounded-md font-bold text-xs transition-all cursor-pointer ${
                unit === 'cm'
                  ? 'bg-[#1A1710] text-white shadow-xs'
                  : 'text-[#4A3E2D] hover:text-[#111111]'
              }`}
            >
              Centimeters (cm)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsPrintPreviewOpen(true)}
            className="h-8 px-3 rounded-lg bg-[#FFFDF7] hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            title="Preview A4 Measurement Chart Printout"
          >
            <Eye className="w-3.5 h-3.5 text-[#1A1710]" />
            <span>Preview A4 Chart</span>
          </button>

          <button
            type="button"
            onClick={() => {
              lastSavedFingerprintRef.current = measurementsFingerprint;
              hasPendingAutoSaveRef.current = false;
              void syncMeasurementsToCustomerDb({ silent: false });
            }}
            disabled={autoSaveState === 'saving'}
            className="h-8 px-3 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer disabled:opacity-60"
            title="Syncs measurements directly to the Customer Database"
          >
            {autoSaveState === 'saved' ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {autoSaveState === 'saving'
                ? 'Syncing Customer DB...'
                : autoSaveState === 'saved'
                  ? 'Synced to Customer DB'
                  : 'Sync to Customer DB'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowApplyConfirm(true)}
            className="h-8 px-3 rounded-lg bg-[#1A1710] hover:bg-[#111111] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#99F2E8]" />
            <span>Apply Baseline</span>
          </button>

          <button
            type="button"
            onClick={() => setShowClearConfirm(true)}
            className="h-8 px-2.5 rounded-lg bg-[#F5EBD0] hover:bg-red-50 text-[#111111] hover:text-red-700 text-xs font-bold flex items-center gap-1 border border-[#EFE8D8] hover:border-red-300 transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* SIDE-BY-SIDE DIAGRAM + MEASUREMENT INPUTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Approved Garment-Filtered Measurement Diagram */}
        <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-2">
          <LongDressIllustration
            activeNum={null}
            activeCode={activeCode}
            showNeckHeightGuide={plan.showNeckHeightGuide}
          />
          {plan.missingDedicatedDiagramNote && (
            <p className="text-[11px] text-[#4A3E2D] bg-[#FAF4EB] border border-[#EFE8D8] rounded-[8px] px-3 py-2">
              {plan.missingDedicatedDiagramNote}
            </p>
          )}
        </div>

        {/* Right: Dynamic Garment-Filtered Measurement Input Sections */}
        <div className="lg:col-span-7 flex flex-col gap-3.5">
          {/* Selected Garments & Completion Strip */}
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] px-3.5 py-2.5 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#1A1710] mr-1">
                  Order Garments ({totalGarmentPieces} pcs):
                </span>
                {plan.selectedGarmentsSummary.length > 0 ? (
                  plan.selectedGarmentsSummary.map((g) => (
                    <span
                      key={g.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FAF4EB] border border-[#EFE8D8] text-[11px] font-bold text-[#111111]"
                    >
                      <span>{g.label}</span>
                      <span className="text-[#8F702E]">×{g.quantity}</span>
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-[#4A3E2D]">
                    {order.cuttingOrderType || 'Standard'} base template
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded border ${
                  missingTotalCount === 0
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                {filledTotalCount}/{totalExpectedInputs} filled
                {missingTotalCount > 0 ? ` · ${missingTotalCount} missing` : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F5EBD0] text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-extrabold text-[#1A1710] uppercase tracking-wider">Profile:</span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                  {profileReconciliation.savedCount} Saved
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-bold">
                  {profileReconciliation.missingCount} Missing
                </span>
                {profileReconciliation.newCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 font-bold">
                    {profileReconciliation.newCount} New
                  </span>
                )}
                {profileReconciliation.updatedCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-orange-50 border border-orange-200 text-orange-900 font-bold">
                    {profileReconciliation.updatedCount} Updated
                  </span>
                )}
              </div>
              {profileReconciliation.savedCount > 0 && missingTotalCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowMissingOnly((prev) => !prev)}
                  className={`px-2.5 py-0.5 rounded border text-[11px] font-bold transition-colors cursor-pointer ${
                    showMissingOnly
                      ? 'bg-[#B89545] border-[#B89545] text-white'
                      : 'bg-[#FAF4EB] border-[#EFE8D8] text-[#1A1710] hover:border-[#B89545]'
                  }`}
                >
                  {showMissingOnly ? 'Show All Fields' : `Show Missing Only (${missingTotalCount})`}
                </button>
              )}
            </div>

            {missingTotalCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-amber-200/80 text-[11px]">
                <span className="font-extrabold text-amber-900 uppercase tracking-wider">Missing:</span>
                {missingMeasurementLabels.map((lbl) => (
                  <span
                    key={lbl}
                    className="px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-950 font-bold"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            )}
          </div>

          {plan.needsTemplateConfigLabels.length > 0 && (
            <div className="bg-amber-50 border border-amber-400 rounded-[10px] px-3.5 py-2.5 text-xs text-amber-950">
              <strong>Template Configuration Flagged:</strong>{' '}
              {plan.needsTemplateConfigLabels.join(', ')} — marked for custom measurement template setup; using fallback section fields for now.
            </div>
          )}

          {plan.hasCustomGarments && (
            <div className="bg-[#FAF4EB] border border-[#D6B66B] rounded-[10px] px-3.5 py-2.5 text-xs text-[#111111]">
              <strong>Custom Garment Type Selected:</strong> {plan.customGarmentLabels.join(', ')} — saved per-order; confirm garment-specific height/length before saving.
            </div>
          )}

          {/* SECTION 1: DYNAMIC BODY MEASUREMENTS */}
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-xs p-4 sm:p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2.5">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-[8px] bg-[#1A1710] text-white flex items-center justify-center font-black text-xs">
                  {plan.bodyMeasurements.length}
                </span>
                <h3 className="text-base font-black text-[#1A1710]">
                  1. {plan.mode === 'BLOUSE'
                    ? 'Blouse Measurements'
                    : plan.mode === 'BOTTOM_ONLY'
                      ? 'Bottom Wear Measurements'
                      : 'Top Wear & Body Measurements'}
                </h3>
              </div>
              <span className="text-xs text-[#4A3E2D] font-bold uppercase tracking-wider">
                {unit === 'in' ? 'Inches (")' : 'Centimeters (cm)'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
              {plan.bodyMeasurements.map((m) => {
                const ordVal = order.measurements[m.orderField];
                const fallbackVal = resolveSavedMeasurementValue(refValues, m.key, m.legacyKeys);
                const displayVal = ordVal !== '' && ordVal !== undefined ? ordVal : fallbackVal;
                const isMissing = displayVal === '' || displayVal === undefined;
                const fieldState = profileReconciliation.byKey[m.key];
                if (showMissingOnly && !isMissing) return null;

                return (
                  <div
                    key={m.key}
                    className={`flex flex-col gap-1 w-full bg-[#FFFDF7] p-3 rounded-[10px] border transition-colors ${
                      isMissing
                        ? 'border-amber-300 hover:border-amber-500'
                        : 'border-[#EFE8D8] hover:border-[#1A1710]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <label className="text-xs font-bold text-[#1A1710] inline-flex items-center gap-1.5">
                        <span>{m.code}. {m.label} <span className="text-red-600">*</span></span>
                        {fieldState && renderFieldStatusPill(fieldState.status, fieldState.savedValue)}
                      </label>
                      <span
                        className="text-[#4A3E2D] text-[11px] font-medium flex items-center gap-1 truncate max-w-[190px]"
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
                          className="w-full h-9 pl-3 pr-12 bg-white border border-[#EFE8D8] focus:border-[#1A1710] rounded-lg text-sm font-bold text-[#111111] focus:outline-none placeholder:text-[#F5EBD0] transition-all"
                        />
                      ) : NECK_RANGE_MEASUREMENT_KEYS.has(m.key) ? (
                        <input
                          type="text"
                          inputMode="text"
                          placeholder="e.g. 7, 3-7 or 3/7"
                          value={displayVal === '' ? '' : String(displayVal)}
                          onFocus={() => setActiveCode(m.code)}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (!isValidNeckMeasurementInput(raw)) return;
                            updateMeasurementField(m.orderField, raw);
                            handleRefChange(m.key, raw);
                          }}
                          className="w-full h-9 pl-3 pr-12 bg-white border border-[#EFE8D8] focus:border-[#1A1710] rounded-lg text-sm font-bold text-[#111111] focus:outline-none placeholder:text-[#F5EBD0] transition-all"
                        />
                      ) : (
                        <input
                          type="number"
                          step="0.25"
                          placeholder="0.0"
                          value={displayVal === '' ? '' : displayVal}
                          onFocus={() => setActiveCode(m.code)}
                          onWheel={(e) => e.currentTarget.blur()}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const parsed = raw === '' ? '' : parseFloat(raw);
                            updateMeasurementField(m.orderField, parsed);
                            handleRefChange(m.key, raw);
                          }}
                          className="w-full h-9 pl-3 pr-12 bg-white border border-[#EFE8D8] focus:border-[#1A1710] rounded-lg text-sm font-bold text-[#111111] focus:outline-none placeholder:text-[#F5EBD0] transition-all"
                        />
                      )}
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 bg-[#F5EBD0] border border-[#EFE8D8] rounded text-[10px] font-bold text-[#4A3E2D] uppercase pointer-events-none">
                        {unitSymbol}
                      </div>
                    </div>
                    {SLASH_MEASUREMENT_KEYS.has(m.key) && (
                      <p className="text-[10px] font-medium text-[#4A3E2D]">
                        Enter as whole number / fraction (e.g. 4/13)
                      </p>
                    )}
                    {NECK_RANGE_MEASUREMENT_KEYS.has(m.key) && (
                      <p className="text-[10px] font-medium text-[#4A3E2D]">
                        Supports number, hyphen, or slash (e.g. 7, 3-7, 3/7)
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* SECTION 2: GARMENT-SPECIFIC HEIGHT / SKIRT LENGTH & SECTION 3: SLEEVE CATEGORIES */}
          <div className="grid grid-cols-1 gap-3.5">
            {plan.garmentHeightFields.length > 0 && (
              <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-xs p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2">
                  <h3 className="text-sm font-black text-[#1A1710] uppercase">
                    2. Garment-Specific Height ({plan.garmentHeightFields.length})
                  </h3>
                  <span className="text-[11px] font-bold text-[#8F702E]">Independent per top</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {plan.garmentHeightFields.map((hf) => {
                    const orderVal = getOrderCustomValue(hf.key);
                    const val =
                      orderVal !== undefined
                        ? orderVal
                        : refValues[hf.key] !== undefined
                          ? refValues[hf.key]
                          : hf.fallbackRefKey
                            ? refValues[hf.fallbackRefKey] || ''
                            : '';
                    const isMissing = String(val || '').trim() === '';
                    const fieldState = profileReconciliation.byKey[hf.key];
                    if (showMissingOnly && !isMissing) return null;
                    return (
                      <div
                        key={hf.key}
                        className={`p-2.5 rounded-[8px] border flex flex-col gap-1 ${
                          hf.isFullHeight
                            ? 'bg-amber-50/70 border-amber-300'
                            : isMissing
                              ? 'bg-[#FFFDF7] border-amber-300'
                              : 'bg-[#FFFDF7] border-[#EFE8D8]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <label className="text-xs font-bold text-[#1A1710] inline-flex items-center gap-1.5">
                            <span>{hf.label} <span className="text-red-600">*</span></span>
                            {fieldState && renderFieldStatusPill(fieldState.status, fieldState.savedValue)}
                          </label>
                          {hf.isFullHeight && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-[9px] font-black uppercase text-amber-900">
                              FULL HEIGHT
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            type="number"
                            step="0.25"
                            min="0"
                            placeholder="0.0"
                            value={val}
                            onWheel={(e) => e.currentTarget.blur()}
                            onChange={(e) => handleOrderScopedRefChange(hf.key, hf.label, e.target.value)}
                            className="w-full h-8 pl-2.5 pr-10 bg-white border border-[#EFE8D8] focus:border-[#1A1710] rounded-lg text-xs font-bold text-[#111111] focus:outline-none"
                          />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#4A3E2D] uppercase">
                            {unitSymbol}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {plan.skirtLengthFields.length > 0 && (
              <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-xs p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2">
                  <h3 className="text-sm font-black text-[#1A1710] uppercase">
                    Skirt Length — Customer Specified ({plan.skirtLengthFields.length})
                  </h3>
                  <span className="text-[11px] font-bold text-[#4A3E2D]">Not hardcoded</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {plan.skirtLengthFields.map((sf) => {
                    const val = getOrderCustomValue(sf.key) ?? refValues[sf.key] ?? '';
                    const isMissing = String(val || '').trim() === '';
                    const fieldState = profileReconciliation.byKey[sf.key];
                    if (showMissingOnly && !isMissing) return null;
                    return (
                    <div
                      key={sf.key}
                      className={`bg-[#FFFDF7] p-2.5 rounded-[8px] border flex flex-col gap-1 ${
                        isMissing ? 'border-amber-300' : 'border-[#EFE8D8]'
                      }`}
                    >
                      <label className="text-xs font-bold text-[#1A1710] inline-flex items-center gap-1.5">
                        <span>{sf.label} <span className="text-red-600">*</span></span>
                        {fieldState && renderFieldStatusPill(fieldState.status, fieldState.savedValue)}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          placeholder="Enter customer length"
                          value={val}
                          onWheel={(e) => e.currentTarget.blur()}
                          onChange={(e) => handleOrderScopedRefChange(sf.key, sf.label, e.target.value)}
                          className="w-full h-8 pl-2.5 pr-10 bg-white border border-[#EFE8D8] focus:border-[#1A1710] rounded-lg text-xs font-bold text-[#111111] focus:outline-none"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#4A3E2D] uppercase">
                          {unitSymbol}
                        </span>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sleeve Categories SL1–SL5 (Blouse & Top Wear only) */}
            <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-xs p-4 sm:p-5 flex flex-col gap-3">
              {plan.includeSleeves && (
                <>
                  <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2">
                    <h3 className="text-sm font-black text-[#1A1710] uppercase">
                      Sleeve Categories Reference (SL1–SL5)
                    </h3>
                    <span className="text-[11px] font-bold text-[#4A3E2D]">Sleeve + Arm Hole Measurement</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {plan.sleeveMeasurements.map((s) => {
                      const sleeveVal =
                        getOrderCustomValue(s.key) ??
                        resolveSavedMeasurementValue(refValues, s.key, s.legacyKeys) ??
                        '';
                      const isMissing = String(sleeveVal || '').trim() === '';
                      const fieldState = profileReconciliation.byKey[s.key];
                      if (showMissingOnly && !isMissing) return null;
                      return (
                      <div
                        key={s.code}
                        className={`bg-[#FFFDF7] p-2.5 rounded-[8px] border flex flex-col gap-1 ${
                          isMissing ? 'border-amber-300' : 'border-[#EFE8D8]'
                        }`}
                      >
                        <label className="text-xs font-bold text-[#1A1710] inline-flex items-center gap-1.5">
                          <span>{s.code} — {s.label} <span className="text-red-600">*</span></span>
                          {fieldState && renderFieldStatusPill(fieldState.status, fieldState.savedValue)}
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            inputMode="text"
                            placeholder="e.g. 5/13"
                            value={sleeveVal}
                            onFocus={() => setActiveCode(s.code)}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (!isValidSlashMeasurementInput(raw)) return;
                              handleOrderScopedRefChange(s.key, `${s.code} - ${s.label}`, raw);
                            }}
                            className="w-full h-8 pl-2.5 pr-10 bg-white border border-[#EFE8D8] focus:border-[#1A1710] rounded-lg text-xs font-bold text-[#111111] focus:outline-none"
                          />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#4A3E2D] uppercase">
                            {unitSymbol}
                          </span>
                        </div>
                        <p className="text-[10px] font-medium text-[#4A3E2D]">
                          Enter as whole number / fraction (e.g. 4/13)
                        </p>
                      </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Workshop Notes */}
              <div className="flex flex-col gap-1 pt-2 border-t border-[#EFE8D8] mt-auto">
                <label className="text-xs font-bold text-[#1A1710]">
                  Special Instructions &amp; Fitting Notes (Optional):
                </label>
                <textarea
                  rows={2}
                  value={order.measurements.notes}
                  onChange={(e) => updateMeasurementField('notes', e.target.value)}
                  placeholder="e.g. Keep 2 inches inner margin, preferred sleeve style..."
                  className="w-full p-2 bg-[#FFFDF7] border border-[#EFE8D8] focus:border-[#1A1710] rounded-lg text-xs font-medium text-[#111111] focus:outline-none resize-none"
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
          <div className="bg-white rounded-[10px] max-w-sm w-full p-5 shadow-xl border border-[#EFE8D8] flex flex-col gap-3">
            <h3 className="text-base font-bold text-[#1A1710]">Apply Master Baseline?</h3>
            <p className="text-xs text-[#4A3E2D]">
              This will fill the 11 main body measurement fields with standard baseline values in{' '}
              <strong>{unit === 'in' ? 'Inches' : 'Centimeters'}</strong>.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowApplyConfirm(false)}
                className="h-8 px-3 rounded-lg border border-[#EFE8D8] text-[#111111] font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeApplyTemplate}
                className="h-8 px-4 rounded-lg bg-[#1A1710] text-white font-bold text-xs cursor-pointer"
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
          <div className="bg-white rounded-[10px] max-w-sm w-full p-5 shadow-xl border border-[#EFE8D8] flex flex-col gap-3">
            <h3 className="text-base font-bold text-red-700">Clear All Measurements?</h3>
            <p className="text-xs text-[#4A3E2D]">
              This will reset all master measurement fields to blank.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="h-8 px-3 rounded-lg border border-[#EFE8D8] text-[#111111] font-bold text-xs cursor-pointer"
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
