export const DEFAULT_GARMENT_RATES: Record<string, number> = {
  'Blouse & Saree': 650,
  Blouse: 650,
  Lehanga: 1800,
  Chudidhar: 950,
  Anarkali: 1400,
  Frock: 850,
  Nighty: 450,
  Salwar: 400,
  Pattela: 450,
  Panjabi: 450,
  'Dhoti Type': 500,
  Gathering: 450,
  'Pant Type': 500,
  'Narrow Pant': 500,
  'Bell Bottom': 550,
  Pellaso: 500,
  Parallel: 500,
  '3/4th Pant': 450,
  'Ankle Pant': 500,
};

export function getDefaultRateForGarment(label: string): number {
  if (DEFAULT_GARMENT_RATES[label] !== undefined) return DEFAULT_GARMENT_RATES[label];
  const lower = label.toLowerCase();
  for (const [key, val] of Object.entries(DEFAULT_GARMENT_RATES)) {
    if (lower.includes(key.toLowerCase())) return val;
  }
  return 0;
}
