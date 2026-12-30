import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import './luxuryTheme.css';
import { CustomerRecord } from '../types/order';
import { PublicHeader, PublicPage } from './PublicHeader';
import { PublicFooter } from './PublicFooter';
import { HomePage } from './HomePage';
import type { CatalogItem } from './ShopPage';
export type { CartEntry } from './InfoPages';
import type { DesignStudioConfig } from './DesignStudioPage';

const ShopPage = lazy(() => import('./ShopPage').then((m) => ({ default: m.ShopPage })));
const CartDrawer = lazy(() => import('./CartDrawer').then((m) => ({ default: m.CartDrawer })));

const KioskCustomTailoring = lazy(() => import('../pages/Page1Customer').then((m) => ({ default: m.Page1Customer })));
const TailoringAppointmentPage = lazy(() => import('./TailoringAppointmentPage').then((m) => ({ default: m.TailoringAppointmentPage })));
const OrderTrackingPage = lazy(() => import('./OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage })));
const CustomerAccountPage = lazy(() => import('./CustomerAccountPage').then((m) => ({ default: m.CustomerAccountPage })));
const CheckoutPage = lazy(() => import('./CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const ProductDetailPage = lazy(() => import('./ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));
const CollectionDetailPage = lazy(() => import('./CollectionDetailPage').then((m) => ({ default: m.CollectionDetailPage })));
const DesignStudioPage = lazy(() => import('./DesignStudioPage').then((m) => ({ default: m.DesignStudioPage })));
const CollectionsDirectoryPage = lazy(() => import('./CollectionsDirectoryPage').then((m) => ({ default: m.CollectionsDirectoryPage })));
const WishlistPage = lazy(() => import('./WishlistPage').then((m) => ({ default: m.WishlistPage })));
const PolicyPage = lazy(() => import('./PolicyPage').then((m) => ({ default: m.PolicyPage })));
const PublicAssistantWidget = lazy(() => import('./PublicAssistantWidget').then((m) => ({ default: m.PublicAssistantWidget })));
const PwaInstallPrompt = lazy(() => import('./PwaInstallPrompt').then((m) => ({ default: m.PwaInstallPrompt })));
const BulkEnquiryPage = lazy(() => import('./InfoPages').then((m) => ({ default: m.BulkEnquiryPage })));
const AboutPage = lazy(() => import('./InfoPages').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./InfoPages').then((m) => ({ default: m.ContactPage })));
const CartPage = lazy(() => import('./InfoPages').then((m) => ({ default: m.CartPage })));
const FAQPage = lazy(() => import('./InfoPages').then((m) => ({ default: m.FAQPage })));
const NotFoundPage = lazy(() => import('./InfoPages').then((m) => ({ default: m.NotFoundPage })));
const PublicFabricsPage = lazy(() => import('./PublicFabricsAndOffersPages').then((m) => ({ default: m.PublicFabricsPage })));
const PublicOffersPage = lazy(() => import('./PublicFabricsAndOffersPages').then((m) => ({ default: m.PublicOffersPage })));
import { GCG_FAQ_ITEMS } from '../data/faqItems';
import type { CartEntry } from './InfoPages';
import {
  PUBLIC_PAGE_PATHS,
  PUBLIC_SEO_META,
  COLLECTION_DEFS,
  categoryToSlug,
  slugToCategory,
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
  const [tailoringStepSlug, setTailoringStepSlug] = useState<string | undefined>(initialRoute.tailoringStep);
  const [designSection, setDesignSection] = useState<'create' | 'my-designs' | 'detail'>(
    (initialRoute.designSection as any) || 'create'
  );
  const [designId, setDesignId] = useState<string | undefined>(initialRoute.designId);
  const [accountSection, setAccountSection] = useState<string>(initialRoute.accountSection || 'profile');
  const [checkoutStep, setCheckoutStep] = useState<string>(initialRoute.checkoutStep || 'details');
  const [policySlug, setPolicySlug] = useState<string>(initialRoute.policySlug || 'privacy-policy');
  const [studioDesignConfig, setStudioDesignConfig] = useState<DesignStudioConfig | null>(null);
  const [selectedTailoringFabric, setSelectedTailoringFabric] = useState<string>('');
  const [cmsPublic, setCmsPublic] = useState<{
    announcements?: Array<{ id?: string; text?: string; message?: string; active?: boolean; isActive?: boolean; link?: string }>;
    promoBanners?: any[];
    homepageSections?: Record<string, any> | any[];
    websiteSettings?: { contactPhone?: string; contactEmail?: string; tagline?: string; storeAddress?: string } | null;
  } | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/cms/public', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !d) return;
        setCmsPublic({
          announcements: Array.isArray(d.announcements) ? d.announcements : Array.isArray(d.CMS_ANNOUNCEMENTS) ? d.CMS_ANNOUNCEMENTS : [],
          promoBanners: Array.isArray(d.promoBanners) ? d.promoBanners : Array.isArray(d.CMS_PROMO_BANNERS) ? d.CMS_PROMO_BANNERS : [],
          homepageSections: d.homepageSections || d.CMS_HOMEPAGE_SECTIONS || null,
          websiteSettings: d.websiteSettings || d.CMS_WEBSITE_SETTINGS || null,
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const [selectedShopCategory, setSelectedShopCategory] = useState<string>(initialRoute.category || 'ALL');
  const [shopSearchQuery, setShopSearchQuery] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('q') || '';
    }
    return '';
  });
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
    setShopSearchQuery('');
    const nextCat = cat || 'ALL';
    if (nextCat === 'ALL') {
      setActivePage('SHOP', undefined, 'ALL');
    } else {
      setActivePage('COLLECTIONS', undefined, nextCat);
    }
  };

  const handleHeaderSearch = (query: string) => {
    const trimmed = query.trim();
    setShopSearchQuery(trimmed);
    setSelectedShopCategory('ALL');
    setSelectedCollectionSlug('');
    setActivePageState('SEARCH');
    if (typeof window !== 'undefined') {
      const targetUrl = trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search';
      window.history.pushState({ page: 'SEARCH', search: trimmed }, '', targetUrl);
      applyClientSeo({
        ...PUBLIC_SEO_META.SEARCH,
        title: trimmed ? `Search: ${trimmed} | Giriraj City Garments` : PUBLIC_SEO_META.SEARCH.title,
        canonicalPath: '/search',
        robots: 'noindex, nofollow',
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPolicy = (slug: string) => {
    setPolicySlug(slug);
    setActivePageState('POLICY');
    if (typeof window !== 'undefined') {
      const targetUrl = `/policies/${encodeURIComponent(slug)}`;
      window.history.pushState({ page: 'POLICY', policySlug: slug }, '', targetUrl);
      applyClientSeo({
        ...PUBLIC_SEO_META.POLICY,
        canonicalPath: targetUrl,
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && initialRoute.redirectTo && window.location.pathname !== initialRoute.redirectTo) {
      window.history.replaceState({}, '', initialRoute.redirectTo);
    }
    const onPopState = () => {
      const next = parsePublicRoute(window.location.pathname);
      setActivePageState(next.page);
      if (next.productId) setSelectedProductId(next.productId);
      setSelectedShopCategory(next.category || 'ALL');
      if (next.orderId) setTrackingOrderId(next.orderId);
      setTailoringStepSlug(next.tailoringStep);
      setDesignSection((next.designSection as any) || 'create');
      setDesignId(next.designId);
      setAccountSection(next.accountSection || 'profile');
      if (next.policySlug) setPolicySlug(next.policySlug);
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
  const [loggedInCustomer, setLoggedInCustomerState] = useState<CustomerRecord | null>(null);
  const setLoggedInCustomer = (cust: CustomerRecord | null) => {
    setLoggedInCustomerState(cust);
    try {
      if (cust?.customerId) localStorage.setItem('gcg_customer_hint', '1');
      else localStorage.removeItem('gcg_customer_hint');
    } catch {}
  };

  useEffect(() => {
    let active = true;
    const hasHint = (() => {
      try {
        return localStorage.getItem('gcg_customer_hint') === '1';
      } catch {
        return false;
      }
    })();
    if (!hasHint) return;
    fetch('/api/customer/profile', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d?.ok || !d.customer) return;
        const c = d.customer;
        setLoggedInCustomer({
          customerId: c.customerId,
          customerName: c.customerName,
          primaryPhone: c.primaryPhone,
          relationshipType: 'None',
          husbandName: '',
          fatherName: '',
          secondaryPhone: '',
          additionalPhones: [],
          doorNo: c.doorNo || '',
          street: c.street || '',
          areaLocation: c.areaLocation || '',
          city: c.city || '',
          state: c.state || '',
          pinCode: c.pinCode || '',
          fullAddress: c.fullAddress || '',
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const mergedForCustomerRef = useRef<string | null>(null);
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('gcg_public_wishlist_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      try {
        localStorage.setItem('gcg_public_wishlist_v1', JSON.stringify(next));
      } catch {}
      if (loggedInCustomer?.customerId) {
        if (exists) {
          fetch(`/api/customer/wishlist/${encodeURIComponent(productId)}`, {
            method: 'DELETE',
            credentials: 'include',
          }).catch(() => {});
        } else {
          fetch('/api/customer/wishlist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ productId }),
          }).catch(() => {});
        }
      }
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

  const syncCartToServer = (itemsToSync: CartEntry[]) => {
    if (!loggedInCustomer?.customerId) return;
    const payloadItems = itemsToSync.map((entry) => {
      const skuMatch = String(entry.notes || '').match(/SKU:\s*([^·\n]+)/i);
      const sizeMatch = String(entry.notes || '').match(/Size:\s*([^·\n]+)/i);
      const colorMatch = String(entry.notes || '').match(/Colou?r:\s*([^·\n]+)/i);
      return {
        productId: entry.item.id,
        variantSku: skuMatch ? skuMatch[1].trim() : '',
        quantity: Number(entry.quantity || 1),
        size: sizeMatch ? sizeMatch[1].trim() : 'Standard',
        color: colorMatch ? colorMatch[1].trim() : '',
      };
    });
    fetch('/api/cart/sync', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ items: payloadItems }),
    }).catch(() => {});
  };

  const updateCart = (updater: (prev: CartEntry[]) => CartEntry[]) => {
    setCart((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem('gcg_public_cart_v1', JSON.stringify(next));
      } catch {}
      syncCartToServer(next);
      return next;
    });
  };

  useEffect(() => {
    const customerId = loggedInCustomer?.customerId;
    if (!customerId) {
      mergedForCustomerRef.current = null;
      return;
    }
    if (mergedForCustomerRef.current === customerId) return;
    mergedForCustomerRef.current = customerId;

    const payloadItems = cart.map((entry) => {
      const sizeMatch = String(entry.notes || '').match(/Size:\s*([^·\n]+)/i);
      const colorMatch = String(entry.notes || '').match(/Color:\s*([^·\n]+)/i);
      return {
        productId: entry.item.id,
        quantity: Number(entry.quantity || 1),
        size: sizeMatch ? sizeMatch[1].trim() : 'Standard',
        color: colorMatch ? colorMatch[1].trim() : '',
      };
    });

    fetch('/api/cart/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      cache: 'no-store',
      body: JSON.stringify({ items: payloadItems }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.ok || !Array.isArray(data.items) || data.items.length === 0) return;
        updateCart((prev) => {
          const existingIds = new Set(prev.map((e) => e.item.id));
          const additions: CartEntry[] = [];
          for (const srv of data.items) {
            if (!srv?.productId || existingIds.has(srv.productId)) continue;
            additions.push({
              item: {
                id: srv.productId,
                name: srv.name || 'Garment',
                category: 'Ready-to-Wear',
                description: '',
                customizable: true,
                sizes: [srv.size || 'Standard'],
                fabricNote: '',
                price: Number(srv.unitPrice || 0),
                imageUrl: srv.imageUrl || '',
              },
              quantity: Math.max(1, Number(srv.quantity || 1)),
              notes: srv.size && srv.size !== 'Standard' ? `Size: ${srv.size}${srv.color ? ` · Color: ${srv.color}` : ''}` : undefined,
            });
          }
          return additions.length > 0 ? [...prev, ...additions] : prev;
        });
      })
      .catch(() => {});

    // Hydrate DB-backed customer wishlist and push any local guest wishlist items
    fetch('/api/customer/wishlist', { credentials: 'include', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.ok || !Array.isArray(data.productIds)) return;
        const serverIds: string[] = data.productIds;
        setWishlist((prev) => {
          const merged = Array.from(new Set([...serverIds, ...prev]));
          const toPush = prev.filter((id) => !serverIds.includes(id));
          toPush.forEach((productId) => {
            fetch('/api/customer/wishlist', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ productId }),
            }).catch(() => {});
          });
          try {
            localStorage.setItem('gcg_public_wishlist_v1', JSON.stringify(merged));
          } catch {}
          return merged;
        });
      })
      .catch(() => {});
  }, [loggedInCustomer?.customerId]);

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('gcg_recently_viewed_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const mergeCartItem = (prev: CartEntry[], item: CatalogItem, notes?: string, quantity = 1): CartEntry[] => {
    const cleanNote = (notes || '').trim();
    const idx = prev.findIndex((e) => e.item.id === item.id && (e.notes || '').trim() === cleanNote);
    if (idx >= 0) {
      return prev.map((e, i) => (i === idx ? { ...e, quantity: (e.quantity || 1) + quantity } : e));
    }
    return [...prev, { item, quantity, notes: cleanNote || undefined }];
  };

  const handleAddToCart = (item: CatalogItem, notes?: string, quantity = 1) => {
    updateCart((prev) => mergeCartItem(prev, item, notes, quantity));
    setCartDrawerOpen(true);
  };

  const handleBuyNow = (item: CatalogItem, notes?: string, quantity = 1) => {
    updateCart((prev) => mergeCartItem(prev, item, notes, quantity));
    setActivePage('CHECKOUT');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProduct = (productId: string) => {
    if (!productId) {
      setActivePage('SHOP');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setRecentlyViewedIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 8);
      try {
        localStorage.setItem('gcg_recently_viewed_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
    setSelectedProductId(productId);
    setActivePage('PRODUCT', productId);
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

  const activeAnnouncement = (cmsPublic?.announcements || []).find(
    (a) => a && a.active !== false && a.isActive !== false && String(a.text || a.message || '').trim().length > 0
  );

  return (
    <div className="luxury-root min-h-screen flex flex-col bg-[#FFFDF7] text-[#080808]">
      {activeAnnouncement && (
        <div
          role="region"
          aria-label="Store announcement"
          className="bg-[#111111] text-[#E8CC86] text-xs font-medium text-center px-4 py-2 border-b border-[#2C2C2C]"
        >
          <span>{activeAnnouncement.text || activeAnnouncement.message}</span>
        </div>
      )}
      <PublicHeader
        activePage={activePage}
        onNavigate={setActivePage}
        onSelectCategory={handleSelectShopCategory}
        onSearch={handleHeaderSearch}
        onOpenProduct={handleOpenProduct}
        onOpenCollection={(slug) => {
          const matchedCat = slugToCategory(slug);
          if (matchedCat) {
            handleSelectShopCategory(matchedCat);
            return;
          }
          setSelectedCollectionSlug(slug);
          window.history.pushState({ page: 'COLLECTIONS', collectionSlug: slug }, '', `/collections/${encodeURIComponent(slug)}`);
          setActivePageState('COLLECTIONS');
        }}
        cartCount={cart.reduce((sum, entry) => sum + (Number(entry.quantity) || 1), 0)}
        onOpenCartDrawer={() => setCartDrawerOpen(true)}
        wishlistCount={wishlist.length}
        loggedInCustomerName={loggedInCustomer?.customerName}
        onOpenAdmin={onOpenAdmin}
      />

      <main className="flex-1">
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center bg-[#FFFDF7] text-sm font-luxury-serif tracking-wider text-[#080808]">
              Loading Giriraj City Garments...
            </div>
          }
        >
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
        ) : activePage === 'COLLECTIONS' && !selectedCollectionSlug && selectedShopCategory === 'ALL' ? (
          <CollectionsDirectoryPage
            onSelectCategory={handleSelectShopCategory}
            onOpenCollection={(slug) => {
              setSelectedCollectionSlug(slug);
              window.history.pushState({ page: 'COLLECTIONS', collectionSlug: slug }, '', `/collections/${encodeURIComponent(slug)}`);
              setActivePageState('COLLECTIONS');
            }}
            onBookTailoring={() => handleBookTailoring('Blouse')}
          />
        ) : (activePage === 'SHOP' || activePage === 'COLLECTIONS' || activePage === 'SEARCH') && (
          <ShopPage
            initialCategory={selectedShopCategory}
            initialSearch={shopSearchQuery}
            recentlyViewedIds={recentlyViewedIds}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
            onAddToCart={handleAddToCart}
            onBookTailoring={handleBookTailoring}
            onOpenProduct={handleOpenProduct}
          />
        )}
        {activePage === 'TAILORING' && tailoringStepSlug === 'appointment' && (
          <TailoringAppointmentPage
            loggedInCustomer={loggedInCustomer}
            onBack={() => {
              setTailoringStepSlug(undefined);
              if (typeof window !== 'undefined') {
                window.history.pushState({ page: 'TAILORING' }, '', '/custom-tailoring');
              }
            }}
          />
        )}
        {activePage === 'TAILORING' && tailoringStepSlug !== 'appointment' && (
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
            <KioskCustomTailoring
              publicOnlineMode
              loggedInCustomer={loggedInCustomer}
              initialStudioDesign={studioDesignConfig}
              initialFabricName={selectedTailoringFabric}
              onTrackOrder={handleTrackOrder}
              onBookAppointment={() => {
                setTailoringStepSlug('appointment');
                if (typeof window !== 'undefined') {
                  window.history.pushState({ page: 'TAILORING', tailoringStep: 'appointment' }, '', '/custom-tailoring/appointment');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenMyTailoring={(reqId) => {
                setAccountSection('tailoring-requests');
                if (reqId) setTrackingOrderId(reqId);
                setActivePageState('ACCOUNT');
                if (typeof window !== 'undefined') {
                  const target = reqId
                    ? `/my-account/tailoring/${encodeURIComponent(reqId)}`
                    : '/my-account/tailoring';
                  window.history.pushState({ page: 'ACCOUNT', accountSection: 'tailoring-requests', orderId: reqId }, '', target);
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        )}
        {activePage === 'DESIGN_STUDIO' && (
          <DesignStudioPage
            initialSection={designSection}
            initialDesignId={designId}
            loggedInCustomer={loggedInCustomer}
            onNavigateAccount={() => setActivePage('ACCOUNT')}
            onSectionChange={(section, dId) => {
              if (typeof window !== 'undefined') {
                const target = dId ? `/design-studio/${encodeURIComponent(dId)}` : `/design-studio/${section}`;
                if (window.location.pathname !== target) {
                  window.history.replaceState({ page: 'DESIGN_STUDIO', designSection: section }, '', target);
                }
              }
            }}
            onProceedToTailoring={(config) => {
              setStudioDesignConfig(config);
              setTailoringCategory(config.garmentCategory || config.garmentName || 'Blouse');
              setActivePage('TAILORING');
            }}
          />
        )}
        {activePage === 'WISHLIST' && (
          <WishlistPage
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
            onAddToCart={handleAddToCart}
            onOpenProduct={handleOpenProduct}
            onNavigateShop={() => setActivePage('SHOP')}
            onBookTailoring={() => handleBookTailoring('Blouse')}
          />
        )}
        {activePage === 'POLICY' && (
          <PolicyPage
            policySlug={policySlug}
            onSelectPolicy={handleOpenPolicy}
            onNavigateContact={() => setActivePage('CONTACT')}
          />
        )}
        {activePage === 'TRACKING' && <OrderTrackingPage initialOrderId={trackingOrderId} />}
        {activePage === 'ACCOUNT' && (
          <CustomerAccountPage
            initialSection={accountSection}
            initialOrderId={trackingOrderId}
            loggedInCustomer={loggedInCustomer}
            onLogin={setLoggedInCustomer}
            onLogout={async () => {
              await fetch('/api/auth/customer/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
              setLoggedInCustomer(null);
            }}
            onTrackOrder={handleTrackOrder}
            onSectionChange={(section) => {
              setAccountSection(section);
              if (typeof window !== 'undefined') {
                const target =
                  section === 'profile'
                    ? '/account'
                    : section === 'tailoring-requests'
                      ? '/my-account/tailoring'
                      : section === 'designs'
                        ? '/my-account/saved-designs'
                        : section === 'measurements'
                          ? '/my-account/measurements'
                          : `/account/${section}`;
                if (window.location.pathname !== target) {
                  window.history.pushState({ page: 'ACCOUNT', accountSection: section }, '', target);
                }
              }
            }}
            onOpenDesignStudio={() => setActivePage('DESIGN_STUDIO')}
            onOpenTailoring={(garmentName) => {
              if (garmentName) setTailoringCategory(garmentName);
              setTailoringStepSlug('select-garment');
              setActivePageState('TAILORING');
              if (typeof window !== 'undefined') {
                window.history.pushState({ page: 'TAILORING', tailoringStep: 'select-garment' }, '', '/custom-tailoring/select-garment');
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenWishlist={() => setActivePage('WISHLIST')}
            wishlistCount={wishlist.length}
          />
        )}
        {activePage === 'BULK' && <BulkEnquiryPage />}
        {activePage === 'ABOUT' && <AboutPage />}
        {activePage === 'CONTACT' && <ContactPage />}
        {activePage === 'FAQ' && <FAQPage onNavigate={setActivePage} />}
        {activePage === 'FABRICS' && (
          <PublicFabricsPage
            onBookWithFabric={(fabricName) => {
              setSelectedTailoringFabric(fabricName);
              setActivePage('TAILORING');
            }}
            onNavigateShop={() => setActivePage('SHOP')}
          />
        )}
        {activePage === 'OFFERS' && (
          <PublicOffersPage
            onNavigateShop={() => setActivePage('SHOP')}
            onBookTailoring={() => handleBookTailoring('Blouse')}
          />
        )}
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
            initialStep={checkoutStep}
            cart={cart}
            loggedInCustomer={loggedInCustomer}
            onClearCart={() => updateCart(() => [])}
            onBackToCart={() => setActivePage('CART')}
            onTrackOrder={handleTrackOrder}
            onStepChange={(step) => {
              setCheckoutStep(step);
              if (typeof window !== 'undefined') {
                const target = step === 'details' ? '/checkout' : `/checkout/${step}`;
                if (window.location.pathname !== target) {
                  window.history.replaceState({ page: 'CHECKOUT', checkoutStep: step }, '', target);
                }
              }
            }}
          />
        )}
        {activePage === 'PRODUCT' && selectedProductId ? (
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
        ) : activePage === 'PRODUCT' ? (
          <ShopPage
            initialCategory={selectedShopCategory}
            initialSearch={shopSearchQuery}
            recentlyViewedIds={recentlyViewedIds}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
            onAddToCart={handleAddToCart}
            onBookTailoring={handleBookTailoring}
            onOpenProduct={handleOpenProduct}
          />
        ) : null}
        </Suspense>
      </main>

      {cartDrawerOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      <PublicFooter
        onNavigate={setActivePage}
        onSelectCategory={handleSelectShopCategory}
        onOpenAccountOrders={() => {
          setAccountSection('orders');
          window.history.pushState({ page: 'ACCOUNT', section: 'orders' }, '', '/account/orders');
          setActivePageState('ACCOUNT');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenPolicy={handleOpenPolicy}
        onOpenAdmin={onOpenAdmin}
        websiteSettings={cmsPublic?.websiteSettings || null}
      />
      <Suspense fallback={null}>
        <PublicAssistantWidget
          onNavigatePath={(targetPath) => {
            const parsed = parsePublicRoute(targetPath);
            if (parsed.policySlug) {
              handleOpenPolicy(parsed.policySlug);
              return;
            }
            setActivePage(parsed.page || 'SHOP');
          }}
        />
        <PwaInstallPrompt suppressBanner={activePage === 'CHECKOUT'} />
      </Suspense>
    </div>
  );
};
