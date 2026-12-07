import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { COLLECTION_DEFS } from '../../utils/seoConfig';
import { PublicPage } from './types';

interface CollectionsMegaMenuProps {
  isOpen: boolean;
  onOpenCollection?: (slug: string) => void;
  onNavigate: (page: PublicPage) => void;
  onClose: () => void;
}

export const CollectionsMegaMenu: React.FC<CollectionsMegaMenuProps> = ({
  isOpen,
  onOpenCollection,
  onNavigate,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      id="desktop-collections-mega-menu"
      role="region"
      aria-label="Curated Collections Menu"
      className="hidden lg:block absolute left-1/2 -translate-x-1/2 top-full mt-2 w-full max-w-[920px] bg-[#FAF4EB] border border-[#DEC8A4] rounded-[16px] shadow-[0_18px_40px_-16px_rgba(43,33,30,0.22)] z-50 overflow-hidden"
    >
      <div className="px-6 py-5 grid grid-cols-12 gap-5 items-stretch">
        <div className="col-span-8">
          <div className="flex items-center justify-between border-b border-[#DEC8A4]/70 pb-2.5 mb-3">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#5E1D2A] font-semibold">
              Curated Couture Collections
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('COLLECTIONS');
              }}
              className="text-[11px] uppercase tracking-[0.14em] text-[#5E1D2A] hover:text-[#2B211E] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <span>View All Collections</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {COLLECTION_DEFS.slice(0, 6).map((col) => (
              <button
                key={col.slug}
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenCollection) {
                    onOpenCollection(col.slug);
                  } else {
                    onNavigate('COLLECTIONS');
                  }
                }}
                className="flex items-center justify-between gap-2 p-2.5 rounded-[10px] hover:bg-[#EFE4D4]/70 border border-transparent hover:border-[#DEC8A4] text-left transition-colors cursor-pointer group"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#2B211E] group-hover:text-[#5E1D2A] truncate">
                    {col.title}
                  </p>
                  <p className="text-[11px] text-[#706862] truncate">{col.description}</p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#C69B45] flex-shrink-0 opacity-70 group-hover:opacity-100" />
              </button>
            ))}
          </div>
        </div>

        <div className="col-span-4 rounded-[12px] bg-[#EFE4D4]/75 border border-[#DEC8A4]/80 p-4 flex flex-col justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#5E1D2A] mb-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#C69B45]" />
              Atelier Craftsmanship
            </span>
            <h4 className="font-luxury-serif text-[20px] leading-tight text-[#2B211E] mb-1.5">
              Bespoke Bridal &amp; Festive Wear
            </h4>
            <p className="text-[12px] text-[#5C4E47] leading-relaxed">
              Every silhouette can be tailored to your exact master measurements.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('TAILORING');
            }}
            className="mt-4 w-full py-2 px-3 rounded-[8px] bg-[#5E1D2A] hover:bg-[#2B211E] text-white text-[11px] uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer"
          >
            Book Custom Tailoring
          </button>
        </div>
      </div>
    </div>
  );
};
