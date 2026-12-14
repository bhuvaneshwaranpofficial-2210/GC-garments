/**
 * Giriraj City Garments (GCG) — Safe Customer PWA Service Worker
 *
 * Security & Privacy Rules:
 * - NEVER caches any /api/* request (auth, customer profile, measurements, billing, orders, payments).
 * - NEVER caches non-GET requests or private ERP/Commerce admin routes.
 * - Caches ONLY public static assets (JS/CSS bundles, brand icons, offline shell).
 * - Network-first for HTML navigations with branded /offline.html fallback.
 */

const CACHE_VERSION = 'gcg-pwa-static-v1';
const OFFLINE_URL = '/offline.html';

const PRECACHE_URLS = [
  OFFLINE_URL,
  '/manifest.webmanifest',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/brand/giriraj-primary-logo.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('gcg-pwa-static-') && key !== CACHE_VERSION)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Phase 7: Web Push Notification Display & Authorized Order Click Navigation
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Giriraj City Garments',
    body: 'You have an update on your Giriraj City Garments order.',
    url: '/track-order',
    tag: 'gcg-order-update',
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || payload.body,
        url: typeof parsed.url === 'string' && parsed.url.startsWith('/') ? parsed.url : '/track-order',
        tag: parsed.tag || payload.tag,
      };
    }
  } catch {
    // Fallback to plain text payload if non-JSON
    try {
      const txt = event.data ? event.data.text() : '';
      if (txt) payload.body = txt;
    } catch {}
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-192x192.png',
      tag: payload.tag,
      renotify: false,
      data: { url: payload.url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = event.notification?.data?.url;
  const targetPath = typeof rawUrl === 'string' && rawUrl.startsWith('/') ? rawUrl : '/track-order';
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});

function isCacheableStaticAsset(url) {
  if (url.origin !== self.location.origin) return false;
  const p = url.pathname;
  // Strictly exclude all APIs, auth, and admin/ERP paths
  if (
    p.startsWith('/api/') ||
    p.startsWith('/erp') ||
    p.startsWith('/commerce-admin') ||
    p.startsWith('/staff')
  ) {
    return false;
  }
  return (
    p.startsWith('/assets/') ||
    p.startsWith('/icons/') ||
    p.startsWith('/brand/') ||
    p === '/manifest.webmanifest' ||
    p === OFFLINE_URL
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Never intercept cross-origin or API/private endpoints
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  // Navigation requests: Network-first with offline fallback (never cache private HTML)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then((cached) => cached || new Response('Offline', { status: 503 }))
      )
    );
    return;
  }

  // Public static assets only: Stale-While-Revalidate
  if (isCacheableStaticAsset(url)) {
    event.respondWith(
      caches.open(CACHE_VERSION).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.status === 200 && response.type === 'basic') {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() => null);
        return cached || (await networkPromise) || new Response('', { status: 504 });
      })
    );
  }
});
