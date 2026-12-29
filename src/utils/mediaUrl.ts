/**
 * Appends responsive width & WebP format query params for internal /api/media/ URLs.
 * Leaves external URLs, data URIs, and static /assets/ paths untouched.
 */
export function toOptimizedMediaUrl(url: string | undefined, width: 240 | 400 | 600 | 800 | 1200 = 400): string {
  const raw = String(url || '').trim();
  if (!raw || !raw.startsWith('/api/media/')) return raw;
  const sep = raw.includes('?') ? '&' : '?';
  return `${raw}${sep}w=${width}&fmt=webp`;
}

export function buildMediaSrcSet(url: string | undefined): string | undefined {
  const raw = String(url || '').trim();
  if (!raw || !raw.startsWith('/api/media/')) return undefined;
  return `${toOptimizedMediaUrl(raw, 400)} 400w, ${toOptimizedMediaUrl(raw, 800)} 800w`;
}
