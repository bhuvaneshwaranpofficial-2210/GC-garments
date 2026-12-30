import React, { useState, useEffect } from 'react';
import { loadRazorpayScript } from '../utils/loadRazorpay';
import { CustomerRecord } from '../types/order';
import { CartEntry } from './InfoPages';
import {
  PublicAddressForm,
  PublicDeliveryAddress,
  createEmptyPublicAddress,
  validatePublicAddress,
  formatPublicAddressLine,
} from './PublicAddressForm';
import {
  CheckCircle2,
  ArrowLeft,
  ShoppingBag,
  Lock,
  AlertCircle,
  Loader2,
  Clock,
  ArrowRight,
  MapPin,
} from 'lucide-react';

interface CheckoutPageProps {
  initialStep?: string;
  cart: CartEntry[];
  loggedInCustomer: CustomerRecord | null;
  onClearCart: () => void;
  onBackToCart: () => void;
  onTrackOrder: (orderId: string) => void;
  onStepChange?: (step: 'details' | 'review' | 'confirmation') => void;
}

const DRAFT_STORAGE_KEY = 'gcg_checkout_draft_v1';

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  initialStep = 'details',
  cart,
  loggedInCustomer,
  onClearCart,
  onBackToCart,
  onTrackOrder,
  onStepChange,
}) => {
  const [step, setStep] = useState<'details' | 'review' | 'confirmation'>(() => {
    if (initialStep === 'review' || initialStep === 'confirmation') return initialStep;
    return 'details';
  });
  const [customerName, setCustomerName] = useState(loggedInCustomer?.customerName || '');
  const [phone, setPhone] = useState(loggedInCustomer?.primaryPhone || '');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [address, setAddress] = useState<PublicDeliveryAddress>(() => ({
    ...createEmptyPublicAddress(loggedInCustomer),
    streetArea: loggedInCustomer?.fullAddress || '',
  }));

  const [validating, setValidating] = useState(false);
  const [validatedSummary, setValidatedSummary] = useState<{
    ok: boolean;
    items: any[];
    subtotal: number;
    shippingCharge: number;
    totalPayable: number;
    warnings: string[];
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pinStatus, setPinStatus] = useState<{ checked: boolean; serviceable: boolean; message: string } | null>(null);
  const [codAvailable, setCodAvailable] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState<{
    loaded: boolean;
    razorpayConfigured: boolean;
    codEnabled: boolean;
  }>({ loaded: false, razorpayConfigured: false, codEnabled: false });
  const [paymentMethod, setPaymentMethod] = useState<'CARD' | 'UPI' | 'COD'>('UPI');
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number; description?: string } | null>(null);
  const [couponMessage, setCouponMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  useEffect(() => {
    fetch('/api/checkout/config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok) {
          setPaymentConfig({
            loaded: true,
            razorpayConfigured: Boolean(d.razorpayConfigured),
            codEnabled: Boolean(d.codEnabled),
          });
        }
      })
      .catch(() => {});
  }, []);
  const [savedAddresses, setSavedAddresses] = useState<Array<{
    id: string | number;
    label: string;
    recipient: string;
    phone: string;
    addressLine1: string;
    city: string;
    state: string;
    pinCode: string;
    isDefault: boolean;
  }>>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [savedDraft, setSavedDraft] = useState<{
    draftId: string;
    paymentStatus: string;
    totalPayable: number;
    items: any[];
  } | null>(() => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  });

  useEffect(() => {
    if (onStepChange) onStepChange(step);
  }, [step]);

  const applySavedAddress = (saved: {
    id: string | number;
    label: string;
    recipient: string;
    phone: string;
    addressLine1: string;
    city: string;
    state: string;
    pinCode: string;
  }) => {
    const parts = String(saved.addressLine1 || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const doorNo = parts[0] || saved.label || 'House';
    const streetArea = parts.slice(1).join(', ') || saved.addressLine1 || saved.city || 'Street';
    setSelectedAddressId(String(saved.id));
    if (!customerName.trim() && saved.recipient) setCustomerName(saved.recipient);
    if (!phone.trim() && saved.phone) setPhone(saved.phone);
    setAddress((prev) => ({
      ...prev,
      fullName: saved.recipient || prev.fullName || customerName,
      mobileNumber: saved.phone || prev.mobileNumber || phone,
      doorNo,
      streetArea,
      city: saved.city || prev.city,
      district: saved.city || prev.district,
      state: saved.state || prev.state || 'Tamil Nadu',
      pinCode: saved.pinCode || prev.pinCode,
      country: 'India',
    }));
  };

  useEffect(() => {
    if (!loggedInCustomer?.customerId) {
      setSavedAddresses([]);
      return;
    }
    fetch('/api/customer/addresses', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok && Array.isArray(data.addresses) && data.addresses.length > 0) {
          setSavedAddresses(data.addresses);
          if (!address.pinCode && !address.doorNo) {
            const def = data.addresses.find((a: any) => a.isDefault) || data.addresses[0];
            if (def) applySavedAddress(def);
          }
        }
      })
      .catch(() => {});
  }, [loggedInCustomer?.customerId]);

  useEffect(() => {
    if (cart.length === 0) {
      setValidatedSummary(null);
      return;
    }
    setValidating(true);
    fetch('/api/public/cart/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart.map((entry) => {
          const skuMatch = String(entry.notes || '').match(/SKU:\s*([^·\n]+)/i);
          const sizeMatch = String(entry.notes || '').match(/Size:\s*([^·\n]+)/i);
          const colorMatch = String(entry.notes || '').match(/Colou?r:\s*([^·\n]+)/i);
          return {
            productId: entry.item.id,
            variantSku: skuMatch ? skuMatch[1].trim() : undefined,
            size: sizeMatch ? sizeMatch[1].trim() : undefined,
            color: colorMatch ? colorMatch[1].trim() : undefined,
            quantity: entry.quantity,
          };
        }),
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setValidatedSummary(data);
      })
      .catch(() => {})
      .finally(() => setValidating(false));
  }, [cart]);

  useEffect(() => {
    const cleanPin = String(address.pinCode || '').trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      setPinStatus(null);
      return;
    }
    fetch('/api/serviceability/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pinCode: cleanPin }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setPinStatus({ checked: true, serviceable: Boolean(data.serviceable), message: data.message });
        if (data.serviceable && (!address.city || !address.state)) {
          setAddress((prev) => ({
            ...prev,
            city: prev.city || data.city || '',
            district: prev.district || data.district || '',
            state: prev.state || data.state || '',
          }));
        }
      })
      .catch(() => {});
  }, [address.pinCode]);

  const fallbackSubtotal = cart.reduce(
    (sum, entry) => sum + Number(entry.item.price || 0) * (Number(entry.quantity) || 1),
    0
  );
  const subtotal = validatedSummary?.subtotal ?? fallbackSubtotal;
  const couponDiscount = appliedCoupon ? Math.min(subtotal, Math.max(0, appliedCoupon.discountAmount)) : 0;
  const totalPayable = Math.max(0, (validatedSummary?.totalPayable ?? fallbackSubtotal) - couponDiscount);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponMessage({ type: 'error', text: 'Please enter a coupon code.' });
      return;
    }
    setApplyingCoupon(true);
    setCouponMessage(null);
    try {
      const res = await fetch('/api/public/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code, subtotal, primaryPhone: phone.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.valid) {
        setAppliedCoupon(null);
        setCouponMessage({ type: 'error', text: data?.error || 'Coupon is invalid or not applicable.' });
        return;
      }
      setAppliedCoupon({
        code: data.code,
        discountAmount: Number(data.discountAmount || 0),
        description: data.description,
      });
      setCouponInput(data.code);
      setCouponMessage({
        type: 'success',
        text: `Coupon ${data.code} applied — you save ₹${Number(data.discountAmount || 0).toLocaleString('en-IN')}.`,
      });
    } catch {
      setCouponMessage({ type: 'error', text: 'Unable to validate coupon right now.' });
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleContinueToReview = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    if (!customerName.trim() || !phone.trim() || phone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid full name and 10-digit mobile number.');
      return;
    }
    const addrErrors = validatePublicAddress(address);
    const firstAddrErr = Object.values(addrErrors)[0];
    if (firstAddrErr) {
      setError(firstAddrErr);
      return;
    }
    if (pinStatus && !pinStatus.serviceable) {
      setError(pinStatus.message || 'Sorry! We currently do not deliver to this PIN code.');
      return;
    }
    if (cart.length === 0) {
      setError('Your bag is empty.');
      return;
    }
    if (validatedSummary && !validatedSummary.ok) {
      setError(validatedSummary.warnings?.[0] || 'One or more items in your bag are currently unavailable.');
      return;
    }
    try {
      const valRes = await fetch('/api/checkout/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pinCode: address.pinCode,
          couponCode: appliedCoupon?.code || undefined,
          primaryPhone: phone.trim(),
          items: cart.map((entry) => ({ productId: entry.item.id, quantity: entry.quantity })),
        }),
      });
      const valData = await valRes.json().catch(() => ({}));
      if (!valRes.ok || !valData.ok) {
        setError(valData.error || 'Delivery PIN code or cart validation failed.');
        return;
      }
      setCodAvailable(Boolean(valData.codAvailable));
    } catch {}
    setStep('review');
  };

  const handleSaveCheckoutDraft = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/checkout/prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        cache: 'no-store',
        body: JSON.stringify({
          draftId: savedDraft?.draftId,
          customerName: customerName.trim(),
          primaryPhone: phone.trim(),
          email: email.trim(),
          deliveryAddress: formatPublicAddressLine(address),
          notes: notes.trim(),
          items: cart.map((entry) => ({
            productId: entry.item.id,
            quantity: entry.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to save checkout preparation.');
        return;
      }
      const nextDraft = {
        draftId: data.draftId,
        paymentStatus: data.paymentStatus || 'PAYMENT_ON_HOLD',
        totalPayable: Number(data.totalPayable || totalPayable),
        items: Array.isArray(data.items) ? data.items : [],
      };
      setSavedDraft(nextDraft);
      try {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(nextDraft));
      } catch {}
      setStep('confirmation');
    } catch (err: any) {
      setError(err?.message || 'Network error while saving checkout draft.');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'confirmation' && savedDraft) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white border border-[#EFE8D8] p-8 text-center space-y-5">
          <Clock className="w-12 h-12 text-[#111111] mx-auto" />
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#111111] font-semibold">
            Checkout Preparation Saved · Payment On Hold
          </p>
          <h1 className="font-luxury-serif text-3xl text-[#080808]">Checkout Draft Ready</h1>
          <p className="text-sm text-[#4A3E2D]">
            Thank you, <strong>{customerName || 'Guest'}</strong>. Your delivery details and server-validated bag have been saved as a checkout draft. Online payment is currently on hold, so no payment has been charged and no paid order has been created.
          </p>
          <div className="bg-[#FFFDF7] border border-[#EFE8D8] p-4 text-sm space-y-1">
            <div>Draft Reference: <strong className="text-[#111111]">{savedDraft.draftId}</strong></div>
            <div>Status: <strong>Payment On Hold (Checkout Preparation Only)</strong></div>
            <div>Server-Validated Total: <strong>₹{savedDraft.totalPayable.toLocaleString('en-IN')}</strong></div>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep('review')}
              className="px-5 py-2.5 border border-[#EFE8D8] bg-white text-xs font-semibold uppercase tracking-wider text-[#080808] cursor-pointer"
            >
              Review Draft Details
            </button>
            <button
              type="button"
              onClick={onBackToCart}
              className="btn-luxury-primary cursor-pointer"
            >
              Return to Shopping Bag
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (confirmedOrderId) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-white border border-[#EFE8D8] p-6 sm:p-10 space-y-6">
          <div className="text-center space-y-2 border-b border-[#EFE8D8] pb-6">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
              Step 3 of 3 · Order Confirmed
            </p>
            <h1 className="font-luxury-serif text-3xl text-[#080808]">Thank You for Your Order</h1>
            <p className="text-sm text-[#4A3E2D]">
              Order Number: <strong className="text-[#080808] tabular-nums">{confirmedOrderId}</strong>
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-[#FFFDF7] p-4 border border-[#EFE8D8]">
            <div>
              <p className="text-xs font-bold uppercase text-[#4A3E2D]">Customer</p>
              <p className="font-semibold text-[#080808]">{customerName}</p>
              <p className="text-xs text-[#4A3E2D]">{phone} {email ? `· ${email}` : ''}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-[#4A3E2D]">Delivery Address</p>
              <p className="text-xs text-[#080808]">{formatPublicAddressLine(address)}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-[#4A3E2D]">Payment Method</p>
              <p className="font-semibold text-[#080808]">{paymentMethod}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-[#4A3E2D]">Total Amount</p>
              <p className="font-bold text-[#111111]">₹{totalPayable.toLocaleString('en-IN')}</p>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onTrackOrder(confirmedOrderId)}
              className="btn-luxury-primary cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={onBackToCart}
              className="px-5 py-2.5 border border-[#EFE8D8] bg-white text-xs font-semibold uppercase tracking-wider text-[#080808] cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7">
      {/* Three-Step Checkout Progress Bar */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-4">
        {[
          { key: 'details', num: 'Step 1', label: 'Customer & Address' },
          { key: 'review', num: 'Step 2', label: 'Payment Selection' },
          { key: 'confirmation', num: 'Step 3', label: 'Order Confirmation' },
        ].map((st, idx) => {
          const active =
            (step === 'details' && idx === 0) ||
            (step === 'review' && idx === 1) ||
            (step === 'confirmation' && idx === 2);
          const done = (step === 'review' && idx === 0) || (step === 'confirmation' && idx < 2);
          return (
            <div
              key={st.key}
              className={`p-3 border text-center transition-colors ${
                active
                  ? 'border-[#111111] bg-[#111111] text-white'
                  : done
                  ? 'border-[#D6B66B] bg-[#FFFDF7] text-[#111111]'
                  : 'border-[#EFE8D8] bg-white text-[#4A3E2D]'
              }`}
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.18em]">{st.num}</p>
              <p className="text-xs sm:text-sm font-semibold mt-0.5">{st.label}</p>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={step === 'review' ? () => setStep('details') : onBackToCart}
        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#111111] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>{step === 'review' ? 'Edit Delivery Details' : 'Back to Bag'}</span>
      </button>

      <div className="mb-6 p-4 rounded-[12px] bg-[#FFFDF7] border border-[#EFE8D8] flex items-start gap-3">
        <Clock className="w-5 h-5 text-[#D6B66B] shrink-0 mt-0.5" />
        <div className="text-xs text-[#080808] leading-relaxed">
          {paymentConfig.razorpayConfigured ? (
            <>
              <strong className="text-[#080808]">Secure Checkout Active:</strong> Pay via UPI / Card (Razorpay){paymentConfig.codEnabled ? ', Cash on Delivery (where eligible),' : ''} or save a Checkout Preparation Draft without charging any payment.
            </>
          ) : (
            <>
              <strong className="text-[#080808]">Online Payment Gateway Pending Activation:</strong> Card/UPI keys are currently in hold mode on this server. Complete delivery details to save a server-validated Checkout Preparation Draft{paymentConfig.codEnabled ? ' or select Cash on Delivery (COD) for serviceable PINs' : ''}.
            </>
          )}
        </div>
      </div>

      {validatedSummary && validatedSummary.warnings?.length > 0 && (
        <div className="mb-6 p-4 rounded-[12px] bg-white border border-[#111111] text-xs text-[#111111] space-y-1">
          {validatedSummary.warnings.map((w, i) => (
            <p key={i} className="font-semibold">• {w}</p>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          {step === 'details' ? (
            <form onSubmit={handleContinueToReview} className="panel-luxury rounded-[14px] border border-[#EFE8D8] p-5 sm:p-6 space-y-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D6B66B]">Step 1 of 2 · Checkout Preparation</p>
                <h1 className="font-luxury-serif text-[26px] sm:text-[32px] text-[#080808] mt-1">Delivery Details</h1>
              </div>

              {error && (
                <div className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#111111] text-red-800 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Full Name *</label>
                  <input
                    required
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Receiver full name"
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm focus:outline-none focus:border-[#D6B66B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Mobile Number *</label>
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm focus:outline-none focus:border-[#D6B66B]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="For draft & order updates"
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm focus:outline-none focus:border-[#D6B66B]"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#EFE8D8]">
                <h2 className="font-luxury-serif text-xl text-[#080808] mb-3">Shipping Address</h2>
                {savedAddresses.length > 0 && (
                  <div className="mb-4 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#4A3E2D]">
                      Select Saved Address
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {savedAddresses.map((sa) => {
                        const isSelected = selectedAddressId === String(sa.id);
                        return (
                          <button
                            key={String(sa.id)}
                            type="button"
                            onClick={() => applySavedAddress(sa)}
                            className={`text-left p-3.5 border rounded-[10px] transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[#111111] bg-[#FFFDF7]'
                                : 'border-[#EFE8D8] bg-[#FFFDF7]/60 hover:border-[#D6B66B]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="inline-flex items-center gap-1 text-xs font-bold uppercase text-[#111111]">
                                <MapPin className="w-3.5 h-3.5" />
                                {sa.label || 'SAVED'}
                              </span>
                              {sa.isDefault && (
                                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 bg-[#111111] text-white">
                                  Default
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-bold text-[#080808]">{sa.recipient || customerName}</p>
                            <p className="text-xs text-[#4A3E2D] line-clamp-2 mt-0.5">
                              {sa.addressLine1}, {sa.city}, {sa.state} - {sa.pinCode}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {pinStatus && (
                  <div
                    className={`mb-3 p-3 text-xs font-semibold border ${
                      pinStatus.serviceable
                        ? 'bg-[#F5EBD0] border-[#D6B66B] text-[#111111]'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {pinStatus.message}
                  </div>
                )}
                <PublicAddressForm
                  value={address}
                  loggedInCustomer={loggedInCustomer}
                  onChange={setAddress}
                  onBack={onBackToCart}
                  onNext={() => handleContinueToReview()}
                  nextLabel="Continue to Order Review"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Order / Delivery Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferred delivery window or gift note"
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm focus:outline-none focus:border-[#D6B66B]"
                />
              </div>
            </form>
          ) : (
            <div className="panel-luxury rounded-[14px] border border-[#EFE8D8] p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D6B66B]">Step 2 of 2 · Server-Validated Review</p>
                <h1 className="font-luxury-serif text-3xl text-[#080808] mt-1">Review &amp; Save Checkout Draft</h1>
              </div>

              {error && (
                <div className="p-3 bg-[#FFFDF7] border border-[#111111] text-red-800 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="p-4 bg-[#FFFDF7] border border-[#EFE8D8] text-xs space-y-1.5">
                <p><strong>Customer:</strong> {customerName} ({phone})</p>
                {email && <p><strong>Email:</strong> {email}</p>}
                <p><strong>Delivery Address:</strong> {formatPublicAddressLine(address)}</p>
                {notes && <p><strong>Notes:</strong> {notes}</p>}
              </div>

              <div className="p-4 bg-[#FFFDF7] border border-[#EFE8D8] text-xs text-[#080808] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#111111] shrink-0" />
                <span>
                  Prices and stock availability have been validated against the Giriraj City Garments Commerce catalogue.{' '}
                  {paymentConfig.razorpayConfigured
                    ? 'Choose Razorpay (UPI/Card), COD (if eligible), or save a Checkout Preparation Draft.'
                    : 'Online gateway is pending key activation — save a Checkout Preparation Draft (no charge) or place a COD order where enabled.'}
                </span>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase text-[#4A3E2D]">Select Payment Method</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  {([
                    {
                      id: 'UPI',
                      label: paymentConfig.razorpayConfigured ? 'UPI (Razorpay)' : 'UPI (Gateway Pending)',
                      available: !paymentConfig.loaded || paymentConfig.razorpayConfigured,
                    },
                    {
                      id: 'CARD',
                      label: paymentConfig.razorpayConfigured ? 'Credit / Debit Card (Razorpay)' : 'Card (Gateway Pending)',
                      available: !paymentConfig.loaded || paymentConfig.razorpayConfigured,
                    },
                    {
                      id: 'COD',
                      label: codAvailable ? 'Cash on Delivery (COD)' : 'COD (Unavailable for order/PIN)',
                      available: codAvailable,
                    },
                  ] as const).map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      disabled={!pm.available}
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`p-3 border text-left font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
                        paymentMethod === pm.id
                          ? 'border-[#111111] bg-[#FFFDF7] text-[#111111]'
                          : 'border-[#EFE8D8] bg-white text-[#080808]'
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
              </div>

              {confirmedOrderId && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
                  Order Confirmed: <strong>{confirmedOrderId}</strong>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                {(paymentMethod === 'UPI' || paymentMethod === 'CARD') && (
                  <button
                    type="button"
                    disabled={submitting || cart.length === 0}
                    onClick={async () => {
                      setSubmitting(true);
                      setError(null);
                      try {
                        const serializedItems = cart.map((e) => {
                          const skuMatch = String(e.notes || '').match(/SKU:\s*([^·\n]+)/i);
                          const sizeMatch = String(e.notes || '').match(/Size:\s*([^·\n]+)/i);
                          const colorMatch = String(e.notes || '').match(/Colou?r:\s*([^·\n]+)/i);
                          return {
                            productId: e.item.id,
                            variantSku: skuMatch ? skuMatch[1].trim() : undefined,
                            size: sizeMatch ? sizeMatch[1].trim() : undefined,
                            color: colorMatch ? colorMatch[1].trim() : undefined,
                            quantity: e.quantity,
                          };
                        });
                        const sp = new URLSearchParams(window.location.search);
                        const attribution = {
                          source: sp.get('utm_source') || 'DIRECT',
                          medium: sp.get('utm_medium') || '',
                          campaign: sp.get('utm_campaign') || '',
                          landingPage: window.location.pathname,
                        };
                        const r = await fetch('/api/payment/create', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          credentials: 'include',
                          body: JSON.stringify({
                            pinCode: address.pinCode,
                            items: serializedItems,
                          }),
                        });
                        const d = await r.json().catch(() => ({}));
                        if (!r.ok || !d.ok) {
                          setError(
                            d.code === 'RAZORPAY_NOT_CONFIGURED'
                              ? 'Razorpay gateway keys are not yet configured on the server. You can save a Checkout Preparation Draft below or use COD if enabled.'
                              : d.error || 'Unable to initialize Razorpay payment.'
                          );
                          return;
                        }
                        await loadRazorpayScript();
                        const RazorpayCtor = (window as any).Razorpay;
                        if (!RazorpayCtor) {
                          setError('Razorpay checkout script is not loaded in this browser.');
                          return;
                        }
                        const rzp = new RazorpayCtor({
                          key: d.keyId,
                          amount: d.amount ?? d.amountPaise,
                          currency: d.currency || 'INR',
                          order_id: d.razorpayOrderId,
                          name: 'Giriraj City Garments',
                          prefill: { name: customerName.trim(), email: email.trim(), contact: phone.trim() },
                          handler: async (resp: any) => {
                            const vr = await fetch('/api/payment/verify', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              credentials: 'include',
                              body: JSON.stringify({
                                razorpay_order_id: resp.razorpay_order_id,
                                razorpay_payment_id: resp.razorpay_payment_id,
                                razorpay_signature: resp.razorpay_signature,
                                customerName: customerName.trim(),
                                primaryPhone: phone.trim(),
                                email: email.trim(),
                                pinCode: address.pinCode,
                                deliveryAddress: formatPublicAddressLine(address),
                                items: serializedItems,
                                attribution,
                              }),
                            });
                            const vd = await vr.json().catch(() => ({}));
                            if (vr.ok && vd.ok) {
                              setConfirmedOrderId(vd.orderId);
                              onClearCart();
                            } else {
                              setError(vd.error || 'Payment verification failed.');
                            }
                          },
                        });
                        rzp.open();
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="flex-1 btn-luxury-primary py-3.5 cursor-pointer disabled:opacity-50"
                  >
                    Pay Now via {paymentMethod === 'UPI' ? 'UPI (Razorpay)' : 'Card (Razorpay)'}
                  </button>
                )}
                {paymentMethod === 'COD' && codAvailable && (
                  <button
                    type="button"
                    disabled={submitting || cart.length === 0}
                    onClick={async () => {
                      setSubmitting(true);
                      setError(null);
                      try {
                        const serializedItems = cart.map((e) => {
                          const skuMatch = String(e.notes || '').match(/SKU:\s*([^·\n]+)/i);
                          const sizeMatch = String(e.notes || '').match(/Size:\s*([^·\n]+)/i);
                          const colorMatch = String(e.notes || '').match(/Colou?r:\s*([^·\n]+)/i);
                          return {
                            productId: e.item.id,
                            variantSku: skuMatch ? skuMatch[1].trim() : undefined,
                            size: sizeMatch ? sizeMatch[1].trim() : undefined,
                            color: colorMatch ? colorMatch[1].trim() : undefined,
                            quantity: e.quantity,
                          };
                        });
                        const sp = new URLSearchParams(window.location.search);
                        const attribution = {
                          source: sp.get('utm_source') || 'DIRECT',
                          medium: sp.get('utm_medium') || '',
                          campaign: sp.get('utm_campaign') || '',
                          landingPage: window.location.pathname,
                        };
                        const r = await fetch('/api/checkout/create-order', {
                          method: 'POST',
                          credentials: 'include',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            paymentMethod: 'COD',
                            customerName: customerName.trim(),
                            primaryPhone: phone.trim(),
                            email: email.trim(),
                            pinCode: address.pinCode,
                            deliveryAddress: formatPublicAddressLine(address),
                            couponCode: appliedCoupon?.code || undefined,
                            items: serializedItems,
                            attribution,
                          }),
                        });
                        const d = await r.json();
                        if (!r.ok || !d.ok) setError(d.error || 'COD order failed.');
                        else {
                          onClearCart();
                          setConfirmedOrderId(d.orderId);
                        }
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="flex-1 btn-luxury-primary py-3.5 cursor-pointer"
                  >
                    Place COD Order
                  </button>
                )}
                <button
                  type="button"
                  disabled={submitting || cart.length === 0}
                  onClick={handleSaveCheckoutDraft}
                  className="flex-1 btn-luxury-primary py-3.5 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                  <span>{submitting ? 'Saving Checkout Draft...' : 'Save Checkout Preparation Draft'}</span>
                </button>
                <button
                  type="button"
                  onClick={onBackToCart}
                  className="px-5 py-3.5 rounded-[8px] border border-[#EFE8D8] bg-white hover:border-[#111111] text-xs font-semibold uppercase tracking-wider text-[#080808] cursor-pointer transition-colors"
                >
                  Return to Bag
                </button>
              </div>
            </div>
          )}
        </div>

        <aside className="lg:col-span-5">
          <div className="bg-white border border-[#EFE8D8] p-6 space-y-4 sticky top-24">
            <h2 className="font-luxury-serif text-xl text-[#080808] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#111111]" />
              <span>Order Summary ({cart.length})</span>
            </h2>
            <div className="divide-y divide-[#EFE8D8] max-h-80 overflow-y-auto">
              {cart.map((entry, idx) => {
                const serverItem = validatedSummary?.items?.find((v) => v.productId === entry.item.id);
                const unitPrice = serverItem ? Number(serverItem.unitPrice) : Number(entry.item.price || 0);
                return (
                  <div key={`${entry.item.id}-${idx}`} className="py-3 flex justify-between gap-3 text-sm">
                    <div>
                      <p className="font-medium text-[#080808]">{entry.item.name}</p>
                      <p className="text-xs text-[#4A3E2D]">Qty: {entry.quantity}</p>
                      {entry.notes && <p className="text-[11px] text-[#4A3E2D]">{entry.notes}</p>}
                    </div>
                    <div className="font-semibold text-[#080808] shrink-0">
                      ₹{(unitPrice * entry.quantity).toLocaleString('en-IN')}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="pt-3 border-t border-[#EFE8D8] space-y-2.5 text-sm">
              {/* Coupon Code Box */}
              <div className="space-y-1.5 pb-2 border-b border-[#EFE8D8]">
                <label htmlFor="gcg-checkout-coupon" className="block text-[11px] font-bold uppercase tracking-wider text-[#4A3E2D]">
                  Promo / Coupon Code
                </label>
                <div className="flex gap-2">
                  <input
                    id="gcg-checkout-coupon"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="flex-1 px-3 py-2 rounded-[8px] border border-[#EFE8D8] text-xs uppercase tracking-wider focus:outline-none focus:border-[#111111]"
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput('');
                        setCouponMessage(null);
                      }}
                      className="px-3.5 py-2 rounded-[8px] border border-[#111111] text-xs font-semibold text-[#111111] hover:bg-[#FAF6EC] cursor-pointer"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={applyingCoupon}
                      onClick={handleApplyCoupon}
                      className="px-4 py-2 rounded-[8px] bg-[#111111] text-white text-xs font-semibold hover:bg-[#2B2B2B] cursor-pointer disabled:opacity-50"
                    >
                      {applyingCoupon ? 'Checking...' : 'Apply'}
                    </button>
                  )}
                </div>
                {couponMessage && (
                  <p
                    role="status"
                    aria-live="polite"
                    className={`text-xs font-medium ${couponMessage.type === 'success' ? 'text-emerald-700' : 'text-red-700'}`}
                  >
                    {couponMessage.text}
                  </p>
                )}
              </div>

              <div className="flex justify-between text-[#4A3E2D]">
                <span>Server-Validated Subtotal</span>
                <span>{validating ? 'Checking...' : `₹${subtotal.toLocaleString('en-IN')}`}</span>
              </div>
              {couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <span>− ₹{couponDiscount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-[#4A3E2D]">
                <span>Taxes (GST)</span>
                <span>Inclusive of all taxes</span>
              </div>
              <div className="flex justify-between text-[#4A3E2D]">
                <span>Shipping</span>
                <span>Calculated at dispatch</span>
              </div>
              <div className="flex justify-between font-bold text-base text-[#080808] pt-2 border-t border-[#EFE8D8]">
                <span>Estimated Payable</span>
                <span>₹{totalPayable.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
