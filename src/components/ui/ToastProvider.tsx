import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  description?: string;
}

interface ToastContextValue {
  addToast: (type: ToastType, message: string, description?: string, durationMs?: number) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};

const TOAST_STYLES: Record<ToastType, { border: string; icon: React.ReactNode }> = {
  success: { border: 'border-emerald-300 bg-emerald-50 text-emerald-900', icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> },
  error: { border: 'border-rose-300 bg-rose-50 text-rose-900', icon: <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" /> },
  warning: { border: 'border-amber-300 bg-amber-50 text-amber-900', icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" /> },
  info: { border: 'border-sky-300 bg-sky-50 text-sky-900', icon: <Info className="w-4 h-4 text-sky-600 shrink-0" /> },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (type: ToastType, message: string, description?: string, durationMs = 4000) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, message, description }]);
      if (durationMs > 0) {
        setTimeout(() => dismissToast(id), durationMs);
      }
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ addToast, dismissToast }}>
      {children}
      <div aria-live="polite" className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => {
          const style = TOAST_STYLES[t.type];
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-2.5 p-3 rounded-[8px] border shadow-lg ${style.border}`}
            >
              {style.icon}
              <div className="flex-1 text-xs">
                <div className="font-bold">{t.message}</div>
                {t.description && <div className="mt-0.5 opacity-85">{t.description}</div>}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};
