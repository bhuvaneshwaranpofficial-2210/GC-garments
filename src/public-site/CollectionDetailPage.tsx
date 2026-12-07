import React, { useEffect, useState } from 'react';
import { ArrowLeft, SlidersHorizontal } from 'lucide-react';
import type { CatalogItem } from './ShopPage';
import { ProductCard } from './ProductCard';
import { ProductQuickViewModal } from './ProductQuickViewModal';

interface CollectionDetailPageProps {
  slug: string;
  wishlist: string[];
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (item: CatalogItem, notes?: string, quantity?: number) => void;
  onOpenProduct: (productId: string) => void;
  onBackToCollections: () => void;
}

export const CollectionDetailPage: React.FC<CollectionDetailPageProps> = ({
  slug,
  wishlist,
  onToggleWishlist,
  onAddToCart,
  onOpenProduct,
  onBackToCollections,
}) => {
  const [collection, setCollection] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [availability, setAvailability] = useState<'ALL' | 'IN_STOCK' | 'MADE_TO_ORDER'>('ALL');
  const [quickViewProduct, setQuickViewProduct] = useState<CatalogItem | null>(null);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    fetch(`/api/public/collections/${encodeURIComponent(slug)}`)
      .then(async (r) => {
        if (r.status === 404) {
          setNotFound(true);
          return null;
        }
        if (!r.ok) throw new Error('Failed to load collection');
        return r.json();
      })
      .then((data) => {
        if (data?.collection) setCollection(data.collection);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-sm text-[#706862]">
        Loading curated collection...
      </div>
    );
  }

  if (notFound || !collection) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-4">
        <h1 className="font-luxury-serif text-3xl text-[#282321]">Collection Unavailable</h1>
        <p className="text-sm text-[#706862]">This collection is currently unpublished or archived.</p>
        <button
          type="button"
          onClick={onBackToCollections}
          className="px-6 py-2.5 rounded-[8px] bg-[#2B211E] hover:bg-[#2B211E] text-white text-xs font-semibold uppercase tracking-widest cursor-pointer transition-colors"
        >
          Explore All Pieces
        </button>
      </div>
    );
  }

  const rawProducts: CatalogItem[] = Array.isArray(collection.products) ? collection.products : [];
  const filtered = rawProducts
    .filter((p) => availability === 'ALL' || p.availability === availability)
    .sort((a, b) => {
      if (sortBy === 'price_asc') return Number(a.price || 0) - Number(b.price || 0);
      if (sortBy === 'price_desc') return Number(b.price || 0) - Number(a.price || 0);
      return 0;
    });

  return (
    <div className="bg-[#FFFFFF] min-h-screen">
      {/* Collection Hero */}
      <section className="relative bg-[#2B211E] text-white overflow-hidden">
        {(collection.bannerImage || collection.coverImage) && (
          <img
            src={collection.bannerImage || collection.coverImage}
            alt={collection.name}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        )}
        <div className="relative max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12 space-y-2.5">
          <button
            type="button"
            onClick={onBackToCollections}
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-[#C69B45] hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Shop</span>
          </button>
          <h1 className="font-luxury-serif font-normal text-[26px] sm:text-[34px] lg:text-[38px] leading-tight text-white">
            {collection.name}
          </h1>
          {collection.description && (
            <p className="text-sm text-white/85 max-w-2xl leading-relaxed">
              {collection.description}
            </p>
          )}
          <p className="text-xs uppercase tracking-[0.2em] text-[#C69B45] pt-0.5">
            {collection.productCount ?? filtered.length} Curated Pieces
          </p>
        </div>
      </section>

      {/* Filters & Product Grid */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D7D1C9]">
          <div className="flex items-center gap-2 text-xs text-[#706862]">
            <SlidersHorizontal className="w-4 h-4 text-[#2B211E]" />
            <span>Showing {filtered.length} of {rawProducts.length} pieces</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value as any)}
              className="px-3.5 py-2 text-xs rounded-[6px] border border-[#D7D1C9] bg-white text-[#282321] focus:outline-none focus:border-[#C69B45]"
            >
              <option value="ALL">All Availability</option>
              <option value="IN_STOCK">Ready to Ship</option>
              <option value="MADE_TO_ORDER">Made to Order</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3.5 py-2 text-xs rounded-[6px] border border-[#D7D1C9] bg-white text-[#282321] focus:outline-none focus:border-[#C69B45]"
            >
              <option value="featured">Featured Order</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-[#706862]">
            No published pieces match the selected filter.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
            {filtered.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                isWishlisted={wishlist.includes(item.id)}
                onToggleWishlist={onToggleWishlist}
                onQuickView={setQuickViewProduct}
                onAddToCart={onAddToCart}
                onOpenProduct={onOpenProduct}
              />
            ))}
          </div>
        )}
      </section>

      {quickViewProduct && (
        <ProductQuickViewModal
          product={quickViewProduct}
          isWishlisted={wishlist.includes(quickViewProduct.id)}
          onToggleWishlist={onToggleWishlist}
          onAddToCart={onAddToCart}
          onOpenProduct={onOpenProduct}
          onClose={() => setQuickViewProduct(null)}
        />
      )}
    </div>
  );
};
