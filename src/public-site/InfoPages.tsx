import React, { useState } from 'react';
import { CatalogItem } from './ShopPage';
import { api } from '../services/api';
import { CheckCircle2, Trash2, ShoppingBag, Building2, Phone, Mail, MapPin, AlertCircle } from 'lucide-react';
import { GCG_FAQ_ITEMS } from '../data/faqItems';
export { GCG_FAQ_ITEMS };

export const BulkEnquiryPage: React.FC = () => {
  const [enquiryId, setEnquiryId] = useState<string | null>(null);
  const [org, setOrg] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [qty, setQty] = useState('');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setLoading(true);
    setError(null);
    const res = await api.submitEnquiry({
      type: 'BULK',
      name: name.trim(),
      organization: org.trim(),
      phone: phone.trim(),
      estimatedQuantity: qty.trim(),
      message: details.trim(),
    });
    setLoading(false);
    if (!res.ok || !res.enquiryId) {
      setError(res.error || 'Could not submit enquiry. Please try again.');
      return;
    }
    setEnquiryId(res.enquiryId);
  };

  if (enquiryId) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <CheckCircle2 className="w-12 h-12 text-[#2B211E] mx-auto" />
        <h1 className="font-luxury-serif text-3xl font-bold text-[#282321]">Enquiry Received</h1>
        <p className="text-sm text-[#706862]">
          Reference <strong>{enquiryId}</strong> — Thank you, {name}. Our studio team will review your bulk requirement for {org || 'your organization'} and contact you on {phone}.
        </p>
        <button
          type="button"
          onClick={() => { setEnquiryId(null); setName(''); setOrg(''); setPhone(''); setQty(''); setDetails(''); }}
          className="px-6 py-2.5 rounded-[6px] bg-[#2B211E] text-white text-sm font-semibold cursor-pointer"
        >
          Submit Another Enquiry
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
      <div className="mb-5">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#2B211E]">
          <Building2 className="w-4 h-4" />
          <span>Institutional &amp; Business Orders</span>
        </div>
        <h1 className="font-luxury-serif text-[26px] sm:text-[34px] font-bold text-[#282321] mt-1">
          Bulk &amp; Uniform Enquiries
        </h1>
        <p className="text-[13px] text-[#706862] mt-1">
          For schools, corporate teams, boutiques, and special group orders.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="panel-luxury rounded-[14px] border border-[#D7D1C9] p-5 sm:p-6 space-y-4 shadow-sm"
      >
        {error && (
          <div className="p-3 rounded-[8px] bg-[#F0EFEB] border border-[#2B211E] text-red-800 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">Contact Name *</label>
            <input required type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-4 py-2.5 rounded-[8px] border border-[#D7D1C9] text-sm focus:outline-none focus:border-[#C69B45]" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">Organization / Company</label>
            <input type="text" value={org} onChange={(e) => setOrg(e.target.value)} className="w-full px-4 py-2.5 rounded-[8px] border border-[#D7D1C9] text-sm focus:outline-none focus:border-[#C69B45]" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">Mobile Number *</label>
            <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-4 py-2.5 rounded-[8px] border border-[#D7D1C9] text-sm focus:outline-none focus:border-[#C69B45]" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">Estimated Quantity</label>
            <input type="text" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="e.g. 50 sets" className="w-full px-4 py-2.5 rounded-[6px] border border-[#D7D1C9] text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">Requirement Details</label>
            <textarea rows={4} value={details} onChange={(e) => setDetails(e.target.value)} className="w-full px-4 py-2.5 rounded-[6px] border border-[#D7D1C9] text-sm" />
          </div>
        </div>
        <button type="submit" disabled={loading} className="px-7 py-3 rounded-[6px] bg-[#2B211E] hover:bg-[#2B211E] text-white text-sm font-semibold cursor-pointer disabled:opacity-50">
          {loading ? 'Submitting...' : 'Submit Bulk Enquiry'}
        </button>
      </form>
    </div>
  );
};

export const AboutPage: React.FC = () => (
  <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-5">
    <div>
      <span className="text-[11px] font-bold uppercase tracking-widest text-[#2B211E]">Our Story</span>
      <h1 className="font-luxury-serif text-[26px] sm:text-[34px] font-bold text-[#282321] mt-1">
        About Giriraj City Garments
      </h1>
    </div>
    <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-5 sm:p-6 space-y-3.5 text-sm text-[#706862] leading-relaxed">
      <p>
        Giriraj City Garments is a dedicated ladies tailoring studio and garment house focused on precision fit, clean finishing, and reliable delivery.
      </p>
      <p>
        Every order passes through structured workshop stages — from individual measurement recording and master cutting to stitching, quality check, and dispatch — ensuring consistent quality for both everyday wear and special occasions.
      </p>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const [enquiryId, setEnquiryId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setLoading(true);
    setError(null);
    const res = await api.submitEnquiry({
      type: 'CONTACT',
      name: name.trim(),
      phone: phone.trim(),
      message: message.trim(),
    });
    setLoading(false);
    if (!res.ok || !res.enquiryId) {
      setError(res.error || 'Could not send message. Please try again.');
      return;
    }
    setEnquiryId(res.enquiryId);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#2B211E]">Get In Touch</span>
        <h1 className="font-luxury-serif text-[26px] sm:text-[34px] font-bold text-[#282321] mt-1">Contact Us</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-5 space-y-3.5 text-sm text-[#706862]">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-[#2B211E] flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#282321]">Studio Address</p>
              <p>Giriraj City Garments (Update verified store address in settings)</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-[#2B211E] flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#282321]">Phone</p>
              <p>Available during studio working hours</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-[#2B211E] flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#282321]">Email</p>
              <p>Contact via enquiry form</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-[8px] border border-[#D7D1C9] p-6">
          {enquiryId ? (
            <div className="text-center py-8 space-y-2">
              <CheckCircle2 className="w-10 h-10 text-[#2B211E] mx-auto" />
              <p className="font-bold text-[#282321]">Message Sent ({enquiryId})</p>
              <p className="text-xs text-[#706862]">We will get back to you shortly.</p>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-3">
              {error && (
                <div className="p-2.5 rounded-lg bg-[#F0EFEB] border border-[#2B211E] text-[#2B211E] text-xs font-medium">
                  {error}
                </div>
              )}
              <input required type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your Name" className="w-full px-4 py-2.5 rounded-[6px] border border-[#D7D1C9] text-sm" />
              <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile Number" className="w-full px-4 py-2.5 rounded-[6px] border border-[#D7D1C9] text-sm" />
              <textarea required rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How can we help?" className="w-full px-4 py-2.5 rounded-[6px] border border-[#D7D1C9] text-sm" />
              <button type="submit" disabled={loading} className="w-full py-2.5 rounded-[6px] bg-[#2B211E] text-white text-sm font-semibold cursor-pointer disabled:opacity-50">
                {loading ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export interface CartEntry {
  item: CatalogItem;
  quantity: number;
  notes?: string;
}

export const CartPage: React.FC<{
  cart: CartEntry[];
  onRemove: (idx: number) => void;
  onUpdateQuantity?: (idx: number, quantity: number) => void;
  onClearCart?: () => void;
  onProceedToCheckout: () => void;
  onContinueShopping: () => void;
}> = ({ cart, onRemove, onUpdateQuantity, onClearCart, onProceedToCheckout, onContinueShopping }) => {
  const subtotal = cart.reduce(
    (sum, entry) => sum + Number(entry.item.price || 0) * (Number(entry.quantity) || 1),
    0
  );

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-luxury-serif text-[26px] sm:text-[32px] font-bold text-[#282321]">Your Shopping Bag</h1>
        {cart.length > 0 && onClearCart && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Clear all items from your bag?')) onClearCart();
            }}
            className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
          >
            Clear Bag
          </button>
        )}
      </div>
      {cart.length === 0 ? (
        <div className="bg-white rounded-[8px] border border-[#D7D1C9] p-10 text-center space-y-4">
          <ShoppingBag className="w-10 h-10 text-[#706862] mx-auto" />
          <p className="text-sm text-[#706862]">Your bag is currently empty.</p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="px-6 py-2.5 rounded-[6px] bg-[#2B211E] text-white text-sm font-semibold cursor-pointer"
          >
            Explore Collections
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-[8px] border border-[#D7D1C9] p-6 space-y-4">
          {cart.map((entry, idx) => {
            const unitPrice = Number(entry.item.price || 0);
            const lineTotal = unitPrice * (Number(entry.quantity) || 1);
            return (
              <div key={idx} className="flex items-center justify-between gap-4 pb-4 border-b border-[#F5F5F4]">
                <div className="flex items-center gap-3">
                  {entry.item.imageUrl && (
                    <img
                      src={entry.item.imageUrl}
                      alt={entry.item.name}
                      className="w-14 h-16 object-cover border border-[#D7D1C9]"
                    />
                  )}
                  <div>
                    <p className="font-bold text-sm text-[#282321]">{entry.item.name}</p>
                    <p className="text-xs text-[#706862]">
                      Category: {entry.item.category} · ₹{unitPrice.toLocaleString('en-IN')} each
                    </p>
                    {entry.notes && <p className="text-xs text-[#2B211E] mt-0.5">{entry.notes}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {onUpdateQuantity && (
                    <div className="flex items-center border border-[#D7D1C9]">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(idx, Math.max(1, entry.quantity - 1))}
                        className="px-2 py-1 text-xs font-bold hover:bg-[#F0EFEB] cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-2.5 py-1 text-xs font-bold">{entry.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(idx, entry.quantity + 1)}
                        className="px-2 py-1 text-xs font-bold hover:bg-[#F0EFEB] cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  )}
                  <span className="text-sm font-bold text-[#282321] min-w-[70px] text-right">
                    ₹{lineTotal.toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(idx)}
                    className="p-2 rounded-lg hover:bg-[#F0EFEB] text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
          <div className="flex justify-between items-center pt-2 text-base font-black text-[#282321]">
            <span>Subtotal</span>
            <span className="text-[#2B211E]">₹{subtotal.toLocaleString('en-IN')}</span>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-5 py-2.5 rounded-[6px] border border-[#D7D1C9] text-sm font-semibold cursor-pointer"
            >
              Continue Shopping
            </button>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="px-6 py-2.5 rounded-[6px] bg-[#2B211E] text-white text-sm font-semibold cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const FAQPage: React.FC<{ onNavigate?: (page: any) => void }> = ({ onNavigate }) => {
  const [faqTopic, setFaqTopic] = useState<string>('All');
  const topics = ['All', 'Shopping & Products', 'Custom Tailoring', 'Measurements & Sizing', 'Payments & Tracking'];

  const classifyFaq = (item: { q: string; a: string }): string => {
    const text = `${item.q} ${item.a}`.toLowerCase();
    if (text.includes('measurement') || text.includes('size') || text.includes('sizing')) return 'Measurements & Sizing';
    if (text.includes('tailor') || text.includes('blouse') || text.includes('quotation') || text.includes('stitch')) return 'Custom Tailoring';
    if (text.includes('payment') || text.includes('track') || text.includes('delivery')) return 'Payments & Tracking';
    return 'Shopping & Products';
  };

  const visibleFaqs = faqTopic === 'All' ? GCG_FAQ_ITEMS : GCG_FAQ_ITEMS.filter((item) => classifyFaq(item) === faqTopic);

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-6">
      <header className="space-y-1.5 border-b border-[#D7D1C9] pb-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C69B45]">
          YOUR STYLE. YOUR FIT. YOUR COMFORT. OUR SATISFACTION.
        </p>
        <h1 className="font-luxury-serif text-[26px] sm:text-[34px] text-[#2B211E]">
          Frequently Asked Questions
        </h1>
        <p className="text-[13px] text-[#706862] max-w-2xl">
          Clear answers about shopping Giriraj City Garments collections, custom blouse and kurthi tailoring, measurements, quotations, and order tracking.
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {topics.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFaqTopic(t)}
            className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
              faqTopic === t
                ? 'bg-[#2B211E] text-white border-[#2B211E]'
                : 'bg-white text-[#282321] border-[#D7D1C9] hover:border-[#2B211E]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <section aria-label="FAQ List" className="space-y-4">
        {visibleFaqs.map((item, idx) => (
          <article
            key={idx}
            className="bg-white border border-[#D7D1C9] p-5 sm:p-6 space-y-2"
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2B211E]">{classifyFaq(item)}</p>
            <h2 className="font-luxury-serif text-xl text-[#282321]">{item.q}</h2>
            <p className="text-sm text-[#706862] leading-relaxed">{item.a}</p>
          </article>
        ))}
      </section>

      <section className="bg-[#2B211E] text-[#F0EFEB] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-luxury-serif text-2xl">Ready to begin your custom garment?</h2>
          <p className="text-xs sm:text-sm text-[#D7D1C9]">
            Explore ready-to-wear collections or book guided tailoring.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href="/custom-tailoring"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate('TAILORING');
              }
            }}
            className="px-5 py-2.5 bg-[#C69B45] hover:bg-[#C69B45] text-[#282321] text-xs font-bold uppercase tracking-wider"
          >
            Start Guided Tailoring
          </a>
          <a
            href="/shop"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate('SHOP');
              }
            }}
            className="px-5 py-2.5 border border-[#D7D1C9] text-[#F0EFEB] hover:bg-white/10 text-xs font-bold uppercase tracking-wider"
          >
            Browse Collections
          </a>
        </div>
      </section>
    </div>
  );
};

export const NotFoundPage: React.FC<{ onNavigate?: (page: any) => void }> = ({ onNavigate }) => {
  return (
    <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-5">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#C69B45]">404 · Page Not Found</p>
      <h1 className="font-luxury-serif text-3xl sm:text-4xl text-[#2B211E]">
        This Page Could Not Be Found
      </h1>
      <p className="text-sm text-[#706862]">
        The requested Giriraj City Garments page may have moved or no longer exists. Explore our collections or return to the homepage.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <a
          href="/"
          onClick={(e) => {
            if (onNavigate) {
              e.preventDefault();
              onNavigate('HOME');
            }
          }}
          className="px-6 py-2.5 bg-[#2B211E] hover:bg-[#2B211E] text-white text-xs font-bold uppercase tracking-wider"
        >
          Return Home
        </a>
        <a
          href="/shop"
          onClick={(e) => {
            if (onNavigate) {
              e.preventDefault();
              onNavigate('SHOP');
            }
          }}
          className="px-6 py-2.5 border border-[#2B211E] text-[#2B211E] hover:bg-[#2B211E]/5 text-xs font-bold uppercase tracking-wider"
        >
          Browse Shop
        </a>
        <a
          href="/custom-tailoring"
          onClick={(e) => {
            if (onNavigate) {
              e.preventDefault();
              onNavigate('TAILORING');
            }
          }}
          className="px-6 py-2.5 border border-[#D7D1C9] text-[#282321] hover:border-[#2B211E] text-xs font-bold uppercase tracking-wider"
        >
          Custom Tailoring
        </a>
      </div>
    </div>
  );
};
