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

const GcgMonogramSvg: React.FC<{ color: string; accent?: string; className?: string }> = ({
  color,
  accent = color,
  className = 'w-9 h-9',
}) => (
  <svg
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="60" cy="60" r="56" stroke={accent} strokeWidth="2.5" />
    <path d="M60 12 L63 18 L69 21 L63 24 L60 30 L57 24 L51 21 L57 18 Z" fill={accent} />
    <path
      d="M74 42 C65 32 46 34 39 46 C32 58 37 76 51 82 C61 86 72 82 78 73"
      stroke={color}
      strokeWidth="5.5"
      strokeLinecap="round"
    />
    <path
      d="M58 58 H80 V72 C76 80 67 84 58 84"
      stroke={color}
      strokeWidth="5.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M69 58 V82 C69 91 61 96 51 95 C45 94 40 91 37 87"
      stroke={color}
      strokeWidth="5"
      strokeLinecap="round"
    />
    <path d="M35 88 L37 92 L41 94 L37 96 L35 100 L33 96 L29 94 L33 92 Z" fill={accent} />
  </svg>
);

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'horizontal',
  className = '',
  size = 'md',
}) => {
  const isReverse = variant === 'reverse';
  const isMono = variant === 'monochrome' || variant === 'label';
  const iconColor = isReverse ? '#FFFFFF' : isMono ? '#292625' : '#571B2A';
  const accentColor = isReverse ? '#B99A67' : isMono ? '#292625' : '#571B2A';
  const titleColor = isReverse ? 'text-white' : 'text-[#292625]';
  const subColor = isReverse ? 'text-[#B99A67]' : isMono ? 'text-[#625C57]' : 'text-[#571B2A]';

  if (variant === 'icon' || variant === 'label') {
    const dim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-12 h-12' : 'w-9 h-9';
    return (
      <span className={`inline-flex items-center justify-center rounded-full ${className}`}>
        <GcgMonogramSvg color={iconColor} accent={accentColor} className={dim} />
      </span>
    );
  }

  if (variant === 'primary' || variant === 'signage') {
    return (
      <div className={`inline-flex flex-col items-center text-center gap-2 ${className}`}>
        <GcgMonogramSvg
          color={iconColor}
          accent={accentColor}
          className={variant === 'signage' ? 'w-20 h-20' : 'w-14 h-14'}
        />
        <div>
          <span
            className={`block font-luxury-serif tracking-[0.14em] leading-none ${titleColor} ${
              variant === 'signage' ? 'text-3xl' : 'text-2xl'
            }`}
          >
            GIRIRAJ
          </span>
          <span
            className={`block text-[10px] uppercase tracking-[0.28em] font-medium mt-1 ${subColor}`}
          >
            City Garments
          </span>
        </div>
      </div>
    );
  }

  // horizontal, compact, reverse, monochrome
  const iconDim = variant === 'compact' ? 'w-8 h-8' : 'w-10 h-10';
  const titleSize = variant === 'compact' ? 'text-lg' : 'text-xl sm:text-2xl';

  return (
    <div className={`inline-flex items-center gap-2.5 text-left ${className}`}>
      <GcgMonogramSvg color={iconColor} accent={accentColor} className={`${iconDim} shrink-0`} />
      <div className="min-w-0">
        <span className={`block font-luxury-serif tracking-tight leading-none ${titleColor} ${titleSize}`}>
          GIRIRAJ
        </span>
        <span className={`block text-[10px] uppercase tracking-[0.24em] font-medium mt-0.5 ${subColor}`}>
          City Garments
        </span>
      </div>
    </div>
  );
};
