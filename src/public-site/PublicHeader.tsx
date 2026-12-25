import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  ShoppingBag,
  Menu,
  ChevronDown,
  Heart,
  User,
  Home,
  Download,
  CheckCircle2,
} from 'lucide-react';
import { isPwaMarkedInstalled } from '../utils/pwaInstall';
import { BrandLogo } from '../components/BrandLogo';
import { ShopMegaMenu } from './header/ShopMegaMenu';
import { CollectionsMegaMenu } from './header/CollectionsMegaMenu';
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
  onOpenCartDrawer?: () => void;
  wishlistCount?: number;
  loggedInCustomerName?: string;
  onOpenAdmin: () => void;
}

const PRIMARY_NAV_LINKS: PrimaryNavLink[] = [
  { id: 'HOME', label: 'Home' },
  { id: 'SHOP', label: 'Shop', hasDropdown: true },
  { id: 'COLLECTIONS', label: 'Collections', hasDropdown: true },
  { id: 'ABOUT', label: 'About' },
  { id: 'TAILORING', label: 'Custom Tailoring' },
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
  onOpenCartDrawer,
  wishlistCount,
  loggedInCustomerName,
  onOpenAdmin,
}) => {
  const headerRef = useRef<HTMLElement>(null);
  const [isAppDownloaded, setIsAppDownloaded] = useState<boolean>(() => isPwaMarkedInstalled());

  useEffect(() => {
    const syncInstalled = () => setIsAppDownloaded(isPwaMarkedInstalled());
    window.addEventListener('gcg:pwa-installed', syncInstalled);
    window.addEventListener('appinstalled', syncInstalled);
    return () => {
      window.removeEventListener('gcg:pwa-installed', syncInstalled);
      window.removeEventListener('appinstalled', syncInstalled);
    };
  }, []);
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<'SHOP' | 'COLLECTIONS' | null>(null);
  const [searchOverlayOpen, setSearchOverlayOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [megaCategories, setMegaCategories] = useState<MegaCategoryItem[]>(MEGA_MENU_CATEGORIES);
  const [suggestions, setSuggestions] = useState<SearchSuggestionsData>({
    products: [],
    categories: [],
    collections: [],
    tailoring: false,
  });

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      setIsScrolled((prev) => {
        if (!prev && y > 32) return true;
        if (prev && y < 12) return false;
        return prev;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    fetch('/api/public/homepage')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setMegaCategories(
            data.categories.slice(0, 8).map((c: any) => ({
              name: c.name || c.title,
              sub: c.subtitle || c.sub || '',
              img: c.image && !String(c.image).startsWith('/assets/fashion/') ? c.image : '',
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditable =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        Boolean(target?.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveDropdown(null);
        setSearchOverlayOpen((prev) => !prev);
        return;
      }

      if (e.key === '/' && !isEditable && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setActiveDropdown(null);
        setSearchOverlayOpen(true);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  useEffect(() => {
    if (!activeDropdown) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDropdown(null);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setActiveDropdown(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [activeDropdown]);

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
    hoverCloseTimer.current = setTimeout(() => setActiveDropdown(null), 150);
  };

  const handleNav = (page: PublicPage) => {
    setActiveDropdown(null);
    setSearchOverlayOpen(false);
    setMobileMenuOpen(false);
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCategorySelect = (catName: string) => {
    setActiveDropdown(null);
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
        className={`sticky top-0 z-50 px-2.5 sm:px-5 lg:px-6 transition-all duration-300 ${
          isScrolled
            ? 'pt-1.5 pb-1.5 bg-[#FFFDF7]/92 backdrop-blur-md shadow-[0_6px_20px_-14px_rgba(8,8,8,0.12)]'
            : 'pt-2.5 pb-2 bg-[#FFFDF7]/85 backdrop-blur-sm'
        }`}
      >
        <div className="relative max-w-[1380px] mx-auto">
          {/* SINGLE-ROW FLOATING EDITORIAL NAVIGATION CONTAINER */}
          <div className="rounded-full bg-[#FAF4EB]/95 border border-[#D6B66B] shadow-[0_8px_24px_-12px_rgba(43,33,30,0.16),inset_0_1px_0_rgba(255,255,255,0.85)] px-3 sm:px-4 lg:px-5">
            {/* DESKTOP SINGLE-ROW HEADER (lg+) */}
            <nav
              aria-label="Primary Navigation"
              className={`hidden lg:grid grid-cols-[1fr_auto_1fr] items-center gap-3 transition-all duration-300 ${
                isScrolled ? 'h-[52px]' : 'h-[58px]'
              }`}
            >
              {/* LEFT: Hamburger + Home + Shop + Collections + About + Gold Divider */}
              <div className="flex items-center gap-3 xl:gap-4 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open Navigation Menu"
                  aria-expanded={mobileMenuOpen}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#8F702E] hover:bg-[#EFE4D4] transition-colors cursor-pointer flex-shrink-0"
                >
                  <Menu className="w-[18px] h-[18px] stroke-[1.8]" />
                </button>

                <button
                  type="button"
                  onClick={() => handleNav('HOME')}
                  className={`relative h-9 inline-flex items-center gap-1.5 text-[12.5px] whitespace-nowrap transition-colors cursor-pointer ${
                    activePage === 'HOME'
                      ? 'text-[#8F702E] font-semibold'
                      : 'text-[#111111] hover:text-[#8F702E] font-medium'
                  }`}
                >
                  <Home className="w-3.5 h-3.5 stroke-[1.9]" />
                  <span>Home</span>
                  {activePage === 'HOME' && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#B89545]"
                    />
                  )}
                </button>

                <button
                  type="button"
                  aria-expanded={activeDropdown === 'SHOP'}
                  aria-controls="desktop-shop-mega-menu"
                  onMouseEnter={() => {
                    cancelHoverClose();
                    setActiveDropdown('SHOP');
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) {
                      setActiveDropdown((prev) => (prev === 'SHOP' ? null : 'SHOP'));
                    } else {
                      handleCategorySelect('ALL');
                    }
                  }}
                  className={`relative h-9 inline-flex items-center gap-1 text-[12.5px] whitespace-nowrap transition-colors cursor-pointer ${
                    activePage === 'SHOP' || activePage === 'PRODUCT'
                      ? 'text-[#8F702E] font-semibold'
                      : 'text-[#111111] hover:text-[#8F702E] font-medium'
                  }`}
                >
                  <span>Shop</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#4A3E2D] transition-transform duration-200 ${
                      activeDropdown === 'SHOP' ? 'rotate-180 text-[#8F702E]' : ''
                    }`}
                  />
                  {(activePage === 'SHOP' || activePage === 'PRODUCT' || activeDropdown === 'SHOP') && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#B89545]"
                    />
                  )}
                </button>

                <button
                  type="button"
                  aria-expanded={activeDropdown === 'COLLECTIONS'}
                  aria-controls="desktop-collections-mega-menu"
                  onMouseEnter={() => {
                    cancelHoverClose();
                    setActiveDropdown('COLLECTIONS');
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) {
                      setActiveDropdown((prev) => (prev === 'COLLECTIONS' ? null : 'COLLECTIONS'));
                    } else {
                      handleNav('COLLECTIONS');
                    }
                  }}
                  className={`relative h-9 inline-flex items-center gap-1 text-[12.5px] whitespace-nowrap transition-colors cursor-pointer ${
                    activePage === 'COLLECTIONS'
                      ? 'text-[#8F702E] font-semibold'
                      : 'text-[#111111] hover:text-[#8F702E] font-medium'
                  }`}
                >
                  <span>Collections</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#4A3E2D] transition-transform duration-200 ${
                      activeDropdown === 'COLLECTIONS' ? 'rotate-180 text-[#8F702E]' : ''
                    }`}
                  />
                  {(activePage === 'COLLECTIONS' || activeDropdown === 'COLLECTIONS') && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#B89545]"
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleNav('ABOUT')}
                  className={`relative h-9 inline-flex items-center text-[12.5px] whitespace-nowrap transition-colors cursor-pointer ${
                    activePage === 'ABOUT'
                      ? 'text-[#8F702E] font-semibold'
                      : 'text-[#111111] hover:text-[#8F702E] font-medium'
                  }`}
                >
                  <span>About</span>
                  {activePage === 'ABOUT' && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#B89545]"
                    />
                  )}
                </button>

                <span aria-hidden="true" className="hidden xl:block h-6 w-px bg-[#D6B66B] ml-auto flex-shrink-0" />
              </div>

              {/* CENTRE: Precisely Centred Brand Identity */}
              <div className="flex items-center justify-center px-2">
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav('HOME');
                  }}
                  aria-label="Giriraj City Garments Home"
                  className="inline-flex items-center justify-center transition-transform duration-200 hover:opacity-90"
                >
                  <BrandLogo variant="horizontal" />
                </a>
              </div>

              {/* RIGHT: Custom Tailoring | Contact | Search | Wishlist | Bag | Account */}
              <div className="flex items-center justify-end gap-3 xl:gap-4 min-w-0">
                <span aria-hidden="true" className="hidden xl:block h-6 w-px bg-[#D6B66B] mr-auto flex-shrink-0" />

                <div className="flex items-center gap-2.5 xl:gap-3.5">
                  <button
                    type="button"
                    onClick={() => handleNav('TAILORING')}
                    className={`h-9 inline-flex items-center text-[12.5px] whitespace-nowrap transition-colors cursor-pointer ${
                      activePage === 'TAILORING'
                        ? 'text-[#8F702E] font-semibold underline underline-offset-4'
                        : 'text-[#111111] hover:text-[#8F702E] font-medium'
                    }`}
                  >
                    Custom Tailoring
                  </button>
                  <span aria-hidden="true" className="h-3.5 w-px bg-[#D6B66B]/80" />
                  <button
                    type="button"
                    onClick={() => handleNav('CONTACT')}
                    className={`h-9 inline-flex items-center text-[12.5px] whitespace-nowrap transition-colors cursor-pointer ${
                      activePage === 'CONTACT'
                        ? 'text-[#8F702E] font-semibold underline underline-offset-4'
                        : 'text-[#111111] hover:text-[#8F702E] font-medium'
                    }`}
                  >
                    Contact
                  </button>
                  <span aria-hidden="true" className="h-3.5 w-px bg-[#D6B66B]/80" />
                  {isAppDownloaded ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11.5px] font-semibold whitespace-nowrap">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Downloaded</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new CustomEvent('gcg:trigger-pwa-install'))}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#080808] text-[#D6B66B] border border-[#D6B66B]/60 hover:bg-[#1A160B] text-[11.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download App</span>
                    </button>
                  )}
                </div>

                <span aria-hidden="true" className="h-6 w-px bg-[#D6B66B] flex-shrink-0" />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDropdown(null);
                      setSearchOverlayOpen(true);
                    }}
                    aria-label="Open Search (Press / or Ctrl+K)"
                    title="Search (/ or Ctrl+K)"
                    className="w-10 h-10 rounded-full flex items-center justify-center text-[#111111] hover:bg-[#EFE4D4] hover:text-[#8F702E] transition-colors cursor-pointer"
                  >
                    <Search className="w-[20px] h-[20px] stroke-[1.75]" aria-hidden="true" />
                  </button>

                  <a
                    href="/wishlist"
                    onClick={(e) => {
                      e.preventDefault();
                      handleNav('WISHLIST');
                    }}
                    aria-label="Wishlist"
                    title="Saved Wishlist"
                    className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#111111] hover:bg-[#EFE4D4] hover:text-[#8F702E] transition-colors"
                  >
                    <Heart className="w-[20px] h-[20px] stroke-[1.75]" aria-hidden="true" />
                    {typeof wishlistCount === 'number' && wishlistCount > 0 && (
                      <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#D6B66B] text-[#111111] text-[9.5px] font-bold tabular-nums flex items-center justify-center">
                        {wishlistCount}
                      </span>
                    )}
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveDropdown(null);
                      if (onOpenCartDrawer) onOpenCartDrawer();
                      else handleNav('CART');
                    }}
                    aria-label={`Shopping Bag (${cartCount} items)`}
                    title="Shopping Bag"
                    className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#111111] hover:bg-[#EFE4D4] hover:text-[#8F702E] transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-[20px] h-[20px] stroke-[1.75]" aria-hidden="true" />
                    <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D6B66B] text-[#080808] text-[10px] font-bold tabular-nums flex items-center justify-center">
                      {cartCount}
                    </span>
                  </button>

                  <a
                    href="/account"
                    onClick={(e) => {
                      e.preventDefault();
                      handleNav('ACCOUNT');
                    }}
                    aria-label={loggedInCustomerName ? `Account: ${loggedInCustomerName}` : 'Customer Account'}
                    title={loggedInCustomerName ? `Signed in as ${loggedInCustomerName}` : 'Sign In / My Account'}
                    className="w-10 h-10 rounded-full flex items-center justify-center text-[#111111] hover:bg-[#EFE4D4] hover:text-[#8F702E] transition-colors"
                  >
                    <User className="w-[20px] h-[20px] stroke-[1.75]" />
                  </a>
                </div>
              </div>
            </nav>

            {/* MOBILE & TABLET HEADER (<lg): Hamburger | Centred Logo | Search + Bag */}
            <div className="lg:hidden grid grid-cols-[44px_1fr_82px] sm:grid-cols-[84px_1fr_84px] items-center gap-1 h-[52px]">
              <div className="flex items-center justify-start">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open Navigation Menu"
                  aria-expanded={mobileMenuOpen}
                  className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-[#8F702E] hover:bg-[#EFE4D4] rounded-full cursor-pointer transition-colors"
                >
                  <Menu className="w-[21px] h-[21px] stroke-[1.75]" />
                </button>
              </div>

              <div className="flex items-center justify-center min-w-0">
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

              <div className="flex items-center justify-end gap-0.5 pr-1">
                <button
                  type="button"
                  onClick={() => setSearchOverlayOpen(true)}
                  aria-label="Open Search"
                  className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-[#111111] hover:bg-[#EFE4D4] rounded-full cursor-pointer transition-colors"
                >
                  <Search className="w-[20px] h-[20px] stroke-[1.75]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenCartDrawer) onOpenCartDrawer();
                    else handleNav('CART');
                  }}
                  aria-label={`Shopping Bag (${cartCount} items)`}
                  className="relative w-9 h-9 sm:w-10 sm:h-10 mr-0.5 flex items-center justify-center text-[#111111] hover:bg-[#EFE4D4] rounded-full transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-[20px] h-[20px] stroke-[1.75]" aria-hidden="true" />
                  <span className="absolute top-0.5 right-0 min-w-[16px] h-[16px] px-1 rounded-full bg-[#D6B66B] text-[#080808] text-[9px] font-bold tabular-nums flex items-center justify-center">
                    {cartCount}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* DESKTOP DROPDOWN MENUS */}
          <ShopMegaMenu
            isOpen={activeDropdown === 'SHOP'}
            categories={megaCategories}
            onSelectCategory={handleCategorySelect}
            onNavigate={handleNav}
            onClose={() => setActiveDropdown(null)}
          />
          <CollectionsMegaMenu
            isOpen={activeDropdown === 'COLLECTIONS'}
            onOpenCollection={onOpenCollection}
            onNavigate={handleNav}
            onClose={() => setActiveDropdown(null)}
          />
        </div>
      </header>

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
