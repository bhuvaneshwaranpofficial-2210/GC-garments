import React, { useEffect, useState } from 'react';
import { Factory, UserPlus, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { getAuthHeaders } from '../../services/api';

const PRODUCTION_STATUSES = [
  'MATERIAL_RECEIVED',
  'CUTTING_STARTED',
  'CUTTING_COMPLETED',
  'STITCHING_STARTED',
  'READY_FOR_QC',
  'QC_PASSED',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
  'PRODUCTION_ON_HOLD',
] as const;

export const IncomingCommerceWorkView: React.FC = () => {
  const [handoffs, setHandoffs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadHandoffs = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/erp/commerce-handoffs', {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setHandoffs(data.handoffs || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHandoffs();
  }, []);

  const handleUpdateProduction = async (erpReference: string, productionStatus: string) => {
    setToast(null);
    const res = await fetch(`/api/erp/commerce-handoffs/${encodeURIComponent(erpReference)}/production-status`, {
      method: 'PATCH',
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ productionStatus }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setToast({ type: 'err', text: data.error || 'Failed to update production status' });
      return;
    }
    setToast({ type: 'ok', text: `${erpReference} production status updated to ${productionStatus} (synced to Commerce).` });
    await loadHandoffs();
  };

  const handleCreateErpCustomer = async (erpReference: string, forceCreate = false) => {
    setToast(null);
    const res = await fetch(`/api/erp/commerce-handoffs/${encodeURIComponent(erpReference)}/create-erp-customer`, {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ forceCreate }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409) {
      setToast({ type: 'err', text: data.error || 'Duplicate ERP customer found.' });
      return;
    }
    if (!res.ok) {
      setToast({ type: 'err', text: data.error || 'Failed to create ERP customer record' });
      return;
    }
    setToast({
      type: 'ok',
      text: `Created ERP Customer ${data.customer?.customerId || data.customerId} for ${erpReference}.`,
    });
    await loadHandoffs();
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#70416F]">
            ERP Production Intake · External Commerce Handoffs
          </p>
          <h1 className="text-2xl font-black text-[#302936] flex items-center gap-2">
            <Factory className="w-6 h-6 text-[#70416F]" />
            <span>Incoming E-Commerce Work</span>
          </h1>
          <p className="text-xs text-[#625C57] mt-1">
            Operational production work transferred manually from E-Commerce. No duplicate sales, payments, or automatic ERP customer creation.
          </p>
        </div>
        <button
          type="button"
          onClick={loadHandoffs}
          className="px-4 py-2 rounded-xl border border-[#E8DFEA] bg-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            toast.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{toast.text}</span>
        </div>
      )}

      {handoffs.length === 0 ? (
        <div className="bg-white border border-[#E8DFEA] rounded-2xl p-10 text-center text-sm text-[#625C57]">
          No incoming e-commerce production work yet. Orders only appear here after an admin clicks <strong>SEND TO ERP</strong> in E-Commerce Management.
        </div>
      ) : (
        <div className="space-y-4">
          {handoffs.map((h) => (
            <div key={h.erpReference} className="bg-white border border-[#E8DFEA] rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8DFEA] pb-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-lg font-black text-[#70416F]">{h.erpReference}</span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      Source: {h.sourceCommerceOrderId}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-blue-50 text-blue-800">
                      {h.productionStatus}
                    </span>
                  </div>
                  <p className="text-xs text-[#625C57] mt-1">
                    Snapshot Customer: <strong>{h.customerSnapshot?.customerName}</strong> ({h.customerSnapshot?.primaryPhone})
                    {h.linkedErpCustomerId ? ` · Linked ERP Customer: ${h.linkedErpCustomerId}` : ' · Not in ERP Customer Master'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={h.productionStatus}
                    onChange={(e) => handleUpdateProduction(h.erpReference, e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-[#E8DFEA] text-xs font-bold bg-[#F5F1F7]"
                  >
                    {PRODUCTION_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>

                  {!h.linkedErpCustomerId && (
                    <button
                      type="button"
                      onClick={() => handleCreateErpCustomer(h.erpReference, false)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#70416F] hover:bg-[#571B2A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Create ERP Customer Record</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(h.workItems || []).map((w: any) => (
                  <div key={w.id} className="p-3 rounded-xl bg-[#F5F1F7]/60 border border-[#E8DFEA] text-xs space-y-1">
                    <p className="font-bold text-[#302936]">{w.garmentName}</p>
                    <p className="text-[#625C57]">
                      Qty: <strong>{w.quantity}</strong>
                      {w.size ? ` · Size: ${w.size}` : ''}
                      {w.color ? ` · Colour: ${w.color}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
