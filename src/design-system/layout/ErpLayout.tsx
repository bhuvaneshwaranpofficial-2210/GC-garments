import React from 'react';
import { Inbox, Loader2 } from 'lucide-react';

export const ERPPageLayout: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6 ${className}`}>
    {children}
  </div>
);

export const ERPPageHeader: React.FC<{
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
  toolbar?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, eyebrow, actions, toolbar, className = '' }) => (
  <div className={`bg-white border border-[#EFE8D8] rounded-[12px] p-5 shadow-2xs space-y-4 ${className}`}>
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#4A3E2D] mb-1 truncate">
            {eyebrow}
          </p>
        )}
        <h1 className="text-xl sm:text-2xl font-bold text-[#080808] tracking-tight truncate">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-[#4A3E2D] mt-0.5">{subtitle}</p>}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
    {toolbar && (
      <div className="pt-4 border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3">
        {toolbar}
      </div>
    )}
  </div>
);

export const ERPPageToolbar: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}>
    {children}
  </div>
);

export const ERPSection: React.FC<{
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, actions, children, className = '' }) => (
  <section className={`space-y-4 ${className}`}>
    {(title || actions) && (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          {title && <h2 className="text-lg font-bold text-[#080808] tracking-tight">{title}</h2>}
          {subtitle && <p className="text-xs sm:text-sm text-[#4A3E2D] mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
    )}
    {children}
  </section>
);

export const ERPCard: React.FC<{
  children: React.ReactNode;
  noPadding?: boolean;
  className?: string;
}> = ({ children, noPadding = false, className = '' }) => (
  <div
    className={`bg-white border border-[#EFE8D8] rounded-[12px] shadow-2xs ${
      noPadding ? '' : 'p-5'
    } ${className}`}
  >
    {children}
  </div>
);

export type ERPButtonVariant = 'primary' | 'dark' | 'secondary' | 'success' | 'warning' | 'danger' | 'ghost';
export type ERPButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ERPButtonVariant, string> = {
  primary: 'bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] border border-transparent shadow-2xs',
  dark: 'bg-[#111111] hover:bg-[#1A1710] text-white border border-transparent shadow-2xs',
  secondary: 'bg-white hover:bg-[#FFFDF7] text-[#080808] border border-[#EFE8D8]',
  success: 'bg-[#16A34A] hover:bg-[#15803D] text-white border border-transparent shadow-2xs',
  warning: 'bg-[#D97706] hover:bg-[#B45309] text-white border border-transparent shadow-2xs',
  danger: 'bg-[#DC2626] hover:bg-[#B91C1C] text-white border border-transparent shadow-2xs',
  ghost: 'bg-transparent hover:bg-[#F5EBD0] text-[#111111] border border-transparent',
};

const SIZE_CLASSES: Record<ERPButtonSize, string> = {
  sm: 'h-9 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-sm',
};

export interface ERPButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ERPButtonVariant;
  size?: ERPButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

export const ERPButton: React.FC<ERPButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    disabled={disabled || loading}
    className={`inline-flex items-center justify-center gap-2 rounded-[8px] font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
    {...rest}
  >
    {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : icon}
    {children}
  </button>
);

export const ERPFilterBar: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`bg-white border border-[#EFE8D8] rounded-[10px] p-4 flex flex-wrap items-center gap-3 shadow-2xs ${className}`}
  >
    {children}
  </div>
);

export const ERPEmptyState: React.FC<{
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, description, icon, action, className = '' }) => (
  <div className={`bg-white border border-[#EFE8D8] rounded-[10px] p-10 text-center space-y-2.5 ${className}`}>
    <div className="w-10 h-10 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] text-[#111111] flex items-center justify-center mx-auto">
      {icon || <Inbox className="w-5 h-5" />}
    </div>
    <h3 className="text-base font-bold text-[#111111]">{title}</h3>
    {description && <p className="text-sm text-[#4A3E2D] max-w-md mx-auto">{description}</p>}
    {action && <div className="pt-2">{action}</div>}
  </div>
);
