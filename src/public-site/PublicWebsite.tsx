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
import { BulkEnquiryPage, AboutPage, ContactPage, CartPage, CartEntry, FAQPage, NotFoundPage, GCG_FAQ_ITEMS } from './InfoPages';
import { CheckoutPage } from './CheckoutPage';
import { CartDrawer } from './CartDrawer';
import { ProductDetailPage } from './ProductDetailPage';
import { CollectionDetailPage } from './CollectionDetailPage';
import type { DesignStudioConfig } from './DesignStudioPage';
import {
  PUBLIC_PAGE_PATHS,
  PUBLIC_SEO_META,
  COLLECTION_DEFS,
  categoryToSlug,
  parsePublicRoute,
  applyClientSeo,
  RouteSeoMeta,
} from '../utils/seoConfig';

interface PublicWebsiteProps {
  onOpenAdmin: () => void;
}

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({ onOpenAdmin }) => {
  const initialRoute =
    typeof window !== 'undefined' ? parsePublicRoute(window.location.pathname) : { page: 'HOME' as PublicPage };
  const [activePage, setActivePageState] = useState<PublicPage>(initialRoute.page);
  const [tailoringCategory, setTailoringCategory] = useState<string>('Blouse');
  const [studioDesignConfig, setStudioDesignConfig] = useState<DesignStudioConfig | null>(null);
  const [selectedShopCategory, setSelectedShopCategory] = useState<string>(initialRoute.category || 'ALL');
  const [trackingOrderId, setTrackingOrderId] = useState<string>(initialRoute.orderId || '');
  const [selectedProductId, setSelectedProductId] = useState<string>(initialRoute.productId || '');
  const [selectedCollectionSlug, setSelectedCollectionSlug] = useState<string>(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/collections/')) {
      const slug = window.location.pathname.replace('/collections/', '').split('/')[0];
      if (slug && !COLLECTION_DEFS.some((c) => c.slug === slug)) return decodeURIComponent(slug);
    }
    return '';
  });

  const buildSeoForState = (page: PublicPage, category?: string, productId?: string): { meta: RouteSeoMeta; extraJsonLd?: Record<string, any> } => {
    if (page === 'COLLECTIONS' && category && category !== 'ALL') {
      const slug = categoryToSlug(category);
      const col = COLLECTION_DEFS.find((c) => c.slug === slug);
      if (col) {
        return {
          meta: {
            title: `${col.title} | Giriraj City Garments`,
            description: col.description,
            canonicalPath: `/collections/${col.slug}`,
            robots: 'index, follow',
            breadcrumbs: [
              { name: 'Home', path: '/' },
              { name: 'Collections', path: '/collections' },
              { name: col.title, path: `/collections/${col.slug}` },
            ],
          },
        };
      }
    }

    if (page === 'PRODUCT' && productId) {
      return {
        meta: {
          ...PUBLIC_SEO_META.PRODUCT,
          canonicalPath: `/products/${encodeURIComponent(productId)}`,
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Shop', path: '/shop' },
            { name: productId, path: `/products/${encodeURIComponent(productId)}` },
          ],
        },
      };
    }

    if (page === 'FAQ') {
      return {
        meta: PUBLIC_SEO_META.FAQ,
        extraJsonLd: {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: GCG_FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.a,
            },
          })),
        },
      };
    }

    return { meta: PUBLIC_SEO_META[page] || PUBLIC_SEO_META.HOME };
  };

  const setActivePage = (page: PublicPage, productId?: string, categoryOverride?: string) => {
    setActivePageState(page);
    if (productId) setSelectedProductId(productId);
    const effectiveCategory = categoryOverride !== undefined ? categoryOverride : selectedShopCategory;
    if (categoryOverride !== undefined) setSelectedShopCategory(categoryOverride);

    if (typeof window !== 'undefined') {
      let targetUrl = PUBLIC_PAGE_PATHS[page] || '/';
      if (page === 'PRODUCT' && (productId || selectedProductId)) {
        targetUrl = `/products/${encodeURIComponent(productId || selectedProductId)}`;
      } else if (page === 'COLLECTIONS' && effectiveCategory && effectiveCategory !== 'ALL') {
        targetUrl = `/collections/${categoryToSlug(effectiveCategory)}`;
      }
      if (window.location.pathname !== targetUrl) {
        window.history.pushState({ page, productId, category: effectiveCategory }, '', targetUrl);
      }
      const { meta, extraJsonLd } = buildSeoForState(page, effectiveCategory, productId || selectedProductId);
      applyClientSeo(meta, extraJsonLd);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectShopCategory = (cat: string) => {
    const nextCat = cat || 'ALL';
    if (nextCat === 'ALL') {
      setActivePage('SHOP', undefined, 'ALL');
    } else {
      setActivePage('COLLECTIONS', undefined, nextCat);
    }
  };

  useEffect(() => {
    const onPopState = () => {
      const next = parsePublicRoute(window.location.pathname);
      setActivePageState(next.page);
      if (next.productId) setSelectedProductId(next.productId);
      setSelectedShopCategory(next.category || 'ALL');
      if (next.orderId) setTrackingOrderId(next.orderId);
      const { meta, extraJsonLd } = buildSeoForState(next.page, next.category, next.productId);
      applyClientSeo(meta, extraJsonLd);
    };
    window.addEventListener('popstate', onPopState);
    const { meta, extraJsonLd } = buildSeoForState(activePage, selectedShopCategory, selectedProductId);
    applyClientSeo(meta, extraJsonLd);

    // WebMCP tool registration for in-browser AI agents
    const modelContext = (navigator as any)?.modelContext;
    if (modelContext && typeof modelContext.registerTool === 'function') {
      try {
        modelContext.registerTool({
          name: 'search_garments',
          description: 'Search Giriraj City Garments published ethnic wear catalog by keyword or category.',
          inputSchema: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Keyword or garment name' },
              category: { type: 'string', description: 'Category name e.g. Kurthi, Saree, Anarkali / Frock' },
            },
          },
          execute: async (input: { query?: string; category?: string }) => {
            const res = await fetch('/api/catalog');
            const data = await res.json();
            const list: any[] = Array.isArray(data) ? data : data?.products || [];
            const q = String(input?.query || '').toLowerCase();
            const cat = String(input?.category || '').toLowerCase();
            return list
              .filter((p) => (!q || String(p.name || '').toLowerCase().includes(q)) && (!cat || String(p.category || '').toLowerCase().includes(cat)))
              .slice(0, 15)
              .map((p) => ({ id: p.productId || p.id, name: p.name, category: p.category, priceINR: p.price ?? p.basePrice }));
          },
        });
        modelContext.registerTool({
          name: 'get_tailoring_services',
          description: 'Get Giriraj City Garments bespoke tailoring categories and measurement options.',
          inputSchema: { type: 'object', properties: {} },
          execute: async () => ({
            categories: ['Blouse', 'Kurthi', 'Saree', 'Anarkali / Frock', 'Gagra Top', 'Skirt Top', 'Jean Top', 'Short Top', 'Long Top'],
            startingPriceINR: 450,
            bookingUrl: 'https://girirajcitygarments.com/custom-tailoring',
          }),
        });
        modelContext.registerTool({
          name: 'track_order',
          description: 'Track a Giriraj City Garments tailoring or ready-to-wear order by order ID or bill number.',
          inputSchema: {
            type: 'object',
            properties: { orderId: { type: 'string', description: 'Order ID or bill number' } },
            required: ['orderId'],
          },
          execute: async (input: { orderId: string }) => {
            const res = await fetch(`/api/public/track?q=${encodeURIComponent(String(input?.orderId || '').trim())}`);
            return res.ok ? await res.json() : { error: 'Order not found' };
          },
        });
      } catch {
        // Ignore duplicate registration or unsupported browser contexts
      }
    }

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
            onNavigate={(p) => {
              setSelectedCollectionSlug('');
              setActivePage(p);
            }}
            onSelectCategory={handleSelectShopCategory}
            onOpenProduct={handleOpenProduct}
            onOpenCollection={(slug) => {
              setSelectedCollectionSlug(slug);
              window.history.pushState({ page: 'COLLECTIONS', collectionSlug: slug }, '', `/collections/${encodeURIComponent(slug)}`);
              setActivePageState('COLLECTIONS');
            }}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
            onAddToCart={handleAddToCart}
          />
        )}
        {activePage === 'COLLECTIONS' && selectedCollectionSlug ? (
          <CollectionDetailPage
            slug={selectedCollectionSlug}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
            onAddToCart={handleAddToCart}
            onOpenProduct={handleOpenProduct}
            onBackToCollections={() => {
              setSelectedCollectionSlug('');
              setActivePage('SHOP');
            }}
          />
        ) : (activePage === 'SHOP' || activePage === 'COLLECTIONS') && (
          <ShopPage
            initialCategory={selectedShopCategory}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
            onAddToCart={handleAddToCart}
            onBookTailoring={handleBookTailoring}
            onOpenProduct={handleOpenProduct}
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
        {activePage === 'FAQ' && <FAQPage onNavigate={setActivePage} />}
        {activePage === 'NOT_FOUND' && <NotFoundPage onNavigate={setActivePage} />}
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
            onCustomizeInStudio={() => handleBookTailoring('Blouse')}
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
