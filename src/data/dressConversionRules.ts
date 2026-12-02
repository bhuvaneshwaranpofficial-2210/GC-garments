import {
  MAIN_BODY_MEASUREMENTS,
  TOP_TYPE_REFERENCES,
  SLEEVE_CATEGORY_REFERENCES,
  resolveSavedMeasurementValue,
} from './longDressMeasurements';

export interface DressConversionRule {
  id: string;
  title: string;
  /** Dress labels from Page 1 that trigger this conversion rule */
  matchesDressLabels: string[];
  /** Exact measurement codes required from the handwritten conversion chart */
  codes: string[];
  includeAllSleeves: boolean;
}

export const DRESS_CONVERSION_RULES: readonly DressConversionRule[] = [
  {
    id: 'blouse',
    title: 'Blouse',
    matchesDressLabels: ['Blouse & Saree', 'Blouse'],
    codes: ['01', '02', '03', '04', '08', '18'],
    includeAllSleeves: true,
  },
  {
    id: 'lehanga',
    title: 'Lehanga',
    matchesDressLabels: ['Lehanga'],
    codes: ['01', '02', '03', '04', '05', '06', '09', '18'],
    includeAllSleeves: true,
  },
  {
    id: 'skirt_top',
    title: 'Skirt Top',
    matchesDressLabels: ['Skirt Top'],
    codes: ['01', '02', '03', '04', '05', '06', '10', '18'],
    includeAllSleeves: true,
  },
  {
    id: 'jean_top',
    title: 'Jean Top',
    matchesDressLabels: ['Jean Top'],
    codes: ['01', '02', '03', '04', '05', '06', '11', '18'],
    includeAllSleeves: true,
  },
  {
    id: 'kurthi',
    title: 'Kurthi',
    matchesDressLabels: ['Kurthi', 'Chudidhar'],
    codes: ['01', '02', '03', '04', '05', '06', '12', '18'],
    includeAllSleeves: true,
  },
  {
    id: 'short_top',
    title: 'Short Top',
    matchesDressLabels: ['Short Top'],
    codes: ['01', '02', '03', '04', '05', '06', '13', '18'],
    includeAllSleeves: true,
  },
  {
    id: 'long_top',
    title: 'Long Top',
    matchesDressLabels: ['Long Top'],
    codes: ['01', '02', '03', '04', '05', '06', '07', '14', '18'],
    includeAllSleeves: true,
  },
  {
    id: 'frock_anarkali',
    title: 'Frock or Anarkali',
    matchesDressLabels: ['Frock', 'Anarkali'],
    codes: ['01', '02', '03', '04', '05', '06', '07', '15', '18'],
    includeAllSleeves: true,
  },
  {
    id: 'nighty',
    title: 'Nighty',
    matchesDressLabels: ['Nighty'],
    codes: ['01', '02', '03', '04', '05', '06', '07', '16', '18'],
    includeAllSleeves: true,
  },
  {
    id: 'pants_bottom',
    title: 'Pants / Bottom Wear (Lehanga to Anarkali)',
    matchesDressLabels: ['Lehanga', 'Chudidhar', 'Frock', 'Anarkali'],
    codes: ['06', '07', '17'],
    includeAllSleeves: false,
  },
];

export interface ResolvedConversionField {
  code: string;
  label: string;
  value: string;
}

export function resolveMeasurementByCode(
  code: string,
  orderMeasurements: Record<string, any>,
  customerDict: Record<string, string>
): ResolvedConversionField {
  const main = MAIN_BODY_MEASUREMENTS.find((m) => m.code === code);
  if (main) {
    const ordVal = orderMeasurements?.[main.orderField];
    const fallback = resolveSavedMeasurementValue(customerDict, main.key, main.legacyKeys);
    return {
      code: main.code,
      label: main.label,
      value: ordVal !== undefined && ordVal !== '' ? String(ordVal) : fallback,
    };
  }

  const top = TOP_TYPE_REFERENCES.find((t) => t.code === code);
  if (top) {
    return {
      code: top.code,
      label: top.label,
      value: resolveSavedMeasurementValue(customerDict, top.key, top.legacyKeys),
    };
  }

  const sl = SLEEVE_CATEGORY_REFERENCES.find((s) => s.code === code);
  if (sl) {
    return {
      code: sl.code,
      label: sl.label,
      value: resolveSavedMeasurementValue(customerDict, sl.key, sl.legacyKeys),
    };
  }

  return { code, label: code, value: '' };
}
