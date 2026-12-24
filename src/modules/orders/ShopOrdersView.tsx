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
  Store,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useOrder } from '../../context/OrderContext';
import { shopApi, type ShopOrderDTO } from '../../services/shopApi';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { printHtmlDocument } from '../../utils/printHtmlDocument';
import {
  printOrderIntakeThreeFold,
  printOrderIntakePhotosSheet,
  printOrderIntakeDrawings,
  type QuickIntakePrintData,
} from '../../components/print/OrderIntakeThreeFoldPrint';
import { printShopBill } from '../../components/print/ShopBillPrint';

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
  const [dateType, setDateType] = useState<'ORDER_DATE' | 'DUE_DATE'>('ORDER_DATE');
  const [dateFilter, setDateFilter] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'LAST_7' | 'CUSTOM' | 'RANGE'>('ALL');
  const [customDate, setCustomDate] = useState<string>('');
  const [rangeFrom, setRangeFrom] = useState<string>('');
  const [rangeTo, setRangeTo] = useState<string>('');
  const [sortBy, setSortBy] = useState<'NEWEST' | 'OLDEST' | 'DUE_SOON' | 'NAME_AZ'>('NEWEST');
  const [measModalOrder, setMeasModalOrder] = useState<ShopOrderDTO | null>(null);
  const [measValues, setMeasValues] = useState<Record<string, string>>({});
  const [measLoadedFromDb, setMeasLoadedFromDb] = useState(false);
  const [savingMeas, setSavingMeas] = useState(false);
  const [stitchModalOrder, setStitchModalOrder] = useState<ShopOrderDTO | null>(null);
  const [stitchTailorName, setStitchTailorName] = useState('');
  const [stitchBranchName, setStitchBranchName] = useState('');
  const [savingStitch, setSavingStitch] = useState(false);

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
    if (nextStatus === 'IN_STITCHING') {
      setStitchTailorName('');
      setStitchBranchName('');
      setStitchModalOrder(ord);
      return;
    }
    const res = await shopApi.updateOrder(ord.id, { status: nextStatus });
    if (res.ok && res.order) {
      setOrders((prev) => prev.map((x) => (x.id === ord.id ? res.order! : x)));
      showToast(`Shop Order #${ord.billNumber} moved to ${nextStatus.replace(/_/g, ' ')}.`, 'success');
    } else {
      showToast(res.error || 'Failed to update status.', 'warning');
    }
  };

  const handleConfirmSendForStitching = async () => {
    if (!stitchModalOrder) return;
    const tName = stitchTailorName.trim();
    const bName = stitchBranchName.trim();
    if (!tName && !bName) {
      showToast('Please enter either Tailor Name or Branch Name.', 'warning');
      return;
    }
    setSavingStitch(true);
    try {
      const tagParts = [tName ? `Tailor: ${tName}` : '', bName ? `Branch: ${bName}` : ''].filter(Boolean);
      const stitchTag = `[Stitching — ${tagParts.join(' / ')}]`;
      const existingNotes = String(stitchModalOrder.notes || '')
        .replace(/\[Stitching — [^\]]+\]\s*/g, '')
        .trim();
      const nextNotes = existingNotes ? `${stitchTag}\n${existingNotes}` : stitchTag;

      const res = await shopApi.updateOrder(stitchModalOrder.id, {
        status: 'IN_STITCHING',
        notes: nextNotes,
      });
      if (res.ok && res.order) {
        setOrders((prev) => prev.map((x) => (x.id === stitchModalOrder.id ? res.order! : x)));
        showToast(`Order #${stitchModalOrder.billNumber} sent for stitching (${tagParts.join(' / ')}).`, 'success');
        setStitchModalOrder(null);
      } else {
        showToast(res.error || 'Failed to assign stitching.', 'warning');
      }
    } finally {
      setSavingStitch(false);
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

  const normalizeIsoDay = (raw?: string): string => {
    const s = String(raw || '').trim();
    if (!s) return '';
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
    const dmy = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
    if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    const parsed = Date.parse(s);
    if (Number.isFinite(parsed)) return new Date(parsed).toISOString().slice(0, 10);
    return '';
  };

  const getOrderFilterDay = (o: ShopOrderDTO): string =>
    dateType === 'DUE_DATE' ? normalizeIsoDay(o.dueDate) : normalizeIsoDay(o.createdAt);

  const matchesSelectedDateFilter = (o: ShopOrderDTO): boolean => {
    if (dateFilter === 'ALL') return true;
    const targetDay = getOrderFilterDay(o);
    if (!targetDay) return false;
    const todayStr = new Date().toISOString().slice(0, 10);
    const yesterdayStr = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
    const sevenDaysAgoStr = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
    const nextSevenDaysStr = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);

    if (dateFilter === 'TODAY') return targetDay === todayStr;
    if (dateFilter === 'YESTERDAY') return targetDay === yesterdayStr;
    if (dateFilter === 'LAST_7') {
      return dateType === 'DUE_DATE'
        ? targetDay >= todayStr && targetDay <= nextSevenDaysStr
        : targetDay >= sevenDaysAgoStr && targetDay <= todayStr;
    }
    if (dateFilter === 'CUSTOM' && customDate) return targetDay === customDate;
    if (dateFilter === 'RANGE') {
      if (rangeFrom && targetDay < rangeFrom) return false;
      if (rangeTo && targetDay > rangeTo) return false;
      return true;
    }
    return true;
  };

  const filteredOrders = useMemo(() => {
    const list = orders
      .filter((o) => (sectionFilter === 'ALL' ? true : o.section === sectionFilter))
      .filter((o) => (statusFilter === 'ALL' ? true : (o.status || 'NEW') === statusFilter))
      .filter((o) => (priorityFilter === 'ALL' ? true : o.priority === priorityFilter))
      .filter((o) => matchesSelectedDateFilter(o))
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

    const parseDateMs = (raw?: string): number => {
      const s = String(raw || '').trim();
      if (!s) return Number.MAX_SAFE_INTEGER;
      const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (iso) return Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
      const dmy = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
      if (dmy) return Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      const parsed = Date.parse(s);
      return Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER;
    };

    return [...list].sort((a, b) => {
      if (sortBy === 'OLDEST') return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
      if (sortBy === 'DUE_SOON') {
        const diff = parseDateMs(a.dueDate) - parseDateMs(b.dueDate);
        return diff !== 0 ? diff : String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
      }
      if (sortBy === 'NAME_AZ') {
        return String(a.customer?.customerName || '').localeCompare(String(b.customer?.customerName || ''));
      }
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }, [orders, searchQuery, sectionFilter, statusFilter, priorityFilter, dateType, dateFilter, customDate, rangeFrom, rangeTo, sortBy]);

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
    const rawNotes = String(ord.notes || '');
    const [fold2Part, fold3Part] = rawNotes.split('\n---FOLD3---\n');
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
      phones: [
        ord.customer?.primaryPhone || '',
        ord.customer?.secondaryPhone || '',
        ...(Array.isArray(ord.customer?.additionalPhonesJson) ? ord.customer.additionalPhonesJson : []),
        ...(Array.isArray(ord.customer?.additionalPhones) ? ord.customer.additionalPhones : []),
      ]
        .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
        .slice(0, 5),
      address: ord.customer?.fullAddress || '',
      section: ord.section === 'CHUDIDAR' ? 'CHUDIDAR' : 'BLOUSE',
      items: Array.isArray(ord.itemsJson) ? ord.itemsJson : [],
      photos: regularPhotos,
      textNotes: fold2Part?.trim() || undefined,
      fold3Notes: fold3Part?.trim() || undefined,
      drawingPanels,
      measurements: getDbMeasurements(ord),
      measurementUnit: ord.customer?.measurements?.unit === 'cm' ? 'cm' : 'in',
    };
  };

  const printDateWiseOrdersReport = (mode: 'THIS_WEEK' | 'COMPLETED' | 'FILTERED') => {
    const now = Date.now();
    const weekAgo = now - 7 * 86400_000;

    let reportTitle = 'SHOP ORDERS REPORT (DATE-WISE)';
    let targetList: ShopOrderDTO[] = [];

    const dateTypeLabel = dateType === 'DUE_DATE' ? 'BY DUE DATE' : 'BY ORDER DATE';
    if (mode === 'COMPLETED') {
      reportTitle = 'COMPLETED & DELIVERED SHOP ORDERS (DATE-WISE)';
      targetList = orders.filter((o) => o.status === 'DELIVERED' || o.status === 'COMPLETED');
    } else if (mode === 'THIS_WEEK') {
      reportTitle = 'THIS WEEK SHOP ORDERS (LAST 7 DAYS — DATE-WISE)';
      targetList = orders.filter((o) => {
        const ts = Date.parse(o.createdAt || '');
        return Number.isFinite(ts) && ts >= weekAgo;
      });
    } else {
      if (dateFilter === 'RANGE' && (rangeFrom || rangeTo)) {
        const fromTxt = rangeFrom ? formatDateDDMMYYYY(rangeFrom) : 'Start';
        const toTxt = rangeTo ? formatDateDDMMYYYY(rangeTo) : 'Today';
        reportTitle = `SHOP ORDERS (${fromTxt} TO ${toTxt} — ${dateTypeLabel})`;
      } else if (dateFilter === 'CUSTOM' && customDate) {
        reportTitle = `SHOP ORDERS (${formatDateDDMMYYYY(customDate)} — ${dateTypeLabel})`;
      } else {
        reportTitle = `FILTERED SHOP ORDERS (${dateTypeLabel})`;
      }
      targetList = filteredOrders;
    }

    const sorted = [...targetList].sort((a, b) =>
      getOrderFilterDay(a).localeCompare(getOrderFilterDay(b))
    );

    const groups = new Map<string, ShopOrderDTO[]>();
    for (const o of sorted) {
      const day = getOrderFilterDay(o) || 'Unknown Date';
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day)!.push(o);
    }

    const esc = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const totalPieces = sorted.reduce(
      (sum, o) =>
        sum +
        (Array.isArray(o.itemsJson)
          ? o.itemsJson.reduce((s, it) => s + (Number(it.quantity) || 0), 0)
          : 0),
      0
    );

    const sectionsHtml =
      groups.size === 0
        ? `<p style="text-align:center;padding:12mm;color:#555;font-weight:700;">No orders found for this selection.</p>`
        : Array.from(groups.entries())
            .map(([day, list]) => {
              const displayDay = day !== 'Unknown Date' ? formatDateDDMMYYYY(day) : day;
              const rows = list
                .map((o, i) => {
                  const itemsStr = (Array.isArray(o.itemsJson) ? o.itemsJson : [])
                    .filter((it) => (Number(it.quantity) || 0) > 0)
                    .map((it) => `${it.label} ×${it.quantity}`)
                    .join(', ');
                  const stitchMatch = String(o.notes || '').match(/\[Stitching — ([^\]]+)\]/);
                  const statusLabel = (o.status || 'NEW').replace(/_/g, ' ');
                  return `<tr>
                    <td style="text-align:center;font-weight:700;">${i + 1}</td>
                    <td style="font-weight:900;">#${esc(o.billNumber)}</td>
                    <td><strong>${esc(o.customer?.customerName || 'Customer')}</strong>${
                    o.customer?.identification ? ` (${esc(o.customer.identification)})` : ''
                  }<br/><span style="font-size:8pt;color:#444;">${esc(o.customer?.primaryPhone || '')} · R.NO: ${esc(
                    o.shopCustomerId
                  )}</span></td>
                    <td style="text-align:center;font-weight:900;">${esc(o.section === 'CHUDIDAR' ? 'Kurthi' : 'Blouse')}</td>
                    <td style="text-align:center;font-weight:700;">${esc(
                      o.dueDate ? formatDateDDMMYYYY(o.dueDate) : '—'
                    )}</td>
                    <td style="font-weight:800;">${esc(statusLabel)}${
                    stitchMatch ? `<br/><span style="font-size:7.5pt;color:#7c5812;">${esc(stitchMatch[1])}</span>` : ''
                  }</td>
                  </tr>`;
                })
                .join('');

              return `
                <div class="date-block">
                  <div class="date-hdr">DATE: ${esc(displayDay)} — ${list.length} ${
                list.length === 1 ? 'Order' : 'Orders'
              }</div>
                  <table>
                    <thead>
                      <tr>
                        <th style="width:7%;">S.No</th>
                        <th style="width:16%;">Bill No</th>
                        <th style="width:30%;">Customer &amp; Phone</th>
                        <th style="width:15%;text-align:center;">Order Type</th>
                        <th style="width:14%;text-align:center;">Due Date</th>
                        <th style="width:18%;">Stage</th>
                      </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                  </table>
                </div>`;
            })
            .join('');

    const printedOn = formatDateDDMMYYYY(new Date().toISOString().slice(0, 10));
    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(reportTitle)} — Giriraj City Garments</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 9pt; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #111; padding-bottom: 2.5mm; margin-bottom: 4mm; }
    .brand { font-size: 13pt; font-weight: 900; letter-spacing: 0.4px; }
    .sub { font-size: 9.5pt; font-weight: 800; color: #8b0000; margin-top: 1mm; }
    .meta { text-align: right; font-size: 8.5pt; color: #333; line-height: 1.4; }
    .date-block { margin-bottom: 5mm; page-break-inside: avoid; }
    .date-hdr { background: #111; color: #d6b66b; font-weight: 900; font-size: 9pt; padding: 1.5mm 2.5mm; letter-spacing: 0.4px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #222; padding: 1.4mm 1.8mm; text-align: left; vertical-align: top; }
    th { background: #f4efe4; font-size: 8pt; font-weight: 900; text-transform: uppercase; }
    td { font-size: 8.5pt; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <div class="brand">GIRIRAJ CITY GARMENTS</div>
      <div class="sub">${esc(reportTitle)}</div>
    </div>
    <div class="meta">
      <strong>Printed:</strong> ${esc(printedOn)}<br/>
      <strong>Total Orders:</strong> ${sorted.length} · <strong>Total Pieces:</strong> ${totalPieces}
    </div>
  </div>
  ${sectionsHtml}
</body>
</html>`;

    printHtmlDocument(html);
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

      {/* 11-Stage Shop Order Tracking Pipeline & Priority Filters (60+ Senior-Friendly Large Touch Targets) */}
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] px-4 py-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'ALL', label: 'All Stages' },
              { key: 'NEW', label: '01. Order Intake' },
              { key: 'ORDER_CONFIRMED', label: '02. Order Confirmed' },
              { key: 'IN_CUTTING', label: '03. Went for Cutting' },
              { key: 'CUTTING_COMPLETED', label: '04. Cutting Completed' },
              { key: 'IN_STITCHING', label: '05. Went for Stitching' },
              { key: 'STITCHING_COMPLETED', label: '06. Stitching Completed' },
              { key: 'QC', label: '07. QC' },
              { key: 'QC_VERIFIED', label: '08. QC Verified' },
              { key: 'READY_FOR_DELIVERY', label: '09. Ready for Delivery' },
              { key: 'DISPATCHED', label: '10. Dispatched' },
              { key: 'DELIVERED', label: '11. Delivered' },
            ] as const
          ).map((st) => {
            const dateScoped = orders.filter((o) => matchesSelectedDateFilter(o));
            const count =
              st.key === 'ALL'
                ? dateScoped.length
                : dateScoped.filter((o) => (o.status || 'NEW') === st.key).length;
            return (
              <button
                key={st.key}
                type="button"
                onClick={() => setStatusFilter(st.key)}
                className={`h-10 px-3.5 rounded-[8px] text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                  statusFilter === st.key
                    ? 'bg-[#080808] text-[#D6B66B] shadow-sm'
                    : 'bg-[#FFFDF7] text-[#332B1E] border border-[#E5DEC9] hover:bg-[#FAF4EB]'
                }`}
              >
                <span>{st.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                    statusFilter === st.key
                      ? 'bg-[#D6B66B]/20 text-[#D6B66B]'
                      : 'bg-[#EFE8D8] text-[#5A4B32]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F4EFE4]">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dateType}
              onChange={(e) => setDateType(e.target.value as 'ORDER_DATE' | 'DUE_DATE')}
              aria-label="Date Type"
              className="h-9 px-2.5 rounded-[8px] border-2 border-[#D6B66B] bg-[#FFFDF7] text-xs font-extrabold text-[#080808] cursor-pointer"
            >
              <option value="ORDER_DATE">Date Type: Order Date</option>
              <option value="DUE_DATE">Date Type: Due Date</option>
            </select>
            {(
              [
                { key: 'ALL', label: 'All Dates' },
                { key: 'TODAY', label: 'Today' },
                { key: 'YESTERDAY', label: 'Yesterday' },
                { key: 'LAST_7', label: dateType === 'DUE_DATE' ? 'Next 7 Days' : 'Last 7 Days' },
                { key: 'CUSTOM', label: 'Pick Date' },
                { key: 'RANGE', label: 'Date Range' },
              ] as const
            ).map((df) => (
              <button
                key={df.key}
                type="button"
                onClick={() => setDateFilter(df.key)}
                className={`h-9 px-3 rounded-[8px] text-xs font-extrabold cursor-pointer ${
                  dateFilter === df.key
                    ? 'bg-[#080808] text-[#D6B66B]'
                    : 'bg-[#FFFDF7] text-[#4A3E2D] border border-[#EFE8D8]'
                }`}
              >
                {df.label}
              </button>
            ))}
            {dateFilter === 'CUSTOM' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="h-9 px-2.5 rounded-[8px] border-2 border-[#D6B66B] bg-white text-xs font-bold text-[#080808]"
                />
                <button
                  type="button"
                  onClick={() => printDateWiseOrdersReport('FILTERED')}
                  className="h-9 px-3 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Order List ({filteredOrders.length})</span>
                </button>
              </div>
            )}
            {dateFilter === 'RANGE' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#5A4B32]">From</span>
                <input
                  type="date"
                  value={rangeFrom}
                  onChange={(e) => setRangeFrom(e.target.value)}
                  className="h-9 px-2.5 rounded-[8px] border-2 border-[#D6B66B] bg-white text-xs font-bold text-[#080808]"
                />
                <span className="text-[11px] font-bold text-[#5A4B32]">To</span>
                <input
                  type="date"
                  value={rangeTo}
                  onChange={(e) => setRangeTo(e.target.value)}
                  className="h-9 px-2.5 rounded-[8px] border-2 border-[#D6B66B] bg-white text-xs font-bold text-[#080808]"
                />
                <button
                  type="button"
                  onClick={() => printDateWiseOrdersReport('FILTERED')}
                  className="h-9 px-3 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Order List ({filteredOrders.length})</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5A4B32]">Priority:</span>
            {(['ALL', 'Urgent', 'Normal'] as const).map((pr) => (
              <button
                key={pr}
                type="button"
                onClick={() => setPriorityFilter(pr)}
                className={`h-9 px-3 rounded-[8px] text-xs font-extrabold cursor-pointer ${
                  priorityFilter === pr
                    ? 'bg-rose-700 text-white'
                    : 'bg-[#FFFDF7] text-[#4A3E2D] border border-[#EFE8D8]'
                }`}
              >
                {pr === 'ALL' ? 'All' : pr === 'Urgent' ? 'P1 Urgent' : 'Normal'}
              </button>
            ))}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="h-9 px-3 rounded-[8px] border border-[#D6B66B] bg-[#FFFDF7] text-xs font-extrabold text-[#080808] cursor-pointer"
              aria-label="Sort orders"
            >
              <option value="NEWEST">Sort: Newest First</option>
              <option value="OLDEST">Sort: Oldest First</option>
              <option value="DUE_SOON">Sort: Due Date (Soonest)</option>
              <option value="NAME_AZ">Sort: Customer Name (A–Z)</option>
            </select>
          </div>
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
              <th className="py-3 px-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-sm font-semibold text-[#5A4B32]">
                  Loading Shop Orders...
                </td>
              </tr>
            ) : filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-sm font-semibold text-[#5A4B32]">
                  No Shop Orders yet. Use <strong>+ Order Intake</strong> in the sidebar to create one.
                </td>
              </tr>
            ) : (
              filteredOrders.map((ord) => {
                const photoCount = Array.isArray(ord.photosJson)
                  ? ord.photosJson.filter((m) => Boolean(m.url)).length
                  : 0;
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
                          className="h-9 px-2.5 rounded-[8px] border border-[#D6B66B] bg-[#FFFDF7] text-xs font-extrabold text-[#080808] cursor-pointer"
                        >
                          <option value="NEW">01. Order Intake</option>
                          <option value="ORDER_CONFIRMED">02. Order Confirmed</option>
                          <option value="IN_CUTTING">03. Went for Cutting</option>
                          <option value="CUTTING_COMPLETED">04. Cutting Completed</option>
                          <option value="IN_STITCHING">05. Went for Stitching</option>
                          <option value="STITCHING_COMPLETED">06. Stitching Completed</option>
                          <option value="QC">07. QC</option>
                          <option value="QC_VERIFIED">08. QC Verified</option>
                          <option value="READY_FOR_DELIVERY">09. Ready for Delivery</option>
                          <option value="DISPATCHED">10. Dispatched</option>
                          <option value="DELIVERED">11. Delivered</option>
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
                      {(() => {
                        const match = String(ord.notes || '').match(/\[Stitching — ([^\]]+)\]/);
                        return match ? (
                          <div className="mt-1 inline-block px-2 py-0.5 rounded bg-[#FFF8E7] border border-[#D6B66B] text-[10.5px] font-extrabold text-[#5A4B32]">
                            {match[1]}
                          </div>
                        ) : null;
                      })()}
                    </td>
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => printOrderIntakeThreeFold(toPrintData(ord))}
                          className="h-8 px-2.5 rounded-[6px] border border-[#EFE8D8] bg-white hover:bg-[#FAF4EB] text-[#080808] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Print Three-Fold Form"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>3-Fold</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const b = ord.billing;
                            const fallbackItems = (ord.itemsJson || []).map((it, idx) => ({
                              id: `item-${idx}`,
                              label: it.label,
                              category: 'GARMENT' as const,
                              qty: Math.max(1, Number(it.quantity || 1)),
                              unitPrice: 0,
                              total: 0,
                            }));
                            printShopBill({
                              billNumber: ord.billNumber,
                              rNo: ord.shopCustomerId,
                              oldRNo: ord.customer?.oldRNo || '',
                              customerName: ord.customer?.customerName || 'Customer',
                              phone: ord.customer?.primaryPhone || '',
                              orderDate: formatDateDDMMYYYY(ord.createdAt.slice(0, 10)),
                              dueDate: ord.dueDate ? formatDateDDMMYYYY(ord.dueDate) : '',
                              section: ord.section,
                              mode: b?.isFinalized ? 'FINAL' : 'ESTIMATE',
                              items: b && Array.isArray(b.items) && b.items.length > 0 ? b.items : fallbackItems,
                              roughEstimateTotal: b?.roughEstimateTotal,
                              discount: b?.discount || 0,
                              advancePaid: b?.advancePaid || 0,
                              deliveryPaid: b?.deliveryPaid || 0,
                              paymentMode: b?.paymentMode || 'CASH',
                              notes: b?.notes || '',
                            });
                          }}
                          className="h-8 px-2.5 rounded-[6px] border border-[#D6B66B] bg-amber-50 hover:bg-amber-100 text-amber-950 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                          title="Print Intake Bill (Customer + Shop Dual Copy)"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#8F702E]" />
                          <span>Bill</span>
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
                        {Array.isArray(ord.photosJson) &&
                          ord.photosJson.filter((m) => Boolean(m.isDrawing) && Boolean(m.url)).length >= 5 && (
                            <button
                              type="button"
                              onClick={() => printOrderIntakeDrawings(toPrintData(ord))}
                              className="h-8 px-2.5 rounded-[6px] border border-[#D6B66B] bg-amber-50 hover:bg-amber-100 text-[#080808] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                              title="Print Design Drawings (6 per A4 Sheet)"
                            >
                              <Printer className="w-3.5 h-3.5 text-[#8F702E]" />
                              <span>
                                6/A4 (
                                {ord.photosJson.filter((m) => Boolean(m.isDrawing) && Boolean(m.url)).length})
                              </span>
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
      {/* Stitch Tailor / Branch Assignment Modal */}
      {stitchModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] border-2 border-[#D6B66B] w-full max-w-md overflow-hidden shadow-2xl">
            <div className="bg-[#080808] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D6B66B]">
                  Went for Stitching — #{stitchModalOrder.billNumber}
                </p>
                <h3 className="text-base font-black">{stitchModalOrder.customer?.customerName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setStitchModalOrder(null)}
                className="w-8 h-8 rounded-[8px] bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs font-semibold text-[#5A4B32]">
                Enter either the <strong>Tailor Name</strong> or the <strong>Branch Name</strong> (at least one is required).
              </p>
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#080808] mb-1.5">
                  Tailor Name
                </label>
                <input
                  type="text"
                  value={stitchTailorName}
                  onChange={(e) => setStitchTailorName(e.target.value)}
                  placeholder="e.g. Master Ravi / Tailor Devi"
                  className="w-full h-12 px-3.5 rounded-[10px] border-2 border-[#E5DEC9] focus:border-[#080808] text-sm font-bold text-[#080808]"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#080808] mb-1.5">
                  Branch Name
                </label>
                <input
                  type="text"
                  value={stitchBranchName}
                  onChange={(e) => setStitchBranchName(e.target.value)}
                  placeholder="e.g. Main Branch / Katpadi Branch"
                  className="w-full h-12 px-3.5 rounded-[10px] border-2 border-[#E5DEC9] focus:border-[#080808] text-sm font-bold text-[#080808]"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 bg-[#FAF4EB] border-t border-[#EFE8D8] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setStitchModalOrder(null)}
                className="h-11 px-4 rounded-[10px] border border-[#D6B66B] bg-white text-xs font-extrabold text-[#080808] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingStitch}
                onClick={() => void handleConfirmSendForStitching()}
                className="h-11 px-5 rounded-[10px] bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
              >
                {savingStitch ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save &amp; Send for Stitching</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
