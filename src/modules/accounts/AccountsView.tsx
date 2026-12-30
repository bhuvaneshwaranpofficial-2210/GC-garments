import React, { useState, useEffect, useCallback } from 'react';
import { useOrder } from '../../context/OrderContext';
import { api } from '../../services/api';
import { shopApi } from '../../services/shopApi';
import { Order } from '../../types/order';
import {
  Search,
  IndianRupee,
  CheckCircle2,
  Clock,
  PlusCircle,
  History,
  AlertTriangle,
  Receipt,
  Building2,
} from 'lucide-react';

export const AccountsView: React.FC = () => {
  const { savedOrders, setSelectedDetailOrder, showToast, refreshOrders } = useOrder();
  const [tab, setTab] = useState<'LEDGER' | 'GST' | 'RECONCILIATION' | 'BRANCH_MONTHLY'>('LEDGER');
  const [period, setPeriod] = useState<'THIS_MONTH' | 'PREVIOUS_MONTH' | 'THIS_QUARTER' | 'THIS_YEAR'>('THIS_MONTH');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'PAID'>('ALL');
  const [payments, setPayments] = useState<any[]>([]);
  const [shopOrdersSummary, setShopOrdersSummary] = useState<{
    count: number;
    sales: number;
    collected: number;
    outstanding: number;
  }>({ count: 0, sales: 0, collected: 0, outstanding: 0 });
  const [financeBi, setFinanceBi] = useState<any>(null);
  const [biError, setBiError] = useState<string | null>(null);

  const [payModalOrder, setPayModalOrder] = useState<Order | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payType, setPayType] = useState<'ADVANCE' | 'PARTIAL' | 'FINAL'>('PARTIAL');
  const [payMethod, setPayMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER'>('CASH');
  const [payRef, setPayRef] = useState('');
  const [payIdempotencyKey, setPayIdempotencyKey] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    const list = await api.getPayments();
    if (list && Array.isArray(list)) setPayments(list);
  }, []);

  const loadFinanceBi = useCallback(async () => {
    setBiError(null);
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const res = await fetch(`/api/erp/analytics/finance?period=${period}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok) setFinanceBi(data);
      } else {
        const err = await res.json().catch(() => ({}));
        setBiError(err.error || `Finance analytics unavailable (HTTP ${res.status})`);
      }
    } catch (err: any) {
      setBiError(err?.message || 'Unable to load backend finance analytics');
    }
  }, [period]);

  useEffect(() => {
    void loadPayments();
    void loadFinanceBi();
    shopApi
      .listOrders()
      .then((res) => {
        const rows = Array.isArray(res?.orders) ? res.orders : [];
        const active = rows.filter((r: any) => String(r?.status || '').toUpperCase() !== 'CANCELLED');
        const sales = active.reduce((s: number, r: any) => s + Number(r?.grandTotal ?? r?.totalAmount ?? 0), 0);
        const collected = active.reduce((s: number, r: any) => s + Number(r?.advancePaid ?? r?.amountPaid ?? 0), 0);
        const outstanding = active.reduce((s: number, r: any) => s + Math.max(0, Number(r?.balanceAmount ?? (Number(r?.grandTotal ?? 0) - Number(r?.advancePaid ?? 0)))), 0);
        setShopOrdersSummary({ count: active.length, sales, collected, outstanding });
      })
      .catch(() => {});
  }, [loadPayments, loadFinanceBi]);

  const activePeriodOrders = savedOrders.filter((o) => String(o.status || '').toUpperCase() !== 'CANCELLED');
  const erpSales =
    typeof financeBi?.summary?.totalSales === 'number'
      ? financeBi.summary.totalSales
      : activePeriodOrders.reduce((acc, o) => acc + (o.billing?.grandTotal || 0), 0);
  const erpCollected =
    typeof financeBi?.summary?.totalCollected === 'number'
      ? financeBi.summary.totalCollected
      : activePeriodOrders.reduce((acc, o) => acc + (o.billing?.amountPaid || 0), 0);
  const erpOutstanding =
    typeof financeBi?.summary?.totalOutstanding === 'number'
      ? financeBi.summary.totalOutstanding
      : activePeriodOrders.reduce((acc, o) => acc + Math.max(0, o.billing?.balanceAmount || 0), 0);
  const totalSales = erpSales + shopOrdersSummary.sales;
  const totalCollected = erpCollected + shopOrdersSummary.collected;
  const totalOutstanding = erpOutstanding + shopOrdersSummary.outstanding;

  const filtered = savedOrders.filter((ord) => {
    const q = search.toLowerCase().trim();
    const matchQ =
      !q ||
      ord.id.toLowerCase().includes(q) ||
      (ord.customer.billNumber || '').toLowerCase().includes(q) ||
      ord.customer.customerName.toLowerCase().includes(q) ||
      ord.customer.primaryPhone.includes(q);

    const bal = ord.billing?.balanceAmount || 0;
    const matchF = filter === 'ALL' || (filter === 'PENDING' && bal > 0) || (filter === 'PAID' && bal <= 0);
    return matchQ && matchF;
  });

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalOrder) return;
    const num = Number(payAmount);
    const remaining = Math.max(0, Number(payModalOrder.billing?.balanceAmount || 0));
    if (!Number.isFinite(num) || num <= 0) {
      setPayError('Enter a valid positive payment amount.');
      return;
    }
    if (remaining <= 0) {
      setPayError(`Order #${payModalOrder.customer.billNumber || payModalOrder.id} is already fully paid (balance ₹0).`);
      return;
    }
    if (num > remaining + 0.01) {
      setPayError(`Amount ₹${num.toLocaleString('en-IN')} exceeds remaining balance ₹${remaining.toLocaleString('en-IN')}.`);
      return;
    }
    setSubmitting(true);
    setPayError(null);
    const res = await api.recordPayment({
      orderId: payModalOrder.id,
      amount: num,
      paymentType: payType,
      paymentMethod: payMethod,
      transactionReference: payRef.trim(),
      idempotencyKey: payIdempotencyKey || undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setPayError(res.error || 'Could not record payment.');
      return;
    }

    showToast(
      res.duplicatePrevented
        ? `Duplicate request safely ignored for ${payModalOrder.id}`
        : `Recorded ₹${num.toLocaleString('en-IN')} payment for ${payModalOrder.id}`,
      res.duplicatePrevented ? 'info' : 'success'
    );
    setPayModalOrder(null);
    setPayAmount('');
    setPayRef('');
    setPayIdempotencyKey('');
    await Promise.all([loadPayments(), loadFinanceBi(), refreshOrders(false)]);
  };

  return (
    <div className="px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 space-y-4 max-w-[1600px] mx-auto">
      <div className="bg-white text-[#111111] rounded-[10px] border border-[#EFE8D8] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <IndianRupee className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Accounts, GST &amp; Payment Reconciliation</h1>
            <p className="text-sm text-[#4A3E2D] mt-0.5">
              Multi-installment payments, operational GST summaries, mismatch reconciliation, and branch finance
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {([
            ['THIS_MONTH', 'This Month'],
            ['PREVIOUS_MONTH', 'Previous Month'],
            ['THIS_QUARTER', 'This Quarter'],
            ['THIS_YEAR', 'This Year'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPeriod(id)}
              className={`h-9 px-3 rounded-[8px] text-xs font-bold cursor-pointer transition-colors ${
                period === id
                  ? 'bg-[#111111] text-white shadow-2xs'
                  : 'bg-[#FFFDF7] text-[#111111] border border-[#EFE8D8] hover:bg-[#F5EBD0]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'LEDGER', label: 'Payment Ledger' },
          { id: 'GST', label: 'GST Summary' },
          { id: 'RECONCILIATION', label: `Reconciliation (${financeBi?.reconciliation?.mismatchCount ?? 0} Mismatch)` },
          { id: 'BRANCH_MONTHLY', label: 'Branch & Monthly Summary' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`min-h-[42px] px-4 rounded-[8px] text-xs font-bold cursor-pointer ${
              tab === t.id
                ? 'bg-[#111111] text-white'
                : 'bg-white text-[#111111] border border-[#EFE8D8] hover:bg-[#FFFDF7]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 min-w-0">
          <span className="text-xs font-bold uppercase text-[#4A3E2D] block leading-snug">Total Billed Value</span>
          <p className="text-2xl font-bold text-[#111111] mt-1 flex items-center tabular-nums">
            <IndianRupee className="w-5 h-5 shrink-0" />
            {totalSales.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 min-w-0">
          <span className="text-xs font-bold uppercase text-[#4A3E2D] block leading-snug">Amount Collected</span>
          <p className="text-2xl font-bold text-emerald-700 mt-1 flex items-center tabular-nums">
            <IndianRupee className="w-5 h-5 shrink-0" />
            {totalCollected.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 min-w-0">
          <span className="text-xs font-bold uppercase text-[#4A3E2D] block leading-snug">Outstanding Balance</span>
          <p className="text-2xl font-bold text-amber-700 mt-1 flex items-center tabular-nums">
            <IndianRupee className="w-5 h-5 shrink-0" />
            {totalOutstanding.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 min-w-0">
          <span className="text-xs font-bold uppercase text-[#4A3E2D] block leading-snug">GST Collected ({financeBi?.period?.label || period})</span>
          <p className="text-2xl font-bold text-[#111111] mt-1 flex items-center tabular-nums">
            <IndianRupee className="w-5 h-5 shrink-0" />
            {(financeBi?.gstSummary?.gstCollected ?? 0).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {tab === 'LEDGER' && (
        <>
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Bill #, Order ID, Customer Name, or Mobile..."
                className="w-full h-[42px] !pl-10 pr-4 rounded-[8px] bg-white border border-[#EFE8D8] text-sm font-medium"
              />
            </div>
            <div className="flex items-center gap-2">
              {(['ALL', 'PENDING', 'PAID'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`h-[42px] px-4 rounded-[8px] text-xs font-bold cursor-pointer ${
                    filter === f ? 'bg-[#111111] text-white' : 'bg-white border border-[#EFE8D8] text-[#4A3E2D]'
                  }`}
                >
                  {f === 'ALL' ? 'All Orders' : f === 'PENDING' ? 'Balance Due' : 'Fully Paid'}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-[10px] border border-[#EFE8D8] overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FFFDF7] border-b border-[#EFE8D8] text-xs font-bold uppercase text-[#4A3E2D]">
                  <th className="p-3.5">Bill / Order #</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5 text-right">Total</th>
                  <th className="p-3.5 text-right">Paid</th>
                  <th className="p-3.5 text-right">Balance</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8D8] text-sm">
                {filtered.map((ord) => {
                  const total = ord.billing?.grandTotal || 0;
                  const paid = ord.billing?.amountPaid || 0;
                  const bal = ord.billing?.balanceAmount || 0;
                  return (
                    <tr key={ord.id} className="hover:bg-[#FFFDF7]">
                      <td
                        onClick={() => setSelectedDetailOrder(ord)}
                        className="p-3.5 font-bold text-[#1A1710] cursor-pointer hover:underline"
                      >
                        {ord.customer.billNumber || ord.id}
                      </td>
                      <td className="p-3.5">
                        <p className="font-semibold text-[#111111]">{ord.customer.customerName}</p>
                        <p className="text-xs text-[#4A3E2D]">{ord.customer.customerId}</p>
                      </td>
                      <td className="p-3.5 text-right tabular-nums font-semibold">₹{total.toLocaleString('en-IN')}</td>
                      <td className="p-3.5 text-right tabular-nums font-semibold text-[#1A1710]">₹{paid.toLocaleString('en-IN')}</td>
                      <td className="p-3.5 text-right tabular-nums font-bold text-[#1A1710]">₹{bal.toLocaleString('en-IN')}</td>
                      <td className="p-3.5">
                        {bal <= 0 ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-[8px] bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Paid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-[8px] bg-amber-100 text-amber-800">
                            <Clock className="w-3.5 h-3.5" /> Due
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-right">
                        {bal <= 0 ? (
                          <button
                            type="button"
                            disabled
                            title="Order is fully paid (remaining balance is ₹0)"
                            className="h-9 px-3 rounded-[8px] bg-[#F5EBD0] text-[#4A3E2D] border border-[#EFE8D8] text-xs font-bold inline-flex items-center gap-1 cursor-not-allowed"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Settled</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setPayModalOrder(ord);
                              setPayAmount(String(bal));
                              setPayType(paid > 0 ? 'FINAL' : 'PARTIAL');
                              setPayIdempotencyKey(`ACC-${ord.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
                              setPayError(null);
                            }}
                            className="h-9 px-3 rounded-[8px] bg-[#111111] hover:bg-[#1A1710] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <PlusCircle className="w-3.5 h-3.5" />
                            <span>Record Payment</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {payments.length > 0 && (
            <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 space-y-3">
              <h3 className="text-sm font-bold uppercase text-[#111111] flex items-center gap-2">
                <History className="w-4 h-4 text-[#1A1710]" /> Verified Payment Transactions ({payments.length})
              </h3>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {payments.slice(0, 20).map((p) => (
                  <div key={p.paymentId} className="flex items-center justify-between text-xs bg-[#FFFDF7] px-3.5 py-2.5 rounded-[8px]">
                    <span>
                      <strong className="text-[#111111]">{p.paymentId}</strong> · Order #{p.orderId} ·{' '}
                      <strong className="text-[#1A1710]">₹{Number(p.amount).toLocaleString('en-IN')}</strong> ({p.paymentType} / {p.paymentMethod})
                    </span>
                    <span className="text-[#4A3E2D]">{new Date(p.paymentDate).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'GST' && financeBi && (
        <div className="space-y-4">
          <div className="bg-[#FFFDF7] border border-[#EFE8D8] rounded-[10px] p-4 text-xs text-[#4A3E2D] flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#111111] shrink-0" />
            <span>{financeBi.disclaimer}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 space-y-3">
              <h3 className="text-sm font-bold uppercase text-[#111111]">GST Breakdown by Tax Rate</h3>
              <div className="text-xs text-[#4A3E2D]">Taxable Sales Total: <strong className="text-[#111111]">₹{(financeBi.gstSummary?.taxableSales ?? 0).toLocaleString('en-IN')}</strong></div>
              <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8]">
                  <tr><th className="p-2.5">GST Rate</th><th className="p-2.5 text-right">Orders</th><th className="p-2.5 text-right">Taxable Value</th><th className="p-2.5 text-right">GST Collected</th></tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8D8]">
                  {(financeBi.gstSummary?.byRate || []).map((r: any) => (
                    <tr key={r.rate}>
                      <td className="p-2.5 font-bold">{r.rate}%</td>
                      <td className="p-2.5 text-right tabular-nums">{r.orderCount}</td>
                      <td className="p-2.5 text-right tabular-nums">₹{r.taxableAmount.toLocaleString('en-IN')}</td>
                      <td className="p-2.5 text-right tabular-nums font-bold">₹{r.gstAmount.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
            <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 space-y-3">
              <h3 className="text-sm font-bold uppercase text-[#111111]">Monthly &amp; Branch GST Summary</h3>
              <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8]">
                  <tr><th className="p-2.5">Month</th><th className="p-2.5 text-right">Orders</th><th className="p-2.5 text-right">Taxable Sales</th><th className="p-2.5 text-right">GST</th></tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8D8]">
                  {(financeBi.gstSummary?.byMonth || []).map((m: any) => (
                    <tr key={m.month}>
                      <td className="p-2.5 font-mono font-bold">{m.month}</td>
                      <td className="p-2.5 text-right tabular-nums">{m.orderCount}</td>
                      <td className="p-2.5 text-right tabular-nums">₹{m.taxableAmount.toLocaleString('en-IN')}</td>
                      <td className="p-2.5 text-right tabular-nums font-bold">₹{m.gstAmount.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'RECONCILIATION' && financeBi && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {[
              ['Cash Collections', financeBi.reconciliation?.cashCollections],
              ['UPI Collections', financeBi.reconciliation?.upiCollections],
              ['Card Collections', financeBi.reconciliation?.cardCollections],
              ['Advance Payments', financeBi.reconciliation?.advancePayments],
              ['Refunds Recorded', financeBi.reconciliation?.refunds],
            ].map(([lbl, val]) => (
              <div key={String(lbl)} className="bg-white rounded-[10px] border border-[#EFE8D8] p-4">
                <span className="font-bold uppercase text-[#4A3E2D] block">{lbl}</span>
                <strong className="text-lg font-black text-[#111111] mt-1 block">₹{Number(val || 0).toLocaleString('en-IN')}</strong>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase text-[#111111] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Order-to-Payment Discrepancies ({financeBi.reconciliation?.mismatchCount ?? 0})</span>
            </h3>
            <p className="text-xs text-[#4A3E2D]">
              Mismatches between Grand Total, Order Paid totals, and Verified Payment rows are flagged for review and never silently altered.
            </p>
            {financeBi.reconciliation?.overallBilledVsCollected && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs bg-[#FFFDF7] p-3 rounded-[8px] border border-[#EFE8D8]">
                <div><span className="text-[#4A3E2D] block">Total Billed</span><strong>₹{Number(financeBi.reconciliation.overallBilledVsCollected.totalBilled || 0).toLocaleString('en-IN')}</strong></div>
                <div><span className="text-[#4A3E2D] block">Verified Collected</span><strong>₹{Number(financeBi.reconciliation.overallBilledVsCollected.totalVerifiedCollected || 0).toLocaleString('en-IN')}</strong></div>
                <div><span className="text-[#4A3E2D] block">Outstanding Due</span><strong>₹{Number(financeBi.reconciliation.overallBilledVsCollected.totalOutstanding || 0).toLocaleString('en-IN')}</strong></div>
                <div><span className="text-[#4A3E2D] block">Excess Overpayments</span><strong className={financeBi.reconciliation.overallBilledVsCollected.excessOverpayments > 0 ? 'text-red-700' : 'text-emerald-700'}>₹{Number(financeBi.reconciliation.overallBilledVsCollected.excessOverpayments || 0).toLocaleString('en-IN')}</strong></div>
                <div><span className="text-[#4A3E2D] block">Equation Delta</span><strong className={Math.abs(financeBi.reconciliation.overallBilledVsCollected.equationDelta || 0) > 0.01 ? 'text-red-700' : 'text-emerald-700'}>₹{Number(financeBi.reconciliation.overallBilledVsCollected.equationDelta || 0).toLocaleString('en-IN')}</strong></div>
              </div>
            )}
            {(financeBi.reconciliation?.mismatches || []).length === 0 ? (
              <div className="p-4 rounded-[8px] bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                All non-cancelled orders reconcile cleanly against grand totals and verified Payment transactions.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8]">
                    <tr><th className="p-2.5">Bill #</th><th className="p-2.5">Grand Total</th><th className="p-2.5">Order Paid</th><th className="p-2.5">Payment Rows Sum</th><th className="p-2.5">Diff</th><th className="p-2.5">Reason</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8D8]">
                    {financeBi.reconciliation.mismatches.map((m: any) => (
                      <tr key={`${m.orderId}-${m.category || 'M'}`}>
                        <td className="p-2.5 font-mono font-bold">{m.billNumber}</td>
                        <td className="p-2.5">₹{Number(m.grandTotal || 0).toLocaleString('en-IN')}</td>
                        <td className="p-2.5">₹{Number(m.orderAmountPaid || 0).toLocaleString('en-IN')}</td>
                        <td className="p-2.5">₹{Number(m.verifiedPaymentsSum || 0).toLocaleString('en-IN')}</td>
                        <td className="p-2.5 font-bold text-red-700">₹{Number(m.difference || 0).toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-[#4A3E2D]">{m.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {(financeBi.reconciliation?.duplicatePayments || []).length > 0 && (
              <div className="pt-3 border-t border-[#EFE8D8] space-y-2">
                <h4 className="text-xs font-bold uppercase text-red-800">
                  Potential Duplicate Payment Flags ({financeBi.reconciliation.duplicatePayments.length})
                </h4>
                <div className="space-y-1.5">
                  {financeBi.reconciliation.duplicatePayments.map((d: any, idx: number) => (
                    <div key={`${d.orderId}-${idx}`} className="p-3 rounded-[8px] bg-red-50 border border-red-200 text-xs text-red-900">
                      Order <strong>#{d.orderId}</strong> has matching ₹{Number(d.amount).toLocaleString('en-IN')} ({d.paymentMethod}) transactions recorded within 60s: <span className="font-mono">{(d.paymentIds || []).join(', ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'BRANCH_MONTHLY' && financeBi && (
        <div className="space-y-4">
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs">
            <div><span className="text-[#4A3E2D] block font-bold uppercase">Period</span><strong className="text-sm text-[#111111]">{financeBi.monthlySummary?.periodLabel}</strong></div>
            <div><span className="text-[#4A3E2D] block font-bold uppercase">Total Collections</span><strong className="text-sm text-emerald-700">₹{(financeBi.monthlySummary?.totalCollections ?? 0).toLocaleString('en-IN')}</strong></div>
            <div><span className="text-[#4A3E2D] block font-bold uppercase">Total Expenses</span><strong className="text-sm text-[#111111]">₹{(financeBi.monthlySummary?.totalExpenses ?? 0).toLocaleString('en-IN')}</strong></div>
            <div><span className="text-[#4A3E2D] block font-bold uppercase">Outstanding Due</span><strong className="text-sm text-amber-700">₹{(financeBi.monthlySummary?.outstandingPayments ?? 0).toLocaleString('en-IN')}</strong></div>
            <div><span className="text-[#4A3E2D] block font-bold uppercase">Net Cash Flow</span><strong className="text-sm text-[#111111]">₹{(financeBi.monthlySummary?.netCashFlow ?? 0).toLocaleString('en-IN')}</strong></div>
          </div>

          <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase text-[#111111] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#111111]" /> Branch-Wise Finance
            </h3>
            <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8]">
                <tr><th className="p-2.5">Branch</th><th className="p-2.5 text-right">Revenue</th><th className="p-2.5 text-right">Collections</th><th className="p-2.5 text-right">Expenses</th><th className="p-2.5 text-right">Outstanding</th></tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8D8]">
                {(financeBi.branchFinance || []).map((bf: any) => (
                  <tr key={bf.branchId}>
                    <td className="p-2.5 font-bold text-[#111111]">{bf.branchName} ({bf.branchId})</td>
                    <td className="p-2.5 text-right tabular-nums">₹{bf.revenue.toLocaleString('en-IN')}</td>
                    <td className="p-2.5 text-right tabular-nums font-bold text-emerald-700">₹{bf.collections.toLocaleString('en-IN')}</td>
                    <td className="p-2.5 text-right tabular-nums">₹{bf.expenses.toLocaleString('en-IN')}</td>
                    <td className="p-2.5 text-right tabular-nums font-bold text-amber-700">₹{bf.outstanding.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {payModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleRecordPayment} className="bg-white rounded-[8px] max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#111111]">
              Record Payment — #{payModalOrder.customer.billNumber || payModalOrder.id}
            </h2>
            <p className="text-xs text-[#4A3E2D]">
              Customer: <strong>{payModalOrder.customer.customerName}</strong> · Current Balance: ₹
              {(payModalOrder.billing?.balanceAmount || 0).toLocaleString('en-IN')}
            </p>
            {payError && (
              <div className="p-2.5 rounded-[8px] bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {payError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Amount (INR) *</label>
                <input
                  required
                  type="number"
                  min="1"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full h-[42px] px-3.5 rounded-[8px] border border-[#EFE8D8] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Type</label>
                <select value={payType} onChange={(e) => setPayType(e.target.value as any)} className="w-full h-[42px] px-3 rounded-[8px] border border-[#EFE8D8] text-sm bg-white">
                  <option value="ADVANCE">Advance</option>
                  <option value="PARTIAL">Partial</option>
                  <option value="FINAL">Final</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Method</label>
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as any)} className="w-full h-[42px] px-3 rounded-[8px] border border-[#EFE8D8] text-sm bg-white">
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Transaction Ref (Optional)</label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="UPI / Receipt reference"
                  className="w-full h-[42px] px-3.5 rounded-[8px] border border-[#EFE8D8] text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayModalOrder(null)} className="h-[42px] px-4 rounded-[8px] bg-[#F5EBD0] text-sm font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="h-[42px] px-5 rounded-[8px] bg-[#111111] hover:bg-[#1A1710] text-white text-sm font-bold cursor-pointer disabled:opacity-50">
                {submitting ? 'Saving...' : 'Save Payment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
