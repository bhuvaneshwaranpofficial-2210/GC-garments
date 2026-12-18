import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ShieldAlert,
  RotateCcw,
  Bell,
  History,
  Flag,
  RefreshCw,
  Receipt,
  ArrowRight,
  Layers,
  User,
  Calendar,
  Check,
} from 'lucide-react';
import { OrderBillingLifecyclePanel } from './OrderBillingLifecyclePanel';

interface ProductionTimelineModalProps {
  orderId: string;
  onClose: () => void;
  onUpdated: () => void;
}

const BLOCK_REASON_PRESETS = [
  'Material unavailable',
  'Customer clarification required',
  'Previous stage incomplete',
  'Measurement issue',
  'Equipment issue',
  'Other',
] as const;

export const ProductionTimelineModal: React.FC<ProductionTimelineModalProps> = ({
  orderId,
  onClose,
  onUpdated,
}) => {
  const [wf, setWf] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<{ message: string; nextStageId?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'TIMELINE' | 'BILLING' | 'REWORK' | 'NOTIFICATIONS' | 'AUDIT'>('TIMELINE');
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);

  const [stageNotes, setStageNotes] = useState('');
  const [tailorNameInput, setTailorNameInput] = useState('');
  const [branchNoteInput, setBranchNoteInput] = useState('');
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);

  const [qcRejectOpen, setQcRejectOpen] = useState(false);
  const [qcDesc, setQcDesc] = useState('');
  const [qcDept, setQcDept] = useState('Stitching');
  const [qcInstructions, setQcInstructions] = useState('');

  const [blockOpen, setBlockOpen] = useState(false);
  const [blockPreset, setBlockPreset] = useState<string>('Material unavailable');
  const [blockDetails, setBlockDetails] = useState('');
  const [blockDept, setBlockDept] = useState('Stitching');
  const [resolveNote, setResolveNote] = useState('');

  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overridePriority, setOverridePriority] = useState<'1' | '2' | '3'>('1');
  const [overrideReason, setOverrideReason] = useState('');
  const [branchRecord, setBranchRecord] = useState<any>(null);

  const authHeaders = (): Record<string, string> => {
    const token = localStorage.getItem('giriraj_staff_token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const pickDefaultStageId = (workflow: any): string | null => {
    const list: any[] = Array.isArray(workflow?.stages) ? workflow.stages : [];
    if (list.length === 0) return null;
    const active =
      list.find((s) => s.status === 'IN_PROGRESS') ||
      list.find((s) => s.status === 'BLOCKED') ||
      list.find((s) => s.status === 'REWORK_REQUIRED') ||
      list.find((s) => s.status !== 'COMPLETED') ||
      list[list.length - 1];
    return active?.stageId || list[0]?.stageId || null;
  };

  const loadWorkflow = async (preserveSelection = false) => {
    setLoading(true);
    setError(null);
    try {
      const [res, regRes] = await Promise.all([
        fetch(`/api/orders/${encodeURIComponent(orderId)}/workflow`, {
          headers: authHeaders(),
          credentials: 'include',
        }),
        fetch(`/api/production-register/orders/${encodeURIComponent(orderId)}`, {
          headers: authHeaders(),
          credentials: 'include',
        }).catch(() => null),
      ]);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Failed to load workflow');
      } else {
        setWf(data.workflow);
        if (!preserveSelection) {
          setSelectedStageId(pickDefaultStageId(data.workflow));
        }
      }
      if (regRes && regRes.ok) {
        const regData = await regRes.json().catch(() => null);
        if (regData?.record) setBranchRecord(regData.record);
      }
    } catch (e: any) {
      setError(e?.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadWorkflow(false);
  }, [orderId]);

  const postAction = async (url: string, body: any) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Action failed');
        return { ok: false as const, workflow: null };
      }
      if (data.workflow) setWf(data.workflow);
      onUpdated();
      return { ok: true as const, workflow: data.workflow };
    } catch (e: any) {
      setError(e?.message || 'Network error');
      return { ok: false as const, workflow: null };
    } finally {
      setBusy(false);
    }
  };

  const stages: any[] = Array.isArray(wf?.stages) ? wf.stages : [];
  const selectedStage = useMemo(() => {
    if (!stages.length) return null;
    return stages.find((s) => s.stageId === selectedStageId) || stages[0];
  }, [stages, selectedStageId]);

  // Authoritative counts derived directly from backend workflow stages
  const counts = useMemo(() => {
    const total = stages.length;
    const completed = stages.filter((s) => s.status === 'COMPLETED').length;
    const inProgress = stages.filter((s) => s.status === 'IN_PROGRESS').length;
    const blocked = stages.filter((s) => s.status === 'BLOCKED').length;
    const rework = stages.filter((s) => s.status === 'REWORK_REQUIRED').length;
    const notRequired = stages.filter((s) => s.status === 'NOT_REQUIRED').length;
    const upcoming = Math.max(0, total - completed - inProgress - blocked - rework - notRequired);
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, blocked, rework, notRequired, upcoming, pct };
  }, [stages]);

  const branchPills = useMemo(() => {
    if (!branchRecord) return [];
    const raw =
      branchRecord.cuttingOrderType === 'BLOUSE'
        ? [branchRecord.garmentBranches?.sareeFalls, branchRecord.garmentBranches?.blouseEmbroidery]
        : branchRecord.cuttingOrderType === 'KURTHI'
          ? [branchRecord.garmentBranches?.bottoms]
          : [];
    return raw.filter(Boolean);
  }, [branchRecord]);

  const pInfo = wf?.priorityInfo;
  const priorityBadge =
    pInfo?.priority === 1
      ? 'bg-red-100 text-red-900 border-red-300'
      : pInfo?.priority === 2
        ? 'bg-amber-100 text-amber-900 border-amber-300'
        : 'bg-emerald-100 text-emerald-900 border-emerald-300';

  const openBlockerForSelected = selectedStage
    ? (wf?.blockers || []).find((b: any) => b.stageId === selectedStage.stageId && b.status === 'OPEN')
    : null;

  const stageBlockHistory = selectedStage
    ? (wf?.blockers || []).filter((b: any) => b.stageId === selectedStage.stageId)
    : [];

  const stageAuditHistory = selectedStage
    ? (wf?.auditLog || []).filter(
        (a: any) =>
          String(a.newValue || '').includes(selectedStage.stageId) ||
          String(a.action || '').toUpperCase().includes(selectedStage.stageId) ||
          String(a.reason || '').toLowerCase().includes(String(selectedStage.name || '').toLowerCase())
      )
    : [];

  const openReworks = (wf?.reworks || []).filter((rw: any) => rw.status !== 'COMPLETED');

  const handleSelectStage = (stageId: string) => {
    setSelectedStageId(stageId);
    setConfirmCompleteOpen(false);
    setBlockOpen(false);
    setQcRejectOpen(false);
    setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-[14px] border-2 border-[#D6B66B] max-w-6xl w-full h-[92vh] flex flex-col overflow-hidden text-[#080808] shadow-2xl">
        {/* TOP HEADER — ORDER INFORMATION */}
        <div className="relative px-5 py-3.5 pr-14 bg-[#080808] text-white border-b border-[#D6B66B]/40 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-[#D6B66B] text-[#080808] text-[10px] font-black uppercase tracking-wider">
                {wf?.garmentWorkflowType || 'PRODUCTION'}
              </span>
              <h2 className="font-luxury-serif text-xl sm:text-2xl font-bold text-white tracking-tight">
                Order #{orderId}
              </h2>
              {branchRecord?.customerName && (
                <span className="text-xs text-[#EFE8D8]/85 font-semibold inline-flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-[#D6B66B]" />
                  <span>{branchRecord.customerName}</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 flex-wrap text-xs text-[#EFE8D8]/80">
              <span>
                Progress: <strong className="text-[#D6B66B]">{counts.completed} / {counts.total || 15} stages completed</strong> ({counts.pct}%)
              </span>
              {pInfo?.reason && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#D6B66B]" />
                  <span>{pInfo.reason}</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {pInfo && (
              <span className={`px-3 py-1 rounded-[6px] text-xs font-extrabold border ${priorityBadge}`}>
                {pInfo.label} {pInfo.isManualOverride ? '(Manual)' : '(Auto)'}
              </span>
            )}
            <button
              type="button"
              onClick={() => setOverrideOpen((v) => !v)}
              className="px-3 py-1.5 rounded-[7px] border border-[#D6B66B]/60 bg-[#1A160B] hover:bg-[#2A2312] text-xs font-bold text-[#D6B66B] cursor-pointer"
            >
              Priority Override
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-3.5 right-3.5 p-2 rounded-[8px] bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Priority Override Drawer */}
        {overrideOpen && (
          <div className="px-5 py-3 bg-[#FFFDF7] border-b border-[#EFE8D8] flex flex-wrap items-end gap-3 text-xs shrink-0">
            <div>
              <label className="block font-bold text-[#4A3E2D] mb-1">Priority</label>
              <select
                value={overridePriority}
                onChange={(e) => setOverridePriority(e.target.value as any)}
                className="px-3 py-1.5 rounded-[7px] border border-[#EFE8D8] bg-white text-[#080808] font-semibold"
              >
                <option value="1">Priority 1 — Critical</option>
                <option value="2">Priority 2 — Medium</option>
                <option value="3">Priority 3 — Low</option>
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block font-bold text-[#4A3E2D] mb-1">Reason *</label>
              <input
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Reason for manual override..."
                className="w-full px-3 py-1.5 rounded-[7px] border border-[#EFE8D8] bg-white text-[#080808]"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const res = await postAction(`/api/orders/${encodeURIComponent(orderId)}/workflow/priority-override`, {
                  priority: Number(overridePriority),
                  reason: overrideReason,
                });
                if (res.ok) {
                  setOverrideOpen(false);
                  setOverrideReason('');
                }
              }}
              className="px-3.5 py-1.5 rounded-[7px] bg-[#168451] hover:bg-[#105C3B] text-white font-bold cursor-pointer"
            >
              Apply Override
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const res = await postAction(`/api/orders/${encodeURIComponent(orderId)}/workflow/priority-override`, {
                  priority: null,
                });
                if (res.ok) setOverrideOpen(false);
              }}
              className="px-3.5 py-1.5 rounded-[7px] border border-[#EFE8D8] bg-white text-[#080808] font-semibold cursor-pointer"
            >
              Return to Auto
            </button>
          </div>
        )}

        {/* WORKFLOW SUMMARY BAR + PROGRESS + PREPARATION ROUTING */}
        <div className="px-5 py-2.5 bg-[#FFFDF7] border-b border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-28 h-2 rounded-full bg-[#EFE8D8] overflow-hidden">
              <div
                className="h-full bg-[#168451] transition-all duration-300"
                style={{ width: `${counts.pct}%` }}
              />
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
              Completed: {counts.completed}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#080808] text-[#D6B66B] font-bold">
              In Progress: {counts.inProgress}
            </span>
            <span className="px-2 py-0.5 rounded bg-white border border-[#EFE8D8] text-[#4A3E2D] font-semibold">
              Upcoming: {counts.upcoming}
            </span>
            {counts.blocked > 0 && (
              <span className="px-2 py-0.5 rounded bg-red-50 border border-red-300 text-red-800 font-bold">
                Blocked: {counts.blocked}
              </span>
            )}
            {counts.rework > 0 && (
              <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-900 font-bold">
                Rework: {counts.rework}
              </span>
            )}
            {counts.notRequired > 0 && (
              <span className="px-2 py-0.5 rounded bg-white border border-[#EFE8D8] text-[#4A3E2D]">
                Not Required: {counts.notRequired}
              </span>
            )}
          </div>

          {branchPills.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#8F702E]">
                Routing:
              </span>
              {branchPills.map((br: any) => (
                <span
                  key={br.branchKey}
                  className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                    br.status === 'NOT_REQUIRED'
                      ? 'bg-white border-[#EFE8D8] text-[#4A3E2D]'
                      : 'bg-[#F5EBD0] border-[#D6B66B] text-[#080808]'
                  }`}
                >
                  {br.label}: <strong>{String(br.status || '').replace(/_/g, ' ')}</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* SECONDARY WORKFLOW TABS */}
        <div className="px-5 py-2 bg-white border-b border-[#EFE8D8] flex items-center gap-1.5 overflow-x-auto shrink-0">
          {[
            { id: 'TIMELINE', label: '15 Milestones', icon: <Layers className="w-3.5 h-3.5" /> },
            { id: 'BILLING', label: 'Billing & Add-ons', icon: <Receipt className="w-3.5 h-3.5" /> },
            { id: 'REWORK', label: `Rework History (${(wf?.reworks || []).length})`, icon: <RotateCcw className="w-3.5 h-3.5" /> },
            { id: 'NOTIFICATIONS', label: `Customer Notifications (${(wf?.notifications || []).length})`, icon: <Bell className="w-3.5 h-3.5" /> },
            { id: 'AUDIT', label: `Audit Log (${(wf?.auditLog || []).length})`, icon: <History className="w-3.5 h-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[#080808] text-[#D6B66B]'
                  : 'bg-[#FFFDF7] text-[#4A3E2D] border border-[#EFE8D8] hover:border-[#D6B66B] hover:text-[#080808]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {error && (
            <div className="mx-5 mt-3 p-3 rounded-[8px] bg-red-50 border border-red-300 text-red-900 text-xs font-bold flex items-center gap-2 shrink-0">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successBanner && (
            <div className="mx-5 mt-3 p-3 rounded-[8px] bg-emerald-50 border border-emerald-400 text-emerald-950 text-xs font-bold flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{successBanner.message}</span>
              </div>
              {successBanner.nextStageId && (
                <button
                  type="button"
                  onClick={() => {
                    handleSelectStage(successBanner.nextStageId!);
                    setSuccessBanner(null);
                  }}
                  className="px-3 py-1 rounded-[6px] bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>View Next Stage</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {loading || !wf ? (
            <div className="flex-1 flex items-center justify-center text-sm font-semibold text-[#4A3E2D]">
              Loading 15-stage production command center...
            </div>
          ) : tab === 'TIMELINE' ? (
            /* TWO-PANEL COMMAND CENTER (LEFT ~34% ROADMAP | RIGHT ~66% WORKSPACE) */
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              {/* LEFT PANEL: 15-STAGE ROADMAP */}
              <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#EFE8D8] bg-[#FFFDF7] overflow-y-auto p-3 space-y-1.5">
                <p className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#8F702E]">
                  15-Stage Production Roadmap
                </p>
                {stages.map((st: any) => {
                  const isSelected = selectedStage?.stageId === st.stageId;
                  const isDone = st.status === 'COMPLETED';
                  const isActive = st.status === 'IN_PROGRESS';
                  const isBlocked = st.status === 'BLOCKED';
                  const isRework = st.status === 'REWORK_REQUIRED';
                  const isNotReq = st.status === 'NOT_REQUIRED';

                  return (
                    <button
                      key={st.stageId}
                      type="button"
                      onClick={() => handleSelectStage(st.stageId)}
                      className={`w-full px-3 py-2.5 rounded-[10px] border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#080808] text-white border-[#D6B66B] shadow-sm'
                          : isDone
                            ? 'bg-emerald-50/60 text-[#080808] border-emerald-200 hover:border-emerald-400'
                            : isBlocked || isRework
                              ? 'bg-red-50/60 text-[#080808] border-red-300 hover:border-red-400'
                              : isActive
                                ? 'bg-[#F5EBD0]/70 text-[#080808] border-[#D6B66B] hover:bg-[#F5EBD0]'
                                : 'bg-white text-[#4A3E2D] border-[#EFE8D8] hover:border-[#D6B66B]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isDone ? (
                          <CheckCircle2 className={`w-4 h-4 shrink-0 ${isSelected ? 'text-emerald-400' : 'text-emerald-600'}`} />
                        ) : isBlocked || isRework ? (
                          <ShieldAlert className={`w-4 h-4 shrink-0 ${isSelected ? 'text-red-400' : 'text-red-600'}`} />
                        ) : isActive ? (
                          <Clock className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#D6B66B]' : 'text-[#8F702E]'}`} />
                        ) : (
                          <span className={`w-4 h-4 rounded-full border shrink-0 ${isSelected ? 'border-[#D6B66B]' : 'border-[#D6B66B]/60'}`} />
                        )}
                        <div className="min-w-0">
                          <p className={`text-xs font-extrabold truncate ${isSelected ? 'text-white' : 'text-[#080808]'}`}>
                            {String(st.index).padStart(2, '0')}. {st.name}
                          </p>
                          <p className={`text-[10.5px] truncate ${isSelected ? 'text-[#D6B66B]' : 'text-[#4A3E2D]'}`}>
                            {st.department}
                            {isDone && st.completedBy ? ` · ${st.completedBy}` : ''}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold uppercase shrink-0 ${
                          isDone
                            ? 'bg-emerald-600 text-white'
                            : isBlocked
                              ? 'bg-red-600 text-white'
                              : isRework
                                ? 'bg-amber-600 text-white'
                                : isActive
                                  ? 'bg-[#D6B66B] text-[#080808]'
                                  : isNotReq
                                    ? 'bg-[#EFE8D8] text-[#4A3E2D]'
                                    : isSelected
                                      ? 'bg-white/15 text-[#EFE8D8]'
                                      : 'bg-[#FFFDF7] border border-[#EFE8D8] text-[#4A3E2D]'
                        }`}
                      >
                        {isDone ? 'Done' : isActive ? 'Active' : isBlocked ? 'Blocked' : isRework ? 'Rework' : isNotReq ? 'N/A' : 'Pending'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* RIGHT PANEL: SELECTED STAGE WORKSPACE */}
              <div className="lg:col-span-8 overflow-y-auto p-5 sm:p-6 bg-white space-y-5">
                {selectedStage && (() => {
                  const st = selectedStage;
                  const isActive = st.status === 'IN_PROGRESS';
                  const isBlocked = st.status === 'BLOCKED';
                  const isRework = st.status === 'REWORK_REQUIRED';
                  const isDone = st.status === 'COMPLETED';
                  const isNotReq = st.status === 'NOT_REQUIRED';

                  return (
                    <>
                      {/* A. Stage Information Header */}
                      <div className="p-4 rounded-[12px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#8F702E]">
                              Stage {String(st.index).padStart(2, '0')} of {counts.total || 15} · Department: {st.department}
                            </span>
                            <h3 className="font-luxury-serif text-2xl font-bold text-[#080808] mt-0.5">
                              {st.name}
                            </h3>
                          </div>
                          <span
                            className={`px-3 py-1 rounded-[6px] text-xs font-extrabold uppercase ${
                              isDone
                                ? 'bg-emerald-600 text-white'
                                : isBlocked
                                  ? 'bg-red-600 text-white'
                                  : isRework
                                    ? 'bg-amber-600 text-white'
                                    : isActive
                                      ? 'bg-[#080808] text-[#D6B66B]'
                                      : 'bg-[#EFE8D8] text-[#4A3E2D]'
                            }`}
                          >
                            {String(st.status || '').replace(/_/g, ' ')}
                          </span>
                        </div>
                        {st.description && (
                          <p className="text-xs sm:text-sm text-[#4A3E2D]">{st.description}</p>
                        )}
                        {st.a6Reference && (
                          <p className="text-xs font-bold text-[#8F702E]">A6 Sheet Ref: {st.a6Reference}</p>
                        )}
                      </div>

                      {/* B. Active Stage Actions */}
                      {isActive && (
                        <div className="p-4 rounded-[12px] border-2 border-[#D6B66B] bg-white space-y-4">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#080808]">
                            Active Work Completion
                          </h4>

                          {st.stageId === 'ACCESSORIES_PREPARATION' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                              <div>
                                <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">
                                  Mandatory Tailor Name *
                                </label>
                                <input
                                  type="text"
                                  value={tailorNameInput}
                                  onChange={(e) => setTailorNameInput(e.target.value)}
                                  placeholder="e.g. Rahim Bhai"
                                  className="w-full h-10 px-3 text-xs border border-[#EFE8D8] rounded-[8px] bg-white text-[#080808]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">
                                  Mandatory Branch Note *
                                </label>
                                <input
                                  type="text"
                                  value={branchNoteInput}
                                  onChange={(e) => setBranchNoteInput(e.target.value)}
                                  placeholder="e.g. BR-001 Main Workshop"
                                  className="w-full h-10 px-3 text-xs border border-[#EFE8D8] rounded-[8px] bg-white text-[#080808]"
                                />
                              </div>
                            </div>
                          )}

                          <div>
                            <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">
                              Work Notes (Optional)
                            </label>
                            <textarea
                              rows={2}
                              value={stageNotes}
                              onChange={(e) => setStageNotes(e.target.value)}
                              placeholder={`Record completion notes or handover remarks for ${st.name}...`}
                              className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-[8px] bg-[#FFFDF7] text-[#080808]"
                            />
                          </div>

                          {/* Focused Stage Completion Confirmation Panel */}
                          {confirmCompleteOpen ? (
                            <div className="p-4 rounded-[10px] bg-emerald-50/70 border-2 border-emerald-500 space-y-3 text-xs">
                              <p className="font-extrabold text-sm text-emerald-950">
                                Confirm Stage Completion
                              </p>
                              <div className="grid grid-cols-2 gap-2 text-[#080808]">
                                <div>Order: <strong>#{orderId}</strong></div>
                                <div>Stage: <strong>{st.name}</strong></div>
                                <div>Department: <strong>{st.department}</strong></div>
                                <div>Notes: <strong>{stageNotes.trim() || 'None'}</strong></div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    const res = await postAction(
                                      `/api/orders/${encodeURIComponent(orderId)}/workflow/complete-stage`,
                                      {
                                        stageId: st.stageId,
                                        notes: stageNotes.trim() || undefined,
                                        ...(st.stageId === 'ACCESSORIES_PREPARATION'
                                          ? {
                                              tailorName: tailorNameInput.trim(),
                                              branchNote: branchNoteInput.trim(),
                                            }
                                          : {}),
                                        idempotencyKey: `CMP-${orderId}-${st.stageId}-${Date.now()}`,
                                      }
                                    );
                                    if (res.ok) {
                                      setConfirmCompleteOpen(false);
                                      setStageNotes('');
                                      setTailorNameInput('');
                                      setBranchNoteInput('');
                                      const nextActive = (res.workflow?.stages || []).find(
                                        (s: any) => s.status === 'IN_PROGRESS'
                                      );
                                      setSuccessBanner({
                                        message: `${st.name} completed successfully.`,
                                        nextStageId: nextActive?.stageId,
                                      });
                                    }
                                  }}
                                  className="h-10 px-5 rounded-[8px] bg-[#168451] hover:bg-[#105C3B] text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  <Check className="w-4 h-4" />
                                  <span>{busy ? 'Completing...' : 'Confirm Stage Completion'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirmCompleteOpen(false)}
                                  className="h-10 px-4 rounded-[8px] border border-[#EFE8D8] bg-white text-[#4A3E2D] font-bold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setBlockOpen(false);
                                  setQcRejectOpen(false);
                                  setConfirmCompleteOpen(true);
                                }}
                                className="h-11 px-5 rounded-[8px] bg-[#168451] hover:bg-[#105C3B] text-white text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Complete Stage</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmCompleteOpen(false);
                                  setBlockOpen((v) => !v);
                                  setBlockDept(st.department);
                                }}
                                className="h-11 px-4 rounded-[8px] border border-red-300 bg-white hover:bg-red-50 text-red-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Flag className="w-4 h-4" />
                                <span>Mark Blocked</span>
                              </button>
                              {st.stageId === 'QC' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmCompleteOpen(false);
                                    setQcRejectOpen((v) => !v);
                                  }}
                                  className="h-11 px-4 rounded-[8px] bg-red-700 hover:bg-red-800 text-white text-xs font-bold cursor-pointer"
                                >
                                  Reject QC &amp; Rework
                                </button>
                              )}
                            </div>
                          )}

                          {/* Structured Block Stage Panel */}
                          {blockOpen && (
                            <div className="p-4 rounded-[10px] bg-red-50/50 border border-red-300 space-y-3 text-xs">
                              <p className="font-extrabold text-red-900">Report Stage Blocker</p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block font-bold text-[#4A3E2D] mb-1">Reason Category</label>
                                  <select
                                    value={blockPreset}
                                    onChange={(e) => setBlockPreset(e.target.value)}
                                    className="w-full h-9 px-2.5 rounded-[7px] border border-red-200 bg-white text-[#080808] font-semibold"
                                  >
                                    {BLOCK_REASON_PRESETS.map((r) => (
                                      <option key={r} value={r}>{r}</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block font-bold text-[#4A3E2D] mb-1">Responsible Department</label>
                                  <input
                                    value={blockDept}
                                    onChange={(e) => setBlockDept(e.target.value)}
                                    className="w-full h-9 px-2.5 rounded-[7px] border border-red-200 bg-white text-[#080808]"
                                  />
                                </div>
                              </div>
                              <input
                                value={blockDetails}
                                onChange={(e) => setBlockDetails(e.target.value)}
                                placeholder="Additional explanation (optional unless Other)..."
                                className="w-full h-9 px-3 rounded-[7px] border border-red-200 bg-white text-[#080808]"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={busy || (blockPreset === 'Other' && !blockDetails.trim())}
                                  onClick={async () => {
                                    const combinedReason = blockDetails.trim()
                                      ? `${blockPreset}: ${blockDetails.trim()}`
                                      : blockPreset;
                                    const res = await postAction(`/api/orders/${encodeURIComponent(orderId)}/workflow/block`, {
                                      stageId: st.stageId,
                                      reason: combinedReason,
                                      responsibleDepartment: blockDept,
                                    });
                                    if (res.ok) {
                                      setBlockOpen(false);
                                      setBlockDetails('');
                                    }
                                  }}
                                  className="px-4 py-2 rounded-[7px] bg-red-700 hover:bg-red-800 text-white font-bold cursor-pointer disabled:opacity-50"
                                >
                                  Confirm Block
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setBlockOpen(false)}
                                  className="px-3 py-2 rounded-[7px] border border-[#EFE8D8] bg-white text-[#4A3E2D] font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}

                          {/* QC Rejection Panel */}
                          {qcRejectOpen && st.stageId === 'QC' && (
                            <div className="p-4 rounded-[10px] bg-red-50/50 border border-red-300 space-y-2.5 text-xs">
                              <p className="font-extrabold text-red-900">QC Rejection &amp; Rework Assignment</p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  value={qcDesc}
                                  onChange={(e) => setQcDesc(e.target.value)}
                                  placeholder="Problem description *"
                                  className="h-9 px-2.5 border border-red-200 rounded-[7px] bg-white"
                                />
                                <select
                                  value={qcDept}
                                  onChange={(e) => setQcDept(e.target.value)}
                                  className="h-9 px-2.5 border border-red-200 rounded-[7px] bg-white"
                                >
                                  <option value="Stitching">Stitching</option>
                                  <option value="Cutting">Cutting</option>
                                  <option value="Measurement Marking">Measurement Marking</option>
                                  <option value="Designing">Designing</option>
                                  <option value="Accessories Preparation">Accessories Preparation</option>
                                </select>
                              </div>
                              <input
                                value={qcInstructions}
                                onChange={(e) => setQcInstructions(e.target.value)}
                                placeholder="Rework instructions..."
                                className="w-full h-9 px-2.5 border border-red-200 rounded-[7px] bg-white"
                              />
                              <button
                                type="button"
                                disabled={busy || !qcDesc.trim()}
                                onClick={async () => {
                                  const res = await postAction(
                                    `/api/orders/${encodeURIComponent(orderId)}/workflow/qc-reject`,
                                    {
                                      problemDescription: qcDesc.trim(),
                                      problemCategory: qcDept,
                                      responsibleDepartment: qcDept,
                                      instructions: qcInstructions.trim(),
                                    }
                                  );
                                  if (res.ok) {
                                    setQcRejectOpen(false);
                                    setQcDesc('');
                                    setQcInstructions('');
                                  }
                                }}
                                className="px-4 py-2 rounded-[7px] bg-red-700 text-white font-bold cursor-pointer disabled:opacity-50"
                              >
                                Create Rework Task
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* C. Blocked Stage Resolution Workspace */}
                      {isBlocked && openBlockerForSelected && (
                        <div className="p-4 rounded-[12px] bg-red-50/70 border-2 border-red-400 space-y-3 text-xs">
                          <div className="flex items-center gap-2 text-red-900 font-extrabold text-sm">
                            <ShieldAlert className="w-5 h-5" />
                            <span>Stage Blocked — Action Required</span>
                          </div>
                          <p className="text-[#080808]">
                            <strong>Reason:</strong> {openBlockerForSelected.reason}
                          </p>
                          <p className="text-[#4A3E2D]">
                            <strong>Responsible Department:</strong> {openBlockerForSelected.responsibleDepartment}
                            {openBlockerForSelected.createdAt
                              ? ` · Blocked at ${new Date(openBlockerForSelected.createdAt).toLocaleString()}`
                              : ''}
                          </p>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <input
                              value={resolveNote}
                              onChange={(e) => setResolveNote(e.target.value)}
                              placeholder="Resolution note (e.g. Material received from vendor)..."
                              className="flex-1 min-w-[200px] h-10 px-3 rounded-[8px] border border-red-200 bg-white text-[#080808]"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                const res = await postAction(`/api/orders/${encodeURIComponent(orderId)}/workflow/unblock`, {
                                  blockerId: openBlockerForSelected.blockerId,
                                  resolutionNote: resolveNote.trim() || 'Resolved by staff',
                                });
                                if (res.ok) {
                                  setResolveNote('');
                                  setSuccessBanner({ message: `Blocker resolved — ${st.name} resumed.` });
                                }
                              }}
                              className="h-10 px-5 rounded-[8px] bg-[#168451] hover:bg-[#105C3B] text-white font-extrabold cursor-pointer"
                            >
                              Resolve Block &amp; Resume
                            </button>
                          </div>
                        </div>
                      )}

                      {/* D. Rework Workspace */}
                      {isRework && openReworks.length > 0 && (
                        <div className="p-4 rounded-[12px] bg-amber-50/70 border-2 border-amber-400 space-y-3 text-xs">
                          <div className="flex items-center gap-2 text-amber-950 font-extrabold text-sm">
                            <RotateCcw className="w-4 h-4" />
                            <span>Rework Required</span>
                          </div>
                          {openReworks.map((rw: any) => (
                            <div key={rw.reworkId} className="p-3 rounded-[8px] bg-white border border-amber-200 space-y-2">
                              <p className="font-bold text-[#080808]">
                                Attempt #{rw.attempt} · {rw.responsibleDepartment} ({rw.reworkId})
                              </p>
                              <p className="text-[#4A3E2D]"><strong>Issue:</strong> {rw.problemDescription}</p>
                              {rw.instructions && <p className="text-[#4A3E2D]"><strong>Instructions:</strong> {rw.instructions}</p>}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void postAction(`/api/orders/${encodeURIComponent(orderId)}/workflow/rework-complete`, {
                                    reworkId: rw.reworkId,
                                    resolutionNotes: 'Corrected and returned to QC',
                                  })
                                }
                                className="px-4 py-2 rounded-[7px] bg-[#168451] text-white font-bold cursor-pointer"
                              >
                                Complete Rework &amp; Return to QC
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* E. Completed Stage History */}
                      {isDone && (
                        <div className="p-4 rounded-[12px] bg-emerald-50/50 border border-emerald-300 space-y-2 text-xs">
                          <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
                            <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                            <span>Stage Completion Record</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#080808]">
                            <div>Completed By: <strong>{st.completedBy || 'Staff'}</strong></div>
                            <div>
                              Completed At:{' '}
                              <strong>{st.completedAt ? new Date(st.completedAt).toLocaleString() : '—'}</strong>
                            </div>
                          </div>
                          {st.notes && (
                            <div className="p-2.5 rounded-[8px] bg-white border border-emerald-200 text-[#080808]">
                              <strong>Notes:</strong> {st.notes}
                            </div>
                          )}
                        </div>
                      )}

                      {/* F. Upcoming / Not Required Info */}
                      {!isActive && !isDone && !isBlocked && !isRework && (
                        <div className="p-4 rounded-[12px] bg-[#FFFDF7] border border-dashed border-[#D6B66B] text-xs text-[#4A3E2D]">
                          {isNotReq
                            ? 'This stage is marked as Not Required for this garment configuration.'
                            : 'This stage is upcoming. Complete the currently active stage first to unlock work here.'}
                        </div>
                      )}

                      {/* G. Stage Block & Audit History */}
                      {(stageBlockHistory.length > 0 || stageAuditHistory.length > 0) && (
                        <div className="p-4 rounded-[12px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-2 text-xs">
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#8F702E]">
                            Stage Traceability &amp; History
                          </p>
                          {stageBlockHistory.map((b: any) => (
                            <div key={b.blockerId} className="p-2.5 rounded-[8px] bg-white border border-[#EFE8D8]">
                              <span className="font-bold text-red-800">Blocker ({b.status}):</span> {b.reason}
                              {b.resolutionNote ? ` · Resolved: ${b.resolutionNote}` : ''}
                            </div>
                          ))}
                          {stageAuditHistory.slice(0, 5).map((a: any) => (
                            <div key={a.id} className="p-2.5 rounded-[8px] bg-white border border-[#EFE8D8]">
                              <span className="font-bold text-[#080808]">{a.action}</span> ({a.previousValue || '—'} → {a.newValue}) ·{' '}
                              <span className="text-[#4A3E2D]">{a.user} · {new Date(a.timestamp).toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          ) : tab === 'BILLING' ? (
            <div className="p-5 overflow-y-auto flex-1">
              <OrderBillingLifecyclePanel
                orderId={orderId}
                onUpdated={() => {
                  void loadWorkflow(true);
                  onUpdated();
                }}
              />
            </div>
          ) : tab === 'REWORK' ? (
            <div className="p-5 overflow-y-auto flex-1 space-y-3">
              {(wf.reworks || []).length === 0 ? (
                <p className="text-sm text-[#4A3E2D]">No QC rework tasks recorded for this order.</p>
              ) : (
                wf.reworks.map((rw: any) => (
                  <div key={rw.reworkId} className="p-4 rounded-[10px] border border-[#EFE8D8] bg-[#FFFDF7] space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#080808]">
                        Attempt #{rw.attempt} · {rw.responsibleDepartment} ({rw.reworkId})
                      </span>
                      <span className="px-2.5 py-0.5 rounded-[5px] font-bold bg-[#080808] text-[#D6B66B]">
                        {rw.status}
                      </span>
                    </div>
                    <p className="text-[#4A3E2D]"><strong>Issue:</strong> {rw.problemDescription}</p>
                    {rw.instructions && <p className="text-[#4A3E2D]"><strong>Instructions:</strong> {rw.instructions}</p>}
                    {rw.status !== 'COMPLETED' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void postAction(`/api/orders/${encodeURIComponent(orderId)}/workflow/rework-complete`, {
                            reworkId: rw.reworkId,
                            resolutionNotes: 'Corrected and returned to QC',
                          })
                        }
                        className="px-4 py-1.5 rounded-[7px] bg-[#168451] text-white font-bold cursor-pointer"
                      >
                        Complete Rework &amp; Return to QC
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : tab === 'NOTIFICATIONS' ? (
            <div className="p-5 overflow-y-auto flex-1 space-y-2.5">
              {(wf.notifications || []).length === 0 ? (
                <p className="text-sm text-[#4A3E2D]">No milestone notifications triggered yet.</p>
              ) : (
                wf.notifications.map((n: any) => (
                  <div key={n.id} className="p-3.5 rounded-[10px] border border-[#EFE8D8] bg-[#FFFDF7] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-[#080808]">{n.stageName} — {n.message}</p>
                      <p className="text-[#4A3E2D]">
                        Channel: {n.channel} · Status: <strong>{n.status}</strong> · {new Date(n.triggeredAt).toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void postAction(
                          `/api/orders/${encodeURIComponent(orderId)}/workflow/notifications/${encodeURIComponent(n.id)}/retry`,
                          {}
                        )
                      }
                      className="px-3 py-1.5 rounded-[7px] border border-[#D6B66B] bg-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Retry</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="p-5 overflow-y-auto flex-1 space-y-2">
              {(wf.auditLog || []).map((a: any) => (
                <div key={a.id} className="p-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs">
                  <p className="font-bold text-[#080808]">
                    {a.action} ({a.previousValue || '—'} → {a.newValue})
                  </p>
                  <p className="text-[#4A3E2D]">
                    By {a.user} · {new Date(a.timestamp).toLocaleString()} {a.reason ? `· ${a.reason}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
