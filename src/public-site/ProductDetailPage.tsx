import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Heart,
  ShoppingBag,
  Ruler,
  ChevronDown,
  ChevronUp,
  ZoomIn,
  X,
  Check,
  Scissors,
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  Truck,
} from 'lucide-react';
import { CatalogItem } from './ShopPage';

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
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [openAccordion, setOpenAccordion] = useState<string>('description');
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [avgRating, setAvgRating] = useState<number>(0);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);
  const [pincode, setPincode] = useState('');
  const [pincodeChecked, setPincodeChecked] = useState(false);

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
    const token = localStorage.getItem('giriraj_public_token') || localStorage.getItem('giriraj_staff_token');
    if (!token) {
      setReviewMsg('Please sign in to your Customer Account to submit a review.');
      return;
    }
    const res = await fetch(`/api/catalog/${encodeURIComponent(productId)}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ rating: reviewRating, title: reviewTitle, comment: reviewComment }),
    });
    const data = await res.json().catch(() => ({}));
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
      <div className="max-w-[1280px] mx-auto px-5 py-20 text-center text-sm text-[#625C57]">
        Loading product details...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 py-20 text-center space-y-4">
        <h1 className="font-luxury-serif text-3xl text-[#292625]">Product Unavailable</h1>
        <p className="text-sm text-[#625C57]">This product may have been unpublished or moved.</p>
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
  const isOutOfStock = activeVariant ? activeVariant.stock <= 0 : false;
  const variantNote = activeVariant ? `Size: ${activeVariant.size} · Color: ${activeVariant.color}` : '';
  const isWishlisted = wishlist.includes(product.id);

  const handleAdd = () => {
    if (isOutOfStock) return;
    onAddToCart({ ...product, price: unitPrice }, variantNote, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-8 pb-28 md:pb-14">
      <button
        type="button"
        onClick={onBackToShop}
        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#571B2A] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to {product.category}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Gallery (Aza-inspired 2-column editorial grid when multiple images exist) */}
        <div className="lg:col-span-7 space-y-4">
          {galleryImages.length > 1 ? (
            <div className="grid grid-cols-2 gap-3">
              {galleryImages.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  onClick={() => {
                    setActiveImage(url);
                    setZoomOpen(true);
                  }}
                  className="relative aspect-[3/4] bg-[#DED5CA]/30 border border-[#DED5CA] overflow-hidden cursor-zoom-in group"
                >
                  <img
                    src={url}
                    alt={`${product.name} view ${idx + 1}`}
                    loading={idx > 1 ? 'lazy' : 'eager'}
                    className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="relative aspect-[3/4] bg-[#DED5CA]/30 border border-[#DED5CA] overflow-hidden">
              {activeImage ? (
                <img
                  src={activeImage}
                  alt={product.name}
                  onClick={() => setZoomOpen(true)}
                  className="w-full h-full object-cover object-top cursor-zoom-in"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-sm text-[#625C57]">
                  No Image Available
                </div>
              )}
              {activeImage && (
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Zoom image"
                  className="absolute bottom-3 right-3 p-2.5 bg-white/90 border border-[#DED5CA] text-[#292625] hover:text-[#571B2A] cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#625C57]">
            Home / New Arrivals / {product.category} / {product.name}
          </p>
        </div>

        {/* Product Info (Aza-inspired sticky right panel) */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 h-fit space-y-5">
          <div className="border-b border-[#DED5CA] pb-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#571B2A] font-semibold">
                {product.category}
              </span>
              <span className="text-[11px] text-[#625C57] tabular-nums">
                {product.sku ? `Item ID: ${product.sku}` : ''}
              </span>
            </div>
            <h1 className="font-luxury-serif text-2xl sm:text-3xl text-[#292625] leading-snug">
              {product.name}
            </h1>
            <div className="flex items-baseline gap-2.5 pt-1">
              <span className="text-2xl font-bold text-[#292625] tabular-nums">
                {unitPrice > 0 ? `₹${unitPrice.toLocaleString('en-IN')}` : 'Custom Quote'}
              </span>
              {product.mrp && product.mrp > unitPrice && unitPrice > 0 && (
                <>
                  <span className="text-sm text-[#625C57] line-through tabular-nums">
                    ₹{product.mrp.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-bold text-emerald-700">
                    {Math.round(((product.mrp - unitPrice) / product.mrp) * 100)}% OFF
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-[#625C57]">Inclusive of all taxes</p>
          </div>

          {/* Bespoke Design Studio / Custom Fit Banner Card */}
          {product.customizable && (
            <div className="border border-[#DED5CA] bg-[#F8F5EF]/70 p-3.5 rounded-sm flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-sm bg-white border border-[#DED5CA] flex items-center justify-center text-[#571B2A] shrink-0">
                  <Scissors className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Bespoke Atelier
                  </span>
                  <p className="text-xs text-[#292625] font-medium truncate">
                    Customize neckline, sleeves &amp; fit
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCustomizeInStudio}
                className="px-3.5 py-1.5 bg-white border border-[#292625] hover:border-[#571B2A] text-[#292625] hover:text-[#571B2A] text-xs font-semibold rounded-sm shrink-0 cursor-pointer transition-colors"
              >
                Book Custom Fit
              </button>
            </div>
          )}

          {/* Select Size & Color */}
          {variants.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#292625]">
                  Select Size
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#571B2A] hover:underline cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" />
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
                      className={`min-w-[44px] px-3.5 py-2 text-xs font-semibold border rounded-sm transition-colors ${
                        disabled
                          ? 'border-[#E3DBD0] text-[#A8A29E] line-through cursor-not-allowed bg-[#F8F5EF]'
                          : selectedVariantIdx === idx
                          ? 'border-[#571B2A] bg-[#571B2A] text-white cursor-pointer'
                          : 'border-[#DED5CA] bg-white text-[#292625] hover:border-[#571B2A] cursor-pointer'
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
              <span className="text-xs font-semibold text-[#625C57]">Qty</span>
              <div className="flex items-center border border-[#DED5CA] bg-white rounded-sm">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-1.5 text-sm font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="px-4 py-1.5 text-sm font-bold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="px-3 py-1.5 text-sm font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAdd}
                className="sm:col-span-6 py-3 px-4 bg-[#571B2A] hover:bg-[#3E111E] text-white text-xs font-bold uppercase tracking-wider rounded-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
              >
                {addedFeedback ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                <span>{isOutOfStock ? 'Out of Stock' : addedFeedback ? 'Added' : 'Add To Cart'}</span>
              </button>
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => onBuyNow({ ...product, price: unitPrice }, variantNote, quantity)}
                className="sm:col-span-4 py-3 px-4 bg-white border border-[#292625] hover:border-[#571B2A] text-[#292625] hover:text-[#571B2A] text-xs font-bold uppercase tracking-wider rounded-sm cursor-pointer disabled:opacity-50 transition-colors"
              >
                Buy Now
              </button>
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className={`sm:col-span-2 py-3 border rounded-sm flex items-center justify-center cursor-pointer ${
                  isWishlisted ? 'border-[#571B2A] text-[#571B2A] bg-[#571B2A]/5' : 'border-[#DED5CA] text-[#625C57]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#571B2A]' : ''}`} />
              </button>
            </div>
          </div>

          {/* Delivery Pincode Check */}
          <div className="border border-[#DED5CA] bg-white rounded-sm p-3.5 space-y-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (/^\d{6}$/.test(pincode.trim())) setPincodeChecked(true);
              }}
              className="flex items-center gap-2 border-b border-[#E3DBD0] pb-2"
            >
              <MapPin className="w-4 h-4 text-[#571B2A] shrink-0" />
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => {
                  setPincode(e.target.value.replace(/\D/g, ''));
                  setPincodeChecked(false);
                }}
                placeholder="Enter 6-digit PIN code"
                className="flex-1 text-xs text-[#292625] focus:outline-none tabular-nums"
              />
              <button type="submit" className="text-xs font-bold text-[#571B2A] hover:underline cursor-pointer">
                Check
              </button>
            </form>
            <div className="space-y-1.5 text-xs text-[#625C57]">
              <div className="flex items-center gap-2">
                <Truck className="w-3.5 h-3.5 text-[#571B2A] shrink-0" />
                <span>
                  {pincodeChecked
                    ? `Estimated Dispatch to ${pincode}: 5–7 business days (Ready-to-Ship)`
                    : 'Standard Delivery: 5–7 business days across India'}
                </span>
              </div>
              {product.customizable && (
                <div className="flex items-center gap-2">
                  <Scissors className="w-3.5 h-3.5 text-[#B99A67] shrink-0" />
                  <span>Custom Tailored Fit: 7–10 business days workshop turnaround</span>
                </div>
              )}
            </div>
          </div>

          {/* Shop with Confidence */}
          <div className="border-t border-b border-[#E3DBD0] py-4 space-y-2.5">
            <p className="text-xs font-bold text-[#292625]">Shop with Confidence</p>
            <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs text-[#625C57]">
              <span>&bull; Bespoke Tailoring Atelier</span>
              <span>&bull; 4-Stage Quality Check</span>
              <span>&bull; Authentic Craftsmanship</span>
              <span>&bull; Secure Payments</span>
            </div>
          </div>

          {/* Product Details & Shipping Accordions */}
          <div className="divide-y divide-[#E3DBD0] border-b border-[#E3DBD0]">
            <div className="py-3">
              <button
                type="button"
                onClick={() => setOpenAccordion(openAccordion === 'description' ? '' : 'description')}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#292625] cursor-pointer"
              >
                <span>Product Details</span>
                {openAccordion === 'description' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openAccordion === 'description' && (
                <div className="mt-3 space-y-4">
                  <p className="text-xs text-[#625C57] leading-relaxed">
                    {product.description || 'Handcrafted in our heritage atelier with precision finishing.'}
                  </p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs border-t border-[#E3DBD0] pt-3">
                    <div>
                      <span className="text-[#625C57] block">Category</span>
                      <strong className="text-[#292625]">{product.category}</strong>
                    </div>
                    <div>
                      <span className="text-[#625C57] block">Availability</span>
                      <strong className="text-[#292625]">
                        {product.availability === 'IN_STOCK' ? 'Ready to Ship' : 'Made to Order'}
                      </strong>
                    </div>
                    {(product.fabric || product.fabricNote) && (
                      <div>
                        <span className="text-[#625C57] block">Fabric</span>
                        <strong className="text-[#292625]">{product.fabric || product.fabricNote}</strong>
                      </div>
                    )}
                    {product.occasion && (
                      <div>
                        <span className="text-[#625C57] block">Occasion</span>
                        <strong className="text-[#292625]">{product.occasion}</strong>
                      </div>
                    )}
                    {product.embellishment && (
                      <div>
                        <span className="text-[#625C57] block">Work / Embellishment</span>
                        <strong className="text-[#292625]">{product.embellishment}</strong>
                      </div>
                    )}
                    <div>
                      <span className="text-[#625C57] block">Custom Fit</span>
                      <strong className="text-[#292625]">{product.customizable ? 'Available' : 'Standard'}</strong>
                    </div>
                  </div>
                  <div className="bg-[#F8F5EF] border border-[#DED5CA] p-2.5 text-[11px] text-[#625C57]">
                    <strong>Disclaimer:</strong> Actual colour may vary slightly due to photographic lighting and handcrafted dyeing.
                  </div>
                </div>
              )}
            </div>

            <div className="py-3">
              <button
                type="button"
                onClick={() => setOpenAccordion(openAccordion === 'delivery' ? '' : 'delivery')}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#292625] cursor-pointer"
              >
                <span>Shipping &amp; Returns</span>
                {openAccordion === 'delivery' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openAccordion === 'delivery' && (
                <p className="text-xs text-[#625C57] mt-2 leading-relaxed">
                  Dispatched from our studio after 4-stage quality inspection. Custom-tailored pieces are eligible for complimentary fit alterations at our atelier.
                </p>
              )}
            </div>
          </div>

          {/* Customer Support Quick Actions */}
          <div className="space-y-2 pt-1">
            <p className="text-xs font-bold text-[#292625]">Customer Support</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onContactSupport}
                className="py-2 px-2 border border-[#DED5CA] hover:border-[#571B2A] rounded-sm text-[11px] font-semibold text-[#292625] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#571B2A]" />
                <span>Chat</span>
              </button>
              <button
                type="button"
                onClick={onContactSupport}
                className="py-2 px-2 border border-[#DED5CA] hover:border-[#571B2A] rounded-sm text-[11px] font-semibold text-[#292625] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-[#571B2A]" />
                <span>Call Atelier</span>
              </button>
              <button
                type="button"
                onClick={onContactSupport}
                className="py-2 px-2 border border-[#DED5CA] hover:border-[#571B2A] rounded-sm text-[11px] font-semibold text-[#292625] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5 text-[#571B2A]" />
                <span>Email Us</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews */}
      <div className="mt-14 pt-10 border-t border-[#E3DBD0] grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-luxury-serif text-2xl text-[#292625]">Customer Reviews</h2>
            {reviews.length > 0 && (
              <span className="text-xs font-bold text-[#571B2A]">
                {avgRating} / 5 ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
              </span>
            )}
          </div>
          {reviews.length === 0 ? (
            <p className="text-sm text-[#625C57]">No approved reviews yet for this piece.</p>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div key={rev.reviewId} className="bg-white border border-[#E3DBD0] p-4 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#292625]">{rev.customerDisplayName}</span>
                    <span className="text-[#B99A67] font-bold">{'★'.repeat(rev.rating)}</span>
                  </div>
                  {rev.title && <p className="text-sm font-semibold text-[#292625]">{rev.title}</p>}
                  <p className="text-xs text-[#625C57]">{rev.comment}</p>
                  {rev.verifiedPurchase && (
                    <span className="inline-block text-[10px] uppercase tracking-wider font-bold text-emerald-700">
                      Verified Purchase
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <form onSubmit={handleReviewSubmit} className="lg:col-span-5 bg-white border border-[#E3DBD0] p-5 space-y-3 h-fit">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#571B2A]">Write a Review</h3>
          <select
            value={reviewRating}
            onChange={(e) => setReviewRating(Number(e.target.value))}
            className="w-full px-3 py-2 text-xs border border-[#DED5CA] bg-white"
          >
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>{n} Star{n > 1 ? 's' : ''}</option>
            ))}
          </select>
          <input
            type="text"
            value={reviewTitle}
            onChange={(e) => setReviewTitle(e.target.value)}
            placeholder="Review headline (optional)"
            className="w-full px-3 py-2 text-xs border border-[#DED5CA]"
          />
          <textarea
            required
            rows={3}
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            placeholder="Share your experience with the fabric and fit..."
            className="w-full px-3 py-2 text-xs border border-[#DED5CA]"
          />
          <button type="submit" className="w-full py-2.5 bg-[#571B2A] text-white text-xs font-bold uppercase tracking-wider cursor-pointer">
            Submit Review
          </button>
          {reviewMsg && <p className="text-xs text-[#571B2A] font-medium">{reviewMsg}</p>}
        </form>
      </div>

      {/* Recently Viewed Products */}
      {recentlyViewedProducts.length > 0 && (
        <div className="mt-14 pt-10 border-t border-[#E3DBD0]">
          <h2 className="font-luxury-serif text-2xl text-[#292625] mb-6">Recently Viewed</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {recentlyViewedProducts.map((rv) => (
              <button
                key={rv.id}
                type="button"
                onClick={() => onSelectProduct(rv.id)}
                className="text-left bg-white border border-[#E3DBD0] p-3 hover:border-[#571B2A] transition-colors cursor-pointer"
              >
                <div className="aspect-[4/5] bg-[#DED5CA]/30 overflow-hidden mb-2.5">
                  {rv.imageUrl && (
                    <img src={rv.imageUrl} alt={rv.name} loading="lazy" className="w-full h-full object-cover object-top" />
                  )}
                </div>
                <p className="font-luxury-serif text-sm text-[#292625] truncate">{rv.name}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Related Products */}
      {related.length > 0 && (
        <div className="mt-16 pt-10 border-t border-[#E3DBD0]">
          <h2 className="font-luxury-serif text-2xl text-[#292625] mb-6">Similar Items</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {related.map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => onSelectProduct(rel.id)}
                className="text-left bg-white border border-[#E3DBD0] p-3 hover:border-[#571B2A] transition-colors cursor-pointer"
              >
                <div className="aspect-[4/5] bg-[#DED5CA]/30 overflow-hidden mb-2.5">
                  {rel.imageUrl && (
                    <img src={rel.imageUrl} alt={rel.name} loading="lazy" className="w-full h-full object-cover object-top" />
                  )}
                </div>
                <p className="font-luxury-serif text-sm text-[#292625] truncate">{rel.name}</p>
                <p className="text-xs font-bold text-[#571B2A] mt-0.5">
                  {Number(rel.price || 0) > 0 ? `₹${Number(rel.price).toLocaleString('en-IN')}` : 'Custom Quote'}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Sticky Purchase Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E3DBD0] px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <span className="text-xs text-[#625C57] block">Price</span>
          <span className="text-base font-bold text-[#571B2A]">
            {unitPrice > 0 ? `₹${unitPrice.toLocaleString('en-IN')}` : 'Custom Quote'}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAdd}
            className="px-4 py-2.5 bg-[#571B2A] text-white text-xs font-bold uppercase cursor-pointer"
          >
            Add to Bag
          </button>
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => onBuyNow({ ...product, price: unitPrice }, variantNote, quantity)}
            className="px-4 py-2.5 border border-[#571B2A] text-[#571B2A] text-xs font-bold uppercase cursor-pointer"
          >
            Buy Now
          </button>
        </div>
      </div>

      {/* Zoom Modal */}
      {zoomOpen && activeImage && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="absolute top-5 right-5 p-2 bg-white text-[#292625] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img src={activeImage} alt={product.name} className="max-h-[90vh] max-w-full object-contain" />
        </div>
      )}

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E3DBD0] max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E3DBD0] pb-3">
              <h3 className="font-luxury-serif text-xl text-[#292625]">Size Guide ({product.category})</h3>
              <button type="button" onClick={() => setSizeGuideOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#625C57]">
              Standard Indian tailoring measurements in inches. For custom fit, use Tailoring Services.
            </p>
            <table className="w-full text-xs border-collapse border border-[#E3DBD0]">
              <thead>
                <tr className="bg-[#F8F5EF]">
                  <th className="border border-[#E3DBD0] p-2">Size</th>
                  <th className="border border-[#E3DBD0] p-2">Bust</th>
                  <th className="border border-[#E3DBD0] p-2">Waist</th>
                </tr>
              </thead>
              <tbody>
                <tr><td className="border border-[#E3DBD0] p-2 text-center font-bold">S</td><td className="border border-[#E3DBD0] p-2 text-center">34&quot;</td><td className="border border-[#E3DBD0] p-2 text-center">28&quot;</td></tr>
                <tr><td className="border border-[#E3DBD0] p-2 text-center font-bold">M</td><td className="border border-[#E3DBD0] p-2 text-center">36&quot;</td><td className="border border-[#E3DBD0] p-2 text-center">30&quot;</td></tr>
                <tr><td className="border border-[#E3DBD0] p-2 text-center font-bold">L</td><td className="border border-[#E3DBD0] p-2 text-center">38&quot;</td><td className="border border-[#E3DBD0] p-2 text-center">32&quot;</td></tr>
                <tr><td className="border border-[#E3DBD0] p-2 text-center font-bold">XL</td><td className="border border-[#E3DBD0] p-2 text-center">40&quot;</td><td className="border border-[#E3DBD0] p-2 text-center">34&quot;</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* Mobile Sticky Purchase Bar */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#DED5CA] px-4 py-3 flex items-center justify-between gap-3 shadow-lg">
        <div>
          <p className="text-xs text-[#625C57] truncate max-w-[140px]">{product.name}</p>
          <p className="text-sm font-bold text-[#292625]">
            {product.price && product.price > 0 ? `₹${product.price.toLocaleString('en-IN')}` : 'Custom Quote'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAddToCart(product, undefined, quantity)}
            className="px-4 py-2.5 bg-[#571B2A] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            Add to Bag
          </button>
          <button
            type="button"
            onClick={() => onBuyNow(product, undefined, quantity)}
            className="px-4 py-2.5 border border-[#571B2A] text-[#571B2A] text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            Buy Now
          </button>
        </div>
      </div>
    </div>
  );
};
