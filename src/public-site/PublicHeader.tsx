import React, { useEffect, useRef, useState } from 'react';
import { Search, ShoppingBag, Menu, ChevronDown, Heart, User } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { AnnouncementBar } from './header/AnnouncementBar';
import { ShopMegaMenu } from './header/ShopMegaMenu';
import { HeaderSearchOverlay } from './header/HeaderSearchOverlay';
import { MobileNavigationDrawer } from './header/MobileNavigationDrawer';
import {
  MEGA_MENU_CATEGORIES,
  MegaCategoryItem,
  PrimaryNavLink,
  PublicPage,
  SearchSuggestionsData,
} from './header/types';

export type { PublicPage };

interface PublicHeaderProps {
  activePage: PublicPage;
  onNavigate: (page: PublicPage) => void;
  onSelectCategory?: (category: string) => void;
  onSearch?: (query: string) => void;
  onOpenProduct?: (productId: string) => void;
  onOpenCollection?: (slug: string) => void;
  cartCount: number;
  wishlistCount?: number;
  loggedInCustomerName?: string;
  onOpenAdmin: () => void;
}

const PRIMARY_NAV_LINKS: PrimaryNavLink[] = [
  { id: 'HOME', label: 'Home' },
  { id: 'SHOP', label: 'Shop', hasDropdown: true },
  { id: 'TAILORING', label: 'Custom Tailoring' },
  { id: 'DESIGN_STUDIO', label: 'Design Studio' },
  { id: 'ABOUT', label: 'About Us' },
  { id: 'CONTACT', label: 'Contact' },
];

export const PublicHeader: React.FC<PublicHeaderProps> = ({
  activePage,
  onNavigate,
  onSelectCategory,
  onSearch,
  onOpenProduct,
  onOpenCollection,
  cartCount,
  wishlistCount,
  loggedInCustomerName,
  onOpenAdmin,
}) => {
  const headerRef = useRef<HTMLElement>(null);
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [searchOverlayOpen, setSearchOverlayOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestionsData>({
    products: [],
    categories: [],
    collections: [],
    tailoring: false,
  });
  const [announcementText, setAnnouncementText] = useState('Elegance in Every Stitch');
  const [megaCategories, setMegaCategories] = useState<MegaCategoryItem[]>(MEGA_MENU_CATEGORIES);

  // Sticky scroll controller with hysteresis to prevent jitter
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setIsScrolled((prev) => {
        if (!prev && y > 48) return true;
        if (prev && y < 16) return false;
        return prev;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Load dynamic homepage announcement & category metadata
  useEffect(() => {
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

  // Escape & outside-click dismissal for Desktop Mega Menu
  useEffect(() => {
    if (!megaMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMegaMenuOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMegaMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [megaMenuOpen]);

  // Live debounced search suggestions via existing /api/public/search/suggest
  useEffect(() => {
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

  const cancelHoverClose = () => {
    if (hoverCloseTimer.current) {
      clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
  };

  const scheduleHoverClose = () => {
    cancelHoverClose();
    hoverCloseTimer.current = setTimeout(() => setMegaMenuOpen(false), 140);
  };

  const handleNav = (page: PublicPage) => {
    setMegaMenuOpen(false);
    setSearchOverlayOpen(false);
    setMobileMenuOpen(false);
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCategorySelect = (catName: string) => {
    setMegaMenuOpen(false);
    setSearchOverlayOpen(false);
    setMobileMenuOpen(false);
    if (onSelectCategory) {
      onSelectCategory(catName);
    } else {
      onNavigate('SHOP');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOverlayOpen(false);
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
    <>
      <header
        ref={headerRef}
        onMouseLeave={scheduleHoverClose}
        onMouseEnter={cancelHoverClose}
        className={`sticky top-0 z-50 border-b border-[#E5E0D5] transition-shadow duration-300 ${
          isScrolled ? 'bg-[#F7F5EF]/95 backdrop-blur-md shadow-sm' : 'bg-[#F7F5EF]'
        }`}
      >
        {/* LEVEL 1: SLIM EDITORIAL ANNOUNCEMENT RIBBON */}
        <AnnouncementBar
          announcementText={announcementText}
          isScrolled={isScrolled}
          onNavigate={handleNav}
        />

        {/* LEVEL 2: CENTRED BRAND IDENTITY */}
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          {/* Desktop Brand Row */}
          <div
            className={`hidden lg:grid grid-cols-[1fr_auto_1fr] items-center transition-all duration-300 ${
              isScrolled ? 'h-[62px]' : 'h-[82px]'
            }`}
          >
            {/* Left: Refined Search Trigger */}
            <div className="flex items-center justify-start">
              <button
                type="button"
                onClick={() => {
                  setMegaMenuOpen(false);
                  setSearchOverlayOpen(true);
                }}
                aria-label="Open Search"
                className="inline-flex items-center gap-2 py-2 pr-3 text-[#242424] hover:text-[#171717] transition-colors cursor-pointer group"
              >
                <Search className="w-[18px] h-[18px] stroke-[1.5] text-[#171717] group-hover:text-[#C8B88A] transition-colors" />
                <span className="text-[11px] uppercase tracking-[0.18em] font-medium">Search</span>
              </button>
            </div>

            {/* Centre: Primary Brand Anchor */}
            <div className="flex items-center justify-center">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('HOME');
                }}
                aria-label="Giriraj City Garments Home"
                className={`inline-flex items-center justify-center transition-transform duration-300 ${
                  isScrolled ? 'scale-95' : 'scale-100'
                }`}
              >
                <BrandLogo variant="horizontal" />
              </a>
            </div>

            {/* Right: Unified Account, Wishlist, Shopping Bag */}
            <div className="flex items-center justify-end gap-5">
              <a
                href="/account"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('ACCOUNT');
                }}
                aria-label={loggedInCustomerName ? `Account: ${loggedInCustomerName}` : 'My Account'}
                title={loggedInCustomerName ? `Signed in as ${loggedInCustomerName}` : 'Sign In / My Account'}
                className="inline-flex items-center gap-1.5 py-1.5 text-[#242424] hover:text-[#171717] transition-colors group"
              >
                <User className="w-[18px] h-[18px] stroke-[1.5] group-hover:text-[#C8B88A] transition-colors" />
                <span className="text-[11px] uppercase tracking-[0.14em] font-medium">
                  {loggedInCustomerName ? loggedInCustomerName.split(' ')[0] : 'Account'}
                </span>
              </a>

              <a
                href="/wishlist"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('WISHLIST');
                }}
                aria-label="Wishlist"
                title="Saved Wishlist"
                className="relative inline-flex items-center gap-1 py-1.5 text-[#242424] hover:text-[#171717] transition-colors group"
              >
                <Heart className="w-[18px] h-[18px] stroke-[1.5] group-hover:text-[#C8B88A] transition-colors" />
                {typeof wishlistCount === 'number' && wishlistCount > 0 && (
                  <span className="text-[10px] font-semibold tabular-nums text-[#171717]">
                    ({wishlistCount})
                  </span>
                )}
              </a>

              <a
                href="/cart"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('CART');
                }}
                aria-label={`Shopping Bag (${cartCount} items)`}
                title="Shopping Bag"
                className="inline-flex items-center gap-1.5 py-1.5 text-[#171717] hover:text-[#9E8B5B] transition-colors"
              >
                <ShoppingBag className="w-[18px] h-[18px] stroke-[1.5]" />
                <span className="text-[11px] font-semibold tabular-nums tracking-[0.06em]">
                  ({cartCount})
                </span>
              </a>
            </div>
          </div>

          {/* Mobile & Tablet Brand Row (<lg) */}
          <div className="lg:hidden grid grid-cols-[92px_1fr_92px] items-center h-[64px]">
            <div className="flex items-center justify-start">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open Navigation Menu"
                aria-expanded={mobileMenuOpen}
                className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-[#171717] hover:bg-[#EEEAE1] rounded-[8px] cursor-pointer transition-colors"
              >
                <Menu className="w-5 h-5 stroke-[1.6]" />
              </button>
            </div>

            <div className="flex items-center justify-center">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('HOME');
                }}
                aria-label="Giriraj City Garments Home"
                className="inline-flex items-center justify-center"
              >
                <BrandLogo variant="compact" />
              </a>
            </div>

            <div className="flex items-center justify-end gap-0.5">
              <button
                type="button"
                onClick={() => setSearchOverlayOpen(true)}
                aria-label="Open Search"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#171717] hover:bg-[#EEEAE1] rounded-[8px] cursor-pointer transition-colors"
              >
                <Search className="w-[19px] h-[19px] stroke-[1.6]" />
              </button>
              <a
                href="/cart"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('CART');
                }}
                aria-label={`Shopping Bag (${cartCount} items)`}
                className="relative min-w-[44px] min-h-[44px] -mr-1.5 flex items-center justify-center text-[#171717] hover:bg-[#EEEAE1] rounded-[8px] transition-colors"
              >
                <ShoppingBag className="w-[19px] h-[19px] stroke-[1.6]" />
                {cartCount > 0 && (
                  <span className="absolute top-1.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#171717] text-white text-[10px] font-bold tabular-nums flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </a>
            </div>
          </div>
        </div>

        {/* LEVEL 3: EDITORIAL NAVIGATION ROW (Desktop) */}
        <div className="hidden lg:block border-t border-[#E5E0D5]/80">
          <nav
            aria-label="Primary Navigation"
            className={`max-w-[1440px] mx-auto px-8 flex items-center justify-center gap-8 xl:gap-11 transition-all duration-300 ${
              isScrolled ? 'h-10' : 'h-12'
            }`}
          >
            {PRIMARY_NAV_LINKS.map((tab) => {
              const isActive =
                activePage === tab.id ||
                (tab.id === 'SHOP' && (activePage === 'PRODUCT' || activePage === 'COLLECTIONS'));
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-expanded={tab.hasDropdown ? megaMenuOpen : undefined}
                  aria-controls={tab.hasDropdown ? 'desktop-shop-mega-menu' : undefined}
                  onMouseEnter={() => {
                    cancelHoverClose();
                    if (tab.hasDropdown) setMegaMenuOpen(true);
                    else setMegaMenuOpen(false);
                  }}
                  onClick={(e) => {
                    if (tab.hasDropdown) {
                      if (e.detail === 0) {
                        setMegaMenuOpen((prev) => !prev);
                      } else {
                        handleCategorySelect('ALL');
                      }
                    } else {
                      handleNav(tab.id);
                    }
                  }}
                  className={`relative h-full inline-flex items-center gap-1.5 text-[12px] uppercase tracking-[0.16em] whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#171717] font-semibold'
                      : 'text-[#242424] hover:text-[#171717] font-medium'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.hasDropdown && (
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#6E6A63] transition-transform duration-200 ${
                        megaMenuOpen ? 'rotate-180 text-[#C8B88A]' : ''
                      }`}
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 right-0 bottom-0 h-[2px] bg-[#C8B88A] transition-opacity duration-200 ${
                      isActive || (tab.hasDropdown && megaMenuOpen) ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>
        </div>

        {/* DESKTOP SHOP MEGA MENU */}
        <ShopMegaMenu
          isOpen={megaMenuOpen}
          categories={megaCategories}
          onSelectCategory={handleCategorySelect}
          onNavigate={handleNav}
          onClose={() => setMegaMenuOpen(false)}
        />
      </header>

      {/* EDITORIAL SEARCH OVERLAY (DESKTOP & MOBILE) */}
      <HeaderSearchOverlay
        isOpen={searchOverlayOpen}
        searchQuery={searchQuery}
        onChangeQuery={setSearchQuery}
        onSubmit={handleSearchSubmit}
        onClose={() => setSearchOverlayOpen(false)}
        suggestLoading={suggestLoading}
        suggestions={suggestions}
        quickCategories={megaCategories}
        onSelectCategory={handleCategorySelect}
        onOpenCollection={onOpenCollection}
        onOpenProduct={onOpenProduct}
        onNavigate={handleNav}
        onSearch={onSearch}
      />

      {/* DEDICATED MOBILE NAVIGATION DRAWER */}
      <MobileNavigationDrawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        activePage={activePage}
        primaryNavLinks={PRIMARY_NAV_LINKS}
        categories={megaCategories}
        loggedInCustomerName={loggedInCustomerName}
        wishlistCount={wishlistCount}
        onNavigate={handleNav}
        onSelectCategory={handleCategorySelect}
        onOpenAdmin={onOpenAdmin}
      />
    </>
  );
};
