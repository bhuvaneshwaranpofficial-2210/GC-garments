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
      <span className={`inline-flex items-center justify-center ${className}`}>
        <GcgMonogramSvg color={iconColor} className={dim} />
      </span>
    );
  }

  if (variant === 'primary' || variant === 'signage') {
    return (
      <div className={`inline-flex flex-col items-center text-center ${className}`}>
        <img
          src="/brand/giriraj-primary-logo.png"
          alt="Giriraj City Garments"
          className={
            variant === 'signage'
              ? 'h-28 w-auto object-contain select-none'
              : 'h-20 w-auto object-contain select-none'
          }
        />
      </div>
    );
  }

  // horizontal, compact, reverse, monochrome
  const isCompact = variant === 'compact';
  const iconDim = isCompact ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-10 h-10';
  const titleSize = isCompact ? 'text-[15px] sm:text-lg' : 'text-xl sm:text-2xl';
  const subSize = isCompact
    ? 'text-[8.5px] sm:text-[10px] tracking-[0.16em] sm:tracking-[0.22em]'
    : 'text-[10px] tracking-[0.24em]';
  const gapClass = isCompact ? 'gap-1.5 sm:gap-2.5' : 'gap-2.5';

  return (
    <div className={`inline-flex items-center ${gapClass} text-left ${className}`}>
      <GcgMonogramSvg color={iconColor} className={`${iconDim} shrink-0`} />
      <div className="min-w-0">
        <span
          className={`block font-luxury-serif tracking-[0.08em] leading-none whitespace-nowrap ${titleColor} ${titleSize}`}
        >
          GIRIRAJ
        </span>
        <span className={`block uppercase font-semibold leading-none whitespace-nowrap mt-0.5 ${subSize} ${subColor}`}>
          CITY GARMENTS
        </span>
      </div>
    </div>
  );
};
