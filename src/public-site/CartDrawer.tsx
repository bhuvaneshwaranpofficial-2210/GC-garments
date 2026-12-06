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
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px]" onClick={onClose} />
      <div
        className={`relative w-full max-w-md bg-[#F7F5EF] h-full flex flex-col border-l border-[#E8E4DC] shadow-2xl transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="px-5 py-4 bg-white border-b border-[#E8E4DC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#171717]" />
            <h2 className="font-luxury-serif text-xl text-[#242424]">
              Shopping Bag ({cart.reduce((s, e) => s + (e.quantity || 1), 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="p-1.5 text-[#777777] hover:text-[#242424] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="text-center py-16 space-y-4">
              <ShoppingBag className="w-10 h-10 text-[#777777] mx-auto" />
              <p className="text-sm text-[#777777]">Your shopping bag is empty.</p>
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
                  className="bg-white border border-[#E8E4DC] p-3.5 flex gap-3.5 items-start"
                >
                  {entry.item.imageUrl ? (
                    <img
                      src={entry.item.imageUrl}
                      alt={entry.item.name}
                      className="w-16 h-20 object-cover border border-[#E8E4DC] flex-shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-20 bg-[#E8E4DC]/40 border border-[#E8E4DC] flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-luxury-serif text-sm text-[#242424] truncate">
                        {entry.item.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => onRemove(idx)}
                        aria-label="Remove item"
                        className="text-red-600 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#777777] mt-0.5">
                      ₹{unitPrice.toLocaleString('en-IN')} each
                    </p>
                    {entry.notes && (
                      <p className="text-[11px] text-[#171717] mt-0.5 truncate">{entry.notes}</p>
                    )}
                    <div className="flex items-center justify-between mt-3">
                      <div className="flex items-center border border-[#E8E4DC]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(idx, Math.max(1, entry.quantity - 1))}
                          className="px-2.5 py-1 text-xs font-bold hover:bg-[#F7F5EF] cursor-pointer"
                        >
                          -
                        </button>
                        <span className="px-2.5 py-1 text-xs font-bold">{entry.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(idx, entry.quantity + 1)}
                          className="px-2.5 py-1 text-xs font-bold hover:bg-[#F7F5EF] cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-sm font-bold text-[#242424]">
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
          <div className="p-5 bg-white border-t border-[#E8E4DC] space-y-3">
            <div className="flex items-center justify-between text-base font-bold text-[#242424]">
              <span>Subtotal</span>
              <span className="text-[#171717]">₹{subtotal.toLocaleString('en-IN')}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onProceedToCheckout();
              }}
              className="w-full btn-luxury-primary flex items-center justify-center gap-2 cursor-pointer"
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
              className="w-full btn-luxury-secondary cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
