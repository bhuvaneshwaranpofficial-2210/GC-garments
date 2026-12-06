import React from 'react';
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
  const subtotal = cart.reduce(
    (sum, entry) => sum + Number(entry.item.price || 0) * (Number(entry.quantity) || 1),
    0
  );

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-300 ${
        isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!isOpen}
    >
      <div className="absolute inset-0 bg-[#0D0D0D]/45 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
        className={`relative w-full max-w-md bg-[#F7F5EF] h-full flex flex-col border-l border-[#E5E0D5] shadow-2xl transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="px-5 py-4 bg-white/95 backdrop-blur-md border-b border-[#E5E0D5] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#171717]" />
            <h2 className="font-luxury-serif text-2xl text-[#171717]">
              Shopping Bag ({cart.reduce((s, e) => s + (e.quantity || 1), 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="w-9 h-9 rounded-[6px] flex items-center justify-center text-[#6E6A63] hover:text-[#171717] hover:bg-[#EEEAE1] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
          {cart.length === 0 ? (
            <div className="panel-luxury text-center py-14 px-6 space-y-4">
              <div className="w-12 h-12 rounded-[10px] bg-[#EEEAE1] mx-auto flex items-center justify-center">
                <ShoppingBag className="w-5 h-5 text-[#171717]" />
              </div>
              <p className="font-luxury-serif text-xl text-[#171717]">Your bag is empty</p>
              <p className="text-sm text-[#6E6A63]">Explore our curated sarees, kurthis, and bespoke tailoring pieces.</p>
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
                  className="card-luxury p-3.5 flex gap-3.5 items-start"
                >
                  {entry.item.imageUrl ? (
                    <img
                      src={entry.item.imageUrl}
                      alt={entry.item.name}
                      className="w-16 h-20 object-cover rounded-[6px] border border-[#E5E0D5] flex-shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-20 rounded-[6px] bg-[#EEEAE1] border border-[#E5E0D5] flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-luxury-serif text-base text-[#171717] truncate">
                        {entry.item.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => onRemove(idx)}
                        aria-label={`Remove ${entry.item.name}`}
                        className="p-1 rounded-[6px] text-[#6E6A63] hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#6E6A63] mt-0.5 luxury-price">
                      ₹{unitPrice.toLocaleString('en-IN')} each
                    </p>
                    {entry.notes && (
                      <p className="text-[11px] text-[#6E6A63] mt-0.5 truncate">{entry.notes}</p>
                    )}
                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center rounded-[6px] border border-[#D4CEC0] overflow-hidden bg-[#F7F5EF]">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => onUpdateQuantity(idx, Math.max(1, entry.quantity - 1))}
                          className="w-7 h-7 text-xs font-semibold hover:bg-[#EEEAE1] cursor-pointer"
                        >
                          -
                        </button>
                        <span className="px-2.5 text-xs font-semibold luxury-price">{entry.quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => onUpdateQuantity(idx, entry.quantity + 1)}
                          className="w-7 h-7 text-xs font-semibold hover:bg-[#EEEAE1] cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-[#171717] luxury-price">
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
          <div className="p-5 bg-white border-t border-[#E5E0D5] space-y-3">
            <div className="flex items-center justify-between text-base font-semibold text-[#171717]">
              <span>Subtotal</span>
              <span className="luxury-price text-lg">₹{subtotal.toLocaleString('en-IN')}</span>
            </div>
            <p className="text-xs text-[#6E6A63]">Shipping &amp; PIN serviceability calculated at checkout.</p>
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
