import { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { CatalogProductModel } from '../models/CatalogProduct';

export const CANONICAL_ORIGIN = 'https://girirajcitygarments.com';

const COLLECTION_SLUGS: Record<string, { name: string; description: string }> = {
  'gagra-top': {
    name: 'Gagra Top Collection',
    description: 'Festive and bridal Gagra Top ensembles crafted with precision tailoring at Giriraj City Garments.',
  },
  'skirt-top': {
    name: 'Skirt Top Collection',
    description: 'Graceful flared Skirt Top sets designed for celebratory comfort and custom fit.',
  },
  'jean-top': {
    name: 'Jean Top Collection',
    description: 'Modern chic fusion Jean Tops tailored for everyday versatility.',
  },
  kurthi: {
    name: 'Kurthi Collection',
    description: 'Everyday and festive Indian Kurthis with custom-fit tailoring options.',
  },
  'short-top': {
    name: 'Short Top Collection',
    description: 'Contemporary fit Short Tops crafted from breathable fabrics.',
  },
  'long-top': {
    name: 'Long Top Collection',
    description: 'Flowing Long Top silhouettes combining heritage craft with modern comfort.',
  },
  'anarkali-frock': {
    name: 'Anarkali & Frock Collection',
    description: 'Royal floor-length Anarkalis and Frocks tailored to your exact measurements.',
  },
  saree: {
    name: 'Saree Collection',
    description: 'Classic silk and festive sarees paired with bespoke blouse tailoring.',
  },
};

export interface ServerRouteSeo {
  status: number;
  title: string;
  description: string;
  canonicalUrl: string;
  robots: 'index, follow' | 'noindex, nofollow';
  jsonLd?: Record<string, any>[];
}

const STATIC_PUBLIC_ROUTES: Record<string, Omit<ServerRouteSeo, 'status' | 'canonicalUrl'>> = {
  '/': {
    title: 'Giriraj City Garments | Indian Ethnic Wear & Custom Tailoring',
    description:
      'Discover thoughtfully designed Indian ethnic wear and personalised tailoring at Giriraj City Garments. Explore collections, customise your designs and experience a fit made for you.',
    robots: 'index, follow',
  },
  '/shop': {
    title: 'Shop Indian Ethnic & Fusion Wear | Giriraj City Garments',
    description:
      'Shop curated Indian women\'s fashion including Kurthis, Anarkalis, Sarees, Gagra Tops, Skirt Tops, and custom-tailored ensembles.',
    robots: 'index, follow',
  },
  '/collections': {
    title: 'Signature Collections | Giriraj City Garments',
    description:
      'Explore Giriraj City Garments signature collections: Gagra Top, Skirt Top, Jean Top, Kurthi, Short Top, Long Top, Anarkali & Frock, and Sarees.',
    robots: 'index, follow',
  },
  '/custom-tailoring': {
    title: 'Custom Tailoring & Guided Measurements | Giriraj City Garments',
    description:
      'Book guided bespoke tailoring with saved measurement profiles, transparent quotations, and milestone order tracking at Giriraj City Garments.',
    robots: 'index, follow',
  },
  '/design-studio': {
    title: 'Custom Design Studio | Giriraj City Garments',
    description:
      'Visualise and customise blouse, kurthi, and ethnic garment silhouettes, fabrics, colours, necklines, sleeves, and borders in the Giriraj Design Studio.',
    robots: 'index, follow',
  },
  '/about': {
    title: 'Our Story & Craftsmanship | Giriraj City Garments',
    description:
      'Learn about Giriraj City Garments heritage, precision Indian ladies tailoring, quality assurance, and bespoke craftsmanship.',
    robots: 'index, follow',
  },
  '/contact': {
    title: 'Contact Us | Giriraj City Garments',
    description:
      'Get in touch with Giriraj City Garments for custom tailoring consultations, garment measurements, and order support.',
    robots: 'index, follow',
  },
  '/bulk-enquiry': {
    title: 'Bulk & Boutique Enquiries | Giriraj City Garments',
    description:
      'Submit bulk, festive group, uniform, or boutique tailoring enquiries directly to Giriraj City Garments.',
    robots: 'index, follow',
  },
  '/faq': {
    title: 'Frequently Asked Questions | Giriraj City Garments',
    description:
      'Answers to common questions about Giriraj City Garments collections, custom blouse & kurthi tailoring, measurements, quotations, payments, and order tracking.',
    robots: 'index, follow',
  },
};

const PRIVATE_NON_INDEXABLE_PREFIXES = [
  '/admin',
  '/erp',
  '/staff',
  '/cart',
  '/checkout',
  '/account',
  '/track-order',
];

function escapeHtmlAttr(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function getPermanentRedirectTarget(req: Request): string | null {
  const clean = (req.path || '/').length > 1 ? req.path.replace(/\/+$/, '') : '/';
  const lower = clean.toLowerCase();

  if (req.hostname === 'www.girirajcitygarments.com') {
    return `${CANONICAL_ORIGIN}${req.originalUrl}`;
  }

  if (lower === '/tailoring') return '/custom-tailoring';
  if (lower === '/track') return '/track-order';
  if (lower.startsWith('/product/')) {
    const slug = clean.slice('/product/'.length);
    return `/products/${slug}`;
  }

  return null;
}

export async function resolveServerRouteSeo(
  reqPath: string,
  isDbConnected: boolean
): Promise<ServerRouteSeo> {
  const clean = reqPath.length > 1 ? reqPath.replace(/\/+$/, '') : '/';
  const lower = clean.toLowerCase();

  if (STATIC_PUBLIC_ROUTES[lower]) {
    const meta = STATIC_PUBLIC_ROUTES[lower];
    return {
      status: 200,
      ...meta,
      canonicalUrl: `${CANONICAL_ORIGIN}${lower === '/' ? '/' : lower}`,
    };
  }

  if (lower.startsWith('/collections/')) {
    const slug = decodeURIComponent(lower.slice('/collections/'.length));
    const col = COLLECTION_SLUGS[slug];
    if (col) {
      return {
        status: 200,
        title: `${col.name} | Giriraj City Garments`,
        description: col.description,
        canonicalUrl: `${CANONICAL_ORIGIN}/collections/${slug}`,
        robots: 'index, follow',
      };
    }
  }

  if (lower.startsWith('/products/')) {
    const slugOrId = decodeURIComponent(clean.slice('/products/'.length));
    if (isDbConnected && slugOrId) {
      const product = await CatalogProductModel.findOne({
        $or: [{ slug: slugOrId }, { id: slugOrId }, { productId: slugOrId }],
        publicationStatus: 'PUBLISHED',
      }).lean();

      if (product) {
        const p: any = product;
        const pSlug = p.slug || p.id || slugOrId;
        const canonicalUrl = `${CANONICAL_ORIGIN}/products/${encodeURIComponent(pSlug)}`;
        const price = Number(p.basePrice || p.price || 0);
        const productJsonLd: Record<string, any> = {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: p.name,
          description: p.description || `${p.name} crafted by Giriraj City Garments.`,
          sku: p.sku || p.id || pSlug,
          brand: { '@type': 'Brand', name: 'Giriraj City Garments' },
          url: canonicalUrl,
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: price > 0 ? price : undefined,
            availability: 'https://schema.org/InStock',
            url: canonicalUrl,
          },
        };
        if (Array.isArray(p.images) && p.images[0]) {
          productJsonLd.image = p.images[0].startsWith('http')
            ? p.images[0]
            : `${CANONICAL_ORIGIN}${p.images[0]}`;
        }
        return {
          status: 200,
          title: `${p.name} | Giriraj City Garments`,
          description: (p.description || `${p.name} — bespoke Indian fashion by Giriraj City Garments.`).slice(0, 160),
          canonicalUrl,
          robots: 'index, follow',
          jsonLd: [productJsonLd],
        };
      }
    }

    if (slugOrId) {
      return {
        status: 200,
        title: `Product Details | Giriraj City Garments`,
        description: 'View craftsmanship, sizing, and custom-fit tailoring options at Giriraj City Garments.',
        canonicalUrl: `${CANONICAL_ORIGIN}/products/${encodeURIComponent(slugOrId)}`,
        robots: 'index, follow',
      };
    }
  }

  if (
    PRIVATE_NON_INDEXABLE_PREFIXES.some(
      (prefix) => lower === prefix || lower.startsWith(`${prefix}/`)
    )
  ) {
    return {
      status: 200,
      title: 'Giriraj City Garments',
      description: 'Giriraj City Garments account, checkout, or internal staff portal.',
      canonicalUrl: `${CANONICAL_ORIGIN}${lower}`,
      robots: 'noindex, nofollow',
    };
  }

  return {
    status: 404,
    title: 'Page Not Found (404) | Giriraj City Garments',
    description: 'The page you requested could not be found on Giriraj City Garments.',
    canonicalUrl: `${CANONICAL_ORIGIN}/404`,
    robots: 'noindex, nofollow',
  };
}

export async function generateDynamicSitemapXml(isDbConnected: boolean): Promise<string> {
  const today = new Date().toISOString().split('T')[0];
  const entries: { loc: string; lastmod: string; changefreq: string; priority: string }[] = [
    { loc: `${CANONICAL_ORIGIN}/`, lastmod: today, changefreq: 'weekly', priority: '1.0' },
    { loc: `${CANONICAL_ORIGIN}/shop`, lastmod: today, changefreq: 'daily', priority: '0.9' },
    { loc: `${CANONICAL_ORIGIN}/collections`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
    { loc: `${CANONICAL_ORIGIN}/custom-tailoring`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
    { loc: `${CANONICAL_ORIGIN}/design-studio`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
    { loc: `${CANONICAL_ORIGIN}/about`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
    { loc: `${CANONICAL_ORIGIN}/contact`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
    { loc: `${CANONICAL_ORIGIN}/bulk-enquiry`, lastmod: today, changefreq: 'monthly', priority: '0.6' },
    { loc: `${CANONICAL_ORIGIN}/faq`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
  ];

  for (const slug of Object.keys(COLLECTION_SLUGS)) {
    entries.push({
      loc: `${CANONICAL_ORIGIN}/collections/${slug}`,
      lastmod: today,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  if (isDbConnected) {
    try {
      const products = await CatalogProductModel.find({ publicationStatus: 'PUBLISHED' })
        .select('id slug updatedAt')
        .lean();
      for (const p of products as any[]) {
        const slug = p.slug || p.id;
        if (!slug) continue;
        const lastmod = p.updatedAt ? new Date(p.updatedAt).toISOString().split('T')[0] : today;
        entries.push({
          loc: `${CANONICAL_ORIGIN}/products/${encodeURIComponent(slug)}`,
          lastmod,
          changefreq: 'weekly',
          priority: '0.8',
        });
      }
    } catch {
      // Keep canonical static entries if DB query fails
    }
  }

  const urlsXml = entries
    .map(
      (e) =>
        `  <url><loc>${escapeHtmlAttr(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
}

export function generateRobotsTxt(): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /assets/',
    'Allow: /api/media/',
    'Disallow: /admin',
    'Disallow: /erp/',
    'Disallow: /staff/',
    'Disallow: /api/',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /account',
    'Disallow: /track-order',
    '',
    `Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`,
    '',
  ].join('\n');
}

export async function serveSpaWithSeo(
  req: Request,
  res: Response,
  distPath: string,
  isDbConnected: boolean
): Promise<void> {
  const indexPath = path.join(distPath, 'index.html');
  const seo = await resolveServerRouteSeo(req.path, isDbConnected);

  if (seo.robots === 'noindex, nofollow') {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }

  if (!fs.existsSync(indexPath)) {
    res.status(seo.status).send('Application build not found.');
    return;
  }

  let html = fs.readFileSync(indexPath, 'utf8');
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(seo.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtmlAttr(seo.canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtmlAttr(seo.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtmlAttr(seo.description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtmlAttr(seo.canonicalUrl)}" />`
  );

  const extraHeadTags = [
    `<meta name="robots" content="${seo.robots}" />`,
    ...(seo.jsonLd || []).map(
      (obj) => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`
    ),
  ].join('\n    ');

  html = html.replace('</head>', `    ${extraHeadTags}\n  </head>`);
  res.status(seo.status).type('html').send(html);
}
