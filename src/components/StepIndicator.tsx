import React from 'react';
import { useOrder } from '../context/OrderContext';
import { Check, User, Ruler, CreditCard } from 'lucide-react';

interface StepItem {
  step: number;
  label: string;
  subLabel: string;
  icon: React.ReactNode;
}

const STEPS: StepItem[] = [
  { step: 1, label: 'Customer & Order Details', subLabel: 'Customer & Dress Selection', icon: <User className="w-4 h-4" /> },
  { step: 2, label: 'Measurements', subLabel: 'Body Ledger & Specs', icon: <Ruler className="w-4 h-4" /> },
  { step: 3, label: 'Billing & Payment', subLabel: 'Invoice, Advance & Confirm', icon: <CreditCard className="w-4 h-4" /> },
];

export const StepIndicator: React.FC = () => {
  const { currentStep, setCurrentStep, nextStep } = useOrder();

  const handleStepClick = (targetStep: number) => {
    if (targetStep === currentStep) return;
    // If going forward, run basic validation
    if (targetStep > currentStep) {
      nextStep();
    } else {
      setCurrentStep(targetStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="w-full bg-white border border-[#D7D1C9] rounded-[10px] shadow-2xs sticky top-16 z-30 no-print mt-4">
      <div className="w-full px-4 sm:px-5 py-2.5">
        <div className="flex items-center justify-between overflow-x-auto scrollbar-none gap-2">
          {STEPS.map((item, index) => {
            const isCompleted = item.step < currentStep;
            const isCurrent = item.step === currentStep;

            return (
              <React.Fragment key={item.step}>
                {/* Step Pill */}
                <button
                  type="button"
                  onClick={() => handleStepClick(item.step)}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[8px] transition-all text-left whitespace-nowrap cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#B84F35]/30 ${
                    isCurrent
                      ? 'bg-[#B84F35] text-white shadow-2xs'
                      : isCompleted
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                      : 'bg-[#F0EFEB] text-[#706862] border border-[#D7D1C9] hover:bg-[#E6E3DD]'
                  }`}
                >
                  {/* Step Number or Check */}
                  <span
                    className={`w-6 h-6 rounded-[6px] flex items-center justify-center font-bold text-[11px] ${
                      isCurrent
                        ? 'bg-white text-[#B84F35]'
                        : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#D7D1C9] text-[#706862]'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : `0${item.step}`}
                  </span>

                  {/* Step Labels */}
                  <div className="flex flex-col">
                    <span
                      className={`text-[10px] uppercase font-bold tracking-wider leading-none ${
                        isCurrent
                          ? 'text-blue-100'
                          : isCompleted
                          ? 'text-emerald-700'
                          : 'text-[#706862]'
                      }`}
                    >
                      Step 0{item.step}
                    </span>
                    <span
                      className={`text-xs sm:text-[13px] font-bold leading-tight mt-0.5 ${
                        isCurrent
                          ? 'text-white'
                          : isCompleted
                          ? 'text-emerald-900'
                          : 'text-[#2B211E]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                </button>

                {/* Connecting Line */}
                {index < STEPS.length - 1 && (
                  <div
                    className={`flex-1 min-w-[16px] max-w-[60px] h-0.5 mx-1 hidden sm:block ${
                      item.step < currentStep ? 'bg-emerald-500' : 'bg-[#D7D1C9]'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
};
