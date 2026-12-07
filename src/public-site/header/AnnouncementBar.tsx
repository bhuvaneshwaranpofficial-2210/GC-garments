import React from 'react';
import { MapPin, Phone } from 'lucide-react';
import { PublicPage } from './types';

interface AnnouncementBarProps {
  announcementText: string;
  isScrolled: boolean;
  onNavigate: (page: PublicPage) => void;
}

export const AnnouncementBar: React.FC<AnnouncementBarProps> = ({
  announcementText,
  isScrolled,
  onNavigate,
}) => {
  return (
    <div
      className={`bg-[#2B211E] text-[#F0EFEB] overflow-hidden transition-all duration-300 ease-out ${
        isScrolled ? 'max-h-0 opacity-0 border-b-0' : 'max-h-8 opacity-100 border-b border-[#282321]'
      }`}
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-7 grid grid-cols-1 md:grid-cols-3 items-center text-[11px] tracking-[0.05em]">
        {/* Left: Business Location */}
        <div className="hidden md:flex items-center gap-1.5 text-[#F0EFEB]/80">
          <MapPin className="w-3 h-3 text-[#C69B45] shrink-0 stroke-[1.6]" />
          <span>600001, Chennai</span>
        </div>

        {/* Centre: Editorial Tagline */}
        <div className="text-center truncate">
          <span className="font-luxury-serif italic text-[12.5px] tracking-[0.04em] text-[#C69B45]">
            {announcementText}
          </span>
        </div>

        {/* Right: Click-to-Call & Track Order */}
        <div className="hidden md:flex items-center justify-end gap-3 text-[#F0EFEB]/85">
          <a
            href="tel:+919840000000"
            className="inline-flex items-center gap-1.5 hover:text-[#C69B45] transition-colors"
          >
            <Phone className="w-3 h-3 text-[#C69B45] shrink-0 stroke-[1.6]" />
            <span className="tabular-nums">+91 98400 00000</span>
          </a>
          <span className="text-[#3A3A3A]" aria-hidden="true">|</span>
          <a
            href="/track-order"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('TRACKING');
            }}
            className="uppercase tracking-[0.12em] text-[10px] font-medium hover:text-[#C69B45] transition-colors"
          >
            Track Order
          </a>
        </div>
      </div>
    </div>
  );
};
