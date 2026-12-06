import React, { useEffect } from 'react';
import { useOrder } from '../context/OrderContext';
import { ArrowLeft, ArrowRight, Save, CheckCircle2 } from 'lucide-react';

const STEP_NAMES = [
  '',
  'Customer & Order Details',
  'Measurements',
  'Billing & Payment',
];

export const BottomNav: React.FC = () => {
  const { currentStep, prevStep, nextStep, saveDraft, submitOrder, syncStatus, isSidebarCollapsed } = useOrder();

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
        saveDraft();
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
  }, [saveDraft, prevStep]);

  return (
    <footer
      className="fixed bottom-0 right-0 z-40 bg-white border-t border-[#E2E8F0] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] no-print transition-all duration-300"
      style={footerLeft > 0 ? { left: `${footerLeft}px` } : { left: 0 }}
    >
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        
        {/* Left Side: Previous Button & Clear Save Status */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={prevStep}
            disabled={currentStep === 1}
            className={`h-9 px-3.5 rounded-[8px] border text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              currentStep === 1
                ? 'border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed bg-[#F8FAFC]'
                : 'border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC] active:bg-slate-100'
            }`}
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
            <span>Previous</span>
            <span className="hidden md:inline-block ml-1 text-[11px] bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] px-1.5 py-0.5 rounded-[5px] font-semibold">
              Alt+P
            </span>
          </button>

          {/* Real-time Save & Sync Status Badge */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border text-xs font-semibold bg-[#F8FAFC] border-[#E2E8F0]">
            {syncStatus === 'SAVING' && (
              <span className="text-[#2563EB] flex items-center gap-1.5 animate-pulse">
                <span className="erp-dot w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
                <span>Saving...</span>
              </span>
            )}
            {syncStatus === 'SAVED_LOCALLY' && (
              <span className="text-[#0F172A] flex items-center gap-1.5">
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
            onClick={saveDraft}
            className="h-9 px-3.5 rounded-[8px] border border-[#E2E8F0] text-[#0F172A] bg-white hover:bg-[#F8FAFC] text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            title="Save draft to LocalStorage"
          >
            <Save className="w-4 h-4 text-[#64748B]" />
            <span className="hidden sm:inline">Save Draft</span>
            <span className="hidden md:inline-block text-[11px] bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] px-1.5 py-0.5 rounded-[5px] font-semibold">
              Ctrl+S
            </span>
          </button>

          {/* Next or Submit Button */}
          {currentStep < 3 ? (
            <button
              type="button"
              onClick={nextStep}
              className="h-9 px-4 sm:px-5 rounded-[8px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all shadow-2xs cursor-pointer"
            >
              <span>Next: {STEP_NAMES[currentStep + 1]}</span>
              <ArrowRight className="w-4 h-4 stroke-[2.2]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submitOrder}
              className="h-9 px-5 rounded-[8px] bg-[#16A34A] hover:bg-[#15803D] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all shadow-2xs cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 stroke-[2.2]" />
              <span>Confirm Order</span>
            </button>
          )}
        </div>

      </div>
    </footer>
  );
};
