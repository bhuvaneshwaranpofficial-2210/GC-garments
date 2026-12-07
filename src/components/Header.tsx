import React, { useState } from 'react';
import { useOrder, AppModule } from '../context/OrderContext';
import { 
  ArrowLeft,
  Scissors, 
  Search, 
  Sparkles, 
  Store, 
  User, 
  Bell,
  HelpCircle,
  Menu,
  ChevronRight
} from 'lucide-react';

interface HeaderProps {
  onOpenSearch: () => void;
  onOpenOrders: () => void;
  onOpenDemo?: () => void;
  onToggleMobileMenu?: () => void;
  onBack?: () => void;
  canGoBack?: boolean;
}

const MODULE_TITLES: Record<AppModule, { title: string; subtitle: string }> = {
  OVERVIEW: { title: 'Production Overview', subtitle: 'Live Pipeline Across All Departments' },
  FRONT_DESK: { title: 'Front Desk', subtitle: 'Customer Management, Order Entry & Measurement Entry' },
  ORDERS: { title: 'Existing Orders Book', subtitle: 'Internal Shop & Tailoring Orders Ledger' },
  ONLINE_ORDERS: { title: 'Online Orders', subtitle: 'Public E-Commerce Storefront Orders' },
  INCOMING_COMMERCE: { title: 'Incoming E-Commerce Work', subtitle: 'Manually Transferred Production Handoffs' },
  CUTTING_DEPT: { title: 'Cutting / Admin Panel', subtitle: 'Unified Order Monitoring, Conversion & Printouts' },
  STITCHING_DEPT: { title: 'Stitching Department', subtitle: 'Tailor Allocation & Work Queue' },
  QC_DEPT: { title: 'QC & Trial', subtitle: 'Quality Audit & Tolerance Checking' },
  DISPATCH_DEPT: { title: 'Dispatch & Delivery', subtitle: 'Counter Handover & Balance Settlement' },
  CUSTOMERS: { title: 'Front Desk — Customer Management', subtitle: 'Client Profiles, Registration & Direct Edit' },
  TAILORS: { title: 'Employee Management', subtitle: 'Master Tailor & Staff Directory' },
  INVENTORY: { title: 'Material Inventory', subtitle: 'Stock Levels & Material Movements' },
  ACCOUNTS: { title: 'Accounts & Payments', subtitle: 'Billing, Collections & Outstanding Balances' },
  BRANCHES: { title: 'Branch Management', subtitle: 'Multi-Branch Operations Directory' },
  ECOMMERCE: { title: 'E-Commerce Management', subtitle: 'Public Storefront Catalogue & Online Enquiries' },
  WEBSITE_MANAGEMENT: { title: 'Website Management', subtitle: 'CMS, Hero Banners, Categories, Collections & Central Media Studio' },
  ACTIVITY_LOGS: { title: 'Activity Logs', subtitle: 'Customer & Order Audit Timeline' },
  WHATSAPP_INBOX: { title: 'WhatsApp Support Inbox', subtitle: 'Meta Cloud API Direct Conversations & Customer Service Window' },
  REPORTS: { title: 'Business Reports', subtitle: 'Production & Financial Auditing' },
  SETTINGS: { title: 'Settings', subtitle: 'Workshop Parameters & Database Status' }
};

export const Header: React.FC<HeaderProps> = ({ 
  onOpenSearch, 
  onOpenOrders,
  onOpenDemo,
  onToggleMobileMenu,
  onBack,
  canGoBack = false,
}) => {
  const { 
    activeModule,
    savedOrders
  } = useOrder();

  const [showHelpDropdown, setShowHelpDropdown] = useState(false);

  // Compute urgent/express pending count for notification badge
  const pendingUrgentCount = savedOrders.filter(
    o => (o.billing.priority === 'Express' || o.billing.priority === 'Urgent') && o.status !== 'DELIVERED'
  ).length;

  const currentModuleInfo = MODULE_TITLES[activeModule] || MODULE_TITLES.FRONT_DESK;

  return (
    <header className="sticky top-0 z-30 w-full bg-white text-[#2B211E] border-b border-[#D7D1C9] no-print">
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-3 sm:gap-6">
          
          {/* Left: Mobile Hamburger, Persistent Back Button & Breadcrumb Identity */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink-0 max-w-[58%] sm:max-w-none">
            {onToggleMobileMenu && (
              <button
                type="button"
                onClick={onToggleMobileMenu}
                className="lg:hidden w-9 h-9 rounded-[8px] bg-[#F0EFEB] hover:bg-[#E6E3DD] border border-[#D7D1C9] text-[#2B211E] flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
                aria-label="Toggle Navigation Drawer"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}

            {onBack && (
              <button
                type="button"
                onClick={onBack}
                disabled={!canGoBack}
                aria-label="Go Back"
                title={canGoBack ? 'Go back to previous page' : 'On home dashboard'}
                className="h-9 px-2.5 sm:px-3 rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB] hover:bg-[#E6E3DD] text-[#2B211E] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Back</span>
              </button>
            )}

            {/* Breadcrumb & Current Module Title */}
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#706862] uppercase font-bold tracking-wider whitespace-nowrap">
                <span className="hidden sm:inline">Giriraj ERP</span>
                <span className="hidden sm:inline text-[#706862]"><ChevronRight className="w-3 h-3 inline" /></span>
                <span className="text-[#2B211E] truncate">{currentModuleInfo.title}</span>
              </div>
              <p className="text-xs font-medium text-[#706862] leading-tight truncate max-w-[220px] xl:max-w-[360px]">
                {currentModuleInfo.subtitle}
              </p>
            </div>
          </div>

          {/* Center: Global Search Bar */}
          <div className="flex-1 max-w-sm lg:max-w-md mx-2 hidden md:block min-w-0">
            <button
              type="button"
              onClick={onOpenSearch}
              className="w-full h-9 px-3.5 bg-[#F0EFEB] hover:bg-[#E6E3DD] text-[#706862] rounded-[8px] text-sm font-medium border border-[#D7D1C9] flex items-center gap-2 transition-all cursor-pointer group min-w-0"
              title="Global search across all customer orders, phones, and bills (Ctrl + K)"
            >
              <Search className="w-4 h-4 shrink-0 text-[#706862] group-hover:text-[#2B211E] transition-colors" />
              <span className="text-[#706862] group-hover:text-[#2B211E] text-xs sm:text-sm truncate flex-1 text-left">
                Search bill no, customer, phone...
              </span>
              <kbd className="ml-auto hidden xl:inline-block shrink-0 text-[11px] font-mono bg-white text-[#706862] border border-[#D7D1C9] px-1.5 py-0.5 rounded-[5px]">
                Ctrl+K
              </kbd>
            </button>
          </div>

          {/* Right: Actions, Help & Profile */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            
            {/* Mobile search button */}
            <button
              type="button"
              onClick={onOpenSearch}
              className="md:hidden w-9 h-9 rounded-[8px] bg-[#F0EFEB] hover:bg-[#E6E3DD] border border-[#D7D1C9] text-[#2B211E] flex items-center justify-center cursor-pointer transition-colors"
              title="Search orders"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Help & Demo Tour Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowHelpDropdown(prev => !prev)}
                className="h-9 px-3 rounded-[8px] bg-[#F0EFEB] hover:bg-[#E6E3DD] text-[#2B211E] text-xs sm:text-sm font-semibold flex items-center gap-1.5 border border-[#D7D1C9] transition-all cursor-pointer whitespace-nowrap"
                title="Help and Walkthrough"
              >
                <HelpCircle className="w-4 h-4 text-[#706862]" />
                <span className="hidden sm:inline">Help</span>
              </button>

              {showHelpDropdown && (
                <div 
                  className="absolute right-0 top-12 w-64 bg-white text-[#2B211E] rounded-[10px] shadow-2xl border border-[#D7D1C9] p-2.5 z-50 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100"
                  onClick={() => setShowHelpDropdown(false)}
                >
                  <div className="px-3 py-2 border-b border-[#D7D1C9]">
                    <span className="text-xs uppercase font-bold text-[#706862] tracking-wider block">
                      Support &amp; Training
                    </span>
                    <strong className="text-sm font-bold text-[#2B211E]">Giriraj Garments ERP</strong>
                  </div>

                  {onOpenDemo && (
                    <button
                      type="button"
                      onClick={onOpenDemo}
                      className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[#F0EFEB] text-[#2B211E] text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-amber-500 fill-amber-500" />
                      <div>
                        <div className="font-bold text-[#2B211E]">Interactive Demo Tour</div>
                        <div className="text-[11px] text-[#706862] font-normal">Step-by-step feature walkthrough</div>
                      </div>
                    </button>
                  )}

                  <div className="px-3 py-2 text-[11px] text-[#706862] border-t border-[#D7D1C9] space-y-1">
                    <div className="flex justify-between">
                      <span>Quick Search:</span>
                      <strong className="font-mono text-[#2B211E]">Ctrl + K</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Save Draft:</span>
                      <strong className="font-mono text-[#2B211E]">Ctrl + S</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Previous Step:</span>
                      <strong className="font-mono text-[#2B211E]">Alt + P</strong>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Notifications Bell — opens Orders book filtered to Urgent/Express */}
            <div className="relative">
              <button
                type="button"
                onClick={onOpenOrders}
                className="w-9 h-9 rounded-[8px] bg-[#F0EFEB] hover:bg-[#E6E3DD] text-[#2B211E] border border-[#D7D1C9] flex items-center justify-center transition-colors cursor-pointer"
                title={pendingUrgentCount > 0 ? `${pendingUrgentCount} Urgent/Express orders — click to view` : 'No urgent orders right now'}
              >
                <Bell className="w-4 h-4" />
                {pendingUrgentCount > 0 && (
                  <span className="erp-dot absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#B84F35] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {pendingUrgentCount}
                  </span>
                )}
              </button>
            </div>

            {/* Current Business Date (Asia/Kolkata) */}
            <div className="hidden lg:flex items-center h-9 px-3 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9] text-xs font-semibold text-[#2B211E] tabular-nums">
              {new Date().toLocaleDateString('en-IN', {
                timeZone: 'Asia/Kolkata',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </div>

            {/* Staff / Counter Badge & User Profile */}
            <div className="flex items-center gap-2.5 pl-2.5 border-l border-[#D7D1C9]">
              <div className="hidden xl:flex flex-col text-right">
                <span className="text-[13px] font-bold text-[#2B211E] leading-tight">
                  Master Counter
                </span>
                <span className="text-[11px] font-medium text-[#706862] flex items-center justify-end gap-1">
                  <Store className="w-3 h-3 text-[#B84F35]" />
                  <span>Main Studio</span>
                </span>
              </div>

              <div className="w-9 h-9 rounded-[8px] bg-[#2B211E] text-white flex items-center justify-center font-bold cursor-pointer hover:bg-[#3B2B25] transition-colors">
                <User className="w-4 h-4" />
              </div>
            </div>

          </div>

        </div>
      </div>
    </header>
  );
};
