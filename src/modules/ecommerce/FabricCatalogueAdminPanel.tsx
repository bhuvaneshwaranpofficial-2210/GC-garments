import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Edit3,
  Eye,
  Archive,
  RefreshCw,
  Upload,
  Search,
  CheckCircle2,
  XCircle,
  X,
  Layers,
} from 'lucide-react';

export type FabricAvailability =
  | 'AVAILABLE'
  | 'OUT_OF_STOCK'
  | 'TEMPORARILY_UNAVAILABLE'
  | 'DISCONTINUED';

export type FabricPricingUnit = 'per_metre' | 'per_yard' | 'per_piece';

export interface TailoringFabricRecord {
  id: string;
  fabricId: string;
  name: string;
  code: string;
  category: string;
  imageUrl: string;
  galleryImages: string[];
  description: string;
  composition: string;
  color: string;
  colors: string[];
  pattern: string;
  width: string;
  pricingUnit: FabricPricingUnit;
  pricePerMetre: number;
  pricePerUnit: number | null;
  priceConfigured: boolean;
  additionalCharge: number;
  taxRate: number;
  defaultMetres: number;
  availability: FabricAvailability;
  stockQuantity: number | null;
  isArchived: boolean;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

const FABRIC_CATEGORIES = [
  'Silk',
  'Kanchipuram Silk',
  'Banarasi Silk',
  'Raw Silk',
  'Cotton',
  'Organza',
  'Georgette',
  'Chiffon',
  'Velvet',
  'Brocade',
  'Linen',
  'Lining',
  'Other',
];

const PATTERN_OPTIONS = [
  'Solid',
  'Zari Woven',
  'Floral',
  'Embroidered',
  'Printed',
  'Butta',
  'Brocade',
  'Striped',
  'Checked',
  'Textured',
];

const AVAILABILITY_LABELS: Record<FabricAvailability, { label: string; cls: string }> = {
  AVAILABLE: { label: 'Available', cls: 'bg-[#168451]/15 text-[#105C3B] border-[#168451]/30' },
  OUT_OF_STOCK: { label: 'Out of Stock', cls: 'bg-[#B42335]/10 text-[#B42335] border-[#B42335]/30' },
  TEMPORARILY_UNAVAILABLE: { label: 'Temp. Unavailable', cls: 'bg-[#D58A24]/15 text-[#8F702E] border-[#D58A24]/30' },
  DISCONTINUED: { label: 'Discontinued', cls: 'bg-[#080808]/10 text-[#080808] border-[#080808]/20' },
};

const UNIT_LABELS: Record<FabricPricingUnit, string> = {
  per_metre: 'per metre',
  per_yard: 'per yard',
  per_piece: 'per piece',
};

const getAuthHeaders = (): Record<string, string> => {
  const token =
    localStorage.getItem('giriraj_commerce_token') ||
    localStorage.getItem('giriraj_staff_token') ||
    localStorage.getItem('giriraj_auth_token') ||
    '';
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const FabricCatalogueAdminPanel: React.FC = () => {
  const [fabrics, setFabrics] = useState<TailoringFabricRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'name' | 'category' | 'availability'>('name');

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState('Silk');
  const [description, setDescription] = useState('');
  const [composition, setComposition] = useState('');
  const [color, setColor] = useState('');
  const [pattern, setPattern] = useState('Solid');
  const [width, setWidth] = useState('44 inches');
  const [imageUrl, setImageUrl] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [pricingUnit, setPricingUnit] = useState<FabricPricingUnit>('per_metre');
  const [pricePerUnit, setPricePerUnit] = useState('');
  const [defaultMetres, setDefaultMetres] = useState('2');
  const [additionalCharge, setAdditionalCharge] = useState('0');
  const [taxRate, setTaxRate] = useState('5');
  const [availability, setAvailability] = useState<FabricAvailability>('AVAILABLE');
  const [stockQuantity, setStockQuantity] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [previewFabric, setPreviewFabric] = useState<TailoringFabricRecord | null>(null);

  const loadFabrics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/tailoring/fabrics', {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setFabrics(Array.isArray(data) ? data : []);
      }
    } catch {
      setMsg({ type: 'err', text: 'Failed to load Fabric Catalogue.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFabrics();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCode('');
    setCategory('Silk');
    setDescription('');
    setComposition('');
    setColor('');
    setPattern('Solid');
    setWidth('44 inches');
    setImageUrl('');
    setGalleryImages([]);
    setPricingUnit('per_metre');
    setPricePerUnit('');
    setDefaultMetres('2');
    setAdditionalCharge('0');
    setTaxRate('5');
    setAvailability('AVAILABLE');
    setStockQuantity('');
    setIsActive(true);
  };

  const openAddForm = () => {
    resetForm();
    setShowForm(true);
    setMsg(null);
  };

  const openEditForm = (f: TailoringFabricRecord) => {
    setEditingId(f.fabricId);
    setName(f.name);
    setCode(f.code || '');
    setCategory(f.category || 'Silk');
    setDescription(f.description || '');
    setComposition(f.composition || '');
    setColor(f.color || '');
    setPattern(f.pattern || 'Solid');
    setWidth(f.width || '');
    setImageUrl(f.imageUrl || '');
    setGalleryImages(Array.isArray(f.galleryImages) ? f.galleryImages : []);
    setPricingUnit(f.pricingUnit || 'per_metre');
    setPricePerUnit(f.priceConfigured && f.pricePerUnit !== null ? String(f.pricePerUnit) : '');
    setDefaultMetres(String(f.defaultMetres || 2));
    setAdditionalCharge(String(f.additionalCharge || 0));
    setTaxRate(String(f.taxRate || 0));
    setAvailability(f.availability || 'AVAILABLE');
    setStockQuantity(f.stockQuantity !== null && f.stockQuantity !== undefined ? String(f.stockQuantity) : '');
    setIsActive(Boolean(f.isActive));
    setShowForm(true);
    setMsg(null);
  };

  const handleUploadImage = async (file: File, isPrimary: boolean) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMsg({ type: 'err', text: 'Only image files (JPG, PNG, WEBP) are allowed.' });
      return;
    }
    setUploading(true);
    setMsg(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/catalog/upload-image', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ dataUrl, filename: file.name, category: 'TAILORING_FABRIC' }),
      });
      const json = await res.json().catch(() => ({}));
      const uploadedUrl = json?.url || json?.imageUrl || json?.mediaUrl || '';
      if (!res.ok || !uploadedUrl) {
        setMsg({ type: 'err', text: json?.error || 'Image upload failed.' });
        return;
      }
      if (isPrimary) {
        setImageUrl(uploadedUrl);
      } else {
        setGalleryImages((prev) => Array.from(new Set([...prev, uploadedUrl])));
      }
      setMsg({ type: 'ok', text: `Uploaded ${file.name} cleanly.` });
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Image upload error.' });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setMsg({ type: 'err', text: 'Fabric name is required.' });
      return;
    }
    setSaving(true);
    setMsg(null);
    const payload = {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      category,
      description: description.trim(),
      composition: composition.trim(),
      color: color.trim(),
      pattern: pattern.trim(),
      width: width.trim(),
      imageUrl: imageUrl.trim(),
      galleryImages,
      pricingUnit,
      pricePerUnit: pricePerUnit.trim() === '' ? 0 : Number(pricePerUnit),
      defaultMetres: Number(defaultMetres) || 2,
      additionalCharge: Number(additionalCharge) || 0,
      taxRate: Number(taxRate) || 0,
      availability,
      stockQuantity: stockQuantity.trim() === '' ? null : Number(stockQuantity),
      isActive,
    };

    try {
      const url = editingId
        ? `/api/admin/tailoring/fabrics/${encodeURIComponent(editingId)}`
        : '/api/admin/tailoring/fabrics';
      const res = await fetch(url, {
        method: editingId ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'err', text: json?.error || 'Could not save fabric.' });
        return;
      }
      setMsg({ type: 'ok', text: editingId ? `Updated "${json.name}" cleanly.` : `Added "${json.name}" to GCG Fabric Catalogue.` });
      setShowForm(false);
      resetForm();
      await loadFabrics();
    } finally {
      setSaving(false);
    }
  };

  const quickPatch = async (fabricId: string, patch: Record<string, any>, successText: string) => {
    setMsg(null);
    const res = await fetch(`/api/admin/tailoring/fabrics/${encodeURIComponent(fabricId)}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setMsg({ type: 'ok', text: successText });
      await loadFabrics();
    } else {
      const d = await res.json().catch(() => ({}));
      setMsg({ type: 'err', text: d?.error || 'Action failed.' });
    }
  };

  const handleArchive = async (f: TailoringFabricRecord) => {
    setMsg(null);
    const res = await fetch(`/api/admin/tailoring/fabrics/${encodeURIComponent(f.fabricId)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      setMsg({ type: 'ok', text: `Archived "${f.name}". Historical tailoring requests keep their original fabric snapshot.` });
      await loadFabrics();
    }
  };

  const filteredFabrics = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fabrics
      .filter((f) => (showArchived ? true : !f.isArchived))
      .filter((f) => (categoryFilter === 'ALL' ? true : f.category === categoryFilter))
      .filter((f) => (availabilityFilter === 'ALL' ? true : f.availability === availabilityFilter))
      .filter(
        (f) =>
          !q ||
          f.name.toLowerCase().includes(q) ||
          (f.code || '').toLowerCase().includes(q) ||
          (f.color || '').toLowerCase().includes(q) ||
          (f.composition || '').toLowerCase().includes(q) ||
          (f.pattern || '').toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === 'category') return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
        if (sortBy === 'availability') return a.availability.localeCompare(b.availability) || a.name.localeCompare(b.name);
        return a.name.localeCompare(b.name);
      });
  }, [fabrics, search, categoryFilter, availabilityFilter, showArchived, sortBy]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#080808] flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#8F702E]" />
            <span>Custom Tailoring Fabric Catalogue ({fabrics.filter((f) => !f.isArchived).length} active/listed)</span>
          </h3>
          <p className="text-xs text-[#4A3E2D]">
            Dedicated GCG tailoring fabric catalogue — strictly separated from ready-to-wear product inventory. Changes sync immediately to Custom Tailoring.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadFabrics()}
            className="h-8 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs font-semibold text-[#080808] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="h-8 px-3.5 rounded-[6px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Fabric</span>
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-[8px] border text-xs font-semibold ${
            msg.type === 'ok'
              ? 'bg-[#FFFDF7] border-[#168451]/40 text-[#105C3B]'
              : 'bg-[#FFFDF7] border-[#B42335]/40 text-[#B42335]'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Add / Edit Fabric Form */}
      {showForm && (
        <form onSubmit={handleSave} className="p-5 rounded-[10px] border border-[#D6B66B] bg-[#FFFDF7] space-y-4">
          <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2">
            <h4 className="text-sm font-bold text-[#080808]">
              {editingId ? `Edit Fabric (${editingId})` : 'Add New Tailoring Fabric'}
            </h4>
            <button
              type="button"
              onClick={() => { setShowForm(false); resetForm(); }}
              className="text-xs font-semibold text-[#4A3E2D] hover:text-[#080808] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Fabric Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Pure Kanchipuram Tissue Silk"
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Unique Code / SKU *</label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. GCG-FAB-SILK-001"
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              >
                {FABRIC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Composition / Material</label>
              <input
                value={composition}
                onChange={(e) => setComposition(e.target.value)}
                placeholder="e.g. 100% Mulberry Silk"
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              />
            </div>

            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Colour</label>
              <input
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g. Champagne Gold, Crimson"
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Pattern</label>
              <select
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              >
                {PATTERN_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Fabric Width</label>
              <input
                value={width}
                onChange={(e) => setWidth(e.target.value)}
                placeholder='e.g. 44" / 112 cm'
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Availability</label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as FabricAvailability)}
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              >
                <option value="AVAILABLE">Available</option>
                <option value="OUT_OF_STOCK">Out of Stock</option>
                <option value="TEMPORARILY_UNAVAILABLE">Temporarily Unavailable</option>
                <option value="DISCONTINUED">Discontinued</option>
              </select>
            </div>

            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Pricing Unit</label>
              <select
                value={pricingUnit}
                onChange={(e) => setPricingUnit(e.target.value as FabricPricingUnit)}
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              >
                <option value="per_metre">Per Metre</option>
                <option value="per_yard">Per Yard</option>
                <option value="per_piece">Per Piece</option>
              </select>
            </div>
            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">
                Price per Unit (₹, blank = Quote)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={pricePerUnit}
                onChange={(e) => setPricePerUnit(e.target.value)}
                placeholder="Leave blank for quotation"
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Additional Charge (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={additionalCharge}
                onChange={(e) => setAdditionalCharge(e.target.value)}
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Optional Stock Qty</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                placeholder="Optional (leave blank if untracked)"
                className="w-full h-9 px-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D] mb-1">Fabric Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Drape, weave feel, ideal garments, care instructions..."
                className="w-full px-3 py-2 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              />
            </div>
            <div className="space-y-2">
              <label className="block font-bold uppercase text-[10px] text-[#4A3E2D]">Fabric Images</label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="h-8 px-3 rounded-[6px] bg-[#080808] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#D6B66B]" />
                  <span>{uploading ? 'Uploading...' : 'Upload Primary Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadImage(f, true);
                      e.target.value = '';
                    }}
                  />
                </label>
                <label className="h-8 px-3 rounded-[6px] border border-[#D6B66B] bg-white text-[#080808] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Gallery Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadImage(f, false);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {imageUrl && (
                  <div className="relative w-14 h-14 rounded border border-[#D6B66B] overflow-hidden bg-white">
                    <img src={imageUrl} alt="Primary" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="absolute top-0 right-0 bg-[#080808]/80 text-white p-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
                {galleryImages.map((u, idx) => (
                  <div key={`${u}-${idx}`} className="relative w-14 h-14 rounded border border-[#EFE8D8] overflow-hidden bg-white">
                    <img src={u} alt={`Ref ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setGalleryImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-0 right-0 bg-[#080808]/80 text-white p-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFE8D8]">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#080808] cursor-pointer">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              <span>Active &amp; visible on customer Custom Tailoring page</span>
            </label>
            <button
              type="submit"
              disabled={saving || uploading}
              className="h-9 px-5 rounded-[6px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Fabric Entry'}
            </button>
          </div>
        </form>
      )}

      {/* Search, Filter & Sort Bar */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search fabric name, code, colour, composition..."
            className="w-full h-8 !pl-9 pr-3 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-8 px-2.5 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
        >
          <option value="ALL">All Categories</option>
          {FABRIC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          value={availabilityFilter}
          onChange={(e) => setAvailabilityFilter(e.target.value)}
          className="h-8 px-2.5 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
        >
          <option value="ALL">All Availability</option>
          <option value="AVAILABLE">Available</option>
          <option value="OUT_OF_STOCK">Out of Stock</option>
          <option value="TEMPORARILY_UNAVAILABLE">Temp. Unavailable</option>
          <option value="DISCONTINUED">Discontinued</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
          className="h-8 px-2.5 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
        >
          <option value="name">Sort: Name</option>
          <option value="category">Sort: Category</option>
          <option value="availability">Sort: Availability</option>
        </select>
        <label className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-[#4A3E2D] cursor-pointer">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          <span>Show Archived</span>
        </label>
      </div>

      {/* Catalogue Table */}
      <div className="overflow-x-auto border border-[#EFE8D8] rounded-[8px] bg-white">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#080808] text-white text-[11px] uppercase tracking-wider">
              <th className="py-2.5 px-3">Fabric</th>
              <th className="py-2.5 px-3">Code / Category</th>
              <th className="py-2.5 px-3">Specs (Colour / Pattern / Material)</th>
              <th className="py-2.5 px-3">Pricing</th>
              <th className="py-2.5 px-3">Availability</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredFabrics.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#4A3E2D]">
                  No tailoring fabrics found. Click <strong>Add Fabric</strong> to publish your first GCG fabric.
                </td>
              </tr>
            ) : (
              filteredFabrics.map((f) => {
                const av = AVAILABILITY_LABELS[f.availability] || AVAILABILITY_LABELS.AVAILABLE;
                return (
                  <tr key={f.fabricId} className="border-t border-[#EFE8D8] hover:bg-[#FFFDF7]">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        {f.imageUrl ? (
                          <img src={f.imageUrl} alt={f.name} className="w-10 h-10 rounded object-cover border border-[#EFE8D8] shrink-0" />
                        ) : (
                          <div className="w-10 h-10 rounded bg-[#F5EBD0] text-[#8F702E] flex items-center justify-center shrink-0">
                            <Layers className="w-4 h-4" />
                          </div>
                        )}
                        <div>
                          <p className="font-bold text-[#080808]">{f.name}</p>
                          <p className="text-[10px] text-[#4A3E2D]">
                            {f.isArchived ? 'Archived' : f.isActive ? 'Active on Storefront' : 'Inactive (Hidden)'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-mono font-semibold text-[#080808]">{f.code || '—'}</p>
                      <p className="text-[11px] text-[#4A3E2D]">{f.category}</p>
                    </td>
                    <td className="py-2.5 px-3 text-[#4A3E2D]">
                      <p>{[f.color, f.pattern].filter(Boolean).join(' · ') || '—'}</p>
                      <p className="text-[11px]">{[f.composition, f.width].filter(Boolean).join(' · ')}</p>
                    </td>
                    <td className="py-2.5 px-3">
                      {f.priceConfigured && f.pricePerUnit !== null ? (
                        <p className="font-bold text-[#080808]">
                          ₹{Number(f.pricePerUnit).toLocaleString('en-IN')}{' '}
                          <span className="font-normal text-[#4A3E2D]">{UNIT_LABELS[f.pricingUnit] || 'per metre'}</span>
                        </p>
                      ) : (
                        <p className="text-[11px] font-semibold text-[#8F702E]">Confirmed in quotation</p>
                      )}
                      {f.stockQuantity !== null && (
                        <p className="text-[10px] text-[#4A3E2D]">Stock: {f.stockQuantity}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={f.availability}
                        disabled={f.isArchived}
                        onChange={(e) =>
                          void quickPatch(
                            f.fabricId,
                            { availability: e.target.value },
                            `Updated availability for "${f.name}".`
                          )
                        }
                        className={`px-2 py-1 rounded border text-[11px] font-semibold ${av.cls}`}
                      >
                        <option value="AVAILABLE">Available</option>
                        <option value="OUT_OF_STOCK">Out of Stock</option>
                        <option value="TEMPORARILY_UNAVAILABLE">Temp. Unavailable</option>
                        <option value="DISCONTINUED">Discontinued</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Preview"
                          onClick={() => setPreviewFabric(f)}
                          className="p-1.5 rounded border border-[#EFE8D8] hover:border-[#D6B66B] bg-white cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#080808]" />
                        </button>
                        <button
                          type="button"
                          title="Edit"
                          onClick={() => openEditForm(f)}
                          className="p-1.5 rounded border border-[#EFE8D8] hover:border-[#D6B66B] bg-white cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#080808]" />
                        </button>
                        {!f.isArchived && (
                          <button
                            type="button"
                            title={f.isActive ? 'Deactivate' : 'Activate'}
                            onClick={() =>
                              void quickPatch(
                                f.fabricId,
                                { isActive: !f.isActive },
                                f.isActive ? `Deactivated "${f.name}".` : `Activated "${f.name}".`
                              )
                            }
                            className="p-1.5 rounded border border-[#EFE8D8] hover:border-[#D6B66B] bg-white cursor-pointer"
                          >
                            {f.isActive ? (
                              <XCircle className="w-3.5 h-3.5 text-[#D58A24]" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#168451]" />
                            )}
                          </button>
                        )}
                        {!f.isArchived && (
                          <button
                            type="button"
                            title="Archive"
                            onClick={() => void handleArchive(f)}
                            className="p-1.5 rounded border border-[#B42335]/30 hover:bg-[#B42335]/10 bg-white cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5 text-[#B42335]" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Preview Modal */}
      {previewFabric && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] border border-[#D6B66B] max-w-lg w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F702E]">
                  {previewFabric.code} · {previewFabric.category}
                </span>
                <h4 className="font-luxury-serif text-xl font-bold text-[#080808]">{previewFabric.name}</h4>
              </div>
              <button
                type="button"
                onClick={() => setPreviewFabric(null)}
                className="p-1 rounded border border-[#EFE8D8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {previewFabric.imageUrl && (
              <img
                src={previewFabric.imageUrl}
                alt={previewFabric.name}
                className="w-full h-52 object-cover rounded-[8px] border border-[#EFE8D8]"
              />
            )}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded bg-[#FFFDF7] border border-[#EFE8D8]">
                <span className="text-[10px] uppercase font-bold text-[#8F702E]">Colour &amp; Pattern</span>
                <p className="font-semibold text-[#080808] mt-0.5">
                  {[previewFabric.color, previewFabric.pattern].filter(Boolean).join(' · ') || 'Standard'}
                </p>
              </div>
              <div className="p-2.5 rounded bg-[#FFFDF7] border border-[#EFE8D8]">
                <span className="text-[10px] uppercase font-bold text-[#8F702E]">Material &amp; Width</span>
                <p className="font-semibold text-[#080808] mt-0.5">
                  {[previewFabric.composition, previewFabric.width].filter(Boolean).join(' · ') || 'Standard'}
                </p>
              </div>
            </div>
            {previewFabric.description && (
              <p className="text-xs text-[#4A3E2D] leading-relaxed">{previewFabric.description}</p>
            )}
            <div className="flex items-center justify-between pt-2 border-t border-[#EFE8D8] text-xs">
              <span className="font-bold text-[#080808]">
                {previewFabric.priceConfigured && previewFabric.pricePerUnit !== null
                  ? `₹${Number(previewFabric.pricePerUnit).toLocaleString('en-IN')} ${UNIT_LABELS[previewFabric.pricingUnit]}`
                  : 'Price confirmed during quotation'}
              </span>
              <span className={`px-2.5 py-0.5 rounded border font-semibold ${AVAILABILITY_LABELS[previewFabric.availability].cls}`}>
                {AVAILABILITY_LABELS[previewFabric.availability].label}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
