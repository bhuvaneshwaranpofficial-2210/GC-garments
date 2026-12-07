import React, { useState, useMemo, useEffect } from 'react';
import { useOrder } from '../../context/OrderContext';
import { OrderStageTickBar } from '../../components/OrderStageTickBar';
import { OrderTypeBadge } from '../../components/OrderTypeBadge';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import {
  BookOpen,
  Search,
  Trash2,
  ArrowUpRight,
  PlusCircle,
  Calendar,
  IndianRupee,
  Scissors,
  Eye,
  RefreshCw,
  AlertTriangle,
  Database,
  Layers,
} from 'lucide-react';
import { OrderStatus, OrderReferenceImage, Order } from '../../types/order';
import { getAllOrderReferenceImages } from '../../components/OrderReferenceImageSection';
import { ImagePreviewModal } from '../../components/ImagePreviewModal';
import { ProductionTimelineModal } from './ProductionTimelineModal';

interface SavedOrderView {
  id: string;
  name: string;
  builtIn?: boolean;
  shared?: boolean;
  filter: { key?: string; search?: string; branchId?: string };
}

export const OrdersManagementView: React.FC = () => {
  const {
    savedOrders,
    order: currentOrder,
    loadOrder,
    deleteOrder,
    createNewOrder,
    setSelectedDetailOrder,
    setActiveModule,
    setCurrentStep,
    refreshOrders,
    fetchOrderById,
    lastSyncedAt,
    unsyncedLocalOrders,
    recoverLocalOrders,
    isSyncing,
    showToast,
  } = useOrder();

  const [filter, setFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'P1' | 'P2' | 'P3' | 'OVERDUE' | 'BLOCKED' | 'REWORK'>('ALL');
  const [savedViewKey, setSavedViewKey] = useState<string>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [savedViews, setSavedViews] = useState<SavedOrderView[]>([]);
  const [newViewName, setNewViewName] = useState('');
  const [isSavingView, setIsSavingView] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [previewImage, setPreviewImage] = useState<OrderReferenceImage | null>(null);
  const [timelineOrderId, setTimelineOrderId] = useState<string | null>(null);
  const [quickDrawerOrder, setQuickDrawerOrder] = useState<Order | null>(null);
  const [collectAmt, setCollectAmt] = useState('');
  const [collectMethod, setCollectMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'OTHER'>('CASH');
  const [collectRef, setCollectRef] = useState('');
  const [collectingPay, setCollectingPay] = useState(false);
  const [collectError, setCollectError] = useState<string | null>(null);
  const [workflowMap, setWorkflowMap] = useState<Record<string, any>>({});
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadSavedViews = async () => {
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const res = await fetch('/api/erp/order-views', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && Array.isArray(data.views)) setSavedViews(data.views);
      }
    } catch {}
  };

  const loadWorkflows = async () => {
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const res = await fetch('/api/production/orders', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok && Array.isArray(data.orders)) {
        const map: Record<string, any> = {};
        for (const row of data.orders) {
          if (row.workflow) map[row.orderId] = row.workflow;
        }
        setWorkflowMap(map);
      }
    } catch {}
  };

  useEffect(() => {
    refreshOrders(true);
    void loadWorkflows();
    void loadSavedViews();
  }, [refreshOrders]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([refreshOrders(false), loadWorkflows(), loadSavedViews()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSaveCustomView = async () => {
    if (!newViewName.trim()) return;
    setIsSavingView(true);
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const res = await fetch('/api/erp/order-views', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({
          name: newViewName.trim(),
          shared: false,
          filter: { key: savedViewKey, search: searchQuery, branchId: branchFilter },
        }),
      });
      if (res.ok) {
        setNewViewName('');
        await loadSavedViews();
        showToast('Saved Order Book filter view', 'success');
      }
    } finally {
      setIsSavingView(false);
    }
  };

  const handleCollectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickDrawerOrder) return;
    const amt = Number(collectAmt);
    if (!Number.isFinite(amt) || amt <= 0) {
      setCollectError('Enter a valid positive amount.');
      return;
    }
    setCollectingPay(true);
    setCollectError(null);
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const idemKey = `ORD-DRAWER-${quickDrawerOrder.id}-${Date.now()}`;
      const res = await fetch(`/api/erp/orders/${encodeURIComponent(quickDrawerOrder.id)}/collect-payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idemKey,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({
          amount: amt,
          paymentMethod: collectMethod,
          transactionReference: collectRef.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCollectError(data.error || `Payment failed (${res.status})`);
        return;
      }
      showToast(`Collected ₹${amt.toLocaleString('en-IN')} (${collectMethod}) on #${quickDrawerOrder.customer.billNumber || quickDrawerOrder.id}`, 'success');
      setCollectAmt('');
      setCollectRef('');
      await refreshOrders(false);
      if (data.order) {
        setQuickDrawerOrder(data.order);
      } else {
        const refreshed = await fetchOrderById(quickDrawerOrder.id);
        if (refreshed) setQuickDrawerOrder(refreshed);
      }
    } finally {
      setCollectingPay(false);
    }
  };

  const handleInspectOrder = async (ord: typeof savedOrders[number]) => {
    setSelectedDetailOrder(ord);
    const fresh = await fetchOrderById(ord.id);
    if (fresh) {
      setSelectedDetailOrder(fresh);
    }
  };

  const availableBranches = useMemo(() => {
    const s = new Set<string>(['BR-001', 'BR-002']);
    savedOrders.forEach((o) => {
      if ((o as any).branchId) s.add(String((o as any).branchId));
    });
    return Array.from(s).sort();
  }, [savedOrders]);

  useEffect(() => {
    if (branchFilter !== 'ALL' && availableBranches.length > 0 && !availableBranches.includes(branchFilter)) {
      setBranchFilter('ALL');
    }
  }, [branchFilter, availableBranches]);

  const filteredOrders = useMemo(() => {
    const todayIso = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const weekLaterIso = new Date(Date.now() + 7 * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const q = searchQuery.trim().toLowerCase();
    const list = savedOrders.filter((o) => {
      if (filter !== 'ALL' && o.status !== filter) return false;
      const ordBranch = String((o as any).branchId || 'BR-001');
      if (branchFilter !== 'ALL' && ordBranch !== branchFilter) return false;
      const wf = workflowMap[o.id];
      const p = wf?.priorityInfo?.priority ?? 3;
      const due = String(o.billing?.dueDate || '').slice(0, 10);
      const isDeliv = o.status === 'DELIVERED';

      if (priorityFilter === 'P1' && p !== 1) return false;
      if (priorityFilter === 'P2' && p !== 2) return false;
      if (priorityFilter === 'P3' && p !== 3) return false;
      if (priorityFilter === 'OVERDUE' && !wf?.priorityInfo?.overdue) return false;
      if (priorityFilter === 'BLOCKED' && !wf?.blocked) return false;
      if (priorityFilter === 'REWORK' && !wf?.reworkActive) return false;

      if (savedViewKey === 'OVERDUE_P1' && !(p === 1 || wf?.priorityInfo?.overdue)) return false;
      if (savedViewKey === 'PRIORITY_2' && p !== 2) return false;
      if (savedViewKey === 'READY_FOR_QC' && o.status !== 'READY_FOR_QC') return false;
      if (savedViewKey === 'PENDING_QC' && !['READY_FOR_QC', 'IN_QC'].includes(o.status)) return false;
      if (savedViewKey === 'REWORK' && !wf?.reworkActive) return false;
      if (savedViewKey === 'READY_FOR_DELIVERY' && !['READY_FOR_DISPATCH', 'READY_FOR_TRIAL'].includes(o.status)) return false;
      if (savedViewKey === 'PENDING_PAYMENTS' && Math.max(0, o.billing?.balanceAmount || 0) <= 0) return false;
      if (savedViewKey === 'DUE_TODAY' && (isDeliv || due !== todayIso)) return false;
      if (savedViewKey === 'DUE_THIS_WEEK' && (isDeliv || !due || due < todayIso || due > weekLaterIso)) return false;

      if (!q) return true;
      const garmentsText = (o.garmentSpecs || []).map((g) => `${g.garmentType} ${g.category || ''}`).join(' ').toLowerCase();
      const tailorText = String((o as any).stitchingDetails?.tailorName || '').toLowerCase();
      const typeText = (o.cuttingOrderType || 'unclassified').toLowerCase();
      return (
        (o.id || '').toLowerCase().includes(q) ||
        (o.customer?.billNumber || '').toLowerCase().includes(q) ||
        (o.serialNumber || '').toLowerCase().includes(q) ||
        (o.customer?.customerName || '').toLowerCase().includes(q) ||
        (o.customer?.primaryPhone || '').includes(q) ||
        (o.customer?.customerId || '').toLowerCase().includes(q) ||
        ordBranch.toLowerCase().includes(q) ||
        typeText.includes(q) ||
        garmentsText.includes(q) ||
        tailorText.includes(q)
      );
    });
    const getOrderRecencyKey = (ord: Order): number => {
      const createdTs = ord.createdAt ? Date.parse(ord.createdAt) : NaN;
      if (Number.isFinite(createdTs) && createdTs > 0) return createdTs;
      const updatedTs = ord.updatedAt ? Date.parse(ord.updatedAt) : NaN;
      if (Number.isFinite(updatedTs) && updatedTs > 0) return updatedTs;
      const billMatch = String(ord.id || ord.customer?.billNumber || '').trim().match(/^(\d{2})(\d{2})(\d{2})(\d{3})$/);
      if (billMatch) {
        const dd = parseInt(billMatch[1], 10);
        const mm = parseInt(billMatch[2], 10) - 1;
        const yy = 2000 + parseInt(billMatch[3], 10);
        const seq = parseInt(billMatch[4], 10);
        return Date.UTC(yy, mm, dd) + seq;
      }
      const dateTs = ord.customer?.date ? Date.parse(ord.customer.date) : NaN;
      return Number.isFinite(dateTs) ? dateTs : 0;
    };

    return [...list].sort((a, b) => {
      const ta = getOrderRecencyKey(a);
      const tb = getOrderRecencyKey(b);
      if (tb !== ta) return tb - ta;
      return String(b.id || '').localeCompare(String(a.id || ''), undefined, { numeric: true });
    });
  }, [savedOrders, filter, priorityFilter, savedViewKey, branchFilter, searchQuery, workflowMap]);

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'IN_CUTTING':
        return (
          <span className="bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] px-2.5 py-0.5 rounded-[8px] text-xs font-bold uppercase">
            In Cutting
          </span>
        );
      case 'IN_STITCHING':
        return (
          <span className="bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] px-2.5 py-0.5 rounded-[8px] text-xs font-bold uppercase">
            In Stitching
          </span>
        );
      case 'READY_FOR_TRIAL':
        return (
          <span className="bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] px-2.5 py-0.5 rounded-[8px] text-xs font-bold uppercase">
            Ready For Trial
          </span>
        );
      case 'COMPLETED':
      case 'DELIVERED':
        return (
          <span className="bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] px-2.5 py-0.5 rounded-[8px] text-xs font-bold uppercase">
            Completed
          </span>
        );
      case 'NEW':
      default:
        return (
          <span className="bg-[#E6E3DD] border border-[#CBD5E1] text-[#706862] px-2.5 py-0.5 rounded-[8px] text-xs font-bold uppercase">
            New Order
          </span>
        );
    }
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
      {/* Page Header */}
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] shadow-2xs p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#2B211E] text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#2B211E] leading-tight">Orders Master Ledger</h1>
            <p className="text-xs sm:text-sm font-normal text-[#706862] mt-0.5">
              Showing {filteredOrders.length} of {savedOrders.length} order{savedOrders.length === 1 ? '' : 's'} from MariaDB
              {lastSyncedAt ? ` · Synced ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="h-10 px-4 rounded-[8px] bg-white hover:bg-[#F0EFEB] border border-[#D7D1C9] text-[#2B211E] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            title="Fetch latest orders from MariaDB"
          >
            <RefreshCw className={`w-4 h-4 text-[#706862] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              createNewOrder();
              setCurrentStep(1);
              setActiveModule('FRONT_DESK');
            }}
            className="h-10 px-4 rounded-[8px] bg-[#B84F35] hover:bg-[#9E3F28] text-white font-semibold text-sm inline-flex items-center gap-2 shadow-2xs cursor-pointer transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            <span>New Order</span>
          </button>
        </div>
      </div>

      {/* Controlled Local Order Recovery Banner (Non-destructive: shown only when unsynced legacy localStorage orders exist) */}
      {unsyncedLocalOrders.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-[8px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-black text-amber-900">
                {unsyncedLocalOrders.length} Unsynced Device-Local Order{unsyncedLocalOrders.length === 1 ? '' : 's'} Detected
              </h3>
              <p className="text-xs font-medium text-amber-800 mt-0.5">
                Order ID(s) found in this browser&apos;s local storage but not yet in MySQL:{' '}
                <strong className="font-mono">{unsyncedLocalOrders.map((o) => o.id).join(', ')}</strong>.
                Local records are safely preserved until recovered.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => recoverLocalOrders()}
            className="h-10 px-4 rounded-[8px] bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Database className="w-4 h-4" />
            <span>{isSyncing ? 'Recovering...' : 'Recover to MySQL'}</span>
          </button>
        </div>
      )}

      {/* Saved Filter Views (Built-in + Personal/Shared) */}
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] shadow-sm p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase text-[#706862] mr-1">Saved Views:</span>
            {savedViews.map((v) => {
              const active = savedViewKey === (v.filter?.key || 'ALL') && (!v.filter?.search || v.filter.search === searchQuery);
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setSavedViewKey(v.filter?.key || 'ALL');
                    if (v.filter?.search !== undefined) setSearchQuery(v.filter.search);
                    if (v.filter?.branchId) setBranchFilter(v.filter.branchId);
                  }}
                  className={`h-8 px-2.5 rounded-[8px] text-xs font-bold cursor-pointer ${
                    active ? 'bg-[#2B211E] text-white' : 'bg-[#F0EFEB] hover:bg-[#D7D1C9] text-[#2B211E] border border-[#D7D1C9]'
                  }`}
                >
                  {v.name}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="h-8 px-2.5 rounded-[8px] border border-[#D7D1C9] bg-white text-xs font-bold text-[#2B211E]"
              aria-label="Filter by branch"
            >
              <option value="ALL">All Branches</option>
              {availableBranches.map((br) => (
                <option key={br} value={br}>{br}</option>
              ))}
            </select>
            <input
              type="text"
              value={newViewName}
              onChange={(e) => setNewViewName(e.target.value)}
              placeholder="Save view name..."
              className="h-8 px-2.5 rounded-[8px] border border-[#D7D1C9] text-xs w-36"
            />
            <button
              type="button"
              disabled={isSavingView || !newViewName.trim()}
              onClick={handleSaveCustomView}
              className="h-8 px-3 rounded-[8px] bg-[#3B2B25] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              Save View
            </button>
          </div>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] shadow-sm p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'P1', 'P2', 'P3', 'OVERDUE', 'BLOCKED', 'REWORK'] as const).map((pf) => (
            <button
              key={pf}
              type="button"
              onClick={() => setPriorityFilter(pf)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                priorityFilter === pf
                  ? 'bg-[#706862] text-white'
                  : 'bg-[#F8F9FA] text-[#334155] border border-[#CDD2D8] hover:bg-[#E9EBEE]'
              }`}
            >
              {pf === 'ALL'
                ? 'All Priorities'
                : pf === 'P1'
                  ? 'Priority 1 (Critical)'
                  : pf === 'P2'
                    ? 'Priority 2 (Medium)'
                    : pf === 'P3'
                      ? 'Priority 3 (Low)'
                      : pf}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'NEW', 'IN_CUTTING', 'IN_STITCHING', 'READY_FOR_TRIAL', 'DELIVERED', 'COMPLETED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-2 rounded-[8px] text-xs font-bold transition-colors cursor-pointer ${
                filter === tab
                  ? 'bg-[#3B2B25] text-white shadow-sm'
                  : 'bg-[#F0EFEB] text-[#706862] border border-[#D7D1C9] hover:bg-[#E6E3DD]'
              }`}
            >
              {tab === 'ALL' ? 'All Orders' : tab.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-[#706862] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Order #, Customer, Mobile, Garment, Tailor, Branch..."
            className="w-full !pl-10 pr-8 py-2.5 rounded-[8px] border border-[#D7D1C9] focus:border-[#B84F35] focus:outline-none text-sm font-semibold text-[#2B211E]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#706862] hover:text-[#2B211E] cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Dedicated Full-Page Orders List */}
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] shadow-2xs divide-y divide-[#D7D1C9]">
        {filteredOrders.length > 0 ? (
          filteredOrders
            .filter((ord) => {
              const gCount = (ord.garmentQuantities || []).reduce((s, g) => s + (Number(g.quantity) || 0), 0);
              const bCount = ((ord as any).bottomWearRecords || []).reduce((s: number, b: any) => s + (Number(b.quantity) || 0), 0);
              const isFakeSeeded =
                ord.status === 'DELIVERED' &&
                (ord.billing?.grandTotal || 0) === 0 &&
                gCount === 0 &&
                bCount === 0;
              return !isFakeSeeded;
            })
            .map((ord) => {
            const garmentCount = (ord.garmentQuantities || []).reduce((sum, g) => sum + (Number(g.quantity) || 0), 0);
            const bottomCount = ((ord as any).bottomWearRecords || []).reduce(
              (sum: number, b: any) => sum + (Number(b.quantity) || 0),
              0
            );
            const totalItems = garmentCount + bottomCount || (ord.garmentSpecs || []).length;
            const isCurrent = ord.id === currentOrder.id;
            const refImages = getAllOrderReferenceImages(ord);

            return (
              <div
                key={ord.id}
                className={`p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                  isCurrent ? 'bg-[#F0FDFA]' : 'hover:bg-[#F0EFEB]'
                }`}
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-lg font-black text-[#3B2B25]">#{ord.id}</span>
                    {ord.serialNumber && (
                      <span className="text-xs bg-slate-200 text-[#2B211E] px-2 py-0.5 rounded font-mono font-bold">
                        {ord.serialNumber}
                      </span>
                    )}
                    <OrderTypeBadge type={ord.cuttingOrderType} showUnclassified size="sm" />
                    {getStatusBadge(ord.status)}
                    {workflowMap[ord.id]?.priorityInfo && (
                      <span
                        className={`text-[11px] px-2.5 py-0.5 rounded-[8px] font-bold border ${
                          workflowMap[ord.id].priorityInfo.priority === 1
                            ? 'bg-red-100 text-red-900 border-red-300'
                            : workflowMap[ord.id].priorityInfo.priority === 2
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        }`}
                        title={workflowMap[ord.id].priorityInfo.reason}
                      >
                        {workflowMap[ord.id].priorityInfo.label}
                      </span>
                    )}
                    {workflowMap[ord.id] && (
                      <span className="text-[11px] px-2.5 py-0.5 rounded-[8px] bg-[#E9EBEE] text-[#111827] font-semibold">
                        {workflowMap[ord.id].currentStageName} · {workflowMap[ord.id].completedCount}/15
                      </span>
                    )}
                    {workflowMap[ord.id]?.blocked && (
                      <span className="text-[11px] px-2 py-0.5 rounded-[8px] bg-red-600 text-white font-bold">
                        BLOCKED
                      </span>
                    )}
                    {workflowMap[ord.id]?.reworkActive && (
                      <span className="text-[11px] px-2 py-0.5 rounded-[8px] bg-amber-600 text-white font-bold">
                        REWORK REQUIRED
                      </span>
                    )}
                    {isCurrent && (
                      <span className="text-xs bg-[#3B2B25] text-white px-2.5 py-0.5 rounded-[8px] font-bold uppercase">
                        Currently Active
                      </span>
                    )}
                    {refImages.length > 0 && (
                      <div className="flex items-center gap-1 ml-1">
                        {refImages.slice(0, 3).map((img) => (
                          <button
                            key={img.id || img.url}
                            type="button"
                            onClick={() => setPreviewImage(img)}
                            className="w-8 h-8 rounded-md border border-[#D7D1C9] bg-white overflow-hidden hover:ring-2 hover:ring-[#3B2B25] cursor-pointer shrink-0"
                            title={`${img.garmentType || 'Design'} Reference — Click to preview`}
                          >
                            <img
                              src={img.url}
                              alt={img.title || 'Ref'}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                        {refImages.length > 3 && (
                          <span className="text-[10px] font-black text-[#3B2B25] bg-[#F0EFEB] px-1.5 py-0.5 rounded">
                            +{refImages.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-base font-bold text-[#2B211E]">
                    <span>{ord.customer.customerName || 'Unnamed Customer'}</span>
                    <span className="text-sm text-[#706862] font-normal">
                      ({ord.customer.primaryPhone || 'No mobile'})
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[#706862]">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      Due: <strong className="text-[#2B211E]">{formatDateDDMMYYYY(ord.billing.dueDate)}</strong>
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Scissors className="w-4 h-4 text-[#3B2B25]" />
                      {totalItems > 0 ? (
                        <>
                          <strong>{totalItems} Items</strong> in manifest
                        </>
                      ) : (
                        <span className="text-[#706862]">No items recorded</span>
                      )}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1 font-semibold text-[#3B2B25]">
                      <IndianRupee className="w-3.5 h-3.5" />
                      Total: ₹{(ord.billing.grandTotal || 0).toLocaleString('en-IN')} (Adv: ₹
                      {(ord.billing.advanceAmount || 0).toLocaleString('en-IN')} | Bal: ₹
                      {(ord.billing.balanceAmount || 0).toLocaleString('en-IN')})
                    </span>
                  </div>
                  <OrderStageTickBar
                    orderId={ord.id}
                    customerName={ord.customer.customerName}
                    customerPhone={ord.customer.primaryPhone}
                  />
                </div>

                <div className="flex items-center gap-2 self-end md:self-center">
                  <button
                    type="button"
                    onClick={() => setTimelineOrderId(ord.id)}
                    className="min-h-[40px] px-3.5 rounded-[8px] bg-[#F8F9FA] hover:bg-[#E9EBEE] text-[#111827] border border-[#CDD2D8] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Open 15-Stage Smart Production Timeline"
                  >
                    <Layers className="w-4 h-4 text-[#111827]" />
                    <span>15-Stage Workflow</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setQuickDrawerOrder(ord);
                      setCollectAmt(ord.billing?.balanceAmount > 0 ? String(ord.billing.balanceAmount) : '');
                      setCollectError(null);
                    }}
                    className="min-h-[40px] px-3.5 rounded-[8px] bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Open Quick Action & Payment Collection Drawer"
                  >
                    <IndianRupee className="w-3.5 h-3.5" />
                    <span>Quick Drawer</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleInspectOrder(ord)}
                    className="min-h-[40px] px-3.5 rounded-[8px] bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Inspect full details, timeline & measurements"
                  >
                    <Eye className="w-4 h-4 text-sky-600" />
                    <span>Inspect</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      loadOrder(ord.id);
                      setActiveModule('FRONT_DESK');
                    }}
                    className="min-h-[40px] px-4 rounded-[8px] bg-[#3B2B25] hover:bg-[#2B211E] text-white text-sm font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <span>Load Order</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>

                  {savedOrders.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteOrder(ord.id)}
                      className="w-10 h-10 rounded-[8px] border border-red-300 text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                      title="Delete order"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="py-16 text-center text-[#706862] font-medium">
            No orders found matching your search or filter.
          </div>
        )}
      </div>

      <ImagePreviewModal image={previewImage} onClose={() => setPreviewImage(null)} />
      {timelineOrderId && (
        <ProductionTimelineModal
          orderId={timelineOrderId}
          onClose={() => setTimelineOrderId(null)}
          onUpdated={() => {
            void loadWorkflows();
            void refreshOrders(false);
          }}
        />
      )}

      {/* Slide-Over Quick Action Drawer */}
      {quickDrawerOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="bg-white w-full max-w-lg h-full overflow-y-auto shadow-2xl border-l border-[#D7D1C9] p-6 space-y-5 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-start justify-between border-b border-[#D7D1C9] pb-4">
                <div>
                  <span className="text-xs font-bold uppercase text-[#706862]">Order Quick Action Drawer</span>
                  <div className="flex items-center gap-2 flex-wrap mt-0.5">
                    <h2 className="text-xl font-black text-[#2B211E]">
                      #{quickDrawerOrder.customer.billNumber || quickDrawerOrder.id}
                    </h2>
                    <OrderTypeBadge type={quickDrawerOrder.cuttingOrderType} showUnclassified size="sm" />
                  </div>
                  <p className="text-xs text-[#706862] mt-0.5">
                    {quickDrawerOrder.customer.customerName} ({quickDrawerOrder.customer.primaryPhone}) · Branch {(quickDrawerOrder as any).branchId || 'BR-001'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickDrawerOrder(null)}
                  className="h-9 px-3 rounded-[8px] border border-[#D7D1C9] hover:bg-[#F0EFEB] text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>

              {/* 1. Order Overview */}
              <div className="bg-[#F0EFEB] rounded-[10px] border border-[#D7D1C9] p-4 space-y-2 text-xs">
                <div className="font-bold uppercase text-[#706862]">1. Order Overview</div>
                <div className="grid grid-cols-2 gap-2">
                  <div><span className="text-[#706862]">Due Date:</span> <strong>{formatDateDDMMYYYY(quickDrawerOrder.billing?.dueDate)}</strong></div>
                  <div><span className="text-[#706862]">Priority:</span> <strong>{workflowMap[quickDrawerOrder.id]?.priorityInfo?.label || quickDrawerOrder.billing?.priority}</strong></div>
                  <div><span className="text-[#706862]">Stage:</span> <strong>{workflowMap[quickDrawerOrder.id]?.currentStageName || quickDrawerOrder.status}</strong></div>
                  <div><span className="text-[#706862]">Items:</span> <strong>{(quickDrawerOrder.garmentSpecs || []).map((g) => g.garmentType).join(', ') || 'Bespoke Garment'}</strong></div>
                </div>
              </div>

              {/* 2. Production & Tailor Assignment */}
              <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase text-[#706862]">2. Production &amp; Tailor</span>
                  <button
                    type="button"
                    onClick={() => {
                      const oid = quickDrawerOrder.id;
                      setQuickDrawerOrder(null);
                      setTimelineOrderId(oid);
                    }}
                    className="text-xs font-bold text-[#2B211E] underline cursor-pointer"
                  >
                    View Stage History
                  </button>
                </div>
                <p className="text-[#2B211E]">
                  Assigned Tailor: <strong>{(quickDrawerOrder as any).stitchingDetails?.tailorName || 'Pending Assignment'}</strong> ·
                  Completed Stages: <strong>{workflowMap[quickDrawerOrder.id]?.completedCount ?? 0}/15</strong>
                </p>
              </div>

              {/* 3. QC & Delivery Status */}
              <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 space-y-2 text-xs">
                <div className="font-bold uppercase text-[#706862]">3. QC &amp; Delivery Confirmation</div>
                <p className="text-[#2B211E]">
                  QC State: <strong>{workflowMap[quickDrawerOrder.id]?.reworkActive ? 'Rework Required' : quickDrawerOrder.qcDetails?.status || 'Pending'}</strong> ·
                  Delivery: <strong>{quickDrawerOrder.dispatchDetails?.deliveredAt ? `Delivered (${formatDateDDMMYYYY(quickDrawerOrder.dispatchDetails.deliveredAt)})` : quickDrawerOrder.dispatchDetails?.dispatchedAt ? `Dispatched (${formatDateDDMMYYYY(quickDrawerOrder.dispatchDetails.dispatchedAt)})` : quickDrawerOrder.status}</strong>
                </p>
              </div>

              {/* 4. Payments & Transactional Collection */}
              <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 space-y-3 text-xs">
                <div className="font-bold uppercase text-[#706862]">4. Payments &amp; Balance Collection</div>
                <div className="grid grid-cols-3 gap-2 text-center bg-[#F0EFEB] p-3 rounded-[10px] border border-[#D7D1C9]">
                  <div><span className="text-[#706862] block">Total</span><strong className="text-sm text-[#2B211E]">₹{(quickDrawerOrder.billing?.grandTotal || 0).toLocaleString('en-IN')}</strong></div>
                  <div><span className="text-[#706862] block">Received</span><strong className="text-sm text-emerald-700">₹{(quickDrawerOrder.billing?.amountPaid ?? quickDrawerOrder.billing?.advanceAmount ?? 0).toLocaleString('en-IN')}</strong></div>
                  <div><span className="text-[#706862] block">Balance Due</span><strong className="text-sm text-amber-700">₹{(quickDrawerOrder.billing?.balanceAmount || 0).toLocaleString('en-IN')}</strong></div>
                </div>

                {collectError && (
                  <div className="p-2 rounded-[8px] bg-red-50 border border-red-200 text-red-700 font-semibold">
                    {collectError}
                  </div>
                )}

                {(quickDrawerOrder.billing?.balanceAmount || 0) <= 0 ? (
                  <div className="p-3 rounded-[8px] bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-center">
                    ✓ Order Settled — Remaining Balance is ₹0
                  </div>
                ) : (
                  <form onSubmit={handleCollectPayment} className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min="1"
                        max={quickDrawerOrder.billing?.balanceAmount || undefined}
                        step="0.01"
                        value={collectAmt}
                        onChange={(e) => setCollectAmt(e.target.value)}
                        placeholder={`Max ₹${(quickDrawerOrder.billing?.balanceAmount || 0).toLocaleString('en-IN')}`}
                        className="h-[40px] px-3 rounded-[8px] border border-[#D7D1C9] text-sm font-bold"
                      />
                      <select
                        value={collectMethod}
                        onChange={(e) => setCollectMethod(e.target.value as any)}
                        className="h-[40px] px-2.5 rounded-[8px] border border-[#D7D1C9] text-xs font-bold bg-white"
                      >
                        <option value="CASH">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="CARD">Card</option>
                        <option value="BANK_TRANSFER">Bank Transfer</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={collectRef}
                      onChange={(e) => setCollectRef(e.target.value)}
                      placeholder="Transaction / UPI reference (optional)"
                      className="w-full h-[40px] px-3 rounded-[8px] border border-[#D7D1C9] text-xs"
                    />
                    <button
                      type="submit"
                      disabled={collectingPay}
                      className="w-full min-h-[42px] rounded-[8px] bg-[#2B211E] hover:bg-[#3B2B25] text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      {collectingPay ? 'Recording Transaction...' : 'Record Additional Payment'}
                    </button>
                  </form>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-[#D7D1C9] flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const o = quickDrawerOrder;
                  setQuickDrawerOrder(null);
                  void handleInspectOrder(o);
                }}
                className="flex-1 min-h-[40px] rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB] hover:bg-[#D7D1C9] text-xs font-bold text-[#2B211E] cursor-pointer"
              >
                Full Order Details
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = quickDrawerOrder.id;
                  setQuickDrawerOrder(null);
                  loadOrder(id);
                  setActiveModule('FRONT_DESK');
                }}
                className="flex-1 min-h-[40px] rounded-[8px] bg-[#3B2B25] text-white text-xs font-bold cursor-pointer"
              >
                Edit in Front Desk
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
