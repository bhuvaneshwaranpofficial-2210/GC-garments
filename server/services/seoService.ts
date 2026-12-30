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
  blouse: {
    name: 'Bespoke Bridal & Designer Blouse Collection',
    category: 'Blouse',
    description: 'Custom-stitched bridal, silk, Aari, and everyday designer blouses tailored to exact measurements at Giriraj City Garments.',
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
      '<main style="max-width:720px;margin:48px auto;padding:0 24px;font-family:\'Cormorant Garamond\',Garamond,Georgia,serif;">',
      `  <section><h1>${escapeHtml(opts.h1)}</h1><p style="font-family:\'Manrope\',sans-serif;">${escapeHtml(opts.lead || 'Loading secure Giriraj City Garments workspace...')}</p></section>`,
      '</main>',
    ].join('\n');
  }

  const headerHtml = [
    '<style>',
    '@keyframes gcgPulseBar { 0% { transform: translateX(-100%); } 100% { transform: translateX(250%); } }',
    '.gcg-ssr-nav a { color:#282321;text-decoration:none;font-size:13px;letter-spacing:0.04em;font-weight:500;font-family:\'Manrope\',sans-serif; }',
    '.gcg-ssr-nav a:hover { color:#2B211E;border-bottom:2px solid #C69B45; }',
    '.gcg-ssr-hero { background:linear-gradient(135deg,#2B211E 0%,#3B2B25 100%);color:#F0EFEB;border:1px solid rgba(198,155,69,0.35);padding:32px 28px;margin-bottom:24px;border-radius:10px; }',
    '.gcg-ssr-bar { width:200px;height:2px;background:rgba(255,255,255,0.2);overflow:hidden;margin-top:16px; }',
    '.gcg-ssr-bar > div { width:45%;height:100%;background:#C69B45;animation:gcgPulseBar 1.4s infinite ease-in-out; }',
    '</style>',
    '<div style="background:#2B211E;color:#C69B45;font-size:11px;letter-spacing:0.14em;font-style:italic;text-align:center;padding:6px 24px;border-bottom:1px solid #282321;font-family:\'Cormorant Garamond\',Garamond,Georgia,serif;">Elegance in Every Stitch</div>',
    '<header style="padding:14px 24px;background:rgba(240,239,235,0.96);border-bottom:1px solid #D7D1C9;font-family:\'Manrope\',sans-serif;">',
    '  <div style="max-width:1280px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;">',
    '    <a href="/" style="display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:#2B211E;">',
    '      <svg viewBox="0 0 120 120" fill="none" style="width:34px;height:34px;" aria-hidden="true"><path d="M84 36H34C27.3726 36 22 41.3726 22 48V72C22 78.6274 27.3726 84 34 84H86C92.6274 84 98 78.6274 98 72V60H64" stroke="#2B211E" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M72 28V24C72 17.3726 66.6274 12 60 12H52C45.3726 12 40 17.3726 40 24V96C40 102.627 45.3726 108 52 108H60C66.6274 108 72 102.627 72 96V60H54" stroke="#2B211E" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    '      <span><strong style="display:block;font-family:\'Cormorant Garamond\',Garamond,Georgia,serif;font-size:1.2rem;letter-spacing:0.08em;line-height:1;color:#2B211E;">GIRIRAJ</strong><span style="display:block;font-size:9px;letter-spacing:0.24em;text-transform:uppercase;color:#282321;margin-top:2px;">CITY GARMENTS</span></span>',
    '    </a>',
    '    <nav class="gcg-ssr-nav" aria-label="Primary" style="display:flex;gap:18px;flex-wrap:wrap;">',
    '      <a href="/shop">Shop</a>',
    '      <a href="/collections">Collections</a>',
    '      <a href="/custom-tailoring">Custom Tailoring</a>',
    '      <a href="/about">Our Story</a>',
    '      <a href="/faq">FAQ</a>',
    '      <a href="/contact">Contact</a>',
    '    </nav>',
    '  </div>',
    '</header>',
  ].join('\n');

  const footerHtml = [
    '<footer style="margin-top:48px;padding:28px 24px;background:#2B211E;color:#F0EFEB;border-top:1px solid #282321;font-family:\'Manrope\',sans-serif;font-size:0.9rem;">',
    '  <div style="max-width:1280px;margin:0 auto;display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:center;">',
    '    <p style="margin:0;"><strong style="color:#FFFFFF;">Giriraj City Garments</strong> — <span style="color:#C69B45;">Elegance in Every Stitch</span></p>',
    '    <nav aria-label="Footer" style="display:flex;gap:14px;flex-wrap:wrap;">',
    '      <a href="/shop" style="color:#F0EFEB;text-decoration:none;">Shop</a> <a href="/collections" style="color:#F0EFEB;text-decoration:none;">Collections</a> <a href="/custom-tailoring" style="color:#F0EFEB;text-decoration:none;">Custom Tailoring</a> <a href="/bulk-enquiry" style="color:#F0EFEB;text-decoration:none;">Bulk Enquiry</a> <a href="/faq" style="color:#F0EFEB;text-decoration:none;">FAQ</a> <a href="/contact" style="color:#F0EFEB;text-decoration:none;">Contact</a>',
    '    </nav>',
    '  </div>',
    '</footer>',
  ].join('\n');

  return [
    headerHtml,
    '<main style="max-width:1240px;margin:28px auto;padding:0 24px;font-family:\'Manrope\',sans-serif;line-height:1.6;">',
    opts.breadcrumbs ? buildBreadcrumbNavHtml(opts.breadcrumbs) : '',
    '  <section class="gcg-ssr-hero">',
    opts.eyebrow
      ? `    <p style="font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#C69B45;font-weight:700;margin:0 0 8px;">${escapeHtml(opts.eyebrow)}</p>`
      : '',
    `    <h1 style="font-family:'Cormorant Garamond',Garamond,Georgia,serif;font-size:clamp(1.75rem,3vw,2.5rem);line-height:1.12;color:#FFFFFF;margin:0 0 12px;">${escapeHtml(opts.h1)}</h1>`,
    opts.lead ? `    <p style="color:#F0EFEB;max-width:700px;margin:0;">${escapeHtml(opts.lead)}</p>` : '',
    '    <div class="gcg-ssr-bar" aria-hidden="true"><div></div></div>',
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
    return '<section><p>Browse our bespoke ethnic wear collections or book guided custom tailoring.</p></section>';
  }
  const itemsHtml = products
    .map((p) => {
      const slug = p.slug || p.productId;
      const img = p.mainImage || (Array.isArray(p.images) ? p.images[0] : '') || '';
      const price = Number(p.price || 0);
      return [
        '<article style="border:1px solid #DED5CA;background:#fff;padding:12px;">',
        img
          ? `  <a href="/products/${escapeHtml(slug)}"><img src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}" style="width:100%;aspect-ratio:3/4;object-fit:cover;" /></a>`
          : '',
        `  <h2 style="font-size:1rem;margin:8px 0 4px;"><a href="/products/${escapeHtml(slug)}" style="color:#292625;text-decoration:none;">${escapeHtml(p.name)}</a></h2>`,
        `  <p style="font-size:0.85rem;color:#625C57;margin:0;">${escapeHtml(p.category || 'Ethnic Wear')} · ₹${price.toLocaleString('en-IN')}</p>`,
        '</article>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  return `<section aria-label="Product Listing" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px;margin-top:24px;">\n${itemsHtml}\n</section>`;
}

const STATIC_PUBLIC_ROUTES: Record<
  string,
  {
    title: string;
    description: string;
    eyebrow: string;
    h1: string;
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
      '  <li><a href="/shop"><strong>Shop Ready-to-Wear &amp; Ethnic Collections:</strong></a> Curated sarees, kurthis, anarkalis, and fusion sets (starting ₹999).</li>',
      '  <li><a href="/custom-tailoring"><strong>Guided Custom Tailoring:</strong></a> Step-by-step garment selection, personal measurements, and milestone tracking (stitching from ₹450).</li>',
      '  <li><a href="/faq"><strong>Tailoring &amp; Ordering FAQ:</strong></a> Answers on custom blouse stitching, measurements, and delivery.</li>',
      '</ul>',
      '<p>Contact Atelier: <a href="tel:+919840000000">+91 98400 00000</a> · <a href="mailto:care@girirajcitygarments.com">care@girirajcitygarments.com</a></p>',
      '<p><a href="/about">About Us</a> · <a href="/contact">Contact</a> · <a href="/terms">Terms &amp; Conditions</a> · <a href="/privacy-policy">Privacy Policy</a></p>',
      '</section>',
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
      '</ol><p><a href="/shop">Browse Ready-to-Wear</a> · <a href="/faq">Read Tailoring FAQ</a></p></section>',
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
  '/terms': {
    title: 'Terms & Conditions | Giriraj City Garments',
    description:
      'Terms and conditions for ready-to-wear purchases, bespoke custom tailoring, measurement records, and order delivery at Giriraj City Garments.',
    eyebrow: 'LEGAL & POLICIES',
    h1: 'Terms & Conditions',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Terms & Conditions', path: '/terms' },
    ],
    sectionsHtml: [
      '<section><h2>Custom Tailoring &amp; Order Terms</h2>',
      '<p>All bespoke garments are crafted using your recorded measurement snapshot at the time of booking. Alterations and delivery timelines are communicated transparently on your order receipt.</p>',
      '<p>For support, contact <a href="mailto:care@girirajcitygarments.com">care@girirajcitygarments.com</a> or <a href="tel:+919840000000">+91 98400 00000</a>.</p></section>',
    ].join('\n'),
  },
  '/privacy-policy': {
    title: 'Privacy Policy | Giriraj City Garments',
    description:
      'Privacy policy explaining how Giriraj City Garments protects customer contact details, measurement profiles, and order records.',
    eyebrow: 'LEGAL & POLICIES',
    h1: 'Privacy Policy',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Privacy Policy', path: '/privacy-policy' },
    ],
    sectionsHtml: [
      '<section><h2>Customer &amp; Measurement Privacy</h2>',
      '<p>Giriraj City Garments stores customer phone numbers, addresses, and tailoring measurements strictly for order fulfilment, fit consistency, and customer support.</p></section>',
    ].join('\n'),
  },
  '/policies/privacy-policy': {
    title: 'Privacy Policy | Giriraj City Garments',
    description: 'How Giriraj City Garments protects customer accounts, addresses, measurements, and order records.',
    eyebrow: 'LEGAL & POLICIES',
    h1: 'Privacy Policy',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Privacy Policy', path: '/policies/privacy-policy' },
    ],
    sectionsHtml: '<section><h2>Customer Data Protection</h2><p>[DRAFT PENDING OWNER APPROVAL] Customer contact details, addresses, and tailoring measurement records are stored securely solely for order processing and support.</p></section>',
  },
  '/policies/terms-and-conditions': {
    title: 'Terms & Conditions | Giriraj City Garments',
    description: 'Terms governing ready-to-wear orders, custom tailoring quotations, measurement records, and dispatch.',
    eyebrow: 'LEGAL & POLICIES',
    h1: 'Terms & Conditions',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Terms & Conditions', path: '/policies/terms-and-conditions' },
    ],
    sectionsHtml: '<section><h2>Order &amp; Tailoring Terms</h2><p>[DRAFT PENDING OWNER APPROVAL] Bespoke garments are tailored against your confirmed measurements and quotation approval.</p></section>',
  },
  '/policies/shipping-policy': {
    title: 'Shipping & Dispatch Policy | Giriraj City Garments',
    description: 'Serviceable PIN codes, dispatch schedules, and delivery verification for Giriraj City Garments orders.',
    eyebrow: 'LEGAL & POLICIES',
    h1: 'Shipping Policy',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Shipping Policy', path: '/policies/shipping-policy' },
    ],
    sectionsHtml: '<section><h2>Dispatch &amp; Store Pickup</h2><p>[DRAFT PENDING OWNER APPROVAL] Shipping timelines depend on ready-to-wear stock availability vs made-to-order tailoring turnaround and verified PIN serviceability.</p></section>',
  },
  '/policies/return-and-refund-policy': {
    title: 'Return & Refund Policy | Giriraj City Garments',
    description: 'Inspection guidelines, eligibility windows, and refund rules for ready-to-wear vs custom-tailored garments.',
    eyebrow: 'LEGAL & POLICIES',
    h1: 'Return & Refund Policy',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Return & Refund Policy', path: '/policies/return-and-refund-policy' },
    ],
    sectionsHtml: '<section><h2>Returns &amp; Alterations</h2><p>[DRAFT PENDING OWNER APPROVAL] Custom-tailored garments made to personal measurements qualify for studio fit alterations rather than standard retail refunds unless defective.</p></section>',
  },
  '/policies/cancellation-policy': {
    title: 'Cancellation Policy | Giriraj City Garments',
    description: 'Order cancellation windows before garment cutting begins at Giriraj City Garments.',
    eyebrow: 'LEGAL & POLICIES',
    h1: 'Cancellation Policy',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Cancellation Policy', path: '/policies/cancellation-policy' },
    ],
    sectionsHtml: '<section><h2>Cancellation Rules</h2><p>[DRAFT PENDING OWNER APPROVAL] Cancellations are accepted prior to fabric cutting and dispatch.</p></section>',
  },
  '/policies/custom-tailoring-policy': {
    title: 'Custom Tailoring Policy | Giriraj City Garments',
    description: 'Measurement accuracy, quotation approvals, advance deposits, trials, and fitting alterations policy.',
    eyebrow: 'LEGAL & POLICIES',
    h1: 'Custom Tailoring Policy',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Custom Tailoring Policy', path: '/policies/custom-tailoring-policy' },
    ],
    sectionsHtml: '<section><h2>Bespoke Craftsmanship Standards</h2><p>[DRAFT PENDING OWNER APPROVAL] Custom requests proceed from measurement verification to staff quotation and customer advance confirmation prior to atelier cutting.</p></section>',
  },
  '/design-studio': {
    title: 'Custom Design Studio | Giriraj City Garments',
    description: 'Design your custom blouse, kurthi, or festive ensemble with verified fabrics, necklines, sleeves, and craftsmanship options.',
    eyebrow: 'ATELIER STUDIO',
    h1: 'Custom Design Studio',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Design Studio', path: '/design-studio' },
    ],
    sectionsHtml: '<section><h2>Create Your Custom Design</h2><p>Select garment silhouettes, neckline finishes, sleeve lengths, linings, and handwork details directly in our online atelier studio.</p></section>',
  },
  '/fabrics': {
    title: 'Fabric Catalogue for Custom Tailoring | Giriraj City Garments',
    description: 'Browse curated silk, pure cotton, organza, and festive tailoring fabrics available at Giriraj City Garments atelier.',
    eyebrow: 'ATELIER TEXTILES',
    h1: 'GCG Fabric Catalogue',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Fabric Catalogue', path: '/fabrics' },
    ],
    sectionsHtml: '<section><h2>Curated Fabrics for Bespoke Stitching</h2><p>Select boutique silk, cotton, and matching lining fabrics for your custom blouse, kurthi, or festive ensemble.</p></section>',
  },
  '/offers': {
    title: 'Active Offers & Promo Codes | Giriraj City Garments',
    description: 'Explore genuine seasonal offers, active coupon codes, and festive collections from Giriraj City Garments.',
    eyebrow: 'OFFICIAL OFFERS',
    h1: 'Active Offers & Promo Codes',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Offers', path: '/offers' },
    ],
    sectionsHtml: '<section><h2>Verified Store Offers</h2><p>Apply official Giriraj City Garments coupon codes directly at checkout.</p></section>',
  },
};

const PRIVATE_NON_INDEXABLE_PREFIXES = [
  '/admin',
  '/erp',
  '/staff',
  '/commerce',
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
  if (lower === '/terms') return '/policies/terms-and-conditions';
  if (lower === '/privacy' || lower === '/privacy-policy') return '/policies/privacy-policy';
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
    const meta = { ...STATIC_PUBLIC_ROUTES[lower] };
    if (isDbConnected) {
      try {
        const prisma = getPrisma();
        const seoRow = await prisma.siteContent.findUnique({ where: { key: 'SEO_PAGE_METADATA' } });
        let override: { title?: string; description?: string; seoTitle?: string; metaDescription?: string } | undefined;
        if (Array.isArray(seoRow?.dataJson)) {
          override = (seoRow!.dataJson as any[]).find(
            (entry) => String(entry?.url || '').trim().toLowerCase() === lower || String(entry?.url || '').trim() === clean
          );
        } else if (seoRow?.dataJson && typeof seoRow.dataJson === 'object') {
          const customMap = seoRow.dataJson as Record<string, any>;
          override = customMap[lower] || customMap[clean];
        }
        const customTitle = override?.seoTitle || override?.title;
        const customDesc = override?.metaDescription || override?.description;
        if (customTitle) meta.title = String(customTitle).slice(0, 160);
        if (customDesc) meta.description = String(customDesc).slice(0, 320);
      } catch {}
    }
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
    if (lower === '/') {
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

      let homeProducts: any[] = [];
      if (isDbConnected) {
        try {
          const prisma = getPrisma();
          const rows = await prisma.catalogProduct.findMany({
            where: { publicationStatus: 'PUBLISHED', isActive: true },
            select: {
              productId: true,
              sku: true,
              name: true,
              categoryName: true,
              price: true,
              availability: true,
              mainImage: true,
              imagesJson: true,
            },
            orderBy: { updatedAt: 'desc' },
            take: 8,
          });
          homeProducts = rows.map((p) => ({
            ...p,
            category: p.categoryName,
            price: Number(p.price),
            images: Array.isArray(p.imagesJson) ? p.imagesJson : [],
          }));
        } catch {
          homeProducts = [];
        }
      }
      if (homeProducts.length > 0) {
        bodySectionsHtml = `${meta.sectionsHtml}\n${renderPublicProductCardsHtml(homeProducts)}`;
        jsonLd.push({
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'Featured Indian Ethnic Wear',
          itemListElement: homeProducts.map((p, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            item: {
              '@type': 'Product',
              name: p.name,
              category: p.category || 'Ethnic Wear',
              url: `${CANONICAL_ORIGIN}/products/${encodeURIComponent(p.productId)}`,
              offers: {
                '@type': 'Offer',
                priceCurrency: 'INR',
                price: String(Number(p.price || 0) > 0 ? Number(p.price) : 999),
                availability: 'https://schema.org/InStock',
              },
            },
          })),
        });
      }
    } else if (lower === '/shop' && isDbConnected) {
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
          hasMerchantReturnPolicy: {
            '@type': 'MerchantReturnPolicy',
            applicableCountry: 'IN',
            returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
            merchantReturnLink: `${CANONICAL_ORIGIN}/policies/return-and-refund-policy`,
          },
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
  pushEntry(`${CANONICAL_ORIGIN}/about`, today, 'monthly', '0.7');
  pushEntry(`${CANONICAL_ORIGIN}/contact`, today, 'monthly', '0.7');
  pushEntry(`${CANONICAL_ORIGIN}/bulk-enquiry`, today, 'monthly', '0.6');
  pushEntry(`${CANONICAL_ORIGIN}/faq`, today, 'monthly', '0.7');
  pushEntry(`${CANONICAL_ORIGIN}/design-studio`, today, 'weekly', '0.8');
  pushEntry(`${CANONICAL_ORIGIN}/policies/privacy-policy`, today, 'monthly', '0.5');
  pushEntry(`${CANONICAL_ORIGIN}/policies/terms-and-conditions`, today, 'monthly', '0.5');
  pushEntry(`${CANONICAL_ORIGIN}/policies/shipping-policy`, today, 'monthly', '0.5');
  pushEntry(`${CANONICAL_ORIGIN}/policies/return-and-refund-policy`, today, 'monthly', '0.5');
  pushEntry(`${CANONICAL_ORIGIN}/policies/cancellation-policy`, today, 'monthly', '0.5');
  pushEntry(`${CANONICAL_ORIGIN}/policies/custom-tailoring-policy`, today, 'monthly', '0.5');

  for (const slug of Object.keys(COLLECTION_SLUGS)) {
    pushEntry(`${CANONICAL_ORIGIN}/collections/${slug}`, today, 'weekly', '0.8');
  }

  if (isDbConnected) {
    try {
      const prisma = getPrisma();
      const [products, collections] = await Promise.all([
        prisma.catalogProduct.findMany({
          where: {
            publicationStatus: 'PUBLISHED',
            isActive: true,
          },
          select: { productId: true, slug: true, updatedAt: true },
        }),
        prisma.collection.findMany({
          where: { publicationStatus: 'PUBLISHED', isArchived: false },
          select: { slug: true },
        }),
      ]);
      for (const col of collections) {
        if (col.slug) pushEntry(`${CANONICAL_ORIGIN}/collections/${encodeURIComponent(col.slug)}`, today, 'weekly', '0.8');
      }
      for (const p of products) {
        const slug = p.slug || p.productId;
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
    'Content-Signal: search=yes, ai-train=no',
    'Allow: /',
    'Allow: /assets/',
    'Allow: /api/media/',
    'Allow: /llms.txt',
    'Allow: /.well-known/',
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

export function generateLlmsTxt(): string {
  return [
    '# Giriraj City Garments',
    '',
    '> Indian ethnic wear boutique and bespoke ladies tailoring house specialising in custom blouses, kurthis, sarees, anarkalis, gagra sets, and fusion garments.',
    '',
    '## Key Pages',
    `- [Home](${CANONICAL_ORIGIN}/): Featured ethnic wear collections, custom tailoring overview, and atelier contact.`,
    `- [Shop Ready-to-Wear](${CANONICAL_ORIGIN}/shop): Full catalog with INR (₹) pricing and custom quote options.`,
    `- [Collections](${CANONICAL_ORIGIN}/collections): Eight signature silhouettes (Gagra Top, Skirt Top, Jean Top, Kurthi, Short Top, Long Top, Anarkali / Frock, Saree).`,
    `- [Guided Custom Tailoring](${CANONICAL_ORIGIN}/custom-tailoring): Book custom stitching from ₹450 with saved measurement profiles.`,
    `- [Our Story](${CANONICAL_ORIGIN}/about): Heritage craftsmanship and quality control checkpoints.`,
    `- [Contact Atelier](${CANONICAL_ORIGIN}/contact): Tel +91 98400 00000 | Email care@girirajcitygarments.com`,
    `- [FAQ](${CANONICAL_ORIGIN}/faq): Sizing, measurement snapshots, delivery, and order tracking.`,
    `- [Terms & Conditions](${CANONICAL_ORIGIN}/terms): Order, alteration, and tailoring terms.`,
    `- [Privacy Policy](${CANONICAL_ORIGIN}/privacy-policy): Customer and measurement data protection.`,
    '',
    '## Machine-Readable Endpoints',
    `- [MCP Server Card](${CANONICAL_ORIGIN}/.well-known/mcp/server-card.json)`,
    `- [Public Catalog API](${CANONICAL_ORIGIN}/api/catalog)`,
    `- [Storefront Config API](${CANONICAL_ORIGIN}/api/public/homepage)`,
    `- [Sitemap](${CANONICAL_ORIGIN}/sitemap.xml)`,
    '',
  ].join('\n');
}

export function generateMcpServerCard(): Record<string, any> {
  return {
    name: 'giriraj-city-garments',
    version: '1.0.0',
    title: 'Giriraj City Garments Storefront & Custom Tailoring',
    description: 'Indian ethnic wear catalog, bespoke ladies custom tailoring, and order tracking for Giriraj City Garments.',
    endpoint: `${CANONICAL_ORIGIN}/api/public`,
    documentation: `${CANONICAL_ORIGIN}/llms.txt`,
    capabilities: {
      tools: [
        {
          name: 'search_garments',
          description: 'Search published Indian ethnic wear catalog items, categories, and INR prices.',
        },
        {
          name: 'get_tailoring_services',
          description: 'List custom tailoring categories, measurement options, and starting prices.',
        },
        {
          name: 'track_order',
          description: 'Look up workshop progress for a tailoring or garment order by order ID or bill number.',
        },
      ],
      resources: true,
      prompts: false,
    },
  };
}

function renderRouteMarkdown(seo: ServerRouteSeo, reqPath: string): string {
  const plainBody = seo.ssrRootHtml
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<a\s+[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return [
    `# ${seo.title}`,
    '',
    `URL: ${seo.canonicalUrl || `${CANONICAL_ORIGIN}${reqPath}`}`,
    '',
    seo.description,
    '',
    plainBody,
    '',
    '---',
    `Contact: tel:+919840000000 | mailto:care@girirajcitygarments.com`,
    `Resources: ${CANONICAL_ORIGIN}/llms.txt | ${CANONICAL_ORIGIN}/.well-known/mcp/server-card.json`,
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
    res.setHeader('Vary', 'Accept');
    res.setHeader(
      'Link',
      `</llms.txt>; rel="alternate"; type="text/plain"; title="LLMs.txt", <${seo.canonicalUrl}>; rel="alternate"; type="text/markdown"; title="Markdown", </.well-known/mcp/server-card.json>; rel="service-meta"; type="application/json"`
    );

    const acceptHeader = String(req.headers.accept || '').toLowerCase();
    if (acceptHeader.includes('text/markdown')) {
      res.status(seo.status).type('text/markdown; charset=utf-8').send(renderRouteMarkdown(seo, req.path));
      return;
    }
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
      (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`
    ),
  ].join('\n    ');

  html = html.replace('</head>', `    ${extraHeadTags}\n  </head>`);
  res.status(seo.status).type('html').send(html);
}
