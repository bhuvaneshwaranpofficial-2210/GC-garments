import React, { useEffect, useRef, useState } from 'react';
import { X, ShoppingBag, Heart, Check, ArrowRight, Sparkles } from 'lucide-react';
import type { CatalogItem, CatalogVariantOption } from './ShopPage';

export interface ProductQuickViewModalProps {
  product: CatalogItem;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (item: CatalogItem, notes?: string, quantity?: number) => void;
  onOpenProduct: (productId: string) => void;
  onClose: () => void;
}

export const ProductQuickViewModal: React.FC<ProductQuickViewModalProps> = ({
  product,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
  onOpenProduct,
  onClose,
}) => {
  const gallery = [
    ...(product.imageUrl ? [product.imageUrl] : []),
    ...(Array.isArray(product.images) ? product.images : []),
    ...(Array.isArray(product.imageGallery) ? product.imageGallery.map((g) => g.url) : []),
  ].filter((u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx);

  const [activeImage, setActiveImage] = useState<string>(gallery[0] || '');
  const variants: CatalogVariantOption[] = Array.isArray(product.variants) ? product.variants : [];
  const [selectedVariantIdx, setSelectedVariantIdx] = useState<number>(0);
  const [selectedSize, setSelectedSize] = useState<string>(
    variants[0]?.size || (Array.isArray(product.sizes) && product.sizes[0]) || '',
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [added, setAdded] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeVariant = variants[selectedVariantIdx];
  const basePrice = Number(product.price || 0);
  const unitPrice = basePrice > 0 ? basePrice + Number(activeVariant?.priceAdjustment || 0) : 0;
  const mrp = Number(product.mrp || 0);
  const discountPct = mrp > unitPrice && unitPrice > 0 ? Math.round(((mrp - unitPrice) / mrp) * 100) : 0;

  const isOutOfStock =
    product.availability === 'OUT_OF_STOCK' ||
    (variants.length > 0 && variants.every((v) => Number(v.stock || 0) <= 0 && product.availability !== 'MADE_TO_ORDER'));

  const uniqueColors = Array.from(new Set(variants.map((v) => v.color).filter(Boolean)));
  const uniqueSizes =
    variants.length > 0
      ? Array.from(new Set(variants.map((v) => v.size).filter(Boolean)))
      : Array.isArray(product.sizes)
        ? product.sizes
        : [];

  const isCustomQuote = unitPrice <= 0;

  const handleAdd = () => {
    if (isOutOfStock || isCustomQuote) return;
    const notesParts: string[] = [];
    if (activeVariant?.sku) notesParts.push(`SKU: ${activeVariant.sku}`);
    if (selectedSize) notesParts.push(`Size: ${selectedSize}`);
    if (activeVariant?.color) notesParts.push(`Colour: ${activeVariant.color}`);
    onAddToCart({ ...product, price: unitPrice }, notesParts.join(' · ') || undefined, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${product.name}`}
    >
      <div
        className="modal-luxury border border-[#EFE8D8] max-w-4xl w-full rounded-[16px] overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Portrait Image & Thumbnails */}
        <div className="md:col-span-6 bg-[#FFFDF7] p-4 sm:p-6 flex flex-col gap-3">
          <div className="relative aspect-[3/4] w-full bg-white rounded-[10px] overflow-hidden border border-[#EFE8D8]">
            {activeImage ? (
              <img
                src={activeImage}
                alt={product.name}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-[#4A3E2D]">
                <span className="font-luxury-serif text-3xl text-[#111111]/40">GCG</span>
                <span className="text-[11px] uppercase tracking-[0.2em] mt-1">{product.category}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label="Toggle wishlist"
              className="absolute top-3 right-3 w-9 h-9 rounded-[6px] bg-white/95 border border-[#EFE8D8] flex items-center justify-center text-[#111111] hover:border-[#111111] cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#111111]' : ''}`} />
            </button>
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {gallery.slice(0, 6).map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setActiveImage(url)}
                  className={`w-14 h-18 shrink-0 rounded-[6px] border overflow-hidden cursor-pointer ${
                    activeImage === url ? 'border-[#111111] ring-1 ring-[#111111]' : 'border-[#EFE8D8]'
                  }`}
                >
                  <img src={url} alt="" className="w-full h-full object-cover object-top" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Info & Actions */}
        <div className="md:col-span-6 p-5 sm:p-7 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#111111] font-semibold">
                  {product.category}
                </p>
                <h2 className="font-luxury-serif text-2xl sm:text-3xl text-[#080808] mt-1 leading-tight">
                  {product.name}
                </h2>
                {product.sku && (
                  <p className="text-[11px] text-[#4A3E2D] mt-1">SKU: {product.sku}</p>
                )}
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close quick view"
                className="min-w-[36px] min-h-[36px] rounded-md flex items-center justify-center text-[#4A3E2D] hover:text-[#080808] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-baseline gap-2.5 pt-1">
              <span className="luxury-price text-xl font-bold text-[#080808]">
                {unitPrice > 0 ? `₹${unitPrice.toLocaleString('en-IN')}` : 'Custom Quote'}
              </span>
              {mrp > unitPrice && unitPrice > 0 && (
                <span className="luxury-price text-sm line-through text-[#4A3E2D]">
                  ₹{mrp.toLocaleString('en-IN')}
                </span>
              )}
              {discountPct > 0 && (
                <span className="text-xs font-bold text-[#111111] bg-[#FFFDF7] px-2 py-0.5 rounded-[6px] border border-[#D6B66B]/40">
                  {discountPct}% OFF
                </span>
              )}
            </div>

            <div className="text-xs">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] font-semibold uppercase tracking-wider text-[10px] border ${
                  isOutOfStock
                    ? 'bg-red-50 text-red-800 border-red-200'
                    : 'bg-[#FFFDF7] text-[#111111] border-[#D6B66B]/40'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                {isOutOfStock
                  ? 'Out of Stock'
                  : product.availability === 'IN_STOCK'
                    ? 'Ready to Ship'
                    : 'Made to Order'}
              </span>
            </div>

            {product.description && (
              <p className="text-xs text-[#4A3E2D] leading-relaxed line-clamp-3">
                {product.description}
              </p>
            )}

            {/* Colours */}
            {uniqueColors.length > 0 && (
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-[#080808] mb-2">
                  Colour: <span className="text-[#111111]">{activeVariant?.color || uniqueColors[0]}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {uniqueColors.map((clr) => {
                    const idx = variants.findIndex((v) => v.color === clr);
                    const selected = activeVariant?.color === clr;
                    return (
                      <button
                        key={clr}
                        type="button"
                        onClick={() => idx >= 0 && setSelectedVariantIdx(idx)}
                        className={`px-3 py-1.5 rounded-[6px] text-xs border cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#111111] bg-[#111111] text-white font-semibold'
                            : 'border-[#EFE8D8] bg-white text-[#080808] hover:border-[#111111]'
                        }`}
                      >
                        {clr}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sizes */}
            {uniqueSizes.length > 0 && (
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-[#080808] mb-2">
                  Select Size
                </p>
                <div className="flex flex-wrap gap-2">
                  {uniqueSizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        setSelectedSize(sz);
                        const idx = variants.findIndex(
                          (v) => v.size === sz && (!activeVariant?.color || v.color === activeVariant.color),
                        );
                        if (idx >= 0) setSelectedVariantIdx(idx);
                      }}
                      className={`min-w-[42px] px-3 py-1.5 rounded-[6px] text-xs border cursor-pointer transition-colors ${
                        selectedSize === sz
                          ? 'border-[#111111] bg-[#FFFDF7] text-[#111111] font-bold'
                          : 'border-[#EFE8D8] bg-white text-[#080808] hover:border-[#111111]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#EFE8D8]">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center rounded-[8px] border border-[#EFE8D8] bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-2.5 text-xs font-bold cursor-pointer"
                >
                  −
                </button>
                <span className="px-3 text-xs font-bold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="px-3 py-2.5 text-xs font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
              <button
                type="button"
                disabled={isOutOfStock || isCustomQuote}
                onClick={handleAdd}
                className="flex-1 py-3 px-4 rounded-[8px] bg-[#111111] hover:bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {added ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                <span>
                  {isCustomQuote
                    ? 'Custom Quote Only'
                    : isOutOfStock
                      ? 'Out of Stock'
                      : added
                        ? 'Added to Bag'
                        : 'Add to Bag'}
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProduct(product.id);
              }}
              className="w-full py-2.5 rounded-[8px] border border-[#080808] text-[#080808] hover:bg-[#FFFDF7] text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>View Full Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
