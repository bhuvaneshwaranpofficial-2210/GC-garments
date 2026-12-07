import React, { useEffect, useState } from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import { CatalogItem } from './ShopPage';
import { ProductCard } from './ProductCard';

interface WishlistPageProps {
  wishlist: string[];
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (item: CatalogItem, notes?: string, quantity?: number) => void;
  onOpenProduct: (productId: string) => void;
  onNavigateShop: () => void;
  onBookTailoring: () => void;
}

export const WishlistPage: React.FC<WishlistPageProps> = ({
  wishlist,
  onToggleWishlist,
  onAddToCart,
  onOpenProduct,
  onNavigateShop,
  onBookTailoring,
}) => {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/catalog')
      .then((r) => (r.ok ? r.json() : []))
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
            price: Number(p.price || 0),
            mrp: p.mrp ? Number(p.mrp) : undefined,
            availability: p.availability || 'MADE_TO_ORDER',
            imageUrl: p.mainImage || (Array.isArray(p.images) && p.images[0]) || '',
            images: Array.isArray(p.images) ? p.images : [],
            variants: Array.isArray(p.variants) ? p.variants : [],
          }))
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const savedItems = items.filter((item) => wishlist.includes(item.id));

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-6">
      <div className="border-b border-[#D7D1C9] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#706862] mb-1">
            Home / Wishlist
          </p>
          <h1 className="font-luxury-serif text-[26px] sm:text-[34px] lg:text-[38px] leading-tight text-[#282321] tracking-tight">
            Saved Wishlist
          </h1>
          <p className="text-[13px] text-[#706862] mt-1">
            {savedItems.length} {savedItems.length === 1 ? 'style' : 'styles'} saved for later
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateShop}
          className="px-4 py-2 rounded-[7px] border border-[#D7D1C9] bg-white hover:border-[#2B211E] text-xs font-semibold uppercase tracking-wider text-[#282321] cursor-pointer transition-colors"
        >
          Continue Shopping
        </button>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-[#706862]">Loading your saved styles...</div>
      ) : savedItems.length === 0 ? (
        <div className="p-12 panel-luxury rounded-[14px] border border-[#D7D1C9] text-center space-y-4">
          <Heart className="w-10 h-10 text-[#C69B45] mx-auto stroke-[1.5]" />
          <h2 className="font-luxury-serif text-2xl text-[#282321]">Your wishlist is currently empty</h2>
          <p className="text-sm text-[#706862] max-w-md mx-auto">
            Tap the heart icon on any saree, kurthi, gagra set, or anarkali to save your favourite styles here.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button type="button" onClick={onNavigateShop} className="btn-luxury-primary inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              <span>Explore Catalogue</span>
            </button>
            <button
              type="button"
              onClick={onBookTailoring}
              className="px-6 py-2.5 rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB] text-xs font-semibold uppercase tracking-wider text-[#282321] cursor-pointer hover:border-[#2B211E] transition-colors"
            >
              Book Custom Tailoring
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
          {savedItems.map((item) => (
            <ProductCard
              key={item.id}
              product={item}
              isWishlisted={true}
              onToggleWishlist={onToggleWishlist}
              onQuickView={() => onOpenProduct(item.id)}
              onAddToCart={(it, notes, qty) => onAddToCart(it, notes, qty)}
              onOpenProduct={onOpenProduct}
            />
          ))}
        </div>
      )}
    </div>
  );
};
