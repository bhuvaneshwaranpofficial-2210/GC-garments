import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, CheckCircle2, AlertTriangle, UserCheck, ArrowRight, Scissors, Sparkles, ShieldCheck, Truck } from 'lucide-react';
import { formatDateDDMMYYYY } from '../utils/dateFormat';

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
  const [branchWorkload, setBranchWorkload] = useState<any[]>([]);

  const fetchCapacity = useCallback(async () => {
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const res = await fetch('/api/erp/analytics/production-capacity', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (res.ok) {
        const d = await res.json();
        if (d?.ok && Array.isArray(d.branchWorkload)) setBranchWorkload(d.branchWorkload);
      }
    } catch {}
  }, []);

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
      setJobs(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || 'Unable to load production jobs');
    } finally {
      setLoading(false);
    }
  }, [department]);

  useEffect(() => {
    fetchJobs();
    void fetchCapacity();
  }, [fetchJobs, fetchCapacity]);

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
    department === 'STITCHING' ? <Sparkles className="w-4 h-4 text-[#3B2B25]" /> :
    department === 'QC' ? <ShieldCheck className="w-4 h-4 text-emerald-600" /> :
    <Truck className="w-4 h-4 text-[#B84F35]" />;

  return (
    <div className="bg-white border border-[#D7D1C9] rounded-[8px] shadow-sm p-4 mb-6">
      <div className="flex items-center justify-between mb-3.5 gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          {deptIcon}
          <h3 className="text-base sm:text-lg font-bold text-[#2B211E] uppercase tracking-wide">
            {title || `${department} Production Jobs`} ({jobs.length})
          </h3>
        </div>
        <button
          onClick={fetchJobs}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-[#2B211E] bg-[#E6E3DD] hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {branchWorkload.length > 0 && (
        <div className="mb-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 bg-[#F0EFEB] border border-[#D7D1C9] rounded-[8px] p-3.5">
          {branchWorkload.slice(0, 1).map((bw) => (
            <React.Fragment key={bw.branchId}>
              <div className="min-w-0"><span className="text-xs font-semibold text-[#706862] block">Branch</span><strong className="text-sm sm:text-base font-bold text-[#2B211E] mt-0.5 block leading-snug">{bw.branchName}</strong></div>
              <div><span className="text-xs font-semibold text-[#706862] block">Active Work</span><strong className="text-lg font-bold text-[#2B211E] mt-0.5 block tabular-nums">{bw.totalActiveWork}</strong></div>
              <div><span className="text-xs font-semibold text-[#706862] block">Pending Cutting</span><strong className="text-lg font-bold text-[#2B211E] mt-0.5 block tabular-nums">{bw.pendingCutting}</strong></div>
              <div><span className="text-xs font-semibold text-[#706862] block">In Stitching</span><strong className="text-lg font-bold text-[#2B211E] mt-0.5 block tabular-nums">{bw.pendingStitching}</strong></div>
              <div><span className="text-xs font-semibold text-[#706862] block">QC / Rework</span><strong className="text-lg font-bold text-[#2B211E] mt-0.5 block tabular-nums">{bw.qcPending} / {bw.rework}</strong></div>
              <div><span className="text-xs font-semibold text-[#706862] block">Overdue</span><strong className="text-lg font-bold text-red-700 mt-0.5 block tabular-nums">{bw.overdueProduction}</strong></div>
            </React.Fragment>
          ))}
        </div>
      )}

      {jobs.length === 0 ? (
        <p className="text-sm text-[#706862] py-4 text-center">
          No active production jobs assigned to {department}.
        </p>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => {
            const empVal = employeeInputs[job.jobId] ?? job.assignedEmployee ?? '';
            const reworkVal = reworkReasonInputs[job.jobId] ?? '';
            const isBusy = updatingJobId === job.jobId;

            return (
              <div
                key={job.jobId}
                className="border border-[#D7D1C9] rounded-lg p-3.5 bg-[#F0EFEB]/60 flex flex-col gap-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 text-sm font-bold bg-[#2B211E] text-white rounded">
                      {job.jobId}
                    </span>
                    <span className="text-sm font-semibold text-[#2B211E]">
                      Order #{job.orderId}
                    </span>
                    <span className="text-sm text-[#706862]">
                      • {job.customerName} ({job.customerId})
                    </span>
                    <span className="px-2.5 py-0.5 text-sm font-semibold bg-[#F0EFEB] text-[#3B2B25] border border-[#D7D1C9] rounded">
                      {job.garmentType} × {job.quantity}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-[#706862]">
                      Due: <strong className="text-[#2B211E]">{job.dueDate ? formatDateDDMMYYYY(job.dueDate) : 'N/A'}</strong>
                    </span>
                    <span className="px-2.5 py-0.5 text-xs font-semibold bg-amber-100 text-amber-800 rounded">
                      {job.productionStatus}
                    </span>
                    {department === 'DISPATCH' && (
                      <span className="px-2.5 py-0.5 text-xs font-semibold bg-blue-100 text-blue-800 rounded">
                        {job.fulfillmentStatus}
                      </span>
                    )}
                  </div>
                </div>

                {job.reworkHistory && job.reworkHistory.length > 0 && (
                  <div className="text-xs bg-[#F0EFEB] border border-[#3B2B25] text-rose-800 px-2.5 py-1.5 rounded flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Rework ({job.reworkHistory.length}): {job.reworkHistory[job.reworkHistory.length - 1].defectReason}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#D7D1C9]/80">
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#706862]" />
                    <input
                      type="text"
                      value={empVal}
                      onChange={(e) =>
                        setEmployeeInputs((prev) => ({ ...prev, [job.jobId]: e.target.value }))
                      }
                      placeholder="Assign employee..."
                      className="text-xs border border-[#D7D1C9] rounded px-2 py-1 bg-white w-40"
                    />
                    <button
                      disabled={isBusy}
                      onClick={() => updateJob(job.jobId, { assignedEmployee: empVal })}
                      className="px-2 py-1 text-xs font-medium bg-slate-200 hover:bg-slate-300 text-[#2B211E] rounded"
                    >
                      Assign
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {department === 'CUTTING' && (
                      <>
                        <button
                          disabled={isBusy}
                          onClick={() =>
                            updateJob(job.jobId, {
                              productionStatus: 'CUTTING',
                              assignedEmployee: empVal,
                              note: 'Cutting started',
                            })
                          }
                          className="px-2.5 py-1 text-xs font-semibold bg-[#3B2B25] hover:bg-[#2B211E] text-white rounded"
                        >
                          Start Cutting
                        </button>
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#3B2B25] hover:bg-[#3B2B25] text-white rounded"
                        >
                          Complete Cutting <ArrowRight className="w-3 h-3" />
                        </button>
                      </>
                    )}

                    {department === 'STITCHING' && (
                      <>
                        <button
                          disabled={isBusy}
                          onClick={() =>
                            updateJob(job.jobId, {
                              productionStatus: 'STITCHING',
                              assignedEmployee: empVal,
                              note: 'Stitching started',
                            })
                          }
                          className="px-2.5 py-1 text-xs font-semibold bg-[#3B2B25] hover:bg-[#2B211E] text-white rounded"
                        >
                          Start Stitching
                        </button>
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#3B2B25] hover:bg-[#3B2B25] text-white rounded"
                        >
                          Send to QC <ArrowRight className="w-3 h-3" />
                        </button>
                      </>
                    )}

                    {department === 'QC' && (
                      <>
                        <input
                          type="text"
                          value={reworkVal}
                          onChange={(e) =>
                            setReworkReasonInputs((prev) => ({ ...prev, [job.jobId]: e.target.value }))
                          }
                          placeholder="Defect reason for rework..."
                          className="text-xs border border-[#D7D1C9] rounded px-2 py-1 bg-white w-44"
                        />
                        <button
                          disabled={isBusy || !reworkVal.trim()}
                          onClick={() =>
                            updateJob(job.jobId, {
                              productionStatus: 'REWORK',
                              assignedDepartment: 'STITCHING',
                              reworkEntry: {
                                defectReason: reworkVal.trim(),
                                routedToDepartment: 'STITCHING',
                              },
                              note: `QC Rework: ${reworkVal.trim()}`,
                            })
                          }
                          className="px-2.5 py-1 text-xs font-semibold bg-[#2B211E] hover:bg-[#3B2B25] disabled:opacity-50 text-white rounded"
                        >
                          Route Rework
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#3B2B25] hover:bg-[#3B2B25] text-white rounded"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve QC
                        </button>
                      </>
                    )}

                    {department === 'DISPATCH' && (
                      <>
                        <button
                          disabled={isBusy}
                          onClick={() =>
                            updateJob(job.jobId, {
                              fulfillmentStatus: 'DISPATCHED',
                              note: 'Dispatched to customer',
                            })
                          }
                          className="px-2.5 py-1 text-xs font-semibold bg-[#3B2B25] hover:bg-[#2B211E] text-white rounded"
                        >
                          Mark Dispatched
                        </button>
                        <button
                          disabled={isBusy}
                          onClick={() =>
                            updateJob(job.jobId, {
                              fulfillmentStatus: 'DELIVERED',
                              note: 'Delivered to customer',
                            })
                          }
                          className="px-2.5 py-1 text-xs font-semibold bg-[#3B2B25] hover:bg-[#3B2B25] text-white rounded"
                        >
                          Mark Delivered
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
