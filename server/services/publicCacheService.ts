interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = Math.max(15000, Number(process.env.PUBLIC_CACHE_TTL_MS || 90000));
const cacheStore = new Map<string, CacheEntry<unknown>>();

export function getPublicCache<T>(key: string): T | null {
  try {
    const entry = cacheStore.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      cacheStore.delete(key);
      return null;
    }
    return entry.value as T;
  } catch {
    return null;
  }
}

export function setPublicCache<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): void {
  try {
    cacheStore.set(key, { value, expiresAt: Date.now() + ttlMs });
  } catch {}
}

export function invalidatePublicCache(prefix?: string): void {
  try {
    if (!prefix) {
      cacheStore.clear();
      return;
    }
    for (const k of cacheStore.keys()) {
      if (k.startsWith(prefix)) cacheStore.delete(k);
    }
  } catch {}
}

export function getPublicCacheStats() {
  const now = Date.now();
  let activeEntries = 0;
  for (const [, v] of cacheStore.entries()) {
    if (v.expiresAt > now) activeEntries += 1;
  }
  return { ttlMs: DEFAULT_TTL_MS, activeEntries };
}
