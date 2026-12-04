import React, { useState } from 'react';
import { Heart, Eye, ShoppingBag, Check } from 'lucide-react';
import type { CatalogItem } from './ShopPage';

const COLOR_HEX_MAP: Record<string, string> = {
  burgundy: '#571B2A',
  wine: '#5E1B2B',
  maroon: '#6E1D2A',
  red: '#A62828',
  crimson: '#8B1E2E',
  ivory: '#F8F5EF',
  cream: '#F4EFE4',
  white: '#FFFFFF',
  beige: '#DFD2BE',
  gold: '#B99A67',
  mustard: '#C89B3C',
  yellow: '#DFB64B',
  black: '#292625',
  charcoal: '#3A3735',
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
  return '#B99A67';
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
  const uniqueColors = Array.from(new Set(variants.map((v) => v.color).filter(Boolean)));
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
    priorityBadge = { label: 'Out of Stock', tone: 'bg-[#292625]/90 text-white' };
  } else if (discountPct >= 5) {
    priorityBadge = { label: `${discountPct}% Off`, tone: 'bg-[#571B2A] text-white' };
  } else if (badgeHint === 'NEW') {
    priorityBadge = { label: 'New Arrival', tone: 'bg-[#F8F5EF]/95 text-[#571B2A] border border-[#B99A67]/50' };
  } else if (badgeHint === 'BESTSELLER') {
    priorityBadge = { label: 'Bestseller', tone: 'bg-[#B99A67] text-[#292625]' };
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
    if (!onAddToCart || isOutOfStock) return;
    const note = selectedColor ? `Colour: ${selectedColor}` : undefined;
    onAddToCart(product, note, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <article
      className="group bg-[#FFFFFF] flex flex-col justify-between transition-all duration-300"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* 1. 3:4 Portrait Image Container */}
      <div
        onClick={() => onOpenProduct(product.id)}
        className="relative w-full aspect-[3/4] bg-[#F8F5EF] overflow-hidden border border-[#EAE6E1] group-hover:border-[#B99A67]/70 transition-colors cursor-pointer"
      >
        {primaryImage && !imgError ? (
          <>
            <img
              src={primaryImage}
              alt={product.name}
              width={900}
              height={1200}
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
                src={secondaryImage}
                alt={`${product.name} alternate view`}
                width={900}
                height={1200}
                loading="lazy"
                decoding="async"
                className={`absolute inset-0 w-full h-full transition-all duration-500 ease-out ${
                  useContain ? 'object-contain p-2' : 'object-cover object-top'
                } ${hovered ? 'opacity-100 scale-[1.03]' : 'opacity-0'}`}
              />
            )}
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[#F8F5EF]">
            <span className="font-luxury-serif text-2xl text-[#571B2A]/40">GCG</span>
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#625C57]">
              {product.category || 'Atelier Piece'}
            </span>
          </div>
        )}

        {/* 2. Priority Badge */}
        {priorityBadge && (
          <span
            className={`absolute top-2.5 left-2.5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${priorityBadge.tone}`}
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
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/95 border border-[#DED5CA] text-[#571B2A] flex items-center justify-center hover:border-[#571B2A] transition-colors cursor-pointer shadow-xs"
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#571B2A]' : ''}`} />
          </button>
        )}

        {/* 4. Quick View & Add to Bag (Desktop hover + Mobile touch button) */}
        <div className="hidden md:flex absolute inset-x-2.5 bottom-2.5 opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-200 gap-1.5">
          {onQuickView && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickView(product);
              }}
              className="flex-1 py-2 px-2 bg-white/95 hover:bg-white text-[#292625] text-[10px] font-semibold uppercase tracking-[0.14em] border border-[#DED5CA] hover:border-[#571B2A] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Quick View</span>
            </button>
          )}
          {onAddToCart && !isOutOfStock && (
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label="Add to bag"
              className="px-3 py-2 bg-[#571B2A] hover:bg-[#3E111E] text-white text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center cursor-pointer"
            >
              {added ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        {/* Mobile visible Quick View pill */}
        {onQuickView && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickView(product);
            }}
            aria-label={`Quick view ${product.name}`}
            className="md:hidden absolute bottom-2 right-2 w-8 h-8 rounded-full bg-white/95 border border-[#DED5CA] text-[#292625] flex items-center justify-center shadow-xs cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 5-9. Product Information */}
      <div
        onClick={() => onOpenProduct(product.id)}
        className="pt-3 pb-1 space-y-1 cursor-pointer"
      >
        <p className="text-[10px] uppercase tracking-[0.18em] text-[#571B2A] font-semibold truncate">
          {product.category}
        </p>
        <h3 className="text-sm sm:text-[15px] font-medium text-[#292625] group-hover:text-[#571B2A] transition-colors line-clamp-1">
          {product.name}
        </h3>

        <div className="flex flex-wrap items-baseline gap-2 pt-0.5 tabular-nums">
          <span className="text-sm sm:text-[15px] font-semibold text-[#292625]">
            {price > 0 ? `₹${price.toLocaleString('en-IN')}` : 'Custom Quote'}
          </span>
          {mrp > price && price > 0 && (
            <>
              <span className="text-xs line-through text-[#625C57]">
                ₹{mrp.toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] font-semibold text-[#571B2A]">
                ({discountPct}% off)
              </span>
            </>
          )}
        </div>

        {uniqueColors.length > 0 && (
          <div className="flex items-center gap-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
            {uniqueColors.slice(0, 5).map((clr) => (
              <button
                key={clr}
                type="button"
                title={clr}
                aria-label={`Select colour ${clr}`}
                onClick={() => setSelectedColor(clr)}
                className={`w-3.5 h-3.5 rounded-full border cursor-pointer transition-transform ${
                  selectedColor === clr
                    ? 'border-[#571B2A] ring-1 ring-[#571B2A] scale-110'
                    : 'border-[#DED5CA]'
                }`}
                style={{ backgroundColor: resolveSwatchColor(clr) }}
              />
            ))}
            {uniqueColors.length > 5 && (
              <span className="text-[10px] text-[#625C57]">+{uniqueColors.length - 5}</span>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
