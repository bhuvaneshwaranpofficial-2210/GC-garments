import React, { useEffect, useState } from 'react';
import { Plus, Trash2, CheckCircle2, XCircle, Loader2, ArrowUp, ArrowDown } from 'lucide-react';

interface TemplateTask {
  taskId: string;
  title: string;
  mandatory: boolean;
  orderIndex: number;
}

interface ChecklistTemplate {
  templateId: string;
  name: string;
  department: string;
  garmentCategories: string[];
  isActive: boolean;
  version: number;
  tasks: TemplateTask[];
}

const DEPARTMENTS = ['FRONT_DESK', 'CUTTING', 'STITCHING', 'QC', 'DISPATCH', 'PAYMENT'];
const TAILORING_CATEGORIES = [
  'Blouse',
  'Chudidhar',
  'Lehanga',
  'Nighty',
  'Frock',
  'Anarkali',
  'Kurtis',
  'Salwar',
  'Bottoms',
  'Sarees',
  'Dupatta',
  'Falls',
];
const STOREFRONT_CATEGORIES = [
  'Gagra Top',
  'Skirt Top',
  'Jean Top',
  'Kurthi',
  'Short Top',
  'Long Top',
  'Anarkali / Frock',
  'Saree',
];
const GARMENT_CATEGORIES = [...TAILORING_CATEGORIES, ...STOREFRONT_CATEGORIES];

export const ChecklistTemplateAdmin: React.FC = () => {
  const [templates, setTemplates] = useState<ChecklistTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('CUTTING');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [taskInput, setTaskInput] = useState('');
  const [saving, setSaving] = useState(false);

  const authHeaders = () => {
    const token = localStorage.getItem('giriraj_staff_token') || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/checklist-templates', {
        credentials: 'include',
        cache: 'no-store',
        headers: authHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setTemplates(Array.isArray(data) ? data : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const tasks = taskInput
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((title, idx) => ({
          taskId: `${department}-${idx + 1}`,
          title,
          mandatory: true,
          orderIndex: idx + 1,
        }));

      const res = await fetch('/api/checklist-templates', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: authHeaders(),
        body: JSON.stringify({
          name: name.trim(),
          department,
          garmentCategories: selectedCategories,
          tasks,
        }),
      });
      if (res.ok) {
        setName('');
        setTaskInput('');
        setSelectedCategories([]);
        await loadTemplates();
      }
    } finally {
      setSaving(false);
    }
  };

  const moveTask = async (tpl: ChecklistTemplate, index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= tpl.tasks.length) return;
    const reordered = [...tpl.tasks];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const updatedTasks = reordered.map((t, i) => ({ ...t, orderIndex: i + 1 }));

    const res = await fetch(`/api/checklist-templates/${encodeURIComponent(tpl.templateId)}`, {
      method: 'PATCH',
      credentials: 'include',
      cache: 'no-store',
      headers: authHeaders(),
      body: JSON.stringify({ tasks: updatedTasks }),
    });
    if (res.ok) {
      await loadTemplates();
    }
  };

  const toggleActive = async (tpl: ChecklistTemplate) => {
    const res = await fetch(`/api/checklist-templates/${encodeURIComponent(tpl.templateId)}`, {
      method: 'PATCH',
      credentials: 'include',
      cache: 'no-store',
      headers: authHeaders(),
      body: JSON.stringify({ isActive: !tpl.isActive }),
    });
    if (res.ok) {
      await loadTemplates();
    }
  };

  const handleDelete = async (templateId: string) => {
    if (!window.confirm('Delete this checklist template? Existing order checklists will remain intact.')) return;
    const res = await fetch(`/api/checklist-templates/${encodeURIComponent(templateId)}`, {
      method: 'DELETE',
      credentials: 'include',
      cache: 'no-store',
      headers: authHeaders(),
    });
    if (res.ok) {
      setTemplates((prev) => prev.filter((t) => t.templateId !== templateId));
    }
  };

  const visibleTemplates = templates.filter(
    (t) => deptFilter === 'ALL' || t.department === deptFilter
  );

  return (
    <div className="bg-white rounded-[8px] border border-[#E2E8F0] p-6 space-y-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#0F172A]">Checklist Template Administration</h3>
          <p className="text-xs text-[#475569]">
            Configure department checklists by garment category. Existing order checklists remain historically intact.
          </p>
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded-lg"
        >
          <option value="ALL">All Departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>{d.replace('_', ' ')}</option>
          ))}
        </select>
      </div>

      <form onSubmit={handleCreate} className="space-y-3 bg-[#F8FAFC] p-4 rounded-[8px] border border-[#E2E8F0]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Template name (e.g. Standard Cutting)"
            className="px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg"
            required
          />
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg"
          >
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d.replace('_', ' ')}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-[#1E293B] hover:bg-[#0F172A] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>Create Template</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#0F172A]">Applicable Garment Categories</span>
            <div className="space-x-2">
              <button
                type="button"
                onClick={() => setSelectedCategories(GARMENT_CATEGORIES)}
                className="text-[#1E293B] font-semibold hover:underline cursor-pointer"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategories([])}
                className="text-[#475569] hover:underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {GARMENT_CATEGORIES.map((cat) => {
              const checked = selectedCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`px-2.5 py-1 rounded-[6px] text-xs font-semibold border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#1E293B] text-white border-[#1E293B]'
                      : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0E8F2]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <textarea
          value={taskInput}
          onChange={(e) => setTaskInput(e.target.value)}
          placeholder="Enter one task per line..."
          rows={3}
          className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg"
        />
      </form>

      {loading ? (
        <div className="text-sm text-[#475569] flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading templates...
        </div>
      ) : visibleTemplates.length === 0 ? (
        <p className="text-sm text-[#475569]">No custom checklist templates found.</p>
      ) : (
        <div className="space-y-3">
          {visibleTemplates.map((tpl) => (
            <div key={tpl.templateId} className="border border-[#E2E8F0] rounded-[8px] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-[#0F172A]">{tpl.name}</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F0E8F2] text-[#1E293B]">
                    {tpl.department}
                  </span>
                  <span className="text-[11px] text-[#475569]">v{tpl.version}</span>
                  {tpl.garmentCategories?.map((c) => (
                    <span key={c} className="text-[10px] px-2 py-0.5 rounded-[5px] bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]">
                      {c}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleActive(tpl)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      tpl.isActive
                        ? 'bg-[#E8F7EF] text-[#16A36A]'
                        : 'bg-[#FFF5DD] text-[#E5A329]'
                    }`}
                  >
                    {tpl.isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    {tpl.isActive ? 'Active' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(tpl.templateId)}
                    className="p-1.5 text-[#D94B4B] hover:bg-[#FDECEC] rounded-lg cursor-pointer"
                    title="Delete template"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {tpl.tasks.length > 0 && (
                <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg bg-[#F8FAFC]/40">
                  {tpl.tasks.map((task, idx) => (
                    <div key={`${task.taskId}-${idx}`} className="px-3 py-1.5 flex items-center justify-between text-xs">
                      <span className="text-[#0F172A] font-medium">
                        <span className="text-[#475569] mr-2">{idx + 1}.</span>
                        {task.title}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveTask(tpl, idx, -1)}
                          className="p-1 rounded hover:bg-[#E8DDEC] disabled:opacity-30 cursor-pointer"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === tpl.tasks.length - 1}
                          onClick={() => moveTask(tpl, idx, 1)}
                          className="p-1 rounded hover:bg-[#E8DDEC] disabled:opacity-30 cursor-pointer"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
