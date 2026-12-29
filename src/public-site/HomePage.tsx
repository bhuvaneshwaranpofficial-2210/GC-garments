import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { PublicPage } from './PublicHeader';
import type { CatalogItem } from './ShopPage';
import { ProductCard } from './ProductCard';
import { HomepageHero } from './HomepageHero';
import { toOptimizedMediaUrl, buildMediaSrcSet } from '../utils/mediaUrl';

const ProductQuickViewModal = lazy(() =>
  import('./ProductQuickViewModal').then((m) => ({ default: m.ProductQuickViewModal }))
);
const HangingGarmentRack = lazy(() =>
  import('./HangingGarmentRack').then((m) => ({ default: m.HangingGarmentRack }))
);
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ShieldCheck,
  Truck,
  Scissors,
  Camera,
  Layers,
  Eye,
  Pause,
  Play,
} from 'lucide-react';

interface HomeProduct {
  id: string;
  productId?: string;
  _id?: string;
  name: string;
  category: string;
  basePrice: number;
  price?: number;
  mrp?: number;
  fabric?: string;
  occasion?: string;
  availability?: string;
  createdAt?: string;
  mainImage?: string;
  images?: string[];
  variants?: { size?: string; color?: string; stock?: number; price?: number }[];
  publicationStatus?: string;
}

interface HomePageProps {
  onNavigate: (page: PublicPage) => void;
  onSelectCategory?: (category: string) => void;
  onOpenProduct?: (productId: string) => void;
  onOpenCollection?: (slug: string) => void;
  wishlist?: string[];
  onToggleWishlist?: (productId: string) => void;
  onAddToCart?: (item: CatalogItem, notes?: string, quantity?: number) => void;
}

const EDITORIAL_CATEGORIES = [
  { title: 'Anarkali / Frock', sub: 'Royal Floor-Length', image: '', page: 'SHOP' as PublicPage },
  { title: 'Kurthi', sub: 'Everyday Elegance', image: '', page: 'SHOP' as PublicPage },
  { title: 'Gagra Top', sub: 'Festive & Bridal Flair', image: '', page: 'SHOP' as PublicPage },
  { title: 'Skirt Top', sub: 'Graceful Flared Sets', image: '', page: 'SHOP' as PublicPage },
  { title: 'Jean Top', sub: 'Modern Chic Fusion', image: '', page: 'SHOP' as PublicPage },
  { title: 'Saree', sub: 'Classic Silk & Drape', image: '', page: 'SHOP' as PublicPage },
  { title: 'Long Top', sub: 'Flowing Silhouettes', image: '', page: 'SHOP' as PublicPage },
  { title: 'Short Top', sub: 'Contemporary Fit', image: '', page: 'SHOP' as PublicPage },
];

const FAQS = [
  {
    q: 'How do I book bespoke tailoring with Giriraj City Garments?',
    a: 'Select Bespoke Tailoring from the navigation, choose your garment category, sign in or register your customer profile, and record your measurements.',
  },
  {
    q: 'Do I need to re-enter my measurements for every order?',
    a: 'No. Your saved master measurements are retrieved automatically whenever you place a new order, while preserving historical measurement snapshots for past orders.',
  },
  {
    q: 'How can I track my tailoring or garment order?',
    a: 'Use Track Order with your Order ID or Bill Number to view workshop progress from Cutting and Stitching through Quality Control and Dispatch.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({
  onNavigate,
  onSelectCategory,
  onOpenProduct,
  onOpenCollection,
  wishlist = [],
  onToggleWishlist,
  onAddToCart,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [products, setProducts] = useState<HomeProduct[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [quickViewProduct, setQuickViewProduct] = useState<CatalogItem | null>(null);
  const [activeCatTab, setActiveCatTab] = useState<string>('ALL');
  const [homePriceFilter, setHomePriceFilter] = useState<'ALL' | 'UNDER_2000' | '2000_5000' | 'ABOVE_5000'>('ALL');
  const [homeColorFilter, setHomeColorFilter] = useState<string>('ALL');
  const [homeFabricFilter, setHomeFabricFilter] = useState<string>('ALL');
  const [homeOccasionFilter, setHomeOccasionFilter] = useState<string>('ALL');
  const [homeAvailabilityFilter, setHomeAvailabilityFilter] = useState<'ALL' | 'IN_STOCK' | 'MADE_TO_ORDER'>('ALL');
  const [homeSortBy, setHomeSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'newest'>('featured');

  const toCatalogItem = (p: HomeProduct): CatalogItem => ({
    id: p.id || p.productId || p._id || '',
    name: p.name,
    category: p.category,
    description: '',
    customizable: true,
    sizes: Array.from(new Set((p.variants || []).map((v) => v.size || '').filter(Boolean))),
    fabricNote: p.fabric || '',
    fabric: p.fabric || '',
    occasion: p.occasion || '',
    availability: p.availability,
    price: Number(p.basePrice ?? p.price ?? 0),
    mrp: p.mrp ? Number(p.mrp) : undefined,
    imageUrl: p.mainImage || p.images?.[0] || '',
    images: p.images || (p.mainImage ? [p.mainImage] : []),
    variants: (p.variants || []).map((v) => ({
      size: v.size || '',
      color: v.color || '',
      stock: v.stock !== undefined ? Number(v.stock) : 1,
      priceAdjustment: v.price ? Number(v.price) - Number(p.basePrice || 0) : 0,
    })),
  });

  const [siteCfg, setSiteCfg] = useState<any>(() => {
    try {
      const cached = localStorage.getItem('gcg_storefront_config_cache');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [cmsHome, setCmsHome] = useState<any>(() => {
    try {
      const cached = localStorage.getItem('gcg_public_homepage_cache');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loadingConfig, setLoadingConfig] = useState<boolean>(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const runwayScrollRef = useRef<HTMLDivElement | null>(null);
  const [runwayAutoPlay, setRunwayAutoPlay] = useState(true);
  const [runwayHovered, setRunwayHovered] = useState(false);

  const scrollRunway = (dir: 'prev' | 'next') => {
    const el = runwayScrollRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.72));
    if (dir === 'next') {
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 24) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: step, behavior: 'smooth' });
      }
    } else {
      if (el.scrollLeft <= 12) {
        el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: -step, behavior: 'smooth' });
      }
    }
  };

  useEffect(() => {
    if (!runwayAutoPlay || runwayHovered || products.length < 3) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      scrollRunway('next');
    }, 4200);
    return () => window.clearInterval(timer);
  }, [runwayAutoPlay, runwayHovered, products.length]);

  useEffect(() => {
    let active = true;
    const p1 = fetch('/api/public/homepage')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setCmsHome(data);
          try { localStorage.setItem('gcg_public_homepage_cache', JSON.stringify(data)); } catch {}
        }
      })
      .catch(() => {});

    const p2 = fetch('/api/public/storefront-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.config) {
          setSiteCfg(data.config);
          try { localStorage.setItem('gcg_storefront_config_cache', JSON.stringify(data.config)); } catch {}
        }
      })
      .catch(() => {});

    Promise.allSettled([p1, p2]).finally(() => {
      if (active) setLoadingConfig(false);
    });

    fetch('/api/catalog')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!active) return;
        const rawList: any[] = Array.isArray(data) ? data : data?.products || [];
        const list: HomeProduct[] = rawList
          .filter((p) => !p.publicationStatus || p.publicationStatus === 'PUBLISHED')
          .map((p) => ({
            ...p,
            id: String(p.id || p.productId || p._id || ''),
            basePrice: Number(p.basePrice ?? p.price ?? 0),
          }))
          .filter((p) => Boolean(p.id));
        setProducts(list);
      })
      .catch(() => {
        if (active) setProducts([]);
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleStartCustomization = () => {
    onNavigate('TAILORING');
  };

  const categoryMap = new Map<string, HomeProduct[]>();
  products.forEach((p) => {
    const cat = (p.category || 'Uncategorized').trim();
    if (!categoryMap.has(cat)) categoryMap.set(cat, []);
    categoryMap.get(cat)!.push(p);
  });
  const dynamicCategories = Array.from(categoryMap.entries()).map(([name, items]) => ({
    name,
    count: items.length,
    image: items[0]?.images?.[0] || items[0]?.mainImage || '',
    items,
  }));

  const isAllCategoriesTab = activeCatTab === 'ALL' || !dynamicCategories.some((c) => c.name === activeCatTab);
  const selectedCategoryTab = isAllCategoriesTab
    ? { name: 'All Products', items: products }
    : dynamicCategories.find((c) => c.name === activeCatTab) || { name: 'All Products', items: products };

  const availableColors = Array.from(
    new Set(
      products.flatMap((p) => (p.variants || []).map((v) => String(v.color || '').trim())).filter(Boolean)
    )
  ).sort();

  const availableFabrics = Array.from(
    new Set(products.map((p) => String(p.fabric || '').trim()).filter(Boolean))
  ).sort();

  const availableOccasions = Array.from(
    new Set(products.map((p) => String(p.occasion || '').trim()).filter(Boolean))
  ).sort();

  const filteredHomeProducts = selectedCategoryTab.items
    .filter((p) => {
      const price = Number(p.basePrice ?? p.price ?? 0);
      if (homePriceFilter === 'UNDER_2000' && !(price > 0 && price < 2000)) return false;
      if (homePriceFilter === '2000_5000' && !(price >= 2000 && price <= 5000)) return false;
      if (homePriceFilter === 'ABOVE_5000' && !(price > 5000)) return false;
      if (homeColorFilter !== 'ALL') {
        const hasColor = (p.variants || []).some(
          (v) => String(v.color || '').trim().toLowerCase() === homeColorFilter.toLowerCase()
        );
        if (!hasColor) return false;
      }
      if (homeFabricFilter !== 'ALL' && String(p.fabric || '').trim().toLowerCase() !== homeFabricFilter.toLowerCase()) {
        return false;
      }
      if (homeOccasionFilter !== 'ALL' && String(p.occasion || '').trim().toLowerCase() !== homeOccasionFilter.toLowerCase()) {
        return false;
      }
      if (homeAvailabilityFilter === 'IN_STOCK' && p.availability !== 'IN_STOCK') return false;
      if (homeAvailabilityFilter === 'MADE_TO_ORDER' && p.availability === 'IN_STOCK') return false;
      return true;
    })
    .slice()
    .sort((a, b) => {
      const pa = Number(a.basePrice ?? a.price ?? 0);
      const pb = Number(b.basePrice ?? b.price ?? 0);
      if (homeSortBy === 'price_asc') return pa - pb;
      if (homeSortBy === 'price_desc') return pb - pa;
      if (homeSortBy === 'newest') {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      }
      return 0;
    });

  const hasActiveHomeFilters =
    homePriceFilter !== 'ALL' ||
    homeColorFilter !== 'ALL' ||
    homeFabricFilter !== 'ALL' ||
    homeOccasionFilter !== 'ALL' ||
    homeAvailabilityFilter !== 'ALL' ||
    homeSortBy !== 'featured';

  const resetHomeFilters = () => {
    setHomePriceFilter('ALL');
    setHomeColorFilter('ALL');
    setHomeFabricFilter('ALL');
    setHomeOccasionFilter('ALL');
    setHomeAvailabilityFilter('ALL');
    setHomeSortBy('featured');
  };

  const findCategoryFallbackImage = (title: string): string => {
    const key = String(title || '').trim().toLowerCase();
    for (const [catName, list] of categoryMap.entries()) {
      const low = catName.toLowerCase();
      if (low === key || low.includes(key) || key.includes(low)) {
        const img = list.find((p) => p.mainImage || p.images?.[0]);
        if (img) return img.mainImage || img.images?.[0] || '';
      }
    }
    return '';
  };

  const cmsSlides = Array.isArray(cmsHome?.heroSlides) && cmsHome.heroSlides.length > 0 ? cmsHome.heroSlides : [];
  const safeHeroIdx = cmsSlides.length > 0 ? heroIndex % cmsSlides.length : 0;
  const cmsHeroSlide = cmsSlides[safeHeroIdx] || null;
  const preferStorefrontHero =
    safeHeroIdx === 0 &&
    Boolean(siteCfg?.hero?.imageUrl?.startsWith('/api/media/')) &&
    (!cmsHeroSlide?.desktopImage || cmsHeroSlide.desktopImage.startsWith('/assets/fashion/'));

  const heroData = cmsHeroSlide
    ? {
        eyebrow: (preferStorefrontHero ? siteCfg?.hero?.eyebrow : cmsHeroSlide.eyebrow) || siteCfg?.hero?.eyebrow || 'Giriraj City Garments',
        titleLine1: (preferStorefrontHero ? siteCfg?.hero?.titleLine1 : cmsHeroSlide.heading) || siteCfg?.hero?.titleLine1 || 'Timeless Elegance',
        titleAccent: (preferStorefrontHero ? siteCfg?.hero?.titleAccent : cmsHeroSlide.titleAccent) || siteCfg?.hero?.titleAccent || 'for Every You',
        subtitle: cmsHeroSlide.subtitle || 'Premium Fashion · Custom Craftsmanship · Unmatched Quality',
        imageUrl: preferStorefrontHero
          ? siteCfg.hero.imageUrl
          : cmsHeroSlide.desktopImage || siteCfg?.hero?.imageUrl || '',
        primaryCtaLabel: (preferStorefrontHero ? siteCfg?.hero?.primaryCtaLabel : cmsHeroSlide.buttonText) || siteCfg?.hero?.primaryCtaLabel || 'Explore Our Collection',
        primaryCtaLink: cmsHeroSlide.buttonLink || '/collections',
        secondaryCtaLabel: cmsHeroSlide.secondaryButtonText || 'Custom Tailoring',
        secondaryCtaLink: cmsHeroSlide.secondaryButtonLink || '/custom-tailoring',
        showSecondaryCta: cmsHeroSlide.showSecondaryCta !== false,
        headingColor: cmsHeroSlide.headingColor || '#080808',
        accentColor: cmsHeroSlide.accentColor || '#8F702E',
        subtitleColor: cmsHeroSlide.subtitleColor || '#4A3E2D',
        layoutMode: cmsHeroSlide.layoutMode || 'SPLIT_RIGHT',
        textAlign: cmsHeroSlide.textAlign || 'left',
        mobileTextAlign: cmsHeroSlide.mobileTextAlign || 'inherit',
        textPosition: cmsHeroSlide.textPosition || 'center',
        textScale: cmsHeroSlide.textScale || 'standard',
        overlayOpacity: cmsHeroSlide.overlayOpacity ?? 52,
        focalX: cmsHeroSlide.focalX ?? 60,
        focalY: cmsHeroSlide.focalY ?? 15,
        desktopZoom: cmsHeroSlide.desktopZoom ?? 100,
        mobileFocalX: cmsHeroSlide.mobileFocalX ?? 50,
        mobileFocalY: cmsHeroSlide.mobileFocalY ?? 15,
        mobileZoom: cmsHeroSlide.mobileZoom ?? 100,
      }
    : {
        eyebrow: siteCfg?.hero?.eyebrow || 'Giriraj City Garments',
        titleLine1: siteCfg?.hero?.titleLine1 || 'Timeless Elegance',
        titleAccent: siteCfg?.hero?.titleAccent || 'for Every You',
        subtitle: 'Premium Fashion · Custom Craftsmanship · Unmatched Quality',
        imageUrl: siteCfg?.hero?.imageUrl || '',
        primaryCtaLabel: siteCfg?.hero?.primaryCtaLabel || 'Explore Our Collection',
        headingColor: '#080808',
        accentColor: '#8F702E',
        subtitleColor: '#4A3E2D',
        focalX: 60,
        focalY: 15,
      };

  const storefrontCatMap = new Map<string, any>(
    Array.isArray(siteCfg?.categories)
      ? siteCfg.categories.map((sc: any) => [String(sc.title || sc.id || '').toLowerCase(), sc])
      : []
  );

  const activeCategories = Array.isArray(cmsHome?.categories) && cmsHome.categories.length > 0
    ? cmsHome.categories.map((c: any) => {
        const sc = storefrontCatMap.get(String(c.name || c.title || '').toLowerCase());
        const useStorefrontImg = sc?.image?.startsWith('/api/media/') && (!c.image || String(c.image).startsWith('/assets/fashion/'));
        return {
          title: c.name || c.title,
          sub: c.subtitle || c.sub || '',
          image: useStorefrontImg ? sc.image : (c.image && !String(c.image).startsWith('/assets/fashion/') ? c.image : ''),
          page: 'SHOP' as PublicPage,
        };
      })
    : Array.isArray(siteCfg?.categories) && siteCfg.categories.length > 0
      ? siteCfg.categories
          .filter((c: any) => c.enabled !== false)
          .map((c: any) => ({ title: c.title, sub: c.sub, image: c.image, page: 'SHOP' as PublicPage }))
      : EDITORIAL_CATEGORIES;

  const slideCount = cmsSlides.length;
  const heroSlidesList = cmsSlides.length > 0
    ? cmsSlides.map((s: any, idx: number) => {
        const useStorefront =
          idx === 0 &&
          Boolean(siteCfg?.hero?.imageUrl?.startsWith('/api/media/')) &&
          (!s?.desktopImage || s.desktopImage.startsWith('/assets/fashion/'));
        return {
          eyebrow: (useStorefront ? siteCfg?.hero?.eyebrow : s.eyebrow) || siteCfg?.hero?.eyebrow || 'Giriraj City Garments',
          titleLine1: (useStorefront ? siteCfg?.hero?.titleLine1 : s.heading) || siteCfg?.hero?.titleLine1 || 'Timeless Elegance',
          titleAccent: (useStorefront ? siteCfg?.hero?.titleAccent : s.titleAccent) || siteCfg?.hero?.titleAccent || 'for Every You',
          subtitle: s.subtitle || 'Premium Fashion · Custom Craftsmanship · Unmatched Quality',
          imageUrl: useStorefront
            ? siteCfg.hero.imageUrl
            : s.desktopImage || siteCfg?.hero?.imageUrl || '',
          mobileImageUrl: s.mobileImage || (useStorefront ? siteCfg.hero.imageUrl : s.desktopImage) || '',
          primaryCtaLabel: (useStorefront ? siteCfg?.hero?.primaryCtaLabel : s.buttonText) || siteCfg?.hero?.primaryCtaLabel || 'Explore Our Collection',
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
          focalX: s.focalX ?? 60,
          focalY: s.focalY ?? 15,
          desktopZoom: s.desktopZoom ?? 100,
          mobileFocalX: s.mobileFocalX ?? 50,
          mobileFocalY: s.mobileFocalY ?? 15,
          mobileZoom: s.mobileZoom ?? 100,
        };
      })
    : [heroData];

  return (
    <div className="bg-[#FFFDF7] text-[#080808]">
      {/* 1. SEAMLESS INDIAN COUTURE EDITORIAL HERO */}
      {loadingConfig ? (
        <section aria-label="Loading Featured Couture Campaign" className="bg-[#FFFDF7] border-b border-[#D6B66B]/60">
          <div className="max-w-[1380px] mx-auto px-3 sm:px-5 lg:px-6 pt-1 pb-4 sm:pb-6">
            <div className="rounded-[18px] lg:rounded-[24px] bg-gradient-to-br from-[#FAF4EB] via-[#F4EADF] to-[#ECE0D0] border border-[#D6B66B]/60 min-h-[380px] lg:min-h-[470px] animate-pulse" />
          </div>
        </section>
      ) : (
        <HomepageHero
          heroData={heroData}
          slides={heroSlidesList}
          slideCount={slideCount}
          heroIndex={heroIndex}
          onSelectSlide={setHeroIndex}
          onNavigate={onNavigate}
          onSelectCategory={onSelectCategory}
          onOpenCollection={onOpenCollection}
        />
      )}

      {/* 1B. KINETIC COUTURE RUNWAY MARQUEE */}
      <div className="bg-[#080808] border-y border-[#D6B66B]/40 py-2.5 select-none">
        <div className="gcg-marquee-viewport">
          <div className="gcg-marquee-track items-center gap-8 text-xs font-semibold tracking-[0.08em] text-[#E8CC86]">
            {[0, 1].map((dup) => (
              <div key={dup} aria-hidden={dup === 1 ? 'true' : undefined} className="flex items-center gap-8 pr-8 shrink-0">
                <span className="inline-flex items-center gap-2.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#D6B66B]" aria-hidden="true" />
                  <span>Bespoke Bridal Blouses</span>
                </span>
                <span className="text-[#D6B66B]/40">✦</span>
                <span>Hand-Crafted Aari &amp; Zardozi</span>
                <span className="text-[#D6B66B]/40">✦</span>
                <span>Pure Kanchipuram &amp; Festive Silks</span>
                <span className="text-[#D6B66B]/40">✦</span>
                <span>Digital Custom Tailoring Studio</span>
                <span className="text-[#D6B66B]/40">✦</span>
                <span>Master Tailor Precision Fit</span>
                <span className="text-[#D6B66B]/40">✦</span>
                <span>Live Order Milestone Tracking</span>
                <span className="text-[#D6B66B]/40">✦</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 1C. VERIFIED TRUST & PURCHASE CONFIDENCE BAR */}
      <section aria-label="Storefront assurances and support" className="bg-[#FAF4EB] border-b border-[#EFE8D8]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#EFE8D8]">
              <div className="w-9 h-9 rounded-full bg-[#FAF4EB] border border-[#D6B66B]/60 flex items-center justify-center shrink-0 text-[#8F702E]">
                <Truck className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#080808]">Live Order Tracking</p>
                <p className="text-xs text-[#4A3E2D]">Workshop stages &amp; doorstep dispatch</p>
              </div>
            </div>
            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#EFE8D8]">
              <div className="w-9 h-9 rounded-full bg-[#FAF4EB] border border-[#D6B66B]/60 flex items-center justify-center shrink-0 text-[#8F702E]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#080808]">Secure Razorpay Checkout</p>
                <p className="text-xs text-[#4A3E2D]">Encrypted UPI, cards &amp; netbanking</p>
              </div>
            </div>
            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#EFE8D8]">
              <div className="w-9 h-9 rounded-full bg-[#FAF4EB] border border-[#D6B66B]/60 flex items-center justify-center shrink-0 text-[#8F702E]">
                <Scissors className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#080808]">Master Tailor Precision Fit</p>
                <p className="text-xs text-[#4A3E2D]">Saved measurements &amp; QC inspection</p>
              </div>
            </div>
            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#EFE8D8]">
              <div className="w-9 h-9 rounded-full bg-[#FAF4EB] border border-[#D6B66B]/60 flex items-center justify-center shrink-0 text-[#8F702E]">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#080808]">Dedicated Atelier Support</p>
                <p className="text-xs text-[#4A3E2D]">
                  <a
                    href="tel:+919840000000"
                    aria-label="Call Atelier Support: +91 98400 00000"
                    className="inline-flex items-center min-h-[24px] underline-offset-2 hover:underline"
                  >
                    +91 98400 00000
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 8-CATEGORY LUXURY PORTRAIT STRIP */}
      <section className="bg-[#FFFDF7] py-6 sm:py-8">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3.5">
            {loadingConfig
              ? Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="rounded-[12px] overflow-hidden bg-[#F5EBD0] border border-[#EFE8D8]">
                    <div className="aspect-[4/5] w-full bg-[#FFFDF7] animate-pulse" />
                    <div className="h-8 bg-[#F5EBD0] animate-pulse" />
                  </div>
                ))
              : activeCategories.map((cat: any) => {
                  const resolvedImg = cat.image || findCategoryFallbackImage(cat.title);
                  return (
                    <button
                      key={cat.title}
                      type="button"
                      aria-label={`Shop ${cat.title} category`}
                      onClick={() => (onSelectCategory ? onSelectCategory(cat.title) : onNavigate(cat.page))}
                      className="group gcg-card-3d rounded-xl overflow-hidden bg-[#F5EBD0] border border-[#E5D4A6] hover:border-[#D6B66B] flex flex-col text-center cursor-pointer"
                    >
                      <div className="relative aspect-[4/5] w-full overflow-hidden bg-gradient-to-br from-[#FAF4EB] to-[#EFE5D1] flex items-center justify-center">
                        {resolvedImg ? (
                          <img
                            src={toOptimizedMediaUrl(resolvedImg, 400)}
                            srcSet={buildMediaSrcSet(resolvedImg)}
                            sizes="(max-width: 640px) 46vw, (max-width: 1024px) 22vw, 160px"
                            alt={cat.title}
                            width={400}
                            height={500}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover object-top group-hover:scale-110 transition-transform duration-700 ease-out"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center px-3" aria-hidden="true">
                            <span className="font-luxury-serif text-2xl text-[#8F702E]/70">GCG</span>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/45 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                      </div>
                      <div className="w-full px-2 py-2.5 bg-[#F5EBD0] group-hover:bg-[#080808] text-[#080808] group-hover:text-[#E8CC86] transition-colors flex items-center justify-center gap-1 text-xs font-bold">
                        <span className="truncate">{cat.title}</span>
                        <ArrowRight className="w-3 h-3 shrink-0 text-[#4A3E2D] group-hover:text-[#D6B66B] group-hover:translate-x-0.5 transition-all" aria-hidden="true" />
                      </div>
                    </button>
                  );
                })}
          </div>
        </div>
      </section>

      {/* 2A. 2027 INTERACTIVE HANGING GARMENT RACK SHOWCASE */}
      {!loadingCatalog && products.length > 0 && (
        <Suspense fallback={null}>
          <HangingGarmentRack
            items={products.slice(0, 18).map((p) => {
              const cardItem = toCatalogItem(p);
              return {
                id: p.id,
                name: p.name,
                category: p.category || 'Couture',
                price: Number(cardItem.price || p.price || p.basePrice || 0),
                imageUrl: toOptimizedMediaUrl(cardItem.imageUrl, 400) || '',
                variants: p.variants,
                catalogItem: cardItem,
              };
            })}
            wishlist={wishlist}
            onToggleWishlist={onToggleWishlist}
            onAddToCart={onAddToCart}
            onOpenProduct={onOpenProduct}
            onBrowseAll={() => onNavigate('SHOP')}
          />
        </Suspense>
      )}

      {/* 2B. FUTURISTIC INTERACTIVE SLIDING COUTURE RUNWAY */}
      {!loadingCatalog && products.length >= 3 && (
        <section className="relative py-10 sm:py-14 bg-[#080808] text-white overflow-hidden border-y border-[#D6B66B]/35">
          {/* Architectural Grid & Ambient Gold Orb Graphics */}
          <div aria-hidden="true" className="absolute inset-0 gcg-futuristic-grid opacity-75 pointer-events-none" />
          <div
            aria-hidden="true"
            className="gcg-orb-glow pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full blur-[110px]"
            style={{ background: 'radial-gradient(circle, rgba(214,182,107,0.34) 0%, rgba(214,182,107,0) 70%)' }}
          />
          <div
            aria-hidden="true"
            className="gcg-orb-glow pointer-events-none absolute -bottom-28 -right-24 w-[420px] h-[420px] rounded-full blur-[120px]"
            style={{ background: 'radial-gradient(circle, rgba(184,149,69,0.28) 0%, rgba(184,149,69,0) 70%)' }}
          />

          <div className="relative z-10 max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full gcg-hud-glass text-xs font-semibold tracking-[0.06em] text-[#E8CC86]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D6B66B] gcg-pulse-dot" />
                <span>Atelier Runway · Live Sliding Showcase</span>
              </div>
              <h2 className="font-luxury-serif font-normal text-3xl sm:text-4xl text-white leading-tight">
                Signature Couture in Motion
              </h2>
            </div>

            <div
              id="couture-runway-track"
              ref={runwayScrollRef}
              onMouseEnter={() => setRunwayHovered(true)}
              onMouseLeave={() => setRunwayHovered(false)}
              className="flex gap-4 sm:gap-5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 -mx-1 px-1"
            >
              {products.slice(0, 12).map((product, idx) => {
                const cardItem = toCatalogItem(product);
                const imgSrc = cardItem.imageUrl || '';
                return (
                  <div
                    key={product.id}
                    className="group relative snap-start shrink-0 w-[240px] sm:w-[275px] rounded-[16px] overflow-hidden border border-[#D6B66B]/35 hover:border-[#D6B66B] bg-[#12100C] transition-all duration-500 hover:-translate-y-1.5 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.75)] flex flex-col"
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#1A1610]">
                      <button
                        type="button"
                        onClick={() => (onOpenProduct ? onOpenProduct(product.id) : onNavigate('SHOP'))}
                        aria-label={`Runway view: ${product.name}`}
                        className="block w-full h-full p-0 border-0 bg-transparent cursor-pointer"
                      >
                        <img
                          src={toOptimizedMediaUrl(imgSrc, 400)}
                          srcSet={buildMediaSrcSet(imgSrc)}
                          sizes="(max-width: 640px) 240px, 275px"
                          alt={product.name}
                          width={400}
                          height={500}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover object-top group-hover:scale-110 transition-transform duration-700 ease-out"
                        />
                      </button>
                      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/15 to-transparent" />
                      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-full gcg-hud-glass text-xs font-semibold text-[#E8CC86]">
                        {String(idx + 1).padStart(2, '0')} · {product.category || 'Couture'}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setQuickViewProduct(cardItem);
                        }}
                        aria-label={`Runway quick view: ${product.name}`}
                        className="absolute top-3 right-3 w-9 h-9 rounded-full gcg-hud-glass text-white hover:bg-[#D6B66B] hover:text-[#080808] flex items-center justify-center transition-all cursor-pointer"
                      >
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="p-4 flex flex-col justify-between gap-3 flex-1">
                      <div>
                        <h3 className="font-luxury-serif text-lg text-white line-clamp-1 group-hover:text-[#E8CC86] transition-colors">
                          {product.name}
                        </h3>
                        <p className="luxury-price text-sm font-bold text-[#D6B66B] mt-0.5">
                          {Number(cardItem.price || 0) > 0
                            ? `₹${Number(cardItem.price || 0).toLocaleString('en-IN')}`
                            : 'Made to Order'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => (onOpenProduct ? onOpenProduct(product.id) : onNavigate('SHOP'))}
                        aria-label={`Explore ${product.name}`}
                        className="gcg-shimmer-btn w-full py-2 px-3 rounded-xl bg-[#1C170F] hover:bg-[#D6B66B] text-[#E8CC86] hover:text-[#080808] border border-[#D6B66B]/45 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <span>Explore Piece</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Centered Runway Controls Directly Below Track */}
            <div className="flex items-center justify-center gap-3 pt-1" role="group" aria-label="Couture runway controls">
              <button
                type="button"
                onClick={() => scrollRunway('prev')}
                aria-controls="couture-runway-track"
                aria-label="Slide Runway Left"
                className="gcg-btn-icon"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setRunwayAutoPlay((v) => !v)}
                aria-controls="couture-runway-track"
                aria-pressed={!runwayAutoPlay}
                aria-label={runwayAutoPlay ? 'Pause auto-slide' : 'Resume auto-slide'}
                className="h-11 px-4 rounded-full gcg-hud-glass text-[#E8CC86] hover:bg-[#D6B66B] hover:text-[#080808] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {runwayAutoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{runwayAutoPlay ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => scrollRunway('next')}
                aria-controls="couture-runway-track"
                aria-label="Slide Runway Right"
                className="gcg-btn-icon"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 3B. FEATURED COLLECTIONS (FROM DATABASE) */}
      {Array.isArray(cmsHome?.collections) && cmsHome.collections.length > 0 && (
        <section className="py-9 sm:py-11 bg-[#FFFDF7] border-b border-[#EFE8D8]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex items-end justify-between border-b border-[#EFE8D8] pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#D6B66B] font-semibold">
                  Curated Edits
                </p>
                <h2 className="font-luxury-serif font-normal text-[24px] sm:text-[28px] lg:text-[32px] text-[#080808]">
                  Featured Collections
                </h2>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {cmsHome.collections.map((col: any) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => (onOpenCollection ? onOpenCollection(col.slug) : onNavigate('COLLECTIONS'))}
                  aria-label={`Explore ${col.name} collection`}
                  className="group card-luxury rounded-xl border border-[#EFE8D8] hover:border-[#D6B66B] transition-all overflow-hidden cursor-pointer flex flex-col justify-between text-left p-0"
                >
                  <div className="relative aspect-[4/5] w-full bg-[#F5EBD0] overflow-hidden">
                    {col.coverImage ? (
                      <img
                        src={col.coverImage}
                        alt={col.name}
                        loading="lazy"
                        className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-luxury-serif text-3xl text-[#111111]/25" aria-hidden="true">
                        GCG
                      </div>
                    )}
                  </div>
                  <div className="p-4 sm:p-5 space-y-1.5 w-full">
                    <div className="flex items-center justify-between text-xs text-[#4A3E2D] font-semibold">
                      <span>Collection</span>
                      <span>{col.productCount ?? (col.products || []).length} Pieces</span>
                    </div>
                    <h3 className="font-luxury-serif text-xl text-[#080808] group-hover:text-[#111111] transition-colors">
                      {col.name}
                    </h3>
                    {col.description && (
                      <p className="text-xs text-[#4A3E2D] line-clamp-2 leading-relaxed">{col.description}</p>
                    )}
                    <div className="pt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#080808]">
                      <span>Explore Collection</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#8F702E] group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3C. EDITORIAL STORIES (FROM DATABASE) */}
      {Array.isArray(cmsHome?.editorials) && cmsHome.editorials.length > 0 && (
        <section className="py-9 sm:py-11 bg-white border-b border-[#EFE8D8]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            {cmsHome.editorials.map((ed: any) => (
              <div
                key={ed.id}
                className={`${ed.desktopVisible === false ? 'md:hidden' : ''} ${ed.mobileVisible === false ? 'hidden md:block' : ''}`}
              >
                {ed.layoutType === 'SPLIT' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center bg-[#FFFDF7] border border-[#EFE8D8] rounded-[12px] overflow-hidden">
                    {ed.mainImage && (
                      <img src={ed.mainImage} alt={ed.altText || ed.heading} loading="lazy" className="w-full aspect-[4/5] max-h-[420px] object-cover" />
                    )}
                    <div className="p-6 sm:p-9 space-y-3">
                      {ed.subtitle && <p className="text-[11px] uppercase tracking-[0.22em] text-[#D6B66B] font-semibold">{ed.subtitle}</p>}
                      <h2 className="font-luxury-serif text-[24px] sm:text-[30px] text-[#080808]">{ed.heading}</h2>
                      {ed.description && <p className="text-sm text-[#4A3E2D] leading-relaxed">{ed.description}</p>}
                      <button
                        type="button"
                        onClick={() => (ed.collectionSlug && onOpenCollection ? onOpenCollection(ed.collectionSlug) : onNavigate('SHOP'))}
                        className="px-5 py-2.5 rounded-[8px] bg-[#111111] hover:bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <span>{ed.ctaText || 'Explore Story'}</span>
                        <ArrowRight className="w-4 h-4 text-[#D6B66B]" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="relative bg-[#111111] text-white rounded-[12px] overflow-hidden">
                    {ed.mainImage && (
                      <img src={ed.mainImage} alt={ed.altText || ed.heading} loading="lazy" className="w-full h-[300px] sm:h-[380px] object-cover opacity-55" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/85 via-[#111111]/30 to-transparent flex items-end">
                      <div className="p-6 sm:p-10 max-w-2xl space-y-2.5">
                        {ed.subtitle && <p className="text-[11px] uppercase tracking-[0.22em] text-[#D6B66B] font-semibold">{ed.subtitle}</p>}
                        <h2 className="font-luxury-serif text-[26px] sm:text-[34px] text-white">{ed.heading}</h2>
                        {ed.description && <p className="text-sm text-[#FFFDF7]/85 leading-relaxed">{ed.description}</p>}
                        <button
                          type="button"
                          onClick={() => (ed.collectionSlug && onOpenCollection ? onOpenCollection(ed.collectionSlug) : onNavigate('SHOP'))}
                          className="mt-1.5 px-5 py-2.5 rounded-[8px] bg-[#FFFDF7] text-[#111111] hover:bg-[#D6B66B] text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <span>{ed.ctaText || 'Explore Story'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. ALL PRODUCTS SHOWCASE WITH CATEGORY FILTER TABS */}
      {!loadingCatalog && products.length > 0 && (
        <section className="py-10 sm:py-12 bg-white border-b border-[#EFE8D8]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EFE8D8] pb-4">
              <div>
                <p className="text-xs tracking-[0.08em] text-[#8F702E] font-semibold">
                  Curated Edit
                </p>
                <h2 className="font-luxury-serif font-normal text-2xl sm:text-3xl text-[#080808]">
                  {selectedCategoryTab.name} ({selectedCategoryTab.items.length})
                </h2>
              </div>

              <div role="tablist" aria-label="Product categories" className="flex flex-wrap items-center gap-2">
                <button
                  role="tab"
                  type="button"
                  aria-selected={isAllCategoriesTab}
                  onClick={() => setActiveCatTab('ALL')}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer border ${
                    isAllCategoriesTab
                      ? 'bg-[#080808] text-[#FFFDF7] border-[#080808]'
                      : 'bg-white text-[#4A3E2D] border-[#EFE8D8] hover:border-[#D6B66B] hover:text-[#080808]'
                  }`}
                >
                  All Products ({products.length})
                </button>
                {dynamicCategories.map((cat) => {
                  const isActive = !isAllCategoriesTab && selectedCategoryTab.name === cat.name;
                  return (
                    <button
                      key={cat.name}
                      role="tab"
                      type="button"
                      aria-selected={isActive}
                      onClick={() => setActiveCatTab(cat.name)}
                      className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer border ${
                        isActive
                          ? 'bg-[#080808] text-[#FFFDF7] border-[#080808]'
                          : 'bg-white text-[#4A3E2D] border-[#EFE8D8] hover:border-[#D6B66B] hover:text-[#080808]'
                      }`}
                    >
                      {cat.name} ({cat.count})
                    </button>
                  );
                })}
              </div>
            </div>

            <div role="tabpanel" className="space-y-5">
              {/* Dynamic Catalogue Filter & Sort Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-[#FAF4EB]/70 border border-[#EFE8D8]">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter by price range"
                    value={homePriceFilter}
                    onChange={(e) => setHomePriceFilter(e.target.value as any)}
                    className="min-h-[36px] px-3 py-1.5 rounded-md bg-white border border-[#E5DAC4] text-xs font-medium text-[#080808] cursor-pointer"
                  >
                    <option value="ALL">All Prices</option>
                    <option value="UNDER_2000">Under ₹2,000</option>
                    <option value="2000_5000">₹2,000 – ₹5,000</option>
                    <option value="ABOVE_5000">Above ₹5,000</option>
                  </select>

                  {availableColors.length > 0 && (
                    <select
                      aria-label="Filter by colour"
                      value={homeColorFilter}
                      onChange={(e) => setHomeColorFilter(e.target.value)}
                      className="min-h-[36px] px-3 py-1.5 rounded-md bg-white border border-[#E5DAC4] text-xs font-medium text-[#080808] cursor-pointer"
                    >
                      <option value="ALL">All Colours</option>
                      {availableColors.map((clr) => (
                        <option key={clr} value={clr}>{clr}</option>
                      ))}
                    </select>
                  )}

                  {availableFabrics.length > 0 && (
                    <select
                      aria-label="Filter by fabric"
                      value={homeFabricFilter}
                      onChange={(e) => setHomeFabricFilter(e.target.value)}
                      className="min-h-[36px] px-3 py-1.5 rounded-md bg-white border border-[#E5DAC4] text-xs font-medium text-[#080808] cursor-pointer"
                    >
                      <option value="ALL">All Fabrics</option>
                      {availableFabrics.map((fab) => (
                        <option key={fab} value={fab}>{fab}</option>
                      ))}
                    </select>
                  )}

                  {availableOccasions.length > 0 && (
                    <select
                      aria-label="Filter by occasion"
                      value={homeOccasionFilter}
                      onChange={(e) => setHomeOccasionFilter(e.target.value)}
                      className="min-h-[36px] px-3 py-1.5 rounded-md bg-white border border-[#E5DAC4] text-xs font-medium text-[#080808] cursor-pointer"
                    >
                      <option value="ALL">All Occasions</option>
                      {availableOccasions.map((occ) => (
                        <option key={occ} value={occ}>{occ}</option>
                      ))}
                    </select>
                  )}

                  <select
                    aria-label="Filter by availability"
                    value={homeAvailabilityFilter}
                    onChange={(e) => setHomeAvailabilityFilter(e.target.value as any)}
                    className="min-h-[36px] px-3 py-1.5 rounded-md bg-white border border-[#E5DAC4] text-xs font-medium text-[#080808] cursor-pointer"
                  >
                    <option value="ALL">All Availability</option>
                    <option value="IN_STOCK">In Stock</option>
                    <option value="MADE_TO_ORDER">Made to Order</option>
                  </select>

                  {hasActiveHomeFilters && (
                    <button
                      type="button"
                      onClick={resetHomeFilters}
                      className="min-h-[36px] px-3 py-1.5 rounded-md bg-white border border-[#D6B66B] text-xs font-semibold text-[#080808] hover:bg-[#080808] hover:text-[#FFFDF7] transition-colors cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5 ml-auto">
                  <span role="status" aria-live="polite" className="text-xs font-medium text-[#4A3E2D]">
                    Showing {filteredHomeProducts.length} of {selectedCategoryTab.items.length}
                  </span>
                  <select
                    aria-label="Sort products"
                    value={homeSortBy}
                    onChange={(e) => setHomeSortBy(e.target.value as any)}
                    className="min-h-[36px] px-3 py-1.5 rounded-md bg-white border border-[#E5DAC4] text-xs font-semibold text-[#080808] cursor-pointer"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="newest">New Arrivals</option>
                  </select>
                </div>
              </div>

              {filteredHomeProducts.length === 0 ? (
                <div className="py-10 text-center space-y-3 rounded-xl border border-[#EFE8D8] bg-[#FAF4EB]/40">
                  <p className="text-sm font-medium text-[#080808]">No garments match the selected filters.</p>
                  <button
                    type="button"
                    onClick={resetHomeFilters}
                    className="gcg-btn-secondary"
                  >
                    Clear All Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
                  {filteredHomeProducts.map((product) => {
                    const cardItem = toCatalogItem(product);
                    return (
                      <ProductCard
                        key={product.id}
                        product={cardItem}
                        isWishlisted={wishlist.includes(product.id)}
                        onToggleWishlist={onToggleWishlist}
                        onQuickView={setQuickViewProduct}
                        onAddToCart={onAddToCart}
                        onOpenProduct={(pid) => (onOpenProduct ? onOpenProduct(pid) : onNavigate('SHOP'))}
                      />
                    );
                  })}
                </div>
              )}

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() =>
                    !isAllCategoriesTab && onSelectCategory
                      ? onSelectCategory(selectedCategoryTab.name)
                      : onNavigate('SHOP')
                  }
                  className="gcg-btn-secondary"
                >
                  <span>{isAllCategoriesTab ? 'Open Full Shop' : `View All ${selectedCategoryTab.name}`}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. FUTURISTIC BESPOKE STUDIO EDITORIAL BANNER & 4-STEP DIGITAL ATELIER */}
      {siteCfg?.bespokeBanner?.enabled !== false && (
        <section className="relative pt-12 md:pt-16 pb-16 md:pb-20 bg-[#080808] text-white overflow-hidden border-y border-[#D6B66B]/40">
          <div aria-hidden="true" className="absolute inset-0 gcg-futuristic-grid opacity-70 pointer-events-none" />
          <div
            aria-hidden="true"
            className="gcg-orb-glow pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[540px] h-[240px] rounded-full blur-[110px]"
            style={{ background: 'radial-gradient(circle, rgba(214,182,107,0.28) 0%, rgba(214,182,107,0) 70%)' }}
          />
          <div className="relative z-10 max-w-[1200px] mx-auto px-5 md:px-8 space-y-10">
            <div className="text-center space-y-4 max-w-2xl mx-auto">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full gcg-hud-glass text-xs font-semibold tracking-[0.06em] text-[#E8CC86]">
                <Sparkles className="w-3.5 h-3.5 text-[#D6B66B]" />
                <span>{siteCfg?.bespokeBanner?.badge || 'Next-Gen Bespoke Studio'}</span>
              </div>
              <h2 className="font-luxury-serif font-normal text-3xl sm:text-4xl leading-tight text-white">
                {siteCfg?.bespokeBanner?.heading || 'Your Style. Your Design. Your Perfect Fit.'}
              </h2>
              <p className="text-sm sm:text-base text-[#FFFDF7]/85 max-w-xl mx-auto leading-relaxed font-light">
                {siteCfg?.bespokeBanner?.subheading || 'Create garments that reflect your personality. Choose your preferred style, fabric photos, necklines, and detailing online.'}
              </p>
            </div>

            {/* 4-Step Futuristic Digital Tailoring Pipeline */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  step: '01',
                  title: 'Select Garments',
                  desc: 'Pick bridal blouses, sarees, kurtis, or custom ensembles with exact quantities.',
                  icon: Scissors,
                },
                {
                  step: '02',
                  title: 'Upload Fabric Photos',
                  desc: 'Snap or upload fabric & inspiration images securely to encrypted cloud storage.',
                  icon: Camera,
                },
                {
                  step: '03',
                  title: 'Design Studio',
                  desc: 'Choose front neck, back neck, sleeve silhouettes & embroidery details visually.',
                  icon: Layers,
                },
                {
                  step: '04',
                  title: 'Master Stitch & Track',
                  desc: 'Receive a transparent quotation and track every workshop stage to delivery.',
                  icon: Truck,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="gcg-hud-glass gcg-card-3d rounded-2xl pt-6 pb-5 px-6 text-left space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold tracking-[0.14em] text-[#E8CC86]">
                        STEP {item.step}
                      </span>
                      <div className="w-11 h-11 rounded-full bg-[#D6B66B]/20 border border-[#D6B66B]/60 flex items-center justify-center text-[#E8CC86]">
                        <Icon className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                      </div>
                    </div>
                    <h3 className="font-luxury-serif text-xl text-white">{item.title}</h3>
                    <p className="text-xs text-[#FFFDF7]/80 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={handleStartCustomization}
                aria-label={`${siteCfg?.bespokeBanner?.ctaLabel || 'Launch Custom Tailoring Studio'} — Bespoke Studio`}
                className="gcg-btn-gold gcg-shimmer-btn min-h-[48px] px-8 py-3 shadow-[0_6px_16px_-4px_rgba(214,182,107,0.35)]"
              >
                <span>{siteCfg?.bespokeBanner?.ctaLabel || 'Launch Custom Tailoring Studio'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 6. BRAND STORY & ATELIER STANDARDS */}
      {siteCfg?.heritageSection?.enabled !== false && (
        <section className="py-10 sm:py-12 bg-[#FFFDF7] border-b border-[#EFE8D8]">
          <div className="max-w-[1240px] mx-auto px-5 md:px-8 grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10 items-center">
            <div className="space-y-3">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#D6B66B] font-semibold">
                {siteCfg?.heritageSection?.eyebrow || 'Heritage Atelier'}
              </p>
              <h2 className="font-luxury-serif font-normal text-[24px] sm:text-[30px] lg:text-[32px] text-[#080808]">
                {siteCfg?.heritageSection?.heading || 'Tailoring Craftsmanship Meets Contemporary Design'}
              </h2>
              <p className="text-sm text-[#4A3E2D] leading-relaxed">
                {siteCfg?.heritageSection?.body || 'Every garment at Giriraj City Garments is cut and finished by experienced master tailors—combining traditional Indian silhouettes, precision measurement records, and modern ready-to-wear styling.'}
              </p>
              <div className="flex flex-wrap gap-3 pt-1.5">
                <button
                  type="button"
                  onClick={() => onNavigate('TAILORING')}
                  className="btn-luxury-primary"
                >
                  Book Custom Tailoring
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('ABOUT')}
                  className="btn-luxury-secondary"
                >
                  Our Story
                </button>
              </div>
            </div>
            <div className="panel-luxury rounded-[14px] p-5 sm:p-6 space-y-4">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#D6B66B] font-semibold">
                Bespoke Atelier Standards
              </p>
              <h3 className="font-luxury-serif font-normal text-2xl text-[#080808]">
                Made to Measure, Built to Last
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-[13px] text-[#080808]">
                <li className="flex items-center gap-3">
                  <Scissors className="w-4 h-4 text-[#D6B66B] shrink-0" />
                  <span>Saved master measurements &amp; historical order snapshots</span>
                </li>
                <li className="flex items-center gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#D6B66B] shrink-0" />
                  <span>Dedicated Cutting, Stitching, and Quality Control checkpoints</span>
                </li>
                <li className="flex items-center gap-3">
                  <Truck className="w-4 h-4 text-[#D6B66B] shrink-0" />
                  <span>Live milestone tracking from booking through doorstep delivery</span>
                </li>
              </ul>
              <button
                type="button"
                onClick={() => onNavigate('TAILORING')}
                className="btn-luxury-secondary w-full text-center"
              >
                Book Guided Tailoring
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 7. FAQ */}
      <section className="py-10 sm:py-12 bg-white">
        <div className="max-w-[820px] mx-auto px-5 space-y-3">
          <h2 className="font-luxury-serif font-normal text-[24px] sm:text-[30px] text-center text-[#080808] mb-5">
            Frequently Asked Questions
          </h2>
          {FAQS.map((faq, idx) => (
            <div key={idx} className="border border-[#EFE8D8] rounded-[10px] bg-[#FFFDF7]/70 overflow-hidden">
              <button
                type="button"
                aria-expanded={openFaq === idx}
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left cursor-pointer"
              >
                <span className="text-sm font-semibold text-[#080808]">{faq.q}</span>
                {openFaq === idx ? <ChevronUp className="w-4 h-4 text-[#080808]" aria-hidden="true" /> : <ChevronDown className="w-4 h-4 text-[#4A3E2D]" aria-hidden="true" />}
              </button>
              {openFaq === idx && (
                <div className="px-4 pb-3.5 text-xs sm:text-[13px] text-[#4A3E2D] leading-relaxed">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {quickViewProduct && (
        <Suspense fallback={null}>
          <ProductQuickViewModal
            product={quickViewProduct}
            isWishlisted={wishlist.includes(quickViewProduct.id)}
            onToggleWishlist={(pid) => onToggleWishlist && onToggleWishlist(pid)}
            onAddToCart={(it, notes, qty) => onAddToCart && onAddToCart(it, notes, qty)}
            onOpenProduct={(pid) => (onOpenProduct ? onOpenProduct(pid) : onNavigate('SHOP'))}
            onClose={() => setQuickViewProduct(null)}
          />
        </Suspense>
      )}
    </div>
  );
};
