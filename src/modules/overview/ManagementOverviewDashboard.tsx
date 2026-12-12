import React, { useEffect, useState, useCallback } from 'react';
import { useOrder } from '../../context/OrderContext';
import { Order } from '../../types/order';
import { MyWorkTodayPanel } from '../../components/MyWorkTodayPanel';
import { ErpPageHeader } from '../../components/erp-ui/ErpDesignSystem';
import {
  BookOpen,
  UserCheck,
  Scissors,
  IndianRupee,
  Plus,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Package,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw,
  ShoppingBag,
  Calendar,
  Building2,
  Zap,
  Mail,
} from 'lucide-react';

interface ManagementOverviewDashboardProps {
  onOpenOrder: (order: Order) => void;
}

const PERIOD_OPTIONS = [
  { id: 'TODAY', label: 'Today' },
  { id: 'YESTERDAY', label: 'Yesterday' },
  { id: 'THIS_WEEK', label: 'This Week' },
  { id: 'PREVIOUS_WEEK', label: 'Previous Week' },
  { id: 'THIS_MONTH', label: 'This Month' },
  { id: 'PREVIOUS_MONTH', label: 'Previous Month' },
  { id: 'THIS_QUARTER', label: 'This Quarter' },
  { id: 'PREVIOUS_QUARTER', label: 'Previous Quarter' },
  { id: 'THIS_YEAR', label: 'This Year' },
  { id: 'PREVIOUS_YEAR', label: 'Previous Year' },
  { id: 'CUSTOM', label: 'Custom Range' },
] as const;

interface DeltaMetric {
  value: number;
  previousValue: number;
  diff: number;
  pctChange: number | null;
  zeroBaseline: boolean;
  displayChange: string;
  trend: 'up' | 'down' | 'flat';
  sentiment: 'positive' | 'negative' | 'neutral';
}

const KpiDeltaCard: React.FC<{
  title: string;
  metric: DeltaMetric | null;
  isCurrency?: boolean;
  onClick?: () => void;
  subtitle?: string;
}> = ({ title, metric, isCurrency, onClick, subtitle }) => {
  const val = metric?.value ?? 0;
  const prev = metric?.previousValue ?? 0;
  const diff = metric?.diff ?? 0;
  const fmt = (n: number) => (isCurrency ? `₹${Math.round(n).toLocaleString('en-IN')}` : n.toLocaleString('en-IN'));

  const badgeClass =
    metric?.sentiment === 'positive'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : metric?.sentiment === 'negative'
        ? 'bg-red-50 text-red-800 border-red-200'
        : 'bg-[#F5EBD0] text-[#080808] border-[#EFE8D8]';

  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left bg-white hover:bg-[#FFFDF7] rounded-[10px] border border-[#EFE8D8] p-4 transition-colors cursor-pointer flex flex-col justify-between gap-2 min-w-0 overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A3E2D] leading-snug">{title}</span>
        {metric && (
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border text-[11px] font-semibold whitespace-nowrap shrink-0 ${badgeClass}`}>
            {metric.trend === 'up' ? (
              <TrendingUp className="w-3 h-3 shrink-0" />
            ) : metric.trend === 'down' ? (
              <TrendingDown className="w-3 h-3 shrink-0" />
            ) : (
              <Minus className="w-3 h-3 shrink-0" />
            )}
            <span>{metric.displayChange}</span>
          </span>
        )}
      </div>
      <div className="text-2xl font-bold text-[#111111] tabular-nums">{metric ? fmt(val) : '—'}</div>
      <div className="text-[11px] text-[#4A3E2D] font-medium leading-snug break-words">
        {metric
          ? `Prev: ${fmt(prev)} · Diff: ${diff > 0 ? '+' : ''}${fmt(diff)}`
          : subtitle || 'Data unavailable'}
      </div>
    </button>
  );
};

export const ManagementOverviewDashboard: React.FC<ManagementOverviewDashboardProps> = ({
  onOpenOrder,
}) => {
  const { savedOrders, setActiveModule, createNewOrder, showToast } = useOrder();

  const [period, setPeriod] = useState<string>('THIS_MONTH');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [branchId, setBranchId] = useState<string>('ALL');
  const [analytics, setAnalytics] = useState<any>(null);
  const [loadingBi, setLoadingBi] = useState<boolean>(false);
  const [automationRunning, setAutomationRunning] = useState<boolean>(false);

  const loadAnalytics = useCallback(async () => {
    setLoadingBi(true);
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const qs = new URLSearchParams({ period, branchId });
      if (period === 'CUSTOM' && customStart) qs.set('startDate', customStart);
      if (period === 'CUSTOM' && customEnd) qs.set('endDate', customEnd);
      const res = await fetch(`/api/erp/analytics/dashboard?${qs.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok) setAnalytics(data);
      }
    } catch {
      // Fallback handled cleanly below
    } finally {
      setLoadingBi(false);
    }
  }, [period, branchId, customStart, customEnd]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics, savedOrders.length]);

  const handleRunPriorityRecalc = async () => {
    setAutomationRunning(true);
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const res = await fetch('/api/erp/automation/priority-recalculate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({ force: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        showToast(
          `Priority scan: ${data.evaluatedCount ?? 0} orders evaluated, ${data.changedCount ?? 0} escalated, ${data.alertsCreated ?? 0} alerts`,
          'success'
        );
        void loadAnalytics();
      } else {
        showToast(data?.error || 'Could not run priority recalculation', 'warning');
      }
    } finally {
      setAutomationRunning(false);
    }
  };

  const handleSendDailySummary = async () => {
    setAutomationRunning(true);
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const res = await fetch('/api/erp/automation/daily-summary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        showToast(
          `Daily digest processed for ${data.dispatches?.length || 0} manager recipient(s)`,
          'success'
        );
      } else {
        showToast(data?.error || 'Could not send daily summary', 'warning');
      }
    } finally {
      setAutomationRunning(false);
    }
  };

  const kpis = analytics?.kpis;
  const charts = analytics?.charts;
  const bi = analytics?.businessIntelligence;
  const recentOrders = [...savedOrders]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime())
    .slice(0, 6);

  const maxDailyOrders = Math.max(1, ...(charts?.dailyOrderTrends || []).map((d: any) => d.orders || 0));
  const maxWeeklyRev = Math.max(1, ...(charts?.weeklyRevenueTrends || []).map((w: any) => w.revenue || 0));
  const maxMonthlyCol = Math.max(1, ...(charts?.monthlyCollectionTrends || []).map((m: any) => Math.max(m.collections || 0, m.revenue || 0)));

  return (
    <div className="px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 space-y-4 max-w-[1600px] mx-auto">
      <ErpPageHeader
        title="Executive Business Intelligence"
        description={
          analytics?.period
            ? `${analytics.period.label} vs ${analytics.period.previousLabel} · Timezone: ${analytics.period.timezone}`
            : 'Real-time order pipeline, financial health, production workload, and branch performance'
        }
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunPriorityRecalc}
              disabled={automationRunning}
              className="h-10 px-3.5 rounded-[8px] bg-white hover:bg-[#FFFDF7] text-[#111111] border border-[#EFE8D8] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-[#8F702E]" />
              <span>Run Priority Check</span>
            </button>
            <button
              type="button"
              onClick={handleSendDailySummary}
              disabled={automationRunning}
              className="h-10 px-3.5 rounded-[8px] bg-white hover:bg-[#FFFDF7] text-[#111111] border border-[#EFE8D8] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-[#8F702E]" />
              <span>Dispatch Summary</span>
            </button>
          </div>
        }
        primaryAction={
          <button
            type="button"
            onClick={() => {
              createNewOrder();
              setActiveModule('FRONT_DESK');
            }}
            className="h-10 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            <span>New Order</span>
          </button>
        }
      />

      {/* Reporting Period Selector & Quick Action Bar */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Calendar className="w-4 h-4 text-[#1A1710]" />
            <span className="text-xs font-bold uppercase text-[#4A3E2D]">Reporting Period (IST):</span>
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`h-9 px-3 rounded-[8px] text-xs font-bold cursor-pointer transition-colors ${
                  period === opt.id
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#FFFDF7] hover:bg-[#EFE8D8] text-[#111111] border border-[#EFE8D8]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#4A3E2D]" />
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              aria-label="Filter by Branch"
              className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] bg-white text-xs font-bold text-[#111111]"
            >
              <option value="ALL">All Permitted Branches</option>
              {(analytics?.allowedBranches || []).map((b: any) => (
                <option key={b.branchId} value={b.branchId}>
                  {b.name} ({b.branchId})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => loadAnalytics()}
              className="h-9 w-9 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#EFE8D8] flex items-center justify-center cursor-pointer"
              title="Refresh BI Analytics"
            >
              <RefreshCw className={`w-4 h-4 text-[#111111] ${loadingBi ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {period === 'CUSTOM' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#EFE8D8]">
            <label className="text-xs font-bold text-[#4A3E2D]">From:</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] text-xs"
            />
            <label className="text-xs font-bold text-[#4A3E2D]">To:</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] text-xs"
            />
          </div>
        )}

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFE8D8]">
          <span className="text-[11px] font-bold uppercase text-[#4A3E2D] mr-1">Quick Actions:</span>
          {[
            { label: 'Order Book', icon: BookOpen, action: () => setActiveModule('ORDERS') },
            { label: 'Overdue Orders', icon: AlertTriangle, action: () => setActiveModule('ORDERS') },
            { label: 'Pending QC', icon: ShieldCheck, action: () => setActiveModule('QC_DEPT') },
            { label: 'Outstanding Payments', icon: IndianRupee, action: () => setActiveModule('ACCOUNTS') },
            { label: 'Online Orders', icon: ShoppingBag, action: () => setActiveModule('ONLINE_ORDERS') },
          ].map((qa) => (
            <button
              key={qa.label}
              type="button"
              onClick={qa.action}
              className="h-8 px-3 rounded-[8px] bg-[#FFFDF7] hover:bg-[#1A1710] hover:text-white border border-[#EFE8D8] text-xs font-semibold text-[#111111] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <qa.icon className="w-3.5 h-3.5" />
              <span>{qa.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Order Metrics */}
      {kpis && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#4A3E2D] mb-2.5">Order Metrics</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <KpiDeltaCard title="Total Orders" metric={kpis.orders.totalOrders} onClick={() => setActiveModule('ORDERS')} />
              <KpiDeltaCard title="New Orders" metric={kpis.orders.newOrders} onClick={() => setActiveModule('ORDERS')} />
              <KpiDeltaCard title="Active Orders" metric={kpis.orders.activeOrders} onClick={() => setActiveModule('ORDERS')} />
              <KpiDeltaCard title="Completed" metric={kpis.orders.completedOrders} onClick={() => setActiveModule('ORDERS')} />
              <KpiDeltaCard title="Delivered" metric={kpis.orders.deliveredOrders} onClick={() => setActiveModule('DISPATCH_DEPT')} />
              <KpiDeltaCard title="Pending" metric={kpis.orders.pendingOrders} onClick={() => setActiveModule('ORDERS')} />
              <KpiDeltaCard title="Cancelled" metric={kpis.orders.cancelledOrders} onClick={() => setActiveModule('ORDERS')} />
              <KpiDeltaCard title="Overdue" metric={kpis.orders.overdueOrders} onClick={() => setActiveModule('ORDERS')} />
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#4A3E2D] mb-2.5">Financial Metrics</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <KpiDeltaCard title="Total Order Value" metric={kpis.financial.totalOrderValue} isCurrency onClick={() => setActiveModule('ACCOUNTS')} />
              <KpiDeltaCard title="Eligible Revenue" metric={kpis.financial.revenue} isCurrency onClick={() => setActiveModule('REPORTS')} />
              <KpiDeltaCard title="Collections" metric={kpis.financial.collections} isCurrency onClick={() => setActiveModule('ACCOUNTS')} />
              <KpiDeltaCard title="Expenses" metric={kpis.financial.expenses} isCurrency onClick={() => setActiveModule('ACCOUNTS')} />
              <KpiDeltaCard title="Outstanding" metric={kpis.financial.outstandingBalance} isCurrency onClick={() => setActiveModule('ACCOUNTS')} />
              <KpiDeltaCard
                title="Operating Surplus"
                metric={kpis.financial.profit}
                isCurrency
                subtitle={kpis.financial.profitNote}
                onClick={() => setActiveModule('ACCOUNTS')}
              />
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#4A3E2D] mb-2.5">Production Metrics</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <KpiDeltaCard title="In Cutting" metric={kpis.production.inCutting} onClick={() => setActiveModule('CUTTING_DEPT')} />
              <KpiDeltaCard title="In Stitching" metric={kpis.production.inStitching} onClick={() => setActiveModule('STITCHING_DEPT')} />
              <KpiDeltaCard title="Ready for QC" metric={kpis.production.readyForQc} onClick={() => setActiveModule('QC_DEPT')} />
              <KpiDeltaCard title="QC Rejections" metric={kpis.production.qcRejections} onClick={() => setActiveModule('QC_DEPT')} />
              <KpiDeltaCard title="Rework Orders" metric={kpis.production.reworkOrders} onClick={() => setActiveModule('QC_DEPT')} />
              <KpiDeltaCard title="Ready for Delivery" metric={kpis.production.readyForDelivery} onClick={() => setActiveModule('DISPATCH_DEPT')} />
            </div>
          </div>
        </div>
      )}

      {/* Executive Business Health Overview */}
      {bi?.businessHealthSummary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {bi.businessHealthSummary.map((item: any) => (
            <div key={item.question} className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 space-y-1.5">
              <p className="text-xs font-bold text-[#4A3E2D] uppercase">{item.question}</p>
              <p className="text-sm font-bold text-[#111111]">{item.answer}</p>
            </div>
          ))}
        </div>
      )}

      {/* 10 Real-Database Visualisations */}
      {charts && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1 & 10. Daily Order & Overdue Trends */}
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111111]">1 &amp; 10. Daily Orders &amp; Overdue Trend (14d)</h3>
              <span className="text-xs text-[#4A3E2D]">Slate = Orders · Amber = Overdue</span>
            </div>
            <div className="flex items-end gap-1.5 h-36 pt-4">
              {(charts.dailyOrderTrends || []).map((d: any) => (
                <div key={d.date} className="flex-1 flex flex-col items-center gap-1 group" title={`${d.date}: ${d.orders} orders, ${d.overdue} overdue`}>
                  <div className="w-full flex items-end justify-center gap-0.5 h-24">
                    <div
                      className="w-2.5 bg-[#111111] rounded-t-[3px]"
                      style={{ height: `${Math.max(4, Math.round((d.orders / maxDailyOrders) * 100))}%` }}
                    />
                    {d.overdue > 0 && (
                      <div
                        className="w-1.5 bg-red-600 rounded-t-[3px]"
                        style={{ height: `${Math.max(8, Math.round((d.overdue / maxDailyOrders) * 100))}%` }}
                      />
                    )}
                  </div>
                  <span className="text-[9px] text-[#4A3E2D] rotate-0">{d.date.slice(8)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Weekly Revenue Trends */}
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111111]">2. Weekly Revenue Trends (8w)</h3>
              <span className="text-xs text-[#4A3E2D]">Eligible Order Value (INR)</span>
            </div>
            <div className="space-y-2">
              {(charts.weeklyRevenueTrends || []).map((w: any) => (
                <div key={w.weekStart} className="flex items-center gap-3 text-xs">
                  <span className="w-20 font-mono text-[#4A3E2D] shrink-0">{w.weekStart}</span>
                  <div className="flex-1 h-4 bg-[#FFFDF7] rounded-[4px] overflow-hidden border border-[#EFE8D8]">
                    <div
                      className="h-full bg-[#1A1710]"
                      style={{ width: `${Math.round((w.revenue / maxWeeklyRev) * 100)}%` }}
                    />
                  </div>
                  <span className="w-24 text-right font-bold text-[#111111]">₹{Math.round(w.revenue).toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Monthly Collection Trends */}
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111111]">3. Monthly Collection vs Revenue Trends (6m)</h3>
              <span className="text-xs text-[#4A3E2D]">Calendar Months</span>
            </div>
            <div className="space-y-2.5">
              {(charts.monthlyCollectionTrends || []).map((m: any) => (
                <div key={m.month} className="space-y-1 text-xs">
                  <div className="flex justify-between font-semibold text-[#111111]">
                    <span>{m.month}</span>
                    <span>Collected ₹{Math.round(m.collections).toLocaleString('en-IN')} / Billed ₹{Math.round(m.revenue).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="h-3 bg-[#FFFDF7] rounded-[4px] overflow-hidden border border-[#EFE8D8]">
                    <div
                      className="h-full bg-emerald-600"
                      style={{ width: `${Math.round((m.collections / maxMonthlyCol) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4 & 6. Production Stage & Department Workload */}
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#111111]">4 &amp; 6. Department Workload &amp; Production Stages</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {(charts.departmentWorkload || []).map((d: any) => (
                <button
                  key={d.department}
                  type="button"
                  onClick={() => setActiveModule('ORDERS')}
                  className="p-3 rounded-[10px] bg-[#FFFDF7] hover:bg-[#EFE8D8] border border-[#EFE8D8] text-left cursor-pointer"
                >
                  <span className="text-[11px] font-bold text-[#4A3E2D] block">{d.department}</span>
                  <strong className="text-xl font-black text-[#111111]">{d.count}</strong>
                </button>
              ))}
            </div>
            <div className="pt-2 border-t border-[#EFE8D8] flex flex-wrap gap-1.5">
              {(charts.ordersByProductionStage || []).slice(0, 8).map((st: any) => (
                <span key={st.stage} className="px-2.5 py-1 rounded-[8px] bg-[#F5EBD0] text-xs font-semibold text-[#111111]">
                  {st.stage}: <strong>{st.count}</strong>
                </span>
              ))}
            </div>
          </div>

          {/* 7 & 8 & 9. Category Performance, Payment Methods & Delivery Performance */}
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#111111]">7. Garment Category Performance</h3>
            <div className="space-y-2">
              {(charts.garmentCategoryPerformance || []).length === 0 ? (
                <p className="text-xs text-[#4A3E2D]">No garment category records in selected period.</p>
              ) : (
                charts.garmentCategoryPerformance.slice(0, 6).map((cat: any) => (
                  <div key={cat.category} className="flex items-center justify-between text-xs py-1.5 border-b border-[#EFE8D8]">
                    <span className="font-bold text-[#111111]">{cat.category}</span>
                    <span className="text-[#4A3E2D]">{cat.units} pcs · <strong>₹{Math.round(cat.revenue).toLocaleString('en-IN')}</strong></span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#111111]">8 &amp; 9. Payment Methods &amp; Delivery Performance</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <span className="text-[#4A3E2D] block">On-Time Delivery Rate</span>
                <strong className="text-lg font-black text-[#111111]">
                  {charts.deliveryPerformance?.onTimeRatePct !== null
                    ? `${charts.deliveryPerformance.onTimeRatePct}%`
                    : 'No completed deliveries'}
                </strong>
                <span className="block text-[11px] text-[#4A3E2D] mt-0.5">
                  On-Time: {charts.deliveryPerformance?.onTime ?? 0} · Late: {charts.deliveryPerformance?.late ?? 0}
                </span>
              </div>
              <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <span className="text-[#4A3E2D] block">QC First-Pass / Retention</span>
                <strong className="text-lg font-black text-[#111111]">
                  {bi?.productionEfficiency?.qcFirstPassRatePct !== null
                    ? `${bi.productionEfficiency.qcFirstPassRatePct}% QC`
                    : '—'}
                </strong>
                <span className="block text-[11px] text-[#4A3E2D] mt-0.5">
                  Repeat Customers: {bi?.customerRetention?.repeatPurchaseRatePct !== null ? `${bi.customerRetention.repeatPurchaseRatePct}%` : '—'}
                </span>
              </div>
            </div>
            <div className="space-y-1.5 text-xs">
              {(charts.paymentMethodDistribution || []).length === 0 ? (
                <p className="text-[#4A3E2D]">No verified payments in selected period.</p>
              ) : (
                charts.paymentMethodDistribution.map((pm: any) => (
                  <div key={pm.method} className="flex items-center justify-between py-1 border-b border-[#EFE8D8]">
                    <span className="font-bold text-[#111111]">{pm.method} ({pm.count} txns)</span>
                    <strong className="text-[#111111]">₹{Math.round(pm.amount).toLocaleString('en-IN')}</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. Branch Comparison Table (RBAC Scoped) */}
      {charts?.branchPerformance && (
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] overflow-x-auto">
          <div className="p-5 border-b border-[#EFE8D8] flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#111111] uppercase">5. Branch Performance Comparison (RBAC Scoped)</h3>
            <span className="text-xs text-[#4A3E2D]">{charts.branchPerformance.length} visible branch(es)</span>
          </div>
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8] text-xs font-bold uppercase text-[#4A3E2D]">
              <tr>
                <th className="py-3 px-4">Branch</th>
                <th className="py-3 px-4 text-right">Orders</th>
                <th className="py-3 px-4 text-right">Revenue</th>
                <th className="py-3 px-4 text-right">Collections</th>
                <th className="py-3 px-4 text-right">Pending Workload</th>
                <th className="py-3 px-4 text-right">Completed</th>
                <th className="py-3 px-4 text-right">On-Time Delivery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8D8]">
              {charts.branchPerformance.map((br: any) => (
                <tr key={br.branchId} className="hover:bg-[#FFFDF7]">
                  <td className="py-3 px-4 font-bold text-[#111111]">{br.branchName} ({br.branchId})</td>
                  <td className="py-3 px-4 text-right tabular-nums">{br.orders}</td>
                  <td className="py-3 px-4 text-right tabular-nums font-semibold">₹{Math.round(br.revenue).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-right tabular-nums font-semibold text-emerald-700">₹{Math.round(br.collections).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{br.pendingWorkload}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{br.completedOrders}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{br.onTimeDeliveryPct !== null ? `${br.onTimeDeliveryPct}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Existing Daily Operations Panel */}
      <MyWorkTodayPanel orders={savedOrders} onOpenOrder={onOpenOrder} />

      {/* Recent Orders */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFE8D8] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#111111]">Recent Orders</h3>
          <button
            type="button"
            onClick={() => setActiveModule('ORDERS')}
            className="text-xs font-semibold text-[#1A1710] hover:underline cursor-pointer"
          >
            View All Orders
          </button>
        </div>
        <div className="overflow-x-auto">
          {recentOrders.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4A3E2D]">No orders recorded yet.</div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8] text-[10.5px] font-bold uppercase text-[#4A3E2D]">
                <tr>
                  <th className="py-2.5 px-4">Order No</th>
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EBD0]">
                {recentOrders.map((ord) => (
                  <tr
                    key={ord.id}
                    onClick={() => onOpenOrder(ord)}
                    className="hover:bg-[#FFFDF7] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-bold text-[#1A1710] whitespace-nowrap">
                      #{ord.customer.billNumber || ord.id}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#111111]">
                      {ord.customer.customerName}
                      <span className="text-[#4A3E2D] font-normal ml-1.5">({ord.customer.customerId})</span>
                    </td>
                    <td className="py-2.5 px-4 text-[#4A3E2D] whitespace-nowrap">{ord.customer.date}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-[5px] bg-[#F5EBD0] text-[#111111] uppercase">
                        {ord.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums font-bold text-[#111111] whitespace-nowrap">
                      ₹{(ord.billing?.grandTotal || 0).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
