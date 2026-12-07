import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Heart,
  ShoppingBag,
  Ruler,
  ChevronDown,
  ChevronUp,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  Scissors,
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  Truck,
  Star,
} from 'lucide-react';
import type { CatalogItem } from './ShopPage';
import { ProductCard } from './ProductCard';

interface ProductDetailPageProps {
  productId: string;
  onBackToShop: () => void;
  onSelectProduct: (productId: string) => void;
  onAddToCart: (item: CatalogItem, notes?: string, quantity?: number) => void;
  onBuyNow: (item: CatalogItem, notes?: string, quantity?: number) => void;
  onCustomizeInStudio?: () => void;
  onContactSupport?: () => void;
  wishlist: string[];
  onToggleWishlist: (productId: string) => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  productId,
  onBackToShop,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onCustomizeInStudio,
  onContactSupport,
  wishlist,
  onToggleWishlist,
}) => {
  const [products, setProducts] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [openAccordion, setOpenAccordion] = useState<string>('description');
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [avgRating, setAvgRating] = useState<number>(0);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);
  const [pincode, setPincode] = useState('');
  const [pincodeResult, setPincodeResult] = useState<{
    serviceable: boolean;
    message: string;
    area?: string;
    city?: string;
    state?: string;
    codAvailable?: boolean;
    estimatedDays?: string;
  } | null>(null);
  const [checkingPincode, setCheckingPincode] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomOpen(false);
        setSizeGuideOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    setLoading(true);
    fetch('/api/catalog')
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : [];
        const mapped: CatalogItem[] = list.map((p: any) => ({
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
          imageGallery: Array.isArray(p.imageGallery) ? p.imageGallery : [],
          variants: Array.isArray(p.variants) ? p.variants : [],
        }));
        setProducts(mapped);
        const found = mapped.find((m) => m.id === productId);
        if (found) {
          setActiveImage(
            found.imageUrl ||
              found.imageGallery?.find((g) => g.isPrimary)?.url ||
              found.imageGallery?.[0]?.url ||
              found.images?.[0] ||
              ''
          );
          setSelectedVariantIdx(0);
          setQuantity(1);
        }
      })
      .finally(() => setLoading(false));
  }, [productId]);

  const product = products.find((p) => p.id === productId);
  const related = products.filter((p) => p.id !== productId && p.category === product?.category).slice(0, 4);
  const recentlyViewedProducts = recentIds
    .filter((id) => id !== productId)
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is CatalogItem => Boolean(p))
    .slice(0, 4);

  useEffect(() => {
    if (!productId) return;
    try {
      const raw = localStorage.getItem('gcg_recently_viewed_v1');
      const prev: string[] = raw ? JSON.parse(raw) : [];
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 8);
      localStorage.setItem('gcg_recently_viewed_v1', JSON.stringify(next));
      setRecentIds(next);
    } catch {}

    fetch(`/api/catalog/${encodeURIComponent(productId)}/reviews`)
      .then((r) => (r.ok ? r.json() : { reviews: [], averageRating: 0 }))
      .then((data) => {
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setAvgRating(Number(data.averageRating || 0));
      })
      .catch(() => {});
  }, [productId]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMsg(null);
    const res = await fetch(`/api/catalog/${encodeURIComponent(productId)}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ rating: reviewRating, title: reviewTitle, comment: reviewComment }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) {
      setReviewMsg('Please sign in to your Customer Account to submit a review.');
      return;
    }
    if (!res.ok) {
      setReviewMsg(data.error || 'Could not submit review.');
      return;
    }
    setReviewTitle('');
    setReviewComment('');
    setReviewMsg('Thank you! Your review has been submitted for moderation.');
  };

  useEffect(() => {
    if (!product || typeof document === 'undefined') return;
    document.title = `${product.name} — Giriraj City Garments`;
    const ldId = 'gcg-product-jsonld';
    let script = document.getElementById(ldId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = ldId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.sku || product.id,
      category: product.category,
      description: product.description || product.fabricNote || product.name,
      image: product.imageUrl ? [product.imageUrl] : [],
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: product.price || 0,
        availability:
          product.availability === 'OUT_OF_STOCK'
            ? 'https://schema.org/OutOfStock'
            : 'https://schema.org/InStock',
      },
    });
    return () => {
      const existing = document.getElementById(ldId);
      if (existing) existing.remove();
    };
  }, [product]);

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 py-20 text-center text-sm text-[#706862]">
        Loading product details...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 py-20 text-center space-y-4">
        <h1 className="font-luxury-serif text-3xl text-[#282321]">Product Unavailable</h1>
        <p className="text-sm text-[#706862]">This product may have been unpublished or moved.</p>
        <button type="button" onClick={onBackToShop} className="btn-luxury-primary cursor-pointer">
          Back to Collections
        </button>
      </div>
    );
  }

  const galleryImages = Array.from(
    new Set([
      ...(product.imageGallery?.map((g) => g.url) || []),
      ...(product.images || []),
      ...(product.imageUrl ? [product.imageUrl] : []),
    ].filter(Boolean))
  );

  const variants = product.variants || [];
  const activeVariant = variants[selectedVariantIdx];
  const unitPrice = Number(product.price || 0) + Number(activeVariant?.priceAdjustment || 0);
  const isOutOfStock = product.availability === 'OUT_OF_STOCK' || (activeVariant ? activeVariant.stock <= 0 : false);
  const isCustomQuote = unitPrice <= 0;
  const variantNote = activeVariant
    ? `SKU: ${activeVariant.sku} · Size: ${activeVariant.size} · Color: ${activeVariant.color}`
    : '';
  const isWishlisted = wishlist.includes(product.id);

  const handleAdd = () => {
    if (isOutOfStock || isCustomQuote) return;
    onAddToCart({ ...product, price: unitPrice }, variantNote, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10">
      <button
        type="button"
        onClick={onBackToShop}
        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2B211E] mb-4 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to {product.category}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8">
        {/* Gallery: Vertical thumbnails on the left + Large main image on the right */}
        <div className="lg:col-span-6 space-y-3">
          <div className="flex flex-col-reverse sm:flex-row gap-3 items-start">
            {galleryImages.length > 1 && (
              <div className="flex sm:flex-col gap-2 w-full sm:w-16 md:w-20 overflow-x-auto sm:overflow-y-auto sm:max-h-[520px] shrink-0 pb-1 sm:pb-0">
                {galleryImages.map((url, idx) => {
                  const isSelected = (activeImage || galleryImages[0]) === url;
                  return (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setActiveImage(url)}
                      aria-label={`View image ${idx + 1}`}
                      className={`relative w-16 sm:w-full aspect-[3/4] shrink-0 rounded-[8px] bg-[#D7D1C9]/30 overflow-hidden cursor-pointer transition-all ${
                        isSelected
                          ? 'border-2 border-[#2B211E] ring-2 ring-[#C69B45]/40'
                          : 'border border-[#D7D1C9] opacity-75 hover:opacity-100 hover:border-[#2B211E]/60'
                      }`}
                    >
                      <img
                        src={url}
                        alt={`${product.name} thumbnail ${idx + 1}`}
                        loading={idx > 2 ? 'lazy' : 'eager'}
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (!target.dataset.fallbackApplied) {
                            target.dataset.fallbackApplied = '1';
                            target.src = '/assets/fashion/hero/hero-fashion-group-4k.webp';
                          }
                        }}
                        className="w-full h-full object-cover object-top"
                      />
                    </button>
                  );
                })}
              </div>
            )}

            <div
              onClick={() => {
                if (activeImage || galleryImages[0]) {
                  if (!activeImage && galleryImages[0]) setActiveImage(galleryImages[0]);
                  setZoomScale(1);
                  setZoomOpen(true);
                }
              }}
              className="flex-1 w-full relative aspect-[4/5] max-h-[520px] bg-[#D7D1C9]/30 border border-[#D7D1C9] overflow-hidden cursor-zoom-in group"
            >
              {activeImage || galleryImages[0] ? (
                <img
                  src={activeImage || galleryImages[0]}
                  alt={product.name}
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (!target.dataset.fallbackApplied) {
                      target.dataset.fallbackApplied = '1';
                      target.src =
                        'data:image/svg+xml;utf8,' +
                        encodeURIComponent(
                          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><rect width="600" height="800" fill="#F0EFEB"/><rect x="24" y="24" width="552" height="752" fill="none" stroke="#C69B45" stroke-width="2"/><text x="300" y="385" text-anchor="middle" font-family="Georgia,serif" font-size="24" fill="#282321" letter-spacing="4">GIRIRAJ CITY GARMENTS</text><text x="300" y="420" text-anchor="middle" font-family="Georgia,serif" font-size="14" fill="#706862" letter-spacing="2">BESPOKE COUTURE PREVIEW UNAVAILABLE</text></svg>'
                        );
                    }
                  }}
                  className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-base text-[#706862]">
                  No Image Available
                </div>
              )}
              {(activeImage || galleryImages[0]) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!activeImage && galleryImages[0]) setActiveImage(galleryImages[0]);
                    setZoomScale(1);
                    setZoomOpen(true);
                  }}
                  aria-label="Zoom image"
                  className="absolute bottom-3.5 right-3.5 px-3 py-2 rounded-[8px] bg-white/95 border border-[#D7D1C9] text-[#282321] hover:text-[#2B211E] text-xs font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                  <span>Click to Zoom</span>
                </button>
              )}
            </div>
          </div>
          <p className="text-xs sm:text-sm uppercase tracking-[0.14em] text-[#706862]">
            Home / New Arrivals / {product.category} / {product.name}
          </p>
        </div>

        {/* Product Info (Sticky right panel with balanced editorial typography) */}
        <div className="lg:col-span-6 lg:sticky lg:top-20 h-fit space-y-4">
          <div className="border-b border-[#D7D1C9] pb-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-[0.16em] text-[#2B211E] font-semibold">
                {product.category}
              </span>
              <span className="text-xs text-[#706862] tabular-nums">
                {product.sku ? `Item ID: ${product.sku}` : ''}
              </span>
            </div>
            <h1 className="font-luxury-serif text-[24px] sm:text-[30px] lg:text-[34px] text-[#282321] leading-snug">
              {product.name}
            </h1>
            <div className="flex items-baseline gap-2.5 pt-0.5">
              <span className="luxury-price text-2xl sm:text-[28px] font-bold text-[#282321]">
                {unitPrice > 0 ? `₹${unitPrice.toLocaleString('en-IN')}` : 'Custom Quote'}
              </span>
              {product.mrp && product.mrp > unitPrice && unitPrice > 0 && (
                <>
                  <span className="luxury-price text-base text-[#706862] line-through">
                    ₹{product.mrp.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-bold text-[#2B211E] bg-[#F0EFEB] px-2.5 py-0.5 rounded-[6px] border border-[#C69B45]/40">
                    {Math.round(((product.mrp - unitPrice) / product.mrp) * 100)}% OFF
                  </span>
                </>
              )}
            </div>
            <p className="text-sm text-[#706862]">Inclusive of all taxes</p>
          </div>

          {/* Bespoke Design Studio / Custom Fit Banner Card */}
          {product.customizable && (
            <div className="border border-[#D7D1C9] bg-[#F0EFEB]/80 p-4 rounded-[12px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-[8px] bg-white border border-[#D7D1C9] flex items-center justify-center text-[#2B211E] shrink-0">
                  <Scissors className="w-5 h-5 text-[#C69B45]" />
                </div>
                <div className="min-w-0">
                  <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#2B211E]">
                    Bespoke Atelier
                  </span>
                  <p className="text-sm text-[#282321] font-medium truncate">
                    Customize neckline, sleeves &amp; fit
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCustomizeInStudio}
                className="w-full sm:w-auto px-4 py-2 bg-white border border-[#282321] hover:border-[#2B211E] text-[#282321] hover:text-[#2B211E] text-sm font-semibold rounded-[8px] shrink-0 cursor-pointer transition-colors text-center"
              >
                Book Custom Fit
              </button>
            </div>
          )}

          {/* Select Size & Color */}
          {variants.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#282321]">
                  Select Size
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2B211E] hover:underline cursor-pointer"
                >
                  <Ruler className="w-4 h-4" />
                  <span>Size guide</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {variants.map((v, idx) => {
                  const disabled = v.stock <= 0;
                  return (
                    <button
                      key={`${v.size}-${v.color}-${idx}`}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSelectedVariantIdx(idx)}
                      className={`min-w-[48px] px-4 py-2 text-sm font-semibold border rounded-[6px] transition-colors ${
                        disabled
                          ? 'border-[#D7D1C9] text-[#706862] line-through cursor-not-allowed bg-[#F0EFEB]'
                          : selectedVariantIdx === idx
                          ? 'border-[#2B211E] bg-[#2B211E] text-white cursor-pointer'
                          : 'border-[#D7D1C9] bg-white text-[#282321] hover:border-[#2B211E] cursor-pointer'
                      }`}
                    >
                      {v.size} {v.color && v.color !== 'Standard' ? `· ${v.color}` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Dual Primary CTAs */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-[#706862]">Qty</span>
              <div className="flex items-center border border-[#D7D1C9] bg-white rounded-[8px]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3.5 py-2 text-base font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="px-4 py-2 text-base font-bold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="px-3.5 py-2 text-base font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {isCustomQuote ? (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <button
                  type="button"
                  onClick={() => (onCustomizeInStudio ? onCustomizeInStudio() : onContactSupport?.())}
                  className="sm:col-span-6 py-3.5 px-4 bg-[#2B211E] hover:bg-[#2B211E] text-white text-sm font-bold uppercase tracking-wider rounded-[8px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Scissors className="w-4 h-4 text-[#C69B45]" />
                  <span>Book Custom Fit</span>
                </button>
                <button
                  type="button"
                  onClick={onContactSupport}
                  className="sm:col-span-4 py-3.5 px-4 bg-white border border-[#282321] hover:border-[#2B211E] text-[#282321] hover:text-[#2B211E] text-sm font-bold uppercase tracking-wider rounded-[8px] cursor-pointer transition-colors"
                >
                  Request Quote
                </button>
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label="Toggle wishlist"
                  className={`sm:col-span-2 py-3.5 border rounded-[8px] flex items-center justify-center cursor-pointer ${
                    isWishlisted ? 'border-[#2B211E] text-[#2B211E] bg-[#2B211E]/5' : 'border-[#D7D1C9] text-[#706862]'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-[#2B211E]' : ''}`} />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={handleAdd}
                  className="sm:col-span-6 py-3.5 px-4 bg-[#2B211E] hover:bg-[#2B211E] text-white text-sm font-bold uppercase tracking-wider rounded-[8px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {addedFeedback ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                  <span>{isOutOfStock ? 'Out of Stock' : addedFeedback ? 'Added' : 'Add To Cart'}</span>
                </button>
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => onBuyNow({ ...product, price: unitPrice }, variantNote, quantity)}
                  className="sm:col-span-4 py-3.5 px-4 bg-white border border-[#282321] hover:border-[#2B211E] text-[#282321] hover:text-[#2B211E] text-sm font-bold uppercase tracking-wider rounded-[8px] cursor-pointer disabled:opacity-50 transition-colors"
                >
                  Buy Now
                </button>
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label="Toggle wishlist"
                  className={`sm:col-span-2 py-3.5 border rounded-[8px] flex items-center justify-center cursor-pointer ${
                    isWishlisted ? 'border-[#2B211E] text-[#2B211E] bg-[#2B211E]/5' : 'border-[#D7D1C9] text-[#706862]'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-[#2B211E]' : ''}`} />
                </button>
              </div>
            )}
          </div>

          {/* Delivery Pincode Check (Real Serviceability API) */}
          <div className="panel-luxury border border-[#D7D1C9] rounded-[12px] p-4 space-y-2.5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const clean = pincode.trim();
                if (!/^\d{6}$/.test(clean)) {
                  setPincodeResult({ serviceable: false, message: 'Please enter a valid 6-digit PIN code.' });
                  return;
                }
                setCheckingPincode(true);
                try {
                  const res = await fetch('/api/serviceability/check', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ pinCode: clean }),
                  });
                  const data = await res.json();
                  setPincodeResult({
                    serviceable: Boolean(data.serviceable),
                    message:
                      data.message ||
                      (data.serviceable
                        ? 'Great! Delivery is available in your area.'
                        : 'Sorry! We currently do not deliver to this PIN code.'),
                    area: data.area,
                    city: data.city,
                    state: data.state,
                    codAvailable: Boolean(data.codAvailable),
                    estimatedDays: data.estimatedDays || '5–7 business days',
                  });
                } catch {
                  setPincodeResult({ serviceable: false, message: 'Unable to check serviceability right now.' });
                } finally {
                  setCheckingPincode(false);
                }
              }}
              className="flex items-center gap-2 border-b border-[#D7D1C9] pb-2.5"
            >
              <MapPin className="w-4 h-4 text-[#2B211E] shrink-0" />
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => {
                  setPincode(e.target.value.replace(/\D/g, ''));
                  setPincodeResult(null);
                }}
                placeholder="Enter 6-digit PIN code"
                className="flex-1 text-sm text-[#282321] focus:outline-none tabular-nums"
              />
              <button
                type="submit"
                disabled={checkingPincode}
                className="text-sm font-bold text-[#2B211E] hover:underline cursor-pointer disabled:opacity-50"
              >
                {checkingPincode ? 'Checking...' : 'Check'}
              </button>
            </form>
            <div className="space-y-1.5 text-sm text-[#706862]">
              <div className="flex items-start gap-2">
                <Truck className="w-4 h-4 text-[#2B211E] shrink-0 mt-0.5" />
                <div>
                  <span className={pincodeResult ? (pincodeResult.serviceable ? 'text-[#2B211E] font-semibold' : 'text-red-700 font-semibold') : ''}>
                    {pincodeResult
                      ? pincodeResult.message
                      : isCustomQuote
                        ? 'Made to Order: 7–10 business days dispatch across serviceable PINs'
                        : 'Standard Delivery: 5–7 business days across India'}
                  </span>
                  {pincodeResult?.serviceable && (
                    <div className="text-xs text-[#706862] mt-1 flex flex-wrap items-center gap-2">
                      {(pincodeResult.area || pincodeResult.city) && (
                        <span>
                          {[pincodeResult.area, pincodeResult.city, pincodeResult.state].filter(Boolean).join(', ')}
                        </span>
                      )}
                      <span>• Est: {isCustomQuote ? '7–10 business days (Made to Order)' : (pincodeResult.estimatedDays || '5–7 business days')}</span>
                      <span className="font-semibold text-[#2B211E]">
                        • {isCustomQuote ? 'Custom Quote (Payment on Hold)' : pincodeResult.codAvailable ? 'COD Available' : 'Prepaid Only'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              {(product.customizable || isCustomQuote) && (
                <div className="flex items-center gap-2">
                  <Scissors className="w-4 h-4 text-[#C69B45] shrink-0" />
                  <span>Made to Order / Custom Tailored Fit: 7–10 business days workshop turnaround</span>
                </div>
              )}
            </div>
          </div>

          {/* Shop with Confidence */}
          <div className="border-t border-b border-[#D7D1C9] py-4 space-y-2.5">
            <p className="text-sm font-bold text-[#282321]">Shop with Confidence</p>
            <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-sm text-[#706862]">
              <span>&bull; Bespoke Tailoring Atelier</span>
              <span>&bull; 4-Stage Quality Check</span>
              <span>&bull; Authentic Craftsmanship</span>
              <span>&bull; Secure Payments</span>
            </div>
          </div>

          {/* Product Details & Shipping Accordions */}
          <div className="divide-y divide-[#D7D1C9] border-b border-[#D7D1C9]">
            <div className="py-3.5">
              <button
                type="button"
                onClick={() => setOpenAccordion(openAccordion === 'description' ? '' : 'description')}
                className="w-full flex items-center justify-between text-sm font-bold uppercase tracking-wider text-[#282321] cursor-pointer"
              >
                <span>Product Details</span>
                {openAccordion === 'description' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openAccordion === 'description' && (
                <div className="mt-3 space-y-4">
                  <p className="text-sm sm:text-base text-[#706862] leading-relaxed">
                    {product.description || 'Handcrafted in our heritage atelier with precision finishing.'}
                  </p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm border-t border-[#D7D1C9] pt-3">
                    <div>
                      <span className="text-[#706862] block">Category</span>
                      <strong className="text-[#282321]">{product.category}</strong>
                    </div>
                    <div>
                      <span className="text-[#706862] block">Availability</span>
                      <strong className="text-[#282321]">
                        {product.availability === 'IN_STOCK' ? 'Ready to Ship' : 'Made to Order'}
                      </strong>
                    </div>
                    {(product.fabric || product.fabricNote) && (
                      <div>
                        <span className="text-[#706862] block">Fabric</span>
                        <strong className="text-[#282321]">{product.fabric || product.fabricNote}</strong>
                      </div>
                    )}
                    {product.occasion && (
                      <div>
                        <span className="text-[#706862] block">Occasion</span>
                        <strong className="text-[#282321]">{product.occasion}</strong>
                      </div>
                    )}
                    {product.embellishment && (
                      <div>
                        <span className="text-[#706862] block">Work / Embellishment</span>
                        <strong className="text-[#282321]">{product.embellishment}</strong>
                      </div>
                    )}
                    <div>
                      <span className="text-[#706862] block">Custom Fit</span>
                      <strong className="text-[#282321]">{product.customizable ? 'Available' : 'Standard'}</strong>
                    </div>
                  </div>
                  <div className="bg-[#F0EFEB] border border-[#D7D1C9] p-2.5 text-[11px] text-[#706862]">
                    <strong>Disclaimer:</strong> Actual colour may vary slightly due to photographic lighting and handcrafted dyeing.
                  </div>
                </div>
              )}
            </div>

            <div className="py-3">
              <button
                type="button"
                onClick={() => setOpenAccordion(openAccordion === 'delivery' ? '' : 'delivery')}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#282321] cursor-pointer"
              >
                <span>Shipping &amp; Returns</span>
                {openAccordion === 'delivery' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openAccordion === 'delivery' && (
                <p className="text-xs text-[#706862] mt-2 leading-relaxed">
                  Dispatched from our studio after 4-stage quality inspection. Custom-tailored pieces are eligible for complimentary fit alterations at our atelier.
                </p>
              )}
            </div>
          </div>

          {/* Customer Support Quick Actions */}
          <div className="space-y-2 pt-1">
            <p className="text-xs font-bold text-[#282321]">Customer Support</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onContactSupport}
                className="py-2 px-2 border border-[#D7D1C9] hover:border-[#2B211E] rounded-sm text-[11px] font-semibold text-[#282321] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#2B211E]" />
                <span>Chat</span>
              </button>
              <button
                type="button"
                onClick={onContactSupport}
                className="py-2 px-2 border border-[#D7D1C9] hover:border-[#2B211E] rounded-sm text-[11px] font-semibold text-[#282321] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-[#2B211E]" />
                <span>Call Atelier</span>
              </button>
              <button
                type="button"
                onClick={onContactSupport}
                className="py-2 px-2 border border-[#D7D1C9] hover:border-[#2B211E] rounded-sm text-[11px] font-semibold text-[#282321] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5 text-[#2B211E]" />
                <span>Email Us</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews */}
      <div className="mt-14 pt-10 border-t border-[#D7D1C9] grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-luxury-serif text-2xl text-[#282321]">Customer Reviews</h2>
            {reviews.length > 0 && (
              <span className="text-xs font-bold text-[#2B211E]">
                {avgRating} / 5 ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
              </span>
            )}
          </div>
          {reviews.length === 0 ? (
            <p className="text-sm text-[#706862]">No approved reviews yet for this piece.</p>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div key={rev.reviewId} className="bg-white border border-[#D7D1C9] p-4 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#282321]">{rev.customerDisplayName}</span>
                    <span className="text-[#C69B45] font-bold">{'★'.repeat(rev.rating)}</span>
                  </div>
                  {rev.title && <p className="text-sm font-semibold text-[#282321]">{rev.title}</p>}
                  <p className="text-xs text-[#706862]">{rev.comment}</p>
                  {rev.verifiedPurchase && (
                    <span className="inline-block text-[10px] uppercase tracking-wider font-bold text-[#2B211E]">
                      Verified Purchase
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <form onSubmit={handleReviewSubmit} className="lg:col-span-5 bg-white border border-[#D7D1C9] p-5 space-y-3 h-fit">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#2B211E]">Write a Review</h3>
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#706862]">Your Rating</span>
            <div
              className="flex items-center gap-1.5"
              onMouseLeave={() => setHoverRating(0)}
              role="radiogroup"
              aria-label="Select star rating"
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const active = (hoverRating || reviewRating) >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={reviewRating === star}
                    aria-label={`${star} Star${star > 1 ? 's' : ''}`}
                    onMouseEnter={() => setHoverRating(star)}
                    onClick={() => setReviewRating(star)}
                    className="p-1 cursor-pointer transition-transform hover:scale-110"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        active ? 'fill-[#C69B45] text-[#C69B45]' : 'text-[#D7D1C9] fill-transparent'
                      }`}
                    />
                  </button>
                );
              })}
              <span className="ml-2 text-xs font-semibold text-[#282321] tabular-nums">
                {hoverRating || reviewRating} / 5 Stars
              </span>
            </div>
          </div>
          <input
            type="text"
            value={reviewTitle}
            onChange={(e) => setReviewTitle(e.target.value)}
            placeholder="Review headline (optional)"
            className="w-full px-3 py-2 text-xs border border-[#D7D1C9]"
          />
          <textarea
            required
            rows={3}
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            placeholder="Share your experience with the fabric and fit..."
            className="w-full px-3 py-2 text-xs border border-[#D7D1C9]"
          />
          <button type="submit" className="w-full py-2.5 bg-[#2B211E] text-white text-xs font-bold uppercase tracking-wider cursor-pointer">
            Submit Review
          </button>
          {reviewMsg && <p className="text-xs text-[#2B211E] font-medium">{reviewMsg}</p>}
        </form>
      </div>

      {/* Recently Viewed Products */}
      {recentlyViewedProducts.length > 0 && (
        <div className="mt-14 pt-10 border-t border-[#D7D1C9]">
          <h2 className="font-luxury-serif text-2xl text-[#282321] mb-6">Recently Viewed</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {recentlyViewedProducts.map((rv) => (
              <ProductCard
                key={rv.id}
                product={rv}
                isWishlisted={wishlist.includes(rv.id)}
                onToggleWishlist={onToggleWishlist}
                onAddToCart={onAddToCart}
                onOpenProduct={onSelectProduct}
              />
            ))}
          </div>
        </div>
      )}

      {/* Related Products */}
      {related.length > 0 && (
        <div className="mt-16 pt-10 border-t border-[#D7D1C9]">
          <h2 className="font-luxury-serif text-2xl text-[#282321] mb-6">Similar Items</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {related.map((rel) => (
              <ProductCard
                key={rel.id}
                product={rel}
                isWishlisted={wishlist.includes(rel.id)}
                onToggleWishlist={onToggleWishlist}
                onAddToCart={onAddToCart}
                onOpenProduct={onSelectProduct}
              />
            ))}
          </div>
        </div>
      )}

      {/* Floating Lightbox Modal with Zoom In / Zoom Out / Reset / Close */}
      {zoomOpen && activeImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
          onClick={() => {
            setZoomOpen(false);
            setZoomScale(1);
          }}
        >
          <div
            className="relative bg-white rounded-sm shadow-2xl border border-[#D7D1C9] w-full max-w-4xl h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Floating Zoom & Close Controls */}
            <div className="absolute top-4 right-4 z-20 flex items-center gap-1.5 bg-white/95 backdrop-blur-sm p-1.5 rounded-sm border border-[#D7D1C9] shadow-md">
              <button
                type="button"
                onClick={() => setZoomScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))))}
                disabled={zoomScale <= 0.5}
                aria-label="Zoom out"
                title="Zoom out"
                className="p-2 bg-white border border-[#D7D1C9] text-[#282321] hover:border-[#2B211E] hover:text-[#2B211E] disabled:opacity-40 rounded-sm cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="px-2.5 py-1.5 text-xs font-bold text-[#282321] tabular-nums min-w-[52px] text-center bg-white border border-[#D7D1C9] rounded-sm">
                {Math.round(zoomScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomScale((s) => Math.min(3, Number((s + 0.25).toFixed(2))))}
                disabled={zoomScale >= 3}
                aria-label="Zoom in"
                title="Zoom in"
                className="p-2 bg-white border border-[#D7D1C9] text-[#282321] hover:border-[#2B211E] hover:text-[#2B211E] disabled:opacity-40 rounded-sm cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomScale(1)}
                aria-label="Reset zoom"
                title="Reset zoom"
                className="p-2 bg-white border border-[#D7D1C9] text-[#282321] hover:border-[#2B211E] hover:text-[#2B211E] rounded-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomOpen(false);
                  setZoomScale(1);
                }}
                aria-label="Close lightbox"
                title="Close"
                className="ml-1 p-2 bg-[#2B211E] text-white hover:bg-[#2B211E] rounded-sm cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable / Zoomable Image Viewport */}
            <div className="relative flex-1 overflow-auto bg-[#F0EFEB]/40 flex items-center justify-center p-4">
              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() => {
                      const idx = galleryImages.indexOf(activeImage);
                      const prevIdx = idx <= 0 ? galleryImages.length - 1 : idx - 1;
                      setActiveImage(galleryImages[prevIdx]);
                      setZoomScale(1);
                    }}
                    className="fixed sm:absolute left-3 top-1/2 -translate-y-1/2 z-10 p-2.5 bg-white/95 border border-[#D7D1C9] text-[#282321] hover:text-[#2B211E] shadow-md rounded-[6px] cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => {
                      const idx = galleryImages.indexOf(activeImage);
                      const nextIdx = idx >= galleryImages.length - 1 ? 0 : idx + 1;
                      setActiveImage(galleryImages[nextIdx]);
                      setZoomScale(1);
                    }}
                    className="fixed sm:absolute right-3 top-1/2 -translate-y-1/2 z-10 p-2.5 bg-white/95 border border-[#D7D1C9] text-[#282321] hover:text-[#2B211E] shadow-md rounded-[6px] cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <img
                src={activeImage}
                alt={product.name}
                style={{ transform: `scale(${zoomScale})`, transformOrigin: 'center center' }}
                className="max-h-full max-w-full object-contain transition-transform duration-200 select-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D7D1C9] max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-3">
              <h3 className="font-luxury-serif text-xl text-[#282321]">Size Guide ({product.category})</h3>
              <button type="button" onClick={() => setSizeGuideOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#706862]">
              Standard Indian tailoring measurements in inches. For custom fit, use Tailoring Services.
            </p>
            <table className="w-full text-xs border-collapse border border-[#D7D1C9]">
              <thead>
                <tr className="bg-[#F0EFEB]">
                  <th className="border border-[#D7D1C9] p-2">Size</th>
                  <th className="border border-[#D7D1C9] p-2">Bust</th>
                  <th className="border border-[#D7D1C9] p-2">Waist</th>
                </tr>
              </thead>
              <tbody>
                <tr><td className="border border-[#D7D1C9] p-2 text-center font-bold">S</td><td className="border border-[#D7D1C9] p-2 text-center">34&quot;</td><td className="border border-[#D7D1C9] p-2 text-center">28&quot;</td></tr>
                <tr><td className="border border-[#D7D1C9] p-2 text-center font-bold">M</td><td className="border border-[#D7D1C9] p-2 text-center">36&quot;</td><td className="border border-[#D7D1C9] p-2 text-center">30&quot;</td></tr>
                <tr><td className="border border-[#D7D1C9] p-2 text-center font-bold">L</td><td className="border border-[#D7D1C9] p-2 text-center">38&quot;</td><td className="border border-[#D7D1C9] p-2 text-center">32&quot;</td></tr>
                <tr><td className="border border-[#D7D1C9] p-2 text-center font-bold">XL</td><td className="border border-[#D7D1C9] p-2 text-center">40&quot;</td><td className="border border-[#D7D1C9] p-2 text-center">34&quot;</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* Mobile Sticky Purchase Bar */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#D7D1C9] px-3 py-2.5 flex items-center justify-between gap-2 shadow-lg">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-[#706862] truncate">{product.name}</p>
          <p className="text-sm font-bold text-[#282321] whitespace-nowrap tabular-nums">
            {unitPrice > 0 ? `₹${unitPrice.toLocaleString('en-IN')}` : 'Custom Quote'}
          </p>
        </div>
        {isCustomQuote ? (
          <div className="shrink-0 flex items-center">
            <button
              type="button"
              onClick={() => (onCustomizeInStudio ? onCustomizeInStudio() : onContactSupport?.())}
              className="px-3 py-2.5 bg-[#2B211E] text-white text-[11px] font-bold uppercase tracking-wide whitespace-nowrap cursor-pointer"
            >
              Book Custom Fit
            </button>
          </div>
        ) : (
          <div className="shrink-0 flex items-center gap-1.5">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleAdd}
              className="px-3 py-2.5 bg-[#2B211E] text-white text-[11px] font-bold uppercase tracking-wide whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              {isOutOfStock ? 'Out of Stock' : 'Add to Bag'}
            </button>
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onBuyNow({ ...product, price: unitPrice }, variantNote, quantity)}
              className="px-3 py-2.5 border border-[#2B211E] text-[#2B211E] text-[11px] font-bold uppercase tracking-wide whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              Buy Now
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
