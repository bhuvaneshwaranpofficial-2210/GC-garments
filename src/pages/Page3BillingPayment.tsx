import React, { useState } from 'react';
import { useOrder } from '../context/OrderContext';
import { calculateOrderBilling } from '../utils/billingCalculator';
import { printCustomerReceipt } from '../components/print/CustomerReceiptPrint';
import { printCustomerOrderIntakeA4 } from '../components/print/CustomerOrderIntakePrint';
import { formatDateDDMMYYYY } from '../utils/dateFormat';
import { OrderTypeBadge } from '../components/OrderTypeBadge';
import {
  buildGarmentSpecPatchFromDynamic,
  decodeDynamicSpecsFromNeckDepthNotes,
  resolveGarmentSpecFamily,
} from '../data/garmentSpecifications';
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
    updateGarmentSpec,
    setCurrentStep,
    prevStep,
    saveDraft,
    submitOrder,
    createNewOrder,
    showToast,
  } = useOrder();

  const shopMaterialPieces = (order.garmentSpecs || [])
    .map((spec, idx) => {
      const dyn =
        spec.dynamicSpecs ||
        decodeDynamicSpecsFromNeckDepthNotes(spec.neckDepthNotes).dynamicSpecs;
      if (dyn?.materialSource !== 'Shop') return null;
      return {
        idx,
        spec,
        dyn,
        price: Number(dyn.shopMaterialPrice || 0),
        thumb: Array.isArray(spec.referenceImages) && spec.referenceImages[0]?.url
          ? spec.referenceImages[0].url
          : null,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const handleShopMaterialPriceChange = (targetIdx: number, rawPrice: string) => {
    const cleanPrice = Math.max(0, Number(rawPrice || 0));
    const entry = shopMaterialPieces.find((p) => p.idx === targetIdx);
    if (!entry) return;
    const patch = buildGarmentSpecPatchFromDynamic(entry.spec.category || entry.spec.title, {
      ...entry.dyn,
      specVersion: 2,
      family: entry.dyn.family || resolveGarmentSpecFamily(entry.spec.category || entry.spec.title),
      materialSource: 'Shop',
      shopMaterialPrice: cleanPrice,
    });
    updateGarmentSpec(targetIdx, patch);

    const newTotalShopMaterial = shopMaterialPieces.reduce(
      (sum, p) => sum + (p.idx === targetIdx ? cleanPrice : p.price),
      0
    );
    updateAdditionalCharges({ materialCharges: newTotalShopMaterial });
  };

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
      setTimeout(() => {
        createNewOrder();
      }, andPrint ? 350 : 100);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full py-1.5 space-y-4">
      {/* 1. Billing Summary Header */}
      <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 shadow-2xs no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EFE8D8] pb-4 mb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#4A3E2D]">
              Step 03 · New Order Workflow
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#111111] mt-0.5">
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
                  : 'bg-[#F5EBD0] text-[#080808] border-[#EFE8D8]'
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
            <span className="text-xs text-[#4A3E2D] flex items-center gap-1">
              <Receipt className="w-3.5 h-3.5" /> Order / Bill No.
            </span>
            <p className="font-bold text-[#111111] tabular-nums mt-0.5">
              {order.customer.billNumber || order.id || 'AUTO-ALLOCATED'}
            </p>
          </div>
          <div>
            <span className="text-xs text-[#4A3E2D] flex items-center gap-1">
              <User className="w-3.5 h-3.5" /> Customer
            </span>
            <p className="font-bold text-[#111111] truncate mt-0.5">
              {order.customer.customerName || '—'}
            </p>
          </div>
          <div>
            <span className="text-xs text-[#4A3E2D] flex items-center gap-1">
              <Phone className="w-3.5 h-3.5" /> Mobile
            </span>
            <p className="font-bold text-[#111111] tabular-nums mt-0.5">
              {order.customer.primaryPhone || '—'}
            </p>
          </div>
          <div>
            <span className="text-xs text-[#4A3E2D] flex items-center gap-1">
              <Package className="w-3.5 h-3.5" /> Garments
            </span>
            <p className="font-semibold text-[#111111] truncate mt-0.5" title={garmentSummary}>
              {garmentSummary}
            </p>
          </div>
          <div>
            <span className="text-xs text-[#4A3E2D]">Quantity</span>
            <p className="font-bold text-[#111111] tabular-nums mt-0.5">{totalGarmentQty} pcs</p>
          </div>
          <div>
            <span className="text-xs text-[#4A3E2D] flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Delivery Date
            </span>
            <p className="font-bold text-[#111111] tabular-nums mt-0.5">
              {order.billing?.dueDate || 'Not set'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Itemised Billing + Price Calculation + Payment Details */}
        <div className="lg:col-span-7 space-y-6 no-print">
          {/* 2. Editable Itemised Billing Table */}
          <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#111111]">Itemised Billing</h2>
                <p className="text-[11px] text-[#4A3E2D]">Optional standard rate presets fill ₹0/blank rows only (never overwrites manual prices).</p>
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
                    className="px-2.5 py-1 rounded-[6px] bg-[#FFFDF7] hover:bg-[#F5EBD0] border border-[#EFE8D8] text-[11px] font-semibold text-[#111111] cursor-pointer"
                    title="Apply optional standard tailoring rate assist to unpriced row or add item"
                  >
                    + {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={addBillingItem}
                  className="px-3 py-1.5 rounded-lg bg-[#1A1710] hover:bg-[#111111] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Bill Item</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-[#EFE8D8] rounded-[10px]">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8]">
                  <tr>
                    <th className="px-3 py-2.5">Description</th>
                    <th className="px-3 py-2.5 text-right w-20">Qty</th>
                    <th className="px-3 py-2.5 text-right w-28">Unit Price (₹)</th>
                    <th className="px-3 py-2.5 text-right w-28">Amount (₹)</th>
                    <th className="px-3 py-2.5 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8D8]">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-[#4A3E2D]">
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
                            className="w-full px-2.5 py-1.5 border border-[#EFE8D8] rounded-md text-sm"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) => updateBillingItem(item.id, { quantity: Math.max(1, Number(e.target.value || 1)) })}
                            className="w-full px-2 py-1.5 border border-[#EFE8D8] rounded-md text-sm text-right tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            value={item.rate}
                            onChange={(e) => updateBillingItem(item.id, { rate: Math.max(0, Number(e.target.value || 0)) })}
                            className="w-full px-2 py-1.5 border border-[#EFE8D8] rounded-md text-sm text-right tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-[#111111] tabular-nums">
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

          {/* 2B. Shop Material Pricing (Auto-shown for every piece marked "Shop" on Page 1) */}
          {shopMaterialPieces.length > 0 && (
            <div className="bg-white border border-[#D6B66B] rounded-[10px] p-5 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EFE8D8]">
                <div>
                  <h2 className="text-base font-bold text-[#111111]">
                    Shop Material Pricing ({shopMaterialPieces.length}{' '}
                    {shopMaterialPieces.length === 1 ? 'Piece' : 'Pieces'})
                  </h2>
                  <p className="text-xs text-[#4A3E2D]">
                    Enter the material cost for each garment marked as <strong>Shop</strong> on Page 1. Totals sync automatically into Material Charges.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-[7px] bg-[#FFFDF7] border border-[#D6B66B] text-xs font-black text-[#8F702E] tabular-nums">
                  Total Shop Material: ₹
                  {shopMaterialPieces.reduce((s, p) => s + p.price, 0).toLocaleString('en-IN')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {shopMaterialPieces.map(({ idx, spec, price, thumb }) => (
                  <div
                    key={spec.id || idx}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {thumb && (
                        <img
                          src={thumb}
                          alt={spec.title || spec.category}
                          className="w-10 h-10 rounded-[6px] object-cover border border-[#EFE8D8] shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[#111111] truncate">
                          {spec.title || spec.category}
                        </div>
                        <div className="text-[11px] font-semibold text-[#8F702E]">
                          Shop Provided Material
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-xs font-bold text-[#4A3E2D]">₹</span>
                      <input
                        type="number"
                        min={0}
                        value={price}
                        onChange={(e) => handleShopMaterialPriceChange(idx, e.target.value)}
                        aria-label={`Shop material price for ${spec.title || spec.category}`}
                        className="w-24 px-2.5 py-1.5 border border-[#EFE8D8] bg-white rounded-md text-sm font-bold text-right text-[#111111] tabular-nums focus:outline-none focus:border-[#B89545]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Price Calculation */}
          <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 shadow-2xs space-y-4">
            <h2 className="text-lg font-bold text-[#111111]">Price Calculation</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#4A3E2D] mb-1">Stitching Charges (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={charges.stitchingCharges || 0}
                  onChange={(e) => updateAdditionalCharges({ stitchingCharges: Math.max(0, Number(e.target.value || 0)) })}
                  className="w-full px-3 py-2 border border-[#EFE8D8] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4A3E2D] mb-1">Material Charges (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={charges.materialCharges || 0}
                  onChange={(e) => updateAdditionalCharges({ materialCharges: Math.max(0, Number(e.target.value || 0)) })}
                  className="w-full px-3 py-2 border border-[#EFE8D8] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4A3E2D] mb-1">Design / Embroidery (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={charges.designCharges || 0}
                  onChange={(e) => updateAdditionalCharges({ designCharges: Math.max(0, Number(e.target.value || 0)) })}
                  className="w-full px-3 py-2 border border-[#EFE8D8] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4A3E2D] mb-1">Other Charges (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={charges.otherCharges || 0}
                  onChange={(e) => updateAdditionalCharges({ otherCharges: Math.max(0, Number(e.target.value || 0)) })}
                  className="w-full px-3 py-2 border border-[#EFE8D8] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4A3E2D] mb-1">Discount (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={charges.discount || 0}
                  onChange={(e) => updateAdditionalCharges({ discount: Math.max(0, Number(e.target.value || 0)) })}
                  className="w-full px-3 py-2 border border-[#EFE8D8] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4A3E2D] mb-1">Applicable GST (%)</label>
                <select
                  value={gstPercent}
                  onChange={(e) => updateBillingMeta({ gstPercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#EFE8D8] rounded-lg text-sm bg-white"
                >
                  <option value={0}>0% (No GST)</option>
                  <option value={5}>5% GST</option>
                  <option value={12}>12% GST</option>
                  <option value={18}>18% GST</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-[#EFE8D8] space-y-1.5 text-sm">
              <div className="flex justify-between text-[#4A3E2D]">
                <span>Itemised Subtotal</span>
                <span className="tabular-nums">₹{itemsSubtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[#4A3E2D]">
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
                <div className="flex justify-between text-[#4A3E2D]">
                  <span>GST ({gstPercent}%)</span>
                  <span className="tabular-nums">₹{gstAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold text-[#111111] pt-2 border-t border-[#EFE8D8]">
                <span>Total Order Amount</span>
                <span className="tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* 4 & 5. Payment Policy, Methods & Transaction Input */}
          <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-lg font-bold text-[#111111] flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#1A1710]" />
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
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#FFFDF7] text-[#4A3E2D] border-[#EFE8D8]'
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
                      ? 'bg-[#1A1710] text-white border-[#1A1710]'
                      : 'bg-white text-[#111111] border-[#EFE8D8] hover:bg-[#FFFDF7]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#4A3E2D] mb-1">Advance Amount (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={advanceAmount}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value || 0));
                    setPaymentPolicy('CUSTOM');
                    updateBillingMeta({ advanceAmount: val, amountPaid: val });
                  }}
                  className="w-full px-3 py-2 border border-[#EFE8D8] rounded-lg text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4A3E2D] mb-1">Amount Received (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={amountReceived}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value || 0));
                    setPaymentPolicy('CUSTOM');
                    updateBillingMeta({ amountPaid: val });
                  }}
                  className="w-full px-3 py-2 border border-[#EFE8D8] rounded-lg text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4A3E2D] mb-1">Transaction / UPI Ref</label>
                <input
                  type="text"
                  value={txnRef}
                  onChange={(e) => updateBillingMeta({ transactionRef: e.target.value })}
                  placeholder="Optional ref no."
                  className="w-full px-3 py-2 border border-[#EFE8D8] rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#EFE8D8] text-sm">
              <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <span className="text-xs text-[#4A3E2D] block">Total Amount</span>
                <strong className="text-base text-[#111111] tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</strong>
              </div>
              <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <span className="text-xs text-[#4A3E2D] block">Advance Amount</span>
                <strong className="text-base text-[#111111] tabular-nums">₹{advanceAmount.toLocaleString('en-IN')}</strong>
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

        {/* Right Column: Live Boutique Card Preview (Redesigned Cacao × Ember × Saffron Layout) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border-[1.5px] border-[#1A1710] rounded-[10px] p-5 shadow-xs space-y-4">
            {/* Brand Header */}
            <div className="flex items-start justify-between gap-3 border-b-[1.5px] border-[#1A1710] pb-3.5">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8F702E] block">
                  Bespoke Ladies Tailoring &amp; Fine Garment Atelier
                </span>
                <h3 className="font-luxury-serif text-xl font-bold text-[#111111] tracking-wide leading-tight mt-0.5">
                  GIRIRAJ CITY GARMENTS
                </h3>
                <p className="text-[11px] text-[#4A3E2D] mt-0.5">
                  Step 03 — Customer Order &amp; Provisional Bill Summary
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <span className="px-2.5 py-0.5 rounded-[5px] bg-[#111111] text-white text-[10px] font-extrabold uppercase tracking-wider">
                  Customer Bill
                </span>
                <span
                  className={`px-2 py-0.5 rounded-[5px] border text-[10px] font-extrabold uppercase tracking-wider ${
                    order.cuttingOrderType === 'BLOUSE'
                      ? 'border-[#9E2A2B] bg-[#FDF3F2] text-[#9E2A2B]'
                      : 'border-[#B89545] bg-[#FBF3EF] text-[#8F702E]'
                  }`}
                >
                  {order.cuttingOrderType === 'BLOUSE'
                    ? 'BLOUSE'
                    : order.cuttingOrderType === 'KURTHI'
                      ? 'KURTHI & OTHERS'
                      : 'UNCLASSIFIED'}
                </span>
              </div>
            </div>

            {/* 4-Column Order Identification Meta Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="border border-[#EFE8D8] rounded-[6px] bg-[#FFFDF7] px-2.5 py-2">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#4A3E2D] block">
                  Order / Bill No
                </span>
                <span className="text-xs font-extrabold text-[#111111] tabular-nums block mt-0.5">
                  #{order.customer.billNumber || order.id || 'NEW'}
                </span>
              </div>
              <div className="border border-[#EFE8D8] rounded-[6px] bg-[#FFFDF7] px-2.5 py-2">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#4A3E2D] block">
                  Order Date
                </span>
                <span className="text-xs font-extrabold text-[#111111] tabular-nums block mt-0.5">
                  {formatDateDDMMYYYY(order.customer.date, 'Today')}
                </span>
              </div>
              <div className="border border-[#B89545] rounded-[6px] bg-[#FDF7F4] px-2.5 py-2">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#4A3E2D] block">
                  Delivery
                </span>
                <span className="text-xs font-extrabold text-[#9E2A2B] tabular-nums block mt-0.5">
                  {formatDateDDMMYYYY(order.billing?.dueDate, 'Not Set')}
                </span>
              </div>
              <div className="border border-[#EFE8D8] rounded-[6px] bg-[#FFFDF7] px-2.5 py-2">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#4A3E2D] block">
                  Total Pieces
                </span>
                <span className="text-xs font-extrabold text-[#111111] tabular-nums block mt-0.5">
                  {totalGarmentQty} {totalGarmentQty === 1 ? 'Piece' : 'Pieces'}
                </span>
              </div>
            </div>

            {/* Section 1: Customer Information */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-1">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                  1. Customer Information
                </span>
                <span className="text-[10px] font-semibold text-[#4A3E2D]">
                  {computedStatus}
                </span>
              </div>
              <div className="border border-[#EFE8D8] rounded-[6px] p-3 bg-white grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#4A3E2D] block">
                    Customer Name
                  </span>
                  <strong className="text-sm font-extrabold text-[#111111] block mt-0.5 truncate">
                    {order.customer.customerName || 'Walk-in Customer'}
                  </strong>
                </div>
                <div>
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#4A3E2D] block">
                    Customer ID (R.NO)
                  </span>
                  <strong className="text-xs font-extrabold text-[#111111] block mt-0.5">
                    {order.customer.customerId || 'N/A'}
                  </strong>
                </div>
                <div>
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#4A3E2D] block">
                    Primary Mobile
                  </span>
                  <span className="font-bold text-[#111111] tabular-nums block mt-0.5">
                    {order.customer.primaryPhone || 'Not Provided'}
                  </span>
                </div>
                {order.customer.secondaryPhone && (
                  <div>
                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#4A3E2D] block">
                      Additional Contact
                    </span>
                    <span className="font-semibold text-[#111111] tabular-nums block mt-0.5">
                      {order.customer.secondaryPhone}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Section 2: Order Items & Billing Table */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-1">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                  2. Order Items &amp; Charges
                </span>
                <span className="text-[10px] font-semibold text-[#4A3E2D]">
                  {items.length} {items.length === 1 ? 'Line' : 'Lines'}
                </span>
              </div>
              <div className="border border-[#1A1710] rounded-[6px] overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#1A1710] text-white">
                    <tr>
                      <th className="px-2.5 py-2 text-left text-[10px] font-bold uppercase tracking-wider">Garment / Item</th>
                      <th className="px-2.5 py-2 text-center text-[10px] font-bold uppercase tracking-wider w-12">Qty</th>
                      <th className="px-2.5 py-2 text-right text-[10px] font-bold uppercase tracking-wider w-24">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E1DA]">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-3 py-4 text-center text-[#4A3E2D] italic">
                          No billing items added yet.
                        </td>
                      </tr>
                    ) : (
                      items.map((it) => (
                        <tr key={it.id}>
                          <td className="px-2.5 py-2 font-bold text-[#111111]">{it.itemName || it.description || 'Garment'}</td>
                          <td className="px-2.5 py-2 text-center font-bold tabular-nums text-[#111111]">{it.quantity}</td>
                          <td className="px-2.5 py-2 text-right font-bold tabular-nums text-[#111111]">
                            ₹{Number(it.amount || Number(it.quantity || 0) * Number(it.rate || 0)).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))
                    )}
                    {additionalTotal > 0 && (
                      <tr className="bg-[#FFFDF7]">
                        <td className="px-2.5 py-1.5 text-[#4A3E2D] font-medium">Stitching / Material / Design</td>
                        <td className="px-2.5 py-1.5 text-center text-[#4A3E2D]">—</td>
                        <td className="px-2.5 py-1.5 text-right font-semibold tabular-nums">₹{additionalTotal.toLocaleString('en-IN')}</td>
                      </tr>
                    )}
                    {discount > 0 && (
                      <tr className="bg-emerald-50/50">
                        <td className="px-2.5 py-1.5 text-emerald-800 font-medium">Discount</td>
                        <td className="px-2.5 py-1.5 text-center text-emerald-700">—</td>
                        <td className="px-2.5 py-1.5 text-right text-emerald-800 font-semibold tabular-nums">-₹{discount.toLocaleString('en-IN')}</td>
                      </tr>
                    )}
                    {gstPercent > 0 && (
                      <tr className="bg-[#FFFDF7]">
                        <td className="px-2.5 py-1.5 text-[#4A3E2D] font-medium">GST ({gstPercent}%)</td>
                        <td className="px-2.5 py-1.5 text-center text-[#4A3E2D]">—</td>
                        <td className="px-2.5 py-1.5 text-right font-semibold tabular-nums">₹{gstAmount.toLocaleString('en-IN')}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section 3: Payment Summary Pills */}
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-3 gap-2">
                <div className="px-2.5 py-2 rounded-[6px] bg-[#1A1710] text-white">
                  <span className="text-[9.5px] uppercase tracking-wider text-[#E6E1DA] block">Total</span>
                  <strong className="text-sm font-extrabold tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</strong>
                </div>
                <div className="px-2.5 py-2 rounded-[6px] border border-emerald-200 bg-emerald-50 text-emerald-900">
                  <span className="text-[9.5px] uppercase tracking-wider text-emerald-700 block">Paid ({paymentMethod})</span>
                  <strong className="text-sm font-extrabold tabular-nums">₹{amountReceived.toLocaleString('en-IN')}</strong>
                </div>
                <div className="px-2.5 py-2 rounded-[6px] border border-[#B89545]/40 bg-[#FDF7F4] text-[#9E2A2B]">
                  <span className="text-[9.5px] uppercase tracking-wider text-[#8F702E] block">Balance</span>
                  <strong className="text-sm font-extrabold tabular-nums">₹{remainingBalance.toLocaleString('en-IN')}</strong>
                </div>
              </div>
            </div>

            {/* Print Actions */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EFE8D8] no-print">
              <button
                type="button"
                onClick={() => printCustomerReceipt(buildPrintableOrderSnapshot())}
                className="py-2 px-2.5 rounded-[7px] bg-[#1A1710] hover:bg-[#111111] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Print Bill</span>
              </button>
              <button
                type="button"
                onClick={() => printCustomerOrderIntakeA4(order)}
                className="py-2 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#FFFDF7] text-[#111111] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Intake A4</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  showToast('Select "Save as PDF" in the print dialog to download PDF.', 'info');
                  printCustomerReceipt(buildPrintableOrderSnapshot());
                }}
                className="py-2 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-white hover:bg-[#FFFDF7] text-[#111111] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>PDF</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 8. Final Bottom Actions */}
      <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3 no-print">
        <button
          type="button"
          onClick={prevStep}
          className="px-4 py-2.5 rounded-lg border border-[#EFE8D8] bg-white hover:bg-[#FFFDF7] text-[#111111] text-sm font-bold flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Measurements</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void saveDraft()}
            className="px-4 py-2.5 rounded-lg border border-[#EFE8D8] bg-white hover:bg-[#FFFDF7] text-[#111111] text-sm font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save as Draft</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleConfirm(false)}
            className="px-5 py-2.5 rounded-lg bg-[#1A1710] hover:bg-[#111111] text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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
