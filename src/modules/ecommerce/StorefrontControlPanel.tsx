import React, { useState, useEffect } from 'react';
import { getAuthHeaders } from '../../services/api';
import {
  Upload,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  CheckCircle2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Sparkles,
} from 'lucide-react';

export interface StorefrontCategoryItem {
  id: string;
  title: string;
  sub: string;
  image: string;
  enabled: boolean;
}

export interface StorefrontConfigData {
  announcementText: string;
  hero: {
    eyebrow: string;
    titleLine1: string;
    titleAccent: string;
    imageUrl: string;
    primaryCtaLabel: string;
    secondaryCtaLabel: string;
  };
  categories: StorefrontCategoryItem[];
  bespokeBanner: {
    enabled: boolean;
    badge: string;
    heading: string;
    subheading: string;
    ctaLabel: string;
  };
  heritageSection: {
    enabled: boolean;
    eyebrow: string;
    heading: string;
    body: string;
  };
  trustItems: string[];
}

export const StorefrontControlPanel: React.FC = () => {
  const [config, setConfig] = useState<StorefrontConfigData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/public/storefront-config', { credentials: 'include' });
      const data = await res.json();
      if (data?.config) setConfig(data.config);
    } catch {
      setStatusMsg({ type: 'err', text: 'Could not load storefront configuration.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const uploadMediaFile = async (file: File, category: 'HERO_BANNER' | 'CATEGORY_BANNER', title: string): Promise<string | null> => {
    const fd = new FormData();
    fd.append('image', file);
    fd.append('category', category);
    fd.append('title', title);
    const res = await fetch('/api/media/upload', {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders(),
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) {
        throw new Error('Session expired or missing. Please click Sign Out in the sidebar and sign in again.');
      }
      throw new Error(data.error || 'Image upload failed');
    }
    return data?.media?.url || null;
  };

  const handleHeroImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !config) return;
    setUploadingTarget('hero');
    setStatusMsg(null);
    try {
      const url = await uploadMediaFile(file, 'HERO_BANNER', 'Website Hero Banner');
      if (url) {
        setConfig({ ...config, hero: { ...config.hero, imageUrl: url } });
        setStatusMsg({ type: 'ok', text: 'Hero image uploaded. Click "Save Website Settings" to publish.' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message || 'Hero upload failed' });
    } finally {
      setUploadingTarget(null);
      e.target.value = '';
    }
  };

  const handleCategoryImageUpload = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !config) return;
    setUploadingTarget(`cat-${idx}`);
    setStatusMsg(null);
    try {
      const cat = config.categories[idx];
      const url = await uploadMediaFile(file, 'CATEGORY_BANNER', `Category: ${cat.title || 'New'}`);
      if (url) {
        const next = [...config.categories];
        next[idx] = { ...next[idx], image: url };
        setConfig({ ...config, categories: next });
        setStatusMsg({ type: 'ok', text: `Updated image for "${cat.title}". Click Save to publish.` });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message || 'Category upload failed' });
    } finally {
      setUploadingTarget(null);
      e.target.value = '';
    }
  };

  const handleAddCategory = () => {
    if (!config) return;
    setConfig({
      ...config,
      categories: [
        ...config.categories,
        {
          id: `cat-${Date.now()}`,
          title: 'New Category',
          sub: 'Curated Collection',
          image: '/assets/fashion/categories/cat-kurthi.webp',
          enabled: true,
        },
      ],
    });
  };

  const moveCategory = (idx: number, dir: -1 | 1) => {
    if (!config) return;
    const target = idx + dir;
    if (target < 0 || target >= config.categories.length) return;
    const next = [...config.categories];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setConfig({ ...config, categories: next });
  };

  const handleSave = async () => {
    if (!config) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/storefront-config', {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ config }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('Session expired or missing. Please click Sign Out in the sidebar and sign in again.');
        }
        throw new Error(data.error || 'Failed to save storefront settings');
      }
      if (data.config) setConfig(data.config);
      setStatusMsg({ type: 'ok', text: 'Website Hero, Categories & Banners saved live!' });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message || 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !config) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-[8px] p-8 text-sm text-[#475569]">
        Loading Website &amp; Hero Control Panel...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div
          className={`p-3.5 rounded-lg border text-sm flex items-center gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Save Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">Website Hero, Categories &amp; Storefront CMS</h2>
          <p className="text-xs text-[#475569]">
            Changes saved here update the live public homepage, category strip, and banners across all devices.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Website Settings'}</span>
        </button>
      </div>

      {/* 1. HERO IMAGE & ANNOUNCEMENT BAR */}
      <div className="bg-white border border-[#E2E8F0] rounded-[8px] p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2">
          <ImageIcon className="w-4 h-4 text-[#1E293B]" />
          <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider">1. Hero Banner &amp; Announcement Bar</h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="aspect-[16/9] bg-[#3E111E] rounded-lg overflow-hidden border border-[#E2E8F0] relative">
              {config.hero.imageUrl ? (
                <img src={config.hero.imageUrl} alt="Hero preview" className="w-full h-full object-cover object-top" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white/60 text-xs">No Hero Image</div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-semibold rounded-lg cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingTarget === 'hero' ? 'Uploading...' : 'Upload New Hero Image'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleHeroImageUpload}
                  className="hidden"
                />
              </label>
              <input
                type="text"
                value={config.hero.imageUrl}
                onChange={(e) => setConfig({ ...config, hero: { ...config.hero, imageUrl: e.target.value } })}
                placeholder="Or paste /api/media/... URL"
                className="flex-1 min-w-[180px] px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
              />
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#475569] uppercase mb-1">Top Announcement Bar</label>
              <input
                type="text"
                value={config.announcementText}
                onChange={(e) => setConfig({ ...config, announcementText: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase mb-1">Hero Eyebrow</label>
              <input
                type="text"
                value={config.hero.eyebrow}
                onChange={(e) => setConfig({ ...config, hero: { ...config.hero, eyebrow: e.target.value } })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase mb-1">Title (White)</label>
              <input
                type="text"
                value={config.hero.titleLine1}
                onChange={(e) => setConfig({ ...config, hero: { ...config.hero, titleLine1: e.target.value } })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase mb-1">Title Accent (Gold)</label>
              <input
                type="text"
                value={config.hero.titleAccent}
                onChange={(e) => setConfig({ ...config, hero: { ...config.hero, titleAccent: e.target.value } })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase mb-1">Primary CTA Button</label>
              <input
                type="text"
                value={config.hero.primaryCtaLabel}
                onChange={(e) => setConfig({ ...config, hero: { ...config.hero, primaryCtaLabel: e.target.value } })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase mb-1">Secondary CTA Button</label>
              <input
                type="text"
                value={config.hero.secondaryCtaLabel}
                onChange={(e) => setConfig({ ...config, hero: { ...config.hero, secondaryCtaLabel: e.target.value } })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. CATEGORY MANAGER (ADD / EDIT / CHANGE / REORDER) */}
      <div className="bg-white border border-[#E2E8F0] rounded-[8px] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
          <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider">
            2. Storefront Categories ({config.categories.length})
          </h3>
          <button
            type="button"
            onClick={handleAddCategory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#1E293B] text-xs font-bold text-[#0F172A] rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Category</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {config.categories.map((cat, idx) => (
            <div key={cat.id || idx} className="border border-[#E2E8F0] bg-[#FAF8FB] rounded-lg p-3.5 flex gap-3.5 items-start">
              <div className="w-20 aspect-[3/4] bg-[#292625] rounded overflow-hidden shrink-0 border border-[#E2E8F0]">
                {cat.image && <img src={cat.image} alt={cat.title} className="w-full h-full object-cover object-top" />}
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={cat.title}
                    onChange={(e) => {
                      const next = [...config.categories];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setConfig({ ...config, categories: next });
                    }}
                    placeholder="Category Title"
                    className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#E2E8F0] rounded"
                  />
                  <input
                    type="text"
                    value={cat.sub}
                    onChange={(e) => {
                      const next = [...config.categories];
                      next[idx] = { ...next[idx], sub: e.target.value };
                      setConfig({ ...config, categories: next });
                    }}
                    placeholder="Subtitle"
                    className="px-2.5 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded"
                  />
                </div>
                <input
                  type="text"
                  value={cat.image}
                  onChange={(e) => {
                    const next = [...config.categories];
                    next[idx] = { ...next[idx], image: e.target.value };
                    setConfig({ ...config, categories: next });
                  }}
                  placeholder="Image URL"
                  className="w-full px-2.5 py-1 text-[11px] bg-white border border-[#E2E8F0] rounded"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1E293B] text-white text-[11px] font-medium rounded cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>{uploadingTarget === `cat-${idx}` ? 'Uploading...' : 'Change Image'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleCategoryImageUpload(idx, e)}
                      className="hidden"
                    />
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...config.categories];
                        next[idx] = { ...next[idx], enabled: !next[idx].enabled };
                        setConfig({ ...config, categories: next });
                      }}
                      title={cat.enabled ? 'Visible on site' : 'Hidden on site'}
                      className={`p-1 rounded border text-xs cursor-pointer ${
                        cat.enabled ? 'border-emerald-300 text-emerald-700 bg-emerald-50' : 'border-[#E2E8F0] text-[#475569] bg-white'
                      }`}
                    >
                      {cat.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button type="button" onClick={() => moveCategory(idx, -1)} className="p-1 rounded border border-[#E2E8F0] bg-white text-[#475569] cursor-pointer">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => moveCategory(idx, 1)} className="p-1 rounded border border-[#E2E8F0] bg-white text-[#475569] cursor-pointer">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = config.categories.filter((_, i) => i !== idx);
                        setConfig({ ...config, categories: next });
                      }}
                      className="p-1 rounded border border-red-200 bg-white text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. BESPOKE BANNER, HERITAGE STORY & TRUST STRIP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-[8px] p-6 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
            <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#1E293B]" />
              <span>3. Bespoke Banner Section</span>
            </h3>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={config.bespokeBanner.enabled}
                onChange={(e) =>
                  setConfig({ ...config, bespokeBanner: { ...config.bespokeBanner, enabled: e.target.checked } })
                }
              />
              <span>Show Section</span>
            </label>
          </div>
          <input
            type="text"
            value={config.bespokeBanner.badge}
            onChange={(e) => setConfig({ ...config, bespokeBanner: { ...config.bespokeBanner, badge: e.target.value } })}
            placeholder="Badge label"
            className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
          />
          <input
            type="text"
            value={config.bespokeBanner.heading}
            onChange={(e) => setConfig({ ...config, bespokeBanner: { ...config.bespokeBanner, heading: e.target.value } })}
            placeholder="Banner Heading"
            className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
          />
          <textarea
            rows={2}
            value={config.bespokeBanner.subheading}
            onChange={(e) => setConfig({ ...config, bespokeBanner: { ...config.bespokeBanner, subheading: e.target.value } })}
            placeholder="Banner Subheading"
            className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
          />
          <input
            type="text"
            value={config.bespokeBanner.ctaLabel}
            onChange={(e) => setConfig({ ...config, bespokeBanner: { ...config.bespokeBanner, ctaLabel: e.target.value } })}
            placeholder="CTA Button Label"
            className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
          />
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-[8px] p-6 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
            <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider">4. Heritage Story &amp; Trust Strip</h3>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={config.heritageSection.enabled}
                onChange={(e) =>
                  setConfig({ ...config, heritageSection: { ...config.heritageSection, enabled: e.target.checked } })
                }
              />
              <span>Show Heritage</span>
            </label>
          </div>
          <input
            type="text"
            value={config.heritageSection.heading}
            onChange={(e) => setConfig({ ...config, heritageSection: { ...config.heritageSection, heading: e.target.value } })}
            placeholder="Heritage Heading"
            className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
          />
          <textarea
            rows={2}
            value={config.heritageSection.body}
            onChange={(e) => setConfig({ ...config, heritageSection: { ...config.heritageSection, body: e.target.value } })}
            placeholder="Heritage Description"
            className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
          />
          <div>
            <label className="block text-xs font-semibold text-[#475569] uppercase mb-1">
              Trust Bar Highlights (comma-separated)
            </label>
            <input
              type="text"
              value={config.trustItems.join(', ')}
              onChange={(e) =>
                setConfig({
                  ...config,
                  trustItems: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                })
              }
              className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
