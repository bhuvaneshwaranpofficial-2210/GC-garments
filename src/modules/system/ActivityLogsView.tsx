import React, { useState, useEffect, useCallback } from 'react';
import { formatDateTimeDDMMYYYY } from '../../utils/dateFormat';
import {
  Activity,
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  RefreshCw,
} from 'lucide-react';

interface ActivityLogItem {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  branchId: string;
  entityType: string;
  entityId: string;
  action: string;
  details: any;
  ipAddress: string | null;
  createdAt: string;
}

export const ActivityLogsView: React.FC = () => {
  const [items, setItems] = useState<ActivityLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [actor, setActor] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedLog, setSelectedLog] = useState<ActivityLogItem | null>(null);

  const buildQuery = useCallback(
    (overridePage?: number) => {
      const qs = new URLSearchParams();
      qs.set('page', String(overridePage ?? page));
      qs.set('pageSize', String(pageSize));
      if (search.trim()) qs.set('search', search.trim());
      if (actor.trim()) qs.set('actor', actor.trim());
      if (moduleFilter !== 'ALL') qs.set('module', moduleFilter);
      if (actionFilter !== 'ALL') qs.set('action', actionFilter);
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      return qs.toString();
    },
    [page, pageSize, search, actor, moduleFilter, actionFilter, startDate, endDate]
  );

  const fetchLogs = useCallback(async (overridePage?: number) => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const res = await fetch(`/api/erp/activity-logs?${buildQuery(overridePage)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Unable to fetch activity logs (${res.status})`);
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotal(Number(data.total || 0));
      setPage(Number(data.page || 1));
      setTotalPages(Math.max(1, Number(data.totalPages || 1)));
    } catch (err: any) {
      setError(err?.message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  const handleExportCsv = async () => {
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const res = await fetch(`/api/erp/activity-logs/export?${buildQuery(1)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || `Export failed (${res.status})`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `GCG_Activity_Logs_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.message || 'CSV export failed');
    }
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6 max-w-[1600px] mx-auto">
      <div className="bg-white text-[#2B211E] rounded-[10px] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4 border border-[#D7D1C9]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#2B211E] text-white flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">
              System Activity &amp; Immutable Audit Logs
            </h1>
            <p className="text-sm text-[#706862] mt-0.5">
              Server-side paginated ledger ({total} matching event{total === 1 ? '' : 's'})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchLogs()}
            className="h-10 px-4 rounded-[8px] bg-white hover:bg-[#F0EFEB] border border-[#D7D1C9] text-[#2B211E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-10 px-4 rounded-[8px] bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search order #, record ID, action..."
            className="w-full h-[42px] !pl-10 pr-3 rounded-[8px] border border-[#D7D1C9] text-sm text-[#2B211E]"
          />
        </div>
        <input
          type="text"
          value={actor}
          onChange={(e) => {
            setPage(1);
            setActor(e.target.value);
          }}
          placeholder="Staff / Actor..."
          className="h-[42px] px-3 rounded-[8px] border border-[#D7D1C9] text-sm text-[#2B211E]"
        />
        <select
          value={moduleFilter}
          onChange={(e) => {
            setPage(1);
            setModuleFilter(e.target.value);
          }}
          className="h-[42px] px-3 rounded-[8px] border border-[#D7D1C9] text-sm text-[#2B211E] bg-white"
        >
          <option value="ALL">All Modules</option>
          <option value="ORDER">Orders &amp; Priority</option>
          <option value="PAYMENT">Payments</option>
          <option value="CUSTOMER">Customers</option>
          <option value="PRODUCTION">Production</option>
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setPage(1);
            setStartDate(e.target.value);
          }}
          aria-label="Start date"
          className="h-[42px] px-3 rounded-[8px] border border-[#D7D1C9] text-sm text-[#2B211E]"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setPage(1);
            setEndDate(e.target.value);
          }}
          aria-label="End date"
          className="h-[42px] px-3 rounded-[8px] border border-[#D7D1C9] text-sm text-[#2B211E]"
        />
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-[8px] px-4 py-3 text-sm font-semibold">
          {error}
        </div>
      )}

      {/* Paginated Audit Table */}
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#F0EFEB] border-b border-[#D7D1C9]">
            <tr>
              <th className="py-3 px-4 text-xs font-bold text-[#706862] uppercase">Timestamp</th>
              <th className="py-3 px-4 text-xs font-bold text-[#706862] uppercase">Actor / Role</th>
              <th className="py-3 px-4 text-xs font-bold text-[#706862] uppercase">Branch</th>
              <th className="py-3 px-4 text-xs font-bold text-[#706862] uppercase">Module / Entity</th>
              <th className="py-3 px-4 text-xs font-bold text-[#706862] uppercase">Action</th>
              <th className="py-3 px-4 text-xs font-bold text-[#706862] uppercase text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D7D1C9] text-sm">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#706862] font-semibold">
                  {loading ? 'Loading activity logs...' : 'No matching audit records found.'}
                </td>
              </tr>
            ) : (
              items.map((ev) => (
                <tr key={ev.id} className="hover:bg-[#F0EFEB]">
                  <td className="py-3 px-4 whitespace-nowrap text-xs text-[#706862]">
                    {formatDateTimeDDMMYYYY(ev.createdAt)}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#2B211E]">{ev.actorName}</div>
                    <div className="text-xs text-[#706862]">{ev.actorRole || 'SYSTEM'}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#2B211E]">{ev.branchId}</td>
                  <td className="py-3 px-4">
                    <span className="inline-block px-2 py-0.5 rounded-[8px] bg-[#E6E3DD] text-[#3B2B25] text-xs font-bold mr-2">
                      {ev.entityType}
                    </span>
                    <span className="font-mono text-xs text-[#2B211E]">{ev.entityId}</span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#2B211E]">{ev.action}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedLog(ev)}
                      className="h-9 px-3 rounded-[8px] border border-[#D7D1C9] hover:bg-[#E6E3DD] text-xs font-bold text-[#2B211E] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs text-[#706862] font-semibold">
          <span>
            Page <strong>{page}</strong> of <strong>{totalPages}</strong> · Total <strong>{total}</strong> record(s)
          </span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPage(1);
              setPageSize(Number(e.target.value));
            }}
            className="h-9 px-2 rounded-[8px] border border-[#D7D1C9] bg-white text-xs text-[#2B211E]"
          >
            <option value={15}>15 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-9 px-3 rounded-[8px] border border-[#D7D1C9] bg-white hover:bg-[#F0EFEB] disabled:opacity-40 text-xs font-bold text-[#2B211E] flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="h-9 px-3 rounded-[8px] border border-[#D7D1C9] bg-white hover:bg-[#F0EFEB] disabled:opacity-40 text-xs font-bold text-[#2B211E] flex items-center gap-1 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Immutable Audit Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[10px] border border-[#D7D1C9] max-w-2xl w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-3">
              <div>
                <h2 className="text-lg font-black text-[#2B211E]">Audit Record #{selectedLog.id}</h2>
                <p className="text-xs text-[#706862]">{formatDateTimeDDMMYYYY(selectedLog.createdAt)}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="w-9 h-9 rounded-[8px] border border-[#D7D1C9] flex items-center justify-center hover:bg-[#F0EFEB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-[10px] bg-[#F0EFEB] border border-[#D7D1C9]">
                <span className="text-xs text-[#706862] block">User / Actor</span>
                <strong className="text-[#2B211E]">{selectedLog.actorName} ({selectedLog.actorRole || 'SYSTEM'})</strong>
              </div>
              <div className="p-3 rounded-[10px] bg-[#F0EFEB] border border-[#D7D1C9]">
                <span className="text-xs text-[#706862] block">Module &amp; Record ID</span>
                <strong className="text-[#2B211E] font-mono">{selectedLog.entityType} · {selectedLog.entityId}</strong>
              </div>
              <div className="p-3 rounded-[10px] bg-[#F0EFEB] border border-[#D7D1C9]">
                <span className="text-xs text-[#706862] block">Action</span>
                <strong className="text-[#2B211E]">{selectedLog.action}</strong>
              </div>
              <div className="p-3 rounded-[10px] bg-[#F0EFEB] border border-[#D7D1C9]">
                <span className="text-xs text-[#706862] block">Branch</span>
                <strong className="text-[#2B211E]">{selectedLog.branchId}</strong>
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-xs font-bold text-[#706862] uppercase">Previous / New Value &amp; Payload</span>
              <pre className="p-3 rounded-[8px] bg-[#2B211E] text-slate-100 text-xs overflow-x-auto max-h-64">
                {JSON.stringify(selectedLog.details || { note: 'No structured diff recorded' }, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
