import React, { useState } from 'react';
import { Order, GarmentSpecification, QCInspectionRecord } from '../../types/order';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { OrderSummaryStrip } from '../../components/OrderSummaryStrip';
import { 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  X, 
  RotateCcw, 
  Ruler, 
  Scissors, 
  Sparkles,
  Flame,
  Clock
} from 'lucide-react';

interface QCInspectionModalProps {
  order: Order;
  garmentIndex: number;
  isOpen: boolean;
  onClose: () => void;
  onSaveQC: (orderId: string, garmentIndex: number, record: QCInspectionRecord, remarks?: string) => Promise<void>;
}

export const QCInspectionModal: React.FC<QCInspectionModalProps> = ({
  order,
  garmentIndex,
  isOpen,
  onClose,
  onSaveQC,
}) => {
  const spec = order.garmentSpecs[garmentIndex];
  const meas = order.measurements;
  const hasCompletedPriorAudit = Boolean(spec?.qcDetails?.status && spec.qcDetails.status !== 'PENDING');

  const [inspectorName, setInspectorName] = useState(spec?.qcDetails?.inspectorName || '');
  const [toleranceMm, setToleranceMm] = useState(spec?.qcDetails?.measurementToleranceMm || 6); // ~ 0.25 inch
  const [measurementsVerified, setMeasurementsVerified] = useState(
    hasCompletedPriorAudit ? Boolean(spec?.qcDetails?.measurementsVerified) : false
  );
  const [stitchingQualityPassed, setStitchingQualityPassed] = useState(
    hasCompletedPriorAudit ? Boolean(spec?.qcDetails?.stitchingQualityPassed) : false
  );
  const [designMatchesSpec, setDesignMatchesSpec] = useState(
    hasCompletedPriorAudit ? Boolean(spec?.qcDetails?.designMatchesSpec) : false
  );
  const [fittingPassed, setFittingPassed] = useState(
    hasCompletedPriorAudit ? Boolean(spec?.qcDetails?.fittingPassed) : false
  );
  const [finishingPassed, setFinishingPassed] = useState(
    hasCompletedPriorAudit ? Boolean(spec?.qcDetails?.finishingPassed) : false
  );

  const [decision, setDecision] = useState<'PASSED' | 'REWORK_REQUIRED' | ''>(
    spec?.qcDetails?.status === 'PASSED' || spec?.qcDetails?.status === 'REWORK_REQUIRED'
      ? spec.qcDetails.status
      : ''
  );
  const [reworkDept, setReworkDept] = useState<'Cutting' | 'Stitching'>('Stitching');
  const [reworkNotes, setReworkNotes] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const allFiveCheckpointsVerified =
    measurementsVerified &&
    stitchingQualityPassed &&
    designMatchesSpec &&
    fittingPassed &&
    finishingPassed;
  const hasInspectorIdentity = inspectorName.trim().length > 0;
  const canApproveQc = decision === 'PASSED' && allFiveCheckpointsVerified && hasInspectorIdentity;
  const canRejectRework = decision === 'REWORK_REQUIRED' && reworkNotes.trim().length > 0 && hasInspectorIdentity;

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!isOpen || !spec) return null;

  const handleApprove = async () => {
    if (!hasInspectorIdentity) {
      alert('Please enter the QC Inspector name before approving.');
      return;
    }
    if (!allFiveCheckpointsVerified) {
      alert('All 5 quality & measurement checkpoints must be manually verified before passing QC.');
      return;
    }
    setIsSubmitting(true);
    const record: QCInspectionRecord = {
      inspectorName: inspectorName.trim(),
      inspectedAt: new Date().toISOString(),
      status: 'PASSED',
      measurementsVerified,
      measurementToleranceMm: toleranceMm,
      stitchingQualityPassed,
      designMatchesSpec,
      fittingPassed,
      finishingPassed,
      notes: generalNotes.trim() || 'Passed all quality benchmarks',
    };
    try {
      await onSaveQC(order.id, garmentIndex, record, generalNotes);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRejectRework = async () => {
    if (!reworkNotes.trim()) {
      alert('Please specify the defect or rework reason so the workshop master can rectify it.');
      return;
    }
    setIsSubmitting(true);
    const record: QCInspectionRecord = {
      inspectorName: inspectorName.trim() || 'Master QC Auditor',
      inspectedAt: new Date().toISOString(),
      status: 'REWORK_REQUIRED',
      measurementsVerified,
      measurementToleranceMm: toleranceMm,
      stitchingQualityPassed,
      designMatchesSpec,
      fittingPassed,
      finishingPassed,
      notes: generalNotes.trim(),
      reworkDepartment: reworkDept,
      reworkInstructions: reworkNotes.trim(),
    };
    try {
      await onSaveQC(order.id, garmentIndex, record, `Rework: ${reworkNotes.trim()}`);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-[8px] max-w-2xl w-full border border-[#EFE8D8] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="relative bg-[#1A1710] text-white px-6 py-4 pr-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            <div className="flex flex-col">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#F5EBD0]">
                Quality Control Audit • {order.id}
              </span>
              <h3 className="text-[19px] font-black leading-tight">
                {spec.title} (Piece #{garmentIndex + 1})
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`text-[11px] font-black uppercase px-2 py-0.5 rounded ${
              order.billing.priority === 'Express' ? 'bg-[#B42335] text-white' : 'bg-[#111111] text-[#F5EBD0]'
            }`}>
              {order.billing.priority}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-3.5 right-3.5 text-white/80 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Inspection Form */}
        <div className="p-6 overflow-y-auto flex flex-col gap-5 text-[#111111] text-[13px]">
          
          {/* Unified Order Summary Strip */}
          <OrderSummaryStrip order={order} compact />

          {/* 0. Inspector Identity */}
          <div className="flex flex-col gap-1">
            <label className="font-bold text-[#111111] text-[12px]">
              QC Inspector Name *
            </label>
            <input
              type="text"
              value={inspectorName}
              onChange={(e) => setInspectorName(e.target.value)}
              placeholder="Enter inspecting master / QC auditor name..."
              className="px-3 py-2 bg-white border border-[#EFE8D8] rounded-lg text-[13px] font-semibold focus:outline-none focus:border-[#111111]"
            />
          </div>

          {/* 1. Measurement Tolerance Verification */}
          <div className="border border-[#EFE8D8] rounded-[8px] p-4 bg-white flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-black text-[14px] text-[#111111] flex items-center gap-1.5">
                <Ruler className="w-4 h-4 text-[#1A1710]" />
                1. Measurement & Tolerance Audit
              </span>
              <div className="flex items-center gap-1 text-[12px] text-[#4A3E2D]">
                <span>Tolerance:</span>
                <select
                  value={toleranceMm}
                  onChange={(e) => setToleranceMm(Number(e.target.value))}
                  className="bg-[#F5EBD0] font-bold px-2 py-1 rounded border border-[#EFE8D8]"
                >
                  <option value={4}>± 4mm (Tight / High Fashion)</option>
                  <option value={6}>± 6mm (0.25 in / Standard)</option>
                  <option value={10}>± 10mm (0.375 in / Loose)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-[12px] bg-[#FFFDF7] p-2.5 rounded-lg border border-[#EFE8D8] font-mono">
              <div>Bust: <strong>{meas.bust || meas.chest || '—'}</strong></div>
              <div>Waist: <strong>{meas.waist || '—'}</strong></div>
              <div>Armhole: <strong>{meas.armhole || '—'}</strong></div>
              <div>Length: <strong>{meas.blouseLength || meas.topLength || '—'}</strong></div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer font-bold text-[#111111]">
              <input
                type="checkbox"
                checked={measurementsVerified}
                onChange={(e) => setMeasurementsVerified(e.target.checked)}
                className="w-4 h-4 text-emerald-600 rounded"
              />
              <span>All garment dimensions match original customer measurement record within tolerance</span>
            </label>
          </div>

          {/* 2. Technical Quality Checkpoints */}
          <div className="border border-[#EFE8D8] rounded-[8px] p-4 bg-white flex flex-col gap-3">
            <span className="font-black text-[14px] text-[#111111] flex items-center gap-1.5">
              <Scissors className="w-4 h-4 text-emerald-600" />
              2. Workshop Workmanship Checkpoints
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-center gap-2 p-2 bg-[#FFFDF7] border rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={stitchingQualityPassed}
                  onChange={(e) => setStitchingQualityPassed(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
                <span className="font-medium">Stitching tension & straight seams</span>
              </label>

              <label className="flex items-center gap-2 p-2 bg-[#FFFDF7] border rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={designMatchesSpec}
                  onChange={(e) => setDesignMatchesSpec(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
                <span className="font-medium">Sleeve & neck match design selection</span>
              </label>

              <label className="flex items-center gap-2 p-2 bg-[#FFFDF7] border rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={fittingPassed}
                  onChange={(e) => setFittingPassed(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
                <span className="font-medium">Fitting ease ({spec.fitting}) & 1.5" margins</span>
              </label>

              <label className="flex items-center gap-2 p-2 bg-[#FFFDF7] border rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={finishingPassed}
                  onChange={(e) => setFinishingPassed(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
                <span className="font-medium">Hooks secured, threads clipped & pressed</span>
              </label>
            </div>
          </div>

          {/* 3. Decision Selection */}
          <div className="flex flex-col gap-2">
            <label className="font-black text-[14px] text-[#111111]">
              3. Quality Audit Decision:
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDecision('PASSED')}
                className={`p-3 rounded-[8px] border-2 font-black text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  decision === 'PASSED'
                    ? 'bg-[#FFFDF7] border-emerald-600 text-emerald-900 ring-2 ring-emerald-300'
                    : 'bg-white border-[#EFE8D8] text-[#4A3E2D] hover:bg-[#FFFDF7]'
                }`}
              >
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>APPROVE (Pass QC)</span>
              </button>

              <button
                type="button"
                onClick={() => setDecision('REWORK_REQUIRED')}
                className={`p-3 rounded-[8px] border-2 font-black text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  decision === 'REWORK_REQUIRED'
                    ? 'bg-[#FFFDF7] border-amber-600 text-amber-900 ring-2 ring-amber-300'
                    : 'bg-white border-[#EFE8D8] text-[#4A3E2D] hover:bg-[#FFFDF7]'
                }`}
              >
                <RotateCcw className="w-5 h-5 text-amber-600" />
                <span>REWORK REQUIRED (Reject)</span>
              </button>
            </div>
          </div>

          {/* Rework Routing Section (Visible only when Rework selected) */}
          {decision === 'REWORK_REQUIRED' && (
            <div className="bg-[#FFFDF7]/70 border-2 border-amber-400 rounded-[8px] p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-amber-950 font-bold">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <span>Rework Routing & Defect Instructions</span>
              </div>

              <div className="flex items-center gap-3">
                <span className="font-bold text-[#111111]">Route back to:</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="reworkDept"
                    value="Stitching"
                    checked={reworkDept === 'Stitching'}
                    onChange={() => setReworkDept('Stitching')}
                  />
                  <span>Stitching Department (Tailor)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="reworkDept"
                    value="Cutting"
                    checked={reworkDept === 'Cutting'}
                    onChange={() => setReworkDept('Cutting')}
                  />
                  <span>Cutting Table (Re-cut/Trim)</span>
                </label>
              </div>

              <textarea
                rows={2}
                value={reworkNotes}
                onChange={(e) => setReworkNotes(e.target.value)}
                placeholder="e.g. Left armhole too tight by 0.5 inch; release side seam allowance and re-press."
                className="w-full p-2.5 bg-white border border-amber-300 rounded-lg text-[13px] font-medium resize-none focus:outline-none"
              />
            </div>
          )}

          {/* General Remarks */}
          <div className="flex flex-col gap-1">
            <label className="font-bold text-[#111111] text-[12px]">Auditor Remarks & Notes</label>
            <input
              type="text"
              value={generalNotes}
              onChange={(e) => setGeneralNotes(e.target.value)}
              placeholder="e.g. Fabric pressed, packed in boutique bag ready for trial handover."
              className="px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg text-[13px]"
            />
          </div>

        </div>

        {/* Footer */}
        <div className="bg-[#F5EBD0] px-6 py-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE8D8]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#EFE8D8] bg-white text-[#111111] font-bold text-[13px]"
          >
            Cancel
          </button>

          {decision === 'PASSED' ? (
            <button
              type="button"
              disabled={isSubmitting || !canApproveQc}
              onClick={handleApprove}
              title={!canApproveQc ? 'Enter Inspector Name and verify all 5 checkboxes to approve' : 'Approve & move to Dispatch'}
              className="px-6 py-2.5 bg-[#1A1710] hover:bg-emerald-800 text-white font-black text-[14px] rounded-[8px] shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm Pass QC & Move to Dispatch</span>
            </button>
          ) : decision === 'REWORK_REQUIRED' ? (
            <button
              type="button"
              disabled={isSubmitting || !canRejectRework}
              onClick={handleRejectRework}
              title={!canRejectRework ? 'Enter Inspector Name and mandatory defect/rework reason' : 'Route to rework'}
              className="px-6 py-2.5 bg-amber-700 hover:bg-amber-800 text-white font-black text-[14px] rounded-[8px] shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Flag Defect & Route for Rework</span>
            </button>
          ) : (
            <span className="text-xs font-semibold text-[#4A3E2D]">
              Select Approve or Rework Required above to continue
            </span>
          )}
        </div>

      </div>
    </div>
  );
};
