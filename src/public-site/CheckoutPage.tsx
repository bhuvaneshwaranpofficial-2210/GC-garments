import React, { useState, useRef } from 'react';
import { CustomerRecord } from '../types/order';
import { CartEntry } from './InfoPages';
import {
  PublicDeliveryAddress,
  createEmptyPublicAddress,
  validatePublicAddress,
  formatPublicAddressLine,
} from './PublicAddressForm';
import { CheckCircle2, ArrowLeft, ShoppingBag, Lock, AlertCircle, Loader2 } from 'lucide-react';

interface CheckoutPageProps {
  cart: CartEntry[];
  loggedInCustomer: CustomerRecord | null;
  onClearCart: () => void;
  onBackToCart: () => void;
  onTrackOrder: (orderId: string) => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  cart,
  loggedInCustomer,
  onClearCart,
  onBackToCart,
  onTrackOrder,
}) => {
  const [customerName, setCustomerName] = useState(loggedInCustomer?.customerName || '');
  const [phone, setPhone] = useState(loggedInCustomer?.primaryPhone || '');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState<PublicDeliveryAddress>(() => ({
    ...createEmptyPublicAddress(loggedInCustomer),
    streetArea: loggedInCustomer?.fullAddress || '',
  }));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderId: string;
    billNumber: string;
    totalAmount: number;
  } | null>(null);
  const checkoutKeyRef = useRef<string>('');

  const subtotal = cart.reduce(
    (sum, entry) => sum + Number(entry.item.price || 0) * (Number(entry.quantity) || 1),
    0
  );
  const deliveryCharge = 0;
  const totalAmount = subtotal + deliveryCharge;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!customerName.trim() || !phone.trim() || phone.trim().length < 10) {
      setError('Please enter a valid full name and 10-digit mobile number.');
      return;
    }

    const addrErrors = validatePublicAddress(address);
    const firstAddrErr = Object.values(addrErrors)[0];
    if (firstAddrErr) {
      setError(firstAddrErr);
      return;
    }

    if (cart.length === 0) {
      setError('Your bag is empty.');
      return;
    }

    setSubmitting(true);
    try {
      if (!checkoutKeyRef.current) {
        checkoutKeyRef.current = `chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      }
      const res = await fetch('/api/public/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': checkoutKeyRef.current,
        },
        credentials: 'include',
        cache: 'no-store',
        body: JSON.stringify({
          customerId: loggedInCustomer?.customerId,
          customerName: customerName.trim(),
          primaryPhone: phone.trim(),
          email: email.trim(),
          deliveryAddress: formatPublicAddressLine(address),
          idempotencyKey: checkoutKeyRef.current,
          items: cart.map((entry) => ({
            productId: entry.item.id,
            name: entry.item.name,
            quantity: entry.quantity,
            notes: entry.notes || '',
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to place order. Please try again.');
        return;
      }

      checkoutKeyRef.current = '';
      onClearCart();
      setConfirmedOrder({
        orderId: data.orderId,
        billNumber: data.billNumber,
        totalAmount: data.totalAmount,
      });
    } catch (err: any) {
      setError(err?.message || 'Network error while placing order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white border border-[#E3DBD0] p-8 text-center space-y-5">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <h1 className="font-luxury-serif text-3xl text-[#292625]">Order Confirmed</h1>
          <p className="text-sm text-[#625C57]">
            Thank you, <strong>{customerName}</strong>. Your ready-to-wear order has been placed and reserved.
          </p>
          <div className="bg-[#F8F5EF] border border-[#E3DBD0] p-4 text-sm space-y-1">
            <div>Order ID: <strong className="text-[#571B2A]">{confirmedOrder.orderId}</strong></div>
            <div>Bill Number: <strong>{confirmedOrder.billNumber}</strong></div>
            <div>Total Payable: <strong>₹{confirmedOrder.totalAmount.toLocaleString('en-IN')}</strong></div>
          </div>
          <button
            type="button"
            onClick={() => onTrackOrder(confirmedOrder.orderId)}
            className="btn-luxury-primary cursor-pointer"
          >
            Track Order
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={onBackToCart}
        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#571B2A] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Bag</span>
      </button>

      <h1 className="font-luxury-serif text-3xl text-[#292625] mb-8">Checkout</h1>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E3DBD0] p-6 space-y-4">
            <h2 className="font-luxury-serif text-xl text-[#292625]">1. Customer Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2.5 border border-[#E3DBD0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2.5 border border-[#E3DBD0] text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Email (Optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 border border-[#E3DBD0] text-sm"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E3DBD0] p-6 space-y-4">
            <h2 className="font-luxury-serif text-xl text-[#292625]">2. Delivery Address</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Street / Area *</label>
                <input
                  type="text"
                  required
                  value={address.streetArea}
                  onChange={(e) => setAddress((p) => ({ ...p, streetArea: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-[#E3DBD0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={address.city}
                  onChange={(e) => setAddress((p) => ({ ...p, city: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-[#E3DBD0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">State *</label>
                <input
                  type="text"
                  required
                  value={address.state}
                  onChange={(e) => setAddress((p) => ({ ...p, state: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-[#E3DBD0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">PIN Code *</label>
                <input
                  type="text"
                  required
                  value={address.pinCode}
                  onChange={(e) => setAddress((p) => ({ ...p, pinCode: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-[#E3DBD0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Landmark (Optional)</label>
                <input
                  type="text"
                  value={address.landmark}
                  onChange={(e) => setAddress((p) => ({ ...p, landmark: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-[#E3DBD0] text-sm"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white border border-[#E3DBD0] p-6 space-y-4 sticky top-24">
            <h2 className="font-luxury-serif text-xl text-[#292625] flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#571B2A]" />
              <span>Order Summary</span>
            </h2>

            <div className="divide-y divide-[#E3DBD0]">
              {cart.map((entry, idx) => (
                <div key={idx} className="py-3 flex justify-between gap-3 text-sm">
                  <div>
                    <p className="font-bold text-[#292625]">{entry.item.name}</p>
                    <p className="text-xs text-[#625C57]">Qty: {entry.quantity}</p>
                  </div>
                  <p className="font-bold text-[#292625]">
                    ₹{(Number(entry.item.price || 0) * entry.quantity).toLocaleString('en-IN')}
                  </p>
                </div>
              ))}
            </div>

            <div className="border-t border-[#E3DBD0] pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-[#625C57]">
                <span>Subtotal</span>
                <span>₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[#625C57]">
                <span>Delivery</span>
                <span>Free</span>
              </div>
              <div className="flex justify-between font-black text-base text-[#292625] pt-2 border-t border-[#E3DBD0]">
                <span>Total Payable</span>
                <span className="text-[#571B2A]">₹{totalAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
              <button
                type="submit"
                disabled={submitting || cart.length === 0}
                className="w-full btn-luxury-primary flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                <span>{submitting ? 'Placing Order...' : 'Place Order'}</span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
