import React, { useEffect } from 'react';
import { useOrder } from '../context/OrderContext';
import { ArrowLeft, ArrowRight, Save, CheckCircle2 } from 'lucide-react';

const STEP_NAMES = [
  '',
  'Customer & Order Entry',
  'Master Measurements',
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
      className="fixed bottom-0 right-0 z-40 bg-white border-t border-[#CBD5E1] shadow-[0_-4px_16px_rgba(35,59,93,0.08)] no-print transition-all duration-300"
      style={footerLeft > 0 ? { left: `${footerLeft}px` } : { left: 0 }}
    >
      <div className="w-full px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5">
        
        {/* Left Side: Previous Button & Clear Save Status */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={prevStep}
            disabled={currentStep === 1}
            className={`h-9 px-3.5 rounded-lg border text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              currentStep === 1
                ? 'border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed bg-[#F8FAFC]'
                : 'border-[#CBD5E1] text-[#70416F] hover:bg-[#F1F5F9] active:bg-[#E2E8F0]'
            }`}
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
            <span>Previous</span>
            <span className="hidden md:inline-block ml-1 text-[11px] bg-[#E2E8F0] text-[#475569] px-1.5 py-0.5 rounded font-semibold">
              Alt+P
            </span>
          </button>

          {/* Real-time Save & Sync Status Badge */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold bg-[#F5F1F7] border-[#E8DFEA]">
            {syncStatus === 'SAVING' && (
              <span className="text-[#70416F] flex items-center gap-1.5 animate-pulse">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F5F1F7]0" />
                <span>Saving...</span>
              </span>
            )}
            {syncStatus === 'SAVED_LOCALLY' && (
              <span className="text-[#70416F] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F5F1F7]0" />
                <span>Saved locally</span>
              </span>
            )}
            {syncStatus === 'SYNCED_WITH_DATABASE' && (
              <span className="text-[#70416F] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#70416F]" />
                <span>Synced</span>
              </span>
            )}
            {syncStatus === 'SYNC_FAILED' && (
              <span className="text-red-700 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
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
            className="h-9 px-3.5 rounded-lg border border-[#CBD5E1] text-[#70416F] bg-white hover:bg-[#F8FAFC] text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            title="Save draft to LocalStorage"
          >
            <Save className="w-4 h-4 text-[#70416F]" />
            <span className="hidden sm:inline">Save Draft</span>
            <span className="hidden md:inline-block text-[11px] bg-[#F1F5F9] text-[#64748B] px-1.5 py-0.5 rounded font-semibold">
              Ctrl+S
            </span>
          </button>

          {/* Next or Submit Button */}
          {currentStep < 2 ? (
            <button
              type="button"
              onClick={nextStep}
              className="h-9 px-4 sm:px-5 rounded-lg bg-[#70416F] hover:bg-[#40233F] text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-all shadow-xs cursor-pointer"
            >
              <span>Next: {STEP_NAMES[currentStep + 1]}</span>
              <ArrowRight className="w-4 h-4 stroke-[2.2]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submitOrder}
              className="h-9 px-5 rounded-lg bg-[#16834A] hover:bg-[#11683A] text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-all shadow-xs cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 stroke-[2.2]" />
              <span>Save Order &amp; Send to Cutting / Admin</span>
            </button>
          )}
        </div>

      </div>
    </footer>
  );
};
