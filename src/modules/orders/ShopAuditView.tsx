import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Search, RefreshCw, Printer, IndianRupee, ShoppingBag, Calendar, Clock } from 'lucide-react';
import { shopApi, type ShopOrderDTO } from '../../services/shopApi';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { printShopBill } from '../../components/print/ShopBillPrint';

type AuditRange = 'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'PENDING_BALANCE';

export const ShopAuditView: React.FC = () => {
  const [orders, setOrders] = useState<ShopOrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<AuditRange>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await shopApi.listOrders();
      if (res.ok && Array.isArray(res.orders)) {
        // Strict deduplication by billNumber/id — zero duplicate orders in auditing
        const seen = new Set<string>();
        const unique: ShopOrderDTO[] = [];
        for (const o of res.orders) {
          const key = o.billNumber || o.id;
          if (!seen.has(key)) {
            seen.add(key);
            unique.push(o);
          }
        }
        setOrders(unique);
      }
    } catch {
      // Ignore transient errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, []);

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay()).getTime();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const metrics = useMemo(() => {
    let totalOrders = orders.length;
    let readyCount = 0;
    let deliveredCount = 0;
    let totalSales = 0;
    let weekSales = 0;
    let monthSales = 0;
    let totalAdvance = 0;
    let totalCollected = 0;
    let totalBalance = 0;

    for (const o of orders) {
      if (o.status === 'READY_FOR_DELIVERY') readyCount++;
      if (o.status === 'DELIVERED' || o.status === 'COMPLETED') deliveredCount++;
      const b = o.billing;
      const billTotal = Number(b?.finalTotal || 0);
      const adv = Number(b?.advancePaid || 0);
      const paid = Number(b?.totalPaid ?? adv);
      const bal = Math.max(0, billTotal - paid);

      totalSales += billTotal;
      totalAdvance += adv;
      totalCollected += paid;
      totalBalance += bal;

      const ts = new Date(o.createdAt).getTime();
      if (ts >= startOfWeek) weekSales += billTotal;
      if (ts >= startOfMonth) monthSales += billTotal;
    }

    return {
      totalOrders,
      readyCount,
      deliveredCount,
      pendingWorkCount: Math.max(0, totalOrders - readyCount - deliveredCount),
      totalSales,
      weekSales,
      monthSales,
      totalAdvance,
      totalCollected,
      totalBalance,
    };
  }, [orders, startOfWeek, startOfMonth]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      const b = o.billing;
      const bal = Math.max(0, Number(b?.finalTotal || 0) - Number(b?.totalPaid ?? b?.advancePaid ?? 0));

      if (range === 'TODAY' && ts < startOfToday) return false;
      if (range === 'WEEK' && ts < startOfWeek) return false;
      if (range === 'MONTH' && ts < startOfMonth) return false;
      if (range === 'PENDING_BALANCE' && bal <= 0) return false;

      if (!q) return true;
      return (
        String(o.billNumber || '').toLowerCase().includes(q) ||
        String(o.customer?.customerName || '').toLowerCase().includes(q) ||
        String(o.customer?.primaryPhone || '').toLowerCase().includes(q) ||
        String(o.shopCustomerId || '').toLowerCase().includes(q)
      );
    });
  }, [orders, range, searchQuery, startOfToday, startOfWeek, startOfMonth]);

  const money = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#080808] text-[#D6B66B] flex items-center justify-center">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#080808]">Shop Business Auditing</h1>
            <p className="text-xs font-semibold text-[#5A4B32]">
              Order-wise billing ledger, advance collected, pending balance, weekly &amp; monthly shop sales (zero duplicates).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-64">
            <Search className="w-4 h-4 text-[#8F702E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Order No, Name, Phone..."
              className="w-full h-10 !pl-9 pr-3 rounded-[8px] border border-[#D6B66B]/60 bg-[#FFFDF7] text-xs font-bold"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadOrders()}
            className="h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-[#080808] text-white rounded-[12px] p-4 border border-[#D6B66B]/40">
          <p className="text-[10px] font-extrabold uppercase text-[#D6B66B] flex items-center gap-1">
            <ShoppingBag className="w-3.5 h-3.5" /> Total Orders
          </p>
          <p className="text-2xl font-black mt-1">{metrics.totalOrders}</p>
          <p className="text-[10px] text-white/70 mt-0.5">
            In Work: {metrics.pendingWorkCount} · Ready: {metrics.readyCount} · Done: {metrics.deliveredCount}
          </p>
        </div>

        <div className="bg-white rounded-[12px] p-4 border border-[#EFE8D8]">
          <p className="text-[10px] font-extrabold uppercase text-[#5A4B32] flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-[#8F702E]" /> This Week Sales
          </p>
          <p className="text-2xl font-black text-[#080808] mt-1">{money(metrics.weekSales)}</p>
          <p className="text-[10px] text-[#7A7165] mt-0.5">Current week billing</p>
        </div>

        <div className="bg-white rounded-[12px] p-4 border border-[#EFE8D8]">
          <p className="text-[10px] font-extrabold uppercase text-[#5A4B32] flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-[#8F702E]" /> This Month Sales
          </p>
          <p className="text-2xl font-black text-[#080808] mt-1">{money(metrics.monthSales)}</p>
          <p className="text-[10px] text-[#7A7165] mt-0.5">Current month billing</p>
        </div>

        <div className="bg-emerald-50 rounded-[12px] p-4 border border-emerald-200">
          <p className="text-[10px] font-extrabold uppercase text-emerald-800 flex items-center gap-1">
            <IndianRupee className="w-3.5 h-3.5" /> Advance Paid
          </p>
          <p className="text-2xl font-black text-emerald-900 mt-1">{money(metrics.totalAdvance)}</p>
          <p className="text-[10px] text-emerald-700 mt-0.5">Collected at intake</p>
        </div>

        <div className="bg-sky-50 rounded-[12px] p-4 border border-sky-200">
          <p className="text-[10px] font-extrabold uppercase text-sky-800 flex items-center gap-1">
            <IndianRupee className="w-3.5 h-3.5" /> Total Collected
          </p>
          <p className="text-2xl font-black text-sky-900 mt-1">{money(metrics.totalCollected)}</p>
          <p className="text-[10px] text-sky-700 mt-0.5">Advance + Delivery</p>
        </div>

        <div className="bg-rose-50 rounded-[12px] p-4 border border-rose-200">
          <p className="text-[10px] font-extrabold uppercase text-rose-800 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Balance Pending
          </p>
          <p className="text-2xl font-black text-rose-900 mt-1">{money(metrics.totalBalance)}</p>
          <p className="text-[10px] text-rose-700 mt-0.5">To be collected</p>
        </div>
      </div>

      {/* Range Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'ALL', label: 'All Orders' },
            { key: 'TODAY', label: 'Today' },
            { key: 'WEEK', label: 'This Week' },
            { key: 'MONTH', label: 'This Month' },
            { key: 'PENDING_BALANCE', label: 'Pending Balance Only' },
          ] as const
        ).map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setRange(f.key)}
            className={`px-3.5 py-1.5 rounded-[8px] text-xs font-extrabold border cursor-pointer ${
              range === f.key
                ? 'bg-[#080808] text-[#D6B66B] border-[#080808]'
                : 'bg-white text-[#4A3E2D] border-[#EFE8D8] hover:border-[#D6B66B]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Order-Wise Billing Ledger */}
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] overflow-x-auto shadow-xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#080808] text-[#D6B66B] uppercase text-[11px] font-extrabold">
              <th className="py-3 px-3">Order / Bill No</th>
              <th className="py-3 px-3">Date</th>
              <th className="py-3 px-3">Customer</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-right">Rough Est.</th>
              <th className="py-3 px-3 text-right">Final Bill</th>
              <th className="py-3 px-3 text-right">Advance</th>
              <th className="py-3 px-3 text-right">Delivery Paid</th>
              <th className="py-3 px-3 text-right">Balance</th>
              <th className="py-3 px-3 text-right">Bill</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {loading ? (
              <tr>
                <td colSpan={10} className="py-10 text-center font-semibold text-[#5A4B32]">
                  Loading audit ledger...
                </td>
              </tr>
            ) : filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-10 text-center font-semibold text-[#5A4B32]">
                  No orders match this audit filter.
                </td>
              </tr>
            ) : (
              filteredOrders.map((ord) => {
                const b = ord.billing;
                const rough = Number(b?.roughEstimateTotal || 0);
                const finalTot = Number(b?.finalTotal || 0);
                const adv = Number(b?.advancePaid || 0);
                const delPaid = Number(b?.deliveryPaid || 0);
                const bal = Math.max(0, finalTot - (adv + delPaid));
                return (
                  <tr key={ord.id} className="hover:bg-[#FFFDF7]">
                    <td className="py-2.5 px-3 font-black text-[#080808] whitespace-nowrap">
                      #{ord.billNumber}
                    </td>
                    <td className="py-2.5 px-3 text-[#5A4B32] whitespace-nowrap">
                      {formatDateDDMMYYYY(ord.createdAt.slice(0, 10))}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-extrabold text-[#080808]">{ord.customer?.customerName || 'Customer'}</div>
                      <div className="text-[10px] text-[#7A7165]">
                        R.NO: {ord.shopCustomerId} · {ord.customer?.primaryPhone || '—'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FAF4EB] border border-[#D6B66B]/60 text-[#4A3E2D]">
                        {ord.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#5A4B32] whitespace-nowrap">
                      {money(rough)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-black text-[#080808] whitespace-nowrap">
                      {money(finalTot)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-700 whitespace-nowrap">
                      {money(adv)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-sky-700 whitespace-nowrap">
                      {money(delPaid)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-black whitespace-nowrap">
                      <span className={bal > 0 ? 'text-rose-700' : 'text-emerald-700'}>{money(bal)}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={!b}
                        onClick={() => {
                          if (!b) return;
                          printShopBill({
                            billNumber: ord.billNumber,
                            rNo: ord.shopCustomerId,
                            oldRNo: ord.customer?.oldRNo || '',
                            customerName: ord.customer?.customerName || 'Customer',
                            phone: ord.customer?.primaryPhone || '',
                            orderDate: formatDateDDMMYYYY(ord.createdAt.slice(0, 10)),
                            dueDate: ord.dueDate ? formatDateDDMMYYYY(ord.dueDate) : '',
                            section: ord.section,
                            mode: b.isFinalized ? 'FINAL' : 'ESTIMATE',
                            items: b.items || [],
                            roughEstimateTotal: b.roughEstimateTotal,
                            discount: b.discount || 0,
                            advancePaid: b.advancePaid || 0,
                            deliveryPaid: b.deliveryPaid || 0,
                            paymentMode: b.paymentMode || 'CASH',
                            notes: b.notes || '',
                          });
                        }}
                        className={`h-7 px-2.5 rounded-[6px] text-[10px] font-extrabold inline-flex items-center gap-1 ${
                          b
                            ? 'bg-[#080808] text-[#D6B66B] cursor-pointer'
                            : 'bg-[#F3EFE6] text-[#9A8E7A] cursor-not-allowed'
                        }`}
                      >
                        <Printer className="w-3 h-3" />
                        <span>Bill</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
