import React, { useEffect, useState } from 'react';
import { useOrder } from '../../context/OrderContext';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { getOrderPipelineBucket, isOrderDelivered } from '../../utils/pipelineStage';
import {
  BarChart3,
  Download,
  Printer,
  Scissors,
  Users,
  ShieldCheck,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';

export const ReportsView: React.FC = () => {
  const { savedOrders, showToast } = useOrder();
  const [period, setPeriod] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'PREVIOUS_WEEK' | 'THIS_MONTH' | 'PREVIOUS_MONTH' | 'THIS_QUARTER' | 'THIS_YEAR'>('THIS_MONTH');
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [financeBi, setFinanceBi] = useState<any>(null);
  const [biError, setBiError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setBiError(null);
    const token = localStorage.getItem('giriraj_staff_token');
    const apiPeriod = period === 'ALL' ? 'THIS_YEAR' : period;
    fetch(`/api/erp/analytics/finance?period=${encodeURIComponent(apiPeriod)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || `Backend finance analytics unavailable (HTTP ${res.status})`);
        }
        return res.json();
      })
      .then((data) => {
        if (active && data?.ok) setFinanceBi(data);
      })
      .catch((err: any) => {
        if (active) setBiError(err?.message || 'Unable to load backend finance analytics');
      });
    return () => {
      active = false;
    };
  }, [period]);

  const now = new Date();
  const todayStr = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const yesterdayStr = new Date(now.getTime() - 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86400000);

  const filterByPeriod = (orders: typeof savedOrders, p: typeof period) => {
    if (p === 'ALL') return orders;
    return orders.filter((o) => {
      const d = String(o.billing?.orderDate || o.customer?.date || '').slice(0, 10);
      if (!d) return false;
      if (p === 'TODAY') return d === todayStr;
      if (p === 'YESTERDAY') return d === yesterdayStr;
      if (p === 'THIS_YEAR') return d.startsWith(todayStr.slice(0, 4));
      if (p === 'THIS_MONTH') return d.startsWith(todayStr.slice(0, 7));
      if (p === 'PREVIOUS_MONTH') {
        const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return d.startsWith(prev.toISOString().slice(0, 7));
      }
      const dt = new Date(d + 'T00:00:00');
      if (Number.isNaN(dt.getTime())) return false;
      if (p === 'THIS_WEEK') return dt >= daysAgo(7);
      if (p === 'PREVIOUS_WEEK') return dt >= daysAgo(14) && dt < daysAgo(7);
      if (p === 'THIS_QUARTER') {
        const qStartMonth = Math.floor(now.getMonth() / 3) * 3;
        const qStart = new Date(now.getFullYear(), qStartMonth, 1);
        return dt >= qStart;
      }
      return true;
    });
  };

  const scopedOrders = filterByPeriod(savedOrders, period);
  const activeScopedOrders = scopedOrders.filter((o) => String(o.status || '').toUpperCase() !== 'CANCELLED');

  const calcGrowth = (curr: number, prev: number): string => {
    if (prev === 0) return curr === 0 ? '0%' : 'N/A (0 prev)';
    const pct = ((curr - prev) / prev) * 100;
    return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
  };

  const todayCount = filterByPeriod(savedOrders, 'TODAY').filter((o) => String(o.status || '').toUpperCase() !== 'CANCELLED').length;
  const yestCount = filterByPeriod(savedOrders, 'YESTERDAY').filter((o) => String(o.status || '').toUpperCase() !== 'CANCELLED').length;
  const weekRev = filterByPeriod(savedOrders, 'THIS_WEEK').filter((o) => String(o.status || '').toUpperCase() !== 'CANCELLED').reduce((s, o) => s + (o.billing?.grandTotal || 0), 0);
  const prevWeekRev = filterByPeriod(savedOrders, 'PREVIOUS_WEEK').filter((o) => String(o.status || '').toUpperCase() !== 'CANCELLED').reduce((s, o) => s + (o.billing?.grandTotal || 0), 0);
  const monthRev = filterByPeriod(savedOrders, 'THIS_MONTH').filter((o) => String(o.status || '').toUpperCase() !== 'CANCELLED').reduce((s, o) => s + (o.billing?.grandTotal || 0), 0);
  const prevMonthRev = filterByPeriod(savedOrders, 'PREVIOUS_MONTH').filter((o) => String(o.status || '').toUpperCase() !== 'CANCELLED').reduce((s, o) => s + (o.billing?.grandTotal || 0), 0);

  const totalOrders = activeScopedOrders.length;
  const totalBilled =
    typeof financeBi?.summary?.totalSales === 'number' && period !== 'ALL'
      ? financeBi.summary.totalSales
      : activeScopedOrders.reduce((sum, o) => sum + (o.billing?.grandTotal || 0), 0);
  const totalAdvance =
    typeof financeBi?.summary?.totalCollected === 'number' && period !== 'ALL'
      ? financeBi.summary.totalCollected
      : activeScopedOrders.reduce((sum, o) => sum + (o.billing?.amountPaid ?? o.billing?.advanceAmount ?? 0), 0);
  const totalBalance =
    typeof financeBi?.summary?.totalOutstanding === 'number' && period !== 'ALL'
      ? financeBi.summary.totalOutstanding
      : activeScopedOrders.reduce((sum, o) => sum + Math.max(0, o.billing?.balanceAmount || 0), 0);
  const totalExpenses =
    typeof financeBi?.summary?.totalExpenses === 'number' ? financeBi.summary.totalExpenses : 0;
  const netProfit =
    typeof financeBi?.summary?.netProfit === 'number' && totalExpenses > 0
      ? financeBi.summary.netProfit
      : totalExpenses > 0
      ? totalAdvance - totalExpenses
      : null;

  const completedOrders = scopedOrders.filter(o => {
    const bucket = getOrderPipelineBucket(o);
    return bucket === 'DISPATCH' || bucket === 'DELIVERED' || o.status === 'COMPLETED' || isOrderDelivered(o);
  }).length;
  const inCuttingOrders = scopedOrders.filter(o => getOrderPipelineBucket(o) === 'CUTTING').length;
  const inStitchingOrders = scopedOrders.filter(o => getOrderPipelineBucket(o) === 'STITCHING').length;
  const inQcOrders = scopedOrders.filter(o => getOrderPipelineBucket(o) === 'QC').length;

  const handleExportCSV = () => {
    const headers = ['Order ID', 'Serial No', 'Customer Name', 'Phone', 'Order Date', 'Due Date', 'Priority', 'Status', 'Grand Total', 'Paid', 'Balance'];
    const rows = scopedOrders.map(o => [
      o.id,
      o.serialNumber,
      `"${o.customer.customerName}"`,
      o.customer.primaryPhone,
      formatDateDDMMYYYY(o.billing.orderDate, ''),
      formatDateDDMMYYYY(o.billing.dueDate, ''),
      o.billing.priority,
      o.status,
      o.billing.grandTotal,
      o.billing.amountPaid ?? o.billing.advanceAmount,
      o.billing.balanceAmount,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `giriraj_garments_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportExcel = async () => {
    setDownloadingExcel(true);
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const apiPeriod = period === 'ALL' ? 'THIS_YEAR' : period;
      const res = await fetch(`/api/erp/reports/excel?period=${encodeURIComponent(apiPeriod)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || `Excel export denied (${res.status})`, 'warning');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `GCG_Business_Report_${apiPeriod}_${todayStr}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('Downloaded 8-sheet Excel workbook (.xlsx)', 'success');
    } catch {
      showToast('Failed to generate multi-sheet Excel report', 'warning');
    } finally {
      setDownloadingExcel(false);
    }
  };

  return (
    <div className="w-full flex flex-col gap-4 px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 max-w-[1600px] mx-auto">
      {biError && (
        <div className="px-4 py-2.5 rounded-[8px] border border-[#B42335]/40 bg-[#FFFDF7] text-xs font-bold text-[#B42335]">
          Backend Finance Analytics Notice: {biError} (Showing active non-cancelled local order summary where applicable.)
        </div>
      )}
      <div className="bg-white text-[#111111] rounded-[10px] p-5 border border-[#EFE8D8] shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
                Operations &amp; Financial Audit Reports
              </h1>
              <span className="bg-[#FFFDF7] text-[#111111] text-[11px] font-semibold px-2.5 py-0.5 rounded-[6px] uppercase tracking-wider border border-[#EFE8D8]">
                8-Sheet XLSX Ready
              </span>
            </div>
            <p className="text-sm text-[#4A3E2D] mt-0.5">
              Production pipeline velocity, multi-sheet Excel export, CSV register, and print audit
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={downloadingExcel}
            className="h-10 px-4 rounded-[8px] bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 shadow-2xs"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{downloadingExcel ? 'Building XLSX...' : 'Export 8-Sheet Excel (.xlsx)'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="min-h-[42px] px-4 rounded-[8px] bg-[#1A1710] hover:bg-[#111111] text-white font-bold text-sm flex items-center gap-2 border border-[#D6B66B] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] px-4 rounded-[8px] bg-white hover:bg-[#FFFDF7] text-[#111111] font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Period Filter & Growth Comparisons */}
      <div className="bg-white p-4 rounded-[10px] border border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['ALL', 'All Time'],
            ['TODAY', 'Today'],
            ['YESTERDAY', 'Yesterday'],
            ['THIS_WEEK', 'This Week'],
            ['PREVIOUS_WEEK', 'Prev Week'],
            ['THIS_MONTH', 'This Month'],
            ['PREVIOUS_MONTH', 'Prev Month'],
            ['THIS_QUARTER', 'This Quarter'],
            ['THIS_YEAR', 'This Year'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`h-9 px-3 rounded-[8px] text-xs font-bold cursor-pointer ${
                period === key ? 'bg-[#111111] text-white' : 'bg-[#FFFDF7] text-[#111111] border border-[#EFE8D8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-[#4A3E2D]">
          <span>Daily Orders: <strong className="text-[#111111]">{todayCount} vs {yestCount} ({calcGrowth(todayCount, yestCount)})</strong></span>
          <span>Weekly Rev: <strong className="text-[#111111]">₹{weekRev.toLocaleString('en-IN')} ({calcGrowth(weekRev, prevWeekRev)})</strong></span>
          <span>Monthly Rev: <strong className="text-[#111111]">₹{monthRev.toLocaleString('en-IN')} ({calcGrowth(monthRev, prevMonthRev)})</strong></span>
        </div>
      </div>

      {/* 8-Sheet Workbook Directory */}
      <div className="bg-white p-4 rounded-[10px] border border-[#EFE8D8] flex flex-wrap items-center gap-2 text-xs">
        <span className="font-bold uppercase text-[#4A3E2D] mr-1">Excel Workbook Worksheets:</span>
        {[
          '1. Order Summary',
          '2. Revenue',
          '3. Collections',
          '4. Expenses',
          '5. Outstanding Payments',
          '6. Branch Performance',
          '7. Customer Analytics',
          '8. Production Performance',
        ].map((ws) => (
          <span key={ws} className="px-2.5 py-1 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] font-semibold text-[#111111]">
            {ws}
          </span>
        ))}
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] flex flex-col gap-1">
          <span className="text-xs font-bold uppercase text-[#4A3E2D]">Total Orders</span>
          <strong className="text-2xl sm:text-3xl font-black text-[#111111]">{totalOrders}</strong>
          <span className="text-xs text-[#4A3E2D] font-semibold">{completedOrders} Completed / Delivered</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] flex flex-col gap-1">
          <span className="text-xs font-bold uppercase text-[#4A3E2D]">Gross Billed</span>
          <strong className="text-2xl sm:text-3xl font-black text-[#111111]">₹{totalBilled.toLocaleString('en-IN')}</strong>
          <span className="text-xs text-[#4A3E2D] font-semibold">Period Eligible Value</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] flex flex-col gap-1">
          <span className="text-xs font-bold uppercase text-[#4A3E2D]">Amount Collected</span>
          <strong className="text-2xl sm:text-3xl font-black text-emerald-700">₹{totalAdvance.toLocaleString('en-IN')}</strong>
          <span className="text-xs text-[#4A3E2D] font-semibold">Verified Payments</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] flex flex-col gap-1">
          <span className="text-xs font-bold uppercase text-[#4A3E2D]">Outstanding Balance</span>
          <strong className="text-2xl sm:text-3xl font-black text-amber-700">₹{totalBalance.toLocaleString('en-IN')}</strong>
          <span className="text-xs text-[#4A3E2D] font-semibold">Pending Collection</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] flex flex-col gap-1">
          <span className="text-xs font-bold uppercase text-[#4A3E2D]">Expenses</span>
          <strong className="text-2xl sm:text-3xl font-black text-red-700">₹{totalExpenses.toLocaleString('en-IN')}</strong>
          <span className="text-xs text-[#4A3E2D] font-semibold">MariaDB Expense Ledger</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#EFE8D8] flex flex-col gap-1">
          <span className="text-xs font-bold uppercase text-[#4A3E2D]">Net Profit</span>
          <strong className={`text-2xl sm:text-3xl font-black ${netProfit === null ? 'text-[#8F702E]' : netProfit >= 0 ? 'text-emerald-700' : 'text-[#B42335]'}`}>
            {netProfit === null ? 'N/A (No Expenses)' : `₹${netProfit.toLocaleString('en-IN')}`}
          </strong>
          <span className="text-xs text-[#4A3E2D] font-semibold">Collected − Expenses</span>
        </div>
      </div>

      {/* Pipeline Status Breakdown */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-6 flex flex-col gap-4">
        <h3 className="text-lg font-black text-[#111111] border-b border-[#EFE8D8] pb-3">
          Departmental Production Pipeline Status
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#FFFDF7] border border-[#EFE8D8] p-4 rounded-[10px] flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase text-[#4A3E2D]">1. Cutting Queue</span>
              <div className="text-2xl font-black text-[#111111] mt-1">{inCuttingOrders}</div>
            </div>
            <Scissors className="w-7 h-7 text-[#4A3E2D]" />
          </div>
          <div className="bg-[#FFFDF7] border border-[#EFE8D8] p-4 rounded-[10px] flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase text-[#4A3E2D]">2. Stitching Active</span>
              <div className="text-2xl font-black text-[#111111] mt-1">{inStitchingOrders}</div>
            </div>
            <Users className="w-7 h-7 text-[#4A3E2D]" />
          </div>
          <div className="bg-[#FFFDF7] border border-[#EFE8D8] p-4 rounded-[10px] flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase text-[#4A3E2D]">3. QC Inspection</span>
              <div className="text-2xl font-black text-[#111111] mt-1">{inQcOrders}</div>
            </div>
            <ShieldCheck className="w-7 h-7 text-[#4A3E2D]" />
          </div>
          <div className="bg-[#FFFDF7] border border-[#EFE8D8] p-4 rounded-[10px] flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase text-[#4A3E2D]">4. Completed / Ready</span>
              <div className="text-2xl font-black text-[#111111] mt-1">{completedOrders}</div>
            </div>
            <CheckCircle2 className="w-7 h-7 text-[#4A3E2D]" />
          </div>
        </div>
      </div>

      {/* Orders Ledger Audit Table */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] overflow-hidden flex flex-col">
        <div className="p-5 border-b border-[#EFE8D8] flex items-center justify-between">
          <h3 className="text-lg font-black text-[#111111]">Order Register ({period})</h3>
          <span className="text-xs font-bold text-[#4A3E2D]">{scopedOrders.length} records</span>
        </div>
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-sm border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-[#FFFDF7] border-b border-[#EFE8D8] text-xs font-bold text-[#4A3E2D] uppercase">
                <th className="py-3 px-4">Order / Bill</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Total (₹)</th>
                <th className="py-3 px-4 text-right">Balance (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8D8]">
              {scopedOrders.map(o => (
                <tr key={o.id} className="hover:bg-[#FFFDF7]">
                  <td className="py-3 px-4 font-mono font-bold text-[#111111]">{o.customer.billNumber || o.id}</td>
                  <td className="py-3 px-4 font-bold text-[#111111]">{o.customer.customerName}</td>
                  <td className="py-3 px-4 text-[#4A3E2D]">+91 {o.customer.primaryPhone}</td>
                  <td className="py-3 px-4 font-semibold text-[#111111]">{formatDateDDMMYYYY(o.billing.dueDate)}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-[8px] text-xs font-bold uppercase bg-[#F5EBD0] text-[#111111]">
                      {o.billing.priority}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs font-bold uppercase text-[#1A1710]">{o.status.replace(/_/g, ' ')}</td>
                  <td className="py-3 px-4 text-right font-bold text-[#111111]">₹{o.billing.grandTotal.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-right font-bold text-amber-700">₹{o.billing.balanceAmount.toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
