import React, { useState } from 'react';
import { Heart, Eye, ShoppingBag, Check } from 'lucide-react';
import type { CatalogItem } from './ShopPage';
import { toOptimizedMediaUrl, buildMediaSrcSet } from '../utils/mediaUrl';

const COLOR_HEX_MAP: Record<string, string> = {
  burgundy: '#6D1B2D',
  wine: '#5E1A2C',
  maroon: '#7A1820',
  red: '#B91C1C',
  crimson: '#9E1B32',
  ivory: '#FFFDF7',
  cream: '#F5EBD0',
  white: '#FFFFFF',
  beige: '#F5EBD0',
  gold: '#D6B66B',
  mustard: '#D6B66B',
  yellow: '#D6B66B',
  black: '#080808',
  charcoal: '#080808',
  navy: '#1D2D44',
  blue: '#2D527C',
  teal: '#1F5C61',
  emerald: '#1A563C',
  green: '#2E6B47',
  pink: '#D78A9C',
  rose: '#C56E82',
  peach: '#E4A88B',
  coral: '#D86A54',
  purple: '#5B3464',
  lavender: '#B39EC7',
};

function resolveSwatchColor(name: string): string {
  const key = String(name || '').trim().toLowerCase();
  for (const [token, hex] of Object.entries(COLOR_HEX_MAP)) {
    if (key.includes(token)) return hex;
  }
  return '#D6B66B';
}

export interface ProductCardProps {
  product: CatalogItem;
  isWishlisted?: boolean;
  badgeHint?: 'NEW' | 'BESTSELLER' | null;
  onToggleWishlist?: (productId: string) => void;
  onQuickView?: (product: CatalogItem) => void;
  onAddToCart?: (item: CatalogItem, notes?: string, quantity?: number) => void;
  onOpenProduct: (productId: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted = false,
  badgeHint = null,
  onToggleWishlist,
  onQuickView,
  onAddToCart,
  onOpenProduct,
}) => {
  const [hovered, setHovered] = useState(false);
  const [added, setAdded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [useContain, setUseContain] = useState(false);

  const primaryImage =
    product.imageUrl ||
    product.imageGallery?.find((g) => g.isPrimary)?.url ||
    product.images?.[0] ||
    '';

  const secondaryImage =
    product.images?.find((u) => u && u !== primaryImage) ||
    product.imageGallery?.find((g) => g.url && g.url !== primaryImage)?.url ||
    '';

  const variants = Array.isArray(product.variants) ? product.variants : [];
  const uniqueColors = Array.from(new Set(variants.map((v) => String(v.color || '').trim()).filter(Boolean)));
  const uniqueSizes = Array.from(
    new Set(
      (variants.length > 0
        ? variants.map((v) => String(v.size || '').trim())
        : Array.isArray(product.sizes)
          ? product.sizes.map((s) => String(s || '').trim())
          : []
      ).filter(Boolean)
    )
  );
  const [selectedColor, setSelectedColor] = useState<string>(uniqueColors[0] || '');

  const price = Number(product.price || 0);
  const mrp = Number(product.mrp || 0);
  const discountPct = mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;

  const isOutOfStock =
    product.availability === 'OUT_OF_STOCK' ||
    (variants.length > 0 &&
      variants.every((v) => Number(v.stock || 0) <= 0) &&
      product.availability !== 'MADE_TO_ORDER');

  // Priority badge selection (max 1 badge so cards stay clean & luxury)
  let priorityBadge: { label: string; tone: string } | null = null;
  if (isOutOfStock) {
    priorityBadge = { label: 'Out of Stock', tone: 'bg-[#080808]/90 text-white' };
  } else if (discountPct >= 5) {
    priorityBadge = { label: `${discountPct}% Off`, tone: 'bg-[#111111] text-white' };
  } else if (badgeHint === 'NEW') {
    priorityBadge = { label: 'New Arrival', tone: 'bg-[#FFFDF7]/95 text-[#111111] border border-[#D6B66B]/50' };
  } else if (badgeHint === 'BESTSELLER') {
    priorityBadge = { label: 'Bestseller', tone: 'bg-[#D6B66B] text-[#080808]' };
  }

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      const ratio = img.naturalWidth / img.naturalHeight;
      // Wide landscape/collage (>1.05) gets object-contain so garment details aren't cut off
      if (ratio > 1.05) {
        setUseContain(true);
      }
    }
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onAddToCart || isOutOfStock || price <= 0) return;
    const note = selectedColor ? `Colour: ${selectedColor}` : undefined;
    onAddToCart(product, note, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <article
      className="group card-luxury gcg-cv-card p-2.5 flex flex-col justify-between transition-all duration-300 hover:border-[#D6B66B]/80 hover:shadow-md"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* 1. 4:5 Portrait Image Container */}
      <div className="relative w-full aspect-[4/5] rounded-xl bg-[#F5EBD0]/60 overflow-hidden border border-[#EFE8D8]">
        <button
          type="button"
          onClick={() => onOpenProduct(product.id)}
          aria-label={`View ${product.name}`}
          className="block w-full h-full p-0 border-0 bg-transparent cursor-pointer"
        >
          {primaryImage && !imgError ? (
            <>
              <img
                src={toOptimizedMediaUrl(primaryImage, 400)}
                srcSet={buildMediaSrcSet(primaryImage)}
                sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 240px"
                alt={product.name}
                width={400}
                height={500}
                loading="lazy"
                decoding="async"
                onLoad={handleImageLoad}
                onError={() => setImgError(true)}
                className={`w-full h-full transition-all duration-500 ease-out ${
                  useContain ? 'object-contain p-2' : 'object-cover object-top'
                } ${
                  secondaryImage && hovered
                    ? 'opacity-0 scale-[1.02]'
                    : 'opacity-100 group-hover:scale-[1.03]'
                }`}
              />
              {secondaryImage && (
                <img
                  src={toOptimizedMediaUrl(secondaryImage, 400)}
                  srcSet={buildMediaSrcSet(secondaryImage)}
                  sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 240px"
                  alt=""
                  aria-hidden="true"
                  width={400}
                  height={500}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className={`absolute inset-0 w-full h-full transition-all duration-500 ease-out ${
                    useContain ? 'object-contain p-2' : 'object-cover object-top'
                  } ${hovered ? 'opacity-100 scale-[1.03]' : 'opacity-0'}`}
                />
              )}
            </>
          ) : (
            <span className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[#FFFDF7]" aria-hidden="true">
              <span className="font-luxury-serif text-2xl text-[#111111]/40">GCG</span>
            </span>
          )}
        </button>

        {/* 2. Priority Badge */}
        {priorityBadge && (
          <span
            className={`pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-md text-xs font-semibold ${priorityBadge.tone}`}
          >
            {priorityBadge.label}
          </span>
        )}

        {/* 3. Wishlist Button */}
        {onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product.id);
            }}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            aria-pressed={isWishlisted}
            className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-white/95 backdrop-blur-xs border border-[#080808]/15 text-[#080808] flex items-center justify-center hover:bg-[#080808] hover:text-white transition-colors cursor-pointer shadow-md"
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} strokeWidth={2.25} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* 5-9. Product Information */}
      <div className="pt-2.5 pb-1 space-y-1 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs tracking-[0.04em] text-[#8F702E] font-semibold truncate">
            {product.category}
          </p>
          <span
            className={`text-xs font-medium shrink-0 ${
              isOutOfStock ? 'text-rose-700' : 'text-[#4A3E2D]'
            }`}
          >
            {isOutOfStock
              ? 'Out of Stock'
              : product.availability === 'IN_STOCK'
                ? 'In Stock'
                : 'Made to Order'}
          </span>
        </div>
        <h3 className="font-luxury-serif text-base leading-snug text-[#080808] transition-colors">
          <a
            href={`/products/${encodeURIComponent(product.id)}`}
            title={product.name}
            onClick={(e) => {
              e.preventDefault();
              onOpenProduct(product.id);
            }}
            className="inline-block min-h-[24px] leading-snug line-clamp-2 hover:underline focus-visible:underline"
          >
            {product.name}
          </a>
        </h3>

        <div className="flex flex-wrap items-baseline gap-1.5 pt-0.5 luxury-price">
          <span className="text-sm font-semibold text-[#080808]">
            {price > 0 ? `₹${price.toLocaleString('en-IN')}` : 'Custom Quote'}
          </span>
          {mrp > price && price > 0 && (
            <>
              <span className="text-xs line-through text-[#4A3E2D]">
                ₹{mrp.toLocaleString('en-IN')}
              </span>
              <span className="text-xs font-semibold text-[#8F702E]">
                ({discountPct}% off)
              </span>
            </>
          )}
        </div>

        {uniqueSizes.length > 0 && (
          <p className="text-xs text-[#4A3E2D] truncate" title={`Available sizes: ${uniqueSizes.join(', ')}`}>
            Sizes: {uniqueSizes.slice(0, 5).join(', ')}{uniqueSizes.length > 5 ? ` +${uniqueSizes.length - 5}` : ''}
          </p>
        )}

        {uniqueColors.length > 0 && (
          <div className="flex flex-wrap items-center gap-0.5 pt-0.5">
            {uniqueColors.slice(0, 5).map((clr) => (
              <button
                key={clr}
                type="button"
                title={clr}
                aria-label={`Select colour ${clr} for ${product.name}`}
                aria-pressed={selectedColor === clr}
                onClick={() => setSelectedColor(clr)}
                className="min-w-[24px] min-h-[24px] inline-flex items-center justify-center rounded-full cursor-pointer transition-transform hover:scale-110"
              >
                <span
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 rounded-full border block ${
                    selectedColor === clr
                      ? 'border-[#080808] ring-1 ring-[#080808]'
                      : 'border-[#EFE8D8]'
                  }`}
                  style={{ backgroundColor: resolveSwatchColor(clr) }}
                />
              </button>
            ))}
            {uniqueColors.length > 5 && (
              <span className="text-xs text-[#4A3E2D] pl-1">+{uniqueColors.length - 5}</span>
            )}
          </div>
        )}
      </div>

      {/* Persistent Primary Actions (Visible on Desktop & Touch Devices) */}
      {(onQuickView || (onAddToCart && !isOutOfStock && price > 0)) && (
        <div className="mt-2 pt-2 border-t border-[#EFE8D8] flex items-center gap-1.5">
          {onAddToCart && !isOutOfStock && price > 0 && (
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={`Add ${product.name} to bag`}
              className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#080808] hover:bg-[#1C170F] text-[#FFFDF7] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              {added ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{added ? 'Added' : 'Add to bag'}</span>
            </button>
          )}
          {onQuickView && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickView(product);
              }}
              aria-label={`Quick view ${product.name}`}
              className={`${
                onAddToCart && !isOutOfStock && price > 0 ? 'min-w-[38px] px-2.5' : 'flex-1 px-3'
              } min-h-[38px] py-1.5 rounded-md bg-white hover:bg-[#FAF4EB] text-[#080808] border border-[#D6B66B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              {!(onAddToCart && !isOutOfStock && price > 0) && <span>Quick View</span>}
            </button>
          )}
        </div>
      )}
    </article>
  );
};
