import React, { useState } from 'react';
import { useOrder } from '../context/OrderContext';
import { Order, GarmentSpecification } from '../types/order';
import { OrderTypeBadge } from './OrderTypeBadge';
import { OrderSummaryStrip } from './OrderSummaryStrip';
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY } from '../utils/dateFormat';
import { getGarmentSpecBadges } from '../data/garmentSpecifications';
import { generateStatusWhatsAppMessage, sendWhatsAppNotification } from '../services/whatsappService';
import { getAuthHeaders } from '../services/api';
import { printCustomerReceipt } from './print/CustomerReceiptPrint';
import {
  X,
  Printer,
  MessageSquare,
  Calendar,
  Phone,
  User,
  Scissors,
  Layers,
  CreditCard,
  IndianRupee,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  MapPin,
  ExternalLink,
  Tag,
  ChevronDown,
  ChevronUp,
  Check
} from 'lucide-react';

import { OrderReferenceImageSection } from './OrderReferenceImageSection';
import { buildDynamicMeasurementPlan } from '../data/dynamicMeasurementEngine';

interface OrderDetailModalProps {
  order: Order | null;
  onClose: () => void;
  onOpenCutting?: (order: Order) => void;
  onOpenStitching?: (order: Order) => void;
}

type DetailTab = 'OVERVIEW' | 'MEASUREMENTS' | 'GARMENTS' | 'MATERIALS' | 'BILLING' | 'TIMELINE';

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({
  order,
  onClose,
  onOpenCutting,
  onOpenStitching
}) => {
  if (!order) return null;

  const { openWhatsAppModal, updateOrderReferenceImages, fetchOrderById } = useOrder();
  const [activeTab, setActiveTab] = useState<DetailTab>('OVERVIEW');
  const [whatsAppSent, setWhatsAppSent] = useState(false);
  const [selectedGarmentLabel, setSelectedGarmentLabel] = useState<string | null>(null);
  const [workflowStages, setWorkflowStages] = useState<any[]>([]);
  const [loadingWorkflow, setLoadingWorkflow] = useState(false);
  const [busyStageId, setBusyStageId] = useState<string | null>(null);
  const [workflowError, setWorkflowError] = useState<string | null>(null);
  const [stageNotes, setStageNotes] = useState<Record<string, string>>({});

  const loadOrderWorkflow = React.useCallback(async () => {
    if (!order?.id) return;
    setLoadingWorkflow(true);
    setWorkflowError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/workflow`, {
        credentials: 'include',
        cache: 'no-store',
        headers: getAuthHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setWorkflowError(json.error || 'Failed to load 15-stage workflow');
        return;
      }
      const stages = Array.isArray(json?.workflow?.stages) ? json.workflow.stages : [];
      setWorkflowStages(stages);
    } catch {
      setWorkflowError('Network error loading 15-stage workflow');
    } finally {
      setLoadingWorkflow(false);
    }
  }, [order?.id]);

  const handleToggleGarmentChip = (label: string) => {
    if (selectedGarmentLabel === label) {
      setSelectedGarmentLabel(null);
      return;
    }
    setSelectedGarmentLabel(label);
    if (workflowStages.length === 0) {
      loadOrderWorkflow();
    }
  };

  const handleCompleteStage = async (stageId: string) => {
    if (!order?.id || !selectedGarmentLabel) return;
    setBusyStageId(stageId);
    setWorkflowError(null);
    try {
      const rawNote = (stageNotes[stageId] || '').trim();
      const notes = rawNote ? `[${selectedGarmentLabel}] ${rawNote}` : `[${selectedGarmentLabel}] Work done`;
      const res = await fetch(
        `/api/orders/${encodeURIComponent(order.id)}/workflow/complete-stage`,
        {
          method: 'POST',
          credentials: 'include',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
          body: JSON.stringify({ stageId, notes }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setWorkflowError(json.error || 'Failed to mark stage as completed');
        return;
      }
      setStageNotes((prev) => ({ ...prev, [stageId]: '' }));
      await loadOrderWorkflow();
    } catch {
      setWorkflowError('Network error updating stage');
    } finally {
      setBusyStageId(null);
    }
  };

  React.useEffect(() => {
    if (order?.id) {
      fetchOrderById(order.id);
    }
  }, [order?.id, fetchOrderById]);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const customer = order.customer;
  const billing = order.billing;
  const meas = order.measurements;
  const cutting = order.cuttingDetails;
  const stitching = order.stitchingDetails;

  const handleSendWhatsAppUpdate = () => {
    openWhatsAppModal(order);
  };

  // Determine stage progress
  const isCuttingCompleted = cutting?.status === 'CUTTING_COMPLETED' || order.status === 'CUTTING_COMPLETED' || order.status === 'IN_STITCHING' || order.status === 'READY_FOR_TRIAL';
  const isStitchingStarted = order.status === 'IN_STITCHING' || order.status === 'READY_FOR_TRIAL' || order.garmentSpecs.some(g => g.stitchingDetails?.status && g.stitchingDetails.status !== 'WAITING_FOR_STITCHING');
  const isReadyForQc = order.status === 'READY_FOR_TRIAL' || order.garmentSpecs.every(g => g.stitchingDetails?.status === 'READY_FOR_QC');

  return (
    <div className="fixed inset-0 z-60 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto">
      <div className="bg-white w-full max-w-5xl rounded-[12px] shadow-2xl border border-[#EFE8D8] overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Top Header Banner */}
        <div className="relative bg-[#111111] text-white px-6 py-4 pr-14 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1A1710]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-[8px] bg-[#D6B66B] text-[#080808] flex items-center justify-center font-bold shadow-2xs shrink-0">
              <Scissors className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xl sm:text-2xl font-bold tracking-tight">#{order.id}</span>
                <OrderTypeBadge type={order.cuttingOrderType} showUnclassified variant="dark" size="sm" />
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-[6px] uppercase tracking-wider ${
                  order.status === 'CUTTING_COMPLETED' || order.status === 'READY_FOR_TRIAL' ? 'bg-emerald-600 text-white' :
                  order.status === 'IN_CUTTING' || order.status === 'IN_STITCHING' ? 'bg-[#D6B66B] text-[#080808]' :
                  order.status === 'ON_HOLD' ? 'bg-red-600 text-white' :
                  'bg-[#1A1710] text-[#F5EBD0]'
                }`}>
                  {order.status.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="text-xs text-[#F5EBD0] font-medium mt-0.5">
                Customer: <strong>{customer.customerName}</strong> • +91 {customer.primaryPhone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleSendWhatsAppUpdate}
              className="h-8 px-3 rounded-[7px] bg-[#1A1710] hover:bg-[#111111] border border-[#D6B66B] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              title="Send live WhatsApp update to customer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
              <span>{whatsAppSent ? 'Update Sent' : 'WhatsApp Status'}</span>
            </button>

            <button
              type="button"
              onClick={() => printCustomerReceipt(order)}
              className="h-8 px-3 rounded-[7px] bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 border border-white/20 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Chit</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-3 right-3 w-8 h-8 rounded-[7px] bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick-Jump Section Bar (Single-Page View) */}
        <div className="bg-[#F5EBD0] border-b border-[#EFE8D8] px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto text-xs font-black">
          {[
            { id: 'OVERVIEW', anchor: 'odm-overview', label: '1. Overview & Photos' },
            { id: 'MEASUREMENTS', anchor: 'odm-measurements', label: '2. Body Measurements' },
            { id: 'GARMENTS', anchor: 'odm-garments', label: `3. Garments (${order.garmentSpecs.length})` },
            { id: 'MATERIALS', anchor: 'odm-materials', label: '4. Fabric Checklist' },
            { id: 'BILLING', anchor: 'odm-billing', label: '5. Billing & Advance' },
            { id: 'TIMELINE', anchor: 'odm-timeline', label: '6. Production Timeline' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id as DetailTab);
                const el = document.getElementById(tab.anchor);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`px-3 py-1.5 rounded-[6px] whitespace-nowrap transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-[#1A1710] shadow-sm border border-[#EFE8D8]'
                  : 'text-[#4A3E2D] hover:text-[#111111] hover:bg-white/60'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Modal Scrollable Content (Single Page — All Details & Images) */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-8 text-[#111111]">
          <OrderSummaryStrip order={order} compact />
          
          {/* SECTION 1: EXECUTIVE OVERVIEW & REFERENCE IMAGES */}
          <section id="odm-overview" className="space-y-6">
            <div className="space-y-6">
              
              {/* Top Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-[#FFFDF7] p-4 rounded-[8px] border border-[#EFE8D8]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[#4A3E2D] font-bold uppercase text-[10px] block">Customer</span>
                    {customer.customerIntakeType && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                          customer.customerIntakeType === 'EXISTING'
                            ? 'bg-[#EEF2FF] text-[#1E3A8A]'
                            : 'bg-[#ECFDF5] text-[#065F46]'
                        }`}
                      >
                        {customer.customerIntakeType === 'EXISTING' ? 'Existing' : 'New'}
                      </span>
                    )}
                  </div>
                  <strong className="text-base font-black text-[#111111] block mt-0.5">
                    {customer.customerName}
                    {customer.nickname ? (
                      <span className="text-xs font-bold text-[#8F702E] ml-1.5">({customer.nickname})</span>
                    ) : null}
                  </strong>
                  <span className="text-xs text-[#4A3E2D] font-semibold">{customer.relationshipType} {customer.fatherName || customer.husbandName || 'N/A'}</span>
                </div>

                <div className="bg-[#FFFDF7] p-4 rounded-[8px] border border-[#EFE8D8]">
                  <span className="text-[#4A3E2D] font-bold uppercase text-[10px] block">Contact Phone</span>
                  <strong className="text-base font-black text-[#1A1710] block mt-0.5">+91 {customer.primaryPhone}</strong>
                  <span className="text-xs text-[#4A3E2D] font-semibold">{customer.secondaryPhone ? `Alt: ${customer.secondaryPhone}` : 'No alternate'}</span>
                </div>

                <div className="bg-[#FFFDF7] p-4 rounded-[8px] border border-[#EFE8D8]">
                  <span className="text-[#4A3E2D] font-bold uppercase text-[10px] block">Delivery Target</span>
                  <strong className="text-base font-black text-red-600 block mt-0.5">{billing.dueDate ? formatDateDDMMYYYY(billing.dueDate) : 'Standard Schedule'}</strong>
                  <span className="text-xs font-bold text-[#4A3E2D] uppercase">Priority: {billing.priority}</span>
                </div>

                <div className="bg-[#FFFDF7] p-4 rounded-[8px] border border-[#EFE8D8]">
                  <span className="text-[#4A3E2D] font-bold uppercase text-[10px] block">Balance Due</span>
                  <strong className="text-base font-black text-[#111111] block mt-0.5">₹{billing.balanceAmount.toLocaleString('en-IN')}</strong>
                  <span className="text-xs text-[#1A1710] font-bold">Advance: ₹{billing.advanceAmount.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Delivery Address Card */}
              <div className="bg-white p-4 rounded-[8px] border border-[#EFE8D8] flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#1A1710] flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="text-sm font-black text-[#111111] block">Delivery Address:</strong>
                  <p className="text-xs text-[#4A3E2D] font-medium mt-0.5">
                    {customer.fullAddress || 'Not provided'}{customer.areaLocation ? ` • ${customer.areaLocation}` : ''}
                  </p>
                </div>
              </div>

              {/* Order Special Instructions / Notes */}
              {order.measurements?.notes && String(order.measurements.notes).trim() !== '' && (
                <div className="bg-[#FFFDF7] p-4 rounded-[8px] border border-[#D6B66B]/60">
                  <strong className="text-xs font-black uppercase tracking-wider text-[#8F702E] block">
                    Special Instructions / Intake Notes:
                  </strong>
                  <p className="text-xs text-[#111111] font-semibold mt-1 whitespace-pre-wrap">
                    {order.measurements.notes}
                  </p>
                </div>
              )}

              {/* Ordered Garments Summary (Grouped by Garment Type) */}
              {(() => {
                const activeQtyItems = (order.garmentQuantities || []).filter((g) => (Number(g.quantity) || 0) > 0);
                const groupedRows: Array<{ label: string; quantity: number }> =
                  activeQtyItems.length > 0
                    ? activeQtyItems.map((g) => ({ label: g.label || g.category, quantity: Number(g.quantity) || 0 }))
                    : Array.from(
                        (order.garmentSpecs || []).reduce((acc, spec) => {
                          const key = spec.category || 'Garment';
                          acc.set(key, (acc.get(key) || 0) + 1);
                          return acc;
                        }, new Map<string, number>()).entries()
                      ).map(([label, quantity]) => ({ label, quantity }));
                const totalPieces = groupedRows.reduce((s, r) => s + r.quantity, 0);
                const completedStageCount = workflowStages.filter((s) => s.status === 'COMPLETED').length;
                return (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h4 className="text-xs font-black uppercase text-[#4A3E2D] tracking-wider">
                        Ordered Garments Summary ({totalPieces} Pieces):
                      </h4>
                      <span className="text-[11px] font-semibold text-[#4A3E2D]">
                        Click a garment to view &amp; mark 15-stage workdone
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {groupedRows.map((row, idx) => {
                        const isActive = selectedGarmentLabel === row.label;
                        return (
                          <button
                            key={`${row.label}-${idx}`}
                            type="button"
                            onClick={() => handleToggleGarmentChip(row.label)}
                            aria-expanded={isActive}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border text-xs font-bold transition-all cursor-pointer ${
                              isActive
                                ? 'bg-[#1A1710] text-white border-[#1A1710] shadow-xs'
                                : 'border-[#EFE8D8] bg-[#FFFDF7] text-[#111111] hover:border-[#B89545]'
                            }`}
                          >
                            <span>{row.label}</span>
                            <span className={`font-black ${isActive ? 'text-[#D6B66B]' : 'text-[#8F702E]'}`}>
                              &times; {row.quantity}
                            </span>
                            {isActive ? (
                              <ChevronUp className="w-3.5 h-3.5 ml-0.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 ml-0.5 opacity-60" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selectedGarmentLabel && (
                      <div className="rounded-[10px] border border-[#D6B66B] bg-[#FAF4EB] overflow-hidden">
                        <div className="px-4 py-2.5 bg-[#1A1710] text-white flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wide">
                            <span>{selectedGarmentLabel} — 15-Stage Workdone</span>
                            {workflowStages.length > 0 && (
                              <span className="px-2 py-0.5 rounded bg-white/15 text-[#D6B66B] text-[10px]">
                                {completedStageCount} / {workflowStages.length} Done
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedGarmentLabel(null)}
                            className="text-xs font-bold text-[#F5EBD0] hover:text-white cursor-pointer"
                          >
                            Close
                          </button>
                        </div>

                        {workflowError && (
                          <div className="px-4 py-2 bg-red-50 border-b border-red-200 text-xs font-semibold text-red-700">
                            {workflowError}
                          </div>
                        )}

                        <div className="max-h-72 overflow-y-auto divide-y divide-[#F5EBD0] bg-white">
                          {loadingWorkflow && workflowStages.length === 0 ? (
                            <div className="px-4 py-4 text-xs text-[#4A3E2D] font-semibold">
                              Loading 15-stage production workflow...
                            </div>
                          ) : workflowStages.length === 0 ? (
                            <div className="px-4 py-4 text-xs text-[#4A3E2D] font-semibold">
                              No production workflow stages available.
                            </div>
                          ) : (
                            workflowStages.map((stage: any, sIdx: number) => {
                              const isDone = stage.status === 'COMPLETED';
                              const isBusy = busyStageId === stage.id;
                              return (
                                <div
                                  key={stage.id || sIdx}
                                  className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="font-black text-[#1A1710]">
                                        {stage.index || sIdx + 1}. {stage.name}
                                      </span>
                                      <span className="text-[10px] font-bold uppercase text-[#4A3E2D] bg-[#FFFDF7] px-1.5 py-0.5 rounded border border-[#EFE8D8]">
                                        {stage.department}
                                      </span>
                                    </div>
                                    {stage.notes && (
                                      <div className="text-[11px] text-[#4A3E2D] mt-0.5 truncate">
                                        Note: {stage.notes}
                                      </div>
                                    )}
                                  </div>

                                  {isDone ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 border border-emerald-300 text-emerald-800 text-[11px] font-bold shrink-0">
                                      <Check className="w-3 h-3 stroke-[3]" />
                                      <span>Done{stage.completedBy ? ` · ${stage.completedBy}` : ''}</span>
                                    </span>
                                  ) : (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <input
                                        type="text"
                                        value={stageNotes[stage.id] || ''}
                                        onChange={(e) =>
                                          setStageNotes((prev) => ({ ...prev, [stage.id]: e.target.value }))
                                        }
                                        placeholder="Add note (optional)..."
                                        className="w-44 px-2 py-1 rounded border border-[#EFE8D8] text-xs bg-[#FAF4EB] text-[#111111] focus:outline-none focus:border-[#1A1710]"
                                      />
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleCompleteStage(stage.id)}
                                        className="px-2.5 py-1 rounded bg-[#111111] hover:bg-[#1A1710] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                      >
                                        {isBusy ? 'Saving...' : 'Mark Done'}
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* CUSTOMER REFERENCE IMAGES */}
              <OrderReferenceImageSection
                order={order}
                onImagesChange={(updater) => updateOrderReferenceImages(order.id, updater)}
                title="CUSTOMER REFERENCE IMAGES"
                subtitle="Design reference photos stored in Backblaze B2 & MariaDB Media Vault. Click any thumbnail for full-size zoom preview."
              />

            </div>
          </section>

          {/* SECTION 2: MEASUREMENTS */}
          <section id="odm-measurements" className="pt-6 border-t-2 border-[#EFE8D8] space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-[#1A1710]">2. Body Measurements</h3>
          {(() => {
            const measPlan = buildDynamicMeasurementPlan(order.cuttingOrderType, order.garmentQuantities || []);
            const getCfVal = (keys: string[]) => {
              const cfs = meas.customFields || [];
              for (const k of keys) {
                const found = cfs.find((f) => f.code === k || f.id === k);
                if (found) {
                  const v =
                    found.note !== undefined && found.note !== ''
                      ? String(found.note)
                      : found.value !== '' && found.value !== undefined
                        ? String(found.value)
                        : '';
                  if (v) return v;
                }
              }
              return '';
            };

            return (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2">
                  <h4 className="text-sm font-black uppercase text-[#111111] tracking-wider">
                    Customer Tailoring Specifications ({meas.unit === 'cm' ? 'CM' : '"'})
                  </h4>
                  <span className="text-xs font-bold text-[#4A3E2D]">
                    Unit: {meas.unit === 'in' ? 'Inches (")' : 'Centimetres (cm)'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 text-center">
                  {measPlan.bodyMeasurements.map((m) => {
                    const rawVal = (meas as any)[m.orderField];
                    const display =
                      rawVal !== undefined && rawVal !== ''
                        ? String(rawVal)
                        : getCfVal([m.key, m.code, ...(m.legacyKeys || [])]);
                    return (
                      <div key={m.key} className="bg-[#FFFDF7] p-3 rounded-[8px] border border-[#EFE8D8]">
                        <span className="text-[10px] font-bold text-[#4A3E2D] uppercase block">
                          {m.code}. {m.label}
                        </span>
                        <strong className="text-xl font-black text-[#111111] block mt-0.5">
                          {display ? `${display} ${meas.unit === 'cm' ? 'cm' : '"'}` : '—'}
                        </strong>
                      </div>
                    );
                  })}
                </div>

                {measPlan.garmentHeightFields.length > 0 && (
                  <div className="space-y-2">
                    <h5 className="text-xs font-black uppercase text-[#1A1710] tracking-wider">
                      Garment-Specific Height
                    </h5>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                      {measPlan.garmentHeightFields.map((hf) => {
                        const val = getCfVal(
                          hf.fallbackRefKey ? [hf.key, hf.fallbackRefKey] : [hf.key]
                        );
                        return (
                          <div
                            key={hf.key}
                            className={`p-3 rounded-[8px] border ${
                              hf.isFullHeight
                                ? 'bg-amber-50/70 border-amber-300'
                                : 'bg-[#FFFDF7] border-[#EFE8D8]'
                            }`}
                          >
                            <span className="text-[10px] font-bold text-[#4A3E2D] uppercase block">
                              {hf.label}
                            </span>
                            <strong className="text-xl font-black text-[#111111] block mt-0.5">
                              {val ? `${val} ${meas.unit === 'cm' ? 'cm' : '"'}` : '—'}
                            </strong>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {measPlan.skirtLengthFields.length > 0 && (
                  <div className="space-y-2">
                    <h5 className="text-xs font-black uppercase text-[#1A1710] tracking-wider">
                      Skirt Length (Customer Specified)
                    </h5>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                      {measPlan.skirtLengthFields.map((sf) => {
                        const val = getCfVal([sf.key]);
                        return (
                          <div key={sf.key} className="bg-[#FFFDF7] p-3 rounded-[8px] border border-[#EFE8D8]">
                            <span className="text-[10px] font-bold text-[#4A3E2D] uppercase block">
                              {sf.label}
                            </span>
                            <strong className="text-xl font-black text-[#111111] block mt-0.5">
                              {val ? `${val} ${meas.unit === 'cm' ? 'cm' : '"'}` : '—'}
                            </strong>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {measPlan.includeSleeves && (
                  <div className="space-y-2">
                    <h5 className="text-xs font-black uppercase text-[#1A1710] tracking-wider">
                      Sleeve Categories (SL1–SL5)
                    </h5>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                      {measPlan.sleeveMeasurements.map((s) => {
                        const val = getCfVal([s.key, s.code, ...(s.legacyKeys || [])]);
                        return (
                          <div key={s.code} className="bg-[#FFFDF7] p-3 rounded-[8px] border border-[#EFE8D8]">
                            <span className="text-[10px] font-bold text-[#4A3E2D] uppercase block">
                              {s.code} · {s.label}
                            </span>
                            <strong className="text-lg font-black text-[#111111] block mt-0.5">
                              {val ? `${val} ${meas.unit === 'cm' ? 'cm' : '"'}` : '—'}
                            </strong>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {meas.notes && (
                  <div className="p-3.5 rounded-[8px] bg-[#FFFDF7] border border-[#4A3E2D] text-xs text-amber-900 font-semibold">
                    <strong>Measurement Fitting Notes:</strong> {meas.notes}
                  </div>
                )}
              </div>
            );
          })()}
          </section>

          {/* SECTION 3: GARMENTS, SPECIFICATIONS & PHOTOS */}
          <section id="odm-garments" className="pt-6 border-t-2 border-[#EFE8D8] space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-[#1A1710]">
              3. Garments, Specifications &amp; Photos ({order.garmentSpecs.length})
            </h3>
            <div className="space-y-4">
              {order.garmentSpecs.map((spec, idx) => (
                <div key={spec.id || idx} className="bg-white rounded-[8px] border-2 border-[#EFE8D8] p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-[6px] bg-[#1A1710] text-white flex items-center justify-center font-black text-xs">
                        {idx + 1}
                      </span>
                      <strong className="text-base font-black text-[#1A1710]">
                        {spec.title || `${spec.category} 0${idx + 1}`}
                      </strong>
                    </div>
                    <span className="text-xs font-bold text-[#4A3E2D] uppercase">{spec.category}</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    {getGarmentSpecBadges(spec).map((sb, sbIdx) => (
                      <div key={sbIdx} className="bg-[#FFFDF7] p-2.5 rounded-[8px] border border-[#EFE8D8]">
                        <span className="text-[10px] font-bold text-[#8F702E] uppercase block">{sb.label}</span>
                        <strong className="text-[#111111] font-bold block mt-0.5">{sb.value}</strong>
                      </div>
                    ))}
                  </div>

                  {Array.isArray(spec.referenceImages) && spec.referenceImages.length > 0 && (
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      {spec.referenceImages.map((img: any, imgIdx: number) => (
                        <a
                          key={img.id || imgIdx}
                          href={img.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block w-24 h-24 rounded-[8px] overflow-hidden border-2 border-[#D6B66B]/60 bg-[#FAF4EB] hover:border-[#080808] transition-colors"
                          title={img.title || `${spec.title} photo ${imgIdx + 1}`}
                        >
                          <img
                            src={img.url}
                            alt={img.title || `${spec.title} photo ${imgIdx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}

                  {spec.customerInstructions && (
                    <div className="p-3 rounded-[8px] bg-[#FAF4EB] border border-[#D6B66B]/60 text-xs text-[#4A3E2D] font-bold">
                      Customer Note: {spec.customerInstructions}
                    </div>
                  )}

                  {spec.tailorInstructions && (
                    <div className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#4A3E2D] text-xs text-amber-900 font-bold">
                      Directives: {spec.tailorInstructions}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* SECTION 4: MATERIALS */}
          <section id="odm-materials" className="pt-6 border-t-2 border-[#EFE8D8] space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-[#1A1710]">4. Fabric &amp; Material Checklist</h3>
            <div className="space-y-4">
              <h4 className="text-xs font-black uppercase text-[#4A3E2D] tracking-wider">
                Workshop Material Receipt Checklist:
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Customer Provided Fabric', status: cutting?.materialsCheck.customerMaterial || 'Received' },
                  { label: 'Shop Provided Fabric', status: cutting?.materialsCheck.shopMaterial || 'Received' },
                  { label: 'Lining Material (2x2 / Cotton)', status: cutting?.materialsCheck.liningMaterial || 'Received' },
                  { label: 'Two-by-Two Material', status: cutting?.materialsCheck.twoByTwoMaterial || 'Not Required' },
                  { label: 'Trims, Zips & Hooks', status: cutting?.materialsCheck.otherMaterials || 'Received' },
                ].map((mat, idx) => (
                  <div key={idx} className="p-3.5 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#111111]">{mat.label}</span>
                    <span className={`text-xs font-black uppercase px-2.5 py-0.5 rounded-md ${
                      mat.status === 'Received' ? 'bg-emerald-100 text-emerald-800' :
                      mat.status === 'Pending' ? 'bg-amber-100 text-amber-800' :
                      'bg-[#F5EBD0] text-[#4A3E2D]'
                    }`}>
                      {mat.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* SECTION 5: BILLING & PAYMENT */}
          <section id="odm-billing" className="pt-6 border-t-2 border-[#EFE8D8] space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-[#1A1710]">5. Billing &amp; Advance</h3>
            <div className="space-y-4">
              <div className="bg-[#FFFDF7] p-4 rounded-[8px] border border-[#EFE8D8]">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#EFE8D8] font-black text-[#4A3E2D] uppercase pb-2">
                      <th className="text-left pb-2">Item Description</th>
                      <th className="text-center pb-2">Qty</th>
                      <th className="text-right pb-2">Rate (₹)</th>
                      <th className="text-right pb-2">Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8D8]">
                    {billing.items.map((item, idx) => (
                      <tr key={item.id || idx} className="py-2">
                        <td className="py-2 font-bold text-[#111111]">{item.itemName || item.description}</td>
                        <td className="py-2 text-center text-[#4A3E2D]">{item.quantity}</td>
                        <td className="py-2 text-right text-[#4A3E2D]">₹{item.rate}</td>
                        <td className="py-2 text-right font-black text-[#111111]">₹{item.amount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Billing Summary Box */}
              <div className="bg-[#F5EBD0] p-4 rounded-[8px] border border-[#EFE8D8] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 text-xs font-bold">
                <div>
                  <span className="text-[#4A3E2D]">Payment Mode: </span>
                  <strong className="text-[#111111]">{billing.paymentMethod}</strong>
                  <span className="mx-2 text-[#4A3E2D]">•</span>
                  <span className="text-[#4A3E2D]">Status: </span>
                  <strong className="text-[#1A1710] uppercase">{billing.paymentStatus}</strong>
                </div>

                <div className="flex items-center gap-4 text-right">
                  <div>
                    <span className="text-[#4A3E2D] text-[10px] uppercase block">Grand Total</span>
                    <strong className="text-base font-black text-[#111111]">₹{billing.grandTotal.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-[#4A3E2D] text-[10px] uppercase block">Advance Paid</span>
                    <strong className="text-base font-black text-emerald-600">₹{billing.advanceAmount.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-[#4A3E2D] text-[10px] uppercase block">Balance Due</span>
                    <strong className="text-base font-black text-red-600">₹{billing.balanceAmount.toLocaleString('en-IN')}</strong>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 6: TIMELINE & AUDIT TRAIL */}
          <section id="odm-timeline" className="pt-6 border-t-2 border-[#EFE8D8] space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-[#1A1710]">6. Production Timeline</h3>
            <div className="space-y-4">
              <h4 className="text-xs font-black uppercase text-[#4A3E2D] tracking-wider">
                Live Production Audit Trail:
              </h4>

              <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#F5EBD0]">
                
                {/* 1. Order Booked */}
                <div className="relative flex items-start gap-3">
                  <div className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-[#1A1710] ring-4 ring-white flex items-center justify-center">
                    <CheckCircle2 className="w-3 h-3 text-white" />
                  </div>
                  <div>
                    <strong className="text-sm font-black text-[#111111] block">Order Booked & Measurements Taken</strong>
                    <span className="text-xs text-[#4A3E2D] font-semibold">{formatDateTimeDDMMYYYY(order.createdAt)} • Front Desk Terminal</span>
                  </div>
                </div>

                {/* 2. Cutting Started */}
                <div className="relative flex items-start gap-3">
                  <div className={`absolute -left-6 top-0.5 w-4 h-4 rounded-full ring-4 ring-white flex items-center justify-center ${
                    cutting?.startedAt ? 'bg-[#1A1710]' : 'bg-[#EFE8D8]'
                  }`}>
                    {cutting?.startedAt && <CheckCircle2 className="w-3 h-3 text-white" />}
                  </div>
                  <div>
                    <strong className="text-sm font-black text-[#111111] block">Fabric Inspected & Cutting Started</strong>
                    <span className="text-xs text-[#4A3E2D] font-semibold">
                      {cutting?.startedAt ? formatDateTimeDDMMYYYY(cutting.startedAt) : 'Awaiting Cutting Table'} • {cutting?.assignedMaster || 'Cutting Master'}
                    </span>
                  </div>
                </div>

                {/* 3. Cutting Completed */}
                <div className="relative flex items-start gap-3">
                  <div className={`absolute -left-6 top-0.5 w-4 h-4 rounded-full ring-4 ring-white flex items-center justify-center ${
                    isCuttingCompleted ? 'bg-[#16834A]' : 'bg-[#EFE8D8]'
                  }`}>
                    {isCuttingCompleted && <CheckCircle2 className="w-3 h-3 text-white" />}
                  </div>
                  <div>
                    <strong className="text-sm font-black text-[#111111] block">Cutting Completed & Bundled</strong>
                    <span className="text-xs text-[#4A3E2D] font-semibold">
                      {cutting?.completedAt ? formatDateTimeDDMMYYYY(cutting.completedAt) : 'In Progress'}
                    </span>
                  </div>
                </div>

                {/* 4. Tailor Allocated */}
                <div className="relative flex items-start gap-3">
                  <div className={`absolute -left-6 top-0.5 w-4 h-4 rounded-full ring-4 ring-white flex items-center justify-center ${
                    isStitchingStarted ? 'bg-[#1A1710]' : 'bg-[#EFE8D8]'
                  }`}>
                    {isStitchingStarted && <CheckCircle2 className="w-3 h-3 text-white" />}
                  </div>
                  <div>
                    <strong className="text-sm font-black text-[#111111] block">Garment Pieces Allocated to Specialist Tailor</strong>
                    <span className="text-xs text-[#4A3E2D] font-semibold">
                      {isStitchingStarted ? 'Tailor sewing active' : 'Awaiting Tailor Assignment'}
                    </span>
                  </div>
                </div>

                {/* 5. Ready for QC */}
                <div className="relative flex items-start gap-3">
                  <div className={`absolute -left-6 top-0.5 w-4 h-4 rounded-full ring-4 ring-white flex items-center justify-center ${
                    isReadyForQc ? 'bg-[#1A1710]' : 'bg-[#EFE8D8]'
                  }`}>
                    {isReadyForQc && <CheckCircle2 className="w-3 h-3 text-white" />}
                  </div>
                  <div>
                    <strong className="text-sm font-black text-[#111111] block">Sewing Completed & Forwarded for QC Trial</strong>
                    <span className="text-xs text-[#4A3E2D] font-semibold">
                      {isReadyForQc ? 'Ready for Customer Pickup / Trial' : 'Pending Sewing Completion'}
                    </span>
                  </div>
                </div>

              </div>
            </div>
          </section>

        </div>

        {/* Modal Footer Bar */}
        <div className="bg-[#FFFDF7] px-6 py-3.5 border-t border-[#EFE8D8] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-[#4A3E2D] font-semibold">
            Token: <strong>{order.serialNumber}</strong> • Last Activity: {new Date(order.updatedAt).toLocaleTimeString()}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onOpenCutting && (
              <button
                type="button"
                onClick={() => {
                  onOpenCutting(order);
                  onClose();
                }}
                className="px-4 py-2 bg-[#1A1710] hover:bg-[#0f635d] text-white rounded-[6px] font-bold cursor-pointer transition-all"
              >
                Go to Cutting Table
              </button>
            )}

            {onOpenStitching && (
              <button
                type="button"
                onClick={() => {
                  onOpenStitching(order);
                  onClose();
                }}
                className="px-4 py-2 bg-[#16834A] hover:bg-[#126b3c] text-white rounded-[6px] font-bold cursor-pointer transition-all"
              >
                Go to Stitching Allocation
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-[#F5EBD0] hover:bg-[#EFE8D8] text-[#111111] rounded-[6px] font-bold cursor-pointer transition-all"
            >
              Close Inspector
            </button>
          </div>
        </div>

      </div>

    </div>
  );
};
