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
  productId?: string;
  _id?: string;
  name: string;
  category: string;
  basePrice: number;
  price?: number;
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
    title: 'Anarkali / Frock',
    sub: 'Royal Floor-Length',
    image: '/assets/fashion/categories/cat-anarkali.webp',
    page: 'SHOP' as PublicPage,
  },
  {
    title: 'Kurthi',
    sub: 'Everyday Elegance',
    image: '/assets/fashion/categories/cat-kurthi.webp',
    page: 'SHOP' as PublicPage,
  },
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
    title: 'Saree',
    sub: 'Classic Silk & Drape',
    image: '/assets/fashion/categories/cat-saree.webp',
    page: 'SHOP' as PublicPage,
  },
  {
    title: 'Long Top',
    sub: 'Flowing Silhouettes',
    image: '/assets/fashion/categories/cat-long-top.webp',
    page: 'SHOP' as PublicPage,
  },
  {
    title: 'Short Top',
    sub: 'Contemporary Fit',
    image: '/assets/fashion/categories/cat-short-top.webp',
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
    id: p.id || p.productId || p._id || '',
    name: p.name,
    category: p.category,
    description: '',
    customizable: true,
    sizes: Array.from(new Set((p.variants || []).map((v) => v.size || '').filter(Boolean))),
    fabricNote: '',
    price: Number(p.basePrice ?? p.price ?? 0),
    imageUrl: p.mainImage || p.images?.[0] || '',
    images: p.images || (p.mainImage ? [p.mainImage] : []),
    variants: (p.variants || []).map((v) => ({
      size: v.size || '',
      color: v.color || '',
      stock: 1,
      priceAdjustment: v.price ? Number(v.price) - Number(p.basePrice || 0) : 0,
    })),
  });

  const [siteCfg, setSiteCfg] = useState<any>(null);
  const [cmsHome, setCmsHome] = useState<any>(null);
  const [loadingConfig, setLoadingConfig] = useState<boolean>(true);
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
          : cmsHeroSlide.desktopImage || siteCfg?.hero?.imageUrl || '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5',
        primaryCtaLabel: (preferStorefrontHero ? siteCfg?.hero?.primaryCtaLabel : cmsHeroSlide.buttonText) || siteCfg?.hero?.primaryCtaLabel || 'Explore Our Collection',
        secondaryCtaLabel: (preferStorefrontHero ? siteCfg?.hero?.secondaryCtaLabel : cmsHeroSlide.secondaryButtonText) || siteCfg?.hero?.secondaryCtaLabel || 'Bespoke Tailoring',
        focalX: cmsHeroSlide.focalX ?? 60,
        focalY: cmsHeroSlide.focalY ?? 15,
      }
    : {
        eyebrow: siteCfg?.hero?.eyebrow || 'Giriraj City Garments',
        titleLine1: siteCfg?.hero?.titleLine1 || 'Timeless Elegance',
        titleAccent: siteCfg?.hero?.titleAccent || 'for Every You',
        subtitle: 'Premium Fashion · Custom Craftsmanship · Unmatched Quality',
        imageUrl: siteCfg?.hero?.imageUrl || '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5',
        primaryCtaLabel: siteCfg?.hero?.primaryCtaLabel || 'Explore Our Collection',
        secondaryCtaLabel: siteCfg?.hero?.secondaryCtaLabel || 'Bespoke Tailoring',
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
          image: useStorefrontImg ? sc.image : c.image || '/assets/fashion/categories/cat-kurthi.webp',
          page: 'SHOP' as PublicPage,
        };
      })
    : Array.isArray(siteCfg?.categories) && siteCfg.categories.length > 0
      ? siteCfg.categories
          .filter((c: any) => c.enabled !== false)
          .map((c: any) => ({ title: c.title, sub: c.sub, image: c.image, page: 'SHOP' as PublicPage }))
      : EDITORIAL_CATEGORIES;

  const slideCount = cmsSlides.length;

  return (
    <div className="bg-[#F0EFEB] text-[#282321]">
      {/* 1. CONTAINED MODERN LUXURY EDITORIAL HERO BANNER */}
      <section className="bg-[#F0EFEB] pt-3 sm:pt-5 pb-2">
        <div className="max-w-[1480px] mx-auto px-3 sm:px-6 lg:px-8">
          <div className="relative w-full overflow-hidden rounded-[8px] bg-[#2B211E] min-h-[340px] sm:h-[440px] lg:h-[520px] border border-[#282321] shadow-sm flex items-center">
            <img
              src={heroData.imageUrl}
              alt={`${heroData.eyebrow} — ${heroData.titleLine1} ${heroData.titleAccent}`}
              width={1480}
              height={520}
              {...({ fetchpriority: 'high' } as any)}
              decoding="async"
              style={{ objectPosition: `${heroData.focalX ?? 60}% ${heroData.focalY ?? 20}%` }}
              onError={(e) => {
                const target = e.currentTarget;
                const fallback = '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5';
                if (!target.src.includes('hero-fashion-group-4k.webp')) {
                  target.src = fallback;
                }
              }}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-[4000ms] ease-out hover:scale-[1.02]"
            />

            {/* Deep Left-Weighted Dark Luxury Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#2B211E]/95 via-[#2B211E]/60 to-[#2B211E]/15 pointer-events-none" />

            {/* Left Editorial Headline & Champagne CTA */}
            <div className="relative sm:absolute inset-0 z-10 flex items-center py-8 sm:py-0 w-full">
              <div className="w-full px-5 sm:px-10 lg:px-14">
                <div className="max-w-xl space-y-3 sm:space-y-4">
                  <p className="text-[11px] sm:text-xs uppercase tracking-[0.22em] sm:tracking-[0.26em] text-[#C69B45] font-semibold">
                    {heroData.eyebrow}
                  </p>
                  <h1
                    className="font-luxury-serif font-normal text-3xl sm:text-5xl lg:text-[60px] leading-[1.08] break-words"
                    style={{ color: '#FFFFFF' }}
                  >
                    {heroData.titleLine1}{' '}
                    <span className="block italic text-[#F0EFEB] font-normal">
                      {heroData.titleAccent}
                    </span>
                  </h1>
                  <p className="italic text-sm sm:text-base text-[#F0EFEB]/85 tracking-wide font-light">
                    {heroData.subtitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('SHOP')}
                      className="px-6 py-3 rounded-[6px] bg-[#C69B45] hover:bg-[#D4AE5E] text-[#2B211E] text-xs sm:text-sm font-semibold tracking-wide inline-flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
                    >
                      <span>{heroData.primaryCtaLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('TAILORING')}
                      className="px-5 py-3 rounded-[6px] border border-[#F0EFEB]/45 bg-[#2B211E]/65 hover:bg-[#2B211E] text-[#FFFFFF] text-xs sm:text-sm font-medium tracking-wide transition-colors cursor-pointer"
                    >
                      {heroData.secondaryCtaLabel}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Slide Dots & Prev/Next Controls (shown when multiple CMS slides exist) */}
            {slideCount > 1 && (
              <div className="absolute inset-x-0 bottom-5 z-20 px-6 sm:px-10 lg:px-14 flex items-center justify-between pointer-events-none">
                <div className="flex items-center gap-2 pointer-events-auto">
                  {Array.from({ length: slideCount }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Go to slide ${idx + 1}`}
                      onClick={() => setHeroIndex(idx)}
                      className={`h-2 rounded-[6px] transition-all cursor-pointer ${
                        (heroIndex % slideCount) === idx
                          ? 'w-5 bg-[#C69B45]'
                          : 'w-2 bg-white/45 hover:bg-white/75'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2 pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => setHeroIndex((prev) => (prev - 1 + slideCount) % slideCount)}
                    aria-label="Previous Slide"
                    className="w-9 h-9 rounded-[6px] bg-[#2B211E]/80 hover:bg-[#2B211E] border border-white/25 hover:border-[#C69B45] text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroIndex((prev) => (prev + 1) % slideCount)}
                    aria-label="Next Slide"
                    className="w-9 h-9 rounded-[6px] bg-[#2B211E]/80 hover:bg-[#2B211E] border border-white/25 hover:border-[#C69B45] text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. 8-CATEGORY LUXURY PORTRAIT STRIP */}
      <section className="bg-[#F0EFEB] py-8 sm:py-10">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-3.5">
            {loadingConfig
              ? Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="rounded-[12px] overflow-hidden bg-[#E6E3DD] border border-[#D7D1C9]">
                    <div className="aspect-[4/5] w-full bg-[#F0EFEB] animate-pulse" />
                    <div className="h-9 bg-[#E6E3DD] animate-pulse" />
                  </div>
                ))
              : activeCategories.map((cat: any) => (
                  <button
                    key={cat.title}
                    type="button"
                    onClick={() => (onSelectCategory ? onSelectCategory(cat.title) : onNavigate(cat.page))}
                    className="group rounded-[12px] overflow-hidden bg-[#E6E3DD] border border-[#D7D1C9] hover:border-[#C69B45] hover:shadow-md transition-all flex flex-col text-center cursor-pointer"
                  >
                    <div className="aspect-[4/5] w-full overflow-hidden bg-white">
                      <img
                        src={cat.image}
                        alt={cat.title}
                        width={400}
                        height={500}
                        loading="lazy"
                        onError={(e) => {
                          const target = e.currentTarget;
                          const slug = String(cat.title || '').toLowerCase().includes('saree') ? 'cat-saree.webp' : 'cat-kurthi.webp';
                          if (!target.src.includes(slug)) {
                            target.src = `/assets/fashion/categories/${slug}`;
                          }
                        }}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500 ease-out"
                      />
                    </div>
                    <div className="w-full px-2 py-2.5 bg-[#E6E3DD] group-hover:bg-[#2B211E] text-[#282321] group-hover:text-white transition-colors flex items-center justify-center gap-1 text-xs sm:text-[13px] font-medium">
                      <span className="truncate">{cat.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#706862] group-hover:text-[#C69B45] transition-colors" />
                    </div>
                  </button>
                ))}
          </div>
        </div>
      </section>

      {/* 3. FOUR-COLUMN ATELIER SERVICE & TRUST STRIP */}
      <section className="bg-[#F0EFEB] pb-6">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bento-luxury border border-[#D7D1C9] rounded-[12px] grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 md:divide-x divide-[#D7D1C9]">
            <div className="py-5 px-4 flex items-center justify-center gap-3.5">
              <Gem className="w-7 h-7 stroke-[1.35] text-[#A88236] shrink-0" />
              <div className="text-left leading-tight">
                <p className="text-sm font-medium text-[#282321]">Premium Quality</p>
                <p className="text-xs text-[#706862]">Always</p>
              </div>
            </div>
            <div className="py-5 px-4 flex items-center justify-center gap-3.5">
              <Scissors className="w-7 h-7 stroke-[1.35] text-[#A88236] shrink-0" />
              <div className="text-left leading-tight">
                <p className="text-sm font-medium text-[#282321]">Custom Tailoring</p>
                <p className="text-xs text-[#706862]">Expertly Crafted</p>
              </div>
            </div>
            <div className="py-5 px-4 flex items-center justify-center gap-3.5">
              <Truck className="w-7 h-7 stroke-[1.35] text-[#A88236] shrink-0" />
              <div className="text-left leading-tight">
                <p className="text-sm font-medium text-[#282321]">Fast &amp; Reliable</p>
                <p className="text-xs text-[#706862]">Delivery</p>
              </div>
            </div>
            <div className="py-5 px-4 flex items-center justify-center gap-3.5">
              <Headphones className="w-7 h-7 stroke-[1.35] text-[#A88236] shrink-0" />
              <div className="text-left leading-tight">
                <p className="text-sm font-medium text-[#282321]">Dedicated Support</p>
                <p className="text-xs text-[#706862]">Always Here</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3B. FEATURED COLLECTIONS (FROM DATABASE) */}
      {Array.isArray(cmsHome?.collections) && cmsHome.collections.length > 0 && (
        <section className="py-14 sm:py-18 bg-[#F0EFEB] border-b border-[#D7D1C9]">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex items-end justify-between border-b border-[#D7D1C9] pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#C69B45] font-semibold">
                  Curated Edits
                </p>
                <h2 className="font-luxury-serif font-normal text-3xl md:text-[40px] text-[#282321]">
                  Featured Collections
                </h2>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {cmsHome.collections.map((col: any) => (
                <div
                  key={col.id}
                  onClick={() => (onOpenCollection ? onOpenCollection(col.slug) : onNavigate('COLLECTIONS'))}
                  className="group card-luxury rounded-[12px] border border-[#D7D1C9] hover:border-[#C69B45] transition-all overflow-hidden cursor-pointer flex flex-col justify-between"
                >
                  <div className="relative aspect-[4/5] bg-[#E6E3DD] overflow-hidden">
                    {col.coverImage ? (
                      <img
                        src={col.coverImage}
                        alt={col.name}
                        loading="lazy"
                        className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-luxury-serif text-3xl text-[#2B211E]/25">
                        GCG
                      </div>
                    )}
                  </div>
                  <div className="p-6 space-y-2">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#706862] font-semibold">
                      <span>Collection</span>
                      <span>{col.productCount ?? (col.products || []).length} Pieces</span>
                    </div>
                    <h3 className="font-luxury-serif text-2xl text-[#282321] group-hover:text-[#2B211E] transition-colors">
                      {col.name}
                    </h3>
                    {col.description && (
                      <p className="text-xs text-[#706862] line-clamp-2 leading-relaxed">{col.description}</p>
                    )}
                    <div className="pt-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#2B211E]">
                      <span>Explore Collection</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#C69B45] group-hover:translate-x-1 transition-transform" />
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
        <section className="py-14 bg-white border-b border-[#D7D1C9]">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            {cmsHome.editorials.map((ed: any) => (
              <div
                key={ed.id}
                className={`${ed.desktopVisible === false ? 'md:hidden' : ''} ${ed.mobileVisible === false ? 'hidden md:block' : ''}`}
              >
                {ed.layoutType === 'SPLIT' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-[#F0EFEB] border border-[#D7D1C9] rounded-[14px] overflow-hidden">
                    {ed.mainImage && (
                      <img src={ed.mainImage} alt={ed.altText || ed.heading} loading="lazy" className="w-full aspect-[4/5] object-cover" />
                    )}
                    <div className="p-8 sm:p-12 space-y-4">
                      {ed.subtitle && <p className="text-[11px] uppercase tracking-[0.24em] text-[#C69B45] font-semibold">{ed.subtitle}</p>}
                      <h2 className="font-luxury-serif text-3xl sm:text-4xl text-[#282321]">{ed.heading}</h2>
                      {ed.description && <p className="text-sm text-[#706862] leading-relaxed">{ed.description}</p>}
                      <button
                        type="button"
                        onClick={() => (ed.collectionSlug && onOpenCollection ? onOpenCollection(ed.collectionSlug) : onNavigate('SHOP'))}
                        className="px-6 py-3 rounded-[8px] bg-[#2B211E] hover:bg-[#2B211E] text-white text-xs font-semibold uppercase tracking-[0.18em] inline-flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <span>{ed.ctaText || 'Explore Story'}</span>
                        <ArrowRight className="w-4 h-4 text-[#C69B45]" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="relative bg-[#2B211E] text-white rounded-[14px] overflow-hidden">
                    {ed.mainImage && (
                      <img src={ed.mainImage} alt={ed.altText || ed.heading} loading="lazy" className="w-full h-[380px] sm:h-[480px] object-cover opacity-55" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#2B211E]/85 via-[#2B211E]/30 to-transparent flex items-end">
                      <div className="p-8 sm:p-14 max-w-2xl space-y-3">
                        {ed.subtitle && <p className="text-[11px] uppercase tracking-[0.24em] text-[#C69B45] font-semibold">{ed.subtitle}</p>}
                        <h2 className="font-luxury-serif text-3xl sm:text-5xl text-white">{ed.heading}</h2>
                        {ed.description && <p className="text-sm text-[#F0EFEB]/85 leading-relaxed">{ed.description}</p>}
                        <button
                          type="button"
                          onClick={() => (ed.collectionSlug && onOpenCollection ? onOpenCollection(ed.collectionSlug) : onNavigate('SHOP'))}
                          className="mt-2 px-6 py-3 rounded-[8px] bg-[#F0EFEB] text-[#2B211E] hover:bg-[#C69B45] text-xs font-semibold uppercase tracking-[0.18em] inline-flex items-center gap-2 cursor-pointer transition-colors"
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
        <section className="py-12 sm:py-16 bg-white border-b border-[#D7D1C9]">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            {dynamicCategories.map((cat) => (
              <div key={cat.name} className="space-y-6">
                <div className="flex items-end justify-between border-b border-[#D7D1C9] pb-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.22em] text-[#C69B45] font-semibold">
                      Curated Edit
                    </p>
                    <h2 className="font-luxury-serif font-normal text-3xl md:text-[40px] text-[#282321]">
                      {cat.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => (onSelectCategory ? onSelectCategory(cat.name) : onNavigate('SHOP'))}
                    className="px-5 py-2 rounded-[6px] border border-[#D7D1C9] hover:border-[#2B211E] text-xs font-semibold uppercase tracking-wider text-[#282321] hover:bg-[#2B211E] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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
        <section className="py-16 md:py-20 bg-[#2B211E] text-white">
          <div className="max-w-[1140px] mx-auto px-5 md:px-8 text-center space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-[5px] border border-[#C69B45]/40 text-[10px] uppercase tracking-[0.24em] text-[#C69B45]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{siteCfg?.bespokeBanner?.badge || 'Bespoke Studio'}</span>
            </div>
            <h2 className="font-luxury-serif font-normal text-3xl md:text-5xl" style={{ color: '#FFFFFF' }}>
              {siteCfg?.bespokeBanner?.heading || 'Your Style. Your Design. Your Perfect Fit.'}
            </h2>
            <p className="text-sm md:text-base text-[#F0EFEB]/80 max-w-2xl mx-auto leading-relaxed font-light">
              {siteCfg?.bespokeBanner?.subheading || 'Create garments that reflect your personality. Choose your preferred style, fabric, measurements, and detailing.'}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleStartCustomization}
                className="px-8 py-3.5 rounded-[6px] bg-[#C69B45] hover:bg-[#D4AE5E] text-[#2B211E] text-xs font-bold uppercase tracking-[0.18em] transition-colors cursor-pointer inline-flex items-center gap-2"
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
        <section className="py-16 bg-[#F0EFEB] border-b border-[#D7D1C9]">
          <div className="max-w-[1480px] mx-auto px-5 md:px-8 grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="space-y-4">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#C69B45] font-semibold">
                {siteCfg?.heritageSection?.eyebrow || 'Heritage Atelier'}
              </p>
              <h2 className="font-luxury-serif font-normal text-3xl sm:text-4xl text-[#282321]">
                {siteCfg?.heritageSection?.heading || 'Tailoring Craftsmanship Meets Contemporary Design'}
              </h2>
              <p className="text-sm text-[#706862] leading-relaxed">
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
            <div className="panel-luxury rounded-[14px] p-7 sm:p-8 space-y-5">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#C69B45] font-semibold">
                Bespoke Atelier Standards
              </p>
              <h3 className="font-luxury-serif font-normal text-2xl sm:text-3xl text-[#282321]">
                Made to Measure, Built to Last
              </h3>
              <ul className="space-y-3 text-xs sm:text-[13px] text-[#282321]">
                <li className="flex items-center gap-3">
                  <Scissors className="w-4 h-4 text-[#C69B45] shrink-0" />
                  <span>Saved master measurements &amp; historical order snapshots</span>
                </li>
                <li className="flex items-center gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#C69B45] shrink-0" />
                  <span>Dedicated Cutting, Stitching, and Quality Control checkpoints</span>
                </li>
                <li className="flex items-center gap-3">
                  <Truck className="w-4 h-4 text-[#C69B45] shrink-0" />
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
          <h2 className="font-luxury-serif font-normal text-3xl text-center text-[#282321] mb-8">
            Frequently Asked Questions
          </h2>
          {FAQS.map((faq, idx) => (
            <div key={idx} className="border border-[#D7D1C9] rounded-[10px] bg-[#F0EFEB]/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer"
              >
                <span className="text-sm font-semibold text-[#282321]">{faq.q}</span>
                {openFaq === idx ? <ChevronUp className="w-4 h-4 text-[#2B211E]" /> : <ChevronDown className="w-4 h-4 text-[#706862]" />}
              </button>
              {openFaq === idx && (
                <div className="px-5 pb-4 text-xs sm:text-[13px] text-[#706862] leading-relaxed">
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
