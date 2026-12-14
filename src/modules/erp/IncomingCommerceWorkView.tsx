import React, { useEffect, useState } from 'react';
import { Factory, UserPlus, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { getAuthHeaders } from '../../services/api';
import { ErpDataTable, ErpTableColumn } from '../../components/erp-ui/ErpDataTable';

const PRODUCTION_STATUSES = [
  'MATERIAL_RECEIVED',
  'CUTTING_STARTED',
  'CUTTING_COMPLETED',
  'STITCHING_STARTED',
  'READY_FOR_QC',
  'QC_PASSED',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
  'DELIVERED',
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
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
      <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Factory className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4A3E2D]">
              ERP Production Intake · External Commerce Handoffs
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-[#111111] leading-tight">
              Incoming E-Commerce Work
            </h1>
            <p className="text-xs sm:text-sm text-[#4A3E2D] mt-0.5">
              Operational production work transferred manually from E-Commerce. No duplicate sales, payments, or automatic ERP customer creation.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadHandoffs}
          className="h-10 px-4 rounded-[8px] border border-[#EFE8D8] bg-white hover:bg-[#FFFDF7] text-[#111111] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-[10px] border text-xs font-semibold flex items-center gap-2 ${
            toast.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{toast.text}</span>
        </div>
      )}

      <ErpDataTable
        data={handoffs}
        rowKey={(h) => h.erpReference}
        loading={loading}
        emptyMessage="No incoming e-commerce production work yet. Orders only appear here after an admin clicks SEND TO ERP in E-Commerce Management."
        columns={[
          {
            key: 'ref',
            header: 'ERP Ref / Source',
            sortable: true,
            sortValue: (h) => h.erpReference,
            render: (h) => (
              <div className="whitespace-nowrap">
                <div className="font-bold text-[#1A1710]">{h.erpReference}</div>
                <div className="text-[11px] text-[#4A3E2D]">Src: {h.sourceCommerceOrderId}</div>
              </div>
            ),
          },
          {
            key: 'customer',
            header: 'Customer',
            sortable: true,
            sortValue: (h) => h.customerSnapshot?.customerName || '',
            render: (h) => (
              <div className="max-w-[180px]">
                <div className="font-bold text-[#111111] truncate">{h.customerSnapshot?.customerName || '—'}</div>
                <div className="text-[11px] text-[#4A3E2D] truncate">
                  {h.customerSnapshot?.primaryPhone || 'No phone'}
                  {h.linkedErpCustomerId ? ` · ${h.linkedErpCustomerId}` : ''}
                </div>
              </div>
            ),
          },
          {
            key: 'items',
            header: 'Garment Items',
            render: (h) => (
              <div className="max-w-[240px] space-y-0.5">
                {(h.workItems || []).map((w: any) => (
                  <div key={w.id} className="text-[11px] text-[#111111] truncate">
                    <strong>{w.garmentName}</strong> × {w.quantity}
                    {w.size ? ` · ${w.size}` : ''}
                    {w.color ? ` · ${w.color}` : ''}
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Production Status',
            render: (h) => (
              <select
                value={h.productionStatus}
                onChange={(e) => handleUpdateProduction(h.erpReference, e.target.value)}
                className="h-7 px-2 rounded-[5px] border border-[#EFE8D8] text-[11px] font-bold bg-[#FFFDF7] text-[#111111]"
              >
                {PRODUCTION_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (h) =>
              !h.linkedErpCustomerId ? (
                <button
                  type="button"
                  onClick={() => handleCreateErpCustomer(h.erpReference, false)}
                  className="h-7 px-2.5 rounded-[5px] bg-[#111111] hover:bg-[#D6B66B] text-white hover:text-[#080808] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>Create Customer</span>
                </button>
              ) : (
                <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">Linked</span>
              ),
          },
        ] as ErpTableColumn<any>[]}
      />
    </div>
  );
};
