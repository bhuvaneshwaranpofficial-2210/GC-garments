import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  History,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  Send,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useOrder } from '../../context/OrderContext';
import {
  ProductionRegisterActionType,
  ProductionRegisterRecord,
  ProductionRegisterSummaryResponse,
  fetchProductionRegisterSummary,
  postProductionRegisterAction,
} from '../../services/productionRegisterApi';

type RegisterTab =
  | 'DAILY_ENTRY'
  | 'DAILY_OVERVIEW'
  | 'BLOUSE_PRODUCTION'
  | 'KURTHI_PRODUCTION'
  | 'CUTTING_LIST'
  | 'STITCHING_HANDOVER'
  | 'STITCHING_LIST'
  | 'PENDING_WORK'
  | 'EMPLOYEE_REPORT'
  | 'PRODUCTION_ARCHIVE';

const TAB_DEFS: Array<{ id: RegisterTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'DAILY_ENTRY', label: 'Daily Entry', icon: ClipboardCheck },
  { id: 'DAILY_OVERVIEW', label: 'Daily Overview', icon: Calendar },
  { id: 'BLOUSE_PRODUCTION', label: 'Blouse Production', icon: Scissors },
  { id: 'KURTHI_PRODUCTION', label: 'Kurthi Production', icon: FileCheck2 },
  { id: 'CUTTING_LIST', label: 'Cutting List', icon: Scissors },
  { id: 'STITCHING_HANDOVER', label: 'Stitching Handover', icon: Send },
  { id: 'STITCHING_LIST', label: 'Stitching List', icon: FileCheck2 },
  { id: 'PENDING_WORK', label: 'Pending Work', icon: Clock },
  { id: 'EMPLOYEE_REPORT', label: 'Employee Report', icon: Users },
  { id: 'PRODUCTION_ARCHIVE', label: 'Production Archive', icon: Archive },
];

const STAGE_LABELS: Record<string, string> = {
  PENDING_CUTTING: 'Pending Cutting',
  CUTTING_IN_PROGRESS: 'Cutting In Progress',
  CUTTING_COMPLETED_AWAITING_HANDOVER: 'Cutting Done — Awaiting Handover',
  HANDOVER_AWAITING_STITCHING_ACCEPTANCE: 'Handover — Awaiting Stitching Acceptance',
  STITCHING_RECEIVED_NOT_STARTED: 'Stitching Received — Not Started',
  STITCHING_IN_PROGRESS: 'Stitching In Progress',
  STITCHING_COMPLETED_AWAITING_RETURN: 'Stitching Done — Awaiting Physical Return',
  RETURNED_AWAITING_VERIFICATION: 'Returned — Awaiting Verification',
  REWORK_REQUIRED: 'Rework / Discrepancy Required',
  ARCHIVED: 'Verified & Archived',
};

const PENDING_CATEGORY_META: Array<{ key: string; title: string; tone: string }> = [
  { key: 'PENDING_CUTTING', title: 'Pending Cutting', tone: 'bg-[#FFFDF7] text-[#111111] border-[#EFE8D8]' },
  { key: 'CUTTING_COMPLETED_AWAITING_HANDOVER', title: 'Cutting Completed — Awaiting Handover', tone: 'bg-amber-50 text-amber-900 border-amber-200' },
  { key: 'HANDOVER_AWAITING_STITCHING_ACCEPTANCE', title: 'Handover — Awaiting Stitching Acceptance', tone: 'bg-orange-50 text-orange-900 border-orange-200' },
  { key: 'STITCHING_RECEIVED_NOT_STARTED', title: 'Stitching Received — Not Started', tone: 'bg-[#F5EBD0] text-[#111111] border-[#EFE8D8]' },
  { key: 'STITCHING_IN_PROGRESS', title: 'Stitching In Progress', tone: 'bg-amber-50 text-amber-900 border-amber-200' },
  { key: 'STITCHING_COMPLETED_AWAITING_RETURN', title: 'Stitching Completed — Awaiting Physical Return', tone: 'bg-orange-50 text-orange-900 border-orange-200' },
  { key: 'RETURNED_AWAITING_VERIFICATION', title: 'Returned — Awaiting Verification', tone: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
  { key: 'REWORK_REQUIRED', title: 'Rework Required', tone: 'bg-rose-50 text-rose-900 border-rose-200' },
];

function fmtTs(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtDuration(ms?: number | null): string {
  if (ms === null || ms === undefined) return '—';
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs < 24) return `${hrs}h ${rem}m`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h`;
}

export const ProductionRegisterView: React.FC = () => {
  const { showToast, refreshOrders } = useOrder();

  const [activeTab, setActiveTab] = useState<RegisterTab>('DAILY_ENTRY');
  const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [searchQ, setSearchQ] = useState('');
  const [garmentFilter, setGarmentFilter] = useState('ALL');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [data, setData] = useState<ProductionRegisterSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);

  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [piecesCutInput, setPiecesCutInput] = useState<string>('1');
  const [cuttingRemarksInput, setCuttingRemarksInput] = useState<string>('');
  const [handoverQtyInput, setHandoverQtyInput] = useState<string>('1');
  const [discrepancyInput, setDiscrepancyInput] = useState<string>('');
  const [showDiscrepancyBox, setShowDiscrepancyBox] = useState(false);

  // Authorized correction modal
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionField, setCorrectionField] = useState<'piecesCut' | 'cuttingRemarks' | 'piecesHandedOver'>('piecesCut');
  const [correctionValue, setCorrectionValue] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');

  // Rework reopen modal (from Archive or Active)
  const [reworkTarget, setReworkTarget] = useState<ProductionRegisterRecord | null>(null);
  const [reworkReason, setReworkReason] = useState('');
  const [reworkStage, setReworkStage] = useState<'PENDING_CUTTING' | 'STITCHING_RECEIVED_NOT_STARTED'>('STITCHING_RECEIVED_NOT_STARTED');

  const loadSummary = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchProductionRegisterSummary({
        date: selectedDate,
        garmentType: garmentFilter,
        employee: employeeFilter,
        q: searchQ,
        status: statusFilter,
      });
      setData(res);
      setSelectedOrderId((prev) => {
        if (prev && res.activeRecords.some((r) => r.orderId === prev)) return prev;
        return res.activeRecords[0]?.orderId || '';
      });
    } catch (err: any) {
      showToast(err?.message || 'Failed to load Production Register', 'warning');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, garmentFilter, employeeFilter, searchQ, statusFilter, showToast]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const activeRecords = data?.activeRecords || [];
  const archivedRecords = data?.archivedRecords || [];

  const selectedRecord = useMemo(() => {
    return (
      activeRecords.find((r) => r.orderId === selectedOrderId) ||
      archivedRecords.find((r) => r.orderId === selectedOrderId) ||
      activeRecords[0] ||
      null
    );
  }, [activeRecords, archivedRecords, selectedOrderId]);

  useEffect(() => {
    if (!selectedRecord) return;
    setPiecesCutInput(String(selectedRecord.piecesCut ?? selectedRecord.orderedQuantity ?? 1));
    setCuttingRemarksInput(selectedRecord.cuttingRemarks || '');
    setHandoverQtyInput(String(selectedRecord.piecesHandedOver ?? selectedRecord.piecesCut ?? selectedRecord.orderedQuantity ?? 1));
    setShowDiscrepancyBox(false);
    setDiscrepancyInput('');
  }, [selectedRecord?.orderId, selectedRecord?.version]);

  const runAction = async (
    orderId: string,
    action: ProductionRegisterActionType,
    extra: Record<string, any> = {}
  ) => {
    try {
      setBusyAction(true);
      const target =
        activeRecords.find((r) => r.orderId === orderId) ||
        archivedRecords.find((r) => r.orderId === orderId);
      const res = await postProductionRegisterAction(orderId, {
        action,
        expectedVersion: target?.version,
        ...extra,
      });
      showToast(
        res.record.isArchived
          ? `Order #${res.record.orderNumber} verified & moved to Production Archive.`
          : `Updated #${res.record.orderNumber}: ${STAGE_LABELS[res.record.currentStage] || res.record.currentStage}`,
        'success'
      );
      await loadSummary();
      refreshOrders(true).catch(() => {});
    } catch (err: any) {
      showToast(err?.message || 'Action could not be completed', 'warning');
      await loadSummary();
    } finally {
      setBusyAction(false);
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    await runAction(selectedRecord.orderId, 'AUTHORIZED_CORRECTION', {
      correctionField,
      correctionValue: correctionField === 'cuttingRemarks' ? correctionValue : Number(correctionValue),
      reason: correctionReason,
    });
    setCorrectionOpen(false);
    setCorrectionReason('');
    setCorrectionValue('');
  };

  const handleReworkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reworkTarget) return;
    await runAction(reworkTarget.orderId, 'REWORK_REOPEN', {
      reason: reworkReason,
      targetStage: reworkStage,
    });
    setReworkTarget(null);
    setReworkReason('');
    setActiveTab('DAILY_ENTRY');
    setSelectedOrderId(reworkTarget.orderId);
  };

  const actorRole = data?.actor?.role || '';
  const canCorrectOrRework = ['QC', 'DISPATCH', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'].includes(actorRole);

  return (
    <div className="max-w-[1560px] mx-auto px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 space-y-4 text-[#080808]">
      {/* Top Bar */}
      <div className="bg-white border border-[#EFE8D8] rounded-xl p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#111111] text-white">
              <ClipboardCheck className="w-5 h-5 text-[#D6B66B]" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#111111]">
                Production Register — Cutting &amp; Stitching
              </h2>
              <p className="text-xs text-[#4A3E2D]">
                Single 15-point daily checklist with automatic registers, event-based overview &amp; production archive.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg px-2.5 py-1.5">
            <Calendar className="w-4 h-4 text-[#4A3E2D]" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-xs font-semibold text-[#111111] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={loadSummary}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111111] hover:bg-[#1A1710] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync
          </button>
        </div>
      </div>

      {/* 8 Tabs */}
      <div className="bg-white border border-[#EFE8D8] rounded-xl p-1.5 shadow-2xs overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {TAB_DEFS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            const badgeCount =
              t.id === 'PRODUCTION_ARCHIVE'
                ? archivedRecords.length
                : t.id === 'PENDING_WORK'
                ? activeRecords.length
                : t.id === 'STITCHING_HANDOVER'
                ? (data?.pendingBuckets?.HANDOVER_AWAITING_STITCHING_ACCEPTANCE?.length || 0)
                : undefined;

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#D6B66B] text-[#080808] shadow-2xs'
                    : 'text-[#111111] hover:bg-[#FFFDF7]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {badgeCount !== undefined && badgeCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-[#F5EBD0] text-[#111111]'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Shared Filter Bar (for register & archive tabs) */}
      {activeTab !== 'DAILY_OVERVIEW' && activeTab !== 'EMPLOYEE_REPORT' && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl p-3.5 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search order #, customer, phone..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg focus:outline-none focus:border-[#B89545]"
            />
          </div>
          <select
            value={garmentFilter}
            onChange={(e) => setGarmentFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg focus:outline-none focus:border-[#B89545]"
          >
            <option value="ALL">All Garments (BLOUSE &amp; KURTHI)</option>
            <option value="BLOUSE">BLOUSE Only</option>
            <option value="KURTHI">KURTHI Only</option>
          </select>
          <input
            type="text"
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
            placeholder="Filter by employee name..."
            className="px-3 py-2 text-xs bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg focus:outline-none focus:border-[#B89545]"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg focus:outline-none focus:border-[#B89545]"
          >
            <option value="ALL">All Active Stages</option>
            {Object.entries(STAGE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* TAB 1: DAILY ENTRY (PRIMARY 15-POINT CHECKLIST) */}
      {activeTab === 'DAILY_ENTRY' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Eligible Order Selector */}
          <div className="lg:col-span-4 bg-white border border-[#EFE8D8] rounded-xl p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111111]">
                Eligible Active Orders ({activeRecords.length})
              </h3>
              <span className="text-[11px] text-[#4A3E2D]">Select to update</span>
            </div>
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {activeRecords.length === 0 ? (
                <div className="text-xs text-[#4A3E2D] py-8 text-center bg-[#FFFDF7] rounded-lg">
                  No active orders match your filter.
                </div>
              ) : (
                activeRecords.map((rec) => {
                  const isSel = selectedRecord?.orderId === rec.orderId;
                  return (
                    <button
                      key={rec.orderId}
                      type="button"
                      onClick={() => setSelectedOrderId(rec.orderId)}
                      className={`w-full text-left p-3 rounded-lg border transition cursor-pointer ${
                        isSel
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-[#FFFDF7]/60 hover:bg-[#FFFDF7] text-[#111111] border-[#EFE8D8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">#{rec.orderNumber}</span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            isSel ? 'bg-[#D6B66B] text-[#080808]' : 'bg-white text-[#111111] border border-[#EFE8D8]'
                          }`}
                        >
                          {rec.cuttingOrderType}
                        </span>
                      </div>
                      <div className={`text-xs mt-1 font-medium truncate ${isSel ? 'text-[#F5EBD0]' : 'text-[#080808]'}`}>
                        {rec.customerName}
                      </div>
                      <div className="flex items-center justify-between mt-1.5 gap-2">
                        <span className={`text-[11px] truncate ${isSel ? 'text-[#D6B66B]' : 'text-[#8F702E] font-semibold'}`}>
                          {STAGE_LABELS[rec.currentStage] || rec.currentStage}
                        </span>
                        {rec.isDelayed && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-600 text-white">
                            Delayed
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: 15-Point Checklist & Stage Action */}
          <div className="lg:col-span-8 bg-white border border-[#EFE8D8] rounded-xl p-5 shadow-2xs space-y-5">
            {!selectedRecord ? (
              <div className="py-16 text-center text-sm text-[#4A3E2D]">
                Select an order from the left to view and update its 15-point production checklist.
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#F5EBD0]">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-bold text-[#111111]">
                        Order #{selectedRecord.orderNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#FFFDF7] border border-[#EFE8D8] text-[#111111]">
                        {selectedRecord.cuttingOrderType}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#B89545]/10 text-[#8F702E]">
                        Cycle {selectedRecord.cycle} · v{selectedRecord.version}
                      </span>
                      {selectedRecord.isArchived && (
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800">
                          ARCHIVED
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#4A3E2D] mt-1">
                      {selectedRecord.customerName} · {selectedRecord.garmentSummary} · Order Date: {selectedRecord.orderDate || '—'} · Due: {selectedRecord.dueDate || '—'}
                    </p>
                  </div>

                  {canCorrectOrRework && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCorrectionField('piecesCut');
                          setCorrectionValue(String(selectedRecord.piecesCut ?? 1));
                          setCorrectionOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-xs font-semibold text-[#111111] cursor-pointer"
                      >
                        Authorized Correction
                      </button>
                      {!selectedRecord.isArchived && (
                        <button
                          type="button"
                          onClick={() => setReworkTarget(selectedRecord)}
                          className="px-3 py-1.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-800 cursor-pointer"
                        >
                          Flag Rework
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Current Stage Action Panel (Minimum-Input UI) */}
                {!selectedRecord.isArchived && (
                  <div className="bg-[#FFFDF7] border border-[#EFE8D8] rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#8F702E]">
                        Current Stage Action: {STAGE_LABELS[selectedRecord.currentStage] || selectedRecord.currentStage}
                      </span>
                      <span className="text-[11px] text-[#4A3E2D]">
                        Operator: {data?.actor?.fullName} ({data?.actor?.role})
                      </span>
                    </div>

                    {(selectedRecord.hasUnresolvedDiscrepancy || selectedRecord.hasUnresolvedRework) && (
                      <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div className="text-xs text-rose-900">
                          <span className="font-bold">Open Issue:</span>{' '}
                          {selectedRecord.discrepancyNotes || selectedRecord.reworkReason || 'Rework/discrepancy open'}
                        </div>
                        {canCorrectOrRework && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => runAction(selectedRecord.orderId, 'RESOLVE_DISCREPANCY', { reason: 'Resolved after inspection' })}
                            className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer"
                          >
                            Resolve Discrepancy / Rework
                          </button>
                        )}
                      </div>
                    )}

                    {/* Stage-specific minimal controls */}
                    {(selectedRecord.currentStage === 'PENDING_CUTTING' || selectedRecord.currentStage === 'REWORK_REQUIRED') && !selectedRecord.cuttingStartedAt && (
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => runAction(selectedRecord.orderId, 'CUTTING_START')}
                          className="px-4 py-2 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Start Cutting (Server Timestamp)
                        </button>
                      </div>
                    )}

                    {(selectedRecord.currentStage === 'CUTTING_IN_PROGRESS' ||
                      (selectedRecord.currentStage === 'PENDING_CUTTING' && !selectedRecord.cuttingCompletedAt)) && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#4A3E2D] mb-1">
                            8. Quantity / Pieces Cut *
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={piecesCutInput}
                            onChange={(e) => setPiecesCutInput(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-white border border-[#EFE8D8] rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#4A3E2D] mb-1">
                            9. Cutting Remarks (Optional)
                          </label>
                          <input
                            type="text"
                            value={cuttingRemarksInput}
                            onChange={(e) => setCuttingRemarksInput(e.target.value)}
                            placeholder="Optional notes..."
                            className="w-full px-3 py-2 text-xs bg-white border border-[#EFE8D8] rounded-lg"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            runAction(selectedRecord.orderId, 'CUTTING_COMPLETE', {
                              piecesCut: Number(piecesCutInput),
                              cuttingRemarks: cuttingRemarksInput,
                            })
                          }
                          className="px-4 py-2 rounded-lg bg-[#111111] hover:bg-[#1A1710] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Mark Cutting Completed
                        </button>
                      </div>
                    )}

                    {selectedRecord.currentStage === 'CUTTING_COMPLETED_AWAITING_HANDOVER' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#4A3E2D] mb-1">
                            Pieces Handed Over (Max {selectedRecord.piecesCut ?? 1})
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={selectedRecord.piecesCut ?? 999}
                            value={handoverQtyInput}
                            onChange={(e) => setHandoverQtyInput(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-white border border-[#EFE8D8] rounded-lg"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            runAction(selectedRecord.orderId, 'HANDOVER_INITIATE', {
                              piecesHandedOver: Number(handoverQtyInput),
                            })
                          }
                          className="px-4 py-2 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Hand Over to Stitching
                        </button>
                      </div>
                    )}

                    {selectedRecord.currentStage === 'HANDOVER_AWAITING_STITCHING_ACCEPTANCE' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => runAction(selectedRecord.orderId, 'HANDOVER_ACCEPT')}
                            className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Confirm Stitching Receipt ({selectedRecord.piecesHandedOver ?? selectedRecord.piecesCut} pcs)
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowDiscrepancyBox((v) => !v)}
                            className="px-3 py-2 rounded-lg border border-rose-300 bg-white text-rose-800 text-xs font-semibold cursor-pointer"
                          >
                            Report Missing / Discrepancy
                          </button>
                        </div>
                        {showDiscrepancyBox && (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={discrepancyInput}
                              onChange={(e) => setDiscrepancyInput(e.target.value)}
                              placeholder="Describe missing piece or discrepancy..."
                              className="flex-1 px-3 py-2 text-xs bg-white border border-[#EFE8D8] rounded-lg"
                            />
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() =>
                                runAction(selectedRecord.orderId, 'HANDOVER_DISCREPANCY', {
                                  discrepancyNotes: discrepancyInput,
                                })
                              }
                              className="px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              Submit Discrepancy
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {(selectedRecord.currentStage === 'STITCHING_RECEIVED_NOT_STARTED' ||
                      (selectedRecord.currentStage === 'REWORK_REQUIRED' && selectedRecord.receivedByStitching && !selectedRecord.stitchingStartedAt)) && (
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => runAction(selectedRecord.orderId, 'STITCHING_START')}
                          className="px-4 py-2 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Start Stitching (Server Timestamp)
                        </button>
                      </div>
                    )}

                    {selectedRecord.currentStage === 'STITCHING_IN_PROGRESS' && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => runAction(selectedRecord.orderId, 'STITCHING_COMPLETE')}
                        className="px-4 py-2 rounded-lg bg-[#111111] hover:bg-[#1A1710] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Mark Stitching Completed
                      </button>
                    )}

                    {selectedRecord.currentStage === 'STITCHING_COMPLETED_AWAITING_RETURN' && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => runAction(selectedRecord.orderId, 'PHYSICAL_RETURN')}
                        className="px-4 py-2 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Record Physical Return from Stitching
                      </button>
                    )}

                    {selectedRecord.currentStage === 'RETURNED_AWAITING_VERIFICATION' && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => runAction(selectedRecord.orderId, 'RETURN_VERIFY')}
                        className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Verify Return &amp; Auto-Archive
                      </button>
                    )}
                  </div>
                )}

                {/* 15-Point Checklist Table */}
                <div className="border border-[#EFE8D8] rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
                      <tr>
                        <th className="px-3 py-2 text-left w-10">#</th>
                        <th className="px-3 py-2 text-left">Checklist Field</th>
                        <th className="px-3 py-2 text-left">Recorded Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5EBD0]">
                      {[
                        ['1', 'Order Number', `#${selectedRecord.orderNumber} (${selectedRecord.orderId})`],
                        ['2', 'Customer Name', selectedRecord.customerName],
                        ['3', 'Garment Type', selectedRecord.garmentType],
                        ['4', 'Cutting Status', selectedRecord.cuttingStatus],
                        ['5', 'Cutting Started Date', fmtTs(selectedRecord.cuttingStartedAt)],
                        ['6', 'Cutting Completed Date', fmtTs(selectedRecord.cuttingCompletedAt)],
                        ['7', 'Cutting Completed By', selectedRecord.cuttingCompletedBy || '—'],
                        ['8', 'Quantity / Pieces Cut', selectedRecord.piecesCut !== null ? String(selectedRecord.piecesCut) : '—'],
                        ['9', 'Cutting Remarks', selectedRecord.cuttingRemarks || '—'],
                        ['10', 'Handover Date', fmtTs(selectedRecord.handoverAt)],
                        ['11', 'Handed Over By', selectedRecord.handedOverBy || '—'],
                        [
                          '12',
                          'Received By (Stitching)',
                          selectedRecord.receivedByStitching
                            ? `${selectedRecord.receivedByStitching} (${fmtTs(selectedRecord.receivedByStitchingAt)})`
                            : `Pending (${selectedRecord.handoverAcceptanceStatus})`,
                        ],
                        ['13', 'Stitching Started Date', fmtTs(selectedRecord.stitchingStartedAt)],
                        ['14', 'Stitching Completed Date', fmtTs(selectedRecord.stitchingCompletedAt)],
                        [
                          '15',
                          'Physical Return Date & Verified By',
                          selectedRecord.physicalReturnAt
                            ? `Returned ${fmtTs(selectedRecord.physicalReturnAt)} · Verified: ${
                                selectedRecord.returnVerifiedBy
                                  ? `${selectedRecord.returnVerifiedBy} (${fmtTs(selectedRecord.returnVerifiedAt)})`
                                  : 'Awaiting Verification'
                              }`
                            : '—',
                        ],
                      ].map(([num, label, val]) => (
                        <tr key={num} className="hover:bg-[#FFFDF7]/40">
                          <td className="px-3 py-2 font-bold text-[#4A3E2D]">{num}</td>
                          <td className="px-3 py-2 font-semibold text-[#111111]">{label}</td>
                          <td className="px-3 py-2 text-[#080808]">{val}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Garment-Specific Work Branches (BLOUSE: Saree Falls + Embroidery | KURTHI: Bottoms) */}
                {selectedRecord.cuttingOrderType === 'UNCLASSIFIED' ? (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900">
                    <strong>Unclassified Order:</strong> Authorised staff must classify this order as <strong>BLOUSE</strong> or <strong>KURTHI</strong> in Cutting Admin before garment-specific stages or work branches can be updated.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                        {selectedRecord.cuttingOrderType === 'BLOUSE'
                          ? 'Blouse Segregation — Additional Work Branches'
                          : 'Kurthi Preparation — Bottoms Work Branch'}
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {(selectedRecord.cuttingOrderType === 'BLOUSE'
                          ? [selectedRecord.garmentBranches?.sareeFalls, selectedRecord.garmentBranches?.blouseEmbroidery]
                          : [selectedRecord.garmentBranches?.bottoms]
                        )
                          .filter(Boolean)
                          .map((br) => {
                            if (!br) return null;
                            return (
                              <div key={br.branchKey} className="p-3.5 rounded-xl border border-[#EFE8D8] bg-[#FFFDF7]/60 space-y-2 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#111111]">{br.label}</span>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      br.status === 'COMPLETED'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : br.status === 'IN_PROGRESS'
                                        ? 'bg-amber-100 text-amber-900'
                                        : br.status === 'ON_HOLD'
                                        ? 'bg-rose-100 text-rose-800'
                                        : br.status === 'NOT_REQUIRED'
                                        ? 'bg-[#F5EBD0] text-[#4A3E2D]'
                                        : 'bg-white border border-[#EFE8D8] text-[#111111]'
                                    }`}
                                  >
                                    {br.status.replace(/_/g, ' ')}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#4A3E2D]">
                                  Employee: {br.completedBy || br.assignedEmployee || '—'} · Qty: {br.quantity ?? '—'} · Completed: {fmtTs(br.completedAt)}
                                </div>
                                {!selectedRecord.isArchived && (
                                  <div className="flex flex-wrap gap-1.5 pt-1">
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() =>
                                        runAction(selectedRecord.orderId, 'BRANCH_CONFIGURE', {
                                          branchKey: br.branchKey,
                                          required: !br.required,
                                        })
                                      }
                                      className="px-2 py-1 rounded border border-[#EFE8D8] bg-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      {br.required ? 'Mark Not Required' : 'Mark Required'}
                                    </button>
                                    {br.required && br.status !== 'COMPLETED' && (
                                      <>
                                        {br.status !== 'IN_PROGRESS' && (
                                          <button
                                            type="button"
                                            disabled={busyAction}
                                            onClick={() =>
                                              runAction(selectedRecord.orderId, 'BRANCH_UPDATE', {
                                                branchKey: br.branchKey,
                                                branchStatus: 'IN_PROGRESS',
                                              })
                                            }
                                            className="px-2 py-1 rounded bg-[#D6B66B] text-[#080808] text-[11px] font-semibold cursor-pointer"
                                          >
                                            Start
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          disabled={busyAction}
                                          onClick={() =>
                                            runAction(selectedRecord.orderId, 'BRANCH_UPDATE', {
                                              branchKey: br.branchKey,
                                              branchStatus: 'COMPLETED',
                                            })
                                          }
                                          className="px-2 py-1 rounded bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                                        >
                                          Complete
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busyAction}
                                          onClick={() =>
                                            runAction(selectedRecord.orderId, 'BRANCH_UPDATE', {
                                              branchKey: br.branchKey,
                                              branchStatus: 'ON_HOLD',
                                            })
                                          }
                                          className="px-2 py-1 rounded bg-amber-600 text-white text-[11px] font-semibold cursor-pointer"
                                        >
                                          Hold
                                        </button>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    </div>

                    {/* Garment-Specific 15-Stage Workflow Tracker */}
                    {selectedRecord.workflowStages?.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                          {selectedRecord.cuttingOrderType} — 15-Stage Production Workflow
                        </h4>
                        <div className="border border-[#EFE8D8] rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                          <table className="w-full text-xs">
                            <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold sticky top-0">
                              <tr>
                                <th className="px-3 py-2 text-left w-10">#</th>
                                <th className="px-3 py-2 text-left">Stage</th>
                                <th className="px-3 py-2 text-left">Status</th>
                                <th className="px-3 py-2 text-left">Employee</th>
                                <th className="px-3 py-2 text-left">Completed</th>
                                <th className="px-3 py-2 text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F5EBD0]">
                              {selectedRecord.workflowStages.map((st) => (
                                <tr key={st.stageId} className="hover:bg-[#FFFDF7]/40">
                                  <td className="px-3 py-2 font-bold text-[#4A3E2D]">{st.index}</td>
                                  <td className="px-3 py-2 font-semibold text-[#111111]">{st.name}</td>
                                  <td className="px-3 py-2">
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                        st.status === 'COMPLETED'
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : st.status === 'IN_PROGRESS'
                                          ? 'bg-amber-100 text-amber-900'
                                          : st.status === 'BLOCKED' || st.status === 'ON_HOLD'
                                          ? 'bg-rose-100 text-rose-800'
                                          : 'bg-[#FFFDF7] text-[#4A3E2D]'
                                      }`}
                                    >
                                      {st.status}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2">{st.completedBy || st.assignedEmployee || '—'}</td>
                                  <td className="px-3 py-2">{fmtTs(st.completedAt)}</td>
                                  <td className="px-3 py-2 text-right">
                                    {!selectedRecord.isArchived && st.status !== 'COMPLETED' && (
                                      <button
                                        type="button"
                                        disabled={busyAction}
                                        onClick={() =>
                                          runAction(selectedRecord.orderId, 'STAGE_UPDATE', {
                                            stageId: st.stageId,
                                            stageStatus: 'COMPLETED',
                                          })
                                        }
                                        className="px-2.5 py-1 rounded bg-[#111111] hover:bg-[#1A1710] text-white text-[11px] font-semibold cursor-pointer"
                                      >
                                        Complete
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Event Audit Trail */}
                {selectedRecord.events.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#4A3E2D] flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5" /> Auditable Event History ({selectedRecord.events.length})
                    </h4>
                    <div className="max-h-48 overflow-y-auto border border-[#EFE8D8] rounded-lg divide-y divide-[#F5EBD0] text-xs">
                      {[...selectedRecord.events].reverse().map((ev) => (
                        <div key={ev.eventId} className="px-3 py-2 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-[#111111]">{ev.type}</span>{' '}
                            <span className="text-[#4A3E2D]">
                              (Cycle {ev.cycle}) by {ev.actorName} [{ev.actorRole}]
                            </span>
                          </div>
                          <span className="text-[11px] text-[#4A3E2D] whitespace-nowrap">{fmtTs(ev.timestamp)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DAILY OVERVIEW */}
      {activeTab === 'DAILY_OVERVIEW' && data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            ['Opening Pending Cutting', data.dailyOverview.openingPendingCutting, 'Carry-forward from prior dates'],
            ['Cutting Received Today', data.dailyOverview.cuttingReceivedToday, `Orders dated ${data.date}`],
            ['Blouse Orders Cut Today', data.dailyOverview.blouseCutToday ?? 0, 'Blouse cutting completed today'],
            ['Kurthi Orders Cut Today', data.dailyOverview.kurthiCutToday ?? 0, 'Kurthi cutting completed today'],
            ['Cutting In Progress', data.dailyOverview.cuttingInProgress ?? 0, 'Currently being cut'],
            ['Cutting Completed Today', data.dailyOverview.cuttingCompletedToday, 'Total cut completions today'],
            ['Handed Over Today', data.dailyOverview.handedOverToday, 'Sent to Stitching'],
            ['Opening Pending Stitching', data.dailyOverview.openingPendingStitching ?? 0, 'Carry-forward stitching'],
            ['Stitching Received Today', data.dailyOverview.stitchingReceivedToday, 'Confirmed by Stitching'],
            ['Stitching Started Today', data.dailyOverview.stitchingStartedToday, 'Started on date'],
            ['Stitching Completed Today', data.dailyOverview.stitchingCompletedToday, 'Completed on date'],
            ['Physically Returned Today', data.dailyOverview.physicallyReturnedToday, 'Returned from Stitching'],
            ['Closing Pending Cutting', data.dailyOverview.closingPendingCutting, 'Remaining awaiting cut'],
            ['Closing Pending Stitching', data.dailyOverview.closingPendingStitching, 'Remaining in stitching'],
            ['Archived Today', data.dailyOverview.archivedToday, 'Verified & archived today'],
          ].map(([title, value, sub]) => (
            <div key={String(title)} className="bg-white border border-[#EFE8D8] rounded-xl p-4 shadow-2xs">
              <div className="text-xs font-semibold text-[#4A3E2D]">{title}</div>
              <div className="text-2xl font-bold text-[#111111] mt-1 tabular-nums">{value}</div>
              <div className="text-[11px] text-[#4A3E2D] mt-1">{sub}</div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3 & 4: DEDICATED BLOUSE / KURTHI PRODUCTION TABS */}
      {(activeTab === 'BLOUSE_PRODUCTION' || activeTab === 'KURTHI_PRODUCTION') && data && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl overflow-hidden shadow-2xs">
          <div className="px-4 py-3 border-b border-[#F5EBD0] bg-[#FFFDF7]/60 text-xs font-bold text-[#111111]">
            {activeTab === 'BLOUSE_PRODUCTION'
              ? `BLOUSE Production Workflow & Segregation Branches (${(data.blouseRecords || []).length})`
              : `KURTHI Production Workflow & Bottoms Branch (${(data.kurthiRecords || []).length})`}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-left">Order #</th>
                  <th className="px-3 py-2.5 text-left">Customer</th>
                  <th className="px-3 py-2.5 text-left">Order / Due Date</th>
                  {activeTab === 'BLOUSE_PRODUCTION' ? (
                    <>
                      <th className="px-3 py-2.5 text-left">Saree Falls</th>
                      <th className="px-3 py-2.5 text-left">Blouse Embroidery</th>
                    </>
                  ) : (
                    <th className="px-3 py-2.5 text-left">Bottoms Branch</th>
                  )}
                  <th className="px-3 py-2.5 text-left">Stage Progress</th>
                  <th className="px-3 py-2.5 text-left">Current Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EBD0]">
                {(activeTab === 'BLOUSE_PRODUCTION' ? data.blouseRecords || [] : data.kurthiRecords || []).map((r) => {
                  const doneCount = (r.workflowStages || []).filter((s) => s.status === 'COMPLETED').length;
                  return (
                    <tr
                      key={r.orderId}
                      onClick={() => {
                        setSelectedOrderId(r.orderId);
                        setActiveTab('DAILY_ENTRY');
                      }}
                      className="hover:bg-[#FFFDF7]/50 cursor-pointer"
                    >
                      <td className="px-3 py-2.5 font-bold">#{r.orderNumber}</td>
                      <td className="px-3 py-2.5">{r.customerName}</td>
                      <td className="px-3 py-2.5">{r.orderDate || '—'} · Due {r.dueDate || '—'}</td>
                      {activeTab === 'BLOUSE_PRODUCTION' ? (
                        <>
                          <td className="px-3 py-2.5">{r.garmentBranches?.sareeFalls?.status || 'NOT_REQUIRED'}</td>
                          <td className="px-3 py-2.5">{r.garmentBranches?.blouseEmbroidery?.status || 'NOT_REQUIRED'}</td>
                        </>
                      ) : (
                        <td className="px-3 py-2.5">{r.garmentBranches?.bottoms?.status || 'NOT_REQUIRED'}</td>
                      )}
                      <td className="px-3 py-2.5 font-semibold">{doneCount} / 15 Stages</td>
                      <td className="px-3 py-2.5 font-semibold text-[#8F702E]">
                        {STAGE_LABELS[r.currentStage] || r.currentStage}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CUTTING LIST */}
      {activeTab === 'CUTTING_LIST' && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-left">Order #</th>
                  <th className="px-3 py-2.5 text-left">Customer</th>
                  <th className="px-3 py-2.5 text-left">Garment Type</th>
                  <th className="px-3 py-2.5 text-left">Cutting Status</th>
                  <th className="px-3 py-2.5 text-left">Started</th>
                  <th className="px-3 py-2.5 text-left">Completed</th>
                  <th className="px-3 py-2.5 text-left">Cut By</th>
                  <th className="px-3 py-2.5 text-left">Pieces</th>
                  <th className="px-3 py-2.5 text-left">Handover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EBD0]">
                {activeRecords.map((r) => (
                  <tr
                    key={r.orderId}
                    onClick={() => {
                      setSelectedOrderId(r.orderId);
                      setActiveTab('DAILY_ENTRY');
                    }}
                    className="hover:bg-[#FFFDF7]/50 cursor-pointer"
                  >
                    <td className="px-3 py-2.5 font-bold text-[#111111]">
                      #{r.orderNumber}
                      {r.isDelayed && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px]">
                          Delayed
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">{r.customerName}</td>
                    <td className="px-3 py-2.5">{r.garmentType}</td>
                    <td className="px-3 py-2.5 font-semibold">{r.cuttingStatus}</td>
                    <td className="px-3 py-2.5">{fmtTs(r.cuttingStartedAt)}</td>
                    <td className="px-3 py-2.5">{fmtTs(r.cuttingCompletedAt)}</td>
                    <td className="px-3 py-2.5">{r.cuttingCompletedBy || '—'}</td>
                    <td className="px-3 py-2.5 tabular-nums">{r.piecesCut ?? '—'}</td>
                    <td className="px-3 py-2.5">
                      {r.handoverAt ? fmtTs(r.handoverAt) : r.cuttingCompletedAt ? 'Awaiting Handover' : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: STITCHING HANDOVER */}
      {activeTab === 'STITCHING_HANDOVER' && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-left">Order #</th>
                  <th className="px-3 py-2.5 text-left">Customer</th>
                  <th className="px-3 py-2.5 text-left">Garment Type</th>
                  <th className="px-3 py-2.5 text-left">Cutting Completed</th>
                  <th className="px-3 py-2.5 text-left">Handover Date</th>
                  <th className="px-3 py-2.5 text-left">Handed Over By</th>
                  <th className="px-3 py-2.5 text-left">Received By</th>
                  <th className="px-3 py-2.5 text-left">Acceptance</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EBD0]">
                {activeRecords
                  .filter((r) => r.cuttingCompletedAt || r.handoverAt)
                  .map((r) => (
                    <tr key={r.orderId} className="hover:bg-[#FFFDF7]/40">
                      <td className="px-3 py-2.5 font-bold">#{r.orderNumber}</td>
                      <td className="px-3 py-2.5">{r.customerName}</td>
                      <td className="px-3 py-2.5">{r.garmentType}</td>
                      <td className="px-3 py-2.5">{fmtTs(r.cuttingCompletedAt)}</td>
                      <td className="px-3 py-2.5">{fmtTs(r.handoverAt)}</td>
                      <td className="px-3 py-2.5">{r.handedOverBy || '—'}</td>
                      <td className="px-3 py-2.5">{r.receivedByStitching || '—'}</td>
                      <td className="px-3 py-2.5 font-semibold">{r.handoverAcceptanceStatus}</td>
                      <td className="px-3 py-2.5 text-right">
                        {r.currentStage === 'HANDOVER_AWAITING_STITCHING_ACCEPTANCE' ? (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => runAction(r.orderId, 'HANDOVER_ACCEPT')}
                            className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Confirm Receipt
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOrderId(r.orderId);
                              setActiveTab('DAILY_ENTRY');
                            }}
                            className="px-2.5 py-1 rounded border border-[#EFE8D8] text-[11px] font-semibold cursor-pointer"
                          >
                            Open
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: STITCHING LIST */}
      {activeTab === 'STITCHING_LIST' && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-left">Order #</th>
                  <th className="px-3 py-2.5 text-left">Customer</th>
                  <th className="px-3 py-2.5 text-left">Garment Type</th>
                  <th className="px-3 py-2.5 text-left">Received By</th>
                  <th className="px-3 py-2.5 text-left">Stitching Started</th>
                  <th className="px-3 py-2.5 text-left">Stitching Completed</th>
                  <th className="px-3 py-2.5 text-left">Physical Return</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EBD0]">
                {activeRecords
                  .filter((r) => r.handoverAcceptanceStatus === 'ACCEPTED' || r.stitchingStartedAt || r.reworkCount > 0)
                  .map((r) => (
                    <tr
                      key={r.orderId}
                      onClick={() => {
                        setSelectedOrderId(r.orderId);
                        setActiveTab('DAILY_ENTRY');
                      }}
                      className="hover:bg-[#FFFDF7]/50 cursor-pointer"
                    >
                      <td className="px-3 py-2.5 font-bold">
                        #{r.orderNumber}
                        {r.reworkCount > 0 && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px]">
                            Rework x{r.reworkCount}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">{r.customerName}</td>
                      <td className="px-3 py-2.5">{r.garmentType}</td>
                      <td className="px-3 py-2.5">{r.receivedByStitching || '—'}</td>
                      <td className="px-3 py-2.5">{fmtTs(r.stitchingStartedAt)}</td>
                      <td className="px-3 py-2.5">{fmtTs(r.stitchingCompletedAt)}</td>
                      <td className="px-3 py-2.5">
                        {r.physicalReturnAt
                          ? fmtTs(r.physicalReturnAt)
                          : r.stitchingCompletedAt
                          ? 'Awaiting Physical Return'
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5 font-semibold">{STAGE_LABELS[r.currentStage] || r.currentStage}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: PENDING WORK (8 CATEGORIES) */}
      {activeTab === 'PENDING_WORK' && data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PENDING_CATEGORY_META.map((cat) => {
            const list = data.pendingBuckets[cat.key] || [];
            return (
              <div key={cat.key} className="bg-white border border-[#EFE8D8] rounded-xl p-4 shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className={`px-2.5 py-1 rounded-md text-xs font-bold border ${cat.tone}`}>
                    {cat.title}
                  </span>
                  <span className="text-xs font-bold text-[#111111] tabular-nums">{list.length}</span>
                </div>
                {list.length === 0 ? (
                  <div className="text-xs text-[#4A3E2D] py-3">No orders in this category.</div>
                ) : (
                  <div className="divide-y divide-[#F5EBD0] max-h-60 overflow-y-auto">
                    {list.map((r) => (
                      <button
                        key={r.orderId}
                        type="button"
                        onClick={() => {
                          setSelectedOrderId(r.orderId);
                          setActiveTab('DAILY_ENTRY');
                        }}
                        className="w-full py-2 text-left flex items-center justify-between gap-2 hover:bg-[#FFFDF7]/50 px-1 rounded cursor-pointer"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#111111]">
                            #{r.orderNumber} · {r.customerName}
                          </div>
                          <div className="text-[11px] text-[#4A3E2D]">
                            {r.garmentType} · Order Date: {r.orderDate || '—'}
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold text-[#8F702E] whitespace-nowrap">
                          {r.pendingDurationHours}h pending
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 7: EMPLOYEE REPORT */}
      {activeTab === 'EMPLOYEE_REPORT' && data && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-left">Employee</th>
                  <th className="px-3 py-2.5 text-right">Cutting Done</th>
                  <th className="px-3 py-2.5 text-right">Pieces Cut</th>
                  <th className="px-3 py-2.5 text-right">Saree Falls</th>
                  <th className="px-3 py-2.5 text-right">Embroidery</th>
                  <th className="px-3 py-2.5 text-right">Bottoms</th>
                  <th className="px-3 py-2.5 text-right">Handovers</th>
                  <th className="px-3 py-2.5 text-right">Stitching Done</th>
                  <th className="px-3 py-2.5 text-right">Returns Verified</th>
                  <th className="px-3 py-2.5 text-right">Pending</th>
                  <th className="px-3 py-2.5 text-right">Rework</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EBD0]">
                {data.employeeReport.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-[#4A3E2D]">
                      No employee production events recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.employeeReport.map((emp) => (
                    <tr key={emp.employeeName} className="hover:bg-[#FFFDF7]/40">
                      <td className="px-3 py-2.5 font-bold text-[#111111] flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-[#8F702E]" />
                        {emp.employeeName}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{emp.cuttingCompleted}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{emp.piecesCutTotal ?? 0}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{emp.sareeFallsCompleted ?? 0}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{emp.embroideryCompleted ?? 0}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{emp.bottomsCompleted ?? 0}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{emp.handovers}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{emp.stitchingCompleted}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{emp.returnsVerified}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-[#8F702E]">
                        {emp.pendingWorkload}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">{emp.reworkRecords}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 8: PRODUCTION ARCHIVE */}
      {activeTab === 'PRODUCTION_ARCHIVE' && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl overflow-hidden shadow-2xs">
          <div className="px-4 py-3 border-b border-[#F5EBD0] flex items-center justify-between bg-[#FFFDF7]/60">
            <div className="text-xs font-bold text-[#111111] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              Verified &amp; Automatically Archived Production Records ({archivedRecords.length})
            </div>
            <span className="text-[11px] text-[#4A3E2D]">
              Production archival is separate from ERP delivery &amp; payment status.
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-left">Order #</th>
                  <th className="px-3 py-2.5 text-left">Customer</th>
                  <th className="px-3 py-2.5 text-left">Garment</th>
                  <th className="px-3 py-2.5 text-left">Cutting Done / By</th>
                  <th className="px-3 py-2.5 text-left">Handover / Stitching Rcvd</th>
                  <th className="px-3 py-2.5 text-left">Stitching Done</th>
                  <th className="px-3 py-2.5 text-left">Return / Verified By</th>
                  <th className="px-3 py-2.5 text-left">Duration</th>
                  <th className="px-3 py-2.5 text-left">Rework / Status</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EBD0]">
                {archivedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-10 text-center text-[#4A3E2D]">
                      No archived production records yet. Orders archive automatically once return is verified with zero open discrepancies.
                    </td>
                  </tr>
                ) : (
                  archivedRecords.map((r) => (
                    <tr key={r.orderId} className="hover:bg-[#FFFDF7]/40">
                      <td className="px-3 py-2.5 font-bold text-[#111111]">#{r.orderNumber}</td>
                      <td className="px-3 py-2.5">{r.customerName}</td>
                      <td className="px-3 py-2.5">{r.garmentType}</td>
                      <td className="px-3 py-2.5">
                        <div>{fmtTs(r.cuttingCompletedAt)}</div>
                        <div className="text-[11px] text-[#4A3E2D]">{r.cuttingCompletedBy || '—'}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div>{fmtTs(r.handoverAt)}</div>
                        <div className="text-[11px] text-[#4A3E2D]">{r.receivedByStitching || '—'}</div>
                      </td>
                      <td className="px-3 py-2.5">{fmtTs(r.stitchingCompletedAt)}</td>
                      <td className="px-3 py-2.5">
                        <div>{fmtTs(r.physicalReturnAt)}</div>
                        <div className="text-[11px] text-emerald-800 font-semibold">{r.returnVerifiedBy || '—'}</div>
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">{fmtDuration(r.totalProductionDurationMs)}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-emerald-800">{r.finalProductionStatus}</div>
                        {r.reworkCount > 0 && (
                          <div className="text-[11px] text-amber-800">
                            {r.reworkCount} rework cycle(s)
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {canCorrectOrRework && (
                          <button
                            type="button"
                            onClick={() => setReworkTarget(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-[11px] font-semibold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reopen
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Authorized Correction Modal */}
      {correctionOpen && selectedRecord && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCorrectionSubmit}
            className="relative bg-white border border-[#EFE8D8] rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setCorrectionOpen(false)}
              aria-label="Close modal"
              className="absolute top-3.5 right-3.5 p-1.5 rounded-lg hover:bg-[#FFFDF7] text-[#4A3E2D] hover:text-[#111111] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 pr-8 text-sm font-bold text-[#111111]">
              <ShieldAlert className="w-4 h-4 text-[#8F702E]" />
              Authorized Correction — #{selectedRecord.orderNumber}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4A3E2D] mb-1">Field</label>
              <select
                value={correctionField}
                onChange={(e) => setCorrectionField(e.target.value as any)}
                className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg"
              >
                <option value="piecesCut">Quantity / Pieces Cut</option>
                <option value="piecesHandedOver">Pieces Handed Over</option>
                <option value="cuttingRemarks">Cutting Remarks</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4A3E2D] mb-1">New Value</label>
              <input
                type={correctionField === 'cuttingRemarks' ? 'text' : 'number'}
                required
                value={correctionValue}
                onChange={(e) => setCorrectionValue(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4A3E2D] mb-1">Audit Reason *</label>
              <input
                type="text"
                required
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder="Reason for correction..."
                className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectionOpen(false)}
                className="px-3 py-2 rounded-lg border border-[#EFE8D8] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className="px-4 py-2 rounded-lg bg-[#D6B66B] text-[#080808] text-xs font-semibold cursor-pointer"
              >
                Save Correction
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rework Reopen Modal */}
      {reworkTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleReworkSubmit}
            className="relative bg-white border border-[#EFE8D8] rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setReworkTarget(null)}
              aria-label="Close modal"
              className="absolute top-3.5 right-3.5 p-1.5 rounded-lg hover:bg-[#FFFDF7] text-[#4A3E2D] hover:text-[#111111] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 pr-8 text-sm font-bold text-[#111111]">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              Reopen for Rework — #{reworkTarget.orderNumber}
            </div>
            <p className="text-xs text-[#4A3E2D]">
              Historical cycle {reworkTarget.cycle} records and timestamps will be preserved. A new production cycle will begin.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#4A3E2D] mb-1">Return To Stage</label>
              <select
                value={reworkStage}
                onChange={(e) => setReworkStage(e.target.value as any)}
                className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg"
              >
                <option value="STITCHING_RECEIVED_NOT_STARTED">Stitching Rework</option>
                <option value="PENDING_CUTTING">Cutting + Stitching Rework</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4A3E2D] mb-1">Rework Reason *</label>
              <textarea
                required
                rows={3}
                value={reworkReason}
                onChange={(e) => setReworkReason(e.target.value)}
                placeholder="Describe required rework..."
                className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReworkTarget(null)}
                className="px-3 py-2 rounded-lg border border-[#EFE8D8] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className="px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Reopen Workflow
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
