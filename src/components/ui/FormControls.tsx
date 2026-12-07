import React from 'react';
import { Search, X } from 'lucide-react';

const BASE_INPUT_CLASSES =
  'w-full h-[42px] px-[13px] text-sm bg-white text-[#2B211E] border rounded-[8px] transition-colors placeholder:text-[#706862]/60 focus:outline-none focus:ring-2 focus:ring-[#3B2B25]/20 focus:border-[#3B2B25] disabled:bg-[#F0EFEB] disabled:opacity-60 disabled:cursor-not-allowed';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input: React.FC<InputProps> = ({ hasError, className = '', ...rest }) => (
  <input
    aria-invalid={hasError || undefined}
    className={`${BASE_INPUT_CLASSES} ${hasError ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-200' : 'border-[#DADDE2]'} ${className}`}
    {...rest}
  />
);

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select: React.FC<SelectProps> = ({ hasError, className = '', children, ...rest }) => (
  <select
    aria-invalid={hasError || undefined}
    className={`${BASE_INPUT_CLASSES} ${hasError ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-200' : 'border-[#DADDE2]'} ${className}`}
    {...rest}
  >
    {children}
  </select>
);

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea: React.FC<TextareaProps> = ({ hasError, rows = 3, className = '', ...rest }) => (
  <textarea
    rows={rows}
    aria-invalid={hasError || undefined}
    className={`w-full px-[13px] py-2.5 text-sm bg-white text-[#2B211E] border rounded-[8px] transition-colors placeholder:text-[#706862]/60 focus:outline-none focus:ring-2 focus:ring-[#3B2B25]/20 focus:border-[#3B2B25] disabled:bg-[#F0EFEB] disabled:opacity-60 ${hasError ? 'border-rose-500' : 'border-[#DADDE2]'} ${className}`}
    {...rest}
  />
);

export interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  onClear?: () => void;
  label?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onClear,
  label = 'Search',
  className = '',
  ...rest
}) => (
  <div className={`relative flex items-center ${className}`}>
    <Search className="w-4 h-4 text-[#706862] absolute left-3.5 pointer-events-none" />
    <input
      type="search"
      aria-label={label}
      value={value}
      className={`${BASE_INPUT_CLASSES} border-[#D7D1C9] !pl-10 pr-8`}
      {...rest}
    />
    {value && onClear && (
      <button
        type="button"
        onClick={onClear}
        aria-label="Clear search"
        className="absolute right-2 p-1 text-[#706862] hover:text-[#2B211E] cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  description?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  htmlFor,
  required,
  description,
  error,
  children,
  className = '',
}) => (
  <div className={`space-y-1 ${className}`}>
    <label htmlFor={htmlFor} className="block text-xs font-semibold text-[#2B211E]">
      {label}
      {required && <span className="text-rose-600 ml-0.5">*</span>}
    </label>
    {description && <p className="text-[11px] text-[#706862]">{description}</p>}
    {children}
    {error && (
      <p role="alert" className="text-xs text-rose-600 font-medium">
        {error}
      </p>
    )}
  </div>
);
