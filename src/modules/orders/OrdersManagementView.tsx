import React, { useState, useMemo, useEffect } from 'react';
import { useOrder } from '../../context/OrderContext';
import { OrderStageTickBar } from '../../components/OrderStageTickBar';
import { OrderTypeBadge } from '../../components/OrderTypeBadge';
import { ErpDataTable, ErpTableColumn } from '../../components/erp-ui/ErpDataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import {
  BookOpen,
  Search,
  Trash2,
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
import { QCDashboard } from '../qc/QCDashboard';
import {
  filterArchivedOrders,
  getPriorityBadgeMeta,
  isOrderBookActive,
  isOrderCompletedArchive,
  sortOrderBookStack,
  WorkQueueStage,
} from '../../utils/workQueueEngine';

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
    customers,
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

  const [bookMode, setBookMode] = useState<'ACTIVE' | 'ARCHIVE'>('ACTIVE');
  const [archiveStage, setArchiveStage] = useState<'ALL' | WorkQueueStage>('COMPLETED');
  const [archiveDateFrom, setArchiveDateFrom] = useState('');
  const [archiveDateTo, setArchiveDateTo] = useState('');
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
  const [showQcWorkspace, setShowQcWorkspace] = useState(false);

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

  const activeBookCount = useMemo(
    () => savedOrders.filter((o) => isOrderBookActive(o)).length,
    [savedOrders]
  );
  const completedArchiveCount = useMemo(
    () => savedOrders.filter((o) => isOrderCompletedArchive(o)).length,
    [savedOrders]
  );

  const filteredOrders = useMemo(() => {
    if (bookMode === 'ARCHIVE') {
      const archived = filterArchivedOrders(savedOrders, {
        query: searchQuery,
        stage: archiveStage,
        dateFrom: archiveDateFrom,
        dateTo: archiveDateTo,
      });
      return branchFilter === 'ALL'
        ? archived
        : archived.filter((o) => String((o as any).branchId || 'BR-001') === branchFilter);
    }

    const todayIso = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const weekLaterIso = new Date(Date.now() + 7 * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const q = searchQuery.trim().toLowerCase();
    const list = savedOrders.filter((o) => {
      // Completed/Dispatched orders automatically move out of Active Order Book into Archive
      if (filter !== 'DELIVERED' && !isOrderBookActive(o)) return false;
      if (filter !== 'ALL' && o.status !== filter) return false;
      const ordBranch = String((o as any).branchId || 'BR-001');
      if (branchFilter !== 'ALL' && ordBranch !== branchFilter) return false;
      const wf = workflowMap[o.id];
      const p = wf?.priorityInfo?.priority ?? 3;
      const due = String(o.billing?.dueDate || '').slice(0, 10);
      const isDeliv = o.status === 'DELIVERED';
      const hasCompletedStage2 = wf
        ? Boolean(
            (Array.isArray(wf.stages) &&
              wf.stages.some(
                (s: any) =>
                  (s.index === 2 || s.stageId === 'SEGMENTATION' || s.id === 'SEGMENTATION') &&
                  s.status === 'COMPLETED'
              )) ||
              Number(wf.completedCount || 0) >= 2
          )
        : false;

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
      if (savedViewKey === 'DUE_TODAY' && (isDeliv || hasCompletedStage2 || due !== todayIso)) return false;
      if (savedViewKey === 'DUE_THIS_WEEK' && (isDeliv || hasCompletedStage2 || !due || due < todayIso || due > weekLaterIso)) return false;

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

    // Stack Model: newest active orders appear at the top, older active orders below
    return sortOrderBookStack(list);
  }, [
    savedOrders,
    bookMode,
    archiveStage,
    archiveDateFrom,
    archiveDateTo,
    filter,
    priorityFilter,
    savedViewKey,
    branchFilter,
    searchQuery,
    workflowMap,
  ]);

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
          <span className="bg-[#F5EBD0] border border-[#EFE8D8] text-[#4A3E2D] px-2.5 py-0.5 rounded-[8px] text-xs font-bold uppercase">
            New Order
          </span>
        );
    }
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 space-y-4">
      {/* Page Header */}
      {showQcWorkspace ? (
        <div className="space-y-4">
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] px-5 py-3 flex items-center justify-between">
            <span className="text-sm font-bold text-[#111111]">
              Quality Control (QC) Workspace — Linked to Existing Order Book
            </span>
            <button
              type="button"
              onClick={() => setShowQcWorkspace(false)}
              className="h-9 px-4 rounded-[8px] bg-[#1A1710] text-white text-xs font-bold cursor-pointer"
            >
              Back to Order Book
            </button>
          </div>
          <QCDashboard />
        </div>
      ) : (
        <>
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-2xs p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#111111] leading-tight">Orders Master Ledger</h1>
            <p className="text-xs sm:text-sm font-normal text-[#4A3E2D] mt-0.5">
              Showing {filteredOrders.length} of {savedOrders.length} order{savedOrders.length === 1 ? '' : 's'} from MariaDB
              {lastSyncedAt ? ` · Synced ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setShowQcWorkspace((v) => !v)}
            className={`h-10 px-4 rounded-[8px] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors border ${
              showQcWorkspace
                ? 'bg-[#1A1710] text-white border-[#1A1710]'
                : 'bg-[#FAF4EB] hover:bg-[#EFE4D4] text-[#111111] border-[#D6B66B]'
            }`}
            title="Switch between Existing Order Book and Quality Control (QC)"
          >
            <Layers className="w-4 h-4" />
            <span>{showQcWorkspace ? 'Back to Order Book' : 'Quality Control (QC)'}</span>
          </button>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="h-10 px-4 rounded-[8px] bg-white hover:bg-[#FFFDF7] border border-[#EFE8D8] text-[#111111] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            title="Fetch latest orders from MariaDB"
          >
            <RefreshCw className={`w-4 h-4 text-[#4A3E2D] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              createNewOrder();
              setCurrentStep(1);
              setActiveModule('FRONT_DESK');
            }}
            className="h-10 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] font-semibold text-sm inline-flex items-center gap-2 shadow-2xs cursor-pointer transition-colors"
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
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-sm p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase text-[#4A3E2D] mr-1">Saved Views:</span>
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
                    active ? 'bg-[#111111] text-white' : 'bg-[#FFFDF7] hover:bg-[#EFE8D8] text-[#111111] border border-[#EFE8D8]'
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
              className="h-8 px-2.5 rounded-[8px] border border-[#EFE8D8] bg-white text-xs font-bold text-[#111111]"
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
              className="h-8 px-2.5 rounded-[8px] border border-[#EFE8D8] text-xs w-36"
            />
            <button
              type="button"
              disabled={isSavingView || !newViewName.trim()}
              onClick={handleSaveCustomView}
              className="h-8 px-3 rounded-[8px] bg-[#1A1710] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              Save View
            </button>
          </div>
        </div>
      </div>

      {/* Active Order Book (Stack) vs Completed & Stage Archive Switcher */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-2xs p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBookMode('ACTIVE')}
            className={`px-3.5 py-2 rounded-[8px] text-xs font-extrabold transition-colors cursor-pointer ${
              bookMode === 'ACTIVE'
                ? 'bg-[#1A1710] text-white shadow-xs'
                : 'bg-[#FFFDF7] text-[#4A3E2D] border border-[#EFE8D8] hover:bg-[#F5EBD0]'
            }`}
          >
            Active Order Book · Stack ({activeBookCount})
          </button>
          <button
            type="button"
            onClick={() => setBookMode('ARCHIVE')}
            className={`px-3.5 py-2 rounded-[8px] text-xs font-extrabold transition-colors cursor-pointer ${
              bookMode === 'ARCHIVE'
                ? 'bg-[#D6B66B] text-[#080808] shadow-xs'
                : 'bg-[#FFFDF7] text-[#4A3E2D] border border-[#EFE8D8] hover:bg-[#F5EBD0]'
            }`}
          >
            Completed &amp; Stage Archive ({completedArchiveCount})
          </button>
        </div>

        {bookMode === 'ARCHIVE' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={archiveStage}
              onChange={(e) => setArchiveStage(e.target.value as 'ALL' | WorkQueueStage)}
              aria-label="Archive Stage Filter"
              className="h-8 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-bold text-[#111111]"
            >
              <option value="COMPLETED">Completed Orders Archive</option>
              <option value="CUTTING">Cutting Archive</option>
              <option value="STITCHING">Stitching Archive</option>
              <option value="QC">QC Archive</option>
              <option value="ALL">All Archived Stages</option>
            </select>
            <input
              type="date"
              value={archiveDateFrom}
              onChange={(e) => setArchiveDateFrom(e.target.value)}
              aria-label="Archive From Date"
              className="h-8 px-2 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-semibold text-[#111111]"
            />
            <span className="text-xs font-bold text-[#4A3E2D]">to</span>
            <input
              type="date"
              value={archiveDateTo}
              onChange={(e) => setArchiveDateTo(e.target.value)}
              aria-label="Archive To Date"
              className="h-8 px-2 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-semibold text-[#111111]"
            />
            {(archiveDateFrom || archiveDateTo) && (
              <button
                type="button"
                onClick={() => {
                  setArchiveDateFrom('');
                  setArchiveDateTo('');
                }}
                className="h-8 px-2.5 rounded-[7px] bg-[#F5EBD0] text-xs font-bold text-[#1A1710] cursor-pointer"
              >
                Clear Dates
              </button>
            )}
          </div>
        )}
      </div>

      {/* Search & Status Filters */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-sm p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'P1', 'P2', 'P3', 'OVERDUE', 'BLOCKED', 'REWORK'] as const).map((pf) => (
            <button
              key={pf}
              type="button"
              onClick={() => setPriorityFilter(pf)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                priorityFilter === pf
                  ? 'bg-[#111111] text-white'
                  : 'bg-[#F8F9FA] text-[#4A3E2D] border border-[#CDD2D8] hover:bg-[#E9EBEE]'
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
                  ? 'bg-[#1A1710] text-white shadow-sm'
                  : 'bg-[#FFFDF7] text-[#4A3E2D] border border-[#EFE8D8] hover:bg-[#F5EBD0]'
              }`}
            >
              {tab === 'ALL' ? 'All Orders' : tab.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Order #, Customer, Mobile, Garment, Tailor, Branch..."
            className="w-full !pl-10 pr-8 py-2.5 rounded-[8px] border border-[#EFE8D8] focus:border-[#B89545] focus:outline-none text-sm font-semibold text-[#111111]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#4A3E2D] hover:text-[#111111] cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Standardized Compact Orders Table */}
      {(() => {
        const displayOrders = filteredOrders.filter((ord) => {
          const gCount = (ord.garmentQuantities || []).reduce((s, g) => s + (Number(g.quantity) || 0), 0);
          const bCount = ((ord as any).bottomWearRecords || []).reduce((s: number, b: any) => s + (Number(b.quantity) || 0), 0);
          const isFakeSeeded =
            ord.status === 'DELIVERED' &&
            (ord.billing?.grandTotal || 0) === 0 &&
            gCount === 0 &&
            bCount === 0;
          return !isFakeSeeded;
        });

        const columns: ErpTableColumn<Order>[] = [
          {
            key: 'customer',
            header: 'Customer',
            sortable: true,
            sortValue: (o) => o.customer?.customerName || '',
            render: (ord) => (
              <div className="max-w-[135px]" title={`${ord.customer?.customerName || 'Unnamed'} (${ord.customer?.primaryPhone || ''})`}>
                <div className="font-bold text-[#111111] truncate">{ord.customer?.customerName || 'Unnamed Customer'}</div>
                <div className="text-[11px] text-[#4A3E2D] truncate">{ord.customer?.primaryPhone || 'No mobile'}</div>
              </div>
            ),
          },
          {
            key: 'customerType',
            header: 'Customer Type',
            sortable: true,
            sortValue: (o) => {
              const explicit = o.customer?.customerIntakeType;
              if (explicit) return explicit;
              const custRec = customers.find((c) => c.customerId === o.customer?.customerId);
              const isExisting = Boolean(
                custRec?.oldRNo ||
                (custRec?.longDressMeasurements && Object.keys(custRec.longDressMeasurements).length > 0)
              );
              return isExisting ? 'EXISTING' : 'NEW';
            },
            render: (ord) => {
              const explicit = ord.customer?.customerIntakeType;
              const custRec = customers.find((c) => c.customerId === ord.customer?.customerId);
              const isExisting =
                explicit === 'EXISTING'
                  ? true
                  : explicit === 'NEW'
                    ? false
                    : Boolean(
                        custRec?.oldRNo ||
                        (custRec?.longDressMeasurements && Object.keys(custRec.longDressMeasurements).length > 0)
                      );
              return (
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap border ${
                    isExisting
                      ? 'bg-[#EEF2FF] text-[#1E3A8A] border-[#C7D2FE]'
                      : 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                  }`}
                >
                  {isExisting ? 'Existing' : 'New'}
                </span>
              );
            },
          },
          {
            key: 'orderDate',
            header: 'Date',
            sortable: true,
            sortValue: (o) => o.customer?.date || o.createdAt || '',
            render: (ord) => (
              <span className="whitespace-nowrap text-[#4A3E2D]">
                {formatDateDDMMYYYY(ord.customer?.date || ord.createdAt)}
              </span>
            ),
          },
          {
            key: 'dueDate',
            header: 'Due Date',
            sortable: true,
            sortValue: (o) => o.billing?.dueDate || '',
            render: (ord) => (
              <span className="whitespace-nowrap font-semibold text-[#111111]">
                {formatDateDDMMYYYY(ord.billing?.dueDate)}
              </span>
            ),
          },
          {
            key: 'rNo',
            header: 'R.No',
            render: (ord) => (
              <span className="font-mono text-[11px] text-[#4A3E2D] whitespace-nowrap">
                {(ord as any).oldRNo || ord.customer?.customerId || '—'}
              </span>
            ),
          },
          {
            key: 'orderNo',
            header: 'Order No',
            sortable: true,
            sortValue: (o) => o.id,
            render: (ord) => {
              const pMeta = getPriorityBadgeMeta(ord, workflowMap[ord.id]?.priorityInfo?.priority);
              return (
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="font-bold text-[#1A1710]">#{ord.id}</span>
                  {(pMeta.code === 'P1' || pMeta.code === 'P2') && (
                    <span className={`px-1.5 py-0.5 rounded border text-[10px] font-black uppercase ${pMeta.className}`}>
                      {pMeta.code}
                    </span>
                  )}
                </div>
              );
            },
          },
          {
            key: 'category',
            header: 'Category',
            render: (ord) => <OrderTypeBadge type={ord.cuttingOrderType} showUnclassified size="sm" />,
          },
          {
            key: 'qty',
            header: 'Qty',
            align: 'right',
            sortable: true,
            sortValue: (o) =>
              (o.garmentQuantities || []).reduce((sum, g) => sum + (Number(g.quantity) || 0), 0) +
              ((o as any).bottomWearRecords || []).reduce((sum: number, b: any) => sum + (Number(b.quantity) || 0), 0) ||
              (o.garmentSpecs || []).length,
            render: (ord) => {
              const g = (ord.garmentQuantities || []).reduce((sum, x) => sum + (Number(x.quantity) || 0), 0);
              const b = ((ord as any).bottomWearRecords || []).reduce((sum: number, x: any) => sum + (Number(x.quantity) || 0), 0);
              return <span className="font-semibold">{g + b || (ord.garmentSpecs || []).length}</span>;
            },
          },
          {
            key: 'stage',
            header: '15-Stage Progress',
            render: (ord) => {
              const wf = workflowMap[ord.id];
              return (
                <button
                  type="button"
                  onClick={() => setTimelineOrderId(ord.id)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-[#FFFDF7] hover:bg-[#F5EBD0] border border-[#EFE8D8] text-[11px] font-semibold text-[#111111] cursor-pointer max-w-[165px]"
                  title="Open 15-Stage Workflow & Billing"
                >
                  <Layers className="w-3 h-3 text-[#8F702E] shrink-0" />
                  <span className="truncate">
                    {wf
                      ? wf.completedCount >= 15
                        ? 'Stage 15/15 · Done'
                        : `Stage ${wf.completedCount + 1}/15 · ${wf.currentStageName}`
                      : 'Stage 1/15 · Confirmed'}
                  </span>
                </button>
              );
            },
          },
          {
            key: 'status',
            header: 'Order Status',
            render: (ord) => (
              <div className="flex items-center gap-1 flex-wrap">
                <StatusBadge status={ord.status} />
                {workflowMap[ord.id]?.blocked && <StatusBadge status="ON_HOLD" label="BLOCKED" />}
                {workflowMap[ord.id]?.reworkActive && <StatusBadge status="OVERDUE" label="REWORK" />}
              </div>
            ),
          },
          {
            key: 'measurementStatus',
            header: 'Measurement',
            sortable: true,
            sortValue: (o) => {
              const hasVal = (obj: any) => {
                if (!obj || typeof obj !== 'object') return false;
                return [
                  obj.shoulder, obj.upperChest, obj.lowerChest, obj.upperHip, obj.waist, obj.blouseHeight, obj.armhole,
                  ...Object.values(obj.values || {}),
                  ...Object.values(obj.customValues || {}),
                  ...Object.values(obj),
                ].some((v) => {
                  if (v === undefined || v === null || typeof v === 'object') return false;
                  const s = String(v).trim();
                  return s !== '' && s !== '0' && s !== 'in' && s !== 'cm' && s !== 'false';
                });
              };
              if (hasVal(o.measurements)) return 2;
              const cid = String(o.customer?.customerId || '').trim().toLowerCase();
              const phone10 = String(o.customer?.primaryPhone || '').replace(/\D/g, '').slice(-10);
              const cust = customers.find((c) =>
                (cid && String(c.customerId || '').trim().toLowerCase() === cid) ||
                (phone10.length === 10 && String(c.primaryPhone || '').replace(/\D/g, '').endsWith(phone10))
              );
              const custMeas = (cust as any)?.masterMeasurements || (cust as any)?.measurements;
              return hasVal(custMeas) ? 1 : 0;
            },
            render: (ord) => {
              const hasVal = (obj: any) => {
                if (!obj || typeof obj !== 'object') return false;
                return [
                  obj.shoulder, obj.upperChest, obj.lowerChest, obj.upperHip, obj.waist, obj.blouseHeight, obj.armhole,
                  ...Object.values(obj.values || {}),
                  ...Object.values(obj.customValues || {}),
                ].some((v) => v !== undefined && v !== null && String(v).trim() !== '' && String(v).trim() !== '0');
              };
              const orderHasMeas = hasVal(ord.measurements);
              let customerHasSavedDb = false;
              if (!orderHasMeas) {
                const cid = String(ord.customer?.customerId || '').trim().toLowerCase();
                const phone10 = String(ord.customer?.primaryPhone || '').replace(/\D/g, '').slice(-10);
                const cust = customers.find((c) =>
                  (cid && String(c.customerId || '').trim().toLowerCase() === cid) ||
                  (phone10.length === 10 && String(c.primaryPhone || '').replace(/\D/g, '').endsWith(phone10))
                );
                const custMeas = (cust as any)?.masterMeasurements || (cust as any)?.measurements;
                if (custMeas && typeof custMeas === 'object') {
                  customerHasSavedDb = Object.entries(custMeas).some(([k, v]) => {
                    if (['unit', 'notes', 'updatedAt', 'createdAt', 'id', 'customerId'].includes(k)) return false;
                    if (v && typeof v === 'object') return Object.values(v).some((nv) => nv !== undefined && nv !== null && String(nv).trim() !== '' && String(nv).trim() !== '0');
                    const s = String(v ?? '').trim();
                    return s !== '' && s !== '0' && s !== 'in' && s !== 'cm';
                  });
                }
              }
              const isDone = orderHasMeas || customerHasSavedDb;
              return (
                <span
                  title={
                    orderHasMeas
                      ? 'Measurements recorded on this order'
                      : customerHasSavedDb
                        ? 'Customer already has saved measurements in database'
                        : 'Measurement entry pending'
                  }
                  className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-[11px] font-extrabold uppercase whitespace-nowrap border ${
                    isDone
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-amber-50 text-amber-800 border-amber-300'
                  }`}
                >
                  {orderHasMeas ? 'Done' : customerHasSavedDb ? 'Done (Saved)' : 'Pending'}
                </span>
              );
            },
          },
          {
            key: 'payment',
            header: 'Amount / Bal',
            align: 'right',
            sortable: true,
            sortValue: (o) => Number(o.billing?.balanceAmount || 0),
            render: (ord) => (
              <div className="whitespace-nowrap">
                <div className="font-bold text-[#111111]">
                  ₹{(ord.billing?.grandTotal || 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[10.5px] text-[#4A3E2D]">
                  Bal: <strong className={(ord.billing?.balanceAmount || 0) > 0 ? 'text-red-700' : 'text-emerald-700'}>
                    ₹{(ord.billing?.balanceAmount || 0).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (ord) => (
              <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleInspectOrder(ord)}
                  className="h-7 px-2.5 rounded-[5px] bg-[#1A1710] hover:bg-[#111111] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  title="View full order details"
                >
                  <Eye className="w-3 h-3" />
                  <span>View</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loadOrder(ord.id);
                    setCurrentStep(2);
                    setActiveModule('FRONT_DESK');
                  }}
                  className="h-7 px-2 rounded-[5px] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#080808] border border-[#D6B66B] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  title="Open in Measurement stage (Step 02)"
                >
                  <span>Measure</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loadOrder(ord.id);
                    setCurrentStep(3);
                    setActiveModule('FRONT_DESK');
                  }}
                  className="h-7 px-2 rounded-[5px] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#8F702E] border border-[#D6B66B] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  title="Open in Billing stage (Step 03)"
                >
                  <span>Bill</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuickDrawerOrder(ord);
                    setCollectAmt(ord.billing?.balanceAmount > 0 ? String(ord.billing.balanceAmount) : '');
                    setCollectError(null);
                  }}
                  className="h-7 px-2 rounded-[5px] bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  title="Collect payment"
                >
                  <IndianRupee className="w-3 h-3" />
                  <span>Pay</span>
                </button>
                {savedOrders.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteOrder(ord.id)}
                    className="w-7 h-7 rounded-[5px] border border-red-300 text-red-600 hover:bg-red-50 inline-flex items-center justify-center cursor-pointer"
                    title="Delete order"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ),
          },
        ];

        return (
          <ErpDataTable
            data={displayOrders}
            columns={columns}
            rowKey={(o) => o.id}
            pageSize={25}
            emptyMessage="No orders found matching your search or filter."
            rowClassName={(ord) => (ord.id === currentOrder.id ? 'bg-[#F0FDFA]' : '')}
          />
        );
      })()}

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
          <div className="bg-white w-full max-w-lg h-full overflow-y-auto shadow-2xl border-l border-[#EFE8D8] p-6 space-y-5 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-start justify-between border-b border-[#EFE8D8] pb-4">
                <div>
                  <span className="text-xs font-bold uppercase text-[#4A3E2D]">Order Quick Action Drawer</span>
                  <div className="flex items-center gap-2 flex-wrap mt-0.5">
                    <h2 className="text-xl font-black text-[#111111]">
                      #{quickDrawerOrder.customer.billNumber || quickDrawerOrder.id}
                    </h2>
                    <OrderTypeBadge type={quickDrawerOrder.cuttingOrderType} showUnclassified size="sm" />
                  </div>
                  <p className="text-xs text-[#4A3E2D] mt-0.5">
                    {quickDrawerOrder.customer.customerName} ({quickDrawerOrder.customer.primaryPhone}) · Branch {(quickDrawerOrder as any).branchId || 'BR-001'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickDrawerOrder(null)}
                  className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] hover:bg-[#FFFDF7] text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>

              {/* 1. Order Overview */}
              <div className="bg-[#FFFDF7] rounded-[10px] border border-[#EFE8D8] p-4 space-y-2 text-xs">
                <div className="font-bold uppercase text-[#4A3E2D]">1. Order Overview</div>
                <div className="grid grid-cols-2 gap-2">
                  <div><span className="text-[#4A3E2D]">Due Date:</span> <strong>{formatDateDDMMYYYY(quickDrawerOrder.billing?.dueDate)}</strong></div>
                  <div><span className="text-[#4A3E2D]">Priority:</span> <strong>{workflowMap[quickDrawerOrder.id]?.priorityInfo?.label || quickDrawerOrder.billing?.priority}</strong></div>
                  <div><span className="text-[#4A3E2D]">Stage:</span> <strong>{workflowMap[quickDrawerOrder.id]?.currentStageName || quickDrawerOrder.status}</strong></div>
                  <div><span className="text-[#4A3E2D]">Items:</span> <strong>{(quickDrawerOrder.garmentSpecs || []).map((g) => g.garmentType).join(', ') || 'Bespoke Garment'}</strong></div>
                </div>
              </div>

              {/* 2. Production & Tailor Assignment */}
              <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase text-[#4A3E2D]">2. Production &amp; Tailor</span>
                  <button
                    type="button"
                    onClick={() => {
                      const oid = quickDrawerOrder.id;
                      setQuickDrawerOrder(null);
                      setTimelineOrderId(oid);
                    }}
                    className="text-xs font-bold text-[#111111] underline cursor-pointer"
                  >
                    View Stage History
                  </button>
                </div>
                <p className="text-[#111111]">
                  Assigned Tailor: <strong>{(quickDrawerOrder as any).stitchingDetails?.tailorName || 'Pending Assignment'}</strong> ·
                  Completed Stages: <strong>{workflowMap[quickDrawerOrder.id]?.completedCount ?? 0}/15</strong>
                </p>
              </div>

              {/* 3. QC & Delivery Status */}
              <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 space-y-2 text-xs">
                <div className="font-bold uppercase text-[#4A3E2D]">3. QC &amp; Delivery Confirmation</div>
                <p className="text-[#111111]">
                  QC State: <strong>{workflowMap[quickDrawerOrder.id]?.reworkActive ? 'Rework Required' : quickDrawerOrder.qcDetails?.status || 'Pending'}</strong> ·
                  Delivery: <strong>{quickDrawerOrder.dispatchDetails?.deliveredAt ? `Delivered (${formatDateDDMMYYYY(quickDrawerOrder.dispatchDetails.deliveredAt)})` : quickDrawerOrder.dispatchDetails?.dispatchedAt ? `Dispatched (${formatDateDDMMYYYY(quickDrawerOrder.dispatchDetails.dispatchedAt)})` : quickDrawerOrder.status}</strong>
                </p>
              </div>

              {/* 4. Payments & Transactional Collection */}
              <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 space-y-3 text-xs">
                <div className="font-bold uppercase text-[#4A3E2D]">4. Payments &amp; Balance Collection</div>
                <div className="grid grid-cols-3 gap-2 text-center bg-[#FFFDF7] p-3 rounded-[10px] border border-[#EFE8D8]">
                  <div><span className="text-[#4A3E2D] block">Total</span><strong className="text-sm text-[#111111]">₹{(quickDrawerOrder.billing?.grandTotal || 0).toLocaleString('en-IN')}</strong></div>
                  <div><span className="text-[#4A3E2D] block">Received</span><strong className="text-sm text-emerald-700">₹{(quickDrawerOrder.billing?.amountPaid ?? quickDrawerOrder.billing?.advanceAmount ?? 0).toLocaleString('en-IN')}</strong></div>
                  <div><span className="text-[#4A3E2D] block">Balance Due</span><strong className="text-sm text-amber-700">₹{(quickDrawerOrder.billing?.balanceAmount || 0).toLocaleString('en-IN')}</strong></div>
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
                        className="h-[40px] px-3 rounded-[8px] border border-[#EFE8D8] text-sm font-bold"
                      />
                      <select
                        value={collectMethod}
                        onChange={(e) => setCollectMethod(e.target.value as any)}
                        className="h-[40px] px-2.5 rounded-[8px] border border-[#EFE8D8] text-xs font-bold bg-white"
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
                      className="w-full h-[40px] px-3 rounded-[8px] border border-[#EFE8D8] text-xs"
                    />
                    <button
                      type="submit"
                      disabled={collectingPay}
                      className="w-full min-h-[42px] rounded-[8px] bg-[#111111] hover:bg-[#1A1710] text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      {collectingPay ? 'Recording Transaction...' : 'Record Additional Payment'}
                    </button>
                  </form>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-[#EFE8D8] flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const o = quickDrawerOrder;
                  setQuickDrawerOrder(null);
                  void handleInspectOrder(o);
                }}
                className="flex-1 min-h-[40px] rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#EFE8D8] text-xs font-bold text-[#111111] cursor-pointer"
              >
                Full Order Details
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
