import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, XCircle, Truck, Scissors, ShieldCheck } from 'lucide-react';

export type StatusDomain = 'order' | 'garment' | 'payment' | 'fulfillment' | 'priority';

const DOMAIN_STYLES: Record<string, { tone: string; icon?: React.ReactNode }> = {
  // Payment
  PAID: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 className="w-3 h-3" /> },
  PARTIALLY_PAID: { tone: 'bg-amber-50 text-amber-800 border-amber-200', icon: <Clock className="w-3 h-3" /> },
  UNPAID: { tone: 'bg-red-50 text-red-800 border-red-200', icon: <XCircle className="w-3 h-3" /> },
  PAYMENT_PENDING: { tone: 'bg-amber-50 text-amber-800 border-amber-200', icon: <Clock className="w-3 h-3" /> },
  REFUNDED: { tone: 'bg-[#F5EBD0] text-[#080808] border-[#EFE8D8]' },

  // Priority
  URGENT: { tone: 'bg-red-50 text-red-800 border-red-200', icon: <AlertTriangle className="w-3 h-3" /> },
  HIGH: { tone: 'bg-amber-50 text-amber-800 border-amber-200', icon: <AlertTriangle className="w-3 h-3" /> },
  NORMAL: { tone: 'bg-[#FFFDF7] text-[#4A3E2D] border-[#EFE8D8]' },

  // Order / Garment / Fulfilment
  NEW: { tone: 'bg-[#F5EBD0] text-[#8F702E] border-[#D58A24]/45', icon: <Clock className="w-3 h-3" /> },
  CONFIRMED: { tone: 'bg-[#F6EFE0] text-[#8C621D] border-[#D6B66B]/50', icon: <CheckCircle2 className="w-3 h-3" /> },
  CUTTING: { tone: 'bg-[#F5EBD0] text-[#8F702E] border-[#D58A24]/45', icon: <Scissors className="w-3 h-3" /> },
  CUTTING_STARTED: { tone: 'bg-[#F5EBD0] text-[#8F702E] border-[#D58A24]/45', icon: <Scissors className="w-3 h-3" /> },
  CUTTING_COMPLETED: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 className="w-3 h-3" /> },
  STITCHING: { tone: 'bg-[#F6EFE0] text-[#8C621D] border-[#D6B66B]/50' },
  STITCHING_STARTED: { tone: 'bg-[#F6EFE0] text-[#8C621D] border-[#D6B66B]/50' },
  QC: { tone: 'bg-[#FFFDF7] text-[#111111] border-[#D6B66B]', icon: <ShieldCheck className="w-3 h-3" /> },
  READY_FOR_QC: { tone: 'bg-[#FFFDF7] text-[#111111] border-[#D6B66B]', icon: <ShieldCheck className="w-3 h-3" /> },
  QC_PASSED: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 className="w-3 h-3" /> },
  READY_TO_SHIP: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <Truck className="w-3 h-3" /> },
  SHIPPED: { tone: 'bg-[#F5EBD0] text-[#111111] border-[#D6B66B]', icon: <Truck className="w-3 h-3" /> },
  DISPATCHED: { tone: 'bg-[#F5EBD0] text-[#111111] border-[#D6B66B]', icon: <Truck className="w-3 h-3" /> },
  DELIVERED: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 className="w-3 h-3" /> },
  COMPLETED: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 className="w-3 h-3" /> },
  CANCELLED: { tone: 'bg-red-50 text-red-800 border-red-200', icon: <XCircle className="w-3 h-3" /> },
  REWORK: { tone: 'bg-red-50 text-red-800 border-red-200', icon: <AlertTriangle className="w-3 h-3" /> },
  SENT_TO_ERP: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  NOT_SENT: { tone: 'bg-[#FFFDF7] text-[#4A3E2D] border-[#EFE8D8]' },
};

export const StatusBadge: React.FC<{
  status: string;
  domain?: StatusDomain;
  className?: string;
}> = ({ status, domain, className = '' }) => {
  const key = String(status || 'UNKNOWN').toUpperCase().replace(/\s+/g, '_');
  const style = DOMAIN_STYLES[key] || { tone: 'bg-[#FFFDF7] text-[#4A3E2D] border-[#EFE8D8]' };
  const label = String(status || 'Unknown').replace(/_/g, ' ');

  return (
    <span
      data-status-domain={domain}
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] text-[11px] font-semibold border whitespace-nowrap ${style.tone} ${className}`}
    >
      {style.icon}
      <span>{label}</span>
    </span>
  );
};
