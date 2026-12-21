# Giriraj City Garments — PWA Implementation Audit

**Date:** 2026-12-21  
**Target Site:** `https://girirajcitygarments.com/`  
**Stack:** React 18 + Vite 6 + TypeScript 5 + Express 5 + MariaDB + Prisma 7

---

## 1. Existing Implementation Discovered

| Area | Current File(s) | Status |
|---|---|---|
| Web App Manifest | `public/manifest.webmanifest` | Present (`name: "Giriraj City Garments"`, `short_name: "Giriraj"`, `display: "standalone"`, `start_url: "/?source=pwa"`, `scope: "/"`, icons 192 / 512 / 512-maskable, shortcuts). |
| HTML Metadata | `index.html` | Linked `<link rel="manifest" href="/manifest.webmanifest" />`, `theme-color: #080808`, `apple-touch-icon` (180x180), `apple-mobile-web-app-title: "Giriraj"`. |
| Icons | `public/icons/` | `icon-192x192.png`, `icon-512x512.png`, `icon-512x512-maskable.png`, `apple-touch-icon-180x180.png` all present using official GCG branding. |
| Service Worker | `public/sw.js` | Present (`gcg-pwa-static-v1`), network-first HTML with `/offline.html` fallback, stale-while-revalidate for `/assets/`, `/icons/`, `/brand/`. Strictly excludes `/api/*`, `/erp`, `/commerce-admin`, `/staff`. Includes Web Push handlers. |
| Offline Page | `public/offline.html` | Present — branded luxury ivory/gold/black offline screen with retry button. |
| SW Registration & Utils | `src/utils/pwaInstall.ts`, `src/main.tsx` | Registers `/sw.js` on `load` in secure contexts, listens for `updatefound`, dispatches `gcg:sw-update-available`. Includes 7-day snooze, standalone detection, iOS Safari detection, Web Push helpers. |
| Install UI | `src/public-site/PwaInstallPrompt.tsx` | Present — monolithic component handling banner, iOS guide, update toast, and offline indicator. |
| Storefront Integration | `src/public-site/PublicWebsite.tsx` | Renders `<PwaInstallPrompt suppressBanner={activePage === 'CHECKOUT' || activePage === 'ACCOUNT' || activePage === 'CART'} />`. |
| Automated Tests | `tests/pwaInstall.test.ts` | Present. |

---

## 2. Gaps & Identified Risks

1. **Manifest `short_name` & iOS Title Mismatch**:
   - Currently `short_name: "Giriraj"` in `public/manifest.webmanifest` and `apple-mobile-web-app-title: "Giriraj"` in `index.html`.
   - Requirement specifies `short_name: "GCG"`.
2. **Uncontrolled Service Worker Activation (`self.skipWaiting()` in `install`)**:
   - `public/sw.js` currently calls `self.skipWaiting()` immediately inside `install`, which can activate a new SW mid-checkout or mid-payment instead of waiting for controlled user-triggered activation via `SKIP_WAITING`.
3. **Update Banner Not Suppressed During Checkout**:
   - In `PwaInstallPrompt.tsx`, the Service Worker update banner (`waitingWorker`) is rendered even when `suppressBanner` is `true` (e.g. during Checkout/Razorpay payment).
4. **Over-Suppression of Install Banner**:
   - `PublicWebsite.tsx` suppresses the install prompt on `CART` and `ACCOUNT` pages, whereas the specification requires installation promotion across Homepage, Catalogue, Product Detail, Cart, Customer Login, Customer Portal, and Order Tracking — suppressing **only** during `CHECKOUT` / payment.
5. **Modular Architecture Missing**:
   - `usePWAInstall.ts`, `PWAInstallGuide.tsx`, and `PWAUpdateNotification.tsx` are not separated into reusable modular components under `src/hooks/` and `src/components/pwa/`.
6. **Banner Copy Alignment**:
   - Spec requests eyebrow/heading `"TAKE GCG WITH YOU"`, description `"Install Giriraj City Garments for a faster shopping and order-tracking experience."`, and iOS guide heading `"INSTALL GCG ON YOUR IPHONE"`.

---

## 3. Files to Create / Modify

### Create
- `src/hooks/usePWAInstall.ts` — Reusable hook encapsulating `beforeinstallprompt`, `appinstalled`, standalone/iOS detection, 7-day snooze, SW update state, and online/offline state.
- `src/components/pwa/PWAInstallGuide.tsx` — Dedicated iPhone / iPad Safari visual installation guide (`INSTALL GCG ON YOUR IPHONE`).
- `src/components/pwa/PWAUpdateNotification.tsx` — Controlled SW update notification (suppressed during checkout/payment).
- `src/components/pwa/PWAInstallPrompt.tsx` — Modular luxury Black × White × Gold install promotion banner using `usePWAInstall`, `PWAInstallGuide`, and `PWAUpdateNotification`.
- `docs/PWA_IMPLEMENTATION_REPORT.md` — Final implementation report.
- `docs/PWA_TEST_REPORT.md` — Automated test & build verification report.

### Modify
- `public/manifest.webmanifest` — Update `short_name` to `"GCG"`.
- `index.html` — Update `apple-mobile-web-app-title` to `"GCG"`.
- `public/sw.js` — Bump cache version to `gcg-pwa-static-v2`, remove automatic `skipWaiting()` in `install` so updates activate only on `SKIP_WAITING`, preserve all security exclusions and Web Push handlers.
- `src/public-site/PwaInstallPrompt.tsx` — Re-export / delegate to `src/components/pwa/PWAInstallPrompt.tsx` so all existing imports remain 100% compatible.
- `src/public-site/PublicWebsite.tsx` — Suppress install & update prompts strictly during `CHECKOUT` (allowing Homepage, Shop, Product Detail, Cart, Login, Customer Portal, Order Tracking).
- `tests/pwaInstall.test.ts` — Expand automated test suite covering installation detection, browser compatibility, 7-day snooze, offline/SW security rules, and manifest compliance.
