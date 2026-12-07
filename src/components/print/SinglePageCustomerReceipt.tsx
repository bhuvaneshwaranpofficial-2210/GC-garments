import React from 'react';
import { Order } from '../../types/order';
import { Printer } from 'lucide-react';
import {
  formatInr,
  InvoiceBusinessMeta,
  prepareInvoiceViewModel,
  printCustomerReceipt,
} from './CustomerReceiptPrint';

interface SinglePageCustomerReceiptProps {
  order: Order;
  businessMeta?: InvoiceBusinessMeta;
  finalInvoice?: any;
  onPrint?: () => void;
}

export const SinglePageCustomerReceipt: React.FC<SinglePageCustomerReceiptProps> = ({
  order,
  businessMeta,
  finalInvoice,
  onPrint,
}) => {
  const vm = prepareInvoiceViewModel(order, businessMeta);
  const isFinal = Boolean(finalInvoice?.locked);
  const s = vm.summary;
  const totalPayableWithPrev = (isFinal ? Number(finalInvoice.finalInvoiceAmount || 0) : s.grandTotal) + vm.previousBalance;
  const totalBalanceDue = (isFinal ? Number(finalInvoice.outstandingBalance || 0) : s.remainingBalance) + vm.previousBalance;
  const isPaidFull = totalBalanceDue <= 0 && totalPayableWithPrev > 0;

  return (
    <div className="w-full flex flex-col items-center">
      {/* Screen-only toolbar */}
      <div className="w-full max-w-[190mm] mb-4 flex flex-wrap items-center justify-between gap-2 no-print bg-white p-3.5 rounded-[10px] border border-[#E2E8F0] shadow-xs">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#571B2A]" />
          <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
            {isFinal
              ? `Official A4 Final Invoice (#${finalInvoice.finalInvoiceNumber})`
              : `Provisional Order Estimate Preview (#${vm.invoiceNumber}) — NOT A FINAL TAX INVOICE`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            if (onPrint) onPrint();
            else printCustomerReceipt(order, businessMeta, isFinal ? { documentMode: 'FINAL', finalInvoice } : { documentMode: 'PROVISIONAL' });
          }}
          className="px-4 py-2 bg-[#571B2A] hover:bg-[#3E111E] text-white text-xs sm:text-sm font-bold rounded-[8px] shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>{isFinal ? 'Print Final Invoice' : 'Print Provisional Estimate'}</span>
        </button>
      </div>

      {/* A4 Document Preview Card */}
      <div
        id="single-page-receipt"
        className="w-full max-w-[190mm] bg-white text-[#252525] border border-[#DFD7C8] rounded-[8px] p-6 sm:p-10 shadow-md space-y-5"
      >
        {/* A. Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#571B2A] pb-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-[6px] border border-[#B99A67] bg-[#F8F5EF] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 120 120" className="w-7 h-7" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M84 36H34C27.3726 36 22 41.3726 22 48V72C22 78.6274 27.3726 84 34 84H86C92.6274 84 98 78.6274 98 72V60H64" stroke="#571B2A" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M72 28V24C72 17.3726 66.6274 12 60 12H52C45.3726 12 40 17.3726 40 24V96C40 102.627 45.3726 108 52 108H60C66.6274 108 72 102.627 72 96V60H54" stroke="#571B2A" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-[0.04em] text-[#571B2A] leading-tight">
                {vm.business.businessName}
              </h1>
              <p className="text-[11px] uppercase tracking-[0.08em] font-semibold text-[#6B5B45] mt-0.5">
                {vm.business.tagline}
              </p>
              {(vm.business.address || vm.business.phone || vm.business.email) && (
                <p className="text-xs text-[#4A4A4A] mt-1">
                  {[vm.business.address, vm.business.phone, vm.business.email].filter(Boolean).join(' · ')}
                </p>
              )}
              {vm.business.gstin && (
                <p className="text-xs text-[#4A4A4A]">
                  <strong>GSTIN:</strong> {vm.business.gstin}
                </p>
              )}
            </div>
          </div>

          <div className="sm:text-right shrink-0">
            <h2 className="text-xl font-bold tracking-[0.08em] text-[#3E111E] leading-none uppercase">
              {isFinal ? 'FINAL INVOICE' : 'PROVISIONAL ORDER ESTIMATE'}
            </h2>
            {!isFinal && (
              <div className="mt-1 inline-block px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold uppercase">
                NOT A FINAL TAX INVOICE
              </div>
            )}
            <div className="mt-2 space-y-0.5 text-xs tabular-nums">
              <div><strong className="text-[#571B2A]">{isFinal ? 'Final Invoice No:' : 'Estimate No:'}</strong> #{isFinal ? finalInvoice.finalInvoiceNumber : vm.invoiceNumber}</div>
              <div><strong className="text-[#571B2A]">Date:</strong> {vm.invoiceDateTimeLabel}</div>
              {isFinal && finalInvoice?.finalizedBy && (
                <div><strong className="text-[#571B2A]">Billed By:</strong> {finalInvoice.finalizedBy}</div>
              )}
              {vm.tokenNumber && (
                <div><strong className="text-[#571B2A]">Token No:</strong> {vm.tokenNumber}</div>
              )}
            </div>
          </div>
        </div>
        {!isFinal && (
          <div className="bg-amber-50 border border-amber-200 rounded-[6px] px-3.5 py-2 text-[11px] text-amber-950">
            This is a preliminary estimate based on the requirements and specifications recorded at the time of order placement. The final invoice will be prepared after production is completed and will reflect any approved additional work, alterations, or changes requested during production.
          </div>
        )}

        {/* B. Customer & Order Information */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 bg-[#F8F5EF] border border-[#E4DEC9] rounded-[8px] p-4">
          <div className="sm:col-span-7 sm:border-r sm:border-[#E4DEC9] sm:pr-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#571B2A] block">
              Customer Details
            </span>
            <p className="text-lg font-bold text-[#252525] leading-snug break-words">
              {vm.customerName}
            </p>
            {vm.relationshipLine && (
              <p className="text-xs text-[#3A3A3A]">{vm.relationshipLine}</p>
            )}
            {(vm.customerCode || vm.oldRNo) && (
              <p className="text-xs text-[#3A3A3A]">
                {vm.customerCode && <><strong>Customer ID:</strong> {vm.customerCode}</>}
                {vm.customerCode && vm.oldRNo && ' · '}
                {vm.oldRNo && <><strong>Old R.No:</strong> {vm.oldRNo}</>}
              </p>
            )}
            {vm.phonesLine && (
              <p className="text-xs text-[#3A3A3A]"><strong>Phone:</strong> {vm.phonesLine}</p>
            )}
            {vm.customerAddress && (
              <p className="text-xs text-[#3A3A3A] break-words"><strong>Address:</strong> {vm.customerAddress}</p>
            )}
          </div>

          <div className="sm:col-span-5 space-y-1 text-xs tabular-nums">
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#571B2A] block mb-1">
              Order Details
            </span>
            <div className="flex justify-between gap-2"><span className="text-[#5C554C]">Order No:</span><strong className="text-[#252525]">#{vm.orderNumber}</strong></div>
            <div className="flex justify-between gap-2"><span className="text-[#5C554C]">Booking Date:</span><strong className="text-[#252525]">{vm.bookingDateLabel}</strong></div>
            <div className="flex justify-between gap-2"><span className="text-[#5C554C]">Expected Delivery:</span><strong className="text-[#252525]">{vm.expectedDeliveryLabel}</strong></div>
            <div className="flex justify-between gap-2"><span className="text-[#5C554C]">Order Type:</span><strong className="text-[#252525] text-right">{vm.orderTypeLabel}</strong></div>
            <div className="flex justify-between gap-2"><span className="text-[#5C554C]">Order Status:</span><strong className="text-[#252525]">{vm.orderStatusLabel}</strong></div>
          </div>
        </div>

        {/* C. Itemised Bill */}
        <div className="border border-[#DFD7C8] rounded-[8px] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#571B2A] text-white uppercase tracking-wider text-[10px] border-b border-[#B99A67]">
                <th className="py-2.5 px-3 font-semibold">Description</th>
                <th className="py-2.5 px-3 font-semibold text-right w-16">Qty</th>
                <th className="py-2.5 px-3 font-semibold text-right w-28">Rate</th>
                <th className="py-2.5 px-3 font-semibold text-right w-28">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0] tabular-nums">
              {vm.lineItems.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-5 px-3 text-center text-[#666058]">
                    No garment items or charges added to this bill yet.
                  </td>
                </tr>
              ) : (
                vm.lineItems.map((item, idx) => (
                  <tr key={`${item.title}-${idx}`} className={idx % 2 === 1 ? 'bg-[#FCFBF8]' : 'bg-white'}>
                    <td className="py-2.5 px-3 align-top">
                      <div className="font-semibold text-[#252525] break-words">{item.title}</div>
                      {item.subtitle && (
                        <div className="text-[11px] text-[#666058] mt-0.5 break-words">{item.subtitle}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right align-top font-semibold">{item.quantity}</td>
                    <td className="py-2.5 px-3 text-right align-top">{item.rate === null ? '—' : formatInr(item.rate)}</td>
                    <td className="py-2.5 px-3 text-right align-top font-bold text-[#252525]">
                      {item.rate === null && item.amount === 0 ? '—' : formatInr(item.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* D. Payment Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
          <div className="sm:col-span-6 bg-[#F8F5EF] border border-[#E4DEC9] rounded-[8px] p-3.5 text-xs text-[#4A443D] space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#571B2A] block mb-1">
              Order &amp; Billing Notes
            </span>
            <div><strong>Payment Status:</strong> {s.displayStatus}</div>
            <div>
              <strong>Payment Method:</strong> {vm.paymentMethodLabel}
              {vm.transactionRef ? ` (Ref: ${vm.transactionRef})` : ''}
            </div>
            {vm.deliveryNotes && (
              <div><strong>Delivery Note:</strong> {vm.deliveryNotes}</div>
            )}
            {vm.business.alterationPolicy && (
              <div><strong>Alteration Policy:</strong> {vm.business.alterationPolicy}</div>
            )}
          </div>

          <div className="sm:col-span-6 border border-[#571B2A] rounded-[8px] p-3.5 bg-white space-y-1.5 text-xs tabular-nums">
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#571B2A] block">
              Payment Summary
            </span>
            <div className="flex justify-between"><span>Subtotal</span><span>{formatInr(vm.subtotalBeforeDiscount)}</span></div>
            {s.discount > 0 && (
              <div className="flex justify-between text-[#571B2A]"><span>Discount</span><span>−{formatInr(s.discount)}</span></div>
            )}
            {(s.gstPercent > 0 || s.discount > 0) && (
              <div className="flex justify-between"><span>Taxable Amount</span><span>{formatInr(s.taxableAmount)}</span></div>
            )}
            {s.gstPercent > 0 && (
              <div className="flex justify-between"><span>GST ({s.gstPercent}%)</span><span>{formatInr(s.gstAmount)}</span></div>
            )}
            {vm.previousBalance > 0 && (
              <div className="flex justify-between"><span>Previous Balance</span><span>{formatInr(vm.previousBalance)}</span></div>
            )}
            <div className="border-y border-[#DFD7C8] py-1.5 flex justify-between text-sm font-bold text-[#252525]">
              <span>Total Amount</span>
              <span>{formatInr(totalPayableWithPrev)}</span>
            </div>
            <div className="flex justify-between items-center px-2 py-1 rounded bg-[#F0FDF4] text-[#166534] font-semibold">
              <span>Received ({vm.paymentMethodLabel})</span>
              <span>{formatInr(s.amountReceived)}</span>
            </div>
            {isPaidFull && vm.previousBalance <= 0 ? (
              <div className="flex justify-between items-center px-2.5 py-2 rounded border border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] text-sm font-bold">
                <span>Balance Due</span>
                <span>₹0.00 (Paid in Full)</span>
              </div>
            ) : (
              <div className="flex justify-between items-center px-2.5 py-2 rounded border border-[#E5B9C2] bg-[#FDF2F4] text-[#3E111E] text-sm font-bold">
                <span>Balance Due</span>
                <span>{formatInr(totalBalanceDue)}</span>
              </div>
            )}
          </div>
        </div>

        {/* E. Footer */}
        <div className="border-t border-[#B99A67] pt-3 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-xs text-[#4A443D]">
          <div>
            <p className="text-sm font-bold text-[#571B2A]">
              Thank you for choosing {vm.business.businessName}.
            </p>
            <p className="text-[11px] text-[#766D62] mt-0.5">
              GCG Atelier Official Customer Invoice · Retain for trial &amp; handover
            </p>
          </div>
          <div className="text-center shrink-0">
            <div className="w-40 border-b border-[#571B2A] h-9 mb-1 mx-auto" />
            <span className="text-[10px] font-semibold uppercase tracking-wider">Authorised Signatory</span>
          </div>
        </div>
      </div>
    </div>
  );
};
