import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useOrder } from '../context/OrderContext';
import { ArrowLeft, ArrowRight, Save, CheckCircle2, X } from 'lucide-react';

const STEP_NAMES = [
  '',
  'Customer & Order Details',
  'Measurements',
  'Billing & Payment',
];

export const BottomNav: React.FC = () => {
  const { currentStep, prevStep, nextStep, saveDraft, submitOrder, syncStatus, isSidebarCollapsed } = useOrder();
  const [walkinStep, setWalkinStep] = useState<number>(() => {
    try {
      const saved = Number(sessionStorage.getItem('gcg_walkin_intake_step_v1'));
      return saved >= 1 && saved <= 5 ? saved : 1;
    } catch {
      return 1;
    }
  });
  const [isSavingDraft, setIsSavingDraft] = useState(false);

  useEffect(() => {
    const onWalkinStep = (ev: Event) => {
      const next = Number((ev as CustomEvent).detail);
      if (next >= 1 && next <= 5) setWalkinStep(next);
    };
    window.addEventListener('gcg:walkin-intake-step', onWalkinStep);
    return () => window.removeEventListener('gcg:walkin-intake-step', onWalkinStep);
  }, []);
  const [draftPopup, setDraftPopup] = useState<{
    orderId: string;
    customerName: string;
    stepName: string;
    savedAt: string;
  } | null>(null);
  const popupTimerRef = useRef<number | null>(null);

  const handleSaveDraft = useCallback(async () => {
    if (isSavingDraft) return;
    setIsSavingDraft(true);
    try {
      const saved = await saveDraft();
      if (saved) {
        setDraftPopup({
          orderId: saved.id,
          customerName: saved.customer?.customerName || 'Walk-in Customer',
          stepName: STEP_NAMES[currentStep] || `Step ${currentStep}`,
          savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        });
        if (popupTimerRef.current) window.clearTimeout(popupTimerRef.current);
        popupTimerRef.current = window.setTimeout(() => {
          setDraftPopup(null);
        }, 4500);
      }
    } finally {
      setIsSavingDraft(false);
    }
  }, [isSavingDraft, saveDraft, currentStep]);

  useEffect(() => {
    return () => {
      if (popupTimerRef.current) window.clearTimeout(popupTimerRef.current);
    };
  }, []);

  // Reactive sidebar offset for footer position (desktop only)
  const [isDesktop, setIsDesktop] = React.useState(() => window.innerWidth >= 1024);
  useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  const footerLeft = isDesktop ? (isSidebarCollapsed ? 76 : 260) : 0;

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+S (or Cmd+S on Mac): Save Draft
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveDraft();
        return;
      }
      // Alt+P: Go to Previous Step
      if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        prevStep();
        return;
      }
      // NOTE: Enter key intentionally NOT handled here.
      // Enter must retain its standard browser behaviour for buttons, inputs, forms,
      // and focused links. Auto-advancing workflow steps on Enter caused accidental
      // form submissions and was removed (P0 Fix 2).
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSaveDraft, prevStep]);

  // Hide the bottom bar during Walk-In Steps 1-4; show it only at Step 5 (Review) and on Measurements / Billing
  if (currentStep === 1 && walkinStep !== 5) {
    return null;
  }

  return (
    <>
      {draftPopup && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 right-4 sm:right-6 z-50 no-print animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          <div className="bg-white border-2 border-emerald-500 rounded-[12px] shadow-xl px-4 py-3 flex items-start gap-3 max-w-sm">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0 mt-0.5">
              <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-black text-[#111111]">Draft Saved Successfully</div>
              <div className="text-xs font-semibold text-[#4A3E2D] mt-0.5 truncate">
                Order <span className="font-mono font-bold text-[#111111]">#{draftPopup.orderId}</span> · {draftPopup.customerName}
              </div>
              <div className="text-[11px] font-medium text-emerald-700 mt-0.5">
                {draftPopup.stepName} · Saved at {draftPopup.savedAt}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDraftPopup(null)}
              className="text-[#4A3E2D] hover:text-[#111111] p-0.5 rounded cursor-pointer"
              aria-label="Close draft saved notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    <footer
      className="fixed bottom-0 right-0 z-40 bg-white border-t border-[#EFE8D8] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] no-print transition-all duration-300"
      style={footerLeft > 0 ? { left: `${footerLeft}px` } : { left: 0 }}
    >
      <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2">
        
        {/* Left Side: Previous Button & Clear Save Status */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={prevStep}
            disabled={currentStep === 1}
            className={`h-8 px-3 rounded-[7px] border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              currentStep === 1
                ? 'border-[#EFE8D8] text-[#4A3E2D] cursor-not-allowed bg-[#FFFDF7]'
                : 'border-[#EFE8D8] text-[#111111] hover:bg-[#FFFDF7] active:bg-[#F5EBD0]'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[2.2]" />
            <span>Previous</span>
            <span className="hidden md:inline-block ml-0.5 text-[10px] bg-[#FFFDF7] border border-[#EFE8D8] text-[#4A3E2D] px-1.5 py-0.5 rounded-[4px] font-semibold">
              Alt+P
            </span>
          </button>

          {/* Real-time Save & Sync Status Badge */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border text-xs font-semibold bg-[#FFFDF7] border-[#EFE8D8]">
            {syncStatus === 'SAVING' && (
              <span className="text-[#8F702E] flex items-center gap-1.5 animate-pulse">
                <span className="erp-dot w-1.5 h-1.5 rounded-full bg-[#B89545]" />
                <span>Saving...</span>
              </span>
            )}
            {syncStatus === 'SAVED_LOCALLY' && (
              <span className="text-[#111111] flex items-center gap-1.5">
                <span className="erp-dot w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span>Saved locally</span>
              </span>
            )}
            {syncStatus === 'SYNCED_WITH_DATABASE' && (
              <span className="text-emerald-700 flex items-center gap-1.5">
                <span className="erp-dot w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <span>Synced</span>
              </span>
            )}
            {syncStatus === 'SYNC_FAILED' && (
              <span className="text-red-700 flex items-center gap-1.5">
                <span className="erp-dot w-1.5 h-1.5 rounded-full bg-red-500" />
                <span>Sync failed</span>
              </span>
            )}
          </div>
        </div>

        {/* Right Side: Save Draft & Next / Submit Button */}
        <div className="flex items-center gap-2 ml-auto">
          {/* Save Draft */}
          <button
            type="button"
            onClick={() => void handleSaveDraft()}
            disabled={isSavingDraft || syncStatus === 'SAVING'}
            className="h-8 px-3 rounded-[7px] border border-[#EFE8D8] text-[#111111] bg-white hover:bg-[#FFFDF7] text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
            title="Save draft to database & local recovery (Ctrl+S)"
          >
            <Save className="w-3.5 h-3.5 text-[#4A3E2D]" />
            <span className="hidden sm:inline">
              {isSavingDraft || syncStatus === 'SAVING' ? 'Saving...' : 'Save Draft'}
            </span>
            <span className="hidden md:inline-block text-[10px] bg-[#FFFDF7] border border-[#EFE8D8] text-[#4A3E2D] px-1.5 py-0.5 rounded-[4px] font-semibold">
              Ctrl+S
            </span>
          </button>

          {/* Next or Submit Button */}
          {currentStep < 3 ? (
            <button
              type="button"
              onClick={nextStep}
              className="h-8 px-3.5 sm:px-4 rounded-[7px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer whitespace-nowrap"
            >
              <span>Next: {STEP_NAMES[currentStep + 1]}</span>
              <ArrowRight className="w-3.5 h-3.5 stroke-[2.2]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submitOrder}
              className="h-8 px-4 rounded-[7px] bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.2]" />
              <span>Confirm Order</span>
            </button>
          )}
        </div>

      </div>
    </footer>
    </>
  );
};
