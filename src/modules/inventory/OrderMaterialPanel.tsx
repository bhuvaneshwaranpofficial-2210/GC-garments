import React, { useEffect, useState } from 'react';
import { Boxes, AlertTriangle, CheckCircle2, Plus, RefreshCw } from 'lucide-react';
import { fetchWithAuth } from './inventoryApi';

interface OrderMaterialPanelProps {
  orderId: string;
  garmentType?: string;
  department: 'CUTTING' | 'STITCHING' | 'TAILORING';
  orderType?: 'SHOP' | 'ERP';
}

export const OrderMaterialPanel: React.FC<OrderMaterialPanelProps> = ({
  orderId,
  garmentType = 'BLOUSE',
  department,
  orderType = 'ERP',
}) => {
  const [bom, setBom] = useState<any>(null);
  const [consumptions, setConsumptions] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [issuedQty, setIssuedQty] = useState('');
  const [returnedQty, setReturnedQty] = useState('');
  const [wastageQty, setWastageQty] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const loadData = async () => {
    if (!orderId) return;
    setLoading(true);
    try {
      const normalizedType = String(garmentType || 'BLOUSE').toUpperCase().includes('KURT')
        ? 'KURTHI'
        : 'BLOUSE';
      const [bomRes, conRes, invRes] = await Promise.all([
        fetchWithAuth('/api/inventory/bom/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ garmentType: normalizedType, quantity: 1 }),
        }),
        fetchWithAuth(`/api/inventory/consumption?orderId=${encodeURIComponent(orderId)}`),
        fetchWithAuth('/api/inventory?limit=100'),
      ]);
      if (bomRes.ok) setBom(await bomRes.json());
      if (conRes.ok) {
        const d = await conRes.json();
        setConsumptions(Array.isArray(d.data) ? d.data : []);
      }
      if (invRes.ok) {
        const d = await invRes.json();
        setItems(Array.isArray(d.data) ? d.data : []);
      }
    } catch {
      // ignore non-blocking errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [orderId, garmentType]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemId) {
      setFeedback({ type: 'err', msg: 'Select an inventory item first.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetchWithAuth('/api/inventory/consumption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          orderType,
          department,
          itemId: selectedItemId,
          issuedQty: Number(issuedQty) || 0,
          returnedQty: Number(returnedQty) || 0,
          wastageQty: Number(wastageQty) || 0,
          note: note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record consumption');
      setFeedback({ type: 'ok', msg: 'Actual material usage recorded in Shop Inventory ledger.' });
      setIssuedQty('');
      setReturnedQty('');
      setWastageQty('');
      setNote('');
      setShowIssueForm(false);
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error recording material usage' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-[#E5E5E5] rounded-xl p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0F0] pb-2.5">
        <div className="flex items-center gap-2">
          <Boxes className="w-4 h-4 text-[#C6A75E]" />
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
              Shop Inventory — Materials & Consumption ({department})
            </h4>
            <p className="text-[11px] text-[#666666]">
              BOM estimates are read-only; only actual issued/returned/wastage quantities update stock.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-2.5 py-1.5 text-xs font-medium border border-[#E5E5E5] rounded-lg hover:bg-[#FAF7F0] flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowIssueForm((v) => !v)}
            className="px-3 py-1.5 text-xs font-semibold bg-[#111111] text-white rounded-lg hover:bg-[#2A2A2A] flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5 text-[#C6A75E]" />
            Record Issue / Return / Wastage
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`text-xs px-3 py-2 rounded-lg border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {showIssueForm && (
        <form onSubmit={handleRecord} className="bg-[#FAF7F0] border border-[#E5D4A6] rounded-lg p-3 space-y-2.5">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-[#333333] mb-1">Material / Fabric</label>
              <select
                value={selectedItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] rounded-lg bg-white"
                required
              >
                <option value="">Select inventory item…</option>
                {items.map((it) => (
                  <option key={it.itemId} value={it.itemId}>
                    {it.name} ({it.sku || it.itemId}) — Avail: {it.availableQty} {it.unit}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#333333] mb-1">Issued Qty</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={issuedQty}
                onChange={(e) => setIssuedQty(e.target.value)}
                placeholder="e.g. 1.5"
                className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] rounded-lg bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#333333] mb-1">Returned</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={returnedQty}
                  onChange={(e) => setReturnedQty(e.target.value)}
                  placeholder="0"
                  className="w-full px-2 py-1.5 text-xs border border-[#D4D4D4] rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#333333] mb-1">Wastage</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={wastageQty}
                  onChange={(e) => setWastageQty(e.target.value)}
                  placeholder="0"
                  className="w-full px-2 py-1.5 text-xs border border-[#D4D4D4] rounded-lg bg-white"
                />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note (fabric batch, cutting remark…)"
              className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs border border-[#D4D4D4] rounded-lg bg-white"
            />
            <button
              type="submit"
              disabled={saving}
              className="px-3.5 py-1.5 text-xs font-semibold bg-[#111111] text-white rounded-lg hover:bg-[#333333] disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Ledger Entry'}
            </button>
          </div>
        </form>
      )}

      {/* BOM Estimated Requirements */}
      {bom?.requirements?.length > 0 && (
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#666666] mb-1.5">
            Estimated BOM ({bom.bomName || bom.garmentType})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {bom.requirements.map((req: any, idx: number) => (
              <div
                key={idx}
                className={`p-2.5 rounded-lg border text-xs ${
                  req.status === 'SHORTAGE'
                    ? 'bg-red-50/70 border-red-200'
                    : 'bg-[#FAFAFA] border-[#E5E5E5]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-semibold text-[#111111]">
                  <span className="truncate">{req.materialLabel}</span>
                  {req.status === 'SHORTAGE' ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                </div>
                <div className="text-[11px] text-[#555555] mt-0.5">
                  Est: <strong>{req.estimatedQty} {req.unit}</strong> • Avail: <strong>{req.availableStock}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actual Recorded Consumption */}
      {consumptions.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F8F8F8] text-[#555555] border-y border-[#E5E5E5]">
                <th className="text-left py-1.5 px-2 font-semibold">Material</th>
                <th className="text-left py-1.5 px-2 font-semibold">Dept</th>
                <th className="text-right py-1.5 px-2 font-semibold">Issued</th>
                <th className="text-right py-1.5 px-2 font-semibold">Returned</th>
                <th className="text-right py-1.5 px-2 font-semibold">Wastage</th>
                <th className="text-right py-1.5 px-2 font-semibold">Net Used</th>
                <th className="text-left py-1.5 px-2 font-semibold">Staff</th>
              </tr>
            </thead>
            <tbody>
              {consumptions.map((c) => (
                <tr key={c.consumptionId} className="border-b border-[#F0F0F0]">
                  <td className="py-1.5 px-2 font-medium text-[#111111]">{c.itemName}</td>
                  <td className="py-1.5 px-2">{c.department}</td>
                  <td className="py-1.5 px-2 text-right">{c.issuedQty} {c.unit}</td>
                  <td className="py-1.5 px-2 text-right text-emerald-700">{c.returnedQty}</td>
                  <td className="py-1.5 px-2 text-right text-red-600">{c.wastageQty}</td>
                  <td className="py-1.5 px-2 text-right font-semibold">{c.netConsumedQty}</td>
                  <td className="py-1.5 px-2 text-[#666666]">{c.staffName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
