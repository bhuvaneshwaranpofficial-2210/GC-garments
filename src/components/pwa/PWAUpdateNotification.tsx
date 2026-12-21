import React from 'react';
import { RefreshCw, X } from 'lucide-react';

interface PWAUpdateNotificationProps {
  visible: boolean;
  onRefresh: () => void;
  onDismiss: () => void;
}

export const PWAUpdateNotification: React.FC<PWAUpdateNotificationProps> = ({
  visible,
  onRefresh,
  onDismiss,
}) => {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 right-4 z-[85] px-4 py-2.5 rounded-[10px] bg-[#080808] text-white border border-[#D6B66B] shadow-2xl flex items-center gap-3 text-xs font-semibold"
    >
      <RefreshCw className="w-3.5 h-3.5 text-[#D6B66B] shrink-0" />
      <span>A new version of Giriraj City Garments is ready.</span>
      <button
        type="button"
        onClick={onRefresh}
        className="px-2.5 py-1 rounded bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
      >
        Refresh
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss update notification"
        className="p-1 rounded text-[#F5EBD0] hover:bg-white/10 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
