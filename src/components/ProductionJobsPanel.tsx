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
    department === 'STITCHING' ? <Sparkles className="w-4 h-4 text-[#70416F]" /> :
    department === 'QC' ? <ShieldCheck className="w-4 h-4 text-emerald-600" /> :
    <Truck className="w-4 h-4 text-blue-600" />;

  return (
    <div className="bg-white border border-[#E8DFEA] rounded-xl shadow-sm p-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          {deptIcon}
          <h3 className="text-sm font-bold text-[#302936] uppercase tracking-wide">
            {title || `${department} Production Jobs`} ({jobs.length})
          </h3>
        </div>
        <button
          onClick={fetchJobs}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#302936] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-3 p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {jobs.length === 0 ? (
        <p className="text-xs text-[#77717D] py-4 text-center">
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
                className="border border-[#E8DFEA] rounded-lg p-3 bg-[#F5F1F7]/60 flex flex-col gap-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 text-xs font-bold bg-[#302936] text-white rounded">
                      {job.jobId}
                    </span>
                    <span className="text-xs font-semibold text-[#302936]">
                      Order #{job.orderId}
                    </span>
                    <span className="text-xs text-[#77717D]">
                      • {job.customerName} ({job.customerId})
                    </span>
                    <span className="px-2 py-0.5 text-xs font-semibold bg-[#F5F1F7] text-[#70416F] border border-[#E8DFEA] rounded">
                      {job.garmentType} × {job.quantity}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#77717D]">
                      Due: <strong className="text-[#302936]">{job.dueDate ? formatDateDDMMYYYY(job.dueDate) : 'N/A'}</strong>
                    </span>
                    <span className="px-2 py-0.5 text-xs font-semibold bg-amber-100 text-amber-800 rounded">
                      {job.productionStatus}
                    </span>
                    {department === 'DISPATCH' && (
                      <span className="px-2 py-0.5 text-xs font-semibold bg-blue-100 text-blue-800 rounded">
                        {job.fulfillmentStatus}
                      </span>
                    )}
                  </div>
                </div>

                {job.reworkHistory && job.reworkHistory.length > 0 && (
                  <div className="text-xs bg-[#F5F1F7] border border-[#70416F] text-rose-800 px-2.5 py-1.5 rounded flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Rework ({job.reworkHistory.length}): {job.reworkHistory[job.reworkHistory.length - 1].defectReason}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E8DFEA]/80">
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#77717D]" />
                    <input
                      type="text"
                      value={empVal}
                      onChange={(e) =>
                        setEmployeeInputs((prev) => ({ ...prev, [job.jobId]: e.target.value }))
                      }
                      placeholder="Assign employee..."
                      className="text-xs border border-[#E8DFEA] rounded px-2 py-1 bg-white w-40"
                    />
                    <button
                      disabled={isBusy}
                      onClick={() => updateJob(job.jobId, { assignedEmployee: empVal })}
                      className="px-2 py-1 text-xs font-medium bg-slate-200 hover:bg-slate-300 text-[#302936] rounded"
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
                          className="px-2.5 py-1 text-xs font-semibold bg-[#70416F] hover:bg-[#40233F] text-white rounded"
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#70416F] hover:bg-[#70416F] text-white rounded"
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
                          className="px-2.5 py-1 text-xs font-semibold bg-[#70416F] hover:bg-[#40233F] text-white rounded"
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#70416F] hover:bg-[#70416F] text-white rounded"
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
                          className="text-xs border border-[#E8DFEA] rounded px-2 py-1 bg-white w-44"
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
                          className="px-2.5 py-1 text-xs font-semibold bg-[#40233F] hover:bg-[#70416F] disabled:opacity-50 text-white rounded"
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#70416F] hover:bg-[#70416F] text-white rounded"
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
                          className="px-2.5 py-1 text-xs font-semibold bg-[#70416F] hover:bg-[#40233F] text-white rounded"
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
                          className="px-2.5 py-1 text-xs font-semibold bg-[#70416F] hover:bg-[#70416F] text-white rounded"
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
