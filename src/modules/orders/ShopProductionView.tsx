import React, { useEffect, useMemo, useState } from 'react';
import {
  Scissors,
  Sparkles,
  PackageCheck,
  Printer,
  Image as ImageIcon,
  ArrowRight,
  RefreshCw,
  Search,
  AlertTriangle,
  Calendar,
  Clock,
  CheckCircle2,
  Ruler,
  X,
  Save,
  Loader2,
  FileText,
} from 'lucide-react';
import { useOrder } from '../../context/OrderContext';
import { shopApi, type ShopOrderDTO } from '../../services/shopApi';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import {
  printOrderIntakeThreeFold,
  printOrderIntakePhotosSheet,
  type QuickIntakePrintData,
} from '../../components/print/OrderIntakeThreeFoldPrint';

type KpiFilter = 'ALL' | 'TODAY' | 'PREV_PENDING' | 'NEW' | 'IN_PRODUCTION' | 'READY_DONE';
type SortMode = 'dueDate' | 'priority' | 'newest';

const WORKFLOW_STAGES = [
  { key: 'NEW', label: 'New Order' },
  { key: 'IN_CUTTING', label: 'In Cutting' },
  { key: 'IN_STITCHING', label: 'In Stitching' },
  { key: 'READY_FOR_TRIAL', label: 'Ready for Trial' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'COMPLETED', label: 'Completed' },
] as const;

const BLOUSE_MEAS_FIELDS = [
  { key: '01', label: 'Shoulder' },
  { key: '02', label: 'Upper Chest' },
  { key: '03', label: 'Lower Chest' },
  { key: '04', label: 'Upper Hip' },
  { key: 'BH', label: 'Blouse Height' },
  { key: 'SC', label: 'Sh to Centre' },
  { key: 'SLC', label: 'Sh to Lower Chest' },
  { key: '20', label: 'Armhole' },
  { key: 'SL1', label: 'Sleeve Length' },
  { key: 'SLR', label: 'Sleeve Round' },
  { key: '22', label: 'Front Neck' },
  { key: '23', label: 'Back Neck' },
] as const;

const CHUDIDAR_MEAS_FIELDS = [
  { key: '01', label: 'Shoulder' },
  { key: '02', label: 'Upper Chest' },
  { key: '03', label: 'Lower Chest' },
  { key: '06', label: 'Waist' },
  { key: '05', label: 'Lower Hip' },
  { key: '07', label: 'Seat' },
  { key: 'HT', label: 'Top Height' },
  { key: 'SLIT', label: 'Slit Height' },
  { key: '20', label: 'Armhole' },
  { key: 'SL1', label: 'Sleeve Length' },
  { key: 'SLR', label: 'Sleeve Round' },
  { key: '22', label: 'Front Neck' },
  { key: '23', label: 'Back Neck' },
  { key: '19', label: 'Bottom Height' },
  { key: 'BR', label: 'Bottom Round' },
] as const;

export const ShopProductionView: React.FC = () => {
  const { showToast } = useOrder();
  const [orders, setOrders] = useState<ShopOrderDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [kpiFilter, setKpiFilter] = useState<KpiFilter>('ALL');
  const [sectionFilter, setSectionFilter] = useState<'ALL' | 'BLOUSE' | 'CHUDIDAR'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'Urgent' | 'Normal'>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('dueDate');
  const [searchQuery, setSearchQuery] = useState('');

  // Order Workspace Modal state
  const [activeOrder, setActiveOrder] = useState<ShopOrderDTO | null>(null);
  const [measValues, setMeasValues] = useState<Record<string, string>>({});
  const [notesDraft, setNotesDraft] = useState('');
  const [savingDetail, setSavingDetail] = useState(false);

  const todayIso = useMemo(
    () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
    []
  );

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await shopApi.listOrders();
      if (res.ok && Array.isArray(res.orders)) setOrders(res.orders);
    } catch {
      // Ignore transient errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, []);

  const getOrderMeasurements = (ord: ShopOrderDTO): Record<string, string> => {
    const out: Record<string, string> = {};
    const custMeas = ord.customer?.measurements?.measurementsJson;
    if (custMeas && typeof custMeas === 'object') {
      for (const [k, v] of Object.entries(custMeas)) {
        if (v !== undefined && v !== null && String(v).trim() !== '') out[k] = String(v).trim();
      }
    }
    const ordMeas = ord.measurementsJson;
    if (ordMeas && typeof ordMeas === 'object') {
      for (const [k, v] of Object.entries(ordMeas)) {
        if (v !== undefined && v !== null && String(v).trim() !== '') out[k] = String(v).trim();
      }
    }
    return out;
  };

  const openWorkspace = (ord: ShopOrderDTO) => {
    setActiveOrder(ord);
    setMeasValues(getOrderMeasurements(ord));
    setNotesDraft(ord.notes || '');
  };

  const advanceStage = async (ord: ShopOrderDTO, nextStatus: string, label: string) => {
    const res = await shopApi.updateOrder(ord.id, { status: nextStatus });
    if (res.ok && res.order) {
      setOrders((prev) => prev.map((x) => (x.id === ord.id ? res.order! : x)));
      if (activeOrder?.id === ord.id) setActiveOrder(res.order);
      showToast(`Order #${ord.billNumber} → ${label}`, 'success');
    } else {
      showToast(res.error || 'Could not update stage.', 'warning');
    }
  };

  const togglePriority = async (ord: ShopOrderDTO) => {
    const nextPriority = ord.priority === 'Urgent' ? 'Normal' : 'Urgent';
    const res = await shopApi.updateOrder(ord.id, { priority: nextPriority });
    if (res.ok && res.order) {
      setOrders((prev) => prev.map((x) => (x.id === ord.id ? res.order! : x)));
      if (activeOrder?.id === ord.id) setActiveOrder(res.order);
      showToast(`Order #${ord.billNumber} priority → ${nextPriority}`, 'success');
    }
  };

  const saveWorkspaceDetails = async () => {
    if (!activeOrder) return;
    setSavingDetail(true);
    try {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(measValues)) {
        const trimmed = String(v || '').trim();
        if (trimmed) cleaned[k] = trimmed;
      }
      if (Object.keys(cleaned).length > 0) {
        await shopApi.saveCustomerMeasurements(activeOrder.shopCustomerId, cleaned, 'in');
      }
      const res = await shopApi.updateOrder(activeOrder.id, {
        measurements: cleaned,
        notes: notesDraft.trim(),
      });
      if (res.ok && res.order) {
        setOrders((prev) => prev.map((x) => (x.id === activeOrder.id ? res.order! : x)));
        setActiveOrder(res.order);
      }
      showToast(`Saved measurements & workshop notes for #${activeOrder.billNumber}.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save details.', 'warning');
    } finally {
      setSavingDetail(false);
    }
  };

  const toPrintData = (ord: ShopOrderDTO): QuickIntakePrintData => ({
    billNumber: ord.billNumber,
    rNo: ord.shopCustomerId,
    oldRNo: ord.customer?.oldRNo || '',
    customerIntakeType: ord.customerIntakeType === 'EXISTING' ? 'EXISTING' : 'NEW',
    date: formatDateDDMMYYYY(ord.createdAt?.slice(0, 10) || ''),
    dueDate: ord.dueDate ? formatDateDDMMYYYY(ord.dueDate) : '',
    customerName: ord.customer?.customerName || 'Customer',
    nickname: ord.customer?.identification || undefined,
    relationshipType: ord.customer?.relationshipType,
    relationName: ord.customer?.relationName || undefined,
    phones: [ord.customer?.primaryPhone || '', ord.customer?.secondaryPhone || ''].filter(Boolean),
    address: ord.customer?.fullAddress || '',
    section: ord.section === 'CHUDIDAR' ? 'CHUDIDAR' : 'BLOUSE',
    items: Array.isArray(ord.itemsJson) ? ord.itemsJson : [],
    photos: Array.isArray(ord.photosJson) ? ord.photosJson : [],
  });

  const kpis = useMemo(() => {
    let today = 0;
    let prevPending = 0;
    let newOrders = 0;
    let inProduction = 0;
    let readyDone = 0;

    for (const o of orders) {
      const createdDay = String(o.createdAt || '').slice(0, 10);
      const isDone = o.status === 'DELIVERED' || o.status === 'COMPLETED';
      if (createdDay === todayIso) today++;
      if (createdDay && createdDay < todayIso && !isDone) prevPending++;
      if (o.status === 'NEW') newOrders++;
      if (o.status === 'IN_CUTTING' || o.status === 'IN_STITCHING') inProduction++;
      if (o.status === 'READY_FOR_TRIAL' || isDone) readyDone++;
    }
    return { today, prevPending, newOrders, inProduction, readyDone };
  }, [orders, todayIso]);

  const visibleOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders
      .filter((o) => {
        const createdDay = String(o.createdAt || '').slice(0, 10);
        const isDone = o.status === 'DELIVERED' || o.status === 'COMPLETED';
        if (kpiFilter === 'TODAY') return createdDay === todayIso;
        if (kpiFilter === 'PREV_PENDING') return createdDay < todayIso && !isDone;
        if (kpiFilter === 'NEW') return o.status === 'NEW';
        if (kpiFilter === 'IN_PRODUCTION') return o.status === 'IN_CUTTING' || o.status === 'IN_STITCHING';
        if (kpiFilter === 'READY_DONE') return o.status === 'READY_FOR_TRIAL' || isDone;
        return true;
      })
      .filter((o) => (sectionFilter === 'ALL' ? true : o.section === sectionFilter))
      .filter((o) => (priorityFilter === 'ALL' ? true : o.priority === priorityFilter))
      .filter((o) => {
        if (!q) return true;
        return (
          String(o.billNumber || '').toLowerCase().includes(q) ||
          String(o.customer?.customerName || '').toLowerCase().includes(q) ||
          String(o.customer?.identification || '').toLowerCase().includes(q) ||
          String(o.customer?.primaryPhone || '').toLowerCase().includes(q) ||
          String(o.shopCustomerId || '').toLowerCase().includes(q) ||
          String(o.customer?.oldRNo || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortMode === 'priority') {
          if (a.priority !== b.priority) return a.priority === 'Urgent' ? -1 : 1;
          return String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999'));
        }
        if (sortMode === 'dueDate') {
          return String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999'));
        }
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
  }, [orders, kpiFilter, sectionFilter, priorityFilter, searchQuery, sortMode, todayIso]);

  return (
    <div className="w-full px-3 sm:px-5 py-4 space-y-4">
      {/* 5 Executive KPI Cards (clickable filters) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { key: 'TODAY' as KpiFilter, num: '1. TODAY’S ORDERS', count: kpis.today, sub: 'Orders received today', icon: Calendar },
          { key: 'PREV_PENDING' as KpiFilter, num: '2. PREVIOUS PENDING', count: kpis.prevPending, sub: 'Earlier orders still open', icon: Clock },
          { key: 'NEW' as KpiFilter, num: '3. NEW / UNNOTED', count: kpis.newOrders, sub: 'Awaiting cutting start', icon: Scissors },
          { key: 'IN_PRODUCTION' as KpiFilter, num: '4. IN PRODUCTION', count: kpis.inProduction, sub: 'Cutting & Stitching active', icon: Sparkles },
          { key: 'READY_DONE' as KpiFilter, num: '5. READY / DELIVERED', count: kpis.readyDone, sub: 'Trial, Delivered & Done', icon: CheckCircle2 },
        ].map((card) => {
          const Icon = card.icon;
          const active = kpiFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setKpiFilter((prev) => (prev === card.key ? 'ALL' : card.key))}
              className={`p-4 rounded-[12px] border-2 text-left transition-all cursor-pointer ${
                active
                  ? 'bg-[#080808] text-white border-[#D6B66B] shadow-md'
                  : 'bg-white text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[10px] font-extrabold uppercase tracking-wider ${active ? 'text-[#D6B66B]' : 'text-[#5A4B32]'}`}>
                  {card.num}
                </span>
                <Icon className={`w-4 h-4 ${active ? 'text-[#D6B66B]' : 'text-[#8F702E]'}`} />
              </div>
              <p className="text-2xl font-black mt-1.5">{card.count}</p>
              <p className={`text-[11px] mt-0.5 ${active ? 'text-white/75' : 'text-[#5A4B32]'}`}>{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Search, Section, Priority & Sort Controls */}
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-[#8F702E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Bill No (e.g. SH191226001), Customer Name, R.NO, Old R.No, or Phone..."
              className="w-full h-10 !pl-9 pr-3 rounded-[8px] border border-[#D6B66B]/60 bg-[#FFFDF7] text-xs font-bold"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold text-[#5A4B32]">Sort:</span>
            {([
              { id: 'dueDate', label: 'Due Date' },
              { id: 'priority', label: 'Priority' },
              { id: 'newest', label: 'Order Date' },
            ] as const).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSortMode(s.id)}
                className={`px-3 py-1.5 rounded-[7px] text-xs font-extrabold cursor-pointer ${
                  sortMode === s.id
                    ? 'bg-[#080808] text-[#D6B66B]'
                    : 'bg-[#FAF4EB] text-[#4A3E2D] border border-[#EFE8D8]'
                }`}
              >
                {s.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => void loadOrders()}
              className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFE8D8]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-extrabold text-[#5A4B32] mr-1">SECTION:</span>
            {(['ALL', 'BLOUSE', 'CHUDIDAR'] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSectionFilter(sec)}
                className={`px-3 py-1 rounded-[6px] text-xs font-extrabold cursor-pointer ${
                  sectionFilter === sec
                    ? 'bg-[#D6B66B] text-[#080808]'
                    : 'bg-[#FFFDF7] text-[#4A3E2D] border border-[#EFE8D8]'
                }`}
              >
                {sec === 'ALL' ? 'All Types' : sec === 'BLOUSE' ? 'Blouse' : 'Chudidar'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-extrabold text-[#5A4B32] mr-1">PRIORITY:</span>
            {(['ALL', 'Urgent', 'Normal'] as const).map((pr) => (
              <button
                key={pr}
                type="button"
                onClick={() => setPriorityFilter(pr)}
                className={`px-3 py-1 rounded-[6px] text-xs font-extrabold cursor-pointer ${
                  priorityFilter === pr
                    ? 'bg-rose-700 text-white'
                    : 'bg-[#FFFDF7] text-[#4A3E2D] border border-[#EFE8D8]'
                }`}
              >
                {pr === 'ALL' ? 'All' : pr === 'Urgent' ? 'P1 Urgent' : 'Normal'}
              </button>
            ))}
            {kpiFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setKpiFilter('ALL')}
                className="px-3 py-1 rounded-[6px] bg-[#080808] text-white text-xs font-bold cursor-pointer ml-2"
              >
                Clear KPI Filter
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Work Queue */}
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-[#080808]">
              Shop Cutting &amp; Stitching Work Queue ({visibleOrders.length} Orders)
            </h2>
            <p className="text-xs text-[#5A4B32]">
              Click any order to open full workflow, measurements, photos, notes &amp; printouts.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm font-semibold text-[#5A4B32]">
            Loading Shop Production Queue...
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Scissors className="w-7 h-7 text-[#8F702E] mx-auto" />
            <p className="text-sm font-extrabold text-[#080808]">No Shop Orders in this View</p>
            <button
              type="button"
              onClick={() => {
                setKpiFilter('ALL');
                setSectionFilter('ALL');
                setPriorityFilter('ALL');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-[8px] bg-[#080808] text-[#D6B66B] text-xs font-extrabold cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleOrders.map((ord) => {
              const itemsSummary = (Array.isArray(ord.itemsJson) ? ord.itemsJson : [])
                .filter((i) => i.quantity > 0)
                .map((i) => `${i.label} ×${i.quantity}`)
                .join(', ');
              const photoCount = Array.isArray(ord.photosJson) ? ord.photosJson.length : 0;
              const measCount = Object.keys(getOrderMeasurements(ord)).length;

              return (
                <div
                  key={ord.id}
                  className="rounded-[12px] border-2 border-[#EFE8D8] hover:border-[#D6B66B] bg-[#FFFDF7] p-4 flex flex-wrap items-center justify-between gap-4 transition-colors"
                >
                  <div className="space-y-1 min-w-0 flex-1 cursor-pointer" onClick={() => openWorkspace(ord)}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-black text-[#080808]">#{ord.billNumber}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                          ord.section === 'CHUDIDAR'
                            ? 'bg-blue-50 text-blue-800 border border-blue-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                      >
                        {ord.section === 'CHUDIDAR' ? 'Chudidar' : 'Blouse'}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#D6B66B] text-[10px] font-extrabold text-[#080808]">
                        {ord.status.replace(/_/g, ' ')}
                      </span>
                      {ord.priority === 'Urgent' && (
                        <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-extrabold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> P1 URGENT
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-extrabold text-[#080808]">
                      {ord.customer?.customerName}
                      {ord.customer?.identification ? (
                        <span className="text-[#8F702E] ml-1">({ord.customer.identification})</span>
                      ) : null}{' '}
                      <span className="text-xs font-bold text-[#5A4B32]">
                        · R.NO: {ord.shopCustomerId}
                        {ord.customer?.oldRNo ? ` (Old: ${ord.customer.oldRNo})` : ''} · {ord.customer?.primaryPhone}
                      </span>
                    </p>
                    <p className="text-xs font-semibold text-[#5A4B32]">
                      Items: <strong className="text-[#080808]">{itemsSummary || '—'}</strong> · Due:{' '}
                      <strong className="text-rose-700">{ord.dueDate ? formatDateDDMMYYYY(ord.dueDate) : '—'}</strong> ·
                      Measurements:{' '}
                      <strong className={measCount > 0 ? 'text-emerald-700' : 'text-amber-700'}>
                        {measCount > 0 ? `${measCount} Saved` : 'Pending'}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openWorkspace(ord)}
                      className="h-9 px-3 rounded-[8px] border border-[#D6B66B] bg-white hover:bg-[#FAF4EB] text-xs font-extrabold text-[#080808] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Ruler className="w-3.5 h-3.5 text-[#8F702E]" />
                      <span>Open Workspace</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => printOrderIntakeThreeFold(toPrintData(ord))}
                      className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] bg-white hover:bg-[#FAF4EB] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>3-Fold</span>
                    </button>
                    {photoCount > 0 && (
                      <button
                        type="button"
                        onClick={() => printOrderIntakePhotosSheet(toPrintData(ord))}
                        className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] bg-white hover:bg-[#FAF4EB] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>{photoCount}</span>
                      </button>
                    )}

                    {ord.status === 'NEW' && (
                      <button
                        type="button"
                        onClick={() => void advanceStage(ord, 'IN_CUTTING', 'In Cutting')}
                        className="h-9 px-4 rounded-[8px] bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Start Cutting</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {ord.status === 'IN_CUTTING' && (
                      <button
                        type="button"
                        onClick={() => void advanceStage(ord, 'IN_STITCHING', 'In Stitching')}
                        className="h-9 px-4 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Send to Stitching</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {ord.status === 'IN_STITCHING' && (
                      <button
                        type="button"
                        onClick={() => void advanceStage(ord, 'READY_FOR_TRIAL', 'Ready for Trial')}
                        className="h-9 px-4 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Ready for Trial</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {ord.status === 'READY_FOR_TRIAL' && (
                      <button
                        type="button"
                        onClick={() => void advanceStage(ord, 'DELIVERED', 'Delivered')}
                        className="h-9 px-4 rounded-[8px] bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Mark Delivered</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {ord.status === 'DELIVERED' && (
                      <button
                        type="button"
                        onClick={() => void advanceStage(ord, 'COMPLETED', 'Completed')}
                        className="h-9 px-4 rounded-[8px] bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Complete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* FULL ORDER PRODUCTION WORKSPACE MODAL */}
      {activeOrder && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-[14px] border-2 border-[#D6B66B] w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#080808] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D6B66B]">
                  Shop Order Workspace · #{activeOrder.billNumber} ·{' '}
                  {activeOrder.section === 'CHUDIDAR' ? 'CHUDIDAR' : 'BLOUSE'}
                </p>
                <h3 className="text-lg font-black">
                  {activeOrder.customer?.customerName} ({activeOrder.shopCustomerId}
                  {activeOrder.customer?.oldRNo ? ` · Old: ${activeOrder.customer.oldRNo}` : ''})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void togglePriority(activeOrder)}
                  className={`h-8 px-3 rounded-[6px] text-xs font-extrabold cursor-pointer ${
                    activeOrder.priority === 'Urgent'
                      ? 'bg-rose-600 text-white'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {activeOrder.priority === 'Urgent' ? 'P1 Urgent' : 'Set P1 Urgent'}
                </button>
                <button
                  type="button"
                  onClick={() => printOrderIntakeThreeFold(toPrintData(activeOrder))}
                  className="h-8 px-3 rounded-[6px] bg-[#D6B66B] text-[#080808] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>3-Fold Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveOrder(null)}
                  className="w-8 h-8 rounded-[8px] bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* 6-Stage Interactive Workflow Stepper */}
              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-wider text-[#5A4B32]">
                  Production Workflow Stage (Click any stage to update)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  {WORKFLOW_STAGES.map((st, idx) => {
                    const isCurrent = activeOrder.status === st.key;
                    const curIdx = WORKFLOW_STAGES.findIndex((s) => s.key === activeOrder.status);
                    const isDone = curIdx > idx;
                    return (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => void advanceStage(activeOrder, st.key, st.label)}
                        className={`p-2.5 rounded-[8px] border-2 text-center text-xs font-extrabold cursor-pointer transition-all ${
                          isCurrent
                            ? 'bg-[#080808] text-[#D6B66B] border-[#D6B66B]'
                            : isDone
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-400'
                              : 'bg-[#FFFDF7] text-[#5A4B32] border-[#EFE8D8] hover:border-[#D6B66B]'
                        }`}
                      >
                        <span className="block text-[10px] opacity-75">0{idx + 1}</span>
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Order Items & Photos */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-[10px] border border-[#EFE8D8] bg-[#FFFDF7] space-y-2">
                  <p className="text-xs font-black uppercase text-[#8F702E]">Dress Items &amp; Customer Info</p>
                  <p className="text-xs font-bold text-[#080808]">
                    Phone: {activeOrder.customer?.primaryPhone} · Due:{' '}
                    {activeOrder.dueDate ? formatDateDDMMYYYY(activeOrder.dueDate) : '—'}
                  </p>
                  {activeOrder.customer?.fullAddress && (
                    <p className="text-xs text-[#5A4B32]">{activeOrder.customer.fullAddress}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(Array.isArray(activeOrder.itemsJson) ? activeOrder.itemsJson : []).map((it, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-[6px] bg-white border border-[#D6B66B]/60 text-xs font-extrabold text-[#080808]"
                      >
                        {it.label} × {it.quantity}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-[10px] border border-[#EFE8D8] bg-[#FFFDF7] space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black uppercase text-[#8F702E]">
                      Attached Photos ({Array.isArray(activeOrder.photosJson) ? activeOrder.photosJson.length : 0})
                    </p>
                    {Array.isArray(activeOrder.photosJson) && activeOrder.photosJson.length > 0 && (
                      <button
                        type="button"
                        onClick={() => printOrderIntakePhotosSheet(toPrintData(activeOrder))}
                        className="text-[11px] font-extrabold text-[#080808] underline cursor-pointer"
                      >
                        Print 4/Page
                      </button>
                    )}
                  </div>
                  {Array.isArray(activeOrder.photosJson) && activeOrder.photosJson.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {activeOrder.photosJson.map((ph, idx) => (
                        <a
                          key={idx}
                          href={ph.url}
                          target="_blank"
                          rel="noreferrer"
                          className="w-16 h-20 rounded-[6px] overflow-hidden border border-[#D6B66B] bg-black block"
                        >
                          <img src={ph.url} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#5A4B32]">No photos attached.</p>
                  )}
                </div>
              </div>

              {/* Measurements Entry / DB View */}
              <div className="space-y-2.5">
                <p className="text-xs font-black uppercase tracking-wider text-[#5A4B32] flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-[#8F702E]" />
                  <span>
                    {activeOrder.section === 'CHUDIDAR' ? 'Chudidar' : 'Blouse'} Measurements (Saved to Shop DB)
                  </span>
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {(activeOrder.section === 'CHUDIDAR' ? CHUDIDAR_MEAS_FIELDS : BLOUSE_MEAS_FIELDS).map((f) => (
                    <div key={f.key} className="p-2 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] space-y-1">
                      <label className="block text-[10px] font-extrabold uppercase text-[#4A3E2D] text-center truncate">
                        {f.label}
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={measValues[f.key] || ''}
                        onChange={(e) => setMeasValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                        placeholder="—"
                        className="w-full h-9 px-1.5 rounded-[6px] border border-[#D6B66B]/60 bg-white text-center text-sm font-extrabold text-[#080808]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Workshop Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-[#5A4B32] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#8F702E]" />
                  <span>Cutting / Stitching Workshop Notes</span>
                </label>
                <textarea
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Enter cutting instructions, tailor notes, or trial feedback..."
                  className="w-full p-3 rounded-[8px] border border-[#D6B66B]/60 bg-[#FFFDF7] text-xs font-semibold text-[#080808]"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#EFE8D8] bg-[#FFFDF7] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setActiveOrder(null)}
                className="h-10 px-4 rounded-[8px] border border-[#EFE8D8] bg-white text-xs font-bold text-[#4A3E2D] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={savingDetail}
                onClick={() => void saveWorkspaceDetails()}
                className="h-10 px-5 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savingDetail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{savingDetail ? 'Saving...' : 'Save Measurements & Notes'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
