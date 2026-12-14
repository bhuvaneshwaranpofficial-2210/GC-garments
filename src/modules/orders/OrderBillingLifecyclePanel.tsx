import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Edit3,
  FileText,
  Lock,
  Plus,
  Printer,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { printCustomerReceipt } from '../../components/print/CustomerReceiptPrint';

interface OrderBillingLifecyclePanelProps {
  orderId: string;
  onUpdated: () => void;
}

export const OrderBillingLifecyclePanel: React.FC<OrderBillingLifecyclePanelProps> = ({
  orderId,
  onUpdated,
}) => {
  const [billing, setBilling] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Additional work form
  const [addDesc, setAddDesc] = useState('');
  const [addReason, setAddReason] = useState('');
  const [addQty, setAddQty] = useState('1');
  const [addCharge, setAddCharge] = useState('');
  const [addRemarks, setAddRemarks] = useState('');

  // Stage 13 Finalize inputs
  const [taxInput, setTaxInput] = useState('0');
  const [adjInput, setAdjInput] = useState('0');
  const [discInput, setDiscInput] = useState('0');
  const [confirmFinalOpen, setConfirmFinalOpen] = useState(false);

  // Authorized revision inputs
  const [reviseOpen, setReviseOpen] = useState(false);
  const [reviseReason, setReviseReason] = useState('');
  const [reviseAdj, setReviseAdj] = useState('0');
  const [reviseDisc, setReviseDisc] = useState('0');

  // Stage 15 Dispatch Payment inputs
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'OTHER'>('CASH');
  const [payRef, setPayRef] = useState('');

  // Credit exception inputs
  const [creditOpen, setCreditOpen] = useState(false);
  const [creditReason, setCreditReason] = useState('');

  const authHeaders = (): Record<string, string> => {
    const token = localStorage.getItem('giriraj_staff_token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadBilling = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/billing-lifecycle`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Failed to load billing lifecycle');
      } else {
        setBilling(data.billing);
        const bal = Number(data.billing?.paymentSummary?.outstandingBalance ?? 0);
        setPayAmount(bal > 0 ? String(bal) : '');
        const provTax = Number(data.billing?.provisionalEstimate?.taxAmount ?? 0);
        if (provTax > 0) {
          setTaxInput(String(provTax));
        }
      }
    } catch (e: any) {
      setError(e?.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBilling();
  }, [orderId]);

  const callApi = async (url: string, method: 'POST' | 'PATCH', body: any, okMsg: string) => {
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Request failed');
        return null;
      }
      if (data.billing) {
        setBilling(data.billing);
        const bal = Number(data.billing?.paymentSummary?.outstandingBalance ?? 0);
        setPayAmount(bal > 0 ? String(bal) : '');
        const provTax = Number(data.billing?.provisionalEstimate?.taxAmount ?? 0);
        if (provTax > 0) {
          setTaxInput(String(provTax));
        }
      }
      setSuccessMsg(okMsg);
      onUpdated();
      return data;
    } catch (e: any) {
      setError(e?.message || 'Network error');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handlePrintFinal = async () => {
    if (!billing?.finalInvoice?.locked) return;
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        const orderObj = await res.json();
        printCustomerReceipt(orderObj, undefined, {
          documentMode: 'FINAL',
          finalInvoice: billing.finalInvoice,
        });
      }
    } catch {}
  };

  if (loading) {
    return <div className="py-10 text-center text-xs text-[#4A3E2D]">Loading billing lifecycle...</div>;
  }

  if (!billing) {
    return (
      <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
        {error || 'Unable to load billing lifecycle.'}
      </div>
    );
  }

  const prov = billing.provisionalEstimate;
  const addWork: any[] = billing.additionalWork || [];
  const addSummary = billing.additionalWorkSummary || { approvedTotal: 0, pendingTotal: 0, approvedCount: 0, pendingCount: 0 };
  const paySummary = billing.paymentSummary || {
    advancePaid: 0,
    otherPaymentsPaid: 0,
    totalPaid: 0,
    outstandingBalance: 0,
    paymentStatus: 'UNPAID',
    payments: [],
  };
  const finalInv = billing.finalInvoice;
  const previewFinalAmount = Math.max(
    0,
    Number(prov?.estimatedTotal || 0) +
      Number(addSummary.approvedTotal || 0) +
      (Number(taxInput) || 0) +
      (Number(adjInput) || 0) -
      (Number(discInput) || 0)
  );
  const previewOutstanding = Math.max(0, previewFinalAmount - Number(paySummary.totalPaid || 0));

  return (
    <div className="space-y-4 text-xs text-[#111827]">
      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* A. Immutable Provisional Order Estimate */}
      <div className="p-4 rounded-lg border border-amber-300 bg-amber-50/50 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-800" />
            <span className="font-bold uppercase tracking-wide text-amber-950">
              A. PROVISIONAL ORDER ESTIMATE (Original Intake)
            </span>
          </div>
          <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[10px]">
            NOT A FINAL TAX INVOICE
          </span>
        </div>
        <p className="text-[11px] text-amber-900">{prov?.notice}</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <div className="bg-white p-2.5 rounded border border-amber-200">
            <div className="text-[10px] text-[#4A3E2D] uppercase">Estimated Total</div>
            <div className="font-bold text-sm">₹{Number(prov?.estimatedTotal || 0).toLocaleString('en-IN')}</div>
          </div>
          <div className="bg-white p-2.5 rounded border border-amber-200">
            <div className="text-[10px] text-[#4A3E2D] uppercase">Initial Advance</div>
            <div className="font-bold text-sm">₹{Number(prov?.initialAdvanceReceived || 0).toLocaleString('en-IN')}</div>
          </div>
          <div className="bg-white p-2.5 rounded border border-amber-200">
            <div className="text-[10px] text-[#4A3E2D] uppercase">Estimated Balance</div>
            <div className="font-bold text-sm">₹{Number(prov?.estimatedBalance || 0).toLocaleString('en-IN')}</div>
          </div>
          <div className="bg-white p-2.5 rounded border border-amber-200">
            <div className="text-[10px] text-[#4A3E2D] uppercase">Bill / Order #</div>
            <div className="font-bold text-sm">#{prov?.billNumber || orderId}</div>
          </div>
        </div>
      </div>

      {/* B. Additional Production Work */}
      <div className="p-4 rounded-lg border border-[#CDD2D8] bg-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold uppercase tracking-wide text-[#111827]">
            B. Additional Production Work &amp; Changes
          </span>
          <span className="text-[11px] font-semibold text-[#4A3E2D]">
            Approved: <strong>₹{Number(addSummary.approvedTotal || 0).toLocaleString('en-IN')}</strong> · Pending:{' '}
            <strong>₹{Number(addSummary.pendingTotal || 0).toLocaleString('en-IN')}</strong>
          </span>
        </div>

        {!finalInv?.locked && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-lg bg-[#F8F9FA] border border-[#EFE8D8]">
            <input
              value={addDesc}
              onChange={(e) => setAddDesc(e.target.value)}
              placeholder="Additional work description (e.g., Extra Maggam embroidery) *"
              className="sm:col-span-4 px-2.5 py-1.5 rounded border border-[#CDD2D8] bg-white"
            />
            <input
              value={addReason}
              onChange={(e) => setAddReason(e.target.value)}
              placeholder="Reason for change"
              className="sm:col-span-3 px-2.5 py-1.5 rounded border border-[#CDD2D8] bg-white"
            />
            <input
              type="number"
              min={1}
              value={addQty}
              onChange={(e) => setAddQty(e.target.value)}
              placeholder="Qty"
              className="sm:col-span-1 px-2 py-1.5 rounded border border-[#CDD2D8] bg-white"
            />
            <input
              type="number"
              min={0}
              value={addCharge}
              onChange={(e) => setAddCharge(e.target.value)}
              placeholder="Charge ₹ *"
              className="sm:col-span-2 px-2.5 py-1.5 rounded border border-[#CDD2D8] bg-white"
            />
            <button
              type="button"
              disabled={busy || !addDesc.trim() || !addCharge}
              onClick={async () => {
                const res = await callApi(
                  `/api/orders/${encodeURIComponent(orderId)}/billing/additional-work`,
                  'POST',
                  {
                    description: addDesc.trim(),
                    reason: addReason.trim(),
                    quantity: Number(addQty) || 1,
                    unitCharge: Number(addCharge) || 0,
                    remarks: addRemarks.trim(),
                  },
                  'Additional work recorded as PENDING_APPROVAL.'
                );
                if (res) {
                  setAddDesc('');
                  setAddReason('');
                  setAddQty('1');
                  setAddCharge('');
                  setAddRemarks('');
                }
              }}
              className="sm:col-span-2 px-3 py-1.5 rounded bg-[#1A1710] text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        )}

        {addWork.length === 0 ? (
          <p className="text-[#4A3E2D] text-[11px]">No additional production work recorded.</p>
        ) : (
          <div className="space-y-2">
            {addWork.map((item) => (
              <div key={item.id} className="p-2.5 rounded border border-[#EFE8D8] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-[#111827]">
                    {item.description} (Qty {item.quantity} × ₹{item.unitCharge} = ₹{item.totalCharge})
                  </div>
                  <div className="text-[11px] text-[#4A3E2D]">
                    Status: <strong>{item.approvalStatus}</strong> · By {item.recordedBy}
                    {item.reason ? ` · Reason: ${item.reason}` : ''}
                  </div>
                </div>
                {!finalInv?.locked && (
                  <div className="flex items-center gap-1.5">
                    {item.approvalStatus !== 'APPROVED' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void callApi(
                            `/api/orders/${encodeURIComponent(orderId)}/billing/additional-work/${encodeURIComponent(item.id)}`,
                            'PATCH',
                            { approvalStatus: 'APPROVED', approvalMethod: 'CUSTOMER_CONFIRMED' },
                            `Approved "${item.description}".`
                          )
                        }
                        className="px-2.5 py-1 rounded bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                      >
                        Approve
                      </button>
                    )}
                    {item.approvalStatus !== 'REJECTED' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void callApi(
                            `/api/orders/${encodeURIComponent(orderId)}/billing/additional-work/${encodeURIComponent(item.id)}`,
                            'PATCH',
                            { approvalStatus: 'REJECTED' },
                            `Rejected "${item.description}".`
                          )
                        }
                        className="px-2.5 py-1 rounded bg-red-100 text-red-900 border border-red-300 font-bold text-[11px] cursor-pointer"
                      >
                        Reject
                      </button>
                    )}
                    {item.approvalStatus !== 'CANCELLED' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void callApi(
                            `/api/orders/${encodeURIComponent(orderId)}/billing/additional-work/${encodeURIComponent(item.id)}`,
                            'PATCH',
                            { approvalStatus: 'CANCELLED' },
                            `Cancelled "${item.description}".`
                          )
                        }
                        className="px-2.5 py-1 rounded bg-[#F5EBD0] text-[#080808] border border-[#EFE8D8] font-bold text-[11px] cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* C. Stage 13 Final Billing */}
      <div className="p-4 rounded-lg border border-[#1A1710] bg-[#FFFDF7] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#1A1710]" />
            <span className="font-bold uppercase tracking-wide text-[#111111]">
              C. Stage 13 — Final Billing &amp; Summary
            </span>
          </div>
          {finalInv?.locked && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-100 border border-emerald-300 text-emerald-900 font-bold text-[11px]">
              <Lock className="w-3 h-3" />
              <span>Locked · {finalInv.finalInvoiceNumber}</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="bg-white p-2.5 rounded border border-[#EFE8D8]">
            <div className="text-[10px] text-[#4A3E2D] uppercase">Original Estimate</div>
            <div className="font-bold">₹{Number(prov?.estimatedTotal || 0).toLocaleString('en-IN')}</div>
          </div>
          <div className="bg-white p-2.5 rounded border border-[#EFE8D8]">
            <div className="text-[10px] text-[#4A3E2D] uppercase">+ Approved Add-ons</div>
            <div className="font-bold">₹{Number(finalInv ? finalInv.approvedAdditionalTotal : addSummary.approvedTotal).toLocaleString('en-IN')}</div>
          </div>
          <div className="bg-white p-2.5 rounded border border-[#EFE8D8]">
            <div className="text-[10px] text-[#4A3E2D] uppercase">Final Invoice Total</div>
            <div className="font-bold text-sm text-[#111111]">
              ₹{Number(finalInv ? finalInv.finalInvoiceAmount : previewFinalAmount).toLocaleString('en-IN')}
            </div>
          </div>
          <div className="bg-white p-2.5 rounded border border-[#EFE8D8]">
            <div className="text-[10px] text-[#4A3E2D] uppercase">Outstanding Balance</div>
            <div className="font-bold text-sm text-red-900">
              ₹{Number(finalInv ? paySummary.outstandingBalance : previewOutstanding).toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {!finalInv?.locked ? (
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-[#4A3E2D] uppercase mb-1">Applicable Tax (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={taxInput}
                  onChange={(e) => setTaxInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[#CDD2D8] bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#4A3E2D] uppercase mb-1">Adjustments (₹)</label>
                <input
                  type="number"
                  value={adjInput}
                  onChange={(e) => setAdjInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[#CDD2D8] bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#4A3E2D] uppercase mb-1">Final Discount (-₹)</label>
                <input
                  type="number"
                  min={0}
                  value={discInput}
                  onChange={(e) => setDiscInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[#CDD2D8] bg-white"
                />
              </div>
            </div>

            {!confirmFinalOpen ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmFinalOpen(true)}
                className="px-4 py-2 rounded-lg bg-[#1A1710] text-white font-bold cursor-pointer"
              >
                Prepare &amp; Confirm Final Invoice
              </button>
            ) : (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 space-y-2">
                <p className="font-semibold text-amber-950">
                  Please review the final invoice. This amount includes the original order requirements and all approved additional work completed during production. The outstanding balance is payable at the time of dispatch.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const res = await callApi(
                        `/api/orders/${encodeURIComponent(orderId)}/billing/finalize-invoice`,
                        'POST',
                        {
                          taxAmount: Number(taxInput) || 0,
                          adjustments: Number(adjInput) || 0,
                          discount: Number(discInput) || 0,
                          idempotencyKey: `FIN-${orderId}-${Date.now()}`,
                        },
                        'Final Invoice generated and locked.'
                      );
                      if (res) setConfirmFinalOpen(false);
                    }}
                    className="px-4 py-1.5 rounded bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    Confirm &amp; Lock Final Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmFinalOpen(false)}
                    className="px-3 py-1.5 rounded bg-white border border-[#CDD2D8] font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handlePrintFinal()}
              className="px-3.5 py-1.5 rounded-lg bg-[#571B2A] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Final Invoice</span>
            </button>
            <button
              type="button"
              onClick={() => setReviseOpen((v) => !v)}
              className="px-3.5 py-1.5 rounded-lg bg-white border border-[#CDD2D8] font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Authorized Revision (v{finalInv.version})</span>
            </button>
          </div>
        )}

        {reviseOpen && finalInv?.locked && (
          <div className="p-3 rounded-lg bg-white border border-[#CDD2D8] space-y-2">
            <input
              value={reviseReason}
              onChange={(e) => setReviseReason(e.target.value)}
              placeholder="Mandatory revision reason *"
              className="w-full px-2.5 py-1.5 rounded border border-[#CDD2D8]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={reviseAdj}
                onChange={(e) => setReviseAdj(e.target.value)}
                placeholder="Adjustments (₹)"
                className="px-2.5 py-1.5 rounded border border-[#CDD2D8]"
              />
              <input
                type="number"
                min={0}
                value={reviseDisc}
                onChange={(e) => setReviseDisc(e.target.value)}
                placeholder="Discount (₹)"
                className="px-2.5 py-1.5 rounded border border-[#CDD2D8]"
              />
            </div>
            <button
              type="button"
              disabled={busy || !reviseReason.trim()}
              onClick={async () => {
                const res = await callApi(
                  `/api/orders/${encodeURIComponent(orderId)}/billing/revise-invoice`,
                  'POST',
                  {
                    reason: reviseReason.trim(),
                    adjustments: Number(reviseAdj) || 0,
                    discount: Number(reviseDisc) || 0,
                  },
                  'Final Invoice revised with audit history preserved.'
                );
                if (res) {
                  setReviseOpen(false);
                  setReviseReason('');
                }
              }}
              className="px-3.5 py-1.5 rounded bg-[#1A1710] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              Save Authorized Revision
            </button>
          </div>
        )}
      </div>

      {/* D. Stage 14 & Stage 15 Dispatch Payment Collection */}
      <div className="p-4 rounded-lg border border-[#CDD2D8] bg-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#111111]" />
            <span className="font-bold uppercase tracking-wide text-[#111827]">
              D. Stage 14/15 — Payment Status &amp; Dispatch Collection
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded bg-[#FFFDF7] border border-[#EFE8D8] font-bold">
            Status: {paySummary.paymentStatus}
          </span>
        </div>

        <div className="text-[11px] text-[#4A3E2D]">
          Advance Paid: <strong>₹{Number(paySummary.advancePaid || 0).toLocaleString('en-IN')}</strong> · Subsequent/Dispatch Paid:{' '}
          <strong>₹{Number(paySummary.otherPaymentsPaid || 0).toLocaleString('en-IN')}</strong> · Outstanding:{' '}
          <strong className="text-red-900">₹{Number(paySummary.outstandingBalance || 0).toLocaleString('en-IN')}</strong>
        </div>

        {Number(paySummary.outstandingBalance || 0) > 0 && (
          <div className="p-3 rounded-lg bg-[#F8F9FA] border border-[#CDD2D8] space-y-2">
            <div className="font-semibold text-[#111111]">
              Payment Due at Dispatch — Please settle the outstanding invoice balance at the time of collection or dispatch.
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="number"
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Amount ₹"
                className="px-2.5 py-1.5 rounded border border-[#CDD2D8] bg-white"
              />
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as any)}
                className="px-2.5 py-1.5 rounded border border-[#CDD2D8] bg-white"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="OTHER">Other</option>
              </select>
              <input
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Reference (optional)"
                className="px-2.5 py-1.5 rounded border border-[#CDD2D8] bg-white"
              />
              <button
                type="button"
                disabled={busy || !payAmount || Number(payAmount) <= 0}
                onClick={() =>
                  void callApi(
                    `/api/orders/${encodeURIComponent(orderId)}/billing/dispatch-payment`,
                    'POST',
                    {
                      amount: Number(payAmount),
                      paymentMethod: payMethod,
                      transactionReference: payRef.trim(),
                      idempotencyKey: `DISP-PAY-${orderId}-${Date.now()}`,
                    },
                    'Dispatch payment recorded and receipt generated.'
                  )
                }
                className="px-3 py-1.5 rounded bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                Collect &amp; Receipt
              </button>
            </div>

            {!billing.creditException?.authorized && (
              <div>
                <button
                  type="button"
                  onClick={() => setCreditOpen((v) => !v)}
                  className="text-[11px] font-bold text-[#571B2A] underline cursor-pointer inline-flex items-center gap-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Authorize Credit Dispatch Exception</span>
                </button>
                {creditOpen && (
                  <div className="mt-2 flex gap-2">
                    <input
                      value={creditReason}
                      onChange={(e) => setCreditReason(e.target.value)}
                      placeholder="Credit authorization reason *"
                      className="flex-1 px-2.5 py-1.5 rounded border border-[#CDD2D8] bg-white"
                    />
                    <button
                      type="button"
                      disabled={busy || !creditReason.trim()}
                      onClick={async () => {
                        const res = await callApi(
                          `/api/orders/${encodeURIComponent(orderId)}/billing/credit-exception`,
                          'POST',
                          { reason: creditReason.trim() },
                          'Authorized credit dispatch exception recorded.'
                        );
                        if (res) {
                          setCreditOpen(false);
                          setCreditReason('');
                        }
                      }}
                      className="px-3 py-1.5 rounded bg-[#1A1710] text-white font-bold cursor-pointer disabled:opacity-50"
                    >
                      Approve Credit
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {(billing.receipts || []).length > 0 && (
          <div className="text-[11px] space-y-1">
            <div className="font-bold text-[#111827]">Generated Receipts:</div>
            {(billing.receipts || []).map((r: any) => (
              <div key={r.receiptNumber} className="px-2.5 py-1.5 rounded bg-emerald-50 border border-emerald-200 flex justify-between">
                <span>
                  <strong>{r.receiptNumber}</strong> · {r.paymentMethod} {r.transactionReference ? `(${r.transactionReference})` : ''}
                </span>
                <strong>₹{Number(r.amount || 0).toLocaleString('en-IN')}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
