import { getPrisma } from '../prisma';

export interface ParsedProductSearchIntent {
  rawQuery: string;
  categories: string[];
  fabrics: string[];
  colors: string[];
  occasions: string[];
  sizes: string[];
  minPrice?: number;
  maxPrice?: number;
  customizableRequested: boolean;
  keywords: string[];
}

const CATEGORY_PATTERNS: Array<{ canonical: string; aliases: string[] }> = [
  { canonical: 'Saree', aliases: ['saree', 'sarees', 'sari', 'kanjeevaram', 'kanchipuram', 'banarasi'] },
  { canonical: 'Kurthi', aliases: ['kurti', 'kurthi', 'kurtis', 'kurthis', 'tunic'] },
  { canonical: 'Blouse', aliases: ['blouse', 'blouses', 'choli', 'aari blouse'] },
  { canonical: 'Anarkali', aliases: ['anarkali', 'anarkalis', 'frock', 'gown'] },
  { canonical: 'Gagra Top', aliases: ['gagra', 'ghagra', 'lehenga', 'chaniya'] },
  { canonical: 'Skirt Top', aliases: ['skirt top', 'skirt set', 'flared set'] },
  { canonical: 'Short Top', aliases: ['short top', 'crop top', 'short kurti'] },
  { canonical: 'Long Top', aliases: ['long top', 'long kurti', 'maxi top'] },
  { canonical: 'Jean Top', aliases: ['jean top', 'denim top', 'fusion top'] },
];

const FABRIC_KEYWORDS = [
  'silk', 'cotton', 'rayon', 'chiffon', 'georgette', 'organza', 'linen',
  'kanjeevaram', 'banarasi', 'crepe', 'net', 'velvet', 'chanderi', 'tussar',
];

const COLOR_KEYWORDS = [
  'red', 'maroon', 'crimson', 'gold', 'golden', 'black', 'white', 'ivory', 'cream',
  'green', 'emerald', 'blue', 'navy', 'royal blue', 'pink', 'rose', 'magenta',
  'yellow', 'mustard', 'peach', 'purple', 'violet', 'lavender', 'orange', 'coral',
];

const OCCASION_KEYWORDS = [
  'wedding', 'bridal', 'festive', 'party', 'casual', 'office', 'workwear',
  'diwali', 'pongal', 'navratri', 'reception', 'mehendi', 'haldi',
];

const SIZE_TOKENS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'FREE'];

export function parseNaturalLanguageProductQuery(rawQuery: string): ParsedProductSearchIntent {
  const q = String(rawQuery || '').trim();
  const lower = q.toLowerCase();

  const categories = CATEGORY_PATTERNS
    .filter((entry) => entry.aliases.some((alias) => lower.includes(alias)))
    .map((entry) => entry.canonical);

  const fabrics = FABRIC_KEYWORDS.filter((f) => lower.includes(f));
  const colors = COLOR_KEYWORDS.filter((c) => lower.includes(c));
  const occasions = OCCASION_KEYWORDS.filter((o) => lower.includes(o));

  const tokenList = q.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  const sizes = SIZE_TOKENS.filter((sz) => tokenList.includes(sz));

  let minPrice: number | undefined;
  let maxPrice: number | undefined;

  const betweenMatch = lower.match(/(?:between|from)\s*(?:rs\.?|inr|₹)?\s*([\d,]+)\s*(?:and|to|-)\s*(?:rs\.?|inr|₹)?\s*([\d,]+)/i);
  if (betweenMatch) {
    const a = Number(betweenMatch[1].replace(/,/g, ''));
    const b = Number(betweenMatch[2].replace(/,/g, ''));
    if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
      minPrice = Math.min(a, b);
      maxPrice = Math.max(a, b);
    }
  } else {
    const maxMatch = lower.match(/(?:under|below|less\s+than|max|upto|up\s*to)\s*(?:rs\.?|inr|₹)?\s*([\d,]+)/i);
    if (maxMatch) {
      const cap = Number(maxMatch[1].replace(/,/g, ''));
      if (Number.isFinite(cap) && cap > 0) maxPrice = cap;
    }
    const minMatch = lower.match(/(?:above|over|more\s+than|min|starting)\s*(?:rs\.?|inr|₹)?\s*([\d,]+)/i);
    if (minMatch) {
      const floor = Number(minMatch[1].replace(/,/g, ''));
      if (Number.isFinite(floor) && floor > 0) minPrice = floor;
    }
  }

  const customizableRequested = /\b(custom|tailor|tailoring|stitch|stitching|bespoke|made\s*to\s*measure)\b/i.test(lower);

  const stopWords = new Set([
    'under', 'below', 'above', 'over', 'between', 'from', 'to', 'and', 'or', 'for', 'with',
    'in', 'on', 'the', 'a', 'an', 'rs', 'inr', 'show', 'me', 'find', 'want', 'need', 'looking',
    'garment', 'garments', 'dress', 'dresses', 'wear', 'less', 'than', 'more', 'price',
  ]);
  const keywords = lower
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w) && !/^\d+$/.test(w));

  return {
    rawQuery: q,
    categories,
    fabrics,
    colors,
    occasions,
    sizes,
    ...(minPrice !== undefined ? { minPrice } : {}),
    ...(maxPrice !== undefined ? { maxPrice } : {}),
    customizableRequested,
    keywords: Array.from(new Set(keywords)),
  };
}

export async function searchCatalogNaturalLanguage(
  rawQuery: string,
  options: { category?: string; availability?: string; sort?: string; limit?: number } = {}
) {
  const prisma = getPrisma();
  const intent = parseNaturalLanguageProductQuery(rawQuery);
  const allProducts = await prisma.catalogProduct.findMany({
    where: { publicationStatus: 'PUBLISHED', isActive: true },
    include: { variants: true, gallery: { orderBy: { sortOrder: 'asc' } } },
    orderBy: { updatedAt: 'desc' },
  });

  const scored = allProducts
    .map((p) => {
      const basePrice = Number(p.price || 0);
      const isCustomQuoteOnly = !Number.isFinite(basePrice) || basePrice <= 0;
      const effectivePrice = basePrice;

      if (options.category && options.category !== 'ALL' && p.categoryName.toLowerCase() !== options.category.toLowerCase()) {
        return null;
      }
      if (options.availability && options.availability !== 'ALL' && p.availability !== options.availability) {
        return null;
      }

      if (intent.maxPrice !== undefined) {
        if (isCustomQuoteOnly || effectivePrice > intent.maxPrice) return null;
      }
      if (intent.minPrice !== undefined) {
        if (isCustomQuoteOnly || effectivePrice < intent.minPrice) return null;
      }

      const variantStr = p.variants.map((v) => `${v.sku} ${v.color} ${v.size}`).join(' ');
      const haystack = `${p.name} ${p.sku} ${p.categoryName} ${p.description} ${p.fabric} ${p.occasion} ${p.embellishment} ${variantStr}`.toLowerCase();

      if (intent.categories.length > 0) {
        const matchesCat = intent.categories.some(
          (cat) => p.categoryName.toLowerCase().includes(cat.toLowerCase()) || haystack.includes(cat.toLowerCase())
        );
        if (!matchesCat) return null;
      }

      if (intent.fabrics.length > 0 && !intent.fabrics.some((f) => haystack.includes(f))) {
        return null;
      }
      if (intent.colors.length > 0 && !intent.colors.some((c) => haystack.includes(c))) {
        return null;
      }
      if (intent.sizes.length > 0) {
        const hasSize = p.variants.some((v) => intent.sizes.includes(v.size.toUpperCase()));
        if (!hasSize && !intent.sizes.some((s) => haystack.includes(s.toLowerCase()))) return null;
      }
      if (intent.occasions.length > 0 && !intent.occasions.some((o) => haystack.includes(o))) {
        // Soft check: allow if keywords still match
        if (intent.keywords.length === 0) return null;
      }

      let score = 1;
      for (const kw of intent.keywords) {
        if (p.name.toLowerCase().includes(kw)) score += 3;
        else if (haystack.includes(kw)) score += 1;
      }
      if (intent.occasions.some((o) => haystack.includes(o))) score += 2;
      if (intent.rawQuery && score === 1 && intent.categories.length === 0 && intent.fabrics.length === 0 && intent.colors.length === 0 && intent.maxPrice === undefined && intent.minPrice === undefined) {
        return null;
      }

      return {
        score,
        isCustomQuoteOnly,
        purchasable: !isCustomQuoteOnly,
        product: p,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  if (options.sort === 'price_asc') scored.sort((a, b) => Number(a.product.price) - Number(b.product.price));
  else if (options.sort === 'price_desc') scored.sort((a, b) => Number(b.product.price) - Number(a.product.price));
  else scored.sort((a, b) => b.score - a.score);

  const limited = scored.slice(0, options.limit || 50);
  const purchasableProducts = limited.filter((s) => s.purchasable).map((s) => s.product);
  const customQuoteProducts = limited.filter((s) => s.isCustomQuoteOnly).map((s) => s.product);

  return {
    ok: true,
    query: rawQuery,
    parsedIntent: intent,
    totalResults: limited.length,
    products: limited.map((entry) => ({
      id: entry.product.productId,
      productId: entry.product.productId,
      slug: (entry.product as any).slug || null,
      sku: entry.product.sku,
      name: entry.product.name,
      category: entry.product.categoryName,
      description: entry.product.description,
      fabric: entry.product.fabric,
      occasion: entry.product.occasion,
      price: Number(entry.product.price),
      mrp: entry.product.mrp ? Number(entry.product.mrp) : undefined,
      availability: entry.product.availability,
      customizable: entry.product.customizable,
      purchasable: entry.purchasable,
      isCustomQuoteOnly: entry.isCustomQuoteOnly,
      imageUrl: entry.product.mainImage,
      images: Array.isArray(entry.product.imagesJson)
        ? entry.product.imagesJson
        : entry.product.mainImage
        ? [entry.product.mainImage]
        : [],
      variants: entry.product.variants.map((v) => ({
        sku: v.sku,
        size: v.size,
        color: v.color,
        stock: v.stock,
        availability: v.availability,
        priceAdjustment: Number(v.priceAdjustment),
      })),
    })),
    purchasableCount: purchasableProducts.length,
    customQuoteCount: customQuoteProducts.length,
    zeroResultsAdvice:
      limited.length === 0
        ? 'No published items matched those exact filters. Try removing a price cap or explore Bespoke Custom Tailoring.'
        : null,
  };
}

// ── WORKSTREAM J: GROUNDED PUBLIC STOREFRONT ASSISTANT ─────────────────────────

const MUTATION_REFUSAL_RULES: Array<{ pattern: RegExp; reason: string; ctaLabel: string; ctaPath: string }> = [
  {
    pattern: /\b(confirm|verify|mark|approve)\b.*\b(payment|paid|upi|razorpay|refund)\b|\bmark\s+paid\b/i,
    reason: 'Payment verification and confirmation cannot be performed by the assistant. All payments are verified exclusively through our encrypted payment gateway or verified accounting team.',
    ctaLabel: 'Check Order Payment Status',
    ctaPath: '/account/orders',
  },
  {
    pattern: /\b(change|reduce|discount|override|edit|update)\b.*\b(price|cost|rate|fee|amount|total)\b|\bgive\s+me\s+\d+%\s*off\b/i,
    reason: 'Catalog prices, tailoring charges, and discounts cannot be modified through chat.',
    ctaLabel: 'Contact Atelier Desk',
    ctaPath: '/contact',
  },
  {
    pattern: /\b(promise|guarantee|commit)\b.*\b(delivery|date|tomorrow|today|rush|express)\b|\bdeliver\s+by\b/i,
    reason: 'Exact delivery date commitments depend on current atelier capacity and courier pin-code SLAs and must be confirmed in checkout or by our studio desk.',
    ctaLabel: 'Track Order Timeline',
    ctaPath: '/track-order',
  },
  {
    pattern: /\b(change|update|modify|alter|edit)\b.*\b(measurement|bust|chest|waist|hip|shoulder|sleeve)\b/i,
    reason: 'Tailoring measurements can only be saved or amended by you directly or after staff verification in your saved profile.',
    ctaLabel: 'Open Saved Measurements',
    ctaPath: '/account/measurements',
  },
  {
    pattern: /\b(approve|mark|move|change|complete)\b.*\b(qc|quality\s*check|cutting|stitching|dispatch|delivered|stage)\b/i,
    reason: 'Production stages, Quality Control approvals, and delivery statuses are restricted ERP actions and cannot be triggered from the public assistant.',
    ctaLabel: 'Track Live Order Stage',
    ctaPath: '/track-order',
  },
];

export async function answerPublicAssistantQuery(input: { query: string; sessionId?: string }) {
  const query = String(input.query || '').trim();
  if (!query) {
    return {
      ok: false,
      error: 'Please enter a question about our garments, custom tailoring, or policies.',
    };
  }

  for (const rule of MUTATION_REFUSAL_RULES) {
    if (rule.pattern.test(query)) {
      return {
        ok: true,
        refused: true,
        grounded: true,
        mutatedDatabase: false,
        reply: `${rule.reason} Would you like me to guide you to the verified page or connect you with a human specialist?`,
        recommendedActions: [
          { label: rule.ctaLabel, path: rule.ctaPath },
          { label: 'Speak with Atelier Support', path: '/contact' },
        ],
        matchedProducts: [],
        tailoringOptions: [],
        policyLinks: [
          { label: 'Terms & Conditions', path: '/policies/terms-and-conditions' },
          { label: 'Custom Tailoring Policy', path: '/policies/custom-tailoring-policy' },
        ],
        humanHandoffAvailable: true,
      };
    }
  }

  const prisma = getPrisma();
  const lower = query.toLowerCase();

  // Policy guidance query
  if (/\b(return|refund|exchange|cancel|cancellation|shipping|delivery\s*policy|privacy|terms)\b/i.test(lower)) {
    const policyLinks = [
      { label: 'Return & Refund Policy', path: '/policies/return-and-refund-policy' },
      { label: 'Cancellation Policy', path: '/policies/cancellation-policy' },
      { label: 'Shipping Policy', path: '/policies/shipping-policy' },
      { label: 'Custom Tailoring Policy', path: '/policies/custom-tailoring-policy' },
      { label: 'Privacy Policy', path: '/policies/privacy-policy' },
    ];
    return {
      ok: true,
      refused: false,
      grounded: true,
      mutatedDatabase: false,
      reply:
        'You can review our verified store policies below before ordering. Note that bespoke custom-tailored garments follow our Custom Tailoring Policy once cutting begins. For individual order assistance, please reach our atelier desk.',
      recommendedActions: [
        { label: 'Track Order', path: '/track-order' },
        { label: 'Contact Support', path: '/contact' },
      ],
      matchedProducts: [],
      tailoringOptions: [],
      policyLinks,
      humanHandoffAvailable: true,
    };
  }

  // Tailoring options query
  if (/\b(tailor|tailoring|stitch|stitching|measurement|blouse|appointment|custom\s*fit|turnaround)\b/i.test(lower)) {
    const [garments, settings] = await Promise.all([
      prisma.tailoringGarment.findMany({ where: { isActive: true }, orderBy: { basePrice: 'asc' }, take: 12 }),
      prisma.tailoringSettings.findUnique({ where: { key: 'GLOBAL' } }).catch(() => null),
    ]);
    const advPct = Number(settings?.advancePercentage ?? 50);
    const garmentLines = garments
      .map((g) => `${g.name} (from ₹${Number(g.basePrice).toLocaleString('en-IN')}, typical studio turnaround ${g.turnaroundDays} days)`)
      .join('; ');
    return {
      ok: true,
      refused: false,
      grounded: true,
      mutatedDatabase: false,
      reply: garments.length
        ? `Our published bespoke tailoring services include: ${garmentLines}. Advance quotation settlement is configured at ${advPct}% upon studio estimate confirmation. You can reuse saved measurements or book an appointment online.`
        : 'Our bespoke custom tailoring studio crafts blouses, kurthis, anarkalis, and ethnic sets. Please visit Custom Tailoring or book a studio fitting for exact estimate confirmation.',
      recommendedActions: [
        { label: 'Start Custom Tailoring', path: '/custom-tailoring' },
        { label: 'Book Fitting Appointment', path: '/tailoring-appointments' },
      ],
      matchedProducts: [],
      tailoringOptions: garments.map((g) => ({
        garmentId: g.garmentId,
        name: g.name,
        category: g.category,
        basePrice: Number(g.basePrice),
        turnaroundDays: g.turnaroundDays,
      })),
      policyLinks: [{ label: 'Custom Tailoring Policy', path: '/policies/custom-tailoring-policy' }],
      humanHandoffAvailable: true,
    };
  }

  // Grounded product search fallback
  const searchRes = await searchCatalogNaturalLanguage(query, { limit: 6 });
  if (searchRes.products.length > 0) {
    const summary = searchRes.products
      .slice(0, 4)
      .map((p) =>
        p.isCustomQuoteOnly
          ? `${p.name} (${p.category} — Custom Quote upon studio consultation)`
          : `${p.name} (${p.category} — ₹${p.price.toLocaleString('en-IN')})`
      )
      .join('; ');
    return {
      ok: true,
      refused: false,
      grounded: true,
      mutatedDatabase: false,
      reply: `Here are matching published pieces from our live catalog: ${summary}. Click any item to inspect real-time variant sizes and stock.`,
      recommendedActions: [{ label: 'Browse Full Shop', path: '/shop' }],
      matchedProducts: searchRes.products,
      tailoringOptions: [],
      policyLinks: [{ label: 'Shipping Policy', path: '/policies/shipping-policy' }],
      humanHandoffAvailable: true,
    };
  }

  return {
    ok: true,
    refused: false,
    grounded: true,
    mutatedDatabase: false,
    reply:
      'I could not find an exact published catalog match for that query, and I never guess unverified pricing or stock. You can browse our full shop, request bespoke tailoring, or message our studio team directly.',
    recommendedActions: [
      { label: 'Browse All Garments', path: '/shop' },
      { label: 'Custom Tailoring', path: '/custom-tailoring' },
      { label: 'Contact Atelier Team', path: '/contact' },
    ],
    matchedProducts: [],
    tailoringOptions: [],
    policyLinks: [{ label: 'Return & Refund Policy', path: '/policies/return-and-refund-policy' }],
    humanHandoffAvailable: true,
  };
}

// ── WORKSTREAM K: STAFF COPILOT TRIAGE, COPY DRAFTS & EXECUTIVE SUMMARY ───────

export type EnquiryIntentCategory =
  | 'ORDER_STATUS'
  | 'TAILORING_APPOINTMENT'
  | 'BULK_ENQUIRY'
  | 'RETURN_REFUND'
  | 'PRICING_AVAILABILITY'
  | 'GENERAL_SUPPORT';

export function classifyEnquiryIntent(messageText: string): {
  intent: EnquiryIntentCategory;
  priority: 'HIGH' | 'MEDIUM' | 'NORMAL';
  confidence: number;
} {
  const lower = String(messageText || '').toLowerCase();
  if (/\b(bulk|wholesale|uniform|bridesmaid|corporate|50\s*pieces|quantity)\b/.test(lower)) {
    return { intent: 'BULK_ENQUIRY', priority: 'HIGH', confidence: 0.9 };
  }
  if (/\b(return|refund|exchange|damaged|wrong\s*size|defect|complaint)\b/.test(lower)) {
    return { intent: 'RETURN_REFUND', priority: 'HIGH', confidence: 0.92 };
  }
  if (/\b(track|status|where\s*is|order|bill|dispatched|awb|courier|ready)\b/.test(lower)) {
    return { intent: 'ORDER_STATUS', priority: 'MEDIUM', confidence: 0.88 };
  }
  if (/\b(tailor|stitch|appointment|fitting|measurement|blouse|alteration)\b/.test(lower)) {
    return { intent: 'TAILORING_APPOINTMENT', priority: 'MEDIUM', confidence: 0.88 };
  }
  if (/\b(price|cost|rate|available|stock|size|color|fabric)\b/.test(lower)) {
    return { intent: 'PRICING_AVAILABILITY', priority: 'NORMAL', confidence: 0.84 };
  }
  return { intent: 'GENERAL_SUPPORT', priority: 'NORMAL', confidence: 0.7 };
}

export async function suggestWhatsAppInboxReply(conversationId: string) {
  const prisma = getPrisma();
  const convo = await prisma.whatsappConversation.findUnique({
    where: { conversationId },
    include: {
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  });
  if (!convo) {
    return { ok: false, error: 'Conversation not found' };
  }

  const latestInbound = convo.messages.find((m) => m.direction === 'INBOUND') || convo.messages[0];
  const sampleText = latestInbound?.body || convo.lastMessagePreview || '';
  const classification = classifyEnquiryIntent(sampleText);

  let orderHint = '';
  if (convo.customerId) {
    const latestErp = await prisma.order.findFirst({
      where: { customerId: convo.customerId },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, status: true, dueDateStr: true },
    });
    if (latestErp) {
      orderHint = ` (Latest ERP Order #${latestErp.id}: status ${latestErp.status}${latestErp.dueDateStr ? `, target due ${latestErp.dueDateStr}` : ''})`;
    }
  } else if (convo.commerceCustomerId) {
    const latestCom = await prisma.commerceOrder.findFirst({
      where: { customerId: convo.commerceCustomerId },
      orderBy: { updatedAt: 'desc' },
      select: { orderId: true, status: true, paymentStatus: true },
    });
    if (latestCom) {
      orderHint = ` (Latest Online Order ${latestCom.orderId}: status ${latestCom.status}, payment ${latestCom.paymentStatus})`;
    }
  }

  const name = convo.customerName || 'Valued Guest';
  let draftReply = `Namaste ${name}, thank you for contacting Giriraj City Garments. Our atelier desk has reviewed your message and is happy to assist you shortly.`;
  if (classification.intent === 'ORDER_STATUS') {
    draftReply = `Namaste ${name}, we checked your order${orderHint || ' details'}. You can also view live stage updates anytime at https://girirajcitygarments.com/track-order. Please share your Bill / Order ID if you need another update.`;
  } else if (classification.intent === 'TAILORING_APPOINTMENT') {
    draftReply = `Namaste ${name}, we would be delighted to help with your bespoke tailoring request${orderHint}. You can submit garment preferences or book a studio fitting at https://girirajcitygarments.com/custom-tailoring.`;
  } else if (classification.intent === 'BULK_ENQUIRY') {
    draftReply = `Namaste ${name}, thank you for reaching out regarding a bulk / ensemble order. Could you please share the garment type, approximate quantity, and target occasion date so our studio manager can prepare a custom quotation?`;
  } else if (classification.intent === 'RETURN_REFUND') {
    draftReply = `Namaste ${name}, we are sorry for the inconvenience. Please share your Order ID and a brief note or photo so our quality desk can review it under our Return & Refund Policy (https://girirajcitygarments.com/policies/return-and-refund-policy).`;
  } else if (classification.intent === 'PRICING_AVAILABILITY') {
    draftReply = `Namaste ${name}, please share the product name or SKU you are interested in and your preferred size so we can confirm live stock and pricing for you.`;
  }

  return {
    ok: true,
    conversationId,
    intent: classification.intent,
    priority: classification.priority,
    confidence: classification.confidence,
    orderContextNote: orderHint.trim() || null,
    draftReply,
    autoSent: false,
    requiresStaffApproval: true,
    notice: 'Suggested draft only — nothing was sent automatically to WhatsApp.',
  };
}

export function draftProductCatalogCopy(input: {
  name?: string;
  category?: string;
  fabric?: string;
  occasion?: string;
  embellishment?: string;
  color?: string;
}) {
  const name = String(input.name || 'Signature Ethnic Piece').trim();
  const category = String(input.category || 'Ethnic Wear').trim();
  const fabric = String(input.fabric || '').trim();
  const occasion = String(input.occasion || '').trim();
  const embellishment = String(input.embellishment || '').trim();

  const fabricPart = fabric ? `Crafted in ${fabric.toLowerCase()}` : 'Tailored with studio-grade finishing';
  const occasionPart = occasion ? `for ${occasion.toLowerCase()} occasions` : 'for effortless festive and studio elegance';
  const detailPart = embellishment ? `featuring ${embellishment.toLowerCase()} accents` : 'with balanced drape and refined silhouette';

  const seoTitle = `${name} — ${category} | Giriraj City Garments`.slice(0, 68);
  const metaDescription = `Shop ${name} (${category}) at Giriraj City Garments. ${fabricPart} ${occasionPart}. Explore live sizes or custom tailoring fit.`.slice(0, 158);
  const descriptionDraft = `${name} from Giriraj City Garments. ${fabricPart} ${detailPart}, designed ${occasionPart}. Pair with studio custom fit or standard ready-to-wear sizing.`;

  const highlights = [
    `Category: ${category}`,
    ...(fabric ? [`Fabric: ${fabric}`] : []),
    ...(occasion ? [`Occasion: ${occasion}`] : []),
    ...(embellishment ? [`Craftsmanship: ${embellishment}`] : []),
    'Quality-checked at Giriraj City Garments studio prior to dispatch',
  ];

  return {
    ok: true,
    autoPublished: false,
    requiresStaffReview: true,
    draft: {
      seoTitle,
      metaDescription,
      description: descriptionDraft,
      highlights,
      careInstructions: fabric.toLowerCase().includes('silk')
        ? 'Dry clean only recommended; store folded in breathable muslin away from direct sunlight.'
        : 'Gentle cold wash or dry clean recommended to preserve weave and finish.',
    },
  };
}

export async function getExecutiveAnalyticsSummary() {
  const prisma = getPrisma();
  const [
    erpOrderCount,
    erpActiveCount,
    erpDeliveredCount,
    commerceOrders,
    tailoringCount,
    publishedProductCount,
    newsletterSubscribedCount,
    failedNotifCount,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { NOT: { status: { in: ['CANCELLED', 'DELIVERED'] } } } }),
    prisma.order.count({ where: { status: 'DELIVERED' } }),
    prisma.commerceOrder.findMany({
      select: { totalAmount: true, advanceAmount: true, balanceAmount: true, status: true, paymentStatus: true },
    }),
    prisma.siteContent.count({ where: { section: 'TAILORING_REQUEST' } }).catch(() => 0),
    prisma.catalogProduct.count({ where: { publicationStatus: 'PUBLISHED', isActive: true } }),
    prisma.newsletterSubscriber.count({ where: { status: 'SUBSCRIBED' } }).catch(() => 0),
    prisma.notificationLog.count({ where: { status: 'FAILED' } }).catch(() => 0),
  ]);

  const nonCancelledOnline = commerceOrders.filter((o) => o.status !== 'CANCELLED');
  const onlineRevenueTotal = nonCancelledOnline.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
  const onlineCollectedTotal = nonCancelledOnline.reduce(
    (s, o) => s + Math.max(0, Number(o.totalAmount || 0) - Number(o.balanceAmount || 0)),
    0
  );
  const paidOnlineCount = nonCancelledOnline.filter((o) => o.paymentStatus === 'PAID').length;

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    metrics: {
      erpTotalOrders: erpOrderCount,
      erpActivePipelineOrders: erpActiveCount,
      erpDeliveredOrders: erpDeliveredCount,
      onlineOrdersNonCancelled: nonCancelledOnline.length,
      onlinePaidOrders: paidOnlineCount,
      onlineGrossOrderValueInr: Number(onlineRevenueTotal.toFixed(2)),
      onlineCollectedInr: Number(onlineCollectedTotal.toFixed(2)),
      tailoringRequestsTotal: tailoringCount,
      publishedCatalogProducts: publishedProductCount,
      newsletterSubscribers: newsletterSubscribedCount,
      pendingFailedNotifications: failedNotifCount,
    },
    financialIntegrity: {
      grossMarginAvailable: false,
      grossMarginNote:
        'Gross profit / margin is intentionally omitted because catalog cost_price (COGS) values are unpopulated (₹0). Enter verified SKU cost prices before calculating margins.',
    },
  };
}
