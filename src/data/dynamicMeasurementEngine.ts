import type { CustomerRecord, CuttingOrderType, GarmentQuantityItem, Order } from '../types/order';
import {
  MAIN_BODY_MEASUREMENTS,
  SLEEVE_CATEGORY_REFERENCES,
  MasterMeasurementDef,
  ReferenceMeasurementDef,
  resolveSavedMeasurementValue,
} from './longDressMeasurements';
import { inferGarmentSection, PREDEFINED_BOTTOM_SKIRTS } from './orderIntakeGarments';

export const BLOUSE_MEASUREMENT_IDS = [1, 2, 3, 4, 8, 9, 10, 20, 22, 23] as const;
export const HALF_SAREE_EXTRA_MEASUREMENT_IDS = [6, 19] as const;
// Kurthi / Top Wear excludes 04 (Upper Hip) and only includes 18 (Full Height) for Frock, Anarkali & Nighty
export const TOP_WEAR_MEASUREMENT_IDS = [1, 2, 3, 5, 6, 7, 19, 20, 22, 23] as const;
export const FULL_HEIGHT_MEASUREMENT_ID = 18 as const;
export const BOTTOM_WEAR_MEASUREMENT_IDS = [6, 7, 19] as const;

export function isFullHeightTopGarment(item: GarmentQuantityItem): boolean {
  const lower = String(item?.label || item?.category || '').trim().toLowerCase();
  return Boolean(
    item?.requiresFullHeight ||
      lower.includes('frock') ||
      lower.includes('anarkali') ||
      lower.includes('nighty')
  );
}

function isHalfSareeGarment(item: GarmentQuantityItem): boolean {
  const id = String(item?.id || '').trim().toLowerCase();
  const label = String(item?.label || item?.category || '').trim().toLowerCase();
  return (
    id === 'saree_half_saree' ||
    label.includes('half saree') ||
    label.includes('half-saree') ||
    label.includes('off saree') ||
    label.includes('off-saree')
  );
}

export type DynamicMeasurementMode =
  | 'BLOUSE'
  | 'TOP_ONLY'
  | 'BOTTOM_ONLY'
  | 'TOP_AND_BOTTOM'
  | 'UNSELECTED';

export interface GarmentHeightFieldDef {
  key: string;
  garmentId: string;
  garmentLabel: string;
  label: string;
  isFullHeight: boolean;
  fallbackRefKey?: string;
  isCustomTemplate: boolean;
}

export interface SkirtLengthFieldDef {
  key: string;
  garmentId: string;
  skirtLabel: string;
  label: string;
}

export interface MeasurementReferenceImageDef {
  id: string;
  src: string;
  alt: string;
  appliesTo: 'ALL' | 'BLOUSE';
}

export interface SelectedGarmentSummaryItem {
  id: string;
  label: string;
  quantity: number;
  section?: string;
  subGroup?: string;
}

export interface DynamicMeasurementPlan {
  mode: DynamicMeasurementMode;
  bodyMeasurements: MasterMeasurementDef[];
  includeSleeves: boolean;
  sleeveMeasurements: ReferenceMeasurementDef[];
  garmentHeightFields: GarmentHeightFieldDef[];
  skirtLengthFields: SkirtLengthFieldDef[];
  hasCustomGarments: boolean;
  customGarmentLabels: string[];
  needsTemplateConfigLabels: string[];
  selectedGarmentsSummary: SelectedGarmentSummaryItem[];
  showNeckHeightGuide: boolean;
  referenceImages: MeasurementReferenceImageDef[];
  missingDedicatedDiagramNote: string | null;
}

const SKIRT_LABELS = new Set(PREDEFINED_BOTTOM_SKIRTS.map((s) => s.label.toLowerCase()));

const TOP_LABEL_TO_REF_KEY: Record<string, string> = {
  'gagra top': 'T1',
  'skirt top': 'T2',
  'jean top': 'T3',
  kurti: 'T4',
  kurthi: 'T4',
  'short top': 'T5',
  'long top': 'T6',
  anarkali: 'T7',
  frock: 'T7',
  nighty: 'bodyHeight',
};

function filterMeasurementsByIds(ids: readonly number[]): MasterMeasurementDef[] {
  const idSet = new Set<number>(ids);
  return MAIN_BODY_MEASUREMENTS.filter((m) => idSet.has(m.num));
}

export function buildDynamicMeasurementPlan(
  cuttingOrderType: CuttingOrderType | null | undefined,
  garmentQuantities: GarmentQuantityItem[] = []
): DynamicMeasurementPlan {
  const active = (Array.isArray(garmentQuantities) ? garmentQuantities : []).filter(
    (g) => Math.floor(Number(g?.quantity) || 0) > 0
  );

  const customGarmentLabels = active.filter((g) => Boolean(g.isCustom)).map((g) => g.label);
  const hasCustomGarments = customGarmentLabels.length > 0;
  const needsTemplateConfigLabels = active
    .filter((g) => g.measurementTemplate === 'NEEDS_CONFIG')
    .map((g) => g.label);
  const selectedGarmentsSummary: SelectedGarmentSummaryItem[] = active.map((g) => ({
    id: g.id,
    label: g.label,
    quantity: Math.max(1, Math.floor(Number(g.quantity) || 0)),
    section: g.section,
    subGroup: g.subGroup,
  }));

  if (cuttingOrderType === 'BLOUSE') {
    const hasHalfSaree = active.some(isHalfSareeGarment);
    const blouseBodyIds: readonly number[] = hasHalfSaree
      ? [...BLOUSE_MEASUREMENT_IDS, ...HALF_SAREE_EXTRA_MEASUREMENT_IDS]
      : BLOUSE_MEASUREMENT_IDS;
    return {
      mode: 'BLOUSE',
      bodyMeasurements: filterMeasurementsByIds(blouseBodyIds),
      includeSleeves: true,
      sleeveMeasurements: [...SLEEVE_CATEGORY_REFERENCES],
      garmentHeightFields: [],
      skirtLengthFields: [],
      hasCustomGarments,
      customGarmentLabels,
      needsTemplateConfigLabels,
      selectedGarmentsSummary,
      showNeckHeightGuide: true,
      referenceImages: [
        {
          id: 'main-body-diagram',
          src: '/images/measurement-reference-diagram.png?v=16',
          alt: 'Blouse & Upper Body Measurement Reference Diagram',
          appliesTo: 'ALL',
        },
        {
          id: 'neck-height-guide',
          src: '/images/neck-height-guide.png?v=6',
          alt: 'Front Neck Height (22) and Back Neck Height (23) Guide',
          appliesTo: 'BLOUSE',
        },
      ],
      missingDedicatedDiagramNote: null,
    };
  }

  const selectedTops = active.filter((g) => inferGarmentSection(g) === 'TOP_WEAR');
  const selectedBottoms = active.filter((g) => inferGarmentSection(g) === 'BOTTOM_WEAR');

  let mode: DynamicMeasurementMode = 'UNSELECTED';
  if (selectedTops.length > 0 && selectedBottoms.length > 0) {
    mode = 'TOP_AND_BOTTOM';
  } else if (selectedTops.length > 0) {
    mode = 'TOP_ONLY';
  } else if (selectedBottoms.length > 0) {
    mode = 'BOTTOM_ONLY';
  } else if (cuttingOrderType === 'KURTHI') {
    mode = 'TOP_ONLY';
  }

  const garmentHeightFields: GarmentHeightFieldDef[] = selectedTops.map((top) => {
    const lower = top.label.trim().toLowerCase();
    const isFullHeight = Boolean(top.requiresFullHeight || lower === 'nighty');
    return {
      key: `garment_height:${top.id}`,
      garmentId: top.id,
      garmentLabel: top.label,
      label: isFullHeight ? `${top.label} — Full Height` : `${top.label} Height`,
      isFullHeight,
      fallbackRefKey: TOP_LABEL_TO_REF_KEY[lower],
      isCustomTemplate: Boolean(top.isCustom),
    };
  });

  const skirtLengthFields: SkirtLengthFieldDef[] = selectedBottoms
    .filter(
      (b) =>
        SKIRT_LABELS.has(b.label.trim().toLowerCase()) ||
        b.subGroup === 'SKIRT' ||
        b.measurementTemplate === 'SKIRT'
    )
    .map((skirt) => {
      const cleanLabel = skirt.label.trim();
      return {
        key: `skirt_length:${skirt.id}`,
        garmentId: skirt.id,
        skirtLabel: cleanLabel,
        label: cleanLabel === '3/4 Length Skirt' ? '3/4 Length Skirt' : `${cleanLabel} Length`,
      };
    });

  const needsFullHeight = selectedTops.some(isFullHeightTopGarment);
  let bodyIds: readonly number[] = needsFullHeight
    ? [...TOP_WEAR_MEASUREMENT_IDS, FULL_HEIGHT_MEASUREMENT_ID]
    : TOP_WEAR_MEASUREMENT_IDS;
  let includeSleeves = true;
  if (mode === 'BOTTOM_ONLY') {
    bodyIds = BOTTOM_WEAR_MEASUREMENT_IDS;
    includeSleeves = false;
  }

  const missingDedicatedDiagramNote =
    mode === 'BOTTOM_ONLY'
      ? 'Dedicated standalone Skirt/Bottom-only diagram asset is not present in public/images/; displaying master reference diagram (Markers 06, 07, 19).'
      : null;

  const showNeckHeightGuide = mode !== 'BOTTOM_ONLY';
  const referenceImages: MeasurementReferenceImageDef[] = [
    {
      id: 'main-body-diagram',
      src: '/images/measurement-reference-diagram.png?v=16',
      alt:
        mode === 'BOTTOM_ONLY'
          ? 'Bottom & Skirt Measurement Reference Diagram (06, 07, 19)'
          : 'Top Wear & Sleeve Measurement Reference Diagram',
      appliesTo: 'ALL',
    },
    ...(showNeckHeightGuide
      ? [
          {
            id: 'neck-height-guide',
            src: '/images/neck-height-guide.png?v=6',
            alt: 'Front Neck Height (22) and Back Neck Height (23) Guide',
            appliesTo: 'ALL' as const,
          },
        ]
      : []),
  ];

  return {
    mode,
    bodyMeasurements: filterMeasurementsByIds(bodyIds),
    includeSleeves,
    sleeveMeasurements: includeSleeves ? [...SLEEVE_CATEGORY_REFERENCES] : [],
    garmentHeightFields,
    skirtLengthFields,
    hasCustomGarments,
    customGarmentLabels,
    needsTemplateConfigLabels,
    selectedGarmentsSummary,
    showNeckHeightGuide,
    referenceImages,
    missingDedicatedDiagramNote,
  };
}

export interface MissingMeasurementSummary {
  missingLabels: string[];
  totalRequired: number;
  filledCount: number;
}

/**
 * Checks whether every active measurement required by the current order's
 * dynamic measurement plan (body, garment heights, skirt lengths, sleeves)
 * has a non-empty value.
 */
export function getMissingRequiredMeasurements(
  order: Pick<Order, 'cuttingOrderType' | 'garmentQuantities' | 'measurements'>,
  linkedCustomer?: Pick<CustomerRecord, 'longDressMeasurements'> | null
): MissingMeasurementSummary {
  const plan = buildDynamicMeasurementPlan(order.cuttingOrderType, order.garmentQuantities);
  const customFields = order.measurements?.customFields || [];
  const refDict = linkedCustomer?.longDressMeasurements;

  const getCustomVal = (key: string): string => {
    const truncated = key.slice(0, 24);
    const cf = customFields.find(
      (f) => f.id === key || f.code === key || (truncated.length >= 20 && f.code === truncated)
    );
    if (!cf) return '';
    if (cf.note !== undefined && String(cf.note).trim() !== '') return String(cf.note).trim();
    if (cf.value !== undefined && String(cf.value).trim() !== '') return String(cf.value).trim();
    return '';
  };

  const isFilled = (v: unknown): boolean => {
    if (v === undefined || v === null) return false;
    if (typeof v === 'number' && Number.isNaN(v)) return false;
    return String(v).trim() !== '';
  };

  const missingLabels: string[] = [];

  for (const m of plan.bodyMeasurements) {
    const ordVal = order.measurements?.[m.orderField];
    const fallbackVal = resolveSavedMeasurementValue(refDict, m.key, m.legacyKeys);
    if (!isFilled(ordVal) && !isFilled(fallbackVal)) {
      missingLabels.push(`${m.code}. ${m.label}`);
    }
  }

  for (const hf of plan.garmentHeightFields) {
    const cfVal = getCustomVal(hf.key);
    const refVal =
      (refDict?.[hf.key] && String(refDict[hf.key]).trim() !== '' ? refDict[hf.key] : '') ||
      (hf.fallbackRefKey ? refDict?.[hf.fallbackRefKey] : '') ||
      '';
    if (!isFilled(cfVal) && !isFilled(refVal)) {
      missingLabels.push(hf.label);
    }
  }

  for (const sf of plan.skirtLengthFields) {
    const cfVal = getCustomVal(sf.key);
    const refVal = refDict?.[sf.key];
    if (!isFilled(cfVal) && !isFilled(refVal)) {
      missingLabels.push(sf.label);
    }
  }

  if (plan.includeSleeves) {
    for (const sl of plan.sleeveMeasurements) {
      const cfVal = getCustomVal(sl.key) || getCustomVal(sl.code);
      const refVal = resolveSavedMeasurementValue(refDict, sl.key, sl.legacyKeys);
      if (!isFilled(cfVal) && !isFilled(refVal)) {
        missingLabels.push(`${sl.code} — ${sl.label}`);
      }
    }
  }

  const totalRequired =
    plan.bodyMeasurements.length +
    plan.garmentHeightFields.length +
    plan.skirtLengthFields.length +
    (plan.includeSleeves ? plan.sleeveMeasurements.length : 0);

  return {
    missingLabels,
    totalRequired,
    filledCount: Math.max(0, totalRequired - missingLabels.length),
  };
}

/**
 * Returns ONLY the measurements relevant to a specific garment card
 * (so Bottom Wear cards never show Top/Blouse measurements and Top Wear
 * cards never show Bottom Height).
 */
export function getGarmentSpecificMeasurementChips(
  order: Pick<Order, 'cuttingOrderType' | 'garmentQuantities' | 'measurements'>,
  garmentCategory: string
): Array<{ label: string; val: string }> {
  const cleanCat = String(garmentCategory || '').trim();
  const normalizedCat = cleanCat.toLowerCase();
  const allItems = Array.isArray(order.garmentQuantities) ? order.garmentQuantities : [];

  const matched: GarmentQuantityItem =
    allItems.find((g) => {
      const lbl = String(g.label || g.category || '').trim().toLowerCase();
      return lbl === normalizedCat || (normalizedCat !== '' && lbl.includes(normalizedCat));
    }) || {
      id: normalizedCat.replace(/[^a-z0-9]+/g, '_') || 'garment',
      category: cleanCat || 'Garment',
      label: cleanCat || 'Garment',
      quantity: 1,
    };

  const section = inferGarmentSection(matched);
  const effectiveType: CuttingOrderType =
    section === 'BLOUSE' || order.cuttingOrderType === 'BLOUSE' ? 'BLOUSE' : 'KURTHI';

  const plan = buildDynamicMeasurementPlan(effectiveType, [matched]);
  const customFields = order.measurements?.customFields || [];

  const getCustomVal = (key: string): string => {
    const cf = customFields.find((f) => f.code === key || f.id === key);
    if (!cf) return '';
    if (cf.note !== undefined && String(cf.note).trim() !== '') return String(cf.note).trim();
    if (cf.value !== undefined && String(cf.value).trim() !== '') return String(cf.value).trim();
    return '';
  };

  const chips: Array<{ label: string; val: string }> = [];

  for (const m of plan.bodyMeasurements) {
    if (section === 'TOP_WEAR' && m.num === 19) continue;
    const raw =
      order.measurements?.[m.orderField] ??
      resolveSavedMeasurementValue(order.measurements as any, m.key, m.legacyKeys);
    if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
      chips.push({ label: m.label, val: String(raw).trim() });
    }
  }

  for (const hf of plan.garmentHeightFields) {
    const val = getCustomVal(hf.key);
    if (val) {
      chips.push({ label: hf.label, val });
    }
  }

  for (const sf of plan.skirtLengthFields) {
    const val = getCustomVal(sf.key);
    if (val) {
      chips.push({ label: sf.label, val });
    }
  }

  return chips;
}
