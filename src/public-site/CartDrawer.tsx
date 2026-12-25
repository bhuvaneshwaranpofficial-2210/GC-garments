import React, { useEffect, useRef } from 'react';
import { X, ShoppingBag, Trash2, ArrowRight } from 'lucide-react';
import { CartEntry } from './InfoPages';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartEntry[];
  onRemove: (idx: number) => void;
  onUpdateQuantity: (idx: number, quantity: number) => void;
  onContinueShopping: () => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  onRemove,
  onUpdateQuantity,
  onContinueShopping,
  onProceedToCheckout,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const subtotal = cart.reduce(
    (sum, entry) => sum + Number(entry.item.price || 0) * (Number(entry.quantity) || 1),
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end transition-opacity duration-300 opacity-100 pointer-events-auto"
    >
      <div className="absolute inset-0 bg-[#111111]/45 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
        className={`relative w-full max-w-md bg-[#FFFDF7] h-full flex flex-col border-l border-[#EFE8D8] shadow-2xl transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="px-4 py-3 bg-white/95 backdrop-blur-md border-b border-[#EFE8D8] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#111111]" />
            <h2 className="font-luxury-serif text-xl text-[#111111]">
              Shopping Bag ({cart.reduce((s, e) => s + (e.quantity || 1), 0)})
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="w-9 h-9 rounded-md flex items-center justify-center text-[#4A3E2D] hover:text-[#111111] hover:bg-[#F5EBD0] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="panel-luxury text-center py-14 px-6 space-y-4">
              <div className="w-12 h-12 rounded-[10px] bg-[#F5EBD0] mx-auto flex items-center justify-center">
                <ShoppingBag className="w-5 h-5 text-[#111111]" />
              </div>
              <p className="font-luxury-serif text-xl text-[#111111]">Your bag is empty</p>
              <p className="text-sm text-[#4A3E2D]">Explore our curated sarees, kurthis, and bespoke tailoring pieces.</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onContinueShopping();
                }}
                className="btn-luxury-primary cursor-pointer"
              >
                Explore Collections
              </button>
            </div>
          ) : (
            cart.map((entry, idx) => {
              const unitPrice = Number(entry.item.price || 0);
              const lineTotal = unitPrice * (Number(entry.quantity) || 1);
              return (
                <div
                  key={idx}
                  className="card-luxury p-3 flex gap-3 items-start"
                >
                  {entry.item.imageUrl ? (
                    <img
                      src={entry.item.imageUrl}
                      alt={entry.item.name}
                      className="w-16 h-20 object-cover rounded-[6px] border border-[#EFE8D8] flex-shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-20 rounded-[6px] bg-[#F5EBD0] border border-[#EFE8D8] flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-luxury-serif text-base text-[#111111] truncate">
                        {entry.item.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => onRemove(idx)}
                        aria-label={`Remove ${entry.item.name}`}
                        className="p-1 rounded-[6px] text-[#4A3E2D] hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#4A3E2D] mt-0.5 luxury-price">
                      ₹{unitPrice.toLocaleString('en-IN')} each
                    </p>
                    {entry.notes && (
                      <p className="text-[11px] text-[#4A3E2D] mt-0.5 truncate">{entry.notes}</p>
                    )}
                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center rounded-[6px] border border-[#D6B66B] overflow-hidden bg-[#FFFDF7]">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => onUpdateQuantity(idx, Math.max(1, entry.quantity - 1))}
                          className="w-7 h-7 text-xs font-semibold hover:bg-[#F5EBD0] cursor-pointer"
                        >
                          -
                        </button>
                        <span className="px-2.5 text-xs font-semibold luxury-price">{entry.quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => onUpdateQuantity(idx, entry.quantity + 1)}
                          className="w-7 h-7 text-xs font-semibold hover:bg-[#F5EBD0] cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-[#111111] luxury-price">
                        ₹{lineTotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-5 bg-white border-t border-[#EFE8D8] space-y-3">
            <div className="flex items-center justify-between text-base font-semibold text-[#111111]">
              <span>Subtotal</span>
              <span className="luxury-price text-lg">₹{subtotal.toLocaleString('en-IN')}</span>
            </div>
            <p className="text-xs text-[#4A3E2D]">Shipping &amp; PIN serviceability calculated at checkout.</p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onProceedToCheckout();
              }}
              className="w-full btn-luxury-primary"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onContinueShopping();
              }}
              className="w-full btn-luxury-secondary"
            >
              Continue Shopping
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
