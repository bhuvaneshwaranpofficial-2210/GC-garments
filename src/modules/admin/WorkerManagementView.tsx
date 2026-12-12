import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  KeyRound,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { ErpDataTable, ErpTableColumn } from '../../components/erp-ui/ErpDataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';

const TAB_LABELS: Record<string, string> = {
  OVERVIEW: 'Dashboard',
  FRONT_DESK: 'Front Desk',
  CUSTOMERS: 'Customers',
  ORDERS: 'Existing Orders Book',
  ONLINE_ORDERS: 'Online Orders',
  INCOMING_COMMERCE: 'Incoming E-Commerce',
  CUTTING_DEPT: 'Cutting Admin Panel',
  STITCHING_DEPT: 'Stitching Dept',
  QC_DEPT: 'QC & Trial',
  DISPATCH_DEPT: 'Front Desk (Dispatch)',
  INVENTORY: 'Material Inventory',
  TAILORS: 'Employee Management',
  ECOMMERCE: 'E-Commerce Management',
  WEBSITE_MANAGEMENT: 'Website Management',
  ACCOUNTS: 'Accounts & Finance',
  CUSTOMER_COMMUNICATION: 'Customer Communication',
  REPORTS: 'Business Reports',
  WORKER_MANAGEMENT: 'Worker Management',
  SETTINGS: 'Settings',
};

const ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'export'] as const;

export const WorkerManagementView: React.FC = () => {
  const [subTab, setSubTab] = useState<'WORKERS' | 'ROLES'>('WORKERS');
  const [workers, setWorkers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [tabKeys, setTabKeys] = useState<string[]>(Object.keys(TAB_LABELS));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Selected worker profile & permission matrix modal
  const [selectedWorker, setSelectedWorker] = useState<any | null>(null);
  const [editRoleCode, setEditRoleCode] = useState('');
  const [editMatrix, setEditMatrix] = useState<Record<string, Record<string, boolean>>>({});

  // Custom role creator
  const [newRoleCode, setNewRoleCode] = useState('');
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  const authHeaders = (): Record<string, string> => {
    const token = localStorage.getItem('giriraj_staff_token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [wRes, rRes] = await Promise.all([
        fetch('/api/admin/workers', { headers: authHeaders(), credentials: 'include' }),
        fetch('/api/admin/roles', { headers: authHeaders(), credentials: 'include' }),
      ]);
      const wData = await wRes.json();
      const rData = await rRes.json();
      if (!wRes.ok) throw new Error(wData.error || 'Failed to load workers');
      if (!rRes.ok) throw new Error(rData.error || 'Failed to load roles');
      setWorkers(wData.workers || []);
      setRoles(rData.roles || []);
      if (Array.isArray(wData.tabKeys)) setTabKeys(wData.tabKeys);
    } catch (e: any) {
      setError(e?.message || 'Unable to load worker administration data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const openWorkerModal = async (userId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/workers/${encodeURIComponent(userId)}`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load profile');
      setSelectedWorker(data.worker);
      setEditRoleCode(data.worker.roleCode);
      setEditMatrix(JSON.parse(JSON.stringify(data.worker.tabPermissions || {})));
    } catch (e: any) {
      setError(e?.message || 'Failed to open worker profile');
    } finally {
      setBusy(false);
    }
  };

  const runWorkerAction = async (userId: string, endpoint: string, body: any, msg: string) => {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/admin/workers/${encodeURIComponent(userId)}/${endpoint}`, {
        method: endpoint === 'permissions' ? 'PUT' : 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');
      setStatusMsg(msg);
      if (selectedWorker?.userId === userId && data.worker) {
        setSelectedWorker(data.worker);
      }
      await loadData();
    } catch (e: any) {
      setError(e?.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const copyFromRole = (roleCode: string) => {
    const found = roles.find((r) => r.roleCode === roleCode);
    if (found?.tabPermissions) {
      setEditMatrix(JSON.parse(JSON.stringify(found.tabPermissions)));
    }
  };

  const setAllPerms = (val: boolean) => {
    const next: Record<string, Record<string, boolean>> = {};
    for (const k of tabKeys) {
      next[k] = { view: val, create: val, edit: val, delete: val, approve: val, export: val };
    }
    setEditMatrix(next);
  };

  const toggleCell = (tabKey: string, action: string) => {
    setEditMatrix((prev) => {
      const cur = prev[tabKey] || { view: false, create: false, edit: false, delete: false, approve: false, export: false };
      const nextVal = !cur[action];
      const updated = { ...cur, [action]: nextVal };
      if (action !== 'view' && nextVal) updated.view = true;
      if (action === 'view' && !nextVal) {
        updated.create = false;
        updated.edit = false;
        updated.delete = false;
        updated.approve = false;
        updated.export = false;
      }
      return { ...prev, [tabKey]: updated };
    });
  };

  const previewAccessibleTabs = tabKeys.filter((k) => Boolean(editMatrix[k]?.view));

  const columns: ErpTableColumn<any>[] = [
    {
      key: 'name',
      header: 'Employee',
      sortable: true,
      sortValue: (w) => w.fullName || '',
      render: (w) => (
        <div className="min-w-0">
          <div className="font-bold text-[#111111] truncate max-w-[180px]" title={w.fullName}>{w.fullName}</div>
          <div className="text-[10.5px] text-[#4A3E2D] font-mono whitespace-nowrap">
            {w.employeeId}{w.phone ? ` · ${w.phone}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      sortable: true,
      sortValue: (w) => w.email || '',
      render: (w) => <span className="text-xs font-medium text-[#111111] max-w-[165px] truncate block" title={w.email}>{w.email || '—'}</span>,
    },
    {
      key: 'role',
      header: 'Role & Dept',
      render: (w) => (
        <div className="flex flex-col gap-0.5 items-start">
          <StatusBadge status="NEW" label={w.roleCode} />
          {w.department && <span className="text-[10.5px] text-[#4A3E2D] truncate max-w-[120px]">{w.department}</span>}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Account Status',
      render: (w) => <StatusBadge status={w.accountStatus} />,
    },
    {
      key: 'lastLogin',
      header: 'Last Login',
      render: (w) => (
        <span className="text-[11px] text-[#4A3E2D] whitespace-nowrap">
          {w.lastLoginAt ? formatDateDDMMYYYY(w.lastLoginAt) : 'Never'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (w) => (
        <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
          <button
            type="button"
            onClick={() => void openWorkerModal(w.userId)}
            className="h-7 px-2.5 rounded-[5px] bg-[#1A1710] hover:bg-[#111111] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            <span>Manage</span>
          </button>
          {w.accountStatus === 'PENDING_APPROVAL' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runWorkerAction(w.userId, 'approve', { roleCode: w.roleCode }, `Approved ${w.email}.`)}
                className="h-7 px-2 rounded-[5px] bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <UserCheck className="w-3 h-3" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runWorkerAction(w.userId, 'reject', { reason: 'Rejected by Super Admin' }, `Rejected ${w.email}.`)}
                className="h-7 px-2 rounded-[5px] bg-red-50 border border-red-300 text-red-800 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <UserX className="w-3 h-3" />
                <span>Reject</span>
              </button>
            </>
          )}
          {w.accountStatus === 'ACTIVE' && !w.isBootstrapSuperAdmin && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runWorkerAction(w.userId, 'suspend', { reason: 'Suspended by Super Admin' }, `Suspended ${w.email}.`)}
              className="h-7 px-2 rounded-[5px] bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold cursor-pointer"
            >
              Suspend
            </button>
          )}
          {(w.accountStatus === 'SUSPENDED' || w.accountStatus === 'DEACTIVATED') && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runWorkerAction(w.userId, 'reactivate', {}, `Reactivated ${w.email}.`)}
              className="h-7 px-2 rounded-[5px] bg-emerald-50 border border-emerald-300 text-emerald-900 text-[11px] font-semibold cursor-pointer"
            >
              Reactivate
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 space-y-4 text-[#111111]">
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 sm:p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#111111]">Worker &amp; Tab-Level Access Management</h1>
            <p className="text-xs text-[#4A3E2D]">
              Super Admin Control · Approve Workers, Assign Roles &amp; Enforce Per-Tab Permissions
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('WORKERS')}
            className={`h-9 px-3.5 rounded-[8px] text-xs font-bold cursor-pointer ${
              subTab === 'WORKERS' ? 'bg-[#111111] text-white' : 'bg-[#FFFDF7] text-[#111111]'
            }`}
          >
            Workers ({workers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ROLES')}
            className={`h-9 px-3.5 rounded-[8px] text-xs font-bold cursor-pointer ${
              subTab === 'ROLES' ? 'bg-[#111111] text-white' : 'bg-[#FFFDF7] text-[#111111]'
            }`}
          >
            Roles ({roles.length})
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            className="h-9 px-3 rounded-[8px] bg-[#F5EBD0] hover:bg-[#EFE8D8] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-[8px] bg-red-50 border border-red-200 text-red-900 text-xs font-semibold">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="p-3 rounded-[8px] bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{statusMsg}</span>
        </div>
      )}

      {subTab === 'WORKERS' ? (
        <ErpDataTable
          data={workers}
          columns={columns}
          rowKey={(w) => w.userId}
          loading={loading}
          emptyMessage="No worker accounts found."
          pageSize={25}
        />
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase text-[#111111]">Create Custom Role Template</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                value={newRoleCode}
                onChange={(e) => setNewRoleCode(e.target.value)}
                placeholder="Role Code (e.g. SUPERVISOR)"
                className="px-3 py-1.5 rounded-[6px] border border-[#EFE8D8] text-xs uppercase"
              />
              <input
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                placeholder="Display Name"
                className="px-3 py-1.5 rounded-[6px] border border-[#EFE8D8] text-xs"
              />
              <input
                value={newRoleDesc}
                onChange={(e) => setNewRoleDesc(e.target.value)}
                placeholder="Description"
                className="px-3 py-1.5 rounded-[6px] border border-[#EFE8D8] text-xs"
              />
              <button
                type="button"
                disabled={busy || !newRoleCode.trim() || !newRoleName.trim()}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    const res = await fetch('/api/admin/roles', {
                      method: 'POST',
                      headers: authHeaders(),
                      credentials: 'include',
                      body: JSON.stringify({
                        roleCode: newRoleCode.trim(),
                        displayName: newRoleName.trim(),
                        description: newRoleDesc.trim(),
                        tabPermissions: {},
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || 'Failed to save role');
                    setNewRoleCode('');
                    setNewRoleName('');
                    setNewRoleDesc('');
                    setStatusMsg(`Saved role ${data.role.roleCode}.`);
                    await loadData();
                  } catch (e: any) {
                    setError(e?.message || 'Failed to create role');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3 py-1.5 rounded-[6px] bg-[#1A1710] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Create Role</span>
              </button>
            </div>
          </div>

          <ErpDataTable
            data={roles}
            rowKey={(r) => r.roleCode}
            columns={[
              { key: 'code', header: 'Role Code', render: (r) => <span className="font-mono font-bold">{r.roleCode}</span> },
              { key: 'name', header: 'Display Name', render: (r) => <span className="font-semibold">{r.displayName}</span> },
              { key: 'desc', header: 'Description', render: (r) => <span className="text-[#4A3E2D]">{r.description}</span> },
              {
                key: 'tabs',
                header: 'Default Tabs',
                align: 'right',
                render: (r) => (
                  <span className="font-bold">
                    {Object.values(r.tabPermissions || {}).filter((p: any) => p?.view).length} / {tabKeys.length}
                  </span>
                ),
              },
            ]}
          />
        </div>
      )}

      {/* Worker Profile & Tab-Level Permission Matrix Modal */}
      {selectedWorker && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-[#111111] text-white flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold">{selectedWorker.fullName}</h2>
                <p className="text-xs text-[#F5EBD0]">
                  {selectedWorker.email} · ID: {selectedWorker.employeeId} · {selectedWorker.department} · Status: {selectedWorker.accountStatus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWorker(null)}
                className="p-1.5 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#8F702E]" />
                  <span className="font-bold">Assigned Role:</span>
                  <select
                    value={editRoleCode}
                    onChange={(e) => setEditRoleCode(e.target.value)}
                    className="px-2.5 py-1 rounded border border-[#EFE8D8] bg-white font-semibold"
                  >
                    {roles.map((r) => (
                      <option key={r.roleCode} value={r.roleCode}>
                        {r.roleCode} ({r.displayName})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => copyFromRole(editRoleCode)}
                    className="px-2.5 py-1 rounded bg-white border border-[#EFE8D8] font-semibold cursor-pointer"
                  >
                    Copy Role Defaults
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAllPerms(true)}
                    className="px-2.5 py-1 rounded bg-white border border-[#EFE8D8] font-semibold cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllPerms(false)}
                    className="px-2.5 py-1 rounded bg-white border border-[#EFE8D8] font-semibold cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="p-2.5 rounded bg-[#FFFDF7] border border-[#F5EBD0] text-[11px]">
                <strong>Preview Accessible Navigation ({previewAccessibleTabs.length}):</strong>{' '}
                {previewAccessibleTabs.length > 0
                  ? previewAccessibleTabs.map((k) => TAB_LABELS[k] || k).join(' · ')
                  : 'No ERP tabs permitted'}
              </div>

              <div className="overflow-x-auto border border-[#EFE8D8] rounded-[8px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8] text-[10.5px] uppercase text-[#4A3E2D]">
                    <tr>
                      <th className="px-3 py-2">ERP Module / Tab</th>
                      {ACTIONS.map((a) => (
                        <th key={a} className="px-2.5 py-2 text-center">{a}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5EBD0]">
                    {tabKeys.map((k) => {
                      const row = editMatrix[k] || {};
                      return (
                        <tr key={k} className="hover:bg-[#FFFDF7]">
                          <td className="px-3 py-1.5 font-semibold">{TAB_LABELS[k] || k}</td>
                          {ACTIONS.map((a) => (
                            <td key={a} className="px-2.5 py-1.5 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(row[a])}
                                onChange={() => toggleCell(k, a)}
                                className="cursor-pointer"
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {(selectedWorker.permissionHistory || []).length > 0 && (
                <div className="space-y-1">
                  <div className="font-bold uppercase text-[11px] text-[#4A3E2D]">Permission History</div>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {selectedWorker.permissionHistory.map((h: any) => (
                      <div key={h.id} className="px-2.5 py-1.5 rounded bg-[#FFFDF7]/60 border border-[#F5EBD0] text-[11px]">
                        <strong>{h.action}</strong> by {h.actor} · {h.details}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-[#FFFDF7] border-t border-[#EFE8D8] flex items-center justify-between">
              <div className="flex items-center gap-2">
                {selectedWorker.accountStatus === 'ACTIVE' && !selectedWorker.isBootstrapSuperAdmin && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runWorkerAction(selectedWorker.userId, 'deactivate', {}, `Deactivated ${selectedWorker.email}.`)}
                    className="px-3 py-1.5 rounded border border-red-300 text-red-700 font-bold text-xs cursor-pointer"
                  >
                    Deactivate
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedWorker(null)}
                  className="px-3.5 py-1.5 rounded border border-[#EFE8D8] bg-white text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runWorkerAction(
                      selectedWorker.userId,
                      'permissions',
                      { roleCode: editRoleCode, tabPermissions: editMatrix },
                      `Saved role & tab permissions for ${selectedWorker.email}.`
                    )
                  }
                  className="px-4 py-1.5 rounded bg-[#111111] hover:bg-[#1A1710] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Save Permissions
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
