import React, { useEffect, useMemo, useState } from 'react';
import {
  Package,
  Search,
  RefreshCw,
  Printer,
  CheckCircle2,
  Save,
  Loader2,
  X,
  IndianRupee,
} from 'lucide-react';
import { shopApi, type ShopOrderDTO, type ShopBillingLineItem } from '../../services/shopApi';
import { useOrder } from '../../context/OrderContext';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { ShopBillingEditor, buildGarmentBillingRows } from '../../components/ShopBillingEditor';
import { printShopBill } from '../../components/print/ShopBillPrint';

export const ShopDeliveryView: React.FC = () => {
  const { showToast } = useOrder();
  const [orders, setOrders] = useState<ShopOrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'READY' | 'DELIVERED' | 'ALL'>('READY');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected order for Final Delivery Billing modal
  const [activeOrder, setActiveOrder] = useState<ShopOrderDTO | null>(null);
  const [items, setItems] = useState<ShopBillingLineItem[]>([]);
  const [discount, setDiscount] = useState<number>(0);
  const [advancePaid, setAdvancePaid] = useState<number>(0);
  const [deliveryPaid, setDeliveryPaid] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'CARD' | 'MIXED'>('CASH');
  const [billingNotes, setBillingNotes] = useState<string>('');
  const [roughEstimateTotal, setRoughEstimateTotal] = useState<number>(0);
  const [saving, setSaving] = useState(false);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await shopApi.listOrders();
      if (res.ok && Array.isArray(res.orders)) {
        // Deduplicate strictly by billNumber/id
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
      // Ignore transient error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, []);

  const readyCount = useMemo(
    () => orders.filter((o) => o.status === 'READY_FOR_DELIVERY').length,
    [orders]
  );
  const deliveredCount = useMemo(
    () => orders.filter((o) => o.status === 'DELIVERED' || o.status === 'COMPLETED').length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (tab === 'READY' && o.status !== 'READY_FOR_DELIVERY') return false;
      if (tab === 'DELIVERED' && o.status !== 'DELIVERED' && o.status !== 'COMPLETED') return false;
      if (!q) return true;
      return (
        String(o.billNumber || '').toLowerCase().includes(q) ||
        String(o.customer?.customerName || '').toLowerCase().includes(q) ||
        String(o.customer?.primaryPhone || '').toLowerCase().includes(q) ||
        String(o.shopCustomerId || '').toLowerCase().includes(q)
      );
    });
  }, [orders, tab, searchQuery]);

  const openBillingModal = (ord: ShopOrderDTO) => {
    setActiveOrder(ord);
    const saved = ord.billing;
    if (saved && Array.isArray(saved.items) && saved.items.length > 0) {
      setItems(saved.items);
      setDiscount(Number(saved.discount || 0));
      setAdvancePaid(Number(saved.advancePaid || 0));
      setDeliveryPaid(Number(saved.deliveryPaid || 0));
      setPaymentMode(saved.paymentMode || 'CASH');
      setBillingNotes(saved.notes || '');
      setRoughEstimateTotal(Number(saved.roughEstimateTotal || saved.finalTotal || 0));
    } else {
      const ordSection: 'BLOUSE' | 'CHUDIDAR' =
        String(ord.section || '').toUpperCase() === 'CHUDIDAR' ? 'CHUDIDAR' : 'BLOUSE';
      const baseItems = buildGarmentBillingRows(
        (ord.itemsJson || []).map((it) => ({
          label: it.label,
          quantity: Math.max(1, Number(it.quantity || 1)),
        })),
        ordSection
      );
      setItems(baseItems);
      setDiscount(0);
      setAdvancePaid(0);
      setDeliveryPaid(0);
      setPaymentMode('CASH');
      setBillingNotes('');
      setRoughEstimateTotal(0);
    }
  };

  const handleSaveFinalBill = async (markDelivered = false) => {
    if (!activeOrder) return;
    setSaving(true);
    try {
      const billRes = await shopApi.saveOrderBilling(activeOrder.billNumber, {
        isFinalized: true,
        items,
        roughEstimateTotal,
        discount,
        advancePaid,
        deliveryPaid,
        paymentMode,
        notes: billingNotes.trim(),
      });

      if (!billRes.ok) {
        showToast(billRes.error || 'Could not save final bill.', 'warning');
        return;
      }

      if (markDelivered && activeOrder.status !== 'DELIVERED') {
        const statusRes = await shopApi.updateOrder(activeOrder.id, { status: 'DELIVERED' });
        if (!statusRes.ok) {
          showToast('Final bill saved, but failed to update Delivered status.', 'warning');
        } else {
          showToast(`Order #${activeOrder.billNumber} finalized & marked DELIVERED!`, 'success');
        }
      } else {
        showToast(`Final bill saved for Order #${activeOrder.billNumber}!`, 'success');
      }

      await loadOrders();
      if (markDelivered) {
        setActiveOrder(null);
      } else if (billRes.billing) {
        setActiveOrder((prev) => (prev ? { ...prev, billing: billRes.billing } : null));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#080808] text-[#D6B66B] flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#080808]">
              Shop Delivery &amp; Final Billing
            </h1>
            <p className="text-xs font-semibold text-[#5A4B32]">
              Orders marked Ready for Delivery appear here automatically. Modify final prices, collect balance &amp; print final bill.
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
              placeholder="Search Bill No, Name, Phone..."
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

      {/* Status Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'READY', label: `Ready for Delivery (${readyCount})` },
          { key: 'DELIVERED', label: `Delivered (${deliveredCount})` },
          { key: 'ALL', label: `All Shop Orders (${orders.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as any)}
            className={`px-4 py-2 rounded-[8px] text-xs font-extrabold border cursor-pointer ${
              tab === t.key
                ? 'bg-[#080808] text-[#D6B66B] border-[#080808]'
                : 'bg-white text-[#4A3E2D] border-[#EFE8D8] hover:border-[#D6B66B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] overflow-x-auto shadow-xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#080808] text-[#D6B66B] uppercase text-[11px] font-extrabold">
              <th className="py-3 px-3.5">Bill / Order No</th>
              <th className="py-3 px-3.5">Customer</th>
              <th className="py-3 px-3.5">Items</th>
              <th className="py-3 px-3.5">Status</th>
              <th className="py-3 px-3.5 text-right">Rough / Final Total</th>
              <th className="py-3 px-3.5 text-right">Advance + Paid</th>
              <th className="py-3 px-3.5 text-right">Balance Due</th>
              <th className="py-3 px-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-10 text-center font-semibold text-[#5A4B32]">
                  Loading delivery orders...
                </td>
              </tr>
            ) : filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center font-semibold text-[#5A4B32]">
                  No orders in this delivery queue. Mark an order as &ldquo;Ready for Delivery&rdquo; in Shop Order Management.
                </td>
              </tr>
            ) : (
              filteredOrders.map((ord) => {
                const b = ord.billing;
                const total = Number(b?.finalTotal || 0);
                const paid = Number(b?.totalPaid || b?.advancePaid || 0);
                const bal = Math.max(0, total - paid);
                return (
                  <tr key={ord.id} className="hover:bg-[#FFFDF7]">
                    <td className="py-3 px-3.5 font-black text-[#080808] whitespace-nowrap">
                      <div>#{ord.billNumber}</div>
                      <div className="text-[10px] font-bold text-[#8F702E]">
                        Due: {ord.dueDate ? formatDateDDMMYYYY(ord.dueDate) : '—'}
                      </div>
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-extrabold text-[#080808]">{ord.customer?.customerName || 'Customer'}</div>
                      <div className="text-[11px] text-[#5A4B32]">
                        {ord.customer?.primaryPhone || '—'} · R.NO: {ord.shopCustomerId}
                      </div>
                    </td>
                    <td className="py-3 px-3.5 text-[#4A3E2D] max-w-[200px]">
                      {(ord.itemsJson || []).map((i) => `${i.label} ×${i.quantity}`).join(', ') || '—'}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          ord.status === 'DELIVERED'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : ord.status === 'READY_FOR_DELIVERY'
                              ? 'bg-amber-50 text-amber-900 border-amber-300'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {ord.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right font-black text-[#080808] whitespace-nowrap">
                      ₹{Math.round(total).toLocaleString('en-IN')}
                      {b && !b.isFinalized && (
                        <div className="text-[10px] font-bold text-amber-700">Rough Est.</div>
                      )}
                      {b?.isFinalized && (
                        <div className="text-[10px] font-bold text-emerald-700">Finalized</div>
                      )}
                    </td>
                    <td className="py-3 px-3.5 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                      ₹{Math.round(paid).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3.5 text-right font-black whitespace-nowrap">
                      <span className={bal > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                        ₹{Math.round(bal).toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openBillingModal(ord)}
                        className="h-8 px-3 rounded-[7px] bg-[#080808] hover:bg-[#1f1c16] text-[#D6B66B] border border-[#D6B66B] text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <IndianRupee className="w-3.5 h-3.5" />
                        <span>Final Bill / Deliver</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Final Delivery Billing Modal */}
      {activeOrder && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#FAF8F4] rounded-[16px] border-2 border-[#D6B66B] w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#080808] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D6B66B]">
                  Final Delivery Billing — Order #{activeOrder.billNumber} · R.NO {activeOrder.shopCustomerId}
                </p>
                <h2 className="text-base font-black">
                  {activeOrder.customer?.customerName || 'Customer'} ({activeOrder.customer?.primaryPhone || '—'})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveOrder(null)}
                className="w-8 h-8 rounded-[8px] bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex-1">
              <ShopBillingEditor
                mode="FINAL"
                section={String(activeOrder.section || '').toUpperCase() === 'CHUDIDAR' ? 'CHUDIDAR' : 'BLOUSE'}
                items={items}
                onChangeItems={setItems}
                discount={discount}
                onChangeDiscount={setDiscount}
                advancePaid={advancePaid}
                onChangeAdvancePaid={setAdvancePaid}
                deliveryPaid={deliveryPaid}
                onChangeDeliveryPaid={setDeliveryPaid}
                paymentMode={paymentMode}
                onChangePaymentMode={setPaymentMode}
                roughEstimateTotal={roughEstimateTotal}
                billingNotes={billingNotes}
                onChangeBillingNotes={setBillingNotes}
              />
            </div>

            <div className="px-5 py-3.5 bg-white border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() =>
                  printShopBill({
                    billNumber: activeOrder.billNumber,
                    rNo: activeOrder.shopCustomerId,
                    oldRNo: activeOrder.customer?.oldRNo || '',
                    customerName: activeOrder.customer?.customerName || 'Customer',
                    phone: activeOrder.customer?.primaryPhone || '',
                    orderDate: formatDateDDMMYYYY(activeOrder.createdAt.slice(0, 10)),
                    dueDate: activeOrder.dueDate ? formatDateDDMMYYYY(activeOrder.dueDate) : '',
                    section: activeOrder.section,
                    mode: 'FINAL',
                    items,
                    roughEstimateTotal,
                    discount,
                    advancePaid,
                    deliveryPaid,
                    paymentMode,
                    notes: billingNotes,
                  })
                }
                className="h-10 px-4 rounded-[8px] border-2 border-[#080808] bg-white hover:bg-[#FAF4EB] text-[#080808] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Final Bill</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveFinalBill(false)}
                  className="h-10 px-4 rounded-[8px] bg-[#080808] hover:bg-[#1f1c16] text-[#D6B66B] border border-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Save Final Bill</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveFinalBill(true)}
                  className="h-10 px-5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>Save &amp; Mark Delivered</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
