import React, { useState, useMemo, useEffect } from 'react';
import { useOrder } from '../../context/OrderContext';
import { Order, CuttingStatus } from '../../types/order';
import { shopApi, type ShopOrderDTO } from '../../services/shopApi';
import { CuttingOrderDetailPage } from './CuttingOrderDetailPage';
import { CuttingWorksheetPrint } from './CuttingWorksheetPrint';
import { OrderTypeBadge } from '../../components/OrderTypeBadge';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { computeSlaAging } from '../../utils/pipelineStage';
import {
  isCuttingArchived,
  sortWorkQueueFCFS,
  getPriorityBadgeMeta,
} from '../../utils/workQueueEngine';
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
type SortField = 'fcfs' | 'dueDate' | 'priority' | 'orderDate';

interface CuttingDashboardProps {
  orderScope?: 'SHOP' | 'ONLINE' | 'ALL';
}

function mapShopOrderToErpOrder(so: ShopOrderDTO): Order {
  const items = Array.isArray(so.itemsJson) ? so.itemsJson : [];
  const photos = Array.isArray(so.photosJson) ? so.photosJson : [];
  const measObj =
    so.measurementsJson && typeof so.measurementsJson === 'object' && Object.keys(so.measurementsJson).length > 0
      ? so.measurementsJson
      : so.customer?.measurements?.measurementsJson || {};

  const garmentQuantities = items
    .filter((i) => (Number(i.quantity) || 0) > 0)
    .map((i, idx) => ({
      id: `sq-${idx}`,
      category: i.label,
      label: i.label,
      quantity: Number(i.quantity) || 0,
    }));

  const garmentSpecs = items
    .filter((i) => (Number(i.quantity) || 0) > 0)
    .flatMap((i, idx) =>
      Array.from({ length: Math.max(1, Number(i.quantity) || 1) }).map((__, pIdx) => ({
        id: `${so.id}-spec-${idx}-${pIdx}`,
        category: i.label,
        title: `${i.label} 0${pIdx + 1}`,
        garmentType: i.label,
        lining: '',
        sleeveType: '',
        neckType: '',
        frontNeckDesign: '',
        backNeckDesign: '',
        neckDepthNotes: '',
        customerInstructions: so.notes || '',
        tailorInstructions: '',
        status: 'Pending' as const,
      }))
    );

  return {
    id: so.id,
    serialNumber: so.billNumber,
    branchId: 'BR-001',
    status: (so.status as any) || 'NEW',
    cuttingOrderType: so.section === 'CHUDIDAR' ? 'KURTHI' : 'BLOUSE',
    customer: {
      customerId: so.shopCustomerId,
      oldRNo: so.customer?.oldRNo || '',
      billNumber: so.billNumber,
      date: String(so.createdAt || '').slice(0, 10),
      customerName: so.customer?.customerName || 'Shop Customer',
      nickname: so.customer?.identification || '',
      customerIntakeType: so.customerIntakeType,
      orderSource: 'SHOP_COUNTER',
      relationshipType: (so.customer?.relationshipType as any) || 'D/O',
      fatherName: so.customer?.relationName || '',
      husbandName: '',
      primaryPhone: so.customer?.primaryPhone || '',
      secondaryPhone: so.customer?.secondaryPhone || '',
      doorNo: so.customer?.doorNo || '',
      street: so.customer?.street || '',
      areaLocation: so.customer?.areaLocation || '',
      city: so.customer?.city || '',
      state: so.customer?.district || '',
      pinCode: so.customer?.pinCode || '',
      fullAddress: so.customer?.fullAddress || '',
    } as any,
    garmentQuantities,
    garmentSpecs: garmentSpecs as any,
    measurements: {
      unit: 'in',
      notes: so.notes || '',
      customFields: Object.entries(measObj).map(([k, v]) => ({
        id: k,
        code: k,
        label: k,
        value: Number(v) || 0,
        note: String(v || ''),
      })),
    } as any,
    billing: {
      dueDate: so.dueDate || '',
      priority: so.priority === 'Urgent' ? 'Urgent' : 'Normal',
      items: [],
      subtotal: 0,
      discount: 0,
      additionalCharges: { embroidery: 0, handwork: 0, lining: 0, express: 0, other: 0 },
      grandTotal: 0,
      advanceAmount: 0,
      balanceAmount: 0,
      paymentMode: 'Cash',
      paymentStatus: 'Unpaid',
    } as any,
    cutting: {
      status: so.status === 'IN_CUTTING' ? 'In Cutting' : so.status === 'NEW' ? 'Pending' : 'Cutting Completed',
      notedInCutting: so.status !== 'NEW',
      materialsCheck: {
        customerMaterial: 'Received',
        shopMaterial: 'Not Required',
        liningMaterial: 'Received',
        twoByTwoMaterial: 'Not Required',
        otherMaterials: 'Not Required',
      },
      remarks: so.notes || '',
    } as any,
    referenceImages: photos.map((p, idx) => ({
      id: p.id || `${so.id}-ph-${idx}`,
      url: p.url,
      title: p.label || `Order Photo ${idx + 1}`,
      uploadedAt: so.createdAt,
    })) as any,
    createdAt: so.createdAt,
    updatedAt: so.updatedAt,
  } as unknown as Order;
}

export const CuttingDashboard: React.FC<CuttingDashboardProps> = ({ orderScope = 'ALL' }) => {
  const {
    savedOrders: allSavedOrders,
    checkDbHealth,
    refreshOrders,
    fetchOrderById,
    isSyncing,
    markOrderCuttingNoted,
    deleteOrder,
  } = useOrder();

  const [shopOrdersMapped, setShopOrdersMapped] = useState<Order[]>([]);

  useEffect(() => {
    if (orderScope === 'SHOP') {
      shopApi
        .listOrders()
        .then((res) => {
          if (res.ok && Array.isArray(res.orders)) {
            setShopOrdersMapped(res.orders.map(mapShopOrderToErpOrder));
          }
        })
        .catch(() => {});
    }
  }, [orderScope]);

  const savedOrders = useMemo(() => {
    if (orderScope === 'SHOP') {
      return shopOrdersMapped;
    }
    if (orderScope === 'ONLINE') {
      return allSavedOrders.filter((o) => o.customer?.orderSource !== 'SHOP_COUNTER');
    }
    return allSavedOrders;
  }, [allSavedOrders, shopOrdersMapped, orderScope]);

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
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED'>('ALL');
  const [dateRangeFilter, setDateRangeFilter] = useState<DateRangeFilter>('ALL_DATES');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [sortField, setSortField] = useState<SortField>('fcfs');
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

  // Filter and sort orders (Default: FCFS + Priority Override; Completed cutting auto-archived)
  const filteredOrders = useMemo(() => {
    const matched = dateFilteredOrders.filter((order) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchId = order.id.toLowerCase().includes(q);
        const matchSerial = order.serialNumber.toLowerCase().includes(q);
        const matchName = order.customer.customerName.toLowerCase().includes(q);
        const matchPhone = order.customer.primaryPhone.toLowerCase().includes(q);
        const matchCustId = (order.customer.customerId || '').toLowerCase().includes(q);
        const matchType = (order.cuttingOrderType || 'unclassified').toLowerCase().includes(q);
        if (!matchId && !matchSerial && !matchName && !matchPhone && !matchCustId && !matchType) {
          return false;
        }
      }

      const status = getOrderCuttingStatus(order);
      const ordDate = getOrderDateStr(order);
      const archivedInCutting = isCuttingArchived(order);
      const noted = isOrderNoted(order);

      if (typeFilter === 'BLOUSE' && order.cuttingOrderType !== 'BLOUSE') return false;
      if (typeFilter === 'KURTHI' && order.cuttingOrderType !== 'KURTHI') return false;
      if (typeFilter === 'UNCLASSIFIED' && order.cuttingOrderType) return false;

      // Cutting Archive tabs
      if (activeFilter === 'COMPLETED_NEXT_STAGE' || activeFilter === 'CUTTING_COMPLETED') {
        return archivedInCutting;
      }

      // All active cutting tabs exclude archived/completed cutting work automatically
      if (archivedInCutting) return false;

      if (activeFilter === 'ALL' || activeFilter === 'TOTAL_PENDING') return true;
      if (activeFilter === 'TODAY_ORDERS') return ordDate === todayStr;
      if (activeFilter === 'PREVIOUS_PENDING') return ordDate < todayStr;
      if (activeFilter === 'UNNOTED') return !noted;
      if (activeFilter === 'NOTED') return noted;
      if (activeFilter === 'IMMEDIATE_ATTENTION') return needsImmediateAttention(order);
      if (activeFilter === 'NEW') return status === 'NEW';
      if (activeFilter === 'READY_FOR_CUTTING') return status === 'READY_FOR_CUTTING';
      if (activeFilter === 'IN_CUTTING') return status === 'IN_CUTTING';
      if (activeFilter === 'ON_HOLD') return status === 'ON_HOLD';
      return true;
    });

    if (sortField === 'fcfs' || sortField === 'priority') {
      const sorted = sortWorkQueueFCFS(matched);
      return sortDirection === 'asc' ? sorted : [...sorted].reverse();
    }

    return [...matched].sort((a, b) => {
      let diff = 0;
      if (sortField === 'dueDate') {
        const dateA = a.billing.dueDate || '9999-99-99';
        const dateB = b.billing.dueDate || '9999-99-99';
        diff = dateA.localeCompare(dateB);
      } else if (sortField === 'orderDate') {
        const dateA = getOrderDateStr(a);
        const dateB = getOrderDateStr(b);
        diff = dateA.localeCompare(dateB);
      }
      return sortDirection === 'asc' ? diff : -diff;
    });
  }, [dateFilteredOrders, searchQuery, activeFilter, typeFilter, sortField, sortDirection, todayStr]);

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
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F5EBD0] text-[#111111] text-xs font-bold">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#4A3E2D]" />
          <span>Received</span>
        </span>
      );
    }
    const hasPending = Object.values(check).some((v) => v === 'Pending');
    if (hasPending) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-xs font-black animate-pulse">
          <AlertTriangle className="w-3.5 h-3.5 text-[#1A1710]" />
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
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 space-y-4 text-[#111111]">
      {/* Unified Header Card */}
      <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Scissors className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
                Cutting / Admin Panel
              </h1>
              <span className="bg-[#FFFDF7] border border-[#EFE8D8] text-[#111111] text-[11px] font-semibold px-2.5 py-0.5 rounded-[6px] uppercase tracking-wider">
                Unified Workspace
              </span>
            </div>
            <p className="text-sm text-[#4A3E2D] mt-0.5 truncate">
              Order Monitoring, Unnoted Queue, Manual Conversion Entry &amp; All 3 Cutting Printouts
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            checkDbHealth();
            refreshOrders(false);
          }}
          disabled={isSyncing}
          className="h-10 px-4 bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] rounded-[8px] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-2xs disabled:opacity-60 shrink-0"
          title="Refresh queue from MariaDB"
        >
          <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? 'Syncing...' : 'Refresh Records'}</span>
        </button>
      </div>

      <div className="space-y-6">
        {/* DATE RANGE FILTER BAR (Today, Yesterday, This Week, This Month, Custom Date Range) */}
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-black text-[#1A1710] uppercase tracking-wider flex items-center gap-1.5 mr-1">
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
                className={`px-3.5 py-1.5 rounded-[8px] text-xs font-bold transition-all cursor-pointer ${
                  dateRangeFilter === dTab.id
                    ? 'bg-[#1A1710] text-white shadow-xs'
                    : 'bg-[#FFFDF7] hover:bg-[#EFE8D8]/50 text-[#111111] border border-[#EFE8D8]'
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
                className="h-9 px-3 rounded-lg border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-bold text-[#111111]"
                aria-label="Custom Start Date"
              />
              <span className="text-xs font-bold text-[#4A3E2D]">to</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-bold text-[#111111]"
                aria-label="Custom End Date"
              />
            </div>
          )}
        </div>

        {/* SECTION 1: FIVE REQUIRED ORDER OVERVIEW CARDS (From Live Database Records) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* 1. Today's Orders */}
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'TODAY_ORDERS' ? 'ALL' : 'TODAY_ORDERS')}
            className={`p-4 rounded-[8px] border text-left transition-all shadow-xs cursor-pointer ${
              activeFilter === 'TODAY_ORDERS'
                ? 'bg-[#1A1710] text-white border-[#111111] ring-2 ring-[#1A1710]/30'
                : 'bg-white border-[#EFE8D8] hover:border-[#1A1710]'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-black uppercase tracking-wider ${
                  activeFilter === 'TODAY_ORDERS' ? 'text-[#E8DDEC]' : 'text-[#4A3E2D]'
                }`}
              >
                1. Today&apos;s Orders
              </span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                  activeFilter === 'TODAY_ORDERS' ? 'bg-white/15 text-white' : 'bg-[#1A1710]/10 text-[#1A1710]'
                }`}
              >
                <Calendar className="w-4 h-4" />
              </div>
            </div>
            <div
              className={`text-3xl font-black ${
                activeFilter === 'TODAY_ORDERS' ? 'text-white' : 'text-[#1A1710]'
              }`}
            >
              {dashboardMetrics.todaysOrdersCount}
            </div>
            <div
              className={`text-[11px] font-semibold mt-1 ${
                activeFilter === 'TODAY_ORDERS' ? 'text-[#E8DDEC]' : 'text-[#4A3E2D]'
              }`}
            >
              Orders received today
            </div>
          </button>

          {/* 2. Previous Pending Orders */}
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'PREVIOUS_PENDING' ? 'ALL' : 'PREVIOUS_PENDING')}
            className={`p-4 rounded-[8px] border text-left transition-all shadow-xs cursor-pointer ${
              activeFilter === 'PREVIOUS_PENDING'
                ? 'bg-[#1A1710] text-white border-[#111111] ring-2 ring-[#1A1710]/30'
                : 'bg-white border-[#EFE8D8] hover:border-[#4A3E2D]'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-black uppercase tracking-wider ${
                  activeFilter === 'PREVIOUS_PENDING' ? 'text-[#E8DDEC]' : 'text-[#4A3E2D]'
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
                activeFilter === 'PREVIOUS_PENDING' ? 'text-[#E8DDEC]' : 'text-[#4A3E2D]'
              }`}
            >
              Earlier orders still pending
            </div>
          </button>

          {/* 3. Unnoted Orders */}
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'UNNOTED' ? 'ALL' : 'UNNOTED')}
            className={`p-4 rounded-[8px] border text-left transition-all shadow-xs cursor-pointer ${
              activeFilter === 'UNNOTED'
                ? 'bg-[#1A1710] text-white border-[#111111] ring-2 ring-[#1A1710]/30'
                : 'bg-white border-[#EFE8D8] hover:border-red-400'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-black uppercase tracking-wider ${
                  activeFilter === 'UNNOTED' ? 'text-[#E8DDEC]' : 'text-[#4A3E2D]'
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
                activeFilter === 'UNNOTED' ? 'text-[#E8DDEC]' : 'text-[#4A3E2D]'
              }`}
            >
              Not yet noted in cutting
            </div>
          </button>

          {/* 4. Completed Next-Stage Orders */}
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'COMPLETED_NEXT_STAGE' ? 'ALL' : 'COMPLETED_NEXT_STAGE')}
            className={`p-4 rounded-[8px] border text-left transition-all shadow-xs cursor-pointer ${
              activeFilter === 'COMPLETED_NEXT_STAGE'
                ? 'bg-[#16834A] text-white border-[#126C3C] ring-2 ring-[#16834A]/30'
                : 'bg-white border-[#EFE8D8] hover:border-emerald-400'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-black uppercase tracking-wider ${
                  activeFilter === 'COMPLETED_NEXT_STAGE' ? 'text-emerald-100' : 'text-[#4A3E2D]'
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
                activeFilter === 'COMPLETED_NEXT_STAGE' ? 'text-emerald-100' : 'text-[#4A3E2D]'
              }`}
            >
              Moved to next production stage
            </div>
          </button>

          {/* 5. Total Pending Orders */}
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'TOTAL_PENDING' ? 'ALL' : 'TOTAL_PENDING')}
            className={`p-4 rounded-[8px] border text-left transition-all shadow-xs cursor-pointer ${
              activeFilter === 'TOTAL_PENDING'
                ? 'bg-[#1A1710] text-white border-[#111111] ring-2 ring-[#1A1710]/30'
                : 'bg-white border-[#EFE8D8] hover:border-[#1A1710]'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-black uppercase tracking-wider ${
                  activeFilter === 'TOTAL_PENDING' ? 'text-[#E8DDEC]' : 'text-[#4A3E2D]'
                }`}
              >
                5. Total Pending
              </span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                  activeFilter === 'TOTAL_PENDING' ? 'bg-white/15 text-white' : 'bg-[#FFFDF7] text-[#1A1710]'
                }`}
              >
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div
              className={`text-3xl font-black ${
                activeFilter === 'TOTAL_PENDING' ? 'text-white' : 'text-[#111111]'
              }`}
            >
              {dashboardMetrics.totalPendingCount}
            </div>
            <div
              className={`text-[11px] font-semibold mt-1 ${
                activeFilter === 'TOTAL_PENDING' ? 'text-[#E8DDEC]' : 'text-[#4A3E2D]'
              }`}
            >
              All orders awaiting processing
            </div>
          </button>
        </div>

        {/* SECTION 2: SEARCH, FILTERS & SORT CONTROLS */}
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Bill No (e.g. GG-2025-0842), Customer Name, R.NO, or Phone..."
                className="w-full h-10 !pl-10 pr-16 bg-[#FFFDF7] hover:bg-white focus:bg-white border border-[#EFE8D8] focus:border-[#B89545] rounded-[8px] text-sm font-medium text-[#111111] focus:outline-none transition-all placeholder:text-[#4A3E2D]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-bold text-[#4A3E2D] hover:text-[#111111]"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Quick Sort Dropdown */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-sm font-bold text-[#4A3E2D] hidden sm:inline">Sort:</span>
              <div className="flex items-center gap-1 bg-[#F5EBD0] p-1 rounded-[8px] border border-[#EFE8D8]">
                <button
                  type="button"
                  onClick={() => handleSortChange('dueDate')}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    sortField === 'dueDate' ? 'bg-[#1A1710] text-white shadow' : 'text-[#111111] hover:bg-[#F5EBD0]'
                  }`}
                >
                  <span>Due Date</span>
                  {sortField === 'dueDate' && <ArrowUpDown className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => handleSortChange('priority')}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    sortField === 'priority' ? 'bg-[#1A1710] text-white shadow' : 'text-[#111111] hover:bg-[#F5EBD0]'
                  }`}
                >
                  <span>Priority</span>
                  {sortField === 'priority' && <ArrowUpDown className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => handleSortChange('orderDate')}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    sortField === 'orderDate' ? 'bg-[#1A1710] text-white shadow' : 'text-[#111111] hover:bg-[#F5EBD0]'
                  }`}
                >
                  <span>Order Date</span>
                  {sortField === 'orderDate' && <ArrowUpDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Filter Pills Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFE8D8]">
            <span className="text-xs font-bold text-[#4A3E2D] uppercase tracking-wider mr-1 flex items-center gap-1 flex-shrink-0">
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
                className={`px-3.5 py-1.5 rounded-[8px] text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeFilter === tab.id
                    ? 'bg-[#1A1710] text-white shadow-xs'
                    : 'bg-[#FFFDF7] hover:bg-[#EFE8D8]/60 text-[#111111] border border-[#EFE8D8]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Workspace Order Type Quick Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFE8D8]">
            <span className="text-xs font-bold text-[#4A3E2D] uppercase tracking-wider mr-1 flex-shrink-0">
              Workspace Type:
            </span>
            {(
              [
                { id: 'ALL', label: `All Types (${dateFilteredOrders.length})` },
                { id: 'BLOUSE', label: `BLOUSE (${dateFilteredOrders.filter((o) => o.cuttingOrderType === 'BLOUSE').length})` },
                { id: 'KURTHI', label: `KURTHI (${dateFilteredOrders.filter((o) => o.cuttingOrderType === 'KURTHI').length})` },
                { id: 'UNCLASSIFIED', label: `Unclassified (${dateFilteredOrders.filter((o) => !o.cuttingOrderType).length})` },
              ] as const
            ).map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTypeFilter(tf.id)}
                className={`px-3 py-1 rounded-[7px] text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  typeFilter === tf.id
                    ? 'bg-[#D6B66B] text-[#080808] shadow-2xs'
                    : 'bg-[#FFFDF7] hover:bg-[#EFE8D8]/60 text-[#111111] border border-[#EFE8D8]'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>

        {/* SECTION 3: CUTTING / ADMIN WORK QUEUE TABLE */}
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-2xs overflow-visible">
          <div className="px-5 py-4 border-b border-[#EFE8D8] flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-xl font-black text-[#1A1710] tracking-tight">
                Cutting &amp; Admin Work Queue ({filteredOrders.length} Orders)
              </h2>
              <p className="text-xs text-[#4A3E2D] font-semibold mt-0.5">
                Open any order to access Printout 1 (Customer Details), Printout 2 (Measurements), Manual Conversion Entry &amp; Printout 3 (Conversion).
              </p>
            </div>

            <div className="text-xs text-[#4A3E2D] font-semibold hidden sm:block">
              Sorted by: <span className="uppercase text-[#111111]">{sortField} ({sortDirection})</span>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="text-center py-16 px-4 space-y-3">
              <div className="w-16 h-16 rounded-[8px] bg-[#FFFDF7] text-[#1A1710] mx-auto flex items-center justify-center border border-[#EFE8D8]">
                <Scissors className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-[#111111]">No Orders in this View</h3>
              <p className="text-sm text-[#4A3E2D] max-w-md mx-auto">
                No orders found matching your search query, date filter, or status filter tab.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setActiveFilter('ALL');
                  setDateRangeFilter('ALL_DATES');
                }}
                className="mt-2 px-4 py-2 bg-[#1A1710] text-white text-xs font-bold rounded-[8px] cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto w-full">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FFFDF7] border-b border-[#EFE8D8] text-[11px] font-bold text-[#4A3E2D] uppercase tracking-wider">
                      <th className="py-3 px-2.5 whitespace-nowrap">Order &amp; R.NO</th>
                      <th className="py-3 px-2.5">Customer</th>
                      <th className="py-3 px-2.5">Garments</th>
                      <th className="py-3 px-2.5 whitespace-nowrap">Order / Due</th>
                      <th className="py-3 px-2.5">Noted Status</th>
                      <th className="py-3 px-2.5 whitespace-nowrap">Stage Status</th>
                      <th className="py-3 px-2.5 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8D8]">
                    {filteredOrders.map((order) => {
                      const cuttingStatus = getOrderCuttingStatus(order);
                      const totalItems = getTotalPieces(order);
                      const garmentSummary = getGarmentSummaryText(order);
                      const noted = isOrderNoted(order);
                      const urgent = needsImmediateAttention(order);
                      const sla = computeSlaAging(order.billing?.dueDate, order.createdAt || getOrderDateStr(order), isCompletedNextStage(order));
                      return (
                        <tr key={order.id} className="hover:bg-[#FFFDF7]/80 transition-colors group">
                          <td className="py-3 px-2.5 font-mono whitespace-nowrap">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs sm:text-sm font-bold text-[#111111]">{order.id}</span>
                              <OrderTypeBadge type={order.cuttingOrderType} showUnclassified size="sm" />
                            </div>
                            <span className="text-[11px] font-medium text-[#4A3E2D] block mt-0.5">
                              R.NO: {order.customer.customerId || '—'}
                            </span>
                          </td>
                          <td className="py-3 px-2.5">
                            <div className="font-bold text-xs sm:text-sm text-[#111111] max-w-[130px] truncate">
                              {order.customer.customerName}
                            </div>
                            <div className="text-[11px] text-[#4A3E2D] font-medium flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-[#4A3E2D] flex-shrink-0" />
                              <span>{order.customer.primaryPhone}</span>
                            </div>
                          </td>
                          <td className="py-3 px-2.5">
                            <div
                              className="font-semibold text-[#111111] text-xs max-w-[135px] truncate"
                              title={garmentSummary}
                            >
                              {garmentSummary}
                            </div>
                            <div className="text-[11px] text-[#4A3E2D] mt-0.5">
                              <strong>{totalItems} pcs</strong>
                            </div>
                          </td>
                          <td className="py-3 px-2.5 whitespace-nowrap">
                            <div className="text-[11px] text-[#4A3E2D] font-medium">{formatDateDDMMYYYY(getOrderDateStr(order))}</div>
                            <div className="text-xs font-bold text-red-700 flex items-center gap-1 mt-0.5">
                              <Calendar className="w-3 h-3 text-red-600 flex-shrink-0" />
                              <span>{formatDateDDMMYYYY(order.billing.dueDate)}</span>
                            </div>
                            <span
                              className={`inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                sla.severity === 'OVERDUE'
                                  ? 'bg-red-100 text-red-800'
                                  : sla.severity === 'DUE_TODAY' || sla.severity === 'DUE_SOON'
                                    ? 'bg-amber-100 text-amber-800'
                                    : sla.severity === 'DELIVERED'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-[#F5EBD0] text-[#080808]'
                              }`}
                              title={sla.ageLabel}
                            >
                              {sla.label} · {sla.ageLabel}
                            </span>
                          </td>
                          <td className="py-3 px-2.5 whitespace-nowrap">
                            {noted ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                                <Check className="w-3 h-3" />
                                <span>Noted</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => markOrderCuttingNoted(order.id, true)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-red-50 hover:bg-red-100 border border-red-200 text-red-800 text-[11px] font-semibold cursor-pointer transition-colors"
                                title="Click to mark this order as Noted in Cutting"
                              >
                                <Bell className="w-3 h-3" />
                                <span>Mark Noted</span>
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-2.5 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[11px] font-semibold uppercase ${
                                  isCompletedNextStage(order)
                                    ? 'bg-[#16A34A] text-white'
                                    : cuttingStatus === 'IN_CUTTING'
                                    ? 'bg-[#D6B66B] text-[#080808]'
                                    : cuttingStatus === 'ON_HOLD'
                                    ? 'bg-red-600 text-white'
                                    : 'bg-[#FFFDF7] border border-[#EFE8D8] text-[#111111]'
                                }`}
                              >
                                <span>{order.status.replace(/_/g, ' ')}</span>
                              </span>
                              {urgent && (
                                <span
                                  className="px-1.5 py-0.5 rounded-[5px] bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold uppercase"
                                  title="Requires immediate attention"
                                >
                                  Urgent
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {cuttingStatus === 'NEW' && order.status === 'NEW' && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmOrder(order)}
                                  className="h-9 px-2.5 rounded-[8px] bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 text-xs font-semibold inline-flex items-center gap-1 transition-all cursor-pointer"
                                  title="Delete order (only available before going into process)"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleOpenOrderDetail(order)}
                                className="h-9 px-3 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-semibold inline-flex items-center gap-1 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <span>Open Order</span>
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
              <div className="md:hidden divide-y divide-[#EFE8D8]">
                {filteredOrders.map((order) => {
                  const cuttingStatus = getOrderCuttingStatus(order);
                  const totalItems = getTotalPieces(order);
                  const garmentSummary = getGarmentSummaryText(order);
                  const noted = isOrderNoted(order);

                  return (
                    <div key={order.id} className="p-4 space-y-3 bg-white">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="text-xs font-mono font-bold text-[#4A3E2D]">
                            R.NO: {order.customer.customerId}
                          </span>
                          <div className="flex items-center gap-2 flex-wrap mt-0.5">
                            <h3 className="text-lg font-black text-[#1A1710]">{order.id}</h3>
                            <OrderTypeBadge type={order.cuttingOrderType} showUnclassified size="sm" />
                          </div>
                          <div className="text-base font-extrabold text-[#111111] mt-0.5">
                            {order.customer.customerName}
                          </div>
                          <div className="text-xs text-[#4A3E2D] font-semibold flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3 text-[#4A3E2D]" />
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

                      <div className="bg-[#FFFDF7] p-2.5 rounded-[10px] border border-[#EFE8D8] text-xs space-y-1">
                        <div className="font-bold text-[#111111] truncate">
                          Garments: {garmentSummary} ({totalItems} pcs)
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t border-[#EFE8D8]">
                          <div>{getMaterialStatusBadge(order)}</div>
                          <span className="text-[11px] font-black uppercase px-2 py-0.5 rounded-[8px] bg-white border border-[#EFE8D8] text-[#1A1710]">
                            {cuttingStatus.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {!noted && (
                          <button
                            type="button"
                            onClick={() => markOrderCuttingNoted(order.id, true)}
                            className="flex-1 min-h-[40px] rounded-[8px] bg-red-100 text-red-900 font-bold text-xs flex items-center justify-center gap-1"
                          >
                            <Bell className="w-3.5 h-3.5" />
                            <span>Mark Noted</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenOrderDetail(order)}
                          className="flex-2 min-h-[40px] rounded-[8px] bg-[#1A1710] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow"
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
          <div className="bg-white rounded-[12px] max-w-md w-full p-6 shadow-2xl border border-[#EFE8D8] space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <div className="w-11 h-11 rounded-[8px] bg-red-50 border border-red-200 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-[#111111]">Delete Order #{deleteConfirmOrder.id}?</h3>
                <p className="text-xs text-[#4A3E2D] font-semibold">
                  Customer: <strong className="text-[#111111]">{deleteConfirmOrder.customer.customerName}</strong> ({deleteConfirmOrder.customer.customerId})
                </p>
              </div>
            </div>

            <p className="text-sm text-[#4A3E2D] bg-[#FFFDF7] p-3 rounded-[10px] border border-[#EFE8D8]">
              This will permanently remove order <strong>#{deleteConfirmOrder.id}</strong>. The customer&apos;s profile and measurements will be preserved.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmOrder(null)}
                className="h-10 px-4 rounded-[8px] bg-[#F5EBD0] hover:bg-[#F5EBD0] text-[#111111] text-sm font-bold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteOrder(deleteConfirmOrder.id);
                  setDeleteConfirmOrder(null);
                }}
                className="h-10 px-5 rounded-[8px] bg-red-600 hover:bg-red-700 text-white text-sm font-black shadow-xs cursor-pointer transition-colors inline-flex items-center gap-1.5"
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
