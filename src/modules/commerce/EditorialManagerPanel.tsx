import React, { useEffect, useState } from 'react';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  Monitor,
  Smartphone,
  X,
  CheckCircle2,
  Archive,
} from 'lucide-react';
import { getAuthHeaders } from '../../services/api';
import { MediaPickerModal, MediaLibraryAsset } from '../website/MediaPickerModal';

export const EditorialManagerPanel: React.FC = () => {
  const [editorials, setEditorials] = useState<any[]>([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [previewMode, setPreviewMode] = useState<'DESKTOP' | 'MOBILE'>('DESKTOP');
  const [pickerTarget, setPickerTarget] = useState<'main' | 'supporting' | null>(null);

  const [form, setForm] = useState({
    internalTitle: '',
    heading: '',
    subtitle: '',
    description: '',
    mainImage: '',
    mainMediaId: '',
    supportingImages: [] as string[],
    altText: '',
    ctaText: 'Explore Story',
    ctaLink: '/shop',
    layoutType: 'FULL_WIDTH',
    collectionSlug: '',
    displayPosition: 'AFTER_CATEGORIES',
    desktopVisible: true,
    mobileVisible: true,
    status: 'DRAFT',
    startDate: '',
    endDate: '',
    seoTitle: '',
    seoDescription: '',
  });

  const loadData = async () => {
    const res = await fetch('/api/admin/editorials', { credentials: 'include', headers: getAuthHeaders() });
    if (res.ok) setEditorials((await res.json()).editorials || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetForm = () => {
    setEditing(null);
    setForm({
      internalTitle: '',
      heading: '',
      subtitle: '',
      description: '',
      mainImage: '',
      mainMediaId: '',
      supportingImages: [],
      altText: '',
      ctaText: 'Explore Story',
      ctaLink: '/shop',
      layoutType: 'FULL_WIDTH',
      collectionSlug: '',
      displayPosition: 'AFTER_CATEGORIES',
      desktopVisible: true,
      mobileVisible: true,
      status: 'DRAFT',
      startDate: '',
      endDate: '',
      seoTitle: '',
      seoDescription: '',
    });
  };

  const startEdit = (ed: any) => {
    setEditing(ed);
    setForm({
      internalTitle: ed.internalTitle || '',
      heading: ed.heading || '',
      subtitle: ed.subtitle || '',
      description: ed.description || '',
      mainImage: ed.mainImage || '',
      mainMediaId: ed.mainMediaId || '',
      supportingImages: Array.isArray(ed.supportingImages) ? ed.supportingImages : [],
      altText: ed.altText || '',
      ctaText: ed.ctaText || 'Explore Story',
      ctaLink: ed.ctaLink || '/shop',
      layoutType: ed.layoutType || 'FULL_WIDTH',
      collectionSlug: ed.collectionSlug || '',
      displayPosition: ed.displayPosition || 'AFTER_CATEGORIES',
      desktopVisible: ed.desktopVisible !== false,
      mobileVisible: ed.mobileVisible !== false,
      status: ed.status || 'DRAFT',
      startDate: ed.startDate || '',
      endDate: ed.endDate || '',
      seoTitle: ed.seoTitle || '',
      seoDescription: ed.seoDescription || '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    const url = editing ? `/api/admin/editorials/${encodeURIComponent(editing.id)}` : '/api/admin/editorials';
    const method = editing ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setToast({ type: 'err', text: data.error || 'Failed to save editorial story' });
      return;
    }
    setToast({ type: 'ok', text: editing ? 'Editorial story updated.' : 'Editorial story created.' });
    resetForm();
    await loadData();
  };

  const quickStatus = async (ed: any, status: string) => {
    const res = await fetch(`/api/admin/editorials/${encodeURIComponent(ed.id)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setToast({ type: 'ok', text: `Editorial marked ${status}.` });
      await loadData();
    }
  };

  const moveStory = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= editorials.length) return;
    const next = [...editorials];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setEditorials(next);
    await fetch('/api/admin/editorials/reorder', {
      method: 'PUT',
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ orderedIds: next.map((e) => e.id) }),
    });
  };

  const handleMediaSelect = (asset: MediaLibraryAsset) => {
    if (pickerTarget === 'main') {
      setForm((f) => ({ ...f, mainImage: asset.url, mainMediaId: asset.fileId, altText: f.altText || asset.altText || asset.title }));
    } else if (pickerTarget === 'supporting') {
      setForm((f) => ({ ...f, supportingImages: [...f.supportingImages, asset.url] }));
    }
    setPickerTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-[#080808]">Editorial Story Manager</h2>
          <p className="text-xs text-[#4A3E2D]">
            Author full-width, split, asymmetric, and collection-linked editorial stories without code changes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewMode('DESKTOP')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
              previewMode === 'DESKTOP' ? 'bg-[#D6B66B] text-[#080808]' : 'bg-white border border-[#EFE8D8]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" /> Desktop Preview
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode('MOBILE')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
              previewMode === 'MOBILE' ? 'bg-[#D6B66B] text-[#080808]' : 'bg-white border border-[#EFE8D8]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" /> Mobile Preview
          </button>
        </div>
      </div>

      {toast && (
        <div className={`px-4 py-3 rounded-[6px] border text-xs font-semibold flex items-center justify-between ${
          toast.type === 'ok' ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-red-50 border-red-300 text-red-900'
        }`}>
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Editor + Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <form onSubmit={handleSave} className="xl:col-span-7 bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-3">
          <h3 className="text-sm font-black uppercase text-[#8F702E]">
            {editing ? `Editing: ${editing.heading || editing.internalTitle}` : 'Create Editorial Story'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Public Heading *</label>
              <input
                value={form.heading}
                onChange={(e) => setForm({ ...form, heading: e.target.value })}
                placeholder="The Art of Indian Elegance"
                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Subtitle</label>
              <input
                value={form.subtitle}
                onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                placeholder="Handcrafted Festive Silhouettes"
                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Layout Type</label>
              <select
                value={form.layoutType}
                onChange={(e) => setForm({ ...form, layoutType: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg bg-white"
              >
                <option value="FULL_WIDTH">Layout A — Full-Width Editorial</option>
                <option value="SPLIT">Layout B — Split Editorial</option>
                <option value="ASYMMETRIC">Layout C — Asymmetric Editorial</option>
                <option value="COLLECTION">Layout D — Editorial Collection</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg bg-white"
              >
                <option value="DRAFT">DRAFT</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="SCHEDULED">SCHEDULED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">CTA Text</label>
              <input
                value={form.ctaText}
                onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">CTA Link / Collection</label>
              <input
                value={form.ctaLink}
                onChange={(e) => setForm({ ...form, ctaLink: e.target.value })}
                placeholder="/collections/festive-edit"
                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Editorial Copy</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setPickerTarget('main')}
              className="px-3 py-2 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8] hover:border-[#B89545] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{form.mainImage ? 'Change Main Image' : 'Select Main Image'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPickerTarget('supporting')}
              className="px-3 py-2 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8] hover:border-[#B89545] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Supporting Image ({form.supportingImages.length})</span>
            </button>
            <label className="text-xs flex items-center gap-1.5">
              <input type="checkbox" checked={form.desktopVisible} onChange={(e) => setForm({ ...form, desktopVisible: e.target.checked })} />
              Desktop
            </label>
            <label className="text-xs flex items-center gap-1.5">
              <input type="checkbox" checked={form.mobileVisible} onChange={(e) => setForm({ ...form, mobileVisible: e.target.checked })} />
              Mobile
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            {editing && (
              <button type="button" onClick={resetForm} className="px-4 py-2 rounded-lg border border-[#EFE8D8] text-xs font-bold cursor-pointer">
                Cancel
              </button>
            )}
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-bold cursor-pointer">
              {editing ? 'Update Story' : 'Save Story'}
            </button>
          </div>
        </form>

        {/* Live Preview */}
        <div className="xl:col-span-5 bg-white border border-[#EFE8D8] rounded-[8px] p-5 flex flex-col items-center justify-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#4A3E2D] mb-3">
            {previewMode} Preview ({form.layoutType})
          </p>
          <div className={`border border-[#EFE8D8] bg-[#FFFDF7] overflow-hidden ${previewMode === 'MOBILE' ? 'w-64' : 'w-full'}`}>
            {form.mainImage ? (
              <img src={form.mainImage} alt={form.altText || form.heading} className="w-full h-44 object-cover" />
            ) : (
              <div className="w-full h-44 flex items-center justify-center text-xs text-[#4A3E2D]">Select Main Image</div>
            )}
            <div className="p-4 space-y-1.5">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#8F702E] font-semibold">{form.subtitle || 'GCG Editorial'}</p>
              <h4 className="font-luxury-serif text-xl text-[#080808]">{form.heading || 'Editorial Heading'}</h4>
              <p className="text-xs text-[#4A3E2D] line-clamp-2">{form.description || 'Story narrative appears here.'}</p>
              <span className="inline-block mt-2 px-3 py-1 bg-[#D6B66B] text-[#080808] text-[10px] font-semibold uppercase tracking-wider">
                {form.ctaText || 'Explore'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Stories */}
      <div className="space-y-2.5">
        {editorials.map((ed, idx) => (
          <div key={ed.id} className="bg-white border border-[#EFE8D8] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-black text-sm">{ed.heading || ed.internalTitle}</p>
              <p className="text-[11px] text-[#4A3E2D]">
                {ed.layoutType} · Status: <strong>{ed.status}</strong> · {ed.ctaLink}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => moveStory(idx, -1)} className="p-1.5 border border-[#EFE8D8] rounded cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => moveStory(idx, 1)} className="p-1.5 border border-[#EFE8D8] rounded cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => startEdit(ed)} className="px-2.5 py-1.5 rounded bg-[#080808] text-white text-[11px] font-bold cursor-pointer">Edit</button>
              {ed.status !== 'PUBLISHED' && (
                <button type="button" onClick={() => quickStatus(ed, 'PUBLISHED')} className="px-2.5 py-1.5 rounded bg-emerald-50 text-emerald-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"><CheckCircle2 className="w-3.5 h-3.5" />Publish</button>
              )}
              {ed.status === 'PUBLISHED' && (
                <button type="button" onClick={() => quickStatus(ed, 'DRAFT')} className="px-2.5 py-1.5 rounded bg-amber-50 text-amber-800 text-[11px] font-bold cursor-pointer">Unpublish</button>
              )}
              <button type="button" onClick={() => quickStatus(ed, 'ARCHIVED')} className="px-2.5 py-1.5 rounded bg-red-50 text-red-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"><Archive className="w-3.5 h-3.5" />Archive</button>
            </div>
          </div>
        ))}
      </div>

      <MediaPickerModal
        isOpen={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        onSelect={handleMediaSelect}
        defaultCategory="EDITORIAL"
        title="Select Editorial Photography"
      />
    </div>
  );
};
