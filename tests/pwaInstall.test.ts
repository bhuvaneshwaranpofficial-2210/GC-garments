import { describe, expect, it, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  PWA_DISMISSED_UNTIL_KEY,
  PWA_INSTALLED_KEY,
  PWA_SNOOZE_MS,
  isIosDevice,
  isIosSafari,
  isPwaMarkedInstalled,
  isPwaPromptSnoozed,
  isStandaloneMode,
  markPwaInstalled,
  snoozePwaPrompt,
} from '../src/utils/pwaInstall';

describe('Giriraj City Garments — Customer PWA Configuration & Install Logic', () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    storage.clear();
    (globalThis as any).localStorage = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, String(v)),
      removeItem: (k: string) => storage.delete(k),
    };
  });

  it('validates manifest.webmanifest and verifies all declared PWA icons exist on disk', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    const manifestPath = path.join(publicDir, 'manifest.webmanifest');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    expect(manifest.name).toBe('Giriraj City Garments');
    expect(manifest.short_name).toBe('GCG');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toContain('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.theme_color).toBe('#080808');
    expect(manifest.background_color).toBe('#080808');

    const sizes = manifest.icons.map((i: any) => `${i.sizes}:${i.purpose}`);
    expect(sizes).toContain('192x192:any');
    expect(sizes).toContain('512x512:any');
    expect(sizes).toContain('512x512:maskable');

    for (const icon of manifest.icons) {
      const iconFile = path.join(publicDir, String(icon.src).replace(/^\//, ''));
      expect(fs.existsSync(iconFile), `Missing icon file: ${icon.src}`).toBe(true);
    }

    expect(fs.existsSync(path.join(publicDir, 'offline.html'))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, 'sw.js'))).toBe(true);
  });

  it('ensures sw.js strictly excludes /api/* and private admin routes and uses controlled activation', () => {
    const swCode = fs.readFileSync(path.resolve(process.cwd(), 'public', 'sw.js'), 'utf-8');
    expect(swCode).toContain("CACHE_VERSION = 'gcg-pwa-static-v2'");
    expect(swCode).toContain("url.pathname.startsWith('/api/')");
    expect(swCode).toContain("p.startsWith('/erp')");
    expect(swCode).toContain("p.startsWith('/commerce-admin')");
    expect(swCode).toContain("p.startsWith('/staff')");
    expect(swCode).toContain("request.method !== 'GET'");
    expect(swCode).toContain("OFFLINE_URL = '/offline.html'");
    // Controlled activation: SKIP_WAITING message handler exists, but install does not force skipWaiting
    expect(swCode).toContain("event.data.type === 'SKIP_WAITING'");
    const installBlock = swCode.slice(swCode.indexOf("addEventListener('install'"), swCode.indexOf("addEventListener('activate'"));
    expect(installBlock).not.toContain('skipWaiting');
  });

  it('verifies modular PWA hook and components exist and PublicWebsite only suppresses during CHECKOUT', () => {
    const root = process.cwd();
    expect(fs.existsSync(path.join(root, 'src/hooks/usePWAInstall.ts'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'src/components/pwa/PWAInstallPrompt.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'src/components/pwa/PWAInstallGuide.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'src/components/pwa/PWAUpdateNotification.tsx'))).toBe(true);

    const publicSite = fs.readFileSync(path.join(root, 'src/public-site/PublicWebsite.tsx'), 'utf-8');
    expect(publicSite).toContain("<PwaInstallPrompt suppressBanner={activePage === 'CHECKOUT'} />");
  });

  it('detects iPhone & iPad Safari accurately while excluding Chrome, Edge, and Android', () => {
    const iphoneSafari =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
    const ipadDesktopUa =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
    const iphoneChrome =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.0.0 Mobile/15E148 Safari/604.1';
    const androidChrome =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36';
    const desktopEdge =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36 Edg/123.0.0.0';

    expect(isIosDevice(iphoneSafari)).toBe(true);
    expect(isIosSafari(iphoneSafari)).toBe(true);
    expect(isIosSafari(ipadDesktopUa, 5)).toBe(true);
    expect(isIosSafari(ipadDesktopUa, 0)).toBe(false); // Desktop macOS Safari
    expect(isIosSafari(iphoneChrome)).toBe(false); // Chrome on iOS
    expect(isIosSafari(androidChrome)).toBe(false);
    expect(isIosSafari(desktopEdge)).toBe(false);
  });

  it('handles standalone mode detection gracefully in non-browser environments', () => {
    expect(isStandaloneMode()).toBe(false);
  });

  it('enforces 7-day snooze on dismissal and permanent hide after installation', () => {
    const t0 = 1_700_000_000_000;
    expect(isPwaPromptSnoozed(t0)).toBe(false);

    snoozePwaPrompt(t0);
    expect(storage.get(PWA_DISMISSED_UNTIL_KEY)).toBe(String(t0 + PWA_SNOOZE_MS));
    expect(isPwaPromptSnoozed(t0 + 1000)).toBe(true);
    expect(isPwaPromptSnoozed(t0 + PWA_SNOOZE_MS + 1)).toBe(false);

    expect(isPwaMarkedInstalled()).toBe(false);
    markPwaInstalled();
    expect(storage.get(PWA_INSTALLED_KEY)).toBe('1');
    expect(storage.has(PWA_DISMISSED_UNTIL_KEY)).toBe(false);
    expect(isPwaMarkedInstalled()).toBe(true);
  });
});
