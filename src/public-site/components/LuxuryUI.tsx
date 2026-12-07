import React from 'react';
import { ChevronRight, AlertCircle, CheckCircle2, Info, Sparkles } from 'lucide-react';

export interface LuxuryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'champagne' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export const LuxuryButton: React.FC<LuxuryButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const base =
    variant === 'primary'
      ? 'btn-luxury-primary'
      : variant === 'secondary'
      ? 'btn-luxury-secondary'
      : variant === 'champagne'
      ? 'btn-luxury-champagne'
      : 'inline-flex items-center justify-center gap-2 rounded-[8px] font-medium text-[#282321] hover:bg-[#E6E3DD] transition-colors cursor-pointer';
  const sizing =
    size === 'sm'
      ? '!min-h-[36px] !px-3.5 !py-1.5 !text-xs'
      : size === 'lg'
      ? '!min-h-[48px] !px-7 !py-3 !text-sm'
      : '';
  return (
    <button className={`${base} ${sizing} ${className}`.trim()} {...props}>
      {children}
    </button>
  );
};

export interface LuxuryInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const LuxuryInput: React.FC<LuxuryInputProps> = ({ label, error, id, className = '', ...props }) => (
  <div className="space-y-1.5">
    {label && (
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#706862]">
        {label}
      </label>
    )}
    <input
      id={id}
      className={`input-luxury w-full ${error ? '!border-rose-500' : ''} ${className}`.trim()}
      {...props}
    />
    {error && <p className="text-xs text-rose-700">{error}</p>}
  </div>
);

export interface LuxurySelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export const LuxurySelect: React.FC<LuxurySelectProps> = ({ label, id, className = '', children, ...props }) => (
  <div className="space-y-1.5">
    {label && (
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#706862]">
        {label}
      </label>
    )}
    <select id={id} className={`input-luxury w-full cursor-pointer ${className}`.trim()} {...props}>
      {children}
    </select>
  </div>
);

export const LuxuryBadge: React.FC<{
  tone?: 'neutral' | 'gold' | 'success' | 'warning' | 'danger' | 'dark';
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', children, className = '' }) => {
  const styles: Record<string, string> = {
    neutral: 'bg-[#E6E3DD] text-[#282321] border-[#D7D1C9]',
    gold: 'bg-[#F0EFEB] text-[#7A6633] border-[#C69B45]',
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-rose-50 text-rose-800 border-rose-200',
    dark: 'bg-[#2B211E] text-[#F0EFEB] border-[#2B211E]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] rounded-[6px] border ${styles[tone]} ${className}`.trim()}
    >
      {children}
    </span>
  );
};

export const LuxuryAlert: React.FC<{
  tone?: 'info' | 'success' | 'error';
  title?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'info', title, children, className = '' }) => {
  const toneCls =
    tone === 'success'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
      : tone === 'error'
      ? 'bg-rose-50 border-rose-200 text-rose-900'
      : 'bg-[#E6E3DD] border-[#C5BEB4] text-[#282321]';
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'error' ? AlertCircle : Info;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 p-3.5 rounded-[10px] border text-sm ${toneCls} ${className}`.trim()}
    >
      <Icon className="w-4 h-4 shrink-0 mt-0.5" />
      <div className="min-w-0">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
};

export const LuxuryBreadcrumbs: React.FC<{
  items: Array<{ label: string; onClick?: () => void }>;
  className?: string;
}> = ({ items, className = '' }) => (
  <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-1.5 text-xs text-[#706862] ${className}`.trim()}>
    {items.map((item, idx) => (
      <React.Fragment key={idx}>
        {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[#B4AEA3]" aria-hidden="true" />}
        {item.onClick ? (
          <button
            type="button"
            onClick={item.onClick}
            className="hover:text-[#2B211E] transition-colors cursor-pointer"
          >
            {item.label}
          </button>
        ) : (
          <span className="text-[#2B211E] font-medium" aria-current="page">
            {item.label}
          </span>
        )}
      </React.Fragment>
    ))}
  </nav>
);

export const LuxurySectionHeader: React.FC<{
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  align?: 'left' | 'center';
}> = ({ eyebrow, title, subtitle, action, align = 'left' }) => (
  <div
    className={`flex flex-col ${
      align === 'center' ? 'items-center text-center' : 'md:flex-row md:items-end justify-between'
    } gap-4 mb-8`}
  >
    <div className={align === 'center' ? 'max-w-2xl' : 'max-w-2xl'}>
      {eyebrow && (
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8E7945] mb-2">{eyebrow}</p>
      )}
      <h2 className="font-luxury-serif text-3xl md:text-4xl text-[#2B211E] leading-tight">{title}</h2>
      {subtitle && <p className="text-sm md:text-base text-[#706862] mt-2 leading-relaxed">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const LuxuryEmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}> = ({ title, description, actionLabel, onAction, icon }) => (
  <div className="panel-luxury p-10 md:p-14 text-center max-w-xl mx-auto">
    <div className="w-12 h-12 mx-auto mb-4 rounded-[10px] bg-[#E6E3DD] text-[#2B211E] flex items-center justify-center">
      {icon || <Sparkles className="w-5 h-5 text-[#8E7945]" />}
    </div>
    <h3 className="font-luxury-serif text-2xl text-[#2B211E] mb-2">{title}</h3>
    <p className="text-sm text-[#706862] mb-6 leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <LuxuryButton onClick={onAction} variant="primary">
        {actionLabel}
      </LuxuryButton>
    )}
  </div>
);

export const LuxurySkeleton: React.FC<{ className?: string }> = ({ className = 'h-6 w-full' }) => (
  <div className={`bg-[#E6E3DD] animate-pulse rounded-[8px] ${className}`.trim()} aria-hidden="true" />
);
