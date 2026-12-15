import type {
  CustomGarmentMeasurementTemplate,
  GarmentQuantityItem,
  GarmentSection,
  GarmentSubGroup,
} from '../types/order';

export type { CustomGarmentMeasurementTemplate };

export interface PredefinedGarmentOption {
  id: string;
  label: string;
  section: GarmentSection;
  subGroup: GarmentSubGroup;
  requiresFullHeight?: boolean;
  measurementTemplate?: CustomGarmentMeasurementTemplate;
}

export interface CustomGarmentTypeRecord {
  id: string;
  name: string;
  section: GarmentSection;
  subGroup: GarmentSubGroup;
  measurementTemplate?: CustomGarmentMeasurementTemplate;
  createdAt: string;
  createdBy?: string;
}

export const PREDEFINED_BLOUSE_MODELS: readonly PredefinedGarmentOption[] = [
  { id: 'blouse_standard', label: 'Blouse', section: 'BLOUSE', subGroup: 'BLOUSE' },
] as const;

export const PREDEFINED_SAREE_WORKS: readonly PredefinedGarmentOption[] = [
  { id: 'saree_standard', label: 'Blouse & Saree', section: 'BLOUSE', subGroup: 'BLOUSE' },
  { id: 'saree_half_saree', label: 'Half Saree', section: 'BLOUSE', subGroup: 'BLOUSE' },
] as const;

export const PREDEFINED_TOP_WEAR: readonly PredefinedGarmentOption[] = [
  { id: 'top_gagra_top', label: 'Gagra Top', section: 'TOP_WEAR', subGroup: 'TOP' },
  { id: 'top_skirt_top', label: 'Skirt Top', section: 'TOP_WEAR', subGroup: 'TOP' },
  { id: 'top_jean_top', label: 'Jean Top', section: 'TOP_WEAR', subGroup: 'TOP' },
  { id: 'top_short_top', label: 'Short Top', section: 'TOP_WEAR', subGroup: 'TOP' },
  { id: 'top_long_top', label: 'Long Top', section: 'TOP_WEAR', subGroup: 'TOP' },
  { id: 'top_anarkali', label: 'Anarkali', section: 'TOP_WEAR', subGroup: 'TOP' },
  { id: 'top_frock', label: 'Frock', section: 'TOP_WEAR', subGroup: 'TOP' },
  { id: 'top_nighty', label: 'Nighty', section: 'TOP_WEAR', subGroup: 'TOP', requiresFullHeight: true },
  { id: 'top_kurti', label: 'Kurti', section: 'TOP_WEAR', subGroup: 'TOP' },
  { id: 'top_six_piece_cutting', label: 'Six Piece Cutting', section: 'TOP_WEAR', subGroup: 'TOP' },
  { id: 'top_princess_seam_top', label: 'Princess Seam Top', section: 'TOP_WEAR', subGroup: 'TOP' },
] as const;

export const PREDEFINED_BOTTOM_SKIRTS: readonly PredefinedGarmentOption[] = [
  { id: 'bottom_mini_skirt', label: 'Mini Skirt', section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
  { id: 'bottom_knee_length_skirt', label: 'Knee-Length Skirt', section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
  { id: 'bottom_three_quarter_skirt', label: '3/4 Length Skirt', section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
  { id: 'bottom_full_skirt', label: 'Full Skirt', section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
] as const;

export const PREDEFINED_BOTTOM_OTHERS: readonly PredefinedGarmentOption[] = [
  { id: 'bottom_salwar', label: 'Salwar', section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
  { id: 'bottom_pattela', label: 'Pattela', section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
  { id: 'bottom_punjabi', label: 'Punjabi', section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
  { id: 'bottom_parallel_pant', label: 'Parallel Pant', section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
  { id: 'bottom_narrow_pant', label: 'Narrow Pant', section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
  { id: 'bottom_bell_bottoms', label: 'Bell Bottoms', section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
  { id: 'bottom_gathering', label: 'Gathering', section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
  { id: 'bottom_palazzo', label: 'Palazzo', section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
] as const;

export const ALL_PREDEFINED_GARMENTS: readonly PredefinedGarmentOption[] = [
  ...PREDEFINED_BLOUSE_MODELS,
  ...PREDEFINED_SAREE_WORKS,
  ...PREDEFINED_TOP_WEAR,
  ...PREDEFINED_BOTTOM_SKIRTS,
  ...PREDEFINED_BOTTOM_OTHERS,
];

const TOP_LABELS = new Set(PREDEFINED_TOP_WEAR.map((g) => g.label.toLowerCase()));
const BOTTOM_LABELS = new Set(
  [...PREDEFINED_BOTTOM_SKIRTS, ...PREDEFINED_BOTTOM_OTHERS].map((g) => g.label.toLowerCase())
);
const BLOUSE_LABELS = new Set(
  [...PREDEFINED_BLOUSE_MODELS, ...PREDEFINED_SAREE_WORKS].map((g) => g.label.toLowerCase())
);

export function inferGarmentSection(item: Pick<GarmentQuantityItem, 'section' | 'label' | 'category'>): GarmentSection {
  if (item.section === 'BLOUSE' || item.section === 'TOP_WEAR' || item.section === 'BOTTOM_WEAR') {
    return item.section;
  }
  const key = String(item.label || item.category || '').trim().toLowerCase();
  if (BOTTOM_LABELS.has(key)) return 'BOTTOM_WEAR';
  if (TOP_LABELS.has(key)) return 'TOP_WEAR';
  if (BLOUSE_LABELS.has(key) || key.includes('blouse') || key.includes('saree fall')) return 'BLOUSE';
  return 'TOP_WEAR';
}

export function computeOrderQuantitySummary(items: GarmentQuantityItem[]) {
  const activeItems = (Array.isArray(items) ? items : []).filter((g) => Math.floor(Number(g?.quantity) || 0) > 0);
  let totalBlouseQty = 0;
  let totalTopQty = 0;
  let totalBottomQty = 0;

  for (const item of activeItems) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    const section = inferGarmentSection(item);
    if (section === 'BLOUSE') totalBlouseQty += qty;
    else if (section === 'BOTTOM_WEAR') totalBottomQty += qty;
    else totalTopQty += qty;
  }

  return {
    totalBlouseQty,
    totalTopQty,
    totalBottomQty,
    totalOrderQty: totalBlouseQty + totalTopQty + totalBottomQty,
    activeItems,
  };
}

export function validateCustomGarmentName(
  rawName: string,
  section: GarmentSection,
  existingCustom: CustomGarmentTypeRecord[] = []
): { valid: boolean; error?: string; normalizedName?: string } {
  const trimmed = String(rawName || '').trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    return { valid: false, error: 'Custom garment name is required.' };
  }
  if (trimmed.length < 2 || trimmed.length > 60) {
    return { valid: false, error: 'Custom garment name must be between 2 and 60 characters.' };
  }
  const lower = trimmed.toLowerCase();
  if (ALL_PREDEFINED_GARMENTS.some((g) => g.label.toLowerCase() === lower)) {
    return { valid: false, error: `"${trimmed}" already exists in the predefined garment list.` };
  }
  if (existingCustom.some((c) => c.name.trim().toLowerCase() === lower && c.section === section)) {
    return { valid: false, error: `"${trimmed}" is already saved as a custom garment type.` };
  }
  return { valid: true, normalizedName: trimmed };
}
