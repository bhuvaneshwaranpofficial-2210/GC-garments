import type { CustomerRecord, Order } from '../types/order';
import {
  buildDynamicMeasurementPlan,
  type DynamicMeasurementPlan,
} from '../data/dynamicMeasurementEngine';
import { resolveSavedMeasurementValue } from '../data/longDressMeasurements';

export type MeasurementFieldStatus = 'SAVED' | 'MISSING' | 'NEW' | 'UPDATED';

export interface MeasurementHistoryEntry {
  fieldKey: string;
  label: string;
  previousValue: string;
  newValue: string;
  unit: 'in' | 'cm';
  updatedBy: string;
  updatedAt: string;
  orderId?: string;
}

export interface MeasurementFieldState {
  key: string;
  code: string;
  label: string;
  section: 'BODY' | 'GARMENT_HEIGHT' | 'SKIRT_LENGTH' | 'SLEEVE';
  savedValue: string;
  currentValue: string;
  status: MeasurementFieldStatus;
}

export interface CustomerMeasurementReconciliation {
  fields: MeasurementFieldState[];
  byKey: Record<string, MeasurementFieldState>;
  savedCount: number;
  missingCount: number;
  newCount: number;
  updatedCount: number;
  totalRequired: number;
  missingFields: MeasurementFieldState[];
  updatedFields: MeasurementFieldState[];
  newFields: MeasurementFieldState[];
}

function cleanVal(v: unknown): string {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number' && Number.isNaN(v)) return '';
  return String(v).trim();
}

function normalizeComparable(v: string): string {
  const s = v.trim();
  if (!s) return '';
  if (s.includes('/')) {
    return s
      .split('/')
      .map((part) => {
        const n = Number(part.trim());
        return Number.isFinite(n) && part.trim() !== '' ? String(n) : part.trim();
      })
      .join('/');
  }
  const n = Number(s);
  return Number.isFinite(n) ? String(n) : s;
}

export function classifyMeasurementStatus(
  savedValue: string,
  currentValue: string
): MeasurementFieldStatus {
  const saved = cleanVal(savedValue);
  const current = cleanVal(currentValue);

  if (!saved && !current) return 'MISSING';
  if (!saved && current) return 'NEW';
  if (saved && !current) return 'MISSING';
  if (normalizeComparable(saved) !== normalizeComparable(current)) return 'UPDATED';
  return 'SAVED';
}

/**
 * Reconciles the garments selected in the current order against the customer's
 * permanent measurement profile:
 *   Required Measurements - Existing Customer Measurements = Missing Measurements
 *
 * Classifies every required field as SAVED, MISSING, NEW, or UPDATED.
 */
export function reconcileCustomerMeasurements(
  plan: DynamicMeasurementPlan,
  savedProfile: Record<string, string> | null | undefined,
  orderMeasurements: Order['measurements'] | null | undefined
): CustomerMeasurementReconciliation {
  const profile = savedProfile || {};
  const customFields = Array.isArray(orderMeasurements?.customFields)
    ? orderMeasurements!.customFields
    : [];

  const getOrderCustom = (key: string): string => {
    const truncated = key.slice(0, 24);
    const cf = customFields.find(
      (f) => f.id === key || f.code === key || (truncated.length >= 20 && f.code === truncated)
    );
    if (!cf) return '';
    if (cf.note !== undefined && cleanVal(cf.note) !== '') return cleanVal(cf.note);
    if (cf.value !== undefined && cleanVal(cf.value) !== '') return cleanVal(cf.value);
    return '';
  };

  const fields: MeasurementFieldState[] = [];
  const byKey: Record<string, MeasurementFieldState> = {};

  const pushField = (entry: MeasurementFieldState) => {
    if (byKey[entry.key]) return; // Prevent duplicate field requests across multiple garments
    fields.push(entry);
    byKey[entry.key] = entry;
  };

  // 1. Body measurements required by active garment plan
  for (const m of plan.bodyMeasurements) {
    const savedValue = cleanVal(resolveSavedMeasurementValue(profile, m.key, m.legacyKeys));
    const ordRaw = cleanVal(orderMeasurements?.[m.orderField]);
    const currentValue = ordRaw || savedValue;
    pushField({
      key: m.key,
      code: m.code,
      label: m.label,
      section: 'BODY',
      savedValue,
      currentValue,
      status: classifyMeasurementStatus(savedValue, currentValue),
    });
  }

  // 2. Garment-specific heights (independent per top garment)
  for (const hf of plan.garmentHeightFields) {
    const savedValue = cleanVal(
      (profile[hf.key] && cleanVal(profile[hf.key]) !== '' ? profile[hf.key] : '') ||
        (hf.fallbackRefKey ? profile[hf.fallbackRefKey] : '')
    );
    const ordRaw = getOrderCustom(hf.key);
    const currentValue = ordRaw || savedValue;
    pushField({
      key: hf.key,
      code: hf.isFullHeight ? 'FH' : 'HT',
      label: hf.label,
      section: 'GARMENT_HEIGHT',
      savedValue,
      currentValue,
      status: classifyMeasurementStatus(savedValue, currentValue),
    });
  }

  // 3. Skirt lengths (independent per skirt type)
  for (const sf of plan.skirtLengthFields) {
    const savedValue = cleanVal(profile[sf.key]);
    const ordRaw = getOrderCustom(sf.key);
    const currentValue = ordRaw || savedValue;
    pushField({
      key: sf.key,
      code: 'SK',
      label: sf.label,
      section: 'SKIRT_LENGTH',
      savedValue,
      currentValue,
      status: classifyMeasurementStatus(savedValue, currentValue),
    });
  }

  // 4. Sleeves (if applicable to selected garment plan)
  if (plan.includeSleeves) {
    for (const sl of plan.sleeveMeasurements) {
      const savedValue = cleanVal(resolveSavedMeasurementValue(profile, sl.key, sl.legacyKeys));
      const ordRaw = getOrderCustom(sl.key) || getOrderCustom(sl.code);
      const currentValue = ordRaw || savedValue;
      pushField({
        key: sl.key,
        code: sl.code,
        label: sl.label,
        section: 'SLEEVE',
        savedValue,
        currentValue,
        status: classifyMeasurementStatus(savedValue, currentValue),
      });
    }
  }

  const missingFields = fields.filter((f) => f.status === 'MISSING');
  const updatedFields = fields.filter((f) => f.status === 'UPDATED');
  const newFields = fields.filter((f) => f.status === 'NEW');
  const savedCount = fields.filter((f) => f.status === 'SAVED').length;

  return {
    fields,
    byKey,
    savedCount,
    missingCount: missingFields.length,
    newCount: newFields.length,
    updatedCount: updatedFields.length,
    totalRequired: fields.length,
    missingFields,
    updatedFields,
    newFields,
  };
}

/**
 * Merges newly entered / updated order measurements into a customer's permanent measurement profile
 * while recording an immutable audit trail of every changed value (never silently overwriting).
 */
export function mergeMeasurementsIntoCustomerProfile(opts: {
  existingProfile: Record<string, string> | null | undefined;
  existingHistory?: MeasurementHistoryEntry[];
  incomingPatch: Record<string, string>;
  labelMap?: Record<string, string>;
  unit: 'in' | 'cm';
  actor: string;
  orderId?: string;
  timestamp?: string;
}): {
  mergedProfile: Record<string, string>;
  newHistoryEntries: MeasurementHistoryEntry[];
  fullHistory: MeasurementHistoryEntry[];
  addedKeys: string[];
  updatedKeys: string[];
} {
  const prev = { ...(opts.existingProfile || {}) };
  const mergedProfile: Record<string, string> = { ...prev };
  const now = opts.timestamp || new Date().toISOString();
  const newHistoryEntries: MeasurementHistoryEntry[] = [];
  const addedKeys: string[] = [];
  const updatedKeys: string[] = [];

  for (const [key, rawNew] of Object.entries(opts.incomingPatch || {})) {
    const newVal = cleanVal(rawNew);
    if (!newVal) continue;
    const prevVal = cleanVal(prev[key]);
    const label = opts.labelMap?.[key] || key;

    if (!prevVal) {
      mergedProfile[key] = newVal;
      addedKeys.push(key);
      newHistoryEntries.push({
        fieldKey: key,
        label,
        previousValue: '',
        newValue: newVal,
        unit: opts.unit,
        updatedBy: opts.actor || 'STAFF',
        updatedAt: now,
        orderId: opts.orderId,
      });
    } else if (normalizeComparable(prevVal) !== normalizeComparable(newVal)) {
      mergedProfile[key] = newVal;
      updatedKeys.push(key);
      newHistoryEntries.push({
        fieldKey: key,
        label,
        previousValue: prevVal,
        newValue: newVal,
        unit: opts.unit,
        updatedBy: opts.actor || 'STAFF',
        updatedAt: now,
        orderId: opts.orderId,
      });
    }
  }

  const prevHistory = Array.isArray(opts.existingHistory) ? opts.existingHistory : [];
  const fullHistory = [...prevHistory, ...newHistoryEntries].slice(-200);

  return {
    mergedProfile,
    newHistoryEntries,
    fullHistory,
    addedKeys,
    updatedKeys,
  };
}

/**
 * Convenience helper: creates an immutable order-specific measurement snapshot
 * without mutating the customer's permanent profile or any older order.
 */
export function buildOrderMeasurementSnapshot(
  order: Pick<Order, 'cuttingOrderType' | 'garmentQuantities' | 'measurements'>,
  customer?: Pick<CustomerRecord, 'longDressMeasurements'> | null
): {
  plan: DynamicMeasurementPlan;
  reconciliation: CustomerMeasurementReconciliation;
} {
  const plan = buildDynamicMeasurementPlan(order.cuttingOrderType, order.garmentQuantities);
  const reconciliation = reconcileCustomerMeasurements(
    plan,
    customer?.longDressMeasurements,
    order.measurements
  );
  return { plan, reconciliation };
}
