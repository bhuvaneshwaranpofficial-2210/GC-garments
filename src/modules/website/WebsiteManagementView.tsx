import React, { useState, useEffect } from 'react';
import { getAuthHeaders } from '../../services/api';
import { ConfirmationDialog } from '../../components/ui/Overlays';
import {
  LayoutDashboard,
  Home,
  Image as ImageIcon,
  FolderTree,
  Layers,
  Megaphone,
  FileText,
  Bell,
  Navigation,
  FolderOpen,
  Search as SearchIcon,
  Settings,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Monitor,
  Tablet,
  Smartphone,
  Upload,
  Copy,
  Archive,
  RotateCcw,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { MediaPickerModal, MediaLibraryAsset } from './MediaPickerModal';

type WebsiteSectionTab =
  | 'OVERVIEW'
  | 'HOMEPAGE'
  | 'HERO'
  | 'CATEGORIES'
  | 'COLLECTIONS'
  | 'PROMOTIONS'
  | 'EDITORIALS'
  | 'ANNOUNCEMENTS'
  | 'NAVIGATION'
  | 'MEDIA_LIBRARY'
  | 'SEO'
  | 'SETTINGS';

const TABS: Array<{ id: WebsiteSectionTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'OVERVIEW', label: 'Website Overview', icon: LayoutDashboard },
  { id: 'HOMEPAGE', label: 'Homepage Editor', icon: Home },
  { id: 'HERO', label: 'Hero Banner Manager', icon: ImageIcon },
  { id: 'CATEGORIES', label: 'Category Manager', icon: FolderTree },
  { id: 'COLLECTIONS', label: 'Collection Manager', icon: Layers },
  { id: 'PROMOTIONS', label: 'Promotional Banners', icon: Megaphone },
  { id: 'EDITORIALS', label: 'Editorial Manager', icon: FileText },
  { id: 'ANNOUNCEMENTS', label: 'Announcements', icon: Bell },
  { id: 'NAVIGATION', label: 'Navigation Manager', icon: Navigation },
  { id: 'MEDIA_LIBRARY', label: 'Media Library', icon: FolderOpen },
  { id: 'SEO', label: 'SEO Manager', icon: SearchIcon },
  { id: 'SETTINGS', label: 'Website Settings', icon: Settings },
];

export const WebsiteManagementView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WebsiteSectionTab>('OVERVIEW');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Overview & Activity
  const [overviewStats, setOverviewStats] = useState<any>({});
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [recentSections, setRecentSections] = useState<any[]>([]);

  // CMS Content State
  const [heroSlides, setHeroSlides] = useState<any[]>([]);
  const [heroPreviewMode, setHeroPreviewMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [sections, setSections] = useState<any[]>([]);
  const [promotions, setPromotions] = useState<any[]>([]);
  const [editorials, setEditorials] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [navigation, setNavigation] = useState<any[]>([]);
  const [seoPages, setSeoPages] = useState<Record<string, any>>({});
  const [settings, setSettings] = useState<Record<string, any>>({
    siteName: 'Giriraj City Garments',
    tagline: 'YOUR STYLE. YOUR FIT. YOUR COMFORT. OUR SATISFACTION.',
    supportPhone: '',
    supportEmail: '',
    address: '',
  });

  // Categories, Collections, Products, Media Library
  const [categories, setCategories] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaLibraryAsset[]>([]);
  const [mediaSearch, setMediaSearch] = useState('');
  const [mediaCategoryFilter, setMediaCategoryFilter] = useState('ALL');
  const [mediaViewMode, setMediaViewMode] = useState<'grid' | 'list'>('grid');
  const [deletingMediaId, setDeletingMediaId] = useState<string | null>(null);
  const [confirmMediaTarget, setConfirmMediaTarget] = useState<{ fileId: string; label?: string } | null>(null);

  // New Category / Collection quick forms
  const [newCatName, setNewCatName] = useState('');
  const [newCatSub, setNewCatSub] = useState('');
  const [newColName, setNewColName] = useState('');
  const [newColDesc, setNewColDesc] = useState('');

  // Media Picker Modal
  const [pickerState, setPickerState] = useState<{
    isOpen: boolean;
    category: string;
    title: string;
    onPick: (asset: MediaLibraryAsset) => void;
  }>({
    isOpen: false,
    category: 'ALL',
    title: 'Select Image',
    onPick: () => {},
  });

  const openPicker = (category: string, title: string, onPick: (asset: MediaLibraryAsset) => void) => {
    setPickerState({ isOpen: true, category, title, onPick });
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const authHeaders = getAuthHeaders();
      const [ovRes, scRes, catRes, colRes, medRes, prodRes] = await Promise.all([
        fetch('/api/admin/cms/overview', { credentials: 'include', headers: authHeaders }),
        fetch('/api/admin/site-content', { credentials: 'include', headers: authHeaders }),
        fetch('/api/admin/categories', { credentials: 'include', headers: authHeaders }),
        fetch('/api/admin/collections', { credentials: 'include', headers: authHeaders }),
        fetch('/api/admin/media', { credentials: 'include', headers: authHeaders }),
        fetch('/api/catalog?all=true', { credentials: 'include', headers: authHeaders }),
      ]);
      if (ovRes.ok) {
        const ov = await ovRes.json();
        setOverviewStats(ov.stats || {});
        setRecentActivity(ov.recentActivity || []);
        setRecentSections(ov.recentSections || []);
      }
      if (scRes.ok) {
        const sc = await scRes.json();
        setHeroSlides(sc.heroSlides || []);
        setSections(sc.sections || []);
        setPromotions(sc.promotions || []);
        setEditorials(sc.editorials || []);
        setAnnouncements(sc.announcements || []);
        setNavigation(sc.navigation || []);
        setSeoPages(sc.seoPages || {});
        if (sc.settings) setSettings(sc.settings);
      }
      if (catRes.ok) {
        const cData = await catRes.json();
        setCategories(cData.categories || []);
      }
      if (colRes.ok) {
        const colData = await colRes.json();
        setCollections(colData.collections || []);
      }
      if (medRes.ok) {
        const mData = await medRes.json();
        setMediaAssets(mData.media || []);
      }
      if (prodRes.ok) {
        const pData = await prodRes.json();
        setAllProducts(Array.isArray(pData) ? pData : pData.products || []);
      }
    } catch {
      setToast({ type: 'err', text: 'Failed to load Website Management studio data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const saveContentKey = async (
    key: string,
    section: string,
    title: string,
    itemsOrObj: any,
    action: 'SAVE_DRAFT' | 'PUBLISH' = 'PUBLISH'
  ) => {
    setSaving(true);
    setToast(null);
    try {
      const payload = Array.isArray(itemsOrObj) ? { items: itemsOrObj } : itemsOrObj;
      const res = await fetch(`/api/admin/site-content/${encodeURIComponent(key)}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({
          section,
          title,
          dataJson: payload,
          isPublished: action === 'PUBLISH',
          action,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save changes');
      setToast({
        type: 'ok',
        text: action === 'PUBLISH' ? `${title} published live to website!` : `${title} saved as draft.`,
      });
      await loadAll();
    } catch (err: any) {
      setToast({ type: 'err', text: err.message || 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const handleDirectMediaUpload = async (file?: File, cat = 'HERO_BANNER') => {
    if (!file) return;
    setToast(null);
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('category', cat);
      fd.append('title', file.name.replace(/\.[^.]+$/, ''));
      const res = await fetch('/api/admin/media/upload', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setToast({
        type: 'ok',
        text: data.deduplicated
          ? `Duplicate binary detected — reused existing asset ${data.media.fileId}.`
          : `Uploaded ${data.media.fileId} to Central Media Library.`,
      });
      await loadAll();
    } catch (err: any) {
      setToast({ type: 'err', text: err.message || 'Upload failed' });
    }
  };

  const handleDeleteMedia = (fileId: string, label?: string) => {
    setConfirmMediaTarget({ fileId, label });
  };

  const executeDeleteMedia = async () => {
    if (!confirmMediaTarget) return;
    const { fileId, label } = confirmMediaTarget;
    setToast(null);
    setDeletingMediaId(fileId);
    try {
      const res = await fetch(`/api/admin/media/${encodeURIComponent(fileId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const refDetail =
          Array.isArray(data.references) && data.references.length > 0
            ? ` (Referenced by: ${data.references.join(', ')})`
            : '';
        throw new Error(`${data.error || 'Cannot delete media asset'}${refDetail}`);
      }
      setConfirmMediaTarget(null);
      setToast({ type: 'ok', text: `Deleted ${label || fileId}.` });
      await loadAll();
    } catch (err: any) {
      setConfirmMediaTarget(null);
      setToast({ type: 'err', text: err.message });
    } finally {
      setDeletingMediaId(null);
    }
  };

  const filteredMedia = mediaAssets.filter((m) => {
    if (mediaCategoryFilter !== 'ALL' && String(m.category).toUpperCase() !== mediaCategoryFilter) return false;
    if (mediaSearch.trim()) {
      const q = mediaSearch.toLowerCase();
      return [m.fileId, m.title, m.altText, m.originalFilename].some((v) => String(v || '').toLowerCase().includes(q));
    }
    return true;
  });

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return arr;
    const copy = [...arr];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    return copy;
  };

  const previewSlide = heroSlides[0];

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
      {/* Header */}
      <div className="bg-white text-[#2B211E] rounded-[10px] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4 border border-[#D7D1C9]">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-[#706862] font-bold">
            Giriraj City Garments — Content Studio
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#2B211E] mt-0.5">
            Website Management &amp; Central Media Studio
          </h1>
          <p className="text-xs sm:text-sm text-[#706862] mt-0.5">
            Visually manage homepage hero slides, categories, collections, promotions, navigation, SEO, and persistent media assets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="h-10 inline-flex items-center gap-1.5 px-4 border border-[#D7D1C9] bg-white text-[#2B211E] hover:bg-[#F0EFEB] text-xs font-semibold rounded-[8px]"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#706862]" />
            <span>Preview Website</span>
          </a>
          <button
            type="button"
            onClick={loadAll}
            className="h-10 inline-flex items-center gap-1.5 px-4 bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-semibold rounded-[8px] cursor-pointer shadow-2xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`p-3.5 rounded-[10px] border text-xs font-medium flex items-center gap-2 ${
            toast.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-red-50 border-red-300 text-red-900'
          }`}
        >
          {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* 12-Section Studio Navigation + Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 bg-white border border-[#D7D1C9] rounded-[10px] p-2 space-y-1 shadow-2xs">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#B84F35] text-white'
                    : 'text-[#2B211E] hover:bg-[#F0EFEB]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C69B45]' : 'text-[#706862]'}`} />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </aside>

        <section className="lg:col-span-9 space-y-6">
          {/* 1. WEBSITE OVERVIEW */}
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Website Status', val: overviewStats.websiteStatus || 'ONLINE' },
                  { label: 'Published Hero Slides', val: overviewStats.publishedHeroBanners ?? heroSlides.length },
                  { label: 'Active Categories', val: overviewStats.activeCategories ?? categories.length },
                  { label: 'Active Collections', val: overviewStats.activeCollections ?? collections.length },
                  { label: 'Published Promotions', val: overviewStats.publishedPromotions ?? 0 },
                  { label: 'Total Media Assets', val: overviewStats.totalMediaAssets ?? mediaAssets.length },
                  { label: 'Draft Content', val: overviewStats.draftContent ?? 0 },
                  { label: 'Scheduled Content', val: overviewStats.scheduledContent ?? 0 },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white border border-[#D7D1C9] rounded-[8px] p-4">
                    <p className="text-[11px] uppercase tracking-wider text-[#706862] font-semibold">{stat.label}</p>
                    <p className="font-luxury-serif text-2xl text-[#B84F35] mt-1">{stat.val}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-3">
                <h2 className="font-luxury-serif text-lg text-[#282321]">Quick Studio Actions</h2>
                <div className="flex flex-wrap gap-2.5">
                  <button type="button" onClick={() => setActiveTab('HERO')} className="px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Change Homepage Hero</button>
                  <button type="button" onClick={() => setActiveTab('CATEGORIES')} className="px-4 py-2 bg-[#F0EFEB] border border-[#D7D1C9] text-[#282321] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Add / Edit Category</button>
                  <button type="button" onClick={() => setActiveTab('MEDIA_LIBRARY')} className="px-4 py-2 bg-[#F0EFEB] border border-[#D7D1C9] text-[#282321] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Upload Image</button>
                  <button type="button" onClick={() => setActiveTab('COLLECTIONS')} className="px-4 py-2 bg-[#F0EFEB] border border-[#D7D1C9] text-[#282321] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Create Collection</button>
                  <button type="button" onClick={() => setActiveTab('PROMOTIONS')} className="px-4 py-2 bg-[#F0EFEB] border border-[#D7D1C9] text-[#282321] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Create Promotion</button>
                  <button type="button" onClick={() => setActiveTab('HOMEPAGE')} className="px-4 py-2 bg-[#F0EFEB] border border-[#D7D1C9] text-[#282321] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Edit Homepage</button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#B84F35]">Recently Updated CMS Sections</h3>
                  {recentSections.length === 0 ? (
                    <p className="text-xs text-[#706862]">No custom CMS overrides published yet — using verified defaults.</p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {recentSections.map((s) => (
                        <li key={s.key} className="flex items-center justify-between border-b border-[#F0EFEB] pb-1.5">
                          <span className="font-semibold text-[#282321]">{s.title || s.key}</span>
                          <span className="text-[#706862]">{s.isPublished ? 'Published' : 'Draft'} · {s.updatedBy}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#B84F35]">Recent Publishing Activity</h3>
                  {recentActivity.length === 0 ? (
                    <p className="text-xs text-[#706862]">No recent Website Management actions logged.</p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {recentActivity.slice(0, 8).map((a: any) => (
                        <li key={a.id} className="flex items-center justify-between border-b border-[#F0EFEB] pb-1.5">
                          <span className="font-medium text-[#282321]">{a.action} ({a.entityId})</span>
                          <span className="text-[#706862]">{a.actorName || a.performedBy || 'ADMIN'}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. HOMEPAGE SECTION EDITOR */}
          {activeTab === 'HOMEPAGE' && (
            <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D7D1C9] pb-3">
                <div>
                  <h2 className="font-luxury-serif text-xl text-[#282321]">Homepage Visual Section Editor</h2>
                  <p className="text-xs text-[#706862]">Enable/disable sections, reorder sequence, and save draft or publish live.</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveContentKey('CMS_HOMEPAGE_SECTIONS', 'HOMEPAGE', 'Homepage Sections', sections, 'SAVE_DRAFT')}
                    className="px-4 py-2 border border-[#D7D1C9] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveContentKey('CMS_HOMEPAGE_SECTIONS', 'HOMEPAGE', 'Homepage Sections', sections, 'PUBLISH')}
                    className="px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    Publish Homepage
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                {sections.map((sec, idx) => (
                  <div key={sec.id || idx} className="p-4 bg-[#F0EFEB]/60 border border-[#D7D1C9] rounded-lg space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={sec.enabled !== false}
                          onChange={(e) => {
                            const next = [...sections];
                            next[idx] = { ...next[idx], enabled: e.target.checked };
                            setSections(next);
                          }}
                        />
                        <span className="text-xs font-bold uppercase tracking-wider text-[#B84F35]">{sec.type}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={sec.status || 'PUBLISHED'}
                          onChange={(e) => {
                            const next = [...sections];
                            next[idx] = { ...next[idx], status: e.target.value };
                            setSections(next);
                          }}
                          className="px-2 py-1 text-xs border border-[#D7D1C9] bg-white rounded"
                        >
                          <option value="PUBLISHED">Published</option>
                          <option value="DRAFT">Draft</option>
                          <option value="ARCHIVED">Archived</option>
                        </select>
                        <button type="button" onClick={() => setSections(moveItem(sections, idx, -1).map((s, i) => ({ ...s, displayOrder: i })))} className="p-1 bg-white border border-[#D7D1C9] rounded cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => setSections(moveItem(sections, idx, 1).map((s, i) => ({ ...s, displayOrder: i })))} className="p-1 bg-white border border-[#D7D1C9] rounded cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={sec.title || ''}
                        onChange={(e) => {
                          const next = [...sections];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setSections(next);
                        }}
                        placeholder="Section Title"
                        className="px-3 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded"
                      />
                      <input
                        type="text"
                        value={sec.subtitle || ''}
                        onChange={(e) => {
                          const next = [...sections];
                          next[idx] = { ...next[idx], subtitle: e.target.value };
                          setSections(next);
                        }}
                        placeholder="Subtitle"
                        className="px-3 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded"
                      />
                      <input
                        type="text"
                        value={sec.ctaText || ''}
                        onChange={(e) => {
                          const next = [...sections];
                          next[idx] = { ...next[idx], ctaText: e.target.value };
                          setSections(next);
                        }}
                        placeholder="CTA Button Text"
                        className="px-3 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. HERO BANNER MANAGER */}
          {activeTab === 'HERO' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-luxury-serif text-xl text-[#282321]">Homepage Hero Banner Manager</h2>
                  <p className="text-xs text-[#706862]">Add slides, change images via Media Library, adjust focal point, preview Desktop/Tablet/Mobile, and publish.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setHeroSlides([
                        ...heroSlides,
                        {
                          id: `hero-${Date.now()}`,
                          name: `Slide ${heroSlides.length + 1}`,
                          desktopImage: '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5',
                          mobileImage: '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5',
                          eyebrow: 'Giriraj City Garments',
                          heading: 'New Season',
                          titleAccent: 'Atelier Edit',
                          subtitle: '',
                          description: '',
                          buttonText: 'Explore Collection',
                          buttonLink: '/shop',
                          secondaryButtonText: 'Bespoke Tailoring',
                          secondaryButtonLink: '/custom-tailoring',
                          textAlign: 'left',
                          textPosition: 'bottom',
                          focalX: 50,
                          focalY: 20,
                          overlayOpacity: 55,
                          sortOrder: heroSlides.length,
                          startDate: '',
                          endDate: '',
                          status: 'PUBLISHED',
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-3 py-2 bg-[#F0EFEB] border border-[#D7D1C9] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Slide</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveContentKey('CMS_HERO_SLIDES', 'HERO', 'Hero Banner Slides', heroSlides, 'SAVE_DRAFT')}
                    className="px-4 py-2 border border-[#D7D1C9] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveContentKey('CMS_HERO_SLIDES', 'HERO', 'Hero Banner Slides', heroSlides, 'PUBLISH')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Publish Hero</span>
                  </button>
                </div>
              </div>

              {/* Responsive Live Preview */}
              {previewSlide && (
                <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#B84F35] flex items-center gap-1.5">
                      <Eye className="w-4 h-4" />
                      <span>Live Hero Preview ({previewSlide.name})</span>
                    </span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => setHeroPreviewMode('desktop')} className={`p-1.5 rounded border cursor-pointer ${heroPreviewMode === 'desktop' ? 'bg-[#B84F35] text-white border-[#B84F35]' : 'border-[#D7D1C9]'}`}><Monitor className="w-4 h-4" /></button>
                      <button type="button" onClick={() => setHeroPreviewMode('tablet')} className={`p-1.5 rounded border cursor-pointer ${heroPreviewMode === 'tablet' ? 'bg-[#B84F35] text-white border-[#B84F35]' : 'border-[#D7D1C9]'}`}><Tablet className="w-4 h-4" /></button>
                      <button type="button" onClick={() => setHeroPreviewMode('mobile')} className={`p-1.5 rounded border cursor-pointer ${heroPreviewMode === 'mobile' ? 'bg-[#B84F35] text-white border-[#B84F35]' : 'border-[#D7D1C9]'}`}><Smartphone className="w-4 h-4" /></button>
                    </div>
                  </div>
                  <div
                    className={`mx-auto relative overflow-hidden bg-[#9E3F28] border border-[#D7D1C9] rounded-lg ${
                      heroPreviewMode === 'mobile'
                        ? 'max-w-[340px] aspect-[3/4]'
                        : heroPreviewMode === 'tablet'
                          ? 'max-w-[680px] aspect-[16/10]'
                          : 'w-full aspect-[16/7]'
                    }`}
                  >
                    <img
                      src={heroPreviewMode === 'mobile' ? (previewSlide.mobileImage || previewSlide.desktopImage) : previewSlide.desktopImage}
                      alt={previewSlide.heading}
                      className="w-full h-full object-cover"
                      style={{ objectPosition: `${previewSlide.focalX ?? 50}% ${previewSlide.focalY ?? 20}%` }}
                    />
                    <div
                      className="absolute inset-0"
                      style={{ background: `linear-gradient(to top, rgba(0,0,0,${(previewSlide.overlayOpacity ?? 55) / 100}) 15%, transparent 80%)` }}
                    />
                    <div className={`absolute inset-x-0 bottom-0 p-6 ${previewSlide.textAlign === 'center' ? 'text-center' : previewSlide.textAlign === 'right' ? 'text-right' : 'text-left'}`}>
                      <p className="text-[10px] uppercase tracking-[0.24em] text-[#C69B45] font-bold">{previewSlide.eyebrow}</p>
                      <h3 className="font-luxury-serif text-2xl sm:text-4xl text-white">
                        {previewSlide.heading} <span className="text-[#C69B45]">{previewSlide.titleAccent}</span>
                      </h3>
                      <div className="mt-3 inline-flex gap-2">
                        <span className="px-4 py-1.5 bg-[#C69B45] text-[#282321] text-[11px] font-bold uppercase">{previewSlide.buttonText}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Slide Cards */}
              {heroSlides.map((slide, idx) => (
                <div key={slide.id || idx} className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D7D1C9] pb-2">
                    <input
                      type="text"
                      value={slide.name || ''}
                      onChange={(e) => {
                        const next = [...heroSlides];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setHeroSlides(next);
                      }}
                      className="font-bold text-sm text-[#B84F35] border border-transparent hover:border-[#D7D1C9] px-2 py-1 rounded"
                    />
                    <div className="flex items-center gap-2">
                      <select
                        value={slide.status || 'PUBLISHED'}
                        onChange={(e) => {
                          const next = [...heroSlides];
                          next[idx] = { ...next[idx], status: e.target.value };
                          setHeroSlides(next);
                        }}
                        className="px-2.5 py-1 text-xs border border-[#D7D1C9] rounded"
                      >
                        <option value="PUBLISHED">Published</option>
                        <option value="DRAFT">Draft</option>
                        <option value="SCHEDULED">Scheduled</option>
                        <option value="ARCHIVED">Archived</option>
                      </select>
                      <button type="button" onClick={() => setHeroSlides(moveItem(heroSlides, idx, -1).map((s, i) => ({ ...s, sortOrder: i })))} className="p-1.5 border border-[#D7D1C9] rounded cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => setHeroSlides(moveItem(heroSlides, idx, 1).map((s, i) => ({ ...s, sortOrder: i })))} className="p-1.5 border border-[#D7D1C9] rounded cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                      {heroSlides.length > 1 && (
                        <button type="button" onClick={() => setHeroSlides(heroSlides.filter((_, i) => i !== idx))} className="p-1.5 border border-red-200 text-red-600 rounded cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-[11px] font-bold uppercase text-[#706862]">Desktop Banner Image</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={slide.desktopImage || ''}
                          onChange={(e) => {
                            const next = [...heroSlides];
                            next[idx] = { ...next[idx], desktopImage: e.target.value };
                            setHeroSlides(next);
                          }}
                          className="flex-1 px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            openPicker('HERO_BANNER', `Select Desktop Hero Image (${slide.name})`, (asset) => {
                              const next = [...heroSlides];
                              next[idx] = { ...next[idx], desktopImage: asset.url };
                              setHeroSlides(next);
                            })
                          }
                          className="px-3 py-2 bg-[#B84F35] text-white text-xs font-bold rounded-lg cursor-pointer shrink-0"
                        >
                          Change Image
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[11px] font-bold uppercase text-[#706862]">Mobile Banner Image</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={slide.mobileImage || ''}
                          onChange={(e) => {
                            const next = [...heroSlides];
                            next[idx] = { ...next[idx], mobileImage: e.target.value };
                            setHeroSlides(next);
                          }}
                          className="flex-1 px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            openPicker('HERO_BANNER', `Select Mobile Hero Image (${slide.name})`, (asset) => {
                              const next = [...heroSlides];
                              next[idx] = { ...next[idx], mobileImage: asset.url };
                              setHeroSlides(next);
                            })
                          }
                          className="px-3 py-2 bg-[#F0EFEB] border border-[#D7D1C9] text-[#282321] text-xs font-bold rounded-lg cursor-pointer shrink-0"
                        >
                          Change Image
                        </button>
                      </div>
                    </div>

                    <input type="text" value={slide.heading || ''} onChange={(e) => { const next = [...heroSlides]; next[idx] = { ...next[idx], heading: e.target.value }; setHeroSlides(next); }} placeholder="Main Heading" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />
                    <input type="text" value={slide.titleAccent || ''} onChange={(e) => { const next = [...heroSlides]; next[idx] = { ...next[idx], titleAccent: e.target.value }; setHeroSlides(next); }} placeholder="Gold Accent Text" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />
                    <input type="text" value={slide.buttonText || ''} onChange={(e) => { const next = [...heroSlides]; next[idx] = { ...next[idx], buttonText: e.target.value }; setHeroSlides(next); }} placeholder="Button Text" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />
                    <input type="text" value={slide.buttonLink || ''} onChange={(e) => { const next = [...heroSlides]; next[idx] = { ...next[idx], buttonLink: e.target.value }; setHeroSlides(next); }} placeholder="Button Link (/shop)" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />

                    <div className="flex items-center gap-3 text-xs">
                      <label className="font-semibold text-[#706862]">Focal X ({slide.focalX ?? 50}%)</label>
                      <input type="range" min={0} max={100} value={slide.focalX ?? 50} onChange={(e) => { const next = [...heroSlides]; next[idx] = { ...next[idx], focalX: Number(e.target.value) }; setHeroSlides(next); }} className="flex-1" />
                      <label className="font-semibold text-[#706862]">Focal Y ({slide.focalY ?? 20}%)</label>
                      <input type="range" min={0} max={100} value={slide.focalY ?? 20} onChange={(e) => { const next = [...heroSlides]; next[idx] = { ...next[idx], focalY: Number(e.target.value) }; setHeroSlides(next); }} className="flex-1" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="date" value={slide.startDate || ''} onChange={(e) => { const next = [...heroSlides]; next[idx] = { ...next[idx], startDate: e.target.value }; setHeroSlides(next); }} className="px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg" />
                      <input type="date" value={slide.endDate || ''} onChange={(e) => { const next = [...heroSlides]; next[idx] = { ...next[idx], endDate: e.target.value }; setHeroSlides(next); }} className="px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 4. CATEGORY MANAGER */}
          {activeTab === 'CATEGORIES' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-3">
                <h2 className="font-luxury-serif text-xl text-[#282321]">Add New Website Category</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input type="text" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="Category Name (e.g. Bridal Lehenga)" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />
                  <input type="text" value={newCatSub} onChange={(e) => setNewCatSub(e.target.value)} placeholder="Short Subtitle" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newCatName.trim()) return;
                      const res = await fetch('/api/admin/categories', {
                        method: 'POST',
                        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                        credentials: 'include',
                        body: JSON.stringify({ name: newCatName.trim(), subtitle: newCatSub.trim(), displayOrder: categories.length }),
                      });
                      const data = await res.json();
                      if (!res.ok) { setToast({ type: 'err', text: data.error }); return; }
                      setNewCatName(''); setNewCatSub('');
                      setToast({ type: 'ok', text: `Category "${data.category.name}" created.` });
                      await loadAll();
                    }}
                    className="px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    + Add Category
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categories.map((cat, idx) => (
                  <div key={cat.id} className="bg-white border border-[#D7D1C9] rounded-[8px] p-4 flex gap-4 items-start">
                    <div className="w-20 aspect-[3/4] bg-[#E6E3DD] border border-[#D7D1C9] rounded overflow-hidden shrink-0">
                      {cat.image && <img src={cat.image} alt={cat.name} className="w-full h-full object-cover object-top" />}
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-sm text-[#282321] truncate">{cat.name}</p>
                        <span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded ${cat.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-700'}`}>
                          {cat.isActive ? 'Active' : 'Archived'}
                        </span>
                      </div>
                      <p className="text-xs text-[#706862] truncate">{cat.subtitle || 'No subtitle'} · {cat.productCount || 0} products</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            openPicker('CATEGORY_BANNER', `Change Banner for ${cat.name}`, async (asset) => {
                              const res = await fetch(`/api/admin/categories/${encodeURIComponent(cat.id)}`, {
                                method: 'PUT',
                                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                                credentials: 'include',
                                body: JSON.stringify({ bannerMediaId: asset.fileId.startsWith('STATIC-') ? null : asset.fileId }),
                              });
                              if (res.ok) {
                                setToast({ type: 'ok', text: `Updated banner for ${cat.name}.` });
                                await loadAll();
                              }
                            })
                          }
                          className="px-2.5 py-1 bg-[#B84F35] text-white text-[11px] font-semibold rounded cursor-pointer"
                        >
                          Change Image
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/admin/categories/${encodeURIComponent(cat.id)}`, {
                              method: 'PUT',
                              headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                              credentials: 'include',
                              body: JSON.stringify({ isActive: !cat.isActive }),
                            });
                            await loadAll();
                          }}
                          className="px-2.5 py-1 border border-[#D7D1C9] text-[11px] font-semibold rounded cursor-pointer inline-flex items-center gap-1"
                        >
                          {cat.isActive ? <Archive className="w-3 h-3" /> : <RotateCcw className="w-3 h-3" />}
                          <span>{cat.isActive ? 'Archive' : 'Restore'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const next = moveItem(categories, idx, -1);
                            await fetch('/api/admin/categories/reorder', {
                              method: 'PUT',
                              headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                              credentials: 'include',
                              body: JSON.stringify({ orderedIds: next.map((c) => c.id) }),
                            });
                            await loadAll();
                          }}
                          className="p-1 border border-[#D7D1C9] rounded cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. COLLECTION MANAGER */}
          {activeTab === 'COLLECTIONS' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-3">
                <h2 className="font-luxury-serif text-xl text-[#282321]">Create Collection</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input type="text" value={newColName} onChange={(e) => setNewColName(e.target.value)} placeholder="Collection Name (e.g. Festive Bridal)" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />
                  <input type="text" value={newColDesc} onChange={(e) => setNewColDesc(e.target.value)} placeholder="Description" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newColName.trim()) return;
                      const res = await fetch('/api/admin/collections', {
                        method: 'POST',
                        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                        credentials: 'include',
                        body: JSON.stringify({ name: newColName.trim(), description: newColDesc.trim(), displayOrder: collections.length }),
                      });
                      const data = await res.json();
                      if (!res.ok) { setToast({ type: 'err', text: data.error }); return; }
                      setNewColName(''); setNewColDesc('');
                      setToast({ type: 'ok', text: `Collection "${data.collection.name}" created.` });
                      await loadAll();
                    }}
                    className="px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    + Create Collection
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {collections.map((col) => (
                  <div key={col.id} className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 flex flex-wrap gap-4 items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-20 bg-[#E6E3DD] border border-[#D7D1C9] rounded overflow-hidden">
                        {col.coverImage && <img src={col.coverImage} alt={col.name} className="w-full h-full object-cover" />}
                      </div>
                      <div>
                        <p className="font-bold text-sm text-[#282321]">{col.name}</p>
                        <p className="text-xs text-[#706862]">/{col.slug} · {(col.products || []).length} linked products</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          openPicker('COLLECTION_COVER', `Cover Image for ${col.name}`, async (asset) => {
                            if (asset.fileId.startsWith('STATIC-')) {
                              setToast({ type: 'err', text: 'Upload or pick a Media Library DB asset for collection cover.' });
                              return;
                            }
                            await fetch(`/api/admin/collections/${encodeURIComponent(col.id)}`, {
                              method: 'PUT',
                              headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                              credentials: 'include',
                              body: JSON.stringify({ coverMediaId: asset.fileId }),
                            });
                            await loadAll();
                          })
                        }
                        className="px-3 py-1.5 bg-[#B84F35] text-white text-xs font-bold rounded-lg cursor-pointer"
                      >
                        Change Cover
                      </button>
                      {allProducts.length > 0 && (
                        <select
                          onChange={async (e) => {
                            const pid = e.target.value;
                            if (!pid) return;
                            const existingIds = (col.products || []).map((p: any) => p.productId);
                            if (!existingIds.includes(pid)) {
                              await fetch(`/api/admin/collections/${encodeURIComponent(col.id)}`, {
                                method: 'PUT',
                                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                                credentials: 'include',
                                body: JSON.stringify({ productIds: [...existingIds, pid] }),
                              });
                              await loadAll();
                            }
                          }}
                          className="px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                        >
                          <option value="">+ Link Product...</option>
                          {allProducts.slice(0, 30).map((p: any) => (
                            <option key={p.productId} value={p.productId}>{p.name}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. PROMOTIONAL BANNER MANAGER */}
          {activeTab === 'PROMOTIONS' && (
            <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D7D1C9] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#282321]">Promotional Banner Manager</h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPromotions([
                        ...promotions,
                        { id: `promo-${Date.now()}`, title: 'Festive Collection Launch', subtitle: 'Flat complimentary custom blouse fitting', image: '', ctaText: 'Shop Now', ctaLink: '/shop', location: 'homepage', startDate: '', endDate: '', displayOrder: promotions.length, status: 'PUBLISHED' },
                      ])
                    }
                    className="px-3 py-2 bg-[#F0EFEB] border border-[#D7D1C9] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    + Add Promotion
                  </button>
                  <button
                    type="button"
                    onClick={() => saveContentKey('CMS_PROMO_BANNERS', 'PROMOTIONS', 'Promotional Banners', promotions, 'PUBLISH')}
                    className="px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    Publish Promotions
                  </button>
                </div>
              </div>
              {promotions.length === 0 ? (
                <p className="text-xs text-[#706862]">No promotional banners configured. Click "+ Add Promotion" to create one.</p>
              ) : (
                promotions.map((pr, idx) => (
                  <div key={pr.id} className="p-4 border border-[#D7D1C9] bg-[#F0EFEB]/50 rounded-lg grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input type="text" value={pr.title || ''} onChange={(e) => { const n = [...promotions]; n[idx] = { ...n[idx], title: e.target.value }; setPromotions(n); }} placeholder="Heading" className="px-3 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded" />
                    <input type="text" value={pr.subtitle || ''} onChange={(e) => { const n = [...promotions]; n[idx] = { ...n[idx], subtitle: e.target.value }; setPromotions(n); }} placeholder="Subtitle" className="px-3 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded" />
                    <div className="flex gap-2">
                      <select value={pr.location || 'homepage'} onChange={(e) => { const n = [...promotions]; n[idx] = { ...n[idx], location: e.target.value }; setPromotions(n); }} className="px-2 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded">
                        <option value="homepage">Homepage</option>
                        <option value="category">Category Pages</option>
                        <option value="collection">Collection Pages</option>
                        <option value="product">Product Sections</option>
                      </select>
                      <button type="button" onClick={() => openPicker('PROMO_BANNER', 'Select Promo Image', (a) => { const n = [...promotions]; n[idx] = { ...n[idx], image: a.url }; setPromotions(n); })} className="px-2.5 py-1.5 bg-[#B84F35] text-white text-xs rounded cursor-pointer">Image</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 7. EDITORIAL MANAGER */}
          {activeTab === 'EDITORIALS' && (
            <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D7D1C9] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#282321]">Editorial &amp; Brand Story Manager</h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEditorials([
                        ...editorials,
                        { id: `ed-${Date.now()}`, title: 'Heritage Bridal Silk Craft', subtitle: 'Inside our stitching atelier', description: '', mainImage: '', ctaLink: '/about', displayOrder: editorials.length, status: 'PUBLISHED' },
                      ])
                    }
                    className="px-3 py-2 bg-[#F0EFEB] border border-[#D7D1C9] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    + Add Editorial
                  </button>
                  <button
                    type="button"
                    onClick={() => saveContentKey('CMS_EDITORIALS', 'EDITORIAL', 'Editorial Stories', editorials, 'PUBLISH')}
                    className="px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    Publish Editorials
                  </button>
                </div>
              </div>
              {editorials.map((ed, idx) => (
                <div key={ed.id} className="p-4 border border-[#D7D1C9] bg-[#F0EFEB]/50 rounded-lg space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input type="text" value={ed.title || ''} onChange={(e) => { const n = [...editorials]; n[idx] = { ...n[idx], title: e.target.value }; setEditorials(n); }} placeholder="Editorial Title" className="px-3 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded" />
                    <input type="text" value={ed.subtitle || ''} onChange={(e) => { const n = [...editorials]; n[idx] = { ...n[idx], subtitle: e.target.value }; setEditorials(n); }} placeholder="Subtitle" className="px-3 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded" />
                  </div>
                  <div className="flex gap-2">
                    <input type="text" value={ed.mainImage || ''} onChange={(e) => { const n = [...editorials]; n[idx] = { ...n[idx], mainImage: e.target.value }; setEditorials(n); }} placeholder="Main Image URL" className="flex-1 px-3 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded" />
                    <button type="button" onClick={() => openPicker('EDITORIAL', 'Select Editorial Image', (a) => { const n = [...editorials]; n[idx] = { ...n[idx], mainImage: a.url }; setEditorials(n); })} className="px-3 py-1.5 bg-[#B84F35] text-white text-xs rounded cursor-pointer">Change Image</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 8. ANNOUNCEMENT MANAGER */}
          {activeTab === 'ANNOUNCEMENTS' && (
            <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#282321]">Announcement Bar Manager</h2>
                <button
                  type="button"
                  onClick={() => saveContentKey('CMS_ANNOUNCEMENTS', 'ANNOUNCEMENTS', 'Announcements', announcements, 'PUBLISH')}
                  className="px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase rounded-lg cursor-pointer"
                >
                  Publish Announcements
                </button>
              </div>
              {announcements.map((ann, idx) => (
                <div key={ann.id} className="p-4 border border-[#D7D1C9] bg-[#F0EFEB]/50 rounded-lg grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input type="text" value={ann.text || ''} onChange={(e) => { const n = [...announcements]; n[idx] = { ...n[idx], text: e.target.value }; setAnnouncements(n); }} className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-[#D7D1C9] rounded" />
                  <input type="text" value={ann.link || ''} onChange={(e) => { const n = [...announcements]; n[idx] = { ...n[idx], link: e.target.value }; setAnnouncements(n); }} placeholder="Destination Link (/shop)" className="px-3 py-2 text-xs bg-white border border-[#D7D1C9] rounded" />
                </div>
              ))}
            </div>
          )}

          {/* 9. NAVIGATION MANAGER */}
          {activeTab === 'NAVIGATION' && (
            <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#282321]">Navigation Manager</h2>
                <button
                  type="button"
                  onClick={() => saveContentKey('CMS_NAVIGATION', 'NAVIGATION', 'Primary Navigation', navigation, 'PUBLISH')}
                  className="px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase rounded-lg cursor-pointer"
                >
                  Publish Navigation
                </button>
              </div>
              {navigation.map((nav, idx) => (
                <div key={nav.id} className="p-3 border border-[#D7D1C9] bg-[#F0EFEB]/50 rounded-lg flex flex-wrap items-center gap-2.5">
                  <input type="checkbox" checked={nav.enabled !== false} onChange={(e) => { const n = [...navigation]; n[idx] = { ...n[idx], enabled: e.target.checked }; setNavigation(n); }} />
                  <input type="text" value={nav.label || ''} onChange={(e) => { const n = [...navigation]; n[idx] = { ...n[idx], label: e.target.value }; setNavigation(n); }} className="px-2.5 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded" />
                  <input type="text" value={nav.href || ''} onChange={(e) => { const n = [...navigation]; n[idx] = { ...n[idx], href: e.target.value }; setNavigation(n); }} className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded" />
                  <button type="button" onClick={() => setNavigation(moveItem(navigation, idx, -1).map((x, i) => ({ ...x, sortOrder: i })))} className="p-1 border border-[#D7D1C9] bg-white rounded cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setNavigation(moveItem(navigation, idx, 1).map((x, i) => ({ ...x, sortOrder: i })))} className="p-1 border border-[#D7D1C9] bg-white rounded cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          )}

          {/* 10. CENTRAL MEDIA LIBRARY */}
          {activeTab === 'MEDIA_LIBRARY' && (
            <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D7D1C9] pb-3">
                <div>
                  <h2 className="font-luxury-serif text-xl text-[#282321]">Central Media Library ({filteredMedia.length})</h2>
                  <p className="text-xs text-[#706862]">Shows migrated MariaDB assets, product images, and discovered static storefront assets with SHA-256 deduplication.</p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase rounded-lg cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload New Image</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleDirectMediaUpload(e.target.files?.[0], mediaCategoryFilter !== 'ALL' ? mediaCategoryFilter : 'HERO_BANNER')} className="hidden" />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={mediaSearch}
                  onChange={(e) => setMediaSearch(e.target.value)}
                  placeholder="Search images by title, alt text, or ID..."
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg"
                />
                <select value={mediaCategoryFilter} onChange={(e) => setMediaCategoryFilter(e.target.value)} className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg">
                  <option value="ALL">All Categories</option>
                  <option value="HERO_BANNER">Hero Banners</option>
                  <option value="CATEGORY_BANNER">Category Banners</option>
                  <option value="COLLECTION_COVER">Collection Covers</option>
                  <option value="CATALOG_PRODUCT">Catalog Products</option>
                  <option value="ORDER_REFERENCE">Order References</option>
                  <option value="BRAND_ASSET">Brand Assets</option>
                </select>
                <button type="button" onClick={() => setMediaViewMode(mediaViewMode === 'grid' ? 'list' : 'grid')} className="px-3 py-2 border border-[#D7D1C9] text-xs font-semibold rounded-lg cursor-pointer">
                  {mediaViewMode === 'grid' ? 'List View' : 'Grid View'}
                </button>
              </div>

              <div className={mediaViewMode === 'grid' ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4' : 'space-y-2'}>
                {filteredMedia.map((m) => (
                  <div key={m.fileId} className={`border border-[#D7D1C9] rounded-lg overflow-hidden bg-[#F0EFEB] ${mediaViewMode === 'list' ? 'flex items-center gap-4 p-2.5' : ''}`}>
                    <div className={`${mediaViewMode === 'list' ? 'w-16 h-16 shrink-0 rounded' : 'aspect-[4/3]'} bg-[#E6E3DD] overflow-hidden`}>
                      <img src={m.url} alt={m.altText || m.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-2.5 flex-1 min-w-0 space-y-1">
                      <p className="text-xs font-bold text-[#282321] truncate">{m.title || m.originalFilename}</p>
                      <p className="text-[10px] text-[#706862] uppercase truncate">{m.category} · {(m.fileSize / 1024).toFixed(0)} KB · {m.visibility}</p>
                      {Array.isArray(m.usageRefs) && m.usageRefs.length > 0 && (
                        <p className="text-[10px] text-[#B84F35] truncate">Used in: {m.usageRefs.map((u) => u.label).join(', ')}</p>
                      )}
                      <div className="flex gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(m.url);
                            setToast({ type: 'ok', text: `Copied ${m.url}` });
                          }}
                          className="p-1 border border-[#D7D1C9] bg-white rounded text-[10px] cursor-pointer"
                          title="Copy media URL"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        {!m.fileId.startsWith('STATIC-') && (
                          <button
                            type="button"
                            disabled={deletingMediaId === m.fileId}
                            onClick={() => handleDeleteMedia(m.fileId, m.title || m.originalFilename)}
                            className="inline-flex items-center gap-1 px-2 py-1 border border-red-200 bg-white hover:bg-red-50 text-red-600 rounded text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            title="Delete photo from Media Library"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{deletingMediaId === m.fileId ? 'Deleting...' : 'Delete'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 11. SEO MANAGER */}
          {activeTab === 'SEO' && (
            <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#282321]">Page-Level SEO Manager</h2>
                <button
                  type="button"
                  onClick={() => saveContentKey('CMS_SEO_PAGES', 'SEO', 'Page SEO Overrides', seoPages, 'PUBLISH')}
                  className="px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase rounded-lg cursor-pointer"
                >
                  Publish SEO
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={seoPages.homeTitle || ''}
                  onChange={(e) => setSeoPages({ ...seoPages, homeTitle: e.target.value })}
                  placeholder="Homepage Meta Title"
                  className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg"
                />
                <input
                  type="text"
                  value={seoPages.homeDescription || ''}
                  onChange={(e) => setSeoPages({ ...seoPages, homeDescription: e.target.value })}
                  placeholder="Homepage Meta Description"
                  className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
            </div>
          )}

          {/* 12. WEBSITE SETTINGS */}
          {activeTab === 'SETTINGS' && (
            <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#282321]">Website Settings</h2>
                <button
                  type="button"
                  onClick={() => saveContentKey('CMS_WEBSITE_SETTINGS', 'SETTINGS', 'Website Settings', settings, 'PUBLISH')}
                  className="px-4 py-2 bg-[#B84F35] text-white text-xs font-bold uppercase rounded-lg cursor-pointer"
                >
                  Save Settings
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input type="text" value={settings.siteName || ''} onChange={(e) => setSettings({ ...settings, siteName: e.target.value })} placeholder="Storefront Name" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />
                <input type="text" value={settings.tagline || ''} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} placeholder="Brand Tagline" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />
                <input type="text" value={settings.supportPhone || ''} onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })} placeholder="Support Phone" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />
                <input type="text" value={settings.supportEmail || ''} onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })} placeholder="Support Email" className="px-3 py-2 text-xs border border-[#D7D1C9] rounded-lg" />
              </div>
            </div>
          )}
        </section>
      </div>

      <MediaPickerModal
        isOpen={pickerState.isOpen}
        onClose={() => setPickerState((p) => ({ ...p, isOpen: false }))}
        onSelect={pickerState.onPick}
        defaultCategory={pickerState.category}
        title={pickerState.title}
      />
      <ConfirmationDialog
        isOpen={Boolean(confirmMediaTarget)}
        onClose={() => !deletingMediaId && setConfirmMediaTarget(null)}
        onConfirm={executeDeleteMedia}
        title="Delete Media Photo"
        description={
          confirmMediaTarget
            ? `Delete "${confirmMediaTarget.label || confirmMediaTarget.fileId}" permanently from the Central Media Library?`
            : ''
        }
        confirmLabel="Delete Photo"
        cancelLabel="Cancel"
        destructive={true}
        loading={Boolean(deletingMediaId)}
      />
    </div>
  );
};
