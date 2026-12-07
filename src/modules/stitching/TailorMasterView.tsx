import React, { useState, useEffect } from 'react';
import { TailorProfile, TailorSpecialization } from '../../types/stitching';
import {
  Users,
  PlusCircle,
  Edit2,
  Phone,
  Search,
  X,
  Activity,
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
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#2B211E]">Master Tailors Directory</h1>
          <p className="text-sm text-[#706862] mt-0.5">
            Branch staffing profiles, active availability, piece-rate defaults, and live capacity tracking
          </p>
        </div>
        <span className="px-3 py-1 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9] text-xs font-semibold text-[#2B211E]">
          Active Tailors: {tailors.filter((t) => t.active).length} / {tailors.length}
        </span>
      </div>

      {/* Action Bar: Search, Specialization Filter & Add Tailor Button */}
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        
        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#706862] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by Tailor Name, Phone, ID..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full h-10 !pl-10 pr-4 rounded-[8px] border border-[#D7D1C9] text-sm font-medium bg-[#F0EFEB] focus:bg-white focus:outline-none focus:border-[#B84F35]"
            />
          </div>

          {/* Filter by Specialization */}
          <select
            value={selectedSpecialization}
            onChange={e => setSelectedSpecialization(e.target.value)}
            className="h-10 px-3 rounded-[8px] border border-[#D7D1C9] text-xs font-semibold bg-white text-[#2B211E]"
          >
            <option value="ALL">All Specializations</option>
            {SPECIALIZATIONS.map(spec => (
              <option key={spec} value={spec}>{spec}</option>
            ))}
          </select>

          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="h-10 px-3 rounded-[8px] border border-[#D7D1C9] text-xs font-semibold bg-white text-[#2B211E]"
          >
            <option value="ALL">All Branches</option>
            {(capacityData?.branchWorkload || []).map((bw) => (
              <option key={bw.branchId} value={bw.branchId}>{bw.branchName} ({bw.branchId})</option>
            ))}
          </select>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-10 px-3 rounded-[8px] border border-[#D7D1C9] text-xs font-semibold bg-white text-[#2B211E]"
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
          className="h-10 px-4 rounded-[8px] bg-[#B84F35] hover:bg-[#9E3F28] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add Master Tailor</span>
        </button>

      </div>

      {/* Branch Workload Comparison Strip */}
      {capacityData?.branchWorkload && capacityData.branchWorkload.length > 0 && (
        <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase text-[#2B211E] flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#3B2B25]" /> Branch Workload Comparison (No Automatic Reassignment)
            </h3>
            <span className="text-[11px] text-[#706862]">Category-adjusted effort metrics</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#F0EFEB] border-b border-[#D7D1C9]">
                <tr>
                  <th className="p-2.5">Branch</th>
                  <th className="p-2.5">Total Active</th>
                  <th className="p-2.5">Pending Cutting</th>
                  <th className="p-2.5">Pending Stitching</th>
                  <th className="p-2.5">QC Pending</th>
                  <th className="p-2.5">Rework</th>
                  <th className="p-2.5">Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D7D1C9]">
                {capacityData.branchWorkload.map((bw) => (
                  <tr key={bw.branchId}>
                    <td className="p-2.5 font-bold text-[#2B211E]">{bw.branchName} ({bw.branchId})</td>
                    <td className="p-2.5 font-bold">{bw.totalActiveWork}</td>
                    <td className="p-2.5">{bw.pendingCutting}</td>
                    <td className="p-2.5">{bw.pendingStitching}</td>
                    <td className="p-2.5">{bw.qcPending}</td>
                    <td className="p-2.5 text-amber-700 font-bold">{bw.rework}</td>
                    <td className="p-2.5 text-red-700 font-bold">{bw.overdueProduction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tailor Profiles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTailors.map(tailor => {
          const cap = capacityMap.get(tailor.id);
          return (
          <div
            key={tailor.id}
            className={`bg-white rounded-[10px] border-2 p-5 shadow-sm space-y-4 transition-all ${
              !tailor.active
                ? 'opacity-60 border-[#D7D1C9] bg-[#F0EFEB]'
                : tailor.availability === 'Busy'
                ? 'border-amber-300'
                : tailor.availability === 'On Leave'
                ? 'border-red-300'
                : 'border-[#D7D1C9] hover:border-[#3B2B25]'
            }`}
          >
            {/* Header: Name, ID, Availability Badge */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-mono font-bold text-slate-400 block">
                  {tailor.id}
                </span>
                <h3 className="text-lg font-black text-[#3B2B25]">
                  {tailor.name}
                </h3>
                <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-md text-xs font-black bg-[#3B2B25]/10 text-[#3B2B25] uppercase">
                  {tailor.specialization}
                </span>
              </div>

              <div className="text-right space-y-1">
                {!tailor.active ? (
                  <span className="inline-block px-2.5 py-1 rounded-[8px] text-xs font-bold uppercase bg-slate-200 text-slate-700 border border-slate-300">
                    Deactivated
                  </span>
                ) : (
                  <span className={`inline-block px-2.5 py-1 rounded-[8px] text-xs font-black uppercase ${
                    tailor.availability === 'Available'
                      ? 'bg-emerald-100 text-emerald-800'
                      : tailor.availability === 'Busy'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-red-100 text-red-800'
                  }`}>
                    {tailor.availability}
                  </span>
                )}
              </div>
            </div>

            {/* Metrics & Details */}
            <div className="grid grid-cols-2 gap-2 bg-[#F0EFEB] p-3 rounded-[10px] border border-[#D7D1C9] text-xs">
              <div>
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Default Rate</span>
                <strong className="text-base font-black text-[#2B211E]">
                  ₹{tailor.defaultPieceRate}
                </strong>
                <span className="text-[#706862] font-medium text-[11px] block">per finished piece</span>
              </div>

              <div>
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Experience</span>
                <strong className="text-base font-black text-[#2B211E]">
                  {tailor.experienceYears} Years
                </strong>
                <span className="text-[#706862] font-medium text-[11px] block">Bespoke cutting & fit</span>
              </div>
            </div>

            {/* Contact info */}
            <div className="flex items-center gap-2 text-xs font-bold text-[#2B211E]">
              <Phone className="w-3.5 h-3.5 text-[#3B2B25]" />
              <a href={`tel:${tailor.phone}`} className="hover:underline">
                +91 {tailor.phone}
              </a>
            </div>

            {/* Sprint 3 Capacity & Workload Analytics */}
            {cap && (
              <div className="bg-[#F0EFEB] p-3 rounded-[10px] border border-[#D7D1C9] space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase text-[#706862] flex items-center gap-1">
                    <Activity className="w-3.5 h-3.5" /> Capacity Workload
                  </span>
                  <span className={`px-2 py-0.5 rounded-[8px] text-[10px] font-black uppercase ${
                    cap.workloadStatus === 'OVERLOADED' ? 'bg-red-100 text-red-800' :
                    cap.workloadStatus === 'HIGH' ? 'bg-amber-100 text-amber-800' :
                    cap.workloadStatus === 'NORMAL' ? 'bg-blue-100 text-blue-800' :
                    'bg-emerald-100 text-emerald-800'
                  }`}>
                    {cap.workloadStatus} ({cap.utilizationPct}%)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[11px] text-[#2B211E]">
                  <div>Active: <strong>{cap.activeAssignments}</strong></div>
                  <div>Done: <strong>{cap.completedAssignments}</strong></div>
                  <div className={cap.overdueWork > 0 ? 'text-red-700 font-bold' : ''}>Overdue: <strong>{cap.overdueWork}</strong></div>
                  <div>QC Rej: <strong>{cap.qcRejections}</strong></div>
                  <div>Rework: <strong>{cap.reworkCount}</strong></div>
                  <div>Effort: <strong>{cap.workloadLabel}</strong></div>
                </div>
                {cap.avgCompletionHours !== null && (
                  <div className="text-[11px] text-[#706862]">Avg Turnaround: <strong>{cap.avgCompletionHours} hrs</strong></div>
                )}
              </div>
            )}

            {/* Notes if any */}
            {tailor.notes && (
              <p className="text-xs text-[#706862] italic bg-[#F0EFEB]/50 p-2 rounded-lg border border-[#706862]">
                "{tailor.notes}"
              </p>
            )}

            {/* Action buttons */}
            <div className="pt-2 border-t border-[#D7D1C9] flex items-center justify-between">
              <button
                type="button"
                onClick={() => onUpdateTailor(tailor.id, { active: !tailor.active })}
                className={`text-xs font-bold cursor-pointer transition-colors ${
                  tailor.active ? 'text-red-600 hover:text-red-800' : 'text-emerald-600 hover:text-emerald-800'
                }`}
              >
                {tailor.active ? 'Deactivate' : 'Reactivate'}
              </button>

              <button
                type="button"
                onClick={() => handleOpenEdit(tailor)}
                className="px-3 py-1.5 rounded-lg bg-[#E6E3DD] hover:bg-slate-200 text-[#2B211E] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            </div>

          </div>
          );
        })}

        {filteredTailors.length === 0 && (
          <div className="col-span-full py-12 text-center bg-white rounded-[8px] border border-dashed border-[#D7D1C9] text-[#706862]">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <p className="text-base font-bold">No master tailors found matching your search.</p>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="mt-3 text-sm font-black text-[#3B2B25] hover:underline"
            >
              + Register New Master Tailor
            </button>
          </div>
        )}
      </div>

      {/* Add / Edit Tailor Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-60 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] max-w-lg w-full p-6 shadow-2xl border border-[#D7D1C9] space-y-4">
            
            <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-3">
              <h3 className="text-lg font-black text-[#3B2B25]">
                {editingTailor ? 'Edit Master Tailor Profile' : 'Register New Master Tailor'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-[#2B211E]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 text-xs font-bold text-[#2B211E]">
              
              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#2B211E]">Tailor Full Name *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  placeholder="e.g. Murugan Master"
                  className="w-full p-3 rounded-[10px] border border-[#D7D1C9] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#3B2B25] bg-white"
                />
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#2B211E]">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={formPhone}
                  onChange={e => setFormPhone(e.target.value)}
                  placeholder="e.g. 98401 54321"
                  className="w-full p-3 rounded-[10px] border border-[#D7D1C9] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#3B2B25] bg-white"
                />
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#2B211E]">Specialization</label>
                <select
                  value={formSpec}
                  onChange={e => setFormSpec(e.target.value as TailorSpecialization)}
                  className="w-full p-3 rounded-[10px] border border-[#D7D1C9] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#3B2B25] bg-white"
                >
                  {SPECIALIZATIONS.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#2B211E]">Experience (Years)</label>
                <input
                  type="number"
                  min="0"
                  value={formExp}
                  onChange={e => setFormExp(Number(e.target.value) || 0)}
                  className="w-full p-3 rounded-[10px] border border-[#D7D1C9] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#3B2B25] bg-white"
                />
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#2B211E]">Default Piece Rate (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={formRate}
                  onChange={e => setFormRate(Number(e.target.value) || 0)}
                  className="w-full p-3 rounded-[10px] border border-[#D7D1C9] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#3B2B25] bg-white"
                />
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#2B211E]">Availability Status</label>
                <select
                  value={formAvailability}
                  onChange={e => setFormAvailability(e.target.value as any)}
                  className="w-full p-3 rounded-[10px] border border-[#D7D1C9] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#3B2B25] bg-white"
                >
                  <option value="Available">Available</option>
                  <option value="Busy">Busy</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </div>

              <div className="w-full flex flex-col gap-1.5">
                <label className="text-[13px] font-black text-[#2B211E]">Craftsmanship Notes / Specialty</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={e => setFormNotes(e.target.value)}
                  placeholder="e.g. Master in bridal padded blouses and Aari neck piping."
                  className="w-full p-3 rounded-[10px] border border-[#D7D1C9] text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#3B2B25] bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#D7D1C9]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-[8px] bg-[#E6E3DD] hover:bg-slate-200 text-[#2B211E] text-sm font-black cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-[8px] bg-[#3B2B25] hover:bg-[#10655e] text-white text-sm font-black shadow-md cursor-pointer transition-colors"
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
