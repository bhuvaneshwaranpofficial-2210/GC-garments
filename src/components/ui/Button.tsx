import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[#1E293B] hover:bg-[#0F172A] text-white border border-transparent shadow-2xs',
  secondary: 'bg-[#F8FAFC] hover:bg-[#E2E8F0]/70 text-[#0F172A] border border-[#E2E8F0]',
  outline: 'bg-white hover:bg-[#F8FAFC] text-[#1E293B] border border-[#1E293B]',
  ghost: 'bg-transparent hover:bg-[#F8FAFC] text-[#0F172A] border border-transparent',
  destructive: 'bg-rose-600 hover:bg-rose-700 text-white border border-transparent shadow-2xs',
  link: 'bg-transparent text-[#1E293B] hover:text-[#0F172A] underline-offset-4 hover:underline border border-transparent px-0',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs gap-1.5 rounded-[8px]',
  md: 'h-10 px-4 text-xs sm:text-sm gap-2 rounded-[8px]',
  lg: 'h-11 px-5 text-sm gap-2 rounded-[8px]',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const isDisabled = disabled || loading;
  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E293B] ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  );
};

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const ICON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'w-[34px] h-[34px] rounded-[8px]',
  md: 'w-9 h-9 rounded-[8px]',
  lg: 'w-[38px] h-[38px] rounded-[8px]',
};

export const IconButton: React.FC<IconButtonProps> = ({
  label,
  variant = 'ghost',
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    aria-label={label}
    title={label}
    className={`inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E293B] ${VARIANT_CLASSES[variant]} ${ICON_SIZE_CLASSES[size]} ${className}`}
    {...rest}
  >
    {children}
  </button>
);
