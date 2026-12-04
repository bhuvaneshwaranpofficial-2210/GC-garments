import React, { useState, useEffect } from 'react';
import { PublicPage } from './PublicHeader';
import type { CatalogItem } from './ShopPage';
import { ProductCard } from './ProductCard';
import { ProductQuickViewModal } from './ProductQuickViewModal';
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
  Headphones,
  Gem,
} from 'lucide-react';

interface HomeProduct {
  id: string;
  name: string;
  category: string;
  basePrice: number;
  mainImage?: string;
  images?: string[];
  variants?: { size?: string; color?: string; price?: number }[];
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
  {
    title: 'Gagra Top',
    sub: 'Festive & Bridal Flair',
    image: '/assets/fashion/categories/cat-gagra-top.webp',
    page: 'SHOP' as PublicPage,
  },
  {
    title: 'Skirt Top',
    sub: 'Graceful Flared Sets',
    image: '/assets/fashion/categories/cat-skirt-top.webp',
    page: 'SHOP' as PublicPage,
  },
  {
    title: 'Jean Top',
    sub: 'Modern Chic Fusion',
    image: '/assets/fashion/categories/cat-jean-top.webp',
    page: 'SHOP' as PublicPage,
  },
  {
    title: 'Kurthi',
    sub: 'Everyday Elegance',
    image: '/assets/fashion/categories/cat-kurthi.webp',
    page: 'SHOP' as PublicPage,
  },
  {
    title: 'Short Top',
    sub: 'Contemporary Fit',
    image: '/assets/fashion/categories/cat-short-top.webp',
    page: 'SHOP' as PublicPage,
  },
  {
    title: 'Long Top',
    sub: 'Flowing Silhouettes',
    image: '/assets/fashion/categories/cat-long-top.webp',
    page: 'SHOP' as PublicPage,
  },
  {
    title: 'Anarkali / Frock',
    sub: 'Royal Floor-Length',
    image: '/assets/fashion/categories/cat-anarkali.webp',
    page: 'SHOP' as PublicPage,
  },
  {
    title: 'Saree',
    sub: 'Classic Silk & Drape',
    image: '/assets/fashion/categories/cat-saree.webp',
    page: 'SHOP' as PublicPage,
  },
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

  const toCatalogItem = (p: HomeProduct): CatalogItem => ({
    id: p.id,
    name: p.name,
    category: p.category,
    description: '',
    customizable: true,
    sizes: Array.from(new Set((p.variants || []).map((v) => v.size || '').filter(Boolean))),
    fabricNote: '',
    price: Number(p.basePrice || 0),
    imageUrl: p.mainImage || p.images?.[0] || '',
    images: p.images || (p.mainImage ? [p.mainImage] : []),
    variants: (p.variants || []).map((v) => ({
      size: v.size || '',
      color: v.color || '',
      stock: 1,
      priceAdjustment: v.price ? Number(v.price) - Number(p.basePrice || 0) : 0,
    })),
  });
  const [siteCfg, setSiteCfg] = useState<any>(() => {
    try {
      const raw = localStorage.getItem('gcg_storefront_config_cache');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [cmsHome, setCmsHome] = useState<any>(() => {
    try {
      const raw = localStorage.getItem('gcg_public_homepage_cache');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loadingConfig, setLoadingConfig] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('gcg_storefront_config_cache') && !localStorage.getItem('gcg_public_homepage_cache');
    } catch {
      return true;
    }
  });
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    let active = true;
    const p1 = fetch('/api/public/homepage', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setCmsHome(data);
          try { localStorage.setItem('gcg_public_homepage_cache', JSON.stringify(data)); } catch {}
        }
      })
      .catch(() => {});

    const p2 = fetch('/api/public/storefront-config', { cache: 'no-store' })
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

    fetch('/api/catalog', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!active) return;
        const list: HomeProduct[] = Array.isArray(data) ? data : data?.products || [];
        setProducts(list.filter((p) => !p.publicationStatus || p.publicationStatus === 'PUBLISHED'));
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
        titleLine1: (preferStorefrontHero ? siteCfg?.hero?.titleLine1 : cmsHeroSlide.heading) || siteCfg?.hero?.titleLine1 || 'Elegance in',
        titleAccent: (preferStorefrontHero ? siteCfg?.hero?.titleAccent : cmsHeroSlide.titleAccent) || siteCfg?.hero?.titleAccent || 'Every Stitch',
        subtitle: cmsHeroSlide.subtitle || 'Curated Indian Couture & Bespoke Atelier Tailoring',
        imageUrl: preferStorefrontHero
          ? siteCfg.hero.imageUrl
          : cmsHeroSlide.desktopImage || siteCfg?.hero?.imageUrl || '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5',
        primaryCtaLabel: (preferStorefrontHero ? siteCfg?.hero?.primaryCtaLabel : cmsHeroSlide.buttonText) || siteCfg?.hero?.primaryCtaLabel || 'Shop the Collection',
        secondaryCtaLabel: (preferStorefrontHero ? siteCfg?.hero?.secondaryCtaLabel : cmsHeroSlide.secondaryButtonText) || siteCfg?.hero?.secondaryCtaLabel || 'Bespoke Tailoring',
        focalX: cmsHeroSlide.focalX ?? 50,
        focalY: cmsHeroSlide.focalY ?? 15,
      }
    : {
        eyebrow: siteCfg?.hero?.eyebrow || 'Giriraj City Garments',
        titleLine1: siteCfg?.hero?.titleLine1 || 'Elegance in',
        titleAccent: siteCfg?.hero?.titleAccent || 'Every Stitch',
        subtitle: 'Curated Indian Couture & Bespoke Atelier Tailoring',
        imageUrl: siteCfg?.hero?.imageUrl || '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5',
        primaryCtaLabel: siteCfg?.hero?.primaryCtaLabel || 'Shop the Collection',
        secondaryCtaLabel: siteCfg?.hero?.secondaryCtaLabel || 'Bespoke Tailoring',
        focalX: 50,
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
          image: useStorefrontImg ? sc.image : c.image || '/assets/fashion/categories/cat-kurthi.webp',
          page: 'SHOP' as PublicPage,
        };
      })
    : Array.isArray(siteCfg?.categories) && siteCfg.categories.length > 0
      ? siteCfg.categories
          .filter((c: any) => c.enabled !== false)
          .map((c: any) => ({ title: c.title, sub: c.sub, image: c.image, page: 'SHOP' as PublicPage }))
      : EDITORIAL_CATEGORIES;

  return (
    <div className="bg-white text-[#181615]">
      {/* 1. CONTAINED EDITORIAL HERO BANNER (Aza-inspired, full container width) */}
      <section className="bg-white pt-4 sm:pt-5 pb-8">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="w-full relative rounded-2xl overflow-hidden bg-[#1E1A18] shadow-sm border border-[#EAE6E1] h-[380px] sm:h-[460px] lg:h-[540px]">
            {loadingConfig ? (
              <div className="w-full h-full animate-pulse bg-[#2A2522]" />
            ) : (
            <img
              src={heroData.imageUrl}
              alt={`${heroData.eyebrow} — ${heroData.titleLine1} ${heroData.titleAccent}`}
              style={{ objectPosition: `${heroData.focalX ?? 50}% ${heroData.focalY ?? 15}%` }}
              onError={(e) => {
                const target = e.currentTarget;
                const fallback = '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5';
                if (!target.src.includes('hero-fashion-group-4k.webp')) {
                  target.src = fallback;
                }
              }}
              className="w-full h-full object-cover transition-transform duration-[4000ms] ease-out hover:scale-[1.02]"
            />
            )}

            {/* Editorial gradient scrim for crisp contrast */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-black/50 pointer-events-none" />

            {/* Carousel Controls */}
            {cmsSlides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setHeroIndex((prev) => (prev - 1 + cmsSlides.length) % cmsSlides.length)}
                  aria-label="Previous Slide"
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/85 hover:bg-white text-[#181615] flex items-center justify-center shadow-md transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setHeroIndex((prev) => (prev + 1) % cmsSlides.length)}
                  aria-label="Next Slide"
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/85 hover:bg-white text-[#181615] flex items-center justify-center shadow-md transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {/* Editorial Hero Copy */}
            <div className="absolute inset-x-0 bottom-11 sm:bottom-12 z-10 px-6 sm:px-12 flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="space-y-2 max-w-xl">
                <p className="text-xs sm:text-sm uppercase tracking-[0.26em] text-[#E6C79C] font-semibold">
                  {heroData.eyebrow}
                </p>
                <h1
                  className="font-luxury-serif font-normal text-4xl sm:text-5xl lg:text-[clamp(3.25rem,5.2vw,4.75rem)] leading-[1.03]"
                  style={{ color: '#FFFFFF' }}
                >
                  {heroData.titleLine1} <span className="italic text-[#E6C79C]">{heroData.titleAccent}</span>
                </h1>
                <p className="hidden sm:block text-sm sm:text-base text-white/90 font-light tracking-wide">
                  {heroData.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('SHOP')}
                  className="px-7 py-3.5 rounded-full bg-white hover:bg-[#B84323] text-[#181615] hover:text-white text-xs sm:text-[13px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  <span>{heroData.primaryCtaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('TAILORING')}
                  className="px-7 py-3.5 rounded-full border border-white/80 bg-black/30 hover:bg-white hover:text-[#181615] text-white text-xs sm:text-[13px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer backdrop-blur-xs"
                >
                  {heroData.secondaryCtaLabel}
                </button>
              </div>
            </div>

            {/* Bottom Terracotta Editorial Strip (Aza-style) */}
            <div className="absolute inset-x-0 bottom-0 z-10 bg-[#B84323]/95 backdrop-blur-xs text-white py-2 px-4 text-center">
              <p className="text-[11px] sm:text-xs uppercase tracking-[0.22em] font-medium truncate">
                GAGRA TOP &nbsp;|&nbsp; SKIRT TOP &nbsp;|&nbsp; KURTHI &nbsp;|&nbsp; ANARKALI &nbsp;|&nbsp; SAREE &nbsp;|&nbsp; BESPOKE TAILORING
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. "SHOP BY CATEGORY" CIRCULAR MEDALLION STRIP (Aza-inspired) */}
      <section className="bg-white py-8 sm:py-10 border-b border-[#EAE6E1]">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 space-y-1.5">
            <h2 className="font-luxury-serif font-normal text-3xl sm:text-[42px] text-[#181615]">
              Shop By Category
            </h2>
            <p className="text-xs sm:text-sm uppercase tracking-[0.22em] text-[#6E6A66]">
              Eight Signature Silhouettes
            </p>
          </div>

          <div className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory sm:grid sm:grid-cols-4 lg:grid-cols-8 sm:gap-4">
            {loadingConfig
              ? Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="flex-none w-28 sm:w-auto flex flex-col items-center">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 lg:w-[104px] lg:h-[104px] rounded-full bg-[#FAF8F6] animate-pulse ring-1 ring-[#EAE6E1]" />
                    <div className="mt-3 h-3.5 w-16 bg-[#FAF8F6] animate-pulse rounded" />
                  </div>
                ))
              : activeCategories.map((cat: any) => (
              <button
                key={cat.title}
                type="button"
                onClick={() => (onSelectCategory ? onSelectCategory(cat.title) : onNavigate(cat.page))}
                className="flex-none w-28 sm:w-auto snap-start group flex flex-col items-center text-center cursor-pointer"
              >
                <div className="w-20 h-20 sm:w-24 sm:h-24 lg:w-[104px] lg:h-[104px] rounded-full overflow-hidden ring-1 ring-[#EAE6E1] group-hover:ring-2 group-hover:ring-[#B84323] bg-[#FAF8F6] shadow-xs transition-all duration-300">
                  <img
                    src={cat.image}
                    alt={cat.title}
                    loading="lazy"
                    onError={(e) => {
                      const target = e.currentTarget;
                      const slug = String(cat.title || '').toLowerCase().includes('saree') ? 'cat-saree.webp' : 'cat-kurthi.webp';
                      if (!target.src.includes(slug)) {
                        target.src = `/assets/fashion/categories/${slug}`;
                      }
                    }}
                    className="w-full h-full object-cover object-top group-hover:scale-108 transition-transform duration-500 ease-out"
                  />
                </div>
                <h3 className="mt-3 text-[15px] font-medium text-[#181615] group-hover:text-[#B84323] transition-colors">
                  {cat.title}
                </h3>
                <p className="text-xs text-[#6E6A66] line-clamp-1">{cat.sub}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. MINIMALIST TRUST STRIP */}
      <section className="bg-[#FAF8F6] border-b border-[#EAE6E1]">
        <div className="max-w-[1480px] mx-auto px-5 py-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-[13px] font-medium text-[#4A4642]">
          <div className="flex items-center justify-center sm:justify-start gap-2.5"><Gem className="w-4 h-4 text-[#B84323] shrink-0" /><span>Premium Quality Fabrics</span></div>
          <div className="flex items-center justify-center sm:justify-start gap-2.5"><Scissors className="w-4 h-4 text-[#B84323] shrink-0" /><span>Custom Tailoring Services</span></div>
          <div className="flex items-center justify-center sm:justify-start gap-2.5"><Truck className="w-4 h-4 text-[#B84323] shrink-0" /><span>Fast &amp; Reliable Delivery</span></div>
          <div className="flex items-center justify-center sm:justify-start gap-2.5"><ShieldCheck className="w-4 h-4 text-[#B84323] shrink-0" /><span>Secure Payments</span></div>
          <div className="flex items-center justify-center sm:justify-start gap-2.5 col-span-2 sm:col-span-1"><Headphones className="w-4 h-4 text-[#B84323] shrink-0" /><span>Dedicated Customer Support</span></div>
        </div>
      </section>

      {/* 3B. FEATURED COLLECTIONS (FROM DATABASE) */}
      {Array.isArray(cmsHome?.collections) && cmsHome.collections.length > 0 && (
        <section className="py-14 sm:py-18 bg-[#F8F5EF] border-b border-[#EAE6E1]">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex items-end justify-between border-b border-[#DED5CA] pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#571B2A] font-semibold">
                  Curated Edits
                </p>
                <h2 className="font-luxury-serif font-normal text-3xl md:text-[40px] text-[#292625]">
                  Featured Collections
                </h2>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {cmsHome.collections.map((col: any) => (
                <div
                  key={col.id}
                  onClick={() => (onOpenCollection ? onOpenCollection(col.slug) : onNavigate('COLLECTIONS'))}
                  className="group bg-white border border-[#DED5CA] hover:border-[#571B2A] transition-colors overflow-hidden cursor-pointer flex flex-col justify-between"
                >
                  <div className="relative aspect-[4/5] bg-[#F8F5EF] overflow-hidden">
                    {col.coverImage ? (
                      <img
                        src={col.coverImage}
                        alt={col.name}
                        loading="lazy"
                        className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-luxury-serif text-3xl text-[#571B2A]/30">
                        GCG
                      </div>
                    )}
                  </div>
                  <div className="p-6 space-y-2">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#571B2A] font-semibold">
                      <span>Collection</span>
                      <span>{col.productCount ?? (col.products || []).length} Pieces</span>
                    </div>
                    <h3 className="font-luxury-serif text-2xl text-[#292625] group-hover:text-[#571B2A] transition-colors">
                      {col.name}
                    </h3>
                    {col.description && (
                      <p className="text-xs text-[#625C57] line-clamp-2 leading-relaxed">{col.description}</p>
                    )}
                    <div className="pt-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#571B2A]">
                      <span>Explore Collection</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3C. EDITORIAL STORIES (FROM DATABASE) */}
      {Array.isArray(cmsHome?.editorials) && cmsHome.editorials.length > 0 && (
        <section className="py-14 bg-white border-b border-[#EAE6E1]">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            {cmsHome.editorials.map((ed: any) => (
              <div
                key={ed.id}
                className={`${ed.desktopVisible === false ? 'md:hidden' : ''} ${ed.mobileVisible === false ? 'hidden md:block' : ''}`}
              >
                {ed.layoutType === 'SPLIT' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-[#F8F5EF] border border-[#DED5CA]">
                    {ed.mainImage && (
                      <img src={ed.mainImage} alt={ed.altText || ed.heading} loading="lazy" className="w-full aspect-[4/5] object-cover" />
                    )}
                    <div className="p-8 sm:p-12 space-y-4">
                      {ed.subtitle && <p className="text-[11px] uppercase tracking-[0.24em] text-[#571B2A] font-semibold">{ed.subtitle}</p>}
                      <h2 className="font-luxury-serif text-3xl sm:text-4xl text-[#292625]">{ed.heading}</h2>
                      {ed.description && <p className="text-sm text-[#625C57] leading-relaxed">{ed.description}</p>}
                      <button
                        type="button"
                        onClick={() => (ed.collectionSlug && onOpenCollection ? onOpenCollection(ed.collectionSlug) : onNavigate('SHOP'))}
                        className="px-6 py-3 bg-[#571B2A] hover:bg-[#3E111E] text-white text-xs font-semibold uppercase tracking-[0.18em] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span>{ed.ctaText || 'Explore Story'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="relative bg-[#3E111E] text-white overflow-hidden">
                    {ed.mainImage && (
                      <img src={ed.mainImage} alt={ed.altText || ed.heading} loading="lazy" className="w-full h-[380px] sm:h-[480px] object-cover opacity-55" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent flex items-end">
                      <div className="p-8 sm:p-14 max-w-2xl space-y-3">
                        {ed.subtitle && <p className="text-[11px] uppercase tracking-[0.24em] text-[#B99A67] font-semibold">{ed.subtitle}</p>}
                        <h2 className="font-luxury-serif text-3xl sm:text-5xl text-white">{ed.heading}</h2>
                        {ed.description && <p className="text-sm text-white/85 leading-relaxed">{ed.description}</p>}
                        <button
                          type="button"
                          onClick={() => (ed.collectionSlug && onOpenCollection ? onOpenCollection(ed.collectionSlug) : onNavigate('SHOP'))}
                          className="mt-2 px-6 py-3 bg-[#F8F5EF] text-[#292625] hover:bg-[#B99A67] text-xs font-semibold uppercase tracking-[0.18em] inline-flex items-center gap-2 cursor-pointer"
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

      {/* 4. DYNAMIC EDITORIAL CATEGORY SHOWCASES */}
      {!loadingCatalog && dynamicCategories.length > 0 && (
        <section className="py-12 sm:py-16 bg-white border-b border-[#EAE6E1]">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            {dynamicCategories.map((cat) => (
              <div key={cat.name} className="space-y-6">
                <div className="flex items-end justify-between border-b border-[#EAE6E1] pb-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.22em] text-[#B84323] font-semibold">
                      Curated Edit
                    </p>
                    <h2 className="font-luxury-serif font-normal text-3xl md:text-[40px] text-[#181615]">
                      {cat.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => (onSelectCategory ? onSelectCategory(cat.name) : onNavigate('SHOP'))}
                    className="px-5 py-2 rounded-full border border-[#EAE6E1] hover:border-[#B84323] text-xs font-semibold uppercase tracking-wider text-[#181615] hover:text-[#B84323] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>View All</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                  {cat.items.slice(0, cat.items.length >= 8 ? 8 : 4).map((product) => {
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
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. BESPOKE STUDIO EDITORIAL BANNER */}
      {siteCfg?.bespokeBanner?.enabled !== false && (
        <section className="py-16 md:py-20 bg-[#181615] text-white">
          <div className="max-w-[1140px] mx-auto px-5 md:px-8 text-center space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-white/20 text-[10px] uppercase tracking-[0.24em] text-[#E6C79C]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{siteCfg?.bespokeBanner?.badge || 'Bespoke Studio'}</span>
            </div>
            <h2 className="font-luxury-serif font-normal text-3xl md:text-5xl" style={{ color: '#FFFFFF' }}>
              {siteCfg?.bespokeBanner?.heading || 'Your Style. Your Design. Your Perfect Fit.'}
            </h2>
            <p className="text-sm md:text-base text-white/75 max-w-2xl mx-auto leading-relaxed font-light">
              {siteCfg?.bespokeBanner?.subheading || 'Create garments that reflect your personality. Choose your preferred style, fabric, measurements, and detailing.'}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleStartCustomization}
                className="px-8 py-3.5 rounded-full bg-[#B84323] hover:bg-[#973419] text-white text-xs font-bold uppercase tracking-[0.18em] transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                <span>{siteCfg?.bespokeBanner?.ctaLabel || 'Create Your Own Look'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 6. BRAND STORY & ATELIER STANDARDS */}
      {siteCfg?.heritageSection?.enabled !== false && (
        <section className="py-16 bg-[#FAF8F6] border-b border-[#EAE6E1]">
          <div className="max-w-[1480px] mx-auto px-5 md:px-8 grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="space-y-4">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#B84323] font-semibold">
                {siteCfg?.heritageSection?.eyebrow || 'Heritage Atelier'}
              </p>
              <h2 className="font-luxury-serif font-normal text-3xl sm:text-4xl text-[#181615]">
                {siteCfg?.heritageSection?.heading || 'Tailoring Craftsmanship Meets Contemporary Design'}
              </h2>
              <p className="text-sm text-[#5A5652] leading-relaxed">
                {siteCfg?.heritageSection?.body || 'Every garment at Giriraj City Garments is cut and finished by experienced master tailors—combining traditional Indian silhouettes, precision measurement records, and modern ready-to-wear styling.'}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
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
            <div className="bg-white border border-[#EAE6E1] rounded-2xl p-7 sm:p-8 space-y-5 shadow-xs">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#B84323] font-semibold">
                Bespoke Atelier Standards
              </p>
              <h3 className="font-luxury-serif font-normal text-2xl sm:text-3xl text-[#181615]">
                Made to Measure, Built to Last
              </h3>
              <ul className="space-y-3 text-xs sm:text-[13px] text-[#4A4642]">
                <li className="flex items-center gap-3">
                  <Scissors className="w-4 h-4 text-[#B84323] shrink-0" />
                  <span>Saved master measurements &amp; historical order snapshots</span>
                </li>
                <li className="flex items-center gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#B84323] shrink-0" />
                  <span>Dedicated Cutting, Stitching, and Quality Control checkpoints</span>
                </li>
                <li className="flex items-center gap-3">
                  <Truck className="w-4 h-4 text-[#B84323] shrink-0" />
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
      <section className="py-16 bg-white">
        <div className="max-w-3xl mx-auto px-5 space-y-4">
          <h2 className="font-luxury-serif font-normal text-3xl text-center text-[#181615] mb-8">
            Frequently Asked Questions
          </h2>
          {FAQS.map((faq, idx) => (
            <div key={idx} className="border border-[#EAE6E1] rounded-xl bg-[#FAF8F6]/50 overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer"
              >
                <span className="text-sm font-semibold text-[#181615]">{faq.q}</span>
                {openFaq === idx ? <ChevronUp className="w-4 h-4 text-[#B84323]" /> : <ChevronDown className="w-4 h-4 text-[#6E6A66]" />}
              </button>
              {openFaq === idx && (
                <div className="px-5 pb-4 text-xs sm:text-[13px] text-[#5A5652] leading-relaxed">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
      {quickViewProduct && (
        <ProductQuickViewModal
          product={quickViewProduct}
          isWishlisted={wishlist.includes(quickViewProduct.id)}
          onToggleWishlist={(pid) => onToggleWishlist && onToggleWishlist(pid)}
          onAddToCart={(it, notes, qty) => onAddToCart && onAddToCart(it, notes, qty)}
          onOpenProduct={(pid) => (onOpenProduct ? onOpenProduct(pid) : onNavigate('SHOP'))}
          onClose={() => setQuickViewProduct(null)}
        />
      )}
    </div>
  );
};
