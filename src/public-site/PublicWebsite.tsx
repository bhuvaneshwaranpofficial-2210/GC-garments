import React, { useState, useEffect } from 'react';
import './luxuryTheme.css';
import { CustomerRecord } from '../types/order';
import { PublicHeader, PublicPage } from './PublicHeader';
import { PublicFooter } from './PublicFooter';
import { HomePage } from './HomePage';
import { ShopPage, CatalogItem } from './ShopPage';
import { TailoringPage } from './TailoringPage';
import { OrderTrackingPage } from './OrderTrackingPage';
import { CustomerAccountPage } from './CustomerAccountPage';
import { BulkEnquiryPage, AboutPage, ContactPage, CartPage, CartEntry } from './InfoPages';
import { CheckoutPage } from './CheckoutPage';
import { CartDrawer } from './CartDrawer';
import { ProductDetailPage } from './ProductDetailPage';
import { DesignStudioPage, DesignStudioConfig } from './DesignStudioPage';

interface PublicWebsiteProps {
  onOpenAdmin: () => void;
}

const PAGE_PATHS: Record<PublicPage, string> = {
  HOME: '/',
  SHOP: '/shop',
  PRODUCT: '/product',
  DESIGN_STUDIO: '/design-studio',
  TAILORING: '/tailoring',
  TRACKING: '/track',
  BULK: '/bulk-enquiry',
  ABOUT: '/about',
  CONTACT: '/contact',
  ACCOUNT: '/account',
  CART: '/cart',
  CHECKOUT: '/checkout',
};

const PAGE_TITLES: Record<PublicPage, string> = {
  HOME: 'Giriraj City Garments — Bespoke Ladies Tailoring & Heritage Atelier',
  SHOP: 'Collections — Giriraj City Garments',
  PRODUCT: 'Product Details — Giriraj City Garments',
  DESIGN_STUDIO: 'Custom Design Studio — Giriraj City Garments',
  TAILORING: 'Bespoke Tailoring Studio — Giriraj City Garments',
  TRACKING: 'Track Order — Giriraj City Garments',
  BULK: 'Bulk Enquiries — Giriraj City Garments',
  ABOUT: 'About Us — Giriraj City Garments',
  CONTACT: 'Contact Us — Giriraj City Garments',
  ACCOUNT: 'Customer Account — Giriraj City Garments',
  CART: 'Shopping Bag — Giriraj City Garments',
  CHECKOUT: 'Checkout — Giriraj City Garments',
};

const PAGE_DESCRIPTIONS: Record<PublicPage, string> = {
  HOME: 'Contemporary Indian women\'s fashion, ready-to-wear collections, and personalised bespoke tailoring by Giriraj City Garments.',
  SHOP: 'Explore curated Indian women\'s fashion: Gagra Top, Skirt Top, Jean Top, Kurthi, Short Top, Long Top, Anarkali / Frock, and Sarees.',
  PRODUCT: 'Detailed craftsmanship, sizing, fabric specifications, and custom-fit tailoring options at Giriraj City Garments.',
  DESIGN_STUDIO: 'Design your custom garment silhouette, fabric, colour, neck, and sleeve detailing in the Giriraj Design Studio.',
  TAILORING: 'Guided bespoke tailoring with saved measurement profiles, authoritative quotations, and workshop tracking.',
  TRACKING: 'Track your Giriraj City Garments tailoring or storefront order in real time.',
  BULK: 'Submit bulk and institutional tailoring or boutique orders to Giriraj City Garments.',
  ABOUT: 'Learn about Giriraj City Garments heritage, craftsmanship, and bespoke atelier.',
  CONTACT: 'Visit or contact Giriraj City Garments for bespoke tailoring and fashion inquiries.',
  ACCOUNT: 'Manage your Giriraj City Garments profile, saved measurements, and order history.',
  CART: 'Review your selected garments and proceed to secure checkout.',
  CHECKOUT: 'Complete your Giriraj City Garments order securely.',
};

function parseRouteFromLocation(): { page: PublicPage; productId?: string } {
  if (typeof window === 'undefined') return { page: 'HOME' };
  const p = window.location.pathname.toLowerCase();
  if (p.startsWith('/product/')) {
    return { page: 'PRODUCT', productId: decodeURIComponent(window.location.pathname.slice('/product/'.length)) };
  }
  const matched = (Object.keys(PAGE_PATHS) as PublicPage[]).find((k) => PAGE_PATHS[k] === p);
  return { page: matched || 'HOME' };
}

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({ onOpenAdmin }) => {
  const initialRoute = parseRouteFromLocation();
  const [activePage, setActivePageState] = useState<PublicPage>(initialRoute.page);
  const [tailoringCategory, setTailoringCategory] = useState<string>('Blouse');
  const [studioDesignConfig, setStudioDesignConfig] = useState<DesignStudioConfig | null>(null);
  const [selectedShopCategory, setSelectedShopCategory] = useState<string>('ALL');
  const [trackingOrderId, setTrackingOrderId] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string>(initialRoute.productId || '');

  const updateMetaDescription = (page: PublicPage) => {
    if (typeof document === 'undefined') return;
    const desc = PAGE_DESCRIPTIONS[page] || PAGE_DESCRIPTIONS.HOME;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', desc);
  };

  const setActivePage = (page: PublicPage, productId?: string) => {
    setActivePageState(page);
    if (productId) setSelectedProductId(productId);
    if (typeof window !== 'undefined') {
      const targetUrl = page === 'PRODUCT' && (productId || selectedProductId)
        ? `/product/${encodeURIComponent(productId || selectedProductId)}`
        : PAGE_PATHS[page] || '/';
      if (window.location.pathname !== targetUrl) {
        window.history.pushState({ page, productId }, '', targetUrl);
      }
      document.title = PAGE_TITLES[page] || PAGE_TITLES.HOME;
      updateMetaDescription(page);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectShopCategory = (cat: string) => {
    setSelectedShopCategory(cat || 'ALL');
    setActivePage('SHOP');
  };

  useEffect(() => {
    const onPopState = () => {
      const next = parseRouteFromLocation();
      setActivePageState(next.page);
      if (next.productId) setSelectedProductId(next.productId);
      document.title = PAGE_TITLES[next.page] || PAGE_TITLES.HOME;
    };
    window.addEventListener('popstate', onPopState);
    document.title = PAGE_TITLES[activePage] || PAGE_TITLES.HOME;
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [cartDrawerOpen, setCartDrawerOpen] = useState<boolean>(false);
  const [loggedInCustomer, setLoggedInCustomer] = useState<CustomerRecord | null>(null);
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('gcg_public_wishlist_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const next = prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId];
      try {
        localStorage.setItem('gcg_public_wishlist_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const [cart, setCart] = useState<CartEntry[]>(() => {
    try {
      const saved = localStorage.getItem('gcg_public_cart_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const updateCart = (updater: (prev: CartEntry[]) => CartEntry[]) => {
    setCart((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem('gcg_public_cart_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleAddToCart = (item: CatalogItem, notes?: string, quantity = 1) => {
    updateCart((prev) => [...prev, { item, quantity, notes }]);
    setCartDrawerOpen(true);
  };

  const handleBuyNow = (item: CatalogItem, notes?: string, quantity = 1) => {
    updateCart((prev) => [...prev, { item, quantity, notes }]);
    setActivePage('CHECKOUT');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProduct = (productId: string) => {
    setSelectedProductId(productId);
    setActivePage('PRODUCT');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookTailoring = (category: string) => {
    setTailoringCategory(category);
    setActivePage('TAILORING');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrackOrder = (orderId: string) => {
    setTrackingOrderId(orderId);
    setActivePage('TRACKING');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="luxury-root min-h-screen flex flex-col bg-[#F8F5EF] text-[#292625]">
      <PublicHeader
        activePage={activePage}
        onNavigate={setActivePage}
        onSelectCategory={handleSelectShopCategory}
        cartCount={cart.length}
        loggedInCustomerName={loggedInCustomer?.customerName}
        onOpenAdmin={onOpenAdmin}
      />

      <main className="flex-1">
        {activePage === 'HOME' && (
          <HomePage
            onNavigate={setActivePage}
            onSelectCategory={handleSelectShopCategory}
            onOpenProduct={handleOpenProduct}
          />
        )}
        {activePage === 'SHOP' && (
          <ShopPage
            initialCategory={selectedShopCategory}
            onAddToCart={handleAddToCart}
            onBookTailoring={handleBookTailoring}
            onOpenProduct={handleOpenProduct}
          />
        )}
        {activePage === 'DESIGN_STUDIO' && (
          <DesignStudioPage
            loggedInCustomer={loggedInCustomer}
            onNavigateAccount={() => setActivePage('ACCOUNT')}
            onProceedToTailoring={(cfg) => {
              setStudioDesignConfig(cfg);
              setTailoringCategory(cfg.garmentCategory || cfg.garmentName || 'Blouse');
              setActivePage('TAILORING');
            }}
          />
        )}
        {activePage === 'TAILORING' && (
          <TailoringPage
            initialCategory={tailoringCategory}
            initialDesignConfig={studioDesignConfig}
            loggedInCustomer={loggedInCustomer}
            onLoginCustomer={setLoggedInCustomer}
            onTrackOrder={handleTrackOrder}
          />
        )}
        {activePage === 'TRACKING' && <OrderTrackingPage initialOrderId={trackingOrderId} />}
        {activePage === 'ACCOUNT' && (
          <CustomerAccountPage
            loggedInCustomer={loggedInCustomer}
            onLogin={setLoggedInCustomer}
            onLogout={() => setLoggedInCustomer(null)}
            onTrackOrder={handleTrackOrder}
          />
        )}
        {activePage === 'BULK' && <BulkEnquiryPage />}
        {activePage === 'ABOUT' && <AboutPage />}
        {activePage === 'CONTACT' && <ContactPage />}
        {activePage === 'CART' && (
          <CartPage
            cart={cart}
            onRemove={(idx) => updateCart((prev) => prev.filter((_, i) => i !== idx))}
            onUpdateQuantity={(idx, qty) =>
              updateCart((prev) => prev.map((e, i) => (i === idx ? { ...e, quantity: qty } : e)))
            }
            onClearCart={() => updateCart(() => [])}
            onProceedToCheckout={() => setActivePage('CHECKOUT')}
            onContinueShopping={() => setActivePage('SHOP')}
          />
        )}
        {activePage === 'CHECKOUT' && (
          <CheckoutPage
            cart={cart}
            loggedInCustomer={loggedInCustomer}
            onClearCart={() => updateCart(() => [])}
            onBackToCart={() => setActivePage('CART')}
            onTrackOrder={handleTrackOrder}
          />
        )}
        {activePage === 'PRODUCT' && selectedProductId && (
          <ProductDetailPage
            productId={selectedProductId}
            onBackToShop={() => setActivePage('SHOP')}
            onSelectProduct={handleOpenProduct}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onCustomizeInStudio={() => setActivePage('DESIGN_STUDIO')}
            onContactSupport={() => setActivePage('CONTACT')}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
          />
        )}
      </main>

      <CartDrawer
        isOpen={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        cart={cart}
        onRemove={(idx) => updateCart((prev) => prev.filter((_, i) => i !== idx))}
        onUpdateQuantity={(idx, qty) =>
          updateCart((prev) => prev.map((e, i) => (i === idx ? { ...e, quantity: qty } : e)))
        }
        onContinueShopping={() => setActivePage('SHOP')}
        onProceedToCheckout={() => setActivePage('CHECKOUT')}
      />

      <PublicFooter onNavigate={setActivePage} onOpenAdmin={onOpenAdmin} />
    </div>
  );
};
