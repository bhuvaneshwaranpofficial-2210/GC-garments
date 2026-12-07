import React, { useState } from 'react';
import {
  Search,
  ShoppingBag,
  Menu,
  X,
  Shield,
  ChevronDown,
  MapPin,
  Phone,
  Heart,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

export type PublicPage =
  | 'HOME'
  | 'SHOP'
  | 'COLLECTIONS'
  | 'TAILORING'
  | 'DESIGN_STUDIO'
  | 'TRACKING'
  | 'BULK'
  | 'ABOUT'
  | 'CONTACT'
  | 'FAQ'
  | 'ACCOUNT'
  | 'CART'
  | 'CHECKOUT'
  | 'PRODUCT'
  | 'WISHLIST'
  | 'SEARCH'
  | 'POLICY'
  | 'NOT_FOUND';

interface PublicHeaderProps {
  activePage: PublicPage;
  onNavigate: (page: PublicPage) => void;
  onSelectCategory?: (category: string) => void;
  onSearch?: (query: string) => void;
  onOpenProduct?: (productId: string) => void;
  onOpenCollection?: (slug: string) => void;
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
  onSearch,
  onOpenProduct,
  onOpenCollection,
  cartCount,
  loggedInCustomerName,
  onOpenAdmin,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<{
    products: Array<{ id: string; name: string; category: string; price: number; imageUrl?: string }>;
    categories: string[];
    collections: Array<{ id: string; slug: string; name: string }>;
    tailoring: boolean;
  }>({ products: [], categories: [], collections: [], tailoring: false });
  const [announcementText, setAnnouncementText] = useState('Elegance in Every Stitch');
  const [megaCategories, setMegaCategories] = useState(MEGA_MENU_CATEGORIES);

  React.useEffect(() => {
    fetch('/api/public/homepage')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.announcements) && data.announcements[0]?.text) {
          const txt = String(data.announcements[0].text).trim();
          if (txt && txt !== 'YOUR STYLE. YOUR FIT. YOUR COMFORT. OUR SATISFACTION.') {
            setAnnouncementText(txt);
          }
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

  const primaryNavLinks: { id: PublicPage; label: string; hasDropdown?: boolean }[] = [
    { id: 'HOME', label: 'Home' },
    { id: 'SHOP', label: 'Shop', hasDropdown: true },
    { id: 'TAILORING', label: 'Custom Tailoring' },
    { id: 'DESIGN_STUDIO', label: 'Design Studio' },
    { id: 'ABOUT', label: 'About Us' },
    { id: 'CONTACT', label: 'Contact' },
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

  React.useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSuggestions({ products: [], categories: [], collections: [], tailoring: false });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSuggestLoading(true);
      fetch(`/api/public/search/suggest?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.suggestions) {
            setSuggestions({
              products: Array.isArray(data.suggestions.products) ? data.suggestions.products : [],
              categories: Array.isArray(data.suggestions.categories) ? data.suggestions.categories : [],
              collections: Array.isArray(data.suggestions.collections) ? data.suggestions.collections : [],
              tailoring: Boolean(data.suggestions.tailoring),
            });
          }
        })
        .catch(() => {})
        .finally(() => setSuggestLoading(false));
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchFocused(false);
    setMobileMenuOpen(false);
    const trimmed = searchQuery.trim();
    if (trimmed && onSearch) {
      onSearch(trimmed);
      return;
    }
    if (onSelectCategory) {
      onSelectCategory('ALL');
    } else {
      handleNav('SHOP');
    }
  };

  return (
    <header
      className="sticky top-0 z-50 glass-luxury border-b border-[#E5E0D5]"
      onMouseLeave={() => setMegaMenuOpen(false)}
    >
      {/* TIER 1: DEEP BLACK UTILITY BAR */}
      <div className="bg-[#0D0D0D] text-[#F7F5EF] border-b border-[#242424]">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 h-12 sm:h-[52px] flex items-center justify-between gap-4 text-sm sm:text-[15px]">
          <div className="hidden md:flex items-center gap-4 text-[#F7F5EF]/90">
            <span className="inline-flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#C8B88A]" />
              <span>600001, Chennai</span>
            </span>
            <span className="text-[#444444]">|</span>
            <a href="tel:+919840000000" className="inline-flex items-center gap-2 hover:text-[#C8B88A] transition-colors">
              <Phone className="w-4 h-4 text-[#C8B88A]" />
              <span>+91 98400 00000</span>
            </a>
          </div>

          <span className="italic text-[#C8B88A] text-sm sm:text-base tracking-wide truncate mx-auto md:mx-0">
            {announcementText}
          </span>

          <div className="hidden sm:flex items-center gap-4 text-sm sm:text-[15px] text-[#F7F5EF]/90 shrink-0">
            <a
              href="/account"
              onClick={(e) => { e.preventDefault(); handleNav('ACCOUNT'); }}
              className="hover:text-[#C8B88A] transition-colors"
            >
              {loggedInCustomerName ? loggedInCustomerName.split(' ')[0] : 'My Account'}
            </a>
            <span className="text-[#444444]">|</span>
            <a
              href="/track-order"
              onClick={(e) => { e.preventDefault(); handleNav('TRACKING'); }}
              className="hover:text-[#C8B88A] transition-colors"
            >
              Track Order
            </a>
            <span className="text-[#444444]">|</span>
            <a
              href="/wishlist"
              onClick={(e) => { e.preventDefault(); handleNav('WISHLIST'); }}
              className="hidden xl:inline-flex items-center gap-1 hover:text-[#C8B88A] transition-colors"
              aria-label="Wishlist"
            >
              <Heart className="w-4 h-4 text-[#C8B88A]" />
            </a>
            <a
              href="/cart"
              onClick={(e) => { e.preventDefault(); handleNav('CART'); }}
              className="inline-flex items-center gap-2 hover:text-[#C8B88A] transition-colors font-medium"
              aria-label="Shopping Bag"
            >
              <ShoppingBag className="w-4 h-4 text-[#C8B88A]" />
              <span>({cartCount})</span>
            </a>
          </div>
        </div>
      </div>

      {/* TIER 2: MAIN LUXURY NAVIGATION HEADER */}
      <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 h-[84px] sm:h-[88px] flex items-center justify-between gap-4 lg:gap-6">
        <a
          href="/"
          onClick={(e) => { e.preventDefault(); handleNav('HOME'); }}
          className="text-left shrink-0 flex items-center"
        >
          <span className="hidden sm:inline-flex">
            <BrandLogo variant="horizontal" />
          </span>
          <span className="inline-flex sm:hidden">
            <BrandLogo variant="compact" />
          </span>
        </a>

        {/* CENTER SINGLE-ROW NAVIGATION */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-6 xl:gap-8">
          {primaryNavLinks.map((tab) => {
            const isActive =
              activePage === tab.id ||
              (tab.id === 'SHOP' && (activePage === 'PRODUCT' || activePage === 'COLLECTIONS'));
            return (
              <button
                key={tab.id}
                type="button"
                onMouseEnter={() => {
                  if (tab.hasDropdown) setMegaMenuOpen(true);
                  else setMegaMenuOpen(false);
                }}
                onClick={() => (tab.hasDropdown ? handleCategoryRibbon('ALL') : handleNav(tab.id))}
                className={`relative py-2 inline-flex items-center gap-1 text-[16px] tracking-[0.02em] transition-colors cursor-pointer whitespace-nowrap border-b-2 ${
                  isActive
                    ? 'text-[#171717] border-[#C8B88A] font-semibold'
                    : 'text-[#242424] border-transparent hover:text-[#171717] hover:border-[#C8B88A]/60 font-medium'
                }`}
              >
                <span>{tab.label}</span>
                {tab.hasDropdown && <ChevronDown className="w-4 h-4 text-[#777777]" />}
              </button>
            );
          })}
        </nav>

        {/* RIGHT SEARCH PILL + MOBILE ACTIONS */}
        <div className="flex items-center gap-2 shrink-0 flex-1 md:flex-initial justify-end">
          <form
            onSubmit={handleSearchSubmit}
            {...({
              toolname: 'search_garments',
              tooldescription: 'Search Giriraj City Garments sarees, kurthis, gagra sets, anarkalis, and custom tailoring',
            } as any)}
            className="hidden md:flex w-64 lg:w-72 relative"
          >
            <div className="relative w-full flex items-center">
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search for styles..."
                className="w-full pl-5 pr-11 py-2.5 text-[15px] bg-white border border-[#E8E4DC] focus:border-[#C8B88A] rounded-[6px] text-[#242424] placeholder:text-[#777777] focus:outline-none transition-colors shadow-2xs"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-3.5 text-[#242424] hover:text-[#171717] cursor-pointer"
              >
                <Search className="w-4 h-4 stroke-[1.75]" />
              </button>
            </div>
            {searchFocused && searchQuery.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-[#E8E4DC] rounded-[8px] shadow-xl z-50 overflow-hidden">
                {suggestLoading ? (
                  <div className="px-4 py-3 text-xs text-[#777777]">Searching garments &amp; collections...</div>
                ) : (
                  <div className="divide-y divide-[#E8E4DC]">
                    {suggestions.categories.length > 0 && (
                      <div className="p-3">
                        <p className="text-[10px] uppercase tracking-[0.16em] text-[#777777] font-semibold mb-2">Categories</p>
                        <div className="flex flex-wrap gap-1.5">
                          {suggestions.categories.map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onMouseDown={() => {
                                setSearchFocused(false);
                                handleCategoryRibbon(cat);
                              }}
                              className="px-3 py-1 rounded-[6px] bg-[#EEEAE1] hover:bg-[#171717] hover:text-white text-xs font-medium text-[#242424] cursor-pointer transition-colors"
                            >
                              {cat}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {suggestions.collections.length > 0 && (
                      <div className="p-3">
                        <p className="text-[10px] uppercase tracking-[0.16em] text-[#777777] font-semibold mb-2">Collections</p>
                        <div className="flex flex-wrap gap-1.5">
                          {suggestions.collections.map((col) => (
                            <button
                              key={col.id}
                              type="button"
                              onMouseDown={() => {
                                setSearchFocused(false);
                                if (onOpenCollection) onOpenCollection(col.slug);
                                else handleNav('COLLECTIONS');
                              }}
                              className="px-3 py-1 rounded-[6px] bg-[#F7F5EF] hover:bg-[#171717] hover:text-white text-xs font-medium text-[#171717] cursor-pointer transition-colors"
                            >
                              {col.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {suggestions.products.length > 0 && (
                      <div className="p-2">
                        <p className="px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-[#777777] font-semibold">Matching Styles</p>
                        {suggestions.products.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={() => {
                              setSearchFocused(false);
                              if (onOpenProduct) onOpenProduct(p.id);
                              else if (onSearch) onSearch(p.name);
                            }}
                            className="w-full flex items-center gap-3 px-2 py-2 rounded-[6px] hover:bg-[#F7F5EF] text-left cursor-pointer"
                          >
                            {p.imageUrl ? (
                              <img src={p.imageUrl} alt={p.name} className="w-10 h-12 object-cover rounded-lg border border-[#E8E4DC]" />
                            ) : (
                              <div className="w-10 h-12 rounded-lg bg-[#EEEAE1] border border-[#E8E4DC]" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#171717] truncate">{p.name}</p>
                              <p className="text-[11px] text-[#777777]">{p.category}</p>
                            </div>
                            {p.price > 0 && <span className="text-xs font-semibold text-[#171717]">₹{p.price.toLocaleString('en-IN')}</span>}
                          </button>
                        ))}
                      </div>
                    )}
                    {suggestions.tailoring && (
                      <div className="px-4 py-2.5 bg-[#F7F5EF] flex items-center justify-between">
                        <span className="text-xs text-[#242424]">Custom stitching?</span>
                        <button
                          type="button"
                          onMouseDown={() => {
                            setSearchFocused(false);
                            handleNav('TAILORING');
                          }}
                          className="text-xs font-semibold text-[#171717] hover:underline cursor-pointer"
                        >
                          Book Tailoring &rarr;
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onMouseDown={() => {
                        setSearchFocused(false);
                        if (onSearch) onSearch(searchQuery.trim());
                      }}
                      className="w-full px-4 py-2.5 text-left text-xs font-semibold text-[#171717] hover:bg-[#F7F5EF] cursor-pointer"
                    >
                      View all results for &ldquo;{searchQuery.trim()}&rdquo; &rarr;
                    </button>
                  </div>
                )}
              </div>
            )}
          </form>

          <a
            href="/cart"
            onClick={(e) => { e.preventDefault(); handleNav('CART'); }}
            className="sm:hidden relative p-2 text-[#171717]"
            aria-label="Shopping Bag"
          >
            <ShoppingBag className="w-5 h-5 stroke-[1.6]" />
            {cartCount > 0 && (
              <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#171717] text-white text-[10px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2 text-[#171717] cursor-pointer"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* MEGA MENU */}
      {megaMenuOpen && (
        <div className="hidden lg:block absolute left-0 right-0 bg-white border-t border-b border-[#E8E4DC] shadow-xl py-8 px-8 z-50">
          <div className="max-w-[1480px] mx-auto grid grid-cols-12 gap-8">
            <div className="col-span-3 space-y-3 border-r border-[#E8E4DC] pr-6">
              <span className="text-[11px] uppercase tracking-[0.2em] text-[#C8B88A] font-semibold">
                Curated Edits
              </span>
              <h3 className="font-luxury-serif text-3xl text-[#171717]">
                Atelier Collections
              </h3>
              <p className="text-xs text-[#777777] leading-relaxed">
                Explore eight signature Indian women&apos;s silhouettes—ready to ship or tailored to your exact fit.
              </p>
              <div className="pt-2 space-y-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => handleCategoryRibbon('ALL')}
                  className="block text-[#171717] hover:underline cursor-pointer"
                >
                  Shop All Collections &rarr;
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('BULK')}
                  className="block text-[#777777] hover:text-[#171717] cursor-pointer"
                >
                  Bridal &amp; Bulk Enquiries &rarr;
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('TAILORING')}
                  className="block text-[#777777] hover:text-[#171717] cursor-pointer"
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
                  className="group flex items-center gap-3 p-2.5 rounded-lg hover:bg-[#F7F5EF] text-left cursor-pointer transition-colors"
                >
                  <img
                    src={cat.img}
                    alt={cat.name}
                    className="w-12 h-14 rounded-md object-cover object-top border border-[#E8E4DC] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#171717] group-hover:underline truncate">
                      {cat.name}
                    </p>
                    <p className="text-[11px] text-[#777777] truncate">{cat.sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE DRAWER */}
      {mobileMenuOpen && (
        <div className="lg:hidden glass-luxury border-t border-[#E5E0D5] px-5 py-4 space-y-1.5 max-h-[80vh] overflow-y-auto">
          <form onSubmit={handleSearchSubmit} className="pb-3">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#777777] absolute left-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for styles..."
                className="w-full min-h-[44px] !pl-10 pr-4 py-2 text-xs bg-white border border-[#E5E0D5] rounded-[8px] focus:outline-none focus:border-[#C8B88A]"
              />
            </div>
          </form>
          {primaryNavLinks.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleNav(link.id)}
              className={`block w-full min-h-[44px] text-left px-3.5 py-2.5 font-luxury-serif text-[17px] rounded-[8px] transition-colors ${
                activePage === link.id
                  ? 'bg-[#EEEAE1] text-[#171717] font-semibold border-l-2 border-[#C8B88A]'
                  : 'text-[#242424] hover:bg-white'
              }`}
            >
              {link.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleNav('BULK')}
            className={`block w-full min-h-[44px] text-left px-3.5 py-2.5 font-luxury-serif text-[17px] rounded-[8px] transition-colors ${
              activePage === 'BULK'
                ? 'bg-[#EEEAE1] text-[#171717] font-semibold border-l-2 border-[#C8B88A]'
                : 'text-[#242424] hover:bg-white'
            }`}
          >
            Bulk Orders
          </button>
          <div className="pt-2.5 border-t border-[#E5E0D5] mt-2">
            <p className="px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-[#777777] font-semibold">
              Shop By Category
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1.5">
              {megaCategories.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => handleCategoryRibbon(cat.name)}
                  className="text-left min-h-[40px] px-3 py-2 text-xs text-[#242424] bg-white/70 hover:bg-white border border-[#E5E0D5]/70 rounded-[8px] transition-colors"
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#E5E0D5] mt-2">
            <button
              type="button"
              onClick={() => handleNav('ACCOUNT')}
              className="min-h-[44px] px-3 py-2 text-xs font-semibold text-[#171717] bg-white border border-[#E5E0D5] rounded-[8px] hover:border-[#171717] transition-colors"
            >
              My Account
            </button>
            <button
              type="button"
              onClick={() => handleNav('TRACKING')}
              className="min-h-[44px] px-3 py-2 text-xs font-semibold text-[#171717] bg-white border border-[#E5E0D5] rounded-[8px] hover:border-[#171717] transition-colors"
            >
              Track Order
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenAdmin();
            }}
            className="w-full min-h-[44px] text-left px-3.5 py-2.5 text-xs font-medium text-[#777777] bg-white border border-[#E5E0D5] rounded-[8px] flex items-center gap-2 mt-2 hover:border-[#171717] transition-colors"
          >
            <Shield className="w-4 h-4 text-[#C8B88A]" />
            <span>Staff / Admin Portal</span>
          </button>
        </div>
      )}
    </header>
  );
};
