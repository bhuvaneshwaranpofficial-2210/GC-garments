import React, { useState, useEffect } from 'react';
import { TailoringCatalogueAdmin } from './TailoringCatalogueAdmin';
import { StorefrontControlPanel } from './StorefrontControlPanel';
import {
  Globe,
  Package,
  MessageSquare,
  Plus,
  RefreshCw,
  Archive,
  Edit3,
  Upload,
  Star,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Loader2,
  X,
} from 'lucide-react';

type PublicationStatus = 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'UNPUBLISHED' | 'ARCHIVED';
type ProductAvailability = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'MADE_TO_ORDER';
type ImageAngle = 'front' | 'back' | 'side' | 'detail';

interface ImageGalleryItem {
  url: string;
  angle: ImageAngle;
  isPrimary: boolean;
  size?: number;
  mimeType?: string;
}

interface VariantItem {
  sku: string;
  size: string;
  color: string;
  stock: number;
  availability: ProductAvailability;
  priceAdjustment: number;
}

interface CatalogueProduct {
  productId: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  mrp?: number;
  costPrice?: number;
  publicationStatus: PublicationStatus;
  isActive: boolean;
  availability: ProductAvailability;
  images: string[];
  imageGallery: ImageGalleryItem[];
  mainImage: string;
  variants: VariantItem[];
  description: string;
  fabricNote?: string;
}

const PUBLICATION_STATES: PublicationStatus[] = [
  'DRAFT',
  'PENDING_REVIEW',
  'PUBLISHED',
  'UNPUBLISHED',
  'ARCHIVED',
];

export const EcommerceManagementView: React.FC = () => {
  const [products, setProducts] = useState<CatalogueProduct[]>([]);
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'PRODUCTS' | 'TAILORING' | 'WEBSITE'>('PRODUCTS');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [aiStudioOpen, setAiStudioOpen] = useState(false);
  const [aiSourceFile, setAiSourceFile] = useState<File | null>(null);
  const [aiSourcePreview, setAiSourcePreview] = useState<string>('');
  const [aiMode, setAiMode] = useState<'BOTH' | 'FRONT' | 'BACK'>('BOTH');
  const [aiStyle, setAiStyle] = useState<'GHOST_3D' | 'HANGER_3D'>('GHOST_3D');
  const [aiCustomPrompt, setAiCustomPrompt] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiResults, setAiResults] = useState<ImageGalleryItem[]>([]);
  const [aiError, setAiError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'ALL' | 'NEEDS_REVIEW' | 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED'>('ALL');
  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewCategory, setReviewCategory] = useState('ALL');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('Kurthi');
  const [price, setPrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [availability, setAvailability] = useState<ProductAvailability>('MADE_TO_ORDER');
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>('DRAFT');
  const [uploadAngle, setUploadAngle] = useState<ImageAngle>('front');
  const [imageGallery, setImageGallery] = useState<ImageGalleryItem[]>([]);
  const [variants, setVariants] = useState<VariantItem[]>([
    { sku: '', size: 'Custom Fit', color: 'Burgundy', stock: 5, availability: 'MADE_TO_ORDER', priceAdjustment: 0 },
  ]);
  const [description, setDescription] = useState('');
  const [fabricNote, setFabricNote] = useState('');

  const fetchCatalogAndEnquiries = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [catRes, enqRes] = await Promise.all([
        fetch('/api/catalog?all=true', { credentials: 'include' }),
        fetch('/api/enquiries', { credentials: 'include' }),
      ]);
      if (catRes.ok) {
        const catData = await catRes.json();
        setProducts(Array.isArray(catData) ? catData : []);
      }
      if (enqRes.ok) {
        const data = await enqRes.json();
        setEnquiries(Array.isArray(data) ? data : []);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to sync storefront data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalogAndEnquiries();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSku('');
    setCategory('Kurthi');
    setPrice('');
    setMrp('');
    setCostPrice('');
    setAvailability('MADE_TO_ORDER');
    setPublicationStatus('DRAFT');
    setImageGallery([]);
    setVariants([
      { sku: '', size: 'Custom Fit', color: 'Burgundy', stock: 5, availability: 'MADE_TO_ORDER', priceAdjustment: 0 },
    ]);
    setDescription('');
    setFabricNote('');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('angle', uploadAngle);
      Array.from(files).forEach((f) => formData.append('images', f));

      const res = await fetch('/api/catalog/upload', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Image upload failed');
      }
      const data = await res.json();
      const uploaded: ImageGalleryItem[] = data.files || [];
      setImageGallery((prev) => {
        const hasPrimary = prev.some((g) => g.isPrimary);
        return [
          ...prev,
          ...uploaded.map((u, idx) => ({
            ...u,
            isPrimary: !hasPrimary && idx === 0,
          })),
        ];
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Image upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAiSourcePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setAiSourceFile(f);
    setAiError(null);
    setAiResults([]);
    const reader = new FileReader();
    reader.onload = () => setAiSourcePreview(String(reader.result || ''));
    reader.readAsDataURL(f);
    e.target.value = '';
  };

  const handleGenerateAi3DImages = async () => {
    if (!aiSourceFile) {
      setAiError('Please choose a dress photo first.');
      return;
    }
    setAiGenerating(true);
    setAiError(null);
    try {
      const formData = new FormData();
      formData.append('image', aiSourceFile);
      formData.append('mode', aiMode);
      formData.append('style', aiStyle);
      formData.append('garmentType', category || name || 'Dress');
      if (aiCustomPrompt.trim()) formData.append('customPrompt', aiCustomPrompt.trim());

      const res = await fetch('/api/catalog/ai-edit-image', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'AI 3D studio generation failed');
      }
      const generated: ImageGalleryItem[] = data.files || [];
      setAiResults(generated);
      setImageGallery((prev) => {
        const hasPrimary = prev.some((g) => g.isPrimary);
        return [
          ...prev,
          ...generated.map((u, idx) => ({
            ...u,
            isPrimary: !hasPrimary && idx === 0,
          })),
        ];
      });
    } catch (err: any) {
      setAiError(err?.message || 'AI 3D generation failed.');
    } finally {
      setAiGenerating(false);
    }
  };

  const setPrimaryImage = (idx: number) => {
    setImageGallery((prev) => prev.map((g, i) => ({ ...g, isPrimary: i === idx })));
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= imageGallery.length) return;
    setImageGallery((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const removeImage = (idx: number) => {
    setImageGallery((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length > 0 && !next.some((g) => g.isPrimary)) {
        next[0].isPrimary = true;
      }
      return next;
    });
  };

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim() || price === '') {
      setErrorMsg('Product name and price are required.');
      return;
    }

    const baseSku = (sku.trim() || `SKU-${Date.now()}`).toUpperCase();
    const cleanedVariants = variants.map((v, i) => ({
      ...v,
      sku: (v.sku.trim() || `${baseSku}-V${i + 1}`).toUpperCase(),
    }));

    const primary = imageGallery.find((g) => g.isPrimary)?.url || imageGallery[0]?.url || '';
    const payload = {
      ...(editingId ? { productId: editingId } : {}),
      name: name.trim(),
      sku: baseSku,
      category: category.trim() || 'Blouses',
      price: Number(price),
      mrp: mrp !== '' ? Number(mrp) : undefined,
      costPrice: costPrice !== '' ? Number(costPrice) : 0,
      availability,
      publicationStatus,
      isActive: publicationStatus !== 'ARCHIVED',
      images: imageGallery.map((g) => g.url),
      imageGallery,
      mainImage: primary,
      variants: cleanedVariants,
      description: description.trim(),
      fabricNote: fabricNote.trim(),
    };

    try {
      const url = editingId ? `/api/catalog/${encodeURIComponent(editingId)}` : '/api/catalog';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to save product');
      }
      resetForm();
      await fetchCatalogAndEnquiries();
    } catch (err: any) {
      setErrorMsg(err.message || 'Product save failed');
    }
  };

  const handleEdit = (p: CatalogueProduct) => {
    setEditingId(p.productId);
    setName(p.name);
    setSku(p.sku);
    setCategory(p.category);
    setPrice(String(p.price));
    setMrp(p.mrp !== undefined ? String(p.mrp) : '');
    setCostPrice(String(p.costPrice ?? ''));
    setAvailability(p.availability);
    setPublicationStatus(p.publicationStatus);
    if (Array.isArray(p.imageGallery) && p.imageGallery.length > 0) {
      setImageGallery(p.imageGallery);
    } else {
      setImageGallery(
        (p.images || []).map((url, idx) => ({
          url,
          angle: 'front' as ImageAngle,
          isPrimary: url === p.mainImage || idx === 0,
        }))
      );
    }
    setVariants(
      Array.isArray(p.variants) && p.variants.length > 0
        ? p.variants
        : [{ sku: `${p.sku}-V1`, size: 'Custom Fit', color: 'Standard', stock: 5, availability: p.availability, priceAdjustment: 0 }]
    );
    setDescription(p.description || '');
    setFabricNote(p.fabricNote || '');
  };

  const updatePublication = async (productId: string, nextStatus: PublicationStatus) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/catalog/${encodeURIComponent(productId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          publicationStatus: nextStatus,
          isActive: nextStatus !== 'ARCHIVED',
        }),
      });
      if (!res.ok) throw new Error('Failed to update publication status');
      await fetchCatalogAndEnquiries();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleArchive = async (productId: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/catalog/${encodeURIComponent(productId)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to archive product');
      await fetchCatalogAndEnquiries();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
      <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#111111] leading-tight">E-Commerce Product Management</h1>
            <p className="text-sm text-[#4A3E2D]">
              Upload product galleries, configure structured variants, and publish directly to the storefront.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchCatalogAndEnquiries}
          className="h-10 inline-flex items-center gap-2 px-4 bg-white border border-[#EFE8D8] text-sm font-semibold text-[#111111] hover:bg-[#FFFDF7] rounded-[8px] cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Sync Storefront</span>
        </button>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-[#EFE8D8] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('PRODUCTS')}
          className={`h-9 px-4 text-xs font-semibold uppercase tracking-wider rounded-[8px] cursor-pointer transition-colors ${
            activeTab === 'PRODUCTS'
              ? 'bg-[#D6B66B] text-[#080808]'
              : 'bg-white border border-[#EFE8D8] text-[#111111] hover:bg-[#FFFDF7]'
          }`}
        >
          Product Catalogue &amp; Enquiries
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('TAILORING')}
          className={`h-9 px-4 text-xs font-semibold uppercase tracking-wider rounded-[8px] cursor-pointer transition-colors ${
            activeTab === 'TAILORING'
              ? 'bg-[#D6B66B] text-[#080808]'
              : 'bg-white border border-[#EFE8D8] text-[#111111] hover:bg-[#FFFDF7]'
          }`}
        >
          Custom Tailoring (Fabric &amp; Design Catalogue)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('WEBSITE')}
          className={`h-9 px-4 text-xs font-semibold uppercase tracking-wider rounded-[8px] cursor-pointer transition-colors ${
            activeTab === 'WEBSITE'
              ? 'bg-[#D6B66B] text-[#080808]'
              : 'bg-white border border-[#EFE8D8] text-[#111111] hover:bg-[#FFFDF7]'
          }`}
        >
          Website Hero, Categories &amp; Banners
        </button>
      </div>

      {activeTab === 'TAILORING' ? (
        <TailoringCatalogueAdmin />
      ) : activeTab === 'WEBSITE' ? (
        <StorefrontControlPanel />
      ) : (
        <>

      {errorMsg && (
        <div className="p-3 bg-[#FFFDF7] border border-[#1A1710] text-sm text-[#1A1710] rounded-lg">
          {errorMsg}
        </div>
      )}

      {/* Create / Edit Catalogue Item */}
      <form onSubmit={handleSubmitProduct} className="bg-[#FFFFFF] border border-[#EFE8D8] rounded-[8px] p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2">
          <h2 className="text-base font-bold text-[#111111]">
            {editingId ? `Edit Product (${editingId})` : 'Create Storefront Product'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs text-[#1A1710] underline cursor-pointer">
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#4A3E2D] uppercase mb-1">Product Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Silk Designer Blouse" className="w-full px-3 py-2" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A3E2D] uppercase mb-1">Unique SKU</label>
            <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="GCG-BLS-001" className="w-full px-3 py-2 uppercase" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A3E2D] uppercase mb-1">Category</label>
            <input type="text" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Blouses" className="w-full px-3 py-2" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A3E2D] uppercase mb-1">Selling Price (₹)</label>
            <input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="2500" className="w-full px-3 py-2" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A3E2D] uppercase mb-1">MRP (₹)</label>
            <input type="number" min={0} value={mrp} onChange={(e) => setMrp(e.target.value)} placeholder="3200" className="w-full px-3 py-2" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A3E2D] uppercase mb-1">Internal Cost (₹)</label>
            <input type="number" min={0} value={costPrice} onChange={(e) => setCostPrice(e.target.value)} placeholder="1400" className="w-full px-3 py-2" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A3E2D] uppercase mb-1">Availability</label>
            <select value={availability} onChange={(e) => setAvailability(e.target.value as ProductAvailability)} className="w-full px-3 py-2">
              <option value="MADE_TO_ORDER">MADE_TO_ORDER</option>
              <option value="IN_STOCK">IN_STOCK</option>
              <option value="LOW_STOCK">LOW_STOCK</option>
              <option value="OUT_OF_STOCK">OUT_OF_STOCK</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A3E2D] uppercase mb-1">Publication State</label>
            <select value={publicationStatus} onChange={(e) => setPublicationStatus(e.target.value as PublicationStatus)} className="w-full px-3 py-2">
              {PUBLICATION_STATES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Multipart Image Uploader */}
        <div className="p-4 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#111111] uppercase">Product Image Gallery (JPEG / PNG / WebP, max 5MB)</div>
              <div className="text-[11px] text-[#4A3E2D]">Upload front, back, side, or detail views. Select primary image with ★.</div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={uploadAngle}
                onChange={(e) => setUploadAngle(e.target.value as ImageAngle)}
                className="px-2.5 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded"
              >
                <option value="front">Front View</option>
                <option value="back">Back View</option>
                <option value="side">Side View</option>
                <option value="detail">Detail View</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setAiStudioOpen((v) => !v);
                  setAiError(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#080808] hover:bg-[#1f1c16] text-[#D6B66B] border border-[#D6B66B] text-xs font-extrabold rounded-lg cursor-pointer shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI 3D Studio (Remove Person)</span>
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1A1710] hover:bg-[#111111] text-white text-xs font-medium rounded-lg cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'Uploading...' : 'Upload Images'}</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {aiStudioOpen && (
            <div className="p-4 rounded-xl bg-gradient-to-br from-[#0B0908] to-[#1A150E] text-white border border-[#D6B66B]/50 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#D6B66B] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Gemini AI 3D Catalogue Image Studio
                  </p>
                  <p className="text-xs text-white/75 mt-0.5">
                    Upload a dress photo with a person wearing it — Gemini removes the person &amp; background and generates crisp 3D Front &amp; Back studio shots saved directly to Backblaze B2.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAiStudioOpen(false)}
                  className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {aiError && (
                <div className="p-2.5 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs font-bold">
                  {aiError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-4 space-y-2">
                  <label className="block w-full aspect-[4/5] rounded-xl border-2 border-dashed border-[#D6B66B]/60 bg-white/5 hover:bg-white/10 cursor-pointer overflow-hidden relative flex items-center justify-center text-center p-3">
                    {aiSourcePreview ? (
                      <img src={aiSourcePreview} alt="Source dress" className="w-full h-full object-cover rounded-lg" />
                    ) : (
                      <div className="space-y-1.5">
                        <Upload className="w-6 h-6 mx-auto text-[#D6B66B]" />
                        <p className="text-xs font-bold text-white">Choose Dress Photo</p>
                        <p className="text-[10px] text-white/60">Person wearing dress / raw photo</p>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAiSourcePick}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="md:col-span-8 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#D6B66B] mb-1">
                        3D Views to Generate
                      </label>
                      <select
                        value={aiMode}
                        onChange={(e) => setAiMode(e.target.value as any)}
                        className="w-full h-10 px-3 rounded-lg bg-white/10 border border-[#D6B66B]/40 text-white text-xs font-bold"
                      >
                        <option value="BOTH" className="text-black">Front + Back (3D Pair)</option>
                        <option value="FRONT" className="text-black">Front View Only (3D)</option>
                        <option value="BACK" className="text-black">Back View Only (3D)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#D6B66B] mb-1">
                        3D Presentation Style
                      </label>
                      <select
                        value={aiStyle}
                        onChange={(e) => setAiStyle(e.target.value as any)}
                        className="w-full h-10 px-3 rounded-lg bg-white/10 border border-[#D6B66B]/40 text-white text-xs font-bold"
                      >
                        <option value="GHOST_3D" className="text-black">3D Invisible Ghost Mannequin</option>
                        <option value="HANGER_3D" className="text-black">3D Wooden &amp; Gold Boutique Hanger</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#D6B66B] mb-1">
                      Optional Back / Fabric Detail Prompt
                    </label>
                    <input
                      type="text"
                      value={aiCustomPrompt}
                      onChange={(e) => setAiCustomPrompt(e.target.value)}
                      placeholder="e.g. deep round back neck with gold dori tassels, keep zari border sharp..."
                      className="w-full h-10 px-3 rounded-lg bg-white/10 border border-[#D6B66B]/40 text-white placeholder:text-white/45 text-xs font-semibold"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={aiGenerating || !aiSourceFile}
                    onClick={() => void handleGenerateAi3DImages()}
                    className="h-11 px-5 rounded-lg bg-[#D6B66B] hover:bg-[#E5C880] text-[#080808] text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {aiGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>
                      {aiGenerating
                        ? 'Generating 3D Studio Views with Gemini...'
                        : 'Generate 3D Catalogue Images & Add to Gallery'}
                    </span>
                  </button>

                  {aiResults.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <p className="text-[11px] font-extrabold text-emerald-300">
                        ✓ Generated {aiResults.length} 3D studio image(s) &amp; added to Product Gallery below!
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        {aiResults.map((img, i) => (
                          <div key={`${img.url}-${i}`} className="bg-white/10 rounded-lg p-2 border border-[#D6B66B]/40">
                            <img src={img.url} alt={img.angle} className="w-full aspect-[4/5] object-cover rounded" />
                            <p className="text-[10px] font-extrabold uppercase text-center text-[#D6B66B] mt-1">
                              3D {img.angle} View
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {imageGallery.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {imageGallery.map((img, idx) => (
                <div key={`${img.url}-${idx}`} className="bg-white border border-[#EFE8D8] rounded p-2 space-y-1.5">
                  <div className="aspect-[4/5] bg-[#FFFDF7] overflow-hidden rounded">
                    <img src={img.url} alt={img.angle} className="w-full h-full object-cover" />
                  </div>
                  <div className="text-[10px] uppercase font-bold text-[#4A3E2D] text-center">{img.angle}</div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => setPrimaryImage(idx)}
                      title="Set as Primary Image"
                      className={`p-1 rounded text-xs cursor-pointer ${img.isPrimary ? 'text-[#4A3E2D]' : 'text-[#4A3E2D]'}`}
                    >
                      <Star className={`w-3.5 h-3.5 ${img.isPrimary ? 'fill-[#4A3E2D]' : ''}`} />
                    </button>
                    <button type="button" onClick={() => moveImage(idx, -1)} className="p-1 text-[#4A3E2D] cursor-pointer">
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button type="button" onClick={() => moveImage(idx, 1)} className="p-1 text-[#4A3E2D] cursor-pointer">
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <button type="button" onClick={() => removeImage(idx)} className="p-1 text-[#1A1710] cursor-pointer">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Structured Variants */}
        <div className="p-4 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-[#111111] uppercase">Structured Variants (SKU, Size, Colour, Stock, Price Adj.)</div>
            <button
              type="button"
              onClick={() =>
                setVariants((prev) => [
                  ...prev,
                  { sku: '', size: 'M', color: 'Ivory', stock: 5, availability: 'IN_STOCK', priceAdjustment: 0 },
                ])
              }
              className="text-xs font-semibold text-[#1A1710] hover:underline cursor-pointer"
            >
              + Add Variant
            </button>
          </div>
          <div className="space-y-2">
            {variants.map((v, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Variant SKU"
                  value={v.sku}
                  onChange={(e) =>
                    setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, sku: e.target.value } : x)))
                  }
                  className="px-2 py-1.5 text-xs uppercase"
                />
                <input
                  type="text"
                  placeholder="Size"
                  value={v.size}
                  onChange={(e) =>
                    setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, size: e.target.value } : x)))
                  }
                  className="px-2 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Colour"
                  value={v.color}
                  onChange={(e) =>
                    setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, color: e.target.value } : x)))
                  }
                  className="px-2 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Stock"
                  value={v.stock}
                  onChange={(e) =>
                    setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, stock: Number(e.target.value) || 0 } : x)))
                  }
                  className="px-2 py-1.5 text-xs"
                />
                <input
                  type="number"
                  placeholder="Price Adj ₹"
                  value={v.priceAdjustment}
                  onChange={(e) =>
                    setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, priceAdjustment: Number(e.target.value) || 0 } : x)))
                  }
                  className="px-2 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-xs text-[#1A1710] hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#4A3E2D] uppercase mb-1">Fabric &amp; Specifications</label>
            <input type="text" value={fabricNote} onChange={(e) => setFabricNote(e.target.value)} placeholder="Pure Kanjeevaram Silk with cotton lining" className="w-full px-3 py-2" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A3E2D] uppercase mb-1">Description</label>
            <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Hand-finished silk blouse tailored to your measurements." className="w-full px-3 py-2" />
          </div>
          <button
            type="submit"
            className="h-10 px-5 bg-[#1A1710] hover:bg-[#111111] text-[#FFFFFF] text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{editingId ? 'Save Changes' : 'Save Product'}</span>
          </button>
        </div>
      </form>

      {/* Catalogue Table */}
      <div className="bg-[#FFFFFF] border border-[#EFE8D8] rounded-[8px] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EFE8D8] flex items-center gap-2">
          <Package className="w-4 h-4 text-[#1A1710]" />
          <h2 className="text-lg text-[#111111]">MySQL Product Catalogue ({products.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FFFDF7] text-xs uppercase text-[#4A3E2D] border-b border-[#EFE8D8]">
              <tr>
                <th className="py-3 px-4">Image</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Product Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Price / Cost</th>
                <th className="py-3 px-4">Readiness</th>
                <th className="py-3 px-4">Publication</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8D8]">
              {(() => {
                const evaluateReadiness = (p: CatalogueProduct) => {
                  const issues: string[] = [];
                  if (!p.name?.trim()) issues.push('Missing Name');
                  if (!p.price || Number(p.price) <= 0) issues.push('Missing Price');
                  if (!p.mainImage && (!p.images || p.images.length === 0)) issues.push('Missing Image');
                  if (!p.variants || p.variants.length === 0) issues.push('No Variants');
                  return { ready: !issues.includes('Missing Name') && !issues.includes('Missing Price') && !issues.includes('Missing Image'), issues };
                };

                const totalCount = products.length;
                const publishedCount = products.filter((p) => p.publicationStatus === 'PUBLISHED').length;
                const draftCount = products.filter((p) => p.publicationStatus === 'DRAFT').length;
                const pendingReviewCount = products.filter((p) => p.publicationStatus === 'PENDING_REVIEW').length;
                const needsReviewCount = products.filter((p) => evaluateReadiness(p).issues.length > 0).length;

                const filteredProducts = products.filter((p) => {
                  const { issues } = evaluateReadiness(p);
                  const matchesTab =
                    reviewFilter === 'ALL' ||
                    (reviewFilter === 'NEEDS_REVIEW' && issues.length > 0) ||
                    p.publicationStatus === reviewFilter;
                  const matchesCat = reviewCategory === 'ALL' || p.category === reviewCategory;
                  const q = reviewSearch.toLowerCase().trim();
                  const matchesSearch =
                    !q ||
                    p.name.toLowerCase().includes(q) ||
                    p.sku.toLowerCase().includes(q) ||
                    p.category.toLowerCase().includes(q);
                  return matchesTab && matchesCat && matchesSearch;
                });

                const categoryOptions = ['ALL', ...Array.from(new Set(products.map((p) => p.category)))];

                return (
                  <>
                    <tr>
                      <td colSpan={8} className="p-4 bg-[#FFFDF7]/40 border-b border-[#EFE8D8]">
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-3">
                          {[
                            { id: 'ALL', label: 'Total Products', val: totalCount },
                            { id: 'PUBLISHED', label: 'Published', val: publishedCount },
                            { id: 'DRAFT', label: 'Draft', val: draftCount },
                            { id: 'PENDING_REVIEW', label: 'Pending Review', val: pendingReviewCount },
                            { id: 'NEEDS_REVIEW', label: 'Needs Review', val: needsReviewCount },
                          ].map((kpi) => (
                            <button
                              key={kpi.id}
                              type="button"
                              onClick={() => setReviewFilter(kpi.id as any)}
                              className={`p-2.5 rounded-[8px] border text-left transition-colors cursor-pointer ${
                                reviewFilter === kpi.id
                                  ? 'bg-[#1A1710] text-white border-[#1A1710]'
                                  : 'bg-white text-[#111111] border-[#EFE8D8] hover:bg-[#F0E8F2]'
                              }`}
                            >
                              <div className="text-[11px] uppercase font-bold opacity-80">{kpi.label}</div>
                              <div className="text-lg font-extrabold">{kpi.val}</div>
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={reviewSearch}
                            onChange={(e) => setReviewSearch(e.target.value)}
                            placeholder="Search by name, SKU, category..."
                            className="px-3 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded-lg w-60"
                          />
                          <select
                            value={reviewCategory}
                            onChange={(e) => setReviewCategory(e.target.value)}
                            className="px-3 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded-lg"
                          >
                            {categoryOptions.map((c) => (
                              <option key={c} value={c}>{c === 'ALL' ? 'All Categories' : c}</option>
                            ))}
                          </select>
                          {(reviewFilter !== 'ALL' || reviewCategory !== 'ALL' || reviewSearch) && (
                            <button
                              type="button"
                              onClick={() => {
                                setReviewFilter('ALL');
                                setReviewCategory('ALL');
                                setReviewSearch('');
                              }}
                              className="text-xs font-semibold text-[#1A1710] underline cursor-pointer"
                            >
                              Clear Filters
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-sm text-[#4A3E2D]">
                          No products match the selected review filter.
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map((p) => {
                        const { ready, issues } = evaluateReadiness(p);
                        const thumb = p.mainImage || (p.images && p.images[0]) || '';
                        return (
                          <tr key={p.productId} className="hover:bg-[#FFFDF7]/60">
                            <td className="py-2.5 px-4">
                              {thumb ? (
                                <img src={thumb} alt={p.name} className="w-10 h-12 object-cover rounded border border-[#EFE8D8]" />
                              ) : (
                                <div className="w-10 h-12 bg-[#FFFDF7] border border-[#EFE8D8] rounded flex items-center justify-center text-[10px] text-[#D94B4B]">No Img</div>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-[#4A3E2D]">{p.sku}</td>
                            <td className="py-3 px-4 font-medium text-[#111111]">{p.name}</td>
                            <td className="py-3 px-4 text-[#4A3E2D]">{p.category}</td>
                            <td className="py-3 px-4 font-medium text-[#111111]">
                              ₹{Number(p.price).toFixed(2)}
                              <span className="block text-[11px] text-[#4A3E2D]">Cost: ₹{Number(p.costPrice || 0).toFixed(2)}</span>
                            </td>
                            <td className="py-3 px-4">
                              {issues.length === 0 ? (
                                <span className="px-2 py-0.5 rounded bg-[#E8F7EF] text-[#16A36A] text-[11px] font-semibold">Ready</span>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {issues.map((iss) => (
                                    <span
                                      key={iss}
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                        iss === 'No Variants'
                                          ? 'bg-[#FFF5DD] text-[#E5A329]'
                                          : 'bg-[#FDECEC] text-[#D94B4B]'
                                      }`}
                                    >
                                      {iss}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {!ready && (
                                <span className="block text-[10px] text-[#4A3E2D] mt-0.5">Cannot publish yet</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <select
                                value={p.publicationStatus}
                                onChange={(e) => updatePublication(p.productId, e.target.value as PublicationStatus)}
                                className="px-2 py-1 text-xs border border-[#EFE8D8] rounded bg-[#FFFFFF]"
                              >
                                {PUBLICATION_STATES.map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 px-4 text-right space-x-2">
                              <button type="button" onClick={() => handleEdit(p)} className="text-xs text-[#1A1710] hover:underline inline-flex items-center gap-1 cursor-pointer">
                                <Edit3 className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button type="button" onClick={() => handleArchive(p.productId)} className="text-xs text-[#4A3E2D] hover:text-[#1A1710] inline-flex items-center gap-1 cursor-pointer">
                                <Archive className="w-3.5 h-3.5" /> Archive
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </>
                );
              })()}
            </tbody>
          </table>
        </div>
      </div>

      {/* Storefront Enquiries */}
      <div className="bg-[#FFFFFF] border border-[#EFE8D8] rounded-[8px] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EFE8D8] flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#1A1710]" />
          <h2 className="text-lg text-[#111111]">Online Enquiries &amp; Bulk Requests ({enquiries.length})</h2>
        </div>
        <div className="p-6">
          {enquiries.length === 0 ? (
            <p className="text-sm text-[#4A3E2D]">No pending online enquiries.</p>
          ) : (
            <div className="space-y-3">
              {enquiries.map((enq: any, idx: number) => (
                <div key={enq._id || idx} className="p-4 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg flex flex-wrap justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#111111]">{enq.name || enq.organization || 'Customer'}</div>
                    <div className="text-xs text-[#4A3E2D]">{enq.phone || enq.email} — {enq.message || enq.requirements}</div>
                  </div>
                  <span className="px-2.5 py-1 text-xs font-medium bg-[#FFFFFF] border border-[#EFE8D8] rounded text-[#1A1710]">
                    {enq.status || 'NEW'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bespoke Tailoring Catalogue is managed under Commerce Workspace -> Design & Tailoring Studio */}
        </>
      )}
    </div>
  );
};
