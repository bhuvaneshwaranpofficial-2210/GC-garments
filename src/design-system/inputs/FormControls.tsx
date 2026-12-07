import React from 'react';
import { Search, AlertCircle } from 'lucide-react';
import { WorkspaceTheme, WORKSPACE_THEMES } from '../tokens/theme';

export const InlineFieldError: React.FC<{ error?: string | null }> = ({ error }) =>
  error ? (
    <p className="mt-1 text-[11px] font-medium text-red-600 flex items-center gap-1" role="alert">
      <AlertCircle className="w-3 h-3 shrink-0" />
      <span>{error}</span>
    </p>
  ) : null;

export const FormErrorSummary: React.FC<{ error?: string | null; onRetry?: () => void }> = ({
  error,
  onRetry,
}) =>
  error ? (
    <div
      role="alert"
      className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center justify-between gap-3"
    >
      <span className="flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error}</span>
      </span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-2.5 py-1 rounded bg-white border border-red-300 text-red-800 hover:bg-red-100 text-[11px] font-bold cursor-pointer shrink-0"
        >
          Retry
        </button>
      )}
    </div>
  ) : null;

export const FormField: React.FC<{
  label: string;
  required?: boolean;
  error?: string | null;
  hint?: string;
  children: React.ReactNode;
}> = ({ label, required, error, hint, children }) => (
  <div>
    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#706862] mb-1.5">
      {label}
      {required && <span className="text-red-600 ml-0.5">*</span>}
    </label>
    {children}
    {hint && !error && <p className="mt-1 text-[11px] text-[#706862]">{hint}</p>}
    <InlineFieldError error={error} />
  </div>
);

export const SearchInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  theme?: WorkspaceTheme;
  className?: string;
}> = ({ value, onChange, placeholder = 'Search...', theme = 'erp', className = '' }) => (
  <div className={`relative ${className}`}>
    <Search className="w-4 h-4 text-[#706862] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`w-full h-10 !pl-9 pr-3 text-xs sm:text-sm bg-white border border-[#D7D1C9] rounded-[10px] focus:outline-none focus:ring-2 ${WORKSPACE_THEMES[theme].ring}`}
    />
  </div>
);

export const FilterBar: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div
    className={`flex flex-wrap items-center gap-3 p-4 bg-white border border-[#D7D1C9] rounded-[12px] ${className}`}
  >
    {children}
  </div>
);

export const DatePicker: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { theme?: WorkspaceTheme }
> = ({ theme = 'erp', className = '', ...rest }) => (
  <input
    type="date"
    className={`h-10 px-3 text-xs sm:text-sm bg-white border border-[#D7D1C9] rounded-[10px] focus:outline-none focus:ring-2 ${WORKSPACE_THEMES[theme].ring} ${className}`}
    {...rest}
  />
);
