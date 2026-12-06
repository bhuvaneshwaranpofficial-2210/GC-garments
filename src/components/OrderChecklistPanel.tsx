import React, { useEffect, useState } from 'react';
import { CheckSquare, Square, RotateCcw, Loader2 } from 'lucide-react';

export interface ChecklistTaskItem {
  _id?: string;
  taskId: string;
  orderId: string;
  department: 'FRONT_DESK' | 'CUTTING' | 'STITCHING' | 'QC' | 'DISPATCH' | 'PAYMENT';
  title: string;
  mandatory: boolean;
  orderIndex: number;
  status: 'PENDING' | 'COMPLETED';
  completedBy?: string;
  completedAt?: string | null;
  notes?: string;
}

const DEPT_LABELS: Record<string, string> = {
  FRONT_DESK: 'Front Desk',
  CUTTING: 'Cutting / Admin',
  STITCHING: 'Stitching',
  QC: 'Quality Control',
  DISPATCH: 'Dispatch',
  PAYMENT: 'Payment',
};

interface OrderChecklistPanelProps {
  orderId: string;
}

export const OrderChecklistPanel: React.FC<OrderChecklistPanelProps> = ({ orderId }) => {
  const [tasks, setTasks] = useState<ChecklistTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadChecklist = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('giriraj_staff_token') || '';
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/checklist`, {
        credentials: 'include',
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setTasks(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (orderId) loadChecklist();
  }, [orderId]);

  const toggleTask = async (task: ChecklistTaskItem) => {
    const nextStatus = task.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    setUpdatingId(task.taskId);
    try {
      const token = localStorage.getItem('giriraj_staff_token') || '';
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderId)}/checklist/${encodeURIComponent(task.taskId)}`,
        {
          method: 'PATCH',
          credentials: 'include',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      if (res.ok) {
        const updated = await res.json();
        setTasks((prev) => prev.map((t) => (t.taskId === task.taskId ? updated : t)));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-4 border border-[#E2E8F0] rounded-lg bg-[#F8FAFC] flex items-center gap-2 text-sm text-[#475569]">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading work checklist...</span>
      </div>
    );
  }

  const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;
  const totalCount = tasks.length;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const departments = ['FRONT_DESK', 'CUTTING', 'STITCHING', 'QC', 'DISPATCH'] as const;

  return (
    <div className="border border-[#E2E8F0] rounded-[8px] bg-[#F8FAFC] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider">
            Order Work Checklist
          </h4>
          <p className="text-xs text-[#475569]">
            {completedCount} of {totalCount} completed ({pct}%)
          </p>
        </div>
        <div className="w-36 h-2 bg-[#E2E8F0] rounded-[6px] overflow-hidden">
          <div
            className="h-full bg-[#1E293B] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {departments.map((dept) => {
          const deptTasks = tasks.filter((t) => t.department === dept);
          if (deptTasks.length === 0) return null;
          const deptDone = deptTasks.filter((t) => t.status === 'COMPLETED').length;
          return (
            <div key={dept} className="bg-white border border-[#E2E8F0] rounded-md p-3 space-y-2">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-1.5">
                <span className="text-xs font-bold text-[#1E293B] uppercase tracking-wider">
                  {DEPT_LABELS[dept] || dept}
                </span>
                <span className="text-[11px] text-[#475569] font-medium">
                  {deptDone}/{deptTasks.length}
                </span>
              </div>
              <div className="space-y-1.5">
                {deptTasks.map((task) => {
                  const isDone = task.status === 'COMPLETED';
                  const isBusy = updatingId === task.taskId;
                  return (
                    <div
                      key={task.taskId}
                      className="flex items-center justify-between gap-2 py-1 text-xs"
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => toggleTask(task)}
                        className="flex items-center gap-2 text-left flex-1 cursor-pointer hover:opacity-80"
                      >
                        {isDone ? (
                          <CheckSquare className="w-4 h-4 text-emerald-700 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-[#475569] shrink-0" />
                        )}
                        <span className={isDone ? 'line-through text-[#475569]' : 'text-[#0F172A] font-medium'}>
                          {task.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => toggleTask(task)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${
                          isDone
                            ? 'bg-[#E8F7EF] text-[#16A36A] border border-[#16A36A]/20 hover:bg-[#d6f2e3]'
                            : 'bg-[#1E293B] text-white hover:bg-[#0F172A]'
                        }`}
                      >
                        {isBusy ? '...' : isDone ? 'Done' : 'Mark Done'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
