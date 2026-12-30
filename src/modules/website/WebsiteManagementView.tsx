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
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Play,
  Pause,
  Lock,
} from 'lucide-react';
import { MediaPickerModal, MediaLibraryAsset } from './MediaPickerModal';
import { HomepageHero } from '../../public-site/HomepageHero';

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
  const [heroPreviewIndex, setHeroPreviewIndex] = useState(0);
  const [heroPreviewPaused, setHeroPreviewPaused] = useState(true);
  const [expandedSlideIdx, setExpandedSlideIdx] = useState<number | null>(null);

  const updateHeroSlide = (idx: number, patch: Record<string, any>) => {
    setHeroSlides((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
    setHeroPreviewIndex(idx);
    setHeroPreviewPaused(true);
  };

  useEffect(() => {
    if (heroSlides.length <= 1 || heroPreviewPaused || expandedSlideIdx !== null) return;
    const timer = window.setInterval(() => {
      setHeroPreviewIndex((prev) => (prev + 1) % heroSlides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, heroPreviewPaused, expandedSlideIdx]);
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
      const res = await fetch(`/api/admin/media/${encodeURIComponent(fileId)}?force=true`, {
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

  const safeHeroPreviewIndex = heroSlides.length > 0 ? heroPreviewIndex % heroSlides.length : 0;
  const previewSlide = heroSlides[safeHeroPreviewIndex] || heroSlides[0];

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
      {/* Header */}
      <div className="bg-white text-[#111111] rounded-[10px] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4 border border-[#EFE8D8]">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-[#4A3E2D] font-bold">
            Giriraj City Garments — Content Studio
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111111] mt-0.5">
            Website Management &amp; Central Media Studio
          </h1>
          <p className="text-xs sm:text-sm text-[#4A3E2D] mt-0.5">
            Visually manage homepage hero slides, categories, collections, promotions, navigation, SEO, and persistent media assets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="h-10 inline-flex items-center gap-1.5 px-4 border border-[#EFE8D8] bg-white text-[#111111] hover:bg-[#FFFDF7] text-xs font-semibold rounded-[8px]"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#4A3E2D]" />
            <span>Preview Website</span>
          </a>
          <button
            type="button"
            onClick={loadAll}
            className="h-10 inline-flex items-center gap-1.5 px-4 bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-semibold rounded-[8px] cursor-pointer shadow-2xs"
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
        <aside className="lg:col-span-3 bg-white border border-[#EFE8D8] rounded-[10px] p-2 space-y-1 shadow-2xs">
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
                    ? 'bg-[#D6B66B] text-[#080808]'
                    : 'text-[#111111] hover:bg-[#FFFDF7]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#D6B66B]' : 'text-[#4A3E2D]'}`} />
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
                  <div key={stat.label} className="bg-white border border-[#EFE8D8] rounded-[8px] p-4">
                    <p className="text-[11px] uppercase tracking-wider text-[#4A3E2D] font-semibold">{stat.label}</p>
                    <p className="font-luxury-serif text-2xl text-[#8F702E] mt-1">{stat.val}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-3">
                <h2 className="font-luxury-serif text-lg text-[#080808]">Quick Studio Actions</h2>
                <div className="flex flex-wrap gap-2.5">
                  <button type="button" onClick={() => setActiveTab('HERO')} className="px-4 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Change Homepage Hero</button>
                  <button type="button" onClick={() => setActiveTab('CATEGORIES')} className="px-4 py-2 bg-[#FFFDF7] border border-[#EFE8D8] text-[#080808] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Add / Edit Category</button>
                  <button type="button" onClick={() => setActiveTab('MEDIA_LIBRARY')} className="px-4 py-2 bg-[#FFFDF7] border border-[#EFE8D8] text-[#080808] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Upload Image</button>
                  <button type="button" onClick={() => setActiveTab('COLLECTIONS')} className="px-4 py-2 bg-[#FFFDF7] border border-[#EFE8D8] text-[#080808] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Create Collection</button>
                  <button type="button" onClick={() => setActiveTab('PROMOTIONS')} className="px-4 py-2 bg-[#FFFDF7] border border-[#EFE8D8] text-[#080808] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Create Promotion</button>
                  <button type="button" onClick={() => setActiveTab('HOMEPAGE')} className="px-4 py-2 bg-[#FFFDF7] border border-[#EFE8D8] text-[#080808] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">Edit Homepage</button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#8F702E]">Recently Updated CMS Sections</h3>
                  {recentSections.length === 0 ? (
                    <p className="text-xs text-[#4A3E2D]">No custom CMS overrides published yet — using verified defaults.</p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {recentSections.map((s) => (
                        <li key={s.key} className="flex items-center justify-between border-b border-[#FFFDF7] pb-1.5">
                          <span className="font-semibold text-[#080808]">{s.title || s.key}</span>
                          <span className="text-[#4A3E2D]">{s.isPublished ? 'Published' : 'Draft'} · {s.updatedBy}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#8F702E]">Recent Publishing Activity</h3>
                  {recentActivity.length === 0 ? (
                    <p className="text-xs text-[#4A3E2D]">No recent Website Management actions logged.</p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {recentActivity.slice(0, 8).map((a: any) => (
                        <li key={a.id} className="flex items-center justify-between border-b border-[#FFFDF7] pb-1.5">
                          <span className="font-medium text-[#080808]">{a.action} ({a.entityId})</span>
                          <span className="text-[#4A3E2D]">{a.actorName || a.performedBy || 'ADMIN'}</span>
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
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE8D8] pb-3">
                <div>
                  <h2 className="font-luxury-serif text-xl text-[#080808]">Homepage Visual Section Editor</h2>
                  <p className="text-xs text-[#4A3E2D]">Enable/disable sections, reorder sequence, and save draft or publish live.</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveContentKey('CMS_HOMEPAGE_SECTIONS', 'HOMEPAGE', 'Homepage Sections', sections, 'SAVE_DRAFT')}
                    className="px-4 py-2 border border-[#EFE8D8] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveContentKey('CMS_HOMEPAGE_SECTIONS', 'HOMEPAGE', 'Homepage Sections', sections, 'PUBLISH')}
                    className="px-4 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    Publish Homepage
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                {sections.map((sec, idx) => (
                  <div key={sec.id || idx} className="p-4 bg-[#FFFDF7]/60 border border-[#EFE8D8] rounded-lg space-y-2.5">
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
                        <span className="text-xs font-bold uppercase tracking-wider text-[#8F702E]">{sec.type}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={sec.status || 'PUBLISHED'}
                          onChange={(e) => {
                            const next = [...sections];
                            next[idx] = { ...next[idx], status: e.target.value };
                            setSections(next);
                          }}
                          className="px-2 py-1 text-xs border border-[#EFE8D8] bg-white rounded"
                        >
                          <option value="PUBLISHED">Published</option>
                          <option value="DRAFT">Draft</option>
                          <option value="ARCHIVED">Archived</option>
                        </select>
                        <button type="button" onClick={() => setSections(moveItem(sections, idx, -1).map((s, i) => ({ ...s, displayOrder: i })))} className="p-1 bg-white border border-[#EFE8D8] rounded cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => setSections(moveItem(sections, idx, 1).map((s, i) => ({ ...s, displayOrder: i })))} className="p-1 bg-white border border-[#EFE8D8] rounded cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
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
                        className="px-3 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded"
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
                        className="px-3 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded"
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
                        className="px-3 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. HERO BANNER MANAGER */}
          {activeTab === 'HERO' && (
            <div className="space-y-5">
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-luxury-serif text-xl text-[#080808]">Homepage Hero Banner Manager</h2>
                  <p className="text-xs text-[#4A3E2D]">Click any slide below to open its dropdown editor. The live preview stays locked to the slide you are editing.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = heroSlides.length;
                      setHeroSlides([
                        ...heroSlides,
                        {
                          id: `hero-${Date.now()}`,
                          name: `Slide ${nextIdx + 1}`,
                          desktopImage: '',
                          mobileImage: '',
                          eyebrow: 'Giriraj City Garments',
                          heading: 'New Season',
                          titleAccent: 'Atelier Edit',
                          subtitle: '',
                          description: '',
                          buttonText: 'Explore Collection',
                          buttonLink: '/shop',
                          secondaryButtonText: 'Custom Tailoring',
                          secondaryButtonLink: '/custom-tailoring',
                          showSecondaryCta: true,
                          layoutMode: 'SPLIT_RIGHT',
                          textAlign: 'left',
                          mobileTextAlign: 'inherit',
                          textPosition: 'center',
                          textScale: 'standard',
                          focalX: 50,
                          focalY: 20,
                          desktopZoom: 100,
                          mobileFocalX: 50,
                          mobileFocalY: 15,
                          mobileZoom: 100,
                          overlayOpacity: 52,
                          sortOrder: nextIdx,
                          startDate: '',
                          endDate: '',
                          status: 'PUBLISHED',
                        },
                      ]);
                      setExpandedSlideIdx(nextIdx);
                      setHeroPreviewIndex(nextIdx);
                      setHeroPreviewPaused(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] hover:border-[#D6B66B] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Slide</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveContentKey('CMS_HERO_SLIDES', 'HERO', 'Hero Banner Slides', heroSlides, 'SAVE_DRAFT')}
                    className="px-4 py-2 border border-[#EFE8D8] hover:border-[#D6B66B] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveContentKey('CMS_HERO_SLIDES', 'HERO', 'Hero Banner Slides', heroSlides, 'PUBLISH')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D6B66B] hover:bg-[#c5a358] text-[#080808] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Publish Hero</span>
                  </button>
                </div>
              </div>

              {/* Responsive Live Preview */}
              {previewSlide && (
                <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#8F702E] flex items-center gap-1.5">
                        <Eye className="w-4 h-4" />
                        <span>
                          Live Hero Preview ({previewSlide.name || `Slide ${safeHeroPreviewIndex + 1}`}
                          {heroSlides.length > 1 ? ` · ${safeHeroPreviewIndex + 1}/${heroSlides.length}` : ''})
                        </span>
                      </span>
                      {heroSlides.length > 1 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FFFDF7] border border-[#D6B66B]/60 text-[#4A3E2D]">
                          {heroPreviewPaused || expandedSlideIdx !== null ? (
                            <>
                              <Lock className="w-3 h-3 text-[#8F702E]" />
                              <span>Locked (No Auto-Switch)</span>
                            </>
                          ) : (
                            <span>Auto 5s</span>
                          )}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {heroSlides.length > 1 && (
                        <div className="flex items-center gap-1 mr-1">
                          {heroSlides.map((s: any, sIdx: number) => (
                            <button
                              key={s.id || sIdx}
                              type="button"
                              onClick={() => {
                                setHeroPreviewIndex(sIdx);
                                setHeroPreviewPaused(true);
                              }}
                              className={`px-2 py-1 text-[10px] font-bold rounded border cursor-pointer ${
                                safeHeroPreviewIndex === sIdx
                                  ? 'bg-[#080808] text-[#E8CC86] border-[#080808]'
                                  : 'bg-[#FFFDF7] text-[#4A3E2D] border-[#EFE8D8] hover:border-[#D6B66B]'
                              }`}
                            >
                              #{sIdx + 1}
                            </button>
                          ))}
                          <button
                            type="button"
                            title={heroPreviewPaused ? 'Play Auto-Rotate Preview' : 'Pause Auto-Rotate Preview'}
                            onClick={() => setHeroPreviewPaused((p) => !p)}
                            disabled={expandedSlideIdx !== null}
                            className={`p-1.5 rounded border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              !heroPreviewPaused && expandedSlideIdx === null
                                ? 'bg-[#080808] text-[#E8CC86] border-[#080808]'
                                : 'border-[#EFE8D8] text-[#4A3E2D]'
                            }`}
                          >
                            {heroPreviewPaused || expandedSlideIdx !== null ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      )}
                      <button type="button" title="Desktop Preview" onClick={() => setHeroPreviewMode('desktop')} className={`p-1.5 rounded border cursor-pointer ${heroPreviewMode === 'desktop' ? 'bg-[#D6B66B] text-[#080808] border-[#B89545]' : 'border-[#EFE8D8]'}`}><Monitor className="w-4 h-4" /></button>
                      <button type="button" title="Tablet Preview" onClick={() => setHeroPreviewMode('tablet')} className={`p-1.5 rounded border cursor-pointer ${heroPreviewMode === 'tablet' ? 'bg-[#D6B66B] text-[#080808] border-[#B89545]' : 'border-[#EFE8D8]'}`}><Tablet className="w-4 h-4" /></button>
                      <button type="button" title="Mobile Preview" onClick={() => setHeroPreviewMode('mobile')} className={`p-1.5 rounded border cursor-pointer ${heroPreviewMode === 'mobile' ? 'bg-[#D6B66B] text-[#080808] border-[#B89545]' : 'border-[#EFE8D8]'}`}><Smartphone className="w-4 h-4" /></button>
                    </div>
                  </div>
                  <div
                    className={`mx-auto rounded-xl border border-[#EFE8D8] bg-[#FFFDF7] overflow-hidden luxury-root ${
                      heroPreviewMode === 'mobile'
                        ? 'max-w-[390px]'
                        : heroPreviewMode === 'tablet'
                          ? 'max-w-[820px]'
                          : 'w-full'
                    }`}
                  >
                    <HomepageHero
                      heroData={{
                        eyebrow: previewSlide.eyebrow || 'Giriraj City Garments',
                        titleLine1: previewSlide.heading || 'Crafted for Your',
                        titleAccent: previewSlide.titleAccent || 'Elegance.',
                        subtitle: previewSlide.subtitle || 'Discover exquisite ethnic wear, thoughtfully designed for every occasion, with craftsmanship in every stitch.',
                        imageUrl: previewSlide.desktopImage,
                        mobileImageUrl: previewSlide.mobileImage || previewSlide.desktopImage,
                        primaryCtaLabel: previewSlide.buttonText || 'Shop the Collection',
                        primaryCtaLink: previewSlide.buttonLink || '/collections',
                        secondaryCtaLabel: previewSlide.secondaryButtonText || 'Custom Tailoring',
                        secondaryCtaLink: previewSlide.secondaryButtonLink || '/custom-tailoring',
                        showSecondaryCta: previewSlide.showSecondaryCta !== false,
                        headingColor: previewSlide.headingColor || '#080808',
                        accentColor: previewSlide.accentColor || '#8F702E',
                        subtitleColor: previewSlide.subtitleColor || '#4A3E2D',
                        layoutMode: previewSlide.layoutMode || 'SPLIT_RIGHT',
                        textAlign: previewSlide.textAlign || 'left',
                        mobileTextAlign: previewSlide.mobileTextAlign || 'inherit',
                        textPosition: previewSlide.textPosition || 'center',
                        textScale: previewSlide.textScale || 'standard',
                        overlayOpacity: previewSlide.overlayOpacity ?? 52,
                        focalX: previewSlide.focalX ?? 68,
                        focalY: previewSlide.focalY ?? 12,
                        desktopZoom: previewSlide.desktopZoom ?? 100,
                        mobileFocalX: previewSlide.mobileFocalX ?? 50,
                        mobileFocalY: previewSlide.mobileFocalY ?? 15,
                        mobileZoom: previewSlide.mobileZoom ?? 100,
                      }}
                      slides={heroSlides.map((s: any) => ({
                        eyebrow: s.eyebrow || 'Giriraj City Garments',
                        titleLine1: s.heading || 'Crafted for Your',
                        titleAccent: s.titleAccent || 'Elegance.',
                        subtitle: s.subtitle || 'Discover exquisite ethnic wear, thoughtfully designed for every occasion, with craftsmanship in every stitch.',
                        imageUrl: s.desktopImage,
                        mobileImageUrl: s.mobileImage || s.desktopImage,
                        primaryCtaLabel: s.buttonText || 'Shop the Collection',
                        primaryCtaLink: s.buttonLink || '/collections',
                        secondaryCtaLabel: s.secondaryButtonText || 'Custom Tailoring',
                        secondaryCtaLink: s.secondaryButtonLink || '/custom-tailoring',
                        showSecondaryCta: s.showSecondaryCta !== false,
                        headingColor: s.headingColor || '#080808',
                        accentColor: s.accentColor || '#8F702E',
                        subtitleColor: s.subtitleColor || '#4A3E2D',
                        layoutMode: s.layoutMode || 'SPLIT_RIGHT',
                        textAlign: s.textAlign || 'left',
                        mobileTextAlign: s.mobileTextAlign || 'inherit',
                        textPosition: s.textPosition || 'center',
                        textScale: s.textScale || 'standard',
                        overlayOpacity: s.overlayOpacity ?? 52,
                        focalX: s.focalX ?? 68,
                        focalY: s.focalY ?? 12,
                        desktopZoom: s.desktopZoom ?? 100,
                        mobileFocalX: s.mobileFocalX ?? 50,
                        mobileFocalY: s.mobileFocalY ?? 15,
                        mobileZoom: s.mobileZoom ?? 100,
                      }))}
                      slideCount={heroSlides.length}
                      heroIndex={safeHeroPreviewIndex}
                      onSelectSlide={(nextIdx) => {
                        setHeroPreviewIndex(nextIdx);
                        setHeroPreviewPaused(true);
                      }}
                      onNavigate={() => {}}
                      previewMode={heroPreviewMode}
                      disableAutoPlay={heroPreviewPaused || expandedSlideIdx !== null}
                    />
                  </div>
                </div>
              )}

              {/* Collapsible Dropdown Slide Cards */}
              <div className="space-y-3">
                {heroSlides.map((slide, idx) => {
                  const isOpen = expandedSlideIdx === idx;
                  const modeLabelMap: Record<string, string> = {
                    SPLIT_RIGHT: 'Split · Text Left',
                    SPLIT_LEFT: 'Split · Image Left',
                    OVERLAY: 'Full Overlay',
                    GLASS_CARD: 'Glass Card',
                  };
                  const currentMode = slide.layoutMode || 'SPLIT_RIGHT';
                  const currentAlign = slide.textAlign || 'left';
                  const thumbSrc = slide.desktopImage || slide.mobileImage || '';

                  return (
                    <div
                      key={slide.id || idx}
                      className={`bg-white border rounded-[10px] overflow-hidden transition-colors ${
                        isOpen ? 'border-[#D6B66B] shadow-sm' : 'border-[#EFE8D8] hover:border-[#D6B66B]/70'
                      }`}
                    >
                      {/* Compact Dropdown Header Row */}
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          const nextOpen = isOpen ? null : idx;
                          setExpandedSlideIdx(nextOpen);
                          setHeroPreviewIndex(idx);
                          setHeroPreviewPaused(true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            const nextOpen = isOpen ? null : idx;
                            setExpandedSlideIdx(nextOpen);
                            setHeroPreviewIndex(idx);
                            setHeroPreviewPaused(true);
                          }
                        }}
                        className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none ${
                          isOpen ? 'bg-[#FFFDF7] border-b border-[#EFE8D8]' : 'bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-14 h-10 rounded-md overflow-hidden border border-[#EFE8D8] bg-[#FAF4EB] shrink-0 flex items-center justify-center">
                            {thumbSrc ? (
                              <img src={thumbSrc} alt={slide.name || `Slide ${idx + 1}`} className="w-full h-full object-cover" />
                            ) : (
                              <span className="font-luxury-serif text-[11px] font-bold text-[#8F702E]">GCG</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#080808] text-[#E8CC86]">#{idx + 1}</span>
                              <span className="font-bold text-sm text-[#080808] truncate">{slide.name || `Slide ${idx + 1}`}</span>
                              <span
                                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                  (slide.status || 'PUBLISHED') === 'PUBLISHED'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}
                              >
                                {slide.status || 'PUBLISHED'}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#4A3E2D] truncate mt-0.5">
                              {slide.heading || 'Untitled'} {slide.titleAccent ? `· ${slide.titleAccent}` : ''} · {modeLabelMap[currentMode] || currentMode} · Align: {currentAlign}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            title="Move Up"
                            onClick={() => {
                              const moved = moveItem(heroSlides, idx, -1).map((s, i) => ({ ...s, sortOrder: i }));
                              setHeroSlides(moved);
                              if (isOpen && idx > 0) setExpandedSlideIdx(idx - 1);
                            }}
                            className="p-1.5 border border-[#EFE8D8] hover:border-[#D6B66B] rounded cursor-pointer bg-white"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Move Down"
                            onClick={() => {
                              const moved = moveItem(heroSlides, idx, 1).map((s, i) => ({ ...s, sortOrder: i }));
                              setHeroSlides(moved);
                              if (isOpen && idx < heroSlides.length - 1) setExpandedSlideIdx(idx + 1);
                            }}
                            className="p-1.5 border border-[#EFE8D8] hover:border-[#D6B66B] rounded cursor-pointer bg-white"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          {heroSlides.length > 1 && (
                            <button
                              type="button"
                              title="Delete Slide"
                              onClick={() => {
                                setHeroSlides(heroSlides.filter((_, i) => i !== idx));
                                if (expandedSlideIdx === idx) setExpandedSlideIdx(null);
                                else if (expandedSlideIdx !== null && expandedSlideIdx > idx) setExpandedSlideIdx(expandedSlideIdx - 1);
                              }}
                              className="p-1.5 border border-red-200 text-red-600 hover:bg-red-50 rounded cursor-pointer bg-white"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const nextOpen = isOpen ? null : idx;
                              setExpandedSlideIdx(nextOpen);
                              setHeroPreviewIndex(idx);
                              setHeroPreviewPaused(true);
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-[11px] font-bold uppercase cursor-pointer border ${
                              isOpen
                                ? 'bg-[#080808] text-[#E8CC86] border-[#080808]'
                                : 'bg-[#FFFDF7] text-[#080808] border-[#D6B66B]'
                            }`}
                          >
                            <span>{isOpen ? 'Close' : 'Edit'}</span>
                            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {/* Expanded Dropdown Editor Body */}
                      {isOpen && (
                        <div className="p-5 space-y-4">
                          {/* Row 1: Slide Name & Status */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2 space-y-1">
                              <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Slide Label</label>
                              <input
                                type="text"
                                value={slide.name || ''}
                                onChange={(e) => updateHeroSlide(idx, { name: e.target.value })}
                                placeholder="e.g. Primary Atelier Hero"
                                className="w-full px-3 py-2 text-xs font-semibold text-[#080808] border border-[#EFE8D8] rounded-lg"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Status</label>
                              <select
                                value={slide.status || 'PUBLISHED'}
                                onChange={(e) => updateHeroSlide(idx, { status: e.target.value })}
                                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg bg-white"
                              >
                                <option value="PUBLISHED">Published</option>
                                <option value="DRAFT">Draft</option>
                                <option value="SCHEDULED">Scheduled</option>
                                <option value="ARCHIVED">Archived</option>
                              </select>
                            </div>
                          </div>

                          {/* Row 2: Dynamic Layout Mode & Text Alignment Controls */}
                          <div className="p-3.5 rounded-lg bg-[#FFFDF7] border border-[#D6B66B]/60 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-[#8F702E]">
                                Dynamic Layout Mode &amp; Text Alignment
                              </span>
                              <span className="text-[10.5px] text-[#4A3E2D]">Updates live preview instantly without switching slides</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                              {/* Layout Mode */}
                              <div className="space-y-1 min-w-0">
                                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D]">Hero Mode</label>
                                <select
                                  value={slide.layoutMode || 'SPLIT_RIGHT'}
                                  onChange={(e) => updateHeroSlide(idx, { layoutMode: e.target.value })}
                                  className="w-full px-2.5 py-1.5 text-xs border border-[#EFE8D8] rounded-lg bg-white font-semibold"
                                >
                                  <option value="SPLIT_RIGHT">Editorial Split (Text Left)</option>
                                  <option value="SPLIT_LEFT">Reverse Split (Image Left)</option>
                                  <option value="OVERLAY">Full-Bleed Overlay</option>
                                  <option value="GLASS_CARD">Floating Glass Card</option>
                                </select>
                              </div>

                              {/* Desktop Text Alignment */}
                              <div className="space-y-1 min-w-0">
                                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D]">Desktop Text Align</label>
                                <div className="grid grid-cols-3 gap-1">
                                  {(
                                    [
                                      { val: 'left', icon: AlignLeft, label: 'Left' },
                                      { val: 'center', icon: AlignCenter, label: 'Center' },
                                      { val: 'right', icon: AlignRight, label: 'Right' },
                                    ] as const
                                  ).map(({ val, icon: Icon, label }) => (
                                    <button
                                      key={val}
                                      type="button"
                                      title={label}
                                      onClick={() => updateHeroSlide(idx, { textAlign: val })}
                                      className={`py-1.5 rounded-lg border flex items-center justify-center gap-1 text-[10.5px] font-bold cursor-pointer ${
                                        (slide.textAlign || 'left') === val
                                          ? 'bg-[#080808] text-[#E8CC86] border-[#080808]'
                                          : 'bg-white text-[#4A3E2D] border-[#EFE8D8] hover:border-[#D6B66B]'
                                      }`}
                                    >
                                      <Icon className="w-3.5 h-3.5" />
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Mobile Text Alignment */}
                              <div className="space-y-1 min-w-0">
                                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D]">Mobile Text Align</label>
                                <select
                                  value={slide.mobileTextAlign || 'inherit'}
                                  onChange={(e) => {
                                    updateHeroSlide(idx, { mobileTextAlign: e.target.value });
                                    setHeroPreviewMode('mobile');
                                  }}
                                  className="w-full px-2.5 py-1.5 text-xs border border-[#EFE8D8] rounded-lg bg-white"
                                >
                                  <option value="inherit">Match Desktop</option>
                                  <option value="left">Left</option>
                                  <option value="center">Center</option>
                                  <option value="right">Right</option>
                                </select>
                              </div>

                              {/* Vertical Position & Text Scale */}
                              <div className="grid grid-cols-2 gap-2 min-w-0">
                                <div className="space-y-1 min-w-0">
                                  <label className="block text-[10px] font-bold uppercase text-[#4A3E2D]">Position</label>
                                  <select
                                    value={slide.textPosition || 'center'}
                                    onChange={(e) => updateHeroSlide(idx, { textPosition: e.target.value })}
                                    className="w-full px-2 py-1.5 text-xs border border-[#EFE8D8] rounded-lg bg-white"
                                  >
                                    <option value="top">Top</option>
                                    <option value="center">Middle</option>
                                    <option value="bottom">Bottom</option>
                                  </select>
                                </div>
                                <div className="space-y-1 min-w-0">
                                  <label className="block text-[10px] font-bold uppercase text-[#4A3E2D]">Size</label>
                                  <select
                                    value={slide.textScale || 'standard'}
                                    onChange={(e) => updateHeroSlide(idx, { textScale: e.target.value })}
                                    className="w-full px-2 py-1.5 text-xs border border-[#EFE8D8] rounded-lg bg-white"
                                  >
                                    <option value="compact">Compact</option>
                                    <option value="standard">Standard</option>
                                    <option value="editorial">Editorial</option>
                                  </select>
                                </div>
                              </div>
                            </div>

                            {(slide.layoutMode === 'OVERLAY' || slide.layoutMode === 'GLASS_CARD') && (
                              <div className="pt-1 max-w-xs space-y-1">
                                <div className="flex items-center justify-between text-[11px] font-semibold text-[#4A3E2D]">
                                  <span>Overlay Scrim Darkness</span>
                                  <span>{slide.overlayOpacity ?? 52}%</span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={90}
                                  value={slide.overlayOpacity ?? 52}
                                  onChange={(e) => updateHeroSlide(idx, { overlayOpacity: Number(e.target.value) })}
                                  className="w-full min-w-0 accent-[#8F702E] cursor-pointer"
                                />
                              </div>
                            )}
                          </div>

                          {/* Row 3: Banner Images */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5 min-w-0">
                              <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Desktop Banner Image</label>
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={slide.desktopImage || ''}
                                  onChange={(e) => updateHeroSlide(idx, { desktopImage: e.target.value })}
                                  placeholder="Select from Backblaze Media Library..."
                                  className="flex-1 min-w-0 px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPicker('HERO_BANNER', `Select Desktop Hero Image (${slide.name})`, (asset) => {
                                      updateHeroSlide(idx, { desktopImage: asset.url });
                                    })
                                  }
                                  className="px-3 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold rounded-lg cursor-pointer shrink-0"
                                >
                                  Change Image
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1.5 min-w-0">
                              <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Mobile Banner Image</label>
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={slide.mobileImage || ''}
                                  onChange={(e) => updateHeroSlide(idx, { mobileImage: e.target.value })}
                                  placeholder="Optional mobile crop (defaults to desktop)"
                                  className="flex-1 min-w-0 px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPicker('HERO_BANNER', `Select Mobile Hero Image (${slide.name})`, (asset) => {
                                      updateHeroSlide(idx, { mobileImage: asset.url });
                                    })
                                  }
                                  className="px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] text-[#080808] text-xs font-bold rounded-lg cursor-pointer shrink-0"
                                >
                                  Change Image
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Row 4: Text Copy */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Eyebrow Text</label>
                              <input
                                type="text"
                                value={slide.eyebrow || ''}
                                onChange={(e) => updateHeroSlide(idx, { eyebrow: e.target.value })}
                                placeholder="Giriraj City Garments"
                                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Main Heading</label>
                              <input
                                type="text"
                                value={slide.heading || ''}
                                onChange={(e) => updateHeroSlide(idx, { heading: e.target.value })}
                                placeholder="e.g. Elegance in"
                                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Gold Accent Text</label>
                              <input
                                type="text"
                                value={slide.titleAccent || ''}
                                onChange={(e) => updateHeroSlide(idx, { titleAccent: e.target.value })}
                                placeholder="e.g. Every Stitch"
                                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Subtitle</label>
                            <input
                              type="text"
                              value={slide.subtitle || ''}
                              onChange={(e) => updateHeroSlide(idx, { subtitle: e.target.value })}
                              placeholder="Discover exquisite ethnic wear, thoughtfully designed for every occasion..."
                              className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
                            />
                          </div>

                          {/* Row 5: Buttons & Destinations */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Primary Button Text</label>
                              <input
                                type="text"
                                value={slide.buttonText || ''}
                                onChange={(e) => updateHeroSlide(idx, { buttonText: e.target.value })}
                                placeholder="e.g. Shop the Collection"
                                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Primary Button Destination</label>
                              <select
                                value={slide.buttonLink || '/collections'}
                                onChange={(e) => updateHeroSlide(idx, { buttonLink: e.target.value })}
                                className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg bg-white"
                              >
                                <optgroup label="Storefront Pages">
                                  <option value="/collections">All Collections (/collections)</option>
                                  <option value="/shop">Shop All Products (/shop)</option>
                                  <option value="/custom-tailoring">Custom Tailoring (/custom-tailoring)</option>
                                  <option value="/about">Our Story (/about)</option>
                                  <option value="/contact">Contact (/contact)</option>
                                  <option value="/faq">FAQ (/faq)</option>
                                </optgroup>
                                {categories.length > 0 && (
                                  <optgroup label="Website Categories (Dynamic)">
                                    {categories.map((cat: any) => {
                                      const catName = cat.name || cat.title || '';
                                      if (!catName) return null;
                                      return (
                                        <option key={cat.categoryId || cat.id || catName} value={`category:${catName}`}>
                                          Category: {catName}
                                        </option>
                                      );
                                    })}
                                  </optgroup>
                                )}
                                {collections.length > 0 && (
                                  <optgroup label="Collections (Dynamic)">
                                    {collections.map((col: any) => {
                                      const slug = col.slug || col.id || '';
                                      const label = col.title || col.name || slug;
                                      if (!slug) return null;
                                      return (
                                        <option key={col.collectionId || slug} value={`collection:${slug}`}>
                                          Collection: {label}
                                        </option>
                                      );
                                    })}
                                  </optgroup>
                                )}
                              </select>
                            </div>
                          </div>

                          {/* Row 6: Font Color Pickers */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]">
                            {(
                              [
                                { field: 'headingColor', label: 'Heading Colour', fallback: '#080808' },
                                { field: 'accentColor', label: 'Accent / Eyebrow Colour', fallback: '#8F702E' },
                                { field: 'subtitleColor', label: 'Subtitle Colour', fallback: '#4A3E2D' },
                              ] as const
                            ).map((item) => {
                              const currentVal = slide[item.field] || item.fallback;
                              return (
                                <div key={item.field} className="space-y-1.5 min-w-0">
                                  <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">
                                    {item.label}
                                  </label>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <input
                                      type="color"
                                      value={currentVal}
                                      onChange={(e) => updateHeroSlide(idx, { [item.field]: e.target.value })}
                                      className="w-8 h-8 p-0.5 rounded border border-[#D6B66B] bg-white cursor-pointer shrink-0"
                                    />
                                    <input
                                      type="text"
                                      value={currentVal}
                                      onChange={(e) => updateHeroSlide(idx, { [item.field]: e.target.value })}
                                      className="w-20 px-2 py-1 text-[11px] font-mono border border-[#EFE8D8] rounded bg-white"
                                    />
                                    <div className="flex items-center gap-1">
                                      {['#080808', '#FFFDF7', '#8F702E', '#E8CC86', '#B42335', '#105C3B'].map((swatch) => (
                                        <button
                                          key={swatch}
                                          type="button"
                                          title={swatch}
                                          onClick={() => updateHeroSlide(idx, { [item.field]: swatch })}
                                          style={{ backgroundColor: swatch }}
                                          className={`w-4 h-4 rounded-full border cursor-pointer ${
                                            currentVal.toLowerCase() === swatch.toLowerCase()
                                              ? 'ring-2 ring-[#D6B66B] border-white'
                                              : 'border-[#D6B66B]/60'
                                          }`}
                                        />
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Row 7: Desktop & Mobile Image Alignment (Cleanly Stacked Sliders — Zero Overflow) */}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            <div className="p-3.5 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8] space-y-3 text-xs min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold uppercase tracking-wider text-[#8F702E] flex items-center gap-1.5">
                                  <Monitor className="w-3.5 h-3.5" />
                                  <span>Desktop Image Alignment</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateHeroSlide(idx, { focalX: 65, focalY: 15, desktopZoom: 100 });
                                    setHeroPreviewMode('desktop');
                                  }}
                                  className="text-[11px] font-semibold text-[#4A3E2D] hover:text-[#080808] underline cursor-pointer"
                                >
                                  Reset Desktop
                                </button>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#4A3E2D]">
                                    <span>X Pos</span>
                                    <span>{slide.focalX ?? 50}%</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={slide.focalX ?? 50}
                                    onChange={(e) => {
                                      updateHeroSlide(idx, { focalX: Number(e.target.value) });
                                      setHeroPreviewMode('desktop');
                                    }}
                                    className="w-full min-w-0 accent-[#8F702E] cursor-pointer"
                                  />
                                </div>
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#4A3E2D]">
                                    <span>Y Pos</span>
                                    <span>{slide.focalY ?? 20}%</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={slide.focalY ?? 20}
                                    onChange={(e) => {
                                      updateHeroSlide(idx, { focalY: Number(e.target.value) });
                                      setHeroPreviewMode('desktop');
                                    }}
                                    className="w-full min-w-0 accent-[#8F702E] cursor-pointer"
                                  />
                                </div>
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#4A3E2D]">
                                    <span>Zoom</span>
                                    <span>{slide.desktopZoom ?? 100}%</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={100}
                                    max={145}
                                    value={slide.desktopZoom ?? 100}
                                    onChange={(e) => {
                                      updateHeroSlide(idx, { desktopZoom: Number(e.target.value) });
                                      setHeroPreviewMode('desktop');
                                    }}
                                    className="w-full min-w-0 accent-[#8F702E] cursor-pointer"
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="p-3.5 rounded-lg bg-[#FFFDF7] border border-[#D6B66B]/60 space-y-3 text-xs min-w-0">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold uppercase tracking-wider text-[#080808] flex items-center gap-1.5">
                                  <Smartphone className="w-3.5 h-3.5 text-[#8F702E]" />
                                  <span>Mobile Image Alignment &amp; Zoom</span>
                                </span>
                                <div className="flex flex-wrap gap-1">
                                  {[
                                    { label: 'Top', x: 50, y: 10 },
                                    { label: 'Center', x: 50, y: 50 },
                                    { label: 'Bottom', x: 50, y: 90 },
                                    { label: 'Left', x: 20, y: 20 },
                                    { label: 'Right', x: 80, y: 20 },
                                  ].map((preset) => (
                                    <button
                                      key={preset.label}
                                      type="button"
                                      onClick={() => {
                                        updateHeroSlide(idx, { mobileFocalX: preset.x, mobileFocalY: preset.y });
                                        setHeroPreviewMode('mobile');
                                      }}
                                      className="px-2 py-0.5 rounded border border-[#D6B66B]/60 bg-white hover:bg-[#080808] hover:text-[#E8CC86] text-[10px] font-bold cursor-pointer transition-colors"
                                    >
                                      {preset.label}
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateHeroSlide(idx, { mobileFocalX: 50, mobileFocalY: 15, mobileZoom: 100 });
                                      setHeroPreviewMode('mobile');
                                    }}
                                    className="px-2 py-0.5 rounded text-[10px] font-semibold text-[#4A3E2D] underline cursor-pointer"
                                  >
                                    Reset
                                  </button>
                                </div>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#4A3E2D]">
                                    <span>X Pos</span>
                                    <span>{slide.mobileFocalX ?? 50}%</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={slide.mobileFocalX ?? 50}
                                    onChange={(e) => {
                                      updateHeroSlide(idx, { mobileFocalX: Number(e.target.value) });
                                      setHeroPreviewMode('mobile');
                                    }}
                                    className="w-full min-w-0 accent-[#8F702E] cursor-pointer"
                                  />
                                </div>
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#4A3E2D]">
                                    <span>Y Pos</span>
                                    <span>{slide.mobileFocalY ?? 15}%</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={slide.mobileFocalY ?? 15}
                                    onChange={(e) => {
                                      updateHeroSlide(idx, { mobileFocalY: Number(e.target.value) });
                                      setHeroPreviewMode('mobile');
                                    }}
                                    className="w-full min-w-0 accent-[#8F702E] cursor-pointer"
                                  />
                                </div>
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#4A3E2D]">
                                    <span>Zoom</span>
                                    <span>{slide.mobileZoom ?? 100}%</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={100}
                                    max={145}
                                    value={slide.mobileZoom ?? 100}
                                    onChange={(e) => {
                                      updateHeroSlide(idx, { mobileZoom: Number(e.target.value) });
                                      setHeroPreviewMode('mobile');
                                    }}
                                    className="w-full min-w-0 accent-[#8F702E] cursor-pointer"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Row 8: Optional Schedule Window */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Schedule Start Date (Optional)</label>
                              <input
                                type="date"
                                value={slide.startDate || ''}
                                onChange={(e) => updateHeroSlide(idx, { startDate: e.target.value })}
                                className="w-full px-3 py-1.5 text-xs border border-[#EFE8D8] rounded-lg"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[10.5px] font-bold uppercase text-[#4A3E2D]">Schedule End Date (Optional)</label>
                              <input
                                type="date"
                                value={slide.endDate || ''}
                                onChange={(e) => updateHeroSlide(idx, { endDate: e.target.value })}
                                className="w-full px-3 py-1.5 text-xs border border-[#EFE8D8] rounded-lg"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. CATEGORY MANAGER */}
          {activeTab === 'CATEGORIES' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-3">
                <h2 className="font-luxury-serif text-xl text-[#080808]">Add New Website Category</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input type="text" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="Category Name (e.g. Bridal Lehenga)" className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg" />
                  <input type="text" value={newCatSub} onChange={(e) => setNewCatSub(e.target.value)} placeholder="Short Subtitle" className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg" />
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
                    className="px-4 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    + Add Category
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categories.map((cat, idx) => (
                  <div key={cat.id} className="bg-white border border-[#EFE8D8] rounded-[8px] p-4 flex gap-4 items-start">
                    <div className="w-20 aspect-[3/4] bg-[#F5EBD0] border border-[#EFE8D8] rounded overflow-hidden shrink-0">
                      {cat.image && <img src={cat.image} alt={cat.name} className="w-full h-full object-cover object-top" />}
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-sm text-[#080808] truncate">{cat.name}</p>
                        <span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded ${cat.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-[#F5EBD0] text-[#080808]'}`}>
                          {cat.isActive ? 'Active' : 'Archived'}
                        </span>
                      </div>
                      <p className="text-xs text-[#4A3E2D] truncate">{cat.subtitle || 'No subtitle'} · {cat.productCount || 0} products</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const nextName = window.prompt('Edit category name:', cat.name);
                            if (nextName === null || !nextName.trim()) return;
                            const nextSubtitle = window.prompt('Edit category subtitle:', cat.subtitle || '') ?? (cat.subtitle || '');
                            const res = await fetch(`/api/admin/categories/${encodeURIComponent(cat.id)}`, {
                              method: 'PUT',
                              headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                              credentials: 'include',
                              body: JSON.stringify({ name: nextName.trim(), subtitle: nextSubtitle.trim() }),
                            });
                            if (res.ok) {
                              setToast({ type: 'ok', text: `Category "${nextName.trim()}" updated.` });
                              await loadAll();
                            }
                          }}
                          className="px-2.5 py-1 border border-[#D6B66B] bg-[#FFFDF7] text-[#080808] text-[11px] font-semibold rounded cursor-pointer"
                        >
                          Edit
                        </button>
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
                          className="px-2.5 py-1 bg-[#D6B66B] text-[#080808] text-[11px] font-semibold rounded cursor-pointer"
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
                          className="px-2.5 py-1 border border-[#EFE8D8] text-[11px] font-semibold rounded cursor-pointer inline-flex items-center gap-1"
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
                          className="p-1 border border-[#EFE8D8] rounded cursor-pointer"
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
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-3">
                <h2 className="font-luxury-serif text-xl text-[#080808]">Create Collection</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input type="text" value={newColName} onChange={(e) => setNewColName(e.target.value)} placeholder="Collection Name (e.g. Festive Bridal)" className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg" />
                  <input type="text" value={newColDesc} onChange={(e) => setNewColDesc(e.target.value)} placeholder="Description" className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg" />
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
                    className="px-4 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    + Create Collection
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {collections.map((col) => (
                  <div key={col.id} className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 flex flex-wrap gap-4 items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-20 bg-[#F5EBD0] border border-[#EFE8D8] rounded overflow-hidden">
                        {col.coverImage && <img src={col.coverImage} alt={col.name} className="w-full h-full object-cover" />}
                      </div>
                      <div>
                        <p className="font-bold text-sm text-[#080808]">{col.name}</p>
                        <p className="text-xs text-[#4A3E2D]">/{col.slug} · {(col.products || []).length} linked products</p>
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
                        className="px-3 py-1.5 bg-[#D6B66B] text-[#080808] text-xs font-bold rounded-lg cursor-pointer"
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
                          className="px-2.5 py-1.5 text-xs border border-[#EFE8D8] rounded-lg"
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
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8D8] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#080808]">Promotional Banner Manager</h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPromotions([
                        ...promotions,
                        { id: `promo-${Date.now()}`, title: 'Festive Collection Launch', subtitle: 'Flat complimentary custom blouse fitting', image: '', ctaText: 'Shop Now', ctaLink: '/shop', location: 'homepage', startDate: '', endDate: '', displayOrder: promotions.length, status: 'PUBLISHED' },
                      ])
                    }
                    className="px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    + Add Promotion
                  </button>
                  <button
                    type="button"
                    onClick={() => saveContentKey('CMS_PROMO_BANNERS', 'PROMOTIONS', 'Promotional Banners', promotions, 'PUBLISH')}
                    className="px-4 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    Publish Promotions
                  </button>
                </div>
              </div>
              {promotions.length === 0 ? (
                <p className="text-xs text-[#4A3E2D]">No promotional banners configured. Click "+ Add Promotion" to create one.</p>
              ) : (
                promotions.map((pr, idx) => (
                  <div key={pr.id} className="p-4 border border-[#EFE8D8] bg-[#FFFDF7]/50 rounded-lg grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input type="text" value={pr.title || ''} onChange={(e) => { const n = [...promotions]; n[idx] = { ...n[idx], title: e.target.value }; setPromotions(n); }} placeholder="Heading" className="px-3 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded" />
                    <input type="text" value={pr.subtitle || ''} onChange={(e) => { const n = [...promotions]; n[idx] = { ...n[idx], subtitle: e.target.value }; setPromotions(n); }} placeholder="Subtitle" className="px-3 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded" />
                    <div className="flex gap-2">
                      <select value={pr.location || 'homepage'} onChange={(e) => { const n = [...promotions]; n[idx] = { ...n[idx], location: e.target.value }; setPromotions(n); }} className="px-2 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded">
                        <option value="homepage">Homepage</option>
                        <option value="category">Category Pages</option>
                        <option value="collection">Collection Pages</option>
                        <option value="product">Product Sections</option>
                      </select>
                      <button type="button" onClick={() => openPicker('PROMO_BANNER', 'Select Promo Image', (a) => { const n = [...promotions]; n[idx] = { ...n[idx], image: a.url }; setPromotions(n); })} className="px-2.5 py-1.5 bg-[#D6B66B] text-[#080808] text-xs rounded cursor-pointer">Image</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 7. EDITORIAL MANAGER */}
          {activeTab === 'EDITORIALS' && (
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8D8] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#080808]">Editorial &amp; Brand Story Manager</h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEditorials([
                        ...editorials,
                        { id: `ed-${Date.now()}`, title: 'Heritage Bridal Silk Craft', subtitle: 'Inside our stitching atelier', description: '', mainImage: '', ctaLink: '/about', displayOrder: editorials.length, status: 'PUBLISHED' },
                      ])
                    }
                    className="px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    + Add Editorial
                  </button>
                  <button
                    type="button"
                    onClick={() => saveContentKey('CMS_EDITORIALS', 'EDITORIAL', 'Editorial Stories', editorials, 'PUBLISH')}
                    className="px-4 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase rounded-lg cursor-pointer"
                  >
                    Publish Editorials
                  </button>
                </div>
              </div>
              {editorials.map((ed, idx) => (
                <div key={ed.id} className="p-4 border border-[#EFE8D8] bg-[#FFFDF7]/50 rounded-lg space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input type="text" value={ed.title || ''} onChange={(e) => { const n = [...editorials]; n[idx] = { ...n[idx], title: e.target.value }; setEditorials(n); }} placeholder="Editorial Title" className="px-3 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded" />
                    <input type="text" value={ed.subtitle || ''} onChange={(e) => { const n = [...editorials]; n[idx] = { ...n[idx], subtitle: e.target.value }; setEditorials(n); }} placeholder="Subtitle" className="px-3 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded" />
                  </div>
                  <div className="flex gap-2">
                    <input type="text" value={ed.mainImage || ''} onChange={(e) => { const n = [...editorials]; n[idx] = { ...n[idx], mainImage: e.target.value }; setEditorials(n); }} placeholder="Main Image URL" className="flex-1 px-3 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded" />
                    <button type="button" onClick={() => openPicker('EDITORIAL', 'Select Editorial Image', (a) => { const n = [...editorials]; n[idx] = { ...n[idx], mainImage: a.url }; setEditorials(n); })} className="px-3 py-1.5 bg-[#D6B66B] text-[#080808] text-xs rounded cursor-pointer">Change Image</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 8. ANNOUNCEMENT MANAGER */}
          {activeTab === 'ANNOUNCEMENTS' && (
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#080808]">Announcement Bar Manager</h2>
                <button
                  type="button"
                  onClick={() => saveContentKey('CMS_ANNOUNCEMENTS', 'ANNOUNCEMENTS', 'Announcements', announcements, 'PUBLISH')}
                  className="px-4 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase rounded-lg cursor-pointer"
                >
                  Publish Announcements
                </button>
              </div>
              {announcements.map((ann, idx) => (
                <div key={ann.id} className="p-4 border border-[#EFE8D8] bg-[#FFFDF7]/50 rounded-lg grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input type="text" value={ann.text || ''} onChange={(e) => { const n = [...announcements]; n[idx] = { ...n[idx], text: e.target.value }; setAnnouncements(n); }} className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-[#EFE8D8] rounded" />
                  <input type="text" value={ann.link || ''} onChange={(e) => { const n = [...announcements]; n[idx] = { ...n[idx], link: e.target.value }; setAnnouncements(n); }} placeholder="Destination Link (/shop)" className="px-3 py-2 text-xs bg-white border border-[#EFE8D8] rounded" />
                </div>
              ))}
            </div>
          )}

          {/* 9. NAVIGATION MANAGER */}
          {activeTab === 'NAVIGATION' && (
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#080808]">Navigation Manager</h2>
                <button
                  type="button"
                  onClick={() => saveContentKey('CMS_NAVIGATION', 'NAVIGATION', 'Primary Navigation', navigation, 'PUBLISH')}
                  className="px-4 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase rounded-lg cursor-pointer"
                >
                  Publish Navigation
                </button>
              </div>
              {navigation.map((nav, idx) => (
                <div key={nav.id} className="p-3 border border-[#EFE8D8] bg-[#FFFDF7]/50 rounded-lg flex flex-wrap items-center gap-2.5">
                  <input type="checkbox" checked={nav.enabled !== false} onChange={(e) => { const n = [...navigation]; n[idx] = { ...n[idx], enabled: e.target.checked }; setNavigation(n); }} />
                  <input type="text" value={nav.label || ''} onChange={(e) => { const n = [...navigation]; n[idx] = { ...n[idx], label: e.target.value }; setNavigation(n); }} className="px-2.5 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded" />
                  <input type="text" value={nav.href || ''} onChange={(e) => { const n = [...navigation]; n[idx] = { ...n[idx], href: e.target.value }; setNavigation(n); }} className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded" />
                  <button type="button" onClick={() => setNavigation(moveItem(navigation, idx, -1).map((x, i) => ({ ...x, sortOrder: i })))} className="p-1 border border-[#EFE8D8] bg-white rounded cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setNavigation(moveItem(navigation, idx, 1).map((x, i) => ({ ...x, sortOrder: i })))} className="p-1 border border-[#EFE8D8] bg-white rounded cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          )}

          {/* 10. CENTRAL MEDIA LIBRARY */}
          {activeTab === 'MEDIA_LIBRARY' && (
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE8D8] pb-3">
                <div>
                  <h2 className="font-luxury-serif text-xl text-[#080808]">Central Media Library ({filteredMedia.length})</h2>
                  <p className="text-xs text-[#4A3E2D]">Shows migrated MariaDB assets, product images, and discovered static storefront assets with SHA-256 deduplication.</p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase rounded-lg cursor-pointer">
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
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
                />
                <select value={mediaCategoryFilter} onChange={(e) => setMediaCategoryFilter(e.target.value)} className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg">
                  <option value="ALL">All Categories</option>
                  <option value="HERO_BANNER">Hero Banners</option>
                  <option value="CATEGORY_BANNER">Category Banners</option>
                  <option value="COLLECTION_COVER">Collection Covers</option>
                  <option value="CATALOG_PRODUCT">Catalog Products</option>
                  <option value="ORDER_REFERENCE">Order References</option>
                  <option value="BRAND_ASSET">Brand Assets</option>
                </select>
                <button type="button" onClick={() => setMediaViewMode(mediaViewMode === 'grid' ? 'list' : 'grid')} className="px-3 py-2 border border-[#EFE8D8] text-xs font-semibold rounded-lg cursor-pointer">
                  {mediaViewMode === 'grid' ? 'List View' : 'Grid View'}
                </button>
              </div>

              <div className={mediaViewMode === 'grid' ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4' : 'space-y-2'}>
                {filteredMedia.map((m) => (
                  <div key={m.fileId} className={`border border-[#EFE8D8] rounded-lg overflow-hidden bg-[#FFFDF7] ${mediaViewMode === 'list' ? 'flex items-center gap-4 p-2.5' : ''}`}>
                    <div className={`${mediaViewMode === 'list' ? 'w-16 h-16 shrink-0 rounded' : 'aspect-[4/3]'} bg-[#F5EBD0] overflow-hidden`}>
                      <img src={m.url} alt={m.altText || m.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-2.5 flex-1 min-w-0 space-y-1">
                      <p className="text-xs font-bold text-[#080808] truncate">{m.title || m.originalFilename}</p>
                      <p className="text-[10px] text-[#4A3E2D] uppercase truncate">{m.category} · {(m.fileSize / 1024).toFixed(0)} KB · {m.visibility}</p>
                      {Array.isArray(m.usageRefs) && m.usageRefs.length > 0 && (
                        <p className="text-[10px] text-[#8F702E] truncate">Used in: {m.usageRefs.map((u) => u.label).join(', ')}</p>
                      )}
                      <div className="flex gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(m.url);
                            setToast({ type: 'ok', text: `Copied ${m.url}` });
                          }}
                          className="p-1 border border-[#EFE8D8] bg-white rounded text-[10px] cursor-pointer"
                          title="Copy media URL"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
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
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 11. SEO MANAGER */}
          {activeTab === 'SEO' && (
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#080808]">Page-Level SEO Manager</h2>
                <button
                  type="button"
                  onClick={() => saveContentKey('CMS_SEO_PAGES', 'SEO', 'Page SEO Overrides', seoPages, 'PUBLISH')}
                  className="px-4 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase rounded-lg cursor-pointer"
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
                  className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
                />
                <input
                  type="text"
                  value={seoPages.homeDescription || ''}
                  onChange={(e) => setSeoPages({ ...seoPages, homeDescription: e.target.value })}
                  placeholder="Homepage Meta Description"
                  className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
            </div>
          )}

          {/* 12. WEBSITE SETTINGS */}
          {activeTab === 'SETTINGS' && (
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
                <h2 className="font-luxury-serif text-xl text-[#080808]">Website Settings</h2>
                <button
                  type="button"
                  onClick={() => saveContentKey('CMS_WEBSITE_SETTINGS', 'SETTINGS', 'Website Settings', settings, 'PUBLISH')}
                  className="px-4 py-2 bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase rounded-lg cursor-pointer"
                >
                  Save Settings
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input type="text" value={settings.siteName || ''} onChange={(e) => setSettings({ ...settings, siteName: e.target.value })} placeholder="Storefront Name" className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg" />
                <input type="text" value={settings.tagline || ''} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} placeholder="Brand Tagline" className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg" />
                <input type="text" value={settings.supportPhone || ''} onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })} placeholder="Support Phone" className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg" />
                <input type="text" value={settings.supportEmail || ''} onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })} placeholder="Support Email" className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg" />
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
