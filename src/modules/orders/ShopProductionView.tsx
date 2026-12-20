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
} from 'lucide-react';
import { useOrder } from '../../context/OrderContext';
import { shopApi, type ShopOrderDTO } from '../../services/shopApi';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import {
  printOrderIntakeThreeFold,
  printOrderIntakePhotosSheet,
  type QuickIntakePrintData,
} from '../../components/print/OrderIntakeThreeFoldPrint';

type ProdTab = 'CUTTING' | 'STITCHING' | 'READY_DELIVERY';

export const ShopProductionView: React.FC = () => {
  const { showToast } = useOrder();
  const [orders, setOrders] = useState<ShopOrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ProdTab>('CUTTING');
  const [searchQuery, setSearchQuery] = useState('');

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

  const advanceStage = async (ord: ShopOrderDTO, nextStatus: string, label: string) => {
    const res = await shopApi.updateOrder(ord.id, { status: nextStatus });
    if (res.ok && res.order) {
      setOrders((prev) => prev.map((x) => (x.id === ord.id ? res.order! : x)));
      showToast(`Order #${ord.billNumber} → ${label}`, 'success');
    } else {
      showToast(res.error || 'Could not update stage.', 'warning');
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

  const counts = useMemo(
    () => ({
      cutting: orders.filter((o) => o.status === 'NEW' || o.status === 'IN_CUTTING').length,
      stitching: orders.filter((o) => o.status === 'IN_STITCHING').length,
      ready: orders.filter(
        (o) => o.status === 'READY_FOR_TRIAL' || o.status === 'DELIVERED' || o.status === 'COMPLETED'
      ).length,
    }),
    [orders]
  );

  const visibleOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders
      .filter((o) => {
        if (activeTab === 'CUTTING') return o.status === 'NEW' || o.status === 'IN_CUTTING';
        if (activeTab === 'STITCHING') return o.status === 'IN_STITCHING';
        return o.status === 'READY_FOR_TRIAL' || o.status === 'DELIVERED' || o.status === 'COMPLETED';
      })
      .filter((o) => {
        if (!q) return true;
        return (
          String(o.billNumber || '').toLowerCase().includes(q) ||
          String(o.customer?.customerName || '').toLowerCase().includes(q) ||
          String(o.customer?.primaryPhone || '').toLowerCase().includes(q) ||
          String(o.shopCustomerId || '').toLowerCase().includes(q)
        );
      });
  }, [orders, activeTab, searchQuery]);

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="bg-[#080808] text-white rounded-[14px] p-5 border border-[#D6B66B]/40 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#D6B66B]">
            Shop Production Workflow (`shop_orders`)
          </p>
          <h1 className="text-xl sm:text-2xl font-black mt-0.5">
            Shop Cutting, Stitching &amp; Delivery
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="relative w-60">
            <Search className="w-4 h-4 text-[#D6B66B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Bill, Name, Phone..."
              className="w-full h-10 !pl-9 pr-3 rounded-[8px] bg-white/10 border border-[#D6B66B]/40 text-white placeholder:text-white/60 text-xs font-bold"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadOrders()}
            className="h-10 px-3.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Stage Tabs */}
      <div className="grid grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('CUTTING')}
          className={`p-4 rounded-[12px] border-2 text-left transition-all cursor-pointer flex items-center justify-between ${
            activeTab === 'CUTTING'
              ? 'bg-[#080808] text-[#D6B66B] border-[#D6B66B]'
              : 'bg-white text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Scissors className="w-5 h-5" />
            <div>
              <p className="text-sm font-black">1. Cutting Queue</p>
              <p className="text-[11px] opacity-80">New &amp; In Cutting</p>
            </div>
          </div>
          <span className="text-xl font-black">{counts.cutting}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('STITCHING')}
          className={`p-4 rounded-[12px] border-2 text-left transition-all cursor-pointer flex items-center justify-between ${
            activeTab === 'STITCHING'
              ? 'bg-[#080808] text-[#D6B66B] border-[#D6B66B]'
              : 'bg-white text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5" />
            <div>
              <p className="text-sm font-black">2. Stitching Queue</p>
              <p className="text-[11px] opacity-80">In Stitching</p>
            </div>
          </div>
          <span className="text-xl font-black">{counts.stitching}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('READY_DELIVERY')}
          className={`p-4 rounded-[12px] border-2 text-left transition-all cursor-pointer flex items-center justify-between ${
            activeTab === 'READY_DELIVERY'
              ? 'bg-[#080808] text-[#D6B66B] border-[#D6B66B]'
              : 'bg-white text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <PackageCheck className="w-5 h-5" />
            <div>
              <p className="text-sm font-black">3. Ready &amp; Delivery</p>
              <p className="text-[11px] opacity-80">Trial, Delivered &amp; Done</p>
            </div>
          </div>
          <span className="text-xl font-black">{counts.ready}</span>
        </button>
      </div>

      {/* Production Cards */}
      <div className="space-y-3">
        {loading ? (
          <div className="bg-white rounded-[12px] border border-[#EFE8D8] p-10 text-center text-sm font-semibold text-[#5A4B32]">
            Loading Shop Production Queue...
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="bg-white rounded-[12px] border border-[#EFE8D8] p-10 text-center text-sm font-semibold text-[#5A4B32]">
            No shop orders in this stage.
          </div>
        ) : (
          visibleOrders.map((ord) => {
            const itemsSummary = (Array.isArray(ord.itemsJson) ? ord.itemsJson : [])
              .filter((i) => i.quantity > 0)
              .map((i) => `${i.label} ×${i.quantity}`)
              .join(', ');
            const photoCount = Array.isArray(ord.photosJson) ? ord.photosJson.length : 0;
            const measCount =
              ord.measurementsJson && typeof ord.measurementsJson === 'object'
                ? Object.keys(ord.measurementsJson).length
                : ord.customer?.measurements?.measurementsJson
                  ? Object.keys(ord.customer.measurements.measurementsJson).length
                  : 0;

            return (
              <div
                key={ord.id}
                className="bg-white rounded-[12px] border-2 border-[#EFE8D8] p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs"
              >
                <div className="space-y-1 min-w-0">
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
                    <span className="px-2 py-0.5 rounded bg-[#FAF4EB] border border-[#D6B66B]/60 text-[10px] font-extrabold text-[#080808]">
                      {ord.status.replace(/_/g, ' ')}
                    </span>
                    {ord.priority === 'Urgent' && (
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-extrabold inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> P1 URGENT
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-extrabold text-[#080808]">
                    {ord.customer?.customerName}{' '}
                    <span className="text-xs font-bold text-[#8F702E]">
                      · R.NO: {ord.shopCustomerId}
                      {ord.customer?.oldRNo ? ` (Old: ${ord.customer.oldRNo})` : ''} · {ord.customer?.primaryPhone}
                    </span>
                  </p>
                  <p className="text-xs font-semibold text-[#5A4B32]">
                    Items: <strong className="text-[#080808]">{itemsSummary || '—'}</strong> · Due:{' '}
                    <strong className="text-rose-700">{ord.dueDate ? formatDateDDMMYYYY(ord.dueDate) : '—'}</strong> ·
                    Measurements: <strong>{measCount > 0 ? `${measCount} saved` : 'Pending'}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => printOrderIntakeThreeFold(toPrintData(ord))}
                    className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#FAF4EB] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>3-Fold</span>
                  </button>
                  {photoCount > 0 && (
                    <button
                      type="button"
                      onClick={() => printOrderIntakePhotosSheet(toPrintData(ord))}
                      className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#FAF4EB] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{photoCount} Photos</span>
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
                      <span>Ready for Trial / Delivery</span>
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
                      <span>Complete Order</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
