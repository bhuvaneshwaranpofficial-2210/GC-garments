import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Receipt,
  Percent,
  FileText,
  History,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  PlusCircle,
  ArrowDownUp,
} from 'lucide-react';
import { useOrder } from '../../context/OrderContext';
import { api } from '../../services/api';
import { Order } from '../../types/order';
import { fetchWithAuth } from '../inventory/inventoryApi';
import {
  AccountingBooksWorkspace,
  RegistersAndAssetsWorkspace,
  GstTaxationWorkspace,
  TaxFilingPackageWorkspace,
  AuditAndCaWorkspace,
} from './AccountingWorkspaces';
import { fmtInr } from './AccountingPdfPrint';

type FinanceSectionId =
  | 'DASHBOARD'
  | 'ACCOUNTING'
  | 'REGISTERS'
  | 'GST'
  | 'TAX_FILING'
  | 'AUDIT'
  | 'CA';

const SECTIONS: Array<{ id: FinanceSectionId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'DASHBOARD', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'ACCOUNTING', label: 'Accounting', icon: BookOpen },
  { id: 'REGISTERS', label: 'Registers & Assets', icon: Receipt },
  { id: 'GST', label: 'GST & Tax', icon: Percent },
  { id: 'TAX_FILING', label: 'Tax Filing', icon: FileText },
  { id: 'AUDIT', label: 'Audit Trail', icon: History },
  { id: 'CA', label: 'CA Workspace', icon: ShieldCheck },
];

function currentIndianFy(): string {
  const now = new Date();
  const start = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

interface AccountsViewProps {
  staffRole?: string;
}

export const AccountsView: React.FC<AccountsViewProps> = ({ staffRole }) => {
  const { savedOrders, showToast, refreshOrders } = useOrder();
  const [section, setSection] = useState<FinanceSectionId>('DASHBOARD');
  const [fy, setFy] = useState<string>(currentIndianFy());
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Preserved ERP Order Payment Collection Modal
  const [payModalOrder, setPayModalOrder] = useState<Order | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER'>('CASH');
  const [payRef, setPayRef] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);

  const canWrite = ['SUPER_ADMIN', 'OWNER', 'ACCOUNTS'].includes(String(staffRole || 'SUPER_ADMIN').toUpperCase());

  const notify = useCallback((type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast((c) => (c?.msg === msg ? null : c)), 4500);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ fy });
      if (dateFrom && dateTo) {
        p.set('from', dateFrom);
        p.set('to', dateTo);
      }
      const res = await fetchWithAuth(`/api/accounting/dashboard?${p.toString()}`);
      if (res.ok) setDashboard(await res.json());
    } catch (err: any) {
      notify('err', err?.message || 'Failed to load financial dashboard');
    } finally {
      setLoading(false);
    }
  }, [fy, dateFrom, dateTo, notify]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleSyncErp = async () => {
    setSyncing(true);
    try {
      const res = await fetchWithAuth('/api/accounting/sync-erp', { method: 'POST' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Sync failed');
      notify(
        'ok',
        `ERP Sync Complete: ${d.syncedOrders} ERP orders, ${d.syncedShopBills} shop bills, ${d.syncedPayments} payments, ${d.syncedPurchases} POs posted.`
      );
      await loadDashboard();
    } catch (err: any) {
      notify('err', err?.message || 'ERP ledger sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleRecordErpPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalOrder) return;
    const num = Number(payAmount);
    if (!Number.isFinite(num) || num <= 0) return;
    setPaySubmitting(true);
    try {
      const res = await api.recordPayment({
        orderId: payModalOrder.id,
        amount: num,
        paymentType: num >= Number(payModalOrder.billing?.balanceAmount || 0) ? 'FINAL' : 'PARTIAL',
        paymentMethod: payMethod,
        transactionReference: payRef.trim() || undefined,
        idempotencyKey: `PAY-${payModalOrder.id}-${Date.now()}`,
      });
      if ((res as any)?.error) throw new Error((res as any).error);
      showToast('Payment recorded successfully.', 'success');
      setPayModalOrder(null);
      setPayAmount('');
      setPayRef('');
      await refreshOrders();
      await fetchWithAuth('/api/accounting/sync-erp', { method: 'POST' }).catch(() => {});
      await loadDashboard();
    } catch (err: any) {
      notify('err', err?.message || 'Failed to record payment');
    } finally {
      setPaySubmitting(false);
    }
  };

  const k = dashboard?.kpis || {};
  const business = dashboard?.gstConfig || { businessName: 'Giriraj City Garments' };
  const pendingOrders = savedOrders.filter(
    (o) => String(o.status || '').toUpperCase() !== 'CANCELLED' && Number(o.billing?.balanceAmount || 0) > 0
  );

  const sharedProps = {
    fy,
    dateFrom,
    dateTo,
    business,
    canWrite,
    onRefreshDashboard: loadDashboard,
    notify,
  };

  return (
    <div className="p-3 sm:p-5 max-w-[1540px] mx-auto space-y-4">
      {/* Compact Header & Financial Year Controls */}
      <div className="bg-white border border-[#E5E5E5] rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#111111] tracking-tight">Accounts, Taxation &amp; Auditing</h1>
          <p className="text-xs text-[#666666]">
            Double-entry ledger, Indian GST preparation, 15-schedule tax package &amp; immutable CA audit trail
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Financial Year"
            value={fy}
            onChange={(e) => { setFy(e.target.value); setDateFrom(''); setDateTo(''); }}
            className="min-h-[40px] px-3 text-xs font-bold border border-[#D4D4D4] rounded-lg bg-white"
          >
            <option value="2026-27">FY 2026-27</option>
            <option value="2025-26">FY 2025-26</option>
            <option value="2024-25">FY 2024-25</option>
          </select>

          <input
            type="date"
            aria-label="From Date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="min-h-[40px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg bg-white"
          />
          <input
            type="date"
            aria-label="To Date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="min-h-[40px] px-2.5 text-xs border border-[#D4D4D4] rounded-lg bg-white"
          />

          {canWrite && (
            <button
              type="button"
              onClick={() => void handleSyncErp()}
              disabled={syncing}
              className="min-h-[40px] px-3.5 text-xs font-bold bg-[#111111] text-white hover:bg-[#262626] rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ArrowDownUp className={`w-4 h-4 text-[#C6A75E] ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing…' : 'Sync ERP Ledger'}
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="min-h-[40px] px-3 text-xs font-semibold border border-[#D4D4D4] hover:bg-[#FAF7F0] rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 7-Section Clean Navigation */}
      <nav aria-label="Accounting & Auditing Sections" className="bg-white border border-[#E5E5E5] rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto">
        {SECTIONS.map((sec) => {
          const Icon = sec.icon;
          const active = section === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSection(sec.id)}
              className={`min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition cursor-pointer ${
                active ? 'bg-[#111111] text-white' : 'text-[#333333] hover:bg-[#FAF7F0]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C6A75E]' : 'text-[#666666]'}`} />
              <span>{sec.label}</span>
              {sec.id === 'AUDIT' && (dashboard?.discrepancyCount || 0) > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-red-600 text-white">
                  {dashboard.discrepancyCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`px-4 py-2.5 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
            toast.type === 'ok' ? 'bg-[#FAF7F0] border-[#C6A75E] text-[#111111]' : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4 text-[#9A7B2C]" /> : <AlertTriangle className="w-4 h-4 text-red-600" />}
          {toast.msg}
        </div>
      )}

      {/* ── 1. FINANCIAL DASHBOARD ── */}
      {section === 'DASHBOARD' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
            {[
              { label: 'Total Sales', value: fmtInr(k.totalSales || 0) },
              { label: 'Total Purchases', value: fmtInr(k.totalPurchases || 0) },
              { label: 'Total Expenses', value: fmtInr(k.totalExpenses || 0) },
              { label: 'Gross Profit', value: fmtInr(k.grossProfit || 0) },
              { label: 'Net Profit', value: fmtInr(k.netProfit || 0), highlight: true },
              { label: 'Customer Outstanding', value: fmtInr(k.outstandingReceivables || 0) },
              { label: 'Supplier Payables', value: fmtInr(k.supplierPayables || 0) },
              { label: 'Cash Balance', value: fmtInr(k.cashBalance || 0) },
              { label: 'Bank Balance', value: fmtInr(k.bankBalance || 0) },
              { label: 'GST Payable', value: fmtInr(k.gstPayable || 0) },
              { label: 'GST Input Credit (ITC)', value: fmtInr(k.gstInputItc || 0) },
              { label: 'Audit Discrepancies', value: String(dashboard?.discrepancyCount || 0) },
            ].map((card) => (
              <div
                key={card.label}
                className={`bg-white border rounded-xl p-3.5 ${card.highlight ? 'border-[#C6A75E] bg-[#FAF7F0]/50' : 'border-[#E5E5E5]'}`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#666666]">{card.label}</div>
                <div className="text-lg font-bold text-[#111111] mt-1">{card.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Monthly Financial Summary */}
            <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#F0F0F0] flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#111111]">Monthly Financial Summary (FY {fy})</h2>
                <button type="button" onClick={() => setSection('TAX_FILING')} className="text-xs font-semibold text-[#9A7B2C] hover:underline cursor-pointer">
                  Tax Package →
                </button>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-[#111111] text-white uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-3 py-2">Month</th>
                    <th className="text-right px-3 py-2">Sales</th>
                    <th className="text-right px-3 py-2">Purchases</th>
                    <th className="text-right px-3 py-2">Expenses</th>
                    <th className="text-right px-3 py-2">Receipts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0F0]">
                  {(dashboard?.monthlySummary || []).length === 0 ? (
                    <tr><td colSpan={5} className="text-center py-6 text-[#666666]">Click <strong>"Sync ERP Ledger"</strong> to populate posted figures from Orders, Shop Bills &amp; POs.</td></tr>
                  ) : (dashboard.monthlySummary || []).map((m: any) => (
                    <tr key={m.month} className="hover:bg-[#FAF7F0]">
                      <td className="px-3 py-2 font-mono font-bold">{m.month}</td>
                      <td className="px-3 py-2 text-right">{fmtInr(m.sales)}</td>
                      <td className="px-3 py-2 text-right">{fmtInr(m.purchases)}</td>
                      <td className="px-3 py-2 text-right">{fmtInr(m.expenses)}</td>
                      <td className="px-3 py-2 text-right font-semibold">{fmtInr(m.receipts)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Preserved ERP Order Payment Collection */}
            <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#F0F0F0] flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#111111]">Pending ERP Order Balances ({pendingOrders.length})</h2>
              </div>
              <div className="divide-y divide-[#F0F0F0] max-h-[300px] overflow-y-auto text-xs">
                {pendingOrders.length === 0 ? (
                  <div className="p-6 text-center text-[#666666]">No pending ERP order balances.</div>
                ) : pendingOrders.slice(0, 12).map((ord) => (
                  <div key={ord.id} className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-[#FAF7F0]">
                    <div>
                      <div className="font-bold text-[#111111]">{ord.customer?.customerName || 'Customer'} <span className="font-mono text-[#666666]">({ord.customer?.billNumber || ord.id})</span></div>
                      <div className="text-[11px] text-[#666666]">Balance Due: <strong className="text-red-600">{fmtInr(ord.billing?.balanceAmount || 0)}</strong></div>
                    </div>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayModalOrder(ord);
                          setPayAmount(String(ord.billing?.balanceAmount || 0));
                        }}
                        className="min-h-[34px] px-3 text-xs font-bold bg-[#111111] text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5 text-[#C6A75E]" /> Collect
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {section === 'ACCOUNTING' && <AccountingBooksWorkspace {...sharedProps} />}
      {section === 'REGISTERS' && <RegistersAndAssetsWorkspace {...sharedProps} />}
      {section === 'GST' && <GstTaxationWorkspace {...sharedProps} />}
      {section === 'TAX_FILING' && <TaxFilingPackageWorkspace {...sharedProps} />}
      {section === 'AUDIT' && <AuditAndCaWorkspace {...sharedProps} mode="AUDIT" />}
      {section === 'CA' && <AuditAndCaWorkspace {...sharedProps} mode="CA" />}

      {/* Preserved Record Payment Modal */}
      {payModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={handleRecordErpPayment} className="bg-white rounded-xl border border-[#E5D4A6] shadow-2xl w-full max-w-md p-5 space-y-3.5">
            <h3 className="text-base font-bold text-[#111111]">Record Payment — {payModalOrder.customer?.billNumber || payModalOrder.id}</h3>
            <p className="text-xs text-[#666666]">Customer: <strong>{payModalOrder.customer?.customerName}</strong> • Remaining: <strong>{fmtInr(payModalOrder.billing?.balanceAmount || 0)}</strong></p>
            <div>
              <label className="block text-xs font-semibold mb-1">Amount (₹)</label>
              <input type="number" step="0.01" min="1" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full min-h-[40px] px-3 text-sm border border-[#D4D4D4] rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Payment Mode</label>
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as any)} className="w-full min-h-[40px] px-3 text-sm border border-[#D4D4D4] rounded-lg bg-white">
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reference / UTR (Optional)</label>
              <input value={payRef} onChange={(e) => setPayRef(e.target.value)} className="w-full min-h-[40px] px-3 text-sm border border-[#D4D4D4] rounded-lg" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayModalOrder(null)} className="min-h-[38px] px-4 text-xs font-semibold border border-[#D4D4D4] rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={paySubmitting} className="min-h-[38px] px-4 text-xs font-bold bg-[#111111] text-white rounded-lg cursor-pointer disabled:opacity-50">{paySubmitting ? 'Saving…' : 'Confirm Payment'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
