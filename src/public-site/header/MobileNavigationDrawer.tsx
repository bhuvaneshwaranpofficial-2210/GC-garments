import React, { useEffect, useState } from 'react';
import {
  X,
  ChevronDown,
  ChevronUp,
  MapPin,
  Phone,
  Shield,
  User,
  Heart,
  Package,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { MegaCategoryItem, PrimaryNavLink, PublicPage } from './types';

interface MobileNavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activePage: PublicPage;
  primaryNavLinks: PrimaryNavLink[];
  categories: MegaCategoryItem[];
  loggedInCustomerName?: string;
  wishlistCount?: number;
  onNavigate: (page: PublicPage) => void;
  onSelectCategory: (catName: string) => void;
  onOpenAdmin: () => void;
}

export const MobileNavigationDrawer: React.FC<MobileNavigationDrawerProps> = ({
  isOpen,
  onClose,
  activePage,
  primaryNavLinks,
  categories,
  loggedInCustomerName,
  wishlistCount,
  onNavigate,
  onSelectCategory,
  onOpenAdmin,
}) => {
  const [shopExpanded, setShopExpanded] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="lg:hidden fixed inset-0 z-[80] bg-[#2B211E]/50 backdrop-blur-xs flex"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile Navigation Menu"
      onClick={onClose}
    >
      <aside
        className="w-[86vw] max-w-[360px] h-full bg-[#F0EFEB] border-r border-[#D7D1C9] rounded-r-[16px] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-5 h-16 border-b border-[#D7D1C9] flex items-center justify-between shrink-0 bg-[#F0EFEB]">
          <BrandLogo variant="compact" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Navigation Menu"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-[8px] text-[#2B211E] hover:bg-[#E6E3DD] cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Links */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1.5">
          {primaryNavLinks.map((link) => {
            if (link.id === 'SHOP') {
              return (
                <div key={link.id} className="rounded-[10px] overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={shopExpanded}
                    onClick={() => setShopExpanded((v) => !v)}
                    className={`w-full min-h-[46px] px-3.5 py-2.5 flex items-center justify-between rounded-[8px] font-luxury-serif text-[19px] cursor-pointer transition-colors ${
                      activePage === 'SHOP' || activePage === 'COLLECTIONS' || activePage === 'PRODUCT'
                        ? 'bg-[#E6E3DD] text-[#2B211E] font-semibold'
                        : 'text-[#282321] hover:bg-white'
                    }`}
                  >
                    <span>Shop</span>
                    {shopExpanded ? (
                      <ChevronUp className="w-4 h-4 text-[#C69B45]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#706862]" />
                    )}
                  </button>
                  {shopExpanded && (
                    <div className="mt-1 ml-3 pl-3 border-l border-[#C69B45]/50 space-y-1 pb-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory('ALL');
                          onClose();
                        }}
                        className="w-full min-h-[40px] px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-[0.12em] text-[#2B211E] hover:bg-white rounded-[6px] cursor-pointer"
                      >
                        View All Collections
                      </button>
                      {categories.map((cat) => (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() => {
                            onSelectCategory(cat.name);
                            onClose();
                          }}
                          className="w-full min-h-[40px] px-3 py-1.5 text-left text-sm text-[#282321] hover:bg-white rounded-[6px] cursor-pointer"
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={link.id}
                type="button"
                onClick={() => {
                  onNavigate(link.id);
                  onClose();
                }}
                className={`w-full min-h-[46px] text-left px-3.5 py-2.5 rounded-[8px] font-luxury-serif text-[19px] cursor-pointer transition-colors ${
                  activePage === link.id
                    ? 'bg-[#E6E3DD] text-[#2B211E] font-semibold border-l-2 border-[#C69B45]'
                    : 'text-[#282321] hover:bg-white'
                }`}
              >
                {link.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              onNavigate('BULK');
              onClose();
            }}
            className={`w-full min-h-[46px] text-left px-3.5 py-2.5 rounded-[8px] font-luxury-serif text-[19px] cursor-pointer transition-colors ${
              activePage === 'BULK'
                ? 'bg-[#E6E3DD] text-[#2B211E] font-semibold border-l-2 border-[#C69B45]'
                : 'text-[#282321] hover:bg-white'
            }`}
          >
            Bulk Orders
          </button>

          {/* Customer Services Section */}
          <div className="pt-4 mt-3 border-t border-[#D7D1C9] space-y-2">
            <p className="px-3 text-[10px] uppercase tracking-[0.2em] text-[#706862] font-semibold">
              Client Services
            </p>
            <button
              type="button"
              onClick={() => {
                onNavigate('ACCOUNT');
                onClose();
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-[8px] bg-white border border-[#D7D1C9] text-xs font-semibold text-[#2B211E] flex items-center gap-2.5 cursor-pointer"
            >
              <User className="w-4 h-4 text-[#C69B45]" />
              <span>{loggedInCustomerName ? `Account (${loggedInCustomerName.split(' ')[0]})` : 'My Account / Sign In'}</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onNavigate('WISHLIST');
                  onClose();
                }}
                className="min-h-[44px] px-3 py-2 rounded-[8px] bg-white border border-[#D7D1C9] text-xs font-semibold text-[#2B211E] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Heart className="w-4 h-4 text-[#C69B45]" />
                <span>Wishlist{typeof wishlistCount === 'number' && wishlistCount > 0 ? ` (${wishlistCount})` : ''}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('TRACKING');
                  onClose();
                }}
                className="min-h-[44px] px-3 py-2 rounded-[8px] bg-white border border-[#D7D1C9] text-xs font-semibold text-[#2B211E] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Package className="w-4 h-4 text-[#C69B45]" />
                <span>Track Order</span>
              </button>
            </div>
          </div>

          {/* Business Contact */}
          <div className="pt-4 mt-3 border-t border-[#D7D1C9] px-3 space-y-2 text-xs text-[#706862]">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#C69B45] shrink-0" />
              <span>600001, Chennai</span>
            </div>
            <a href="tel:+919840000000" className="flex items-center gap-2 text-[#2B211E] font-medium">
              <Phone className="w-3.5 h-3.5 text-[#C69B45] shrink-0" />
              <span>+91 98400 00000</span>
            </a>
          </div>
        </div>

        {/* Footer Staff Portal Link */}
        <div className="p-4 border-t border-[#D7D1C9] bg-[#E6E3DD]/50 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdmin();
            }}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-[8px] bg-white border border-[#D7D1C9] text-xs font-medium text-[#706862] hover:text-[#2B211E] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Shield className="w-4 h-4 text-[#C69B45]" />
            <span>Staff / Admin Portal</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
