import type { MeasurementRecord } from '../types/order';

export type OrderMeasurementFieldKey = Exclude<
  keyof MeasurementRecord,
  'id' | 'name' | 'unit' | 'date' | 'customFields' | 'notes' | 'rawMeasurements'
>;

export interface MasterMeasurementDef {
  num: number;
  code: string;
  key: string;
  label: string;
  guidance: string;
  orderField: OrderMeasurementFieldKey;
  legacyKeys?: string[];
}

export interface ReferenceMeasurementDef {
  code: string;
  key: string;
  label: string;
  guidance: string;
  legacyKeys?: string[];
}

/**
 * 1. MAIN BODY MEASUREMENTS
 * Codes match the diagram & table order:
 * 01–07 (Torso), 08 (Blouse Height), 16 (Body Height), 17 (Bottom Height), 18 (Armhole), 19 (Sleeve Category).
 */
export const MAIN_BODY_MEASUREMENTS: readonly MasterMeasurementDef[] = [
  {
    num: 1,
    code: '01',
    key: 'shoulder',
    label: 'Shoulder',
    guidance: 'Measure across from one shoulder tip to the other (Marker 1).',
    orderField: 'shoulder',
    legacyKeys: ['shoulder'],
  },
  {
    num: 2,
    code: '02',
    key: 'upperChest',
    label: 'Upper Chest',
    guidance: 'Measure horizontally across the upper chest line (Marker 2).',
    orderField: 'upperBust',
    legacyKeys: ['xFront', 'chest', 'upperBust'],
  },
  {
    num: 3,
    code: '03',
    key: 'lowerChest',
    label: 'Lower Chest',
    guidance: 'Measure around the fullest/lower chest line (Marker 3).',
    orderField: 'bust',
    legacyKeys: ['bust'],
  },
  {
    num: 4,
    code: '04',
    key: 'upperHip',
    label: 'Upper Hip',
    guidance: 'Measure around the upper torso / ribcage line below chest (Marker 4).',
    orderField: 'underBust',
    legacyKeys: ['underBust'],
  },
  {
    num: 5,
    code: '05',
    key: 'lowerHip',
    label: 'Lower Hip',
    guidance: 'Measure around the mid-waist / lower torso contour (Marker 5).',
    orderField: 'lowerWaist',
    legacyKeys: ['lowWaist', 'lowerWaist'],
  },
  {
    num: 6,
    code: '06',
    key: 'waist',
    label: 'Waist',
    guidance: 'Measure around the waist / bottom-wear waistline (Marker 6).',
    orderField: 'waist',
    legacyKeys: ['waist'],
  },
  {
    num: 7,
    code: '07',
    key: 'seating',
    label: 'Seating (Butt)',
    guidance: 'Measure around the fullest part of the seating / hips (Marker 7).',
    orderField: 'hip',
    legacyKeys: ['hips', 'hip'],
  },
  {
    num: 8,
    code: '08',
    key: 'blouseHeight',
    label: 'Blouse Height',
    guidance: 'Vertical height from shoulder down to between SL2 & SL3 (Marker 8).',
    orderField: 'blouseLength',
    legacyKeys: ['blouseLength', 'blouseHeight'],
  },
  {
    num: 9,
    code: '09',
    key: 'shLowerChest',
    label: 'SH to Centre',
    guidance: 'Measure from shoulder down to the centre chest line (Marker 09).',
    orderField: 'shLowerChest',
    legacyKeys: ['shLowerChest', '09'],
  },
  {
    num: 10,
    code: '10',
    key: 'shUpperHip',
    label: 'SH to Lower Chest',
    guidance: 'Measure from shoulder down to the lower chest line (Marker 10).',
    orderField: 'shUpperHip',
    legacyKeys: ['shUpperHip', '10'],
  },
  {
    num: 18,
    code: '18',
    key: 'bodyHeight',
    label: 'Full Height',
    guidance: 'Vertical full height from shoulder line down to floor (Marker 18).',
    orderField: 'topLength',
    legacyKeys: ['length', 'topLength', '16'],
  },
  {
    num: 19,
    code: '19',
    key: 'bottomHeight',
    label: 'Bottom Height',
    guidance: 'Vertical height from waist line (6) down to floor (Marker 19).',
    orderField: 'bottomLength',
    legacyKeys: ['bottomLength', '17'],
  },
  {
    num: 20,
    code: '20',
    key: 'armhole',
    label: 'Armhole',
    guidance: 'Measure around the armhole curve on the side view (Marker 20).',
    orderField: 'armhole',
    legacyKeys: ['armHole', 'armhole', '18'],
  },
  {
    num: 22,
    code: '22',
    key: 'frontNeckHeight',
    label: 'Front Neck Height',
    guidance: 'Measure from the shoulder where the strap starts down to the required front neck depth (Marker 22).',
    orderField: 'frontNeckDepth',
    legacyKeys: ['frontNeckDepth', 'frontNeckHeight', '20', '21', '22'],
  },
  {
    num: 23,
    code: '23',
    key: 'backNeckHeight',
    label: 'Back Neck Height',
    guidance: 'Measure from the shoulder where the strap starts down to the required back neck depth (Marker 23).',
    orderField: 'backNeckDepth',
    legacyKeys: ['backNeckDepth', 'backNeckHeight', '21', '22', '23'],
  },
] as const;

/**
 * 2. TOP TYPES — 11 TO 17 (shifted after 09 SH - Lower Chest & 10 SH - Upper Hip)
 * Vertical top length markers 11–17 on Full Body Measurement view.
 */
export const TOP_TYPE_REFERENCES: readonly ReferenceMeasurementDef[] = [
  { code: '11', key: 'T1', label: 'Gagra Top', guidance: 'Shoulder to Gagra Top length (11).', legacyKeys: ['11', '09', '9', '08', '8'] },
  { code: '12', key: 'T2', label: 'Skirt Top', guidance: 'Shoulder to Skirt Top length (12).', legacyKeys: ['12', '10', '09', '9'] },
  { code: '13', key: 'T3', label: 'Jean Top', guidance: 'Shoulder to Jean Top length (13).', legacyKeys: ['13', '11', '10'] },
  { code: '14', key: 'T4', label: 'Kurthi', guidance: 'Shoulder to Kurthi length (14).', legacyKeys: ['14', '12', '11'] },
  { code: '15', key: 'T5', label: 'Short Top', guidance: 'Shoulder to Short Top length (15).', legacyKeys: ['15', '13', '12'] },
  { code: '16', key: 'T6', label: 'Long Top', guidance: 'Shoulder to Long Top length (16).', legacyKeys: ['16', '14', '13'] },
  { code: '17', key: 'T7', label: 'Anarkali or Frock', guidance: 'Shoulder to Anarkali or Frock length (17).', legacyKeys: ['17', '15', '14'] },
] as const;

/**
 * 3. SLEEVE CATEGORIES (19) — SL1 TO SL5
 * 5 sleeve types placed at the end after Armhole (18).
 */
export const SLEEVE_CATEGORY_REFERENCES: readonly ReferenceMeasurementDef[] = [
  { code: 'SL1', key: 'S1', label: 'Mega Sleeve', guidance: 'Mega Sleeve length / circumference (SL1).', legacyKeys: ['SL1'] },
  { code: 'SL2', key: 'S2', label: '1/4 Sleeve', guidance: '1/4 Sleeve length / circumference (SL2).', legacyKeys: ['SL2'] },
  { code: 'SL3', key: 'S3', label: 'Elbow Sleeve', guidance: 'Elbow Sleeve length / circumference (SL3).', legacyKeys: ['SL3'] },
  { code: 'SL4', key: 'S4', label: '3/4 Sleeve', guidance: '3/4 Sleeve length / circumference (SL4).', legacyKeys: ['SL4'] },
  { code: 'SL5', key: 'S5', label: 'Full Sleeve', guidance: 'Full Sleeve length / circumference (SL5).', legacyKeys: ['SL5'] },
] as const;

// Alias for existing imports
export type LongDressMeasurementDef = MasterMeasurementDef;
export const LONG_DRESS_MEASUREMENTS = MAIN_BODY_MEASUREMENTS;

/**
 * Safely resolve a saved value from a customer/order measurement dictionary,
 * falling back to legacy keys if the record was saved under an earlier field name.
 */
export function resolveSavedMeasurementValue(
  dict: Record<string, string> | undefined,
  key: string,
  legacyKeys?: string[]
): string {
  if (!dict) return '';
  if (dict[key] !== undefined && String(dict[key]).trim() !== '') {
    return String(dict[key]).trim();
  }
  if (legacyKeys) {
    for (const lk of legacyKeys) {
      if (dict[lk] !== undefined && String(dict[lk]).trim() !== '') {
        return String(dict[lk]).trim();
      }
    }
  }
  return '';
}

/**
 * Keys whose measurement inputs use slash-separated numeric format (e.g. "5/13"):
 * Seating (07), Armhole (20), and all Sleeve categories (S1–S5).
 */
export const SLASH_MEASUREMENT_KEYS = new Set([
  'seating',
  'armhole',
  'S1',
  'S2',
  'S3',
  'S4',
  'S5',
]);

/**
 * Allows only digits, optional decimal point, and at most one "/" (e.g. "5/13", "5.5/13").
 * Rejects all alphabets, spaces, and other symbols.
 */
export function isValidSlashMeasurementInput(val: string): boolean {
  if (val === '') return true;
  return /^\d*(?:\.\d*)?(?:\/\d*(?:\.\d*)?)?$/.test(val);
}

/**
 * Keys whose measurement inputs support plain numbers as well as hyphen/slash ranges
 * (e.g. "7", "6.5", "3-7", "3/7"): Front Neck Height (22) and Back Neck Height (23).
 */
export const NECK_RANGE_MEASUREMENT_KEYS = new Set([
  'frontNeckHeight',
  'backNeckHeight',
]);

/**
 * Allows digits, optional decimal point, and at most one "-" or "/" separator
 * (e.g. "7", "6.5", "3-7", "3/7", "3.5-7.5").
 */
export function isValidNeckMeasurementInput(val: string): boolean {
  if (val === '') return true;
  return /^\d*(?:\.\d*)?(?:[\/-]\d*(?:\.\d*)?)?$/.test(val);
}
