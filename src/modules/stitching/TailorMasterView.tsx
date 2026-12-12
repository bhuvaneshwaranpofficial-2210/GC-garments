import React, { useState, useEffect } from 'react';
import { TailorProfile, TailorSpecialization } from '../../types/stitching';
import { ErpDataTable, ErpTableColumn } from '../../components/erp-ui/ErpDataTable';
import { StatusBadge } from '../../components/StatusBadge';
import {
  Users,
  PlusCircle,
  Edit2,
  Search,
  X,
  Building2,
} from 'lucide-react';

interface TailorMasterViewProps {
  tailors: TailorProfile[];
  onAddTailor: (tailor: Omit<TailorProfile, 'id' | 'createdAt'>) => void;
  onUpdateTailor: (id: string, fields: Partial<TailorProfile>) => void;
  onDeleteTailor: (id: string) => void;
}

const SPECIALIZATIONS: TailorSpecialization[] = [
  'Blouse Specialist',
  'Kurti Specialist',
  'Churidar Specialist',
  'Salwar Specialist',
  'Saree / Falls',
  'General Tailoring',
  'Other'
];

export const TailorMasterView: React.FC<TailorMasterViewProps> = ({
  tailors,
  onAddTailor,
  onUpdateTailor,
  onDeleteTailor
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialization, setSelectedSpecialization] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTailor, setEditingTailor] = useState<TailorProfile | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formSpec, setFormSpec] = useState<TailorSpecialization>('Blouse Specialist');
  const [formExp, setFormExp] = useState<number>(5);
  const [formRate, setFormRate] = useState<number>(250);
  const [formAvailability, setFormAvailability] = useState<'Available' | 'Busy' | 'On Leave'>('Available');
  const [formNotes, setFormNotes] = useState('');
  const [capacityData, setCapacityData] = useState<{ tailors: any[]; branchWorkload: any[] } | null>(null);
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');

  useEffect(() => {
    const token = localStorage.getItem('giriraj_staff_token');
    const qs = new URLSearchParams({ branchId: branchFilter, department: deptFilter });
    fetch(`/api/erp/analytics/production-capacity?${qs.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok) setCapacityData({ tailors: d.tailors || [], branchWorkload: d.branchWorkload || [] });
      })
      .catch(() => {});
  }, [branchFilter, deptFilter, tailors.length]);

  const capacityMap = new Map<string, any>((capacityData?.tailors || []).map((t) => [t.tailorId, t]));

  const handleOpenAdd = () => {
    setEditingTailor(null);
    setFormName('');
    setFormPhone('');
    setFormSpec('Blouse Specialist');
    setFormExp(5);
    setFormRate(250);
    setFormAvailability('Available');
    setFormNotes('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (t: TailorProfile) => {
    setEditingTailor(t);
    setFormName(t.name);
    setFormPhone(t.phone);
    setFormSpec(t.specialization);
    setFormExp(t.experienceYears);
    setFormRate(t.defaultPieceRate);
    setFormAvailability(t.availability);
    setFormNotes(t.notes || '');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      alert('Please enter tailor name');
      return;
    }

    if (editingTailor) {
      onUpdateTailor(editingTailor.id, {
        name: formName.trim(),
        phone: formPhone.trim(),
        specialization: formSpec,
        experienceYears: Number(formExp) || 0,
        defaultPieceRate: Number(formRate) || 0,
        availability: formAvailability,
        notes: formNotes.trim()
      });
    } else {
      onAddTailor({
        name: formName.trim(),
        phone: formPhone.trim(),
        specialization: formSpec,
        experienceYears: Number(formExp) || 0,
        defaultPieceRate: Number(formRate) || 0,
        availability: formAvailability,
        active: true,
        notes: formNotes.trim()
      });
    }

    setIsModalOpen(false);
  };

  // Filtered tailors
  const filteredTailors = tailors.filter(t => {
    const matchesSearch = 
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.phone.includes(searchQuery) ||
      t.id.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesSpec = 
      selectedSpecialization === 'ALL' || t.specialization === selectedSpecialization;

    return matchesSearch && matchesSpec;
  });

  return (
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 space-y-4">
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111111]">Master Tailors Directory</h1>
          <p className="text-sm text-[#4A3E2D] mt-0.5">
            Branch staffing profiles, active availability, piece-rate defaults, and live capacity tracking
          </p>
        </div>
        <span className="px-3 py-1 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-semibold text-[#111111]">
          Active Tailors: {tailors.filter((t) => t.active).length} / {tailors.length}
        </span>
      </div>

      {/* Action Bar: Search, Specialization Filter & Add Tailor Button */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        
        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by Tailor Name, Phone, ID..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full h-10 !pl-10 pr-4 rounded-[8px] border border-[#EFE8D8] text-sm font-medium bg-[#FFFDF7] focus:bg-white focus:outline-none focus:border-[#B89545]"
            />
          </div>

          {/* Filter by Specialization */}
          <select
            value={selectedSpecialization}
            onChange={e => setSelectedSpecialization(e.target.value)}
            className="h-10 px-3 rounded-[8px] border border-[#EFE8D8] text-xs font-semibold bg-white text-[#111111]"
          >
            <option value="ALL">All Specializations</option>
            {SPECIALIZATIONS.map(spec => (
              <option key={spec} value={spec}>{spec}</option>
            ))}
          </select>

          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="h-10 px-3 rounded-[8px] border border-[#EFE8D8] text-xs font-semibold bg-white text-[#111111]"
          >
            <option value="ALL">All Branches</option>
            {(capacityData?.branchWorkload || []).map((bw) => (
              <option key={bw.branchId} value={bw.branchId}>{bw.branchName} ({bw.branchId})</option>
            ))}
          </select>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-10 px-3 rounded-[8px] border border-[#EFE8D8] text-xs font-semibold bg-white text-[#111111]"
          >
            <option value="ALL">All Departments</option>
            <option value="STITCHING">Stitching</option>
            <option value="CUTTING">Cutting</option>
          </select>
        </div>

        {/* Add Tailor Button */}
        <button
          type="button"
          onClick={handleOpenAdd}
          className="h-10 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add Master Tailor</span>
        </button>

      </div>

      {/* Branch Workload Comparison Strip */}
      {capacityData?.branchWorkload && capacityData.branchWorkload.length > 0 && (
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase text-[#111111] flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#1A1710]" /> Branch Workload Comparison (No Automatic Reassignment)
            </h3>
            <span className="text-[11px] text-[#4A3E2D]">Category-adjusted effort metrics</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8]">
                <tr>
                  <th className="p-2.5 text-left">Branch</th>
                  <th className="p-2.5 text-right">Total Active</th>
                  <th className="p-2.5 text-right">Pending Cutting</th>
                  <th className="p-2.5 text-right">Pending Stitching</th>
                  <th className="p-2.5 text-right">QC Pending</th>
                  <th className="p-2.5 text-right">Rework</th>
                  <th className="p-2.5 text-right">Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8D8]">
                {capacityData.branchWorkload.map((bw) => (
                  <tr key={bw.branchId}>
                    <td className="p-2.5 font-bold text-[#111111]">{bw.branchName} ({bw.branchId})</td>
                    <td className="p-2.5 text-right tabular-nums font-bold">{bw.totalActiveWork}</td>
                    <td className="p-2.5 text-right tabular-nums">{bw.pendingCutting}</td>
                    <td className="p-2.5 text-right tabular-nums">{bw.pendingStitching}</td>
                    <td className="p-2.5 text-right tabular-nums">{bw.qcPending}</td>
                    <td className="p-2.5 text-right tabular-nums text-amber-700 font-bold">{bw.rework}</td>
                    <td className="p-2.5 text-right tabular-nums text-red-700 font-bold">{bw.overdueProduction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Standardized Employee / Tailor Table */}
      <ErpDataTable
        data={filteredTailors}
        rowKey={(t) => t.id}
        emptyMessage="No master tailors found matching your search."
        columns={[
          {
            key: 'name',
            header: 'Employee Name',
            sortable: true,
            sortValue: (t) => t.name,
            render: (tailor) => (
              <div className="whitespace-nowrap">
                <div className="font-bold text-[#111111]">{tailor.name}</div>
                <div className="text-[10.5px] font-mono text-[#4A3E2D]">{tailor.id}</div>
              </div>
            ),
          },
          {
            key: 'specialty',
            header: 'Department / Phone',
            render: (tailor) => (
              <div className="whitespace-nowrap">
                <div className="font-semibold text-[#1A1710]">{tailor.specialization}</div>
                <div className="text-[11px] text-[#4A3E2D]">+91 {tailor.phone}</div>
              </div>
            ),
          },
          {
            key: 'rateExp',
            header: 'Rate / Exp',
            align: 'right',
            render: (tailor) => (
              <div className="whitespace-nowrap">
                <div className="font-bold text-[#111111]">₹{tailor.defaultPieceRate}</div>
                <div className="text-[10.5px] text-[#4A3E2D]">{tailor.experienceYears} yrs</div>
              </div>
            ),
          },
          {
            key: 'workload',
            header: 'Assigned / Done',
            align: 'right',
            render: (tailor) => {
              const cap = capacityMap.get(tailor.id);
              if (!cap) return <span className="text-[#4A3E2D]">—</span>;
              return (
                <div className="whitespace-nowrap">
                  <div className="font-bold text-[#111111]">
                    {cap.activeAssignments} active · {cap.completedAssignments} done
                  </div>
                  <div className="text-[10.5px] text-[#4A3E2D]">
                    {cap.workloadStatus} ({cap.utilizationPct}%)
                    {cap.overdueWork > 0 ? ` · ${cap.overdueWork} overdue` : ''}
                  </div>
                </div>
              );
            },
          },
          {
            key: 'status',
            header: 'Status',
            render: (tailor) =>
              !tailor.active ? (
                <StatusBadge status="INACTIVE" label="Deactivated" />
              ) : (
                <StatusBadge
                  status={
                    tailor.availability === 'Available'
                      ? 'ACTIVE'
                      : tailor.availability === 'Busy'
                        ? 'IN_PROGRESS'
                        : 'ON_HOLD'
                  }
                  label={tailor.availability}
                />
              ),
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (tailor) => (
              <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleOpenEdit(tailor)}
                  className="h-7 px-2.5 rounded-[5px] bg-[#F5EBD0] hover:bg-[#EFE8D8] text-[#111111] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateTailor(tailor.id, { active: !tailor.active })}
                  className={`h-7 px-2.5 rounded-[5px] border text-[11px] font-bold cursor-pointer ${
                    tailor.active
                      ? 'border-red-200 text-red-700 hover:bg-red-50'
                      : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  {tailor.active ? 'Deactivate' : 'Reactivate'}
                </button>
              </div>
            ),
          },
        ] as ErpTableColumn<TailorProfile>[]}
      />

      {/* Add / Edit Tailor Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-60 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] max-w-lg w-full p-6 shadow-2xl border border-[#EFE8D8] space-y-4">
            
            <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
              <h3 className="text-lg font-black text-[#1A1710]">
                {editingTailor ? 'Edit Master Tailor Profile' : 'Register New Master Tailor'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#4A3E2D] hover:text-[#111111]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 text-xs font-bold text-[#111111]">
              
              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#111111]">Tailor Full Name *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  placeholder="e.g. Murugan Master"
                  className="w-full p-3 rounded-[10px] border border-[#EFE8D8] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1A1710] bg-white"
                />
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#111111]">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={formPhone}
                  onChange={e => setFormPhone(e.target.value)}
                  placeholder="e.g. 98401 54321"
                  className="w-full p-3 rounded-[10px] border border-[#EFE8D8] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1A1710] bg-white"
                />
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#111111]">Specialization</label>
                <select
                  value={formSpec}
                  onChange={e => setFormSpec(e.target.value as TailorSpecialization)}
                  className="w-full p-3 rounded-[10px] border border-[#EFE8D8] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1A1710] bg-white"
                >
                  {SPECIALIZATIONS.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#111111]">Experience (Years)</label>
                <input
                  type="number"
                  min="0"
                  value={formExp}
                  onChange={e => setFormExp(Number(e.target.value) || 0)}
                  className="w-full p-3 rounded-[10px] border border-[#EFE8D8] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1A1710] bg-white"
                />
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#111111]">Default Piece Rate (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={formRate}
                  onChange={e => setFormRate(Number(e.target.value) || 0)}
                  className="w-full p-3 rounded-[10px] border border-[#EFE8D8] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1A1710] bg-white"
                />
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#111111]">Availability Status</label>
                <select
                  value={formAvailability}
                  onChange={e => setFormAvailability(e.target.value as any)}
                  className="w-full p-3 rounded-[10px] border border-[#EFE8D8] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1A1710] bg-white"
                >
                  <option value="Available">Available</option>
                  <option value="Busy">Busy</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#111111]">Craftsmanship Notes / Specialty</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={e => setFormNotes(e.target.value)}
                  placeholder="e.g. Master in bridal padded blouses and Aari neck piping."
                  className="w-full p-3 rounded-[10px] border border-[#EFE8D8] text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#1A1710] bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EFE8D8]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-[8px] bg-[#F5EBD0] hover:bg-[#F5EBD0] text-[#111111] text-sm font-black cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-[8px] bg-[#1A1710] hover:bg-[#10655e] text-white text-sm font-black shadow-md cursor-pointer transition-colors"
                >
                  {editingTailor ? 'Save Changes' : 'Register Tailor'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
};
