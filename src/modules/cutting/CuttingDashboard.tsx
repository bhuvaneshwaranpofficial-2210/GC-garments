import React, { Suspense, lazy, useState, useMemo, useEffect } from 'react';
import { useOrder } from '../../context/OrderContext';
import { Order, CuttingStatus } from '../../types/order';
import { shopApi, type ShopOrderDTO } from '../../services/shopApi';
import { OrderTypeBadge } from '../../components/OrderTypeBadge';
import { decodeShopOrderNotes } from '../../components/print/OrderIntakeThreeFoldPrint';
import { printBlankBookingForm } from '../../components/CustomerBookingFormPrint';
import { OnlineOrdersForCuttingView } from './OnlineOrdersForCuttingView';

const CuttingOrderDetailPage = lazy(() =>
  import('./CuttingOrderDetailPage').then((m) => ({ default: m.CuttingOrderDetailPage }))
);
const CuttingWorksheetPrint = lazy(() =>
  import('./CuttingWorksheetPrint').then((m) => ({ default: m.CuttingWorksheetPrint }))
);
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { printHtmlDocument } from '../../utils/printHtmlDocument';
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

type DateRangeFilter = 'ALL_DATES' | 'TODAY' | 'YESTERDAY' | 'SINGLE_DATE' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM';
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

  const decodedNotes = decodeShopOrderNotes(so.notes);
  const cleanOrderNotes = [decodedNotes.textNotes, decodedNotes.fold3Notes].filter(Boolean).join('\n').trim();
  const isChudidarOrder = so.section === 'CHUDIDAR';

  const garmentSpecs =
    decodedNotes.specGroups.length > 0
      ? [
          ...decodedNotes.specGroups.map((g, gIdx) => {
            const qty = Math.max(1, Number(g.quantity || 1));
            const liningText =
              g.liningMaterial && g.lining && g.lining !== 'No Lining'
                ? `${g.lining} (${g.liningMaterial})`
                : g.lining || '';
            const groupNotes = [g.neckDetail, g.notes, gIdx === 0 ? cleanOrderNotes : '']
              .map((s) => String(s || '').trim())
              .filter(Boolean)
              .join(' · ');
            return {
              id: `${so.id}-grp-${gIdx}`,
              category: isChudidarOrder ? 'Kurti / Top' : 'Blouse',
              title: `${g.pieceLabel?.trim() || `Category ${gIdx + 1}`} (×${qty})`,
              garmentType: g.cutType || (isChudidarOrder ? 'Kurti' : 'Blouse'),
              lining: liningText,
              sleeveType: g.sleeve || '',
              neckType: g.neckPreset || '',
              frontNeckDesign: g.frontNeckDetail || '',
              backNeckDesign: g.backNeckDetail || '',
              neckDepthNotes: '',
              customerInstructions: groupNotes,
              tailorInstructions: '',
              status: 'Pending' as const,
            };
          }),
          ...items
            .filter((i) => {
              if ((Number(i.quantity) || 0) <= 0) return false;
              const lbl = String(i.label || '').toLowerCase();
              return isChudidarOrder
                ? !lbl.includes('kurti') && !lbl.includes('top') && !lbl.includes('chudidar')
                : !lbl.includes('blouse');
            })
            .map((i, idx) => ({
              id: `${so.id}-extra-${idx}`,
              category: i.label,
              title: `${i.label} (×${Number(i.quantity) || 1})`,
              garmentType: i.label,
              lining: '',
              sleeveType: '',
              neckType: '',
              frontNeckDesign: '',
              backNeckDesign: '',
              neckDepthNotes: '',
              customerInstructions: '',
              tailorInstructions: '',
              status: 'Pending' as const,
            })),
        ]
      : items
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
              customerInstructions: cleanOrderNotes,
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
      date: String(so.createdAt || ''),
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
      remarks: cleanOrderNotes,
    } as any,
    referenceImages: photos.map((p, idx) => ({
      id: p.id || `${so.id}-ph-${idx}`,
      url: p.url,
      title: p.label || ((p as any).isDrawing ? `Design Drawing ${idx + 1}` : `Order Photo ${idx + 1}`),
      label: p.label || '',
      isDrawing: Boolean((p as any).isDrawing),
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
  const [isRefreshingShop, setIsRefreshingShop] = useState(false);
  const [cuttingSectionTab, setCuttingSectionTab] = useState<'QUEUE' | 'ONLINE_FOR_CUTTING'>(
    orderScope === 'ONLINE' ? 'ONLINE_FOR_CUTTING' : 'QUEUE'
  );

  useEffect(() => {
    setCuttingSectionTab(orderScope === 'ONLINE' ? 'ONLINE_FOR_CUTTING' : 'QUEUE');
  }, [orderScope]);

  const loadShopOrders = React.useCallback(() => {
    if (orderScope !== 'SHOP') return;
    setIsRefreshingShop(true);
    shopApi
      .listOrders()
      .then((res) => {
        if (res.ok && Array.isArray(res.orders)) {
          setShopOrdersMapped(res.orders.map(mapShopOrderToErpOrder));
        }
      })
      .catch(() => {})
      .finally(() => setIsRefreshingShop(false));
  }, [orderScope]);

  useEffect(() => {
    loadShopOrders();
  }, [loadShopOrders]);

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

  const toLocalIsoDay = (d: Date): string => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const todayStr = useMemo(() => toLocalIsoDay(new Date()), []);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED'>('ALL');
  const [dateType, setDateType] = useState<'ORDER_DATE' | 'DUE_DATE'>('ORDER_DATE');
  const [dateRangeFilter, setDateRangeFilter] = useState<DateRangeFilter>('ALL_DATES');
  const [particularDate, setParticularDate] = useState(() => toLocalIsoDay(new Date()));
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [sortField, setSortField] = useState<SortField>('fcfs');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [deleteConfirmOrder, setDeleteConfirmOrder] = useState<Order | null>(null);

  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toLocalIsoDay(d);
  }, []);

  const weekStartStr = useMemo(() => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    return toLocalIsoDay(d);
  }, []);

  const weekEndStr = useMemo(() => {
    const [y, m, day] = weekStartStr.split('-').map(Number);
    const d = new Date(y, (m || 1) - 1, (day || 1) + 6);
    return toLocalIsoDay(d);
  }, [weekStartStr]);

  const monthStartStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  }, []);

  const monthEndStr = useMemo(() => {
    const d = new Date();
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return toLocalIsoDay(lastDay);
  }, []);

  const normalizeIsoDay = (raw?: string): string => {
    const s = String(raw || '').trim();
    if (!s) return '';
    // Full ISO timestamp with time/timezone (e.g. 2026-12-29T19:00:00.000Z) -> convert to local day
    if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
      const parsed = Date.parse(s);
      if (Number.isFinite(parsed)) return toLocalIsoDay(new Date(parsed));
    }
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
    const dmy = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
    if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    const parsed = Date.parse(s);
    if (Number.isFinite(parsed)) return toLocalIsoDay(new Date(parsed));
    return '';
  };

  const getOrderDateStr = (order: Order): string => {
    return (
      normalizeIsoDay(order.billing?.orderDate) ||
      normalizeIsoDay(order.customer?.date) ||
      normalizeIsoDay(order.createdAt) ||
      todayStr
    );
  };

  const getDueDateStr = (order: Order): string => normalizeIsoDay(order.billing?.dueDate);

  const getSelectedDateStr = (order: Order): string =>
    dateType === 'DUE_DATE' ? getDueDateStr(order) : getOrderDateStr(order);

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

  // Filter orders by selected date type (Order Date or Due Date) and date range
  const dateFilteredOrders = useMemo(() => {
    return savedOrders.filter((order) => {
      if (dateRangeFilter === 'ALL_DATES') return true;
      const targetDate = getSelectedDateStr(order);
      if (!targetDate) return false;
      if (dateRangeFilter === 'TODAY') return targetDate === todayStr;
      if (dateRangeFilter === 'YESTERDAY') return targetDate === yesterdayStr;
      if (dateRangeFilter === 'SINGLE_DATE') {
        return particularDate ? targetDate === particularDate : true;
      }
      if (dateRangeFilter === 'THIS_WEEK') {
        return targetDate >= weekStartStr && targetDate <= (dateType === 'DUE_DATE' ? weekEndStr : todayStr);
      }
      if (dateRangeFilter === 'THIS_MONTH') {
        return targetDate >= monthStartStr && targetDate <= (dateType === 'DUE_DATE' ? monthEndStr : todayStr);
      }
      if (dateRangeFilter === 'CUSTOM') {
        if (customStartDate && targetDate < customStartDate) return false;
        if (customEndDate && targetDate > customEndDate) return false;
        return true;
      }
      return true;
    });
  }, [savedOrders, dateType, dateRangeFilter, particularDate, customStartDate, customEndDate, todayStr, yesterdayStr, weekStartStr, weekEndStr, monthStartStr, monthEndStr]);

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

      // ALL shows every order matching the date/search/type filters (including completed/ready)
      if (activeFilter === 'ALL') return true;
      if (activeFilter === 'TODAY_ORDERS') return ordDate === todayStr;

      // Active cutting queue tabs exclude archived/completed cutting work automatically
      if (archivedInCutting) return false;

      if (activeFilter === 'TOTAL_PENDING') return true;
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

    const parseDateMs = (raw?: string): number => {
      const s = String(raw || '').trim();
      if (!s) return Number.MAX_SAFE_INTEGER;
      // YYYY-MM-DD
      const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (iso) return Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
      // DD-MM-YYYY or DD/MM/YYYY
      const dmy = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
      if (dmy) return Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      const parsed = Date.parse(s);
      return Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER;
    };

    return [...matched].sort((a, b) => {
      let diff = 0;
      if (sortField === 'dueDate') {
        const msA = parseDateMs(a.billing?.dueDate);
        const msB = parseDateMs(b.billing?.dueDate);
        diff = msA - msB;
        if (diff === 0) {
          diff = parseDateMs(getOrderDateStr(a)) - parseDateMs(getOrderDateStr(b));
        }
      } else if (sortField === 'orderDate') {
        diff = parseDateMs(getOrderDateStr(a)) - parseDateMs(getOrderDateStr(b));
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

  const getActiveDateFilterSummary = (): string => {
    const prefix = dateType === 'DUE_DATE' ? 'Due Date' : 'Order Date';
    if (dateRangeFilter === 'TODAY') return `${prefix}: Today (${formatDateDDMMYYYY(todayStr)})`;
    if (dateRangeFilter === 'YESTERDAY') return `${prefix}: Yesterday (${formatDateDDMMYYYY(yesterdayStr)})`;
    if (dateRangeFilter === 'SINGLE_DATE') {
      return `${prefix}: ${particularDate ? formatDateDDMMYYYY(particularDate) : 'All Dates'}`;
    }
    if (dateRangeFilter === 'THIS_WEEK') {
      return `${prefix}: This Week (${formatDateDDMMYYYY(weekStartStr)} to ${formatDateDDMMYYYY(dateType === 'DUE_DATE' ? weekEndStr : todayStr)})`;
    }
    if (dateRangeFilter === 'THIS_MONTH') {
      return `${prefix}: This Month (${formatDateDDMMYYYY(monthStartStr)} to ${formatDateDDMMYYYY(dateType === 'DUE_DATE' ? monthEndStr : todayStr)})`;
    }
    if (dateRangeFilter === 'CUSTOM') {
      const fromTxt = customStartDate ? formatDateDDMMYYYY(customStartDate) : 'Start';
      const toTxt = customEndDate ? formatDateDDMMYYYY(customEndDate) : 'End';
      return `${prefix}: ${fromTxt} to ${toTxt}`;
    }
    return `${prefix}: All Dates`;
  };

  const handlePrintOrderList = () => {
    const esc = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const scopeLabel =
      orderScope === 'SHOP'
        ? 'SHOP CUTTING / ORDER LIST'
        : orderScope === 'ONLINE'
          ? 'ONLINE CUTTING / ORDER LIST'
          : 'CUTTING / ORDER LIST';
    const dateSummary = getActiveDateFilterSummary();
    const totalPiecesAll = filteredOrders.reduce((sum, o) => sum + getTotalPieces(o), 0);
    const printedAt = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const rowsHtml = filteredOrders
      .map((ord, idx) => {
        const ordDate = formatDateDDMMYYYY(getOrderDateStr(ord), '—');
        const dueDate = formatDateDDMMYYYY(getDueDateStr(ord), '—');
        const rNo = ord.customer?.customerId || '—';
        const oldRNo = String((ord.customer as any)?.oldRNo || '').trim();
        const rNoDisplay = oldRNo ? `${rNo} (${oldRNo})` : rNo;
        const custName = ord.customer?.customerName || 'Customer';
        const phone = ord.customer?.primaryPhone || '';
        const typeLbl = ord.cuttingOrderType === 'KURTHI' ? 'Kurthi' : ord.cuttingOrderType === 'BLOUSE' ? 'Blouse' : '—';
        const itemsTxt = getGarmentSummaryText(ord);
        const pcs = getTotalPieces(ord);
        const statusLbl = String(ord.status || getOrderCuttingStatus(ord) || 'NEW').replace(/_/g, ' ');
        return `
          <tr>
            <td style="text-align:center;font-weight:700;">${idx + 1}</td>
            <td style="font-weight:800;white-space:nowrap;">${esc(ord.customer?.billNumber || ord.serialNumber || ord.id)}</td>
            <td style="white-space:nowrap;">${esc(ordDate)}</td>
            <td style="white-space:nowrap;font-weight:700;">${esc(dueDate)}</td>
            <td style="white-space:nowrap;font-weight:700;">${esc(rNoDisplay)}</td>
            <td>
              <div style="font-weight:800;">${esc(custName)}</div>
              ${phone ? `<div style="font-size:8pt;color:#444;">${esc(phone)}</div>` : ''}
            </td>
            <td style="text-align:center;font-weight:700;">${esc(typeLbl)}</td>
            <td>${esc(itemsTxt)}</td>
            <td style="text-align:center;font-weight:800;">${pcs}</td>
            <td style="font-size:8pt;font-weight:700;text-transform:uppercase;">${esc(statusLbl)}</td>
          </tr>`;
      })
      .join('');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${esc(scopeLabel)} — ${esc(dateSummary)}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; font-size: 9pt; }
  .hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #111; padding-bottom: 2.5mm; margin-bottom: 3mm; }
  .shop { font-size: 14pt; font-weight: 900; letter-spacing: 0.6px; }
  .sub { font-size: 9pt; font-weight: 700; color: #333; margin-top: 0.8mm; }
  .meta { text-align: right; font-size: 8.5pt; line-height: 1.4; }
  .summary-bar { display: flex; justify-content: space-between; gap: 4mm; background: #f8f6f1; border: 1px solid #111; padding: 1.8mm 3mm; margin-bottom: 3mm; font-size: 9pt; font-weight: 800; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #222; padding: 1.4mm 1.8mm; vertical-align: top; text-align: left; }
  th { background: #111; color: #fff; font-size: 8pt; text-transform: uppercase; letter-spacing: 0.3px; }
  tr:nth-child(even) td { background: #fafafa; }
  tfoot td { background: #f3efe6 !important; font-weight: 900; font-size: 9.2pt; }
</style>
</head>
<body>
  <div class="hdr">
    <div>
      <div class="shop">GIRIRAJ CITY GARMENTS</div>
      <div class="sub">${esc(scopeLabel)}</div>
    </div>
    <div class="meta">
      <div><strong>Filter:</strong> ${esc(dateSummary)}</div>
      <div><strong>Printed:</strong> ${esc(printedAt)}</div>
    </div>
  </div>
  <div class="summary-bar">
    <span>Total Orders: ${filteredOrders.length}</span>
    <span>Total Pieces: ${totalPiecesAll}</span>
    <span>Type: ${esc(typeFilter)} · Status: ${esc(activeFilter.replace(/_/g, ' '))}</span>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:24px;text-align:center;">#</th>
        <th>Bill No</th>
        <th>Order Date</th>
        <th>Due Date</th>
        <th>R.NO</th>
        <th>Customer</th>
        <th style="text-align:center;">Type</th>
        <th>Items &amp; Qty</th>
        <th style="width:32px;text-align:center;">Pcs</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="10" style="text-align:center;padding:8mm;color:#666;">No orders matching selected filter.</td></tr>'}
    </tbody>
    <tfoot>
      <tr>
        <td colspan="8" style="text-align:right;">TOTAL (${filteredOrders.length} Orders)</td>
        <td style="text-align:center;">${totalPiecesAll}</td>
        <td></td>
      </tr>
    </tfoot>
  </table>
</body>
</html>`;

    printHtmlDocument(html, { frameId: 'giriraj-order-list-print-frame' });
  };

  const activeSelectedOrder = useMemo(() => {
    if (!selectedOrder) return null;
    return savedOrders.find((o) => o.id === selectedOrder.id) || selectedOrder;
  }, [selectedOrder, savedOrders]);

  if (activeSelectedOrder) {
    return (
      <Suspense fallback={<div className="p-8 text-center text-xs font-bold text-[#5A4B32]">Loading order details...</div>}>
        <CuttingOrderDetailPage
          order={activeSelectedOrder}
          onBack={() => setSelectedOrder(null)}
        />
      </Suspense>
    );
  }

  return (
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 py-3 space-y-3 text-[#111111]">
      {/* Dedicated Cutting Section Switcher: Cutting Queue vs Online Orders for Cutting */}
      <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-1.5 flex flex-wrap items-center gap-1.5 no-print">
        <button
          type="button"
          onClick={() => setCuttingSectionTab('QUEUE')}
          className={`min-h-[38px] px-4 text-xs font-bold rounded-lg transition cursor-pointer ${
            cuttingSectionTab === 'QUEUE'
              ? 'bg-[#111111] text-white'
              : 'text-[#444444] hover:bg-[#FAF7F0]'
          }`}
        >
          {orderScope === 'SHOP' ? 'Shop Cutting Queue' : 'ERP Cutting Queue'}
        </button>
        <button
          type="button"
          onClick={() => setCuttingSectionTab('ONLINE_FOR_CUTTING')}
          className={`min-h-[38px] px-4 text-xs font-bold rounded-lg transition cursor-pointer ${
            cuttingSectionTab === 'ONLINE_FOR_CUTTING'
              ? 'bg-[#111111] text-white'
              : 'text-[#444444] hover:bg-[#FAF7F0]'
          }`}
        >
          Online Orders for Cutting
        </button>
      </div>

      {cuttingSectionTab === 'ONLINE_FOR_CUTTING' ? (
        <OnlineOrdersForCuttingView />
      ) : (
        <>
      {/* Compact Header + Mini Stat Pills */}
      <div className="bg-white border border-[#EFE8D8] rounded-[10px] px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-[8px] bg-[#111111] text-[#D6B66B] flex items-center justify-center shrink-0">
            <Scissors className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-black text-[#111111] leading-tight">
              {orderScope === 'SHOP'
                ? 'Shop Cutting / Admin Panel'
                : orderScope === 'ONLINE'
                  ? 'Online Cutting / Admin Panel'
                  : 'Cutting / Admin Panel'}
            </h1>
            <p className="text-[11px] font-semibold text-[#5A4B32]">
              {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'} in queue
            </p>
          </div>
        </div>

        {/* Compact Clickable KPI Strip */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'TODAY_ORDERS', label: 'Today', count: dashboardMetrics.todaysOrdersCount },
              { id: 'PREVIOUS_PENDING', label: 'Prev Pending', count: dashboardMetrics.previousPendingCount },
              { id: 'UNNOTED', label: 'Unnoted', count: dashboardMetrics.unnotedCount },
              { id: 'COMPLETED_NEXT_STAGE', label: 'Done', count: dashboardMetrics.completedNextStageCount },
              { id: 'TOTAL_PENDING', label: 'Pending', count: dashboardMetrics.totalPendingCount },
            ] as const
          ).map((kpi) => (
            <button
              key={kpi.id}
              type="button"
              onClick={() => setActiveFilter(activeFilter === kpi.id ? 'ALL' : kpi.id)}
              className={`h-9 px-3 rounded-[8px] border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeFilter === kpi.id
                  ? 'bg-[#111111] text-[#D6B66B] border-[#111111]'
                  : 'bg-[#FFFDF7] text-[#111111] border-[#EFE8D8] hover:border-[#D6B66B]'
              }`}
            >
              <span>{kpi.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[11px] font-black ${
                  activeFilter === kpi.id ? 'bg-[#D6B66B]/20 text-[#D6B66B]' : 'bg-[#EFE8D8] text-[#111111]'
                }`}
              >
                {kpi.count}
              </span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => printBlankBookingForm('BLOUSE')}
            className="h-9 px-3 bg-white hover:bg-[#FFFDF7] text-[#111111] border border-[#EFE8D8] hover:border-[#111111] rounded-[8px] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            title="Print Blank 3-Fold A4 Sheet (Blouse)"
          >
            <Printer className="w-3.5 h-3.5 text-[#9A7B2C]" />
            <span>Blank 3-Fold (Blouse)</span>
          </button>

          <button
            type="button"
            onClick={() => printBlankBookingForm('KURTHI')}
            className="h-9 px-3 bg-white hover:bg-[#FFFDF7] text-[#111111] border border-[#EFE8D8] hover:border-[#111111] rounded-[8px] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            title="Print Blank 3-Fold A4 Sheet (Kurthi)"
          >
            <Printer className="w-3.5 h-3.5 text-[#9A7B2C]" />
            <span>Blank 3-Fold (Kurthi)</span>
          </button>

          <button
            type="button"
            onClick={handlePrintOrderList}
            disabled={filteredOrders.length === 0}
            className="h-9 px-3.5 bg-[#111111] hover:bg-[#2A251B] text-[#D6B66B] rounded-[8px] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            title="Print filtered order list (A4)"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Order List ({filteredOrders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              checkDbHealth();
              refreshOrders(false);
              loadShopOrders();
            }}
            disabled={isSyncing || isRefreshingShop}
            className="h-9 px-3.5 bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] rounded-[8px] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            title="Refresh queue from MariaDB"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing || isRefreshingShop ? 'animate-spin' : ''}`} />
            <span>{isSyncing || isRefreshingShop ? 'Syncing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Single Compact Search & Filter Bar */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] px-3.5 py-2.5 shadow-2xs flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#5A4B32] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Bill No, Customer, R.NO, Phone..."
            className="w-full h-9 !pl-9 pr-12 bg-[#FFFDF7] focus:bg-white border border-[#EFE8D8] focus:border-[#D6B66B] rounded-[8px] text-xs font-semibold text-[#111111] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#5A4B32] hover:text-[#111111] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <select
          value={dateType}
          onChange={(e) => setDateType(e.target.value as 'ORDER_DATE' | 'DUE_DATE')}
          aria-label="Date Type"
          className="h-9 px-2.5 rounded-[8px] border border-[#D6B66B] bg-[#FFFDF7] text-xs font-extrabold text-[#111111] cursor-pointer"
        >
          <option value="ORDER_DATE">Date Type: Order Date</option>
          <option value="DUE_DATE">Date Type: Due Date</option>
        </select>

        <select
          value={dateRangeFilter}
          onChange={(e) => {
            const next = e.target.value as DateRangeFilter;
            setDateRangeFilter(next);
            if (next !== 'ALL_DATES' && (activeFilter === 'TODAY_ORDERS' || activeFilter === 'PREVIOUS_PENDING')) {
              setActiveFilter('ALL');
            }
          }}
          aria-label="Date Filter"
          className="h-9 px-2.5 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-bold text-[#111111] cursor-pointer"
        >
          <option value="ALL_DATES">Date: All Dates</option>
          <option value="TODAY">Date: Today</option>
          <option value="YESTERDAY">Date: Yesterday</option>
          <option value="SINGLE_DATE">Date: Particular Date</option>
          <option value="THIS_WEEK">Date: This Week</option>
          <option value="THIS_MONTH">Date: This Month</option>
          <option value="CUSTOM">Date: Custom Range</option>
        </select>

        {dateRangeFilter === 'SINGLE_DATE' && (
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={particularDate}
              onChange={(e) => setParticularDate(e.target.value)}
              className="h-9 px-2 rounded-[8px] border border-[#D6B66B] bg-white text-xs font-bold text-[#111111]"
              aria-label="Particular Date"
            />
          </div>
        )}

        {dateRangeFilter === 'CUSTOM' && (
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="h-9 px-2 rounded-[8px] border border-[#D6B66B] bg-white text-xs font-bold text-[#111111]"
              aria-label="Custom Start Date"
            />
            <span className="text-xs font-bold text-[#5A4B32]">to</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="h-9 px-2 rounded-[8px] border border-[#D6B66B] bg-white text-xs font-bold text-[#111111]"
              aria-label="Custom End Date"
            />
          </div>
        )}

        <select
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value as FilterTab)}
          aria-label="Status Filter"
          className="h-9 px-2.5 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-bold text-[#111111] cursor-pointer"
        >
          <option value="ALL">Status: All</option>
          <option value="UNNOTED">Unnoted ({dashboardMetrics.unnotedCount})</option>
          <option value="NOTED">Noted ({dashboardMetrics.notedCount})</option>
          <option value="TODAY_ORDERS">Today ({dashboardMetrics.todaysOrdersCount})</option>
          <option value="PREVIOUS_PENDING">Prev Pending ({dashboardMetrics.previousPendingCount})</option>
          <option value="IMMEDIATE_ATTENTION">Immediate Attention ({dashboardMetrics.immediateAttentionCount})</option>
          <option value="IN_CUTTING">In Cutting</option>
          <option value="COMPLETED_NEXT_STAGE">Completed Next-Stage</option>
          <option value="ON_HOLD">On Hold</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as any)}
          aria-label="Order Type Filter"
          className="h-9 px-2.5 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-bold text-[#111111] cursor-pointer"
        >
          <option value="ALL">Type: All ({dateFilteredOrders.length})</option>
          <option value="BLOUSE">Blouse ({dateFilteredOrders.filter((o) => o.cuttingOrderType === 'BLOUSE').length})</option>
          <option value="KURTHI">Kurthi ({dateFilteredOrders.filter((o) => o.cuttingOrderType === 'KURTHI').length})</option>
          <option value="UNCLASSIFIED">Unclassified ({dateFilteredOrders.filter((o) => !o.cuttingOrderType).length})</option>
        </select>

        <select
          value={`${sortField}:${sortDirection}`}
          onChange={(e) => {
            const [f, d] = e.target.value.split(':') as [SortField, 'asc' | 'desc'];
            setSortField(f);
            setSortDirection(d);
          }}
          aria-label="Sort Orders"
          className="h-9 px-2.5 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-bold text-[#111111] cursor-pointer"
        >
          <option value="dueDate:asc">Sort: Due Date (Soonest First)</option>
          <option value="dueDate:desc">Sort: Due Date (Latest First)</option>
          <option value="fcfs:asc">Sort: FCFS / Priority</option>
          <option value="orderDate:desc">Sort: Order Date (Newest)</option>
          <option value="orderDate:asc">Sort: Order Date (Oldest)</option>
        </select>
      </div>

      {/* Work Queue Table */}
      <div className="space-y-3">
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-2xs overflow-visible">
          <div className="px-4 py-2.5 border-b border-[#EFE8D8] flex items-center justify-between gap-2">
            <h2 className="text-sm font-black text-[#1A1710]">
              Work Queue ({filteredOrders.length} Orders)
            </h2>
            <span className="text-[11px] text-[#5A4B32] font-semibold">
              Sorted by: <span className="uppercase text-[#111111]">{sortField} ({sortDirection})</span>
            </span>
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
        <Suspense fallback={null}>
          <CuttingWorksheetPrint
            order={printOrder}
            onClose={() => setPrintOrder(null)}
          />
        </Suspense>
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
        </>
      )}
    </div>
  );
};
