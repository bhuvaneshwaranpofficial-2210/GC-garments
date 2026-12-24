import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles, Scissors } from 'lucide-react';
import { PublicPage } from './PublicHeader';

export type HeroLayoutMode = 'SPLIT_RIGHT' | 'SPLIT_LEFT' | 'OVERLAY' | 'GLASS_CARD';
export type HeroTextAlign = 'left' | 'center' | 'right';
export type HeroTextPosition = 'top' | 'center' | 'bottom';
export type HeroTextScale = 'compact' | 'standard' | 'editorial';

export interface HeroBannerData {
  eyebrow: string;
  titleLine1: string;
  titleAccent: string;
  subtitle: string;
  imageUrl?: string;
  mobileImageUrl?: string;
  primaryCtaLabel: string;
  primaryCtaLink?: string;
  secondaryCtaLabel?: string;
  secondaryCtaLink?: string;
  showSecondaryCta?: boolean;
  headingColor?: string;
  accentColor?: string;
  subtitleColor?: string;
  layoutMode?: HeroLayoutMode;
  textAlign?: HeroTextAlign;
  mobileTextAlign?: 'inherit' | HeroTextAlign;
  textPosition?: HeroTextPosition;
  textScale?: HeroTextScale;
  overlayOpacity?: number;
  focalX?: number;
  focalY?: number;
  desktopZoom?: number;
  mobileFocalX?: number;
  mobileFocalY?: number;
  mobileZoom?: number;
}

interface HomepageHeroProps {
  heroData: HeroBannerData;
  slides?: HeroBannerData[];
  slideCount: number;
  heroIndex: number;
  onSelectSlide: (idx: number) => void;
  onNavigate: (page: PublicPage) => void;
  onSelectCategory?: (category: string) => void;
  onOpenCollection?: (slug: string) => void;
  previewMode?: 'desktop' | 'tablet' | 'mobile';
  disableAutoPlay?: boolean;
}

export const HomepageHero: React.FC<HomepageHeroProps> = ({
  heroData,
  slides,
  slideCount,
  heroIndex,
  onSelectSlide,
  onNavigate,
  onSelectCategory,
  onOpenCollection,
  previewMode,
  disableAutoPlay = false,
}) => {
  const [isPaused, setIsPaused] = useState(false);

  const slideList = Array.isArray(slides) && slides.length > 0 ? slides : [heroData];
  const effectiveCount = Math.max(slideCount, slideList.length);
  const safeIndex = effectiveCount > 0 ? ((heroIndex % effectiveCount) + effectiveCount) % effectiveCount : 0;

  const handleCtaAction = (rawLink: string | undefined, fallbackPage: PublicPage) => {
    const link = String(rawLink || '').trim();
    if (!link) {
      onNavigate(fallbackPage);
      return;
    }
    if (link.startsWith('category:')) {
      const cat = link.slice('category:'.length).trim();
      if (cat && onSelectCategory) {
        onSelectCategory(cat);
        return;
      }
      onNavigate('SHOP');
      return;
    }
    if (link.startsWith('collection:')) {
      const slug = link.slice('collection:'.length).trim();
      if (slug && onOpenCollection) {
        onOpenCollection(slug);
        return;
      }
      onNavigate('COLLECTIONS');
      return;
    }
    const lower = link.toLowerCase();
    if (lower === '/shop' || lower === 'shop') { onNavigate('SHOP'); return; }
    if (lower === '/collections' || lower === 'collections') { onNavigate('COLLECTIONS'); return; }
    if (lower === '/custom-tailoring' || lower === '/tailoring' || lower === 'tailoring') { onNavigate('TAILORING'); return; }
    if (lower === '/about' || lower === 'about') { onNavigate('ABOUT'); return; }
    if (lower === '/contact' || lower === 'contact') { onNavigate('CONTACT'); return; }
    if (lower === '/faq' || lower === 'faq') { onNavigate('FAQ'); return; }
    if (lower.startsWith('http://') || lower.startsWith('https://')) {
      window.open(link, '_blank', 'noopener,noreferrer');
      return;
    }
    onNavigate(fallbackPage);
  };

  useEffect(() => {
    if (effectiveCount <= 1 || isPaused || disableAutoPlay) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      onSelectSlide((safeIndex + 1) % effectiveCount);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [effectiveCount, safeIndex, isPaused, disableAutoPlay, onSelectSlide]);

  const isForcedMobile = previewMode === 'mobile';
  const isForcedDesktop = previewMode === 'desktop' || previewMode === 'tablet';

  const getAlignmentClasses = (
    desktopAlign: HeroTextAlign,
    mobileAlign: 'inherit' | HeroTextAlign,
  ) => {
    const resolvedMobile = mobileAlign === 'inherit' ? desktopAlign : mobileAlign;
    if (isForcedMobile) {
      return {
        text: resolvedMobile === 'center' ? 'text-center' : resolvedMobile === 'right' ? 'text-right' : 'text-left',
        items: resolvedMobile === 'center' ? 'items-center' : resolvedMobile === 'right' ? 'items-end' : 'items-start',
        justify: resolvedMobile === 'center' ? 'justify-center' : resolvedMobile === 'right' ? 'justify-end' : 'justify-start',
        margin: resolvedMobile === 'center' ? 'mx-auto' : resolvedMobile === 'right' ? 'ml-auto' : 'mr-auto',
      };
    }
    if (isForcedDesktop) {
      return {
        text: desktopAlign === 'center' ? 'text-center' : desktopAlign === 'right' ? 'text-right' : 'text-left',
        items: desktopAlign === 'center' ? 'items-center' : desktopAlign === 'right' ? 'items-end' : 'items-start',
        justify: desktopAlign === 'center' ? 'justify-center' : desktopAlign === 'right' ? 'justify-end' : 'justify-start',
        margin: desktopAlign === 'center' ? 'mx-auto' : desktopAlign === 'right' ? 'ml-auto' : 'mr-auto',
      };
    }

    const mText = resolvedMobile === 'center' ? 'text-center' : resolvedMobile === 'right' ? 'text-right' : 'text-left';
    const dText = desktopAlign === 'center' ? 'lg:text-center' : desktopAlign === 'right' ? 'lg:text-right' : 'lg:text-left';

    const mItems = resolvedMobile === 'center' ? 'items-center' : resolvedMobile === 'right' ? 'items-end' : 'items-start';
    const dItems = desktopAlign === 'center' ? 'lg:items-center' : desktopAlign === 'right' ? 'lg:items-end' : 'lg:items-start';

    const mJustify = resolvedMobile === 'center' ? 'justify-center' : resolvedMobile === 'right' ? 'justify-end' : 'justify-start';
    const dJustify = desktopAlign === 'center' ? 'lg:justify-center' : desktopAlign === 'right' ? 'lg:justify-end' : 'lg:justify-start';

    const mMargin = resolvedMobile === 'center' ? 'mx-auto' : resolvedMobile === 'right' ? 'ml-auto' : 'mr-auto';
    const dMargin = desktopAlign === 'center' ? 'lg:mx-auto' : desktopAlign === 'right' ? 'lg:ml-auto lg:mr-0' : 'lg:mr-auto lg:ml-0';

    return {
      text: `${mText} ${dText}`,
      items: `${mItems} ${dItems}`,
      justify: `${mJustify} ${dJustify}`,
      margin: `${mMargin} ${dMargin}`,
    };
  };

  const getVerticalPositionClass = (pos: HeroTextPosition) => {
    if (pos === 'top') return 'justify-start';
    if (pos === 'bottom') return 'justify-end';
    return 'justify-center';
  };

  const getHeadlineSizeClass = (scale: HeroTextScale) => {
    if (scale === 'compact') return 'text-[26px] sm:text-[32px] lg:text-[38px] leading-[1.12]';
    if (scale === 'editorial') return 'text-[34px] sm:text-[46px] lg:text-[56px] leading-[1.04]';
    return 'gcg-hero-headline';
  };

  return (
    <section
      aria-label="Featured Couture Campaign"
      className="relative bg-gradient-to-b from-[#FFFDF7] via-[#FFFDF7] to-[#FFFDF7] border-b border-[#D6B66B]/60 overflow-hidden"
    >
      <div className="max-w-[1380px] mx-auto px-3 sm:px-5 lg:px-6 pt-1 pb-4 sm:pb-6">
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="relative rounded-[20px] lg:rounded-[28px] bg-gradient-to-br from-[#FAF4EB] via-[#F4EADF] to-[#ECE0D0] border border-[#D6B66B]/90 shadow-[0_24px_60px_-24px_rgba(43,33,30,0.3)] overflow-hidden"
        >
          {/* Futuristic Couture Viewfinder Corner Accents */}
          <span aria-hidden="true" className="pointer-events-none absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-[#D6B66B]/80 rounded-tl-[6px] z-20" />
          <span aria-hidden="true" className="pointer-events-none absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-[#D6B66B]/80 rounded-tr-[6px] z-20" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-[#D6B66B]/80 rounded-bl-[6px] z-20" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-[#D6B66B]/80 rounded-br-[6px] z-20" />

          {/* Live Slide Index HUD Pill */}
          {effectiveCount > 1 && (
            <div className="hidden sm:flex items-center gap-2 absolute top-4 right-5 z-20 px-3 py-1 rounded-full gcg-hud-glass text-[11px] font-bold tracking-[0.2em] text-[#E8CC86]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D6B66B] gcg-pulse-dot" />
              <span>
                {String(safeIndex + 1).padStart(2, '0')} / {String(effectiveCount).padStart(2, '0')}
              </span>
            </div>
          )}

          {effectiveCount > 1 && (
            <>
              <button
                type="button"
                onClick={() => onSelectSlide((safeIndex - 1 + effectiveCount) % effectiveCount)}
                aria-label="Previous Campaign Slide"
                className="absolute left-2.5 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full gcg-hud-glass hover:bg-[#D6B66B] text-[#E8CC86] hover:text-[#080808] flex items-center justify-center cursor-pointer transition-all hover:scale-105 active:scale-95"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSelectSlide((safeIndex + 1) % effectiveCount)}
                aria-label="Next Campaign Slide"
                className="absolute right-2.5 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full gcg-hud-glass hover:bg-[#D6B66B] text-[#E8CC86] hover:text-[#080808] flex items-center justify-center cursor-pointer transition-all hover:scale-105 active:scale-95"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          {/* Smooth Horizontal Sliding Track */}
          <div
            className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform"
            style={{ transform: `translate3d(-${safeIndex * 100}%, 0, 0)` }}
          >
            {slideList.map((slide, sIdx) => {
              const customMediaDesktop = slide.imageUrl?.trim() || '';
              const customMediaMobile = slide.mobileImageUrl?.trim() || slide.imageUrl?.trim() || '';

              const isDefaultCopy =
                !slide.titleLine1 ||
                slide.titleLine1 === 'Timeless Elegance';

              const headlineMain = isDefaultCopy ? 'Crafted for Your' : slide.titleLine1;
              const headlineAccent = isDefaultCopy ? 'Elegance.' : slide.titleAccent;
              const description =
                !slide.subtitle ||
                slide.subtitle === 'Premium Fashion · Custom Craftsmanship · Unmatched Quality'
                  ? 'Discover exquisite ethnic wear, thoughtfully designed for every occasion, with craftsmanship in every stitch.'
                  : slide.subtitle;

              const primaryLabel =
                !slide.primaryCtaLabel || slide.primaryCtaLabel === 'Explore Our Collection'
                  ? 'Explore Collections'
                  : slide.primaryCtaLabel;

              const secondaryLabel = slide.secondaryCtaLabel?.trim() || 'Custom Tailoring';
              const showSecondary = slide.showSecondaryCta !== false;

              const layoutMode: HeroLayoutMode = slide.layoutMode || 'SPLIT_RIGHT';
              const desktopAlign: HeroTextAlign = slide.textAlign || 'left';
              const mobileAlign: 'inherit' | HeroTextAlign = slide.mobileTextAlign || 'inherit';
              const textPos: HeroTextPosition = slide.textPosition || 'center';
              const textScale: HeroTextScale = slide.textScale || 'standard';
              const overlayOpacity = Math.min(90, Math.max(0, Number(slide.overlayOpacity ?? 52)));

              const isOverlayMode = layoutMode === 'OVERLAY' || layoutMode === 'GLASS_CARD';
              const isDarkOverlay = layoutMode === 'OVERLAY';

              const headingColor = isDarkOverlay && (!slide.headingColor || slide.headingColor === '#080808')
                ? '#FFFDF7'
                : (slide.headingColor || '#080808');
              const accentColor = isDarkOverlay && (!slide.accentColor || slide.accentColor === '#8F702E')
                ? '#E8CC86'
                : (slide.accentColor || '#8F702E');
              const subtitleColor = isDarkOverlay && (!slide.subtitleColor || slide.subtitleColor === '#4A3E2D')
                ? '#F3E9D7'
                : (slide.subtitleColor || '#4A3E2D');

              const align = getAlignmentClasses(desktopAlign, mobileAlign);
              const vPos = getVerticalPositionClass(textPos);
              const headlineCls = getHeadlineSizeClass(textScale);

              const renderEditorialCopy = (extraWrapClass = '') => (
                <div className={`w-full max-w-[490px] flex flex-col gap-3 sm:gap-3.5 ${align.text} ${align.items} ${align.margin} ${extraWrapClass}`}>
                  <div className={`inline-flex items-center gap-2 max-w-full ${align.justify}`}>
                    <span aria-hidden="true" className="h-px w-5 sm:w-6 bg-[#D6B66B] shrink-0" />
                    <p
                      className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] sm:tracking-[0.22em] font-semibold leading-snug"
                      style={{ color: accentColor }}
                    >
                      {slide.eyebrow || 'Giriraj City Garments'} · Couture Atelier
                    </p>
                  </div>

                  <h1
                    className={`${headlineCls} font-luxury-serif font-medium tracking-[-0.02em] text-balance`}
                    style={{ color: headingColor }}
                  >
                    {headlineMain}{' '}
                    <span className="italic font-normal block sm:inline lg:block" style={{ color: accentColor }}>
                      {headlineAccent}
                    </span>
                  </h1>

                  <p
                    className={`text-[13px] sm:text-[14.5px] leading-relaxed max-w-[420px] ${align.margin}`}
                    style={{ color: subtitleColor }}
                  >
                    {description}
                  </p>

                  <div className={`flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1 w-full ${align.justify}`}>
                    <button
                      type="button"
                      onClick={() => handleCtaAction(slide.primaryCtaLink, 'COLLECTIONS')}
                      className="gcg-shimmer-btn min-h-[44px] sm:min-h-[46px] py-2.5 px-5 sm:px-6 rounded-[10px] bg-gradient-to-b from-[#17140E] to-[#080808] hover:brightness-110 text-[#E8CC86] border border-[#D6B66B] text-[11px] sm:text-[12px] uppercase tracking-[0.1em] sm:tracking-[0.14em] leading-tight whitespace-nowrap font-bold inline-flex items-center justify-center gap-2 shadow-[0_10px_24px_-8px_rgba(8,8,8,0.45)] transition-all hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
                    >
                      <span>{primaryLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#D6B66B]" />
                    </button>
                    {showSecondary && (
                      <button
                        type="button"
                        onClick={() => handleCtaAction(slide.secondaryCtaLink, 'TAILORING')}
                        className={`gcg-shimmer-btn min-h-[44px] sm:min-h-[46px] py-2.5 px-4 sm:px-5 rounded-[10px] text-[11px] sm:text-[12px] uppercase tracking-[0.08em] sm:tracking-[0.12em] leading-tight whitespace-nowrap font-bold inline-flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer ${
                          isDarkOverlay
                            ? 'bg-white/15 backdrop-blur-md border border-[#E8CC86]/70 text-[#FFFDF7] hover:bg-white/25'
                            : 'gcg-hud-glass-light hover:border-[#080808] text-[#080808]'
                        }`}
                      >
                        <Scissors className="w-3.5 h-3.5 shrink-0 text-[#D6B66B]" />
                        <span>{secondaryLabel}</span>
                      </button>
                    )}
                  </div>

                  {effectiveCount > 1 && (
                    <div className={`flex items-center gap-2 pt-2 w-full ${align.justify}`}>
                      {Array.from({ length: effectiveCount }).map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          aria-label={`Go to campaign slide ${idx + 1}`}
                          onClick={() => onSelectSlide(idx)}
                          className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                            safeIndex === idx
                              ? isDarkOverlay
                                ? 'w-7 bg-[#E8CC86] ring-1 ring-white/60'
                                : 'w-7 bg-[#080808] ring-1 ring-[#D6B66B]'
                              : 'w-2 bg-[#D6B66B]/60 hover:bg-[#8F702E]'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );

              if (isOverlayMode) {
                const activeImg = isForcedMobile ? customMediaMobile : customMediaDesktop || customMediaMobile;
                const activeX = isForcedMobile ? (slide.mobileFocalX ?? slide.focalX ?? 50) : (slide.focalX ?? 50);
                const activeY = isForcedMobile ? (slide.mobileFocalY ?? 15) : (slide.focalY ?? 20);
                const activeZoom = isForcedMobile ? (slide.mobileZoom ?? 100) : (slide.desktopZoom ?? 100);

                return (
                  <div
                    key={sIdx}
                    className={`w-full shrink-0 relative overflow-hidden bg-[#17140E] flex flex-col ${vPos} ${
                      isForcedMobile ? 'min-h-[500px] px-5 py-8' : isForcedDesktop ? 'min-h-[430px] px-14 py-10' : 'min-h-[470px] sm:min-h-[500px] lg:min-h-[520px] px-5 sm:px-12 lg:px-16 py-8 sm:py-12'
                    }`}
                  >
                    {activeImg ? (
                      <img
                        src={activeImg}
                        alt="Giriraj City Garments — Couture Campaign"
                        width={1280}
                        height={720}
                        {...(sIdx === 0 ? ({ fetchpriority: 'high' } as any) : {})}
                        decoding="async"
                        style={{
                          objectPosition: `${activeX}% ${activeY}%`,
                          transform: activeZoom !== 100 ? `scale(${activeZoom / 100})` : undefined,
                          transformOrigin: `${activeX}% ${activeY}%`,
                        }}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className={`absolute inset-0 w-full h-full object-cover transition-transform duration-500 ${safeIndex === sIdx && !disableAutoPlay ? 'gcg-ken-burns' : ''}`}
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-[#1C1710] via-[#2B2217] to-[#120E09]" />
                    )}

                    {/* Dynamic Scrim */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background: isDarkOverlay
                          ? `linear-gradient(180deg, rgba(8,8,8,${(overlayOpacity * 0.45) / 100}) 0%, rgba(8,8,8,${overlayOpacity / 100}) 60%, rgba(8,8,8,${Math.min(0.92, (overlayOpacity + 18) / 100)}) 100%)`
                          : `rgba(8,8,8,${(overlayOpacity * 0.35) / 100})`,
                      }}
                    />

                    <div className="relative z-10 w-full">
                      {layoutMode === 'GLASS_CARD' ? (
                        <div className={`max-w-[540px] rounded-2xl bg-[#FAF4EB]/90 backdrop-blur-md border border-[#D6B66B]/80 shadow-2xl p-5 sm:p-8 ${align.margin}`}>
                          {renderEditorialCopy()}
                        </div>
                      ) : (
                        renderEditorialCopy()
                      )}
                    </div>
                  </div>
                );
              }

              const isSplitLeft = layoutMode === 'SPLIT_LEFT';

              return (
                <div
                  key={sIdx}
                  className={`w-full shrink-0 grid items-stretch ${isForcedMobile ? 'grid-cols-1' : isForcedDesktop ? 'grid-cols-12' : 'grid-cols-1 lg:grid-cols-12'}`}
                >
                  {/* MOBILE & TABLET FIRST: Dynamic Art-Directed Portrait Couture Image */}
                  <div className={`${isForcedMobile ? 'block h-[300px]' : isForcedDesktop ? 'hidden' : 'lg:hidden h-[300px] sm:h-[400px] md:h-[440px]'} relative w-full overflow-hidden bg-[#EFE4D4]`}>
                    {customMediaMobile ? (
                      <img
                        src={customMediaMobile}
                        alt="Giriraj City Garments — Indian Couture Blouse and Silk Collection"
                        width={768}
                        height={960}
                        {...(sIdx === 0 ? ({ fetchpriority: 'high' } as any) : {})}
                        decoding="async"
                        style={{
                          objectPosition: `${slide.mobileFocalX ?? slide.focalX ?? 50}% ${slide.mobileFocalY ?? 15}%`,
                          transform:
                            slide.mobileZoom && slide.mobileZoom !== 100
                              ? `scale(${slide.mobileZoom / 100})`
                              : undefined,
                          transformOrigin: `${slide.mobileFocalX ?? slide.focalX ?? 50}% ${slide.mobileFocalY ?? 15}%`,
                        }}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="w-full h-full object-cover transition-transform duration-500 ease-out"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F4EADF] via-[#EFE4D4] to-[#E5D5BE]">
                        <span className="font-luxury-serif text-3xl text-[#8F702E]/70 tracking-[0.2em]">GCG</span>
                        <span className="text-[10px] uppercase tracking-[0.26em] text-[#4A3E2D]/60 mt-1">Couture Atelier</span>
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#FAF4EB] via-[#FAF4EB]/55 to-transparent pointer-events-none"
                    />
                  </div>

                  {/* EDITORIAL CONTENT COLUMN */}
                  <div
                    className={`${
                      isForcedMobile
                        ? 'px-5 py-5'
                        : isForcedDesktop
                          ? `col-span-5 py-10 ${isSplitLeft ? 'order-2 pr-14 pl-8' : 'order-1 pl-14 pr-6'}`
                          : `lg:col-span-5 px-5 sm:px-10 md:px-12 py-5 sm:py-7 lg:py-10 ${isSplitLeft ? 'lg:order-2 lg:pr-16 lg:pl-8' : 'lg:order-1 lg:pl-16 lg:pr-6'}`
                    } relative z-10 flex flex-col ${vPos}`}
                  >
                    {renderEditorialCopy()}
                  </div>

                  {/* DESKTOP IMAGE COLUMN */}
                  <div
                    className={`${
                      isForcedMobile
                        ? 'hidden'
                        : isForcedDesktop
                          ? `block col-span-7 h-[400px] ${isSplitLeft ? 'order-1' : 'order-2'}`
                          : `hidden lg:block lg:col-span-7 lg:h-[470px] xl:h-[510px] ${isSplitLeft ? 'lg:order-1' : 'lg:order-2'}`
                    } relative overflow-hidden bg-[#EFE4D4]`}
                  >
                    {customMediaDesktop ? (
                      <img
                        src={customMediaDesktop}
                        alt="Giriraj City Garments — Couture Designer Blouse and Silk Saree Collection"
                        width={1280}
                        height={720}
                        {...(sIdx === 0 ? ({ fetchpriority: 'high' } as any) : {})}
                        decoding="async"
                        style={{
                          objectPosition: `${slide.focalX ?? 68}% ${slide.focalY ?? 12}%`,
                          transform:
                            slide.desktopZoom && slide.desktopZoom !== 100
                              ? `scale(${slide.desktopZoom / 100})`
                              : undefined,
                          transformOrigin: `${slide.focalX ?? 68}% ${slide.focalY ?? 12}%`,
                        }}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className={`absolute inset-0 w-full h-full object-cover gcg-hero-image-motion ${safeIndex === sIdx && !disableAutoPlay ? 'gcg-ken-burns' : ''}`}
                      />
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#F4EADF] via-[#EFE4D4] to-[#E5D5BE]">
                        <span className="font-luxury-serif text-4xl text-[#8F702E]/70 tracking-[0.22em]">GCG</span>
                        <span className="text-[11px] uppercase tracking-[0.28em] text-[#4A3E2D]/60 mt-1.5">Couture Atelier</span>
                      </div>
                    )}
                    {/* Soft edge feather blend into warm ivory editorial column */}
                    <div
                      aria-hidden="true"
                      className={`absolute inset-y-0 w-28 pointer-events-none ${
                        isSplitLeft
                          ? 'right-0 bg-gradient-to-l from-[#F6EFE5] via-[#F6EFE5]/70 to-transparent'
                          : 'left-0 bg-gradient-to-r from-[#F6EFE5] via-[#F6EFE5]/70 to-transparent'
                      }`}
                    />
                    {/* Floating Futuristic Glassmorphic Atelier Telemetry Card */}
                    <div className={`absolute bottom-5 z-10 gcg-hud-glass rounded-[14px] px-4 py-3 text-white max-w-[260px] pointer-events-none ${isSplitLeft ? 'left-5' : 'right-5'}`}>
                      <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#E8CC86]">
                        <Sparkles className="w-3.5 h-3.5 text-[#D6B66B]" />
                        <span>Bespoke Atelier Live</span>
                      </div>
                      <p className="text-xs text-white/90 mt-1 leading-snug font-medium">
                        Hand-finished Indian couture &amp; digital custom tailoring made to your exact fit.
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Animated Slide Progress Hairline */}
          {effectiveCount > 1 && !isPaused && !disableAutoPlay && (
            <div className="absolute bottom-0 inset-x-0 h-[3px] bg-[#D6B66B]/20 z-20 overflow-hidden">
              <div
                key={`progress-${safeIndex}`}
                className="h-full w-full bg-gradient-to-r from-[#8F702E] via-[#E8CC86] to-[#D6B66B] gcg-slide-progress-bar"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
