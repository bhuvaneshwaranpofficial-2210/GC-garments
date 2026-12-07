import React, { useState } from 'react';
import { PublicPage } from './PublicHeader';
import { Shield, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

interface PublicFooterProps {
  onNavigate: (page: PublicPage) => void;
  onOpenPolicy?: (slug: string) => void;
  onOpenAdmin: () => void;
}

export const PublicFooter: React.FC<PublicFooterProps> = ({ onNavigate, onOpenPolicy, onOpenAdmin }) => {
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
    if (!clean || !clean.includes('@')) return;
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
    <footer className="bg-[#2B211E] text-[#F0EFEB] pt-10 pb-7 px-4 sm:px-6 lg:px-8 border-t border-[#282321]">
      <div className="max-w-[1280px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-7 pb-8 border-b border-[#282321]">
        <div className="lg:col-span-2 space-y-3">
          <BrandLogo variant="reverse" />
          <p className="text-[13px] text-[#B8B4AC] max-w-sm leading-relaxed">
            Precision ladies tailoring, bespoke blouse &amp; salwar craftsmanship, and curated women&apos;s fashion designed for fit, comfort, and timeless elegance.
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#C69B45]">
            <a href="tel:+919840000000" className="hover:text-white transition-colors">+91 98400 00000</a>
            <span className="text-[#4A4642]">|</span>
            <a href="mailto:care@girirajcitygarments.com" className="hover:text-white transition-colors">care@girirajcitygarments.com</a>
          </div>

          <form onSubmit={handleSubscribe} className="pt-2 max-w-sm">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#C69B45] font-semibold mb-2">
              Join the Giriraj Atelier List
            </p>
            {subscribed ? (
              <div className="text-xs text-[#C69B45] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Thank you for subscribing to Giriraj updates.</span>
              </div>
            ) : (
              <div>
                <div className="flex rounded-[6px] overflow-hidden border border-[#2C2C2C]">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    required
                    disabled={submitting}
                    className="flex-1 px-4 py-2.5 text-xs bg-white text-[#2B211E] focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 bg-[#C69B45] hover:bg-[#D4AE5E] disabled:opacity-60 text-[#2B211E] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    {submitting ? '...' : 'Join'}
                  </button>
                </div>
                {subscribeError && <p className="text-[11px] text-rose-400 mt-1.5">{subscribeError}</p>}
              </div>
            )}
          </form>
        </div>

        <div>
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C69B45] mb-3">Shop</h4>
          <ul className="space-y-2 text-[13px] text-[#B8B4AC]">
            <li><a href="/shop" onClick={(e) => { e.preventDefault(); nav('SHOP'); }} className="hover:text-white transition-colors">Shop All</a></li>
            <li><a href="/collections" onClick={(e) => { e.preventDefault(); nav('COLLECTIONS'); }} className="hover:text-white transition-colors">Collections</a></li>
            <li><a href="/collections/kurthi" onClick={(e) => { e.preventDefault(); nav('COLLECTIONS'); }} className="hover:text-white transition-colors">Tops &amp; Kurthis</a></li>
            <li><a href="/collections/anarkali-frock" onClick={(e) => { e.preventDefault(); nav('COLLECTIONS'); }} className="hover:text-white transition-colors">Anarkali &amp; Frocks</a></li>
            <li><a href="/collections/saree" onClick={(e) => { e.preventDefault(); nav('COLLECTIONS'); }} className="hover:text-white transition-colors">Sarees</a></li>
          </ul>
        </div>

        <div>
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C69B45] mb-3">About Giriraj</h4>
          <ul className="space-y-2 text-[13px] text-[#B8B4AC]">
            <li><a href="/about" onClick={(e) => { e.preventDefault(); nav('ABOUT'); }} className="hover:text-white transition-colors">Our Story</a></li>
            <li><a href="/custom-tailoring" onClick={(e) => { e.preventDefault(); nav('TAILORING'); }} className="hover:text-white transition-colors">Custom Tailoring</a></li>
            <li><a href="/design-studio" onClick={(e) => { e.preventDefault(); nav('DESIGN_STUDIO'); }} className="hover:text-white transition-colors">Design Studio</a></li>
            <li><a href="/bulk-enquiry" onClick={(e) => { e.preventDefault(); nav('BULK'); }} className="hover:text-white transition-colors">Bulk Enquiries</a></li>
            <li><a href="/contact" onClick={(e) => { e.preventDefault(); nav('CONTACT'); }} className="hover:text-white transition-colors">Contact Us</a></li>
          </ul>
        </div>

        <div>
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C69B45] mb-3">Customer Service</h4>
          <ul className="space-y-2 text-[13px] text-[#B8B4AC]">
            <li><a href="/track-order" onClick={(e) => { e.preventDefault(); nav('TRACKING'); }} className="hover:text-white transition-colors">Track Order</a></li>
            <li><a href="/faq" onClick={(e) => { e.preventDefault(); nav('FAQ'); }} className="hover:text-white transition-colors">FAQ &amp; Tailoring Guide</a></li>
            <li><a href="/custom-tailoring" onClick={(e) => { e.preventDefault(); nav('TAILORING'); }} className="hover:text-white transition-colors">Measurement Guide</a></li>
            <li><a href="/about" onClick={(e) => { e.preventDefault(); nav('ABOUT'); }} className="hover:text-white transition-colors">Craftsmanship &amp; Fit</a></li>
          </ul>
        </div>

        <div>
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C69B45] mb-3">Account</h4>
          <ul className="space-y-2 text-[13px] text-[#B8B4AC]">
            <li><a href="/account" onClick={(e) => { e.preventDefault(); nav('ACCOUNT'); }} className="hover:text-[#FFFFFF]">Login / Register</a></li>
            <li><a href="/account/orders" onClick={(e) => { e.preventDefault(); nav('ACCOUNT'); }} className="hover:text-white transition-colors">My Orders</a></li>
            <li><a href="/wishlist" onClick={(e) => { e.preventDefault(); nav('WISHLIST'); }} className="hover:text-white transition-colors">Saved Wishlist</a></li>
            <li><a href="/cart" onClick={(e) => { e.preventDefault(); nav('CART'); }} className="hover:text-white transition-colors">Shopping Bag</a></li>
            <li className="pt-2">
              <a
                href="/staff/login"
                onClick={(e) => { e.preventDefault(); onOpenAdmin(); }}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-1.5 rounded-[6px] border border-[#C69B45]/50 text-[#F0EFEB] hover:bg-[#2B211E] hover:border-[#C69B45] transition-colors"
              >
                <Shield className="w-3.5 h-3.5 text-[#C69B45]" />
                <span>Staff Login</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto pt-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9E9990]">
        <p>&copy; {new Date().getFullYear()} Giriraj City Garments. All rights reserved.</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <a href="/policies/privacy-policy" onClick={(e) => { e.preventDefault(); openPolicy('privacy-policy'); }} className="hover:text-[#C69B45] transition-colors">
            Privacy Policy
          </a>
          <span>&middot;</span>
          <a href="/policies/terms-and-conditions" onClick={(e) => { e.preventDefault(); openPolicy('terms-and-conditions'); }} className="hover:text-[#C69B45] transition-colors">
            Terms &amp; Conditions
          </a>
          <span>&middot;</span>
          <a href="/policies/shipping-policy" onClick={(e) => { e.preventDefault(); openPolicy('shipping-policy'); }} className="hover:text-[#C69B45] transition-colors">
            Shipping Policy
          </a>
          <span>&middot;</span>
          <a href="/policies/return-and-refund-policy" onClick={(e) => { e.preventDefault(); openPolicy('return-and-refund-policy'); }} className="hover:text-[#C69B45] transition-colors">
            Return &amp; Refund Policy
          </a>
          <span>&middot;</span>
          <a href="/policies/cancellation-policy" onClick={(e) => { e.preventDefault(); openPolicy('cancellation-policy'); }} className="hover:text-[#C69B45] transition-colors">
            Cancellation Policy
          </a>
          <span>&middot;</span>
          <a href="/policies/custom-tailoring-policy" onClick={(e) => { e.preventDefault(); openPolicy('custom-tailoring-policy'); }} className="hover:text-[#C69B45] transition-colors">
            Custom Tailoring Policy
          </a>
        </div>
      </div>
    </footer>
  );
};
