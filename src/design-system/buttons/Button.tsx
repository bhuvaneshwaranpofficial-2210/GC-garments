import React from 'react';
import { ArrowLeft, X, Eye, EyeOff, Loader2 } from 'lucide-react';
import { WorkspaceTheme, WORKSPACE_THEMES } from '../tokens/theme';

interface BaseButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  theme?: WorkspaceTheme;
  loading?: boolean;
  icon?: React.ReactNode;
}

const BASE_CLS =
  'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[8px] text-xs font-semibold tracking-wide transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2';

export const PrimaryButton: React.FC<BaseButtonProps> = ({
  theme = 'erp',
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
    className={`${BASE_CLS} ${WORKSPACE_THEMES[theme].primaryBtn} ${WORKSPACE_THEMES[theme].ring} ${className}`}
    {...rest}
  >
    {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : icon}
    <span>{children}</span>
  </button>
);

export const SecondaryButton: React.FC<BaseButtonProps> = ({
  theme = 'erp',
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
    className={`${BASE_CLS} ${WORKSPACE_THEMES[theme].secondaryBtn} ${WORKSPACE_THEMES[theme].ring} ${className}`}
    {...rest}
  >
    {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : icon}
    <span>{children}</span>
  </button>
);

export const OutlineButton: React.FC<BaseButtonProps> = ({
  theme = 'erp',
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
    className={`${BASE_CLS} bg-white border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC] ${WORKSPACE_THEMES[theme].ring} ${className}`}
    {...rest}
  >
    {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : icon}
    <span>{children}</span>
  </button>
);

export const GhostButton: React.FC<BaseButtonProps> = ({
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
    className={`${BASE_CLS} bg-transparent hover:bg-slate-100 text-[#0F172A] ${className}`}
    {...rest}
  >
    {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : icon}
    <span>{children}</span>
  </button>
);

export const DangerButton: React.FC<BaseButtonProps> = ({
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
    className={`${BASE_CLS} bg-red-600 hover:bg-red-700 text-white focus:ring-red-400/40 ${className}`}
    {...rest}
  >
    {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : icon}
    <span>{children}</span>
  </button>
);

export const IconButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }
> = ({ label, children, className = '', type = 'button', ...rest }) => (
  <button
    type={type}
    aria-label={label}
    title={label}
    className={`inline-flex items-center justify-center w-9 h-9 rounded-[8px] border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] transition-colors cursor-pointer disabled:opacity-50 ${className}`}
    {...rest}
  >
    {children}
  </button>
);

export const BackButton: React.FC<{
  label?: string;
  onClick: () => void;
  className?: string;
}> = ({ label = 'Back', onClick, className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] cursor-pointer ${className}`}
  >
    <ArrowLeft className="w-3.5 h-3.5" />
    <span>{label}</span>
  </button>
);

export const CloseButton: React.FC<{
  onClick: () => void;
  label?: string;
  className?: string;
}> = ({ onClick, label = 'Close dialog', className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    className={`inline-flex items-center justify-center w-8 h-8 rounded-[8px] hover:bg-slate-100 text-[#64748B] hover:text-[#0F172A] transition-colors cursor-pointer ${className}`}
  >
    <X className="w-4 h-4" />
  </button>
);

export const PasswordVisibilityButton: React.FC<{
  visible: boolean;
  onToggle: () => void;
  className?: string;
}> = ({ visible, onToggle, className = '' }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={visible ? 'Hide password' : 'Show password'}
    title={visible ? 'Hide password' : 'Show password'}
    className={`inline-flex items-center justify-center w-9 h-9 rounded-[6px] text-[#64748B] hover:text-[#0F172A] cursor-pointer ${className}`}
  >
    {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
  </button>
);
