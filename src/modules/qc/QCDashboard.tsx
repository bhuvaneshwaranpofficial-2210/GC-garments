import React, { useState } from 'react';
import { ProductionJobsPanel } from '../../components/ProductionJobsPanel';
import { OrderTypeBadge } from '../../components/OrderTypeBadge';
import { useOrder } from '../../context/OrderContext';
import { Order, GarmentSpecification, QCInspectionRecord } from '../../types/order';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { isPieceEligibleForQc } from '../../utils/pipelineStage';
import {
  isQcPieceArchived,
  sortQueueItemsFCFS,
} from '../../utils/workQueueEngine';
import { 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  RotateCcw, 
  Flame, 
  Clock, 
  Calendar, 
  Search, 
  Filter, 
  Printer, 
  Ruler, 
  Scissors, 
  ArrowRight,
  Eye,
  MessageSquare
} from 'lucide-react';
import { sortProductionQueue } from '../../utils/capacityEngine';
import { QCInspectionModal } from './QCInspectionModal';
import { GarmentWorksheets } from '../../components/print/GarmentWorksheets';

export const QCDashboard: React.FC = () => {
  const { savedOrders, updateQCStatus, setSelectedDetailOrder, openWhatsAppModal } = useOrder();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'PENDING' | 'EXPRESS' | 'URGENT' | 'REWORK' | 'PASSED'>('ALL');

  // Modal states
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [selectedGarmentIdx, setSelectedGarmentIdx] = useState<number>(0);
  const [isInspectionModalOpen, setIsInspectionModalOpen] = useState(false);
  const [isWorksheetsOpen, setIsWorksheetsOpen] = useState(false);
  const [worksheetOrder, setWorksheetOrder] = useState<Order | null>(null);

  // Flatten pieces eligible for QC OR archived passed QC pieces (for QC Archive tab)
  const allQCItems: { order: Order; spec: GarmentSpecification; index: number }[] = [];

  savedOrders.forEach(ord => {
    ord.garmentSpecs.forEach((spec, idx) => {
      if (isPieceEligibleForQc(ord, spec) || isQcPieceArchived(ord, spec)) {
        allQCItems.push({ order: ord, spec, index: idx });
      }
    });
  });

  // Sort queue by FCFS + Priority Override: P1 (Express) -> P2 (Urgent) -> P3 (Normal) -> FCFS (oldest createdAt first)
  const sortedItems = sortQueueItemsFCFS(allQCItems, (item) => item.order, undefined, (item) => item.index);

  // Filter items (Active QC queue automatically excludes passed/archived QC pieces; PASSED tab = QC Archive)
  const filteredItems = sortedItems.filter(({ order, spec }) => {
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      const matchSearch =
        order.id.toLowerCase().includes(q) ||
        order.customer.customerName.toLowerCase().includes(q) ||
        order.customer.primaryPhone.includes(q) ||
        spec.title.toLowerCase().includes(q) ||
        (spec.stitchingDetails?.tailorName || '').toLowerCase().includes(q);
      if (!matchSearch) return false;
    }

    const qcStatus = spec.qcDetails?.status || 'PENDING';
    const isArchived = isQcPieceArchived(order, spec);

    if (filterType === 'PASSED') return isArchived;
    if (isArchived) return false;

    if (filterType === 'PENDING') return qcStatus === 'PENDING';
    if (filterType === 'EXPRESS') return order.billing.priority === 'Express';
    if (filterType === 'URGENT') return order.billing.priority === 'Urgent';
    if (filterType === 'REWORK') return qcStatus === 'REWORK_REQUIRED';
    return true;
  });

  // Top Metrics (active non-archived counts match the ALL/PENDING/REWORK/EXPRESS tabs)
  const activeQCItems = allQCItems.filter(i => !isQcPieceArchived(i.order, i.spec));
  const totalCount = activeQCItems.length;
  const passedCount = allQCItems.filter(i => isQcPieceArchived(i.order, i.spec)).length;
  const reworkCount = activeQCItems.filter(i => i.spec.qcDetails?.status === 'REWORK_REQUIRED').length;
  const pendingCount = activeQCItems.filter(i => !i.spec.qcDetails || i.spec.qcDetails.status === 'PENDING').length;
  const expressCount = activeQCItems.filter(i => i.order.billing.priority === 'Express').length;

  const handleOpenInspection = (ord: Order, idx: number) => {
    setSelectedOrder(ord);
    setSelectedGarmentIdx(idx);
    setIsInspectionModalOpen(true);
  };

  const handleOpenWorksheet = (ord: Order) => {
    setWorksheetOrder(ord);
    setIsWorksheetsOpen(true);
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 flex flex-col gap-4">
      {/* Top Banner */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 sm:p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-bold uppercase text-[#4A3E2D] tracking-wider">
              Giriraj Garments Workshop Operations
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[#111111] leading-tight">
              Quality Control (QC), Fitting Audit &amp; Alterations
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs bg-emerald-50 text-emerald-800 font-semibold px-3 py-1.5 rounded-[8px] border border-emerald-200">
            Audit Tolerance: ±0.25&quot; (6mm)
          </span>
        </div>
      </div>

      <ProductionJobsPanel department="QC" title="Quality Control (QC) — Active Production Jobs" />

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] shadow-2xs flex flex-col">
          <span className="text-xs font-semibold uppercase text-[#4A3E2D]">Total Pieces in Queue</span>
          <span className="text-2xl font-bold text-[#111111] mt-1 tabular-nums">{totalCount}</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] shadow-2xs flex flex-col">
          <span className="text-xs font-semibold uppercase text-amber-700">Pending Inspection</span>
          <span className="text-2xl font-bold text-amber-900 mt-1 tabular-nums">{pendingCount}</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] shadow-2xs flex flex-col">
          <span className="text-xs font-semibold uppercase text-emerald-700">Passed (Ready for Pickup)</span>
          <span className="text-2xl font-bold text-emerald-900 mt-1 tabular-nums">{passedCount}</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-red-200 shadow-2xs flex flex-col">
          <span className="text-xs font-semibold uppercase text-red-700">Rework Required</span>
          <span className="text-2xl font-bold text-red-900 mt-1 tabular-nums">{reworkCount}</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] shadow-2xs flex flex-col col-span-2 sm:col-span-1">
          <span className="text-xs font-semibold uppercase text-[#8F702E] flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-[#8F702E]" />
            Express VIP Queue
          </span>
          <span className="text-2xl font-bold text-[#111111] mt-1 tabular-nums">{expressCount}</span>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Bill #, Customer, Phone, Tailor, or Garment..."
            className="w-full !pl-10 pr-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg text-[14px] focus:outline-none focus:border-[#D6B66B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setFilterType('ALL')}
            className={`px-3 py-1.5 rounded-lg text-[13px] font-bold transition-all ${
              filterType === 'ALL' ? 'bg-[#111111] text-white' : 'bg-[#F5EBD0] text-[#4A3E2D] hover:bg-[#F5EBD0]'
            }`}
          >
            All Pieces ({totalCount})
          </button>
          <button
            onClick={() => setFilterType('PENDING')}
            className={`px-3 py-1.5 rounded-lg text-[13px] font-bold transition-all ${
              filterType === 'PENDING' ? 'bg-[#1A1710] text-white' : 'bg-[#FFFDF7] text-amber-800 hover:bg-amber-100'
            }`}
          >
            Pending ({pendingCount})
          </button>
          <button
            onClick={() => setFilterType('EXPRESS')}
            className={`px-3 py-1.5 rounded-lg text-[13px] font-bold transition-all ${
              filterType === 'EXPRESS' ? 'bg-purple-600 text-white' : 'bg-[#FFFDF7] text-purple-800 hover:bg-purple-100'
            }`}
          >
            Express VIP ({expressCount})
          </button>
          <button
            onClick={() => setFilterType('REWORK')}
            className={`px-3 py-1.5 rounded-lg text-[13px] font-bold transition-all ${
              filterType === 'REWORK' ? 'bg-red-600 text-white' : 'bg-red-50 text-red-800 hover:bg-red-100'
            }`}
          >
            Rework ({reworkCount})
          </button>
          <button
            onClick={() => setFilterType('PASSED')}
            className={`px-3 py-1.5 rounded-lg text-[13px] font-bold transition-all ${
              filterType === 'PASSED' ? 'bg-[#1A1710] text-white' : 'bg-[#FFFDF7] text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            Passed ({passedCount})
          </button>
        </div>
      </div>

      {/* QC Queue Workstation Table */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#111111] text-white text-[12px] uppercase tracking-wider">
                <th className="py-2.5 px-1.5 font-bold">Priority</th>
                <th className="py-2.5 px-1.5 font-bold">Bill &amp; Type</th>
                <th className="py-2.5 px-1.5 font-bold">Customer</th>
                <th className="py-2.5 px-1.5 font-bold">Garment</th>
                <th className="py-2.5 px-1.5 font-bold">Tailor</th>
                <th className="py-2.5 px-1.5 font-bold">Due Date</th>
                <th className="py-2.5 px-1.5 font-bold text-center">QC</th>
                <th className="py-2.5 px-1.5 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8D8]">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#4A3E2D] font-semibold">
                    No garments found matching the selected filter.
                  </td>
                </tr>
              ) : (
                filteredItems.map(({ order, spec, index }) => {
                  const qc = spec.qcDetails;
                  const isExpress = order.billing.priority === 'Express';
                  const isUrgent = order.billing.priority === 'Urgent';

                  return (
                    <tr
                      key={`${order.id}-${index}`}
                      className={`hover:bg-[#FFFDF7] transition-colors ${
                        isExpress ? 'bg-[#FFFDF7]/20' : ''
                      }`}
                    >
                      {/* Priority Badge */}
                      <td className="py-2.5 px-1.5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 text-[11px] font-black uppercase px-1.5 py-0.5 rounded ${
                          isExpress
                            ? 'bg-purple-100 text-purple-900 border border-purple-300'
                            : isUrgent
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-[#F5EBD0] text-[#111111]'
                        }`}>
                          {isExpress && <Flame className="w-3 h-3 text-purple-700 fill-purple-700" />}
                          {isUrgent && <Clock className="w-3 h-3 text-[#1A1710]" />}
                          {order.billing.priority}
                        </span>
                      </td>

                      {/* Bill & Token */}
                      <td className="py-2.5 px-1.5 whitespace-nowrap">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="font-mono font-black text-[#111111]">#{order.id}</span>
                          <OrderTypeBadge type={order.cuttingOrderType} showUnclassified size="sm" />
                        </div>
                      </td>

                      {/* Customer */}
                      <td className="py-2.5 px-1.5 max-w-[125px]">
                        <strong className="text-[#111111] block truncate">{order.customer.customerName}</strong>
                        <span className="text-[11px] text-[#4A3E2D] whitespace-nowrap">+91 {order.customer.primaryPhone}</span>
                      </td>

                      {/* Garment Piece */}
                      <td className="py-2.5 px-1.5 max-w-[155px]">
                        <div className="font-bold text-[#111111] truncate">{spec.title}</div>
                        <div className="text-[11px] text-[#4A3E2D] truncate">
                          {spec.garmentType} • {spec.sleeveType}
                        </div>
                      </td>

                      {/* Tailor */}
                      <td className="py-2.5 px-1.5 max-w-[110px]">
                        <span className="font-semibold text-[#111111] block truncate">
                          {spec.stitchingDetails?.tailorName || 'Unassigned'}
                        </span>
                      </td>

                      {/* Due Date */}
                      <td className="py-2.5 px-1.5 whitespace-nowrap">
                        <span className="font-bold text-emerald-800 block">{formatDateDDMMYYYY(order.billing.dueDate)}</span>
                      </td>

                      {/* QC Status */}
                      <td className="py-2.5 px-1.5 text-center whitespace-nowrap">
                        {qc?.status === 'PASSED' ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-900 px-2 py-1 rounded-[8px] text-[11px] font-black uppercase">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#1A1710]" />
                            Passed
                          </span>
                        ) : qc?.status === 'REWORK_REQUIRED' ? (
                          <span className="inline-flex items-center gap-1 bg-red-100 text-red-900 px-2 py-1 rounded-[8px] text-[11px] font-black uppercase">
                            <RotateCcw className="w-3.5 h-3.5 text-red-700" />
                            Rework
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 px-2 py-1 rounded-[8px] text-[11px] font-black uppercase">
                            <Clock className="w-3.5 h-3.5 text-[#1A1710]" />
                            Pending
                          </span>
                        )}
                      </td>

                      {/* Action */}
                      <td className="py-2.5 px-1.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenInspection(order, index)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1A1710] hover:bg-[#111111] text-white font-bold text-[12px] flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Audit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenWorksheet(order)}
                            className="p-1.5 text-[#4A3E2D] hover:text-[#111111] hover:bg-[#F5EBD0] rounded-lg cursor-pointer transition-colors"
                            title="Print Technical Worksheets for this garment"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openWhatsAppModal(order, 'QC_COMPLETED')}
                            className="p-1.5 text-[#1A1710] hover:text-emerald-900 hover:bg-[#FFFDF7] rounded-lg cursor-pointer transition-colors"
                            title="Send WhatsApp QC Notification"
                          >
                            <MessageSquare className="w-4 h-4" />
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

      {/* QC Inspection Modal */}
      {selectedOrder && (
        <QCInspectionModal
          key={`${selectedOrder.id}:${selectedGarmentIdx}`}
          order={selectedOrder}
          garmentIndex={selectedGarmentIdx}
          isOpen={isInspectionModalOpen}
          onClose={() => setIsInspectionModalOpen(false)}
          onSaveQC={updateQCStatus}
        />
      )}

      {/* Garment Worksheets Print Modal */}
      {worksheetOrder && (
        <GarmentWorksheets
          order={worksheetOrder}
          isOpen={isWorksheetsOpen}
          onClose={() => setIsWorksheetsOpen(false)}
        />
      )}

    </div>
  );
};
