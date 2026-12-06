import React, { useState } from 'react';
import { useOrder } from '../context/OrderContext';
import { calculateOrderBilling } from '../utils/billingCalculator';
import { printCustomerReceipt } from '../components/print/CustomerReceiptPrint';
import { OrderTypeBadge } from '../components/OrderTypeBadge';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Printer,
  Download,
  Save,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Receipt,
  Calendar,
  Phone,
  User,
  Package,
} from 'lucide-react';

type PaymentMethodOption = 'Cash' | 'UPI' | 'Card' | 'Other';

export const Page3BillingPayment: React.FC = () => {
  const {
    order,
    updateBillingItem,
    addBillingItem,
    removeBillingItem,
    updateAdditionalCharges,
    updateBillingMeta,
    setCurrentStep,
    prevStep,
    saveDraft,
    submitOrder,
    showToast,
  } = useOrder();

  const gstPercent = Number(order.billing?.gstPercent || 0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodOption>(() => {
    const m = String(order.billing?.paymentMethod || 'Cash');
    if (m === 'UPI' || m === 'Card' || m === 'Cash') return m;
    return 'Other';
  });
  const txnRef = String(order.billing?.transactionRef || '');
  const [paymentPolicy, setPaymentPolicy] = useState<'CUSTOM' | 'ADVANCE_50' | 'FULL_100'>('CUSTOM');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const items = order.billing?.items || [];
  const totalGarmentQty = (order.garmentQuantities || []).reduce((s, q) => s + Number(q.quantity || 0), 0) ||
    items.reduce((s, it) => s + Number(it.quantity || 0), 0);

  const garmentSummary =
    (order.garmentQuantities || [])
      .filter((q) => Number(q.quantity || 0) > 0)
      .map((q) => `${q.label || q.category} (${q.quantity})`)
      .join(', ') ||
    items.map((it) => `${it.itemName || it.description || 'Garment'} (${it.quantity})`).join(', ') ||
    'Custom Tailoring';

  const charges = order.billing?.additionalCharges || {
    stitchingCharges: 0,
    materialCharges: 0,
    designCharges: 0,
    otherCharges: 0,
    discount: 0,
  };
  const calc = calculateOrderBilling({
    items,
    additionalCharges: charges,
    priorityFee: Number(order.billing?.prioritySurcharge || 0),
    gstPercent,
    advanceAmount: order.billing?.advanceAmount,
    amountPaid: order.billing?.amountPaid,
  });
  const {
    itemsSubtotal,
    additionalTotal,
    discount,
    gstAmount,
    grandTotal,
    advanceAmount,
    amountReceived,
    remainingBalance,
    displayStatus: computedStatus,
  } = calc;

  const applyPolicy = (policy: 'CUSTOM' | 'ADVANCE_50' | 'FULL_100') => {
    setPaymentPolicy(policy);
    if (policy === 'ADVANCE_50') {
      const adv = Math.round(grandTotal * 0.5);
      updateBillingMeta({ advanceAmount: adv, amountPaid: adv });
    } else if (policy === 'FULL_100') {
      updateBillingMeta({ advanceAmount: grandTotal, amountPaid: grandTotal });
    }
  };

  const handleMethodSelect = (method: PaymentMethodOption) => {
    setPaymentMethod(method);
    updateBillingMeta({
      paymentMethod: method,
    });
  };

  const buildPrintableOrderSnapshot = () => ({
    ...order,
    billing: {
      ...order.billing,
      paymentMethod,
      gstPercent,
      transactionRef: txnRef.trim(),
    },
  });

  const handleConfirm = async (andPrint = false) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const printableOrder = buildPrintableOrderSnapshot();
      updateBillingMeta({
        paymentMethod,
        gstPercent,
        transactionRef: txnRef.trim(),
      });
      await submitOrder();
      if (andPrint) {
        setTimeout(() => {
          printCustomerReceipt(printableOrder);
        }, 120);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full py-2 space-y-6">
      {/* 1. Billing Summary Header */}
      <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 shadow-2xs no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4 mb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Step 03 · New Order Workflow
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-0.5">
              Billing &amp; Payment
            </h1>
          </div>
          <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
            <OrderTypeBadge type={order.cuttingOrderType} showUnclassified size="md" />
            <span
              className={`px-3 py-1 rounded-[8px] text-xs font-bold border ${
                computedStatus === 'Fully Paid'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : computedStatus === 'Partially Paid'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : computedStatus === 'Refund Pending'
                  ? 'bg-orange-50 text-orange-800 border-orange-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {computedStatus}
            </span>
          </div>
        </div>

        {!order.cuttingOrderType && (
          <div className="p-3 rounded-[8px] bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
            <span className="font-bold">
              Order Type (BLOUSE or KURTHI) is required before submitting or saving this order.
            </span>
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className="px-3 py-1 rounded-[6px] bg-amber-700 hover:bg-amber-800 text-white font-bold cursor-pointer self-start sm:self-auto"
            >
              Select on Step 1
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-sm">
          <div>
            <span className="text-xs text-[#64748B] flex items-center gap-1">
              <Receipt className="w-3.5 h-3.5" /> Order / Bill No.
            </span>
            <p className="font-bold text-[#0F172A] tabular-nums mt-0.5">
              {order.customer.billNumber || order.id || 'AUTO-ALLOCATED'}
            </p>
          </div>
          <div>
            <span className="text-xs text-[#64748B] flex items-center gap-1">
              <User className="w-3.5 h-3.5" /> Customer
            </span>
            <p className="font-bold text-[#0F172A] truncate mt-0.5">
              {order.customer.customerName || '—'}
            </p>
          </div>
          <div>
            <span className="text-xs text-[#64748B] flex items-center gap-1">
              <Phone className="w-3.5 h-3.5" /> Mobile
            </span>
            <p className="font-bold text-[#0F172A] tabular-nums mt-0.5">
              {order.customer.primaryPhone || '—'}
            </p>
          </div>
          <div>
            <span className="text-xs text-[#64748B] flex items-center gap-1">
              <Package className="w-3.5 h-3.5" /> Garments
            </span>
            <p className="font-semibold text-[#0F172A] truncate mt-0.5" title={garmentSummary}>
              {garmentSummary}
            </p>
          </div>
          <div>
            <span className="text-xs text-[#64748B]">Quantity</span>
            <p className="font-bold text-[#0F172A] tabular-nums mt-0.5">{totalGarmentQty} pcs</p>
          </div>
          <div>
            <span className="text-xs text-[#64748B] flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Delivery Date
            </span>
            <p className="font-bold text-[#0F172A] tabular-nums mt-0.5">
              {order.billing?.dueDate || 'Not set'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Itemised Billing + Price Calculation + Payment Details */}
        <div className="lg:col-span-7 space-y-6 no-print">
          {/* 2. Editable Itemised Billing Table */}
          <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">Itemised Billing</h2>
                <p className="text-[11px] text-[#64748B]">Optional standard rate presets fill ₹0/blank rows only (never overwrites manual prices).</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: 'Plain Blouse ₹450', name: 'Plain Lining Blouse Stitching', rate: 450 },
                  { label: 'Designer Blouse ₹850', name: 'Designer Blouse Stitching', rate: 850 },
                  { label: 'Kurthi ₹650', name: 'Custom Kurthi Stitching', rate: 650 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      const zeroRow = items.find((it) => Number(it.rate || 0) === 0);
                      if (zeroRow) {
                        updateBillingItem(zeroRow.id, {
                          rate: preset.rate,
                          ...(zeroRow.itemName ? {} : { itemName: preset.name, description: preset.name }),
                        });
                      } else {
                        addBillingItem();
                      }
                    }}
                    className="px-2.5 py-1 rounded-[6px] bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-[11px] font-semibold text-[#0F172A] cursor-pointer"
                    title="Apply optional standard tailoring rate assist to unpriced row or add item"
                  >
                    + {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={addBillingItem}
                  className="px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Bill Item</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-[#E2E8F0] rounded-[10px]">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-3 py-2.5">Description</th>
                    <th className="px-3 py-2.5 text-right w-20">Qty</th>
                    <th className="px-3 py-2.5 text-right w-28">Unit Price (₹)</th>
                    <th className="px-3 py-2.5 text-right w-28">Amount (₹)</th>
                    <th className="px-3 py-2.5 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-[#64748B]">
                        No billing items yet. Click &ldquo;Add Bill Item&rdquo; to add garment charges.
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={item.itemName || item.description}
                            onChange={(e) => updateBillingItem(item.id, { itemName: e.target.value, description: e.target.value })}
                            placeholder="Garment / service description"
                            className="w-full px-2.5 py-1.5 border border-[#E2E8F0] rounded-md text-sm"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) => updateBillingItem(item.id, { quantity: Math.max(1, Number(e.target.value || 1)) })}
                            className="w-full px-2 py-1.5 border border-[#E2E8F0] rounded-md text-sm text-right tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            value={item.rate}
                            onChange={(e) => updateBillingItem(item.id, { rate: Math.max(0, Number(e.target.value || 0)) })}
                            className="w-full px-2 py-1.5 border border-[#E2E8F0] rounded-md text-sm text-right tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-[#0F172A] tabular-nums">
                          ₹{Number(item.amount || Number(item.quantity || 0) * Number(item.rate || 0)).toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => removeBillingItem(item.id)}
                            aria-label="Remove item"
                            className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Price Calculation */}
          <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 shadow-2xs space-y-4">
            <h2 className="text-lg font-bold text-[#0F172A]">Price Calculation</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Stitching Charges (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={charges.stitchingCharges || 0}
                  onChange={(e) => updateAdditionalCharges({ stitchingCharges: Math.max(0, Number(e.target.value || 0)) })}
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Material Charges (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={charges.materialCharges || 0}
                  onChange={(e) => updateAdditionalCharges({ materialCharges: Math.max(0, Number(e.target.value || 0)) })}
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Design / Embroidery (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={charges.designCharges || 0}
                  onChange={(e) => updateAdditionalCharges({ designCharges: Math.max(0, Number(e.target.value || 0)) })}
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Other Charges (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={charges.otherCharges || 0}
                  onChange={(e) => updateAdditionalCharges({ otherCharges: Math.max(0, Number(e.target.value || 0)) })}
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Discount (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={charges.discount || 0}
                  onChange={(e) => updateAdditionalCharges({ discount: Math.max(0, Number(e.target.value || 0)) })}
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Applicable GST (%)</label>
                <select
                  value={gstPercent}
                  onChange={(e) => updateBillingMeta({ gstPercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm bg-white"
                >
                  <option value={0}>0% (No GST)</option>
                  <option value={5}>5% GST</option>
                  <option value={12}>12% GST</option>
                  <option value={18}>18% GST</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] space-y-1.5 text-sm">
              <div className="flex justify-between text-[#475569]">
                <span>Itemised Subtotal</span>
                <span className="tabular-nums">₹{itemsSubtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[#475569]">
                <span>Additional Charges</span>
                <span className="tabular-nums">₹{additionalTotal.toLocaleString('en-IN')}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="tabular-nums">- ₹{discount.toLocaleString('en-IN')}</span>
                </div>
              )}
              {gstPercent > 0 && (
                <div className="flex justify-between text-[#475569]">
                  <span>GST ({gstPercent}%)</span>
                  <span className="tabular-nums">₹{gstAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold text-[#0F172A] pt-2 border-t border-[#E2E8F0]">
                <span>Total Order Amount</span>
                <span className="tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* 4 & 5. Payment Policy, Methods & Transaction Input */}
          <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#1E293B]" />
                <span>Payment Details &amp; Method</span>
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'CUSTOM', label: 'Custom Amount' },
                  { id: 'ADVANCE_50', label: '50% Advance' },
                  { id: 'FULL_100', label: '100% Full Payment' },
                ].map((pol) => (
                  <button
                    key={pol.id}
                    type="button"
                    onClick={() => applyPolicy(pol.id as any)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                      paymentPolicy === pol.id
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]'
                    }`}
                  >
                    {pol.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['Cash', 'UPI', 'Card', 'Other'] as PaymentMethodOption[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleMethodSelect(m)}
                  className={`py-2.5 px-3 rounded-lg border text-sm font-bold cursor-pointer transition-colors ${
                    paymentMethod === m
                      ? 'bg-[#1E293B] text-white border-[#1E293B]'
                      : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Advance Amount (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={advanceAmount}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value || 0));
                    setPaymentPolicy('CUSTOM');
                    updateBillingMeta({ advanceAmount: val, amountPaid: val });
                  }}
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Amount Received (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={amountReceived}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value || 0));
                    setPaymentPolicy('CUSTOM');
                    updateBillingMeta({ amountPaid: val });
                  }}
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Transaction / UPI Ref</label>
                <input
                  type="text"
                  value={txnRef}
                  onChange={(e) => updateBillingMeta({ transactionRef: e.target.value })}
                  placeholder="Optional ref no."
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#E2E8F0] text-sm">
              <div className="p-3 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-xs text-[#64748B] block">Total Amount</span>
                <strong className="text-base text-[#0F172A] tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</strong>
              </div>
              <div className="p-3 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-xs text-[#64748B] block">Advance Amount</span>
                <strong className="text-base text-[#0F172A] tabular-nums">₹{advanceAmount.toLocaleString('en-IN')}</strong>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <span className="text-xs text-emerald-700 block">Amount Received</span>
                <strong className="text-base text-emerald-900 tabular-nums">₹{amountReceived.toLocaleString('en-IN')}</strong>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <span className="text-xs text-amber-800 block">Remaining Balance</span>
                <strong className="text-base text-amber-900 tabular-nums">₹{remainingBalance.toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Printable GCG Bill Preview */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
              <div className="flex items-center gap-3">
                <img
                  src="/brand/giriraj-primary-logo.png"
                  alt="Giriraj City Garments"
                  className="w-10 h-10 object-contain"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                />
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">GIRIRAJ CITY GARMENTS</h3>
                  <p className="text-xs text-[#64748B]">Bespoke Ladies Tailoring &amp; Ethnic Atelier</p>
                </div>
              </div>
              <div className="text-right text-xs text-[#475569]">
                <p className="font-bold text-[#0F172A]">CUSTOMER BILL</p>
                <p className="tabular-nums">#{order.customer.billNumber || order.id || 'NEW'}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8FAFC] p-3 rounded-[10px] border border-[#E2E8F0]">
              <div>
                <span className="text-[#64748B] block">Billed To</span>
                <strong className="text-[#0F172A] text-sm">{order.customer.customerName || 'Walk-in Customer'}</strong>
                <p className="text-[#475569] tabular-nums">{order.customer.primaryPhone || ''}</p>
              </div>
              <div className="text-right">
                <span className="text-[#64748B] block">Order / Delivery</span>
                <p className="font-semibold text-[#0F172A]">Booked: {order.customer.date || 'Today'}</p>
                <p className="font-semibold text-[#0F172A]">Due: {order.billing?.dueDate || 'TBD'}</p>
              </div>
            </div>

            <div className="border border-[#E2E8F0] rounded-[10px] overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-3 py-2 text-left">Item</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {items.map((it) => (
                    <tr key={it.id}>
                      <td className="px-3 py-2 font-medium text-[#0F172A]">{it.itemName || it.description || 'Garment'}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{it.quantity}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        ₹{Number(it.amount || Number(it.quantity || 0) * Number(it.rate || 0)).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                  {additionalTotal > 0 && (
                    <tr>
                      <td className="px-3 py-2 text-[#475569]">Stitching / Material / Design Charges</td>
                      <td className="px-3 py-2 text-right">—</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">₹{additionalTotal.toLocaleString('en-IN')}</td>
                    </tr>
                  )}
                  {discount > 0 && (
                    <tr>
                      <td className="px-3 py-2 text-emerald-700">Discount</td>
                      <td className="px-3 py-2 text-right">—</td>
                      <td className="px-3 py-2 text-right text-emerald-700 font-semibold tabular-nums">-₹{discount.toLocaleString('en-IN')}</td>
                    </tr>
                  )}
                  {gstPercent > 0 && (
                    <tr>
                      <td className="px-3 py-2 text-[#475569]">GST ({gstPercent}%)</td>
                      <td className="px-3 py-2 text-right">—</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">₹{gstAmount.toLocaleString('en-IN')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5 text-sm border-t border-[#E2E8F0] pt-3">
              <div className="flex justify-between font-bold text-[#0F172A]">
                <span>Total Amount</span>
                <span className="tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-emerald-700 text-xs font-semibold">
                <span>Received ({paymentMethod}{txnRef ? ` · ${txnRef}` : ''})</span>
                <span className="tabular-nums">₹{amountReceived.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-amber-800 text-sm font-bold pt-1 border-t border-[#E2E8F0]">
                <span>Balance Due</span>
                <span className="tabular-nums">₹{remainingBalance.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="flex gap-2 pt-2 no-print">
              <button
                type="button"
                onClick={() => printCustomerReceipt(buildPrintableOrderSnapshot())}
                className="flex-1 py-2 px-3 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Bill</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  showToast('Select "Save as PDF" in the print dialog to download PDF.', 'info');
                  printCustomerReceipt(buildPrintableOrderSnapshot());
                }}
                className="flex-1 py-2 px-3 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 8. Final Bottom Actions */}
      <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3 no-print">
        <button
          type="button"
          onClick={prevStep}
          className="px-4 py-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-bold flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Measurements</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={saveDraft}
            className="px-4 py-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save as Draft</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleConfirm(false)}
            className="px-5 py-2.5 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isSubmitting ? 'Saving...' : 'Confirm Order'}</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleConfirm(true)}
            className="px-5 py-2.5 rounded-lg bg-[#16834A] hover:bg-[#11683A] text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>Confirm &amp; Print Bill</span>
          </button>
        </div>
      </div>
    </div>
  );
};
