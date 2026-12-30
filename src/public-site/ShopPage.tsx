import React, { useState, useEffect } from 'react';
import { Search, ShoppingBag, Scissors, X, Check, Heart, ChevronDown, ChevronUp } from 'lucide-react';
import { ProductCard } from './ProductCard';
import { ProductQuickViewModal } from './ProductQuickViewModal';

export interface CatalogVariantOption {
  sku?: string;
  size: string;
  color: string;
  stock: number;
  availability?: string;
  priceAdjustment?: number;
}

export interface CatalogItem {
  id: string;
  sku?: string;
  name: string;
  category: string;
  description: string;
  customizable: boolean;
  sizes: string[];
  fabricNote: string;
  fabric?: string;
  occasion?: string;
  embellishment?: string;
  price?: number;
  mrp?: number;
  availability?: string;
  imageUrl?: string;
  images?: string[];
  imageGallery?: { url: string; angle: string; isPrimary: boolean }[];
  variants?: CatalogVariantOption[];
}

interface ShopPageProps {
  initialCategory?: string;
  initialSearch?: string;
  recentlyViewedIds?: string[];
  wishlist?: string[];
  onToggleWishlist?: (productId: string) => void;
  onAddToCart: (item: CatalogItem, notes?: string, quantity?: number) => void;
  onBookTailoring: (category: string) => void;
  onOpenProduct?: (productId: string) => void;
}

export const ShopPage: React.FC<ShopPageProps> = ({
  initialCategory = 'ALL',
  initialSearch = '',
  recentlyViewedIds = [],
  wishlist: externalWishlist,
  onToggleWishlist: externalToggleWishlist,
  onAddToCart,
  onBookTailoring,
  onOpenProduct,
}) => {
  const [search, setSearch] = useState(initialSearch || '');
  const [synonymMatchedIds, setSynonymMatchedIds] = useState<Set<string> | null>(null);
  const [category, setCategory] = useState(initialCategory || 'ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<'ALL' | 'IN_STOCK' | 'MADE_TO_ORDER'>('ALL');
  const [priceRange, setPriceRange] = useState<'ALL' | 'UNDER_1500' | '1500_3500' | 'ABOVE_3500'>('ALL');
  const [colorFilter, setColorFilter] = useState<string>('ALL');
  const [fabricFilter, setFabricFilter] = useState<string>('ALL');
  const [occasionFilter, setOccasionFilter] = useState<string>('ALL');
  const [embellishmentFilter, setEmbellishmentFilter] = useState<string>('ALL');
  const [sizeFilter, setSizeFilter] = useState<string>('ALL');
  const [openAccordion, setOpenAccordion] = useState<Record<string, boolean>>({
    color: true,
    fabric: false,
    occasion: false,
    embellishment: false,
    size: false,
  });
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    if (initialCategory) {
      setCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    if (initialSearch !== undefined) {
      setSearch(initialSearch);
    }
  }, [initialSearch]);

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setSynonymMatchedIds(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/public/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.products)) {
            setSynonymMatchedIds(new Set(data.products.map((p: any) => String(p.id || p.productId))));
          }
        })
        .catch(() => {});
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search]);
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');
  const [localWishlist, setLocalWishlist] = useState<string[]>([]);
  const wishlist = externalWishlist ?? localWishlist;
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<CatalogItem | null>(null);
  const [activeImageUrl, setActiveImageUrl] = useState<string>('');
  const [selectedVariantIdx, setSelectedVariantIdx] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);
  const [customNotes, setCustomNotes] = useState('');
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch('/api/catalog')
      .then(async (r) => {
        if (!r.ok) throw new Error(`Unable to load catalogue (${r.status})`);
        return r.json();
      })
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : [];
        setItems(
          list.map((p: any) => ({
            id: p.productId || p._id,
            sku: p.sku,
            name: p.name,
            category: p.category || 'Collections',
            description: p.description || '',
            customizable: p.customizable !== false,
            sizes:
              Array.isArray(p.variants) && p.variants.length > 0
                ? Array.from(new Set(p.variants.map((v: any) => String(v.size))))
                : ['Custom Fit'],
            fabricNote: p.fabricNote || '',
            fabric: p.fabric || '',
            occasion: p.occasion || '',
            embellishment: p.embellishment || '',
            price: Number(p.price || 0),
            mrp: p.mrp ? Number(p.mrp) : undefined,
            availability: p.availability || 'MADE_TO_ORDER',
            imageUrl: p.mainImage || (Array.isArray(p.images) && p.images[0]) || '',
            images: Array.isArray(p.images) ? p.images : [],
            imageGallery: Array.isArray(p.imageGallery) ? p.imageGallery : [],
            variants: Array.isArray(p.variants) ? p.variants : [],
          }))
        );
      })
      .catch((err: any) => {
        setError(err.message || 'Unable to load storefront catalogue.');
        setItems([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const categories = ['ALL', ...Array.from(new Set(items.map((i) => i.category)))];
  const availableColors = Array.from(
    new Set(items.flatMap((i) => (i.variants || []).map((v) => String(v.color || '').trim())).filter(Boolean))
  );
  const availableFabrics = Array.from(
    new Set(items.map((i) => String(i.fabric || i.fabricNote || '').trim()).filter(Boolean))
  );
  const availableOccasions = Array.from(
    new Set(items.map((i) => String(i.occasion || '').trim()).filter(Boolean))
  );
  const availableEmbellishments = Array.from(
    new Set(items.map((i) => String(i.embellishment || '').trim()).filter(Boolean))
  );
  const availableSizes = Array.from(
    new Set(items.flatMap((i) => (i.variants || []).map((v) => String(v.size || '').trim())).filter(Boolean))
  );

  const toggleWishlist = (id: string) => {
    if (externalToggleWishlist) {
      externalToggleWishlist(id);
      return;
    }
    setLocalWishlist((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const filtered = items
    .filter((item) => {
      const matchCat = category === 'ALL' || item.category === category;
      const matchAvail =
        availabilityFilter === 'ALL' ||
        (availabilityFilter === 'IN_STOCK' && item.availability === 'IN_STOCK') ||
        (availabilityFilter === 'MADE_TO_ORDER' && item.customizable);
      const matchColor =
        colorFilter === 'ALL' || (item.variants || []).some((v) => String(v.color || '').trim() === colorFilter);
      const matchFabric =
        fabricFilter === 'ALL' || String(item.fabric || item.fabricNote || '').trim() === fabricFilter;
      const matchOccasion =
        occasionFilter === 'ALL' || String(item.occasion || '').trim() === occasionFilter;
      const matchEmbellishment =
        embellishmentFilter === 'ALL' || String(item.embellishment || '').trim() === embellishmentFilter;
      const matchSize =
        sizeFilter === 'ALL' || (item.variants || []).some((v) => String(v.size || '').trim() === sizeFilter);
      const pVal = Number(item.price || 0);
      const matchPrice =
        priceRange === 'ALL' ||
        (priceRange === 'UNDER_1500' && pVal < 1500) ||
        (priceRange === '1500_3500' && pVal >= 1500 && pVal <= 3500) ||
        (priceRange === 'ABOVE_3500' && pVal > 3500);
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        (synonymMatchedIds !== null && synonymMatchedIds.has(item.id)) ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.sku && item.sku.toLowerCase().includes(q));
      return matchCat && matchAvail && matchColor && matchFabric && matchOccasion && matchEmbellishment && matchSize && matchPrice && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'price_asc') return (a.price || 0) - (b.price || 0);
      if (sortBy === 'price_desc') return (b.price || 0) - (a.price || 0);
      return 0;
    });

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 24;
  useEffect(() => {
    setCurrentPage(1);
  }, [category, search, sortBy, priceRange, fabricFilter, occasionFilter, colorFilter, availabilityFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginatedItems = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const openProductModal = (item: CatalogItem) => {
    setSelectedProduct(item);
    setActiveImageUrl(
      item.imageUrl ||
        item.imageGallery?.find((g) => g.isPrimary)?.url ||
        item.imageGallery?.[0]?.url ||
        item.images?.[0] ||
        ''
    );
    setSelectedVariantIdx(0);
    setQuantity(1);
    setCustomNotes('');
  };

  const handleAdd = (item: CatalogItem, qty = 1, variant?: CatalogVariantOption) => {
    const variantSummary = variant
      ? `Variant: ${variant.size} / ${variant.color}${variant.sku ? ` (${variant.sku})` : ''}`
      : '';
    const combinedNotes = [variantSummary, customNotes.trim()].filter(Boolean).join(' • ');
    onAddToCart(item, combinedNotes || undefined, qty);
    setAddedId(item.id);
    setTimeout(() => setAddedId(null), 1800);
    setCustomNotes('');
    setSelectedProduct(null);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7">
      {/* Breadcrumb & Editorial Page Heading */}
      <div className="border-b border-[#EFE8D8] pb-4 mb-5 flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#4A3E2D] mb-1">
            Home / New Arrivals {category !== 'ALL' ? `/ ${category}` : ''}
          </p>
          <h1 className="font-luxury-serif text-[26px] sm:text-[34px] lg:text-[38px] leading-tight text-[#080808] tracking-tight">
            {category === 'ALL' ? 'New Arrivals' : category}
          </h1>
          <p className="text-[13px] text-[#4A3E2D] mt-1">
            Discover the latest additions to the Giriraj collection &middot; {filtered.length} {filtered.length === 1 ? 'Style' : 'Styles'}
          </p>
        </div>

        {/* Search, Mobile Filter Trigger & Sort */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden px-3.5 py-2 rounded-[7px] text-xs font-semibold uppercase tracking-wider bg-white border border-[#EFE8D8] text-[#080808] cursor-pointer"
          >
            Filters
          </button>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search styles, categories..."
              className="!pl-9 pr-3 py-1.5 text-[13px] bg-white border border-[#EFE8D8] rounded-[7px] w-48 sm:w-52 focus:outline-none focus:border-[#D6B66B]"
            />
          </div>

          <select
            value={priceRange}
            onChange={(e) => setPriceRange(e.target.value as any)}
            className="px-3 py-1.5 text-[13px] bg-white border border-[#EFE8D8] rounded-[7px] focus:outline-none focus:border-[#D6B66B]"
          >
            <option value="ALL">All Prices</option>
            <option value="UNDER_1500">Under ₹1,500</option>
            <option value="1500_3500">₹1,500 – ₹3,500</option>
            <option value="ABOVE_3500">Above ₹3,500</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-1.5 text-[13px] bg-white border border-[#EFE8D8] rounded-[7px] focus:outline-none focus:border-[#D6B66B]"
          >
            <option value="default">Sort: Recommended</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Active Filter Chips */}
      {(category !== 'ALL' ||
        availabilityFilter !== 'ALL' ||
        colorFilter !== 'ALL' ||
        fabricFilter !== 'ALL' ||
        occasionFilter !== 'ALL' ||
        embellishmentFilter !== 'ALL' ||
        sizeFilter !== 'ALL' ||
        search.trim() !== '') && (
        <div className="flex items-center gap-2 flex-wrap mb-6">
          {category !== 'ALL' && (
            <button
              type="button"
              onClick={() => setCategory('ALL')}
              className="px-3 py-1 bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-medium text-[#080808] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Category: {category}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          {availabilityFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setAvailabilityFilter('ALL')}
              className="px-3 py-1 bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-medium text-[#080808] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{availabilityFilter === 'IN_STOCK' ? 'Ready to Ship' : 'Custom Fit'}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          {[
            { label: 'Colour', val: colorFilter, clear: () => setColorFilter('ALL') },
            { label: 'Fabric', val: fabricFilter, clear: () => setFabricFilter('ALL') },
            { label: 'Occasion', val: occasionFilter, clear: () => setOccasionFilter('ALL') },
            { label: 'Work', val: embellishmentFilter, clear: () => setEmbellishmentFilter('ALL') },
            { label: 'Size', val: sizeFilter, clear: () => setSizeFilter('ALL') },
          ]
            .filter((f) => f.val !== 'ALL')
            .map((f) => (
              <button
                key={f.label}
                type="button"
                onClick={f.clear}
                className="px-3 py-1 bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-medium text-[#080808] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{f.label}: {f.val}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
          <button
            type="button"
            onClick={() => {
              setCategory('ALL');
              setAvailabilityFilter('ALL');
              setColorFilter('ALL');
              setFabricFilter('ALL');
              setOccasionFilter('ALL');
              setEmbellishmentFilter('ALL');
              setSizeFilter('ALL');
              setSearch('');
            }}
            className="text-xs font-semibold text-[#111111] underline ml-2 cursor-pointer"
          >
            Clear All
          </button>
        </div>
      )}

      {/* Main Two-Column Discovery Layout: Filter Sidebar + Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Filter Sidebar (Desktop + Mobile Slide-Over Drawer) */}
        <aside
          className={`${
            mobileFiltersOpen
              ? 'fixed inset-0 z-50 bg-black/40 flex justify-start lg:static lg:bg-transparent lg:block'
              : 'hidden'
          } lg:block lg:col-span-3 xl:col-span-2 space-y-4`}
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            className="panel-luxury rounded-[12px] border border-[#EFE8D8] p-4 space-y-4 w-72 max-w-full h-full overflow-y-auto lg:w-auto lg:h-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between lg:hidden border-b border-[#EFE8D8] pb-3">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#111111]">Filters</span>
              <button type="button" onClick={() => setMobileFiltersOpen(false)} className="p-1 text-[#080808]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#111111] mb-3">
                Category
              </h3>
              <div className="space-y-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setMobileFiltersOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-[6px] text-sm transition-colors cursor-pointer flex items-center justify-between ${
                      category === cat
                        ? 'bg-[#111111] text-white font-semibold'
                        : 'text-[#4A3E2D] hover:bg-[#FFFDF7] hover:text-[#080808]'
                    }`}
                  >
                    <span>{cat === 'ALL' ? 'All Collections' : cat}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[#EFE8D8] pt-5">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#111111] mb-3">
                Quick Filters
              </h3>
              <div className="space-y-1.5">
                {[
                  { id: 'ALL', label: 'All Styles' },
                  { id: 'IN_STOCK', label: 'Ready to Ship' },
                  { id: 'MADE_TO_ORDER', label: 'Custom Fit Available' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAvailabilityFilter(opt.id as any)}
                    className={`w-full text-left px-2.5 py-1.5 text-sm transition-colors cursor-pointer ${
                      availabilityFilter === opt.id
                        ? 'bg-[#FFFDF7] text-[#111111] font-semibold border-l-2 border-[#111111]'
                        : 'text-[#4A3E2D] hover:text-[#080808]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Expandable Attribute Accordions (Strictly Real Stored Values) */}
            {[
              { key: 'color', label: 'Colour', values: availableColors, selected: colorFilter, setSelected: setColorFilter },
              { key: 'fabric', label: 'Fabric', values: availableFabrics, selected: fabricFilter, setSelected: setFabricFilter },
              { key: 'occasion', label: 'Occasion', values: availableOccasions, selected: occasionFilter, setSelected: setOccasionFilter },
              { key: 'embellishment', label: 'Work / Embellishment', values: availableEmbellishments, selected: embellishmentFilter, setSelected: setEmbellishmentFilter },
              { key: 'size', label: 'Size', values: availableSizes, selected: sizeFilter, setSelected: setSizeFilter },
            ].map((acc) => {
              const isOpen = Boolean(openAccordion[acc.key]);
              return (
                <div key={acc.key} className="border-t border-[#EFE8D8] pt-4">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion((prev) => ({ ...prev, [acc.key]: !prev[acc.key] }))}
                    className="w-full flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.18em] text-[#111111] cursor-pointer"
                  >
                    <span>{acc.label}</span>
                    {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                  {isOpen && (
                    <div className="mt-2.5 space-y-1 max-h-40 overflow-y-auto">
                      {acc.values.length === 0 ? (
                        <p className="text-[11px] text-[#4A3E2D] italic">No {acc.label.toLowerCase()} tags configured yet.</p>
                      ) : (
                        ['ALL', ...acc.values].map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => acc.setSelected(val)}
                            className={`w-full text-left px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                              acc.selected === val
                                ? 'bg-[#111111] text-white font-semibold'
                                : 'text-[#4A3E2D] hover:bg-[#FFFDF7]'
                            }`}
                          >
                            {val === 'ALL' ? `All ${acc.label}` : val}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9 xl:col-span-10 min-h-[75vh]">
      {/* Loading / Error / Empty / Grid */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3" aria-label="Loading published collections">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="rounded-xl border border-[#EFE8D8] bg-[#FFFDF7] p-2.5 space-y-2.5">
              <div className="aspect-[4/5] w-full rounded-xl bg-[#F5EBD0]/60 animate-pulse" />
              <div className="h-3 w-1/2 rounded bg-[#EFE8D8] animate-pulse" />
              <div className="h-4 w-3/4 rounded bg-[#EFE8D8] animate-pulse" />
              <div className="h-9 w-full rounded-md bg-[#EFE8D8] animate-pulse" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="p-6 bg-white border border-[#111111] text-center text-sm text-[#111111]">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 panel-luxury rounded-[14px] border border-[#EFE8D8] text-center space-y-4">
          <p className="text-base font-medium text-[#080808]">
            {search.trim()
              ? `No published products matched "${search.trim()}".`
              : 'No published products match your filters.'}
          </p>
          <p className="text-sm text-[#4A3E2D]">
            Try searching for sarees, kurthis, gagra sets, anarkalis, or book bespoke made-to-measure tailoring directly with our studio.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {search.trim() && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('ALL');
                }}
                className="px-4 py-2 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-semibold uppercase tracking-wider text-[#080808] cursor-pointer"
              >
                Clear Search
              </button>
            )}
            {['Saree', 'Kurthi', 'Gagra Top', 'Anarkali / Frock'].map((quickCat) => (
              <button
                key={quickCat}
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory(quickCat);
                }}
                className="px-3.5 py-2 rounded-[8px] border border-[#EFE8D8] bg-white hover:bg-[#FFFDF7] text-xs font-medium text-[#080808] cursor-pointer"
              >
                Browse {quickCat}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onBookTailoring('Blouse')}
              className="btn-luxury-primary"
            >
              Book Custom Tailoring
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {paginatedItems.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                isWishlisted={wishlist.includes(item.id)}
                onToggleWishlist={toggleWishlist}
                onQuickView={openProductModal}
                onAddToCart={(it, notes, qty) => onAddToCart(it, notes, qty)}
                onOpenProduct={(pid) => (onOpenProduct ? onOpenProduct(pid) : openProductModal(item))}
              />
            ))}
          </div>
          {totalPages > 1 && (
            <nav aria-label="Product catalogue pagination" className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE8D8] text-xs">
              <span className="text-[#4A3E2D]">
                Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, filtered.length)} of {filtered.length} pieces
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => {
                    setCurrentPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-4 py-2 rounded-[8px] border border-[#EFE8D8] bg-white hover:border-[#080808] font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="font-bold text-[#080808] px-2">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => {
                    setCurrentPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-4 py-2 rounded-[8px] border border-[#EFE8D8] bg-white hover:border-[#080808] font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </nav>
          )}
        </div>
      )}

      {recentlyViewedIds.length > 0 && (() => {
        const recentItems = recentlyViewedIds
          .map((id) => items.find((i) => i.id === id))
          .filter((x): x is CatalogItem => Boolean(x))
          .slice(0, 4);
        if (recentItems.length === 0) return null;
        return (
          <div className="mt-14 pt-8 border-t border-[#EFE8D8] space-y-5">
            <h2 className="font-luxury-serif text-2xl text-[#080808]">Recently Viewed</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
              {recentItems.map((item) => (
                <ProductCard
                  key={`recent-${item.id}`}
                  product={item}
                  isWishlisted={wishlist.includes(item.id)}
                  onToggleWishlist={toggleWishlist}
                  onQuickView={openProductModal}
                  onAddToCart={(it, notes, qty) => onAddToCart(it, notes, qty)}
                  onOpenProduct={(pid) => (onOpenProduct ? onOpenProduct(pid) : openProductModal(item))}
                />
              ))}
            </div>
          </div>
        );
      })()}
        </div>
      </div>

      {/* Product Detail Modal */}
      {selectedProduct && (() => {
        const galleryUrls = Array.from(
          new Set(
            [
              selectedProduct.imageUrl,
              ...(selectedProduct.imageGallery?.map((g) => g.url) || []),
              ...(selectedProduct.images || []),
            ].filter(Boolean) as string[]
          )
        );
        const currentImg = activeImageUrl || galleryUrls[0] || '';
        const variants = selectedProduct.variants || [];
        const activeVariant = variants[selectedVariantIdx];
        const effectivePrice = (selectedProduct.price || 0) + (activeVariant?.priceAdjustment || 0);
        const maxQty =
          activeVariant && activeVariant.stock > 0
            ? activeVariant.stock
            : selectedProduct.availability === 'OUT_OF_STOCK'
            ? 0
            : 20;
        const isOutOfStock =
          selectedProduct.availability === 'OUT_OF_STOCK' ||
          activeVariant?.availability === 'OUT_OF_STOCK' ||
          (selectedProduct.availability === 'IN_STOCK' && activeVariant && activeVariant.stock <= 0);

        const rawAvail = isOutOfStock
          ? 'OUT_OF_STOCK'
          : activeVariant?.availability || selectedProduct.availability || 'MADE_TO_ORDER';
        const availabilityLabel =
          rawAvail === 'IN_STOCK'
            ? 'Ready to Ship'
            : rawAvail === 'LOW_STOCK'
            ? 'Limited Stock'
            : rawAvail === 'OUT_OF_STOCK'
            ? 'Out of Stock'
            : 'Made to Order';

        return (
          <div
            className="fixed inset-0 z-50 bg-[#080808]/50 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6"
            onClick={() => setSelectedProduct(null)}
          >
            <div
              className="bg-white border border-[#EFE8D8] rounded-sm max-w-3xl w-full grid grid-cols-1 md:grid-cols-12 overflow-hidden shadow-2xl max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Left: Full-bleed Portrait Gallery */}
              <div className="md:col-span-5 bg-[#FFFDF7] relative flex flex-col">
                <div className="aspect-[3/4] md:flex-1 overflow-hidden">
                  {currentImg ? (
                    <img
                      src={currentImg}
                      alt={selectedProduct.name}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs uppercase tracking-widest text-[#4A3E2D]">
                      {selectedProduct.category}
                    </div>
                  )}
                </div>
                {galleryUrls.length > 1 && (
                  <div className="flex gap-2 p-3 bg-white border-t border-[#EFE8D8] overflow-x-auto">
                    {galleryUrls.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => setActiveImageUrl(url)}
                        className={`w-12 h-14 shrink-0 border overflow-hidden cursor-pointer ${
                          currentImg === url ? 'border-[#111111] ring-1 ring-[#111111]' : 'border-[#EFE8D8]'
                        }`}
                      >
                        <img src={url} alt="" className="w-full h-full object-cover object-top" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Editorial Quick View Details */}
              <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5 overflow-y-auto">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-[11px] text-[#111111] uppercase tracking-widest font-semibold">
                          {selectedProduct.category}
                        </span>
                        {(activeVariant?.sku || selectedProduct.sku) && (
                          <span className="text-[11px] text-[#4A3E2D]">
                            • SKU: {activeVariant?.sku || selectedProduct.sku}
                          </span>
                        )}
                      </div>
                      <h2 className="font-luxury-serif text-2xl text-[#080808] mt-1 leading-snug">
                        {selectedProduct.name}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      aria-label="Close product details"
                      className="w-8 h-8 rounded-[6px] border border-[#EFE8D8] flex items-center justify-center text-[#4A3E2D] hover:border-[#111111] hover:text-[#080808] shrink-0 cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xl font-semibold text-[#111111] tabular-nums">
                      {effectivePrice > 0 ? `₹${effectivePrice.toLocaleString('en-IN')}` : 'Custom Quote'}
                    </span>
                    {selectedProduct.mrp && selectedProduct.mrp > effectivePrice && effectivePrice > 0 && (
                      <span className="text-sm line-through text-[#4A3E2D] tabular-nums">
                        ₹{selectedProduct.mrp.toLocaleString('en-IN')}
                      </span>
                    )}
                    <span
                      className={`ml-auto px-2.5 py-0.5 text-[11px] font-medium rounded-sm border ${
                        isOutOfStock
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-[#FFFDF7] text-[#080808] border-[#EFE8D8]'
                      }`}
                    >
                      {availabilityLabel}
                    </span>
                  </div>

                  {selectedProduct.description && (
                    <p className="text-sm text-[#4A3E2D] leading-relaxed">{selectedProduct.description}</p>
                  )}

                  {selectedProduct.fabricNote && (
                    <div className="text-xs text-[#4A3E2D] bg-[#FFFDF7] px-3.5 py-2.5 border border-[#EFE8D8] rounded-sm">
                      <strong className="text-[#080808]">Fabric &amp; Craft:</strong>{' '}
                      {selectedProduct.fabricNote}
                    </div>
                  )}

                  {variants.length > 0 && (
                    <div>
                      <span className="text-xs font-semibold text-[#080808] block mb-2">
                        Size &amp; Colour
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {variants.map((v, idx) => {
                          const selected = idx === selectedVariantIdx;
                          return (
                            <button
                              key={`${v.sku || v.size}-${v.color}-${idx}`}
                              type="button"
                              onClick={() => {
                                setSelectedVariantIdx(idx);
                                setQuantity(1);
                              }}
                              className={`px-3.5 py-1.5 text-xs rounded-sm cursor-pointer transition-colors ${
                                selected
                                  ? 'border-2 border-[#111111] bg-[#111111] text-white font-semibold'
                                  : 'border border-[#EFE8D8] bg-white text-[#080808] hover:border-[#111111]'
                              }`}
                            >
                              {v.size} · {v.color}
                              {v.priceAdjustment ? ` (+₹${v.priceAdjustment})` : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4 pt-1">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-[#080808]">Quantity</span>
                      <div className="inline-flex items-center border border-[#EFE8D8] rounded-sm">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          className="px-2.5 py-1 text-sm text-[#080808] hover:bg-[#FFFDF7] cursor-pointer"
                        >
                          -
                        </button>
                        <span className="px-3 py-1 text-sm font-medium text-[#080808] tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.min(Math.max(1, maxQty), q + 1))}
                          className="px-2.5 py-1 text-sm text-[#080808] hover:bg-[#FFFDF7] cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    {activeVariant && activeVariant.stock > 0 && (
                      <span className="text-xs text-[#4A3E2D] tabular-nums">
                        {activeVariant.stock} in stock
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#080808] mb-1.5">
                      Customization Notes <span className="font-normal text-[#4A3E2D]">(Optional)</span>
                    </label>
                    <textarea
                      rows={2}
                      value={customNotes}
                      onChange={(e) => setCustomNotes(e.target.value)}
                      placeholder="Neckline, sleeve length, or lining preference..."
                      className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-sm focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 pt-4 border-t border-[#EFE8D8]">
                  <button
                    type="button"
                    disabled={Boolean(isOutOfStock)}
                    onClick={() => handleAdd(selectedProduct, quantity, activeVariant)}
                    className="w-full py-3 rounded-sm bg-[#111111] hover:bg-[#111111] text-white text-xs font-semibold uppercase tracking-wider text-center cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {isOutOfStock ? 'Out of Stock' : 'Add to Bag'}
                  </button>
                  <div className="flex gap-2.5">
                    {onOpenProduct && (
                      <button
                        type="button"
                        onClick={() => {
                          const pid = selectedProduct.id;
                          setSelectedProduct(null);
                          onOpenProduct(pid);
                        }}
                        className="flex-1 py-2.5 rounded-sm border border-[#111111] text-[#111111] hover:bg-[#FFFDF7] text-xs font-semibold uppercase tracking-wider text-center cursor-pointer transition-colors"
                      >
                        View Full Details
                      </button>
                    )}
                    {selectedProduct.customizable && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProduct(null);
                          onBookTailoring(selectedProduct.category);
                        }}
                        className="flex-1 py-2.5 rounded-sm border border-[#EFE8D8] text-[#080808] hover:border-[#111111] hover:bg-[#FFFDF7] text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Scissors className="w-3.5 h-3.5" /> Customize Fit
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
