import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Clock, AlertTriangle, ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import { Order } from '../types/order';

interface WorkTask {
  taskId: string;
  orderId: string;
  department: string;
  title: string;
  status: 'PENDING' | 'COMPLETED';
  completedBy?: string;
  completedAt?: string;
  customerName?: string;
  dueDate?: string;
  priority?: string;
  isOverdue?: boolean;
  isDueToday?: boolean;
}

interface AlertItem {
  _id: string;
  orderId: string;
  department: string;
  title: string;
  reason: string;
  isRead: boolean;
}

interface MyWorkTodayPanelProps {
  orders: Order[];
  onOpenOrder: (order: Order) => void;
}

type WorkFilterTab = 'ALL' | 'ASSIGNED_TO_ME' | 'DUE_TODAY' | 'OVERDUE' | 'COMPLETED';

const ROLE_TO_DEPT: Record<string, string> = {
  FRONT_DESK: 'FRONT_DESK',
  CUTTING: 'CUTTING',
  STITCHING: 'STITCHING',
  QC: 'QC',
  DISPATCH: 'DISPATCH',
  ACCOUNTS: 'PAYMENT',
};

export const MyWorkTodayPanel: React.FC<MyWorkTodayPanelProps> = ({ orders, onOpenOrder }) => {
  const [pending, setPending] = useState<WorkTask[]>([]);
  const [completedToday, setCompletedToday] = useState<WorkTask[]>([]);
  const [overdue, setOverdue] = useState<WorkTask[]>([]);
  const [dueToday, setDueToday] = useState<WorkTask[]>([]);
  const [staffRole, setStaffRole] = useState<string>('');
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [activeTab, setActiveTab] = useState<WorkFilterTab>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const authHeaders = () => {
    const token = localStorage.getItem('giriraj_staff_token') || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [workRes, alertRes] = await Promise.all([
        fetch('/api/work-today', { credentials: 'include', cache: 'no-store', headers: authHeaders() }),
        fetch('/api/alerts', { credentials: 'include', cache: 'no-store', headers: authHeaders() }),
      ]);
      if (workRes.ok) {
        const w = await workRes.json();
        setPending(Array.isArray(w.pending) ? w.pending : []);
        setCompletedToday(Array.isArray(w.completedToday) ? w.completedToday : []);
        setOverdue(Array.isArray(w.overdue) ? w.overdue : []);
        setDueToday(Array.isArray(w.dueToday) ? w.dueToday : []);
        setStaffRole(String(w.staffRole || ''));
      } else {
        setError(`Unable to load tasks (${workRes.status})`);
      }
      if (alertRes.ok) {
        const a = await alertRes.json();
        setAlerts(Array.isArray(a) ? a.filter((x: AlertItem) => !x.isRead) : []);
      }
    } catch (err: any) {
      setError(err?.message || 'Network error loading work queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const markTaskDone = async (task: WorkTask) => {
    const key = `${task.orderId}-${task.taskId}`;
    setBusyKey(key);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(task.orderId)}/checklist/${encodeURIComponent(task.taskId)}`,
        {
          method: 'PATCH',
          credentials: 'include',
          cache: 'no-store',
          headers: authHeaders(),
          body: JSON.stringify({ status: 'COMPLETED' }),
        }
      );
      if (res.ok) {
        await loadData();
      }
    } finally {
      setBusyKey(null);
    }
  };

  const dismissAlert = async (alertId: string) => {
    await fetch(`/api/alerts/${encodeURIComponent(alertId)}/read`, {
      method: 'PATCH',
      credentials: 'include',
      cache: 'no-store',
      headers: authHeaders(),
    });
    setAlerts((prev) => prev.filter((a) => a._id !== alertId));
  };

  const openOrderById = (orderId: string) => {
    const found = orders.find((o) => o.id === orderId);
    if (found) onOpenOrder(found);
  };

  const myDept = ROLE_TO_DEPT[staffRole];
  const assignedToMe = myDept ? pending.filter((t) => t.department === myDept) : pending;

  const displayedList: WorkTask[] =
    activeTab === 'ASSIGNED_TO_ME'
      ? assignedToMe
      : activeTab === 'DUE_TODAY'
      ? dueToday
      : activeTab === 'OVERDUE'
      ? overdue
      : activeTab === 'COMPLETED'
      ? completedToday
      : pending;

  if (loading) {
    return (
      <div className="bg-white rounded-[8px] border border-[#E2E8F0] p-6 flex items-center gap-2 text-sm text-[#475569]">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading My Work Today...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-[8px] border border-[#E2E8F0] p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-[#0F172A]">My Work Today</h3>
            <p className="text-xs text-[#475569]">
              Live pending tasks, due today, overdue work, and today&apos;s completions
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="px-2.5 py-1 rounded-[5px] bg-[#F0E8F2] text-[#1E293B]">
              Total Open: {pending.length}
            </span>
            <span className="px-2.5 py-1 rounded-[5px] bg-[#EAF2FC] text-[#4389C8]">
              Assigned to Me: {assignedToMe.length}
            </span>
            <span className="px-2.5 py-1 rounded-[5px] bg-[#FFF5DD] text-[#E5A329]">
              Due Today: {dueToday.length}
            </span>
            <span className="px-2.5 py-1 rounded-[5px] bg-[#FFF0E6] text-[#EA7835]">
              Overdue: {overdue.length}
            </span>
            <span className="px-2.5 py-1 rounded-[5px] bg-[#E8F7EF] text-[#16A36A]">
              Completed Today: {completedToday.length}
            </span>
            <button
              type="button"
              onClick={loadData}
              className="p-1.5 rounded-lg border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] cursor-pointer"
              title="Refresh Work Queue"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-[8px] bg-[#FDECEC] text-[#D94B4B] text-xs font-semibold">
            {error}
          </div>
        )}

        {alerts.length > 0 && (
          <div className="bg-[#FFF0E6] border border-[#EA7835]/30 rounded-[8px] p-3 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#EA7835] uppercase">
              <Bell className="w-4 h-4" /> Overdue Order Alerts ({alerts.length})
            </div>
            <div className="space-y-1.5">
              {alerts.slice(0, 4).map((al) => (
                <div key={al._id} className="flex items-center justify-between gap-2 text-xs bg-white/80 px-3 py-2 rounded-lg">
                  <button
                    type="button"
                    onClick={() => openOrderById(al.orderId)}
                    className="text-left font-medium text-[#0F172A] hover:text-[#1E293B] cursor-pointer"
                  >
                    <span className="font-bold">{al.title}:</span> {al.reason}
                  </button>
                  <button
                    type="button"
                    onClick={() => dismissAlert(al._id)}
                    className="text-[11px] font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    Mark Read
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
          {(
            [
              { id: 'ALL', label: `All Tasks (${pending.length})` },
              { id: 'ASSIGNED_TO_ME', label: `Assigned to Me (${assignedToMe.length})` },
              { id: 'DUE_TODAY', label: `Due Today (${dueToday.length})` },
              { id: 'OVERDUE', label: `Overdue (${overdue.length})` },
              { id: 'COMPLETED', label: `Completed (${completedToday.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#1E293B] text-white'
                  : 'bg-[#F8FAFC] text-[#0F172A] hover:bg-[#E8DDEC]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Task List */}
        {displayedList.length === 0 ? (
          <p className="text-xs text-[#475569] py-4 text-center">
            No tasks in this view.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto">
            {displayedList.slice(0, 12).map((t) => {
              const key = `${t.orderId}-${t.taskId}`;
              const isDone = t.status === 'COMPLETED';
              return (
                <div key={key} className="bg-[#F8FAFC]/50 border border-[#E2E8F0] rounded-[8px] p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#1E293B]">#{t.orderId}</span>
                      {t.isOverdue && !isDone && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FFF0E6] text-[#EA7835] inline-flex items-center gap-0.5">
                          <AlertTriangle className="w-3 h-3" /> Overdue
                        </span>
                      )}
                      {t.isDueToday && !t.isOverdue && !isDone && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FFF5DD] text-[#E5A329] inline-flex items-center gap-0.5">
                          <Clock className="w-3 h-3" /> Due Today
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[#0F172A] truncate mt-0.5">{t.title}</p>
                    <p className="text-[11px] text-[#475569] truncate">
                      {t.customerName || 'Order'} · {t.department} {t.dueDate ? `· Due ${t.dueDate}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openOrderById(t.orderId)}
                      className="p-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F0E8F2] cursor-pointer"
                      title="Open Order"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                    {isDone ? (
                      <span className="px-2 py-1 rounded-lg bg-[#E8F7EF] text-[#16A36A] text-[11px] font-semibold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Done
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyKey === key}
                        onClick={() => markTaskDone(t)}
                        className="px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        {busyKey === key ? '...' : 'Mark Done'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
