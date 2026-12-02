import { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { getPrisma } from '../prisma';
import { GCG_FAQ_ITEMS } from '../../src/data/faqItems';

export const CANONICAL_ORIGIN = 'https://girirajcitygarments.com';

const COLLECTION_SLUGS: Record<string, { name: string; category: string; description: string }> = {
  'gagra-top': {
    name: 'Gagra Top Collection',
    category: 'Gagra Top',
    description: 'Festive and bridal Gagra Top ensembles crafted with precision tailoring at Giriraj City Garments.',
  },
  'skirt-top': {
    name: 'Skirt Top Collection',
    category: 'Skirt Top',
    description: 'Graceful flared Skirt Top sets designed for celebratory comfort and custom fit.',
  },
  'jean-top': {
    name: 'Jean Top Collection',
    category: 'Jean Top',
    description: 'Modern chic fusion Jean Tops tailored for everyday versatility.',
  },
  kurthi: {
    name: 'Kurthi Collection',
    category: 'Kurthi',
    description: 'Everyday and festive Indian Kurthis with custom-fit tailoring options.',
  },
  'short-top': {
    name: 'Short Top Collection',
    category: 'Short Top',
    description: 'Contemporary fit Short Tops crafted from breathable fabrics.',
  },
  'long-top': {
    name: 'Long Top Collection',
    category: 'Long Top',
    description: 'Flowing Long Top silhouettes combining heritage craft with modern comfort.',
  },
  'anarkali-frock': {
    name: 'Anarkali & Frock Collection',
    category: 'Anarkali / Frock',
    description: 'Royal floor-length Anarkalis and Frocks tailored to your exact measurements.',
  },
  saree: {
    name: 'Saree Collection',
    category: 'Saree',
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
  ssrRootHtml: string;
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildBreadcrumbJsonLd(items: Array<{ name: string; path: string }>): Record<string, any> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${CANONICAL_ORIGIN}${item.path}`,
    })),
  };
}

function buildBreadcrumbNavHtml(items: Array<{ name: string; path: string }>): string {
  if (!items || items.length === 0) return '';
  const links = items
    .map((item, idx) =>
      idx === items.length - 1
        ? `<span aria-current="page">${escapeHtml(item.name)}</span>`
        : `<a href="${escapeHtml(item.path)}">${escapeHtml(item.name)}</a>`
    )
    .join(' / ');
  return `<nav aria-label="Breadcrumb" style="font-size:0.85rem;color:#625C57;margin-bottom:12px;">${links}</nav>`;
}

function wrapSemanticPageShell(opts: {
  h1: string;
  eyebrow?: string;
  lead?: string;
  breadcrumbs?: Array<{ name: string; path: string }>;
  bodySectionsHtml: string;
  isPrivate?: boolean;
}): string {
  if (opts.isPrivate) {
    return [
      '<main style="max-width:720px;margin:48px auto;padding:0 24px;font-family:\'DM Sans\',sans-serif;">',
      `  <section><h1>${escapeHtml(opts.h1)}</h1><p>${escapeHtml(opts.lead || 'Loading secure Giriraj City Garments workspace...')}</p></section>`,
      '</main>',
    ].join('\n');
  }

  const headerHtml = [
    '<header style="padding:16px 24px;border-bottom:1px solid #DED5CA;display:flex;justify-content:space-between;align-items:center;font-family:\'DM Sans\',sans-serif;">',
    '  <a href="/" style="font-weight:700;color:#571B2A;text-decoration:none;">Giriraj City Garments</a>',
    '  <nav aria-label="Primary">',
    '    <a href="/shop">Shop</a> · ',
    '    <a href="/collections">Collections</a> · ',
    '    <a href="/custom-tailoring">Custom Tailoring</a> · ',
    '    <a href="/design-studio">Design Studio</a> · ',
    '    <a href="/about">Our Story</a> · ',
    '    <a href="/faq">FAQ</a> · ',
    '    <a href="/contact">Contact</a>',
    '  </nav>',
    '</header>',
  ].join('\n');

  const footerHtml = [
    '<footer style="margin-top:48px;padding:24px;border-top:1px solid #DED5CA;font-family:\'DM Sans\',sans-serif;font-size:0.85rem;color:#625C57;">',
    '  <p><strong>Giriraj City Garments</strong> — YOUR STYLE. YOUR FIT. YOUR COMFORT. OUR SATISFACTION.</p>',
    '  <nav aria-label="Footer">',
    '    <a href="/shop">Shop</a> · <a href="/collections">Collections</a> · <a href="/custom-tailoring">Custom Tailoring</a> · <a href="/design-studio">Design Studio</a> · <a href="/bulk-enquiry">Bulk Enquiry</a> · <a href="/faq">FAQ</a> · <a href="/contact">Contact</a>',
    '  </nav>',
    '</footer>',
  ].join('\n');

  return [
    headerHtml,
    '<main style="max-width:1120px;margin:32px auto;padding:0 24px;font-family:\'DM Sans\',sans-serif;line-height:1.6;">',
    opts.breadcrumbs ? buildBreadcrumbNavHtml(opts.breadcrumbs) : '',
    '  <section>',
    opts.eyebrow
      ? `    <p style="font-size:0.8rem;letter-spacing:0.16em;text-transform:uppercase;color:#B99A67;font-weight:600;">${escapeHtml(opts.eyebrow)}</p>`
      : '',
    `    <h1 style="font-family:'DM Serif Display',serif;font-size:2.2rem;color:#571B2A;">${escapeHtml(opts.h1)}</h1>`,
    opts.lead ? `    <p>${escapeHtml(opts.lead)}</p>` : '',
    '  </section>',
    opts.bodySectionsHtml,
    '</main>',
    footerHtml,
  ]
    .filter(Boolean)
    .join('\n');
}

function renderPublicProductCardsHtml(products: any[]): string {
  if (!products || products.length === 0) {
    return '<section><p>Browse our bespoke ethnic wear collections or customise your garment in the Design Studio.</p></section>';
  }
  const itemsHtml = products
    .map((p) => {
      const slug = p.slug || p.productId;
      const imgUrl = p.mainImage || (Array.isArray(p.images) ? p.images[0] : '') || '';
      const price = Number(p.price || 0);
      return [
        '<article style="border:1px solid #DED5CA;padding:16px;background:#FFFFFF;">',
        imgUrl
          ? `  <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.name)}" style="width:100%;max-height:240px;object-fit:cover;" />`
          : '',
        `  <h2><a href="/products/${encodeURIComponent(slug)}" style="color:#571B2A;text-decoration:none;">${escapeHtml(p.name)}</a></h2>`,
        `  <p style="font-size:0.85rem;color:#625C57;">${escapeHtml(p.category || 'Ethnic Wear')} · ₹${price.toLocaleString('en-IN')}</p>`,
        p.description ? `  <p>${escapeHtml(String(p.description).slice(0, 140))}</p>` : '',
        '</article>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  return `<section aria-label="Catalogue Products" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px;margin-top:24px;">\n${itemsHtml}\n</section>`;
}

const STATIC_PUBLIC_ROUTES: Record<
  string,
  {
    title: string;
    description: string;
    h1: string;
    eyebrow?: string;
    breadcrumbs?: Array<{ name: string; path: string }>;
    sectionsHtml: string;
  }
> = {
  '/': {
    title: 'Giriraj City Garments | Indian Ethnic Wear & Custom Tailoring',
    description:
      'Discover thoughtfully designed Indian ethnic wear and personalised tailoring at Giriraj City Garments. Explore collections, customise your designs and experience a fit made for you.',
    eyebrow: 'YOUR STYLE. YOUR FIT. YOUR COMFORT. OUR SATISFACTION.',
    h1: 'Indian Fashion, Thoughtfully Crafted and Tailored to You.',
    sectionsHtml: [
      '<section><h2>Explore Giriraj City Garments</h2><ul>',
      '  <li><a href="/shop"><strong>Shop Ready-to-Wear &amp; Ethnic Collections:</strong></a> Curated sarees, kurthis, anarkalis, and fusion sets.</li>',
      '  <li><a href="/custom-tailoring"><strong>Guided Custom Tailoring:</strong></a> Step-by-step garment selection, personal measurements, and milestone tracking.</li>',
      '  <li><a href="/design-studio"><strong>Interactive Design Studio:</strong></a> Customise silhouettes, necklines, sleeves, borders, and linings.</li>',
      '  <li><a href="/faq"><strong>Tailoring &amp; Ordering FAQ:</strong></a> Answers on custom blouse stitching, measurements, and delivery.</li>',
      '</ul></section>',
    ].join('\n'),
  },
  '/shop': {
    title: 'Shop Indian Ethnic & Fusion Wear | Giriraj City Garments',
    description:
      "Shop curated Indian women's fashion including Kurthis, Anarkalis, Sarees, Gagra Tops, Skirt Tops, and custom-tailored ensembles.",
    eyebrow: 'CURATED CATALOGUE',
    h1: 'Shop Ready-to-Wear & Custom Ethnic Wear',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Shop', path: '/shop' },
    ],
    sectionsHtml: '',
  },
  '/collections': {
    title: 'Signature Collections | Giriraj City Garments',
    description:
      'Explore Giriraj City Garments signature collections: Gagra Top, Skirt Top, Jean Top, Kurthi, Short Top, Long Top, Anarkali & Frock, and Sarees.',
    eyebrow: 'EIGHT GARMENT CATEGORIES',
    h1: 'Signature Indian Fashion Collections',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Collections', path: '/collections' },
    ],
    sectionsHtml: `<section aria-label="Collections List"><ul>\n${Object.entries(COLLECTION_SLUGS)
      .map(
        ([slug, info]) =>
          `  <li><a href="/collections/${slug}"><strong>${escapeHtml(info.name)}</strong></a> — ${escapeHtml(info.description)}</li>`
      )
      .join('\n')}\n</ul></section>`,
  },
  '/custom-tailoring': {
    title: 'Custom Tailoring & Guided Measurements | Giriraj City Garments',
    description:
      'Book guided bespoke tailoring with saved measurement profiles, transparent quotations, and milestone order tracking at Giriraj City Garments.',
    eyebrow: 'BESPOKE LADIES TAILORING',
    h1: 'Guided Custom Tailoring & Measurements',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Custom Tailoring', path: '/custom-tailoring' },
    ],
    sectionsHtml: [
      '<section><h2>How Guided Tailoring Works</h2><ol>',
      '  <li>Choose your garment category (Blouse, Kurthi, Saree, Anarkali, Gagra Top, or Skirt Top).</li>',
      '  <li>Select neckline, sleeve, lining, and custom fit preferences.</li>',
      '  <li>Enter body measurements in inches or centimetres or reuse your saved Customer Register profile.</li>',
      '  <li>Review your itemised quotation and track cutting, stitching, QC, and dispatch milestones.</li>',
      '</ol><p><a href="/design-studio">Open Interactive Design Studio</a> · <a href="/faq">Read Tailoring FAQ</a></p></section>',
    ].join('\n'),
  },
  '/design-studio': {
    title: 'Custom Design Studio | Giriraj City Garments',
    description:
      'Visualise and customise blouse, kurthi, and ethnic garment silhouettes, fabrics, colours, necklines, sleeves, and borders in the Giriraj Design Studio.',
    eyebrow: 'INTERACTIVE ATELIER',
    h1: 'Custom Garment Design Studio',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Design Studio', path: '/design-studio' },
    ],
    sectionsHtml: [
      '<section><h2>Design Your Silhouette</h2>',
      '<p>Customise front neck, back neck, sleeve style, sleeve length, border, lining, fabric, and colour with live front, back, and side previews before handing off directly to our master cutters and tailors.</p>',
      '<p><a href="/custom-tailoring">Proceed to Guided Tailoring</a> · <a href="/shop">Browse Ready-to-Wear</a></p></section>',
    ].join('\n'),
  },
  '/about': {
    title: 'Our Story & Craftsmanship | Giriraj City Garments',
    description:
      'Learn about Giriraj City Garments heritage, precision Indian ladies tailoring, quality assurance, and bespoke craftsmanship.',
    eyebrow: 'HERITAGE & CRAFTSMANSHIP',
    h1: 'Our Story & Tailoring Craftsmanship',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Our Story', path: '/about' },
    ],
    sectionsHtml: [
      '<section><h2>Crafted for Comfort and Fit</h2>',
      '<p>Giriraj City Garments combines heritage Indian ladies tailoring with structured quality control across cutting, stitching, finishing, and dispatch.</p>',
      '<p><a href="/collections">Explore Collections</a> · <a href="/contact">Contact Our Studio</a></p></section>',
    ].join('\n'),
  },
  '/contact': {
    title: 'Contact Us | Giriraj City Garments',
    description:
      'Get in touch with Giriraj City Garments for custom tailoring consultations, garment measurements, and order support.',
    eyebrow: 'CUSTOMER CARE',
    h1: 'Contact Giriraj City Garments',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Contact', path: '/contact' },
    ],
    sectionsHtml: [
      '<section><h2>Consultations & Order Support</h2>',
      '<p>Reach out for bespoke blouse and kurthi consultations, measurement guidance, or institutional bulk enquiries.</p>',
      '<p><a href="/bulk-enquiry">Submit a Bulk Enquiry</a> · <a href="/faq">View FAQ</a></p></section>',
    ].join('\n'),
  },
  '/bulk-enquiry': {
    title: 'Bulk & Boutique Enquiries | Giriraj City Garments',
    description:
      'Submit bulk, festive group, uniform, or boutique tailoring enquiries directly to Giriraj City Garments.',
    eyebrow: 'WHOLESALE & GROUP ORDERS',
    h1: 'Bulk & Boutique Tailoring Enquiries',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Bulk Enquiry', path: '/bulk-enquiry' },
    ],
    sectionsHtml: [
      '<section><h2>Festive, Bridal Trousseau & Boutique Orders</h2>',
      '<p>Submit group stitching, uniform, or boutique production enquiries directly to our production desk with scheduled timelines.</p></section>',
    ].join('\n'),
  },
  '/faq': {
    title: 'Frequently Asked Questions | Giriraj City Garments',
    description:
      'Answers to common questions about Giriraj City Garments collections, custom blouse & kurthi tailoring, measurements, quotations, payments, and order tracking.',
    eyebrow: 'HELP & GUIDANCE',
    h1: 'Frequently Asked Questions',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'FAQ', path: '/faq' },
    ],
    sectionsHtml: `<section aria-label="FAQ List">\n${GCG_FAQ_ITEMS.map(
      (item) =>
        `  <article style="margin-bottom:16px;"><h2>${escapeHtml(item.q)}</h2><p>${escapeHtml(item.a)}</p></article>`
    ).join('\n')}\n</section>`,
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

export function getPermanentRedirectTarget(req: Request): string | null {
  const clean = (req.path || '/').length > 1 ? req.path.replace(/\/+$/, '') : '/';
  const lower = clean.toLowerCase();

  // Standardize www -> apex domain in production
  if (req.hostname === 'www.girirajcitygarments.com') {
    return `${CANONICAL_ORIGIN}${req.originalUrl}`;
  }

  // F-06: Permanently redirect legacy query-based admin portal entry to /staff/login
  if (clean === '/' && String(req.query?.portal || '').toLowerCase() === 'admin') {
    return '/staff/login';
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
    const jsonLd: Record<string, any>[] = [];
    if (meta.breadcrumbs) {
      jsonLd.push(buildBreadcrumbJsonLd(meta.breadcrumbs));
    }
    if (lower === '/faq') {
      jsonLd.push({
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
      });
    }

    let bodySectionsHtml = meta.sectionsHtml;
    if (lower === '/shop' && isDbConnected) {
      try {
        const prisma = getPrisma();
        const rows = await prisma.catalogProduct.findMany({
          where: {
            publicationStatus: 'PUBLISHED',
            isActive: true,
          },
          select: {
            productId: true,
            sku: true,
            name: true,
            categoryName: true,
            price: true,
            availability: true,
            mainImage: true,
            imagesJson: true,
            description: true,
          },
          orderBy: { updatedAt: 'desc' },
          take: 12,
        });
        const products = rows.map((p) => ({
          ...p,
          category: p.categoryName,
          price: Number(p.price),
          images: Array.isArray(p.imagesJson) ? p.imagesJson : [],
        }));
        bodySectionsHtml = renderPublicProductCardsHtml(products);
      } catch {
        bodySectionsHtml = renderPublicProductCardsHtml([]);
      }
    } else if (lower === '/shop') {
      bodySectionsHtml = renderPublicProductCardsHtml([]);
    }

    return {
      status: 200,
      title: meta.title,
      description: meta.description,
      canonicalUrl: `${CANONICAL_ORIGIN}${lower === '/' ? '/' : lower}`,
      robots: 'index, follow',
      jsonLd: jsonLd.length > 0 ? jsonLd : undefined,
      ssrRootHtml: wrapSemanticPageShell({
        eyebrow: meta.eyebrow,
        h1: meta.h1,
        lead: meta.description,
        breadcrumbs: meta.breadcrumbs,
        bodySectionsHtml,
      }),
    };
  }

  if (lower.startsWith('/collections/')) {
    const slug = decodeURIComponent(lower.slice('/collections/'.length));
    const col = COLLECTION_SLUGS[slug];
    if (col) {
      const breadcrumbs = [
        { name: 'Home', path: '/' },
        { name: 'Collections', path: '/collections' },
        { name: col.name, path: `/collections/${slug}` },
      ];
      let products: any[] = [];
      if (isDbConnected) {
        try {
          const prisma = getPrisma();
          const rows = await prisma.catalogProduct.findMany({
            where: {
              categoryName: col.category,
              publicationStatus: 'PUBLISHED',
              isActive: true,
            },
            select: {
              productId: true,
              sku: true,
              name: true,
              categoryName: true,
              price: true,
              availability: true,
              mainImage: true,
              imagesJson: true,
              description: true,
            },
            orderBy: { updatedAt: 'desc' },
            take: 12,
          });
          products = rows.map((p) => ({
            ...p,
            category: p.categoryName,
            price: Number(p.price),
            images: Array.isArray(p.imagesJson) ? p.imagesJson : [],
          }));
        } catch {
          products = [];
        }
      }
      return {
        status: 200,
        title: `${col.name} | Giriraj City Garments`,
        description: col.description,
        canonicalUrl: `${CANONICAL_ORIGIN}/collections/${slug}`,
        robots: 'index, follow',
        jsonLd: [buildBreadcrumbJsonLd(breadcrumbs)],
        ssrRootHtml: wrapSemanticPageShell({
          eyebrow: 'SIGNATURE COLLECTION',
          h1: col.name,
          lead: col.description,
          breadcrumbs,
          bodySectionsHtml: renderPublicProductCardsHtml(products),
        }),
      };
    }
  }

  if (lower.startsWith('/products/')) {
    const slugOrId = decodeURIComponent(clean.slice('/products/'.length));
    if (isDbConnected && slugOrId) {
      const prisma = getPrisma();
      const row = await prisma.catalogProduct.findFirst({
        where: {
          OR: [{ productId: slugOrId }, { sku: slugOrId }],
          publicationStatus: 'PUBLISHED',
          isActive: true,
        },
        include: { variants: true, gallery: { orderBy: { sortOrder: 'asc' } } },
      });
      const product = row
        ? {
            ...row,
            category: row.categoryName,
            price: Number(row.price),
            mrp: row.mrp ? Number(row.mrp) : undefined,
            images: Array.isArray(row.imagesJson) ? row.imagesJson : [],
            imageGallery: row.gallery,
          }
        : null;

      if (!product) {
        return {
          status: 404,
          title: 'Product Not Found (404) | Giriraj City Garments',
          description: 'The requested product could not be found or is no longer published.',
          canonicalUrl: `${CANONICAL_ORIGIN}/404`,
          robots: 'noindex, nofollow',
          ssrRootHtml: wrapSemanticPageShell({
            h1: 'Product Not Found',
            lead: 'This garment is unavailable or has been unpublished.',
            bodySectionsHtml: '<section><p><a href="/shop">Return to Shop</a></p></section>',
          }),
        };
      }

      const p: any = product;
      const pSlug = p.slug || p.productId || slugOrId;
      const canonicalUrl = `${CANONICAL_ORIGIN}/products/${encodeURIComponent(pSlug)}`;
      const price = Number(p.price || 0);
      const primaryImg = p.mainImage || (Array.isArray(p.images) ? p.images[0] : '') || '';
      const absoluteImg = primaryImg
        ? primaryImg.startsWith('http')
          ? primaryImg
          : `${CANONICAL_ORIGIN}${primaryImg}`
        : undefined;

      const catEntry = Object.entries(COLLECTION_SLUGS).find(
        ([, c]) => c.category.toLowerCase() === String(p.category || '').toLowerCase()
      );
      const breadcrumbs = [
        { name: 'Home', path: '/' },
        { name: 'Shop', path: '/shop' },
        ...(catEntry ? [{ name: catEntry[1].name, path: `/collections/${catEntry[0]}` }] : []),
        { name: p.name, path: `/products/${encodeURIComponent(pSlug)}` },
      ];

      const availabilitySchema =
        p.availability === 'OUT_OF_STOCK'
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock';

      const productJsonLd: Record<string, any> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: p.name,
        description: p.description || `${p.name} crafted by Giriraj City Garments.`,
        sku: p.sku || p.productId || pSlug,
        brand: { '@type': 'Brand', name: 'Giriraj City Garments' },
        url: canonicalUrl,
        offers: {
          '@type': 'Offer',
          priceCurrency: 'INR',
          price: price > 0 ? price : undefined,
          availability: availabilitySchema,
          url: canonicalUrl,
        },
      };
      if (absoluteImg) {
        productJsonLd.image = absoluteImg;
      }

      const variantsHtml =
        Array.isArray(p.variants) && p.variants.length > 0
          ? `<p><strong>Available Variants:</strong> ${p.variants
              .map((v: any) => `${escapeHtml(v.size)} (${escapeHtml(v.color || 'Standard')})`)
              .join(', ')}</p>`
          : '';

      const productBodyHtml = [
        '<article style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px;margin-top:24px;">',
        primaryImg
          ? `  <div><img src="${escapeHtml(primaryImg)}" alt="${escapeHtml(p.name)}" style="width:100%;max-width:440px;object-fit:cover;border:1px solid #DED5CA;" /></div>`
          : '',
        '  <div>',
        `    <p><strong>Category:</strong> ${escapeHtml(p.category || 'Ethnic Wear')}</p>`,
        `    <p><strong>Price:</strong> ₹${price.toLocaleString('en-IN')}</p>`,
        `    <p><strong>Availability:</strong> ${escapeHtml(String(p.availability || 'IN_STOCK').replace(/_/g, ' '))}</p>`,
        p.fabricNote ? `    <p><strong>Fabric &amp; Craft:</strong> ${escapeHtml(p.fabricNote)}</p>` : '',
        variantsHtml,
        '    <p><a href="/custom-tailoring">Request Custom Fit</a> · <a href="/shop">Back to Shop</a></p>',
        '  </div>',
        '</article>',
      ]
        .filter(Boolean)
        .join('\n');

      return {
        status: 200,
        title: `${p.name} | Giriraj City Garments`,
        description: (p.description || `${p.name} — bespoke Indian fashion by Giriraj City Garments.`).slice(0, 160),
        canonicalUrl,
        robots: 'index, follow',
        jsonLd: [productJsonLd, buildBreadcrumbJsonLd(breadcrumbs)],
        ssrRootHtml: wrapSemanticPageShell({
          eyebrow: p.category || 'SIGNATURE GARMENT',
          h1: p.name,
          lead: p.description || `${p.name} crafted by Giriraj City Garments.`,
          breadcrumbs,
          bodySectionsHtml: productBodyHtml,
        }),
      };
    }

    if (slugOrId) {
      const breadcrumbs = [
        { name: 'Home', path: '/' },
        { name: 'Shop', path: '/shop' },
        { name: 'Product Details', path: `/products/${encodeURIComponent(slugOrId)}` },
      ];
      return {
        status: 200,
        title: 'Product Details | Giriraj City Garments',
        description: 'View craftsmanship, sizing, and custom-fit tailoring options at Giriraj City Garments.',
        canonicalUrl: `${CANONICAL_ORIGIN}/products/${encodeURIComponent(slugOrId)}`,
        robots: 'index, follow',
        jsonLd: [buildBreadcrumbJsonLd(breadcrumbs)],
        ssrRootHtml: wrapSemanticPageShell({
          eyebrow: 'PRODUCT DETAILS',
          h1: 'Garment Details & Custom Fit',
          lead: 'View craftsmanship, fabric notes, and custom-fit tailoring options at Giriraj City Garments.',
          breadcrumbs,
          bodySectionsHtml: '<section><p><a href="/shop">Explore Full Shop</a></p></section>',
        }),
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
      ssrRootHtml: wrapSemanticPageShell({
        h1: 'Giriraj City Garments Portal',
        lead: 'Loading authenticated Giriraj City Garments workspace...',
        bodySectionsHtml: '',
        isPrivate: true,
      }),
    };
  }

  return {
    status: 404,
    title: 'Page Not Found (404) | Giriraj City Garments',
    description: 'The page you requested could not be found on Giriraj City Garments.',
    canonicalUrl: `${CANONICAL_ORIGIN}/404`,
    robots: 'noindex, nofollow',
    ssrRootHtml: wrapSemanticPageShell({
      eyebrow: '404',
      h1: 'Page Not Found',
      lead: 'The page you requested could not be found on Giriraj City Garments.',
      bodySectionsHtml:
        '<section><p><a href="/">Return Home</a> · <a href="/shop">Visit Shop</a></p></section>',
    }),
  };
}

export async function generateDynamicSitemapXml(isDbConnected: boolean): Promise<string> {
  const today = new Date().toISOString().split('T')[0];
  const seenLocs = new Set<string>();
  const entries: { loc: string; lastmod: string; changefreq: string; priority: string }[] = [];

  const pushEntry = (loc: string, lastmod: string, changefreq: string, priority: string) => {
    if (seenLocs.has(loc)) return;
    seenLocs.add(loc);
    entries.push({ loc, lastmod, changefreq, priority });
  };

  pushEntry(`${CANONICAL_ORIGIN}/`, today, 'weekly', '1.0');
  pushEntry(`${CANONICAL_ORIGIN}/shop`, today, 'daily', '0.9');
  pushEntry(`${CANONICAL_ORIGIN}/collections`, today, 'weekly', '0.9');
  pushEntry(`${CANONICAL_ORIGIN}/custom-tailoring`, today, 'weekly', '0.9');
  pushEntry(`${CANONICAL_ORIGIN}/design-studio`, today, 'weekly', '0.8');
  pushEntry(`${CANONICAL_ORIGIN}/about`, today, 'monthly', '0.7');
  pushEntry(`${CANONICAL_ORIGIN}/contact`, today, 'monthly', '0.7');
  pushEntry(`${CANONICAL_ORIGIN}/bulk-enquiry`, today, 'monthly', '0.6');
  pushEntry(`${CANONICAL_ORIGIN}/faq`, today, 'monthly', '0.7');

  for (const slug of Object.keys(COLLECTION_SLUGS)) {
    pushEntry(`${CANONICAL_ORIGIN}/collections/${slug}`, today, 'weekly', '0.8');
  }

  if (isDbConnected) {
    try {
      const prisma = getPrisma();
      const products = await prisma.catalogProduct.findMany({
        where: {
          publicationStatus: 'PUBLISHED',
          isActive: true,
        },
        select: { productId: true, updatedAt: true },
      });
      for (const p of products) {
        const slug = p.productId;
        if (!slug) continue;
        const lastmod = p.updatedAt ? new Date(p.updatedAt).toISOString().split('T')[0] : today;
        pushEntry(`${CANONICAL_ORIGIN}/products/${encodeURIComponent(slug)}`, lastmod, 'weekly', '0.8');
      }
    } catch {
      // Keep canonical static entries if DB query fails
    }
  }

  const urlsXml = entries
    .map(
      (e) =>
        `  <url><loc>${escapeHtml(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`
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
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=300');
  }

  if (!fs.existsSync(indexPath)) {
    res.status(seo.status).send('Application build not found.');
    return;
  }

  let html = fs.readFileSync(indexPath, 'utf8');
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(seo.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`
  );

  // Replace static homepage shell inside <div id="root">...</div> with route-specific semantic HTML
  html = html.replace(
    /<div id="root">[\s\S]*?<\/div>\s*(?=<script)/i,
    `<div id="root">\n${seo.ssrRootHtml}\n    </div>\n    `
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
