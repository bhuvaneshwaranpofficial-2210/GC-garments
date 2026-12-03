import React, { useState, useEffect } from 'react';
import { PublicPage } from './PublicHeader';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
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
  images?: string[];
  variants?: { size?: string; color?: string; price?: number }[];
  publicationStatus?: string;
}

interface HomePageProps {
  onNavigate: (page: PublicPage) => void;
  onSelectCategory?: (category: string) => void;
  onOpenProduct?: (productId: string) => void;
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
    a: 'Select Tailoring Services from the navigation, choose your garment category, sign in or register your customer profile, and record your measurements.',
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

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onSelectCategory, onOpenProduct }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [products, setProducts] = useState<HomeProduct[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [siteCfg, setSiteCfg] = useState<any>(null);
  const [cmsHome, setCmsHome] = useState<any>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/public/homepage')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setCmsHome(data);
      })
      .catch(() => {});

    fetch('/api/public/storefront-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.config) setSiteCfg(data.config);
      })
      .catch(() => {});

    fetch('/api/catalog')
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
    image: items[0]?.images?.[0] || '',
    items,
  }));

  const cmsHeroSlide = Array.isArray(cmsHome?.heroSlides) && cmsHome.heroSlides.length > 0 ? cmsHome.heroSlides[0] : null;
  const preferStorefrontHero =
    Boolean(siteCfg?.hero?.imageUrl?.startsWith('/api/media/')) &&
    (!cmsHeroSlide?.desktopImage || cmsHeroSlide.desktopImage.startsWith('/assets/fashion/'));
  const heroData = cmsHeroSlide
    ? {
        eyebrow: (preferStorefrontHero ? siteCfg?.hero?.eyebrow : cmsHeroSlide.eyebrow) || siteCfg?.hero?.eyebrow || 'Giriraj City Garments',
        titleLine1: (preferStorefrontHero ? siteCfg?.hero?.titleLine1 : cmsHeroSlide.heading) || siteCfg?.hero?.titleLine1 || 'Elegance in',
        titleAccent: (preferStorefrontHero ? siteCfg?.hero?.titleAccent : cmsHeroSlide.titleAccent) || siteCfg?.hero?.titleAccent || 'Every Stitch',
        imageUrl: preferStorefrontHero
          ? siteCfg.hero.imageUrl
          : cmsHeroSlide.desktopImage || siteCfg?.hero?.imageUrl || '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5',
        primaryCtaLabel: (preferStorefrontHero ? siteCfg?.hero?.primaryCtaLabel : cmsHeroSlide.buttonText) || siteCfg?.hero?.primaryCtaLabel || 'Shop the Collection',
        secondaryCtaLabel: (preferStorefrontHero ? siteCfg?.hero?.secondaryCtaLabel : cmsHeroSlide.secondaryButtonText) || siteCfg?.hero?.secondaryCtaLabel || 'Bespoke Tailoring',
        focalX: cmsHeroSlide.focalX ?? 50,
        focalY: cmsHeroSlide.focalY ?? 15,
      }
    : siteCfg?.hero || {
        eyebrow: 'Giriraj City Garments',
        titleLine1: 'Elegance in',
        titleAccent: 'Every Stitch',
        imageUrl: '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5',
        primaryCtaLabel: 'Shop the Collection',
        secondaryCtaLabel: 'Bespoke Tailoring',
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
    <div className="bg-[#F8F5EF] text-[#292625]">
      {/* 1. EDITORIAL GROUP FASHION HERO */}
      <section className="relative bg-[#3E111E] overflow-hidden border-b border-[#E3DBD0]">
        <div className="relative w-full aspect-[16/9] max-h-[680px] overflow-hidden">
          <img
            src={heroData.imageUrl}
            alt={`${heroData.eyebrow} — ${heroData.titleLine1} ${heroData.titleAccent}`}
            className="w-full h-full object-cover object-top transition-transform duration-[4000ms] ease-out hover:scale-[1.03]"
          />
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 z-10 max-w-[1440px] mx-auto px-6 sm:px-10 pb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-[0.28em] text-[#B99A67] font-bold">
                {heroData.eyebrow}
              </p>
              <h1 className="font-luxury-serif text-3xl sm:text-5xl lg:text-[clamp(3.25rem,5.5vw,4.75rem)] leading-[1.06]" style={{ color: '#FFFFFF' }}>
                {heroData.titleLine1} <span className="text-[#B99A67]">{heroData.titleAccent}</span>
              </h1>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('SHOP')}
                className="px-6 py-3 bg-[#B99A67] hover:bg-[#a68652] text-[#292625] text-xs font-black uppercase tracking-[0.16em] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>{heroData.primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('TAILORING')}
                className="px-6 py-3 border border-white/70 bg-black/30 hover:bg-black/50 text-white text-xs font-bold uppercase tracking-[0.16em] transition-colors cursor-pointer"
              >
                {heroData.secondaryCtaLabel}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 8-COLUMN EDITORIAL CATEGORY STRIP */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 -mt-6 relative z-20 pb-10">
        <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory sm:grid sm:grid-cols-4 lg:grid-cols-8">
          {activeCategories.map((cat: any) => (
            <button
              key={cat.title}
              type="button"
              onClick={() => (onSelectCategory ? onSelectCategory(cat.title) : onNavigate(cat.page))}
              className="flex-none w-36 snap-start sm:w-auto group relative aspect-[3/4] overflow-hidden border border-[#E3DBD0] bg-[#292625] text-left cursor-pointer shadow-sm hover:-translate-y-1.5 hover:shadow-xl transition-all duration-500"
            >
              <img
                src={cat.image}
                alt={cat.title}
                loading="lazy"
                className="w-full h-full object-cover object-top group-hover:scale-108 transition-transform duration-700 ease-out"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-3.5 space-y-1">
                <h2 className="font-luxury-serif text-lg leading-tight" style={{ color: '#FFFFFF' }}>
                  {cat.title}
                </h2>
                <p className="text-[11px] text-[#F8F5EF]/80">{cat.sub}</p>
                <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold text-[#B99A67] pt-1">
                  <span>Shop Now</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. TRUST BAR */}
      <section className="bg-white border-y border-[#E3DBD0]">
        <div className="max-w-[1280px] mx-auto px-5 py-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-xs font-semibold text-[#292625]">
          <div className="flex items-center gap-2.5"><Gem className="w-4 h-4 text-[#571B2A] flex-shrink-0" /><span>Premium Quality Fabrics</span></div>
          <div className="flex items-center gap-2.5"><Scissors className="w-4 h-4 text-[#571B2A] flex-shrink-0" /><span>Custom Tailoring Services</span></div>
          <div className="flex items-center gap-2.5"><Truck className="w-4 h-4 text-[#571B2A] flex-shrink-0" /><span>Fast &amp; Reliable Delivery</span></div>
          <div className="flex items-center gap-2.5"><ShieldCheck className="w-4 h-4 text-[#571B2A] flex-shrink-0" /><span>Secure Payments</span></div>
          <div className="flex items-center gap-2.5 col-span-2 sm:col-span-1"><Headphones className="w-4 h-4 text-[#571B2A] flex-shrink-0" /><span>Dedicated Customer Support</span></div>
        </div>
      </section>

      {/* 4. DYNAMIC CATEGORY PRODUCT SHOWCASES */}
      {!loadingCatalog && dynamicCategories.length > 0 && (
        <section className="py-14 bg-[#F8F5EF] border-b border-[#E3DBD0]">
          <div className="max-w-[1280px] mx-auto px-5 md:px-8 space-y-14">
            {dynamicCategories.map((cat) => (
              <div key={cat.name} className="space-y-6">
                <div className="flex items-end justify-between border-b border-[#E3DBD0] pb-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#B99A67] font-semibold">
                      Collection Showcase
                    </p>
                    <h2 className="font-luxury-serif text-2xl md:text-3xl text-[#292625]">{cat.name}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => (onSelectCategory ? onSelectCategory(cat.name) : onNavigate('SHOP'))}
                    className="text-xs font-bold uppercase tracking-wider text-[#571B2A] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>See More</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
                  {cat.items.slice(0, 12).map((product) => (
                    <div
                      key={product.id}
                      onClick={() => (onOpenProduct ? onOpenProduct(product.id) : onNavigate('SHOP'))}
                      className="group bg-white border border-[#DED5CA] rounded-sm overflow-hidden flex flex-col justify-between hover:border-[#571B2A] transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="aspect-[3/4] bg-[#F8F5EF] overflow-hidden">
                          {product.images?.[0] ? (
                            <img
                              src={product.images[0]}
                              alt={product.name}
                              loading="lazy"
                              className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[#F8F5EF] border border-[#E3DBD0]">
                              <span className="font-luxury-serif text-2xl text-[#571B2A]/40">GCG</span>
                              <span className="text-[10px] uppercase tracking-[0.2em] text-[#4A4440]">Atelier Piece</span>
                            </div>
                          )}
                        </div>
                        <div className="p-4 space-y-1">
                          <p className="text-[11px] uppercase tracking-widest text-[#571B2A] font-medium">
                            {product.category}
                          </p>
                          <h3 className="text-sm font-medium text-[#292625] group-hover:text-[#571B2A] line-clamp-1">
                            {product.name}
                          </h3>
                          <p className="text-sm font-semibold text-[#292625] tabular-nums pt-1">
                            {Number(product.basePrice || 0) > 0
                              ? `₹${Number(product.basePrice).toLocaleString('en-IN')}`
                              : 'Custom Quote'}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. BESPOKE STUDIO BANNER */}
      {siteCfg?.bespokeBanner?.enabled !== false && (
      <section className="py-16 md:py-20 bg-[#571B2A] text-white border-b border-[#3E111E]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 border border-white/25 text-[11px] uppercase tracking-[0.22em] text-[#F8F5EF]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{siteCfg?.bespokeBanner?.badge || 'Bespoke Studio'}</span>
          </div>
          <h2 className="font-luxury-serif text-3xl md:text-5xl" style={{ color: '#FFFFFF' }}>
            {siteCfg?.bespokeBanner?.heading || 'Your Style. Your Design. Your Perfect Fit.'}
          </h2>
          <p className="text-sm md:text-base text-[#F8F5EF]/85 max-w-2xl mx-auto leading-relaxed">
            {siteCfg?.bespokeBanner?.subheading || 'Create garments that reflect your personality. Choose your preferred style, fabric, measurements, and detailing.'}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleStartCustomization}
              className="px-8 py-3.5 bg-white text-[#571B2A] hover:bg-[#F8F5EF] text-xs font-black uppercase tracking-[0.18em] transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              <span>{siteCfg?.bespokeBanner?.ctaLabel || 'Create Your Own Look'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
      )}

      {/* 6. BRAND STORY & CRAFTSMANSHIP */}
      {siteCfg?.heritageSection?.enabled !== false && (
      <section className="py-14 bg-[#F8F5EF] border-b border-[#E3DBD0]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#B99A67] font-bold">
              {siteCfg?.heritageSection?.eyebrow || 'Heritage Atelier'}
            </p>
            <h2 className="font-luxury-serif text-3xl text-[#292625]">
              {siteCfg?.heritageSection?.heading || 'Tailoring Craftsmanship Meets Contemporary Design'}
            </h2>
            <p className="text-sm text-[#625C57] leading-relaxed">
              {siteCfg?.heritageSection?.body || 'Every garment at Giriraj City Garments is cut and finished by experienced master tailors—combining traditional Indian silhouettes, precision measurement records, and modern ready-to-wear styling.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('TAILORING')}
                className="px-5 py-2.5 bg-[#571B2A] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#3E111E] transition-colors cursor-pointer"
              >
                Book Custom Tailoring
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ABOUT')}
                className="px-5 py-2.5 border border-[#DED5CA] bg-white text-[#292625] text-xs font-bold uppercase tracking-wider hover:border-[#571B2A] transition-colors cursor-pointer"
              >
                Our Story
              </button>
            </div>
          </div>
          <div className="bg-white border border-[#E3DBD0] p-6 space-y-4">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#571B2A] font-bold">
              Bespoke Atelier Standards
            </p>
            <h3 className="font-luxury-serif text-2xl text-[#292625]">
              Made to Measure, Built to Last
            </h3>
            <ul className="space-y-2.5 text-xs text-[#4A4440]">
              <li className="flex items-center gap-2.5">
                <Scissors className="w-4 h-4 text-[#571B2A] shrink-0" />
                <span>Saved master measurements &amp; historical order snapshots</span>
              </li>
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#571B2A] shrink-0" />
                <span>Dedicated Cutting, Stitching, and Quality Control checkpoints</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-[#571B2A] shrink-0" />
                <span>Live milestone tracking from booking through doorstep delivery</span>
              </li>
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('TAILORING')}
              className="btn-luxury-secondary w-full text-center cursor-pointer"
            >
              Book Guided Tailoring
            </button>
          </div>
        </div>
      </section>
      )}

      {/* 7. FAQ */}
      <section className="py-14 bg-white">
        <div className="max-w-3xl mx-auto px-5 space-y-4">
          <h2 className="font-luxury-serif text-2xl text-center text-[#292625] mb-6">Frequently Asked Questions</h2>
          {FAQS.map((faq, idx) => (
            <div key={idx} className="border border-[#E3DBD0] bg-[#F8F5EF]/40">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-5 py-4 flex items-center justify-between text-left text-sm font-bold text-[#292625] cursor-pointer"
              >
                <span>{faq.q}</span>
                {openFaq === idx ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openFaq === idx && <p className="px-5 pb-4 text-sm text-[#625C57]">{faq.a}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
