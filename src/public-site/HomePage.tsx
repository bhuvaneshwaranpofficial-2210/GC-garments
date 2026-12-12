import React, { useState, useEffect } from 'react';
import { PublicPage } from './PublicHeader';
import type { CatalogItem } from './ShopPage';
import { ProductCard } from './ProductCard';
import { ProductQuickViewModal } from './ProductQuickViewModal';
import { HomepageHero } from './HomepageHero';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ShieldCheck,
  Truck,
  Scissors,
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
          : cmsHeroSlide.desktopImage || siteCfg?.hero?.imageUrl || '',
        primaryCtaLabel: (preferStorefrontHero ? siteCfg?.hero?.primaryCtaLabel : cmsHeroSlide.buttonText) || siteCfg?.hero?.primaryCtaLabel || 'Explore Our Collection',
        primaryCtaLink: cmsHeroSlide.buttonLink || '/collections',
        headingColor: cmsHeroSlide.headingColor || '#080808',
        accentColor: cmsHeroSlide.accentColor || '#8F702E',
        subtitleColor: cmsHeroSlide.subtitleColor || '#4A3E2D',
        focalX: cmsHeroSlide.focalX ?? 60,
        focalY: cmsHeroSlide.focalY ?? 15,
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
          headingColor: s.headingColor || '#080808',
          accentColor: s.accentColor || '#8F702E',
          subtitleColor: s.subtitleColor || '#4A3E2D',
          focalX: s.focalX ?? 60,
          focalY: s.focalY ?? 15,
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

      {/* 2. 8-CATEGORY LUXURY PORTRAIT STRIP */}
      <section className="bg-[#FFFDF7] py-5 sm:py-6">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3">
            {loadingConfig
              ? Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="rounded-[10px] overflow-hidden bg-[#F5EBD0] border border-[#EFE8D8]">
                    <div className="aspect-[4/5] w-full bg-[#FFFDF7] animate-pulse" />
                    <div className="h-8 bg-[#F5EBD0] animate-pulse" />
                  </div>
                ))
              : activeCategories.map((cat: any) => (
                  <button
                    key={cat.title}
                    type="button"
                    onClick={() => (onSelectCategory ? onSelectCategory(cat.title) : onNavigate(cat.page))}
                    className="group rounded-[10px] overflow-hidden bg-[#F5EBD0] border border-[#EFE8D8] hover:border-[#D6B66B] hover:shadow-md transition-all flex flex-col text-center cursor-pointer"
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
                    <div className="w-full px-2 py-2 bg-[#F5EBD0] group-hover:bg-[#111111] text-[#080808] group-hover:text-white transition-colors flex items-center justify-center gap-1 text-xs font-medium">
                      <span className="truncate">{cat.title}</span>
                      <ArrowRight className="w-3 h-3 shrink-0 text-[#4A3E2D] group-hover:text-[#D6B66B] transition-colors" />
                    </div>
                  </button>
                ))}
          </div>
        </div>
      </section>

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
                <div
                  key={col.id}
                  onClick={() => (onOpenCollection ? onOpenCollection(col.slug) : onNavigate('COLLECTIONS'))}
                  className="group card-luxury rounded-[12px] border border-[#EFE8D8] hover:border-[#D6B66B] transition-all overflow-hidden cursor-pointer flex flex-col justify-between"
                >
                  <div className="relative aspect-[4/5] bg-[#F5EBD0] overflow-hidden">
                    {col.coverImage ? (
                      <img
                        src={col.coverImage}
                        alt={col.name}
                        loading="lazy"
                        className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-luxury-serif text-3xl text-[#111111]/25">
                        GCG
                      </div>
                    )}
                  </div>
                  <div className="p-4 sm:p-5 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#4A3E2D] font-semibold">
                      <span>Collection</span>
                      <span>{col.productCount ?? (col.products || []).length} Pieces</span>
                    </div>
                    <h3 className="font-luxury-serif text-xl text-[#080808] group-hover:text-[#111111] transition-colors">
                      {col.name}
                    </h3>
                    {col.description && (
                      <p className="text-xs text-[#4A3E2D] line-clamp-2 leading-relaxed">{col.description}</p>
                    )}
                    <div className="pt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#111111]">
                      <span>Explore Collection</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#D6B66B] group-hover:translate-x-1 transition-transform" />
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

      {/* 4. DYNAMIC EDITORIAL CATEGORY SHOWCASES */}
      {!loadingCatalog && dynamicCategories.length > 0 && (
        <section className="py-9 sm:py-12 bg-white border-b border-[#EFE8D8]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            {dynamicCategories.map((cat) => (
              <div key={cat.name} className="space-y-4">
                <div className="flex items-end justify-between border-b border-[#EFE8D8] pb-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#D6B66B] font-semibold">
                      Curated Edit
                    </p>
                    <h2 className="font-luxury-serif font-normal text-[24px] sm:text-[28px] lg:text-[32px] text-[#080808]">
                      {cat.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => (onSelectCategory ? onSelectCategory(cat.name) : onNavigate('SHOP'))}
                    className="px-4 py-1.5 rounded-[6px] border border-[#EFE8D8] hover:border-[#111111] text-xs font-semibold uppercase tracking-wider text-[#080808] hover:bg-[#111111] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>View All</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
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
        <section className="py-10 md:py-12 bg-[#111111] text-white">
          <div className="max-w-[1040px] mx-auto px-5 md:px-8 text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[5px] border border-[#D6B66B]/40 text-[10px] uppercase tracking-[0.22em] text-[#D6B66B]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{siteCfg?.bespokeBanner?.badge || 'Bespoke Studio'}</span>
            </div>
            <h2 className="font-luxury-serif font-normal text-[26px] sm:text-[34px] lg:text-[38px]" style={{ color: '#FFFFFF' }}>
              {siteCfg?.bespokeBanner?.heading || 'Your Style. Your Design. Your Perfect Fit.'}
            </h2>
            <p className="text-sm text-[#FFFDF7]/80 max-w-xl mx-auto leading-relaxed font-light">
              {siteCfg?.bespokeBanner?.subheading || 'Create garments that reflect your personality. Choose your preferred style, fabric, measurements, and detailing.'}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={handleStartCustomization}
                className="px-6 py-2.5 rounded-[7px] bg-[#D6B66B] hover:bg-[#D4AE5E] text-[#111111] text-xs font-bold uppercase tracking-[0.16em] transition-colors cursor-pointer inline-flex items-center gap-2"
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
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left cursor-pointer"
              >
                <span className="text-sm font-semibold text-[#080808]">{faq.q}</span>
                {openFaq === idx ? <ChevronUp className="w-4 h-4 text-[#111111]" /> : <ChevronDown className="w-4 h-4 text-[#4A3E2D]" />}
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
