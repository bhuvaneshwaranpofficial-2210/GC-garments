import React, { useState } from 'react';
import { PublicPage } from './PublicHeader';
import { Shield, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

interface PublicFooterProps {
  onNavigate: (page: PublicPage) => void;
  onOpenAdmin: () => void;
}

export const PublicFooter: React.FC<PublicFooterProps> = ({ onNavigate, onOpenAdmin }) => {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const nav = (p: PublicPage) => {
    onNavigate(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) return;
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer className="bg-[#181615] text-[#F5F2EE] pt-16 pb-10 px-5 md:px-8 border-t border-[#2C2927]">
      <div className="max-w-[1380px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-10 pb-12 border-b border-[#2C2927]">
        <div className="lg:col-span-2 space-y-4">
          <BrandLogo variant="reverse" />
          <p className="text-sm text-[#A8A29E] max-w-sm leading-relaxed">
            Precision ladies tailoring, bespoke blouse &amp; salwar craftsmanship, and curated women&apos;s fashion designed for fit, comfort, and timeless elegance.
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#E6C79C]">
            <a href="tel:+919840000000" className="hover:text-white transition-colors">+91 98400 00000</a>
            <span className="text-[#4A4642]">|</span>
            <a href="mailto:care@girirajcitygarments.com" className="hover:text-white transition-colors">care@girirajcitygarments.com</a>
          </div>

          <form onSubmit={handleSubscribe} className="pt-2 max-w-sm">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#E6C79C] font-semibold mb-2">
              Join the Giriraj Atelier List
            </p>
            {subscribed ? (
              <div className="text-xs text-[#E8F7EF] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Thank you for subscribing to Giriraj updates.</span>
              </div>
            ) : (
              <div className="flex rounded-full overflow-hidden border border-[#2C2927]">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  className="flex-1 px-4 py-2.5 text-xs bg-white text-[#181615] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#B84323] hover:bg-[#973419] text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Join
                </button>
              </div>
            )}
          </form>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E6C79C] mb-4">Shop</h4>
          <ul className="space-y-2.5 text-sm text-[#A8A29E]">
            <li><a href="/shop" onClick={(e) => { e.preventDefault(); nav('SHOP'); }} className="hover:text-white transition-colors">Shop All</a></li>
            <li><a href="/collections" onClick={(e) => { e.preventDefault(); nav('COLLECTIONS'); }} className="hover:text-white transition-colors">Collections</a></li>
            <li><a href="/collections/kurthi" onClick={(e) => { e.preventDefault(); nav('COLLECTIONS'); }} className="hover:text-white transition-colors">Tops &amp; Kurthis</a></li>
            <li><a href="/collections/anarkali-frock" onClick={(e) => { e.preventDefault(); nav('COLLECTIONS'); }} className="hover:text-white transition-colors">Anarkali &amp; Frocks</a></li>
            <li><a href="/collections/saree" onClick={(e) => { e.preventDefault(); nav('COLLECTIONS'); }} className="hover:text-white transition-colors">Sarees</a></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E6C79C] mb-4">About Giriraj</h4>
          <ul className="space-y-2.5 text-sm text-[#A8A29E]">
            <li><a href="/about" onClick={(e) => { e.preventDefault(); nav('ABOUT'); }} className="hover:text-white transition-colors">Our Story</a></li>
            <li><a href="/custom-tailoring" onClick={(e) => { e.preventDefault(); nav('TAILORING'); }} className="hover:text-white transition-colors">Custom Tailoring</a></li>
            <li><a href="/bulk-enquiry" onClick={(e) => { e.preventDefault(); nav('BULK'); }} className="hover:text-white transition-colors">Bulk Enquiries</a></li>
            <li><a href="/contact" onClick={(e) => { e.preventDefault(); nav('CONTACT'); }} className="hover:text-white transition-colors">Contact Us</a></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E6C79C] mb-4">Customer Service</h4>
          <ul className="space-y-2.5 text-sm text-[#A8A29E]">
            <li><a href="/track-order" onClick={(e) => { e.preventDefault(); nav('TRACKING'); }} className="hover:text-white transition-colors">Track Order</a></li>
            <li><a href="/faq" onClick={(e) => { e.preventDefault(); nav('FAQ'); }} className="hover:text-white transition-colors">FAQ &amp; Tailoring Guide</a></li>
            <li><a href="/custom-tailoring" onClick={(e) => { e.preventDefault(); nav('TAILORING'); }} className="hover:text-white transition-colors">Measurement Guide</a></li>
            <li><a href="/about" onClick={(e) => { e.preventDefault(); nav('ABOUT'); }} className="hover:text-white transition-colors">Craftsmanship &amp; Fit</a></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E6C79C] mb-4">Account</h4>
          <ul className="space-y-2.5 text-sm text-[#A8A29E]">
            <li><a href="/account" onClick={(e) => { e.preventDefault(); nav('ACCOUNT'); }} className="hover:text-[#FFFFFF]">Login / Register</a></li>
            <li><a href="/account/orders" onClick={(e) => { e.preventDefault(); nav('ACCOUNT'); }} className="hover:text-white transition-colors">My Orders</a></li>
            <li><a href="/cart" onClick={(e) => { e.preventDefault(); nav('CART'); }} className="hover:text-white transition-colors">Shopping Bag</a></li>
            <li className="pt-2">
              <a
                href="/staff/login"
                onClick={(e) => { e.preventDefault(); onOpenAdmin(); }}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-1.5 rounded-full border border-[#E6C79C]/50 text-[#F5F2EE] hover:bg-[#B84323] hover:border-[#B84323] transition-colors"
              >
                <Shield className="w-3.5 h-3.5 text-[#E6C79C]" />
                <span>Staff Login</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="max-w-[1380px] mx-auto pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A8A29E]">
        <p>&copy; {new Date().getFullYear()} Giriraj City Garments. All rights reserved.</p>
        <div className="flex items-center gap-3">
          <a href="/privacy-policy" onClick={(e) => { e.preventDefault(); onNavigate('ABOUT'); }} className="hover:text-[#E6C79C] transition-colors">
            Privacy Policy
          </a>
          <span>&middot;</span>
          <a href="/terms" onClick={(e) => { e.preventDefault(); onNavigate('ABOUT'); }} className="hover:text-[#E6C79C] transition-colors">
            Terms &amp; Conditions
          </a>
          <span>&middot;</span>
          <a href="/faq" onClick={(e) => { e.preventDefault(); onNavigate('FAQ'); }} className="hover:text-[#E6C79C] transition-colors">
            Refund &amp; Tailoring Policy
          </a>
        </div>
      </div>
    </footer>
  );
};
