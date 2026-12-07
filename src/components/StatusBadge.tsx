import React from 'react';

const STATUS_COLOURS: Record<string, string> = {
  CUTTING: 'bg-amber-100 text-amber-800 border-amber-200',
  READY_FOR_CUTTING: 'bg-amber-100 text-amber-800 border-amber-200',
  IN_CUTTING: 'bg-amber-100 text-amber-800 border-amber-200',
  CUTTING_COMPLETED: 'bg-amber-50 text-amber-900 border-amber-200',
  STITCHING: 'bg-blue-100 text-blue-800 border-blue-200',
  IN_STITCHING: 'bg-blue-100 text-blue-800 border-blue-200',
  STITCHING_IN_PROGRESS: 'bg-blue-100 text-blue-800 border-blue-200',
  IN_PROGRESS: 'bg-blue-100 text-blue-800 border-blue-200',
  QC: 'bg-purple-100 text-purple-800 border-purple-200',
  READY_FOR_QC: 'bg-purple-100 text-purple-800 border-purple-200',
  IN_QC: 'bg-purple-100 text-purple-800 border-purple-200',
  DISPATCH: 'bg-orange-100 text-orange-800 border-orange-200',
  READY_FOR_DISPATCH: 'bg-orange-100 text-orange-800 border-orange-200',
  READY_FOR_TRIAL: 'bg-orange-100 text-orange-800 border-orange-200',
  DELIVERED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  COMPLETED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PAID: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  ACTIVE: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  IN_STOCK: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PARTIAL: 'bg-amber-100 text-amber-800 border-amber-200',
  PARTIALLY_PAID: 'bg-amber-100 text-amber-800 border-amber-200',
  LOW_STOCK: 'bg-amber-100 text-amber-800 border-amber-200',
  CREDIT_AUTHORIZED: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  UNPAID: 'bg-red-100 text-red-800 border-red-200',
  OVERDUE: 'bg-red-100 text-red-800 border-red-200',
  OUT_OF_STOCK: 'bg-red-100 text-red-800 border-red-200',
  CANCELLED: 'bg-red-100 text-red-800 border-red-200',
  ON_HOLD: 'bg-rose-100 text-rose-800 border-rose-200',
  INACTIVE: 'bg-[#E6E3DD] text-slate-600 border-[#D7D1C9]',
  NEW: 'bg-[#E6E3DD] text-slate-700 border-[#D7D1C9]',
  PENDING: 'bg-[#E6E3DD] text-slate-700 border-[#D7D1C9]',
};

export const StatusBadge: React.FC<{ status: string; label?: string; className?: string }> = ({
  status,
  label: customLabel,
  className = '',
}) => {
  const key = String(status || 'NEW').trim().toUpperCase();
  const label = customLabel || key.replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-[10.5px] font-bold uppercase tracking-wide border whitespace-nowrap ${
        STATUS_COLOURS[key] ?? 'bg-[#E6E3DD] text-slate-700 border-[#D7D1C9]'
      } ${className}`}
    >
      {label}
    </span>
  );
};
