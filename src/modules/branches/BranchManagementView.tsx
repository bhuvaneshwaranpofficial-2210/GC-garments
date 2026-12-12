import React, { useState, useEffect } from 'react';
import { useOrder } from '../../context/OrderContext';
import { api } from '../../services/api';
import {
  Building2,
  Plus,
  MapPin,
  Users,
  BookOpen,
  RefreshCw,
  Edit3,
  Phone,
  Search,
  CheckCircle2,
  Power,
} from 'lucide-react';

interface Branch {
  branchId: string;
  name: string;
  address: string;
  phone?: string;
  managerName: string;
  status: 'ACTIVE' | 'INACTIVE' | 'PLANNED';
}

export const BranchManagementView: React.FC = () => {
  const { savedOrders, tailors } = useOrder();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE' | 'PLANNED'>('ALL');

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [manager, setManager] = useState('');
  const [saving, setSaving] = useState(false);

  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);

  const loadBranches = async () => {
    setLoading(true);
    setError(null);
    const data = await api.getBranches();
    setLoading(false);
    if (data && Array.isArray(data)) {
      setBranches(data);
    } else {
      setError('Unable to load branches from MySQL (verify staff login & permissions).');
    }
  };

  useEffect(() => {
    loadBranches();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    setSaving(true);
    const res = await api.createBranch({
      name: name.trim(),
      address: address.trim() || 'Address pending',
      phone: phone.trim() || undefined,
      managerName: manager.trim() || 'Unassigned',
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Failed to create branch');
      return;
    }
    setName('');
    setAddress('');
    setPhone('');
    setManager('');
    setShowAdd(false);
    setToast('New branch created.');
    await loadBranches();
  };

  const handleUpdateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranch || !editingBranch.name.trim()) return;
    setError(null);
    setSaving(true);
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const res = await fetch(`/api/branches/${encodeURIComponent(editingBranch.branchId)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({
          name: editingBranch.name.trim(),
          address: editingBranch.address,
          phone: editingBranch.phone || '',
          managerName: editingBranch.managerName || 'Unassigned',
          status: editingBranch.status,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed to update branch');
      } else {
        setEditingBranch(null);
        setToast(`Updated ${data.branchId || 'branch'}.`);
        await loadBranches();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (branch: Branch) => {
    const nextStatus = branch.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setError(null);
    const token = localStorage.getItem('giriraj_staff_token');
    const res = await fetch(`/api/branches/${encodeURIComponent(branch.branchId)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: 'include',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setToast(`${branch.branchId} marked ${nextStatus}.`);
      await loadBranches();
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error || 'Failed to update branch status.');
    }
  };

  const filtered = branches.filter((b) => {
    if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      b.branchId.toLowerCase().includes(q) ||
      b.name.toLowerCase().includes(q) ||
      (b.address || '').toLowerCase().includes(q) ||
      (b.managerName || '').toLowerCase().includes(q)
    );
  });

  const activeCount = branches.filter((b) => b.status === 'ACTIVE').length;
  const inactiveCount = branches.filter((b) => b.status !== 'ACTIVE').length;

  return (
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 space-y-4 text-[#111111]">
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#111111]">Branch Management</h1>
            <p className="text-sm text-[#4A3E2D] mt-0.5">
              Create, edit, assign managers, and control active/inactive status across Walk-in ERP branches
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadBranches}
            className="h-10 w-10 rounded-[8px] border border-[#EFE8D8] bg-white hover:bg-[#FFFDF7] text-[#111111] flex items-center justify-center cursor-pointer"
            title="Refresh Branches"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="h-10 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Branch</span>
          </button>
        </div>
      </div>

      {/* Summary & Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-[10px] border border-[#CDD2D8] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4A3E2D]">Total Branches</p>
          <p className="text-2xl font-bold text-[#111827] mt-1">{branches.length}</p>
        </div>
        <div className="bg-white rounded-[10px] border border-[#CDD2D8] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4A3E2D]">Active Branches</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{activeCount}</p>
        </div>
        <div className="bg-white rounded-[10px] border border-[#CDD2D8] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4A3E2D]">Inactive / Planned</p>
          <p className="text-2xl font-bold text-[#4A3E2D] mt-1">{inactiveCount}</p>
        </div>
      </div>

      <div className="bg-white rounded-[10px] border border-[#CDD2D8] p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search branch ID, name, manager, address..."
            className="w-full !pl-10 pr-3 py-2 text-sm border border-[#CDD2D8] rounded-lg text-[#111827]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="px-3 py-2 text-sm border border-[#CDD2D8] rounded-lg bg-white text-[#111827] font-medium"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="PLANNED">Planned</option>
        </select>
      </div>

      {toast && (
        <div className="p-3 rounded-[8px] bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-[8px] bg-red-50 border border-red-200 text-red-800 text-sm font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-[10px] border border-[#CDD2D8] p-10 text-center text-sm text-[#4A3E2D]">
          Loading branches...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-[10px] border border-[#CDD2D8] p-10 text-center text-sm text-[#4A3E2D]">
          No branches match your search or filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((b) => {
            const branchOrdersCount = savedOrders.filter(
              (o: any) => (o.branchId || 'BR-001') === b.branchId
            ).length;
            const branchTailorsCount = tailors.filter(
              (t: any) => (t.branchId || 'BR-001') === b.branchId
            ).length;
            const badgeStyle =
              b.status === 'ACTIVE'
                ? 'bg-emerald-100 text-emerald-900'
                : b.status === 'PLANNED'
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-[#F5EBD0] text-[#111827]';

            return (
              <div key={b.branchId} className="bg-white rounded-[10px] border border-[#CDD2D8] p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-[#E9EBEE] text-[#111827]">
                      {b.branchId}
                    </span>
                    <h2 className="text-lg font-bold text-[#111827] mt-1.5">{b.name}</h2>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-[8px] ${badgeStyle}`}>
                    {b.status}
                  </span>
                </div>

                <div className="text-sm text-[#4A3E2D] space-y-1.5">
                  <p className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#4A3E2D] shrink-0" />
                    <span>{b.address?.trim() || 'Address not set'}</span>
                  </p>
                  {b.phone && (
                    <p className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-[#4A3E2D] shrink-0" />
                      <span>{b.phone}</span>
                    </p>
                  )}
                  <p className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#4A3E2D] shrink-0" />
                    <span>
                      Manager: <strong className="text-[#111827]">{b.managerName || 'Unassigned'}</strong>
                    </span>
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E9EBEE] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-5 text-xs font-semibold text-[#4A3E2D]">
                    <span className="flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-[#111827]" /> {branchOrdersCount} Orders
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#111827]" /> {branchTailorsCount} Tailors
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingBranch({ ...b })}
                      className="px-3 py-1.5 rounded-lg border border-[#CDD2D8] bg-[#F8F9FA] hover:bg-[#E9EBEE] text-[#111827] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus(b)}
                      className="px-3 py-1.5 rounded-lg border border-[#CDD2D8] bg-white hover:bg-[#F8F9FA] text-[#111827] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{b.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleAdd} className="bg-white rounded-[10px] max-w-md w-full p-6 space-y-4 border border-[#CDD2D8]">
            <h2 className="text-lg font-bold text-[#111827]">Register New Branch</h2>
            <input
              required
              type="text"
              placeholder="Branch Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#CDD2D8] text-sm text-[#111827]"
            />
            <input
              type="text"
              placeholder="Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#CDD2D8] text-sm text-[#111827]"
            />
            <input
              type="text"
              placeholder="Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#CDD2D8] text-sm text-[#111827]"
            />
            <input
              type="text"
              placeholder="Branch Manager"
              value={manager}
              onChange={(e) => setManager(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#CDD2D8] text-sm text-[#111827]"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-4 py-2 rounded-[8px] bg-[#E9EBEE] text-[#111827] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-[8px] bg-[#168451] hover:bg-[#105C3B] text-white text-sm font-bold cursor-pointer disabled:opacity-50 transition-colors"
              >
                {saving ? 'Saving...' : 'Save Branch'}
              </button>
            </div>
          </form>
        </div>
      )}

      {editingBranch && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleUpdateBranch} className="bg-white rounded-[10px] max-w-md w-full p-6 space-y-4 border border-[#CDD2D8]">
            <h2 className="text-lg font-bold text-[#111827]">Edit Branch ({editingBranch.branchId})</h2>
            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Branch Name *</label>
              <input
                required
                type="text"
                value={editingBranch.name}
                onChange={(e) => setEditingBranch({ ...editingBranch, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#CDD2D8] text-sm text-[#111827]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Address</label>
              <input
                type="text"
                value={editingBranch.address || ''}
                onChange={(e) => setEditingBranch({ ...editingBranch, address: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#CDD2D8] text-sm text-[#111827]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Phone</label>
              <input
                type="text"
                value={editingBranch.phone || ''}
                onChange={(e) => setEditingBranch({ ...editingBranch, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#CDD2D8] text-sm text-[#111827]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Branch Manager</label>
              <input
                type="text"
                value={editingBranch.managerName || ''}
                onChange={(e) => setEditingBranch({ ...editingBranch, managerName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#CDD2D8] text-sm text-[#111827]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Status</label>
              <select
                value={editingBranch.status}
                onChange={(e) => setEditingBranch({ ...editingBranch, status: e.target.value as any })}
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#CDD2D8] text-sm bg-white text-[#111827]"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
                <option value="PLANNED">PLANNED</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingBranch(null)}
                className="px-4 py-2 rounded-[8px] bg-[#E9EBEE] text-[#111827] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-[8px] bg-[#168451] hover:bg-[#105C3B] text-white text-sm font-bold cursor-pointer disabled:opacity-50 transition-colors"
              >
                {saving ? 'Updating...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
