import React, { useState } from 'react';
import { Building2, ShoppingBag, ChevronDown, Check } from 'lucide-react';

interface WorkspaceSwitcherProps {
  activeWorkspace: 'ERP' | 'COMMERCE';
  collapsed?: boolean;
  onSwitchToErp: () => void;
  onSwitchToCommerce: () => void;
}

export const WorkspaceSwitcher: React.FC<WorkspaceSwitcherProps> = ({
  activeWorkspace,
  collapsed = false,
  onSwitchToErp,
  onSwitchToCommerce,
}) => {
  const [open, setOpen] = useState(false);

  const isErp = activeWorkspace === 'ERP';

  return (
    <div
      className={`relative px-3 pt-3 pb-2.5 border-b ${
        isErp ? 'border-[#1E293B]' : 'border-[#303642]'
      }`}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Switch management workspace"
        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] border transition-colors cursor-pointer ${
          isErp
            ? 'bg-[#1E293B] border-[#334155] hover:border-[#2563EB] text-white'
            : 'bg-[#1D212A] border-[#303642] hover:border-[#B99A67] text-[#E8EAF0]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 ${
              isErp ? 'bg-[#2563EB] text-white' : 'bg-[#B99A67] text-[#111318]'
            }`}
          >
            {isErp ? <Building2 className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
          </div>
          {!collapsed && (
            <div className="text-left min-w-0">
              <p
                className={`text-[10px] uppercase tracking-wider font-semibold ${
                  isErp ? 'text-slate-400' : 'text-[#929AAA]'
                }`}
              >
                Workspace
              </p>
              <p className="text-xs font-bold tracking-wide truncate">
                {isErp ? 'WALK-IN ERP' : 'E-COMMERCE MANAGEMENT'}
              </p>
            </div>
          )}
        </div>
        {!collapsed && (
          <ChevronDown
            className={`w-4 h-4 shrink-0 transition-transform ${
              isErp ? 'text-slate-400' : 'text-[#B99A67]'
            } ${open ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      {open && (
        <div
          className={`absolute left-3 right-3 top-full mt-1 z-50 rounded-[8px] border shadow-2xl overflow-hidden ${
            isErp
              ? 'bg-[#1E293B] border-[#334155] text-white'
              : 'bg-[#1D212A] border-[#303642] text-[#E8EAF0]'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              if (!isErp) onSwitchToErp();
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
              isErp
                ? 'bg-[#2563EB]/20 font-bold text-white'
                : 'hover:bg-[#252A35]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 shrink-0 text-[#60A5FA]" />
              <span className="truncate">WALK-IN ERP</span>
            </span>
            {isErp && <Check className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              if (isErp) onSwitchToCommerce();
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors cursor-pointer border-t ${
              isErp ? 'border-[#334155]' : 'border-[#303642]'
            } ${!isErp ? 'bg-[#252A35] font-bold text-[#B99A67]' : 'hover:bg-slate-700/60'}`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <ShoppingBag className="w-4 h-4 text-[#B99A67] shrink-0" />
              <span className="truncate">E-COMMERCE MANAGEMENT</span>
            </span>
            {!isErp && <Check className="w-3.5 h-3.5 text-[#B99A67] shrink-0" />}
          </button>
        </div>
      )}
    </div>
  );
};
