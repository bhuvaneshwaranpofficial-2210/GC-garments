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
      className="lg:hidden fixed inset-0 z-[80] bg-[#0D0D0D]/50 backdrop-blur-xs flex"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile Navigation Menu"
      onClick={onClose}
    >
      <aside
        className="w-[86vw] max-w-[360px] h-full bg-[#F7F5EF] border-r border-[#E5E0D5] rounded-r-[16px] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-5 h-16 border-b border-[#E5E0D5] flex items-center justify-between shrink-0 bg-[#F7F5EF]">
          <BrandLogo variant="compact" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Navigation Menu"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-[8px] text-[#171717] hover:bg-[#EEEAE1] cursor-pointer transition-colors"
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
                        ? 'bg-[#EEEAE1] text-[#171717] font-semibold'
                        : 'text-[#242424] hover:bg-white'
                    }`}
                  >
                    <span>Shop</span>
                    {shopExpanded ? (
                      <ChevronUp className="w-4 h-4 text-[#C8B88A]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#6E6A63]" />
                    )}
                  </button>
                  {shopExpanded && (
                    <div className="mt-1 ml-3 pl-3 border-l border-[#C8B88A]/50 space-y-1 pb-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory('ALL');
                          onClose();
                        }}
                        className="w-full min-h-[40px] px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-[0.12em] text-[#171717] hover:bg-white rounded-[6px] cursor-pointer"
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
                          className="w-full min-h-[40px] px-3 py-1.5 text-left text-sm text-[#242424] hover:bg-white rounded-[6px] cursor-pointer"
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
                    ? 'bg-[#EEEAE1] text-[#171717] font-semibold border-l-2 border-[#C8B88A]'
                    : 'text-[#242424] hover:bg-white'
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
                ? 'bg-[#EEEAE1] text-[#171717] font-semibold border-l-2 border-[#C8B88A]'
                : 'text-[#242424] hover:bg-white'
            }`}
          >
            Bulk Orders
          </button>

          {/* Customer Services Section */}
          <div className="pt-4 mt-3 border-t border-[#E5E0D5] space-y-2">
            <p className="px-3 text-[10px] uppercase tracking-[0.2em] text-[#6E6A63] font-semibold">
              Client Services
            </p>
            <button
              type="button"
              onClick={() => {
                onNavigate('ACCOUNT');
                onClose();
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-[8px] bg-white border border-[#E5E0D5] text-xs font-semibold text-[#171717] flex items-center gap-2.5 cursor-pointer"
            >
              <User className="w-4 h-4 text-[#C8B88A]" />
              <span>{loggedInCustomerName ? `Account (${loggedInCustomerName.split(' ')[0]})` : 'My Account / Sign In'}</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onNavigate('WISHLIST');
                  onClose();
                }}
                className="min-h-[44px] px-3 py-2 rounded-[8px] bg-white border border-[#E5E0D5] text-xs font-semibold text-[#171717] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Heart className="w-4 h-4 text-[#C8B88A]" />
                <span>Wishlist{typeof wishlistCount === 'number' && wishlistCount > 0 ? ` (${wishlistCount})` : ''}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('TRACKING');
                  onClose();
                }}
                className="min-h-[44px] px-3 py-2 rounded-[8px] bg-white border border-[#E5E0D5] text-xs font-semibold text-[#171717] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Package className="w-4 h-4 text-[#C8B88A]" />
                <span>Track Order</span>
              </button>
            </div>
          </div>

          {/* Business Contact */}
          <div className="pt-4 mt-3 border-t border-[#E5E0D5] px-3 space-y-2 text-xs text-[#6E6A63]">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#C8B88A] shrink-0" />
              <span>600001, Chennai</span>
            </div>
            <a href="tel:+919840000000" className="flex items-center gap-2 text-[#171717] font-medium">
              <Phone className="w-3.5 h-3.5 text-[#C8B88A] shrink-0" />
              <span>+91 98400 00000</span>
            </a>
          </div>
        </div>

        {/* Footer Staff Portal Link */}
        <div className="p-4 border-t border-[#E5E0D5] bg-[#EEEAE1]/50 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdmin();
            }}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-[8px] bg-white border border-[#E5E0D5] text-xs font-medium text-[#6E6A63] hover:text-[#171717] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Shield className="w-4 h-4 text-[#C8B88A]" />
            <span>Staff / Admin Portal</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
