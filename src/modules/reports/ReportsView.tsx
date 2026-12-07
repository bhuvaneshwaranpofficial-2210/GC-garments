import React, { useState } from 'react';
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

  const calcGrowth = (curr: number, prev: number): string => {
    if (prev === 0) return curr === 0 ? '0%' : 'N/A (0 prev)';
    const pct = ((curr - prev) / prev) * 100;
    return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
  };

  const todayCount = filterByPeriod(savedOrders, 'TODAY').length;
  const yestCount = filterByPeriod(savedOrders, 'YESTERDAY').length;
  const weekRev = filterByPeriod(savedOrders, 'THIS_WEEK').reduce((s, o) => s + (o.billing?.grandTotal || 0), 0);
  const prevWeekRev = filterByPeriod(savedOrders, 'PREVIOUS_WEEK').reduce((s, o) => s + (o.billing?.grandTotal || 0), 0);
  const monthRev = filterByPeriod(savedOrders, 'THIS_MONTH').reduce((s, o) => s + (o.billing?.grandTotal || 0), 0);
  const prevMonthRev = filterByPeriod(savedOrders, 'PREVIOUS_MONTH').reduce((s, o) => s + (o.billing?.grandTotal || 0), 0);

  const totalOrders = scopedOrders.length;
  const totalBilled = scopedOrders.reduce((sum, o) => sum + (o.billing?.grandTotal || 0), 0);
  const totalAdvance = scopedOrders.reduce((sum, o) => sum + (o.billing?.amountPaid ?? o.billing?.advanceAmount ?? 0), 0);
  const totalBalance = scopedOrders.reduce((sum, o) => sum + (o.billing?.balanceAmount || 0), 0);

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
    <div className="w-full flex flex-col gap-6 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 max-w-[1600px] mx-auto">
      <div className="bg-white text-[#2B211E] rounded-[10px] p-5 border border-[#D7D1C9] shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#2B211E] text-white flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#2B211E]">
                Operations &amp; Financial Audit Reports
              </h1>
              <span className="bg-[#F0EFEB] text-[#2B211E] text-[11px] font-semibold px-2.5 py-0.5 rounded-[6px] uppercase tracking-wider border border-[#D7D1C9]">
                8-Sheet XLSX Ready
              </span>
            </div>
            <p className="text-sm text-[#706862] mt-0.5">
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
            className="min-h-[42px] px-4 rounded-[8px] bg-[#3B2B25] hover:bg-slate-700 text-white font-bold text-sm flex items-center gap-2 border border-slate-600 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] px-4 rounded-[8px] bg-white hover:bg-[#F0EFEB] text-[#2B211E] font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Period Filter & Growth Comparisons */}
      <div className="bg-white p-4 rounded-[10px] border border-[#D7D1C9] flex flex-wrap items-center justify-between gap-3">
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
                period === key ? 'bg-[#2B211E] text-white' : 'bg-[#F0EFEB] text-[#2B211E] border border-[#D7D1C9]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-[#706862]">
          <span>Daily Orders: <strong className="text-[#2B211E]">{todayCount} vs {yestCount} ({calcGrowth(todayCount, yestCount)})</strong></span>
          <span>Weekly Rev: <strong className="text-[#2B211E]">₹{weekRev.toLocaleString('en-IN')} ({calcGrowth(weekRev, prevWeekRev)})</strong></span>
          <span>Monthly Rev: <strong className="text-[#2B211E]">₹{monthRev.toLocaleString('en-IN')} ({calcGrowth(monthRev, prevMonthRev)})</strong></span>
        </div>
      </div>

      {/* 8-Sheet Workbook Directory */}
      <div className="bg-white p-4 rounded-[10px] border border-[#D7D1C9] flex flex-wrap items-center gap-2 text-xs">
        <span className="font-bold uppercase text-[#706862] mr-1">Excel Workbook Worksheets:</span>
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
          <span key={ws} className="px-2.5 py-1 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9] font-semibold text-[#2B211E]">
            {ws}
          </span>
        ))}
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-[10px] border border-[#D7D1C9] flex flex-col gap-1">
          <span className="text-xs font-bold uppercase text-[#706862]">Total Orders</span>
          <strong className="text-3xl font-black text-[#2B211E]">{totalOrders}</strong>
          <span className="text-xs text-[#706862] font-semibold">{completedOrders} Completed / Delivered</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#D7D1C9] flex flex-col gap-1">
          <span className="text-xs font-bold uppercase text-[#706862]">Gross Billed</span>
          <strong className="text-3xl font-black text-[#2B211E]">₹{totalBilled.toLocaleString('en-IN')}</strong>
          <span className="text-xs text-[#706862] font-semibold">Period Eligible Value</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#D7D1C9] flex flex-col gap-1">
          <span className="text-xs font-bold uppercase text-[#706862]">Amount Collected</span>
          <strong className="text-3xl font-black text-emerald-700">₹{totalAdvance.toLocaleString('en-IN')}</strong>
          <span className="text-xs text-[#706862] font-semibold">Verified Payments</span>
        </div>

        <div className="bg-white p-5 rounded-[10px] border border-[#D7D1C9] flex flex-col gap-1">
          <span className="text-xs font-bold uppercase text-[#706862]">Outstanding Balance</span>
          <strong className="text-3xl font-black text-amber-700">₹{totalBalance.toLocaleString('en-IN')}</strong>
          <span className="text-xs text-[#706862] font-semibold">Pending Collection</span>
        </div>
      </div>

      {/* Pipeline Status Breakdown */}
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-6 flex flex-col gap-4">
        <h3 className="text-lg font-black text-[#2B211E] border-b border-[#D7D1C9] pb-3">
          Departmental Production Pipeline Status
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#F0EFEB] border border-[#D7D1C9] p-4 rounded-[10px] flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase text-[#706862]">1. Cutting Queue</span>
              <div className="text-2xl font-black text-[#2B211E] mt-1">{inCuttingOrders}</div>
            </div>
            <Scissors className="w-7 h-7 text-[#706862]" />
          </div>
          <div className="bg-[#F0EFEB] border border-[#D7D1C9] p-4 rounded-[10px] flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase text-[#706862]">2. Stitching Active</span>
              <div className="text-2xl font-black text-[#2B211E] mt-1">{inStitchingOrders}</div>
            </div>
            <Users className="w-7 h-7 text-[#706862]" />
          </div>
          <div className="bg-[#F0EFEB] border border-[#D7D1C9] p-4 rounded-[10px] flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase text-[#706862]">3. QC Inspection</span>
              <div className="text-2xl font-black text-[#2B211E] mt-1">{inQcOrders}</div>
            </div>
            <ShieldCheck className="w-7 h-7 text-[#706862]" />
          </div>
          <div className="bg-[#F0EFEB] border border-[#D7D1C9] p-4 rounded-[10px] flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase text-[#706862]">4. Completed / Ready</span>
              <div className="text-2xl font-black text-[#2B211E] mt-1">{completedOrders}</div>
            </div>
            <CheckCircle2 className="w-7 h-7 text-[#706862]" />
          </div>
        </div>
      </div>

      {/* Orders Ledger Audit Table */}
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] overflow-hidden flex flex-col">
        <div className="p-5 border-b border-[#D7D1C9] flex items-center justify-between">
          <h3 className="text-lg font-black text-[#2B211E]">Order Register ({period})</h3>
          <span className="text-xs font-bold text-[#706862]">{scopedOrders.length} records</span>
        </div>
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-sm border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-[#F0EFEB] border-b border-[#D7D1C9] text-xs font-bold text-[#706862] uppercase">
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
            <tbody className="divide-y divide-[#D7D1C9]">
              {scopedOrders.map(o => (
                <tr key={o.id} className="hover:bg-[#F0EFEB]">
                  <td className="py-3 px-4 font-mono font-bold text-[#2B211E]">{o.customer.billNumber || o.id}</td>
                  <td className="py-3 px-4 font-bold text-[#2B211E]">{o.customer.customerName}</td>
                  <td className="py-3 px-4 text-[#706862]">+91 {o.customer.primaryPhone}</td>
                  <td className="py-3 px-4 font-semibold text-[#2B211E]">{formatDateDDMMYYYY(o.billing.dueDate)}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-[8px] text-xs font-bold uppercase bg-[#E6E3DD] text-[#2B211E]">
                      {o.billing.priority}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs font-bold uppercase text-[#3B2B25]">{o.status.replace(/_/g, ' ')}</td>
                  <td className="py-3 px-4 text-right font-bold text-[#2B211E]">₹{o.billing.grandTotal.toLocaleString('en-IN')}</td>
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
