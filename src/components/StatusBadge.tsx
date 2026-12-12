import React from 'react';

const STATUS_COLOURS: Record<string, string> = {
  CUTTING: 'bg-[#FDF3E2] text-[#D58A24] border-[#D58A24]/40',
  READY_FOR_CUTTING: 'bg-[#FDF3E2] text-[#D58A24] border-[#D58A24]/40',
  IN_CUTTING: 'bg-[#FDF3E2] text-[#D58A24] border-[#D58A24]/40',
  CUTTING_COMPLETED: 'bg-[#F5EBD0] text-[#8F702E] border-[#D6B66B]',
  STITCHING: 'bg-[#EBF2FC] text-[#2458A6] border-[#2458A6]/35',
  IN_STITCHING: 'bg-[#EBF2FC] text-[#2458A6] border-[#2458A6]/35',
  STITCHING_IN_PROGRESS: 'bg-[#EBF2FC] text-[#2458A6] border-[#2458A6]/35',
  IN_PROGRESS: 'bg-[#EBF2FC] text-[#2458A6] border-[#2458A6]/35',
  QC: 'bg-[#F5EBD0] text-[#8F702E] border-[#D6B66B]',
  READY_FOR_QC: 'bg-[#F5EBD0] text-[#8F702E] border-[#D6B66B]',
  IN_QC: 'bg-[#F5EBD0] text-[#8F702E] border-[#D6B66B]',
  DISPATCH: 'bg-[#FDF3E2] text-[#D58A24] border-[#D58A24]/40',
  READY_FOR_DISPATCH: 'bg-[#FDF3E2] text-[#D58A24] border-[#D58A24]/40',
  READY_FOR_TRIAL: 'bg-[#FDF3E2] text-[#D58A24] border-[#D58A24]/40',
  DELIVERED: 'bg-[#E7F6EE] text-[#105C3B] border-[#168451]/40',
  COMPLETED: 'bg-[#E7F6EE] text-[#105C3B] border-[#168451]/40',
  PAID: 'bg-[#E7F6EE] text-[#105C3B] border-[#168451]/40',
  ACTIVE: 'bg-[#E7F6EE] text-[#105C3B] border-[#168451]/40',
  IN_STOCK: 'bg-[#E7F6EE] text-[#105C3B] border-[#168451]/40',
  PARTIAL: 'bg-[#FDF3E2] text-[#D58A24] border-[#D58A24]/40',
  PARTIALLY_PAID: 'bg-[#FDF3E2] text-[#D58A24] border-[#D58A24]/40',
  LOW_STOCK: 'bg-[#FDF3E2] text-[#D58A24] border-[#D58A24]/40',
  CREDIT_AUTHORIZED: 'bg-[#EBF2FC] text-[#2458A6] border-[#2458A6]/35',
  UNPAID: 'bg-[#FCE8EB] text-[#B42335] border-[#B42335]/40',
  OVERDUE: 'bg-[#FCE8EB] text-[#B42335] border-[#B42335]/40',
  OUT_OF_STOCK: 'bg-[#FCE8EB] text-[#B42335] border-[#B42335]/40',
  CANCELLED: 'bg-[#FCE8EB] text-[#B42335] border-[#B42335]/40',
  ON_HOLD: 'bg-[#FCE8EB] text-[#B42335] border-[#B42335]/40',
  INACTIVE: 'bg-[#FFFDF7] text-[#4A3E2D] border-[#D6B66B]',
  NEW: 'bg-[#F5EBD0] text-[#8F702E] border-[#D6B66B]',
  PENDING: 'bg-[#F5EBD0] text-[#8F702E] border-[#D6B66B]',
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
      className={`inline-flex items-center h-[24px] px-2.5 rounded-[5px] text-[11px] font-bold uppercase tracking-wide border whitespace-nowrap leading-none ${
        STATUS_COLOURS[key] ?? 'bg-[#F5EBD0] text-[#8F702E] border-[#D6B66B]'
      } ${className}`}
    >
      {label}
    </span>
  );
};
