import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import {
  AuthenticatedRequest,
  requireAuth,
  requireStaff,
  requirePermission,
} from '../middleware/auth';
import { requireCommerceOrErpStaff } from '../middleware/commerceAuth';
import { prisma } from '../prisma';
import {
  MAX_MEDIA_FILE_SIZE_BYTES,
  saveBinaryImageToStorage,
  deleteMediaFromStorage,
  toMediaDTO,
  type MediaCategoryType,
} from '../services/mediaStorageService';
import { getPublicCache, setPublicCache, invalidatePublicCache } from '../services/publicCacheService';

function requireCmsAdmin(req: AuthenticatedRequest, res: Response, next: () => void) {
  const commerceRole = (req as any).commerceUser?.role;
  const isAuthorizedCommerceRole = ['COMMERCE_SUPER_ADMIN', 'COMMERCE_ADMIN', 'COMMERCE_MANAGER', 'COMMERCE_MERCHANDISER'].includes(
    String(commerceRole || '')
  );
  const isAuthorizedErpRole =
    req.user && ['SUPER_ADMIN', 'OWNER', 'BRANCH_MANAGER'].includes(req.user.role);
  if (!isAuthorizedErpRole && !isAuthorizedCommerceRole) {
    return res.status(403).json({ error: 'Forbidden: Authorized Website or Commerce Admin role required.' });
  }
  next();
}

function isSafeNavHref(href: string): boolean {
  const s = String(href || '').trim();
  if (!s) return false;
  if (s.startsWith('/') && !s.startsWith('//')) return true;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && u.hostname.endsWith('girirajcitygarments.com');
  } catch {
    return false;
  }
}

function isWithinSchedule(item: { status?: string; active?: boolean; startDate?: string; endDate?: string }, now = new Date()): boolean {
  const status = String(item.status || (item.active === false ? 'ARCHIVED' : 'PUBLISHED')).toUpperCase();
  if (status === 'DRAFT' || status === 'ARCHIVED' || status === 'UNPUBLISHED') return false;
  if (item.startDate) {
    const s = new Date(item.startDate);
    if (!Number.isNaN(s.getTime()) && now < s) return false;
  }
  if (item.endDate) {
    const e = new Date(item.endDate);
    if (!Number.isNaN(e.getTime()) && now > e) return false;
  }
  return status === 'PUBLISHED' || status === 'SCHEDULED';
}

export const DEFAULT_HERO_SLIDES = [
  {
    id: 'hero-1',
    name: 'Primary Atelier Hero',
    desktopImage: '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5',
    mobileImage: '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5',
    eyebrow: 'Giriraj City Garments',
    heading: 'Elegance in',
    titleAccent: 'Every Stitch',
    subtitle: 'Bespoke Indian Ethnic Wear & Precision Custom Tailoring',
    description: 'Discover curated sarees, kurthis, anarkalis, and custom-tailored ensembles crafted to your exact measurements.',
    buttonText: 'Shop the Collection',
    buttonLink: '/shop',
    secondaryButtonText: 'Bespoke Tailoring',
    secondaryButtonLink: '/custom-tailoring',
    textAlign: 'left',
    textPosition: 'bottom',
    focalX: 50,
    focalY: 15,
    overlayOpacity: 55,
    sortOrder: 0,
    startDate: '',
    endDate: '',
    status: 'PUBLISHED',
  },
];

export const DEFAULT_CATEGORIES = [
  { id: 'cat-gagra-top', name: 'Gagra Top', slug: 'gagra-top', subtitle: 'Festive & Bridal Flair', description: 'Festive and bridal Gagra Top ensembles crafted with precision tailoring.', image: '/assets/fashion/categories/cat-gagra-top.webp?v=4', mobileImage: '/assets/fashion/categories/cat-gagra-top.webp?v=4', thumbnail: '/assets/fashion/categories/cat-gagra-top.webp?v=4', displayOrder: 0, featured: true, isActive: true, seoTitle: 'Gagra Top Collection | Giriraj City Garments', seoDescription: 'Shop festive Gagra Top ensembles.' },
  { id: 'cat-skirt-top', name: 'Skirt Top', slug: 'skirt-top', subtitle: 'Graceful Flared Sets', description: 'Graceful flared Skirt Top sets designed for celebratory comfort.', image: '/assets/fashion/categories/cat-skirt-top.webp?v=4', mobileImage: '/assets/fashion/categories/cat-skirt-top.webp?v=4', thumbnail: '/assets/fashion/categories/cat-skirt-top.webp?v=4', displayOrder: 1, featured: true, isActive: true, seoTitle: 'Skirt Top Collection | Giriraj City Garments', seoDescription: 'Shop flared Skirt Top sets.' },
  { id: 'cat-jean-top', name: 'Jean Top', slug: 'jean-top', subtitle: 'Modern Chic Fusion', description: 'Modern chic fusion Jean Tops tailored for everyday versatility.', image: '/assets/fashion/categories/cat-jean-top.webp?v=4', mobileImage: '/assets/fashion/categories/cat-jean-top.webp?v=4', thumbnail: '/assets/fashion/categories/cat-jean-top.webp?v=4', displayOrder: 2, featured: true, isActive: true, seoTitle: 'Jean Top Collection | Giriraj City Garments', seoDescription: 'Shop modern fusion Jean Tops.' },
  { id: 'cat-kurthi', name: 'Kurthi', slug: 'kurthi', subtitle: 'Everyday Elegance', description: 'Everyday and festive Indian Kurthis with custom-fit tailoring options.', image: '/assets/fashion/categories/cat-kurthi.webp?v=4', mobileImage: '/assets/fashion/categories/cat-kurthi.webp?v=4', thumbnail: '/assets/fashion/categories/cat-kurthi.webp?v=4', displayOrder: 3, featured: true, isActive: true, seoTitle: 'Kurthi Collection | Giriraj City Garments', seoDescription: 'Shop everyday & festive Kurthis.' },
  { id: 'cat-short-top', name: 'Short Top', slug: 'short-top', subtitle: 'Contemporary Fit', description: 'Contemporary fit Short Tops crafted from breathable fabrics.', image: '/assets/fashion/categories/cat-short-top.webp?v=4', mobileImage: '/assets/fashion/categories/cat-short-top.webp?v=4', thumbnail: '/assets/fashion/categories/cat-short-top.webp?v=4', displayOrder: 4, featured: true, isActive: true, seoTitle: 'Short Top Collection | Giriraj City Garments', seoDescription: 'Shop contemporary Short Tops.' },
  { id: 'cat-long-top', name: 'Long Top', slug: 'long-top', subtitle: 'Flowing Silhouettes', description: 'Flowing Long Top silhouettes combining heritage craft with comfort.', image: '/assets/fashion/categories/cat-long-top.webp?v=4', mobileImage: '/assets/fashion/categories/cat-long-top.webp?v=4', thumbnail: '/assets/fashion/categories/cat-long-top.webp?v=4', displayOrder: 5, featured: true, isActive: true, seoTitle: 'Long Top Collection | Giriraj City Garments', seoDescription: 'Shop flowing Long Tops.' },
  { id: 'cat-anarkali', name: 'Anarkali / Frock', slug: 'anarkali-frock', subtitle: 'Royal Floor-Length', description: 'Royal floor-length Anarkalis and Frocks tailored to your measurements.', image: '/assets/fashion/categories/cat-anarkali.webp?v=4', mobileImage: '/assets/fashion/categories/cat-anarkali.webp?v=4', thumbnail: '/assets/fashion/categories/cat-anarkali.webp?v=4', displayOrder: 6, featured: true, isActive: true, seoTitle: 'Anarkali & Frock Collection | Giriraj City Garments', seoDescription: 'Shop royal Anarkalis and Frocks.' },
  { id: 'cat-saree', name: 'Saree', slug: 'saree', subtitle: 'Classic Silk & Drape', description: 'Classic silk and festive sarees paired with bespoke blouse tailoring.', image: '/assets/fashion/categories/cat-saree.webp?v=4', mobileImage: '/assets/fashion/categories/cat-saree.webp?v=4', thumbnail: '/assets/fashion/categories/cat-saree.webp?v=4', displayOrder: 7, featured: true, isActive: true, seoTitle: 'Saree Collection | Giriraj City Garments', seoDescription: 'Shop classic silk sarees.' },
];

export const DEFAULT_HOMEPAGE_SECTIONS = [
  { id: 'sec-hero', type: 'HERO_BANNER', title: 'Hero Banner', subtitle: 'Primary editorial carousel', displayOrder: 0, enabled: true, status: 'PUBLISHED', bgStyle: 'black' },
  { id: 'sec-categories', type: 'CATEGORY_SHOWCASE', title: 'Signature Categories', subtitle: 'Eight iconic silhouettes', displayOrder: 1, enabled: true, status: 'PUBLISHED', bgStyle: 'ivory' },
  { id: 'sec-collections', type: 'FEATURED_COLLECTIONS', title: 'Featured Collections', subtitle: 'Curated seasonal & bridal edits', displayOrder: 2, enabled: true, status: 'PUBLISHED', bgStyle: 'white' },
  { id: 'sec-arrivals', type: 'NEW_ARRIVALS', title: 'New Arrivals', subtitle: 'Fresh from the atelier', displayOrder: 3, enabled: true, status: 'PUBLISHED', bgStyle: 'ivory' },
  { id: 'sec-trending', type: 'TRENDING_PRODUCTS', title: 'Trending Pieces', subtitle: 'Most requested silhouettes', displayOrder: 4, enabled: false, status: 'DRAFT', bgStyle: 'white' },
  { id: 'sec-promo', type: 'PROMOTIONAL_BANNER', title: 'Promotional Spotlight', subtitle: 'Seasonal & festive campaigns', displayOrder: 5, enabled: true, status: 'PUBLISHED', bgStyle: 'black' },
  { id: 'sec-editorial', type: 'EDITORIAL_SHOWCASE', title: 'Atelier Journal & Editorial', subtitle: 'Craft stories & lookbooks', displayOrder: 6, enabled: true, status: 'PUBLISHED', bgStyle: 'ivory' },
  { id: 'sec-brand-story', type: 'BRAND_STORY', title: 'Heritage Atelier', subtitle: 'Tailoring Craftsmanship Meets Contemporary Design', description: 'Every garment at Giriraj City Garments is cut and finished by experienced master tailors.', ctaText: 'Our Story', ctaLink: '/about', displayOrder: 7, enabled: true, status: 'PUBLISHED', bgStyle: 'ivory' },
  { id: 'sec-tailoring', type: 'TAILORING_PROMOTION', title: 'Bespoke Tailoring Service', subtitle: 'Your Style. Your Design. Your Perfect Fit.', description: 'Create garments that reflect your personality with saved measurement profiles.', ctaText: 'Book Guided Tailoring', ctaLink: '/custom-tailoring', displayOrder: 8, enabled: true, status: 'PUBLISHED', bgStyle: 'black' },
  { id: 'sec-testimonials', type: 'TESTIMONIALS', title: 'Client Testimonials', subtitle: 'Trusted by generations of patrons', displayOrder: 9, enabled: false, status: 'DRAFT', bgStyle: 'white' },
  { id: 'sec-newsletter', type: 'NEWSLETTER', title: 'Atelier List', subtitle: 'Join for private previews & festive launches', displayOrder: 10, enabled: true, status: 'PUBLISHED', bgStyle: 'black' },
];

export const DEFAULT_ANNOUNCEMENTS = [
  {
    id: 'ann-1',
    text: 'Elegance in Every Stitch',
    bgColor: '#0D0D0D',
    textColor: '#C8B88A',
    link: '/custom-tailoring',
    startDate: '',
    endDate: '',
    priority: 1,
    active: true,
  },
];

export const DEFAULT_NAVIGATION = [
  { id: 'nav-home', label: 'Home', href: '/', sortOrder: 0, enabled: true },
  { id: 'nav-shop', label: 'Shop', href: '/shop', sortOrder: 1, enabled: true },
  { id: 'nav-collections', label: 'Collections', href: '/collections', sortOrder: 2, enabled: true, hasMega: true },
  { id: 'nav-tailoring', label: 'Custom Tailoring', href: '/custom-tailoring', sortOrder: 3, enabled: true },
  { id: 'nav-about', label: 'Our Story', href: '/about', sortOrder: 4, enabled: true },
  { id: 'nav-contact', label: 'Contact', href: '/contact', sortOrder: 5, enabled: true },
];

const SITE_CONTENT_KEYS = {
  HERO_SLIDES: 'CMS_HERO_SLIDES',
  HOMEPAGE_SECTIONS: 'CMS_HOMEPAGE_SECTIONS',
  PROMO_BANNERS: 'CMS_PROMO_BANNERS',
  EDITORIALS: 'CMS_EDITORIALS',
  ANNOUNCEMENTS: 'CMS_ANNOUNCEMENTS',
  NAVIGATION: 'CMS_NAVIGATION',
  SEO_PAGES: 'CMS_SEO_PAGES',
  WEBSITE_SETTINGS: 'CMS_WEBSITE_SETTINGS',
};

async function readSiteContentArray(key: string, fallback: any[]): Promise<any[]> {
  try {
    const row = await prisma.siteContent.findUnique({ where: { key } });
    if (row && Array.isArray((row.dataJson as any)?.items)) {
      return (row.dataJson as any).items;
    }
    if (row && Array.isArray(row.dataJson)) {
      return row.dataJson as any[];
    }
  } catch {
    // fallback
  }
  return fallback;
}

async function readSiteContentObject(key: string, fallback: Record<string, any>): Promise<Record<string, any>> {
  try {
    const row = await prisma.siteContent.findUnique({ where: { key } });
    if (row && row.dataJson && typeof row.dataJson === 'object' && !Array.isArray(row.dataJson)) {
      return { ...fallback, ...(row.dataJson as Record<string, any>) };
    }
  } catch {
    // fallback
  }
  return fallback;
}

function scanStaticPublicFashionAssets(): Array<{
  fileId: string;
  fileKey: string;
  url: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  category: string;
  source: 'STATIC_PUBLIC';
  visibility: 'PUBLIC';
}> {
  const results: any[] = [];
  const root = path.resolve(process.cwd(), 'public', 'assets', 'fashion');
  if (!fs.existsSync(root)) return results;

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.(png|jpe?g|webp)$/i.test(entry.name)) continue;
      const rel = path.relative(path.resolve(process.cwd(), 'public'), full).replace(/\\/g, '/');
      const buf = fs.readFileSync(full);
      const sha = crypto.createHash('sha256').update(buf).digest('hex');
      const ext = path.extname(entry.name).toLowerCase();
      const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      const cat = rel.includes('/hero/')
        ? 'HERO_BANNER'
        : rel.includes('/categories/')
          ? 'CATEGORY_BANNER'
          : 'BRAND_ASSET';
      results.push({
        fileId: `STATIC-${sha.slice(0, 12).toUpperCase()}`,
        fileKey: rel,
        url: `/${rel}`,
        originalFilename: entry.name,
        mimeType,
        fileSize: buf.length,
        checksum: sha,
        category: cat,
        title: entry.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
        altText: entry.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
        source: 'STATIC_PUBLIC',
        visibility: 'PUBLIC',
        uploadedAt: fs.statSync(full).mtime.toISOString(),
        usageRefs: [],
      });
    }
  };
  try {
    walk(root);
  } catch {
    // ignore scan errors
  }
  return results;
}

export function createCmsRouter(isDbConnected: () => boolean) {
  const router = Router();

  const memoryUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_MEDIA_FILE_SIZE_BYTES, files: 5 },
    fileFilter: (_req, file, cb) => {
      if (['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.mimetype.toLowerCase())) {
        cb(null, true);
      } else {
        cb(new Error('Only JPG, JPEG, PNG, and WEBP image files are allowed.'));
      }
    },
  });

  // ── 1. PUBLIC CMS ENDPOINTS ────────────────────────────────────────────────
  router.get('/public/site-content', async (_req: Request, res: Response) => {
    if (!isDbConnected()) {
      return res.json({ contents: [], fallback: true });
    }
    try {
      const rows = await prisma.siteContent.findMany({
        where: { isPublished: true },
        orderBy: { updatedAt: 'desc' },
      });
      res.json({ contents: rows });
    } catch {
      res.json({ contents: [], fallback: true });
    }
  });

  router.get('/public/categories', async (_req: Request, res: Response) => {
    if (!isDbConnected()) {
      return res.json({ categories: DEFAULT_CATEGORIES });
    }
    try {
      const cached = getPublicCache<any>('public:categories');
      if (cached) return res.json(cached);

      const rows = await prisma.category.findMany({
        where: { isActive: true },
        include: { bannerMedia: true },
        orderBy: { displayOrder: 'asc' },
      });
      if (rows.length === 0) {
        return res.json({ categories: DEFAULT_CATEGORIES });
      }
      const categories = rows.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        subtitle: c.subtitle,
        description: c.description,
        bannerMediaId: c.bannerMediaId,
        image: c.bannerMedia ? `/api/media/${c.bannerMedia.fileId}${c.bannerMedia.version > 1 ? `?v=${c.bannerMedia.version}` : ''}` : (DEFAULT_CATEGORIES.find((d) => d.name.toLowerCase() === c.name.toLowerCase())?.image || '/assets/fashion/categories/cat-kurthi.webp'),
        displayOrder: c.displayOrder,
        isActive: c.isActive,
      }));
      const payload = { categories };
      setPublicCache('public:categories', payload);
      res.json(payload);
    } catch {
      res.json({ categories: DEFAULT_CATEGORIES });
    }
  });

  function orderCollectionProducts<T extends { productId: string }>(products: T[], orderJson: unknown): T[] {
    const order = Array.isArray(orderJson) ? orderJson.map(String) : [];
    if (order.length === 0) return products;
    const rank = new Map(order.map((id, idx) => [id, idx]));
    return [...products].sort((a, b) => (rank.get(a.productId) ?? 9999) - (rank.get(b.productId) ?? 9999));
  }

  router.get('/public/collections', async (_req: Request, res: Response) => {
    if (!isDbConnected()) {
      return res.json({ collections: [] });
    }
    try {
      const rows = await prisma.collection.findMany({
        where: { isActive: true, isArchived: false, publicationStatus: 'PUBLISHED' },
        include: {
          coverMedia: true,
          bannerMedia: true,
          mobileCoverMedia: true,
          products: {
            where: { publicationStatus: 'PUBLISHED', isActive: true },
            select: {
              productId: true,
              sku: true,
              name: true,
              price: true,
              mrp: true,
              mainImage: true,
              imagesJson: true,
              categoryName: true,
              availability: true,
              customizable: true,
            },
          },
        },
        orderBy: { displayOrder: 'asc' },
      });
      const collections = rows.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        coverMediaId: c.coverMediaId,
        coverImage: c.coverMedia ? `/api/media/${c.coverMedia.fileId}` : '',
        bannerImage: c.bannerMedia ? `/api/media/${c.bannerMedia.fileId}` : (c.coverMedia ? `/api/media/${c.coverMedia.fileId}` : ''),
        mobileCoverImage: c.mobileCoverMedia ? `/api/media/${c.mobileCoverMedia.fileId}` : (c.coverMedia ? `/api/media/${c.coverMedia.fileId}` : ''),
        layoutType: c.layoutType,
        seoTitle: c.seoTitle,
        seoDescription: c.seoDescription,
        displayOrder: c.displayOrder,
        productCount: c.products.length,
        products: orderCollectionProducts(c.products, c.productOrderJson).map((p) => ({
          ...p,
          price: Number(p.price),
          mrp: p.mrp ? Number(p.mrp) : null,
        })),
      }));
      res.json({ collections });
    } catch {
      res.json({ collections: [] });
    }
  });

  router.get('/public/collections/:slug', async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const c = await prisma.collection.findFirst({
        where: { slug, isActive: true, isArchived: false, publicationStatus: 'PUBLISHED' },
        include: {
          coverMedia: true,
          bannerMedia: true,
          mobileCoverMedia: true,
          products: {
            where: { publicationStatus: 'PUBLISHED', isActive: true },
            include: {
              variants: true,
              gallery: { orderBy: { sortOrder: 'asc' } },
            },
          },
        },
      });
      if (!c) return res.status(404).json({ error: 'Collection not found' });
      const ordered = orderCollectionProducts(c.products, c.productOrderJson).map((p) => ({
        id: p.productId,
        productId: p.productId,
        sku: p.sku,
        name: p.name,
        category: p.categoryName,
        description: p.description,
        fabricNote: p.fabricNote,
        fabric: p.fabric,
        occasion: p.occasion,
        embellishment: p.embellishment,
        customizable: p.customizable,
        availability: p.availability,
        price: Number(p.price),
        mrp: p.mrp ? Number(p.mrp) : undefined,
        imageUrl: p.mainImage,
        images: Array.isArray(p.imagesJson) ? p.imagesJson : (p.mainImage ? [p.mainImage] : []),
        imageGallery: p.gallery.map((g) => ({ url: g.imageUrl, angle: g.angle, isPrimary: g.isPrimary })),
        variants: p.variants.map((v) => ({
          sku: v.sku,
          size: v.size,
          color: v.color,
          stock: v.stock,
          availability: v.availability,
          priceAdjustment: Number(v.priceAdjustment),
        })),
        sizes: Array.from(new Set(p.variants.map((v) => v.size).filter(Boolean))),
      }));
      return res.json({
        collection: {
          id: c.id,
          slug: c.slug,
          name: c.name,
          description: c.description,
          coverImage: c.coverMedia ? `/api/media/${c.coverMedia.fileId}` : '',
          bannerImage: c.bannerMedia ? `/api/media/${c.bannerMedia.fileId}` : (c.coverMedia ? `/api/media/${c.coverMedia.fileId}` : ''),
          mobileCoverImage: c.mobileCoverMedia ? `/api/media/${c.mobileCoverMedia.fileId}` : '',
          layoutType: c.layoutType,
          seoTitle: c.seoTitle,
          seoDescription: c.seoDescription,
          productCount: ordered.length,
          products: ordered,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load collection' });
    }
  });

  router.get('/public/homepage', async (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    const now = new Date();
    if (!isDbConnected()) {
      return res.json({
        heroSlides: DEFAULT_HERO_SLIDES,
        sections: DEFAULT_HOMEPAGE_SECTIONS.filter((s) => s.enabled && s.status === 'PUBLISHED'),
        categories: DEFAULT_CATEGORIES,
        collections: [],
        promotions: [],
        editorials: [],
        announcements: DEFAULT_ANNOUNCEMENTS,
        navigation: DEFAULT_NAVIGATION,
        settings: { siteName: 'Giriraj City Garments' },
      });
    }
    try {
      const cachedHome = getPublicCache<any>('public:homepage');
      if (cachedHome) return res.json(cachedHome);
      const [heroRaw, secRaw, promoRaw, edRaw, annRaw, navRaw, settingsObj, catRows, colRows, storefrontRow] = await Promise.all([
        readSiteContentArray(SITE_CONTENT_KEYS.HERO_SLIDES, DEFAULT_HERO_SLIDES),
        readSiteContentArray(SITE_CONTENT_KEYS.HOMEPAGE_SECTIONS, DEFAULT_HOMEPAGE_SECTIONS),
        readSiteContentArray(SITE_CONTENT_KEYS.PROMO_BANNERS, []),
        readSiteContentArray(SITE_CONTENT_KEYS.EDITORIALS, []),
        readSiteContentArray(SITE_CONTENT_KEYS.ANNOUNCEMENTS, DEFAULT_ANNOUNCEMENTS),
        readSiteContentArray(SITE_CONTENT_KEYS.NAVIGATION, DEFAULT_NAVIGATION),
        readSiteContentObject(SITE_CONTENT_KEYS.WEBSITE_SETTINGS, { siteName: 'Giriraj City Garments' }),
        prisma.category.findMany({ where: { isActive: true }, include: { bannerMedia: true }, orderBy: { displayOrder: 'asc' } }),
        prisma.collection.findMany({
          where: { isActive: true, isArchived: false, publicationStatus: 'PUBLISHED' },
          include: {
            coverMedia: true,
            bannerMedia: true,
            mobileCoverMedia: true,
            products: { where: { publicationStatus: 'PUBLISHED', isActive: true }, select: { productId: true, name: true, price: true, mainImage: true } },
          },
          orderBy: { displayOrder: 'asc' },
        }),
        prisma.siteContent.findUnique({ where: { key: 'STOREFRONT_HOME' } }).catch(() => null),
      ]);

      const sfData = (storefrontRow?.dataJson && typeof storefrontRow.dataJson === 'object' ? storefrontRow.dataJson : null) as Record<string, any> | null;
      const rawHeroSlides = heroRaw.filter((s) => isWithinSchedule(s, now)).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      const baseSlides = rawHeroSlides.length > 0 ? rawHeroSlides : [...DEFAULT_HERO_SLIDES];
      const heroSlides = baseSlides.map((slide, idx) => {
        if (idx === 0 && sfData?.hero?.imageUrl && String(sfData.hero.imageUrl).startsWith('/api/media/') && (!slide.desktopImage || String(slide.desktopImage).startsWith('/assets/fashion/'))) {
          return {
            ...slide,
            desktopImage: sfData.hero.imageUrl,
            mobileImage: sfData.hero.imageUrl,
            eyebrow: sfData.hero.eyebrow || slide.eyebrow,
            heading: sfData.hero.titleLine1 || slide.heading,
            titleAccent: sfData.hero.titleAccent || slide.titleAccent,
            buttonText: sfData.hero.primaryCtaLabel || slide.buttonText,
            secondaryButtonText: sfData.hero.secondaryCtaLabel || slide.secondaryButtonText,
          };
        }
        return slide;
      });
      const sections = secRaw.filter((s) => s.enabled !== false && isWithinSchedule(s, now)).sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      const promotions = promoRaw.filter((p) => isWithinSchedule(p, now)).sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      const editorials = edRaw.filter((e) => isWithinSchedule(e, now)).sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      const announcements = annRaw.filter((a) => isWithinSchedule({ status: a.active ? 'PUBLISHED' : 'ARCHIVED', startDate: a.startDate, endDate: a.endDate }, now)).sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
      const navigation = navRaw.filter((n) => n.enabled !== false && isSafeNavHref(n.href)).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

      const sfCatMap = new Map<string, any>(
        Array.isArray(sfData?.categories)
          ? sfData!.categories.map((sc: any) => [String(sc?.title || sc?.id || '').toLowerCase(), sc])
          : []
      );
      const rawCategories = catRows.length > 0
        ? catRows.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
            subtitle: c.subtitle,
            description: c.description,
            image: c.bannerMedia ? `/api/media/${c.bannerMedia.fileId}${c.bannerMedia.version > 1 ? `?v=${c.bannerMedia.version}` : ''}` : (DEFAULT_CATEGORIES.find((d) => d.name.toLowerCase() === c.name.toLowerCase())?.image || '/assets/fashion/categories/cat-kurthi.webp'),
            displayOrder: c.displayOrder,
          }))
        : DEFAULT_CATEGORIES;
      const categories = rawCategories.map((c) => {
        const sc = sfCatMap.get(String(c.name || '').toLowerCase());
        if (sc?.image && String(sc.image).startsWith('/api/media/') && (!c.image || String(c.image).startsWith('/assets/fashion/'))) {
          return { ...c, image: sc.image };
        }
        return c;
      });

      const collections = colRows.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        coverImage: c.coverMedia ? `/api/media/${c.coverMedia.fileId}` : '',
        bannerImage: c.bannerMedia ? `/api/media/${c.bannerMedia.fileId}` : '',
        mobileCoverImage: c.mobileCoverMedia ? `/api/media/${c.mobileCoverMedia.fileId}` : '',
        layoutType: c.layoutType,
        productCount: c.products.length,
        products: c.products.map((p) => ({ ...p, price: Number(p.price) })),
      }));

      const homePayload = {
        heroSlides: heroSlides.length > 0 ? heroSlides : DEFAULT_HERO_SLIDES,
        sections,
        categories,
        collections,
        promotions,
        editorials,
        announcements: announcements.length > 0 ? announcements : DEFAULT_ANNOUNCEMENTS,
        navigation: navigation.length > 0 ? navigation : DEFAULT_NAVIGATION,
        settings: settingsObj,
      };
      setPublicCache('public:homepage', homePayload);
      res.json(homePayload);
    } catch {
      res.json({
        heroSlides: DEFAULT_HERO_SLIDES,
        sections: DEFAULT_HOMEPAGE_SECTIONS.filter((s) => s.enabled && s.status === 'PUBLISHED'),
        categories: DEFAULT_CATEGORIES,
        collections: [],
        promotions: [],
        editorials: [],
        announcements: DEFAULT_ANNOUNCEMENTS,
        navigation: DEFAULT_NAVIGATION,
        settings: { siteName: 'Giriraj City Garments' },
      });
    }
  });

  // ── 2. ADMIN OVERVIEW & AUDIT ──────────────────────────────────────────────
  router.get('/admin/cms/overview', requireCommerceOrErpStaff, requireCmsAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const [catCount, colCount, mediaCount, prodCount, heroSlides, promoBanners, editorials, siteContents, recentLogs] = await Promise.all([
        prisma.category.count({ where: { isActive: true } }),
        prisma.collection.count({ where: { isActive: true } }),
        prisma.mediaAsset.count({ where: { isDeleted: false } }),
        prisma.catalogProduct.count({ where: { publicationStatus: 'PUBLISHED', isActive: true } }),
        readSiteContentArray(SITE_CONTENT_KEYS.HERO_SLIDES, DEFAULT_HERO_SLIDES),
        readSiteContentArray(SITE_CONTENT_KEYS.PROMO_BANNERS, []),
        readSiteContentArray(SITE_CONTENT_KEYS.EDITORIALS, []),
        prisma.siteContent.findMany({ orderBy: { updatedAt: 'desc' }, take: 15 }),
        prisma.activityLog.findMany({ where: { entityType: 'WEBSITE_MANAGEMENT' }, orderBy: { createdAt: 'desc' }, take: 20 }),
      ]);

      const countByStatus = (arr: any[], status: string) => arr.filter((x) => String(x.status || 'PUBLISHED').toUpperCase() === status).length;

      res.json({
        stats: {
          websiteStatus: 'ONLINE',
          publishedHeroBanners: countByStatus(heroSlides, 'PUBLISHED'),
          activeCategories: catCount || DEFAULT_CATEGORIES.length,
          activeCollections: colCount,
          publishedPromotions: countByStatus(promoBanners, 'PUBLISHED'),
          publishedEditorials: countByStatus(editorials, 'PUBLISHED'),
          totalMediaAssets: mediaCount,
          publishedProducts: prodCount,
          draftContent: countByStatus(heroSlides, 'DRAFT') + countByStatus(promoBanners, 'DRAFT') + countByStatus(editorials, 'DRAFT'),
          scheduledContent: countByStatus(heroSlides, 'SCHEDULED') + countByStatus(promoBanners, 'SCHEDULED'),
        },
        recentSections: siteContents.map((s) => ({
          key: s.key,
          section: s.section,
          title: s.title,
          isPublished: s.isPublished,
          updatedBy: s.updatedBy,
          updatedAt: s.updatedAt,
        })),
        recentActivity: recentLogs.map((a) => ({
          id: String(a.id),
          action: a.action,
          entityType: a.entityType,
          entityId: a.entityId,
          actorName: a.actorName,
          actorRole: a.actorRole,
          detailsJson: a.detailsJson,
          createdAt: a.createdAt,
        })),
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load CMS overview' });
    }
  });

  // ── 3. ADMIN SITE CONTENT (HERO, SECTIONS, PROMOS, EDITORIALS, NAV, SEO) ──
  router.get('/admin/site-content', requireCommerceOrErpStaff, requireCmsAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const [heroSlides, sections, promotions, editorials, announcements, navigation, seoPages, settings, rawRows] = await Promise.all([
        readSiteContentArray(SITE_CONTENT_KEYS.HERO_SLIDES, DEFAULT_HERO_SLIDES),
        readSiteContentArray(SITE_CONTENT_KEYS.HOMEPAGE_SECTIONS, DEFAULT_HOMEPAGE_SECTIONS),
        readSiteContentArray(SITE_CONTENT_KEYS.PROMO_BANNERS, []),
        readSiteContentArray(SITE_CONTENT_KEYS.EDITORIALS, []),
        readSiteContentArray(SITE_CONTENT_KEYS.ANNOUNCEMENTS, DEFAULT_ANNOUNCEMENTS),
        readSiteContentArray(SITE_CONTENT_KEYS.NAVIGATION, DEFAULT_NAVIGATION),
        readSiteContentObject(SITE_CONTENT_KEYS.SEO_PAGES, {}),
        readSiteContentObject(SITE_CONTENT_KEYS.WEBSITE_SETTINGS, { siteName: 'Giriraj City Garments', tagline: 'YOUR STYLE. YOUR FIT. YOUR COMFORT. OUR SATISFACTION.' }),
        prisma.siteContent.findMany({ orderBy: { updatedAt: 'desc' } }),
      ]);
      res.json({
        heroSlides,
        sections,
        promotions,
        editorials,
        announcements,
        navigation,
        seoPages,
        settings,
        rawRows,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load site content' });
    }
  });

  async function saveSiteContentBlock(
    key: string,
    section: string,
    title: string,
    dataJson: any,
    isPublished: boolean,
    username: string,
    actionLabel: string
  ) {
    return prisma.$transaction(async (tx) => {
      const prev = await tx.siteContent.findUnique({ where: { key } });
      const saved = await tx.siteContent.upsert({
        where: { key },
        update: { section, title: title.slice(0, 200), dataJson, isPublished, updatedBy: username },
        create: { key, section, title: title.slice(0, 200), dataJson, isPublished, updatedBy: username },
      });
      await tx.activityLog.create({
        data: {
          actorId: null,
          actorName: username,
          actorRole: 'ADMIN',
          entityType: 'WEBSITE_MANAGEMENT',
          entityId: key,
          action: actionLabel,
          detailsJson: {
            previousPublished: prev?.isPublished ?? null,
            newPublished: isPublished,
            section,
          },
        },
      });
      return saved;
    });
  }

  router.post('/admin/site-content', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const { key, section, title, dataJson, isPublished = true } = req.body || {};
      if (!key || !section) return res.status(400).json({ error: 'key and section are required' });
      if (key === SITE_CONTENT_KEYS.NAVIGATION && Array.isArray(dataJson?.items)) {
        for (const nav of dataJson.items) {
          if (!isSafeNavHref(nav.href)) {
            return res.status(400).json({ error: `Unsafe or invalid navigation URL: ${nav.href}` });
          }
        }
      }
      const saved = await saveSiteContentBlock(
        String(key),
        String(section),
        String(title || key),
        dataJson ?? {},
        Boolean(isPublished),
        req.user?.username || 'ADMIN',
        isPublished ? 'PUBLISH_SITE_CONTENT' : 'SAVE_DRAFT_SITE_CONTENT'
      );
      res.status(201).json({ ok: true, content: saved });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to save site content' });
    }
  });

  router.put('/admin/site-content/:id', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const key = String(req.params.id);
      const { section = 'CMS', title, dataJson, isPublished = true, action } = req.body || {};
      if (key === SITE_CONTENT_KEYS.NAVIGATION && Array.isArray(dataJson?.items)) {
        for (const nav of dataJson.items) {
          if (!isSafeNavHref(nav.href)) {
            return res.status(400).json({ error: `Unsafe or invalid navigation URL: ${nav.href}` });
          }
        }
      }
      const publishedFlag = action === 'SAVE_DRAFT' || action === 'UNPUBLISH' || action === 'ARCHIVE' ? false : Boolean(isPublished);
      const saved = await saveSiteContentBlock(
        key,
        String(section),
        String(title || key),
        dataJson ?? {},
        publishedFlag,
        req.user?.username || 'ADMIN',
        String(action || (publishedFlag ? 'PUBLISH_SITE_CONTENT' : 'UPDATE_SITE_CONTENT'))
      );
      res.json({ ok: true, content: saved });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to update site content' });
    }
  });

  // ── 4. ADMIN CATEGORY MANAGER (EXTENDS PRISMA Category) ────────────────────
  router.get('/admin/categories', requireCommerceOrErpStaff, requireCmsAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      let rows = await prisma.category.findMany({
        include: { bannerMedia: true, _count: { select: { products: true } } },
        orderBy: { displayOrder: 'asc' },
      });
      if (rows.length === 0) {
        for (const d of DEFAULT_CATEGORIES) {
          await prisma.category.upsert({
            where: { id: d.id },
            update: {},
            create: {
              id: d.id,
              name: d.name,
              subtitle: d.subtitle,
              description: d.description,
              displayOrder: d.displayOrder,
              isActive: true,
            },
          });
        }
        rows = await prisma.category.findMany({
          include: { bannerMedia: true, _count: { select: { products: true } } },
          orderBy: { displayOrder: 'asc' },
        });
      }
      const categories = rows.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        subtitle: c.subtitle,
        description: c.description,
        bannerMediaId: c.bannerMediaId,
        image: c.bannerMedia ? `/api/media/${c.bannerMedia.fileId}` : (DEFAULT_CATEGORIES.find((d) => d.name.toLowerCase() === c.name.toLowerCase())?.image || ''),
        displayOrder: c.displayOrder,
        isActive: c.isActive,
        productCount: c._count.products,
      }));
      res.json({ categories });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load categories' });
    }
  });

  router.post('/admin/categories', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const { name, subtitle = '', description = '', bannerMediaId = null, displayOrder = 0, isActive = true } = req.body || {};
      if (!name || !String(name).trim()) return res.status(400).json({ error: 'Category name is required' });
      const cleanName = String(name).trim();
      const id = `cat-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Date.now().toString(36).slice(-4)}`;
      const created = await prisma.$transaction(async (tx) => {
        const cat = await tx.category.create({
          data: {
            id,
            name: cleanName,
            subtitle: String(subtitle),
            description: String(description),
            bannerMediaId: bannerMediaId ? String(bannerMediaId) : null,
            displayOrder: Number(displayOrder) || 0,
            isActive: Boolean(isActive),
          },
          include: { bannerMedia: true },
        });
        await tx.activityLog.create({
          data: {
            actorId: req.user?.userId || null,
            actorName: req.user?.username || 'ADMIN',
            actorRole: req.user?.role || 'SUPER_ADMIN',
            entityType: 'WEBSITE_MANAGEMENT',
            entityId: cat.id,
            action: 'CREATE_CATEGORY',
            detailsJson: { name: cat.name },
          },
        });
        return cat;
      });
      res.status(201).json({ category: created });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to create category' });
    }
  });

  router.put('/admin/categories/reorder', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const orderedIds: string[] = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
      await prisma.$transaction(
        orderedIds.map((id, idx) =>
          prisma.category.update({ where: { id: String(id) }, data: { displayOrder: idx } })
        )
      );
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to reorder categories' });
    }
  });

  router.put('/admin/categories/:id', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const id = String(req.params.id);
      const { name, subtitle, description, bannerMediaId, displayOrder, isActive } = req.body || {};
      const updated = await prisma.$transaction(async (tx) => {
        const cat = await tx.category.update({
          where: { id },
          data: {
            ...(name !== undefined ? { name: String(name).trim() } : {}),
            ...(subtitle !== undefined ? { subtitle: String(subtitle) } : {}),
            ...(description !== undefined ? { description: String(description) } : {}),
            ...(bannerMediaId !== undefined ? { bannerMediaId: bannerMediaId ? String(bannerMediaId) : null } : {}),
            ...(displayOrder !== undefined ? { displayOrder: Number(displayOrder) } : {}),
            ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
          },
          include: { bannerMedia: true },
        });
        await tx.activityLog.create({
          data: {
            actorId: req.user?.userId || null,
            actorName: req.user?.username || 'ADMIN',
            actorRole: req.user?.role || 'SUPER_ADMIN',
            entityType: 'WEBSITE_MANAGEMENT',
            entityId: cat.id,
            action: isActive === false ? 'ARCHIVE_CATEGORY' : 'UPDATE_CATEGORY',
            detailsJson: { name: cat.name, isActive: cat.isActive, bannerMediaId: cat.bannerMediaId },
          },
        });
        return cat;
      });
      res.json({ category: updated });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to update category' });
    }
  });

  router.delete('/admin/categories/:id', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const id = String(req.params.id);
      const cat = await prisma.category.findUnique({ where: { id }, include: { _count: { select: { products: true } } } });
      if (!cat) return res.status(404).json({ error: 'Category not found' });
      const linkedByName = await prisma.catalogProduct.count({ where: { categoryName: cat.name } });
      if (cat._count.products > 0 || linkedByName > 0) {
        return res.status(409).json({
          error: `Cannot delete category "${cat.name}" because ${Math.max(cat._count.products, linkedByName)} product(s) reference it. Archive the category instead.`,
        });
      }
      await prisma.category.delete({ where: { id } });
      res.json({ deleted: true, id });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to delete category' });
    }
  });

  // ── 5. ADMIN COLLECTION MANAGER (EXTENDS PRISMA Collection) ────────────────
  router.get('/admin/collections', requireCommerceOrErpStaff, requireCmsAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const rows = await prisma.collection.findMany({
        include: {
          coverMedia: true,
          bannerMedia: true,
          mobileCoverMedia: true,
          products: { select: { productId: true, sku: true, name: true, price: true, mainImage: true, publicationStatus: true } },
        },
        orderBy: { displayOrder: 'asc' },
      });
      res.json({
        collections: rows.map((c) => ({
          ...c,
          coverImage: c.coverMedia ? `/api/media/${c.coverMedia.fileId}` : '',
          bannerImage: c.bannerMedia ? `/api/media/${c.bannerMedia.fileId}` : '',
          mobileCoverImage: c.mobileCoverMedia ? `/api/media/${c.mobileCoverMedia.fileId}` : '',
          products: orderCollectionProducts(c.products, c.productOrderJson).map((p) => ({ ...p, price: Number(p.price) })),
        })),
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load collections' });
    }
  });

  router.post('/admin/collections', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const {
        name,
        slug,
        description = '',
        coverMediaId = null,
        bannerMediaId = null,
        mobileCoverMediaId = null,
        layoutType = 'GRID',
        publicationStatus = 'PUBLISHED',
        isArchived = false,
        seoTitle = '',
        seoDescription = '',
        displayOrder = 0,
        isActive = true,
        productIds = [],
      } = req.body || {};
      if (!name) return res.status(400).json({ error: 'Collection name is required' });
      const cleanSlug = String(slug || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const id = `col-${cleanSlug}-${Date.now().toString(36).slice(-4)}`;
      const cleanProductIds = Array.isArray(productIds) ? productIds.map(String) : [];
      const created = await prisma.collection.create({
        data: {
          id,
          slug: cleanSlug,
          name: String(name).trim(),
          description: String(description),
          coverMediaId: coverMediaId ? String(coverMediaId) : null,
          bannerMediaId: bannerMediaId ? String(bannerMediaId) : null,
          mobileCoverMediaId: mobileCoverMediaId ? String(mobileCoverMediaId) : null,
          layoutType: String(layoutType || 'GRID'),
          publicationStatus: String(publicationStatus || 'PUBLISHED').toUpperCase(),
          isArchived: Boolean(isArchived),
          productOrderJson: cleanProductIds,
          seoTitle: String(seoTitle || ''),
          seoDescription: String(seoDescription || ''),
          displayOrder: Number(displayOrder) || 0,
          isActive: Boolean(isActive),
          ...(cleanProductIds.length > 0
            ? { products: { connect: cleanProductIds.map((pid) => ({ productId: pid })) } }
            : {}),
        },
        include: { coverMedia: true, bannerMedia: true, mobileCoverMedia: true, products: { select: { productId: true, name: true } } },
      });
      res.status(201).json({ collection: created });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to create collection' });
    }
  });

  router.put('/admin/collections/reorder', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const orderedIds: string[] = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(String) : [];
      await prisma.$transaction(
        orderedIds.map((id, idx) =>
          prisma.collection.update({ where: { id }, data: { displayOrder: idx } }),
        ),
      );
      res.json({ ok: true, orderedIds });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to reorder collections' });
    }
  });

  router.put('/admin/collections/:id', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const id = String(req.params.id);
      const {
        name,
        slug,
        description,
        coverMediaId,
        bannerMediaId,
        mobileCoverMediaId,
        layoutType,
        publicationStatus,
        isArchived,
        seoTitle,
        seoDescription,
        displayOrder,
        isActive,
        productIds,
      } = req.body || {};
      const cleanProductIds = Array.isArray(productIds) ? productIds.map(String) : undefined;
      const updated = await prisma.collection.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name: String(name).trim() } : {}),
          ...(slug !== undefined ? { slug: String(slug).toLowerCase().replace(/[^a-z0-9]+/g, '-') } : {}),
          ...(description !== undefined ? { description: String(description) } : {}),
          ...(coverMediaId !== undefined ? { coverMediaId: coverMediaId ? String(coverMediaId) : null } : {}),
          ...(bannerMediaId !== undefined ? { bannerMediaId: bannerMediaId ? String(bannerMediaId) : null } : {}),
          ...(mobileCoverMediaId !== undefined ? { mobileCoverMediaId: mobileCoverMediaId ? String(mobileCoverMediaId) : null } : {}),
          ...(layoutType !== undefined ? { layoutType: String(layoutType) } : {}),
          ...(publicationStatus !== undefined ? { publicationStatus: String(publicationStatus).toUpperCase() } : {}),
          ...(isArchived !== undefined ? { isArchived: Boolean(isArchived) } : {}),
          ...(seoTitle !== undefined ? { seoTitle: String(seoTitle) } : {}),
          ...(seoDescription !== undefined ? { seoDescription: String(seoDescription) } : {}),
          ...(displayOrder !== undefined ? { displayOrder: Number(displayOrder) } : {}),
          ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
          ...(cleanProductIds !== undefined
            ? {
                productOrderJson: cleanProductIds,
                products: { set: cleanProductIds.map((pid) => ({ productId: pid })) },
              }
            : {}),
        },
        include: { coverMedia: true, bannerMedia: true, mobileCoverMedia: true, products: { select: { productId: true, name: true } } },
      });
      res.json({ collection: updated });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to update collection' });
    }
  });

  // ── 5B. ADMIN EDITORIAL MANAGER (USES SiteContent EDITORIALS KEY) ───────────
  router.get('/admin/editorials', requireCommerceOrErpStaff, requireCmsAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const list = await readSiteContentArray(SITE_CONTENT_KEYS.EDITORIALS, []);
    res.json({
      editorials: [...list].sort((a, b) => Number(a.displayOrder ?? a.sortOrder ?? 0) - Number(b.displayOrder ?? b.sortOrder ?? 0)),
    });
  });

  router.post('/admin/editorials', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const list = await readSiteContentArray(SITE_CONTENT_KEYS.EDITORIALS, []);
    const b = req.body || {};
    if (!b.heading && !b.internalTitle) {
      return res.status(400).json({ error: 'heading or internalTitle is required' });
    }
    const item = {
      id: `ed-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
      internalTitle: String(b.internalTitle || b.heading || ''),
      heading: String(b.heading || b.internalTitle || ''),
      subtitle: String(b.subtitle || ''),
      description: String(b.description || ''),
      mainImage: String(b.mainImage || ''),
      mainMediaId: b.mainMediaId ? String(b.mainMediaId) : null,
      supportingImages: Array.isArray(b.supportingImages) ? b.supportingImages.map(String) : [],
      altText: String(b.altText || b.heading || ''),
      ctaText: String(b.ctaText || 'Explore Story'),
      ctaLink: String(b.ctaLink || '/shop'),
      layoutType: String(b.layoutType || 'FULL_WIDTH'),
      collectionSlug: String(b.collectionSlug || ''),
      displayPosition: String(b.displayPosition || 'AFTER_CATEGORIES'),
      displayOrder: Number(b.displayOrder ?? list.length),
      desktopVisible: b.desktopVisible !== false,
      mobileVisible: b.mobileVisible !== false,
      status: String(b.status || 'DRAFT').toUpperCase(),
      startDate: b.startDate ? String(b.startDate) : '',
      endDate: b.endDate ? String(b.endDate) : '',
      seoTitle: String(b.seoTitle || ''),
      seoDescription: String(b.seoDescription || ''),
      updatedAt: new Date().toISOString(),
    };
    const next = [...list, item];
    await prisma.siteContent.upsert({
      where: { key: SITE_CONTENT_KEYS.EDITORIALS },
      update: { dataJson: next as any, updatedBy: req.user?.username || 'ADMIN' },
      create: {
        key: SITE_CONTENT_KEYS.EDITORIALS,
        section: 'EDITORIALS',
        title: 'Editorial Stories',
        dataJson: next as any,
        updatedBy: req.user?.username || 'ADMIN',
      },
    });
    res.status(201).json({ editorial: item });
  });

  router.put('/admin/editorials/reorder', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const orderedIds: string[] = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(String) : [];
    const list = await readSiteContentArray(SITE_CONTENT_KEYS.EDITORIALS, []);
    const rank = new Map(orderedIds.map((id, idx) => [id, idx]));
    const next = list.map((e: any) => ({
      ...e,
      displayOrder: rank.has(e.id) ? rank.get(e.id)! : Number(e.displayOrder ?? 999),
    })).sort((a: any, b: any) => a.displayOrder - b.displayOrder);
    await prisma.siteContent.upsert({
      where: { key: SITE_CONTENT_KEYS.EDITORIALS },
      update: { dataJson: next as any, updatedBy: req.user?.username || 'ADMIN' },
      create: { key: SITE_CONTENT_KEYS.EDITORIALS, section: 'EDITORIALS', title: 'Editorial Stories', dataJson: next as any, updatedBy: req.user?.username || 'ADMIN' },
    });
    res.json({ ok: true, editorials: next });
  });

  router.put('/admin/editorials/:id', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const id = String(req.params.id);
    const list = await readSiteContentArray(SITE_CONTENT_KEYS.EDITORIALS, []);
    const idx = list.findIndex((e: any) => e.id === id);
    if (idx < 0) return res.status(404).json({ error: 'Editorial not found' });
    const updated = { ...list[idx], ...(req.body || {}), id, updatedAt: new Date().toISOString() };
    const next = [...list];
    next[idx] = updated;
    await prisma.siteContent.upsert({
      where: { key: SITE_CONTENT_KEYS.EDITORIALS },
      update: { dataJson: next as any, updatedBy: req.user?.username || 'ADMIN' },
      create: { key: SITE_CONTENT_KEYS.EDITORIALS, section: 'EDITORIALS', title: 'Editorial Stories', dataJson: next as any, updatedBy: req.user?.username || 'ADMIN' },
    });
    res.json({ editorial: updated });
  });

  router.delete('/admin/editorials/:id', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const id = String(req.params.id);
    const list = await readSiteContentArray(SITE_CONTENT_KEYS.EDITORIALS, []);
    const next = list.filter((e: any) => e.id !== id);
    await prisma.siteContent.upsert({
      where: { key: SITE_CONTENT_KEYS.EDITORIALS },
      update: { dataJson: next as any, updatedBy: req.user?.username || 'ADMIN' },
      create: { key: SITE_CONTENT_KEYS.EDITORIALS, section: 'EDITORIALS', title: 'Editorial Stories', dataJson: next as any, updatedBy: req.user?.username || 'ADMIN' },
    });
    res.json({ ok: true, deleted: id });
  });

  // ── 5C. PRODUCT IMAGE QUALITY AUDIT REPORT ─────────────────────────────────
  router.get('/admin/media/audit', requireCommerceOrErpStaff, requireCmsAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const [products, mediaAssets] = await Promise.all([
        prisma.catalogProduct.findMany({
          include: { gallery: true, mediaLinks: { include: { media: true } } },
        }),
        prisma.mediaAsset.findMany({ where: { isDeleted: false } }),
      ]);
      const mediaMap = new Map(mediaAssets.map((m) => [`/api/media/${m.fileId}`, m]));
      const imageUsage = new Map<string, string[]>();
      const missingImages: any[] = [];
      const lowResolution: any[] = [];
      const aspectIssues: any[] = [];
      const brokenRefs: any[] = [];
      const classifications: Record<string, number> = {
        FRONT: 0,
        BACK: 0,
        SIDE: 0,
        DETAIL: 0,
        LIFESTYLE: 0,
        COLLAGE_OR_WIDE: 0,
        UNCLASSIFIED: 0,
      };

      for (const p of products) {
        if (!p.mainImage) {
          missingImages.push({ productId: p.productId, sku: p.sku, name: p.name });
        } else {
          const list = imageUsage.get(p.mainImage) || [];
          list.push(p.sku);
          imageUsage.set(p.mainImage, list);

          if (p.mainImage.startsWith('/api/media/')) {
            const asset = mediaMap.get(p.mainImage);
            if (!asset) {
              brokenRefs.push({ productId: p.productId, sku: p.sku, url: p.mainImage });
            } else {
              if (asset.width && asset.height) {
                if (asset.width < 600 || asset.height < 600) {
                  lowResolution.push({ sku: p.sku, url: p.mainImage, width: asset.width, height: asset.height });
                }
                const ratio = asset.width / asset.height;
                if (ratio > 1.05) {
                  classifications.COLLAGE_OR_WIDE += 1;
                  aspectIssues.push({ sku: p.sku, url: p.mainImage, width: asset.width, height: asset.height, note: 'Wide/Collage candidate' });
                } else {
                  classifications.FRONT += 1;
                }
              } else {
                classifications.UNCLASSIFIED += 1;
              }
            }
          } else {
            classifications.FRONT += 1;
          }
        }
        for (const g of p.gallery) {
          const key = String(g.angle || 'UNCLASSIFIED').toUpperCase();
          classifications[key] = (classifications[key] || 0) + 1;
        }
      }

      const duplicateImages = Array.from(imageUsage.entries())
        .filter(([, skus]) => skus.length > 1)
        .map(([url, skus]) => ({ url, skus, count: skus.length }));

      return res.json({
        totalProducts: products.length,
        totalMediaAssets: mediaAssets.length,
        classifications,
        summary: {
          missingPrimaryCount: missingImages.length,
          duplicateImageCount: duplicateImages.length,
          lowResolutionCount: lowResolution.length,
          aspectIssueCount: aspectIssues.length,
          brokenReferenceCount: brokenRefs.length,
        },
        missingImages,
        duplicateImages,
        lowResolution,
        aspectIssues,
        brokenRefs,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Image audit failed' });
    }
  });

  // ── 6. CENTRAL MEDIA LIBRARY (DB + STATIC DISCOVERY + SHA-256 DEDUP + USAGE) ─
  router.get('/admin/media', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const q = String(req.query.q || '').trim().toLowerCase();
      const category = String(req.query.category || '').trim().toUpperCase();
      const visibility = String(req.query.visibility || '').trim().toUpperCase();

      const docs = await prisma.mediaAsset.findMany({
        where: { isDeleted: false },
        include: {
          orderLinks: { select: { orderId: true } },
          productLinks: { select: { productId: true } },
          categoryBanners: { select: { id: true, name: true } },
          collectionCovers: { select: { id: true, name: true } },
        },
        orderBy: { uploadedAt: 'desc' },
        take: 300,
      });

      const siteRows = await prisma.siteContent.findMany({ select: { key: true, dataJson: true } });
      const siteJsonText = siteRows.map((r) => ({ key: r.key, raw: JSON.stringify(r.dataJson || {}) }));
      const hiddenStaticRow = siteRows.find((r) => r.key === 'CMS_HIDDEN_STATIC_MEDIA');
      const hiddenStaticIds = new Set<string>(
        Array.isArray((hiddenStaticRow?.dataJson as any)?.hiddenIds)
          ? (hiddenStaticRow?.dataJson as any).hiddenIds.map((v: any) => String(v))
          : []
      );

      const dbItems = docs.map((d) => {
        const dto = toMediaDTO(d);
        const usage: Array<{ type: string; id: string; label: string }> = [];
        for (const ol of d.orderLinks) usage.push({ type: 'ORDER', id: ol.orderId, label: `Order #${ol.orderId}` });
        if (d.legacyOrderId && !d.orderLinks.some((o) => o.orderId === d.legacyOrderId)) {
          usage.push({ type: 'ORDER', id: d.legacyOrderId, label: `Order #${d.legacyOrderId}` });
        }
        for (const pl of d.productLinks) usage.push({ type: 'PRODUCT', id: pl.productId, label: `Product ${pl.productId}` });
        for (const cb of d.categoryBanners) usage.push({ type: 'CATEGORY', id: cb.id, label: `Category: ${cb.name}` });
        for (const cc of d.collectionCovers) usage.push({ type: 'COLLECTION', id: cc.id, label: `Collection: ${cc.name}` });
        for (const sr of siteJsonText) {
          if (sr.key !== 'CMS_HIDDEN_STATIC_MEDIA' && sr.raw.includes(d.fileId)) {
            usage.push({ type: 'CMS', id: sr.key, label: sr.key.replace('CMS_', '') });
          }
        }
        return { ...dto, source: 'DATABASE', usageRefs: usage };
      });

      const dbChecksums = new Set(dbItems.map((i) => i.checksum));
      const staticItems = scanStaticPublicFashionAssets().filter(
        (s) => !dbChecksums.has(s.checksum) && !hiddenStaticIds.has(s.fileId)
      );
      let combined = [...dbItems, ...staticItems];

      if (category && category !== 'ALL') {
        combined = combined.filter((i) => String(i.category).toUpperCase() === category);
      }
      if (visibility && visibility !== 'ALL') {
        combined = combined.filter((i) => String(i.visibility).toUpperCase() === visibility);
      }
      if (q) {
        combined = combined.filter((i) =>
          [i.fileId, i.title, i.altText, i.originalFilename, ...(i.tags || [])]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q))
        );
      }

      res.json({ media: combined, total: combined.length });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load Central Media Library' });
    }
  });

  router.post('/admin/media/upload', requireCommerceOrErpStaff, requireCmsAdmin, (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    memoryUpload.single('image')(req as any, res as any, async (err: any) => {
      if (err) return res.status(400).json({ error: err.message || 'Upload failed' });
      const file = (req as any).file as Express.Multer.File | undefined;
      if (!file?.buffer) return res.status(400).json({ error: 'No image file provided' });

      try {
        const category = (String(req.body?.category || 'HERO_BANNER').toUpperCase() || 'HERO_BANNER') as MediaCategoryType;
        const replaceExisting = String(req.body?.replaceExisting || '').toLowerCase() === 'true';
        const sha = crypto.createHash('sha256').update(file.buffer).digest('hex');
        const existing = await prisma.mediaAsset.findFirst({ where: { checksum: sha, isDeleted: false } });
        if (existing) {
          if (!replaceExisting) {
            return res.status(200).json({ deduplicated: true, media: toMediaDTO(existing) });
          }

          const nextVisibility = PUBLIC_MEDIA_CATEGORIES.has(category) ? 'PUBLIC' : 'PRIVATE';
          const updated = await prisma.mediaAsset.update({
            where: { fileId: existing.fileId },
            data: {
              category,
              visibility: nextVisibility,
              title: String(req.body?.title || existing.title || file.originalname || '').trim(),
              altText: String(req.body?.altText || existing.altText || '').trim(),
              notes: String(req.body?.notes || existing.notes || '').trim(),
              originalFilename: file.originalname || existing.originalFilename,
            },
          });
          return res.status(200).json({ deduplicated: false, replaced: true, media: toMediaDTO(updated) });
        }
        const saved = await saveBinaryImageToStorage({
          buffer: file.buffer,
          originalFilename: file.originalname,
          declaredMimeType: file.mimetype,
          uploadedBy: req.user?.username || 'ADMIN',
          branchId: req.user?.branchIds?.[0] || 'BR-001',
          category,
          title: String(req.body?.title || file.originalname || '').trim(),
          altText: String(req.body?.altText || '').trim(),
          notes: String(req.body?.notes || '').trim(),
        });
        res.status(201).json({ deduplicated: false, media: saved });
      } catch (uploadErr: any) {
        res.status(400).json({ error: uploadErr?.message || 'Failed to store media asset' });
      }
    });
  });

  router.delete('/admin/media/:fileId', requireCommerceOrErpStaff, requireCmsAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const fileId = String(req.params.fileId);
      const siteRows = await prisma.siteContent.findMany({ select: { key: true, dataJson: true } });

      // Support deleting/removing bundled STATIC-* assets from the Central Media Library
      // (Hiding from Media Library does not delete fallback files on disk, so it never breaks active slides)
      if (fileId.startsWith('STATIC-')) {
        const staticAsset = scanStaticPublicFashionAssets().find((s) => s.fileId === fileId);
        if (!staticAsset) return res.status(404).json({ error: 'Media asset not found' });

        const existingHidden = siteRows.find((r) => r.key === 'CMS_HIDDEN_STATIC_MEDIA');
        const currentIds: string[] = Array.isArray((existingHidden?.dataJson as any)?.hiddenIds)
          ? (existingHidden?.dataJson as any).hiddenIds.map((v: any) => String(v))
          : [];
        const nextIds = Array.from(new Set([...currentIds, fileId]));

        const forceStatic = String(req.query.force || '').toLowerCase() === 'true' || String(req.query.force || '') === '1';
        if (forceStatic) {
          const stripStaticUrl = (val: any): any => {
            if (typeof val === 'string') {
              return val === staticAsset.url || val.includes(staticAsset.url) ? '' : val;
            }
            if (Array.isArray(val)) return val.map(stripStaticUrl);
            if (val && typeof val === 'object') {
              const out: Record<string, any> = {};
              for (const [k, v] of Object.entries(val)) out[k] = stripStaticUrl(v);
              return out;
            }
            return val;
          };
          for (const row of siteRows) {
            if (row.key !== 'CMS_HIDDEN_STATIC_MEDIA' && JSON.stringify(row.dataJson || {}).includes(staticAsset.url)) {
              await prisma.siteContent.update({
                where: { key: row.key },
                data: {
                  dataJson: stripStaticUrl(row.dataJson),
                  updatedBy: req.user?.username || 'ADMIN',
                },
              });
            }
          }
        }

        await prisma.siteContent.upsert({
          where: { key: 'CMS_HIDDEN_STATIC_MEDIA' },
          create: {
            key: 'CMS_HIDDEN_STATIC_MEDIA',
            section: 'MEDIA',
            title: 'Hidden Static Media Library Assets',
            dataJson: { hiddenIds: nextIds },
            isPublished: false,
            updatedBy: req.user?.username || 'ADMIN',
          },
          update: {
            dataJson: { hiddenIds: nextIds },
            updatedBy: req.user?.username || 'ADMIN',
          },
        });
        return res.json({ deleted: true, fileId });
      }

      const forceDelete = String(req.query.force || '').toLowerCase() === 'true' || String(req.query.force || '') === '1';
      const cmsMatchingRows = siteRows.filter(
        (r) => r.key !== 'CMS_HIDDEN_STATIC_MEDIA' && JSON.stringify(r.dataJson || {}).includes(fileId)
      );
      if (cmsMatchingRows.length > 0 && !forceDelete) {
        return res.status(409).json({
          error: 'Cannot delete media asset referenced by active Website CMS content.',
          references: cmsMatchingRows.map((r) => r.key),
        });
      }
      if (cmsMatchingRows.length > 0 && forceDelete) {
        const mediaUrl = `/api/media/${fileId}`;
        const stripMediaRefs = (val: any): any => {
          if (typeof val === 'string') {
            return val === fileId || val === mediaUrl || val.includes(mediaUrl) ? '' : val;
          }
          if (Array.isArray(val)) return val.map(stripMediaRefs);
          if (val && typeof val === 'object') {
            const out: Record<string, any> = {};
            for (const [k, v] of Object.entries(val)) out[k] = stripMediaRefs(v);
            return out;
          }
          return val;
        };
        for (const row of cmsMatchingRows) {
          await prisma.siteContent.update({
            where: { key: row.key },
            data: {
              dataJson: stripMediaRefs(row.dataJson),
              updatedBy: req.user?.username || 'ADMIN',
            },
          });
        }
      }
      const del = await deleteMediaFromStorage(fileId);
      if (del.conflictRefs && del.conflictRefs.length > 0) {
        return res.status(409).json({
          error: 'Cannot delete referenced media asset used by orders, products, categories, or collections.',
          references: del.conflictRefs,
        });
      }
      if (!del.deleted) return res.status(404).json({ error: 'Media asset not found' });
      res.json({ deleted: true, fileId });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to delete media asset' });
    }
  });

  return router;
}
