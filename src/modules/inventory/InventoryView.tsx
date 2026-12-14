import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { Package, AlertTriangle, Plus, ArrowUpRight, ArrowDownLeft, Search, RefreshCw } from 'lucide-react';

interface StockItem {
  itemId: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minStock: number;
  branchId: string;
}

const LEGACY_STORAGE_KEY = 'giriraj_erp_inventory_items_v1';

export const InventoryView: React.FC = () => {
  const [items, setItems] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('Lining');
  const [newUnit, setNewUnit] = useState('Meters');
  const [newQty, setNewQty] = useState('0');
  const [newMin, setNewMin] = useState('10');
  const [legacyCount, setLegacyCount] = useState(0);
  const [adjustItem, setAdjustItem] = useState<StockItem | null>(null);
  const [adjustType, setAdjustType] = useState<'RECEIVED' | 'ISSUED' | 'ADJUSTMENT'>('RECEIVED');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustSubmitting, setAdjustSubmitting] = useState(false);

  const loadInventory = async (q = search) => {
    setLoading(true);
    setError(null);
    const res = await api.getInventory(q, 1, 50);
    setLoading(false);
    if (res && Array.isArray(res.data)) {
      setItems(res.data);
    } else {
      setError('Unable to load inventory from MySQL (verify staff login & connection).');
    }
  };

  useEffect(() => {
    loadInventory();
    try {
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw);
        if (Array.isArray(parsed) && parsed.length > 0) setLegacyCount(parsed.length);
      }
    } catch {}
  }, []);

  const handleMigrateLegacy = async () => {
    try {
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!legacyRaw) return;
      const parsed = JSON.parse(legacyRaw);
      const res = await api.migrateInventory(parsed);
      if (res) {
        setLegacyCount(0);
        await loadInventory();
      }
    } catch {}
  };

  const recordMovement = async (
    item: StockItem,
    type: 'RECEIVED' | 'ISSUED' | 'ADJUSTMENT',
    qty: number,
    customNote?: string
  ) => {
    setError(null);
    const res = await api.recordStockMovement(item.itemId, {
      type,
      quantity: qty,
      note:
        customNote ||
        (type === 'RECEIVED' ? 'Stock received' : type === 'ISSUED' ? 'Issued to workshop' : 'Manual adjustment'),
    });
    if (!res.ok) {
      setError(res.error || 'Failed to record stock movement');
      return false;
    }
    await loadInventory();
    return true;
  };

  const handleSubmitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;
    const num = Number(adjustQty);
    if (!Number.isFinite(num) || num === 0 || (adjustType !== 'ADJUSTMENT' && num < 0)) {
      setError('Enter a valid non-zero quantity (use negative numbers for downward adjustments).');
      return;
    }
    if (!adjustNote.trim()) {
      setError('Please enter a reason/note for this stock movement.');
      return;
    }
    setAdjustSubmitting(true);
    try {
      const ok = await recordMovement(adjustItem, adjustType, num, adjustNote.trim());
      if (ok) {
        setAdjustItem(null);
        setAdjustQty('');
        setAdjustNote('');
      }
    } finally {
      setAdjustSubmitting(false);
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setError(null);
    const res = await api.createInventoryItem({
      name: newName.trim(),
      category: newCat,
      unit: newUnit,
      quantity: Number(newQty) || 0,
      minStock: Number(newMin) || 10,
    });
    if (!res.ok) {
      setError(res.error || 'Could not add material');
      return;
    }
    setNewName('');
    setNewQty('0');
    setShowAddModal(false);
    await loadInventory();
  };

  const lowStockCount = items.filter((i) => i.quantity > 0 && i.quantity <= i.minStock).length;
  const outOfStockCount = items.filter((i) => i.quantity === 0).length;

  return (
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 space-y-4">
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#111111]">Material Inventory &amp; Stock Control</h1>
            <p className="text-sm text-[#4A3E2D] mt-0.5">
              MariaDB-backed stock ledger with traceable movements and low-stock alerts
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {legacyCount > 0 && (
            <button
              type="button"
              onClick={handleMigrateLegacy}
              className="h-10 px-3.5 rounded-[8px] bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold cursor-pointer"
            >
              Import {legacyCount} Legacy Items to MariaDB
            </button>
          )}
          <button
            type="button"
            onClick={() => loadInventory()}
            className="h-10 w-10 rounded-[8px] border border-[#EFE8D8] bg-white hover:bg-[#FFFDF7] text-[#111111] flex items-center justify-center cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="h-10 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Material</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-[10px] bg-red-50 border border-red-200 text-red-800 text-sm font-semibold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 shadow-2xs">
          <span className="text-xs font-semibold uppercase text-[#4A3E2D]">Total Stock Items</span>
          <p className="text-2xl font-bold text-[#111111] mt-1 tabular-nums">{items.length}</p>
        </div>
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 shadow-2xs">
          <span className="text-xs font-semibold uppercase text-amber-700 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" /> Low Stock Alerts
          </span>
          <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">{lowStockCount}</p>
        </div>
        <div className="bg-white rounded-[10px] border border-red-200 p-5 shadow-2xs">
          <span className="text-xs font-semibold uppercase text-red-700">Out of Stock</span>
          <p className="text-2xl font-bold text-red-700 mt-1 tabular-nums">{outOfStockCount}</p>
        </div>
      </div>

      <div className="relative flex gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadInventory(search)}
            placeholder="Search material by ID, name, or category..."
            className="w-full h-10 !pl-10 pr-4 rounded-[8px] bg-white border border-[#EFE8D8] text-sm font-medium"
          />
        </div>
        <button
          type="button"
          onClick={() => loadInventory(search)}
          className="h-10 px-4 rounded-[8px] bg-[#111111] hover:bg-[#1A1710] text-white text-sm font-semibold cursor-pointer"
        >
          Search
        </button>
      </div>

      <div className="bg-white rounded-[10px] border border-[#EFE8D8] overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#4A3E2D]">Loading inventory...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#4A3E2D] flex flex-col items-center gap-2">
            <Package className="w-8 h-8 text-[#F5EBD0]" />
            <span>No inventory items found in MySQL.</span>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FFFDF7] border-b border-[#EFE8D8] text-xs font-bold uppercase text-[#4A3E2D]">
                <th className="p-3.5">Item ID</th>
                <th className="p-3.5">Material Name</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5 text-right">Available</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Stock Movement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8D8] text-sm">
              {items.map((item) => {
                const isOut = item.quantity === 0;
                const isLow = !isOut && item.quantity <= item.minStock;
                return (
                  <tr key={item.itemId} className="hover:bg-[#FFFDF7]/70">
                    <td className="p-3.5 font-bold text-[#111111]">{item.itemId}</td>
                    <td className="p-3.5 font-semibold text-[#111111]">{item.name}</td>
                    <td className="p-3.5 text-[#4A3E2D]">{item.category}</td>
                    <td className="p-3.5 text-right tabular-nums font-bold">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-[8px] ${
                          isOut
                            ? 'bg-red-100 text-red-700'
                            : isLow
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                      </span>
                    </td>
                    <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => recordMovement(item, 'RECEIVED', 10)}
                        className="px-2.5 py-1 rounded-lg bg-[#FFFDF7] hover:bg-emerald-100 text-emerald-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowDownLeft className="w-3.5 h-3.5" /> +10
                      </button>
                      <button
                        type="button"
                        onClick={() => recordMovement(item, 'ISSUED', 5)}
                        className="px-2.5 py-1 rounded-lg bg-[#F5EBD0] hover:bg-[#D6B66B]/40 text-[#111111] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" /> -5
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustItem(item);
                          setAdjustType('RECEIVED');
                          setAdjustQty('');
                          setAdjustNote('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#111111] hover:bg-[#D6B66B] text-white hover:text-[#080808] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        Adjust
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {adjustItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitAdjustment} className="bg-white rounded-[8px] border border-[#B89545] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div>
              <h2 className="text-lg font-bold text-[#111111]">Record Stock Movement</h2>
              <p className="text-xs text-[#8F702E] mt-0.5">
                {adjustItem.name} ({adjustItem.itemId}) · Current: {adjustItem.quantity} {adjustItem.unit}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={adjustType}
                onChange={(e) => setAdjustType(e.target.value as any)}
                className="px-3 py-2 rounded-[8px] border border-[#EFE8D8] text-xs font-bold text-[#111111]"
              >
                <option value="RECEIVED">Stock In (Received)</option>
                <option value="ISSUED">Stock Out (Issued)</option>
                <option value="ADJUSTMENT">Adjustment (+/-)</option>
              </select>
              <input
                required
                type="number"
                step="any"
                placeholder={adjustType === 'ADJUSTMENT' ? 'e.g. +5 or -3' : 'Quantity'}
                value={adjustQty}
                onChange={(e) => setAdjustQty(e.target.value)}
                className="px-3 py-2 rounded-[8px] border border-[#EFE8D8] text-xs font-bold text-[#111111]"
              />
            </div>
            <input
              required
              type="text"
              placeholder="Reason / Note (required for audit trail)..."
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-xs text-[#111111]"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustItem(null)}
                className="px-4 py-2 rounded-[8px] border border-[#D6B66B] bg-white text-xs font-bold text-[#111111] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adjustSubmitting}
                className="px-4 py-2 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {adjustSubmitting ? 'Saving...' : 'Save Movement'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleAddItem} className="bg-white rounded-[8px] max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#111111]">Add Inventory Material</h2>
            <input required type="text" placeholder="Material Name" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input type="text" placeholder="Category" value={newCat} onChange={(e) => setNewCat(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm" />
              <input type="text" placeholder="Unit (Meters/Pcs)" value={newUnit} onChange={(e) => setNewUnit(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm" />
              <input type="number" placeholder="Initial Qty" value={newQty} onChange={(e) => setNewQty(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm" />
              <input type="number" placeholder="Min Stock Alert" value={newMin} onChange={(e) => setNewMin(e.target.value)} className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 rounded-[8px] bg-[#F5EBD0] text-sm font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-[8px] bg-[#1A1710] hover:bg-[#111111] text-white text-sm font-bold cursor-pointer">Save Material</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
