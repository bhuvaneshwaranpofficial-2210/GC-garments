import React, { useState } from 'react';
import { PublicPage } from './PublicHeader';
import { Shield, CheckCircle2, ArrowUp } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

interface PublicFooterProps {
  onNavigate: (page: PublicPage) => void;
  onSelectCategory?: (category: string) => void;
  onOpenAccountOrders?: () => void;
  onOpenPolicy?: (slug: string) => void;
  onOpenAdmin: () => void;
  websiteSettings?: {
    contactPhone?: string;
    contactEmail?: string;
    tagline?: string;
    storeAddress?: string;
  } | null;
}

export const PublicFooter: React.FC<PublicFooterProps> = ({
  onNavigate,
  onSelectCategory,
  onOpenAccountOrders,
  onOpenPolicy,
  onOpenAdmin,
  websiteSettings,
}) => {
  const displayPhone = websiteSettings?.contactPhone || '+91 98400 00000';
  const telHref = `tel:${displayPhone.replace(/[^+\d]/g, '') || '+919840000000'}`;
  const displayEmail = websiteSettings?.contactEmail || 'care@girirajcitygarments.com';
  const displayTagline =
    websiteSettings?.tagline ||
    "Precision ladies tailoring, bespoke blouse & salwar craftsmanship, and curated women's fashion designed for fit, comfort, and timeless elegance.";
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [subscribeError, setSubscribeError] = useState('');

  const nav = (p: PublicPage) => {
    onNavigate(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPolicy = (slug: string) => {
    if (onOpenPolicy) onOpenPolicy(slug);
    else nav('POLICY');
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setSubscribed(false);
      setSubscribeError('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    setSubscribeError('');
    try {
      const res = await fetch('/api/public/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean, source: 'FOOTER' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubscribeError(data?.error || 'Could not subscribe right now.');
        return;
      }
      setSubscribed(true);
      setEmail('');
    } catch {
      setSubscribeError('Network error while subscribing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#080808] text-[#FFFDF7] pt-10 pb-7 px-4 sm:px-6 lg:px-8 border-t border-[#080808]">
      <h2 className="sr-only">Site links and customer support</h2>
      <div className="max-w-[1280px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-7 pb-8 border-b border-[#2C2C2C]">
        <div className="lg:col-span-2 space-y-3">
          <BrandLogo variant="reverse" />
          <p className="text-[13px] text-[#B8B4AC] max-w-sm leading-relaxed">
            {displayTagline}
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#D6B66B]">
            <a href={telHref} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">{displayPhone}</a>
            <span className="text-[#4A4642]" aria-hidden="true">|</span>
            <a href={`mailto:${displayEmail}`} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">{displayEmail}</a>
          </div>

          <form onSubmit={handleSubscribe} className="pt-2 max-w-sm" noValidate>
            <label
              htmlFor="footer-newsletter-email"
              className="block text-xs tracking-[0.04em] text-[#E8CC86] font-semibold mb-2"
            >
              Join the Giriraj Atelier List
            </label>
            <div className="flex rounded-md overflow-hidden border border-[#2C2C2C]">
              <input
                id="footer-newsletter-email"
                type="email"
                aria-label="Email address for Giriraj Atelier updates"
                aria-invalid={Boolean(subscribeError)}
                aria-describedby={subscribeError ? 'footer-newsletter-error' : 'footer-newsletter-status'}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (subscribeError) setSubscribeError('');
                }}
                placeholder="Enter your email"
                required
                disabled={submitting}
                className="flex-1 px-4 py-2.5 text-xs bg-white text-[#080808] focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 bg-[#D6B66B] hover:bg-[#C8A455] disabled:opacity-60 text-[#080808] text-xs font-bold cursor-pointer transition-colors"
              >
                {submitting ? 'Joining...' : 'Join'}
              </button>
            </div>
            <div
              id="footer-newsletter-status"
              role="status"
              aria-live="polite"
              className="mt-1.5 min-h-[18px] text-xs text-[#E8CC86]"
            >
              {subscribed && (
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Thank you for subscribing to Giriraj updates.</span>
                </span>
              )}
            </div>
            <div
              id="footer-newsletter-error"
              role="alert"
              aria-live="assertive"
              className="text-xs text-rose-400"
            >
              {subscribeError}
            </div>
          </form>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-[0.04em] text-[#E8CC86] mb-3">Shop</h3>
          <ul className="space-y-1 text-sm text-[#C4BEB4]">
            <li><a href="/shop" onClick={(e) => { e.preventDefault(); nav('SHOP'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Shop All</a></li>
            <li><a href="/collections" onClick={(e) => { e.preventDefault(); nav('COLLECTIONS'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Collections</a></li>
            <li><a href="/collections/kurthi" onClick={(e) => { e.preventDefault(); if (onSelectCategory) onSelectCategory('Kurthi'); else nav('COLLECTIONS'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Tops &amp; Kurthis</a></li>
            <li><a href="/collections/blouse" onClick={(e) => { e.preventDefault(); if (onSelectCategory) onSelectCategory('Blouse'); else nav('COLLECTIONS'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Bespoke Blouses</a></li>
            <li><a href="/collections/anarkali-frock" onClick={(e) => { e.preventDefault(); if (onSelectCategory) onSelectCategory('Anarkali / Frock'); else nav('COLLECTIONS'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Anarkali &amp; Frocks</a></li>
            <li><a href="/collections/saree" onClick={(e) => { e.preventDefault(); if (onSelectCategory) onSelectCategory('Saree'); else nav('COLLECTIONS'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Sarees</a></li>
            <li><a href="/fabrics" onClick={(e) => { e.preventDefault(); nav('FABRICS'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Fabric Catalogue</a></li>
            <li><a href="/offers" onClick={(e) => { e.preventDefault(); nav('OFFERS'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Offers &amp; Coupons</a></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-[0.04em] text-[#E8CC86] mb-3">About Giriraj</h3>
          <ul className="space-y-1 text-sm text-[#C4BEB4]">
            <li><a href="/about" onClick={(e) => { e.preventDefault(); nav('ABOUT'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Our Story</a></li>
            <li><a href="/custom-tailoring" onClick={(e) => { e.preventDefault(); nav('TAILORING'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Custom Tailoring</a></li>
            <li><a href="/design-studio" onClick={(e) => { e.preventDefault(); nav('DESIGN_STUDIO'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Design Studio</a></li>
            <li><a href="/bulk-enquiry" onClick={(e) => { e.preventDefault(); nav('BULK'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Bulk Enquiries</a></li>
            <li><a href="/contact" onClick={(e) => { e.preventDefault(); nav('CONTACT'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Contact Us</a></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-[0.04em] text-[#E8CC86] mb-3">Customer Service</h3>
          <ul className="space-y-1 text-sm text-[#C4BEB4]">
            <li><a href="/track-order" onClick={(e) => { e.preventDefault(); nav('TRACKING'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Track Order</a></li>
            <li><a href="/faq" onClick={(e) => { e.preventDefault(); nav('FAQ'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">FAQ &amp; Tailoring Guide</a></li>
            <li><a href="/custom-tailoring" onClick={(e) => { e.preventDefault(); nav('TAILORING'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Measurement Guide</a></li>
            <li><a href="/about" onClick={(e) => { e.preventDefault(); nav('ABOUT'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Craftsmanship &amp; Fit</a></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-[0.04em] text-[#E8CC86] mb-3">Account</h3>
          <ul className="space-y-1 text-sm text-[#C4BEB4]">
            <li><a href="/account" onClick={(e) => { e.preventDefault(); nav('ACCOUNT'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Login / Register</a></li>
            <li><a href="/account/orders" onClick={(e) => { e.preventDefault(); if (onOpenAccountOrders) onOpenAccountOrders(); else nav('ACCOUNT'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">My Orders</a></li>
            <li><a href="/wishlist" onClick={(e) => { e.preventDefault(); nav('WISHLIST'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Saved Wishlist</a></li>
            <li><a href="/cart" onClick={(e) => { e.preventDefault(); nav('CART'); }} className="inline-flex items-center min-h-[24px] hover:text-white transition-colors">Shopping Bag</a></li>
            <li className="pt-2">
              <a
                href="/staff/login"
                onClick={(e) => { e.preventDefault(); onOpenAdmin(); }}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-1.5 rounded-md border border-[#D6B66B]/50 text-[#FFFDF7] hover:bg-white/10 hover:border-[#D6B66B] transition-colors"
              >
                <Shield className="w-3.5 h-3.5 text-[#D6B66B]" aria-hidden="true" />
                <span>Staff Login</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto pt-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9E9990]">
        <div className="flex items-center gap-3">
          <p>&copy; {new Date().getFullYear()} Giriraj City Garments. All rights reserved.</p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Back to top"
            className="inline-flex items-center gap-1 min-h-[32px] px-3 py-1.5 rounded-md border border-[#2C2C2C] text-[#E8CC86] hover:border-[#D6B66B] hover:bg-white/5 transition-colors cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Top</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <a href="/policies/privacy-policy" onClick={(e) => { e.preventDefault(); openPolicy('privacy-policy'); }} className="inline-flex items-center min-h-[24px] hover:text-[#D6B66B] transition-colors">
            Privacy Policy
          </a>
          <span aria-hidden="true">&middot;</span>
          <a href="/policies/terms-and-conditions" onClick={(e) => { e.preventDefault(); openPolicy('terms-and-conditions'); }} className="inline-flex items-center min-h-[24px] hover:text-[#D6B66B] transition-colors">
            Terms &amp; Conditions
          </a>
          <span aria-hidden="true">&middot;</span>
          <a href="/policies/shipping-policy" onClick={(e) => { e.preventDefault(); openPolicy('shipping-policy'); }} className="inline-flex items-center min-h-[24px] hover:text-[#D6B66B] transition-colors">
            Shipping Policy
          </a>
          <span aria-hidden="true">&middot;</span>
          <a href="/policies/return-and-refund-policy" onClick={(e) => { e.preventDefault(); openPolicy('return-and-refund-policy'); }} className="inline-flex items-center min-h-[24px] hover:text-[#D6B66B] transition-colors">
            Return &amp; Refund Policy
          </a>
          <span aria-hidden="true">&middot;</span>
          <a href="/policies/cancellation-policy" onClick={(e) => { e.preventDefault(); openPolicy('cancellation-policy'); }} className="inline-flex items-center min-h-[24px] hover:text-[#D6B66B] transition-colors">
            Cancellation Policy
          </a>
          <span aria-hidden="true">&middot;</span>
          <a href="/policies/custom-tailoring-policy" onClick={(e) => { e.preventDefault(); openPolicy('custom-tailoring-policy'); }} className="inline-flex items-center min-h-[24px] hover:text-[#D6B66B] transition-colors">
            Custom Tailoring Policy
          </a>
        </div>
      </div>
    </footer>
  );
};
