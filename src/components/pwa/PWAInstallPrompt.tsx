import React from 'react';
import { Download, Share, X, WifiOff, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallGuide } from './PWAInstallGuide';
import { PWAUpdateNotification } from './PWAUpdateNotification';

export interface PWAInstallPromptProps {
  /** Optional external trigger (e.g. from footer or menu "Install App" link) */
  forceOpenSignal?: number;
  /** Suppress install & update banners during checkout / payment */
  suppressBanner?: boolean;
}

export const PWAInstallPrompt: React.FC<PWAInstallPromptProps> = ({
  forceOpenSignal = 0,
  suppressBanner = false,
}) => {
  const {
    platform,
    canPromptNatively,
    isInstalled,
    isOffline,
    visible,
    showIosGuide,
    installing,
    installedToast,
    waitingWorker,
    handleInstallClick,
    handleDismiss,
    applyServiceWorkerUpdate,
    dismissServiceWorkerUpdate,
  } = usePWAInstall(forceOpenSignal);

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

      {/* Controlled Service Worker Update Notification (never interrupts checkout) */}
      <PWAUpdateNotification
        visible={Boolean(waitingWorker) && !suppressBanner}
        onRefresh={applyServiceWorkerUpdate}
        onDismiss={dismissServiceWorkerUpdate}
      />

      {/* Non-blocking Luxury Black × White × Gold Install Banner */}
      {visible && !suppressBanner && !isInstalled && (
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
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#D6B66B]">
                    TAKE GCG WITH YOU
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
                  Giriraj City Garments
                </h3>
                <p className="text-[12.5px] leading-relaxed text-[#F5EBD0]/90 mt-1">
                  Install Giriraj City Garments for a faster shopping and order-tracking experience.
                </p>
              </div>
            </div>

            {/* iOS Safari Visual Guide */}
            {platform === 'IOS_SAFARI' && showIosGuide && <PWAInstallGuide />}

            {/* Unsupported Browser Note */}
            {platform === 'UNSUPPORTED' && (
              <div className="mt-3 p-2.5 rounded-[8px] bg-[#111111] border border-[#B89545]/50 text-[12px] text-[#F5EBD0]">
                Open <strong className="text-[#D6B66B]">girirajcitygarments.com</strong> in Chrome, Edge, or Safari to add GCG to your home screen.
              </div>
            )}

            {/* Actions */}
            <div className="mt-4 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleDismiss}
                className="h-9 px-3.5 rounded-[8px] border border-[#B89545]/60 bg-transparent hover:bg-white/10 text-[#F5EBD0] text-[11.5px] font-semibold uppercase tracking-wider cursor-pointer transition-colors"
              >
                NOT NOW
              </button>

              {canPromptNatively && (
                <button
                  type="button"
                  disabled={installing}
                  onClick={() => void handleInstallClick()}
                  className="h-9 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-[11.5px] font-extrabold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{installing ? 'INSTALLING...' : 'INSTALL APP'}</span>
                </button>
              )}

              {platform === 'IOS_SAFARI' && !showIosGuide && (
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="h-9 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-[11.5px] font-extrabold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Share className="w-3.5 h-3.5" />
                  <span>INSTALL APP</span>
                </button>
              )}
            </div>
          </div>
        </aside>
      )}
    </>
  );
};
