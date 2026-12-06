import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { getPrisma } from '../prisma';
import { requireCommerceOrErpStaff } from '../middleware/commerceAuth';
import { parseNaturalLanguageProductQuery } from '../services/aiAssistantService';

const SEO_KEYS = {
  SYNONYMS: 'SEO_SEARCH_SYNONYMS',
  PAGE_SEO: 'SEO_PAGE_METADATA',
  SEARCH_ANALYTICS: 'SEO_SEARCH_ANALYTICS',
} as const;

const DEFAULT_SYNONYMS: Array<{ term: string; aliases: string[] }> = [
  { term: 'kurti', aliases: ['kurthi', 'kurtis', 'kurthis', 'tunic'] },
  { term: 'gagra', aliases: ['ghagra', 'lehenga', 'chaniya'] },
  { term: 'anarkali', aliases: ['anarkali dress', 'anarkali frock', 'frock', 'gown'] },
  { term: 'saree', aliases: ['sari', 'sarees', 'kanjeevaram', 'silk drape'] },
  { term: 'skirt top', aliases: ['skirt set', 'crop top skirt', 'flared set'] },
  { term: 'long top', aliases: ['long kurti', 'maxi top', 'ethnic tunic'] },
  { term: 'short top', aliases: ['short kurti', 'crop kurti', 'waist top'] },
  { term: 'jean top', aliases: ['denim top', 'kurti for jeans', 'fusion top'] },
  { term: 'custom tailoring', aliases: ['bespoke tailoring', 'stitching', 'made to measure', 'custom fit', 'blouse stitching'] },
];

const DEFAULT_PAGE_SEO = [
  {
    id: 'home',
    url: '/',
    pageType: 'Homepage',
    seoTitle: "Women's Ethnic Wear & Custom Tailoring | Giriraj City Garments",
    metaDescription: "Explore women's ethnic wear at Giriraj City Garments. Shop sarees, Anarkali styles, kurtis, fashionable tops and bespoke tailoring for your unique style.",
    primaryKeyword: 'womens ethnic wear',
    secondaryKeywords: 'indian ethnic wear, sarees, kurthis, bespoke tailoring',
    searchIntent: 'Commercial investigation',
    canonicalUrl: 'https://girirajcitygarments.com/',
    ogTitle: "Women's Ethnic Wear & Custom Tailoring | Giriraj City Garments",
    ogDescription: 'Shop sarees, Anarkali styles, kurtis, tops and custom tailoring at Giriraj City Garments.',
    indexable: true,
    status: 'PUBLISHED',
  },
  {
    id: 'shop',
    url: '/shop',
    pageType: 'Catalogue',
    seoTitle: 'Shop Sarees, Kurthis, Anarkalis & Ethnic Wear | Giriraj City Garments',
    metaDescription: 'Browse published sarees, kurthis, anarkalis, gagra sets, skirt tops and custom-fit Indian ethnic wear.',
    primaryKeyword: 'indian ethnic wear',
    secondaryKeywords: 'sarees, kurthis, anarkali frock, gagra top',
    searchIntent: 'Transactional',
    canonicalUrl: 'https://girirajcitygarments.com/shop',
    ogTitle: 'Shop Ethnic Wear | Giriraj City Garments',
    ogDescription: 'Discover curated Indian women ethnic wear and custom-fit garments.',
    indexable: true,
    status: 'PUBLISHED',
  },
  {
    id: 'tailoring',
    url: '/custom-tailoring',
    pageType: 'Service',
    seoTitle: 'Bespoke Ladies Tailoring & Custom Fit | Giriraj City Garments',
    metaDescription: 'Book custom tailoring with saved master measurements and guided fit at Giriraj City Garments.',
    primaryKeyword: 'custom tailoring',
    secondaryKeywords: 'bespoke blouse stitching, ladies tailoring, made to measure',
    searchIntent: 'Transactional',
    canonicalUrl: 'https://girirajcitygarments.com/custom-tailoring',
    ogTitle: 'Bespoke Ladies Tailoring | Giriraj City Garments',
    ogDescription: 'Tailored to your exact measurements with reusable master measurement profiles.',
    indexable: true,
    status: 'PUBLISHED',
  },
];

function xmlEscape(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function createSeoGrowthRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  const prisma = new Proxy({} as ReturnType<typeof getPrisma>, {
    get(_target, prop) {
      const client = getPrisma() as any;
      const val = client[prop];
      return typeof val === 'function' ? val.bind(client) : val;
    },
  });

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  };

  async function readSiteJson<T>(key: string, fallback: T): Promise<T> {
    if (!isDbConnected()) return fallback;
    try {
      const row = await prisma.siteContent.findUnique({ where: { key } });
      if (row?.dataJson) return row.dataJson as T;
    } catch {
      // fall through to fallback
    }
    return fallback;
  }

  async function writeSiteJson(key: string, section: string, title: string, data: unknown, actor = 'ADMIN') {
    try {
      await prisma.siteContent.upsert({
        where: { key },
        update: { dataJson: data as any, updatedBy: actor },
        create: { key, section, title, dataJson: data as any, updatedBy: actor },
      });
    } catch {
      await prisma.siteContent
        .update({
          where: { key },
          data: { dataJson: data as any, updatedBy: actor },
        })
        .catch(() => {});
    }
  }

  function expandQueryTerms(rawQuery: string, synonyms: Array<{ term: string; aliases: string[] }>): string[] {
    const q = String(rawQuery || '').trim().toLowerCase();
    if (!q) return [];
    const terms = new Set<string>([q]);
    for (const token of q.split(/\s+/).filter((t) => t.length >= 2)) {
      terms.add(token);
    }
    for (const entry of synonyms) {
      const group = [entry.term.toLowerCase(), ...(entry.aliases || []).map((a) => a.toLowerCase())];
      const matches = group.some((g) => q.includes(g) || g.includes(q));
      if (matches) {
        for (const g of group) terms.add(g);
      }
    }
    return Array.from(terms);
  }

  async function recordSearchEvent(query: string, resultCount: number, clickedProductId?: string) {
    if (!isDbConnected() || !query.trim()) return;
    try {
      const current = await readSiteJson<{
        queries: Record<string, { count: number; lastResultCount: number; zeroResults: number; clicks: number; lastSearchedAt: string }>;
      }>(SEO_KEYS.SEARCH_ANALYTICS, { queries: {} });
      const key = query.trim().toLowerCase().slice(0, 80);
      const prev = current.queries[key] || { count: 0, lastResultCount: 0, zeroResults: 0, clicks: 0, lastSearchedAt: '' };
      current.queries[key] = {
        count: prev.count + (clickedProductId ? 0 : 1),
        lastResultCount: clickedProductId ? prev.lastResultCount : resultCount,
        zeroResults: prev.zeroResults + (!clickedProductId && resultCount === 0 ? 1 : 0),
        clicks: prev.clicks + (clickedProductId ? 1 : 0),
        lastSearchedAt: new Date().toISOString(),
      };
      await writeSiteJson(SEO_KEYS.SEARCH_ANALYTICS, 'SEO', 'Search Analytics', current, 'PUBLIC_SEARCH');
    } catch {
      // non-fatal analytics
    }
  }

  // ── 1. PUBLIC SEARCH & AUTOCOMPLETE ENGINE ────────────────────────────────
  router.get('/public/search', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const q = String(req.query.q || '').trim();
      const categoryFilter = String(req.query.category || 'ALL').trim();
      const availabilityFilter = String(req.query.availability || 'ALL').trim();
      const sort = String(req.query.sort || 'relevance');

      const [synonyms, allProducts, categories, collections] = await Promise.all([
        readSiteJson(SEO_KEYS.SYNONYMS, DEFAULT_SYNONYMS),
        prisma.catalogProduct.findMany({
          where: { publicationStatus: 'PUBLISHED', isActive: true },
          include: { variants: true, gallery: { orderBy: { sortOrder: 'asc' } } },
          orderBy: { updatedAt: 'desc' },
        }),
        prisma.category.findMany({ where: { isActive: true }, orderBy: { displayOrder: 'asc' } }),
        prisma.collection.findMany({
          where: { isActive: true, isArchived: false, publicationStatus: 'PUBLISHED' },
          orderBy: { displayOrder: 'asc' },
        }),
      ]);

      const parsedIntent = parseNaturalLanguageProductQuery(q);
      const expandedTerms = expandQueryTerms(q, synonyms);
      const effectiveTerms = parsedIntent.keywords.length > 0 && (parsedIntent.maxPrice !== undefined || parsedIntent.minPrice !== undefined)
        ? Array.from(new Set([...parsedIntent.keywords, ...parsedIntent.categories.map((c) => c.toLowerCase()), ...parsedIntent.fabrics, ...parsedIntent.colors]))
        : expandedTerms;

      const matchesTerms = (haystack: string) => {
        if (effectiveTerms.length === 0) return true;
        const lower = haystack.toLowerCase();
        return effectiveTerms.some((t) => lower.includes(t));
      };

      let matchedProducts = allProducts.filter((p) => {
        if (categoryFilter !== 'ALL' && p.categoryName.toLowerCase() !== categoryFilter.toLowerCase()) return false;
        if (availabilityFilter !== 'ALL' && p.availability !== availabilityFilter) return false;
        const unitPrice = Number(p.price || 0);
        if (parsedIntent.maxPrice !== undefined && (unitPrice <= 0 || unitPrice > parsedIntent.maxPrice)) return false;
        if (parsedIntent.minPrice !== undefined && (unitPrice <= 0 || unitPrice < parsedIntent.minPrice)) return false;
        if (parsedIntent.fabrics.length > 0) {
          const hayFabric = `${p.fabric} ${p.name} ${p.description}`.toLowerCase();
          if (!parsedIntent.fabrics.some((f) => hayFabric.includes(f))) return false;
        }
        const variantStr = p.variants.map((v) => `${v.sku} ${v.color} ${v.size}`).join(' ');
        const haystack = `${p.name} ${p.sku} ${p.categoryName} ${p.description} ${p.fabric} ${p.occasion} ${p.embellishment} ${variantStr}`;
        return matchesTerms(haystack);
      });

      if (sort === 'price_asc') matchedProducts.sort((a, b) => Number(a.price) - Number(b.price));
      else if (sort === 'price_desc') matchedProducts.sort((a, b) => Number(b.price) - Number(a.price));

      const matchedCategories = categories.filter((c) => matchesTerms(`${c.name} ${c.subtitle} ${c.description}`));
      const matchedCollections = collections.filter((c) => matchesTerms(`${c.name} ${c.description}`));

      if (q) {
        void recordSearchEvent(q, matchedProducts.length);
      }

      return res.json({
        query: q,
        parsedIntent,
        expandedTerms,
        totalResults: matchedProducts.length,
        products: matchedProducts.map((p) => ({
          id: p.productId,
          productId: p.productId,
          sku: p.sku,
          name: p.name,
          category: p.categoryName,
          description: p.description,
          price: Number(p.price),
          mrp: p.mrp ? Number(p.mrp) : undefined,
          availability: p.availability,
          customizable: p.customizable,
          imageUrl: p.mainImage,
          images: Array.isArray(p.imagesJson) ? p.imagesJson : p.mainImage ? [p.mainImage] : [],
          variants: p.variants.map((v) => ({
            sku: v.sku,
            size: v.size,
            color: v.color,
            stock: v.stock,
            availability: v.availability,
            priceAdjustment: Number(v.priceAdjustment),
          })),
          sizes: Array.from(new Set(p.variants.map((v) => v.size).filter(Boolean))),
        })),
        categories: matchedCategories.map((c) => ({ id: c.id, name: c.name, subtitle: c.subtitle })),
        collections: matchedCollections.map((c) => ({ id: c.id, slug: c.slug, name: c.name })),
        tailoringSuggestion: expandedTerms.some((t) => t.includes('tailor') || t.includes('custom') || t.includes('stitch') || t.includes('blouse')),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Search failed' });
    }
  });

  router.get('/public/search/suggest', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.json({ suggestions: { products: [], categories: [], collections: [], tailoring: false } });
    try {
      const q = String(req.query.q || '').trim();
      const synonyms = await readSiteJson(SEO_KEYS.SYNONYMS, DEFAULT_SYNONYMS);
      const terms = expandQueryTerms(q, synonyms);
      const [products, categories, collections] = await Promise.all([
        prisma.catalogProduct.findMany({
          where: { publicationStatus: 'PUBLISHED', isActive: true },
          include: { variants: true },
          take: 80,
        }),
        prisma.category.findMany({ where: { isActive: true }, orderBy: { displayOrder: 'asc' } }),
        prisma.collection.findMany({ where: { isActive: true, isArchived: false, publicationStatus: 'PUBLISHED' } }),
      ]);

      const match = (s: string) => terms.length === 0 || terms.some((t) => s.toLowerCase().includes(t));
      const matchedProds = products
        .filter((p) => match(`${p.name} ${p.sku} ${p.categoryName} ${p.variants.map((v) => `${v.color} ${v.size}`).join(' ')}`))
        .slice(0, 6)
        .map((p) => ({ id: p.productId, name: p.name, category: p.categoryName, price: Number(p.price), imageUrl: p.mainImage }));

      const matchedCats = categories.filter((c) => match(c.name)).slice(0, 5).map((c) => c.name);
      const matchedCols = collections.filter((c) => match(c.name)).slice(0, 4).map((c) => ({ slug: c.slug, name: c.name }));
      const tailoring = terms.some((t) => t.includes('tailor') || t.includes('custom') || t.includes('blouse') || t.includes('stitch'));

      return res.json({
        query: q,
        expandedTerms: terms,
        suggestions: {
          products: matchedProds,
          categories: matchedCats,
          collections: matchedCols,
          tailoring,
        },
      });
    } catch {
      return res.json({ suggestions: { products: [], categories: [], collections: [], tailoring: false } });
    }
  });

  router.post('/public/search/track', noCache, async (req: Request, res: Response) => {
    const q = String(req.body?.query || '').trim();
    const productId = req.body?.productId ? String(req.body.productId) : undefined;
    if (q) await recordSearchEvent(q, Number(req.body?.resultCount || 0), productId);
    res.json({ ok: true });
  });

  // ── 2. GOOGLE MERCHANT CENTER FEED (PUBLISHED ELIGIBLE PRODUCTS ONLY) ─────
  router.get('/public/merchant-feed.json', noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const products = await prisma.catalogProduct.findMany({
      where: { publicationStatus: 'PUBLISHED', isActive: true },
      include: { variants: true },
    });
    const eligible = products
      .filter((p) => Number(p.price) > 0 && Boolean(p.mainImage))
      .map((p) => ({
        id: p.productId,
        sku: p.sku,
        title: p.name,
        description: p.description || `${p.name} — ${p.categoryName} by Giriraj City Garments`,
        link: `https://girirajcitygarments.com/products/${encodeURIComponent(p.productId)}`,
        image_link: p.mainImage.startsWith('http') ? p.mainImage : `https://girirajcitygarments.com${p.mainImage}`,
        additional_image_link: Array.isArray(p.imagesJson)
          ? p.imagesJson.slice(0, 5).map((u: any) => (String(u).startsWith('http') ? String(u) : `https://girirajcitygarments.com${u}`))
          : [],
        price: `${Number(p.price).toFixed(2)} INR`,
        availability: p.availability === 'OUT_OF_STOCK' ? 'out_of_stock' : 'in_stock',
        brand: 'Giriraj City Garments',
        product_type: p.categoryName,
        sizes: Array.from(new Set(p.variants.map((v) => v.size).filter(Boolean))),
        colors: Array.from(new Set(p.variants.map((v) => v.color).filter(Boolean))),
      }));
    return res.json({ count: eligible.length, currency: 'INR', items: eligible });
  });

  router.get('/public/merchant-feed.xml', noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).send('Database unavailable');
    const products = await prisma.catalogProduct.findMany({
      where: { publicationStatus: 'PUBLISHED', isActive: true },
    });
    const eligible = products.filter((p) => Number(p.price) > 0 && Boolean(p.mainImage));
    const itemsXml = eligible
      .map((p) => {
        const imgUrl = p.mainImage.startsWith('http') ? p.mainImage : `https://girirajcitygarments.com${p.mainImage}`;
        const link = `https://girirajcitygarments.com/products/${encodeURIComponent(p.productId)}`;
        const avail = p.availability === 'OUT_OF_STOCK' ? 'out_of_stock' : 'in_stock';
        return [
          '    <item>',
          `      <g:id>${xmlEscape(p.sku || p.productId)}</g:id>`,
          `      <g:title>${xmlEscape(p.name)}</g:title>`,
          `      <g:description>${xmlEscape(p.description || `${p.name} by Giriraj City Garments`)}</g:description>`,
          `      <g:link>${xmlEscape(link)}</g:link>`,
          `      <g:image_link>${xmlEscape(imgUrl)}</g:image_link>`,
          `      <g:availability>${avail}</g:availability>`,
          `      <g:price>${Number(p.price).toFixed(2)} INR</g:price>`,
          `      <g:brand>Giriraj City Garments</g:brand>`,
          `      <g:product_type>${xmlEscape(p.categoryName)}</g:product_type>`,
          '    </item>',
        ].join('\n');
      })
      .join('\n');

    res.set('Content-Type', 'application/xml; charset=utf-8');
    return res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n  <channel>\n    <title>Giriraj City Garments Product Feed</title>\n    <link>https://girirajcitygarments.com/</link>\n    <description>Published Indian Women Ethnic Wear &amp; Custom Tailoring Catalogue</description>\n${itemsXml}\n  </channel>\n</rss>`,
    );
  });

  // ── 3. ADMIN SEO & SEARCH INTELLIGENCE ENDPOINTS ──────────────────────────
  router.get('/admin/seo/overview', requireCommerceOrErpStaff, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const [products, categories, collections, pages, synonyms, analytics] = await Promise.all([
      prisma.catalogProduct.findMany({ where: { isActive: true } }),
      prisma.category.findMany({ where: { isActive: true } }),
      prisma.collection.findMany({ where: { isActive: true, isArchived: false } }),
      readSiteJson(SEO_KEYS.PAGE_SEO, DEFAULT_PAGE_SEO),
      readSiteJson(SEO_KEYS.SYNONYMS, DEFAULT_SYNONYMS),
      readSiteJson<{ queries: Record<string, any> }>(SEO_KEYS.SEARCH_ANALYTICS, { queries: {} }),
    ]);

    const publishedProducts = products.filter((p) => p.publicationStatus === 'PUBLISHED');
    const missingDescription = publishedProducts.filter((p) => !p.description?.trim()).length;
    const missingImage = publishedProducts.filter((p) => !p.mainImage?.trim()).length;
    const duplicateTitlesMap = new Map<string, number>();
    for (const p of publishedProducts) {
      const k = p.name.trim().toLowerCase();
      duplicateTitlesMap.set(k, (duplicateTitlesMap.get(k) || 0) + 1);
    }
    const duplicateTitles = Array.from(duplicateTitlesMap.values()).filter((c) => c > 1).length;

    const totalIndexablePages = 8 + categories.length + collections.filter((c) => c.publicationStatus === 'PUBLISHED').length + publishedProducts.length;
    const technicalCompleteness = 100;
    const contentCompleteness = publishedProducts.length > 0
      ? Math.round(((publishedProducts.length - missingDescription) / publishedProducts.length) * 100)
      : 100;
    const imageSeoCompleteness = publishedProducts.length > 0
      ? Math.round(((publishedProducts.length - missingImage) / publishedProducts.length) * 100)
      : 100;

    return res.json({
      totalIndexablePages,
      publishedProductsCount: publishedProducts.length,
      unpublishedProductsCount: products.length - publishedProducts.length,
      missingMetaDescriptions: pages.filter((p) => !p.metaDescription?.trim()).length + missingDescription,
      duplicateTitles,
      missingImageAltOrPrimary: missingImage,
      sitemapStatus: 'DYNAMIC_OK',
      synonymGroupsCount: synonyms.length,
      trackedQueriesCount: Object.keys(analytics.queries || {}).length,
      health: {
        technicalCompleteness,
        contentCompleteness,
        imageSeoCompleteness,
        structuredDataCompleteness: 100,
      },
    });
  });

  router.get('/admin/seo/keywords', requireCommerceOrErpStaff, noCache, (req: Request, res: Response) => {
    const filePath = path.resolve(process.cwd(), 'scripts', 'seo', 'reports', 'keyword_research_1000.json');
    if (!fs.existsSync(filePath)) return res.json({ total: 0, clusters: [], keywords: [] });
    const all: any[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const cluster = String(req.query.cluster || 'ALL');
    const intent = String(req.query.intent || 'ALL');
    const q = String(req.query.q || '').trim().toLowerCase();
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = 50;

    const filtered = all.filter((k) => {
      if (cluster !== 'ALL' && k.cluster !== cluster) return false;
      if (intent !== 'ALL' && k.intent !== intent) return false;
      if (q && !String(k.keyword).toLowerCase().includes(q)) return false;
      return true;
    });

    const clusters = Array.from(new Set(all.map((k) => k.cluster)));
    return res.json({
      totalAll: all.length,
      totalFiltered: filtered.length,
      page,
      totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
      clusters,
      keywords: filtered.slice((page - 1) * pageSize, page * pageSize),
    });
  });

  router.get('/admin/seo/synonyms', requireCommerceOrErpStaff, noCache, async (_req: Request, res: Response) => {
    const synonyms = await readSiteJson(SEO_KEYS.SYNONYMS, DEFAULT_SYNONYMS);
    res.json({ synonyms });
  });

  router.put('/admin/seo/synonyms', requireCommerceOrErpStaff, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const synonyms = Array.isArray(req.body?.synonyms) ? req.body.synonyms : [];
    await writeSiteJson(SEO_KEYS.SYNONYMS, 'SEO', 'Search Synonyms', synonyms);
    res.json({ ok: true, synonyms });
  });

  router.get('/admin/seo/pages', requireCommerceOrErpStaff, noCache, async (_req: Request, res: Response) => {
    const pages = await readSiteJson(SEO_KEYS.PAGE_SEO, DEFAULT_PAGE_SEO);
    res.json({ pages });
  });

  router.put('/admin/seo/pages', requireCommerceOrErpStaff, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const pages = Array.isArray(req.body?.pages) ? req.body.pages : [];
    await writeSiteJson(SEO_KEYS.PAGE_SEO, 'SEO', 'Page SEO Metadata', pages);
    res.json({ ok: true, pages });
  });

  router.get('/admin/seo/search-analytics', requireCommerceOrErpStaff, noCache, async (_req: Request, res: Response) => {
    const data = await readSiteJson<{ queries: Record<string, any> }>(SEO_KEYS.SEARCH_ANALYTICS, { queries: {} });
    const rows = Object.entries(data.queries || {})
      .map(([query, stats]) => ({ query, ...stats }))
      .sort((a, b) => (b.count || 0) - (a.count || 0));
    res.json({
      totalQueries: rows.length,
      zeroResultQueries: rows.filter((r) => (r.zeroResults || 0) > 0),
      topQueries: rows.slice(0, 50),
    });
  });

  return router;
}
