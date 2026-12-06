import React, { useState, useEffect, useCallback } from 'react';
import { QrCode, CheckCircle2, ArrowRight, Loader2, AlertTriangle, ArrowLeft, Layers } from 'lucide-react';
import { getAuthHeaders } from '../services/api';

interface QrJobActionViewProps {
  orderId: string;
  onBackToErp: () => void;
}

export const QrJobActionView: React.FC<QrJobActionViewProps> = ({ orderId, onBackToErp }) => {
  const [loading, setLoading] = useState(true);
  const [advancing, setAdvancing] = useState(false);
  const [orderInfo, setOrderInfo] = useState<any>(null);
  const [workflow, setWorkflow] = useState<any>(null);
  const [nextStage, setNextStage] = useState<any>(null);
  const [noteInput, setNoteInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadJob = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/production/orders/${encodeURIComponent(orderId)}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: json.error || 'Could not load job details.' });
      } else {
        setOrderInfo(json.order);
        setWorkflow(json.workflow);
        setNextStage(json.nextPendingStage);
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error loading job workflow.' });
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadJob();
  }, [loadJob]);

  const handleConfirmAdvance = async () => {
    if (!nextStage?.id) return;
    setAdvancing(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/workflow/complete-stage`, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          stageId: nextStage.id,
          notes: noteInput.trim() || `Confirmed via Staff QR Job Card scan (${nextStage.label})`,
          idempotencyKey: `qr-${orderId}-${nextStage.id}-${Date.now()}`,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: json.error || 'Failed to advance workflow stage.' });
      } else {
        setNoteInput('');
        setFeedback({
          type: 'ok',
          text: `Milestone "${nextStage.label || nextStage.id}" confirmed and saved.`,
        });
        await loadJob();
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error while updating production stage.' });
    } finally {
      setAdvancing(false);
    }
  };

  const stages: any[] = Array.isArray(workflow?.stages) ? workflow.stages : [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 sm:p-8 flex items-start justify-center">
      <div className="w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-[12px] shadow-sm p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[8px] bg-[#0F172A] text-white flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-[#0F172A]">Workshop QR Job Action</h1>
              <p className="text-xs text-[#475569]">Order #{orderId} · Explicit confirmation required</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToErp}
            className="px-3.5 py-2 rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-slate-100 text-xs font-bold text-[#0F172A] flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to ERP</span>
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center gap-2 text-xs font-bold text-[#475569]">
            <Loader2 className="w-6 h-6 animate-spin text-[#0F172A]" />
            <span>Loading order milestone...</span>
          </div>
        ) : (
          <>
            {feedback && (
              <div
                className={`rounded-[8px] border px-4 py-3 text-xs font-bold flex items-center gap-2 ${
                  feedback.type === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {feedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {orderInfo && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] p-4 text-xs">
                <div>
                  <span className="text-[#475569] block">Customer</span>
                  <strong className="text-[#0F172A]">{orderInfo.customerName || '—'}</strong>
                </div>
                <div>
                  <span className="text-[#475569] block">Bill / Order No</span>
                  <strong className="text-[#0F172A]">{orderInfo.billNumber || orderInfo.orderId}</strong>
                </div>
                <div>
                  <span className="text-[#475569] block">Due Date</span>
                  <strong className="text-[#0F172A]">{orderInfo.dueDate || '—'}</strong>
                </div>
                <div>
                  <span className="text-[#475569] block">Order Status</span>
                  <strong className="text-[#0F172A]">{orderInfo.status}</strong>
                </div>
                <div>
                  <span className="text-[#475569] block">Balance Due</span>
                  <strong className="text-[#0F172A]">₹{Number(orderInfo.balanceDue || 0).toLocaleString('en-IN')}</strong>
                </div>
              </div>
            )}

            {nextStage ? (
              <div className="border border-[#E2E8F0] rounded-[10px] p-4 space-y-3 bg-white">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#0F172A]" />
                  <h2 className="text-sm font-black text-[#0F172A]">
                    Next Permitted Milestone: {nextStage.label || nextStage.name || nextStage.id}
                  </h2>
                </div>
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Optional workshop handoff note..."
                  className="w-full h-10 px-3 rounded-[8px] border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
                />
                <button
                  type="button"
                  disabled={advancing}
                  onClick={() => void handleConfirmAdvance()}
                  className="w-full h-11 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-50 text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  {advancing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  <span>
                    Confirm &amp; Advance to: {nextStage.label || nextStage.name || nextStage.id}
                  </span>
                </button>
              </div>
            ) : orderInfo ? (
              <div className="rounded-[10px] border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                <span>All workflow stages for Order #{orderId} are already completed.</span>
              </div>
            ) : null}

            {stages.length > 0 && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-black uppercase text-[#475569]">Workflow Checklist</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {stages.map((st: any) => (
                    <div
                      key={st.id}
                      className={`px-3 py-2 rounded-[8px] border text-xs flex items-center justify-between ${
                        st.status === 'COMPLETED'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : st.id === nextStage?.id
                          ? 'bg-amber-50 border-amber-300 text-amber-950 font-bold'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      <span>{st.label || st.name || st.id}</span>
                      <span className="text-[10px] uppercase font-black">{st.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
