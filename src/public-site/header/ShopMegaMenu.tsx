import React from 'react';
import { ArrowRight } from 'lucide-react';
import { MegaCategoryItem, PublicPage } from './types';

interface ShopMegaMenuProps {
  isOpen: boolean;
  categories: MegaCategoryItem[];
  onSelectCategory: (catName: string) => void;
  onNavigate: (page: PublicPage) => void;
  onClose: () => void;
}

export const ShopMegaMenu: React.FC<ShopMegaMenuProps> = ({
  isOpen,
  categories,
  onSelectCategory,
  onNavigate,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      id="desktop-shop-mega-menu"
      role="region"
      aria-label="Shop Categories"
      className="hidden lg:block absolute left-0 right-0 top-full bg-[#F7F5EF] border-t border-b border-[#E5E0D5] rounded-b-[16px] shadow-[0_24px_48px_-16px_rgba(23,23,23,0.16)] z-50"
    >
      <div className="max-w-[1440px] mx-auto px-8 py-8 grid grid-cols-12 gap-8">
        {/* Left Editorial Column */}
        <div className="col-span-3 border-r border-[#E5E0D5] pr-7 flex flex-col justify-between space-y-5">
          <div className="space-y-2.5">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#C8B88A] font-semibold">
              Atelier Curations
            </p>
            <h3 className="font-luxury-serif text-[28px] leading-[1.15] text-[#171717]">
              Signature Silhouettes
            </h3>
            <p className="text-xs text-[#6E6A63] leading-relaxed">
              Explore eight foundational Indian women&apos;s silhouettes — ready to ship or tailored to your exact measurements.
            </p>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#E5E0D5]">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('ALL');
                onClose();
              }}
              className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-[0.12em] text-[#171717] hover:text-[#9E8B5B] transition-colors cursor-pointer py-1"
            >
              <span>View All Collections</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#C8B88A]" />
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('TAILORING');
                onClose();
              }}
              className="w-full flex items-center justify-between text-xs font-medium text-[#6E6A63] hover:text-[#171717] transition-colors cursor-pointer py-1"
            >
              <span>Custom Tailoring Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('BULK');
                onClose();
              }}
              className="w-full flex items-center justify-between text-xs font-medium text-[#6E6A63] hover:text-[#171717] transition-colors cursor-pointer py-1"
            >
              <span>Bridal &amp; Bulk Enquiries</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Category Grid */}
        <div className="col-span-9 grid grid-cols-4 gap-3.5">
          {categories.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => {
                onSelectCategory(cat.name);
                onClose();
              }}
              className="group flex items-center gap-3.5 p-2.5 rounded-[10px] bg-white/60 hover:bg-white border border-transparent hover:border-[#E5E0D5] text-left cursor-pointer transition-all"
            >
              <div className="w-14 h-[72px] rounded-[8px] overflow-hidden bg-[#EEEAE1] border border-[#E5E0D5] shrink-0">
                <img
                  src={cat.img}
                  alt={cat.name}
                  loading="lazy"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (!target.src.includes('cat-kurthi.webp')) {
                      target.src = '/assets/fashion/categories/cat-kurthi.webp';
                    }
                  }}
                  className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="font-luxury-serif text-[17px] leading-snug text-[#171717] group-hover:underline truncate">
                  {cat.name}
                </p>
                {cat.sub && (
                  <p className="text-[11px] text-[#6E6A63] truncate">{cat.sub}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
