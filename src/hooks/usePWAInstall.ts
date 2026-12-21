import { useCallback, useEffect, useState } from 'react';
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

export interface UsePWAInstallResult {
  platform: PwaPlatformKind;
  canPromptNatively: boolean;
  isInstalled: boolean;
  isOffline: boolean;
  visible: boolean;
  showIosGuide: boolean;
  installing: boolean;
  installedToast: boolean;
  waitingWorker: ServiceWorker | null;
  setShowIosGuide: (show: boolean) => void;
  handleInstallClick: () => Promise<void>;
  handleDismiss: () => void;
  applyServiceWorkerUpdate: () => void;
  dismissServiceWorkerUpdate: () => void;
}

export function usePWAInstall(forceOpenSignal = 0): UsePWAInstallResult {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [platform, setPlatform] = useState<PwaPlatformKind>('UNSUPPORTED');
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isPwaMarkedInstalled());
  const [visible, setVisible] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installedToast, setInstalledToast] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Listen for Service Worker updates (controlled activation, never auto-reloads)
  useEffect(() => {
    const onSwUpdate = (ev: Event) => {
      const worker = (ev as CustomEvent)?.detail?.worker as ServiceWorker | undefined;
      if (worker) setWaitingWorker(worker);
    };
    window.addEventListener('gcg:sw-update-available', onSwUpdate);
    return () => window.removeEventListener('gcg:sw-update-available', onSwUpdate);
  }, []);

  // Online / offline status indicator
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

  // Detect iOS Safari, beforeinstallprompt, and appinstalled
  useEffect(() => {
    if (isPwaMarkedInstalled()) {
      setIsInstalled(true);
      return;
    }

    let showTimer: ReturnType<typeof setTimeout> | null = null;
    const ua = navigator.userAgent || '';
    const touchPoints = navigator.maxTouchPoints || 0;

    if (isIosSafari(ua, touchPoints)) {
      setPlatform('IOS_SAFARI');
      if (!isPwaPromptSnoozed()) {
        showTimer = setTimeout(() => {
          setVisible(true);
          recordPwaAnalyticsEvent('prompt_shown', 'IOS_SAFARI');
        }, 3000);
      }
    }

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
      setIsInstalled(true);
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

  // Support explicit external open (footer / header / mobile menu "Install App")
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
              setIsInstalled(true);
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

  const handleDismiss = useCallback(() => {
    snoozePwaPrompt();
    setVisible(false);
    setShowIosGuide(false);
    recordPwaAnalyticsEvent('dismissed', platform);
  }, [platform]);

  const handleInstallClick = useCallback(async () => {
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
        setIsInstalled(true);
        setVisible(false);
        setDeferredPrompt(null);
      } else {
        snoozePwaPrompt();
        setVisible(false);
        recordPwaAnalyticsEvent('dismissed', 'NATIVE_PROMPT');
      }
    } catch {
      setVisible(false);
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt, platform]);

  const applyServiceWorkerUpdate = useCallback(() => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    setWaitingWorker(null);
    window.location.reload();
  }, [waitingWorker]);

  const dismissServiceWorkerUpdate = useCallback(() => {
    setWaitingWorker(null);
  }, []);

  return {
    platform,
    canPromptNatively: platform === 'NATIVE_PROMPT' && Boolean(deferredPrompt),
    isInstalled,
    isOffline,
    visible,
    showIosGuide,
    installing,
    installedToast,
    waitingWorker,
    setShowIosGuide,
    handleInstallClick,
    handleDismiss,
    applyServiceWorkerUpdate,
    dismissServiceWorkerUpdate,
  };
}
