import React from 'react';
import { CuttingOrderType } from '../types/order';

interface OrderTypeBadgeProps {
  type?: CuttingOrderType | null;
  showUnclassified?: boolean;
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Consistent order cutting workspace badge displayed across Front Desk, Orders, Cutting, and Production screens.
 */
export const OrderTypeBadge: React.FC<OrderTypeBadgeProps> = ({
  type,
  showUnclassified = false,
  variant = 'light',
  size = 'sm',
  className = '',
}) => {
  const normalized = type === 'BLOUSE' || type === 'KURTHI' ? type : null;
  if (!normalized && !showUnclassified) {
    return null;
  }

  const sizeClass =
    size === 'md'
      ? 'px-3 py-1 text-xs gap-1.5'
      : 'px-2 py-0.5 text-[11px] gap-1';

  if (normalized === 'BLOUSE') {
    const toneClass =
      variant === 'dark'
        ? 'bg-red-600 text-white border-red-500'
        : 'bg-rose-50 text-rose-800 border-rose-200';
    return (
      <span
        className={`inline-flex items-center rounded-[6px] border font-bold uppercase tracking-wider whitespace-nowrap ${sizeClass} ${toneClass} ${className}`}
        title="Order Workspace Type: BLOUSE"
      >
        <span className={`erp-dot w-1.5 h-1.5 rounded-full ${variant === 'dark' ? 'bg-white' : 'bg-rose-600'}`} />
        <span>BLOUSE</span>
      </span>
    );
  }

  if (normalized === 'KURTHI') {
    const toneClass =
      variant === 'dark'
        ? 'bg-[#D6B66B] text-[#080808] border-[#B89545]'
        : 'bg-[#F5EBD0] text-blue-800 border-[#D58A24]/40';
    return (
      <span
        className={`inline-flex items-center rounded-[6px] border font-bold uppercase tracking-wider whitespace-nowrap ${sizeClass} ${toneClass} ${className}`}
        title="Order Workspace Type: KURTHI"
      >
        <span className={`erp-dot w-1.5 h-1.5 rounded-full ${variant === 'dark' ? 'bg-white' : 'bg-[#B89545]'}`} />
        <span>KURTHI</span>
      </span>
    );
  }

  const fallbackClass =
    variant === 'dark'
      ? 'bg-amber-600 text-white border-amber-500'
      : 'bg-amber-50 text-amber-800 border-amber-300';

  return (
    <span
      className={`inline-flex items-center rounded-[6px] border font-bold uppercase tracking-wider whitespace-nowrap ${sizeClass} ${fallbackClass} ${className}`}
      title="Historical order without BLOUSE or KURTHI workspace classification"
    >
      <span className={`erp-dot w-1.5 h-1.5 rounded-full ${variant === 'dark' ? 'bg-white' : 'bg-amber-600'}`} />
      <span>UNCLASSIFIED</span>
    </span>
  );
};
