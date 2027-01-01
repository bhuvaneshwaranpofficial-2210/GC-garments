import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  ShoppingCart,
  Scissors,
  BarChart3,
  Settings,
  Plus,
  Search,
  RefreshCw,
  Download,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Edit3,
  Trash2,
  ScanBarcode,
  ShoppingBag,
  ZoomIn,
  CheckCircle2,
} from 'lucide-react';
import { fetchWithAuth } from './inventoryApi';
import { InventoryItemModal } from './InventoryItemModal';
import {
  CategoriesPanel,
  StockMovementsPanel,
  ReservationsPanel,
  BomPanel,
  ConsumptionPanel,
  SuppliersPanel,
  PurchaseOrdersPanel,
  TransfersPanel,
  AlertsPanel,
  ReportsPanel,
  SettingsPanel,
} from './InventoryOperationsPanels';

type MainSectionId =
  | 'DASHBOARD'
  | 'ITEMS'
  | 'STOCK'
  | 'PURCHASING'
  | 'PRODUCTION'
  | 'REPORTS'
  | 'SETTINGS';

type ItemsSubTab = 'ALL' | 'FABRICS' | 'ACCESSORIES' | 'READY_MADE' | 'CATEGORIES';
type StockSubTab = 'MOVEMENTS' | 'TRANSFERS' | 'RESERVATIONS' | 'ALERTS';
type PurchasingSubTab = 'PURCHASE_ORDERS' | 'SUPPLIERS';
type ProductionSubTab = 'CONSUMPTION' | 'BOM';

const MAIN_SECTIONS: Array<{
  id: MainSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'DASHBOARD', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'ITEMS', label: 'Items', icon: Package },
  { id: 'STOCK', label: 'Stock', icon: ArrowLeftRight },
  { id: 'PURCHASING', label: 'Purchasing', icon: ShoppingCart },
  { id: 'PRODUCTION', label: 'Production', icon: Scissors },
  { id: 'REPORTS', label: 'Reports', icon: BarChart3 },
  { id: 'SETTINGS', label: 'Settings', icon: Settings },
];

interface InventoryViewProps {
  staffRole?: string;
}

export const InventoryView: React.FC<InventoryViewProps> = ({ staffRole }) => {
  // 7 main sections + clean secondary navigation inside each section
  const [section, setSection] = useState<MainSectionId>('DASHBOARD');
  const [itemsSub, setItemsSub] = useState<ItemsSubTab>('ALL');
  const [stockSub, setStockSub] = useState<StockSubTab>('MOVEMENTS');
  const [purchasingSub, setPurchasingSub] = useState<PurchasingSubTab>('PURCHASE_ORDERS');
  const [productionSub, setProductionSub] = useState<ProductionSubTab>('CONSUMPTION');

  const [dashboard, setDashboard] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingEcom, setSyncingEcom] = useState(false);

  // Filters & search
  const [searchQ, setSearchQ] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [scanInput, setScanInput] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Modals & notifications
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const canManage = useMemo(() => {
    const r = String(staffRole || 'SUPER_ADMIN').toUpperCase();
    return ['SUPER_ADMIN', 'OWNER', 'BRANCH_MANAGER', 'INVENTORY'].includes(r);
  }, [staffRole]);

  const notify = useCallback((type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast((cur) => (cur?.msg === msg ? null : cur)), 4500);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, itemsRes, catRes, locRes, supRes, setRes] = await Promise.all([
        fetchWithAuth('/api/inventory/dashboard'),
        fetchWithAuth('/api/inventory?limit=200&includeInactive=true'),
        fetchWithAuth('/api/inventory/categories'),
        fetchWithAuth('/api/inventory/locations'),
        fetchWithAuth('/api/inventory/suppliers'),
        fetchWithAuth('/api/inventory/settings'),
      ]);
      if (dashRes.ok) setDashboard(await dashRes.json());
      if (itemsRes.ok) setItems((await itemsRes.json()).data || []);
      if (catRes.ok) setCategories((await catRes.json()).data || []);
      if (locRes.ok) setLocations((await locRes.json()).data || []);
      if (supRes.ok) setSuppliers((await supRes.json()).data || []);
      if (setRes.ok) setUnits((await setRes.json()).units || []);
    } catch (err: any) {
      notify('err', err?.message || 'Failed to load Shop Inventory');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveItem = async (payload: any, itemId?: string) => {
    const url = itemId ? `/api/inventory/${encodeURIComponent(itemId)}` : '/api/inventory';
    const res = await fetchWithAuth(url, {
      method: itemId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'Failed to save item');
    notify('ok', itemId ? `Updated "${d.name}".` : `Added "${d.name}" (${d.sku}).`);
    await loadAll();
  };

  const handleQuickStockOp = async (item: any, type: 'RECEIVED' | 'ISSUED') => {
    const label = type === 'RECEIVED' ? 'Add / Receive stock quantity' : 'Issue / Remove stock quantity';
    const raw = window.prompt(`${label} for "${item.name}" (${item.unit}):`, '1');
    if (raw === null) return;
    const qty = Number(raw);
    if (!Number.isFinite(qty) || qty <= 0) return notify('err', 'Please enter a positive quantity.');
    const note = window.prompt('Optional note or bill/order number:', '') ?? '';
    const res = await fetchWithAuth(`/api/inventory/${encodeURIComponent(item.itemId)}/movement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, quantity: qty, note }),
    });
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'Stock update failed');
    notify('ok', `${item.name}: ${d.movement.previousQuantity} → ${d.movement.newQuantity} ${item.unit}`);
    await loadAll();
  };

  const handleArchiveItem = async (item: any) => {
    if (!window.confirm(`Archive "${item.name}" (${item.sku || item.itemId})? Stock history will be preserved.`)) return;
    const res = await fetchWithAuth(`/api/inventory/${encodeURIComponent(item.itemId)}`, { method: 'DELETE' });
    if (!res.ok) return notify('err', 'Failed to archive item');
    notify('ok', `Archived "${item.name}".`);
    await loadAll();
  };

  const handleBarcodeLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanInput.trim()) return;
    const res = await fetchWithAuth(`/api/inventory/lookup?code=${encodeURIComponent(scanInput.trim())}`);
    const d = await res.json();
    if (!res.ok) return notify('err', d.error || 'No item matched scanned barcode/SKU');
    setSearchQ(d.item.sku || d.item.barcode || d.item.itemId);
    setSection('ITEMS');
    setItemsSub('ALL');
    notify('ok', `Found: ${d.item.name} — Available: ${d.item.availableQty} ${d.item.unit}`);
    setScanInput('');
  };

  const handleSyncEcommerce = async () => {
    setSyncingEcom(true);
    try {
      const res = await fetchWithAuth('/api/inventory/sync-ecommerce', { method: 'POST' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Sync failed');
      notify('ok', `Ready-Made Sync complete: ${d.createdCount} added, ${d.updatedCount} linked.`);
      await loadAll();
    } catch (err: any) {
      notify('err', err?.message || 'Ready-Made sync failed');
    } finally {
      setSyncingEcom(false);
    }
  };

  const filteredItems = useMemo(() => {
    let list = items;
    if (itemsSub === 'FABRICS') {
      list = list.filter((it) => it.itemType === 'FABRIC' || ['Fabrics', 'Silk', 'Cotton', 'Georgette', 'Chiffon', 'Satin', 'Lining'].includes(it.category));
    } else if (itemsSub === 'ACCESSORIES') {
      list = list.filter((it) => it.itemType === 'ACCESSORY' || it.itemType === 'MATERIAL');
    } else if (itemsSub === 'READY_MADE') {
      list = list.filter((it) => it.itemType === 'READY_MADE' || it.category === 'Ready-made garments');
    }

    if (categoryFilter !== 'ALL') list = list.filter((it) => it.category === categoryFilter);
    if (statusFilter !== 'ALL') list = list.filter((it) => it.stockStatus === statusFilter);
    if (locationFilter !== 'ALL') {
      list = list.filter(
        (it) =>
          it.defaultLocationId === locationFilter ||
          (it.locationStocks || []).some((ls: any) => ls.locationId === locationFilter && ls.onHandQty > 0)
      );
    }
    if (searchQ.trim()) {
      const q = searchQ.trim().toLowerCase();
      list = list.filter(
        (it) =>
          String(it.name || '').toLowerCase().includes(q) ||
          String(it.sku || '').toLowerCase().includes(q) ||
          String(it.barcode || '').toLowerCase().includes(q) ||
          String(it.itemId || '').toLowerCase().includes(q) ||
          String(it.category || '').toLowerCase().includes(q) ||
          String(it.color || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [items, itemsSub, categoryFilter, statusFilter, locationFilter, searchQ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const pagedItems = filteredItems.slice((page - 1) * pageSize, page * pageSize);

  const exportMasterCsv = () => {
    if (filteredItems.length === 0) return;
    const cols = ['itemId', 'sku', 'barcode', 'name', 'category', 'unit', 'quantity', 'reservedQty', 'availableQty', 'minStock', 'purchasePrice', 'sellingPrice', 'stockStatus'];
    const csv = [
      cols.join(','),
      ...filteredItems.map((it) => cols.map((c) => `"${String(it[c] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gcg-shop-inventory-${itemsSub.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusBadge = (st: string) => {
    switch (st) {
      case 'OUT_OF_STOCK':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'CRITICAL':
      case 'LOW_STOCK':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      default:
        return 'bg-[#FAF7F0] text-[#111111] border-[#E5D4A6]';
    }
  };

  const kpis = dashboard?.kpis || {};
  const openAlertsCount = Number(kpis.openAlertsCount || 0);
  const sharedOpsProps = { items, categories, locations, suppliers, units, canManage, onRefreshAll: loadAll, notify };

  return (
    <div className="p-3 sm:p-5 max-w-[1520px] mx-auto space-y-4">
      {/* Compact Top Bar */}
      <div className="bg-white border border-[#E5E5E5] rounded-xl px-4 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#111111] tracking-tight">Shop Inventory</h1>
          <p className="text-xs text-[#666666]">
            Fabrics, materials, ready-made stock, purchases &amp; production usage
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form
            onSubmit={handleBarcodeLookup}
            className="flex items-center bg-[#FAFAFA] border border-[#D4D4D4] focus-within:border-[#111111] rounded-lg px-3 min-h-[40px]"
          >
            <ScanBarcode className="w-4 h-4 text-[#9A7B2C] mr-2 shrink-0" />
            <input
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder="Scan barcode or SKU…"
              className="bg-transparent text-xs text-[#111111] placeholder:text-[#888888] focus:outline-none w-36 sm:w-44"
            />
          </form>

          <button
            type="button"
            onClick={() => void loadAll()}
            className="min-h-[40px] px-3.5 text-xs font-semibold text-[#111111] bg-white border border-[#D4D4D4] hover:bg-[#FAF7F0] rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setShowItemModal(true);
              }}
              className="min-h-[40px] px-4 text-xs font-bold bg-[#111111] text-white hover:bg-[#262626] rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#C6A75E]" />
              Add Item
            </button>
          )}
        </div>
      </div>

      {/* Primary 7-Section Navigation */}
      <nav
        aria-label="Shop Inventory Sections"
        className="bg-white border border-[#E5E5E5] rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto"
      >
        {MAIN_SECTIONS.map((sec) => {
          const Icon = sec.icon;
          const active = section === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => {
                setSection(sec.id);
                setPage(1);
              }}
              className={`min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition cursor-pointer ${
                active
                  ? 'bg-[#111111] text-white'
                  : 'text-[#333333] hover:bg-[#FAF7F0] hover:text-[#111111]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C6A75E]' : 'text-[#666666]'}`} />
              <span>{sec.label}</span>
              {sec.id === 'STOCK' && openAlertsCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-red-600 text-white">
                  {openAlertsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`px-4 py-2.5 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
            toast.type === 'ok'
              ? 'bg-[#FAF7F0] border-[#C6A75E] text-[#111111]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4 text-[#9A7B2C]" /> : <AlertTriangle className="w-4 h-4 text-red-600" />}
          {toast.msg}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          1. DASHBOARD
         ══════════════════════════════════════════════════════════════════════ */}
      {section === 'DASHBOARD' && (
        <div className="space-y-4">
          {/* Compact KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Items', value: kpis.totalItems ?? 0, onClick: () => { setSection('ITEMS'); setItemsSub('ALL'); } },
              { label: 'Stock Value', value: `₹${Number(kpis.totalStockValue || 0).toLocaleString('en-IN')}`, onClick: () => setSection('REPORTS') },
              { label: 'Fabric Stock', value: `${kpis.fabricMeters ?? 0} m`, onClick: () => { setSection('ITEMS'); setItemsSub('FABRICS'); } },
              { label: 'Low Stock', value: kpis.lowStockCount ?? 0, warn: (kpis.lowStockCount || 0) > 0, onClick: () => { setSection('STOCK'); setStockSub('ALERTS'); } },
              { label: 'Out of Stock', value: kpis.outOfStockCount ?? 0, danger: (kpis.outOfStockCount || 0) > 0, onClick: () => { setSection('STOCK'); setStockSub('ALERTS'); } },
              { label: 'Pending POs', value: kpis.pendingPurchaseOrders ?? 0, onClick: () => { setSection('PURCHASING'); setPurchasingSub('PURCHASE_ORDERS'); } },
            ].map((k) => (
              <button
                key={k.label}
                type="button"
                onClick={k.onClick}
                className="text-left bg-white border border-[#E5E5E5] hover:border-[#C6A75E] rounded-xl p-3.5 transition cursor-pointer"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#666666]">{k.label}</div>
                <div
                  className={`text-xl font-bold mt-1 ${
                    k.danger ? 'text-red-600' : k.warn ? 'text-amber-700' : 'text-[#111111]'
                  }`}
                >
                  {k.value}
                </div>
              </button>
            ))}
          </div>

          {/* Quick Staff Shortcuts */}
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#666666] mr-1">Quick Actions:</span>
            <button
              type="button"
              onClick={() => { setSection('STOCK'); setStockSub('MOVEMENTS'); }}
              className="min-h-[38px] px-3.5 text-xs font-semibold bg-[#FAF7F0] border border-[#E5D4A6] hover:border-[#111111] text-[#111111] rounded-lg cursor-pointer"
            >
              Stock In / Out
            </button>
            <button
              type="button"
              onClick={() => { setSection('STOCK'); setStockSub('TRANSFERS'); }}
              className="min-h-[38px] px-3.5 text-xs font-semibold bg-white border border-[#E5E5E5] hover:border-[#111111] text-[#111111] rounded-lg cursor-pointer"
            >
              Transfer Stock
            </button>
            <button
              type="button"
              onClick={() => { setSection('PURCHASING'); setPurchasingSub('PURCHASE_ORDERS'); }}
              className="min-h-[38px] px-3.5 text-xs font-semibold bg-white border border-[#E5E5E5] hover:border-[#111111] text-[#111111] rounded-lg cursor-pointer"
            >
              New Purchase Order
            </button>
            <button
              type="button"
              onClick={() => { setSection('PRODUCTION'); setProductionSub('CONSUMPTION'); }}
              className="min-h-[38px] px-3.5 text-xs font-semibold bg-white border border-[#E5E5E5] hover:border-[#111111] text-[#111111] rounded-lg cursor-pointer"
            >
              Log Cutting / Stitching Usage
            </button>
          </div>

          {/* Two-Column Live Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E5E5E5] rounded-xl p-4">
              <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-2.5 mb-2.5">
                <h2 className="text-sm font-bold text-[#111111]">Low Stock Alerts</h2>
                <button
                  type="button"
                  onClick={() => { setSection('STOCK'); setStockSub('ALERTS'); }}
                  className="text-xs font-semibold text-[#9A7B2C] hover:underline cursor-pointer"
                >
                  Open Alerts →
                </button>
              </div>
              {(dashboard?.alerts || []).length === 0 ? (
                <p className="text-xs text-[#666666] py-3">All stock levels are healthy.</p>
              ) : (
                <div className="divide-y divide-[#F0F0F0] text-xs">
                  {(dashboard.alerts || []).slice(0, 6).map((a: any) => (
                    <div key={a.alertId} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#111111]">{a.itemName}</div>
                        <div className="text-[#666666]">
                          Available: <strong className="text-red-600">{a.availableQty} {a.itemUnit}</strong> (Min: {a.thresholdQty})
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                        {a.alertType.replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E5E5E5] rounded-xl p-4">
              <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-2.5 mb-2.5">
                <h2 className="text-sm font-bold text-[#111111]">Recent Stock Activity</h2>
                <button
                  type="button"
                  onClick={() => { setSection('STOCK'); setStockSub('MOVEMENTS'); }}
                  className="text-xs font-semibold text-[#9A7B2C] hover:underline cursor-pointer"
                >
                  Full History →
                </button>
              </div>
              {(dashboard?.recentMovements || []).length === 0 ? (
                <p className="text-xs text-[#666666] py-3">No stock movements recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#F0F0F0] text-xs">
                  {(dashboard.recentMovements || []).slice(0, 6).map((m: any) => (
                    <div key={m.movementId} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#111111]">{m.itemName}</div>
                        <div className="text-[#666666]">{m.type} • {m.locationName} • {m.recordedBy}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#111111]">{m.quantity}</div>
                        <div className="text-[11px] text-[#777777]">{m.previousQuantity} → {m.newQuantity}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          2. ITEMS (All Items, Fabrics, Accessories, Ready-Made, Categories)
         ══════════════════════════════════════════════════════════════════════ */}
      {section === 'ITEMS' && (
        <div className="space-y-3">
          {/* Secondary Sub-Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'All Items' },
                  { id: 'FABRICS', label: 'Fabrics' },
                  { id: 'ACCESSORIES', label: 'Accessories & Materials' },
                  { id: 'READY_MADE', label: 'Ready-Made' },
                  { id: 'CATEGORIES', label: 'Categories' },
                ] as Array<{ id: ItemsSubTab; label: string }>
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => { setItemsSub(sub.id); setPage(1); }}
                  className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                    itemsSub === sub.id
                      ? 'bg-[#FAF7F0] text-[#111111] border-[#C6A75E]'
                      : 'bg-white text-[#555555] border-[#E5E5E5] hover:text-[#111111]'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {itemsSub === 'READY_MADE' && canManage && (
              <button
                type="button"
                onClick={() => void handleSyncEcommerce()}
                disabled={syncingEcom}
                className="min-h-[38px] px-3.5 text-xs font-bold bg-[#111111] text-white rounded-lg hover:bg-[#262626] flex items-center gap-1.5 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#C6A75E]" />
                {syncingEcom ? 'Syncing…' : 'Sync Website Ready-Made'}
              </button>
            )}
          </div>

          {itemsSub === 'CATEGORIES' ? (
            <CategoriesPanel {...sharedOpsProps} />
          ) : (
            <>
              {/* Search & Filter Row */}
              <div className="bg-white border border-[#E5E5E5] rounded-xl p-3 flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQ}
                    onChange={(e) => { setSearchQ(e.target.value); setPage(1); }}
                    placeholder="Search item name, SKU, barcode, color…"
                    className="w-full min-h-[40px] pl-9 pr-3 text-xs border border-[#D4D4D4] rounded-lg focus:outline-none focus:border-[#111111]"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
                  className="min-h-[40px] px-3 text-xs border border-[#D4D4D4] rounded-lg bg-white"
                >
                  <option value="ALL">All Categories</option>
                  {categories.map((c) => <option key={c.categoryId} value={c.name}>{c.name}</option>)}
                </select>
                <select
                  value={locationFilter}
                  onChange={(e) => { setLocationFilter(e.target.value); setPage(1); }}
                  className="min-h-[40px] px-3 text-xs border border-[#D4D4D4] rounded-lg bg-white"
                >
                  <option value="ALL">All Locations</option>
                  {locations.map((l) => <option key={l.locationId} value={l.locationId}>{l.name}</option>)}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                  className="min-h-[40px] px-3 text-xs border border-[#D4D4D4] rounded-lg bg-white"
                >
                  <option value="ALL">All Status</option>
                  <option value="HEALTHY">Healthy</option>
                  <option value="LOW_STOCK">Low Stock</option>
                  <option value="OUT_OF_STOCK">Out of Stock</option>
                </select>
                <button
                  type="button"
                  onClick={exportMasterCsv}
                  className="min-h-[40px] px-3.5 text-xs font-semibold border border-[#D4D4D4] rounded-lg bg-white hover:bg-[#FAF7F0] flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
              </div>

              {/* Clean Items Table */}
              <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#111111] text-white uppercase tracking-wider">
                    <tr>
                      <th className="text-left px-3 py-3">Item / SKU</th>
                      <th className="text-left px-3 py-3">Category</th>
                      <th className="text-left px-3 py-3">Location</th>
                      <th className="text-right px-3 py-3">Available</th>
                      <th className="text-right px-3 py-3">Price (₹)</th>
                      <th className="text-left px-3 py-3">Status</th>
                      <th className="text-right px-3 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0F0]">
                    {pagedItems.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-10 text-[#666666]">
                          No items found. Click <strong>"+ Add Item"</strong> to add your first stock item.
                        </td>
                      </tr>
                    ) : (
                      pagedItems.map((it) => (
                        <tr key={it.itemId} className="hover:bg-[#FAF7F0]">
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2.5">
                              {it.primaryImageUrl ? (
                                <button
                                  type="button"
                                  onClick={() => setZoomImg(it.primaryImageUrl)}
                                  className="relative w-10 h-10 rounded-lg overflow-hidden border border-[#E5E5E5] shrink-0 group cursor-pointer"
                                >
                                  <img src={it.primaryImageUrl} alt={it.name} className="w-full h-full object-cover" />
                                  <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white">
                                    <ZoomIn className="w-3.5 h-3.5" />
                                  </span>
                                </button>
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-[#FAF7F0] border border-[#E5D4A6] flex items-center justify-center text-[#9A7B2C] font-bold text-[10px] shrink-0">
                                  {String(it.category || 'INV').slice(0, 3).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div className="font-bold text-[#111111]">{it.name}</div>
                                <div className="text-[11px] text-[#666666]">
                                  {it.sku || it.itemId}
                                  {it.color ? ` • ${it.color}` : ''}
                                  {it.size ? ` • ${it.size}` : ''}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-[#111111]">{it.category}</div>
                            {it.subcategory && <div className="text-[11px] text-[#777777]">{it.subcategory}</div>}
                          </td>
                          <td className="px-3 py-2.5 text-[#444444]">{it.defaultLocationName}</td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="font-bold text-[#111111]">{it.availableQty} {it.unit}</div>
                            {it.reservedQty > 0 && (
                              <div className="text-[10px] text-[#777777]">On-hand: {it.quantity} • Res: {it.reservedQty}</div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="font-bold text-[#111111]">₹{it.sellingPrice}</div>
                            <div className="text-[10px] text-[#777777]">Cost: ₹{it.purchasePrice}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusBadge(it.stockStatus)}`}>
                              {it.stockStatus.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {canManage && (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  title="Receive Stock (+)"
                                  onClick={() => void handleQuickStockOp(it, 'RECEIVED')}
                                  className="min-w-[34px] min-h-[34px] px-2 rounded-lg bg-[#FAF7F0] border border-[#E5D4A6] text-[#111111] hover:border-[#111111] inline-flex items-center justify-center cursor-pointer"
                                >
                                  <ArrowDownToLine className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Issue Stock (-)"
                                  onClick={() => void handleQuickStockOp(it, 'ISSUED')}
                                  className="min-w-[34px] min-h-[34px] px-2 rounded-lg bg-white border border-[#D4D4D4] text-[#111111] hover:border-[#111111] inline-flex items-center justify-center cursor-pointer"
                                >
                                  <ArrowUpFromLine className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Edit Item"
                                  onClick={() => { setEditingItem(it); setShowItemModal(true); }}
                                  className="min-w-[34px] min-h-[34px] px-2 rounded-lg bg-white border border-[#D4D4D4] text-[#111111] hover:border-[#111111] inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Archive Item"
                                  onClick={() => void handleArchiveItem(it)}
                                  className="min-w-[34px] min-h-[34px] px-2 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between text-xs text-[#555555]">
                  <span>Showing {pagedItems.length} of {filteredItems.length} items</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="min-h-[36px] px-3 border border-[#D4D4D4] rounded-lg bg-white disabled:opacity-40 cursor-pointer"
                    >
                      Previous
                    </button>
                    <span className="px-2 font-semibold">Page {page} / {totalPages}</span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="min-h-[36px] px-3 border border-[#D4D4D4] rounded-lg bg-white disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          3. STOCK (Stock In/Out, Transfers, Reservations, Low Stock Alerts)
         ══════════════════════════════════════════════════════════════════════ */}
      {section === 'STOCK' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'MOVEMENTS', label: 'Stock In / Out' },
                { id: 'TRANSFERS', label: 'Transfers' },
                { id: 'RESERVATIONS', label: 'Reservations' },
                { id: 'ALERTS', label: openAlertsCount > 0 ? `Low Stock Alerts (${openAlertsCount})` : 'Low Stock Alerts' },
              ] as Array<{ id: StockSubTab; label: string }>
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setStockSub(sub.id)}
                className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                  stockSub === sub.id
                    ? 'bg-[#FAF7F0] text-[#111111] border-[#C6A75E]'
                    : 'bg-white text-[#555555] border-[#E5E5E5] hover:text-[#111111]'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {stockSub === 'MOVEMENTS' && <StockMovementsPanel {...sharedOpsProps} />}
          {stockSub === 'TRANSFERS' && <TransfersPanel {...sharedOpsProps} />}
          {stockSub === 'RESERVATIONS' && <ReservationsPanel {...sharedOpsProps} />}
          {stockSub === 'ALERTS' && <AlertsPanel {...sharedOpsProps} />}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          4. PURCHASING (Purchase Orders, Suppliers)
         ══════════════════════════════════════════════════════════════════════ */}
      {section === 'PURCHASING' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'PURCHASE_ORDERS', label: 'Purchase Orders' },
                { id: 'SUPPLIERS', label: 'Suppliers' },
              ] as Array<{ id: PurchasingSubTab; label: string }>
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setPurchasingSub(sub.id)}
                className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                  purchasingSub === sub.id
                    ? 'bg-[#FAF7F0] text-[#111111] border-[#C6A75E]'
                    : 'bg-white text-[#555555] border-[#E5E5E5] hover:text-[#111111]'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {purchasingSub === 'PURCHASE_ORDERS' && <PurchaseOrdersPanel {...sharedOpsProps} />}
          {purchasingSub === 'SUPPLIERS' && <SuppliersPanel {...sharedOpsProps} />}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          5. PRODUCTION (Material Usage, Material Guide / BOM)
         ══════════════════════════════════════════════════════════════════════ */}
      {section === 'PRODUCTION' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'CONSUMPTION', label: 'Material Usage & Wastage' },
                { id: 'BOM', label: 'Material Guide (BOM)' },
              ] as Array<{ id: ProductionSubTab; label: string }>
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setProductionSub(sub.id)}
                className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                  productionSub === sub.id
                    ? 'bg-[#FAF7F0] text-[#111111] border-[#C6A75E]'
                    : 'bg-white text-[#555555] border-[#E5E5E5] hover:text-[#111111]'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {productionSub === 'CONSUMPTION' && <ConsumptionPanel {...sharedOpsProps} />}
          {productionSub === 'BOM' && <BomPanel {...sharedOpsProps} />}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          6. REPORTS
         ══════════════════════════════════════════════════════════════════════ */}
      {section === 'REPORTS' && <ReportsPanel {...sharedOpsProps} />}

      {/* ══════════════════════════════════════════════════════════════════════
          7. SETTINGS
         ══════════════════════════════════════════════════════════════════════ */}
      {section === 'SETTINGS' && <SettingsPanel {...sharedOpsProps} />}

      {/* Create / Edit Item Modal */}
      <InventoryItemModal
        isOpen={showItemModal}
        onClose={() => setShowItemModal(false)}
        onSave={handleSaveItem}
        editingItem={editingItem}
        categories={categories}
        locations={locations}
        suppliers={suppliers}
        units={units}
      />

      {zoomImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6 cursor-pointer"
          onClick={() => setZoomImg(null)}
        >
          <img src={zoomImg} alt="Reference Zoom" className="max-w-full max-h-[85vh] rounded-xl shadow-2xl" />
        </div>
      )}
    </div>
  );
};
