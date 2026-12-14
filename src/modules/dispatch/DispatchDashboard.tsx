import React, { useState } from 'react';
import { ProductionJobsPanel } from '../../components/ProductionJobsPanel';
import { OrderTypeBadge } from '../../components/OrderTypeBadge';
import { useOrder } from '../../context/OrderContext';
import { Order, DispatchRecord } from '../../types/order';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import {
  isOrderReadyForDispatch,
  isOrderDelivered,
  isOrderCancelled,
} from '../../utils/pipelineStage';
import {
  sortWorkQueueFCFS,
  isOrderCompletedArchive,
} from '../../utils/workQueueEngine';
import { 
  Package, 
  CheckCircle2, 
  Clock, 
  Flame, 
  Search, 
  Printer, 
  MessageSquare, 
  IndianRupee, 
  AlertTriangle,
  Send,
  Eye,
  CheckCheck
} from 'lucide-react';
import { DispatchHandoverModal } from './DispatchHandoverModal';
import { SinglePageCustomerReceipt } from '../../components/print/SinglePageCustomerReceipt';
import { sendWhatsAppNotification, generateOrderConfirmationWhatsAppMessage } from '../../services/whatsappService';

export const DispatchDashboard: React.FC = () => {
  const { savedOrders, recordDispatch, setSelectedDetailOrder, openWhatsAppModal } = useOrder();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'READY' | 'PENDING_BALANCE' | 'DELIVERED'>('READY');

  const [selectedOrderForHandover, setSelectedOrderForHandover] = useState<Order | null>(null);
  const [selectedOrderForPrint, setSelectedOrderForPrint] = useState<Order | null>(null);
  const [isHandoverModalOpen, setIsHandoverModalOpen] = useState(false);

  // Filter orders
  const filteredOrders = savedOrders.filter(ord => {
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      const match =
        ord.id.toLowerCase().includes(q) ||
        ord.customer.customerName.toLowerCase().includes(q) ||
        ord.customer.primaryPhone.includes(q) ||
        ord.serialNumber.toLowerCase().includes(q);
      if (!match) return false;
    }

    if (filterType === 'READY') return isOrderReadyForDispatch(ord);
    if (filterType === 'PENDING_BALANCE') return !isOrderCancelled(ord) && !isOrderCompletedArchive(ord) && (ord.billing.balanceAmount || 0) > 0;
    if (filterType === 'DELIVERED') return isOrderCompletedArchive(ord);
    return !isOrderCancelled(ord) && !isOrderCompletedArchive(ord);
  });

  // FCFS + Priority Override: P1 (Express) -> P2 (Urgent) -> P3 (Normal) -> FCFS (oldest createdAt first)
  const sortedOrders = sortWorkQueueFCFS(filteredOrders);

  // Top Metrics (strictly QC-gated ready queue + outstanding balances across active non-delivered orders)
  const readyOrders = savedOrders.filter((o) => isOrderReadyForDispatch(o));
  const readyCount = readyOrders.length;
  const deliveredCount = savedOrders.filter((o) => isOrderDelivered(o)).length;
  const totalBalanceDue = savedOrders
    .filter((o) => !isOrderCancelled(o) && !isOrderDelivered(o))
    .reduce((sum, o) => sum + (o.billing.balanceAmount || 0), 0);
  const expressReadyCount = readyOrders
    .filter((o) => o.billing.priority === 'Express').length;

  const handleOpenHandover = (ord: Order) => {
    setSelectedOrderForHandover(ord);
    setIsHandoverModalOpen(true);
  };

  const handleSendWhatsApp = (ord: Order) => {
    openWhatsAppModal(ord, 'READY_FOR_PICKUP');
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 flex flex-col gap-4">
      {/* Top Banner */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 sm:p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-bold uppercase text-[#4A3E2D] tracking-wider">
              Store Counter Operations
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[#111111] leading-tight">
              Dispatch, Trial Handover &amp; Counter Settlement
            </h1>
          </div>
        </div>
      </div>

      <ProductionJobsPanel department="DISPATCH" title="Dispatch & Delivery — Ready Production Jobs" />

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] shadow-2xs flex flex-col">
          <span className="text-xs font-semibold uppercase text-[#4A3E2D]">Ready for Customer Pickup</span>
          <span className="text-2xl font-bold text-[#111111] mt-1 tabular-nums">{readyCount}</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-red-200 shadow-2xs flex flex-col">
          <span className="text-xs font-semibold uppercase text-red-700">Pending Balance at Handover</span>
          <span className="text-2xl font-bold text-red-900 mt-1 tabular-nums">₹{totalBalanceDue.toLocaleString('en-IN')}</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] shadow-2xs flex flex-col">
          <span className="text-xs font-semibold uppercase text-[#8F702E] flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-[#8F702E]" />
            Express VIP Orders
          </span>
          <span className="text-2xl font-bold text-[#111111] mt-1 tabular-nums">{expressReadyCount}</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] shadow-2xs flex flex-col">
          <span className="text-xs font-semibold uppercase text-emerald-700">Completed &amp; Delivered</span>
          <span className="text-2xl font-bold text-emerald-900 mt-1 tabular-nums">{deliveredCount}</span>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Bill #, Customer Name, or Phone..."
            className="w-full !pl-10 pr-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg text-[14px] focus:outline-none focus:border-[#D6B66B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFilterType('READY')}
            className={`px-3 py-1.5 rounded-lg text-[13px] font-bold transition-all ${
              filterType === 'READY' ? 'bg-[#1A1710] text-white' : 'bg-[#F5EBD0] text-[#4A3E2D] hover:bg-[#F5EBD0]'
            }`}
          >
            Ready for Pickup ({readyCount})
          </button>
          <button
            onClick={() => setFilterType('PENDING_BALANCE')}
            className={`px-3 py-1.5 rounded-lg text-[13px] font-bold transition-all ${
              filterType === 'PENDING_BALANCE' ? 'bg-red-700 text-white' : 'bg-red-50 text-red-800 hover:bg-red-100'
            }`}
          >
            Balance Due
          </button>
          <button
            onClick={() => setFilterType('DELIVERED')}
            className={`px-3 py-1.5 rounded-lg text-[13px] font-bold transition-all ${
              filterType === 'DELIVERED' ? 'bg-[#1A1710] text-white' : 'bg-[#FFFDF7] text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            Delivered Archive ({deliveredCount})
          </button>
          <button
            onClick={() => setFilterType('ALL')}
            className={`px-3 py-1.5 rounded-lg text-[13px] font-bold transition-all ${
              filterType === 'ALL' ? 'bg-[#111111] text-white' : 'bg-[#F5EBD0] text-[#4A3E2D] hover:bg-[#F5EBD0]'
            }`}
          >
            All Orders
          </button>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px] table-auto">
            <thead>
              <tr className="bg-[#111111] text-white text-[11px] uppercase tracking-wider">
                <th className="py-2.5 px-2 font-bold">Priority</th>
                <th className="py-2.5 px-2 font-bold">Bill &amp; Token</th>
                <th className="py-2.5 px-2 font-bold">Customer</th>
                <th className="py-2.5 px-2 font-bold">Garments</th>
                <th className="py-2.5 px-2 font-bold">Due Date</th>
                <th className="py-2.5 px-2 font-bold text-right">Balance</th>
                <th className="py-2.5 px-2 font-bold text-center">Status</th>
                <th className="py-2.5 px-2 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8D8]">
              {sortedOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#4A3E2D] font-semibold">
                    No orders found matching the filter.
                  </td>
                </tr>
              ) : (
                sortedOrders.map((ord) => {
                  const isExpress = ord.billing.priority === 'Express';
                  const isUrgent = ord.billing.priority === 'Urgent';
                  const isDelivered = ord.status === 'DELIVERED';
                  const balance = ord.billing.balanceAmount || 0;

                  return (
                    <tr
                      key={ord.id}
                      className={`hover:bg-[#FFFDF7] transition-colors ${
                        isExpress ? 'bg-[#FFFDF7]/20' : ''
                      }`}
                    >
                      {/* Priority */}
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 text-[11px] font-black uppercase px-1.5 py-0.5 rounded ${
                          isExpress
                            ? 'bg-purple-100 text-purple-900 border border-purple-300'
                            : isUrgent
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-[#F5EBD0] text-[#111111]'
                        }`}>
                          {isExpress && <Flame className="w-3 h-3 text-purple-700 fill-purple-700" />}
                          {isUrgent && <Clock className="w-3 h-3 text-[#1A1710]" />}
                          {ord.billing.priority}
                        </span>
                      </td>

                      {/* Bill & Token */}
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="font-mono font-black text-[#111111]">#{ord.id}</span>
                          <OrderTypeBadge type={ord.cuttingOrderType} showUnclassified size="sm" />
                        </div>
                      </td>

                      {/* Customer */}
                      <td className="py-2.5 px-2 max-w-[140px]">
                        <strong className="text-[#111111] block truncate">{ord.customer.customerName}</strong>
                        <span className="text-[11px] text-[#4A3E2D] whitespace-nowrap">+91 {ord.customer.primaryPhone}</span>
                      </td>

                      {/* Garments */}
                      <td className="py-2.5 px-2 max-w-[150px]">
                        <div className="font-bold text-[#111111]">{ord.garmentSpecs.length} Pieces</div>
                        <div className="text-[11px] text-[#4A3E2D] truncate">
                          {ord.garmentSpecs.map(g => g.title).join(', ')}
                        </div>
                      </td>

                      {/* Due Date */}
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <strong className="text-emerald-800 block">{formatDateDDMMYYYY(ord.billing.dueDate)}</strong>
                      </td>

                      {/* Balance */}
                      <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">
                        {balance === 0 ? (
                          <span className="text-[#1A1710] font-bold inline-flex items-center justify-end gap-1 text-[12px]">
                            <CheckCheck className="w-4 h-4" /> Paid
                          </span>
                        ) : (
                          <div className="flex flex-col items-end">
                            <span className="text-red-700 font-extrabold text-[13px]">
                              ₹{balance.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[11px] text-[#4A3E2D]">Due</span>
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        {isDelivered ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-900 px-2 py-1 rounded-[8px] text-[11px] font-black uppercase">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#1A1710]" />
                            DELIVERED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-purple-100 text-purple-900 px-2 py-1 rounded-[8px] text-[11px] font-black uppercase">
                            <Package className="w-3.5 h-3.5 text-purple-700" />
                            Ready
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {!isDelivered ? (
                            <button
                              type="button"
                              onClick={() => handleOpenHandover(ord)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#1A1710] hover:bg-emerald-800 text-white font-black text-[12px] flex items-center gap-1 shadow-xs cursor-pointer"
                            >
                              <Package className="w-3.5 h-3.5" />
                              <span>Handover</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#4A3E2D] italic">Delivered</span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleSendWhatsApp(ord)}
                            className="p-1.5 text-[#1A1710] hover:bg-[#FFFDF7] rounded-lg cursor-pointer"
                            title="Send WhatsApp Ready Notification"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedDetailOrder(ord)}
                            className="p-1.5 text-[#4A3E2D] hover:text-[#111111] hover:bg-[#F5EBD0] rounded-lg cursor-pointer"
                            title="View Full Order Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Handover Modal */}
      {selectedOrderForHandover && (
        <DispatchHandoverModal
          key={selectedOrderForHandover.id}
          order={selectedOrderForHandover}
          isOpen={isHandoverModalOpen}
          onClose={() => setIsHandoverModalOpen(false)}
          onConfirmHandover={recordDispatch}
        />
      )}

    </div>
  );
};
