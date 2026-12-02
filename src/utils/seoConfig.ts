import { PublicPage } from '../public-site/PublicHeader';

export const CANONICAL_ORIGIN = 'https://girirajcitygarments.com';
export const BRAND_NAME = 'Giriraj City Garments';
export const BRAND_SLOGAN = 'YOUR STYLE. YOUR FIT. YOUR COMFORT. OUR SATISFACTION.';

export interface CollectionDef {
  slug: string;
  category: string;
  title: string;
  description: string;
}

export const COLLECTION_DEFS: CollectionDef[] = [
  {
    slug: 'gagra-top',
    category: 'Gagra Top',
    title: 'Gagra Top Collection',
    description: 'Festive and bridal Gagra Top ensembles crafted with precision tailoring at Giriraj City Garments.',
  },
  {
    slug: 'skirt-top',
    category: 'Skirt Top',
    title: 'Skirt Top Collection',
    description: 'Graceful flared Skirt Top sets designed for celebratory comfort and custom fit.',
  },
  {
    slug: 'jean-top',
    category: 'Jean Top',
    title: 'Jean Top Collection',
    description: 'Modern chic fusion Jean Tops tailored for everyday versatility.',
  },
  {
    slug: 'kurthi',
    category: 'Kurthi',
    title: 'Kurthi Collection',
    description: 'Everyday and festive Indian Kurthis with custom-fit tailoring options.',
  },
  {
    slug: 'short-top',
    category: 'Short Top',
    title: 'Short Top Collection',
    description: 'Contemporary fit Short Tops crafted from breathable fabrics.',
  },
  {
    slug: 'long-top',
    category: 'Long Top',
    title: 'Long Top Collection',
    description: 'Flowing Long Top silhouettes combining heritage craft with modern comfort.',
  },
  {
    slug: 'anarkali-frock',
    category: 'Anarkali / Frock',
    title: 'Anarkali & Frock Collection',
    description: 'Royal floor-length Anarkalis and Frocks tailored to your exact measurements.',
  },
  {
    slug: 'saree',
    category: 'Saree',
    title: 'Saree Collection',
    description: 'Classic silk and festive sarees paired with bespoke blouse tailoring.',
  },
];

export function categoryToSlug(category: string): string {
  const found = COLLECTION_DEFS.find(
    (c) => c.category.toLowerCase() === String(category || '').trim().toLowerCase()
  );
  if (found) return found.slug;
  return String(category || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function slugToCategory(slug: string): string | null {
  const clean = String(slug || '').trim().toLowerCase();
  const found = COLLECTION_DEFS.find((c) => c.slug === clean);
  return found ? found.category : null;
}

export const PUBLIC_PAGE_PATHS: Record<PublicPage, string> = {
  HOME: '/',
  SHOP: '/shop',
  COLLECTIONS: '/collections',
  PRODUCT: '/products',
  DESIGN_STUDIO: '/design-studio',
  TAILORING: '/custom-tailoring',
  TRACKING: '/track-order',
  BULK: '/bulk-enquiry',
  ABOUT: '/about',
  CONTACT: '/contact',
  FAQ: '/faq',
  ACCOUNT: '/account',
  CART: '/cart',
  CHECKOUT: '/checkout',
  NOT_FOUND: '/404',
};

export interface RouteSeoMeta {
  title: string;
  description: string;
  canonicalPath: string;
  robots: 'index, follow' | 'noindex, nofollow';
  breadcrumbs?: { name: string; path: string }[];
}

export const PUBLIC_SEO_META: Record<PublicPage, RouteSeoMeta> = {
  HOME: {
    title: 'Giriraj City Garments | Indian Ethnic Wear & Custom Tailoring',
    description:
      'Discover thoughtfully designed Indian ethnic wear and personalised tailoring at Giriraj City Garments. Explore collections, customise your designs and experience a fit made for you.',
    canonicalPath: '/',
    robots: 'index, follow',
  },
  SHOP: {
    title: 'Shop Indian Ethnic & Fusion Wear | Giriraj City Garments',
    description:
      'Shop curated Indian women\'s fashion including Kurthis, Anarkalis, Sarees, Gagra Tops, Skirt Tops, and custom-tailored ensembles.',
    canonicalPath: '/shop',
    robots: 'index, follow',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Shop', path: '/shop' },
    ],
  },
  COLLECTIONS: {
    title: 'Signature Collections | Giriraj City Garments',
    description:
      'Explore Giriraj City Garments signature collections: Gagra Top, Skirt Top, Jean Top, Kurthi, Short Top, Long Top, Anarkali & Frock, and Sarees.',
    canonicalPath: '/collections',
    robots: 'index, follow',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Collections', path: '/collections' },
    ],
  },
  PRODUCT: {
    title: 'Product Details | Giriraj City Garments',
    description:
      'Detailed craftsmanship, sizing, fabric specifications, and custom-fit tailoring options at Giriraj City Garments.',
    canonicalPath: '/products',
    robots: 'index, follow',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Shop', path: '/shop' },
      { name: 'Product', path: '/products' },
    ],
  },
  DESIGN_STUDIO: {
    title: 'Custom Design Studio | Giriraj City Garments',
    description:
      'Visualise and customise blouse, kurthi, and ethnic garment silhouettes, fabrics, colours, necklines, sleeves, and borders in the Giriraj Design Studio.',
    canonicalPath: '/design-studio',
    robots: 'index, follow',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Design Studio', path: '/design-studio' },
    ],
  },
  TAILORING: {
    title: 'Custom Tailoring & Guided Measurements | Giriraj City Garments',
    description:
      'Book guided bespoke tailoring with saved measurement profiles, transparent quotations, and milestone order tracking at Giriraj City Garments.',
    canonicalPath: '/custom-tailoring',
    robots: 'index, follow',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Custom Tailoring', path: '/custom-tailoring' },
    ],
  },
  TRACKING: {
    title: 'Track Your Order | Giriraj City Garments',
    description: 'Check live cutting, stitching, quality control, and dispatch milestones for your Giriraj City Garments order.',
    canonicalPath: '/track-order',
    robots: 'noindex, nofollow',
  },
  BULK: {
    title: 'Bulk & Boutique Enquiries | Giriraj City Garments',
    description:
      'Submit bulk, festive group, uniform, or boutique tailoring enquiries directly to Giriraj City Garments.',
    canonicalPath: '/bulk-enquiry',
    robots: 'index, follow',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Bulk Enquiry', path: '/bulk-enquiry' },
    ],
  },
  ABOUT: {
    title: 'Our Story & Craftsmanship | Giriraj City Garments',
    description:
      'Learn about Giriraj City Garments heritage, precision Indian ladies tailoring, quality assurance, and bespoke craftsmanship.',
    canonicalPath: '/about',
    robots: 'index, follow',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Our Story', path: '/about' },
    ],
  },
  CONTACT: {
    title: 'Contact Us | Giriraj City Garments',
    description:
      'Get in touch with Giriraj City Garments for custom tailoring consultations, garment measurements, and order support.',
    canonicalPath: '/contact',
    robots: 'index, follow',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Contact', path: '/contact' },
    ],
  },
  FAQ: {
    title: 'Frequently Asked Questions | Giriraj City Garments',
    description:
      'Answers to common questions about Giriraj City Garments collections, custom blouse & kurthi tailoring, measurements, quotations, payments, and order tracking.',
    canonicalPath: '/faq',
    robots: 'index, follow',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'FAQ', path: '/faq' },
    ],
  },
  ACCOUNT: {
    title: 'Customer Account & Orders | Giriraj City Garments',
    description: 'Manage your Giriraj City Garments profile, saved measurements, and order history.',
    canonicalPath: '/account',
    robots: 'noindex, nofollow',
  },
  CART: {
    title: 'Shopping Bag | Giriraj City Garments',
    description: 'Review your selected garments and proceed to checkout.',
    canonicalPath: '/cart',
    robots: 'noindex, nofollow',
  },
  CHECKOUT: {
    title: 'Secure Checkout | Giriraj City Garments',
    description: 'Complete your Giriraj City Garments order securely.',
    canonicalPath: '/checkout',
    robots: 'noindex, nofollow',
  },
  NOT_FOUND: {
    title: 'Page Not Found (404) | Giriraj City Garments',
    description: 'The page you requested could not be found on Giriraj City Garments.',
    canonicalPath: '/404',
    robots: 'noindex, nofollow',
  },
};

export interface ParsedPublicRoute {
  page: PublicPage;
  productId?: string;
  collectionSlug?: string;
  category?: string;
  orderId?: string;
}

export function parsePublicRoute(pathname: string): ParsedPublicRoute {
  const raw = pathname || '/';
  const clean = raw.length > 1 ? raw.replace(/\/+$/, '') : '/';
  const lower = clean.toLowerCase();

  if (lower === '/' || lower === '/home') return { page: 'HOME' };
  if (lower === '/shop') return { page: 'SHOP' };
  if (lower === '/collections') return { page: 'COLLECTIONS' };

  if (lower.startsWith('/collections/')) {
    const slug = decodeURIComponent(clean.slice('/collections/'.length));
    const cat = slugToCategory(slug);
    if (cat) {
      return { page: 'COLLECTIONS', collectionSlug: slug.toLowerCase(), category: cat };
    }
    return { page: 'NOT_FOUND' };
  }

  if (lower.startsWith('/products/') || lower.startsWith('/product/')) {
    const prefix = lower.startsWith('/products/') ? '/products/' : '/product/';
    const productId = decodeURIComponent(clean.slice(prefix.length));
    if (productId) return { page: 'PRODUCT', productId };
    return { page: 'NOT_FOUND' };
  }

  if (lower === '/custom-tailoring' || lower === '/tailoring') return { page: 'TAILORING' };
  if (lower === '/design-studio') return { page: 'DESIGN_STUDIO' };
  if (lower === '/track-order' || lower === '/track') return { page: 'TRACKING' };
  if (lower === '/bulk-enquiry') return { page: 'BULK' };
  if (lower === '/about') return { page: 'ABOUT' };
  if (lower === '/contact') return { page: 'CONTACT' };
  if (lower === '/faq') return { page: 'FAQ' };
  if (lower === '/cart') return { page: 'CART' };
  if (lower === '/checkout') return { page: 'CHECKOUT' };

  if (lower === '/account' || lower === '/account/orders') {
    return { page: 'ACCOUNT' };
  }
  if (lower.startsWith('/account/orders/')) {
    const orderId = decodeURIComponent(clean.slice('/account/orders/'.length));
    return { page: 'ACCOUNT', orderId };
  }

  return { page: 'NOT_FOUND' };
}

export const ERP_MODULE_PATHS: Record<string, string> = {
  OVERVIEW: '/erp/dashboard',
  FRONT_DESK: '/erp/front-desk',
  CUSTOMERS: '/erp/customers',
  ORDERS: '/erp/orders',
  ONLINE_ORDERS: '/erp/online-orders',
  ECOMMERCE: '/erp/products',
  INVENTORY: '/erp/inventory',
  CUTTING_DEPT: '/erp/cutting',
  STITCHING_DEPT: '/erp/stitching',
  TAILORS: '/erp/tailors',
  QC_DEPT: '/erp/qc',
  DISPATCH_DEPT: '/erp/dispatch',
  ACCOUNTS: '/erp/accounts',
  REPORTS: '/erp/reports',
  BRANCHES: '/erp/branches',
  ACTIVITY_LOGS: '/erp/activity-logs',
  SETTINGS: '/erp/settings',
};

export function isErpPathname(pathname: string, search = ''): boolean {
  const lower = (pathname || '').toLowerCase();
  const params = new URLSearchParams(search);
  return (
    params.get('portal') === 'admin' ||
    lower === '/admin' ||
    lower.startsWith('/admin/') ||
    lower === '/staff/login' ||
    lower === '/erp' ||
    lower.startsWith('/erp/')
  );
}

export function pathnameToErpModule(pathname: string): string | null {
  const clean = (pathname || '').toLowerCase().replace(/\/+$/, '');
  for (const [mod, p] of Object.entries(ERP_MODULE_PATHS)) {
    if (clean === p) return mod;
  }
  return null;
}

export function applyClientSeo(meta: RouteSeoMeta, extraJsonLd?: Record<string, any> | null): void {
  if (typeof document === 'undefined') return;
  document.title = meta.title;

  const setMeta = (selector: string, attrName: string, attrVal: string, content: string) => {
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attrName, attrVal);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  const canonicalUrl = `${CANONICAL_ORIGIN}${meta.canonicalPath === '/' ? '/' : meta.canonicalPath}`;

  setMeta('meta[name="description"]', 'name', 'description', meta.description);
  setMeta('meta[name="robots"]', 'name', 'robots', meta.robots);
  setMeta('meta[property="og:title"]', 'property', 'og:title', meta.title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', meta.description);
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', meta.title);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', meta.description);

  let canonicalLink = document.querySelector('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', canonicalUrl);

  const graphs: Record<string, any>[] = [];
  if (meta.breadcrumbs && meta.breadcrumbs.length > 0) {
    graphs.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: meta.breadcrumbs.map((b, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: b.name,
        item: `${CANONICAL_ORIGIN}${b.path === '/' ? '/' : b.path}`,
      })),
    });
  }
  if (extraJsonLd) {
    graphs.push(extraJsonLd);
  }

  let scriptEl = document.getElementById('gcg-route-jsonld');
  if (graphs.length > 0) {
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'gcg-route-jsonld';
      scriptEl.setAttribute('type', 'application/ld+json');
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(graphs.length === 1 ? graphs[0] : graphs);
  } else if (scriptEl) {
    scriptEl.remove();
  }
}
