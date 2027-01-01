import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Scissors,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Eye,
  X,
  UserCheck,
  Play,
  ArrowRight,
  Flag,
  Ruler,
  Layers,
} from 'lucide-react';
import { fetchWithAuth } from '../inventory/inventoryApi';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';

interface OnlineWorkItem {
  id: number;
  garmentName: string;
  category: string;
  size: string;
  color: string;
  quantity: number;
  workStatus: string;
  customization?: Record<string, any> | null;
  measurements?: Record<string, any> | null;
}

interface OnlineCuttingOrder {
  id: number;
  erpReference: string;
  sourceCommerceOrderId: string;
  transferStatus: string;
  productionStatus: string;
  transferredBy: string;
  transferredAt: string;
  dueDate?: string | null;
  specialInstructions?: string;
  customerSnapshot?: {
    customerName: string;
    primaryPhone: string;
    email?: string;
    deliveryAddress?: string;
  } | null;
  workItems: OnlineWorkItem[];
  history: Array<{ id: number; eventType: string; status: string; actor: string; note: string; createdAt: string }>;
}

const CUTTING_FILTERS = [
  { id: 'ALL', label: 'All Online Orders' },
  { id: 'AWAITING_CUTTING', label: 'Awaiting Cutting' },
  { id: 'CUTTING_REVIEW', label: 'Cutting Review' },
  { id: 'READY_FOR_CUTTING', label: 'Ready for Cutting' },
  { id: 'CUTTING_ASSIGNED', label: 'Assigned' },
  { id: 'CUTTING_IN_PROGRESS', label: 'In Progress' },
  { id: 'CUTTING_COMPLETED', label: 'Cutting Completed' },
  { id: 'CUTTING_ISSUE', label: 'Cutting Issue' },
  { id: 'AWAITING_CLARIFICATION', label: 'Awaiting Clarification' },
] as const;

export const OnlineOrdersForCuttingView: React.FC = () => {
  const [orders, setOrders] = useState<OnlineCuttingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'NEWEST' | 'OLDEST' | 'DUE_SOON' | 'NAME_AZ'>('NEWEST');
  const [detailOrder, setDetailOrder] = useState<OnlineCuttingOrder | null>(null);
  const [busyRef, setBusyRef] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const notify = useCallback((type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast((c) => (c?.msg === msg ? null : c)), 5000);
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchWithAuth('/api/erp/commerce-handoffs');
      if (res.ok) {
        const d = await res.json();
        const list: OnlineCuttingOrder[] = Array.isArray(d.handoffs) ? d.handoffs : [];
        setOrders(list);
        setDetailOrder((cur) => (cur ? list.find((o) => o.erpReference === cur.erpReference) || cur : null));
      }
    } catch (err: any) {
      notify('err', err?.message || 'Failed to load Online Orders for Cutting');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const updateCuttingStatus = async (
    erpReference: string,
    cuttingStatus: string,
    extra?: { assignedTo?: string; note?: string; sendToNextStage?: boolean; completeAllItems?: boolean; verifiedByCuttingAdmin?: boolean }
  ) => {
    setBusyRef(erpReference);
    try {
      const res = await fetchWithAuth(`/api/erp/commerce-handoffs/${encodeURIComponent(erpReference)}/cutting-status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cuttingStatus, ...(extra || {}) }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to update cutting status');
      notify('ok', `${erpReference} updated to ${d.handoff.productionStatus.replace(/_/g, ' ')}.`);
      await loadOrders();
    } catch (err: any) {
      notify('err', err?.message || 'Cutting update blocked');
    } finally {
      setBusyRef(null);
    }
  };

  const updateItemStatus = async (erpReference: string, itemId: number, workStatus: string) => {
    setBusyRef(`${erpReference}-${itemId}`);
    try {
      const res = await fetchWithAuth(
        `/api/erp/commerce-handoffs/${encodeURIComponent(erpReference)}/items/${itemId}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workStatus }),
        }
      );
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Item update failed');
      notify('ok', `Item status updated to ${workStatus.replace(/_/g, ' ')}.`);
      await loadOrders();
    } catch (err: any) {
      notify('err', err?.message || 'Item update failed');
    } finally {
      setBusyRef(null);
    }
  };

  const filtered = useMemo(() => {
    let list = orders;
    if (statusFilter !== 'ALL') {
      list = list.filter((o) => {
        const st = String(o.productionStatus || '').toUpperCase();
        if (statusFilter === 'AWAITING_CUTTING') return st === 'AWAITING_CUTTING' || st === 'MATERIAL_RECEIVED';
        if (statusFilter === 'CUTTING_IN_PROGRESS') return st === 'CUTTING_IN_PROGRESS' || st === 'CUTTING_STARTED';
        return st === statusFilter;
      });
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (o) =>
          o.erpReference.toLowerCase().includes(q) ||
          o.sourceCommerceOrderId.toLowerCase().includes(q) ||
          String(o.customerSnapshot?.customerName || '').toLowerCase().includes(q) ||
          String(o.customerSnapshot?.primaryPhone || '').includes(q) ||
          o.workItems.some((w) => w.garmentName.toLowerCase().includes(q))
      );
    }
    return [...list].sort((a, b) => {
      if (sortBy === 'OLDEST') return new Date(a.transferredAt).getTime() - new Date(b.transferredAt).getTime();
      if (sortBy === 'DUE_SOON') return String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999'));
      if (sortBy === 'NAME_AZ') {
        return String(a.customerSnapshot?.customerName || '').localeCompare(String(b.customerSnapshot?.customerName || ''));
      }
      return new Date(b.transferredAt).getTime() - new Date(a.transferredAt).getTime();
    });
  }, [orders, statusFilter, searchQuery, sortBy]);

  const statusPill = (st: string) => {
    const up = String(st || '').toUpperCase();
    if (up === 'CUTTING_ISSUE' || up === 'AWAITING_CLARIFICATION') return 'bg-red-50 text-red-700 border-red-200';
    if (up === 'CUTTING_COMPLETED' || up === 'STITCHING_STARTED' || up === 'QC_PASSED' || up === 'DELIVERED') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (up === 'CUTTING_IN_PROGRESS' || up === 'CUTTING_STARTED' || up === 'CUTTING_ASSIGNED') {
      return 'bg-blue-50 text-blue-700 border-blue-200';
    }
    return 'bg-[#FAF7F0] text-[#111111] border-[#E5D4A6]';
  };

  return (
    <div className="space-y-4">
      {/* Header matching ShopOrdersView */}
      <div className="bg-white border border-[#E5E5E5] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#111111] flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[#C6A75E]" />
            Online Orders for Cutting ({filtered.length})
          </h2>
          <p className="text-xs text-[#666666]">
            Only online orders explicitly verified &amp; sent from E-Commerce Admin appear here. Multi-garment items are tracked individually.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="min-h-[38px] px-3.5 text-xs font-semibold border border-[#D4D4D4] rounded-lg bg-white hover:bg-[#FAF7F0] flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Queue
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
            toast.type === 'ok' ? 'bg-[#FAF7F0] border-[#C6A75E] text-[#111111]' : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4 text-[#9A7B2C]" /> : <AlertTriangle className="w-4 h-4 text-red-600" />}
          {toast.msg}
        </div>
      )}

      {/* Filter Pills + Search & Sort (Same UX as Shop Orders) */}
      <div className="bg-white border border-[#E5E5E5] rounded-xl p-3 space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {CUTTING_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`min-h-[34px] px-3 text-xs font-semibold rounded-lg border cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#444444] border-[#E5E5E5] hover:bg-[#FAF7F0]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by E-Commerce ID, ERP Ref, Customer Name, Phone, Garment…"
              className="w-full min-h-[38px] pl-9 pr-3 text-xs border border-[#D4D4D4] rounded-lg focus:outline-none focus:border-[#111111]"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="min-h-[38px] px-3 text-xs border border-[#D4D4D4] rounded-lg bg-white"
          >
            <option value="NEWEST">Newest Sent First</option>
            <option value="OLDEST">Oldest First (FCFS)</option>
            <option value="DUE_SOON">Due Date Soonest</option>
            <option value="NAME_AZ">Customer A–Z</option>
          </select>
        </div>
      </div>

      {/* Orders Table (Same clean structure as ShopOrdersView) */}
      <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#111111] text-white uppercase tracking-wider">
            <tr>
              <th className="text-left px-3 py-3">Order IDs</th>
              <th className="text-left px-3 py-3">Customer</th>
              <th className="text-left px-3 py-3">Garments &amp; Qty</th>
              <th className="text-left px-3 py-3">Measurements</th>
              <th className="text-left px-3 py-3">Due Date</th>
              <th className="text-left px-3 py-3">Cutting Status</th>
              <th className="text-right px-3 py-3">Cutting Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F0]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-10 text-[#666666]">
                  No online orders waiting in this cutting filter. Orders sent from <strong>E-Commerce Admin → Send to ERP</strong> appear here automatically.
                </td>
              </tr>
            ) : (
              filtered.map((ord) => {
                const totalQty = ord.workItems.reduce((s, w) => s + Number(w.quantity || 0), 0);
                const hasMeas = ord.workItems.some((w) => w.measurements && Object.keys(w.measurements).length > 0);
                const isBusy = busyRef === ord.erpReference;
                return (
                  <tr key={ord.erpReference} className="hover:bg-[#FAF7F0]">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-mono font-bold text-[#111111]">{ord.erpReference}</div>
                      <div className="text-[11px] text-[#666666]">Ecom: {ord.sourceCommerceOrderId}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-bold text-[#111111]">{ord.customerSnapshot?.customerName || 'Customer'}</div>
                      <div className="text-[11px] text-[#666666]">{ord.customerSnapshot?.primaryPhone || '—'}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#111111] flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-[#C6A75E]" />
                        {totalQty} pc ({ord.workItems.length} line{ord.workItems.length !== 1 ? 's' : ''})
                      </div>
                      <div className="text-[11px] text-[#555555] max-w-[240px] truncate">
                        {ord.workItems.map((w) => `${w.garmentName} ×${w.quantity}`).join(', ')}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${hasMeas ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                        {hasMeas ? 'Measurements Attached' : 'Check / Standard'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {ord.dueDate ? formatDateDDMMYYYY(ord.dueDate) : '—'}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusPill(ord.productionStatus)}`}>
                        {ord.productionStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => setDetailOrder(ord)}
                        className="min-h-[32px] px-2.5 text-[11px] font-semibold border border-[#D4D4D4] rounded-lg bg-white hover:bg-[#FAF7F0] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          const master = window.prompt(`Assign Cutting Master for ${ord.erpReference}:`, '') ?? '';
                          if (master.trim()) void updateCuttingStatus(ord.erpReference, 'CUTTING_ASSIGNED', { assignedTo: master.trim() });
                        }}
                        className="min-h-[32px] px-2.5 text-[11px] font-semibold border border-[#E5D4A6] rounded-lg bg-[#FAF7F0] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" /> Assign
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void updateCuttingStatus(ord.erpReference, 'CUTTING_IN_PROGRESS')}
                        className="min-h-[32px] px-2.5 text-[11px] font-bold bg-[#111111] text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 text-[#C6A75E]" /> Start
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void updateCuttingStatus(ord.erpReference, 'CUTTING_COMPLETED', {
                            sendToNextStage: true,
                            completeAllItems: true,
                          })
                        }
                        className="min-h-[32px] px-2.5 text-[11px] font-bold bg-emerald-700 text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowRight className="w-3 h-3" /> Complete → Stitch
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          const issue = window.prompt(`Report Cutting Issue / Missing Info for ${ord.erpReference}:`);
                          if (issue && issue.trim()) void updateCuttingStatus(ord.erpReference, 'CUTTING_ISSUE', { note: issue.trim() });
                        }}
                        className="min-h-[32px] px-2.5 text-[11px] font-semibold border border-red-200 text-red-600 rounded-lg bg-white hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Flag className="w-3 h-3" /> Issue
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Full Online Cutting Order Detail & Multi-Garment Item Tracker Modal */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E5D4A6] shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-[#111111] text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">
                  {detailOrder.erpReference} — E-Commerce Order {detailOrder.sourceCommerceOrderId}
                </h3>
                <p className="text-xs text-[#C6A75E]">
                  Sent by {detailOrder.transferredBy} • Status: {detailOrder.productionStatus.replace(/_/g, ' ')}
                </p>
              </div>
              <button type="button" onClick={() => setDetailOrder(null)} className="p-1.5 rounded hover:bg-white/10 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#FAF7F0] border border-[#E5D4A6] rounded-xl p-3.5">
                <div>
                  <div className="font-bold text-[#111111]">Customer Details</div>
                  <div className="mt-1">{detailOrder.customerSnapshot?.customerName} • {detailOrder.customerSnapshot?.primaryPhone}</div>
                  {detailOrder.customerSnapshot?.deliveryAddress && <div className="text-[#555555] mt-0.5">{detailOrder.customerSnapshot.deliveryAddress}</div>}
                </div>
                <div>
                  <div className="font-bold text-[#111111]">Special &amp; Cutting Instructions</div>
                  <div className="mt-1 text-[#444444]">{detailOrder.specialInstructions || 'No special instructions provided.'}</div>
                </div>
              </div>

              {/* Per-Garment Multi-Item Tracker */}
              <div className="space-y-2.5">
                <h4 className="font-bold text-sm text-[#111111] flex items-center gap-1.5">
                  <Ruler className="w-4 h-4 text-[#C6A75E]" /> Item-Level Garment Details &amp; Cutting Progress
                </h4>
                {detailOrder.workItems.map((wi) => (
                  <div key={wi.id} className="border border-[#E5E5E5] rounded-xl p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-sm text-[#111111]">{wi.garmentName}</span>
                        <span className="ml-2 text-[#666666]">Qty: <strong>{wi.quantity}</strong> • {wi.category || 'Garment'} {wi.size ? `• Size ${wi.size}` : ''} {wi.color ? `• ${wi.color}` : ''}</span>
                      </div>
                      <select
                        value={wi.workStatus}
                        disabled={busyRef === `${detailOrder.erpReference}-${wi.id}`}
                        onChange={(e) => void updateItemStatus(detailOrder.erpReference, wi.id, e.target.value)}
                        className="min-h-[34px] px-2.5 text-xs font-semibold border border-[#D4D4D4] rounded-lg bg-white"
                      >
                        {['RECEIVED', 'CUTTING_ASSIGNED', 'CUTTING_IN_PROGRESS', 'CUTTING_COMPLETED', 'STITCHING_STARTED', 'READY_FOR_QC', 'QC_PASSED', 'COMPLETED', 'CUTTING_ISSUE'].map((st) => (
                          <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                        ))}
                      </select>
                    </div>
                    {wi.customization && Object.keys(wi.customization).length > 0 && (
                      <div className="bg-[#FAFAFA] rounded-lg p-2 text-[11px] text-[#444444]">
                        <strong>Customization / Fabric / Neck:</strong> {JSON.stringify(wi.customization)}
                      </div>
                    )}
                    {wi.measurements && Object.keys(wi.measurements).length > 0 && (
                      <div className="bg-[#FAF7F0] rounded-lg p-2 text-[11px] text-[#111111]">
                        <strong>Measurements:</strong>{' '}
                        {Object.entries(wi.measurements)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Cutting & Handoff Audit Trail */}
              {detailOrder.history?.length > 0 && (
                <div className="border-t border-[#E5E5E5] pt-3">
                  <div className="font-bold text-[#111111] mb-1.5">Order Cutting &amp; Production Timeline</div>
                  <div className="space-y-1 text-[11px] text-[#555555]">
                    {detailOrder.history.map((h) => (
                      <div key={h.id}>
                        <strong>{new Date(h.createdAt).toLocaleString()}</strong> — {h.status} ({h.actor}): {h.note}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
