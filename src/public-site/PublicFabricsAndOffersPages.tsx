import React, { useEffect, useState } from 'react';
import { Scissors, Tag, Copy, Check, Sparkles, Search, ArrowRight } from 'lucide-react';

interface PublicFabricsPageProps {
  onBookWithFabric: (fabricName: string) => void;
  onNavigateShop: () => void;
}

export const PublicFabricsPage: React.FC<PublicFabricsPageProps> = ({
  onBookWithFabric,
  onNavigateShop,
}) => {
  const [fabrics, setFabrics] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    fetch('/api/public/tailoring/fabrics', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = Array.isArray(d?.fabrics) ? d.fabrics : Array.isArray(d) ? d : [];
        setFabrics(list);
      })
      .catch(() => setFabrics([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = fabrics.filter((f) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [f.name, f.fabricType, f.color, f.category, f.description]
      .some((v) => String(v || '').toLowerCase().includes(q));
  });

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="panel-luxury rounded-[16px] border border-[#E5D4A6] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8F702E]">
            Giriraj City Garments · Atelier Textiles
          </p>
          <h1 className="font-luxury-serif text-3xl sm:text-4xl font-bold text-[#0B0908]">
            GCG Fabric Catalogue
          </h1>
          <p className="text-sm text-[#4A3E2D]">
            Select genuine silk, pure cotton, organza, and festive lining fabrics directly from our boutique store for your custom blouse, kurthi, or anarkali order.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#8F702E] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search silk, cotton, color..."
            className="w-full pl-9 pr-3 py-2.5 rounded-[10px] border border-[#E5D4A6] bg-white text-sm focus:outline-none focus:border-[#0B0908]"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-14 text-sm text-[#4A3E2D]">Loading Giriraj fabric catalogue...</div>
      ) : filtered.length === 0 ? (
        <div className="panel-luxury rounded-[16px] border border-[#E5D4A6] p-8 text-center space-y-4">
          <p className="font-luxury-serif text-xl text-[#0B0908]">
            {fabrics.length === 0
              ? 'Our atelier fabrics are curated in-store and added continuously.'
              : 'No fabrics matched your search filter.'}
          </p>
          <p className="text-xs text-[#4A3E2D] max-w-lg mx-auto">
            You can bring your own fabric or request GCG-sourced matching lining and silk material directly inside Online Custom Tailoring.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onBookWithFabric('GCG Store Sourced Fabric')}
              className="btn-luxury-primary cursor-pointer inline-flex items-center gap-2"
            >
              <Scissors className="w-4 h-4" />
              <span>Book Custom Tailoring</span>
            </button>
            <button
              type="button"
              onClick={onNavigateShop}
              className="px-5 py-2.5 rounded-[8px] border border-[#E5D4A6] bg-white text-xs font-semibold uppercase tracking-wider text-[#0B0908] cursor-pointer"
            >
              Explore Ready-to-Wear Shop
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((fab, idx) => (
            <article
              key={fab.id || fab.fabricId || idx}
              className="bg-white rounded-[14px] border border-[#E5D4A6] overflow-hidden flex flex-col justify-between shadow-sm hover:border-[#0B0908] transition-colors"
            >
              {fab.imageUrl && (
                <div className="aspect-[4/3] bg-[#FAF6F0] overflow-hidden">
                  <img
                    src={fab.imageUrl}
                    alt={fab.name || 'GCG Fabric'}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8F702E]">
                    {fab.category || fab.fabricType || 'Atelier Fabric'}
                  </p>
                  <h2 className="font-luxury-serif text-xl font-bold text-[#0B0908]">{fab.name}</h2>
                  {fab.description && <p className="text-xs text-[#4A3E2D]">{fab.description}</p>}
                  <div className="flex flex-wrap gap-2 pt-1 text-xs text-[#4A3E2D]">
                    {fab.color && <span className="px-2 py-0.5 rounded bg-[#FAF6F0] border border-[#E5D4A6]">{fab.color}</span>}
                    {Number(fab.pricePerMeter || fab.price || 0) > 0 && (
                      <span className="font-bold text-[#0B0908]">
                        ₹{Number(fab.pricePerMeter || fab.price).toLocaleString('en-IN')} / mtr
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onBookWithFabric(fab.name || 'Selected GCG Fabric')}
                  className="w-full py-2.5 rounded-[8px] bg-[#0B0908] text-[#E8CC86] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Select for Custom Tailoring</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

interface PublicOffersPageProps {
  onNavigateShop: () => void;
  onBookTailoring: () => void;
}

export const PublicOffersPage: React.FC<PublicOffersPageProps> = ({
  onNavigateShop,
  onBookTailoring,
}) => {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/public/coupons', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/cms/public', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([couponRes, cmsRes]) => {
        if (couponRes?.ok && Array.isArray(couponRes.coupons)) {
          setCoupons(couponRes.coupons);
        }
        const rawBanners = cmsRes?.promoBanners || cmsRes?.CMS_PROMO_BANNERS || [];
        if (Array.isArray(rawBanners)) {
          setBanners(rawBanners.filter((b: any) => b && b.isActive !== false));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleCopy = (code: string) => {
    try {
      navigator.clipboard?.writeText(code);
    } catch {}
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((cur) => (cur === code ? null : cur)), 2000);
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="panel-luxury rounded-[16px] border border-[#E5D4A6] p-6 sm:p-8 space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8F702E] inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" /> Official Giriraj Offers
        </p>
        <h1 className="font-luxury-serif text-3xl sm:text-4xl font-bold text-[#0B0908]">
          Active Coupons &amp; Festive Offers
        </h1>
        <p className="text-sm text-[#4A3E2D]">
          Apply any active promo code below at checkout. All discounts are validated directly by Giriraj City Garments servers.
        </p>
      </div>

      {banners.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {banners.map((b, i) => (
            <div
              key={b.id || i}
              className="rounded-[14px] border border-[#D6B66B] bg-gradient-to-r from-[#1A1510] to-[#2B2219] text-white p-6 space-y-2"
            >
              {b.badge && (
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#D6B66B] text-[#0B0908] text-[10px] font-extrabold uppercase tracking-wider">
                  {b.badge}
                </span>
              )}
              <h2 className="font-luxury-serif text-2xl text-[#E8CC86]">{b.title || b.heading}</h2>
              {b.subtitle && <p className="text-xs text-[#F5EBD0]">{b.subtitle}</p>}
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-sm text-[#4A3E2D]">Checking active store offers...</div>
      ) : coupons.length === 0 ? (
        <div className="panel-luxury rounded-[16px] border border-[#E5D4A6] p-8 text-center space-y-4">
          <Tag className="w-10 h-10 text-[#8F702E] mx-auto" />
          <h2 className="font-luxury-serif text-2xl text-[#0B0908]">No Public Coupon Codes Active Right Now</h2>
          <p className="text-sm text-[#4A3E2D] max-w-md mx-auto">
            New festive and seasonal offers published from Giriraj Store Admin will appear here automatically.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onNavigateShop}
              className="btn-luxury-primary cursor-pointer inline-flex items-center gap-2"
            >
              <span>Shop Ready-to-Wear</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBookTailoring}
              className="px-5 py-2.5 rounded-[8px] border border-[#E5D4A6] bg-white text-xs font-semibold uppercase tracking-wider text-[#0B0908] cursor-pointer"
            >
              Book Custom Tailoring
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {coupons.map((c) => (
            <div
              key={c.code}
              className="bg-white rounded-[14px] border border-[#E5D4A6] p-5 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-[8px] bg-[#FAF6F0] border border-dashed border-[#8F702E] font-mono text-sm font-extrabold text-[#0B0908] tracking-wider">
                    {c.code}
                  </span>
                  <span className="text-xs font-bold text-emerald-700">
                    {c.discountType === 'FLAT'
                      ? `Flat ₹${Number(c.discountValue || 0).toLocaleString('en-IN')} OFF`
                      : `${Number(c.discountValue || c.discountPct || 0)}% OFF`}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#0B0908]">{c.description}</p>
                <div className="text-xs text-[#4A3E2D] flex flex-wrap gap-3">
                  {Number(c.minOrderValue || 0) > 0 && (
                    <span>Min. order: ₹{Number(c.minOrderValue).toLocaleString('en-IN')}</span>
                  )}
                  {c.discountType !== 'FLAT' && Number(c.maxDiscount || 0) > 0 && (
                    <span>Up to ₹{Number(c.maxDiscount).toLocaleString('en-IN')}</span>
                  )}
                  {c.expiresAt && (
                    <span>Valid till {new Date(c.expiresAt).toLocaleDateString('en-IN')}</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(c.code)}
                  className="flex-1 py-2 rounded-[8px] border border-[#111111] text-xs font-bold text-[#111111] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#FAF6F0]"
                >
                  {copiedCode === c.code ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode === c.code ? 'Copied!' : 'Copy Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={onNavigateShop}
                  className="flex-1 py-2 rounded-[8px] bg-[#111111] text-white text-xs font-bold cursor-pointer hover:bg-[#2B2B2B]"
                >
                  Shop Now →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
