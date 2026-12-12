import React, { useEffect, useState } from 'react';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  Eye,
  Archive,
  CheckCircle2,
  X,
  Trash2,
} from 'lucide-react';
import { getAuthHeaders } from '../../services/api';
import { MediaPickerModal, MediaLibraryAsset } from '../website/MediaPickerModal';

export const CollectionsManagerPanel: React.FC = () => {
  const [collections, setCollections] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [previewCol, setPreviewCol] = useState<any | null>(null);
  const [pickerTarget, setPickerTarget] = useState<'cover' | 'banner' | 'mobile' | null>(null);

  const [form, setForm] = useState({
    name: '',
    slug: '',
    description: '',
    coverMediaId: '',
    coverImage: '',
    bannerMediaId: '',
    bannerImage: '',
    mobileCoverMediaId: '',
    mobileCoverImage: '',
    layoutType: 'GRID',
    publicationStatus: 'PUBLISHED',
    seoTitle: '',
    seoDescription: '',
    productIds: [] as string[],
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const headers = getAuthHeaders();
      const [colRes, prodRes] = await Promise.all([
        fetch('/api/admin/collections', { credentials: 'include', headers }),
        fetch('/api/catalog?all=true', { credentials: 'include', headers }),
      ]);
      if (colRes.ok) setCollections((await colRes.json()).collections || []);
      if (prodRes.ok) {
        const pd = await prodRes.json();
        setAllProducts(Array.isArray(pd) ? pd : pd.products || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetForm = () => {
    setEditing(null);
    setForm({
      name: '',
      slug: '',
      description: '',
      coverMediaId: '',
      coverImage: '',
      bannerMediaId: '',
      bannerImage: '',
      mobileCoverMediaId: '',
      mobileCoverImage: '',
      layoutType: 'GRID',
      publicationStatus: 'PUBLISHED',
      seoTitle: '',
      seoDescription: '',
      productIds: [],
    });
  };

  const startEdit = (c: any) => {
    setEditing(c);
    setForm({
      name: c.name || '',
      slug: c.slug || '',
      description: c.description || '',
      coverMediaId: c.coverMediaId || '',
      coverImage: c.coverImage || '',
      bannerMediaId: c.bannerMediaId || '',
      bannerImage: c.bannerImage || '',
      mobileCoverMediaId: c.mobileCoverMediaId || '',
      mobileCoverImage: c.mobileCoverImage || '',
      layoutType: c.layoutType || 'GRID',
      publicationStatus: c.publicationStatus || (c.isActive ? 'PUBLISHED' : 'DRAFT'),
      seoTitle: c.seoTitle || '',
      seoDescription: c.seoDescription || '',
      productIds: (c.products || []).map((p: any) => p.productId),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    const payload = {
      name: form.name,
      slug: form.slug || undefined,
      description: form.description,
      coverMediaId: form.coverMediaId || null,
      bannerMediaId: form.bannerMediaId || null,
      mobileCoverMediaId: form.mobileCoverMediaId || null,
      layoutType: form.layoutType,
      publicationStatus: form.publicationStatus,
      isActive: form.publicationStatus === 'PUBLISHED',
      isArchived: form.publicationStatus === 'ARCHIVED',
      seoTitle: form.seoTitle,
      seoDescription: form.seoDescription,
      productIds: form.productIds,
    };
    const url = editing ? `/api/admin/collections/${encodeURIComponent(editing.id)}` : '/api/admin/collections';
    const method = editing ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setToast({ type: 'err', text: data.error || 'Failed to save collection' });
      return;
    }
    setToast({ type: 'ok', text: editing ? 'Collection updated.' : 'Collection created.' });
    resetForm();
    await loadData();
  };

  const handleStatusQuick = async (c: any, status: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED') => {
    const res = await fetch(`/api/admin/collections/${encodeURIComponent(c.id)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        publicationStatus: status,
        isActive: status === 'PUBLISHED',
        isArchived: status === 'ARCHIVED',
      }),
    });
    if (res.ok) {
      setToast({ type: 'ok', text: `${c.name} marked ${status}.` });
      await loadData();
    }
  };

  const moveCollection = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= collections.length) return;
    const next = [...collections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setCollections(next);
    await fetch('/api/admin/collections/reorder', {
      method: 'PUT',
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ orderedIds: next.map((c) => c.id) }),
    });
  };

  const toggleProduct = (productId: string) => {
    setForm((prev) => ({
      ...prev,
      productIds: prev.productIds.includes(productId)
        ? prev.productIds.filter((id) => id !== productId)
        : [...prev.productIds, productId],
    }));
  };

  const moveProductInForm = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= form.productIds.length) return;
    const next = [...form.productIds];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setForm((prev) => ({ ...prev, productIds: next }));
  };

  const handleMediaSelect = (asset: MediaLibraryAsset) => {
    if (pickerTarget === 'cover') {
      setForm((f) => ({ ...f, coverMediaId: asset.fileId, coverImage: asset.url }));
    } else if (pickerTarget === 'banner') {
      setForm((f) => ({ ...f, bannerMediaId: asset.fileId, bannerImage: asset.url }));
    } else if (pickerTarget === 'mobile') {
      setForm((f) => ({ ...f, mobileCoverMediaId: asset.fileId, mobileCoverImage: asset.url }));
    }
    setPickerTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-[#080808]">Featured Collections Manager</h2>
          <p className="text-xs text-[#4A3E2D]">
            Curate editorial collections, assign products, reorder sequences, and publish to the storefront.
          </p>
        </div>
        {editing && (
          <button
            type="button"
            onClick={resetForm}
            className="px-3.5 py-2 rounded-lg border border-[#EFE8D8] bg-white text-xs font-bold cursor-pointer"
          >
            + New Collection
          </button>
        )}
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-[6px] border text-xs font-semibold flex items-center justify-between ${
            toast.type === 'ok' ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-red-50 border-red-300 text-red-900'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Create / Edit Form */}
      <form onSubmit={handleSave} className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-4">
        <h3 className="text-sm font-black uppercase tracking-wider text-[#8F702E]">
          {editing ? `Editing Collection: ${editing.name}` : 'Create New Collection'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Collection Name *</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="The Festive Edit"
              className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Slug</label>
            <input
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="the-festive-edit"
              className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Showcase Layout</label>
            <select
              value={form.layoutType}
              onChange={(e) => setForm({ ...form, layoutType: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg bg-white"
            >
              <option value="GRID">Three-Column Grid</option>
              <option value="FEATURE">Large Single Feature</option>
              <option value="TWO_COL">Two-Column Editorial</option>
              <option value="ASYMMETRIC">Asymmetric Editorial</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Status</label>
            <select
              value={form.publicationStatus}
              onChange={(e) => setForm({ ...form, publicationStatus: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg bg-white"
            >
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Description</label>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Handloom silks and artisanal embroideries curated for celebrations."
            className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
          />
        </div>

        {/* Cover / Banner / Mobile Images from Media Library */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            { key: 'cover' as const, label: 'Cover Image', img: form.coverImage },
            { key: 'banner' as const, label: 'Collection Hero Banner', img: form.bannerImage },
            { key: 'mobile' as const, label: 'Mobile Cover Image', img: form.mobileCoverImage },
          ].map((slot) => (
            <div key={slot.key} className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-12 h-14 bg-white border border-[#EFE8D8] rounded overflow-hidden shrink-0 flex items-center justify-center">
                  {slot.img ? (
                    <img src={slot.img} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon className="w-4 h-4 text-[#4A3E2D]" />
                  )}
                </div>
                <span className="text-xs font-bold truncate">{slot.label}</span>
              </div>
              <button
                type="button"
                onClick={() => setPickerTarget(slot.key)}
                className="px-2.5 py-1.5 rounded bg-white border border-[#EFE8D8] hover:border-[#B89545] text-[11px] font-bold cursor-pointer shrink-0"
              >
                Select Media
              </button>
            </div>
          ))}
        </div>

        {/* Product Assignment & Reordering */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="border border-[#EFE8D8] rounded-lg p-3 max-h-56 overflow-y-auto space-y-1.5">
            <p className="text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Assign Products ({allProducts.length})</p>
            {allProducts.map((p) => {
              const checked = form.productIds.includes(p.productId);
              return (
                <label key={p.productId} className="flex items-center gap-2 text-xs py-1 cursor-pointer">
                  <input type="checkbox" checked={checked} onChange={() => toggleProduct(p.productId)} />
                  <span className="font-semibold truncate">{p.name}</span>
                  <span className="text-[10px] text-[#4A3E2D] ml-auto">{p.sku}</span>
                </label>
              );
            })}
          </div>
          <div className="border border-[#EFE8D8] rounded-lg p-3 max-h-56 overflow-y-auto space-y-1.5">
            <p className="text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">
              Selected Order ({form.productIds.length})
            </p>
            {form.productIds.map((pid, idx) => {
              const p = allProducts.find((x) => x.productId === pid);
              return (
                <div key={pid} className="flex items-center justify-between gap-2 text-xs py-1 border-b border-[#F3EEE6] last:border-b-0">
                  <span className="truncate font-semibold">{idx + 1}. {p?.name || pid}</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => moveProductInForm(idx, -1)} className="p-1 hover:bg-[#FFFDF7] rounded cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                    <button type="button" onClick={() => moveProductInForm(idx, 1)} className="p-1 hover:bg-[#FFFDF7] rounded cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                    <button type="button" onClick={() => toggleProduct(pid)} className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2">
          {editing && (
            <button type="button" onClick={resetForm} className="px-4 py-2 rounded-lg border border-[#EFE8D8] text-xs font-bold cursor-pointer">
              Cancel
            </button>
          )}
          <button type="submit" className="px-5 py-2 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-3.5 h-3.5" />
            <span>{editing ? 'Save Collection' : 'Create Collection'}</span>
          </button>
        </div>
      </form>

      {/* Existing Collections List */}
      <div className="space-y-3">
        {loading && <p className="text-xs text-[#4A3E2D]">Loading collections...</p>}
        {collections.map((c, idx) => (
          <div key={c.id} className="bg-white border border-[#EFE8D8] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-18 bg-[#FFFDF7] border border-[#EFE8D8] rounded overflow-hidden shrink-0">
                {c.coverImage ? <img src={c.coverImage} alt={c.name} className="w-full h-full object-cover" /> : null}
              </div>
              <div className="min-w-0">
                <p className="font-black text-sm text-[#080808]">{c.name}</p>
                <p className="text-[11px] text-[#4A3E2D]">
                  /collections/{c.slug} · {(c.products || []).length} products · {c.publicationStatus || 'PUBLISHED'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => moveCollection(idx, -1)} className="p-1.5 border border-[#EFE8D8] rounded hover:border-[#B89545] cursor-pointer" title="Move Up"><ArrowUp className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => moveCollection(idx, 1)} className="p-1.5 border border-[#EFE8D8] rounded hover:border-[#B89545] cursor-pointer" title="Move Down"><ArrowDown className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => setPreviewCol(c)} className="px-2.5 py-1.5 rounded border border-[#EFE8D8] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"><Eye className="w-3.5 h-3.5" />Preview</button>
              <button type="button" onClick={() => startEdit(c)} className="px-2.5 py-1.5 rounded bg-[#080808] text-white text-[11px] font-bold cursor-pointer">Edit</button>
              {c.publicationStatus !== 'PUBLISHED' && (
                <button type="button" onClick={() => handleStatusQuick(c, 'PUBLISHED')} className="px-2.5 py-1.5 rounded bg-emerald-50 text-emerald-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"><CheckCircle2 className="w-3.5 h-3.5" />Publish</button>
              )}
              {c.publicationStatus === 'PUBLISHED' && (
                <button type="button" onClick={() => handleStatusQuick(c, 'DRAFT')} className="px-2.5 py-1.5 rounded bg-amber-50 text-amber-800 text-[11px] font-bold cursor-pointer">Unpublish</button>
              )}
              <button type="button" onClick={() => handleStatusQuick(c, 'ARCHIVED')} className="px-2.5 py-1.5 rounded bg-red-50 text-red-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"><Archive className="w-3.5 h-3.5" />Archive</button>
            </div>
          </div>
        ))}
      </div>

      {previewCol && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setPreviewCol(null)}>
          <div className="bg-white rounded-[8px] max-w-lg w-full p-6 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-luxury-serif text-xl">{previewCol.name}</h3>
              <button type="button" onClick={() => setPreviewCol(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {previewCol.coverImage && (
              <img src={previewCol.coverImage} alt={previewCol.name} className="w-full aspect-[4/3] object-cover rounded-[8px]" />
            )}
            <p className="text-xs text-[#4A3E2D]">{previewCol.description || 'No description provided.'}</p>
            <p className="text-xs font-bold text-[#8F702E]">{(previewCol.products || []).length} assigned products</p>
          </div>
        </div>
      )}

      <MediaPickerModal
        isOpen={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        onSelect={handleMediaSelect}
        defaultCategory="COLLECTION_COVER"
        title="Select Collection Image"
      />
    </div>
  );
};
