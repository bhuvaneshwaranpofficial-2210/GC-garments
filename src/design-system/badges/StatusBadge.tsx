import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, XCircle, Truck, Scissors, ShieldCheck } from 'lucide-react';

export type StatusDomain = 'order' | 'garment' | 'payment' | 'fulfillment' | 'priority';

const DOMAIN_STYLES: Record<string, { tone: string; icon?: React.ReactNode }> = {
  // Payment
  PAID: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 className="w-3 h-3" /> },
  PARTIALLY_PAID: { tone: 'bg-amber-50 text-amber-800 border-amber-200', icon: <Clock className="w-3 h-3" /> },
  UNPAID: { tone: 'bg-red-50 text-red-800 border-red-200', icon: <XCircle className="w-3 h-3" /> },
  PAYMENT_PENDING: { tone: 'bg-amber-50 text-amber-800 border-amber-200', icon: <Clock className="w-3 h-3" /> },
  REFUNDED: { tone: 'bg-slate-100 text-slate-700 border-slate-200' },

  // Priority
  URGENT: { tone: 'bg-red-50 text-red-800 border-red-200', icon: <AlertTriangle className="w-3 h-3" /> },
  HIGH: { tone: 'bg-amber-50 text-amber-800 border-amber-200', icon: <AlertTriangle className="w-3 h-3" /> },
  NORMAL: { tone: 'bg-slate-50 text-slate-700 border-slate-200' },

  // Order / Garment / Fulfilment
  NEW: { tone: 'bg-blue-50 text-blue-800 border-blue-200', icon: <Clock className="w-3 h-3" /> },
  CONFIRMED: { tone: 'bg-indigo-50 text-indigo-800 border-indigo-200', icon: <CheckCircle2 className="w-3 h-3" /> },
  CUTTING: { tone: 'bg-purple-50 text-purple-800 border-purple-200', icon: <Scissors className="w-3 h-3" /> },
  CUTTING_STARTED: { tone: 'bg-purple-50 text-purple-800 border-purple-200', icon: <Scissors className="w-3 h-3" /> },
  CUTTING_COMPLETED: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 className="w-3 h-3" /> },
  STITCHING: { tone: 'bg-violet-50 text-violet-800 border-violet-200' },
  STITCHING_STARTED: { tone: 'bg-violet-50 text-violet-800 border-violet-200' },
  QC: { tone: 'bg-sky-50 text-sky-800 border-sky-200', icon: <ShieldCheck className="w-3 h-3" /> },
  READY_FOR_QC: { tone: 'bg-sky-50 text-sky-800 border-sky-200', icon: <ShieldCheck className="w-3 h-3" /> },
  QC_PASSED: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 className="w-3 h-3" /> },
  READY_TO_SHIP: { tone: 'bg-teal-50 text-teal-800 border-teal-200', icon: <Truck className="w-3 h-3" /> },
  SHIPPED: { tone: 'bg-blue-50 text-blue-800 border-blue-200', icon: <Truck className="w-3 h-3" /> },
  DISPATCHED: { tone: 'bg-blue-50 text-blue-800 border-blue-200', icon: <Truck className="w-3 h-3" /> },
  DELIVERED: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 className="w-3 h-3" /> },
  COMPLETED: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 className="w-3 h-3" /> },
  CANCELLED: { tone: 'bg-red-50 text-red-800 border-red-200', icon: <XCircle className="w-3 h-3" /> },
  REWORK: { tone: 'bg-red-50 text-red-800 border-red-200', icon: <AlertTriangle className="w-3 h-3" /> },
  SENT_TO_ERP: { tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  NOT_SENT: { tone: 'bg-slate-50 text-slate-700 border-slate-200' },
};

export const StatusBadge: React.FC<{
  status: string;
  domain?: StatusDomain;
  className?: string;
}> = ({ status, domain, className = '' }) => {
  const key = String(status || 'UNKNOWN').toUpperCase().replace(/\s+/g, '_');
  const style = DOMAIN_STYLES[key] || { tone: 'bg-slate-50 text-slate-700 border-slate-200' };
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
