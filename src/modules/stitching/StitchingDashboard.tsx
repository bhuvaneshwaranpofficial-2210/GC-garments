import React, { useState, useMemo } from 'react';
import { ProductionJobsPanel } from '../../components/ProductionJobsPanel';
import { OrderTypeBadge } from '../../components/OrderTypeBadge';
import { Order, GarmentSpecification } from '../../types/order';
import { StitchingStatus, TailorProfile } from '../../types/stitching';
import { useOrder } from '../../context/OrderContext';
import { StitchingAllocationModal } from './StitchingAllocationModal';
import { StitchingStatusUpdateModal } from './StitchingStatusUpdateModal';
import { StitchingWorksheetPrint } from './StitchingWorksheetPrint';
import { StitchingJobCardModal } from '../../components/print/StitchingJobCardPrint';
import { TailorMasterView } from './TailorMasterView';
import { PieceRateWageLedger } from './PieceRateWageLedger';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { isPieceEligibleForStitching } from '../../utils/pipelineStage';
import {
  Scissors,
  Users,
  IndianRupee,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Search,
  Filter,
  Layers,
  UserCheck,
  Printer,
  ChevronRight,
  Phone,
  Calendar,
  Sparkles,
  ArrowUpDown,
  RefreshCw,
  Plus,
  MessageSquare
} from 'lucide-react';

type StitchingTab = 'QUEUE' | 'TAILORS' | 'WAGES';

interface FlatGarmentRow {
  order: Order;
  spec: GarmentSpecification;
  garmentIndex: number;
  itemTitle: string;
  category: string;
  stitchingStatus: StitchingStatus;
  tailorName: string;
  tailorId?: string;
  pieceRate: number;
  dueDate: string;
  priority: string;
}

export const StitchingDashboard: React.FC = () => {
  const {
    savedOrders,
    tailors,
    addTailor,
    updateTailor,
    deleteTailor,
    allocateMultipleGarmentsToTailor,
    updateGarmentStitchingStatus,
    wageEntries,
    paymentRecords,
    recordTailorPayment,
    getTailorWageSummary,
    checkDbHealth,
    openWhatsAppModal
  } = useOrder();

  const [jobCardConfig, setJobCardConfig] = useState<{ order: Order; garmentIndex: number } | null>(null);

  const [activeTab, setActiveTab] = useState<StitchingTab>('QUEUE');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [specializationFilter, setSpecializationFilter] = useState<string>('ALL');

  // Modals state
  const [allocationModalOrder, setAllocationModalOrder] = useState<{
    order: Order;
    garmentIndices: number[];
  } | null>(null);

  const [statusModalConfig, setStatusModalConfig] = useState<{
    order: Order;
    garmentIndex: number;
  } | null>(null);

  const [printWorksheetConfig, setPrintWorksheetConfig] = useState<{
    order: Order;
    garmentIndex?: number;
  } | null>(null);

  // Flatten all garment pieces from orders that have either CUTTING_COMPLETED or cut garments ready
  const flatGarmentRows: FlatGarmentRow[] = useMemo(() => {
    const rows: FlatGarmentRow[] = [];

    // Only include pieces that have completed cutting (or rework routed to stitching) and are not yet delivered/cancelled
    savedOrders.forEach(order => {
      order.garmentSpecs.forEach((spec, gIdx) => {
        if (!isPieceEligibleForStitching(order, spec)) {
          return;
        }

        const currentStitchingStatus: StitchingStatus =
          spec.stitchingDetails?.status || 'WAITING_FOR_STITCHING';

        rows.push({
          order,
          spec,
          garmentIndex: gIdx,
          itemTitle: spec.title || `${spec.category} 0${gIdx + 1}`,
          category: spec.category,
          stitchingStatus: currentStitchingStatus,
          tailorName: spec.stitchingDetails?.tailorName || 'Pending Allocation',
          tailorId: spec.stitchingDetails?.tailorId,
          pieceRate: spec.stitchingDetails?.pieceRate || 250,
          dueDate: order.billing.dueDate,
          priority: order.billing.priority
        });
      });
    });

    return rows;
  }, [savedOrders]);

  // Compute 5 Dashboard Summary Metrics
  const metrics = useMemo(() => {
    let waiting = 0;
    let allocated = 0;
    let inProgress = 0;
    let readyQc = 0;
    let completedToday = 0;

    const todayStr = new Date().toISOString().split('T')[0];

    flatGarmentRows.forEach(row => {
      if (row.stitchingStatus === 'WAITING_FOR_STITCHING') waiting++;
      else if (row.stitchingStatus === 'CUT_PIECES_ALLOCATED') allocated++;
      else if (row.stitchingStatus === 'STITCHING_IN_PROGRESS' || row.stitchingStatus === 'OVERLOCK_HEMMING_DONE') inProgress++;
      else if (row.stitchingStatus === 'READY_FOR_QC') {
        readyQc++;
        if (row.spec.stitchingDetails?.completedAt?.startsWith(todayStr)) {
          completedToday++;
        }
      }
    });

    return { waiting, allocated, inProgress, readyQc, completedToday };
  }, [flatGarmentRows]);

  // Filtered garment rows
  const filteredRows = useMemo(() => {
    const matched = flatGarmentRows.filter(row => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        row.order.id.toLowerCase().includes(q) ||
        row.order.serialNumber.toLowerCase().includes(q) ||
        row.order.customer.customerName.toLowerCase().includes(q) ||
        row.tailorName.toLowerCase().includes(q) ||
        row.itemTitle.toLowerCase().includes(q);

      let matchesStatus = true;
      if (statusFilter === 'EXPRESS') {
        matchesStatus = row.priority === 'Express';
      } else if (statusFilter === 'URGENT') {
        matchesStatus = row.priority === 'Urgent';
      } else if (statusFilter === 'PENDING') {
        matchesStatus = row.stitchingStatus === 'WAITING_FOR_STITCHING';
      } else if (statusFilter === 'ALLOCATED') {
        matchesStatus = row.stitchingStatus === 'CUT_PIECES_ALLOCATED';
      } else if (statusFilter === 'IN_PROGRESS') {
        matchesStatus = row.stitchingStatus === 'STITCHING_IN_PROGRESS';
      } else if (statusFilter === 'OVERLOCK') {
        matchesStatus = row.stitchingStatus === 'OVERLOCK_HEMMING_DONE';
      } else if (statusFilter === 'READY_FOR_QC') {
        matchesStatus = row.stitchingStatus === 'READY_FOR_QC';
      } else if (statusFilter === 'ON_HOLD') {
        matchesStatus = row.stitchingStatus === 'ON_HOLD';
      }

      return matchesSearch && matchesStatus;
    });

    // Priority Queue Ranking: Express > Urgent > Normal, then Due Date
    return [...matched].sort((a, b) => {
      const rank: Record<string, number> = { Express: 1, Urgent: 2, Normal: 3 };
      const rankA = rank[a.priority] || 3;
      const rankB = rank[b.priority] || 3;
      if (rankA !== rankB) return rankA - rankB;

      const dateA = new Date(a.dueDate).getTime() || 0;
      const dateB = new Date(b.dueDate).getTime() || 0;
      return dateA - dateB;
    });
  }, [flatGarmentRows, searchQuery, statusFilter]);

  // Handlers for modal confirms
  const handleConfirmAllocation = (
    indices: number[],
    tailorId: string,
    rate: number,
    expDate: string,
    instructions: string
  ) => {
    if (!allocationModalOrder) return;
    allocateMultipleGarmentsToTailor(allocationModalOrder.order.id, indices, {
      tailorId,
      pieceRate: rate,
      expectedDate: expDate,
      instructions
    });
    setAllocationModalOrder(null);
  };

  const handleConfirmStatus = (
    newStatus: StitchingStatus,
    remarks: string,
    issues: string,
    reworkNotes: string
  ) => {
    if (!statusModalConfig) return;
    updateGarmentStitchingStatus(
      statusModalConfig.order.id,
      statusModalConfig.garmentIndex,
      newStatus,
      remarks,
      reworkNotes
    );
    setStatusModalConfig(null);
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6 text-[#2B211E]">
      <ProductionJobsPanel department="STITCHING" title="Stitching Department — Active Production Jobs" />
      
      {/* Unified Header Card */}
      <div className="bg-white border border-[#D7D1C9] rounded-[10px] p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-[8px] bg-[#2B211E] text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#2B211E]">
                Stitching &amp; Tailor Allocation Master
              </h1>
              <span className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold px-2.5 py-0.5 rounded-[6px] uppercase tracking-wider">
                Workshop Floor
              </span>
            </div>
            <p className="text-sm text-[#706862] mt-0.5">
              Piece Allocation to Specialist Tailors · Progress Tracking · Piece-Rate Wage Ledger
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => checkDbHealth()}
          className="h-10 px-4 bg-[#B84F35] hover:bg-[#9E3F28] text-white rounded-[8px] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-2xs shrink-0"
          title="Refresh queue"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh Queue</span>
        </button>
      </div>

      <div className="space-y-6">
        
        {/* Department Sub-Tabs */}
        <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-1.5 shadow-2xs flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('QUEUE')}
            className={`h-9 flex items-center gap-2 px-4 rounded-[8px] text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'QUEUE'
                ? 'bg-[#B84F35] text-white shadow-2xs'
                : 'text-[#706862] hover:bg-[#F0EFEB] hover:text-[#2B211E]'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Stitching Work Queue ({flatGarmentRows.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('TAILORS')}
            className={`h-9 flex items-center gap-2 px-4 rounded-[8px] text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'TAILORS'
                ? 'bg-[#B84F35] text-white shadow-2xs'
                : 'text-[#706862] hover:bg-[#F0EFEB] hover:text-[#2B211E]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Master Tailors Directory ({tailors.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('WAGES')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-[8px] text-sm font-black transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'WAGES'
                ? 'bg-[#16834A] text-white shadow-md'
                : 'text-[#706862] hover:bg-[#E6E3DD]'
            }`}
          >
            <IndianRupee className="w-4 h-4" />
            <span>Piece-Rate Wage Ledger</span>
          </button>
        </div>

        {/* ======================================================== */}
        {/* TAB 1: STITCHING WORK QUEUE */}
        {/* ======================================================== */}
        {activeTab === 'QUEUE' && (
          <div className="space-y-6">
            
            {/* 5 Macro Metrics Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              
              <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 shadow-sm">
                <span className="text-[11px] font-black uppercase text-slate-400 block tracking-wider">
                  Waiting for Stitching
                </span>
                <div className="text-2xl font-black text-[#3B2B25] mt-1">{metrics.waiting}</div>
                <span className="text-xs text-[#706862] font-semibold mt-0.5 block">Cut cloth ready</span>
              </div>

              <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 shadow-sm">
                <span className="text-[11px] font-black uppercase text-slate-400 block tracking-wider">
                  Allocated to Tailors
                </span>
                <div className="text-2xl font-black text-[#B84F35] mt-1">{metrics.allocated}</div>
                <span className="text-xs text-[#706862] font-semibold mt-0.5 block">At sewing tables</span>
              </div>

              <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 shadow-sm">
                <span className="text-[11px] font-black uppercase text-slate-400 block tracking-wider">
                  Stitching In Progress
                </span>
                <div className="text-2xl font-black text-[#3B2B25] mt-1">{metrics.inProgress}</div>
                <span className="text-xs text-[#706862] font-semibold mt-0.5 block">Sewing & hemming</span>
              </div>

              <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 shadow-sm">
                <span className="text-[11px] font-black uppercase text-slate-400 block tracking-wider">
                  Ready for QC
                </span>
                <div className="text-2xl font-black text-[#16834A] mt-1">{metrics.readyQc}</div>
                <span className="text-xs text-[#706862] font-semibold mt-0.5 block">Awaiting inspection</span>
              </div>

              <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 shadow-sm">
                <span className="text-[11px] font-black uppercase text-slate-400 block tracking-wider">
                  Completed Today
                </span>
                <div className="text-2xl font-black text-[#2B211E] mt-1">{metrics.completedToday}</div>
                <span className="text-xs text-[#706862] font-semibold mt-0.5 block">Finished output</span>
              </div>

            </div>

            {/* Work Queue Search and Filter Bar */}
            <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              
              <div className="flex-1 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Search by Bill No, Token, Customer, Tailor, or Garment..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-[8px] border border-[#D7D1C9] text-sm font-semibold bg-[#F0EFEB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3B2B25]"
                />
              </div>

              {/* Status Filters */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {[
                  { id: 'ALL', label: 'All Pieces' },
                  { id: 'PENDING', label: 'Pending' },
                  { id: 'ALLOCATED', label: 'Allocated' },
                  { id: 'IN_PROGRESS', label: 'In Progress' },
                  { id: 'OVERLOCK', label: 'Overlock' },
                  { id: 'READY_FOR_QC', label: 'Ready QC' },
                  { id: 'ON_HOLD', label: 'On Hold' },
                ].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                      statusFilter === f.id
                        ? 'bg-[#3B2B25] text-white shadow-xs'
                        : 'bg-[#E6E3DD] text-[#706862] hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

            </div>

            {/* WORK QUEUE TABLE */}
            <div className="bg-white rounded-[10px] border border-[#D7D1C9] shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#E6E3DD]/80 border-b border-[#D7D1C9] text-[11px] font-black uppercase text-[#706862] tracking-wider">
                      <th className="py-3 px-4">Token & Bill</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Garment Piece</th>
                      <th className="py-3 px-4">Due Date</th>
                      <th className="py-3 px-4">Assigned Tailor</th>
                      <th className="py-3 px-4">Stitching Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredRows.map(row => {
                      const isAllocated = row.stitchingStatus !== 'WAITING_FOR_STITCHING';

                      return (
                        <tr key={`${row.order.id}-${row.garmentIndex}`} className="hover:bg-[#F0EFEB]/80 transition-colors">
                          
                          {/* Token & Bill */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            <span className="text-xs font-mono font-bold text-slate-400 block">{row.order.serialNumber}</span>
                            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                              <strong className="text-base font-black text-[#3B2B25]">{row.order.id}</strong>
                              <OrderTypeBadge type={row.order.cuttingOrderType} showUnclassified size="sm" />
                            </div>
                          </td>

                          {/* Customer */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            <strong className="text-[#2B211E] block font-bold">{row.order.customer.customerName}</strong>
                            <span className="text-xs text-[#706862] font-semibold">{row.order.customer.primaryPhone}</span>
                          </td>

                          {/* Garment Piece */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            <strong className="text-[#3B2B25] block font-black">{row.itemTitle}</strong>
                            <span className="text-xs text-[#706862] font-bold uppercase">{row.category}</span>
                          </td>

                          {/* Due Date & Priority */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            <strong className="text-red-600 block font-black">{row.dueDate ? formatDateDDMMYYYY(row.dueDate) : 'Standard'}</strong>
                            <span className={`inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                              row.priority === 'Express' ? 'bg-red-100 text-red-700' :
                              row.priority === 'Urgent' ? 'bg-amber-100 text-amber-800' :
                              'bg-[#E6E3DD] text-[#706862]'
                            }`}>
                              {row.priority}
                            </span>
                          </td>

                          {/* Assigned Tailor */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            {isAllocated ? (
                              <div>
                                <strong className="text-[#2B211E] font-extrabold block">{row.tailorName}</strong>
                                <span className="text-xs text-[#3B2B25] font-bold">₹{row.pieceRate} piece rate</span>
                              </div>
                            ) : (
                              <span className="text-xs font-bold text-[#3B2B25] bg-[#F0EFEB] px-2.5 py-1 rounded-md border border-[#706862] inline-block">
                                Awaiting Tailor
                              </span>
                            )}
                          </td>

                          {/* Stitching Status Badge */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] text-xs font-black uppercase tracking-wider ${
                              row.stitchingStatus === 'READY_FOR_QC' ? 'bg-[#16834A] text-white' :
                              row.stitchingStatus === 'STITCHING_IN_PROGRESS' ? 'bg-[#3B2B25] text-white' :
                              row.stitchingStatus === 'OVERLOCK_HEMMING_DONE' ? 'bg-[#3B2B25] text-white' :
                              row.stitchingStatus === 'CUT_PIECES_ALLOCATED' ? 'bg-[#3B2B25] text-white' :
                              row.stitchingStatus === 'ON_HOLD' ? 'bg-red-600 text-white' :
                              'bg-slate-200 text-[#2B211E]'
                            }`}>
                              {row.stitchingStatus === 'STITCHING_IN_PROGRESS' && <Scissors className="w-3 h-3 animate-spin" />}
                              {row.stitchingStatus === 'READY_FOR_QC' && <CheckCircle2 className="w-3 h-3" />}
                              <span>{row.stitchingStatus.replace(/_/g, ' ')}</span>
                            </span>
                          </td>

                          {/* Action Buttons */}
                          <td className="py-4 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              
                              {/* Print Stitching Job Card (4x6 in) */}
                              <button
                                type="button"
                                onClick={() => setJobCardConfig({ order: row.order, garmentIndex: row.garmentIndex })}
                                className="px-2.5 py-1.5 rounded-[8px] bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                title="Print Stitching Job Card (4×6 in)"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Print Stitching Job Card</span>
                              </button>

                              {/* Print Sheet */}
                              <button
                                type="button"
                                onClick={() => setPrintWorksheetConfig({ order: row.order, garmentIndex: row.garmentIndex })}
                                className="p-2 rounded-[8px] bg-[#E6E3DD] hover:bg-slate-200 text-[#2B211E] cursor-pointer"
                                title="Print Piece Worksheet"
                              >
                                <Printer className="w-4 h-4" />
                              </button>

                              {/* WhatsApp Notification */}
                              <button
                                type="button"
                                onClick={() => openWhatsAppModal(row.order, row.stitchingStatus === 'READY_FOR_QC' ? 'STITCHING_COMPLETED' : 'STITCHING_STARTED')}
                                className="p-2 rounded-[8px] bg-[#E6E3DD] hover:bg-[#F0EFEB] text-[#3B2B25] cursor-pointer transition-all"
                                title="Send WhatsApp Stitching Update"
                              >
                                <MessageSquare className="w-4 h-4" />
                              </button>

                              {/* Allocate / Reallocate */}
                              <button
                                type="button"
                                onClick={() => setAllocationModalOrder({ order: row.order, garmentIndices: [row.garmentIndex] })}
                                className="px-3 py-1.5 rounded-[8px] bg-[#E6E3DD] hover:bg-slate-200 text-[#3B2B25] text-xs font-black flex items-center gap-1 transition-all cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5 text-[#3B2B25]" />
                                <span>{isAllocated ? 'Reassign' : 'Allocate'}</span>
                              </button>

                              {/* Update Status */}
                              <button
                                type="button"
                                onClick={() => setStatusModalConfig({ order: row.order, garmentIndex: row.garmentIndex })}
                                className="px-3.5 py-1.5 rounded-[8px] bg-[#3B2B25] hover:bg-[#1a2d47] text-white text-xs font-black flex items-center gap-1 shadow-xs transition-all cursor-pointer"
                              >
                                <span>Update Status</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>

                            </div>
                          </td>

                        </tr>
                      );
                    })}

                    {filteredRows.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-[#706862] font-semibold">
                          No garment pieces found matching current filter or search criteria.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: MASTER TAILORS DIRECTORY */}
        {/* ======================================================== */}
        {activeTab === 'TAILORS' && (
          <TailorMasterView
            tailors={tailors}
            onAddTailor={addTailor}
            onUpdateTailor={updateTailor}
            onDeleteTailor={deleteTailor}
          />
        )}

        {/* ======================================================== */}
        {/* TAB 3: PIECE-RATE WAGE LEDGER */}
        {/* ======================================================== */}
        {activeTab === 'WAGES' && (
          <PieceRateWageLedger
            wageSummaries={getTailorWageSummary()}
            allWageEntries={wageEntries}
            paymentRecords={paymentRecords}
            onRecordPayment={recordTailorPayment}
          />
        )}

      </div>

      {/* Allocation Modal */}
      {allocationModalOrder && (
        <StitchingAllocationModal
          isOpen={true}
          order={allocationModalOrder.order}
          tailors={tailors}
          initialGarmentIndices={allocationModalOrder.garmentIndices}
          onConfirm={handleConfirmAllocation}
          onClose={() => setAllocationModalOrder(null)}
        />
      )}

      {/* Status Update Modal */}
      {statusModalConfig && (
        <StitchingStatusUpdateModal
          isOpen={true}
          order={statusModalConfig.order}
          garmentIndex={statusModalConfig.garmentIndex}
          onConfirm={handleConfirmStatus}
          onClose={() => setStatusModalConfig(null)}
        />
      )}

      {/* Print Worksheet Modal */}
      {printWorksheetConfig && (
        <StitchingWorksheetPrint
          order={printWorksheetConfig.order}
          garmentIndex={printWorksheetConfig.garmentIndex}
          onClose={() => setPrintWorksheetConfig(null)}
        />
      )}

      {/* Print Stitching Job Card Modal (4x6 in) */}
      {jobCardConfig && (
        <StitchingJobCardModal
          order={jobCardConfig.order}
          garmentIndex={jobCardConfig.garmentIndex}
          onClose={() => setJobCardConfig(null)}
        />
      )}

    </div>
  );
};
