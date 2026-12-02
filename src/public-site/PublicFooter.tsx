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
    <footer className="bg-[#571B2A] text-[#F8F5EF] pt-16 pb-10 px-5 md:px-8 border-t border-[#3E111E]">
      <div className="max-w-[1360px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-10 pb-12 border-b border-[#3E111E]">
        {/* Brand */}
        <div className="lg:col-span-2 space-y-4">
          <BrandLogo variant="reverse" />
          <p className="text-sm text-[#DED5CA] max-w-sm leading-relaxed">
            Precision ladies tailoring, bespoke blouse &amp; salwar craftsmanship, and curated women&apos;s fashion designed for fit, comfort, and timeless elegance.
          </p>

          <form onSubmit={handleSubscribe} className="pt-2 max-w-sm">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#B99A67] font-semibold mb-2">
              Join the Giriraj Atelier List
            </p>
            {subscribed ? (
              <div className="text-xs text-[#E8F7EF] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Thank you for subscribing to Giriraj updates.</span>
              </div>
            ) : (
              <div className="flex">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  className="flex-1 px-3 py-2 text-xs bg-white text-[#292625] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#B99A67] hover:bg-[#a68652] text-[#292625] text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Join
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Shop */}
        <div>
          <h4 className="text-xs font-medium uppercase tracking-[0.18em] text-[#B99A67] mb-4">Shop</h4>
          <ul className="space-y-2.5 text-sm text-[#DED5CA]">
            <li><button onClick={() => nav('SHOP')} className="hover:text-[#FFFFFF] cursor-pointer">New Arrivals</button></li>
            <li><button onClick={() => nav('SHOP')} className="hover:text-[#FFFFFF] cursor-pointer">Gagra &amp; Skirt Sets</button></li>
            <li><button onClick={() => nav('SHOP')} className="hover:text-[#FFFFFF] cursor-pointer">Tops &amp; Kurthis</button></li>
            <li><button onClick={() => nav('SHOP')} className="hover:text-[#FFFFFF] cursor-pointer">Anarkali &amp; Frocks</button></li>
            <li><button onClick={() => nav('SHOP')} className="hover:text-[#FFFFFF] cursor-pointer">Sarees</button></li>
          </ul>
        </div>

        {/* About */}
        <div>
          <h4 className="text-xs font-medium uppercase tracking-[0.18em] text-[#B99A67] mb-4">About Giriraj</h4>
          <ul className="space-y-2.5 text-sm text-[#DED5CA]">
            <li><button onClick={() => nav('ABOUT')} className="hover:text-[#FFFFFF] cursor-pointer">Our Story</button></li>
            <li><button onClick={() => nav('TAILORING')} className="hover:text-[#FFFFFF] cursor-pointer">Custom Tailoring</button></li>
            <li><button onClick={() => nav('BULK')} className="hover:text-[#FFFFFF] cursor-pointer">Bulk Enquiries</button></li>
            <li><button onClick={() => nav('CONTACT')} className="hover:text-[#FFFFFF] cursor-pointer">Store &amp; Contact</button></li>
          </ul>
        </div>

        {/* Customer Service */}
        <div>
          <h4 className="text-xs font-medium uppercase tracking-[0.18em] text-[#B99A67] mb-4">Customer Service</h4>
          <ul className="space-y-2.5 text-sm text-[#DED5CA]">
            <li><button onClick={() => nav('TRACKING')} className="hover:text-[#FFFFFF] cursor-pointer">Track Order</button></li>
            <li><button onClick={() => nav('TAILORING')} className="hover:text-[#FFFFFF] cursor-pointer">Measurement Guide</button></li>
            <li><button onClick={() => nav('ABOUT')} className="hover:text-[#FFFFFF] cursor-pointer">Shipping &amp; Pickup</button></li>
            <li><button onClick={() => nav('ABOUT')} className="hover:text-[#FFFFFF] cursor-pointer">Returns &amp; Alterations</button></li>
          </ul>
        </div>

        {/* Account & Portal */}
        <div>
          <h4 className="text-xs font-medium uppercase tracking-[0.18em] text-[#B99A67] mb-4">Account</h4>
          <ul className="space-y-2.5 text-sm text-[#DED5CA]">
            <li><button onClick={() => nav('ACCOUNT')} className="hover:text-[#FFFFFF] cursor-pointer">Login / Register</button></li>
            <li><button onClick={() => nav('ACCOUNT')} className="hover:text-[#FFFFFF] cursor-pointer">My Orders</button></li>
            <li><button onClick={() => nav('CART')} className="hover:text-[#FFFFFF] cursor-pointer">Shopping Bag</button></li>
            <li className="pt-2">
              <button
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-1.5 border border-[#B99A67]/60 text-[#F8F5EF] hover:bg-[#3E111E] hover:border-[#B99A67] transition-colors cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-[#B99A67]" />
                <span>Staff / Admin ERP</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="max-w-[1360px] mx-auto pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#DED5CA]/70">
        <p>&copy; {new Date().getFullYear()} Giriraj City Garments. All rights reserved.</p>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => onNavigate('ABOUT')} className="hover:text-[#B99A67] transition-colors cursor-pointer">
            Privacy Policy
          </button>
          <span>&middot;</span>
          <button type="button" onClick={() => onNavigate('ABOUT')} className="hover:text-[#B99A67] transition-colors cursor-pointer">
            Terms &amp; Conditions
          </button>
          <span>&middot;</span>
          <button type="button" onClick={() => onNavigate('ABOUT')} className="hover:text-[#B99A67] transition-colors cursor-pointer">
            Refund Policy
          </button>
        </div>
      </div>
    </footer>
  );
};
