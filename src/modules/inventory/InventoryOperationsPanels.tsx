import React, { useEffect, useState } from 'react';
import {
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ArrowRightLeft,
  Download,
  Calculator,
  PackageCheck,
} from 'lucide-react';
import { fetchWithAuth } from './inventoryApi';

export interface OpsPanelSharedProps {
  items: any[];
  categories: any[];
  locations: any[];
  suppliers: any[];
  units: any[];
  canManage: boolean;
  onRefreshAll: () => Promise<void>;
  notify: (type: 'ok' | 'err', msg: string) => void;
}

function downloadCsv(filename: string, rows: Record<string, any>[]) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: any) => {
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── 1. CATEGORIES & SUBCATEGORIES ────────────────────────────────────────────
export const CategoriesPanel: React.FC<OpsPanelSharedProps> = ({ categories, canManage, onRefreshAll, notify }) => {
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [itemType, setItemType] = useState('MATERIAL');
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetchWithAuth('/api/inventory/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), parentId: parentId || null, itemType }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to add category');
      setName('');
      setParentId('');
      notify('ok', `Category "${d.data.name}" created.`);
      await onRefreshAll();
    } catch (err: any) {
      notify('err', err?.message || 'Error creating category');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {canManage && (
        <form onSubmit={handleCreate} className="bg-white border border-[#E5E5E5] rounded-xl p-4 flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-semibold mb-1">New Category / Subcategory Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Organza Silk, Zari Borders" className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" required />
          </div>
          <div className="w-48">
            <label className="block text-xs font-semibold mb-1">Parent Category (Optional)</label>
            <select value={parentId} onChange={(e) => setParentId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white">
              <option value="">Top-Level Category</option>
              {categories.filter((c) => !c.parentId).map((c) => (
                <option key={c.categoryId} value={c.categoryId}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="w-44">
            <label className="block text-xs font-semibold mb-1">Group Type</label>
            <select value={itemType} onChange={(e) => setItemType(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white">
              <option value="FABRIC">Fabric</option>
              <option value="ACCESSORY">Accessory</option>
              <option value="READY_MADE">Ready-Made</option>
              <option value="MATERIAL">Material</option>
            </select>
          </div>
          <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-bold bg-[#111111] text-white rounded-lg hover:bg-[#2A2A2A] flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[#C6A75E]" /> Add Category
          </button>
        </form>
      )}

      <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-[#111111] text-white text-xs uppercase tracking-wider">
            <tr>
              <th className="text-left px-4 py-3">Category</th>
              <th className="text-left px-4 py-3">Parent</th>
              <th className="text-left px-4 py-3">Type</th>
              <th className="text-left px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F0]">
            {categories.map((c) => {
              const parent = categories.find((p) => p.categoryId === c.parentId);
              return (
                <tr key={c.categoryId} className="hover:bg-[#FAF7F0]">
                  <td className="px-4 py-2.5 font-semibold text-[#111111]">{c.name}</td>
                  <td className="px-4 py-2.5 text-[#666666]">{parent ? parent.name : '—'}</td>
                  <td className="px-4 py-2.5"><span className="px-2 py-0.5 text-xs rounded-full bg-[#F5EBD0] text-[#111111] font-medium">{c.itemType}</span></td>
                  <td className="px-4 py-2.5"><span className="text-xs font-semibold text-emerald-700">{c.isActive ? 'Active' : 'Inactive'}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ── 2. STOCK MOVEMENTS LEDGER ────────────────────────────────────────────────
export const StockMovementsPanel: React.FC<OpsPanelSharedProps> = ({ items, locations, canManage, onRefreshAll, notify }) => {
  const [movements, setMovements] = useState<any[]>([]);
  const [filterType, setFilterType] = useState('ALL');
  const [itemId, setItemId] = useState('');
  const [type, setType] = useState('RECEIVED');
  const [quantity, setQuantity] = useState('');
  const [locationId, setLocationId] = useState('LOC-SHOP');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const res = await fetchWithAuth(`/api/inventory/movements?limit=150${filterType !== 'ALL' ? `&type=${filterType}` : ''}`);
    if (res.ok) {
      const d = await res.json();
      setMovements(d.data || []);
    }
  };

  useEffect(() => { void load(); }, [filterType]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemId || !quantity) return;
    setSaving(true);
    try {
      const res = await fetchWithAuth(`/api/inventory/${encodeURIComponent(itemId)}/movement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, quantity: Number(quantity), locationId, reason: reason.trim(), note: reason.trim() }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Movement failed');
      notify('ok', `Stock ${type} recorded. New balance: ${d.movement.newQuantity}`);
      setQuantity('');
      setReason('');
      await Promise.all([load(), onRefreshAll()]);
    } catch (err: any) {
      notify('err', err?.message || 'Movement error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {canManage && (
        <form onSubmit={handleRecord} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Inventory Item *</label>
            <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white" required>
              <option value="">Select item…</option>
              {items.map((it) => (
                <option key={it.itemId} value={it.itemId}>{it.name} ({it.sku || it.itemId}) — {it.quantity} {it.unit}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Operation</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white">
              <option value="RECEIVED">Stock Receiving (+)</option>
              <option value="ISSUED">Stock Issuing (-)</option>
              <option value="RETURN">Material Return (+)</option>
              <option value="DAMAGED">Damaged Stock (-)</option>
              <option value="WASTAGE">Wastage (-)</option>
              <option value="ADJUSTMENT">Adjustment (+/-)</option>
              <option value="CORRECTION">Stock Correction (+/-)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Quantity *</label>
            <input type="number" step="0.001" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="e.g. 2.75" className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Location</label>
            <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white">
              {locations.map((l) => <option key={l.locationId} value={l.locationId}>{l.name}</option>)}
            </select>
          </div>
          <div>
            <button type="submit" disabled={saving} className="w-full px-4 py-2 text-xs font-bold bg-[#111111] text-white rounded-lg hover:bg-[#2A2A2A]">
              {saving ? 'Posting…' : 'Post to Ledger'}
            </button>
          </div>
          <div className="md:col-span-6">
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason / Reference note (bill #, cutting slip, supplier receipt…)" className="w-full px-3 py-1.5 text-xs border border-[#D4D4D4] rounded-lg" />
          </div>
        </form>
      )}

      <div className="flex items-center justify-between">
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="px-3 py-1.5 text-xs border border-[#D4D4D4] rounded-lg bg-white">
          <option value="ALL">All Movement Types</option>
          {['RECEIVED', 'ISSUED', 'SALE', 'SALE_CANCEL', 'CONSUMPTION', 'RETURN', 'DAMAGED', 'WASTAGE', 'ADJUSTMENT', 'TRANSFER_OUT', 'TRANSFER_IN', 'RESERVATION'].map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <button type="button" onClick={() => downloadCsv('gcg-stock-movements.csv', movements)} className="px-3 py-1.5 text-xs font-semibold border border-[#D4D4D4] rounded-lg bg-white hover:bg-[#FAF7F0] flex items-center gap-1.5">
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#111111] text-white uppercase tracking-wider">
            <tr>
              <th className="text-left px-3 py-2.5">Date</th>
              <th className="text-left px-3 py-2.5">Item</th>
              <th className="text-left px-3 py-2.5">Type</th>
              <th className="text-right px-3 py-2.5">Qty</th>
              <th className="text-right px-3 py-2.5">Prev → New</th>
              <th className="text-left px-3 py-2.5">Location</th>
              <th className="text-left px-3 py-2.5">Ref / Dept</th>
              <th className="text-left px-3 py-2.5">Staff</th>
              <th className="text-left px-3 py-2.5">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F0]">
            {movements.length === 0 ? (
              <tr><td colSpan={9} className="text-center py-8 text-[#777777]">No stock movements recorded yet.</td></tr>
            ) : movements.map((m) => (
              <tr key={m.movementId} className="hover:bg-[#FAF7F0]">
                <td className="px-3 py-2 whitespace-nowrap text-[#555555]">{new Date(m.createdAt).toLocaleString()}</td>
                <td className="px-3 py-2 font-semibold text-[#111111]">{m.itemName} <span className="text-[#777777] font-normal">({m.sku || m.itemId})</span></td>
                <td className="px-3 py-2"><span className="px-2 py-0.5 rounded-full font-bold bg-[#F5EBD0] text-[#111111]">{m.type}</span></td>
                <td className="px-3 py-2 text-right font-bold">{m.quantity} {m.unit}</td>
                <td className="px-3 py-2 text-right text-[#555555]">{m.previousQuantity} → <strong>{m.newQuantity}</strong></td>
                <td className="px-3 py-2">{m.locationName}</td>
                <td className="px-3 py-2">{m.referenceOrderId || m.sourceDepartment || '—'}</td>
                <td className="px-3 py-2">{m.recordedBy}</td>
                <td className="px-3 py-2 text-[#555555] max-w-[200px] truncate">{m.reason || m.note || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ── 3. STOCK RESERVATIONS ────────────────────────────────────────────────────
export const ReservationsPanel: React.FC<OpsPanelSharedProps> = ({ items, locations, onRefreshAll, notify }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [itemId, setItemId] = useState('');
  const [orderId, setOrderId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [locationId, setLocationId] = useState('LOC-SHOP');

  const load = async () => {
    const res = await fetchWithAuth('/api/inventory/reservations');
    if (res.ok) setRows((await res.json()).data || []);
  };
  useEffect(() => { void load(); }, []);

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/inventory/reservations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, orderId: orderId.trim(), quantity: Number(quantity), locationId, orderType: 'SHOP' }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Reservation failed');
    notify('ok', `Reserved ${quantity} for Order ${orderId}.`);
    setOrderId('');
    setQuantity('');
    await Promise.all([load(), onRefreshAll()]);
  };

  const handleRelease = async (id: string) => {
    const res = await fetchWithAuth(`/api/inventory/reservations/${encodeURIComponent(id)}/release`, { method: 'POST' });
    if (!res.ok) return notify('err', 'Failed to release reservation');
    notify('ok', 'Reservation released back to available stock.');
    await Promise.all([load(), onRefreshAll()]);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleReserve} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold mb-1">Material / Item *</label>
          <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white" required>
            <option value="">Select item…</option>
            {items.map((it) => <option key={it.itemId} value={it.itemId}>{it.name} (Avail: {it.availableQty} {it.unit})</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Order / Bill ID *</label>
          <input value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="e.g. SH010127001" className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" required />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Reserve Qty *</label>
          <input type="number" step="0.01" min="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" required />
        </div>
        <button type="submit" className="px-4 py-2 text-xs font-bold bg-[#111111] text-white rounded-lg hover:bg-[#2A2A2A]">Reserve Stock</button>
      </form>

      <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#111111] text-white uppercase tracking-wider">
            <tr>
              <th className="text-left px-3 py-2.5">Order ID</th>
              <th className="text-left px-3 py-2.5">Item</th>
              <th className="text-right px-3 py-2.5">Reserved Qty</th>
              <th className="text-left px-3 py-2.5">Location</th>
              <th className="text-left px-3 py-2.5">Status</th>
              <th className="text-left px-3 py-2.5">By</th>
              <th className="text-right px-3 py-2.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F0]">
            {rows.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-8 text-[#777777]">No stock reservations yet.</td></tr>
            ) : rows.map((r) => (
              <tr key={r.reservationId}>
                <td className="px-3 py-2 font-bold text-[#111111]">{r.orderId}</td>
                <td className="px-3 py-2">{r.itemName}</td>
                <td className="px-3 py-2 text-right font-semibold">{r.quantity} {r.unit}</td>
                <td className="px-3 py-2">{r.locationName}</td>
                <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full font-bold ${r.status === 'ACTIVE' ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'}`}>{r.status}</span></td>
                <td className="px-3 py-2">{r.reservedBy}</td>
                <td className="px-3 py-2 text-right">
                  {r.status === 'ACTIVE' && (
                    <button type="button" onClick={() => void handleRelease(r.reservationId)} className="px-2.5 py-1 text-xs font-semibold bg-[#111111] text-white rounded-md hover:bg-[#333333]">
                      Release
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ── 4. MATERIAL REQUIREMENTS (BOM) ───────────────────────────────────────────
export const BomPanel: React.FC<OpsPanelSharedProps> = ({ notify }) => {
  const [boms, setBoms] = useState<any[]>([]);
  const [calcGarment, setCalcGarment] = useState('BLOUSE');
  const [calcQty, setCalcQty] = useState('1');
  const [calcResult, setCalcResult] = useState<any>(null);

  const load = async () => {
    const res = await fetchWithAuth('/api/inventory/bom');
    if (res.ok) setBoms((await res.json()).data || []);
  };
  useEffect(() => { void load(); }, []);

  const runCalc = async () => {
    const res = await fetchWithAuth('/api/inventory/bom/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ garmentType: calcGarment, quantity: Number(calcQty) || 1 }),
    });
    if (res.ok) setCalcResult(await res.json());
    else notify('err', 'Failed to calculate BOM');
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#FAF7F0] border border-[#E5D4A6] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Garment Type</label>
            <select value={calcGarment} onChange={(e) => setCalcGarment(e.target.value)} className="px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white">
              {boms.map((b) => <option key={b.bomId} value={b.garmentType}>{b.garmentType} — {b.name}</option>)}
            </select>
          </div>
          <div className="w-28">
            <label className="block text-xs font-semibold mb-1">Pieces</label>
            <input type="number" min="1" value={calcQty} onChange={(e) => setCalcQty(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white" />
          </div>
          <button type="button" onClick={() => void runCalc()} className="px-4 py-2 text-xs font-bold bg-[#111111] text-white rounded-lg flex items-center gap-1.5">
            <Calculator className="w-4 h-4 text-[#C6A75E]" /> Estimate Stock & Shortages
          </button>
        </div>

        {calcResult && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 pt-2">
            {calcResult.requirements.map((r: any, i: number) => (
              <div key={i} className={`p-3 rounded-lg border text-xs bg-white ${r.status === 'SHORTAGE' ? 'border-red-300' : 'border-emerald-200'}`}>
                <div className="font-bold text-[#111111] flex items-center justify-between">
                  <span>{r.materialLabel}</span>
                  {r.status === 'SHORTAGE' ? <AlertTriangle className="w-4 h-4 text-red-600" /> : <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                </div>
                <div className="text-[#555555] mt-1">Need: <strong>{r.estimatedQty} {r.unit}</strong></div>
                <div className="text-[#555555]">Available: <strong>{r.availableStock}</strong> {r.shortageQty > 0 && <span className="text-red-600 font-bold">(Short {r.shortageQty})</span>}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {boms.map((b) => (
          <div key={b.bomId} className="bg-white border border-[#E5E5E5] rounded-xl p-4">
            <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-2 mb-2.5">
              <div>
                <h4 className="font-bold text-sm text-[#111111]">{b.name}</h4>
                <p className="text-xs text-[#666666]">{b.garmentType} • {b.notes}</p>
              </div>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-[#F5EBD0]">{b.items.length} items</span>
            </div>
            <ul className="space-y-1.5 text-xs">
              {b.items.map((bi: any) => (
                <li key={bi.id} className="flex items-center justify-between py-1 border-b border-[#FAFAFA]">
                  <span className="font-medium text-[#111111]">{bi.materialLabel} <span className="text-[#777777]">({bi.materialCategory})</span></span>
                  <span className="font-bold">{bi.defaultQty} {bi.unit}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── 5. MATERIAL CONSUMPTION ──────────────────────────────────────────────────
export const ConsumptionPanel: React.FC<OpsPanelSharedProps> = ({ items, onRefreshAll, notify }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [orderId, setOrderId] = useState('');
  const [department, setDepartment] = useState('CUTTING');
  const [itemId, setItemId] = useState('');
  const [issuedQty, setIssuedQty] = useState('');
  const [returnedQty, setReturnedQty] = useState('');
  const [wastageQty, setWastageQty] = useState('');
  const [note, setNote] = useState('');

  const load = async () => {
    const res = await fetchWithAuth('/api/inventory/consumption');
    if (res.ok) setRows((await res.json()).data || []);
  };
  useEffect(() => { void load(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/inventory/consumption', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: orderId.trim(),
        department,
        itemId,
        issuedQty: Number(issuedQty) || 0,
        returnedQty: Number(returnedQty) || 0,
        wastageQty: Number(wastageQty) || 0,
        note: note.trim(),
      }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Failed to log consumption');
    notify('ok', 'Actual material consumption logged and deducted from Shop Inventory.');
    setOrderId(''); setIssuedQty(''); setReturnedQty(''); setWastageQty(''); setNote('');
    await Promise.all([load(), onRefreshAll()]);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold mb-1">Order ID *</label>
          <input value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="SH010127001" className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" required />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Department</label>
          <select value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white">
            <option value="CUTTING">Cutting</option>
            <option value="STITCHING">Stitching</option>
            <option value="TAILORING">Tailoring</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold mb-1">Material *</label>
          <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white" required>
            <option value="">Select item…</option>
            {items.map((it) => <option key={it.itemId} value={it.itemId}>{it.name} (Avail: {it.availableQty} {it.unit})</option>)}
          </select>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <div>
            <label className="block text-[11px] font-semibold mb-1">Issued</label>
            <input type="number" step="0.01" min="0" value={issuedQty} onChange={(e) => setIssuedQty(e.target.value)} className="w-full px-2 py-2 text-xs border border-[#D4D4D4] rounded-lg" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Return</label>
            <input type="number" step="0.01" min="0" value={returnedQty} onChange={(e) => setReturnedQty(e.target.value)} className="w-full px-2 py-2 text-xs border border-[#D4D4D4] rounded-lg" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Waste</label>
            <input type="number" step="0.01" min="0" value={wastageQty} onChange={(e) => setWastageQty(e.target.value)} className="w-full px-2 py-2 text-xs border border-[#D4D4D4] rounded-lg" />
          </div>
        </div>
        <button type="submit" className="px-4 py-2 text-xs font-bold bg-[#111111] text-white rounded-lg">Record Usage</button>
      </form>

      <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#111111] text-white uppercase tracking-wider">
            <tr>
              <th className="text-left px-3 py-2.5">Date</th>
              <th className="text-left px-3 py-2.5">Order</th>
              <th className="text-left px-3 py-2.5">Dept</th>
              <th className="text-left px-3 py-2.5">Material</th>
              <th className="text-right px-3 py-2.5">Issued</th>
              <th className="text-right px-3 py-2.5">Returned</th>
              <th className="text-right px-3 py-2.5">Wastage</th>
              <th className="text-right px-3 py-2.5">Net Used</th>
              <th className="text-left px-3 py-2.5">Staff</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F0]">
            {rows.length === 0 ? (
              <tr><td colSpan={9} className="text-center py-8 text-[#777777]">No actual consumption records yet.</td></tr>
            ) : rows.map((c) => (
              <tr key={c.consumptionId}>
                <td className="px-3 py-2 text-[#555555]">{new Date(c.createdAt).toLocaleDateString()}</td>
                <td className="px-3 py-2 font-bold">{c.orderId}</td>
                <td className="px-3 py-2">{c.department}</td>
                <td className="px-3 py-2 font-medium">{c.itemName}</td>
                <td className="px-3 py-2 text-right">{c.issuedQty} {c.unit}</td>
                <td className="px-3 py-2 text-right text-emerald-700">{c.returnedQty}</td>
                <td className="px-3 py-2 text-right text-red-600">{c.wastageQty}</td>
                <td className="px-3 py-2 text-right font-bold">{c.netConsumedQty}</td>
                <td className="px-3 py-2">{c.staffName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ── 6. SUPPLIERS & PURCHASE ORDERS ───────────────────────────────────────────
export const SuppliersPanel: React.FC<OpsPanelSharedProps> = ({ suppliers, canManage, onRefreshAll, notify }) => {
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [leadTimeDays, setLeadTimeDays] = useState('3');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/inventory/suppliers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, contactName, phone, gstNumber, leadTimeDays: Number(leadTimeDays) || 3 }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Failed to add supplier');
    notify('ok', `Supplier "${name}" added.`);
    setName(''); setContactName(''); setPhone(''); setGstNumber('');
    await onRefreshAll();
  };

  return (
    <div className="space-y-4">
      {canManage && (
        <form onSubmit={handleAdd} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Supplier Name *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Surat Silk Mills" className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Contact Person</label>
            <input value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">GST / Lead Days</label>
            <input value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} placeholder="GSTIN" className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" />
          </div>
          <button type="submit" className="px-4 py-2 text-xs font-bold bg-[#111111] text-white rounded-lg">Add Supplier</button>
        </form>
      )}
      <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#111111] text-white uppercase tracking-wider">
            <tr>
              <th className="text-left px-3 py-2.5">Supplier</th>
              <th className="text-left px-3 py-2.5">Contact</th>
              <th className="text-left px-3 py-2.5">Phone</th>
              <th className="text-left px-3 py-2.5">GST</th>
              <th className="text-right px-3 py-2.5">Lead Time</th>
              <th className="text-right px-3 py-2.5">Linked Items</th>
              <th className="text-right px-3 py-2.5">POs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F0]">
            {suppliers.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-8 text-[#777777]">No suppliers added yet.</td></tr>
            ) : suppliers.map((s) => (
              <tr key={s.supplierId}>
                <td className="px-3 py-2 font-bold text-[#111111]">{s.name}</td>
                <td className="px-3 py-2">{s.contactName || '—'}</td>
                <td className="px-3 py-2">{s.phone || '—'}</td>
                <td className="px-3 py-2">{s.gstNumber || '—'}</td>
                <td className="px-3 py-2 text-right">{s.leadTimeDays} days</td>
                <td className="px-3 py-2 text-right">{s.itemCount ?? 0}</td>
                <td className="px-3 py-2 text-right">{s.poCount ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const PurchaseOrdersPanel: React.FC<OpsPanelSharedProps> = ({ items, suppliers, locations, canManage, onRefreshAll, notify }) => {
  const [pos, setPos] = useState<any[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [itemId, setItemId] = useState('');
  const [orderedQty, setOrderedQty] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [destinationLocId, setDestinationLocId] = useState('LOC-SHOP');

  const load = async () => {
    const res = await fetchWithAuth('/api/inventory/purchase-orders');
    if (res.ok) setPos((await res.json()).data || []);
  };
  useEffect(() => { void load(); }, []);

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/inventory/purchase-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        supplierId,
        destinationLocId,
        items: [{ itemId, orderedQty: Number(orderedQty), unitCost: Number(unitCost) || 0 }],
      }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Failed to create PO');
    notify('ok', `Purchase Order ${d.data.poNumber} created.`);
    setOrderedQty(''); setUnitCost('');
    await load();
  };

  const handleApprove = async (poId: string) => {
    const res = await fetchWithAuth(`/api/inventory/purchase-orders/${encodeURIComponent(poId)}/approve`, { method: 'POST' });
    if (res.ok) { notify('ok', 'PO Approved.'); await load(); }
  };

  const handleReceive = async (po: any) => {
    const invRef = window.prompt(`Enter Supplier Invoice Reference for ${po.poNumber} (optional):`, po.supplierInvoiceRef || '') ?? '';
    const res = await fetchWithAuth(`/api/inventory/purchase-orders/${encodeURIComponent(po.poId)}/receive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ supplierInvoiceRef: invRef }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Receipt failed');
    notify('ok', `PO ${po.poNumber} received into Shop Inventory ledger.`);
    await Promise.all([load(), onRefreshAll()]);
  };

  return (
    <div className="space-y-4">
      {canManage && (
        <form onSubmit={handleCreatePo} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold mb-1">Supplier *</label>
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white" required>
              <option value="">Select supplier…</option>
              {suppliers.map((s) => <option key={s.supplierId} value={s.supplierId}>{s.name}</option>)}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Item *</label>
            <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white" required>
              <option value="">Select item…</option>
              {items.map((it) => <option key={it.itemId} value={it.itemId}>{it.name} ({it.unit})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Order Qty *</label>
            <input type="number" step="0.01" min="0.01" value={orderedQty} onChange={(e) => setOrderedQty(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Unit Cost (₹)</label>
            <input type="number" step="0.01" min="0" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" />
          </div>
          <button type="submit" className="px-4 py-2 text-xs font-bold bg-[#111111] text-white rounded-lg">Create PO</button>
        </form>
      )}

      <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#111111] text-white uppercase tracking-wider">
            <tr>
              <th className="text-left px-3 py-2.5">PO Number</th>
              <th className="text-left px-3 py-2.5">Supplier</th>
              <th className="text-left px-3 py-2.5">Items</th>
              <th className="text-right px-3 py-2.5">Total (₹)</th>
              <th className="text-left px-3 py-2.5">Invoice Ref</th>
              <th className="text-left px-3 py-2.5">Status</th>
              <th className="text-right px-3 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F0]">
            {pos.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-8 text-[#777777]">No purchase orders yet.</td></tr>
            ) : pos.map((po) => (
              <tr key={po.poId}>
                <td className="px-3 py-2 font-bold text-[#111111]">{po.poNumber}</td>
                <td className="px-3 py-2">{po.supplierName}</td>
                <td className="px-3 py-2">{po.items.map((i: any) => `${i.itemName} (${i.receivedQty}/${i.orderedQty})`).join(', ')}</td>
                <td className="px-3 py-2 text-right font-semibold">₹{po.totalAmount.toLocaleString('en-IN')}</td>
                <td className="px-3 py-2">{po.supplierInvoiceRef || '—'}</td>
                <td className="px-3 py-2"><span className="px-2 py-0.5 rounded-full font-bold bg-[#F5EBD0]">{po.status}</span></td>
                <td className="px-3 py-2 text-right space-x-1.5">
                  {canManage && po.status === 'REQUISITION' && (
                    <button type="button" onClick={() => void handleApprove(po.poId)} className="px-2.5 py-1 bg-amber-600 text-white rounded font-semibold">Approve</button>
                  )}
                  {canManage && ['APPROVED', 'PARTIALLY_RECEIVED', 'REQUISITION'].includes(po.status) && (
                    <button type="button" onClick={() => void handleReceive(po)} className="px-2.5 py-1 bg-emerald-700 text-white rounded font-semibold inline-flex items-center gap-1">
                      <PackageCheck className="w-3 h-3" /> Receive
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ── 7. MULTI-LOCATION STOCK TRANSFERS ────────────────────────────────────────
export const TransfersPanel: React.FC<OpsPanelSharedProps> = ({ items, locations, canManage, onRefreshAll, notify }) => {
  const [transfers, setTransfers] = useState<any[]>([]);
  const [fromLocationId, setFromLocationId] = useState('LOC-SHOP');
  const [toLocationId, setToLocationId] = useState('LOC-CUT');
  const [itemId, setItemId] = useState('');
  const [quantity, setQuantity] = useState('');

  const load = async () => {
    const res = await fetchWithAuth('/api/inventory/transfers');
    if (res.ok) setTransfers((await res.json()).data || []);
  };
  useEffect(() => { void load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/inventory/transfers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fromLocationId, toLocationId, items: [{ itemId, quantity: Number(quantity) }] }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Transfer failed');
    notify('ok', `Transfer ${d.data.transferNumber} created.`);
    setQuantity('');
    await load();
  };

  const act = async (id: string, action: 'approve' | 'receive') => {
    const res = await fetchWithAuth(`/api/inventory/transfers/${encodeURIComponent(id)}/${action}`, { method: 'POST' });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || `Transfer ${action} failed`);
    notify('ok', action === 'approve' ? 'Transfer dispatched (In-Transit).' : 'Transfer received at destination.');
    await Promise.all([load(), onRefreshAll()]);
  };

  return (
    <div className="space-y-4">
      {canManage && (
        <form onSubmit={handleCreate} className="bg-white border border-[#E5E5E5] rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold mb-1">From Location</label>
            <select value={fromLocationId} onChange={(e) => setFromLocationId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white">
              {locations.map((l) => <option key={l.locationId} value={l.locationId}>{l.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">To Location</label>
            <select value={toLocationId} onChange={(e) => setToLocationId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white">
              {locations.map((l) => <option key={l.locationId} value={l.locationId}>{l.name}</option>)}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Item *</label>
            <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white" required>
              <option value="">Select item…</option>
              {items.map((it) => <option key={it.itemId} value={it.itemId}>{it.name} ({it.quantity} {it.unit})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Qty *</label>
            <input type="number" step="0.01" min="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg" required />
          </div>
          <button type="submit" className="px-4 py-2 text-xs font-bold bg-[#111111] text-white rounded-lg flex items-center justify-center gap-1">
            <ArrowRightLeft className="w-3.5 h-3.5 text-[#C6A75E]" /> Request Transfer
          </button>
        </form>
      )}

      <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#111111] text-white uppercase tracking-wider">
            <tr>
              <th className="text-left px-3 py-2.5">Transfer #</th>
              <th className="text-left px-3 py-2.5">From → To</th>
              <th className="text-left px-3 py-2.5">Items</th>
              <th className="text-left px-3 py-2.5">Status</th>
              <th className="text-right px-3 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F0]">
            {transfers.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-8 text-[#777777]">No stock transfers yet.</td></tr>
            ) : transfers.map((t) => (
              <tr key={t.transferId}>
                <td className="px-3 py-2 font-bold">{t.transferNumber}</td>
                <td className="px-3 py-2">{t.fromLocationName} → <strong>{t.toLocationName}</strong></td>
                <td className="px-3 py-2">{t.items.map((i: any) => `${i.itemName} (${i.quantity} ${i.unit})`).join(', ')}</td>
                <td className="px-3 py-2"><span className="px-2 py-0.5 rounded-full font-bold bg-[#F5EBD0]">{t.status}</span></td>
                <td className="px-3 py-2 text-right space-x-1.5">
                  {canManage && t.status === 'PENDING' && (
                    <button type="button" onClick={() => void act(t.transferId, 'approve')} className="px-2.5 py-1 bg-amber-600 text-white rounded font-semibold">Approve & Dispatch</button>
                  )}
                  {canManage && t.status === 'IN_TRANSIT' && (
                    <button type="button" onClick={() => void act(t.transferId, 'receive')} className="px-2.5 py-1 bg-emerald-700 text-white rounded font-semibold">Confirm Receipt</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ── 8. LOW STOCK ALERTS ──────────────────────────────────────────────────────
export const AlertsPanel: React.FC<OpsPanelSharedProps> = ({ canManage, notify }) => {
  const [alerts, setAlerts] = useState<any[]>([]);
  const load = async () => {
    const res = await fetchWithAuth('/api/inventory/alerts?status=ACTIVE');
    if (res.ok) setAlerts((await res.json()).data || []);
  };
  useEffect(() => { void load(); }, []);

  const acknowledge = async (id: string) => {
    const res = await fetchWithAuth(`/api/inventory/alerts/${encodeURIComponent(id)}/acknowledge`, { method: 'POST' });
    if (res.ok) { notify('ok', 'Alert acknowledged.'); await load(); }
  };

  return (
    <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="bg-[#111111] text-white uppercase tracking-wider">
          <tr>
            <th className="text-left px-3 py-2.5">Severity</th>
            <th className="text-left px-3 py-2.5">Item</th>
            <th className="text-right px-3 py-2.5">Available</th>
            <th className="text-right px-3 py-2.5">Reorder Threshold</th>
            <th className="text-right px-3 py-2.5">Suggested Purchase</th>
            <th className="text-left px-3 py-2.5">Supplier</th>
            <th className="text-right px-3 py-2.5">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F0F0F0]">
          {alerts.length === 0 ? (
            <tr><td colSpan={7} className="text-center py-8 text-emerald-700 font-semibold">All stock levels are healthy — no active low-stock alerts.</td></tr>
          ) : alerts.map((a) => (
            <tr key={a.alertId}>
              <td className="px-3 py-2">
                <span className={`px-2 py-0.5 rounded-full font-bold ${a.alertType === 'OUT_OF_STOCK' ? 'bg-red-100 text-red-700' : a.alertType === 'CRITICAL' ? 'bg-orange-100 text-orange-800' : 'bg-amber-100 text-amber-800'}`}>
                  {a.alertType}
                </span>
              </td>
              <td className="px-3 py-2 font-bold text-[#111111]">{a.itemName} <span className="text-[#777777] font-normal">({a.sku || a.itemId})</span></td>
              <td className="px-3 py-2 text-right font-bold text-red-600">{a.availableQty} {a.unit}</td>
              <td className="px-3 py-2 text-right">{a.thresholdQty} {a.unit}</td>
              <td className="px-3 py-2 text-right font-bold text-emerald-700">+{a.suggestedReorderQty} {a.unit}</td>
              <td className="px-3 py-2">{a.supplierName || 'Unassigned'}</td>
              <td className="px-3 py-2 text-right">
                {canManage && a.status === 'OPEN' && (
                  <button type="button" onClick={() => void acknowledge(a.alertId)} className="px-2.5 py-1 bg-[#111111] text-white rounded font-semibold">Acknowledge</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ── 9. INVENTORY REPORTS (All 13 Live DB Reports) ────────────────────────────
const REPORT_TYPES = [
  { id: 'stock-summary', label: 'Stock Summary' },
  { id: 'valuation', label: 'Inventory Valuation' },
  { id: 'low-stock', label: 'Low Stock Report' },
  { id: 'movements', label: 'Stock Movements' },
  { id: 'location-wise', label: 'Location-wise Stock' },
  { id: 'consumption', label: 'Material Consumption' },
  { id: 'wastage', label: 'Wastage Report' },
  { id: 'purchases', label: 'Purchase Report' },
  { id: 'supplier-performance', label: 'Supplier Performance' },
  { id: 'fast-moving', label: 'Fast-Moving Items' },
  { id: 'slow-moving', label: 'Slow-Moving Items' },
  { id: 'dead-stock', label: 'Dead Stock' },
];

export const ReportsPanel: React.FC<OpsPanelSharedProps> = () => {
  const [reportType, setReportType] = useState('stock-summary');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const load = async (type: string) => {
    setLoading(true);
    try {
      const res = await fetchWithAuth(`/api/inventory/reports/${type}`);
      if (res.ok) setReport(await res.json());
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(reportType); }, [reportType]);

  const rows: any[] = report?.data || [];
  const cols = rows.length > 0 ? Object.keys(rows[0]).filter((k) => !['images', 'attributes', 'locationStocks'].includes(k)).slice(0, 8) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.id}
              type="button"
              onClick={() => setReportType(rt.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                reportType === rt.id ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#333333] border-[#E5E5E5] hover:bg-[#FAF7F0]'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={rows.length === 0}
          onClick={() => downloadCsv(`gcg-inventory-${reportType}.csv`, rows)}
          className="px-3 py-1.5 text-xs font-bold bg-[#111111] text-white rounded-lg disabled:opacity-40 flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5 text-[#C6A75E]" /> Export CSV
        </button>
      </div>

      {report && (report.totalPurchaseValue !== undefined || report.totalSpend !== undefined) && (
        <div className="flex flex-wrap gap-4 bg-[#FAF7F0] border border-[#E5D4A6] rounded-xl px-4 py-3 text-xs">
          <span>Records: <strong>{report.count}</strong></span>
          {report.totalPurchaseValue !== undefined && <span>Total Cost Valuation: <strong>₹{Number(report.totalPurchaseValue).toLocaleString('en-IN')}</strong></span>}
          {report.totalRetailValue !== undefined && <span>Total Retail Valuation: <strong>₹{Number(report.totalRetailValue).toLocaleString('en-IN')}</strong></span>}
          {report.totalSpend !== undefined && <span>Total Purchase Spend: <strong>₹{Number(report.totalSpend).toLocaleString('en-IN')}</strong></span>}
        </div>
      )}

      <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#666666]">Loading live database report…</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#666666]">No database records match this report yet.</div>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-[#111111] text-white uppercase tracking-wider">
              <tr>{cols.map((c) => <th key={c} className="text-left px-3 py-2.5">{c}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {rows.slice(0, 100).map((r, idx) => (
                <tr key={idx} className="hover:bg-[#FAF7F0]">
                  {cols.map((c) => (
                    <td key={c} className="px-3 py-2 max-w-[200px] truncate">
                      {typeof r[c] === 'object' && r[c] !== null ? JSON.stringify(r[c]) : String(r[c] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// ── 10. INVENTORY SETTINGS (UNITS, CONVERSIONS & LOCATIONS) ──────────────────
export const SettingsPanel: React.FC<OpsPanelSharedProps> = ({ locations, units, canManage, onRefreshAll, notify }) => {
  const [locName, setLocName] = useState('');
  const [convQty, setConvQty] = useState('2.75');
  const [fromUnit, setFromUnit] = useState('Metre');
  const [toUnit, setToUnit] = useState('Centimetre');
  const [convResult, setConvResult] = useState<string>('');

  const handleAddLoc = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchWithAuth('/api/inventory/locations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: locName.trim() }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Failed to add location');
    notify('ok', `Location "${locName}" added.`);
    setLocName('');
    await onRefreshAll();
  };

  const handleConvert = async () => {
    const res = await fetchWithAuth('/api/inventory/convert-unit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantity: Number(convQty), fromUnit, toUnit }),
    });
    const d = await res.json();
    if (!res.ok) return setConvResult(d.error || 'Incompatible units');
    setConvResult(`${d.quantity} ${d.fromUnit} = ${d.converted} ${d.toUnit}`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="bg-white border border-[#E5E5E5] rounded-xl p-4 space-y-3">
        <h4 className="font-bold text-sm text-[#111111]">Storage Locations ({locations.length})</h4>
        {canManage && (
          <form onSubmit={handleAddLoc} className="flex gap-2">
            <input value={locName} onChange={(e) => setLocName(e.target.value)} placeholder="Add new storage location…" className="flex-1 px-3 py-1.5 text-xs border border-[#D4D4D4] rounded-lg" required />
            <button type="submit" className="px-3 py-1.5 text-xs font-bold bg-[#111111] text-white rounded-lg">Add</button>
          </form>
        )}
        <div className="divide-y divide-[#F0F0F0] text-xs">
          {locations.map((l) => (
            <div key={l.locationId} className="py-2 flex items-center justify-between">
              <div>
                <div className="font-semibold text-[#111111]">{l.name} {l.isDefault && <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F5EBD0] ml-1">DEFAULT</span>}</div>
                <div className="text-[#777777]">{l.code} • {l.locationType}</div>
              </div>
              <div className="text-right">
                <div className="font-bold">{l.totalOnHand ?? 0} units</div>
                <div className="text-[#666666]">₹{Number(l.totalValue || 0).toLocaleString('en-IN')}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E5E5E5] rounded-xl p-4 space-y-3">
        <h4 className="font-bold text-sm text-[#111111]">Units & Controlled Conversions ({units.length})</h4>
        <div className="bg-[#FAF7F0] border border-[#E5D4A6] rounded-lg p-3 space-y-2">
          <div className="text-xs font-semibold text-[#111111]">Unit Conversion Calculator</div>
          <div className="flex flex-wrap gap-2">
            <input type="number" step="0.01" value={convQty} onChange={(e) => setConvQty(e.target.value)} className="w-24 px-2 py-1.5 text-xs border border-[#D4D4D4] rounded bg-white" />
            <select value={fromUnit} onChange={(e) => setFromUnit(e.target.value)} className="px-2 py-1.5 text-xs border border-[#D4D4D4] rounded bg-white">
              {units.map((u) => <option key={u.name} value={u.name}>{u.name}</option>)}
            </select>
            <span className="self-center text-xs">→</span>
            <select value={toUnit} onChange={(e) => setToUnit(e.target.value)} className="px-2 py-1.5 text-xs border border-[#D4D4D4] rounded bg-white">
              {units.map((u) => <option key={u.name} value={u.name}>{u.name}</option>)}
            </select>
            <button type="button" onClick={() => void handleConvert()} className="px-3 py-1.5 text-xs font-bold bg-[#111111] text-white rounded">Convert</button>
          </div>
          {convResult && <div className="text-xs font-bold text-emerald-800">{convResult}</div>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {units.map((u) => (
            <span key={u.name} className="px-2.5 py-1 text-xs rounded-full bg-[#F5F5F5] border border-[#E5E5E5]">
              <strong>{u.name}</strong> ({u.symbol}){u.allowDecimal ? ' · dec' : ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
