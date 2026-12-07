import React from 'react';
import { Loader2, AlertCircle, Inbox, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

export const Card: React.FC<{
  title?: string;
  actions?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, actions, footer, className = '', children }) => (
  <div className={`bg-white border border-[#E2E5E9] rounded-[10px] shadow-2xs overflow-hidden ${className}`}>
    {(title || actions) && (
      <div className="px-5 py-3.5 border-b border-[#E2E5E9] bg-[#F0EFEB]/60 flex items-center justify-between gap-2">
        {title && <h3 className="text-sm font-bold text-[#2B211E]">{title}</h3>}
        {actions}
      </div>
    )}
    <div className="p-5 sm:p-[22px]">{children}</div>
    {footer && <div className="px-5 py-3.5 border-t border-[#E2E5E9] bg-[#F0EFEB]/40">{footer}</div>}
  </div>
);

export const MetricCard: React.FC<{
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  supportingText?: string;
  loading?: boolean;
}> = ({ label, value, icon, supportingText, loading }) => (
  <div className="bg-white border border-[#E2E5E9] rounded-[10px] p-5 sm:p-[22px] shadow-2xs flex items-start justify-between gap-3">
    <div>
      <div className="text-[11px] font-bold uppercase tracking-wider text-[#706862]">{label}</div>
      {loading ? (
        <div className="h-7 w-20 bg-[#F0EFEB] animate-pulse rounded-[8px] mt-1" />
      ) : (
        <div className="text-2xl font-black text-[#3B2B25] mt-0.5">{value}</div>
      )}
      {supportingText && <div className="text-xs text-[#706862] mt-1">{supportingText}</div>}
    </div>
    {icon && <div className="w-9 h-9 rounded-[8px] bg-[#F0EFEB] text-[#3B2B25] flex items-center justify-center shrink-0">{icon}</div>}
  </div>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D7D1C9]">
    <div>
      <h1 className="text-xl sm:text-2xl font-bold text-[#2B211E]">{title}</h1>
      {subtitle && <p className="text-xs sm:text-sm text-[#706862] mt-0.5">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-2">{actions}</div>}
  </div>
);

export type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'pending';

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  error: 'bg-rose-50 text-rose-800 border-rose-200',
  info: 'bg-sky-50 text-sky-800 border-sky-200',
  neutral: 'bg-[#E6E3DD] text-slate-700 border-[#D7D1C9]',
  pending: 'bg-[#F0EFEB] text-[#3B2B25] border-[#D7D1C9]',
};

const STATUS_TO_VARIANT: Record<string, BadgeVariant> = {
  COMPLETED: 'success',
  DELIVERED: 'success',
  QC_APPROVED: 'success',
  PAID: 'success',
  PUBLISHED: 'success',
  IN_CUTTING: 'info',
  IN_STITCHING: 'info',
  READY_FOR_DISPATCH: 'info',
  PARTIAL: 'warning',
  PENDING_REVIEW: 'warning',
  REWORK: 'error',
  UNPAID: 'error',
  OUT_OF_STOCK: 'error',
  DRAFT: 'neutral',
  NEW: 'pending',
};

export const StatusBadge: React.FC<{ status: string; variant?: BadgeVariant }> = ({
  status,
  variant,
}) => {
  const key = String(status || '').toUpperCase().replace(/\s+/g, '_');
  const resolved = variant || STATUS_TO_VARIANT[key] || 'neutral';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide rounded-[6px] border ${BADGE_CLASSES[resolved]}`}>
      {status || 'UNKNOWN'}
    </span>
  );
};

export const LoadingState: React.FC<{ message?: string }> = ({ message = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-10 text-center text-[#706862]">
    <Loader2 className="w-6 h-6 animate-spin text-[#3B2B25] mb-2" />
    <p className="text-xs font-medium">{message}</p>
  </div>
);

export const SkeletonLoader: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-2.5">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-10 bg-[#F0EFEB] rounded-[8px] animate-pulse" />
    ))}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-10 px-4 text-center border border-dashed border-[#E2E5E9] rounded-[10px] bg-[#F0EFEB]/40">
    <Inbox className="w-8 h-8 text-[#706862] mb-2" />
    <h3 className="text-sm font-bold text-[#2B211E]">{title}</h3>
    {description && <p className="text-xs text-[#706862] mt-1 max-w-sm">{description}</p>}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div role="alert" className="flex flex-col items-center justify-center py-8 px-4 text-center border border-rose-200 rounded-[10px] bg-rose-50/70">
    <AlertCircle className="w-7 h-7 text-rose-600 mb-2" />
    <p className="text-sm font-semibold text-rose-900">{message}</p>
    {onRetry && (
      <Button variant="outline" size="sm" onClick={onRetry} className="mt-3">
        Retry
      </Button>
    )}
  </div>
);

export interface ColumnDef<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  align?: 'left' | 'center' | 'right';
}

export function DataTable<T>({
  columns,
  data,
  loading,
  error,
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription,
  getRowKey,
}: {
  columns: ColumnDef<T>[];
  data: T[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  getRowKey: (row: T, idx: number) => string;
}) {
  if (loading) return <SkeletonLoader rows={5} />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (data.length === 0) return <EmptyState title={emptyTitle} description={emptyDescription} />;

  return (
    <div className="overflow-x-auto border border-[#E2E5E9] rounded-[10px] bg-white">
      <table className="w-full text-xs sm:text-sm text-left">
        <thead className="bg-[#F0EFEB] text-[#706862] uppercase text-[11px] border-b border-[#E2E5E9]">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={`py-3 px-3.5 font-bold ${
                  col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2E5E9]/70">
          {data.map((row, idx) => (
            <tr key={getRowKey(row, idx)} className="hover:bg-[#F0EFEB]/70 transition-colors">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`py-3 px-3.5 ${
                    col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                  }`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const Pagination: React.FC<{
  page: number;
  totalPages: number;
  totalRecords?: number;
  onPageChange: (page: number) => void;
}> = ({ page, totalPages, totalRecords, onPageChange }) => (
  <div className="flex items-center justify-between gap-3 pt-2 text-xs text-[#706862]">
    <span>
      Page <strong className="text-[#2B211E]">{page}</strong> of{' '}
      <strong className="text-[#2B211E]">{Math.max(1, totalPages)}</strong>
      {totalRecords !== undefined && ` (${totalRecords} records)`}
    </span>
    <div className="flex items-center gap-1.5">
      <Button
        variant="secondary"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
      >
        Prev
      </Button>
      <Button
        variant="secondary"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
      >
        Next
      </Button>
    </div>
  </div>
);
