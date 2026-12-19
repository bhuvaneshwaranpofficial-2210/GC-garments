import React, { useMemo } from 'react';
import {
  Store,
  Ruler,
  Scissors,
  Clock,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  PlusCircle,
} from 'lucide-react';
import { useOrder } from '../../context/OrderContext';
import { Order } from '../../types/order';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';

interface ShopDashboardViewProps {
  onOpenOrder?: (order: Order) => void;
}

export const ShopDashboardView: React.FC<ShopDashboardViewProps> = ({ onOpenOrder }) => {
  const { savedOrders, customers, setActiveModule, createNewOrder } = useOrder();

  const shopOrders = useMemo(
    () =>
      (savedOrders || [])
        .filter((o) => o.customer?.orderSource === 'SHOP_COUNTER')
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))),
    [savedOrders]
  );

  const stats = useMemo(() => {
    const todayIso = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    let blouseCount = 0;
    let chudidarCount = 0;
    let measPending = 0;
    let inProduction = 0;
    let readyOrDelivered = 0;
    let overdueOrToday = 0;
    let p1Count = 0;

    for (const o of shopOrders) {
      if (o.cuttingOrderType === 'KURTHI') chudidarCount++;
      else blouseCount++;

      const custRec = customers.find((c) => c.customerId === o.customer?.customerId);
      const hasMaster =
        custRec?.longDressMeasurements && Object.keys(custRec.longDressMeasurements).length > 0;
      const hasOrderMeas = (o.measurements?.customFields || []).length > 0;
      if (!hasMaster && !hasOrderMeas) measPending++;

      if (o.status === 'IN_CUTTING' || o.status === 'IN_STITCHING') inProduction++;
      if (o.status === 'READY_FOR_TRIAL' || o.status === 'DELIVERED' || o.status === 'COMPLETED') {
        readyOrDelivered++;
      }

      const due = String(o.billing?.dueDate || '').slice(0, 10);
      if (due && due <= todayIso && o.status !== 'DELIVERED' && o.status !== 'COMPLETED') {
        overdueOrToday++;
      }

      if (String(o.billing?.priority || '').toLowerCase() === 'urgent' || (o as any).priorityLevel === 'P1') {
        p1Count++;
      }
    }

    return {
      total: shopOrders.length,
      blouseCount,
      chudidarCount,
      measPending,
      inProduction,
      readyOrDelivered,
      overdueOrToday,
      p1Count,
    };
  }, [shopOrders, customers]);

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="bg-[#080808] text-white rounded-[14px] p-5 border border-[#D6B66B]/40 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[10px] bg-[#D6B66B] text-[#080808] flex items-center justify-center">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#D6B66B]">
              Shop Orders Workspace
            </p>
            <h1 className="text-xl sm:text-2xl font-black">Shop Orders Dashboard</h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              createNewOrder();
              setActiveModule('ORDER_INTAKE');
            }}
            className="h-10 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#E5C880] text-[#080808] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>New Shop Order</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('SHOP_ORDERS')}
            className="h-10 px-4 rounded-[8px] bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Shop Order Management</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('SHOP_CUTTING_DEPT')}
            className="h-10 px-4 rounded-[8px] bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Scissors className="w-4 h-4 text-[#D6B66B]" />
            <span>Shop Cutting Admin</span>
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        <div className="bg-white rounded-[12px] border border-[#EFE8D8] p-4">
          <p className="text-[10px] font-extrabold uppercase text-[#8F702E]">Total Shop Orders</p>
          <p className="text-2xl font-black text-[#080808] mt-1">{stats.total}</p>
          <p className="text-[11px] text-[#5A4B32] mt-0.5">
            {stats.blouseCount} Blouse · {stats.chudidarCount} Chudidar
          </p>
        </div>

        <div className="bg-white rounded-[12px] border border-amber-200 p-4">
          <p className="text-[10px] font-extrabold uppercase text-amber-700 flex items-center gap-1">
            <Ruler className="w-3 h-3" /> Meas. Pending
          </p>
          <p className="text-2xl font-black text-amber-800 mt-1">{stats.measPending}</p>
          <p className="text-[11px] text-[#5A4B32] mt-0.5">Needs entry</p>
        </div>

        <div className="bg-white rounded-[12px] border border-rose-200 p-4">
          <p className="text-[10px] font-extrabold uppercase text-rose-700 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Priority P1
          </p>
          <p className="text-2xl font-black text-rose-700 mt-1">{stats.p1Count}</p>
          <p className="text-[11px] text-[#5A4B32] mt-0.5">Urgent / Critical</p>
        </div>

        <div className="bg-white rounded-[12px] border border-orange-200 p-4">
          <p className="text-[10px] font-extrabold uppercase text-orange-700 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Due Today / Late
          </p>
          <p className="text-2xl font-black text-orange-700 mt-1">{stats.overdueOrToday}</p>
          <p className="text-[11px] text-[#5A4B32] mt-0.5">Needs attention</p>
        </div>

        <div className="bg-white rounded-[12px] border border-blue-200 p-4">
          <p className="text-[10px] font-extrabold uppercase text-blue-700 flex items-center gap-1">
            <Scissors className="w-3 h-3" /> In Production
          </p>
          <p className="text-2xl font-black text-blue-800 mt-1">{stats.inProduction}</p>
          <p className="text-[11px] text-[#5A4B32] mt-0.5">Cutting &amp; Stitching</p>
        </div>

        <div className="bg-white rounded-[12px] border border-emerald-200 p-4">
          <p className="text-[10px] font-extrabold uppercase text-emerald-700 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Ready / Done
          </p>
          <p className="text-2xl font-black text-emerald-800 mt-1">{stats.readyOrDelivered}</p>
          <p className="text-[11px] text-[#5A4B32] mt-0.5">Trial &amp; Delivered</p>
        </div>
      </div>

      {/* Recent Shop Orders Queue */}
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFE8D8] flex items-center justify-between">
          <h2 className="text-sm font-black uppercase tracking-wider text-[#080808]">
            Recent Shop Orders ({shopOrders.length})
          </h2>
          <button
            type="button"
            onClick={() => setActiveModule('SHOP_ORDERS')}
            className="text-xs font-extrabold text-[#8F702E] hover:underline cursor-pointer"
          >
            Open Full Shop Order Management →
          </button>
        </div>
        <div className="divide-y divide-[#EFE8D8]">
          {shopOrders.length === 0 ? (
            <div className="p-8 text-center text-sm font-semibold text-[#5A4B32]">
              No Shop Orders yet. Click <strong>New Shop Order</strong> above to create one.
            </div>
          ) : (
            shopOrders.slice(0, 10).map((ord) => (
              <div
                key={ord.id}
                onClick={() => onOpenOrder?.(ord)}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FFFDF7] cursor-pointer text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="font-black text-[#080808]">#{ord.customer?.billNumber || ord.id}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                      ord.cuttingOrderType === 'KURTHI'
                        ? 'bg-blue-50 text-blue-800'
                        : 'bg-rose-50 text-rose-800'
                    }`}
                  >
                    {ord.cuttingOrderType === 'KURTHI' ? 'Chudidar' : 'Blouse'}
                  </span>
                  <span className="font-bold text-[#080808]">{ord.customer?.customerName}</span>
                  <span className="text-[#5A4B32]">{ord.customer?.primaryPhone}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-2 py-0.5 rounded bg-[#FAF4EB] border border-[#D6B66B]/50 font-extrabold text-[#080808]">
                    {String(ord.status || 'NEW').replace(/_/g, ' ')}
                  </span>
                  <span className="font-bold text-[#5A4B32]">
                    Due: {ord.billing?.dueDate ? formatDateDDMMYYYY(ord.billing.dueDate) : '—'}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
