import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, CheckCircle2, ArrowRight, Scissors, Sparkles, ShieldCheck, Truck, ChevronDown, ChevronUp } from 'lucide-react';
import { formatDateDDMMYYYY } from '../utils/dateFormat';
import { ErpDataTable, ErpTableColumn } from './erp-ui/ErpDataTable';
import { StatusBadge } from './StatusBadge';

export interface ProductionJobItem {
  _id?: string;
  jobId: string;
  orderId: string;
  orderItemId: string;
  customerId: string;
  customerName: string;
  garmentType: string;
  quantity: number;
  measurementSnapshot: Record<string, any>;
  conversionInstructions: Record<string, any>;
  bottomWearDetails?: { type: string; quantity: number }[];
  assignedDepartment: 'FRONT_DESK' | 'CUTTING' | 'STITCHING' | 'QC' | 'DISPATCH';
  assignedEmployee: string;
  priority: 'Normal' | 'Urgent' | 'Express';
  dueDate: string;
  productionStatus: string;
  fulfillmentStatus: string;
  reworkHistory: Array<{
    defectReason: string;
    routedToDepartment: 'CUTTING' | 'STITCHING';
    reportedBy: string;
    timestamp: string;
    resolved: boolean;
  }>;
  transitionHistory: Array<{
    fromStatus: string;
    toStatus: string;
    department: string;
    actor: string;
    timestamp: string;
    note?: string;
  }>;
}

interface ProductionJobsPanelProps {
  department: 'CUTTING' | 'STITCHING' | 'QC' | 'DISPATCH';
  title?: string;
}

export const ProductionJobsPanel: React.FC<ProductionJobsPanelProps> = ({ department, title }) => {
  const [jobs, setJobs] = useState<ProductionJobItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [employeeInputs, setEmployeeInputs] = useState<Record<string, string>>({});
  const [reworkReasonInputs, setReworkReasonInputs] = useState<Record<string, string>>({});
  const [updatingJobId, setUpdatingJobId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(true);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/production-jobs?assignedDepartment=${department}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(`Failed to fetch production jobs (${res.status})`);
      }
      const data = await res.json();
      const rawJobs: ProductionJobItem[] = Array.isArray(data) ? data : [];
      const rankMap: Record<string, number> = { Express: 1, Urgent: 2, Normal: 3 };
      const sortedJobs = [...rawJobs].sort((a, b) => {
        const ra = rankMap[a.priority] || 4;
        const rb = rankMap[b.priority] || 4;
        if (ra !== rb) return ra - rb;
        const ta = new Date(a.transitionHistory?.[0]?.timestamp || 0).getTime();
        const tb = new Date(b.transitionHistory?.[0]?.timestamp || 0).getTime();
        if (ta !== tb) return ta - tb;
        return String(a.orderId || a.jobId).localeCompare(String(b.orderId || b.jobId), undefined, { numeric: true });
      });
      setJobs(sortedJobs);
    } catch (err: any) {
      setError(err.message || 'Unable to load production jobs');
    } finally {
      setLoading(false);
    }
  }, [department]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const updateJob = async (jobId: string, payload: Record<string, any>) => {
    setUpdatingJobId(jobId);
    setError(null);
    try {
      const res = await fetch(`/api/production-jobs/${encodeURIComponent(jobId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        cache: 'no-store',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to update job ${jobId}`);
      }
      await fetchJobs();
    } catch (err: any) {
      setError(err.message || 'Update failed');
    } finally {
      setUpdatingJobId(null);
    }
  };

  const deptIcon =
    department === 'CUTTING' ? <Scissors className="w-4 h-4 text-amber-600" /> :
    department === 'STITCHING' ? <Sparkles className="w-4 h-4 text-[#1A1710]" /> :
    department === 'QC' ? <ShieldCheck className="w-4 h-4 text-emerald-600" /> :
    <Truck className="w-4 h-4 text-[#8F702E]" />;

  const columns: ErpTableColumn<ProductionJobItem>[] = [
    {
      key: 'jobOrder',
      header: 'Order / Job',
      sortable: true,
      sortValue: (j) => j.orderId,
      render: (job) => (
        <div className="whitespace-nowrap">
          <div className="font-bold text-[#111111]">#{job.orderId}</div>
          <div className="text-[10.5px] font-mono text-[#4A3E2D]">{job.jobId}</div>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      sortable: true,
      sortValue: (j) => j.customerName,
      render: (job) => (
        <div className="max-w-[150px] truncate" title={`${job.customerName} (${job.customerId})`}>
          <div className="font-semibold text-[#111111] truncate">{job.customerName}</div>
          <div className="text-[10.5px] text-[#4A3E2D] truncate">{job.customerId}</div>
        </div>
      ),
    },
    {
      key: 'garment',
      header: 'Garment',
      render: (job) => (
        <span className="font-semibold text-[#1A1710] whitespace-nowrap">
          {job.garmentType} × {job.quantity}
        </span>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      sortable: true,
      sortValue: (j) => j.dueDate || '',
      render: (job) => (
        <span className="whitespace-nowrap text-[#4A3E2D]">
          {job.dueDate ? formatDateDDMMYYYY(job.dueDate) : '—'}
        </span>
      ),
    },
    {
      key: 'employee',
      header: 'Assigned Employee',
      render: (job) => (
        <input
          type="text"
          value={employeeInputs[job.jobId] ?? job.assignedEmployee ?? ''}
          onChange={(e) => setEmployeeInputs((prev) => ({ ...prev, [job.jobId]: e.target.value }))}
          placeholder="Employee..."
          className="text-xs border border-[#EFE8D8] rounded px-2 py-1 bg-white w-32"
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (job) => (
        <div className="flex items-center gap-1 flex-wrap">
          <StatusBadge status={job.productionStatus} />
          {department === 'DISPATCH' && job.fulfillmentStatus && (
            <StatusBadge status={job.fulfillmentStatus} />
          )}
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (job) => {
        const empVal = employeeInputs[job.jobId] ?? job.assignedEmployee ?? '';
        const reworkVal = reworkReasonInputs[job.jobId] ?? '';
        const isBusy = updatingJobId === job.jobId;

        if (department === 'CUTTING') {
          return (
            <div className="inline-flex items-center gap-1 whitespace-nowrap">
              {job.productionStatus !== 'CUTTING' && (
                <button
                  disabled={isBusy}
                  onClick={() => updateJob(job.jobId, { productionStatus: 'CUTTING', assignedEmployee: empVal, note: 'Cutting started' })}
                  className="h-7 px-2.5 text-[11px] font-semibold bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#111111] border border-[#EFE8D8] rounded-[5px] cursor-pointer"
                >
                  Start Cutting
                </button>
              )}
              <button
                disabled={isBusy}
                onClick={() =>
                  updateJob(job.jobId, {
                    productionStatus: 'AWAITING_STITCHING',
                    assignedDepartment: 'STITCHING',
                    assignedEmployee: empVal,
                    note: 'Cutting completed; routed to Stitching',
                  })
                }
                className="h-7 inline-flex items-center gap-1 px-2.5 text-[11px] font-semibold bg-[#1A1710] hover:bg-[#111111] text-white rounded-[5px] cursor-pointer"
              >
                Complete Cutting <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          );
        }

        if (department === 'STITCHING') {
          return (
            <div className="inline-flex items-center gap-1 whitespace-nowrap">
              {job.productionStatus !== 'STITCHING' && (
                <button
                  disabled={isBusy}
                  onClick={() => updateJob(job.jobId, { productionStatus: 'STITCHING', assignedEmployee: empVal, note: 'Stitching started' })}
                  className="h-7 px-2.5 text-[11px] font-semibold bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#111111] border border-[#EFE8D8] rounded-[5px] cursor-pointer"
                >
                  Start Stitching
                </button>
              )}
              <button
                disabled={isBusy}
                onClick={() =>
                  updateJob(job.jobId, {
                    productionStatus: 'AWAITING_QC',
                    assignedDepartment: 'QC',
                    assignedEmployee: empVal,
                    note: 'Stitching completed; routed to QC',
                  })
                }
                className="h-7 inline-flex items-center gap-1 px-2.5 text-[11px] font-semibold bg-[#1A1710] hover:bg-[#111111] text-white rounded-[5px] cursor-pointer"
              >
                Send to QC <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          );
        }

        if (department === 'QC') {
          return (
            <div className="inline-flex items-center gap-1 whitespace-nowrap">
              <input
                type="text"
                value={reworkVal}
                onChange={(e) => setReworkReasonInputs((prev) => ({ ...prev, [job.jobId]: e.target.value }))}
                placeholder="Rework reason..."
                className="text-xs border border-[#EFE8D8] rounded px-2 py-1 bg-white w-32"
              />
              <button
                disabled={isBusy || !reworkVal.trim()}
                onClick={() =>
                  updateJob(job.jobId, {
                    productionStatus: 'REWORK',
                    assignedDepartment: 'STITCHING',
                    reworkEntry: { defectReason: reworkVal.trim(), routedToDepartment: 'STITCHING' },
                    note: `QC Rework: ${reworkVal.trim()}`,
                  })
                }
                className="h-7 px-2 text-[11px] font-semibold bg-red-50 hover:bg-red-100 text-red-900 border border-red-300 disabled:opacity-40 rounded-[5px] cursor-pointer"
              >
                Rework
              </button>
              <button
                disabled={isBusy}
                onClick={() =>
                  updateJob(job.jobId, {
                    productionStatus: 'QC_APPROVED',
                    fulfillmentStatus: 'READY_FOR_DISPATCH',
                    assignedDepartment: 'DISPATCH',
                    note: 'QC Approved; ready for Dispatch',
                  })
                }
                className="h-7 inline-flex items-center gap-1 px-2.5 text-[11px] font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-[5px] cursor-pointer"
              >
                <CheckCircle2 className="w-3 h-3" /> Approve QC
              </button>
            </div>
          );
        }

        return (
          <div className="inline-flex items-center gap-1 whitespace-nowrap">
            {job.fulfillmentStatus !== 'DISPATCHED' ? (
              <button
                disabled={isBusy}
                onClick={() => updateJob(job.jobId, { fulfillmentStatus: 'DISPATCHED', note: 'Dispatched to customer' })}
                className="h-7 px-2.5 text-[11px] font-semibold bg-[#1A1710] hover:bg-[#111111] text-white rounded-[5px] cursor-pointer"
              >
                Mark Dispatched
              </button>
            ) : (
              <button
                disabled={isBusy}
                onClick={() => updateJob(job.jobId, { fulfillmentStatus: 'DELIVERED', note: 'Delivered to customer' })}
                className="h-7 px-2.5 text-[11px] font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-[5px] cursor-pointer"
              >
                Mark Delivered
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="bg-white border border-[#EFE8D8] rounded-[10px] shadow-2xs overflow-hidden">
      <div className="px-4 py-2.5 bg-[#FFFDF7] border-b border-[#EFE8D8] flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 text-left cursor-pointer"
        >
          {deptIcon}
          <h3 className="text-sm font-bold text-[#111111] uppercase tracking-wide">
            {title || `${department} Production Jobs`} ({jobs.length})
          </h3>
          {expanded ? <ChevronUp className="w-4 h-4 text-[#4A3E2D]" /> : <ChevronDown className="w-4 h-4 text-[#4A3E2D]" />}
        </button>
        <button
          type="button"
          onClick={fetchJobs}
          disabled={loading}
          className="h-7 inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-[#111111] bg-[#F5EBD0] hover:bg-[#EFE8D8] rounded-[6px] transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {expanded && (
        <div className="p-0">
          <ErpDataTable
            data={jobs}
            columns={columns}
            rowKey={(j) => j.jobId}
            loading={loading}
            error={error}
            emptyMessage={`No active production jobs assigned to ${department}.`}
            pageSize={15}
          />
        </div>
      )}
    </div>
  );
};
