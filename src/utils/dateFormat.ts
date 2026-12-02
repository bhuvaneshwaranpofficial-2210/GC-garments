/**
 * Standardize all displayed dates across Giriraj City Garments to dd-mm-yyyy.
 * Internal storage, <input type="date">, and ISO sorting remain YYYY-MM-DD.
 */

export function formatDateDDMMYYYY(
  input: string | Date | number | null | undefined,
  fallback = '—'
): string {
  if (input === null || input === undefined || input === '') return fallback;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return fallback;
    // Already dd-mm-yyyy
    if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) return trimmed;
    // ISO date prefix YYYY-MM-DD (avoid timezone shift)
    const isoDateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoDateOnly) {
      return `${isoDateOnly[3]}-${isoDateOnly[2]}-${isoDateOnly[1]}`;
    }
  }

  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    return typeof input === 'string' ? input : fallback;
  }

  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function formatDateTimeDDMMYYYY(
  input: string | Date | number | null | undefined,
  fallback = '—'
): string {
  if (input === null || input === undefined || input === '') return fallback;
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    return typeof input === 'string' ? input : fallback;
  }

  const datePart = formatDateDDMMYYYY(d, fallback);
  const timePart = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart} ${timePart}`;
}
