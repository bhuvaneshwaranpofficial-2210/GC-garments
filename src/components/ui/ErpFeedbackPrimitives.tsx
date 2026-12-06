import React from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';

export const ErpLoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-2.5 animate-pulse" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-11 rounded-[6px] bg-[#F0E8F2] border border-[#E2E8F0]" />
    ))}
  </div>
);

export const ErpErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div
    role="alert"
    className="p-3.5 rounded-[8px] bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center justify-between gap-3"
  >
    <div className="flex items-center gap-2">
      <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="px-3 py-1 rounded-lg bg-white border border-red-200 text-red-700 font-bold hover:bg-red-100 cursor-pointer"
      >
        Retry
      </button>
    )}
  </div>
);

export const ErpEmptyState: React.FC<{ title: string; subtitle?: string }> = ({
  title,
  subtitle,
}) => (
  <div className="p-8 rounded-[8px] bg-[#F8FAFC] border border-[#E2E8F0] text-center space-y-1.5">
    <Inbox className="w-7 h-7 text-[#475569] mx-auto" />
    <p className="text-sm font-bold text-[#0F172A]">{title}</p>
    {subtitle && <p className="text-xs text-[#475569]">{subtitle}</p>}
  </div>
);

export const ErpPagination: React.FC<{
  page: number;
  totalPages: number;
  onPageChange: (next: number) => void;
}> = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0] text-xs text-[#475569]">
      <span>
        Page <strong className="text-[#0F172A]">{page}</strong> of{' '}
        <strong className="text-[#0F172A]">{totalPages}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Prev
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
        >
          Next <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export interface TimelineEntry {
  title: string;
  actor?: string;
  timestamp?: string;
  note?: string;
}

export const ErpTimeline: React.FC<{ items: TimelineEntry[] }> = ({ items }) => (
  <div className="space-y-3 border-l-2 border-[#E8DDEC] pl-4 ml-2">
    {items.map((item, idx) => (
      <div key={idx} className="relative">
        <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#1E293B] ring-2 ring-white" />
        <p className="text-xs font-bold text-[#0F172A]">{item.title}</p>
        {(item.actor || item.timestamp) && (
          <p className="text-[11px] text-[#475569]">
            {item.actor ? `${item.actor} • ` : ''}
            {item.timestamp ? new Date(item.timestamp).toLocaleString('en-IN') : ''}
          </p>
        )}
        {item.note && <p className="text-xs text-[#0F172A] mt-0.5">{item.note}</p>}
      </div>
    ))}
  </div>
);
