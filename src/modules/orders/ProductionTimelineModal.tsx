import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { OrderBillingLifecyclePanel } from './OrderBillingLifecyclePanel';

interface ProductionTimelineModalProps {
  orderId: string;
  onClose: () => void;
  onUpdated: () => void;
}

export const ProductionTimelineModal: React.FC<ProductionTimelineModalProps> = ({
  orderId,
  onClose,
  onUpdated,
}) => {
  const [wf, setWf] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'TIMELINE' | 'BILLING' | 'REWORK' | 'NOTIFICATIONS' | 'AUDIT'>('TIMELINE');

  const [stageNotes, setStageNotes] = useState('');
  const [tailorNameInput, setTailorNameInput] = useState('');
  const [branchNoteInput, setBranchNoteInput] = useState('');
  const [qcRejectOpen, setQcRejectOpen] = useState(false);
  const [qcDesc, setQcDesc] = useState('');
  const [qcDept, setQcDept] = useState('Stitching');
  const [qcInstructions, setQcInstructions] = useState('');

  const [blockOpen, setBlockOpen] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [blockDept, setBlockDept] = useState('Stitching');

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

  const loadWorkflow = async () => {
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
    void loadWorkflow();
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
        return false;
      }
      if (data.workflow) setWf(data.workflow);
      onUpdated();
      return true;
    } catch (e: any) {
      setError(e?.message || 'Network error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const pInfo = wf?.priorityInfo;
  const priorityBadge =
    pInfo?.priority === 1
      ? 'bg-red-100 text-red-900 border-red-300'
      : pInfo?.priority === 2
        ? 'bg-amber-100 text-amber-900 border-amber-300'
        : 'bg-emerald-100 text-emerald-900 border-emerald-300';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-[8px] border border-[#CDD2D8] max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden text-[#111827]">
        {/* Header */}
        <div className="relative px-6 py-4 pr-14 bg-[#F8F9FA] border-b border-[#CDD2D8] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4A3E2D]">
              {wf?.garmentWorkflowType === 'BLOUSE'
                ? 'BLOUSE — 15-STAGE PRODUCTION WORKFLOW'
                : wf?.garmentWorkflowType === 'KURTHI'
                  ? 'KURTHI — 15-STAGE PRODUCTION WORKFLOW'
                  : '15-Stage Smart Production Workflow'}
            </p>
            <h2 className="text-xl font-bold text-[#111827]">
              Order #{orderId} {wf?.progressLabel ? `· ${wf.progressLabel}` : ''}
            </h2>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {pInfo && (
              <span className={`px-3 py-1 rounded-[5px] text-xs font-bold border ${priorityBadge}`}>
                {pInfo.label} {pInfo.isManualOverride ? '(Manual)' : '(Auto)'}
              </span>
            )}
            <button
              type="button"
              onClick={() => setOverrideOpen((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-[#CDD2D8] bg-white text-xs font-semibold text-[#111827] cursor-pointer"
            >
              Priority Override
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-3.5 right-3.5 p-2 rounded-lg hover:bg-[#E9EBEE] text-[#111827] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Priority Override Drawer */}
        {overrideOpen && (
          <div className="px-6 py-3 bg-[#F8F9FA] border-b border-[#CDD2D8] flex flex-wrap items-end gap-3 text-xs">
            <div>
              <label className="block font-bold text-[#4A3E2D] mb-1">Priority</label>
              <select
                value={overridePriority}
                onChange={(e) => setOverridePriority(e.target.value as any)}
                className="px-3 py-1.5 rounded-lg border border-[#CDD2D8] bg-white text-[#111827]"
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
                className="w-full px-3 py-1.5 rounded-lg border border-[#CDD2D8] text-[#111827]"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const ok = await postAction(`/api/orders/${encodeURIComponent(orderId)}/workflow/priority-override`, {
                  priority: Number(overridePriority),
                  reason: overrideReason,
                });
                if (ok) {
                  setOverrideOpen(false);
                  setOverrideReason('');
                }
              }}
              className="px-3.5 py-1.5 rounded-lg bg-[#168451] hover:bg-[#105C3B] text-white font-semibold cursor-pointer transition-colors"
            >
              Apply Override
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const ok = await postAction(`/api/orders/${encodeURIComponent(orderId)}/workflow/priority-override`, {
                  priority: null,
                });
                if (ok) setOverrideOpen(false);
              }}
              className="px-3.5 py-1.5 rounded-lg border border-[#CDD2D8] bg-white text-[#111827] font-semibold cursor-pointer"
            >
              Return to Auto
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="px-6 py-2.5 bg-white border-b border-[#CDD2D8] flex flex-wrap gap-2">
          {[
            { id: 'TIMELINE', label: '15 Milestones', icon: <Clock className="w-3.5 h-3.5" /> },
            { id: 'BILLING', label: 'Billing & Add-ons', icon: <Receipt className="w-3.5 h-3.5" /> },
            { id: 'REWORK', label: `Rework History (${(wf?.reworks || []).length})`, icon: <RotateCcw className="w-3.5 h-3.5" /> },
            { id: 'NOTIFICATIONS', label: `Customer Notifications (${(wf?.notifications || []).length})`, icon: <Bell className="w-3.5 h-3.5" /> },
            { id: 'AUDIT', label: `Audit Log (${(wf?.auditLog || []).length})`, icon: <History className="w-3.5 h-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === t.id ? 'bg-[#111111] text-white' : 'bg-[#FFFDF7] text-[#080808] border border-[#EFE8D8] hover:border-[#D6B66B]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 rounded-[8px] bg-red-50 border border-red-200 text-red-900 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading || !wf ? (
            <div className="py-12 text-center text-sm text-[#4A3E2D]">Loading 15-stage production timeline...</div>
          ) : tab === 'TIMELINE' ? (
            <div className="space-y-2.5">
              {pInfo?.reason && (
                <div className="p-3 rounded-[8px] bg-[#F8F9FA] border border-[#CDD2D8] text-xs text-[#4A3E2D]">
                  <strong className="text-[#111827]">Priority Reason:</strong> {pInfo.reason}
                </div>
              )}

              {branchRecord && (branchRecord.cuttingOrderType === 'BLOUSE' || branchRecord.cuttingOrderType === 'KURTHI') && (
                <div className="p-3 rounded-[8px] bg-[#F8F9FA] border border-[#CDD2D8] text-xs space-y-2">
                  <div className="font-bold text-[#111827]">
                    {branchRecord.cuttingOrderType === 'BLOUSE'
                      ? 'Blouse Segregation Branches (Saree Falls & Embroidery)'
                      : 'Kurthi Preparation Branch (Bottoms)'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(branchRecord.cuttingOrderType === 'BLOUSE'
                      ? [branchRecord.garmentBranches?.sareeFalls, branchRecord.garmentBranches?.blouseEmbroidery]
                      : [branchRecord.garmentBranches?.bottoms]
                    )
                      .filter(Boolean)
                      .map((br: any) => (
                        <div key={br.branchKey} className="px-2.5 py-1.5 rounded bg-white border border-[#CDD2D8] flex items-center gap-2">
                          <span className="font-semibold">{br.label}:</span>
                          <span className="font-bold">{br.status}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {(wf.stages || []).map((st: any) => {
                const isActive = st.status === 'IN_PROGRESS';
                const isBlocked = st.status === 'BLOCKED';
                const isRework = st.status === 'REWORK_REQUIRED';
                const isDone = st.status === 'COMPLETED';
                const openBlocker = (wf.blockers || []).find((b: any) => b.stageId === st.stageId && b.status === 'OPEN');

                return (
                  <div
                    key={st.stageId}
                    className={`p-4 rounded-[8px] border ${
                      isActive
                        ? 'border-[#4A3E2D] bg-[#F8F9FA]'
                        : isBlocked || isRework
                          ? 'border-red-300 bg-red-50/40'
                          : isDone
                            ? 'border-emerald-200 bg-emerald-50/30'
                            : 'border-[#E9EBEE] bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        ) : isBlocked || isRework ? (
                          <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" />
                        ) : isActive ? (
                          <Clock className="w-4 h-4 text-[#111827] shrink-0" />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-[#CDD2D8] inline-block shrink-0" />
                        )}
                        <div>
                          <p className="text-sm font-bold text-[#111827]">
                            {String(st.index).padStart(2, '0')}. {st.name}
                          </p>
                          <p className="text-xs text-[#4A3E2D]">
                            Dept: {st.department} {st.a6Reference ? `· Ref: ${st.a6Reference}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-[5px] text-[10px] font-bold bg-[#E9EBEE] text-[#111827]">
                        {st.status}
                      </span>
                    </div>

                    {st.completedAt && (
                      <p className="text-[11px] text-[#4A3E2D] mt-1.5">
                        Completed by <strong>{st.completedBy || 'Staff'}</strong> at {new Date(st.completedAt).toLocaleString()}
                        {st.notes ? ` — "${st.notes}"` : ''}
                      </p>
                    )}

                    {isBlocked && openBlocker && (
                      <div className="mt-3 p-3 rounded-lg bg-white border border-red-200 text-xs flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>Blocked:</strong> {openBlocker.reason} ({openBlocker.responsibleDepartment})
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void postAction(`/api/orders/${encodeURIComponent(orderId)}/workflow/unblock`, {
                              blockerId: openBlocker.blockerId,
                              resolutionNote: 'Resolved by staff',
                            })
                          }
                          className="px-3 py-1 rounded-lg bg-emerald-700 text-white font-semibold cursor-pointer"
                        >
                          Resolve &amp; Resume
                        </button>
                      </div>
                    )}

                    {isActive && (
                      <div className="mt-3 pt-3 border-t border-[#CDD2D8] space-y-2.5">
                        {st.stageId === 'ACCESSORIES_PREPARATION' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-lg bg-white border border-[#CDD2D8]">
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">
                                Mandatory Tailor Name *
                              </label>
                              <input
                                type="text"
                                value={tailorNameInput}
                                onChange={(e) => setTailorNameInput(e.target.value)}
                                placeholder="e.g. Rahim Bhai"
                                className="w-full px-2.5 py-1.5 text-xs border border-[#CDD2D8] rounded-lg text-[#111827]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">
                                Mandatory Branch Note *
                              </label>
                              <input
                                type="text"
                                value={branchNoteInput}
                                onChange={(e) => setBranchNoteInput(e.target.value)}
                                placeholder="e.g. BR-001 Main Workshop"
                                className="w-full px-2.5 py-1.5 text-xs border border-[#CDD2D8] rounded-lg text-[#111827]"
                              />
                            </div>
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={stageNotes}
                            onChange={(e) => setStageNotes(e.target.value)}
                            placeholder={`Notes for ${st.name} (optional)...`}
                            className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-[#CDD2D8] rounded-lg text-[#111827]"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              const ok = await postAction(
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
                              if (ok) {
                                setStageNotes('');
                                setTailorNameInput('');
                                setBranchNoteInput('');
                              }
                            }}
                            className="px-4 py-1.5 rounded-lg bg-[#168451] hover:bg-[#105C3B] text-white text-xs font-bold cursor-pointer transition-colors"
                          >
                            MARK AS COMPLETED
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setBlockOpen((v) => !v);
                              setBlockDept(st.department);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-red-300 bg-white text-red-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                            <span>Mark Blocked</span>
                          </button>
                          {st.stageId === 'QC' && (
                            <button
                              type="button"
                              onClick={() => setQcRejectOpen((v) => !v)}
                              className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-bold cursor-pointer"
                            >
                              Reject QC &amp; Rework
                            </button>
                          )}
                        </div>

                        {blockOpen && (
                          <div className="p-3 rounded-lg bg-white border border-red-200 flex flex-wrap gap-2 items-end text-xs">
                            <input
                              value={blockReason}
                              onChange={(e) => setBlockReason(e.target.value)}
                              placeholder="Blocker reason (e.g. Material unavailable)"
                              className="flex-1 min-w-[180px] px-2.5 py-1.5 border border-[#CDD2D8] rounded-lg"
                            />
                            <input
                              value={blockDept}
                              onChange={(e) => setBlockDept(e.target.value)}
                              placeholder="Responsible department"
                              className="px-2.5 py-1.5 border border-[#CDD2D8] rounded-lg"
                            />
                            <button
                              type="button"
                              disabled={busy || !blockReason.trim()}
                              onClick={async () => {
                                const ok = await postAction(`/api/orders/${encodeURIComponent(orderId)}/workflow/block`, {
                                  stageId: st.stageId,
                                  reason: blockReason.trim(),
                                  responsibleDepartment: blockDept,
                                });
                                if (ok) {
                                  setBlockOpen(false);
                                  setBlockReason('');
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-red-700 text-white font-semibold cursor-pointer"
                            >
                              Confirm Block
                            </button>
                          </div>
                        )}

                        {qcRejectOpen && st.stageId === 'QC' && (
                          <div className="p-3 rounded-lg bg-white border border-red-300 space-y-2 text-xs">
                            <p className="font-bold text-red-900">QC Rejection &amp; Rework Assignment</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                value={qcDesc}
                                onChange={(e) => setQcDesc(e.target.value)}
                                placeholder="Problem description *"
                                className="px-2.5 py-1.5 border border-[#CDD2D8] rounded-lg"
                              />
                              <select
                                value={qcDept}
                                onChange={(e) => setQcDept(e.target.value)}
                                className="px-2.5 py-1.5 border border-[#CDD2D8] rounded-lg bg-white"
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
                              className="w-full px-2.5 py-1.5 border border-[#CDD2D8] rounded-lg"
                            />
                            <button
                              type="button"
                              disabled={busy || !qcDesc.trim()}
                              onClick={async () => {
                                const ok = await postAction(
                                  `/api/orders/${encodeURIComponent(orderId)}/workflow/qc-reject`,
                                  {
                                    problemDescription: qcDesc.trim(),
                                    problemCategory: qcDept,
                                    responsibleDepartment: qcDept,
                                    instructions: qcInstructions.trim(),
                                  }
                                );
                                if (ok) {
                                  setQcRejectOpen(false);
                                  setQcDesc('');
                                  setQcInstructions('');
                                }
                              }}
                              className="px-4 py-1.5 rounded-lg bg-red-700 text-white font-bold cursor-pointer"
                            >
                              Create Rework Task
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : tab === 'BILLING' ? (
            <OrderBillingLifecyclePanel
              orderId={orderId}
              onUpdated={() => {
                void loadWorkflow();
                onUpdated();
              }}
            />
          ) : tab === 'REWORK' ? (
            <div className="space-y-3">
              {(wf.reworks || []).length === 0 ? (
                <p className="text-sm text-[#4A3E2D]">No QC rework tasks recorded for this order.</p>
              ) : (
                wf.reworks.map((rw: any) => (
                  <div key={rw.reworkId} className="p-4 rounded-[8px] border border-[#CDD2D8] space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#111827]">
                        Attempt #{rw.attempt} · {rw.responsibleDepartment} ({rw.reworkId})
                      </span>
                      <span className="px-2.5 py-0.5 rounded-[5px] font-bold bg-[#E9EBEE] text-[#111827]">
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
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold cursor-pointer"
                      >
                        Complete Rework &amp; Return to QC
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : tab === 'NOTIFICATIONS' ? (
            <div className="space-y-2.5">
              {(wf.notifications || []).length === 0 ? (
                <p className="text-sm text-[#4A3E2D]">No milestone notifications triggered yet.</p>
              ) : (
                wf.notifications.map((n: any) => (
                  <div key={n.id} className="p-3.5 rounded-[8px] border border-[#CDD2D8] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-[#111827]">{n.stageName} — {n.message}</p>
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
                      className="px-3 py-1 rounded-lg border border-[#CDD2D8] bg-[#F8F9FA] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Retry</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {(wf.auditLog || []).map((a: any) => (
                <div key={a.id} className="p-3 rounded-[8px] border border-[#E9EBEE] text-xs">
                  <p className="font-bold text-[#111827]">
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
