import React from 'react';
import { AlertTriangle, CheckCircle2, Inbox, RefreshCw, WifiOff, X } from 'lucide-react';
import { BackButton } from '../buttons/Button';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

export const Breadcrumbs: React.FC<{ items: BreadcrumbItem[] }> = ({ items }) => (
  <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#706862]">
    {items.map((item, idx) => (
      <React.Fragment key={item.label}>
        {idx > 0 && <span>/</span>}
        {item.onClick ? (
          <button
            type="button"
            onClick={item.onClick}
            className="hover:text-[#282321] font-medium cursor-pointer"
          >
            {item.label}
          </button>
        ) : (
          <span className="font-semibold text-[#282321]">{item.label}</span>
        )}
      </React.Fragment>
    ))}
  </nav>
);

export const PageHeader: React.FC<{
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  onBack?: () => void;
  backLabel?: string;
  actions?: React.ReactNode;
}> = ({ title, description, breadcrumbs, onBack, backLabel, actions }) => (
  <div className="space-y-2 pb-4 border-b border-[#D7D1C9]">
    <div className="flex flex-wrap items-center gap-3">
      {onBack && <BackButton onClick={onBack} label={backLabel} />}
      {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
    </div>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#282321] tracking-tight">{title}</h1>
        {description && <p className="text-xs sm:text-sm text-[#706862] mt-0.5">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="bg-white border border-[#D7D1C9] rounded-[12px] p-10 text-center space-y-2">
    <Inbox className="w-8 h-8 text-[#706862] mx-auto" />
    <p className="text-sm font-bold text-[#282321]">{title}</p>
    {description && <p className="text-xs text-[#706862] max-w-md mx-auto">{description}</p>}
    {action && <div className="pt-2">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Unable to load data', message, onRetry }) => (
  <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center space-y-2">
    <AlertTriangle className="w-7 h-7 text-red-600 mx-auto" />
    <p className="text-sm font-bold text-red-900">{title}</p>
    <p className="text-xs text-red-700 max-w-md mx-auto">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 px-4 py-2 rounded-lg bg-white border border-red-300 text-red-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-red-100"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Try Again</span>
      </button>
    )}
  </div>
);

export const RetryPanel = ErrorState;

export const ConnectionStatus: React.FC<{ online: boolean }> = ({ online }) =>
  online ? null : (
    <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-900 text-xs font-semibold flex items-center justify-center gap-2">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Network connection lost. Changes may not save until reconnected.</span>
    </div>
  );

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="bg-white border border-[#D7D1C9] rounded-[12px] p-5 space-y-3 animate-pulse">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-9 bg-[#F0EFEB] rounded-[8px]" />
    ))}
  </div>
);

export const ToastNotification: React.FC<{
  type: 'ok' | 'err';
  text: string;
  onDismiss: () => void;
}> = ({ type, text, onDismiss }) => (
  <div
    role="status"
    className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
      type === 'ok'
        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
        : 'bg-red-50 border-red-300 text-red-900'
    }`}
  >
    <span className="flex items-center gap-2">
      {type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
      <span>{text}</span>
    </span>
    <button type="button" onClick={onDismiss} aria-label="Dismiss notification" className="cursor-pointer">
      <X className="w-4 h-4" />
    </button>
  </div>
);

export const FullPageError: React.FC<{
  title?: string;
  message: string;
  onReload?: () => void;
}> = ({ title = 'Something went wrong', message, onReload }) => (
  <div className="min-h-screen bg-[#F0EFEB] flex items-center justify-center p-6">
    <div className="max-w-md w-full bg-white border border-[#D7D1C9] rounded-2xl p-8 text-center space-y-3 shadow-lg">
      <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
      <h2 className="text-lg font-bold text-[#282321]">{title}</h2>
      <p className="text-xs text-[#706862] leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onReload || (() => window.location.reload())}
        className="px-5 py-2.5 rounded-lg bg-[#2B211E] text-white text-xs font-bold cursor-pointer"
      >
        Reload Application
      </button>
    </div>
  </div>
);

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return <FullPageError message={this.state.message} />;
    }
    return this.props.children;
  }
}
