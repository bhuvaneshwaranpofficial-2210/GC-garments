import React, { useState, useMemo, useEffect } from 'react';
import { useOrder } from '../../context/OrderContext';
import { Order, CuttingStatus } from '../../types/order';
import { CuttingOrderDetailPage } from './CuttingOrderDetailPage';
import { CuttingWorksheetPrint } from './CuttingWorksheetPrint';
import { ProductionJobsPanel } from '../../components/ProductionJobsPanel';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import {
  Scissors,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Printer,
  ChevronRight,
  Calendar,
  Layers,
  Phone,
  ArrowUpDown,
  RefreshCw,
  Bell,
  Check,
  TrendingUp,
  Trash2,
} from 'lucide-react';

type FilterTab =
  | 'ALL'
  | 'TODAY_ORDERS'
  | 'PREVIOUS_PENDING'
  | 'UNNOTED'
  | 'NOTED'
  | 'COMPLETED_NEXT_STAGE'
  | 'TOTAL_PENDING'
  | 'IMMEDIATE_ATTENTION'
  | 'NEW'
  | 'READY_FOR_CUTTING'
  | 'IN_CUTTING'
  | 'CUTTING_COMPLETED'
  | 'ON_HOLD';

type DateRangeFilter = 'ALL_DATES' | 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM';
type SortField = 'dueDate' | 'priority' | 'orderDate';

export const CuttingDashboard: React.FC = () => {
  const {
    savedOrders,
    checkDbHealth,
    refreshOrders,
    fetchOrderById,
    isSyncing,
    markOrderCuttingNoted,
    deleteOrder,
  } = useOrder();

  useEffect(() => {
    refreshOrders(true);
  }, [refreshOrders]);

  const handleOpenOrderDetail = (ord: Order) => {
    setSelectedOrder(ord);
    fetchOrderById(ord.id).then((fresh) => {
      if (fresh) {
        setSelectedOrder((prev) => (prev && prev.id === fresh.id ? fresh : prev));
      }
    });
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('UNNOTED');
  const [dateRangeFilter, setDateRangeFilter] = useState<DateRangeFilter>('ALL_DATES');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [sortField, setSortField] = useState<SortField>('dueDate');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [deleteConfirmOrder, setDeleteConfirmOrder] = useState<Order | null>(null);

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  }, []);

  const weekStartStr = useMemo(() => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    return monday.toISOString().split('T')[0];
  }, []);

  const monthStartStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  }, []);

  const getOrderDateStr = (order: Order): string => {
    if (order.billing?.orderDate && /^\d{4}-\d{2}-\d{2}/.test(order.billing.orderDate)) {
      return order.billing.orderDate.slice(0, 10);
    }
    if (order.customer?.date && /^\d{4}-\d{2}-\d{2}/.test(order.customer.date)) {
      return order.customer.date.slice(0, 10);
    }
    if (order.createdAt && /^\d{4}-\d{2}-\d{2}/.test(order.createdAt)) {
      return order.createdAt.slice(0, 10);
    }
    return todayStr;
  };

  // Compute cutting status safely for each order
  const getOrderCuttingStatus = (order: Order): CuttingStatus => {
    if (order.cuttingDetails?.status) {
      return order.cuttingDetails.status;
    }
    const valid: CuttingStatus[] = ['NEW', 'READY_FOR_CUTTING', 'IN_CUTTING', 'CUTTING_COMPLETED', 'ON_HOLD'];
    if (valid.includes(order.status as CuttingStatus)) {
      return order.status as CuttingStatus;
    }
    if (
      ['IN_STITCHING', 'READY_FOR_QC', 'IN_QC', 'READY_FOR_DISPATCH', 'READY_FOR_TRIAL', 'COMPLETED', 'DELIVERED'].includes(
        order.status
      )
    ) {
      return 'CUTTING_COMPLETED';
    }
    return 'NEW';
  };

  // Helper: has the order completed cutting and moved to next stage?
  const isCompletedNextStage = (order: Order): boolean => {
    const cutStatus = getOrderCuttingStatus(order);
    if (cutStatus === 'CUTTING_COMPLETED') return true;
    return [
      'CUTTING_COMPLETED',
      'IN_STITCHING',
      'READY_FOR_QC',
      'IN_QC',
      'READY_FOR_DISPATCH',
      'READY_FOR_TRIAL',
      'COMPLETED',
      'DELIVERED',
    ].includes(order.status);
  };

  // Helper: is the order noted in cutting workflow?
  const isOrderNoted = (order: Order): boolean => {
    if (order.cuttingDetails?.isNoted) return true;
    const cutStatus = getOrderCuttingStatus(order);
    if (cutStatus !== 'NEW') return true;
    if (order.conversionRecords && Object.keys(order.conversionRecords).length > 0) return true;
    return false;
  };

  // Helper: does the order need immediate attention? (Express/Urgent, On Hold, or Due Today/Overdue while pending)
  const needsImmediateAttention = (order: Order): boolean => {
    if (isCompletedNextStage(order)) return false;
    const cutStatus = getOrderCuttingStatus(order);
    if (cutStatus === 'ON_HOLD') return true;
    if (order.billing?.priority === 'Express' || order.billing?.priority === 'Urgent') return true;
    if (order.billing?.dueDate && order.billing.dueDate <= todayStr) return true;
    return false;
  };

  // Filter orders by selected date range
  const dateFilteredOrders = useMemo(() => {
    return savedOrders.filter((order) => {
      const ordDate = getOrderDateStr(order);
      if (dateRangeFilter === 'ALL_DATES') return true;
      if (dateRangeFilter === 'TODAY') return ordDate === todayStr;
      if (dateRangeFilter === 'YESTERDAY') return ordDate === yesterdayStr;
      if (dateRangeFilter === 'THIS_WEEK') return ordDate >= weekStartStr && ordDate <= todayStr;
      if (dateRangeFilter === 'THIS_MONTH') return ordDate >= monthStartStr && ordDate <= todayStr;
      if (dateRangeFilter === 'CUSTOM') {
        if (customStartDate && ordDate < customStartDate) return false;
        if (customEndDate && ordDate > customEndDate) return false;
        return true;
      }
      return true;
    });
  }, [savedOrders, dateRangeFilter, customStartDate, customEndDate, todayStr, yesterdayStr, weekStartStr, monthStartStr]);

  // Live Dashboard Metrics from actual database records
  const dashboardMetrics = useMemo(() => {
    let todaysOrdersCount = 0;
    let previousPendingCount = 0;
    let unnotedCount = 0;
    let notedCount = 0;
    let completedNextStageCount = 0;
    let totalPendingCount = 0;
    let immediateAttentionCount = 0;

    savedOrders.forEach((order) => {
      const ordDate = getOrderDateStr(order);
      const completed = isCompletedNextStage(order);
      const noted = isOrderNoted(order);

      if (ordDate === todayStr) {
        todaysOrdersCount++;
      }
      if (ordDate < todayStr && !completed) {
        previousPendingCount++;
      }
      if (!completed) {
        totalPendingCount++;
        if (!noted) {
          unnotedCount++;
        } else {
          notedCount++;
        }
      } else {
        completedNextStageCount++;
        notedCount++;
      }
      if (needsImmediateAttention(order)) {
        immediateAttentionCount++;
      }
    });

    return {
      todaysOrdersCount,
      previousPendingCount,
      unnotedCount,
      notedCount,
      completedNextStageCount,
      totalPendingCount,
      immediateAttentionCount,
    };
  }, [savedOrders, todayStr]);

  // Filter and sort orders
  const filteredOrders = useMemo(() => {
    return dateFilteredOrders
      .filter((order) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchId = order.id.toLowerCase().includes(q);
          const matchSerial = order.serialNumber.toLowerCase().includes(q);
          const matchName = order.customer.customerName.toLowerCase().includes(q);
          const matchPhone = order.customer.primaryPhone.toLowerCase().includes(q);
          const matchCustId = (order.customer.customerId || '').toLowerCase().includes(q);
          if (!matchId && !matchSerial && !matchName && !matchPhone && !matchCustId) {
            return false;
          }
        }

        const status = getOrderCuttingStatus(order);
        const ordDate = getOrderDateStr(order);
        const completed = isCompletedNextStage(order);
        const noted = isOrderNoted(order);

        if (activeFilter === 'ALL') return true;
        if (activeFilter === 'TODAY_ORDERS') return ordDate === todayStr;
        if (activeFilter === 'PREVIOUS_PENDING') return ordDate < todayStr && !completed;
        if (activeFilter === 'UNNOTED') return !completed && !noted;
        if (activeFilter === 'NOTED') return noted;
        if (activeFilter === 'COMPLETED_NEXT_STAGE') return completed;
        if (activeFilter === 'TOTAL_PENDING') return !completed;
        if (activeFilter === 'IMMEDIATE_ATTENTION') return needsImmediateAttention(order);
        if (activeFilter === 'NEW') return status === 'NEW';
        if (activeFilter === 'READY_FOR_CUTTING') return status === 'READY_FOR_CUTTING';
        if (activeFilter === 'IN_CUTTING') return status === 'IN_CUTTING';
        if (activeFilter === 'CUTTING_COMPLETED') return status === 'CUTTING_COMPLETED';
        if (activeFilter === 'ON_HOLD') return status === 'ON_HOLD';
        return true;
      })
      .sort((a, b) => {
        let diff = 0;
        if (sortField === 'dueDate') {
          const dateA = a.billing.dueDate || '9999-99-99';
          const dateB = b.billing.dueDate || '9999-99-99';
          diff = dateA.localeCompare(dateB);
        } else if (sortField === 'orderDate') {
          const dateA = getOrderDateStr(a);
          const dateB = getOrderDateStr(b);
          diff = dateB.localeCompare(dateA);
        } else if (sortField === 'priority') {
          const priorityWeight: Record<string, number> = { Express: 3, Urgent: 2, Normal: 1 };
          const pA = priorityWeight[a.billing.priority] || 1;
          const pB = priorityWeight[b.billing.priority] || 1;
          diff = pB - pA;
        }

        return sortDirection === 'asc' ? diff : -diff;
      });
  }, [dateFilteredOrders, searchQuery, activeFilter, sortField, sortDirection, todayStr]);

  const handleSortChange = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const getMaterialStatusBadge = (order: Order) => {
    const check = order.cuttingDetails?.materialsCheck;
    if (!check) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-[#302936] text-xs font-bold">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#77717D]" />
          <span>Received</span>
        </span>
      );
    }
    const hasPending = Object.values(check).some((v) => v === 'Pending');
    if (hasPending) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-xs font-black animate-pulse">
          <AlertTriangle className="w-3.5 h-3.5 text-[#70416F]" />
          <span>Pending Material</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800 text-xs font-bold">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        <span>All Received</span>
      </span>
    );
  };

  const getGarmentSummaryText = (order: Order): string => {
    const nonZero = (order.garmentQuantities || []).filter((g) => g.quantity > 0);
    if (nonZero.length > 0) {
      return nonZero.map((g) => `${g.label} (${g.quantity})`).join(', ');
    }
    if (order.garmentSpecs && order.garmentSpecs.length > 0) {
      const counts: Record<string, number> = {};
      order.garmentSpecs.forEach((g) => {
        counts[g.category] = (counts[g.category] || 0) + 1;
      });
      return Object.entries(counts)
        .map(([cat, cnt]) => `${cat} (${cnt})`)
        .join(', ');
    }
    return '1 Item';
  };

  const getTotalPieces = (order: Order): number => {
    const qSum = (order.garmentQuantities || []).reduce((sum, g) => sum + (Number(g.quantity) || 0), 0);
    if (qSum > 0) return qSum;
    if (order.garmentSpecs && order.garmentSpecs.length > 0) {
      return order.garmentSpecs.length;
    }
    return 1;
  };

  const activeSelectedOrder = useMemo(() => {
    if (!selectedOrder) return null;
    return savedOrders.find((o) => o.id === selectedOrder.id) || selectedOrder;
  }, [selectedOrder, savedOrders]);

  if (activeSelectedOrder) {
    return (
      <CuttingOrderDetailPage
        order={activeSelectedOrder}
        onBack={() => setSelectedOrder(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F1F7] text-[#302936] pb-24 pt-2">
      {/* Top Banner & Title Area */}
      <div className="bg-[#70416F] text-white border-b border-[#40233F] shadow-md py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-white text-[#70416F] flex items-center justify-center font-black shadow-lg">
              <Scissors className="w-7 h-7 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                  Cutting / Admin Panel
                </h1>
                <span className="bg-[#A78BAF] text-[#302936] text-xs font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  Unified Workspace
                </span>
              </div>
              <p className="text-sm text-[#E8DDEC] font-semibold mt-0.5">
                Order Monitoring, Unnoted Queue, Manual Conversion Entry &amp; All 3 Cutting Printouts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                checkDbHealth();
                refreshOrders(false);
              }}
              disabled={isSyncing}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-bold flex items-center gap-2 transition-all cursor-pointer border border-white/15 disabled:opacity-60"
              title="Refresh queue from MongoDB Atlas"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Refresh Records'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        {/* DATE RANGE FILTER BAR (Today, Yesterday, This Week, This Month, Custom Date Range) */}
        <div className="bg-white rounded-2xl border border-[#E8DFEA] p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-black text-[#70416F] uppercase tracking-wider flex items-center gap-1.5 mr-1">
              <Calendar className="w-4 h-4" />
              <span>Date Filter:</span>
            </span>
            {(
              [
                { id: 'ALL_DATES', label: 'All Dates' },
                { id: 'TODAY', label: 'Today' },
                { id: 'YESTERDAY', label: 'Yesterday' },
                { id: 'THIS_WEEK', label: 'This Week' },
                { id: 'THIS_MONTH', label: 'This Month' },
                { id: 'CUSTOM', label: 'Custom Range' },
              ] as { id: DateRangeFilter; label: string }[]
            ).map((dTab) => (
              <button
                key={dTab.id}
                type="button"
                onClick={() => setDateRangeFilter(dTab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  dateRangeFilter === dTab.id
                    ? 'bg-[#70416F] text-white shadow-xs'
                    : 'bg-[#F5F1F7] hover:bg-[#E8DFEA]/50 text-[#302936] border border-[#E8DFEA]'
                }`}
              >
                {dTab.label}
              </button>
            ))}
          </div>

          {dateRangeFilter === 'CUSTOM' && (
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#E8DFEA] bg-[#F5F1F7] text-xs font-bold text-[#302936]"
                aria-label="Custom Start Date"
              />
              <span className="text-xs font-bold text-[#77717D]">to</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#E8DFEA] bg-[#F5F1F7] text-xs font-bold text-[#302936]"
                aria-label="Custom End Date"
              />
            </div>
          )}
        </div>

        {/* SECTION 1: FIVE REQUIRED ORDER OVERVIEW CARDS (From Live Database Records) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {/* 1. Today's Orders */}
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'TODAY_ORDERS' ? 'ALL' : 'TODAY_ORDERS')}
            className={`p-4 rounded-2xl border text-left transition-all shadow-xs cursor-pointer ${
              activeFilter === 'TODAY_ORDERS'
                ? 'bg-[#70416F] text-white border-[#40233F] ring-2 ring-[#70416F]/30'
                : 'bg-white border-[#E8DFEA] hover:border-[#70416F]'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-black uppercase tracking-wider ${
                  activeFilter === 'TODAY_ORDERS' ? 'text-[#E8DDEC]' : 'text-[#77717D]'
                }`}
              >
                1. Today&apos;s Orders
              </span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                  activeFilter === 'TODAY_ORDERS' ? 'bg-white/15 text-white' : 'bg-[#70416F]/10 text-[#70416F]'
                }`}
              >
                <Calendar className="w-4 h-4" />
              </div>
            </div>
            <div
              className={`text-3xl font-black ${
                activeFilter === 'TODAY_ORDERS' ? 'text-white' : 'text-[#70416F]'
              }`}
            >
              {dashboardMetrics.todaysOrdersCount}
            </div>
            <div
              className={`text-[11px] font-semibold mt-1 ${
                activeFilter === 'TODAY_ORDERS' ? 'text-[#E8DDEC]' : 'text-[#77717D]'
              }`}
            >
              Orders received today
            </div>
          </button>

          {/* 2. Previous Pending Orders */}
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'PREVIOUS_PENDING' ? 'ALL' : 'PREVIOUS_PENDING')}
            className={`p-4 rounded-2xl border text-left transition-all shadow-xs cursor-pointer ${
              activeFilter === 'PREVIOUS_PENDING'
                ? 'bg-[#70416F] text-white border-[#40233F] ring-2 ring-[#70416F]/30'
                : 'bg-white border-[#E8DFEA] hover:border-[#A78BAF]'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-black uppercase tracking-wider ${
                  activeFilter === 'PREVIOUS_PENDING' ? 'text-[#E8DDEC]' : 'text-[#77717D]'
                }`}
              >
                2. Previous Pending
              </span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                  activeFilter === 'PREVIOUS_PENDING' ? 'bg-white/15 text-white' : 'bg-amber-100 text-amber-800'
                }`}
              >
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div
              className={`text-3xl font-black ${
                activeFilter === 'PREVIOUS_PENDING' ? 'text-white' : 'text-amber-700'
              }`}
            >
              {dashboardMetrics.previousPendingCount}
            </div>
            <div
              className={`text-[11px] font-semibold mt-1 ${
                activeFilter === 'PREVIOUS_PENDING' ? 'text-[#E8DDEC]' : 'text-[#77717D]'
              }`}
            >
              Earlier orders still pending
            </div>
          </button>

          {/* 3. Unnoted Orders */}
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'UNNOTED' ? 'ALL' : 'UNNOTED')}
            className={`p-4 rounded-2xl border text-left transition-all shadow-xs cursor-pointer ${
              activeFilter === 'UNNOTED'
                ? 'bg-[#70416F] text-white border-[#40233F] ring-2 ring-[#70416F]/30'
                : 'bg-white border-[#E8DFEA] hover:border-red-400'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-black uppercase tracking-wider ${
                  activeFilter === 'UNNOTED' ? 'text-[#E8DDEC]' : 'text-[#77717D]'
                }`}
              >
                3. Unnoted Orders
              </span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                  activeFilter === 'UNNOTED' ? 'bg-white/15 text-white' : 'bg-red-100 text-red-700'
                }`}
              >
                <Bell className="w-4 h-4" />
              </div>
            </div>
            <div
              className={`text-3xl font-black ${
                activeFilter === 'UNNOTED' ? 'text-white' : 'text-red-700'
              }`}
            >
              {dashboardMetrics.unnotedCount}
            </div>
            <div
              className={`text-[11px] font-semibold mt-1 ${
                activeFilter === 'UNNOTED' ? 'text-[#E8DDEC]' : 'text-[#77717D]'
              }`}
            >
              Not yet noted in cutting
            </div>
          </button>

          {/* 4. Completed Next-Stage Orders */}
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'COMPLETED_NEXT_STAGE' ? 'ALL' : 'COMPLETED_NEXT_STAGE')}
            className={`p-4 rounded-2xl border text-left transition-all shadow-xs cursor-pointer ${
              activeFilter === 'COMPLETED_NEXT_STAGE'
                ? 'bg-[#16834A] text-white border-[#126C3C] ring-2 ring-[#16834A]/30'
                : 'bg-white border-[#E8DFEA] hover:border-emerald-400'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-black uppercase tracking-wider ${
                  activeFilter === 'COMPLETED_NEXT_STAGE' ? 'text-emerald-100' : 'text-[#77717D]'
                }`}
              >
                4. Completed Next-Stage
              </span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                  activeFilter === 'COMPLETED_NEXT_STAGE' ? 'bg-white/15 text-white' : 'bg-emerald-100 text-[#16834A]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div
              className={`text-3xl font-black ${
                activeFilter === 'COMPLETED_NEXT_STAGE' ? 'text-white' : 'text-[#16834A]'
              }`}
            >
              {dashboardMetrics.completedNextStageCount}
            </div>
            <div
              className={`text-[11px] font-semibold mt-1 ${
                activeFilter === 'COMPLETED_NEXT_STAGE' ? 'text-emerald-100' : 'text-[#77717D]'
              }`}
            >
              Moved to next production stage
            </div>
          </button>

          {/* 5. Total Pending Orders */}
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'TOTAL_PENDING' ? 'ALL' : 'TOTAL_PENDING')}
            className={`p-4 rounded-2xl border text-left transition-all shadow-xs cursor-pointer ${
              activeFilter === 'TOTAL_PENDING'
                ? 'bg-[#70416F] text-white border-[#40233F] ring-2 ring-[#70416F]/30'
                : 'bg-white border-[#E8DFEA] hover:border-[#70416F]'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-black uppercase tracking-wider ${
                  activeFilter === 'TOTAL_PENDING' ? 'text-[#E8DDEC]' : 'text-[#77717D]'
                }`}
              >
                5. Total Pending
              </span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                  activeFilter === 'TOTAL_PENDING' ? 'bg-white/15 text-white' : 'bg-[#F5F1F7] text-[#70416F]'
                }`}
              >
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div
              className={`text-3xl font-black ${
                activeFilter === 'TOTAL_PENDING' ? 'text-white' : 'text-[#302936]'
              }`}
            >
              {dashboardMetrics.totalPendingCount}
            </div>
            <div
              className={`text-[11px] font-semibold mt-1 ${
                activeFilter === 'TOTAL_PENDING' ? 'text-[#E8DDEC]' : 'text-[#77717D]'
              }`}
            >
              All orders awaiting processing
            </div>
          </button>
        </div>

        {/* WORKFLOW MONITORING STRIP */}
        <div className="bg-white rounded-2xl border border-[#E8DFEA] p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#70416F]" />
            <span className="text-xs font-black text-[#70416F] uppercase tracking-wider">
              Workflow Monitoring:
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveFilter('TODAY_ORDERS')}
              className="px-3 py-1.5 rounded-lg bg-[#F5F1F7] border border-[#E8DFEA] text-[#302936] hover:border-[#70416F] cursor-pointer"
            >
              Arrived Today: <strong className="text-[#70416F]">{dashboardMetrics.todaysOrdersCount}</strong>
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('PREVIOUS_PENDING')}
              className="px-3 py-1.5 rounded-lg bg-[#F5F1F7] border border-[#E8DFEA] text-[#302936] hover:border-[#70416F] cursor-pointer"
            >
              Previous Pending: <strong className="text-amber-700">{dashboardMetrics.previousPendingCount}</strong>
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('NOTED')}
              className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 hover:border-emerald-500 cursor-pointer"
            >
              Noted Orders: <strong>{dashboardMetrics.notedCount}</strong>
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('UNNOTED')}
              className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-800 hover:border-red-500 cursor-pointer"
            >
              Not Yet Noted: <strong>{dashboardMetrics.unnotedCount}</strong>
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('COMPLETED_NEXT_STAGE')}
              className="px-3 py-1.5 rounded-lg bg-[#F5F1F7] border border-[#E8DFEA] text-[#16834A] hover:border-[#16834A] cursor-pointer"
            >
              Completed Stage: <strong>{dashboardMetrics.completedNextStageCount}</strong>
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('IMMEDIATE_ATTENTION')}
              className="px-3 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 hover:border-amber-600 cursor-pointer flex items-center gap-1"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
              <span>Immediate Attention: <strong>{dashboardMetrics.immediateAttentionCount}</strong></span>
            </button>
          </div>
        </div>

        <ProductionJobsPanel department="CUTTING" title="Cutting / Admin Panel — Active Garment Jobs" />

        {/* SECTION 2: SEARCH, FILTERS & SORT CONTROLS */}
        <div className="bg-white rounded-2xl border border-[#E8DFEA] p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Bill No (e.g. GG-2025-0842), Customer Name, R.NO, or Phone..."
                className="w-full pl-12 pr-4 py-3 bg-[#F5F1F7] hover:bg-white focus:bg-white border border-[#E8DFEA] focus:border-[#70416F] rounded-xl text-base font-semibold text-[#302936] focus:outline-none transition-all placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-bold text-[#77717D] hover:text-[#302936]"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Quick Sort Dropdown */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-sm font-bold text-[#77717D] hidden sm:inline">Sort:</span>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-[#E8DFEA]">
                <button
                  type="button"
                  onClick={() => handleSortChange('dueDate')}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    sortField === 'dueDate' ? 'bg-[#70416F] text-white shadow' : 'text-[#302936] hover:bg-slate-200'
                  }`}
                >
                  <span>Due Date</span>
                  {sortField === 'dueDate' && <ArrowUpDown className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => handleSortChange('priority')}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    sortField === 'priority' ? 'bg-[#70416F] text-white shadow' : 'text-[#302936] hover:bg-slate-200'
                  }`}
                >
                  <span>Priority</span>
                  {sortField === 'priority' && <ArrowUpDown className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => handleSortChange('orderDate')}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    sortField === 'orderDate' ? 'bg-[#70416F] text-white shadow' : 'text-[#302936] hover:bg-slate-200'
                  }`}
                >
                  <span>Order Date</span>
                  {sortField === 'orderDate' && <ArrowUpDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Filter Pills Bar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-2 border-t border-[#E8DFEA]">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1 flex items-center gap-1 flex-shrink-0">
              <Filter className="w-3.5 h-3.5" /> Status:
            </span>

            {[
              { id: 'UNNOTED', label: `Unnoted (${dashboardMetrics.unnotedCount})` },
              { id: 'NOTED', label: `Noted (${dashboardMetrics.notedCount})` },
              { id: 'TODAY_ORDERS', label: `Today (${dashboardMetrics.todaysOrdersCount})` },
              { id: 'PREVIOUS_PENDING', label: `Prev Pending (${dashboardMetrics.previousPendingCount})` },
              { id: 'IMMEDIATE_ATTENTION', label: `Immediate Attention (${dashboardMetrics.immediateAttentionCount})` },
              { id: 'IN_CUTTING', label: 'In Cutting' },
              { id: 'COMPLETED_NEXT_STAGE', label: 'Completed Next-Stage' },
              { id: 'ON_HOLD', label: 'On Hold' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id as FilterTab)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeFilter === tab.id
                    ? 'bg-[#70416F] text-white shadow-xs'
                    : 'bg-[#F5F1F7] hover:bg-[#E8DFEA]/60 text-[#302936] border border-[#E8DFEA]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* SECTION 3: CUTTING / ADMIN WORK QUEUE TABLE */}
        <div className="bg-white rounded-2xl border border-[#E8DFEA] shadow-xs overflow-visible">
          <div className="px-5 py-4 border-b border-[#E8DFEA] flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-xl font-black text-[#70416F] tracking-tight">
                Cutting &amp; Admin Work Queue ({filteredOrders.length} Orders)
              </h2>
              <p className="text-xs text-[#77717D] font-semibold mt-0.5">
                Open any order to access Printout 1 (Customer Details), Printout 2 (Measurements), Manual Conversion Entry &amp; Printout 3 (Conversion).
              </p>
            </div>

            <div className="text-xs text-slate-400 font-bold hidden sm:block">
              Sorted by: <span className="uppercase text-[#302936]">{sortField} ({sortDirection})</span>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="text-center py-16 px-4 space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-[#F5F1F7] text-[#70416F] mx-auto flex items-center justify-center border border-[#E8DFEA]">
                <Scissors className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-[#302936]">No Orders in this View</h3>
              <p className="text-sm text-[#77717D] max-w-md mx-auto">
                No orders found matching your search query, date filter, or status filter tab.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setActiveFilter('ALL');
                  setDateRangeFilter('ALL_DATES');
                }}
                className="mt-2 px-4 py-2 bg-[#70416F] text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto w-full">
                <table className="min-w-[960px] w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#F5F1F7] border-b border-[#E8DFEA] text-xs font-black text-[#77717D] uppercase tracking-wider">
                      <th className="py-3 px-2 pl-4 whitespace-nowrap">Order &amp; R.NO</th>
                      <th className="py-3 px-2">Customer</th>
                      <th className="py-3 px-2">Garments</th>
                      <th className="py-3 px-2 whitespace-nowrap">Order / Due</th>
                      <th className="py-3 px-2">Noted Status</th>
                      <th className="py-3 px-2 whitespace-nowrap">Stage Status</th>
                      <th className="py-3 px-2 pr-4 text-right whitespace-nowrap">Cutting / Admin Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DFEA]">
                    {filteredOrders.map((order) => {
                      const cuttingStatus = getOrderCuttingStatus(order);
                      const totalItems = getTotalPieces(order);
                      const garmentSummary = getGarmentSummaryText(order);
                      const noted = isOrderNoted(order);
                      const urgent = needsImmediateAttention(order);
                      return (
                        <tr key={order.id} className="hover:bg-[#F5F1F7]/80 transition-colors group">
                          <td className="py-3 px-2 pl-4 font-mono whitespace-nowrap">
                            <span className="text-sm font-extrabold text-[#70416F] block">{order.id}</span>
                            <span className="text-xs font-bold text-[#77717D]">
                              R.NO: {order.customer.customerId || '—'}
                            </span>
                          </td>
                          <td className="py-3 px-2">
                            <div className="font-extrabold text-sm text-[#302936] group-hover:text-[#70416F] max-w-[160px] truncate">
                              {order.customer.customerName}
                            </div>
                            <div className="text-xs text-[#77717D] font-semibold flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-slate-400 flex-shrink-0" />
                              <span>{order.customer.primaryPhone}</span>
                            </div>
                          </td>
                          <td className="py-3 px-2">
                            <div
                              className="font-bold text-[#302936] text-xs max-w-[170px] truncate"
                              title={garmentSummary}
                            >
                              {garmentSummary}
                            </div>
                            <div className="text-xs text-[#77717D] mt-0.5">
                              <strong>{totalItems} pcs</strong>
                            </div>
                          </td>
                          <td className="py-3 px-2 whitespace-nowrap">
                            <div className="text-xs text-[#77717D] font-semibold">{getOrderDateStr(order)}</div>
                            <div className="text-xs font-extrabold text-red-700 flex items-center gap-1 mt-0.5">
                              <Calendar className="w-3 h-3 text-red-600 flex-shrink-0" />
                              <span>{formatDateDDMMYYYY(order.billing.dueDate)}</span>
                            </div>
                          </td>
                          <td className="py-3 px-2 whitespace-nowrap">
                            {noted ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
                                <Check className="w-3.5 h-3.5" />
                                <span>Noted</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => markOrderCuttingNoted(order.id, true)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-100 hover:bg-red-200 text-red-800 text-xs font-black cursor-pointer transition-colors"
                                title="Click to mark this order as Noted in Cutting"
                              >
                                <Bell className="w-3 h-3" />
                                <span>Unnoted · Mark Noted</span>
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-2 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black uppercase ${
                                  isCompletedNextStage(order)
                                    ? 'bg-[#16834A] text-white'
                                    : cuttingStatus === 'IN_CUTTING'
                                    ? 'bg-[#70416F] text-white'
                                    : cuttingStatus === 'ON_HOLD'
                                    ? 'bg-red-600 text-white'
                                    : 'bg-[#F5F1F7] border border-[#E8DFEA] text-[#302936]'
                                }`}
                              >
                                <span>{order.status.replace(/_/g, ' ')}</span>
                              </span>
                              {urgent && (
                                <span
                                  className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black uppercase"
                                  title="Requires immediate attention"
                                >
                                  Attention
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-2 pr-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {cuttingStatus === 'NEW' && order.status === 'NEW' && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmOrder(order)}
                                  className="h-9 px-2.5 rounded-xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 text-xs font-bold inline-flex items-center gap-1 transition-all cursor-pointer"
                                  title="Delete order (only available before going into process)"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleOpenOrderDetail(order)}
                                className="h-9 px-3.5 rounded-xl bg-[#70416F] hover:bg-[#40233F] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap"
                              >
                                <span>Open Order &amp; Printouts</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Responsive Cards */}
              <div className="md:hidden divide-y divide-[#E8DFEA]">
                {filteredOrders.map((order) => {
                  const cuttingStatus = getOrderCuttingStatus(order);
                  const totalItems = getTotalPieces(order);
                  const garmentSummary = getGarmentSummaryText(order);
                  const noted = isOrderNoted(order);

                  return (
                    <div key={order.id} className="p-4 space-y-3 bg-white">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="text-xs font-mono font-bold text-slate-400">
                            R.NO: {order.customer.customerId}
                          </span>
                          <h3 className="text-lg font-black text-[#70416F]">{order.id}</h3>
                          <div className="text-base font-extrabold text-[#302936] mt-0.5">
                            {order.customer.customerName}
                          </div>
                          <div className="text-xs text-[#77717D] font-semibold flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{order.customer.primaryPhone}</span>
                          </div>
                        </div>

                        <div className="text-right space-y-1">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-black uppercase ${
                              noted ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {noted ? 'Noted' : 'Unnoted'}
                          </span>
                          <div className="text-xs font-extrabold text-red-600">
                            Due: {formatDateDDMMYYYY(order.billing.dueDate)}
                          </div>
                        </div>
                      </div>

                      <div className="bg-[#F5F1F7] p-2.5 rounded-xl border border-[#E8DFEA] text-xs space-y-1">
                        <div className="font-bold text-[#302936] truncate">
                          Garments: {garmentSummary} ({totalItems} pcs)
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t border-[#E8DFEA]">
                          <div>{getMaterialStatusBadge(order)}</div>
                          <span className="text-[11px] font-black uppercase px-2 py-0.5 rounded-full bg-white border border-[#E8DFEA] text-[#70416F]">
                            {cuttingStatus.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {!noted && (
                          <button
                            type="button"
                            onClick={() => markOrderCuttingNoted(order.id, true)}
                            className="flex-1 min-h-[40px] rounded-xl bg-red-100 text-red-900 font-bold text-xs flex items-center justify-center gap-1"
                          >
                            <Bell className="w-3.5 h-3.5" />
                            <span>Mark Noted</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenOrderDetail(order)}
                          className="flex-2 min-h-[40px] rounded-xl bg-[#70416F] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow"
                        >
                          <Scissors className="w-4 h-4" />
                          <span>Open Order &amp; Printouts</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {printOrder && (
        <CuttingWorksheetPrint
          order={printOrder}
          onClose={() => setPrintOrder(null)}
        />
      )}

      {/* Centered Delete Order Confirmation Modal */}
      {deleteConfirmOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#E8DFEA] space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-[#302936]">Delete Order #{deleteConfirmOrder.id}?</h3>
                <p className="text-xs text-[#77717D] font-semibold">
                  Customer: <strong className="text-[#302936]">{deleteConfirmOrder.customer.customerName}</strong> ({deleteConfirmOrder.customer.customerId})
                </p>
              </div>
            </div>

            <p className="text-sm text-[#77717D] bg-[#F5F1F7] p-3 rounded-xl border border-[#E8DFEA]">
              This will permanently remove order <strong>#{deleteConfirmOrder.id}</strong>. The customer&apos;s profile and measurements will be preserved.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmOrder(null)}
                className="h-10 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#302936] text-sm font-bold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteOrder(deleteConfirmOrder.id);
                  setDeleteConfirmOrder(null);
                }}
                className="h-10 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-black shadow-xs cursor-pointer transition-colors inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
