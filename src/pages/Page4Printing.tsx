import React, { useState } from 'react';
import { OrderSummaryBillingPanel } from '../components/OrderSummaryBillingPanel';
import { useOrder } from '../context/OrderContext';
import { Printer, Eye, FileText, Ruler, CheckSquare, Square } from 'lucide-react';
import {
  BOTTOM_WEAR_OPTIONS,
  CustomerMeasurementPrintModal,
  printCustomerMeasurementChart,
  printBlankMeasurementForm,
  extractMeasurementPrintInput,
} from '../components/print/CustomerMeasurementPrint';
import { printCustomerBookingForm, printBlankBookingForm } from '../components/CustomerBookingFormPrint';
import { printDedicatedDressSheet } from '../components/print/DedicatedDressPrint';
import { printCustomerReceipt } from '../components/print/CustomerReceiptPrint';
import { printCustomerAndOrderDetails } from '../components/print/CustomerOrderDetailsPrint';
import { printGarmentConversionSheet } from '../components/print/GarmentConversionPrint';
import { printAllThreeDocuments } from '../components/print/PrintAllThree';
import { SinglePageCustomerReceipt } from '../components/print/SinglePageCustomerReceipt';
import { MAIN_BODY_MEASUREMENTS } from '../data/longDressMeasurements';

export const Page4Printing: React.FC = () => {
  const { order, customers } = useOrder();
  const [isMeasurementPreviewOpen, setIsMeasurementPreviewOpen] = useState(false);
  const [isReceiptPreviewOpen, setIsReceiptPreviewOpen] = useState(false);
  const storageKey = `giriraj_bottom_wear_${order.id}`;
  const [bottomWearQty, setBottomWearQty] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  const selectedBottomWear = Object.keys(bottomWearQty).filter((k) => (bottomWearQty[k] || 0) > 0);

  const linkedCustomer =
    customers.find((c) => c.customerId === order.customer.customerId) || null;

  const toggleBottomWear = (bw: string) => {
    const next = { ...bottomWearQty };
    if ((next[bw] || 0) > 0) {
      delete next[bw];
    } else {
      next[bw] = 1;
    }
    setBottomWearQty(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
  };

  const buildPrintPayload = () => {
    const base = extractMeasurementPrintInput({ customer: linkedCustomer, order });
    const mergedValues: Record<string, string> = { ...(base.values || {}) };
    MAIN_BODY_MEASUREMENTS.forEach((m) => {
      const v = order.measurements[m.orderField];
      if (v !== undefined && v !== '') {
        mergedValues[m.key] = String(v);
      }
    });
    const convertedBottomValues: Record<string, string> = {};
    selectedBottomWear.forEach((bw) => {
      convertedBottomValues[bw] = `No: ${bottomWearQty[bw]}`;
    });
    return {
      ...base,
      unit: order.measurements.unit,
      values: mergedValues,
      selectedBottomWear,
      convertedBottomValues,
    };
  };

  return (
    <div className="w-full flex flex-col gap-4 py-1">
      <OrderSummaryBillingPanel />
      {/* Header */}
      <div className="bg-white rounded-[10px] border border-[#E2E8F0] shadow-xs p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#1E293B]/10 flex items-center justify-center text-[#1E293B]">
            <Printer className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block leading-none">
              Page 4 — Dedicated Print Center
            </span>
            <h2 className="text-base sm:text-lg font-black text-[#1E293B] leading-tight mt-0.5">
              Printing &amp; Document Previews
            </h2>
          </div>
        </div>
        <div className="text-xs font-bold text-[#475569]">
          Customer: <span className="text-[#1E293B]">{order.customer.customerName || '—'}</span> ({order.customer.customerId || order.id})
        </div>
      </div>



      {/* Three Separate Dynamic Printouts Bar */}
      <div className="bg-white rounded-[10px] border border-[#E2E8F0] shadow-xs p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-[#1E293B] uppercase tracking-wide">
            Three Separate Dynamic Printouts
          </h3>
          <p className="text-xs text-[#475569]">
            Print Customer &amp; Order Details, Common Master Measurements, or Garment-Specific Conversion independently.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => printCustomerAndOrderDetails(order)}
            className="h-9 px-3.5 rounded-lg border border-[#1E293B] text-[#1E293B] hover:bg-[#F8FAFC] text-xs font-bold cursor-pointer"
          >
            CUSTOMER DETAILS
          </button>
          <button
            type="button"
            onClick={() => printCustomerMeasurementChart(buildPrintPayload())}
            className="h-9 px-3.5 rounded-lg border border-[#1E293B] text-[#1E293B] hover:bg-[#F8FAFC] text-xs font-bold cursor-pointer"
          >
            MASTER MEASUREMENTS
          </button>
          <button
            type="button"
            onClick={() => printBlankMeasurementForm()}
            className="h-9 px-3.5 rounded-lg border border-[#1E293B] text-[#1E293B] hover:bg-[#F8FAFC] text-xs font-bold cursor-pointer"
          >
            BLANK MEASUREMENT FORM
          </button>
          <button
            type="button"
            onClick={() => printGarmentConversionSheet(order, buildPrintPayload().values)}
            className="h-9 px-3.5 rounded-lg border border-[#1E293B] text-[#1E293B] hover:bg-[#F8FAFC] text-xs font-bold cursor-pointer"
          >
            GARMENT CONVERSION
          </button>
          <button
            type="button"
            onClick={() => {
              const payload = buildPrintPayload();
              printAllThreeDocuments(order, payload.values);
            }}
            className="h-9 px-4 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
          >
            PRINT ALL
          </button>
        </div>
      </div>

      {/* Print Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Customer Measurement Chart */}
        <div className="bg-white rounded-[10px] border border-[#E2E8F0] shadow-xs p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-[#1E293B]/10 text-[#1E293B] flex items-center justify-center">
              <Ruler className="w-4 h-4" />
            </div>
            <h3 className="text-base font-black text-[#1E293B]">Customer Measurement Chart</h3>
            <p className="text-xs text-[#475569]">
              A4 Portrait measurement sheet with approved Full Body &amp; Sleeve/Armhole diagram, table (01–19 · SL1–SL5), and Bottom Wear Details.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIsMeasurementPreviewOpen(true)}
              className="flex-1 h-9 px-3 rounded-lg bg-[#F8FAFC] hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => printCustomerMeasurementChart(buildPrintPayload())}
              className="flex-1 h-9 px-3 rounded-lg bg-[#1E293B] hover:bg-[#0E605A] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print A4</span>
            </button>
            <button
              type="button"
              onClick={() => printBlankMeasurementForm()}
              className="h-9 px-3 rounded-lg bg-white hover:bg-[#F8FAFC] text-[#1E293B] border border-[#1E293B] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              title="Print Blank Measurement Form"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Blank Form</span>
            </button>
          </div>
        </div>

        {/* 2. 3-Fold A4 Customer Booking Form */}
        <div className="bg-white rounded-[10px] border border-[#E2E8F0] shadow-xs p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-[#1E293B]/10 text-[#1E293B] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <h3 className="text-base font-black text-[#1E293B]">3-Fold A4 Booking Form</h3>
            <p className="text-xs text-[#475569]">
              Standard three-fold A4 tailoring order worksheet with customer info, garment quantities, and shop copy.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(() => {
              const activeGarments = (order.garmentQuantities || []).filter((g: any) => Number(g.quantity) > 0);
              const hasBottoms = Array.isArray((order as any).bottomWearRecords) && (order as any).bottomWearRecords.length > 0;
              const isBlouseOnly =
                activeGarments.length > 0 &&
                activeGarments.every((g: any) => {
                  const lbl = String(g.label || '').toLowerCase();
                  return lbl.includes('blouse') || lbl.includes('saree');
                }) &&
                !hasBottoms;
              return (
                <>
                  <button
                    type="button"
                    onClick={() => printCustomerBookingForm(order, buildPrintPayload().values, { hideBottomFold: true })}
                    className={`flex-1 h-9 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      isBlouseOnly
                        ? 'bg-[#1E293B] hover:bg-[#0F172A] text-white'
                        : 'border border-[#1E293B] text-[#1E293B] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Blouse &amp; Saree (No Bottom){isBlouseOnly ? ' ★' : ''}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => printCustomerBookingForm(order, buildPrintPayload().values, { hideBottomFold: false })}
                    className={`flex-1 h-9 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      !isBlouseOnly
                        ? 'bg-[#1E293B] hover:bg-[#0F172A] text-white'
                        : 'border border-[#1E293B] text-[#1E293B] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Other Dresses (With Bottom){!isBlouseOnly ? ' ★' : ''}</span>
                  </button>
                </>
              );
            })()}
            <button
              type="button"
              onClick={() => printBlankBookingForm()}
              className="h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F172A] border border-[#E2E8F0] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Blank</span>
            </button>
          </div>
        </div>

        {/* 3. Single Page Customer Receipt */}
        <div className="bg-white rounded-[10px] border border-[#E2E8F0] shadow-xs p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-[#F8FAFC] text-[#1E293B] flex items-center justify-center">
              <Printer className="w-4 h-4" />
            </div>
            <h3 className="text-base font-black text-[#1E293B]">Customer Order Receipt</h3>
            <p className="text-xs text-[#475569]">
              Single-page customer order summary &amp; billing receipt ready for handover.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsReceiptPreviewOpen(true)}
            className="w-full h-9 px-3 rounded-lg bg-[#1E293B] hover:bg-[#1E293B] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview &amp; Print Receipt</span>
          </button>
        </div>
      </div>

      {/* Department-Wise Separate Order Forms (Per Dress Type & Pant) */}
      {(order.garmentQuantities.some((g) => (Number(g.quantity) || 0) > 0) || selectedBottomWear.length > 0) && (
        <div className="bg-white rounded-[10px] border border-[#E2E8F0] shadow-xs p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2 border-b border-[#E2E8F0] pb-2">
            <div>
              <h3 className="text-sm font-black text-[#1E293B] uppercase">
                Department-Wise Separate Printouts (Per Dress Type &amp; Pant)
              </h3>
              <p className="text-[11px] text-[#475569]">
                Print a separate 3-fold form with its own sub-order number for each dress type and bottom wear for easy department tracking.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {(() => {
              const baseBill = order.customer.billNumber || order.id;
              const usedPrefixes: Record<string, number> = {};
              return order.garmentQuantities
                .filter((g) => (Number(g.quantity) || 0) > 0)
                .map((g) => {
                  const letter = (g.label.trim().match(/[A-Za-z]/)?.[0] || 'G').toUpperCase();
                  usedPrefixes[letter] = (usedPrefixes[letter] || 0) + 1;
                  const prefix = usedPrefixes[letter] > 1 ? `${letter}${usedPrefixes[letter]}` : letter;
                  const subOrderNo = `${prefix}-${baseBill}`;
                  const subOrder = {
                    ...order,
                    id: subOrderNo,
                    customer: { ...order.customer, billNumber: subOrderNo },
                    garmentQuantities: [g],
                  };
                  return (
                    <div
                      key={g.id}
                      className="p-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="text-[10px] font-black text-[#1E293B] uppercase block">
                          Order #{subOrderNo}
                        </span>
                        <span className="text-xs font-black text-[#1E293B]">
                          {g.label} (Qty: {g.quantity})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => printDedicatedDressSheet(order, subOrderNo, g.label, g.quantity, buildPrintPayload().values)}
                        className="h-8 px-3 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print</span>
                      </button>
                    </div>
                  );
                });
            })()}

            {selectedBottomWear.map((bw, idx) => {
              const baseBill = order.customer.billNumber || order.id;
              const prefix = selectedBottomWear.length > 1 ? `P${idx + 1}` : 'P';
              const subOrderNo = `${prefix}-${baseBill}`;
              const qty = bottomWearQty[bw] || 1;
              const subOrder = {
                ...order,
                id: subOrderNo,
                customer: { ...order.customer, billNumber: subOrderNo },
                garmentQuantities: [{ id: `pant-${idx}`, category: 'Bottoms / Pants', label: `${bw} (Pant)`, quantity: qty }],
                measurements: {
                  ...order.measurements,
                  notes: `${bw} (No: ${qty})`,
                },
              };
              return (
                <div
                  key={bw}
                  className="p-3 rounded-[10px] border border-[#64748B] bg-[#F8FAFC]/50 flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="text-[10px] font-black text-amber-800 uppercase block">
                      Pant Order #{subOrderNo}
                    </span>
                    <span className="text-xs font-black text-[#1E293B]">
                      {bw} (No: {qty})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => printCustomerBookingForm(subOrder)}
                    className="h-8 px-3 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Measurement Print Preview Modal */}
      <CustomerMeasurementPrintModal
        isOpen={isMeasurementPreviewOpen}
        onClose={() => setIsMeasurementPreviewOpen(false)}
        input={buildPrintPayload()}
      />

      {/* Receipt Preview Modal */}
      {isReceiptPreviewOpen && (
        <div className="fixed inset-0 z-70 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-[12px] max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-5 py-3 bg-[#1E293B] text-white flex items-center justify-between">
              <h3 className="text-sm font-black uppercase">Customer Order Receipt Preview</h3>
              <button
                type="button"
                onClick={() => setIsReceiptPreviewOpen(false)}
                className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 bg-slate-100">
              <SinglePageCustomerReceipt order={order} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
