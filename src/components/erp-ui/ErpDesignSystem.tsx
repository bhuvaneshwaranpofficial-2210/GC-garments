import React from 'react';
import { TrendingUp, TrendingDown, Minus, Inbox } from 'lucide-react';

export const ERP_COLORS = {
  primaryPlum: '#080808',
  secondaryPlum: '#111111',
  primaryBlue: '#D6B66B',
  accentLavender: '#4A3E2D',
  background: '#FFFDF7',
  surface: '#FFFFFF',
  textPrimary: '#080808',
  textSecondary: '#4A3E2D',
  border: '#EFE8D8',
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
  <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-3.5 shadow-2xs space-y-2.5">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div className="min-w-0">
        <h1 className="text-lg sm:text-[21px] font-bold text-[#111111] tracking-tight truncate leading-tight">{title}</h1>
        {description && <p className="text-xs text-[#4A3E2D] mt-0.5">{description}</p>}
      </div>
      {(primaryAction || secondaryActions) && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {secondaryActions}
          {primaryAction}
        </div>
      )}
    </div>
    {filters && <div className="pt-2.5 border-t border-[#EFE8D8] flex flex-wrap items-center gap-2">{filters}</div>}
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
  plum: 'bg-[#111111] text-[#D6B66B]',
  emerald: 'bg-[#E7F6EE] text-[#105C3B]',
  blue: 'bg-[#F5EBD0] text-[#8F702E]',
  amber: 'bg-[#FDF3E2] text-[#D58A24]',
  red: 'bg-[#FCE8EB] text-[#B42335]',
  teal: 'bg-[#EBF2FC] text-[#2458A6]',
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
      className={`w-full text-left bg-white border border-[#EFE8D8] rounded-[10px] p-3.5 shadow-2xs transition-all ${
        onClick ? 'hover:border-[#B89545] hover:shadow-sm cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4A3E2D]">{label}</span>
        {icon && <div className={`w-8 h-8 rounded-[7px] flex items-center justify-center shrink-0 ${ACCENT_MAP[accent]}`}>{icon}</div>}
      </div>
      <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-1.5">
        <span className="text-xl font-bold text-[#111111] tabular-nums">{value}</span>
        {delta && (
          <span
            className={`inline-flex items-center gap-1 h-[22px] text-[10.5px] font-semibold px-2 rounded-[5px] whitespace-nowrap leading-none ${
              trend === 'up'
                ? 'bg-emerald-50 text-emerald-700'
                : trend === 'down'
                ? 'bg-red-50 text-red-700'
                : 'bg-[#FFFDF7] text-[#4A3E2D]'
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
  let cls = 'bg-[#F5EBD0] text-[#080808] border-[#D6B66B]';
  if (s.includes('COMPLETE') || s === 'APPROVED' || s === 'PAID' || s === 'ACTIVE') {
    cls = 'bg-[#E7F6EE] text-[#105C3B] border-[#168451]/40';
  } else if (s.includes('DELIVERED') || s.includes('DISPATCH')) {
    cls = 'bg-[#E7F6EE] text-[#105C3B] border-[#168451]/40';
  } else if (s.includes('IN_') || s.includes('PROGRESS') || s.includes('CUTTING') || s.includes('STITCHING')) {
    cls = 'bg-[#EBF2FC] text-[#2458A6] border-[#2458A6]/35';
  } else if (s.includes('PENDING') || s.includes('READY_FOR') || s === 'NEW') {
    cls = 'bg-[#F5EBD0] text-[#8F702E] border-[#D6B66B]';
  } else if (s.includes('REWORK')) {
    cls = 'bg-[#FDF3E2] text-[#D58A24] border-[#D58A24]/40';
  } else if (s.includes('CRITICAL') || s.includes('REJECT') || s.includes('OVERDUE') || s.includes('CANCEL')) {
    cls = 'bg-[#FCE8EB] text-[#B42335] border-[#B42335]/40';
  } else if (s.includes('HOLD') || s.includes('INACTIVE')) {
    cls = 'bg-[#FFFDF7] text-[#4A3E2D] border-[#D6B66B]';
  }
  return (
    <span className={`inline-flex items-center h-[22px] px-2 rounded-[5px] text-[10.5px] font-semibold border whitespace-nowrap leading-none ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

export const ErpPriorityBadge: React.FC<{ priority: 'P1' | 'P2' | 'P3' | string }> = ({ priority }) => {
  const p = String(priority || 'P3').toUpperCase();
  const cls =
    p === 'P1' || p === 'URGENT' || p === 'EXPRESS'
      ? 'bg-[#FCE8EB] text-[#B42335] border-[#B42335]/45'
      : p === 'P2'
      ? 'bg-[#FDF3E2] text-[#D58A24] border-[#D58A24]/45'
      : 'bg-[#F5EBD0] text-[#8F702E] border-[#D6B66B]';
  const label = p === 'P1' ? 'P1 · Critical' : p === 'P2' ? 'P2 · High' : p === 'P3' ? 'P3 · Normal' : p;
  return (
    <span className={`inline-flex items-center h-[22px] px-2 rounded-[5px] text-[10.5px] font-bold border whitespace-nowrap leading-none ${cls}`}>
      {label}
    </span>
  );
};

export const ErpEmptyState: React.FC<{ title: string; description?: string; action?: React.ReactNode }> = ({
  title,
  description,
  action,
}) => (
  <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-10 text-center space-y-2.5">
    <div className="w-10 h-10 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] text-[#111111] flex items-center justify-center mx-auto">
      <Inbox className="w-5 h-5" />
    </div>
    <h3 className="text-base font-bold text-[#111111]">{title}</h3>
    {description && <p className="text-sm text-[#4A3E2D] max-w-md mx-auto">{description}</p>}
    {action && <div className="pt-2">{action}</div>}
  </div>
);

export const ErpLoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-3 animate-pulse">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-9 bg-[#FFFDF7] rounded-[8px] w-full" />
    ))}
  </div>
);
