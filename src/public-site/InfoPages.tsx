import React, { useState } from 'react';
import { CatalogItem } from './ShopPage';
import { api } from '../services/api';
import { CheckCircle2, Trash2, ShoppingBag, Building2, Phone, Mail, MapPin, AlertCircle } from 'lucide-react';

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
        <CheckCircle2 className="w-12 h-12 text-[#571B2A] mx-auto" />
        <h1 className="font-luxury-serif text-3xl font-bold text-[#292625]">Enquiry Received</h1>
        <p className="text-sm text-[#625C57]">
          Reference <strong>{enquiryId}</strong> — Thank you, {name}. Our studio team will review your bulk requirement for {org || 'your organization'} and contact you on {phone}.
        </p>
        <button
          type="button"
          onClick={() => { setEnquiryId(null); setName(''); setOrg(''); setPhone(''); setQty(''); setDetails(''); }}
          className="px-6 py-2.5 rounded-full bg-[#571B2A] text-white text-sm font-semibold cursor-pointer"
        >
          Submit Another Enquiry
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#571B2A]">
          <Building2 className="w-4 h-4" />
          <span>Institutional &amp; Business Orders</span>
        </div>
        <h1 className="font-luxury-serif text-3xl sm:text-4xl font-bold text-[#292625] mt-1">
          Bulk &amp; Uniform Enquiries
        </h1>
        <p className="text-sm text-[#625C57] mt-1">
          For schools, corporate teams, boutiques, and special group orders.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-[#E3DBD0] p-6 sm:p-8 space-y-4 shadow-sm"
      >
        {error && (
          <div className="p-3 rounded-xl bg-[#F8F5EF] border border-[#571B2A] text-red-800 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Contact Name *</label>
            <input required type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-[#E3DBD0] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Organization / Company</label>
            <input type="text" value={org} onChange={(e) => setOrg(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-[#E3DBD0] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Mobile Number *</label>
            <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-[#E3DBD0] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Estimated Quantity</label>
            <input type="text" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="e.g. 50 sets" className="w-full px-4 py-2.5 rounded-xl border border-[#E3DBD0] text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Requirement Details</label>
            <textarea rows={4} value={details} onChange={(e) => setDetails(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-[#E3DBD0] text-sm" />
          </div>
        </div>
        <button type="submit" disabled={loading} className="px-7 py-3 rounded-full bg-[#571B2A] hover:bg-[#3E111E] text-white text-sm font-semibold cursor-pointer disabled:opacity-50">
          {loading ? 'Submitting...' : 'Submit Bulk Enquiry'}
        </button>
      </form>
    </div>
  );
};

export const AboutPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
    <div>
      <span className="text-xs font-bold uppercase tracking-widest text-[#571B2A]">Our Story</span>
      <h1 className="font-luxury-serif text-3xl sm:text-4xl font-bold text-[#292625] mt-1">
        About Giriraj City Garments
      </h1>
    </div>
    <div className="bg-white rounded-3xl border border-[#E3DBD0] p-6 sm:p-8 space-y-4 text-sm sm:text-base text-[#625C57] leading-relaxed">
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
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-[#571B2A]">Get In Touch</span>
        <h1 className="font-luxury-serif text-3xl sm:text-4xl font-bold text-[#292625] mt-1">Contact Us</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-[#E3DBD0] p-6 space-y-4 text-sm text-[#625C57]">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-[#571B2A] flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#292625]">Studio Address</p>
              <p>Giriraj City Garments (Update verified store address in settings)</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-[#571B2A] flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#292625]">Phone</p>
              <p>Available during studio working hours</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-[#571B2A] flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#292625]">Email</p>
              <p>Contact via enquiry form</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-[#E3DBD0] p-6">
          {enquiryId ? (
            <div className="text-center py-8 space-y-2">
              <CheckCircle2 className="w-10 h-10 text-[#571B2A] mx-auto" />
              <p className="font-bold text-[#292625]">Message Sent ({enquiryId})</p>
              <p className="text-xs text-[#625C57]">We will get back to you shortly.</p>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-3">
              {error && (
                <div className="p-2.5 rounded-lg bg-[#F8F5EF] border border-[#571B2A] text-[#571B2A] text-xs font-medium">
                  {error}
                </div>
              )}
              <input required type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your Name" className="w-full px-4 py-2.5 rounded-xl border border-[#E3DBD0] text-sm" />
              <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile Number" className="w-full px-4 py-2.5 rounded-xl border border-[#E3DBD0] text-sm" />
              <textarea required rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How can we help?" className="w-full px-4 py-2.5 rounded-xl border border-[#E3DBD0] text-sm" />
              <button type="submit" disabled={loading} className="w-full py-2.5 rounded-full bg-[#571B2A] text-white text-sm font-semibold cursor-pointer disabled:opacity-50">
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
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-luxury-serif text-3xl font-bold text-[#292625]">Your Shopping Bag</h1>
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
        <div className="bg-white rounded-3xl border border-[#E3DBD0] p-10 text-center space-y-4">
          <ShoppingBag className="w-10 h-10 text-[#A8A29E] mx-auto" />
          <p className="text-sm text-[#625C57]">Your bag is currently empty.</p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="px-6 py-2.5 rounded-full bg-[#571B2A] text-white text-sm font-semibold cursor-pointer"
          >
            Explore Collections
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#E3DBD0] p-6 space-y-4">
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
                      className="w-14 h-16 object-cover border border-[#E3DBD0]"
                    />
                  )}
                  <div>
                    <p className="font-bold text-sm text-[#292625]">{entry.item.name}</p>
                    <p className="text-xs text-[#625C57]">
                      Category: {entry.item.category} · ₹{unitPrice.toLocaleString('en-IN')} each
                    </p>
                    {entry.notes && <p className="text-xs text-[#571B2A] mt-0.5">{entry.notes}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {onUpdateQuantity && (
                    <div className="flex items-center border border-[#E3DBD0]">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(idx, Math.max(1, entry.quantity - 1))}
                        className="px-2 py-1 text-xs font-bold hover:bg-[#F8F5EF] cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-2.5 py-1 text-xs font-bold">{entry.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(idx, entry.quantity + 1)}
                        className="px-2 py-1 text-xs font-bold hover:bg-[#F8F5EF] cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  )}
                  <span className="text-sm font-bold text-[#292625] min-w-[70px] text-right">
                    ₹{lineTotal.toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(idx)}
                    className="p-2 rounded-lg hover:bg-[#F8F5EF] text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
          <div className="flex justify-between items-center pt-2 text-base font-black text-[#292625]">
            <span>Subtotal</span>
            <span className="text-[#571B2A]">₹{subtotal.toLocaleString('en-IN')}</span>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-5 py-2.5 rounded-full border border-[#E3DBD0] text-sm font-semibold cursor-pointer"
            >
              Continue Shopping
            </button>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="px-6 py-2.5 rounded-full bg-[#571B2A] text-white text-sm font-semibold cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const GCG_FAQ_ITEMS = [
  {
    q: 'What is Giriraj City Garments?',
    a: 'Giriraj City Garments is an Indian ethnic wear boutique and bespoke ladies tailoring house specialising in custom blouses, kurthis, sarees, anarkalis, and fusion wear, guided by our promise: Your Style. Your Fit. Your Comfort. Our Satisfaction.',
  },
  {
    q: 'What clothing categories are available?',
    a: 'We offer eight core women’s fashion categories — Gagra Top, Skirt Top, Jean Top, Kurthi, Short Top, Long Top, Anarkali / Frock, and Sarees — available as ready-to-wear selections or tailored to your personal measurements.',
  },
  {
    q: 'How does custom tailoring work at Giriraj City Garments?',
    a: 'Select your garment category in our Guided Tailoring flow, customise neckline, sleeve, lining, and fit preferences, enter or reuse your saved measurements, review your quotation, confirm your order, and track every production stage.',
  },
  {
    q: 'Can customers customise blouse and kurthi designs online?',
    a: 'Yes. Our interactive Design Studio lets you select garment silhouette, fabric, colour, front neck, back neck, sleeve style, sleeve length, border, lining, and embellishments with live front, back, and side previews before handing off to tailoring.',
  },
  {
    q: 'How do customers submit measurements?',
    a: 'You can enter body measurements in inches or centimetres during Guided Tailoring, upload customer design reference photos, or reuse your saved master measurement profile linked to your Customer Register Number (R.NO).',
  },
  {
    q: 'How are custom tailoring quotations provided?',
    a: 'Once you complete garment selection, styling details, and measurement submission, Giriraj City Garments provides a transparent itemised quotation covering stitching, lining, design work, and advance payment before production begins.',
  },
  {
    q: 'How can customers track their tailoring or storefront orders?',
    a: 'Visit the Track Order page and enter your Order Number or Bill Number to check live production progress across cutting, stitching, quality control, and dispatch milestones.',
  },
  {
    q: 'How do customers contact Giriraj City Garments or request bulk orders?',
    a: 'Use our Contact page for individual consultations and alteration support, or submit institutional, festive group, and boutique requirements through our Bulk Enquiry page.',
  },
  {
    q: 'What are the payment and delivery policies?',
    a: 'Orders support advance confirmation with transparent balance tracking prior to store pickup or dispatch. Each garment undergoes quality inspection before handover.',
  },
];

export const FAQPage: React.FC<{ onNavigate?: (page: any) => void }> = ({ onNavigate }) => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <header className="space-y-2 border-b border-[#DED5CA] pb-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B99A67]">
          YOUR STYLE. YOUR FIT. YOUR COMFORT. OUR SATISFACTION.
        </p>
        <h1 className="font-luxury-serif text-3xl sm:text-4xl text-[#571B2A]">
          Frequently Asked Questions
        </h1>
        <p className="text-sm text-[#625C57] max-w-2xl">
          Clear answers about shopping Giriraj City Garments collections, custom blouse and kurthi tailoring, Design Studio customisation, measurements, quotations, and order tracking.
        </p>
      </header>

      <section aria-label="FAQ List" className="space-y-4">
        {GCG_FAQ_ITEMS.map((item, idx) => (
          <article
            key={idx}
            className="bg-white border border-[#DED5CA] p-5 sm:p-6 space-y-2"
          >
            <h2 className="font-luxury-serif text-xl text-[#292625]">{item.q}</h2>
            <p className="text-sm text-[#625C57] leading-relaxed">{item.a}</p>
          </article>
        ))}
      </section>

      <section className="bg-[#571B2A] text-[#F8F5EF] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-luxury-serif text-2xl">Ready to begin your custom garment?</h2>
          <p className="text-xs sm:text-sm text-[#DED5CA]">
            Explore ready-to-wear collections, open the Design Studio, or book guided tailoring.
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
            className="px-5 py-2.5 bg-[#B99A67] hover:bg-[#a68652] text-[#292625] text-xs font-bold uppercase tracking-wider"
          >
            Book Custom Tailoring
          </a>
          <a
            href="/design-studio"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate('DESIGN_STUDIO');
              }
            }}
            className="px-5 py-2.5 border border-[#F8F5EF]/50 hover:bg-[#3E111E] text-[#F8F5EF] text-xs font-bold uppercase tracking-wider"
          >
            Open Design Studio
          </a>
        </div>
      </section>
    </div>
  );
};

export const NotFoundPage: React.FC<{ onNavigate?: (page: any) => void }> = ({ onNavigate }) => {
  return (
    <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-5">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B99A67]">404 — Page Not Found</p>
      <h1 className="font-luxury-serif text-4xl text-[#571B2A]">
        We couldn&apos;t find that page.
      </h1>
      <p className="text-sm text-[#625C57] max-w-md mx-auto">
        The link may have moved or no longer exists. Explore our collections, custom tailoring studio, or return to the homepage.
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
          className="px-6 py-2.5 bg-[#571B2A] hover:bg-[#3E111E] text-white text-xs font-bold uppercase tracking-wider"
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
          className="px-6 py-2.5 border border-[#571B2A] text-[#571B2A] hover:bg-[#571B2A]/5 text-xs font-bold uppercase tracking-wider"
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
          className="px-6 py-2.5 border border-[#DED5CA] text-[#292625] hover:border-[#571B2A] text-xs font-bold uppercase tracking-wider"
        >
          Custom Tailoring
        </a>
      </div>
    </div>
  );
};
