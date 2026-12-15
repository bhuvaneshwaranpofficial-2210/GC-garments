import React, { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, X, WifiOff, CheckCircle2 } from 'lucide-react';
import {
  BeforeInstallPromptEvent,
  PwaPlatformKind,
  isIosSafari,
  isPwaMarkedInstalled,
  isPwaPromptSnoozed,
  markPwaInstalled,
  recordPwaAnalyticsEvent,
  snoozePwaPrompt,
} from '../utils/pwaInstall';

interface PwaInstallPromptProps {
  /** Optional external trigger (e.g. from footer "Install App" link) */
  forceOpenSignal?: number;
  /** Suppress promotional banner during checkout, login, or registration */
  suppressBanner?: boolean;
}

export const PwaInstallPrompt: React.FC<PwaInstallPromptProps> = ({
  forceOpenSignal = 0,
  suppressBanner = false,
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [platform, setPlatform] = useState<PwaPlatformKind>('UNSUPPORTED');
  const [visible, setVisible] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installedToast, setInstalledToast] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Listen for Service Worker updates (Phase 9 safe update prompt)
  useEffect(() => {
    const onSwUpdate = (ev: Event) => {
      const worker = (ev as CustomEvent)?.detail?.worker as ServiceWorker | undefined;
      if (worker) setWaitingWorker(worker);
    };
    window.addEventListener('gcg:sw-update-available', onSwUpdate);
    return () => window.removeEventListener('gcg:sw-update-available', onSwUpdate);
  }, []);

  // Offline / online indicator for standalone app UX
  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    if (isPwaMarkedInstalled()) return;

    let showTimer: ReturnType<typeof setTimeout> | null = null;
    const ua = navigator.userAgent || '';
    const touchPoints = navigator.maxTouchPoints || 0;

    // 1. iOS Safari manual guide detection
    if (isIosSafari(ua, touchPoints)) {
      setPlatform('IOS_SAFARI');
      if (!isPwaPromptSnoozed()) {
        showTimer = setTimeout(() => {
          setVisible(true);
          recordPwaAnalyticsEvent('prompt_shown', 'IOS_SAFARI');
        }, 3000);
      }
    }

    // 2. Android Chrome / Desktop Chrome & Edge native install prompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      setDeferredPrompt(promptEvent);
      setPlatform('NATIVE_PROMPT');

      if (!isPwaMarkedInstalled() && !isPwaPromptSnoozed()) {
        if (showTimer) clearTimeout(showTimer);
        showTimer = setTimeout(() => {
          setVisible(true);
          recordPwaAnalyticsEvent('prompt_shown', 'NATIVE_PROMPT');
        }, 2500);
      }
    };

    const handleAppInstalled = () => {
      markPwaInstalled();
      setDeferredPrompt(null);
      setVisible(false);
      setShowIosGuide(false);
      setInstalledToast(true);
      recordPwaAnalyticsEvent('installed', 'NATIVE_PROMPT');
      setTimeout(() => setInstalledToast(false), 4500);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      if (showTimer) clearTimeout(showTimer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Support explicit user-triggered open (e.g. from footer, header, or mobile sidebar "Download App" button)
  useEffect(() => {
    if (forceOpenSignal > 0 && !isPwaMarkedInstalled()) {
      setVisible(true);
      if (platform === 'IOS_SAFARI') setShowIosGuide(true);
    }
  }, [forceOpenSignal, platform]);

  useEffect(() => {
    const onTriggerInstall = () => {
      if (isPwaMarkedInstalled()) return;
      if (deferredPrompt) {
        void (async () => {
          setInstalling(true);
          try {
            await deferredPrompt.prompt();
            const choice = await deferredPrompt.userChoice;
            if (choice.outcome === 'accepted') {
              markPwaInstalled();
              setVisible(false);
              setDeferredPrompt(null);
              setInstalledToast(true);
              recordPwaAnalyticsEvent('installed', 'NATIVE_PROMPT');
              setTimeout(() => setInstalledToast(false), 4500);
            } else {
              setVisible(true);
            }
          } catch {
            setVisible(true);
          } finally {
            setInstalling(false);
          }
        })();
        return;
      }
      setVisible(true);
      if (platform === 'IOS_SAFARI') setShowIosGuide(true);
    };
    window.addEventListener('gcg:trigger-pwa-install', onTriggerInstall);
    return () => window.removeEventListener('gcg:trigger-pwa-install', onTriggerInstall);
  }, [deferredPrompt, platform]);

  const handleDismiss = () => {
    snoozePwaPrompt();
    setVisible(false);
    setShowIosGuide(false);
    recordPwaAnalyticsEvent('dismissed', platform);
  };

  const handleInstallClick = async () => {
    recordPwaAnalyticsEvent('install_clicked', platform);

    if (platform === 'IOS_SAFARI') {
      setShowIosGuide(true);
      return;
    }

    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        markPwaInstalled();
        setVisible(false);
        setDeferredPrompt(null);
      } else {
        snoozePwaPrompt();
        setVisible(false);
        recordPwaAnalyticsEvent('dismissed', 'NATIVE_PROMPT');
      }
    } catch {
      // Never break browsing if install prompt fails
      setVisible(false);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <>
      {/* Subtle Offline Connectivity Indicator */}
      {isOffline && (
        <div
          role="status"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-[85] px-4 py-2 rounded-full bg-[#080808] text-white border border-[#D6B66B] shadow-lg flex items-center gap-2 text-xs font-semibold"
        >
          <WifiOff className="w-3.5 h-3.5 text-[#D6B66B]" />
          <span>You are offline. Reconnect to shop or track orders.</span>
        </div>
      )}

      {/* Brief Installed Confirmation Toast */}
      {installedToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[85] px-4 py-3 rounded-[10px] bg-[#080808] text-white border border-[#D6B66B] shadow-2xl flex items-center gap-2.5 text-xs font-semibold"
        >
          <CheckCircle2 className="w-4 h-4 text-[#168451] shrink-0" />
          <span>Giriraj City Garments app installed on your device.</span>
        </div>
      )}

      {/* Service Worker Safe Update Banner */}
      {waitingWorker && (
        <div
          role="status"
          className="fixed top-4 right-4 z-[85] px-4 py-2.5 rounded-[10px] bg-[#080808] text-white border border-[#D6B66B] shadow-2xl flex items-center gap-3 text-xs font-semibold"
        >
          <span>A new version of Giriraj City Garments is ready.</span>
          <button
            type="button"
            onClick={() => {
              waitingWorker.postMessage({ type: 'SKIP_WAITING' });
              setWaitingWorker(null);
              window.location.reload();
            }}
            className="px-2.5 py-1 rounded bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] font-extrabold uppercase tracking-wider cursor-pointer"
          >
            Refresh
          </button>
        </div>
      )}

      {/* Non-blocking Luxury Black x White x Gold Install Banner */}
      {visible && !suppressBanner && !isPwaMarkedInstalled() && (
        <aside
          role="dialog"
          aria-label="Install Giriraj City Garments App"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 sm:w-[400px] z-[80] rounded-[14px] bg-[#080808] text-white border border-[#D6B66B] shadow-[0_24px_60px_-18px_rgba(8,8,8,0.65)] overflow-hidden"
        >
          <div className="p-4 sm:p-5">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-[10px] bg-[#080808] border border-[#D6B66B] p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src="/icons/icon-192x192.png"
                  alt="Giriraj City Garments"
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D6B66B]">
                    Giriraj City Garments App
                  </span>
                  <button
                    type="button"
                    onClick={handleDismiss}
                    aria-label="Dismiss install banner"
                    className="p-1 rounded-md text-[#F5EBD0] hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="font-luxury-serif text-[19px] leading-snug font-semibold text-white mt-0.5">
                  Take Giriraj City Garments with you.
                </h3>
                <p className="text-[12.5px] leading-relaxed text-[#F5EBD0]/90 mt-1">
                  Install our app for a faster, convenient shopping and order-tracking experience.
                </p>
              </div>
            </div>

            {/* iOS Safari Guided Instructions */}
            {platform === 'IOS_SAFARI' && showIosGuide && (
              <div className="mt-3.5 p-3 rounded-[10px] bg-[#111111] border border-[#B89545]/60 space-y-2 text-[12px] text-[#FFFDF7]">
                <p className="font-bold text-[#D6B66B] uppercase tracking-wider text-[10.5px]">
                  Install on iPhone / iPad Safari
                </p>
                <ol className="space-y-1.5 list-decimal list-inside text-[#F5EBD0]">
                  <li className="flex items-center gap-1.5">
                    <span>1. Tap the</span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-[#D6B66B] font-semibold">
                      <Share className="w-3 h-3" /> Share
                    </span>
                    <span>button in Safari.</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span>2. Select</span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-[#D6B66B] font-semibold">
                      <PlusSquare className="w-3 h-3" /> Add to Home Screen
                    </span>
                    <span>.</span>
                  </li>
                  <li>3. Enable <strong className="text-white">Open as Web App</strong> if available.</li>
                  <li>4. Tap <strong className="text-white">Add</strong> in the top-right corner.</li>
                </ol>
              </div>
            )}

            {/* Unsupported Browser Note */}
            {platform === 'UNSUPPORTED' && (
              <div className="mt-3 p-2.5 rounded-[8px] bg-[#111111] border border-[#B89545]/50 text-[12px] text-[#F5EBD0]">
                Open <strong className="text-[#D6B66B]">girirajcitygarments.com</strong> in Chrome, Edge, or Safari to add the app to your home screen.
              </div>
            )}

            {/* Actions */}
            <div className="mt-4 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleDismiss}
                className="h-9 px-3.5 rounded-[8px] border border-[#B89545]/60 bg-transparent hover:bg-white/10 text-[#F5EBD0] text-[11.5px] font-semibold cursor-pointer transition-colors"
              >
                Not Now
              </button>

              {platform === 'NATIVE_PROMPT' && deferredPrompt && (
                <button
                  type="button"
                  disabled={installing}
                  onClick={() => void handleInstallClick()}
                  className="h-9 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-[11.5px] font-extrabold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{installing ? 'Installing...' : 'Install App'}</span>
                </button>
              )}

              {platform === 'IOS_SAFARI' && !showIosGuide && (
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="h-9 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-[11.5px] font-extrabold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Share className="w-3.5 h-3.5" />
                  <span>How to Install</span>
                </button>
              )}
            </div>
          </div>
        </aside>
      )}
    </>
  );
};
