import React from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Scissors } from 'lucide-react';
import { PublicPage } from './PublicHeader';

export interface HeroBannerData {
  eyebrow: string;
  titleLine1: string;
  titleAccent: string;
  subtitle: string;
  imageUrl?: string;
  mobileImageUrl?: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  focalX?: number;
  focalY?: number;
}

interface HomepageHeroProps {
  heroData: HeroBannerData;
  slideCount: number;
  heroIndex: number;
  onSelectSlide: (idx: number) => void;
  onNavigate: (page: PublicPage) => void;
}

const DEFAULT_DESKTOP_HERO = '/assets/fashion/hero/gcg-couture-hero-desktop.jpg';
const DEFAULT_MOBILE_HERO = '/assets/fashion/hero/gcg-couture-hero-mobile.jpg';
const FALLBACK_HERO = '/assets/fashion/hero/hero-fashion-group-4k.webp?v=5';

export const HomepageHero: React.FC<HomepageHeroProps> = ({
  heroData,
  slideCount,
  heroIndex,
  onSelectSlide,
  onNavigate,
}) => {
  const customMediaDesktop = heroData.imageUrl?.startsWith('/api/media/')
    ? heroData.imageUrl
    : DEFAULT_DESKTOP_HERO;
  const customMediaMobile = heroData.mobileImageUrl?.startsWith('/api/media/')
    ? heroData.mobileImageUrl
    : heroData.imageUrl?.startsWith('/api/media/')
      ? heroData.imageUrl
      : DEFAULT_MOBILE_HERO;

  const isDefaultCopy =
    !heroData.titleLine1 ||
    heroData.titleLine1 === 'Timeless Elegance';

  const headlineMain = isDefaultCopy ? 'Crafted for Your' : heroData.titleLine1;
  const headlineAccent = isDefaultCopy ? 'Elegance.' : heroData.titleAccent;
  const description =
    !heroData.subtitle ||
    heroData.subtitle === 'Premium Fashion · Custom Craftsmanship · Unmatched Quality'
      ? 'Discover exquisite ethnic wear, thoughtfully designed for every occasion, with craftsmanship in every stitch.'
      : heroData.subtitle;

  const primaryLabel =
    !heroData.primaryCtaLabel || heroData.primaryCtaLabel === 'Explore Our Collection'
      ? 'Explore Collections'
      : heroData.primaryCtaLabel;
  const secondaryLabel =
    !heroData.secondaryCtaLabel || heroData.secondaryCtaLabel === 'Bespoke Tailoring'
      ? 'Custom Tailoring'
      : heroData.secondaryCtaLabel;

  return (
    <section
      aria-label="Featured Couture Campaign"
      className="relative bg-gradient-to-b from-[#F7F1E7] via-[#F4ECDF] to-[#F0EFEB] border-b border-[#DEC8A4]/60 overflow-hidden"
    >
      <div className="max-w-[1380px] mx-auto px-3 sm:px-5 lg:px-6 pt-1 pb-4 sm:pb-6">
        <div className="relative rounded-[18px] lg:rounded-[24px] bg-gradient-to-br from-[#FAF4EB] via-[#F4EADF] to-[#ECE0D0] border border-[#DEC8A4]/85 shadow-[0_14px_36px_-20px_rgba(43,33,30,0.2)] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* MOBILE FIRST: Vertical Portrait Couture Image (< lg) */}
            <div className="lg:hidden relative w-full aspect-[4/5] max-h-[430px] overflow-hidden bg-[#EFE4D4]">
              <img
                src={customMediaMobile}
                alt="Giriraj City Garments — Indian Couture Blouse and Silk Collection"
                width={768}
                height={960}
                {...({ fetchpriority: 'high' } as any)}
                decoding="async"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.src.includes('hero-fashion-group-4k.webp')) {
                    target.src = FALLBACK_HERO;
                  }
                }}
                className="w-full h-full object-cover object-top"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#FAF4EB] via-[#FAF4EB]/55 to-transparent pointer-events-none"
              />
            </div>

            {/* EDITORIAL CONTENT COLUMN (Desktop Left / Mobile Below Image) */}
            <div className="lg:col-span-5 relative z-10 flex flex-col justify-center px-5 sm:px-8 lg:pl-11 lg:pr-6 py-5 sm:py-7 lg:py-10">
              <div className="max-w-[460px] space-y-3 sm:space-y-4">
                <div className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true" className="h-px w-6 bg-[#C69B45]" />
                  <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.22em] text-[#5E1D2A] font-semibold">
                    {heroData.eyebrow || 'Giriraj City Garments'} · Couture Atelier
                  </p>
                </div>

                <h1 className="gcg-hero-headline font-luxury-serif font-medium text-[#2B211E] tracking-[-0.02em]">
                  {headlineMain}{' '}
                  <span className="italic text-[#5E1D2A] font-normal block sm:inline lg:block">
                    {headlineAccent}
                  </span>
                </h1>

                <p className="text-[13.5px] sm:text-[14.5px] text-[#5C4E47] leading-relaxed max-w-[410px]">
                  {description}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate('COLLECTIONS')}
                    className="h-10 px-5 rounded-[8px] bg-[#5E1D2A] hover:bg-[#2B211E] text-white text-[12px] uppercase tracking-[0.12em] font-semibold inline-flex items-center gap-2 shadow-[0_6px_16px_-6px_rgba(94,29,42,0.45)] transition-colors cursor-pointer"
                  >
                    <span>{primaryLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('TAILORING')}
                    className="h-10 px-4 rounded-[8px] bg-[#FAF4EB] hover:bg-[#EFE4D4] text-[#2B211E] border border-[#C69B45] text-[12px] uppercase tracking-[0.12em] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5 text-[#5E1D2A]" />
                    <span>{secondaryLabel}</span>
                  </button>
                </div>

                {slideCount > 1 && (
                  <div className="flex items-center gap-3 pt-2">
                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: slideCount }).map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          aria-label={`Go to campaign slide ${idx + 1}`}
                          onClick={() => onSelectSlide(idx)}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            heroIndex % slideCount === idx
                              ? 'w-5 bg-[#5E1D2A]'
                              : 'w-1.5 bg-[#DEC8A4] hover:bg-[#C69B45]'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectSlide((heroIndex - 1 + slideCount) % slideCount)}
                        aria-label="Previous Campaign Slide"
                        className="w-7 h-7 rounded-full border border-[#DEC8A4] bg-[#FAF4EB] hover:bg-[#EFE4D4] text-[#2B211E] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectSlide((heroIndex + 1) % slideCount)}
                        aria-label="Next Campaign Slide"
                        className="w-7 h-7 rounded-full border border-[#DEC8A4] bg-[#FAF4EB] hover:bg-[#EFE4D4] text-[#2B211E] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* DESKTOP RIGHT: Seamless Art-Directed Couture Campaign Visual (lg+) */}
            <div className="hidden lg:block lg:col-span-7 relative min-h-[450px] xl:min-h-[490px] overflow-hidden">
              <img
                src={customMediaDesktop}
                alt="Giriraj City Garments — Couture Designer Blouse and Silk Saree Collection"
                width={1280}
                height={720}
                {...({ fetchpriority: 'high' } as any)}
                decoding="async"
                style={{ objectPosition: `${heroData.focalX ?? 68}% ${heroData.focalY ?? 12}%` }}
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.src.includes('hero-fashion-group-4k.webp')) {
                    target.src = FALLBACK_HERO;
                  }
                }}
                className="w-full h-full object-cover gcg-hero-image-motion"
              />
              {/* Soft left-edge feather blend into warm ivory editorial column */}
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-[#F6EFE5] via-[#F6EFE5]/70 to-transparent pointer-events-none"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
