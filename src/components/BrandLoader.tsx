import React from 'react';

interface BrandLoaderProps {
  fullScreen?: boolean;
  variant?: 'public' | 'erp';
  label?: string;
}

export const BrandLoader: React.FC<BrandLoaderProps> = ({
  fullScreen = false,
  variant = 'public',
  label,
}) => {
  const isErp = variant === 'erp';
  const containerBg = isErp ? 'bg-[#F8FAFC]' : 'bg-[#F7F5EF]';
  const strokeColor = isErp ? '#0F172A' : '#171717';
  const accentColor = isErp ? '#334155' : '#C8B88A';
  const trackColor = isErp ? 'bg-[#E2E8F0]' : 'bg-[#E8E4DC]';
  const fillColor = isErp ? 'bg-[#0F172A]' : 'bg-[#C8B88A]';
  const ringBorder = isErp ? 'border-[#CBD5E1]' : 'border-[#E8E4DC]';
  const titleColor = isErp ? 'text-[#0F172A]' : 'text-[#171717]';
  const subColor = isErp ? 'text-[#475569]' : 'text-[#242424]';
  const labelColor = isErp ? 'text-[#64748B]' : 'text-[#777777]';
  const glowColor = isErp ? 'rgba(15, 23, 42, 0.06)' : 'rgba(200, 184, 138, 0.16)';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${fullScreen ? 'min-h-screen' : 'min-h-[380px]'} w-full flex flex-col items-center justify-center px-6 py-12 select-none ${containerBg}`}
    >
      {/* Animated Circular Emblem with Orbital Crest + Interlocked GCG Monogram */}
      <div className="relative flex items-center justify-center w-28 h-28 mb-6">
        {/* Soft Radial Glow */}
        <div
          className="absolute inset-1 rounded-full"
          style={{
            background: `radial-gradient(circle, ${glowColor} 0%, transparent 72%)`,
          }}
        />

        {/* Rotating Orbital Hairline Ring */}
        <svg
          viewBox="0 0 120 120"
          className="absolute inset-0 w-full h-full gcg-logo-orbit"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r="56"
            fill="none"
            stroke={isErp ? '#E2E8F0' : '#E8E4DC'}
            strokeWidth="1.5"
          />
          <circle
            cx="60"
            cy="60"
            r="56"
            fill="none"
            stroke={accentColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="88 264"
          />
        </svg>

        {/* Central Monogram Crest */}
        <div
          className={`relative w-20 h-20 rounded-full bg-white border ${ringBorder} shadow-sm flex items-center justify-center gcg-logo-crest`}
        >
          <svg
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-11 h-11"
            aria-hidden="true"
          >
            <path
              d="M84 36H34C27.3726 36 22 41.3726 22 48V72C22 78.6274 27.3726 84 34 84H86C92.6274 84 98 78.6274 98 72V60H64"
              stroke={strokeColor}
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="gcg-logo-path"
            />
            <path
              d="M72 28V24C72 17.3726 66.6274 12 60 12H52C45.3726 12 40 17.3726 40 24V96C40 102.627 45.3726 108 52 108H60C66.6274 108 72 102.627 72 96V60H54"
              stroke={strokeColor}
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="gcg-logo-path-delayed"
            />
          </svg>
        </div>
      </div>

      {/* Wordmark */}
      <div className="text-center space-y-1">
        <p
          className={`text-2xl sm:text-[26px] font-bold tracking-[0.22em] leading-none ${titleColor}`}
          style={{ fontFamily: 'var(--font-display, "EB Garamond", serif)' }}
        >
          GIRIRAJ
        </p>
        <p className={`text-[10px] font-semibold tracking-[0.34em] uppercase ${subColor}`}>
          CITY GARMENTS
        </p>
      </div>

      {/* Shimmer Progress Track */}
      <div className={`w-44 h-[2px] ${trackColor} rounded-full overflow-hidden mt-5`}>
        <div className={`w-2/5 h-full rounded-full ${fillColor} gcg-loader-bar-fill`} />
      </div>

      {label && (
        <p className={`mt-3 text-xs tracking-[0.14em] uppercase font-medium ${labelColor}`}>
          {label}
        </p>
      )}
    </div>
  );
};
