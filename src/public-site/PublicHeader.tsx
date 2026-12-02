import React, { useState } from 'react';
import {
  Search,
  ShoppingBag,
  User,
  Menu,
  X,
  Shield,
  ChevronDown,
  Phone,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

export type PublicPage =
  | 'HOME'
  | 'SHOP'
  | 'DESIGN_STUDIO'
  | 'TAILORING'
  | 'TRACKING'
  | 'BULK'
  | 'ABOUT'
  | 'CONTACT'
  | 'ACCOUNT'
  | 'CART'
  | 'CHECKOUT'
  | 'PRODUCT';

interface PublicHeaderProps {
  activePage: PublicPage;
  onNavigate: (page: PublicPage) => void;
  onSelectCategory?: (category: string) => void;
  cartCount: number;
  loggedInCustomerName?: string;
  onOpenAdmin: () => void;
}

const MEGA_MENU_CATEGORIES = [
  { name: 'Gagra Top', sub: 'Festive & Bridal Flair', img: '/assets/fashion/categories/cat-gagra-top.webp' },
  { name: 'Skirt Top', sub: 'Graceful Flared Sets', img: '/assets/fashion/categories/cat-skirt-top.webp' },
  { name: 'Jean Top', sub: 'Modern Chic Fusion', img: '/assets/fashion/categories/cat-jean-top.webp' },
  { name: 'Kurthi', sub: 'Everyday Elegance', img: '/assets/fashion/categories/cat-kurthi.webp' },
  { name: 'Short Top', sub: 'Contemporary Fit', img: '/assets/fashion/categories/cat-short-top.webp' },
  { name: 'Long Top', sub: 'Flowing Silhouettes', img: '/assets/fashion/categories/cat-long-top.webp' },
  { name: 'Anarkali / Frock', sub: 'Royal Floor-Length', img: '/assets/fashion/categories/cat-anarkali.webp' },
  { name: 'Saree', sub: 'Classic Silk & Drape', img: '/assets/fashion/categories/cat-saree.webp' },
];

export const PublicHeader: React.FC<PublicHeaderProps> = ({
  activePage,
  onNavigate,
  onSelectCategory,
  cartCount,
  loggedInCustomerName,
  onOpenAdmin,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);

  const navLinks: { id: PublicPage; label: string; hasMega?: boolean }[] = [
    { id: 'HOME', label: 'Home' },
    { id: 'SHOP', label: 'New Arrivals', hasMega: true },
    { id: 'DESIGN_STUDIO', label: 'Design Studio' },
    { id: 'TAILORING', label: 'Custom Tailoring' },
    { id: 'TRACKING', label: 'Track Order' },
    { id: 'BULK', label: 'Bulk Enquiries' },
    { id: 'ABOUT', label: 'About Us' },
    { id: 'CONTACT', label: 'Contact' },
  ];

  const handleNav = (page: PublicPage) => {
    setMegaMenuOpen(false);
    onNavigate(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header
      className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#DED5CA]"
      onMouseLeave={() => setMegaMenuOpen(false)}
    >
      {/* Top Utility Bar */}
      <div className="bg-[#3E111E] text-[#F8F5EF] text-[11px] py-1.5 px-4 md:px-8 border-b border-[#B99A67]/30 flex flex-wrap items-center justify-between gap-2">
        <span className="tracking-[0.14em] uppercase font-medium">
          Giriraj City Garments — Contemporary Indian Women&apos;s Fashion &amp; Bespoke Atelier
        </span>
        <button
          type="button"
          onClick={() => handleNav('CONTACT')}
          className="hidden sm:inline-flex items-center gap-1.5 text-[#B99A67] hover:text-white transition-colors cursor-pointer"
        >
          <Phone className="w-3 h-3" />
          <span>Need a customised fit? Speak with Giriraj</span>
        </button>
      </div>

      <div className="max-w-[1360px] mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => handleNav('HOME')}
          className="text-left cursor-pointer shrink-0"
        >
          <span className="hidden sm:inline-flex">
            <BrandLogo variant="horizontal" />
          </span>
          <span className="inline-flex sm:hidden">
            <BrandLogo variant="compact" />
          </span>
        </button>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-6">
          {navLinks.map((link) => (
            <button
              key={link.id}
              type="button"
              onMouseEnter={() => setMegaMenuOpen(Boolean(link.hasMega))}
              onClick={() => handleNav(link.id)}
              className={`text-[12px] uppercase tracking-[0.12em] transition-colors cursor-pointer py-1 inline-flex items-center gap-1 ${
                activePage === link.id
                  ? 'text-[#571B2A] font-semibold border-b border-[#B99A67]'
                  : 'text-[#625C57] hover:text-[#571B2A] font-medium'
              }`}
            >
              <span>{link.label}</span>
              {link.hasMega && <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => handleNav('SHOP')}
            className="p-2 text-[#625C57] hover:text-[#571B2A] transition-colors cursor-pointer"
            aria-label="Search collections"
          >
            <Search className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => handleNav('ACCOUNT')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-medium text-[#292625] hover:text-[#571B2A] transition-colors cursor-pointer"
          >
            <User className="w-4 h-4 text-[#571B2A]" />
            <span className="hidden sm:inline">
              {loggedInCustomerName ? loggedInCustomerName.split(' ')[0] : 'Account'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('CART')}
            className="relative p-2 text-[#292625] hover:text-[#571B2A] transition-colors cursor-pointer"
            aria-label="Shopping Bag"
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#571B2A] text-[#FFFFFF] text-[10px] font-medium flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 border border-[#DED5CA] text-xs font-medium text-[#625C57] hover:text-[#571B2A] hover:border-[#571B2A] transition-colors cursor-pointer"
            title="Open Internal Staff & Admin ERP"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Staff Portal</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2 text-[#292625] hover:text-[#571B2A] cursor-pointer"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Desktop Mega-Menu (UI V2 12-Column Editorial Layout) */}
      {megaMenuOpen && (
        <div className="hidden lg:block absolute left-0 right-0 bg-white border-t border-b border-[#DED5CA] shadow-xl py-8 px-8 z-50">
          <div className="max-w-[1360px] mx-auto grid grid-cols-12 gap-8">
            <div className="col-span-3 space-y-3 border-r border-[#DED5CA] pr-6">
              <span className="text-[11px] uppercase tracking-[0.2em] text-[#571B2A] font-semibold">
                Curated Edits
              </span>
              <h3 className="font-luxury-serif text-2xl text-[#292625]">
                Atelier Collections
              </h3>
              <p className="text-xs text-[#625C57] leading-relaxed">
                Explore eight signature Indian women&apos;s silhouettes—ready to ship or tailored to your exact fit.
              </p>
              <div className="pt-2 space-y-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => (onSelectCategory ? onSelectCategory('ALL') : handleNav('SHOP'))}
                  className="block text-[#571B2A] hover:underline cursor-pointer"
                >
                  Shop All Ready-to-Wear &rarr;
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('DESIGN_STUDIO')}
                  className="block text-[#292625] hover:text-[#571B2A] cursor-pointer"
                >
                  Enter Custom Design Studio &rarr;
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('TAILORING')}
                  className="block text-[#292625] hover:text-[#571B2A] cursor-pointer"
                >
                  Book Guided Tailoring &rarr;
                </button>
              </div>
            </div>
            <div className="col-span-9 grid grid-cols-4 gap-4">
              {MEGA_MENU_CATEGORIES.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => {
                    if (onSelectCategory) {
                      setMegaMenuOpen(false);
                      onSelectCategory(cat.name);
                      setMobileMenuOpen(false);
                    } else {
                      handleNav('SHOP');
                    }
                  }}
                  className="group flex items-center gap-3 p-2 rounded-sm hover:bg-[#F8F5EF] text-left cursor-pointer transition-colors"
                >
                  <img
                    src={cat.img}
                    alt={cat.name}
                    className="w-12 aspect-[3/4] object-cover object-top rounded-sm border border-[#DED5CA] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#292625] group-hover:text-[#571B2A] truncate">
                      {cat.name}
                    </p>
                    <p className="text-[11px] text-[#625C57] truncate">{cat.sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#FFFFFF] border-t border-[#DED5CA] px-5 py-4 space-y-1">
          {navLinks.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleNav(link.id)}
              className={`block w-full text-left px-3 py-2.5 text-[15px] font-medium ${
                activePage === link.id
                  ? 'bg-[#F8F5EF] text-[#571B2A] border-l-2 border-[#571B2A]'
                  : 'text-[#292625] hover:bg-[#F8F5EF]'
              }`}
            >
              {link.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenAdmin();
            }}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#625C57] border border-[#DED5CA] flex items-center gap-2 mt-3"
          >
            <Shield className="w-4 h-4" />
            <span>Staff / Admin Portal</span>
          </button>
        </div>
      )}
    </header>
  );
};
