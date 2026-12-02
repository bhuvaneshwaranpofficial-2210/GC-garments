import React, { useState, useEffect } from 'react';
import { Search, ShoppingBag, Scissors, X, Check, Heart, ChevronDown, ChevronUp } from 'lucide-react';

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
  onAddToCart: (item: CatalogItem, notes?: string, quantity?: number) => void;
  onBookTailoring: (category: string) => void;
  onOpenProduct?: (productId: string) => void;
}

export const ShopPage: React.FC<ShopPageProps> = ({
  initialCategory = 'ALL',
  onAddToCart,
  onBookTailoring,
  onOpenProduct,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(initialCategory || 'ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<'ALL' | 'IN_STOCK' | 'MADE_TO_ORDER'>('ALL');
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
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');
  const [wishlist, setWishlist] = useState<string[]>([]);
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
    setWishlist((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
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
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.sku && item.sku.toLowerCase().includes(q));
      return matchCat && matchAvail && matchColor && matchFabric && matchOccasion && matchEmbellishment && matchSize && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'price_asc') return (a.price || 0) - (b.price || 0);
      if (sortBy === 'price_desc') return (b.price || 0) - (a.price || 0);
      return 0;
    });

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
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Breadcrumb & Editorial Page Heading */}
      <div className="border-b border-[#DED5CA] pb-6 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#625C57] mb-2">
            Home / New Arrivals {category !== 'ALL' ? `/ ${category}` : ''}
          </p>
          <h1 className="font-luxury-serif text-3xl sm:text-5xl text-[#292625] tracking-tight">
            {category === 'ALL' ? 'NEW ARRIVALS' : category.toUpperCase()}
          </h1>
          <p className="text-sm text-[#625C57] mt-1.5">
            Discover the latest additions to the Giriraj collection &middot; {filtered.length} {filtered.length === 1 ? 'Style' : 'Styles'}
          </p>
        </div>

        {/* Search, Mobile Filter Trigger & Sort */}
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-white border border-[#DED5CA] text-[#292625] cursor-pointer"
          >
            Filters
          </button>
          <div className="relative">
            <Search className="w-4 h-4 text-[#625C57] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search styles, categories..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-[#DED5CA] w-56 focus:outline-none focus:border-[#571B2A]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 text-sm bg-white border border-[#DED5CA] focus:outline-none focus:border-[#571B2A]"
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
              className="px-3 py-1 bg-[#F8F5EF] border border-[#DED5CA] text-xs font-medium text-[#292625] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Category: {category}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          {availabilityFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setAvailabilityFilter('ALL')}
              className="px-3 py-1 bg-[#F8F5EF] border border-[#DED5CA] text-xs font-medium text-[#292625] inline-flex items-center gap-1.5 cursor-pointer"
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
                className="px-3 py-1 bg-[#F8F5EF] border border-[#DED5CA] text-xs font-medium text-[#292625] inline-flex items-center gap-1.5 cursor-pointer"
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
            className="text-xs font-semibold text-[#571B2A] underline ml-2 cursor-pointer"
          >
            Clear All
          </button>
        </div>
      )}

      {/* Main Two-Column Discovery Layout: Filter Sidebar + Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Filter Sidebar (Desktop + Mobile Slide-Over Drawer) */}
        <aside
          className={`${
            mobileFiltersOpen
              ? 'fixed inset-0 z-50 bg-black/40 flex justify-start lg:static lg:bg-transparent lg:block'
              : 'hidden'
          } lg:block lg:col-span-3 space-y-6`}
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            className="bg-white border border-[#DED5CA] p-5 space-y-6 w-80 max-w-full h-full overflow-y-auto lg:w-auto lg:h-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between lg:hidden border-b border-[#DED5CA] pb-3">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#571B2A]">Filters</span>
              <button type="button" onClick={() => setMobileFiltersOpen(false)} className="p-1 text-[#292625]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#571B2A] mb-3">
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
                    className={`w-full text-left px-2.5 py-1.5 text-sm transition-colors cursor-pointer flex items-center justify-between ${
                      category === cat
                        ? 'bg-[#571B2A] text-white font-semibold'
                        : 'text-[#625C57] hover:bg-[#F8F5EF] hover:text-[#292625]'
                    }`}
                  >
                    <span>{cat === 'ALL' ? 'All Collections' : cat}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[#DED5CA] pt-5">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#571B2A] mb-3">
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
                        ? 'bg-[#F8F5EF] text-[#571B2A] font-semibold border-l-2 border-[#571B2A]'
                        : 'text-[#625C57] hover:text-[#292625]'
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
                <div key={acc.key} className="border-t border-[#DED5CA] pt-4">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion((prev) => ({ ...prev, [acc.key]: !prev[acc.key] }))}
                    className="w-full flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.18em] text-[#571B2A] cursor-pointer"
                  >
                    <span>{acc.label}</span>
                    {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                  {isOpen && (
                    <div className="mt-2.5 space-y-1 max-h-40 overflow-y-auto">
                      {acc.values.length === 0 ? (
                        <p className="text-[11px] text-[#625C57] italic">No {acc.label.toLowerCase()} tags configured yet.</p>
                      ) : (
                        ['ALL', ...acc.values].map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => acc.setSelected(val)}
                            className={`w-full text-left px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                              acc.selected === val
                                ? 'bg-[#571B2A] text-white font-semibold'
                                : 'text-[#625C57] hover:bg-[#F8F5EF]'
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
        <div className="lg:col-span-9">
      {/* Loading / Error / Empty / Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-[#625C57]">Loading published collections...</div>
      ) : error ? (
        <div className="p-6 bg-white border border-[#571B2A] text-center text-sm text-[#571B2A]">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 bg-white border border-[#DED5CA] text-center space-y-3">
          <p className="text-base font-medium text-[#292625]">No published products match your filters.</p>
          <p className="text-sm text-[#625C57]">
            You can clear filters or book bespoke made-to-measure tailoring directly with our studio.
          </p>
          <button
            type="button"
            onClick={() => onBookTailoring('Blouse')}
            className="btn-luxury-primary"
          >
            Book Custom Tailoring
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
          {filtered.map((item) => {
            const isWished = wishlist.includes(item.id);
            return (
              <div
                key={item.id}
                className="group bg-white border border-[#DED5CA] rounded-sm overflow-hidden hover:border-[#571B2A] transition-colors flex flex-col"
              >
                <div
                  onClick={() => (onOpenProduct ? onOpenProduct(item.id) : openProductModal(item))}
                  className="aspect-[3/4] bg-[#F8F5EF] relative overflow-hidden cursor-pointer"
                >
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      loading="lazy"
                      className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs uppercase tracking-widest text-[#625C57]">
                      {item.category}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWishlist(item.id);
                    }}
                    aria-label="Toggle wishlist"
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 border border-[#DED5CA] text-[#571B2A] flex items-center justify-center cursor-pointer hover:border-[#571B2A] transition-colors"
                  >
                    <Heart className={`w-4 h-4 ${isWished ? 'fill-[#571B2A]' : ''}`} />
                  </button>
                  <div className="absolute inset-x-3 bottom-3 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openProductModal(item);
                      }}
                      className="flex-1 py-2 bg-white/95 text-[#292625] text-[11px] font-semibold uppercase tracking-wider border border-[#DED5CA] hover:border-[#571B2A] cursor-pointer"
                    >
                      Quick View
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAdd(item);
                      }}
                      className="px-3 py-2 bg-[#571B2A] text-white text-[11px] font-semibold uppercase tracking-wider hover:bg-[#3E111E] cursor-pointer inline-flex items-center gap-1"
                    >
                      {addedId === item.id ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div
                  onClick={() => (onOpenProduct ? onOpenProduct(item.id) : openProductModal(item))}
                  className="p-4 flex-1 flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <p className="text-[11px] text-[#571B2A] uppercase tracking-widest font-medium">
                      {item.category}
                    </p>
                    <h3 className="text-sm font-medium text-[#292625] mt-1 group-hover:text-[#571B2A] line-clamp-2">
                      {item.name}
                    </h3>
                  </div>
                  {item.price !== undefined && (
                    <div className="text-sm font-semibold text-[#292625] tabular-nums mt-2.5">
                      {item.price > 0 ? `₹${item.price.toLocaleString('en-IN')}` : 'Custom Quote'}
                      {item.mrp && item.mrp > item.price && (
                        <span className="ml-2 text-xs line-through text-[#625C57] font-normal">
                          ₹{item.mrp.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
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
            className="fixed inset-0 z-50 bg-[#292625]/50 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6"
            onClick={() => setSelectedProduct(null)}
          >
            <div
              className="bg-white border border-[#DED5CA] rounded-sm max-w-3xl w-full grid grid-cols-1 md:grid-cols-12 overflow-hidden shadow-2xl max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Left: Full-bleed Portrait Gallery */}
              <div className="md:col-span-5 bg-[#F8F5EF] relative flex flex-col">
                <div className="aspect-[3/4] md:flex-1 overflow-hidden">
                  {currentImg ? (
                    <img
                      src={currentImg}
                      alt={selectedProduct.name}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs uppercase tracking-widest text-[#625C57]">
                      {selectedProduct.category}
                    </div>
                  )}
                </div>
                {galleryUrls.length > 1 && (
                  <div className="flex gap-2 p-3 bg-white border-t border-[#DED5CA] overflow-x-auto">
                    {galleryUrls.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => setActiveImageUrl(url)}
                        className={`w-12 h-14 shrink-0 border overflow-hidden cursor-pointer ${
                          currentImg === url ? 'border-[#571B2A] ring-1 ring-[#571B2A]' : 'border-[#DED5CA]'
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
                        <span className="text-[11px] text-[#571B2A] uppercase tracking-widest font-semibold">
                          {selectedProduct.category}
                        </span>
                        {(activeVariant?.sku || selectedProduct.sku) && (
                          <span className="text-[11px] text-[#625C57]">
                            • SKU: {activeVariant?.sku || selectedProduct.sku}
                          </span>
                        )}
                      </div>
                      <h2 className="font-luxury-serif text-2xl text-[#292625] mt-1 leading-snug">
                        {selectedProduct.name}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      aria-label="Close product details"
                      className="w-8 h-8 rounded-full border border-[#DED5CA] flex items-center justify-center text-[#625C57] hover:border-[#571B2A] hover:text-[#292625] shrink-0 cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xl font-semibold text-[#571B2A] tabular-nums">
                      {effectivePrice > 0 ? `₹${effectivePrice.toLocaleString('en-IN')}` : 'Custom Quote'}
                    </span>
                    {selectedProduct.mrp && selectedProduct.mrp > effectivePrice && effectivePrice > 0 && (
                      <span className="text-sm line-through text-[#625C57] tabular-nums">
                        ₹{selectedProduct.mrp.toLocaleString('en-IN')}
                      </span>
                    )}
                    <span
                      className={`ml-auto px-2.5 py-0.5 text-[11px] font-medium rounded-sm border ${
                        isOutOfStock
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-[#F8F5EF] text-[#292625] border-[#DED5CA]'
                      }`}
                    >
                      {availabilityLabel}
                    </span>
                  </div>

                  {selectedProduct.description && (
                    <p className="text-sm text-[#625C57] leading-relaxed">{selectedProduct.description}</p>
                  )}

                  {selectedProduct.fabricNote && (
                    <div className="text-xs text-[#625C57] bg-[#F8F5EF] px-3.5 py-2.5 border border-[#DED5CA] rounded-sm">
                      <strong className="text-[#292625]">Fabric &amp; Craft:</strong>{' '}
                      {selectedProduct.fabricNote}
                    </div>
                  )}

                  {variants.length > 0 && (
                    <div>
                      <span className="text-xs font-semibold text-[#292625] block mb-2">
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
                                  ? 'border-2 border-[#571B2A] bg-[#571B2A] text-white font-semibold'
                                  : 'border border-[#DED5CA] bg-white text-[#292625] hover:border-[#571B2A]'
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
                      <span className="text-xs font-semibold text-[#292625]">Quantity</span>
                      <div className="inline-flex items-center border border-[#DED5CA] rounded-sm">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          className="px-2.5 py-1 text-sm text-[#292625] hover:bg-[#F8F5EF] cursor-pointer"
                        >
                          -
                        </button>
                        <span className="px-3 py-1 text-sm font-medium text-[#292625] tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.min(Math.max(1, maxQty), q + 1))}
                          className="px-2.5 py-1 text-sm text-[#292625] hover:bg-[#F8F5EF] cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    {activeVariant && activeVariant.stock > 0 && (
                      <span className="text-xs text-[#625C57] tabular-nums">
                        {activeVariant.stock} in stock
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#292625] mb-1.5">
                      Customization Notes <span className="font-normal text-[#625C57]">(Optional)</span>
                    </label>
                    <textarea
                      rows={2}
                      value={customNotes}
                      onChange={(e) => setCustomNotes(e.target.value)}
                      placeholder="Neckline, sleeve length, or lining preference..."
                      className="w-full px-3 py-2 text-xs border border-[#DED5CA] rounded-sm focus:outline-none focus:border-[#571B2A]"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 pt-4 border-t border-[#DED5CA]">
                  <button
                    type="button"
                    disabled={Boolean(isOutOfStock)}
                    onClick={() => handleAdd(selectedProduct, quantity, activeVariant)}
                    className="w-full py-3 rounded-sm bg-[#571B2A] hover:bg-[#3E111E] text-white text-xs font-semibold uppercase tracking-wider text-center cursor-pointer disabled:opacity-50 transition-colors"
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
                        className="flex-1 py-2.5 rounded-sm border border-[#571B2A] text-[#571B2A] hover:bg-[#F8F5EF] text-xs font-semibold uppercase tracking-wider text-center cursor-pointer transition-colors"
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
                        className="flex-1 py-2.5 rounded-sm border border-[#DED5CA] text-[#292625] hover:border-[#571B2A] hover:bg-[#F8F5EF] text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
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
