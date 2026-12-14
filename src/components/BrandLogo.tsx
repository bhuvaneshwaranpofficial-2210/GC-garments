import React from 'react';

export type BrandLogoVariant =
  | 'primary'
  | 'horizontal'
  | 'compact'
  | 'icon'
  | 'reverse'
  | 'monochrome'
  | 'label'
  | 'signage';

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/** Locked primary interlocked geometric GCG monogram matching /brand/giriraj-primary-logo.png */
const GcgMonogramSvg: React.FC<{ color: string; accent?: string; className?: string }> = ({
  color,
  className = 'w-9 h-9',
}) => (
  <svg
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Outer horizontal G / C loop */}
    <path
      d="M84 36H34C27.3726 36 22 41.3726 22 48V72C22 78.6274 27.3726 84 34 84H86C92.6274 84 98 78.6274 98 72V60H64"
      stroke={color}
      strokeWidth="10"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Interlocking vertical G loop */}
    <path
      d="M72 28V24C72 17.3726 66.6274 12 60 12H52C45.3726 12 40 17.3726 40 24V96C40 102.627 45.3726 108 52 108H60C66.6274 108 72 102.627 72 96V60H54"
      stroke={color}
      strokeWidth="10"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'horizontal',
  className = '',
  size = 'md',
}) => {
  const isReverse = variant === 'reverse';
  const isMono = variant === 'monochrome' || variant === 'label';
  const iconColor = isReverse ? '#FFFFFF' : isMono ? '#080808' : '#111111';
  const titleColor = isReverse ? 'text-white' : 'text-[#111111]';
  const subColor = isReverse ? 'text-[#D6B66B]' : isMono ? 'text-[#4A3E2D]' : 'text-[#080808]';

  if (variant === 'icon' || variant === 'label') {
    const dim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-12 h-12' : 'w-9 h-9';
    return (
      <span
        className={`inline-flex items-center justify-center rounded-[8px] bg-[#080808] border border-[#D6B66B]/70 overflow-hidden shadow-xs ${dim} ${className}`}
      >
        <img
          src="/icons/icon-192x192.png"
          alt="Giriraj City Garments"
          className="w-full h-full object-contain select-none"
        />
      </span>
    );
  }

  if (variant === 'primary' || variant === 'signage') {
    const iconSize = variant === 'signage' ? 'w-20 h-20' : 'w-14 h-14';
    const titleCls = variant === 'signage' ? 'text-3xl sm:text-4xl' : 'text-2xl';
    return (
      <div className={`inline-flex flex-col items-center text-center gap-2 ${className}`}>
        <span
          className={`inline-flex items-center justify-center rounded-[12px] bg-[#080808] border border-[#D6B66B]/80 overflow-hidden shadow-md ${iconSize}`}
        >
          <img
            src="/icons/icon-192x192.png"
            alt="Giriraj City Garments"
            className="w-full h-full object-contain select-none"
          />
        </span>
        <div className="leading-none">
          <span
            className={`block font-luxury-serif font-bold tracking-[0.12em] bg-gradient-to-b from-[#DFB654] via-[#B88928] to-[#7A5814] bg-clip-text text-transparent ${titleCls}`}
          >
            GIRIRAJ
          </span>
          <span className="block uppercase font-bold text-[10px] tracking-[0.28em] text-[#080808] mt-1">
            CITY GARMENTS
          </span>
        </div>
      </div>
    );
  }

  // horizontal, compact, reverse, monochrome
  const isCompact = variant === 'compact';
  const iconDim = isCompact ? 'w-8 h-8 sm:w-9 sm:h-9' : 'w-10 h-10 sm:w-11 sm:h-11';
  const titleSize = isCompact ? 'text-[16px] sm:text-lg' : 'text-xl sm:text-2xl';
  const subSize = isCompact
    ? 'text-[8.5px] sm:text-[9.5px] tracking-[0.18em] sm:tracking-[0.22em]'
    : 'text-[10px] tracking-[0.26em]';
  const gapClass = isCompact ? 'gap-2 sm:gap-2.5' : 'gap-2.5 sm:gap-3';
  const goldTitleGradient = isReverse
    ? 'bg-gradient-to-b from-[#FFF5C8] via-[#E8BE5E] to-[#B88928] bg-clip-text text-transparent drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]'
    : isMono
    ? 'text-[#080808]'
    : 'bg-gradient-to-b from-[#D4A63E] via-[#A97B1E] to-[#72510E] bg-clip-text text-transparent';
  const brandSubColor = isReverse ? 'text-white' : isMono ? 'text-[#4A3E2D]' : 'text-[#080808]';

  return (
    <div className={`inline-flex items-center ${gapClass} text-left ${className}`}>
      <span
        className={`inline-flex items-center justify-center rounded-[8px] bg-[#080808] border border-[#D6B66B]/75 overflow-hidden shadow-xs shrink-0 ${iconDim}`}
      >
        <img
          src="/icons/icon-192x192.png"
          alt="Giriraj City Garments"
          className="w-full h-full object-contain select-none"
        />
      </span>
      <div className="min-w-0">
        <span
          className={`block font-luxury-serif font-bold tracking-[0.1em] leading-none whitespace-nowrap ${goldTitleGradient} ${titleSize}`}
        >
          GIRIRAJ
        </span>
        <span className={`block uppercase font-bold leading-none whitespace-nowrap mt-1 ${subSize} ${brandSubColor}`}>
          CITY GARMENTS
        </span>
      </div>
    </div>
  );
};
