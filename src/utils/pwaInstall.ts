/**
 * Giriraj City Garments (GCG) — PWA Install State, Browser Detection & SW Registration
 */

export const PWA_INSTALLED_KEY = 'gcg_pwa_installed_v1';
export const PWA_DISMISSED_UNTIL_KEY = 'gcg_pwa_dismissed_until_v1';
export const PWA_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export type PwaPlatformKind = 'NATIVE_PROMPT' | 'IOS_SAFARI' | 'UNSUPPORTED';

export function isIosDevice(userAgent: string, maxTouchPoints = 0): boolean {
  const ua = userAgent || '';
  const isClassicIos = /iPhone|iPad|iPod/i.test(ua);
  const isIpadOsDesktopUa = /Macintosh/i.test(ua) && maxTouchPoints > 1;
  return isClassicIos || isIpadOsDesktopUa;
}

export function isIosSafari(userAgent: string, maxTouchPoints = 0): boolean {
  if (!isIosDevice(userAgent, maxTouchPoints)) return false;
  const ua = userAgent || '';
  // Exclude Chrome (CriOS), Firefox (FxiOS), Edge (EdgiOS), Opera (OPiOS) on iOS
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  const isWebKit = /WebKit/i.test(ua);
  return isWebKit && !isOtherIosBrowser;
}

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const matchStandalone =
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches);
    const iosStandalone = Boolean((window.navigator as any)?.standalone);
    return matchStandalone || iosStandalone;
  } catch {
    return false;
  }
}

export function isPwaMarkedInstalled(): boolean {
  if (isStandaloneMode()) return true;
  try {
    return localStorage.getItem(PWA_INSTALLED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markPwaInstalled(): void {
  try {
    localStorage.setItem(PWA_INSTALLED_KEY, '1');
    localStorage.removeItem(PWA_DISMISSED_UNTIL_KEY);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gcg:pwa-installed'));
    }
  } catch {
    // ignore storage errors
  }
}

export function isPwaPromptSnoozed(now = Date.now()): boolean {
  try {
    const raw = localStorage.getItem(PWA_DISMISSED_UNTIL_KEY);
    if (!raw) return false;
    const until = Number(raw);
    return Number.isFinite(until) && until > now;
  } catch {
    return false;
  }
}

export function snoozePwaPrompt(now = Date.now()): void {
  try {
    localStorage.setItem(PWA_DISMISSED_UNTIL_KEY, String(now + PWA_SNOOZE_MS));
  } catch {
    // ignore storage errors
  }
}

export function recordPwaAnalyticsEvent(
  eventName:
    | 'prompt_shown'
    | 'install_clicked'
    | 'installed'
    | 'dismissed'
    | 'push_granted'
    | 'push_denied'
    | 'push_subscribed'
    | 'push_unsubscribed',
  platform: PwaPlatformKind
): void {
  try {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent('gcg:pwa-event', {
        detail: { eventName, platform, timestamp: new Date().toISOString() },
      })
    );
  } catch {
    // Never let analytics interfere with storefront
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function enableWebPushForCustomer(): Promise<{ ok: boolean; reason?: string }> {
  if (!isWebPushSupported()) {
    return { ok: false, reason: 'Web Push notifications are not supported in this browser context.' };
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    recordPwaAnalyticsEvent('push_denied', isIosSafari(navigator.userAgent, navigator.maxTouchPoints) ? 'IOS_SAFARI' : 'NATIVE_PROMPT');
    return { ok: false, reason: 'Notification permission was not granted.' };
  }
  recordPwaAnalyticsEvent('push_granted', isIosSafari(navigator.userAgent, navigator.maxTouchPoints) ? 'IOS_SAFARI' : 'NATIVE_PROMPT');

  const keyRes = await fetch('/api/pwa/push/public-key', { credentials: 'include' });
  const keyData = await keyRes.json().catch(() => ({}));
  if (!keyRes.ok || !keyData?.configured || !keyData?.publicKey) {
    return { ok: false, reason: 'Push server VAPID keys are not configured yet.' };
  }

  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(keyData.publicKey) as unknown as BufferSource,
  });

  const saveRes = await fetch('/api/pwa/push/subscribe', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: sub.toJSON() }),
  });
  if (!saveRes.ok) {
    const err = await saveRes.json().catch(() => ({}));
    return { ok: false, reason: err.error || 'Failed to register push subscription.' };
  }
  recordPwaAnalyticsEvent('push_subscribed', isIosSafari(navigator.userAgent, navigator.maxTouchPoints) ? 'IOS_SAFARI' : 'NATIVE_PROMPT');
  return { ok: true };
}

export async function disableWebPushForCustomer(): Promise<{ ok: boolean }> {
  if (!isWebPushSupported()) return { ok: true };
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    const endpoint = sub?.endpoint || '';
    if (sub) await sub.unsubscribe();
    await fetch('/api/pwa/push/unsubscribe', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint }),
    });
    recordPwaAnalyticsEvent('push_unsubscribed', isIosSafari(navigator.userAgent, navigator.maxTouchPoints) ? 'IOS_SAFARI' : 'NATIVE_PROMPT');
  } catch {
    // Non-fatal
  }
  return { ok: true };
}

export function registerCustomerPwaServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const isSecureContext =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!isSecureContext) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              // Notify UI to offer a safe manual refresh (prevents infinite reload loops)
              window.dispatchEvent(
                new CustomEvent('gcg:sw-update-available', { detail: { worker: installing } })
              );
            }
          });
        });
      })
      .catch(() => {
        // Non-fatal: website continues to work normally online
      });
  });
}
