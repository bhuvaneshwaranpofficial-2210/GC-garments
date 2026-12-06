import React, { useState } from 'react';
import { Order, CuttingStatus, MaterialCheckStatus, GarmentSpecification } from '../../types/order';
import { useOrder } from '../../context/OrderContext';
import { CuttingWorksheetPrint } from './CuttingWorksheetPrint';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import {
  Scissors,
  X,
  Printer,
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  Play,
  ChevronDown,
  ChevronUp,
  User,
  Phone,
  MapPin,
  Calendar,
  AlertCircle,
  FileText,
  Layers,
  Image as ImageIcon
} from 'lucide-react';

interface CuttingOrderDetailModalProps {
  order: Order;
  onClose: () => void;
}

export const CuttingOrderDetailModal: React.FC<CuttingOrderDetailModalProps> = ({ order, onClose }) => {
  const { 
    updateCuttingStatus, 
    updateGarmentCuttingStatus, 
    updateMaterialCheck 
  } = useOrder();

  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [selectedPrintGarmentIndex, setSelectedPrintGarmentIndex] = useState<number | 'ALL'>('ALL');
  const [expandedGarmentIndex, setExpandedGarmentIndex] = useState<number | null>(0);
  const [holdReasonInput, setHoldReasonInput] = useState(order.cuttingDetails?.holdReason || '');
  const [showHoldDialog, setShowHoldDialog] = useState(false);
  const [masterRemarks, setMasterRemarks] = useState(order.cuttingDetails?.cuttingRemarks || '');
  const [hasUnsavedRemarks, setHasUnsavedRemarks] = useState(false);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const cuttingDetails = order.cuttingDetails || {
    status: (order.status as CuttingStatus) || 'NEW',
    materialsCheck: {
      customerMaterial: 'Received',
      shopMaterial: 'Received',
      liningMaterial: 'Received',
      twoByTwoMaterial: 'Not Required',
      otherMaterials: 'Not Required',
    }
  };

  const matCheck = cuttingDetails.materialsCheck;

  // Check if any material is pending
  const hasPendingMaterial = Object.values(matCheck).some(val => val === 'Pending');

  // Overall garment cut progress
  const totalGarments = order.garmentSpecs.length;
  const completedGarments = order.garmentSpecs.filter(g => g.cuttingStatus === 'Completed').length;
  const inProgressGarments = order.garmentSpecs.filter(g => g.cuttingStatus === 'In Progress').length;
  const progressPct = totalGarments > 0 ? Math.round((completedGarments / totalGarments) * 100) : 0;

  const currentCuttingStatus = cuttingDetails.status || (order.status as CuttingStatus) || 'NEW';

  // Handlers for Master actions
  const handleStartCutting = () => {
    updateCuttingStatus(order.id, 'IN_CUTTING', masterRemarks);
  };

  const handleMarkCompleted = () => {
    updateCuttingStatus(order.id, 'CUTTING_COMPLETED', masterRemarks, undefined, totalGarments);
  };

  const handleConfirmHold = () => {
    if (!holdReasonInput.trim()) {
      alert('Please specify a reason for putting this cutting order on hold.');
      return;
    }
    updateCuttingStatus(order.id, 'ON_HOLD', masterRemarks, holdReasonInput.trim());
    setShowHoldDialog(false);
  };

  const handleResumeCutting = () => {
    updateCuttingStatus(order.id, 'IN_CUTTING', masterRemarks);
  };

  const handleMaterialToggle = (key: keyof typeof matCheck, currentVal: MaterialCheckStatus) => {
    const nextVal: MaterialCheckStatus = 
      currentVal === 'Received' ? 'Pending' : currentVal === 'Pending' ? 'Not Required' : 'Received';

    const updated = {
      ...matCheck,
      [key]: nextVal
    };
    updateMaterialCheck(order.id, updated);
  };

  const handleSaveRemarks = () => {
    updateCuttingStatus(order.id, currentCuttingStatus, masterRemarks);
    setHasUnsavedRemarks(false);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto">
        <div className="bg-[#F8FAFC] w-full max-w-5xl rounded-[8px] shadow-2xl border border-[#E2E8F0] flex flex-col max-h-[92vh] overflow-hidden">
          
          {/* Modal Header */}
          <div className="bg-[#1E293B] text-white px-5 sm:px-7 py-4 flex items-center justify-between border-b border-[#0F172A] flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-[8px] bg-white text-[#1E293B] flex items-center justify-center font-black shadow">
                <Scissors className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight">{order.id}</h2>
                  <span className="text-xs bg-white/20 text-white font-extrabold px-2.5 py-0.5 rounded-[5px] uppercase tracking-wider">
                    Serial: {order.serialNumber}
                  </span>
                  <span className={`text-xs font-black px-3 py-1 rounded-[5px] uppercase tracking-wider ${
                    currentCuttingStatus === 'CUTTING_COMPLETED' ? 'bg-[#16834A] text-white' :
                    currentCuttingStatus === 'IN_CUTTING' ? 'bg-[#1E293B] text-white' :
                    currentCuttingStatus === 'ON_HOLD' ? 'bg-[#D64545] text-white' :
                    currentCuttingStatus === 'READY_FOR_CUTTING' ? 'bg-[#2563EB] text-white' :
                    'bg-[#64748B] text-white'
                  }`}>
                    {currentCuttingStatus.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-300 font-semibold mt-0.5">
                  Cutting Department Master Station • {order.customer.customerName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedPrintGarmentIndex('ALL');
                  setIsPrintOpen(true);
                }}
                className="h-10 px-3.5 sm:px-4 bg-[#1E293B] hover:bg-[#0e605a] text-white rounded-[8px] text-sm font-bold flex items-center gap-2 transition-all shadow cursor-pointer"
                title="Print Cutting Worksheets (1 Page Per Dress)"
              >
                <Printer className="w-4 h-4" />
                <span className="hidden sm:inline">Print Worksheets (1 Page/Dress)</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-[6px] bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Modal Scrollable Body */}
          <div className="overflow-y-auto p-4 sm:p-6 space-y-6 flex-1 text-[#0F172A]">
            
            {/* Warning Alert if Material Pending */}
            {hasPendingMaterial && (
              <div className="p-4 bg-[#F8FAFC] border-2 border-amber-400 rounded-[8px] flex items-start gap-3 shadow-sm animate-in fade-in">
                <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-base font-black text-amber-900">
                    MATERIAL WARNING: Essential cloth / lining is marked PENDING!
                  </h4>
                  <p className="text-sm font-semibold text-amber-800 mt-0.5">
                    Please verify if cloth is received in the workshop before cutting. If material is missing, click <strong>"Put On Hold"</strong> below.
                  </p>
                </div>
                {currentCuttingStatus !== 'ON_HOLD' && (
                  <button
                    onClick={() => setShowHoldDialog(true)}
                    className="px-3.5 py-1.5 bg-[#1E293B] hover:bg-[#0F172A] text-white font-bold text-xs rounded-lg uppercase tracking-wider"
                  >
                    Hold Order
                  </button>
                )}
              </div>
            )}

            {/* Hold Reason Alert if On Hold */}
            {currentCuttingStatus === 'ON_HOLD' && (
              <div className="p-4 bg-red-50 border-2 border-red-400 rounded-[8px] flex items-start gap-3 shadow-sm">
                <PauseCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-base font-black text-red-900 uppercase">
                    ORDER IS ON HOLD
                  </h4>
                  <p className="text-sm font-bold text-red-800 mt-0.5">
                    Reason: {cuttingDetails.holdReason || 'Awaiting customer fabric or instruction clarification.'}
                  </p>
                </div>
                <button
                  onClick={handleResumeCutting}
                  className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold text-sm rounded-lg shadow flex items-center gap-1.5"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Resume Cutting</span>
                </button>
              </div>
            )}

            {/* Top Overview Grid: Customer Info & Workflow Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              
              {/* Customer Info Card */}
              <div className="lg:col-span-2 bg-white rounded-[8px] border border-[#E2E8F0] p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                  <span className="text-xs font-black text-slate-400 uppercase tracking-wider">
                    Customer Information
                  </span>
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-red-600 bg-red-50 px-2.5 py-1 rounded border border-red-200">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Target Due: {formatDateDDMMYYYY(order.billing.dueDate)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-[#475569] font-bold text-xs">Customer Name</div>
                    <div className="text-lg font-black text-[#1E293B] flex items-center gap-1.5">
                      <User className="w-4 h-4 text-slate-400" />
                      <span>{order.customer.customerName}</span>
                    </div>
                    <div className="text-xs text-[#475569] font-semibold">
                      ID: {order.customer.customerId} • Bill: {order.customer.billNumber}
                    </div>
                  </div>

                  <div>
                    <div className="text-[#475569] font-bold text-xs">Phone Number</div>
                    <div className="text-base font-extrabold text-[#0F172A] flex items-center gap-1.5">
                      <Phone className="w-4 h-4 text-[#1E293B]" />
                      <span>{order.customer.primaryPhone}</span>
                      {order.customer.secondaryPhone && (
                        <span className="text-[#475569] text-xs">/ {order.customer.secondaryPhone}</span>
                      )}
                    </div>
                    <div className="text-xs text-[#475569] truncate flex items-center gap-1 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      <span>{order.customer.fullAddress} {order.customer.areaLocation ? `(${order.customer.areaLocation})` : ''}</span>
                    </div>
                  </div>
                </div>

                {/* Priority & Delivery Notes */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#475569]">Order Priority:</span>
                    <span className={`px-2 py-0.5 rounded font-black uppercase ${
                      order.billing.priority === 'Express' ? 'bg-red-600 text-white' :
                      order.billing.priority === 'Urgent' ? 'bg-[#F8FAFC]0 text-white' :
                      'bg-slate-200 text-[#0F172A]'
                    }`}>
                      {order.billing.priority}
                    </span>
                  </div>

                  {order.billing.deliveryNotes && (
                    <div className="text-[#475569] bg-[#F8FAFC] px-2 py-1 rounded border border-[#E2E8F0] font-semibold max-w-md truncate">
                      <strong>Note:</strong> {order.billing.deliveryNotes}
                    </div>
                  )}
                </div>
              </div>

              {/* Master Workflow Actions Panel */}
              <div className="bg-white rounded-[8px] border border-[#E2E8F0] p-4 sm:p-5 shadow-sm flex flex-col justify-between space-y-4">
                <div>
                  <div className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2">
                    Master Cutting Controls
                  </div>

                  {/* Overall progress indicator */}
                  <div className="space-y-1.5 mb-3">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-[#475569]">Garments Completed:</span>
                      <span className="text-[#1E293B] font-extrabold">{completedGarments} of {totalGarments} ({progressPct}%)</span>
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-[6px] overflow-hidden border border-[#E2E8F0]">
                      <div 
                        className={`h-full transition-all duration-300 ${
                          progressPct === 100 ? 'bg-[#16834A]' : 'bg-[#1E293B]'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Large Action Buttons */}
                <div className="space-y-2">
                  {currentCuttingStatus !== 'IN_CUTTING' && currentCuttingStatus !== 'CUTTING_COMPLETED' && (
                    <button
                      type="button"
                      onClick={handleStartCutting}
                      className="w-full min-h-[48px] bg-[#1E293B] hover:bg-[#0e605a] text-white rounded-[8px] font-black text-base flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
                    >
                      <Scissors className="w-5 h-5" />
                      <span>Start Cutting Order</span>
                    </button>
                  )}

                  {currentCuttingStatus !== 'CUTTING_COMPLETED' && (
                    <button
                      type="button"
                      onClick={handleMarkCompleted}
                      className="w-full min-h-[48px] bg-[#16834A] hover:bg-[#126b3c] text-white rounded-[8px] font-black text-base flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Mark All as Completed</span>
                    </button>
                  )}

                  {currentCuttingStatus !== 'ON_HOLD' ? (
                    <button
                      type="button"
                      onClick={() => setShowHoldDialog(true)}
                      className="w-full min-h-[44px] bg-slate-100 hover:bg-red-50 text-[#0F172A] hover:text-red-700 border border-[#E2E8F0] rounded-[8px] font-bold text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <PauseCircle className="w-4 h-4" />
                      <span>Put On Hold (Missing Info/Cloth)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResumeCutting}
                      className="w-full min-h-[44px] bg-[#1E293B] hover:bg-[#0F172A] text-white rounded-[8px] font-black text-sm flex items-center justify-center gap-2 shadow transition-all cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white" />
                      <span>Resume Cutting Work</span>
                    </button>
                  )}
                </div>

              </div>
            </div>

            {/* Material Verification Checklist */}
            <div className="bg-white rounded-[8px] border border-[#E2E8F0] p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#1E293B]" />
                  <h3 className="text-base font-black text-[#1E293B] uppercase tracking-wide">
                    Material Intake Checklist
                  </h3>
                </div>
                <span className="text-xs text-[#475569] font-semibold">
                  Tap to toggle: <strong>Received</strong> • <strong>Pending</strong> • <strong>Not Required</strong>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { key: 'customerMaterial', label: 'Customer Cloth' },
                  { key: 'shopMaterial', label: 'Shop Provided Cloth' },
                  { key: 'liningMaterial', label: 'Lining Fabric' },
                  { key: 'twoByTwoMaterial', label: '2x2 Rubia Material' },
                  { key: 'otherMaterials', label: 'Other Trims / Borders' },
                ].map(item => {
                  const val = (matCheck as any)[item.key] as MaterialCheckStatus;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleMaterialToggle(item.key as any, val)}
                      className={`p-3 rounded-[8px] border text-left flex flex-col justify-between min-h-[75px] transition-all cursor-pointer shadow-sm ${
                        val === 'Received'
                          ? 'bg-[#F8FAFC] border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                          : val === 'Pending'
                          ? 'bg-[#F8FAFC] border-amber-400 text-amber-900 hover:bg-amber-100'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-xs font-bold uppercase truncate">{item.label}</span>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-sm font-black">{val}</span>
                        {val === 'Received' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        {val === 'Pending' && <AlertCircle className="w-4 h-4 text-amber-600" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {matCheck.remarks && (
                <div className="text-xs bg-[#F8FAFC] p-2.5 rounded-lg border border-[#E2E8F0] text-[#0F172A]">
                  <strong>Intake Notes:</strong> {matCheck.remarks}
                </div>
              )}
            </div>

            {/* Individual Garment Specifications Accordions */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <div className="flex items-center gap-2">
                  <Scissors className="w-5 h-5 text-[#1E293B]" />
                  <h3 className="text-lg font-black text-[#1E293B] uppercase tracking-wide">
                    Individual Garment Specifications ({order.garmentSpecs.length} Pieces)
                  </h3>
                </div>
                <span className="text-xs text-[#475569] font-semibold">
                  Original Front Desk measurements and directives preserved
                </span>
              </div>

              <div className="space-y-3">
                {order.garmentSpecs.map((spec: GarmentSpecification, idx: number) => {
                  const isExpanded = expandedGarmentIndex === idx;
                  const itemTitle = spec.title || `${spec.category} #${spec.garmentNumber}`;
                  const garmentStatus = spec.cuttingStatus || 'Pending';

                  return (
                    <div
                      key={spec.id || idx}
                      className={`bg-white rounded-[8px] border transition-all shadow-sm ${
                        garmentStatus === 'Completed'
                          ? 'border-emerald-300 bg-[#F8FAFC]/20'
                          : garmentStatus === 'In Progress'
                          ? 'border-[#1E293B] bg-teal-50/20 ring-1 ring-[#1E293B]/20'
                          : garmentStatus === 'On Hold'
                          ? 'border-red-300 bg-red-50/20'
                          : 'border-[#E2E8F0]'
                      }`}
                    >
                      {/* Accordion Header */}
                      <div
                        onClick={() => setExpandedGarmentIndex(isExpanded ? null : idx)}
                        className="p-4 sm:p-5 flex items-center justify-between gap-3 cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-3">
                          <span className={`w-8 h-8 rounded-[6px] flex items-center justify-center font-black text-sm ${
                            garmentStatus === 'Completed' ? 'bg-[#16834A] text-white' :
                            garmentStatus === 'In Progress' ? 'bg-[#1E293B] text-white' :
                            'bg-slate-200 text-[#0F172A]'
                          }`}>
                            {idx + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-lg font-black text-[#1E293B]">{itemTitle}</h4>
                              <span className="text-xs bg-slate-100 text-[#0F172A] px-2.5 py-0.5 rounded-[5px] font-bold">
                                {spec.category}
                              </span>
                            </div>
                            <div className="text-xs text-[#475569] font-semibold mt-0.5 flex items-center gap-3">
                              <span>Sleeve: <strong>{spec.sleeveType || 'Standard'}</strong></span>
                              <span>Front Neck: <strong>{spec.frontNeckDesign || 'Round'}</strong></span>
                              <span>Back Neck: <strong>{spec.backNeckDesign || 'Round U'}</strong></span>
                            </div>
                          </div>
                        </div>

                        {/* Status Toggle, Print Dress & Accordion Chevron */}
                        <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPrintGarmentIndex(idx);
                              setIsPrintOpen(true);
                            }}
                            className="px-2.5 py-1.5 bg-[#1E293B]/10 hover:bg-[#1E293B] hover:text-white text-[#1E293B] rounded-lg text-xs font-black transition-all flex items-center gap-1 cursor-pointer"
                            title={`Print 1-Page A4 Worksheet for ${itemTitle}`}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Print Dress A4</span>
                          </button>

                          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-[8px] border border-[#E2E8F0]">
                            {(['Pending', 'In Progress', 'Completed', 'On Hold'] as const).map(st => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => updateGarmentCuttingStatus(order.id, idx, st)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                                  garmentStatus === st
                                    ? st === 'Completed'
                                      ? 'bg-[#16834A] text-white shadow'
                                      : st === 'In Progress'
                                      ? 'bg-[#1E293B] text-white shadow'
                                      : st === 'On Hold'
                                      ? 'bg-red-600 text-white shadow'
                                      : 'bg-slate-700 text-white shadow'
                                    : 'text-[#475569] hover:bg-slate-200'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => setExpandedGarmentIndex(isExpanded ? null : idx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] cursor-pointer"
                          >
                            {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                          </button>
                        </div>
                      </div>

                      {/* Accordion Expanded Details */}
                      {isExpanded && (
                        <div className="border-t border-[#E2E8F0] p-4 sm:p-5 bg-[#F8FAFC]/60 space-y-4">
                          
                          {/* Original Measurements Matrix for this Garment */}
                          <div>
                            <div className="text-xs font-black text-[#475569] uppercase tracking-wider mb-2 flex items-center justify-between">
                              <span>Customer Measurements ({order.measurements.unit})</span>
                              <span className="text-[11px] font-normal text-slate-400">Master record unaltered</span>
                            </div>

                            <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-2 text-center">
                              {[
                                { label: 'Length', val: order.measurements.blouseLength || order.measurements.topLength || order.measurements.frontLength },
                                { label: 'Shoulder', val: order.measurements.shoulder },
                                { label: 'Chest', val: order.measurements.chest },
                                { label: 'Bust', val: order.measurements.bust },
                                { label: 'Waist', val: order.measurements.waist },
                                { label: 'Hip', val: order.measurements.hip },
                                { label: 'Armhole', val: order.measurements.armhole },
                                { label: 'Sleeve L', val: order.measurements.sleeveLength },
                                { label: 'Sleeve R', val: order.measurements.sleeveRound },
                                { label: 'Front Depth', val: order.measurements.frontNeckDepth },
                                { label: 'Back Depth', val: order.measurements.backNeckDepth },
                                { label: 'Bottom L', val: order.measurements.bottomLength },
                                { label: 'Thigh', val: order.measurements.thigh },
                                { label: 'Knee', val: order.measurements.knee },
                                { label: 'Ankle', val: order.measurements.ankle },
                              ]
                                .filter(m => m.val !== undefined && m.val !== '')
                                .map((m, mIdx) => (
                                  <div key={mIdx} className="bg-white border border-[#E2E8F0] rounded-lg p-2 shadow-xs">
                                    <div className="text-[10px] uppercase font-bold text-slate-400 truncate">{m.label}</div>
                                    <div className="text-sm font-black text-[#1E293B]">{m.val} {order.measurements.unit}</div>
                                  </div>
                                ))}
                            </div>
                          </div>

                          {/* Cut & Design Specifics */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                            <div className="bg-white p-2.5 rounded-lg border border-[#E2E8F0]">
                              <span className="text-slate-400 font-bold uppercase text-[10px] block">Sleeve Pattern</span>
                              <span className="font-extrabold text-[#0F172A] text-sm mt-0.5 block">{spec.sleeveType || 'Standard'}</span>
                            </div>

                            <div className="bg-white p-2.5 rounded-lg border border-[#E2E8F0]">
                              <span className="text-slate-400 font-bold uppercase text-[10px] block">Front Neck Style</span>
                              <span className="font-extrabold text-[#0F172A] text-sm mt-0.5 block">{spec.frontNeckDesign || spec.neckType || 'Round'}</span>
                            </div>

                            <div className="bg-white p-2.5 rounded-lg border border-[#E2E8F0]">
                              <span className="text-slate-400 font-bold uppercase text-[10px] block">Back Neck Style</span>
                              <span className="font-extrabold text-[#0F172A] text-sm mt-0.5 block">{spec.backNeckDesign || 'Round U'}</span>
                            </div>

                            <div className="bg-white p-2.5 rounded-lg border border-[#E2E8F0]">
                              <span className="text-slate-400 font-bold uppercase text-[10px] block">Opening / Hook</span>
                              <span className="font-extrabold text-[#0F172A] text-sm mt-0.5 block">{spec.frontHookOrBack || 'Front Hook'}</span>
                            </div>

                            <div className="bg-white p-2.5 rounded-lg border border-[#E2E8F0]">
                              <span className="text-slate-400 font-bold uppercase text-[10px] block">Lining</span>
                              <span className="font-extrabold text-[#0F172A] text-sm mt-0.5 block">{spec.lining || 'Full Lining'}</span>
                            </div>

                            <div className="bg-white p-2.5 rounded-lg border border-[#E2E8F0]">
                              <span className="text-slate-400 font-bold uppercase text-[10px] block">Fitting</span>
                              <span className="font-extrabold text-[#0F172A] text-sm mt-0.5 block">{spec.fitting || 'Comfort Fit'}</span>
                            </div>

                            <div className="bg-white p-2.5 rounded-lg border border-[#E2E8F0]">
                              <span className="text-slate-400 font-bold uppercase text-[10px] block">Slit / Zip / Bottom</span>
                              <span className="font-extrabold text-[#0F172A] text-sm mt-0.5 block">
                                {spec.slit ? `Slit: ${spec.slit}` : spec.bottomStyle ? `Style: ${spec.bottomStyle}` : spec.zip ? `Zip: ${spec.zip}` : 'Standard'}
                              </span>
                            </div>

                            <div className="bg-white p-2.5 rounded-lg border border-[#E2E8F0]">
                              <span className="text-slate-400 font-bold uppercase text-[10px] block">Regional Cut</span>
                              <span className="font-extrabold text-[#0F172A] text-sm mt-0.5 block">{spec.regionalStyle || 'Standard Tamil Nadu'}</span>
                            </div>
                          </div>

                          {/* Directives & Customer Wishes */}
                          {(spec.tailorInstructions || spec.customerInstructions || spec.specialDesignNotes) && (
                            <div className="bg-[#F8FAFC]/70 border border-[#64748B] p-3 rounded-[8px] text-xs space-y-1.5">
                              {spec.tailorInstructions && (
                                <div>
                                  <strong className="text-amber-900 uppercase font-black">Workshop Cutting Directives:</strong>{' '}
                                  <span className="text-[#0F172A] font-bold">{spec.tailorInstructions}</span>
                                </div>
                              )}
                              {spec.customerInstructions && (
                                <div>
                                  <strong className="text-blue-900 uppercase font-bold">Customer Notes:</strong>{' '}
                                  <span className="text-[#0F172A]">{spec.customerInstructions}</span>
                                </div>
                              )}
                              {spec.specialDesignNotes && (
                                <div>
                                  <strong className="text-purple-900 uppercase font-bold">Special Design Details:</strong>{' '}
                                  <span className="text-[#0F172A]">{spec.specialDesignNotes}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Reference Images if uploaded */}
                          {spec.referenceImages && spec.referenceImages.length > 0 && (
                            <div>
                              <div className="text-xs font-black text-[#475569] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                <ImageIcon className="w-4 h-4 text-[#1E293B]" />
                                <span>Reference Images ({spec.referenceImages.length})</span>
                              </div>
                              <div className="flex items-center gap-3 overflow-x-auto pb-2">
                                {spec.referenceImages.map((img, imgIdx) => (
                                  <div key={img.id || imgIdx} className="w-24 h-24 rounded-[8px] border border-[#E2E8F0] overflow-hidden bg-slate-100 flex-shrink-0 relative group">
                                    <img src={img.url} alt={img.title || 'Reference'} className="w-full h-full object-cover" />
                                    <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[10px] p-1 truncate text-center">
                                      {img.title || 'Design Ref'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cutting Master Notes & Observations */}
            <div className="bg-white rounded-[8px] border border-[#E2E8F0] p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#1E293B]" />
                  <h3 className="text-base font-black text-[#1E293B] uppercase tracking-wide">
                    Cutting Master Log & Remarks
                  </h3>
                </div>
                {hasUnsavedRemarks && (
                  <span className="text-xs text-amber-600 font-bold animate-pulse">
                    Unsaved Remarks
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#475569] font-bold block">Assigned Cutting Master</span>
                  <span className="text-sm font-extrabold text-[#1E293B] block mt-0.5">
                    {cuttingDetails.assignedMaster || 'Senior Master (Table 1)'}
                  </span>
                </div>

                <div className="bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#475569] font-bold block">Cutting Started At</span>
                  <span className="text-sm font-extrabold text-[#0F172A] block mt-0.5">
                    {cuttingDetails.startedAt ? new Date(cuttingDetails.startedAt).toLocaleString() : 'Not started yet'}
                  </span>
                </div>

                <div className="bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#475569] font-bold block">Cutting Completed At</span>
                  <span className="text-sm font-extrabold text-emerald-800 block mt-0.5">
                    {cuttingDetails.completedAt ? new Date(cuttingDetails.completedAt).toLocaleString() : 'In progress / Pending'}
                  </span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#475569] block mb-1">
                  Master Cutting Remarks, Fabric Flaws, or Workshop Notes:
                </label>
                <textarea
                  rows={2}
                  value={masterRemarks}
                  onChange={e => {
                    setMasterRemarks(e.target.value);
                    setHasUnsavedRemarks(true);
                  }}
                  placeholder="Enter any cutting notes, bias cut adjustments, grain observations, or questions for front desk..."
                  className="w-full p-3 rounded-[8px] border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E293B] bg-[#F8FAFC]"
                />
                {hasUnsavedRemarks && (
                  <div className="flex justify-end mt-2">
                    <button
                      type="button"
                      onClick={handleSaveRemarks}
                      className="px-4 py-1.5 bg-[#1E293B] hover:bg-[#0F172A] text-white rounded-lg text-xs font-bold shadow cursor-pointer"
                    >
                      Save Remarks
                    </button>
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Modal Bottom Actions Footer */}
          <div className="bg-white border-t border-[#E2E8F0] px-5 sm:px-7 py-3 flex items-center justify-between flex-shrink-0">
            <div className="text-xs text-[#475569] font-medium">
              Confidential Workshop Card • Zero Financial / Billing Data Displayed
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPrintOpen(true)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-[#0F172A] font-bold text-sm rounded-[6px] flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Job Card</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-[#1E293B] hover:bg-[#0F172A] text-white font-bold text-sm rounded-[8px] shadow transition-all cursor-pointer"
              >
                Done / Close
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Hold Reason Dialog */}
      {showHoldDialog && (
        <div className="fixed inset-0 z-60 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[8px] max-w-md w-full p-6 shadow-2xl border border-red-300 space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <div className="w-10 h-10 rounded-[6px] bg-red-100 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-[#0F172A]">Put Cutting Order On Hold</h3>
                <p className="text-xs text-[#475569] font-semibold">Specify the reason for the Front Desk & Tailors</p>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0F172A] block">Reason for Hold:</label>
              <textarea
                rows={3}
                value={holdReasonInput}
                onChange={e => setHoldReasonInput(e.target.value)}
                placeholder="e.g. Customer provided saree cloth is short by 0.5m. Awaiting confirmation."
                className="w-full p-3 rounded-[8px] border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowHoldDialog(false)}
                className="px-4 py-2 rounded-[6px] bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmHold}
                className="px-5 py-2 rounded-[8px] bg-red-600 hover:bg-red-700 text-white text-sm font-bold shadow cursor-pointer"
              >
                Confirm Hold
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print Worksheet Modal View */}
      {isPrintOpen && (
        <CuttingWorksheetPrint 
          order={order} 
          initialGarmentIndex={selectedPrintGarmentIndex}
          onClose={() => setIsPrintOpen(false)} 
        />
      )}
    </>
  );
};
