interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown> | unknown;
}

interface NavigatorWithModelContext extends Navigator {
  modelContext?: {
    registerTool?: (tool: WebMcpToolDefinition) => void;
  };
}

let webMcpRegistered = false;

export function registerWebMcpTools(): void {
  if (webMcpRegistered || typeof navigator === 'undefined') return;
  const nav = navigator as NavigatorWithModelContext;
  const registerTool = nav.modelContext?.registerTool;
  if (typeof registerTool !== 'function') return;

  webMcpRegistered = true;

  const tools: WebMcpToolDefinition[] = [
    {
      name: 'search_garments',
      description:
        'Search published Indian ethnic wear products at Giriraj City Garments by keyword or category and return titles, prices in INR, and product URLs.',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Optional search keyword such as blouse, kurthi, anarkali, saree, or gagra.',
          },
          category: {
            type: 'string',
            description: 'Optional garment category filter.',
          },
        },
      },
      execute: async (args) => {
        const query = String(args?.query || '').trim().toLowerCase();
        const category = String(args?.category || '').trim().toLowerCase();
        try {
          const res = await fetch('/api/catalog');
          if (!res.ok) return { error: `Catalog request failed with status ${res.status}` };
          const data = await res.json();
          const items: any[] = Array.isArray(data) ? data : Array.isArray(data?.products) ? data.products : [];
          const filtered = items
            .filter((item) => {
              const title = String(item?.title || item?.name || '').toLowerCase();
              const cat = String(item?.category || item?.categoryName || '').toLowerCase();
              const matchesQuery = !query || title.includes(query) || cat.includes(query);
              const matchesCat = !category || cat.includes(category);
              return matchesQuery && matchesCat;
            })
            .slice(0, 20)
            .map((item) => ({
              id: item.productId || item.id,
              title: item.title || item.name,
              category: item.category || item.categoryName || null,
              priceInr: item.price ?? item.basePrice ?? null,
              url: item.slug ? `/products/${encodeURIComponent(item.slug)}` : '/shop',
            }));
          return { count: filtered.length, items: filtered };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Unable to fetch catalog' };
        }
      },
    },
    {
      name: 'get_tailoring_services',
      description:
        'Get Giriraj City Garments bespoke custom tailoring categories, starting prices in INR, and booking URL.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      execute: async () => ({
        studioUrl: '/custom-tailoring',
        startingPriceInr: 450,
        currency: 'INR',
        categories: [
          'Blouse',
          'Kurthi',
          'Gagra Top',
          'Skirt Top',
          'Jean Top',
          'Short Top',
          'Long Top',
          'Anarkali / Frock',
          'Saree Finishing',
        ],
        measurementMethods: ['Saved Measurement Profile', 'Manual Measurements', 'In-Atelier Measurement'],
      }),
    },
    {
      name: 'get_store_contact',
      description:
        'Retrieve Giriraj City Garments contact information, atelier details, and policy links.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      execute: async () => ({
        name: 'Giriraj City Garments',
        phone: '+91 98400 00000',
        email: 'care@girirajcitygarments.com',
        website: 'https://girirajcitygarments.com',
        links: {
          about: '/about',
          contact: '/contact',
          faq: '/faq',
          terms: '/terms',
          privacyPolicy: '/policies/privacy-policy',
          customTailoring: '/custom-tailoring',
        },
      }),
    },
    {
      name: 'navigate_storefront',
      description:
        'Navigate the browser to a Giriraj City Garments storefront page such as /shop, /collections, /custom-tailoring, /about, /contact, /faq, or /terms.',
      inputSchema: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Relative path on girirajcitygarments.com, e.g. /shop or /custom-tailoring.',
          },
        },
        required: ['path'],
      },
      execute: async (args) => {
        const rawPath = String(args?.path || '/').trim();
        const safePath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
        if (typeof window !== 'undefined') {
          window.history.pushState({}, '', safePath);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }
        return { navigatedTo: safePath };
      },
    },
  ];

  for (const tool of tools) {
    try {
      registerTool.call(nav.modelContext, tool);
    } catch {
      // Ignore individual registration failures in unsupported environments
    }
  }
}
