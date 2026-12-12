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
    <div className="relative px-2.5 pt-2.5 pb-2 border-b border-[#D6B66B]/25 bg-[#080808]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Switch management workspace"
        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[7px] border border-[#D6B66B]/35 bg-[#111111] hover:border-[#D6B66B] text-white transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 bg-[#D6B66B] text-[#080808]">
            {isErp ? <Building2 className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
          </div>
          {!collapsed && (
            <div className="text-left min-w-0">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-[#D6B66B]">
                Workspace
              </p>
              <p className="text-xs font-bold tracking-wide truncate text-white">
                {isErp ? 'WALK-IN ERP' : 'E-COMMERCE MANAGEMENT'}
              </p>
            </div>
          )}
        </div>
        {!collapsed && (
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-[#D6B66B] transition-transform ${open ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      {open && (
        <div className="absolute left-2.5 right-2.5 top-full mt-1 z-50 rounded-[7px] border border-[#D6B66B] bg-[#111111] text-white shadow-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              if (!isErp) onSwitchToErp();
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
              isErp
                ? 'bg-[#1A160B] font-bold text-[#D6B66B]'
                : 'hover:bg-[#1A160B] text-white'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 shrink-0 text-[#D6B66B]" />
              <span className="truncate">WALK-IN ERP</span>
            </span>
            {isErp && <Check className="w-3.5 h-3.5 text-[#D6B66B] shrink-0" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              if (isErp) onSwitchToCommerce();
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs border-t border-[#D6B66B]/20 transition-colors cursor-pointer ${
              !isErp
                ? 'bg-[#1A160B] font-bold text-[#D6B66B]'
                : 'hover:bg-[#1A160B] text-white'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <ShoppingBag className="w-4 h-4 shrink-0 text-[#D6B66B]" />
              <span className="truncate">E-COMMERCE MANAGEMENT</span>
            </span>
            {!isErp && <Check className="w-3.5 h-3.5 text-[#D6B66B] shrink-0" />}
          </button>
        </div>
      )}
    </div>
  );
};
