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
    <div className="px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 space-y-4 max-w-[1600px] mx-auto">
      <div className="bg-white text-[#111111] rounded-[10px] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4 border border-[#EFE8D8]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">
              System Activity &amp; Immutable Audit Logs
            </h1>
            <p className="text-sm text-[#4A3E2D] mt-0.5">
              Server-side paginated ledger ({total} matching event{total === 1 ? '' : 's'})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchLogs()}
            className="h-10 px-4 rounded-[8px] bg-white hover:bg-[#FFFDF7] border border-[#EFE8D8] text-[#111111] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-10 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search order #, record ID, action..."
            className="w-full h-[42px] !pl-10 pr-3 rounded-[8px] border border-[#EFE8D8] text-sm text-[#111111]"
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
          className="h-[42px] px-3 rounded-[8px] border border-[#EFE8D8] text-sm text-[#111111]"
        />
        <select
          value={moduleFilter}
          onChange={(e) => {
            setPage(1);
            setModuleFilter(e.target.value);
          }}
          className="h-[42px] px-3 rounded-[8px] border border-[#EFE8D8] text-sm text-[#111111] bg-white"
        >
          <option value="ALL">All Modules</option>
          <option value="ORDER">Orders &amp; Priority</option>
          <option value="PAYMENT">Payments</option>
          <option value="CUSTOMER">Customers</option>
          <option value="PRODUCTION">Production</option>
          <option value="INVENTORY">Inventory</option>
          <option value="BRANCH">Branches</option>
          <option value="SETTINGS">Settings</option>
          <option value="WORKER">Worker Management</option>
          <option value="ROLE">Roles &amp; RBAC</option>
          <option value="CMS">Website / CMS</option>
          <option value="AUTH_SESSION">Sessions &amp; Auth</option>
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setPage(1);
            setStartDate(e.target.value);
          }}
          aria-label="Start date"
          className="h-[42px] px-3 rounded-[8px] border border-[#EFE8D8] text-sm text-[#111111]"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setPage(1);
            setEndDate(e.target.value);
          }}
          aria-label="End date"
          className="h-[42px] px-3 rounded-[8px] border border-[#EFE8D8] text-sm text-[#111111]"
        />
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-[8px] px-4 py-3 text-sm font-semibold">
          {error}
        </div>
      )}

      {/* Paginated Audit Table */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8]">
            <tr>
              <th className="py-3 px-4 text-xs font-bold text-[#4A3E2D] uppercase">Timestamp</th>
              <th className="py-3 px-4 text-xs font-bold text-[#4A3E2D] uppercase">Actor / Role</th>
              <th className="py-3 px-4 text-xs font-bold text-[#4A3E2D] uppercase">Branch</th>
              <th className="py-3 px-4 text-xs font-bold text-[#4A3E2D] uppercase">Module / Entity</th>
              <th className="py-3 px-4 text-xs font-bold text-[#4A3E2D] uppercase">Action</th>
              <th className="py-3 px-4 text-xs font-bold text-[#4A3E2D] uppercase text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8] text-sm">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#4A3E2D] font-semibold">
                  {loading ? 'Loading activity logs...' : 'No matching audit records found.'}
                </td>
              </tr>
            ) : (
              items.map((ev) => (
                <tr key={ev.id} className="hover:bg-[#FFFDF7]">
                  <td className="py-3 px-4 whitespace-nowrap text-xs text-[#4A3E2D]">
                    {formatDateTimeDDMMYYYY(ev.createdAt)}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#111111]">{ev.actorName}</div>
                    <div className="text-xs text-[#4A3E2D]">{ev.actorRole || 'SYSTEM'}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#111111]">{ev.branchId}</td>
                  <td className="py-3 px-4">
                    <span className="inline-block px-2 py-0.5 rounded-[8px] bg-[#F5EBD0] text-[#1A1710] text-xs font-bold mr-2">
                      {ev.entityType}
                    </span>
                    <span className="font-mono text-xs text-[#111111]">{ev.entityId}</span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#111111]">{ev.action}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedLog(ev)}
                      className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] hover:bg-[#F5EBD0] text-xs font-bold text-[#111111] inline-flex items-center gap-1 cursor-pointer"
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
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs text-[#4A3E2D] font-semibold">
          <span>
            Page <strong>{page}</strong> of <strong>{totalPages}</strong> · Total <strong>{total}</strong> record(s)
          </span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPage(1);
              setPageSize(Number(e.target.value));
            }}
            className="h-9 px-2 rounded-[8px] border border-[#EFE8D8] bg-white text-xs text-[#111111]"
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
            className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] bg-white hover:bg-[#FFFDF7] disabled:opacity-40 text-xs font-bold text-[#111111] flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] bg-white hover:bg-[#FFFDF7] disabled:opacity-40 text-xs font-bold text-[#111111] flex items-center gap-1 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Immutable Audit Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] max-w-2xl w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
              <div>
                <h2 className="text-lg font-black text-[#111111]">Audit Record #{selectedLog.id}</h2>
                <p className="text-xs text-[#4A3E2D]">{formatDateTimeDDMMYYYY(selectedLog.createdAt)}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="w-9 h-9 rounded-[8px] border border-[#EFE8D8] flex items-center justify-center hover:bg-[#FFFDF7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <span className="text-xs text-[#4A3E2D] block">User / Actor</span>
                <strong className="text-[#111111]">{selectedLog.actorName} ({selectedLog.actorRole || 'SYSTEM'})</strong>
              </div>
              <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <span className="text-xs text-[#4A3E2D] block">Module &amp; Record ID</span>
                <strong className="text-[#111111] font-mono">{selectedLog.entityType} · {selectedLog.entityId}</strong>
              </div>
              <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <span className="text-xs text-[#4A3E2D] block">Action</span>
                <strong className="text-[#111111]">{selectedLog.action}</strong>
              </div>
              <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <span className="text-xs text-[#4A3E2D] block">Branch</span>
                <strong className="text-[#111111]">{selectedLog.branchId}</strong>
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-xs font-bold text-[#4A3E2D] uppercase">Previous / New Value &amp; Payload</span>
              <pre className="p-3 rounded-[8px] bg-[#111111] text-[#F5EBD0] text-xs overflow-x-auto max-h-64">
                {JSON.stringify(selectedLog.details || { note: 'No structured diff recorded' }, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
