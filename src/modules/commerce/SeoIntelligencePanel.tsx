import React, { useEffect, useState } from 'react';
import {
  Search,
  Globe,
  Sparkles,
  FileText,
  Tag,
  BarChart3,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Save,
  RefreshCw,
} from 'lucide-react';

type SubTab = 'OVERVIEW' | 'KEYWORDS' | 'PAGES' | 'SYNONYMS' | 'ANALYTICS' | 'FEEDS';

interface KeywordEntry {
  keyword: string;
  cluster: string;
  intent: string;
  relatedCategory?: string;
  targetUrl: string;
  priority: string;
  searchVolume: number | null;
  keywordDifficulty: number | null;
}

interface PageSeoEntry {
  id: string;
  pageType: string;
  url: string;
  seoTitle: string;
  metaDescription: string;
  primaryKeyword?: string;
  canonicalUrl?: string;
  status: 'DRAFT' | 'PUBLISHED';
}

interface SynonymGroup {
  term: string;
  aliases: string[];
}

export const SeoIntelligencePanel: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('OVERVIEW');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [overview, setOverview] = useState<any>(null);
  const [keywords, setKeywords] = useState<KeywordEntry[]>([]);
  const [keywordTotal, setKeywordTotal] = useState(0);
  const [keywordTotalAll, setKeywordTotalAll] = useState(1000);
  const [keywordPage, setKeywordPage] = useState(1);
  const [keywordTotalPages, setKeywordTotalPages] = useState(1);
  const [clusters, setClusters] = useState<string[]>([]);
  const [clusterFilter, setClusterFilter] = useState('ALL');
  const [intentFilter, setIntentFilter] = useState('ALL');
  const [kwSearch, setKwSearch] = useState('');

  const [pages, setPages] = useState<PageSeoEntry[]>([]);
  const [editingPage, setEditingPage] = useState<PageSeoEntry | null>(null);
  const [synonyms, setSynonyms] = useState<SynonymGroup[]>([]);
  const [newTerm, setNewTerm] = useState('');
  const [newAliases, setNewAliases] = useState('');
  const [analytics, setAnalytics] = useState<any>(null);

  const authHeaders = (): Record<string, string> => {
    const token = localStorage.getItem('gcg_admin_token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, pgRes, synRes, anRes] = await Promise.all([
        fetch('/api/admin/seo/overview', { headers: authHeaders() }),
        fetch('/api/admin/seo/pages', { headers: authHeaders() }),
        fetch('/api/admin/seo/synonyms', { headers: authHeaders() }),
        fetch('/api/admin/seo/search-analytics', { headers: authHeaders() }),
      ]);
      if (!ovRes.ok) throw new Error(`Failed to load SEO overview (${ovRes.status})`);
      const [ov, pg, syn, an] = await Promise.all([ovRes.json(), pgRes.json(), synRes.json(), anRes.json()]);
      setOverview(ov);
      setPages(Array.isArray(pg.pages) ? pg.pages : []);
      setSynonyms(Array.isArray(syn.synonyms) ? syn.synonyms : []);
      setAnalytics(an);
    } catch (err: any) {
      setError(err?.message || 'Unable to load SEO & Search Intelligence');
    } finally {
      setLoading(false);
    }
  };

  const loadKeywords = async (pageNum = 1) => {
    try {
      const params = new URLSearchParams({
        page: String(pageNum),
        cluster: clusterFilter,
        intent: intentFilter,
        q: kwSearch.trim(),
      });
      const res = await fetch(`/api/admin/seo/keywords?${params.toString()}`, { headers: authHeaders() });
      if (!res.ok) return;
      const data = await res.json();
      setKeywords(Array.isArray(data.keywords) ? data.keywords : []);
      setKeywordTotal(Number(data.totalFiltered || 0));
      setKeywordTotalAll(Number(data.totalAll || 1000));
      setKeywordPage(Number(data.page || 1));
      setKeywordTotalPages(Number(data.totalPages || 1));
      if (Array.isArray(data.clusters)) setClusters(data.clusters);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  useEffect(() => {
    void loadKeywords(1);
  }, [clusterFilter, intentFilter, kwSearch]);

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPage) return;
    const nextPages = pages.some((p) => p.id === editingPage.id)
      ? pages.map((p) => (p.id === editingPage.id ? editingPage : p))
      : [...pages, editingPage];
    const res = await fetch('/api/admin/seo/pages', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ pages: nextPages }),
    });
    if (res.ok) {
      const data = await res.json();
      setPages(data.pages || nextPages);
      setEditingPage(null);
      setToast({ type: 'ok', text: 'Page SEO metadata saved.' });
    } else {
      setToast({ type: 'err', text: 'Failed to save page SEO metadata.' });
    }
  };

  const handleSaveSynonyms = async (nextList: SynonymGroup[]) => {
    const res = await fetch('/api/admin/seo/synonyms', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ synonyms: nextList }),
    });
    if (res.ok) {
      const data = await res.json();
      setSynonyms(data.synonyms || nextList);
      setToast({ type: 'ok', text: 'Search synonym dictionary updated.' });
    } else {
      setToast({ type: 'err', text: 'Failed to update synonyms.' });
    }
  };

  const handleAddSynonym = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = newTerm.trim().toLowerCase();
    const aliases = newAliases
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (!term || aliases.length === 0) return;
    const next = [...synonyms, { term, aliases }];
    setNewTerm('');
    setNewAliases('');
    await handleSaveSynonyms(next);
  };

  const subTabs: { id: SubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'OVERVIEW', label: 'SEO Health & Score', icon: <Globe className="w-4 h-4" /> },
    { id: 'KEYWORDS', label: `1,000-Keyword Library (${keywordTotalAll})`, icon: <Sparkles className="w-4 h-4" /> },
    { id: 'PAGES', label: 'Page Meta & Schema', icon: <FileText className="w-4 h-4" /> },
    { id: 'SYNONYMS', label: 'Search Synonyms', icon: <Tag className="w-4 h-4" /> },
    { id: 'ANALYTICS', label: 'Search Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'FEEDS', label: 'Merchant & Sitemap Feeds', icon: <ExternalLink className="w-4 h-4" /> },
  ];

  const intentOptions = ['Commercial investigation', 'Transactional', 'Informational', 'Navigational'];

  return (
    <div className="space-y-6 text-[#E8EAF2]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#A78BFA] font-semibold">
            SEO · AEO · GEO Growth Engine
          </p>
          <h2 className="text-2xl font-bold text-[#E8EAF2] mt-0.5">SEO &amp; Search Intelligence</h2>
          <p className="text-xs text-[#929AAA] mt-1">
            Manage organic search visibility, 1,000-keyword Indian ethnic wear taxonomy, synonym search, and Google Merchant Center feeds.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2A3044] border border-[#363D53] text-xs font-semibold text-[#E8EAF2] hover:border-[#A78BFA] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Audit
        </button>
      </div>

      {toast && (
        <div
          className={`px-4 py-2.5 rounded-[6px] border text-xs font-semibold flex items-center justify-between ${
            toast.type === 'ok'
              ? 'bg-[#4ADE80]/10 border-[#4ADE80]/40 text-[#4ADE80]'
              : 'bg-[#FB7185]/10 border-[#FB7185]/40 text-[#FB7185]'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="text-xs underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-2">
        {subTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              subTab === t.id
                ? 'bg-[#A78BFA] text-[#11131B]'
                : 'bg-[#222739] border border-[#363D53] text-[#E8EAF2] hover:border-[#A78BFA]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-10 rounded-[8px] bg-[#222739] border border-[#363D53] text-center text-sm text-[#929AAA]">
          Loading SEO audit and keyword intelligence...
        </div>
      ) : error ? (
        <div className="p-6 rounded-[8px] bg-[#FB7185]/10 border border-[#FB7185]/40 text-sm text-[#FB7185]">{error}</div>
      ) : (
        <>
          {/* 1. OVERVIEW */}
          {subTab === 'OVERVIEW' && overview && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-[8px] bg-[#222739] border border-[#363D53]">
                  <p className="text-[11px] uppercase tracking-wider text-[#929AAA] font-semibold">Content Completeness</p>
                  <p className="text-3xl font-bold text-[#4ADE80] mt-2">{overview.health?.contentCompleteness ?? 100}%</p>
                  <p className="text-xs text-[#A5ADC0] mt-1">
                    {overview.publishedProductsCount || 0} published · {overview.unpublishedProductsCount || 0} draft
                  </p>
                </div>
                <div className="p-5 rounded-[8px] bg-[#222739] border border-[#363D53]">
                  <p className="text-[11px] uppercase tracking-wider text-[#929AAA] font-semibold">Indexable Pages</p>
                  <p className="text-3xl font-bold text-[#22D3EE] mt-2">{overview.totalIndexablePages || 0}</p>
                  <p className="text-xs text-[#A5ADC0] mt-1">Sitemap: {overview.sitemapStatus || 'DYNAMIC_OK'}</p>
                </div>
                <div className="p-5 rounded-[8px] bg-[#222739] border border-[#363D53]">
                  <p className="text-[11px] uppercase tracking-wider text-[#929AAA] font-semibold">Keyword Intelligence</p>
                  <p className="text-3xl font-bold text-[#A78BFA] mt-2">{keywordTotalAll}</p>
                  <p className="text-xs text-[#A5ADC0] mt-1">{overview.synonymGroupsCount || 0} search synonym groups</p>
                </div>
                <div className="p-5 rounded-[8px] bg-[#222739] border border-[#363D53]">
                  <p className="text-[11px] uppercase tracking-wider text-[#929AAA] font-semibold">Tracked Search Queries</p>
                  <p className="text-3xl font-bold text-[#60A5FA] mt-2">{overview.trackedQueriesCount || 0}</p>
                  <p className="text-xs text-[#A5ADC0] mt-1">
                    {overview.missingMetaDescriptions || 0} missing meta/descriptions
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="p-5 rounded-[8px] bg-[#222739] border border-[#363D53] space-y-3">
                  <h3 className="text-sm font-bold text-[#E8EAF2]">Catalog SEO Readiness</h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between py-1.5 border-b border-[#363D53]">
                      <span className="text-[#A5ADC0]">Technical &amp; Schema Completeness</span>
                      <span className="text-[#4ADE80] font-bold">{overview.health?.technicalCompleteness ?? 100}%</span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-[#363D53]">
                      <span className="text-[#A5ADC0]">Image SEO Completeness</span>
                      <span className="text-[#22D3EE] font-bold">{overview.health?.imageSeoCompleteness ?? 100}%</span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-[#363D53]">
                      <span className="text-[#A5ADC0]">Products missing primary images</span>
                      <span className={overview.missingImageAltOrPrimary > 0 ? 'text-[#FB7185] font-bold' : 'text-[#4ADE80] font-bold'}>
                        {overview.missingImageAltOrPrimary || 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5">
                      <span className="text-[#A5ADC0]">Duplicate product titles</span>
                      <span className={overview.duplicateTitles > 0 ? 'text-[#FB923C] font-bold' : 'text-[#4ADE80] font-bold'}>
                        {overview.duplicateTitles || 0}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-5 rounded-[8px] bg-[#222739] border border-[#363D53] space-y-3">
                  <h3 className="text-sm font-bold text-[#E8EAF2]">Technical SEO &amp; AEO Checklist</h3>
                  <div className="space-y-2 text-xs">
                    {[
                      'XML Sitemap (/sitemap.xml) & Robots.txt with Content-Signal',
                      'Dynamic Product, Collection, Organization & FAQPage JSON-LD',
                      'Synonym-aware Public Search (/api/public/search & suggest)',
                      'Google Merchant Center XML & JSON feeds (published items only)',
                      'No fabricated volumes, rankings, or store street addresses',
                    ].map((item) => (
                      <div key={item} className="flex items-center gap-2 text-[#E8EAF2]">
                        <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. 1,000-KEYWORD LIBRARY */}
          {subTab === 'KEYWORDS' && (
            <div className="space-y-4">
              <div className="p-4 rounded-[8px] bg-[#222739] border border-[#363D53] flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-[#929AAA] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={kwSearch}
                    onChange={(e) => setKwSearch(e.target.value)}
                    placeholder="Filter keywords..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-[#181B27] border border-[#363D53] text-[#E8EAF2] placeholder:text-[#929AAA] focus:outline-none focus:border-[#A78BFA]"
                  />
                </div>
                <select
                  value={clusterFilter}
                  onChange={(e) => setClusterFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg bg-[#181B27] border border-[#363D53] text-[#E8EAF2]"
                >
                  <option value="ALL">All {clusters.length || 14} Clusters</option>
                  {clusters.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={intentFilter}
                  onChange={(e) => setIntentFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg bg-[#181B27] border border-[#363D53] text-[#E8EAF2]"
                >
                  <option value="ALL">All Intents</option>
                  {intentOptions.map((i) => (
                    <option key={i} value={i}>{i}</option>
                  ))}
                </select>
                <span className="text-xs text-[#929AAA]">
                  {keywordTotal} matching (Volume/KD left null until Search Console/Ads sync)
                </span>
              </div>

              <div className="rounded-[8px] bg-[#222739] border border-[#363D53] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#181B27] text-[#929AAA] uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Keyword</th>
                      <th className="p-3">Cluster</th>
                      <th className="p-3">Intent</th>
                      <th className="p-3">Target URL</th>
                      <th className="p-3">Priority</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#363D53]">
                    {keywords.map((kw, idx) => (
                      <tr key={`${kw.keyword}-${idx}`} className="hover:bg-[#2A3044]/60">
                        <td className="p-3 font-semibold text-[#E8EAF2]">{kw.keyword}</td>
                        <td className="p-3 text-[#A5ADC0]">{kw.cluster}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded-[5px] bg-[#60A5FA]/15 text-[#60A5FA] font-semibold text-[10px]">
                            {kw.intent}
                          </span>
                        </td>
                        <td className="p-3 text-[#22D3EE] font-mono text-[11px]">{kw.targetUrl}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-[5px] font-semibold text-[10px] ${
                              kw.priority === 'HIGH'
                                ? 'bg-[#4ADE80]/15 text-[#4ADE80]'
                                : kw.priority === 'MEDIUM'
                                  ? 'bg-[#FB923C]/15 text-[#FB923C]'
                                  : 'bg-[#929AAA]/15 text-[#A5ADC0]'
                            }`}
                          >
                            {kw.priority}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs text-[#929AAA]">
                <span>Page {keywordPage} of {keywordTotalPages}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={keywordPage <= 1}
                    onClick={() => void loadKeywords(keywordPage - 1)}
                    className="px-3 py-1.5 rounded-lg bg-[#2A3044] border border-[#363D53] text-[#E8EAF2] disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={keywordPage >= keywordTotalPages}
                    onClick={() => void loadKeywords(keywordPage + 1)}
                    className="px-3 py-1.5 rounded-lg bg-[#2A3044] border border-[#363D53] text-[#E8EAF2] disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. PAGE META & SCHEMA */}
          {subTab === 'PAGES' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 rounded-[8px] bg-[#222739] border border-[#363D53] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#181B27] text-[#929AAA] uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Page</th>
                      <th className="p-3">Meta Title</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#363D53]">
                    {pages.map((p) => (
                      <tr key={p.id} className="hover:bg-[#2A3044]/60">
                        <td className="p-3">
                          <p className="font-semibold text-[#E8EAF2]">{p.pageType}</p>
                          <p className="text-[11px] font-mono text-[#22D3EE]">{p.url}</p>
                        </td>
                        <td className="p-3">
                          <p className="text-[#E8EAF2] font-medium">{p.seoTitle}</p>
                          <p className="text-[11px] text-[#929AAA] mt-0.5 line-clamp-1">{p.metaDescription}</p>
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-[5px] text-[10px] font-bold ${
                              p.status === 'PUBLISHED'
                                ? 'bg-[#4ADE80]/15 text-[#4ADE80]'
                                : 'bg-[#FB923C]/15 text-[#FB923C]'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => setEditingPage(p)}
                            className="px-3 py-1 rounded-lg bg-[#A78BFA] text-[#11131B] font-semibold text-[11px] cursor-pointer"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-5 rounded-[8px] bg-[#222739] border border-[#363D53]">
                {editingPage ? (
                  <form onSubmit={handleSavePage} className="space-y-3">
                    <h3 className="text-sm font-bold text-[#E8EAF2]">Edit Page SEO: {editingPage.url}</h3>
                    <div>
                      <label className="block text-[10px] uppercase text-[#929AAA] font-semibold mb-1">
                        Meta Title ({editingPage.seoTitle.length}/60 chars)
                      </label>
                      <input
                        value={editingPage.seoTitle}
                        onChange={(e) => setEditingPage({ ...editingPage, seoTitle: e.target.value })}
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#181B27] border border-[#363D53] text-[#E8EAF2]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-[#929AAA] font-semibold mb-1">
                        Meta Description ({editingPage.metaDescription.length}/160 chars)
                      </label>
                      <textarea
                        rows={3}
                        value={editingPage.metaDescription}
                        onChange={(e) => setEditingPage({ ...editingPage, metaDescription: e.target.value })}
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#181B27] border border-[#363D53] text-[#E8EAF2]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-[#929AAA] font-semibold mb-1">Primary Keyword</label>
                      <input
                        value={editingPage.primaryKeyword || ''}
                        onChange={(e) => setEditingPage({ ...editingPage, primaryKeyword: e.target.value })}
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#181B27] border border-[#363D53] text-[#E8EAF2]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-[#929AAA] font-semibold mb-1">Status</label>
                      <select
                        value={editingPage.status}
                        onChange={(e) => setEditingPage({ ...editingPage, status: e.target.value as 'DRAFT' | 'PUBLISHED' })}
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#181B27] border border-[#363D53] text-[#E8EAF2]"
                      >
                        <option value="PUBLISHED">PUBLISHED</option>
                        <option value="DRAFT">DRAFT</option>
                      </select>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button
                        type="submit"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#4ADE80] text-[#11131B] text-xs font-bold cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Save Meta
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPage(null)}
                        className="px-3 py-2 rounded-lg bg-[#2A3044] text-[#E8EAF2] text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="text-xs text-[#929AAA]">
                    Select any route on the left to edit its Meta Title, Meta Description, Primary Keyword, or Draft/Publish state.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 4. SEARCH SYNONYMS */}
          {subTab === 'SYNONYMS' && (
            <div className="space-y-4">
              <form onSubmit={handleAddSynonym} className="p-4 rounded-[8px] bg-[#222739] border border-[#363D53] grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[10px] uppercase text-[#929AAA] font-semibold mb-1">Canonical Term</label>
                  <input
                    value={newTerm}
                    onChange={(e) => setNewTerm(e.target.value)}
                    placeholder="e.g. lehenga"
                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#181B27] border border-[#363D53] text-[#E8EAF2]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[10px] uppercase text-[#929AAA] font-semibold mb-1">Comma-separated Synonyms / Spellings</label>
                  <input
                    value={newAliases}
                    onChange={(e) => setNewAliases(e.target.value)}
                    placeholder="e.g. gagra, ghagra, chaniya choli"
                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#181B27] border border-[#363D53] text-[#E8EAF2]"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#A78BFA] text-[#11131B] text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Synonym Group
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {synonyms.map((grp, idx) => (
                  <div key={`${grp.term}-${idx}`} className="p-4 rounded-[8px] bg-[#222739] border border-[#363D53] flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-[#A78BFA] uppercase tracking-wider">{grp.term}</p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {(grp.aliases || []).map((t) => (
                          <span key={t} className="px-2.5 py-0.5 rounded-[5px] bg-[#181B27] border border-[#363D53] text-[11px] text-[#E8EAF2]">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSaveSynonyms(synonyms.filter((_, i) => i !== idx))}
                      className="text-[11px] text-[#FB7185] hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. SEARCH ANALYTICS */}
          {subTab === 'ANALYTICS' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="p-5 rounded-[8px] bg-[#222739] border border-[#363D53] space-y-3">
                <h3 className="text-sm font-bold text-[#E8EAF2]">Top Customer Search Queries</h3>
                {(analytics?.topQueries || []).length === 0 ? (
                  <p className="text-xs text-[#929AAA]">No public search queries recorded yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {analytics.topQueries.map((q: any) => (
                      <div key={q.query} className="flex items-center justify-between py-1.5 border-b border-[#363D53]">
                        <span className="text-[#E8EAF2] font-medium">{q.query}</span>
                        <span className="text-[#22D3EE] font-bold">{q.count} searches ({q.lastResultCount} results)</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-5 rounded-[8px] bg-[#222739] border border-[#363D53] space-y-3">
                <h3 className="text-sm font-bold text-[#E8EAF2] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#FB923C]" />
                  Zero-Result Searches (Opportunities)
                </h3>
                {(analytics?.zeroResultQueries || []).length === 0 ? (
                  <p className="text-xs text-[#4ADE80]">No zero-result queries recorded yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {analytics.zeroResultQueries.map((q: any) => (
                      <div key={q.query} className="flex items-center justify-between py-1.5 border-b border-[#363D53]">
                        <span className="text-[#E8EAF2]">{q.query}</span>
                        <span className="text-[#FB923C] font-bold">{q.zeroResults} misses</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 6. MERCHANT & SITEMAP FEEDS */}
          {subTab === 'FEEDS' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  title: 'Google Merchant Center XML Feed',
                  url: '/api/public/merchant-feed.xml',
                  desc: 'RSS 2.0 XML product feed for Google Merchant Center (published, priced, in-stock/custom-fit items only).',
                },
                {
                  title: 'Google Merchant Center JSON Feed',
                  url: '/api/public/merchant-feed.json',
                  desc: 'Structured JSON product feed with availability, SKU/MPN, INR pricing, and image URLs.',
                },
                {
                  title: 'Dynamic XML Sitemap',
                  url: '/sitemap.xml',
                  desc: 'Live sitemap covering storefront pages, active categories, published collections, and published products.',
                },
                {
                  title: 'Robots.txt & AI Content-Signal',
                  url: '/robots.txt',
                  desc: 'Allows public indexing while disallowing /admin/, /erp/, /commerce/, /cart, /checkout, and /account.',
                },
              ].map((feed) => (
                <div key={feed.url} className="p-5 rounded-[8px] bg-[#222739] border border-[#363D53] space-y-2">
                  <h3 className="text-sm font-bold text-[#E8EAF2]">{feed.title}</h3>
                  <p className="text-xs text-[#A5ADC0]">{feed.desc}</p>
                  <a
                    href={feed.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE] hover:underline pt-1"
                  >
                    <span>Open {feed.url}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
