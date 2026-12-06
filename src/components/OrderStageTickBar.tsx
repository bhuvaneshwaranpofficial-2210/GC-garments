import React, { useEffect, useState } from 'react';
import { Check, Circle } from 'lucide-react';
import { sendWhatsAppNotification } from '../services/whatsappService';

interface StageMilestone {
  milestoneId: string;
  label: string;
  status: 'PENDING' | 'COMPLETED';
  notes?: string;
  hasNote?: boolean;
}

const STAGES = [
  { milestoneId: 'MS-MATERIAL-RECEIVED', label: 'Material Received', idleBg: 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0]' },
  { milestoneId: 'MS-CUTTING-FINISH', label: 'Cutting Finish', idleBg: 'bg-[#EAF2FC] text-[#4389C8] border-[#4389C8]/30' },
  { milestoneId: 'MS-WENT-FOR-STITCHING', label: 'Went for Stitching', idleBg: 'bg-[#FFF5DD] text-[#E5A329] border-[#E5A329]/30', hasNote: true },
  { milestoneId: 'MS-STITCHING-DONE', label: 'Stitching Done', idleBg: 'bg-[#F0E8F2] text-[#1E293B] border-[#1E293B]/30' },
  { milestoneId: 'MS-QC-DONE', label: 'QC Done', idleBg: 'bg-[#E6F6F5] text-[#299C9C] border-[#299C9C]/30' },
  { milestoneId: 'MS-READY-FOR-DISPATCH', label: 'Ready for Dispatch', idleBg: 'bg-[#FFF0E6] text-[#EA7835] border-[#EA7835]/30' },
  { milestoneId: 'MS-DESPATCHED', label: 'Despatched', idleBg: 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0]' },
];

interface OrderStageTickBarProps {
  orderId: string;
  customerName?: string;
  customerPhone?: string;
}

export const OrderStageTickBar: React.FC<OrderStageTickBarProps> = ({
  orderId,
  customerName,
  customerPhone,
}) => {
  const [milestones, setMilestones] = useState<Record<string, StageMilestone>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const authHeaders = () => {
    const token = localStorage.getItem('giriraj_staff_token') || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  useEffect(() => {
    let active = true;
    fetch(`/api/orders/${encodeURIComponent(orderId)}/milestones`, {
      credentials: 'include',
      cache: 'no-store',
      headers: authHeaders(),
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (!active || !Array.isArray(rows)) return;
        const map: Record<string, StageMilestone> = {};
        rows.forEach((m: any) => {
          map[m.milestoneId] = {
            milestoneId: m.milestoneId,
            label: m.label,
            status: m.status,
            notes: m.notes || '',
            hasNote: m.hasNote,
          };
        });
        setMilestones(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [orderId]);

  const toggleStage = async (stage: (typeof STAGES)[number], index: number) => {
    setErrorMsg(null);
    const current = milestones[stage.milestoneId];
    const nextStatus = current?.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';

    if (nextStatus === 'COMPLETED' && index > 0) {
      const prevStage = STAGES[index - 1];
      if (milestones[prevStage.milestoneId]?.status !== 'COMPLETED') {
        window.alert(`Please mark "${prevStage.label}" first before "${stage.label}".`);
        return;
      }
    }

    let notes = current?.notes || '';
    if (stage.hasNote && nextStatus === 'COMPLETED') {
      const entered = window.prompt('Enter Tailor Name or Branch:', notes);
      if (entered === null) return;
      notes = entered.trim();
    }

    setBusyId(stage.milestoneId);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderId)}/milestones/${encodeURIComponent(stage.milestoneId)}`,
        {
          method: 'PATCH',
          credentials: 'include',
          cache: 'no-store',
          headers: authHeaders(),
          body: JSON.stringify({ status: nextStatus, notes }),
        }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setErrorMsg(errData.error || `Failed to update ${stage.label}`);
        return;
      }
      const updated = await res.json();
      setMilestones((prev) => ({
        ...prev,
        [stage.milestoneId]: {
          milestoneId: stage.milestoneId,
          label: stage.label,
          status: updated.status,
          notes: updated.notes || '',
          hasNote: stage.hasNote,
        },
      }));
      if (nextStatus === 'COMPLETED' && customerPhone) {
        const noteSuffix = notes ? ` (${notes})` : '';
        const msg = `Dear ${customerName || 'Customer'}, your order #${orderId} update: "${stage.label}${noteSuffix}" is now completed. Thank you, Giriraj City Garments.`;
        sendWhatsAppNotification(customerPhone, msg);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-1 pt-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {STAGES.map((st, idx) => {
          const item = milestones[st.milestoneId];
          const done = item?.status === 'COMPLETED';
          const prevDone = idx === 0 || milestones[STAGES[idx - 1].milestoneId]?.status === 'COMPLETED';
          const isLocked = !done && !prevDone;
          const isBusy = busyId === st.milestoneId;
          return (
            <button
              key={st.milestoneId}
              type="button"
              disabled={isBusy || isLocked}
              onClick={(e) => {
                e.stopPropagation();
                toggleStage(st, idx);
              }}
              title={isLocked ? `Complete "${STAGES[idx - 1].label}" first` : st.label}
              className={`px-2.5 py-1 rounded-[6px] text-[11px] font-bold border inline-flex items-center gap-1 transition-all ${
                done
                  ? 'bg-[#E8F7EF] text-[#16A36A] border-[#16A36A]/40 cursor-pointer'
                  : isLocked
                    ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                    : `${st.idleBg} cursor-pointer`
              }`}
            >
              {done ? <Check className="w-3 h-3 stroke-[3]" /> : <Circle className="w-3 h-3" />}
              <span>{st.label}</span>
              {st.hasNote && item?.notes ? (
                <span className="ml-0.5 px-1.5 py-0.2 bg-white/80 rounded text-[10px] font-semibold">
                  ({item.notes})
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {errorMsg && (
        <p className="text-[11px] font-semibold text-red-600">{errorMsg}</p>
      )}
    </div>
  );
};
