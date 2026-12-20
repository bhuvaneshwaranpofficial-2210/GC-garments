import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Ruler,
  Printer,
  CheckCircle2,
  X,
  Save,
  Loader2,
  Image as ImageIcon,
  PenTool,
  Store,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useOrder } from '../../context/OrderContext';
import { shopApi, type ShopOrderDTO } from '../../services/shopApi';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import {
  printOrderIntakeThreeFold,
  printOrderIntakePhotosSheet,
  printOrderIntakeDrawings,
  type QuickIntakePrintData,
} from '../../components/print/OrderIntakeThreeFoldPrint';

interface ShopOrdersViewProps {
  onOpenOrder?: (order: any) => void;
}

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

export const ShopOrdersView: React.FC<ShopOrdersViewProps> = () => {
  const { showToast } = useOrder();

  const [orders, setOrders] = useState<ShopOrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<'ALL' | 'BLOUSE' | 'CHUDIDAR'>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'Urgent' | 'Normal'>('ALL');
  const [measModalOrder, setMeasModalOrder] = useState<ShopOrderDTO | null>(null);
  const [measValues, setMeasValues] = useState<Record<string, string>>({});
  const [measLoadedFromDb, setMeasLoadedFromDb] = useState(false);
  const [savingMeas, setSavingMeas] = useState(false);

  const loadShopOrders = async () => {
    setLoading(true);
    try {
      const res = await shopApi.listOrders();
      if (res.ok && Array.isArray(res.orders)) {
        setOrders(res.orders);
      }
    } catch {
      // Ignore transient errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadShopOrders();
  }, []);

  const handleQuickStatusUpdate = async (ord: ShopOrderDTO, nextStatus: string) => {
    const res = await shopApi.updateOrder(ord.id, { status: nextStatus });
    if (res.ok && res.order) {
      setOrders((prev) => prev.map((x) => (x.id === ord.id ? res.order! : x)));
      showToast(`Shop Order #${ord.billNumber} moved to ${nextStatus.replace(/_/g, ' ')}.`, 'success');
    } else {
      showToast(res.error || 'Failed to update status.', 'warning');
    }
  };

  const handleDeleteNewOrder = async (ord: ShopOrderDTO) => {
    if (ord.status !== 'NEW') return;
    if (!window.confirm(`Delete Shop Order #${ord.billNumber} (${ord.customer?.customerName})?`)) return;
    const res = await shopApi.deleteOrder(ord.id);
    if (res.ok) {
      setOrders((prev) => prev.filter((x) => x.id !== ord.id));
      showToast(`Deleted Shop Order #${ord.billNumber}.`, 'success');
    } else {
      showToast(res.error || 'Could not delete order.', 'warning');
    }
  };

  const handleQuickPriorityToggle = async (ord: ShopOrderDTO) => {
    const nextPriority = ord.priority === 'Urgent' ? 'Normal' : 'Urgent';
    const res = await shopApi.updateOrder(ord.id, { priority: nextPriority });
    if (res.ok && res.order) {
      setOrders((prev) => prev.map((x) => (x.id === ord.id ? res.order! : x)));
      showToast(
        `Shop Order #${ord.billNumber} priority set to ${nextPriority === 'Urgent' ? 'P1 Urgent' : 'Normal'}.`,
        'success'
      );
    } else {
      showToast(res.error || 'Failed to update priority.', 'warning');
    }
  };

  const filteredOrders = useMemo(() => {
    return orders
      .filter((o) => (sectionFilter === 'ALL' ? true : o.section === sectionFilter))
      .filter((o) => (statusFilter === 'ALL' ? true : o.status === statusFilter))
      .filter((o) => (priorityFilter === 'ALL' ? true : o.priority === priorityFilter))
      .filter((o) => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          String(o.billNumber || '').toLowerCase().includes(q) ||
          String(o.customer?.customerName || '').toLowerCase().includes(q) ||
          String(o.customer?.identification || '').toLowerCase().includes(q) ||
          String(o.customer?.primaryPhone || '').toLowerCase().includes(q) ||
          String(o.shopCustomerId || '').toLowerCase().includes(q) ||
          String(o.customer?.oldRNo || '').toLowerCase().includes(q)
        );
      });
  }, [orders, searchQuery, sectionFilter, statusFilter, priorityFilter]);

  const getDbMeasurements = (ord: ShopOrderDTO): Record<string, string> => {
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

  const openMeasurementsModal = (ord: ShopOrderDTO) => {
    const existing = getDbMeasurements(ord);
    setMeasValues(existing);
    setMeasLoadedFromDb(Object.keys(existing).length > 0);
    setMeasModalOrder(ord);
  };

  const handleSaveMeasurements = async () => {
    if (!measModalOrder) return;
    setSavingMeas(true);
    try {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(measValues)) {
        const trimmed = String(v || '').trim();
        if (trimmed) cleaned[k] = trimmed;
      }

      await shopApi.saveCustomerMeasurements(measModalOrder.shopCustomerId, cleaned, 'in');
      const res = await shopApi.updateOrder(measModalOrder.id, { measurements: cleaned });
      if (res.ok && res.order) {
        setOrders((prev) => prev.map((x) => (x.id === measModalOrder.id ? res.order! : x)));
      } else {
        await loadShopOrders();
      }
      showToast(`Measurements saved to Shop DB for ${measModalOrder.customer?.customerName}.`, 'success');
      setMeasModalOrder(null);
    } catch (err: any) {
      showToast(err?.message || 'Could not save measurements.', 'warning');
    } finally {
      setSavingMeas(false);
    }
  };

  const toPrintData = (ord: ShopOrderDTO): QuickIntakePrintData => {
    const allMedia = Array.isArray(ord.photosJson) ? ord.photosJson : [];
    const regularPhotos = allMedia.filter((m) => !m.isDrawing);
    const drawingPanels = allMedia
      .filter((m) => Boolean(m.isDrawing) && Boolean(m.url))
      .map((m, idx) => ({ label: m.label || `Sketch ${idx + 1}`, dataUrl: m.url }));
    return {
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
      photos: regularPhotos,
      textNotes: ord.notes || undefined,
      drawingPanels,
    };
  };

  return (
    <div className="w-full px-3 sm:px-5 py-4 space-y-4">
      {/* Header */}
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#080808] text-[#D6B66B] flex items-center justify-center">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#080808]">Shop Order Management</h1>
            <p className="text-xs font-semibold text-[#5A4B32]">
              Shop Orders Ledger — {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadShopOrders()}
            className="h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <div className="inline-flex rounded-[8px] border border-[#EFE8D8] p-0.5 bg-[#FFFDF7] text-xs font-extrabold">
            {(['ALL', 'BLOUSE', 'CHUDIDAR'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSectionFilter(tab)}
                className={`px-3 py-1.5 rounded-[6px] cursor-pointer ${
                  sectionFilter === tab ? 'bg-[#080808] text-[#D6B66B]' : 'text-[#4A3E2D]'
                }`}
              >
                {tab === 'ALL' ? 'All' : tab === 'BLOUSE' ? 'Blouse' : 'Chudidar'}
              </button>
            ))}
          </div>

          <div className="relative w-64">
            <Search className="w-4 h-4 text-[#8F702E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Bill, Name, Phone, R.NO..."
              className="w-full h-10 !pl-9 pr-3 rounded-[8px] border border-[#D6B66B]/60 bg-[#FFFDF7] text-xs font-bold"
            />
          </div>
        </div>
      </div>

      {/* Workflow Stage & Priority Filters */}
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'NEW', 'IN_CUTTING', 'IN_STITCHING', 'READY_FOR_TRIAL', 'DELIVERED', 'COMPLETED'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-[7px] text-[11px] font-extrabold cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#080808] text-[#D6B66B]'
                    : 'bg-[#FFFDF7] text-[#4A3E2D] border border-[#EFE8D8] hover:bg-[#FAF4EB]'
                }`}
              >
                {st === 'ALL' ? 'All Stages' : st.replace(/_/g, ' ')}
              </button>
            )
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {(['ALL', 'Urgent', 'Normal'] as const).map((pr) => (
            <button
              key={pr}
              type="button"
              onClick={() => setPriorityFilter(pr)}
              className={`px-3 py-1.5 rounded-[7px] text-[11px] font-extrabold cursor-pointer ${
                priorityFilter === pr
                  ? 'bg-rose-700 text-white'
                  : 'bg-[#FFFDF7] text-[#4A3E2D] border border-[#EFE8D8]'
              }`}
            >
              {pr === 'ALL' ? 'All Priorities' : pr === 'Urgent' ? 'P1 Urgent' : 'Normal'}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] overflow-x-auto shadow-xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#080808] text-[#D6B66B] uppercase text-[11px] font-extrabold">
              <th className="py-3 px-3.5">Bill No</th>
              <th className="py-3 px-3.5">Customer</th>
              <th className="py-3 px-3.5">Type</th>
              <th className="py-3 px-3.5">R.NO / Old R.No</th>
              <th className="py-3 px-3.5">Section &amp; Items</th>
              <th className="py-3 px-3.5">Due Date</th>
              <th className="py-3 px-3.5">Workflow &amp; Priority</th>
              <th className="py-3 px-3.5">Measurements</th>
              <th className="py-3 px-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {loading ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-sm font-semibold text-[#5A4B32]">
                  Loading Shop Orders...
                </td>
              </tr>
            ) : filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-sm font-semibold text-[#5A4B32]">
                  No Shop Orders yet. Use <strong>+ Order Intake</strong> in the sidebar to create one.
                </td>
              </tr>
            ) : (
              filteredOrders.map((ord) => {
                const dbMeas = getDbMeasurements(ord);
                const hasMeas = Object.keys(dbMeas).length > 0;
                const photoCount = Array.isArray(ord.photosJson) ? ord.photosJson.length : 0;
                const itemsSummary = (Array.isArray(ord.itemsJson) ? ord.itemsJson : [])
                  .filter((g) => (Number(g.quantity) || 0) > 0)
                  .map((g) => `${g.label} ×${g.quantity}`)
                  .join(', ');

                return (
                  <tr key={ord.id} className="hover:bg-[#FFFDF7]">
                    <td className="py-3 px-3.5 font-black text-[#080808] whitespace-nowrap">
                      #{ord.billNumber}
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-extrabold text-[#080808]">
                        {ord.customer?.customerName || 'Customer'}
                        {ord.customer?.identification ? (
                          <span className="text-[#8F702E] ml-1">({ord.customer.identification})</span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-[#5A4B32]">{ord.customer?.primaryPhone}</div>
                    </td>
                    <td className="py-3 px-3.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                          ord.customerIntakeType === 'EXISTING'
                            ? 'bg-[#EEF2FF] text-[#1E3A8A] border-[#C7D2FE]'
                            : 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                        }`}
                      >
                        {ord.customerIntakeType === 'EXISTING' ? 'Existing' : 'New'}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 font-bold text-[#080808] whitespace-nowrap">
                      <div>{ord.shopCustomerId}</div>
                      {ord.customer?.oldRNo && (
                        <div className="text-[10px] text-[#8F702E]">Old: {ord.customer.oldRNo}</div>
                      )}
                    </td>
                    <td className="py-3 px-3.5 max-w-[260px]">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold uppercase mr-1.5 ${
                          ord.section === 'CHUDIDAR'
                            ? 'bg-blue-50 text-blue-800 border border-blue-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                      >
                        {ord.section === 'CHUDIDAR' ? 'Chudidar' : 'Blouse'}
                      </span>
                      <span className="text-[#080808] font-semibold">{itemsSummary || '—'}</span>
                    </td>
                    <td className="py-3 px-3.5 font-bold text-[#080808] whitespace-nowrap">
                      {ord.dueDate ? formatDateDDMMYYYY(ord.dueDate) : '—'}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <select
                          value={ord.status || 'NEW'}
                          onChange={(e) => void handleQuickStatusUpdate(ord, e.target.value)}
                          className="h-7 px-2 rounded-[6px] border border-[#D6B66B]/70 bg-[#FFFDF7] text-[11px] font-extrabold text-[#080808] cursor-pointer"
                        >
                          <option value="NEW">NEW</option>
                          <option value="IN_CUTTING">IN CUTTING</option>
                          <option value="IN_STITCHING">IN STITCHING</option>
                          <option value="READY_FOR_TRIAL">READY FOR TRIAL</option>
                          <option value="DELIVERED">DELIVERED</option>
                          <option value="COMPLETED">COMPLETED</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleQuickPriorityToggle(ord)}
                          className={`px-2 py-1 rounded text-[10px] font-extrabold uppercase cursor-pointer border ${
                            ord.priority === 'Urgent'
                              ? 'bg-rose-100 text-rose-800 border-rose-300'
                              : 'bg-[#FAF4EB] text-[#5A4B32] border-[#EFE8D8]'
                          }`}
                          title="Click to toggle P1 Urgent / Normal priority"
                        >
                          {ord.priority === 'Urgent' ? 'P1' : 'Normal'}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border ${
                          hasMeas
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-amber-50 text-amber-800 border-amber-300'
                        }`}
                      >
                        {hasMeas ? 'Done (Saved)' : 'Pending'}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openMeasurementsModal(ord)}
                          className="h-8 px-2.5 rounded-[6px] bg-[#080808] text-[#D6B66B] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Ruler className="w-3.5 h-3.5" />
                          <span>Measurements</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => printOrderIntakeThreeFold(toPrintData(ord))}
                          className="h-8 px-2.5 rounded-[6px] border border-[#EFE8D8] bg-white hover:bg-[#FAF4EB] text-[#080808] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Print Three-Fold Form"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>3-Fold</span>
                        </button>
                        {photoCount > 0 && (
                          <button
                            type="button"
                            onClick={() => printOrderIntakePhotosSheet(toPrintData(ord))}
                            className="h-8 px-2.5 rounded-[6px] border border-[#EFE8D8] bg-white hover:bg-[#FAF4EB] text-[#080808] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="Print Photos (4/Page)"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>{photoCount}</span>
                          </button>
                        )}
                        {(Array.isArray(ord.photosJson) ? ord.photosJson.filter((m) => m.isDrawing).length : 0) > 0 && (
                          <button
                            type="button"
                            onClick={() => printOrderIntakeDrawings(toPrintData(ord))}
                            className="h-8 px-2.5 rounded-[6px] border border-[#C5A059] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#080808] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="Print Design Sketches (A6 / A4 4-in-1)"
                          >
                            <PenTool className="w-3.5 h-3.5 text-[#8F702E]" />
                            <span>{ord.photosJson!.filter((m) => m.isDrawing).length}</span>
                          </button>
                        )}
                        {ord.status === 'NEW' && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteNewOrder(ord)}
                            className="h-8 px-2.5 rounded-[6px] border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="Delete order (allowed only before production starts)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* MEASUREMENTS ENTRY / DB VIEW MODAL */}
      {measModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-[14px] border-2 border-[#D6B66B] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#080808] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D6B66B]">
                  {measModalOrder.section === 'CHUDIDAR' ? 'Chudidar' : 'Blouse'} Measurements — #
                  {measModalOrder.billNumber}
                </p>
                <h3 className="text-base font-black">
                  {measModalOrder.customer?.customerName} ({measModalOrder.shopCustomerId})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMeasModalOrder(null)}
                className="w-8 h-8 rounded-[8px] bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {measLoadedFromDb ? (
                <div className="px-3.5 py-2.5 rounded-[8px] bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Loaded existing saved measurements from Shop DB. You can review or update them below.</span>
                </div>
              ) : (
                <div className="px-3.5 py-2.5 rounded-[8px] bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold">
                  No saved measurements in Shop DB yet. Enter measurements below and click Save.
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {(measModalOrder.section === 'CHUDIDAR'
                  ? CHUDIDAR_MEAS_FIELDS
                  : BLOUSE_MEAS_FIELDS
                ).map((field) => (
                  <div
                    key={field.key}
                    className="p-2.5 rounded-[10px] border border-[#EFE8D8] bg-[#FFFDF7] space-y-1"
                  >
                    <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] text-center">
                      {field.label}
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={measValues[field.key] || ''}
                      onChange={(e) =>
                        setMeasValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder="—"
                      className="w-full h-10 px-2 rounded-[8px] border border-[#D6B66B]/70 bg-white text-center text-base font-extrabold text-[#080808] focus:outline-none focus:border-[#080808]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#EFE8D8] bg-[#FFFDF7] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setMeasModalOrder(null)}
                className="h-10 px-4 rounded-[8px] border border-[#EFE8D8] bg-white text-xs font-bold text-[#4A3E2D] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingMeas}
                onClick={() => void handleSaveMeasurements()}
                className="h-10 px-5 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savingMeas ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{savingMeas ? 'Saving...' : 'Save Measurements'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
