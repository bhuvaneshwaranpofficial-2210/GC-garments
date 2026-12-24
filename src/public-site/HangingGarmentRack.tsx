import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  Heart,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Sparkles,
} from 'lucide-react';
import type { CatalogItem } from './ShopPage';

export interface RackProductItem {
  id: string;
  name: string;
  category: string;
  price: number;
  imageUrl: string;
  variants?: { size?: string; color?: string; price?: number }[];
  catalogItem: CatalogItem;
}

interface HangingGarmentRackProps {
  items: RackProductItem[];
  wishlist?: string[];
  onToggleWishlist?: (productId: string) => void;
  onAddToCart?: (item: CatalogItem, notes?: string, quantity?: number) => void;
  onOpenProduct?: (productId: string) => void;
  onBrowseAll?: () => void;
}

const DEFAULT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'Custom Fit'];

const HangerSvg: React.FC<{ active?: boolean }> = ({ active }) => (
  <svg
    viewBox="0 0 180 64"
    className={`w-[126px] sm:w-[148px] h-[44px] sm:h-[52px] mx-auto transition-transform duration-500 ${
      active ? 'scale-105' : 'scale-95 opacity-85'
    }`}
    aria-hidden="true"
  >
    {/* Brushed Gold Hook wrapping the rod */}
    <path
      d="M90 2 C98 2, 102 9, 97 15 C94 18, 90 19, 90 25"
      fill="none"
      stroke={active ? '#C8A252' : '#9B875B'}
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    {/* Hook collar */}
    <circle cx="90" cy="25" r="3" fill={active ? '#C8A252' : '#9B875B'} />
    {/* Sculpted luxury wooden hanger shoulders */}
    <path
      d="M90 27 L16 53 C11 55, 11 61, 18 61 L162 61 C169 61, 169 55, 164 53 Z"
      fill={active ? '#2B2118' : '#4A3C2E'}
      stroke={active ? '#C8A252' : '#8A7655'}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Inner wood highlight */}
    <path
      d="M90 33 L28 55 L152 55 Z"
      fill="#FAF6F0"
      opacity="0.92"
    />
    {/* Gold boutique center emblem */}
    <rect x="82" y="29" width="16" height="3.2" rx="1.6" fill="#C8A252" />
  </svg>
);

export const HangingGarmentRack: React.FC<HangingGarmentRackProps> = ({
  items,
  wishlist = [],
  onToggleWishlist,
  onAddToCart,
  onOpenProduct,
  onBrowseAll,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [detailProduct, setDetailProduct] = useState<RackProductItem | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('M');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [justAdded, setJustAdded] = useState(false);
  const [swayDir, setSwayDir] = useState<-1 | 0 | 1>(0);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const swayTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{ dragging: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    dragging: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      if (it.category && it.category.trim()) set.add(it.category.trim());
    }
    return ['ALL', ...Array.from(set).slice(0, 7)];
  }, [items]);

  const visibleItems = useMemo(() => {
    if (selectedCategory === 'ALL') return items;
    return items.filter(
      (it) => it.category.trim().toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [items, selectedCategory]);

  // Reset to center-ish item when category changes
  useEffect(() => {
    const startIdx = visibleItems.length > 2 ? Math.min(2, visibleItems.length - 1) : 0;
    setActiveIndex(startIdx);
    setDetailProduct(null);
    requestAnimationFrame(() => scrollToIndex(startIdx, 'auto'));
  }, [selectedCategory, visibleItems.length]);

  const triggerSway = (dir: -1 | 1) => {
    setSwayDir(dir);
    if (swayTimerRef.current) window.clearTimeout(swayTimerRef.current);
    swayTimerRef.current = window.setTimeout(() => setSwayDir(0), 320);
  };

  useEffect(() => {
    return () => {
      if (swayTimerRef.current) window.clearTimeout(swayTimerRef.current);
    };
  }, []);

  const scrollToIndex = (idx: number, behavior: ScrollBehavior = 'smooth') => {
    const el = trackRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(visibleItems.length - 1, idx));
    const card = el.querySelector<HTMLElement>(`[data-rack-idx="${clamped}"]`);
    if (!card) return;
    const targetLeft = card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2;
    el.scrollTo({ left: Math.max(0, targetLeft), behavior });
    setActiveIndex(clamped);
  };

  const handleStep = (delta: -1 | 1) => {
    const next = Math.max(0, Math.min(visibleItems.length - 1, activeIndex + delta));
    if (next !== activeIndex) {
      triggerSway(delta);
      scrollToIndex(next, 'smooth');
    }
  };

  // Detect centered garment while scrolling / swiping
  const handleScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    const centerX = el.scrollLeft + el.clientWidth / 2;
    const cards = el.querySelectorAll<HTMLElement>('[data-rack-idx]');
    let bestIdx = activeIndex;
    let bestDist = Infinity;
    cards.forEach((card) => {
      const idx = Number(card.dataset.rackIdx);
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const dist = Math.abs(cardCenter - centerX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    if (bestIdx !== activeIndex) {
      triggerSway(bestIdx > activeIndex ? 1 : -1);
      setActiveIndex(bestIdx);
    }
  };

  // Smooth mouse drag on desktop
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el) return;
    dragStateRef.current = {
      dragging: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.dragging) return;
    const el = trackRef.current;
    if (!el) return;
    const x = e.pageX - el.offsetLeft;
    const walk = (x - dragStateRef.current.startX) * 1.25;
    if (Math.abs(walk) > 6) dragStateRef.current.moved = true;
    el.scrollLeft = dragStateRef.current.scrollLeft - walk;
  };

  const handleMouseUp = () => {
    dragStateRef.current.dragging = false;
  };

  const openDetail = (item: RackProductItem) => {
    const variantSizes = Array.from(
      new Set((item.variants || []).map((v) => String(v.size || '').trim()).filter(Boolean))
    );
    const variantColors = Array.from(
      new Set((item.variants || []).map((v) => String(v.color || '').trim()).filter(Boolean))
    );
    setSelectedSize(variantSizes[0] || 'M');
    setSelectedColor(variantColors[0] || '');
    setJustAdded(false);
    setDetailProduct(item);
  };

  const handleAddDetailToCart = () => {
    if (!detailProduct || !onAddToCart) return;
    const notes = [selectedSize ? `Size: ${selectedSize}` : '', selectedColor ? `Color: ${selectedColor}` : '']
      .filter(Boolean)
      .join(' · ');
    onAddToCart(detailProduct.catalogItem, notes, 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  if (items.length === 0) return null;

  const activeItem = visibleItems[activeIndex] || visibleItems[0];

  return (
    <section
      aria-label="Interactive Hanging Garment Rack"
      className="relative py-12 sm:py-16 bg-gradient-to-b from-[#FAF6F0] via-[#F7F1E7] to-[#FAF6F0] border-b border-[#E8DEC9] overflow-hidden select-none"
    >
      {/* Subtle overhead boutique spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[680px] h-[260px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(200,162,82,0.16),transparent_70%)]"
      />

      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 relative">
        {/* Minimalist Luxury Header */}
        <div className="text-center space-y-2 mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.26em] text-[#8F702E]">
            <span>Our Collection</span>
            <span className="w-1 h-1 rounded-full bg-[#C8A252]" />
            <span>Interactive Hanging Atelier</span>
          </div>
          <h2 className="font-luxury-serif font-normal text-[28px] sm:text-[38px] lg:text-[42px] text-[#0B0908] tracking-tight leading-tight">
            Browse Every Piece on the Rack
          </h2>
          <p className="text-xs sm:text-sm text-[#5A4B32] max-w-xl mx-auto">
            Slide across the boutique rail to bring any garment into focus — tap the centered piece to inspect fit, size &amp; add to bag.
          </p>
        </div>

        {/* Category Filter Pills (shown in Rack view) */}
        {!detailProduct && categories.length > 2 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 mb-6">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-[0.14em] transition-all cursor-pointer border ${
                  selectedCategory === cat
                    ? 'bg-[#0B0908] text-[#E8CC86] border-[#0B0908] shadow-xs'
                    : 'bg-white/80 text-[#4A3E2D] border-[#E5DAC4] hover:border-[#C8A252] hover:text-[#0B0908]'
                }`}
              >
                {cat === 'ALL' ? 'All Pieces' : cat}
              </button>
            ))}
          </div>
        )}

        {/* VIEW 1: HORIZONTAL HANGING GARMENT RACK */}
        {!detailProduct ? (
          <div className="relative">
            {/* Horizontal Metallic Boutique Rod spanning full width */}
            <div className="relative pt-2">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[10px] left-0 right-0 h-[5px] rounded-full bg-gradient-to-b from-[#E5D3A3] via-[#A98A46] to-[#6E5623] shadow-[0_3px_10px_rgba(11,9,8,0.22)] z-10"
              />
              {/* End caps on the rod */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[6px] left-0 w-3 h-3 rounded-full bg-[#0B0908] border border-[#C8A252] z-20"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[6px] right-0 w-3 h-3 rounded-full bg-[#0B0908] border border-[#C8A252] z-20"
              />

              {/* Left / Right Controls */}
              <button
                type="button"
                onClick={() => handleStep(-1)}
                disabled={activeIndex <= 0}
                aria-label="Slide rack left"
                className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-white/95 hover:bg-[#0B0908] text-[#0B0908] hover:text-[#E8CC86] border border-[#DFD2B8] shadow-md items-center justify-center transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={activeIndex >= visibleItems.length - 1}
                aria-label="Slide rack right"
                className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-white/95 hover:bg-[#0B0908] text-[#0B0908] hover:text-[#E8CC86] border border-[#DFD2B8] shadow-md items-center justify-center transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {/* Scrollable Hanging Rail */}
              <div
                ref={trackRef}
                onScroll={handleScroll}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                className="flex items-start gap-4 sm:gap-6 overflow-x-auto no-scrollbar snap-x snap-mandatory pt-1 pb-8 px-[22vw] sm:px-[34vw] cursor-grab active:cursor-grabbing"
              >
                {visibleItems.map((item, idx) => {
                  const isCenter = idx === activeIndex;
                  const dist = Math.abs(idx - activeIndex);
                  const swayDeg = swayDir === 0 ? 0 : swayDir * (isCenter ? -2.2 : -1.2);
                  return (
                    <div
                      key={item.id}
                      data-rack-idx={idx}
                      onClick={() => {
                        if (dragStateRef.current.moved) return;
                        if (isCenter) {
                          openDetail(item);
                        } else {
                          scrollToIndex(idx, 'smooth');
                        }
                      }}
                      style={{
                        transformOrigin: 'top center',
                        transform: `scale(${isCenter ? 1.08 : dist === 1 ? 0.92 : 0.84}) rotate(${swayDeg}deg)`,
                      }}
                      className={`snap-center shrink-0 w-[195px] sm:w-[230px] flex flex-col items-center cursor-pointer transition-all duration-500 ease-out ${
                        isCenter ? 'z-20 opacity-100' : dist === 1 ? 'z-10 opacity-80' : 'z-0 opacity-55'
                      }`}
                    >
                      {/* Hanger hooked directly onto the rod */}
                      <div className="relative z-20 -mb-2.5">
                        <HangerSvg active={isCenter} />
                      </div>

                      {/* Hanging Garment Frame */}
                      <div
                        className={`relative w-full aspect-[3/4] rounded-[16px] overflow-hidden bg-white transition-all duration-500 ${
                          isCenter
                            ? 'ring-2 ring-[#C8A252] shadow-[0_26px_48px_-16px_rgba(11,9,8,0.34)]'
                            : 'border border-[#E6DCC8] shadow-[0_14px_28px_-16px_rgba(11,9,8,0.18)]'
                        }`}
                      >
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            draggable={false}
                            loading="lazy"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#FAF6F0] to-[#EFE5D1] flex flex-col items-center justify-center p-4 text-center">
                            <span className="font-luxury-serif text-3xl text-[#8F702E]/60">GCG</span>
                            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5A4B32] mt-1">{item.category}</span>
                          </div>
                        )}
                        {isCenter && (
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B0908]/85 via-[#0B0908]/35 to-transparent p-3 text-center">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-[#0B0908] text-[10px] font-extrabold uppercase tracking-[0.14em] shadow-sm">
                              <Sparkles className="w-3 h-3 text-[#8F702E]" />
                              Tap to Inspect
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Centered Garment Spotlight Footer */}
            {activeItem && (
              <div className="mt-2 flex flex-col sm:flex-row items-center justify-between gap-4 max-w-3xl mx-auto px-5 py-4 rounded-2xl bg-white/90 border border-[#E5DAC4] shadow-xs">
                <div className="text-center sm:text-left">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8F702E]">
                    {activeItem.category} · {activeIndex + 1} / {visibleItems.length}
                  </p>
                  <h3 className="font-luxury-serif text-xl sm:text-2xl text-[#0B0908] leading-snug">
                    {activeItem.name}
                  </h3>
                  <p className="text-sm font-extrabold text-[#0B0908] mt-0.5">
                    {activeItem.price > 0
                      ? `₹${Math.round(activeItem.price).toLocaleString('en-IN')}`
                      : 'Made to Order'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => openDetail(activeItem)}
                    className="h-11 px-6 rounded-full bg-[#0B0908] hover:bg-[#1E1912] text-[#FAF6F0] text-xs font-extrabold uppercase tracking-[0.16em] inline-flex items-center gap-2 cursor-pointer transition-all shadow-sm"
                  >
                    <ShoppingBag className="w-4 h-4 text-[#C8A252]" />
                    <span>Select Size &amp; Buy</span>
                  </button>
                  {onBrowseAll && (
                    <button
                      type="button"
                      onClick={onBrowseAll}
                      className="h-11 px-5 rounded-full bg-white hover:bg-[#FAF6F0] text-[#0B0908] border border-[#D8CBB0] text-xs font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer transition-all"
                    >
                      <span>View Full Shop</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* VIEW 2: SEAMLESS SOLO HANGING PRODUCT DETAIL STAGE (2027 REEL STYLE) */
          <div className="max-w-4xl mx-auto bg-white rounded-[24px] border border-[#E5DAC4] shadow-[0_30px_70px_-24px_rgba(11,9,8,0.22)] overflow-hidden">
            <div className="px-5 sm:px-7 py-4 border-b border-[#EFE8D8] flex items-center justify-between bg-[#FAF6F0]/70">
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#0B0908] text-[#0B0908] hover:text-[#E8CC86] border border-[#DFD2B8] text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Rack</span>
              </button>
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8F702E]">
                {detailProduct.category}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10 p-6 sm:p-10 items-center">
              {/* Left: Solo Hanging Garment on Single Hanger */}
              <div className="flex flex-col items-center justify-center bg-[#FAF6F0] rounded-[20px] p-6 relative overflow-hidden">
                <div
                  aria-hidden="true"
                  className="w-40 h-[4px] rounded-full bg-gradient-to-r from-transparent via-[#B4944E] to-transparent mb-0.5"
                />
                <div className="-mb-3 relative z-10">
                  <HangerSvg active />
                </div>
                <div className="w-full max-w-[260px] aspect-[3/4] rounded-[16px] overflow-hidden shadow-[0_24px_45px_-16px_rgba(11,9,8,0.3)] ring-1 ring-[#C8A252]/40 bg-white flex items-center justify-center">
                  {detailProduct.imageUrl ? (
                    <img
                      src={detailProduct.imageUrl}
                      alt={detailProduct.name}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="text-center p-4">
                      <span className="font-luxury-serif text-4xl text-[#8F702E]/60">GCG</span>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#5A4B32] mt-1">{detailProduct.category}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Clean Minimalist Controls + Black Pill Add-to-Cart */}
              <div className="space-y-5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8F702E]">
                    Giriraj City Garments Atelier
                  </p>
                  <h3 className="font-luxury-serif text-3xl sm:text-4xl text-[#0B0908] mt-1 leading-tight">
                    {detailProduct.name}
                  </h3>
                  <p className="text-2xl font-black text-[#0B0908] mt-2">
                    {detailProduct.price > 0
                      ? `₹${Math.round(detailProduct.price).toLocaleString('en-IN')}`
                      : 'Made to Order'}
                  </p>
                </div>

                {/* Color Swatches (if variants define colors) */}
                {(() => {
                  const colors = Array.from(
                    new Set((detailProduct.variants || []).map((v) => String(v.color || '').trim()).filter(Boolean))
                  );
                  if (colors.length === 0) return null;
                  return (
                    <div className="space-y-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#5A4B32]">
                        Color: <span className="text-[#0B0908]">{selectedColor || colors[0]}</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {colors.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setSelectedColor(c)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                              selectedColor === c
                                ? 'bg-[#0B0908] text-[#E8CC86] border-[#0B0908]'
                                : 'bg-[#FAF6F0] text-[#4A3E2D] border-[#E5DAC4] hover:border-[#0B0908]'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Size Selector */}
                {(() => {
                  const variantSizes = Array.from(
                    new Set((detailProduct.variants || []).map((v) => String(v.size || '').trim()).filter(Boolean))
                  );
                  const sizeList = variantSizes.length > 0 ? variantSizes : DEFAULT_SIZES;
                  return (
                    <div className="space-y-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#5A4B32]">
                        Select Size
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {sizeList.map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setSelectedSize(sz)}
                            className={`min-w-[44px] h-10 px-3 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
                              selectedSize === sz
                                ? 'bg-[#0B0908] text-[#FAF6F0] border-[#0B0908]'
                                : 'bg-white text-[#0B0908] border-[#DFD2B8] hover:border-[#0B0908]'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Primary Pill CTA + Wishlist */}
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleAddDetailToCart}
                    className={`flex-1 h-13 py-3.5 px-6 rounded-full text-xs font-extrabold uppercase tracking-[0.2em] inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md ${
                      justAdded
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#0B0908] hover:bg-[#231D15] text-white'
                    }`}
                  >
                    {justAdded ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4 text-[#C8A252]" />}
                    <span>{justAdded ? 'Added to Bag' : 'Add to Cart'}</span>
                  </button>

                  {onToggleWishlist && (
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(detailProduct.id)}
                      aria-label="Toggle wishlist"
                      className={`w-12 h-12 rounded-full border flex items-center justify-center transition-all cursor-pointer ${
                        wishlist.includes(detailProduct.id)
                          ? 'bg-rose-50 border-rose-300 text-rose-600'
                          : 'bg-white border-[#DFD2B8] text-[#0B0908] hover:border-[#0B0908]'
                      }`}
                    >
                      <Heart
                        className="w-5 h-5"
                        fill={wishlist.includes(detailProduct.id) ? 'currentColor' : 'none'}
                      />
                    </button>
                  )}
                </div>

                {onOpenProduct && (
                  <button
                    type="button"
                    onClick={() => onOpenProduct(detailProduct.id)}
                    className="w-full py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#5A4B32] hover:text-[#0B0908] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>Open Full Product Details &amp; Gallery</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
