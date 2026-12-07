import React from 'react';
import { TrendingUp, TrendingDown, Minus, Inbox } from 'lucide-react';

export const ERP_COLORS = {
  primaryPlum: '#2B211E',
  secondaryPlum: '#3B2B25',
  primaryBlue: '#B84F35',
  accentLavender: '#706862',
  background: '#F0EFEB',
  surface: '#FFFFFF',
  textPrimary: '#2B211E',
  textSecondary: '#706862',
  border: '#D7D1C9',
} as const;

interface ErpPageHeaderProps {
  title: string;
  description?: string;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  filters?: React.ReactNode;
}

export const ErpPageHeader: React.FC<ErpPageHeaderProps> = ({
  title,
  description,
  primaryAction,
  secondaryActions,
  filters,
}) => (
  <div className="bg-white border border-[#D7D1C9] rounded-[10px] p-5 shadow-2xs space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold text-[#2B211E] tracking-tight truncate">{title}</h1>
        {description && <p className="text-sm text-[#706862] mt-0.5">{description}</p>}
      </div>
      {(primaryAction || secondaryActions) && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {secondaryActions}
          {primaryAction}
        </div>
      )}
    </div>
    {filters && <div className="pt-3.5 border-t border-[#D7D1C9] flex flex-wrap items-center gap-2.5">{filters}</div>}
  </div>
);

interface ErpKpiCardProps {
  label: string;
  value: string | number;
  delta?: string;
  trend?: 'up' | 'down' | 'neutral';
  icon?: React.ReactNode;
  onClick?: () => void;
  accent?: 'plum' | 'emerald' | 'blue' | 'amber' | 'red' | 'teal';
}

const ACCENT_MAP = {
  plum: 'bg-[#F0EFEB] text-[#2B211E]',
  emerald: 'bg-emerald-50 text-emerald-700',
  blue: 'bg-[#F6E9E4] text-[#9E3F28]',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
  teal: 'bg-teal-50 text-teal-700',
};

export const ErpKpiCard: React.FC<ErpKpiCardProps> = ({
  label,
  value,
  delta,
  trend = 'neutral',
  icon,
  onClick,
  accent = 'plum',
}) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left bg-white border border-[#D7D1C9] rounded-[10px] p-5 shadow-2xs transition-all ${
        onClick ? 'hover:border-[#B84F35] hover:shadow-sm cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#706862]">{label}</span>
        {icon && <div className={`w-9 h-9 rounded-[8px] flex items-center justify-center shrink-0 ${ACCENT_MAP[accent]}`}>{icon}</div>}
      </div>
      <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-2xl font-bold text-[#2B211E] tabular-nums">{value}</span>
        {delta && (
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-[6px] whitespace-nowrap ${
              trend === 'up'
                ? 'bg-emerald-50 text-emerald-700'
                : trend === 'down'
                ? 'bg-red-50 text-red-700'
                : 'bg-[#F0EFEB] text-[#706862]'
            }`}
          >
            {trend === 'up' && <TrendingUp className="w-3 h-3" />}
            {trend === 'down' && <TrendingDown className="w-3 h-3" />}
            {trend === 'neutral' && <Minus className="w-3 h-3" />}
            <span>{delta}</span>
          </span>
        )}
      </div>
    </Tag>
  );
};

export const ErpStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = String(status || '').toUpperCase();
  let cls = 'bg-[#E6E3DD] text-slate-700 border-[#D7D1C9]';
  if (s.includes('COMPLETE') || s === 'APPROVED' || s === 'PAID' || s === 'ACTIVE') {
    cls = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (s.includes('DELIVERED') || s.includes('DISPATCH')) {
    cls = 'bg-teal-50 text-teal-800 border-teal-200';
  } else if (s.includes('IN_') || s.includes('PROGRESS') || s.includes('CUTTING') || s.includes('STITCHING')) {
    cls = 'bg-[#F6E9E4] text-blue-800 border-[#CC7755]/40';
  } else if (s.includes('PENDING') || s.includes('READY_FOR') || s === 'NEW') {
    cls = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (s.includes('REWORK')) {
    cls = 'bg-orange-50 text-orange-800 border-orange-200';
  } else if (s.includes('CRITICAL') || s.includes('REJECT') || s.includes('OVERDUE') || s.includes('CANCEL')) {
    cls = 'bg-red-50 text-red-800 border-red-200';
  } else if (s.includes('HOLD') || s.includes('INACTIVE')) {
    cls = 'bg-[#E6E3DD] text-[#706862] border-[#D7D1C9]';
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-[6px] text-xs font-semibold border whitespace-nowrap ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

export const ErpPriorityBadge: React.FC<{ priority: 'P1' | 'P2' | 'P3' | string }> = ({ priority }) => {
  const p = String(priority || 'P3').toUpperCase();
  const cls =
    p === 'P1' || p === 'URGENT' || p === 'EXPRESS'
      ? 'bg-red-50 text-red-700 border-red-200'
      : p === 'P2'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-[#F0EFEB] text-[#706862] border-[#D7D1C9]';
  const label = p === 'P1' ? 'P1 · Critical' : p === 'P2' ? 'P2 · Medium' : p === 'P3' ? 'P3 · Low' : p;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-[6px] text-xs font-bold border whitespace-nowrap ${cls}`}>
      {label}
    </span>
  );
};

export const ErpEmptyState: React.FC<{ title: string; description?: string; action?: React.ReactNode }> = ({
  title,
  description,
  action,
}) => (
  <div className="bg-white border border-[#D7D1C9] rounded-[10px] p-10 text-center space-y-2.5">
    <div className="w-10 h-10 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9] text-[#2B211E] flex items-center justify-center mx-auto">
      <Inbox className="w-5 h-5" />
    </div>
    <h3 className="text-base font-bold text-[#2B211E]">{title}</h3>
    {description && <p className="text-sm text-[#706862] max-w-md mx-auto">{description}</p>}
    {action && <div className="pt-2">{action}</div>}
  </div>
);

export const ErpLoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="bg-white border border-[#D7D1C9] rounded-[10px] p-5 space-y-3 animate-pulse">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-9 bg-[#F0EFEB] rounded-[8px] w-full" />
    ))}
  </div>
);
