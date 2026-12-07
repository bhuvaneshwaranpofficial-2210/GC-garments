import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Edit3,
  Receipt,
  AlertCircle,
  ShieldCheck,
  Printer,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useOrder } from '../context/OrderContext';
import { printCustomerReceipt } from './print/CustomerReceiptPrint';
import { getDefaultRateForGarment } from '../data/defaultGarmentRates';

export const OrderSummaryBillingPanel: React.FC = () => {
  const { order, refreshOrders } = useOrder();
  const customerId =
    (order as any).customerId ||
    (order.customer as any)?.rNo ||
    (order.customer as any)?.customerId ||
    (order.customer as any)?.id ||
    '';
  const customerName =
    (order as any).customerName ||
    order.customer?.customerName ||
    (order.customer as any)?.name ||
    '';
  const dueDate =
    (order as any).dueDate || (order.customer as any)?.dueDate || (order as any).deliveryDate || '';

  const selectedGarments = (order.garmentQuantities || []).filter((g: any) => g.quantity > 0);
  const bottomWearRecords = (order as any).bottomWearRecords || [];

  const [stitchingCharges, setStitchingCharges] = useState<number>(
    Number(order.billing?.additionalCharges?.stitchingCharges || 0)
  );
  const [materialCharges, setMaterialCharges] = useState<number>(
    Number(order.billing?.additionalCharges?.materialCharges || 0)
  );
  const [designCharges, setDesignCharges] = useState<number>(
    Number(order.billing?.additionalCharges?.designCharges || 0)
  );
  const [otherCharges, setOtherCharges] = useState<number>(
    Number(order.billing?.additionalCharges?.otherCharges || 0)
  );
  const [discount, setDiscount] = useState<number>(
    Number(order.billing?.additionalCharges?.discount || 0)
  );

  const [itemRates, setItemRates] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    (order.billing?.items || []).forEach((it: any) => {
      map[it.itemName] = Number(it.rate || 0);
    });
    selectedGarments.forEach((g: any) => {
      if (map[g.label] === undefined) {
        map[g.label] = getDefaultRateForGarment(g.label);
      }
    });
    bottomWearRecords.forEach((b: any) => {
      if (map[b.type] === undefined) {
        map[b.type] = getDefaultRateForGarment(b.type);
      }
    });
    return map;
  });

  const [advanceInput, setAdvanceInput] = useState<string>(
    String(order.billing?.advanceAmount || '')
  );
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER'>('CASH');
  const [showBillingEditor, setShowBillingEditor] = useState(true);
  const [showPaymentReview, setShowPaymentReview] = useState(false);
  const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [localPaid, setLocalPaid] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!order.id) return;
    fetch(`/api/payments?orderId=${encodeURIComponent(order.id)}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (Array.isArray(rows)) setPaymentHistory(rows);
      })
      .catch(() => {});
  }, [order.id, localPaid]);

  const itemsSubtotal =
    selectedGarments.reduce((sum: number, g: any) => {
      const rate = itemRates[g.label] ?? 0;
      return sum + rate * Number(g.quantity || 0);
    }, 0) +
    bottomWearRecords.reduce((sum: number, b: any) => {
      const rate = itemRates[b.type] ?? 0;
      return sum + rate * Number(b.quantity || 0);
    }, 0);

  const baseGrandTotal =
    itemsSubtotal > 0
      ? Math.max(0, itemsSubtotal + stitchingCharges + materialCharges + designCharges + otherCharges - discount)
      : Math.max(
          0,
          Number(order.billing?.grandTotal || 0) +
            (stitchingCharges - Number(order.billing?.additionalCharges?.stitchingCharges || 0)) +
            (materialCharges - Number(order.billing?.additionalCharges?.materialCharges || 0)) +
            (designCharges - Number(order.billing?.additionalCharges?.designCharges || 0)) +
            (otherCharges - Number(order.billing?.additionalCharges?.otherCharges || 0)) -
            (discount - Number(order.billing?.additionalCharges?.discount || 0))
        );

  const grandTotal = Math.max(0, baseGrandTotal);
  const verifiedPaid = localPaid !== null ? localPaid : Number(order.billing?.amountPaid || 0);
  const outstandingBalance = Math.max(0, grandTotal - verifiedPaid);

  const syncBillingToOrder = (paidAmount: number, advAmount: number) => {
    const balance = Math.max(0, grandTotal - paidAmount);
    const paymentStatus = balance <= 0 && grandTotal > 0 ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'UNPAID';
    if (order.billing) {
      (order.billing as any).additionalCharges = {
        stitchingCharges,
        materialCharges,
        designCharges,
        otherCharges,
        discount,
      };
      (order.billing as any).subtotal = itemsSubtotal || grandTotal;
      (order.billing as any).grandTotal = grandTotal;
      (order.billing as any).advanceAmount = advAmount;
      (order.billing as any).amountPaid = paidAmount;
      (order.billing as any).balanceAmount = balance;
      (order.billing as any).paymentStatus = paymentStatus;
    }
  };

  const handleRecordAdvance = async () => {
    const amount = Number(advanceInput);
    if (!amount || amount <= 0) {
      setStatusMsg({ type: 'error', text: 'Enter a valid advance payment amount greater than 0.' });
      return;
    }

    setRecordingPayment(true);
    setStatusMsg(null);
    try {
      const idempotencyKey = `ADV-${order.id}-${amount}-${paymentMethod}-${Date.now()}`;
      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        credentials: 'include',
        body: JSON.stringify({
          orderId: order.id,
          customerId,
          customerName,
          amount,
          paymentMethod,
          paymentType: 'ADVANCE',
          idempotencyKey,
          notes: `Advance payment recorded on Page 4 for Order #${order.id}`,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to record advance payment');
      }

      const newPaid = verifiedPaid + amount;
      const newBalance = Math.max(0, grandTotal - newPaid);
      syncBillingToOrder(newPaid, amount);
      setLocalPaid(newPaid);

      setStatusMsg({
        type: 'success',
        text: `Advance of ₹${amount.toFixed(2)} recorded (${paymentMethod}). Outstanding balance: ₹${newBalance.toFixed(2)}.`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Payment recording failed' });
    } finally {
      setRecordingPayment(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (!customerId || !customerName) {
      setStatusMsg({ type: 'error', text: 'Customer reference (R.NO & Name) is required before confirmation.' });
      return;
    }
    if (selectedGarments.length === 0 && bottomWearRecords.length === 0) {
      setStatusMsg({ type: 'error', text: 'At least one garment or bottom-wear item with quantity > 0 is required.' });
      return;
    }

    syncBillingToOrder(verifiedPaid, Number(advanceInput || order.billing?.advanceAmount || 0));

    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        cache: 'no-store',
        body: JSON.stringify({
          ...order,
          customerId,
          customerName,
          dueDate,
          status: order.status || 'NEW',
          orderStatus: 'CONFIRMED',
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Order confirmation failed');
      }
      await refreshOrders(true);
      setStatusMsg({
        type: 'success',
        text: `Order #${order.id} confirmed in MySQL! Production jobs have been generated and linked.`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Order confirmation failed' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="print:hidden bg-[#FFFFFF] border border-[#D7D1C9] rounded-[8px] shadow-sm p-5 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-[#D7D1C9]">
        <div className="flex items-center gap-2.5">
          <Receipt className="w-5 h-5 text-[#3B2B25]" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-[#2B211E] uppercase tracking-wide">PROVISIONAL ORDER ESTIMATE</h2>
              <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold uppercase">
                Not a Final Tax Invoice
              </span>
            </div>
            <p className="text-xs text-[#706862]">
              This is a preliminary estimate based on the requirements and specifications recorded at the time of order placement. The final invoice will be prepared after production is completed and will reflect any approved additional work, alterations, or changes requested during production.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 bg-[#F0EFEB] border border-[#D7D1C9] rounded font-semibold text-[#2B211E]">
            R.NO: {customerId || 'N/A'}
          </span>
          <span className="px-2.5 py-1 bg-[#3B2B25] text-[#FFFFFF] rounded font-bold">
            Estimate #{order.id}
          </span>
        </div>
      </div>

      {/* Top 3 Summary Boxes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        <div className="bg-[#F0EFEB] rounded-lg p-3.5 border border-[#D7D1C9]">
          <div className="text-xs font-semibold text-[#706862] uppercase mb-1">Customer</div>
          <div className="text-base font-bold text-[#2B211E]">{customerName || 'Walk-in'}</div>
          <div className="text-xs text-[#706862] mt-1">
            Due Date: <strong className="text-[#2B211E]">{dueDate || 'Not set'}</strong>
          </div>
        </div>

        <div className="bg-[#F0EFEB] rounded-lg p-3.5 border border-[#D7D1C9]">
          <div className="text-xs font-semibold text-[#706862] uppercase mb-1">Selected Garments</div>
          {selectedGarments.length === 0 ? (
            <div className="text-xs text-[#706862]">No garments selected</div>
          ) : (
            <ul className="text-xs text-[#2B211E] space-y-0.5">
              {selectedGarments.map((g: any) => (
                <li key={g.id} className="flex justify-between">
                  <span>{g.label}</span>
                  <strong>× {g.quantity}</strong>
                </li>
              ))}
            </ul>
          )}
          {bottomWearRecords.length > 0 && (
            <div className="mt-2 pt-1.5 border-t border-[#D7D1C9]">
              <div className="text-[11px] font-semibold text-[#706862]">Bottom Wear:</div>
              {bottomWearRecords.map((bw: any, idx: number) => (
                <div key={idx} className="text-xs text-[#2B211E] flex justify-between">
                  <span>{bw.type}</span>
                  <strong>× {bw.quantity}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#F0EFEB] rounded-lg p-3.5 border border-[#D7D1C9] space-y-1.5 text-xs">
          <div className="flex justify-between text-[#706862]">
            <span>Estimated Total:</span>
            <strong className="text-[#2B211E]">₹{grandTotal.toFixed(2)}</strong>
          </div>
          <div className="flex justify-between text-[#706862]">
            <span>Advance / Verified Payments:</span>
            <strong className="text-[#3B2B25]">₹{verifiedPaid.toFixed(2)}</strong>
          </div>
          <div className="flex justify-between text-sm font-bold text-[#2B211E] pt-1.5 border-t border-[#D7D1C9]">
            <span>Estimated Balance:</span>
            <span className="text-[#3B2B25]">₹{outstandingBalance.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Itemized Rates & Additional Charges Editor */}
      <div className="mb-4 border border-[#D7D1C9] rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setShowBillingEditor((p) => !p)}
          className="w-full px-4 py-2.5 bg-[#F0EFEB] flex items-center justify-between text-xs font-bold text-[#2B211E] uppercase tracking-wide cursor-pointer"
        >
          <span>Itemized Rates, Additional Charges &amp; Discount</span>
          {showBillingEditor ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showBillingEditor && (
          <div className="p-4 space-y-4 bg-[#FFFFFF]">
            {(selectedGarments.length > 0 || bottomWearRecords.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {selectedGarments.map((g: any) => (
                  <div key={g.id} className="flex items-center justify-between gap-2 p-2.5 border border-[#D7D1C9] rounded bg-[#F0EFEB]/50">
                    <span className="text-xs font-medium text-[#2B211E]">
                      {g.label} (×{g.quantity})
                    </span>
                    <input
                      type="number"
                      min={0}
                      placeholder="Rate ₹"
                      value={itemRates[g.label] ?? ''}
                      onChange={(e) =>
                        setItemRates((prev) => ({ ...prev, [g.label]: Number(e.target.value) || 0 }))
                      }
                      className="w-24 px-2 py-1 text-xs"
                    />
                  </div>
                ))}
                {bottomWearRecords.map((bw: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between gap-2 p-2.5 border border-[#D7D1C9] rounded bg-[#F0EFEB]/50">
                    <span className="text-xs font-medium text-[#2B211E]">
                      {bw.type} (×{bw.quantity})
                    </span>
                    <input
                      type="number"
                      min={0}
                      placeholder="Rate ₹"
                      value={itemRates[bw.type] ?? ''}
                      onChange={(e) =>
                        setItemRates((prev) => ({ ...prev, [bw.type]: Number(e.target.value) || 0 }))
                      }
                      className="w-24 px-2 py-1 text-xs"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-[#D7D1C9]">
              <div>
                <label className="block text-[11px] font-semibold text-[#706862] uppercase mb-1">Stitching (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={stitchingCharges}
                  onChange={(e) => setStitchingCharges(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#706862] uppercase mb-1">Material (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={materialCharges}
                  onChange={(e) => setMaterialCharges(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#706862] uppercase mb-1">Design / Work (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={designCharges}
                  onChange={(e) => setDesignCharges(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#706862] uppercase mb-1">Other (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={otherCharges}
                  onChange={(e) => setOtherCharges(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3B2B25] uppercase mb-1">Discount (-₹)</label>
                <input
                  type="number"
                  min={0}
                  value={discount}
                  onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {showPaymentReview && (
        <div className="mb-4 p-3.5 bg-[#F0EFEB] border border-[#D7D1C9] rounded-lg text-xs text-[#2B211E] space-y-2">
          <div className="font-bold text-[#3B2B25] uppercase">Payment History ({paymentHistory.length})</div>
          {paymentHistory.length === 0 ? (
            <p className="text-[#706862]">No verified payments recorded for Bill #{order.id} yet.</p>
          ) : (
            <div className="space-y-1">
              {paymentHistory.map((p: any, i: number) => (
                <div key={p._id || i} className="flex justify-between border-b border-[#D7D1C9] pb-1">
                  <span>{p.paymentMethod} ({p.paymentType || 'ADVANCE'})</span>
                  <strong>₹{Number(p.amount || 0).toFixed(2)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {statusMsg && (
        <div
          className={`mb-4 p-3 rounded-lg text-xs flex items-center gap-2 border ${
            statusMsg.type === 'success'
              ? 'bg-[#F0EFEB] border-[#706862] text-[#3B2B25]'
              : 'bg-[#F0EFEB] border-[#3B2B25] text-[#3B2B25]'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <ShieldCheck className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#D7D1C9]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('erp:navigate-page', { detail: 1 }))}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#2B211E] bg-[#F0EFEB] border border-[#D7D1C9] hover:border-[#3B2B25] rounded-lg cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" /> Edit Order
          </button>

          <button
            type="button"
            onClick={() => setShowPaymentReview((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#3B2B25] bg-[#F0EFEB] border border-[#D7D1C9] hover:border-[#3B2B25] rounded-lg cursor-pointer"
          >
            Payment History ({paymentHistory.length})
          </button>

          <button
            type="button"
            onClick={() => {
              syncBillingToOrder(verifiedPaid, Number(advanceInput || order.billing?.advanceAmount || 0));
              printCustomerReceipt(order);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#3B2B25] bg-[#FFFFFF] border border-[#3B2B25] hover:bg-[#F0EFEB] rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print Receipt
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min="0"
            value={advanceInput}
            onChange={(e) => setAdvanceInput(e.target.value)}
            placeholder="Advance ₹"
            className="w-28 px-2.5 py-1.5 text-xs"
          />
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as any)}
            className="px-2.5 py-1.5 text-xs"
          >
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="CARD">Card</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
          </select>
          <button
            type="button"
            disabled={recordingPayment}
            onClick={handleRecordAdvance}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] bg-[#3B2B25] hover:bg-[#2B211E] disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5" />
            {recordingPayment ? 'Recording...' : 'Record Advance'}
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirmOrder}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#FFFFFF] bg-[#2B211E] hover:bg-[#3B2B25] disabled:opacity-50 rounded-lg shadow-sm cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? 'Confirming...' : 'Submit & Confirm Order'}
          </button>
        </div>
      </div>
    </div>
  );
};
