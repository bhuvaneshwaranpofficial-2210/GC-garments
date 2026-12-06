export interface BillingCalculationInput {
  items: Array<{ amount?: number; quantity?: number; rate?: number }>;
  additionalCharges?: {
    stitchingCharges?: number;
    materialCharges?: number;
    designCharges?: number;
    otherCharges?: number;
    discount?: number;
  };
  priorityFee?: number;
  gstPercent?: number;
  advanceAmount?: number;
  amountPaid?: number;
}

export interface BillingCalculationResult {
  itemsSubtotal: number;
  additionalTotal: number;
  discount: number;
  priorityFee: number;
  taxableAmount: number;
  gstPercent: number;
  gstAmount: number;
  grandTotal: number;
  advanceAmount: number;
  amountReceived: number;
  remainingBalance: number;
  paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
  displayStatus: 'Fully Paid' | 'Partially Paid' | 'Unpaid' | 'Refund Pending';
}

export function calculateOrderBilling(input: BillingCalculationInput): BillingCalculationResult {
  const itemsSubtotal = (input.items || []).reduce((sum, it) => {
    const lineAmt = Number(it.amount);
    if (Number.isFinite(lineAmt) && lineAmt > 0) return sum + lineAmt;
    return sum + Math.max(0, Number(it.quantity || 0) * Number(it.rate || 0));
  }, 0);

  const charges = input.additionalCharges || {};
  const additionalTotal =
    Math.max(0, Number(charges.stitchingCharges || 0)) +
    Math.max(0, Number(charges.materialCharges || 0)) +
    Math.max(0, Number(charges.designCharges || 0)) +
    Math.max(0, Number(charges.otherCharges || 0));
  const discount = Math.max(0, Number(charges.discount || 0));
  const priorityFee = Math.max(0, Number(input.priorityFee || 0));

  const taxableAmount = Math.max(0, itemsSubtotal + additionalTotal + priorityFee - discount);
  const gstPercent = Math.max(0, Number(input.gstPercent || 0));
  const gstAmount = Math.round((taxableAmount * gstPercent) / 100);
  const grandTotal = taxableAmount + gstAmount;

  const advanceAmount = Math.max(0, Number(input.advanceAmount || 0));
  const amountReceived = Math.max(0, Number(input.amountPaid ?? input.advanceAmount ?? 0));
  const remainingBalance = Math.max(0, grandTotal - amountReceived);

  let paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' = 'UNPAID';
  if (amountReceived >= grandTotal && grandTotal > 0) paymentStatus = 'PAID';
  else if (amountReceived > 0) paymentStatus = 'PARTIAL';

  let displayStatus: 'Fully Paid' | 'Partially Paid' | 'Unpaid' | 'Refund Pending' = 'Unpaid';
  if (amountReceived > grandTotal && grandTotal > 0) displayStatus = 'Refund Pending';
  else if (amountReceived >= grandTotal && grandTotal > 0) displayStatus = 'Fully Paid';
  else if (amountReceived > 0) displayStatus = 'Partially Paid';

  return {
    itemsSubtotal,
    additionalTotal,
    discount,
    priorityFee,
    taxableAmount,
    gstPercent,
    gstAmount,
    grandTotal,
    advanceAmount,
    amountReceived,
    remainingBalance,
    paymentStatus,
    displayStatus,
  };
}
