import React from 'react';
import { Order } from '../types/order';
import { OrderTypeBadge } from './OrderTypeBadge';
import { formatDateDDMMYYYY } from '../utils/dateFormat';
import { computeSlaAging, getOrderPipelineBucket } from '../utils/pipelineStage';
import { Calendar, IndianRupee, User, Scissors, Clock } from 'lucide-react';

interface OrderSummaryStripProps {
  order: Order;
  compact?: boolean;
  dark?: boolean;
}

export const OrderSummaryStrip: React.FC<OrderSummaryStripProps> = ({
  order,
  compact = false,
  dark = false,
}) => {
  const assignedTailor =
    order.garmentSpecs?.find((s) => s.stitchingDetails?.tailorName)?.stitchingDetails?.tailorName ||
    order.cuttingDetails?.assignedMaster ||
    'Unassigned';
  const balanceDue = Math.max(0, Number(order.billing?.balanceAmount ?? 0));
  const stageBucket = getOrderPipelineBucket(order);
  const sla = computeSlaAging(
    order.billing?.dueDate,
    order.createdAt || order.billing?.orderDate,
    stageBucket === 'DELIVERED'
  );

  const shellClass = dark
    ? 'bg-[#3B2B25] border-slate-700 text-white'
    : 'bg-white border-[#D7D1C9] text-[#2B211E]';
  const labelClass = dark ? 'text-slate-400' : 'text-[#706862]';

  return (
    <div
      className={`rounded-[10px] border ${shellClass} ${
        compact ? 'px-3.5 py-2.5 grid grid-cols-2 sm:grid-cols-4' : 'px-4 py-3 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7'
      } gap-3 items-center shadow-2xs`}
      data-testid="order-summary-strip"
    >
      <div className="min-w-0">
        <span className={`text-[10px] font-bold uppercase tracking-wider block ${labelClass}`}>
          Customer
        </span>
        <span className="text-xs font-bold truncate block mt-0.5 flex items-center gap-1">
          <User className="w-3 h-3 shrink-0 opacity-75" />
          <span className="truncate">{order.customer?.customerName || '—'}</span>
        </span>
      </div>

      <div className="min-w-0">
        <span className={`text-[10px] font-bold uppercase tracking-wider block ${labelClass}`}>
          Bill / R.NO
        </span>
        <span className="text-xs font-mono font-bold block mt-0.5 truncate">
          #{order.id} · {order.customer?.customerId || '—'}
        </span>
      </div>

      <div className="min-w-0">
        <span className={`text-[10px] font-bold uppercase tracking-wider block ${labelClass}`}>
          Order Type
        </span>
        <div className="mt-0.5">
          <OrderTypeBadge
            type={order.cuttingOrderType}
            showUnclassified
            variant={dark ? 'dark' : 'light'}
            size="sm"
          />
        </div>
      </div>

      <div className="min-w-0">
        <span className={`text-[10px] font-bold uppercase tracking-wider block ${labelClass}`}>
          Due Date
        </span>
        <span className="text-xs font-bold block mt-0.5 flex items-center gap-1 whitespace-nowrap">
          <Calendar className="w-3 h-3 shrink-0 opacity-75" />
          <span>{formatDateDDMMYYYY(order.billing?.dueDate)}</span>
        </span>
      </div>

      <div className="min-w-0">
        <span className={`text-[10px] font-bold uppercase tracking-wider block ${labelClass}`}>
          Current Stage
        </span>
        <span className="text-xs font-bold uppercase block mt-0.5 truncate">
          {String(order.status || stageBucket).replace(/_/g, ' ')}
        </span>
      </div>

      <div className="min-w-0">
        <span className={`text-[10px] font-bold uppercase tracking-wider block ${labelClass}`}>
          Assigned Master / Tailor
        </span>
        <span className="text-xs font-semibold block mt-0.5 truncate flex items-center gap-1">
          <Scissors className="w-3 h-3 shrink-0 opacity-75" />
          <span className="truncate">{assignedTailor}</span>
        </span>
      </div>

      <div className="min-w-0">
        <span className={`text-[10px] font-bold uppercase tracking-wider block ${labelClass}`}>
          Balance Due · SLA
        </span>
        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
          <span
            className={`text-xs font-bold tabular-nums flex items-center gap-0.5 ${
              balanceDue > 0
                ? dark
                  ? 'text-amber-300'
                  : 'text-red-700'
                : dark
                  ? 'text-emerald-300'
                  : 'text-emerald-700'
            }`}
          >
            <IndianRupee className="w-3 h-3" />
            {balanceDue.toLocaleString('en-IN')}
          </span>
          <span
            className={`text-[10px] font-bold px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 ${
              sla.severity === 'OVERDUE'
                ? 'bg-red-100 text-red-800'
                : sla.severity === 'DUE_TODAY' || sla.severity === 'DUE_SOON'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-[#E6E3DD] text-slate-700'
            }`}
          >
            <Clock className="w-2.5 h-2.5" />
            {sla.label}
          </span>
        </div>
      </div>
    </div>
  );
};
