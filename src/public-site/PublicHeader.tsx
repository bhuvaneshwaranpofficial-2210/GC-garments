import React, { useState } from 'react';
import {
  Search,
  ShoppingBag,
  User,
  Menu,
  X,
  Shield,
  ChevronDown,
  MapPin,
  MessageCircle,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

export type PublicPage =
  | 'HOME'
  | 'SHOP'
  | 'COLLECTIONS'
  | 'TAILORING'
  | 'TRACKING'
  | 'BULK'
  | 'ABOUT'
  | 'CONTACT'
  | 'FAQ'
  | 'ACCOUNT'
  | 'CART'
  | 'CHECKOUT'
  | 'PRODUCT'
  | 'NOT_FOUND';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [announcementText, setAnnouncementText] = useState('YOUR STYLE. YOUR FIT. YOUR COMFORT. OUR SATISFACTION.');
  const [megaCategories, setMegaCategories] = useState(MEGA_MENU_CATEGORIES);

  React.useEffect(() => {
    fetch('/api/public/homepage')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.announcements) && data.announcements[0]?.text) {
          setAnnouncementText(data.announcements[0].text);
        }
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setMegaCategories(
            data.categories.slice(0, 8).map((c: any) => ({
              name: c.name || c.title,
              sub: c.subtitle || c.sub || '',
              img: c.image || '/assets/fashion/categories/cat-kurthi.webp',
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  const topUtilityTabs: { id: PublicPage; label: string }[] = [
    { id: 'HOME', label: 'Women' },
    { id: 'TAILORING', label: 'Bespoke Tailoring' },
    { id: 'COLLECTIONS', label: 'Collections' },
    { id: 'BULK', label: 'Bridal & Bulk' },
    { id: 'ABOUT', label: 'Atelier Story' },
  ];

  const handleNav = (page: PublicPage) => {
    setMegaMenuOpen(false);
    onNavigate(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCategoryRibbon = (catName: string) => {
    setMegaMenuOpen(false);
    setMobileMenuOpen(false);
    if (onSelectCategory) {
      onSelectCategory(catName);
    } else {
      handleNav('SHOP');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSelectCategory) {
      onSelectCategory('ALL');
    } else {
      handleNav('SHOP');
    }
  };

  return (
    <header
      className="sticky top-0 z-50 bg-white border-b border-[#EAE6E1]"
      onMouseLeave={() => setMegaMenuOpen(false)}
    >
      {/* TIER 1: TOP EDITORIAL UTILITY BAR */}
      <div className="bg-[#FAF8F6] border-b border-[#EAE6E1] text-xs text-[#6E6A66]">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
          <div className="hidden md:flex items-center gap-5">
            {topUtilityTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNav(tab.id)}
                className={`uppercase tracking-[0.14em] text-[11px] font-semibold transition-colors cursor-pointer h-9 border-b-2 ${
                  activePage === tab.id
                    ? 'text-[#181615] border-[#B84323]'
                    : 'text-[#6E6A66] border-transparent hover:text-[#181615]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="md:hidden text-[10px] uppercase tracking-[0.14em] font-medium text-[#181615] truncate">
            {announcementText}
          </span>

          <div className="hidden sm:flex items-center gap-4 text-[11px]">
            <span className="hidden xl:inline text-[#6E6A66] tracking-wide">
              {announcementText}
            </span>
            <span className="hidden xl:inline text-[#EAE6E1]">|</span>
            <a
              href="/contact"
              onClick={(e) => { e.preventDefault(); handleNav('CONTACT'); }}
              className="text-[#4A4642] hover:text-[#B84323] transition-colors font-medium"
            >
              For styling assistance &amp; customizations, <span className="underline underline-offset-2">Contact Atelier</span>
            </a>
          </div>
        </div>
      </div>

      {/* TIER 2: MAIN BRAND + SEARCH PILL + CUSTOMER ACTIONS */}
      <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-4 lg:gap-8">
        <div className="flex items-center gap-4 shrink-0">
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); handleNav('HOME'); }}
            className="text-left shrink-0 flex items-center gap-2"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="horizontal" />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="compact" />
            </span>
          </a>
          <span className="hidden lg:inline-flex items-center px-2 py-0.5 text-[11px] font-medium text-[#6E6A66] border-l border-[#EAE6E1] pl-3">
            INR (₹)
          </span>
        </div>

        {/* CENTERED SEARCH PILL (Aza-inspired + WebMCP form annotation) */}
        <form
          onSubmit={handleSearchSubmit}
          {...({
            toolname: 'search_garments',
            tooldescription: 'Search Giriraj City Garments sarees, kurthis, gagra sets, anarkalis, and custom tailoring',
          } as any)}
          className="hidden md:flex flex-1 max-w-xl"
        >
          <div className="relative w-full flex items-center">
            <Search className="w-4 h-4 text-[#6E6A66] absolute left-4 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search for sarees, kurthis, gagra sets, custom tailoring..."
              className="w-full pl-11 pr-24 py-2.5 text-[13px] bg-[#FAF8F6] hover:bg-white focus:bg-white border border-[#EAE6E1] focus:border-[#B84323] rounded-full text-[#181615] placeholder:text-[#8E8984] focus:outline-none transition-colors"
            />
            <button
              type="submit"
              className="absolute right-1.5 px-4 py-1.5 rounded-full bg-white border border-[#EAE6E1] hover:border-[#B84323] text-[11px] font-semibold text-[#181615] hover:text-[#B84323] transition-colors cursor-pointer"
            >
              Explore
            </button>
          </div>
        </form>

        {/* RIGHT UTILITY ACTIONS */}
        <div className="flex items-center gap-1 sm:gap-3 shrink-0">
          <a
            href="/track-order"
            onClick={(e) => { e.preventDefault(); handleNav('TRACKING'); }}
            className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium text-[#4A4642] hover:text-[#B84323] transition-colors"
          >
            <MapPin className="w-4 h-4 stroke-[1.75]" />
            <span>Track Order</span>
          </a>

          <a
            href="/account"
            onClick={(e) => { e.preventDefault(); handleNav('ACCOUNT'); }}
            className="inline-flex items-center gap-1.5 px-2 py-1.5 text-[12px] font-medium text-[#181615] hover:text-[#B84323] transition-colors"
            aria-label="Account"
          >
            <User className="w-5 h-5 stroke-[1.6]" />
            <span className="hidden xl:inline">
              {loggedInCustomerName ? loggedInCustomerName.split(' ')[0] : 'Account'}
            </span>
          </a>

          <a
            href="/cart"
            onClick={(e) => { e.preventDefault(); handleNav('CART'); }}
            className="relative p-2 text-[#181615] hover:text-[#B84323] transition-colors"
            aria-label="Shopping Bag"
          >
            <ShoppingBag className="w-5 h-5 stroke-[1.6]" />
            {cartCount > 0 && (
              <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#B84323] text-white text-[10px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </a>

          <a
            href="/contact"
            onClick={(e) => { e.preventDefault(); handleNav('CONTACT'); }}
            className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#15803D]/10 text-[#15803D] hover:bg-[#15803D] hover:text-white transition-colors"
            aria-label="WhatsApp & Atelier Assistance"
            title="Atelier Styling Assistance"
          >
            <MessageCircle className="w-4 h-4" />
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2 text-[#181615] hover:text-[#B84323] cursor-pointer"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* TIER 3: CENTERED SERVICES RIBBON */}
      <nav
        aria-label="Services Navigation"
        className="hidden lg:block border-t border-[#EAE6E1] bg-white"
      >
        <div className="max-w-[1480px] mx-auto px-6 flex items-center justify-center gap-6 xl:gap-8 h-11 text-[14px] tracking-[0.02em]">
          <button
            type="button"
            onMouseEnter={() => setMegaMenuOpen(true)}
            onClick={() => handleCategoryRibbon('ALL')}
            className="text-[#B84323] font-semibold hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap"
          >
            Women Fashion
          </button>
          <button
            type="button"
            onClick={() => handleNav('TAILORING')}
            className="text-[#3A3734] hover:text-[#B84323] font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            For Your Fit
          </button>
          <button
            type="button"
            onClick={() => handleNav('TAILORING')}
            className="text-[#3A3734] hover:text-[#B84323] font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Custom Tailoring
          </button>
          <button
            type="button"
            onClick={() => handleNav('TAILORING')}
            className="text-[#3A3734] hover:text-[#B84323] font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Saree to Anarkali
          </button>
          <button
            type="button"
            onClick={() => handleCategoryRibbon('Gagra Top')}
            className="text-[#3A3734] hover:text-[#B84323] font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            For Brides
          </button>
          <button
            type="button"
            onClick={() => handleNav('BULK')}
            className="text-[#3A3734] hover:text-[#B84323] font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Bulk Orders
          </button>
          <button
            type="button"
            onMouseEnter={() => setMegaMenuOpen(true)}
            onClick={() => handleNav('COLLECTIONS')}
            className="inline-flex items-center gap-1 text-[#181615] hover:text-[#B84323] font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Collections</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleNav('FAQ')}
            className="text-[#3A3734] hover:text-[#B84323] font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Tailoring Guide
          </button>
        </div>
      </nav>

      {/* MEGA MENU */}
      {megaMenuOpen && (
        <div className="hidden lg:block absolute left-0 right-0 bg-white border-t border-b border-[#EAE6E1] shadow-xl py-8 px-8 z-50">
          <div className="max-w-[1480px] mx-auto grid grid-cols-12 gap-8">
            <div className="col-span-3 space-y-3 border-r border-[#EAE6E1] pr-6">
              <span className="text-[11px] uppercase tracking-[0.2em] text-[#B84323] font-semibold">
                Curated Edits
              </span>
              <h3 className="font-luxury-serif text-3xl text-[#181615]">
                Atelier Collections
              </h3>
              <p className="text-xs text-[#6E6A66] leading-relaxed">
                Explore eight signature Indian women&apos;s silhouettes—ready to ship or tailored to your exact fit.
              </p>
              <div className="pt-2 space-y-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => handleCategoryRibbon('ALL')}
                  className="block text-[#B84323] hover:underline cursor-pointer"
                >
                  Shop All Ready-to-Wear &rarr;
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('TAILORING')}
                  className="block text-[#181615] hover:text-[#B84323] cursor-pointer"
                >
                  Book Guided Tailoring &rarr;
                </button>
              </div>
            </div>
            <div className="col-span-9 grid grid-cols-4 gap-4">
              {megaCategories.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => handleCategoryRibbon(cat.name)}
                  className="group flex items-center gap-3 p-2 rounded-lg hover:bg-[#FAF8F6] text-left cursor-pointer transition-colors"
                >
                  <img
                    src={cat.img}
                    alt={cat.name}
                    className="w-12 h-12 rounded-full object-cover object-top border border-[#EAE6E1] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#181615] group-hover:text-[#B84323] truncate">
                      {cat.name}
                    </p>
                    <p className="text-[11px] text-[#6E6A66] truncate">{cat.sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE DRAWER */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-[#EAE6E1] px-5 py-4 space-y-1 max-h-[80vh] overflow-y-auto">
          <form onSubmit={handleSearchSubmit} className="pb-3">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#6E6A66] absolute left-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sarees, kurthis, tailoring..."
                className="w-full pl-10 pr-4 py-2 text-xs bg-[#FAF8F6] border border-[#EAE6E1] rounded-full focus:outline-none"
              />
            </div>
          </form>
          {topUtilityTabs.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleNav(link.id)}
              className={`block w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg ${
                activePage === link.id
                  ? 'bg-[#FAF8F6] text-[#B84323]'
                  : 'text-[#181615] hover:bg-[#FAF8F6]'
              }`}
            >
              {link.label}
            </button>
          ))}
          <div className="pt-2 border-t border-[#EAE6E1] mt-2">
            <p className="px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-[#6E6A66] font-semibold">
              Shop By Category
            </p>
            <div className="grid grid-cols-2 gap-1 pt-1">
              {megaCategories.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => handleCategoryRibbon(cat.name)}
                  className="text-left px-3 py-2 text-xs text-[#3A3734] hover:text-[#B84323] hover:bg-[#FAF8F6] rounded"
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenAdmin();
            }}
            className="w-full text-left px-3 py-2.5 text-xs font-medium text-[#6E6A66] border border-[#EAE6E1] rounded-lg flex items-center gap-2 mt-3"
          >
            <Shield className="w-4 h-4" />
            <span>Staff / Admin Portal</span>
          </button>
        </div>
      )}
    </header>
  );
};
