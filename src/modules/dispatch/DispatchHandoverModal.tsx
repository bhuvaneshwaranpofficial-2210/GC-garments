import React, { useState } from 'react';
import { Order, DispatchRecord } from '../../types/order';
import { getOrderQcSummary } from '../../utils/pipelineStage';
import { OrderSummaryStrip } from '../../components/OrderSummaryStrip';
import { 
  Package, 
  CheckCircle2, 
  IndianRupee, 
  Phone, 
  User, 
  X, 
  AlertTriangle, 
  CreditCard, 
  FileCheck 
} from 'lucide-react';

interface DispatchHandoverModalProps {
  order: Order;
  isOpen: boolean;
  onClose: () => void;
  onConfirmHandover: (orderId: string, record: DispatchRecord) => Promise<void>;
}

export const DispatchHandoverModal: React.FC<DispatchHandoverModalProps> = ({
  order,
  isOpen,
  onClose,
  onConfirmHandover,
}) => {
  const customer = order.customer;
  const billing = order.billing;

  const [handedOverTo, setHandedOverTo] = useState(customer.customerName);
  const [recipientPhone, setRecipientPhone] = useState(customer.primaryPhone);
  const [balanceCollected, setBalanceCollected] = useState(billing.balanceAmount || 0);
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Card'>('UPI');
  const [signatureAcknowledged, setSignatureAcknowledged] = useState(false);
  const [dispatchNotes, setDispatchNotes] = useState('All garments checked, tried, and handed over in boutique packaging.');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const qcSummary = getOrderQcSummary(order);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!qcSummary.passed) {
      alert('QC Gate Blocked: All garment pieces must pass Quality Control before Dispatch handover.');
      return;
    }
    if (!handedOverTo.trim()) {
      alert('Please enter recipient name.');
      return;
    }
    const maxCollectible = Math.max(0, Number(billing.balanceAmount || 0));
    const collected = Math.max(0, Number(balanceCollected) || 0);
    if (collected > maxCollectible) {
      alert(`Collected balance (₹${collected}) cannot exceed remaining balance (₹${maxCollectible}).`);
      return;
    }
    if (maxCollectible > 0 && collected < maxCollectible && !dispatchNotes.toLowerCase().includes('credit')) {
      alert('Payment Due at Dispatch: Please collect the full outstanding balance or record an authorized credit exception in the 15-Stage Billing & Add-ons panel before dispatch.');
      return;
    }
    setIsSubmitting(true);
    const record: DispatchRecord = {
      dispatchedAt: new Date().toISOString(),
      deliveredAt: new Date().toISOString(),
      handedOverTo: handedOverTo.trim(),
      recipientPhone: recipientPhone.trim(),
      collectedBalance: collected,
      paymentMethod,
      customerSignature: signatureAcknowledged ? 'Customer Verified & Handover Confirmed' : 'Staff Handover',
      dispatchNotes: dispatchNotes.trim(),
      isDelivered: true,
    };
    await onConfirmHandover(order.id, record);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-[8px] max-w-lg w-full border border-[#D7D1C9] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col">
        
        {/* Header */}
        <div className="bg-[#3B2B25] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Package className="w-6 h-6 text-purple-400" />
            <div className="flex flex-col">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Counter Handover Settlement
              </span>
              <h3 className="text-[18px] font-black">
                Deliver Order #{order.id}
              </h3>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 flex flex-col gap-4 text-[#2B211E] text-[13px] overflow-y-auto max-h-[75vh]">
          <OrderSummaryStrip order={order} compact />
          {!qcSummary.passed && (
            <div className="p-3.5 rounded-[8px] border border-red-300 bg-red-50 text-red-900 flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-xs uppercase tracking-wider">QC Gate Blocked</div>
                <p className="text-xs mt-0.5">
                  Handover is blocked until all garment pieces pass Quality Control ({qcSummary.passedCount}/{qcSummary.totalSpecs} passed, {qcSummary.pendingCount} pending, {qcSummary.reworkCount} rework).
                </p>
              </div>
            </div>
          )}
          
          {/* Balance Alert Box */}
          <div className={`p-3.5 rounded-[8px] border flex items-center justify-between ${
            billing.balanceAmount === 0
              ? 'bg-[#F0EFEB] border-emerald-300 text-emerald-950'
              : 'bg-red-50 border-red-300 text-red-950'
          }`}>
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider block">
                {billing.balanceAmount === 0 ? '✓ No Pending Balance' : '⚠ Outstanding Balance to Collect'}
              </span>
              <span className="text-[12px]">
                Total: ₹{billing.grandTotal.toLocaleString('en-IN')} • Advance: ₹{(billing.advanceAmount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <span className="text-[22px] font-black">
              ₹{billing.balanceAmount.toLocaleString('en-IN')}
            </span>
          </div>

          {/* Balance Collection Input */}
          {billing.balanceAmount > 0 && (
            <div className="flex flex-col gap-3 bg-[#F0EFEB] p-4 rounded-[8px] border border-[#D7D1C9]">
              <div className="flex flex-col gap-1.5 w-full">
                <label className="font-bold text-[#2B211E] text-[13px] flex items-center justify-between">
                  <span>Collecting Balance Amount (₹) *</span>
                  <span className="text-[#3B2B25] font-extrabold text-[15px]">₹{balanceCollected}</span>
                </label>
                <input
                  type="number"
                  min="0"
                  max={billing.balanceAmount}
                  value={balanceCollected}
                  onChange={(e) => setBalanceCollected(Number(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#D7D1C9] rounded-[6px] font-bold text-[16px] text-[#2B211E] focus:outline-none focus:ring-2 focus:ring-[#3B2B25]"
                />
              </div>

              <div className="flex flex-col gap-1.5 w-full">
                <label className="font-bold text-[#2B211E] text-[13px]">Payment Method *</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#D7D1C9] rounded-[6px] font-bold text-[14px] text-[#2B211E] focus:outline-none focus:ring-2 focus:ring-[#3B2B25]"
                >
                  <option value="UPI">UPI / GPay / PhonePe</option>
                  <option value="Cash">Cash at Counter</option>
                  <option value="Card">Credit / Debit Card</option>
                </select>
              </div>
            </div>
          )}

          {/* Recipient Details - Single Column Vertical */}
          <div className="flex flex-col gap-1.5 w-full">
            <label className="font-bold text-[#2B211E] text-[13px]">Handed Over To *</label>
            <input
              type="text"
              value={handedOverTo}
              onChange={(e) => setHandedOverTo(e.target.value)}
              placeholder="Customer or representative name"
              className="w-full px-3.5 py-2.5 bg-white border border-[#D7D1C9] rounded-[6px] text-[14px] font-bold focus:outline-none focus:ring-2 focus:ring-[#3B2B25]"
            />
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="font-bold text-[#2B211E] text-[13px]">Recipient Phone Number</label>
            <input
              type="text"
              value={recipientPhone}
              onChange={(e) => setRecipientPhone(e.target.value)}
              placeholder="e.g. 98401 54321"
              className="w-full px-3.5 py-2.5 bg-white border border-[#D7D1C9] rounded-[6px] text-[14px] font-bold focus:outline-none focus:ring-2 focus:ring-[#3B2B25]"
            />
          </div>

          {/* Acknowledgement Checkbox */}
          <label className="flex items-center gap-2.5 p-3 bg-[#F0EFEB] border border-[#D7D1C9] rounded-[8px] cursor-pointer">
            <input
              type="checkbox"
              checked={signatureAcknowledged}
              onChange={(e) => setSignatureAcknowledged(e.target.checked)}
              className="w-4 h-4 text-emerald-600 rounded"
            />
            <span className="text-[13px] font-medium text-[#2B211E]">
              Customer verified all <strong>{order.garmentSpecs.length} garments</strong> and approved trial fitting.
            </span>
          </label>

          {/* Notes */}
          <div className="flex flex-col gap-1.5 w-full">
            <label className="font-bold text-[#2B211E] text-[13px]">Handover Remarks & Notes</label>
            <input
              type="text"
              value={dispatchNotes}
              onChange={(e) => setDispatchNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-[#D7D1C9] rounded-[6px] text-[14px] font-normal focus:outline-none focus:ring-2 focus:ring-[#3B2B25]"
            />
          </div>

        </div>

        {/* Footer */}
        <div className="bg-[#E6E3DD] px-6 py-4 flex items-center justify-between border-t border-[#D7D1C9]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#D7D1C9] bg-white text-[#2B211E] font-bold text-[13px]"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={isSubmitting || !qcSummary.passed}
            onClick={handleSubmit}
            className="px-5 py-2.5 bg-[#3B2B25] hover:bg-emerald-800 text-white font-black text-[14px] rounded-[8px] shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Confirm Handover (Mark DELIVERED)</span>
          </button>
        </div>

      </div>
    </div>
  );
};
