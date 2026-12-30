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
  ChevronRight,
  Lock,
  Maximize2,
  Minimize2,
} from 'lucide-react';

interface HeaderProps {
  onOpenSearch: () => void;
  onOpenOrders: () => void;
  onOpenDemo?: () => void;
  onToggleMobileMenu?: () => void;
  onBack?: () => void;
  canGoBack?: boolean;
  isKioskLocked?: boolean;
  onToggleKioskLock?: () => void;
}

const MODULE_TITLES: Record<AppModule, { title: string; subtitle: string }> = {
  OVERVIEW: { title: 'Online Orders Dashboard', subtitle: 'Online & Kiosk Production Overview' },
  SHOP_DASHBOARD: { title: 'Shop Orders Dashboard', subtitle: 'Live Counter Shop Orders, Priority & Measurements' },
  ORDER_INTAKE: { title: 'Order Intake', subtitle: 'Quick Counter Intake & Three-Fold Printout' },
  SHOP_ORDERS: { title: 'Shop Order Management', subtitle: 'Shop Order Tracking, Workflow, Priority & Measurements' },
  SHOP_CUTTING_DEPT: { title: 'Shop Cutting Admin', subtitle: 'Shop Cutting & Production Admin' },
  SHOP_CUSTOMERS: { title: 'Shop Customers', subtitle: 'Isolated Shop Customer Directory & Saved Measurements' },
  SHOP_DELIVERY: { title: 'Shop Delivery & Final Billing', subtitle: 'Ready-for-Delivery Queue, Final Price Adjustments & Balance Settlement' },
  SHOP_AUDIT: { title: 'Shop Business Auditing', subtitle: 'Order-Wise Billing Ledger, Advance, Balance, Weekly & Monthly Sales' },
  FRONT_DESK: { title: 'Walk-in Customer', subtitle: 'Customer Self-Service Tailoring Kiosk' },
  ORDERS: { title: 'Existing Orders Book', subtitle: 'Internal Shop & Tailoring Orders Ledger' },
  ONLINE_ORDERS: { title: 'Online Orders', subtitle: 'Public E-Commerce Storefront Orders' },
  INCOMING_COMMERCE: { title: 'Incoming E-Commerce Work', subtitle: 'Manually Transferred Production Handoffs' },
  CUTTING_DEPT: { title: 'Online Cutting / Admin Panel', subtitle: 'Online & Kiosk Orders Cutting, Conversion & Printouts' },
  STITCHING_DEPT: { title: 'Stitching Department', subtitle: 'Tailor Allocation & Work Queue' },
  QC_DEPT: { title: 'QC & Trial', subtitle: 'Quality Audit & Tolerance Checking' },
  DISPATCH_DEPT: { title: 'Dispatch & Delivery', subtitle: 'Counter Handover & Balance Settlement' },
  CUSTOMERS: { title: 'Front Desk — Customer Management', subtitle: 'Client Profiles, Registration & Direct Edit' },
  TAILORS: { title: 'Employee Management', subtitle: 'Master Tailor & Staff Directory' },
  INVENTORY: { title: 'Material Inventory', subtitle: 'Stock Levels & Material Movements' },
  ACCOUNTS: { title: 'Accounts & Payments', subtitle: 'Billing, Collections & Outstanding Balances' },
  ECOMMERCE: { title: 'E-Commerce Management', subtitle: 'Public Storefront Catalogue & Online Enquiries' },
  WEBSITE_MANAGEMENT: { title: 'Website Management', subtitle: 'CMS, Hero Banners, Categories, Collections & Central Media Studio' },
  CUSTOMER_COMMUNICATION: { title: 'Customer Communication', subtitle: 'WAAPI WhatsApp Campaigns, Utility Notifications, Templates & Delivery Logs' },
  REPORTS: { title: 'Business Reports', subtitle: 'Production & Financial Auditing' },
  WORKER_MANAGEMENT: { title: 'Worker & Access Management', subtitle: 'Super Admin Worker Approval, Roles & Tab-Level Permissions' },
  SETTINGS: { title: 'Settings', subtitle: 'Workshop Parameters & Database Status' }
};

export const Header: React.FC<HeaderProps> = ({ 
  onOpenSearch, 
  onOpenOrders,
  onOpenDemo,
  onToggleMobileMenu,
  onBack,
  canGoBack = false,
  isKioskLocked = false,
  onToggleKioskLock,
}) => {
  const { 
    activeModule,
    savedOrders
  } = useOrder();

  const [showHelpDropdown, setShowHelpDropdown] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen API may be restricted by browser gesture/sandbox rules
    }
  };

  // Compute urgent/express pending count for notification badge
  const pendingUrgentCount = savedOrders.filter(
    o => (o.billing.priority === 'Express' || o.billing.priority === 'Urgent') && o.status !== 'DELIVERED'
  ).length;

  const currentModuleInfo = MODULE_TITLES[activeModule] || MODULE_TITLES.FRONT_DESK;

  return (
    <header className="sticky top-0 z-30 w-full bg-white text-[#111111] border-b border-[#EFE8D8] no-print">
      <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6">
        <div className="h-[52px] flex items-center justify-between gap-2 sm:gap-4">
          
          {/* Left: Mobile Hamburger, Persistent Back Button, Lock Button & Breadcrumb Identity */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 sm:flex-initial">
            {onToggleMobileMenu && !isKioskLocked && (
              <button
                type="button"
                onClick={onToggleMobileMenu}
                className="lg:hidden w-8 h-8 rounded-[7px] bg-[#FFFDF7] hover:bg-[#F5EBD0] border border-[#EFE8D8] text-[#111111] flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
                aria-label="Toggle Navigation Drawer"
              >
                <Menu className="w-4 h-4" />
              </button>
            )}

            {onBack && !isKioskLocked && (
              <button
                type="button"
                onClick={onBack}
                disabled={!canGoBack}
                aria-label="Go Back"
                title={canGoBack ? 'Go back to previous page' : 'On home dashboard'}
                className="h-8 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#111111] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Back</span>
              </button>
            )}

            {onToggleKioskLock && (
              <button
                type="button"
                onClick={onToggleKioskLock}
                aria-label={isKioskLocked ? 'Unlock Kiosk (Staff Sign In)' : 'Lock to Customer Kiosk Mode'}
                title={isKioskLocked ? 'Staff Sign-In required to unlock' : 'Lock tablet to Customer Kiosk Mode'}
                style={{ backgroundColor: '#080808', color: '#D6B66B', padding: '0 12px' }}
                className="h-8 rounded-[7px] border border-[#D6B66B] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>{isKioskLocked ? 'Unlock' : 'Lock'}</span>
              </button>
            )}

            {(isKioskLocked || activeModule === 'FRONT_DESK') && (
              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                aria-label={isFullscreen ? 'Exit Kiosk Fullscreen' : 'Enter Kiosk Fullscreen'}
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Kiosk Fullscreen'}
                className="h-8 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#111111] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
              </button>
            )}

            {/* Breadcrumb & Current Module Title */}
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1 text-[10.5px] text-[#4A3E2D] uppercase font-bold tracking-wider whitespace-nowrap leading-none">
                <span className="hidden sm:inline">Giriraj ERP</span>
                <span className="hidden sm:inline text-[#4A3E2D]"><ChevronRight className="w-3 h-3 inline" /></span>
                <span className="text-[#111111] truncate">{currentModuleInfo.title}</span>
              </div>
              <p className="text-[11.5px] font-medium text-[#4A3E2D] leading-tight truncate max-w-[220px] xl:max-w-[380px] mt-0.5">
                {currentModuleInfo.subtitle}
              </p>
            </div>
          </div>

          {/* Center: Global Search Bar (hidden when kiosk-locked) */}
          {!isKioskLocked && (
          <div className="flex-1 max-w-sm lg:max-w-md mx-2 hidden md:block min-w-0">
            <button
              type="button"
              onClick={onOpenSearch}
              className="w-full h-8 px-3 bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#4A3E2D] rounded-[7px] text-xs font-medium border border-[#EFE8D8] flex items-center gap-2 transition-all cursor-pointer group min-w-0"
              title="Global search across all customer orders, phones, and bills (Ctrl + K)"
            >
              <Search className="w-3.5 h-3.5 shrink-0 text-[#4A3E2D] group-hover:text-[#111111] transition-colors" />
              <span className="text-[#4A3E2D] group-hover:text-[#111111] text-xs truncate flex-1 text-left">
                Search bill no, customer, phone...
              </span>
              <kbd className="ml-auto hidden xl:inline-block shrink-0 text-[10px] font-mono bg-white text-[#4A3E2D] border border-[#EFE8D8] px-1.5 py-0.5 rounded-[4px]">
                Ctrl+K
              </kbd>
            </button>
          </div>
          )}

          {/* Right: Actions, Help & Profile (hidden when kiosk-locked) */}
          {!isKioskLocked && (
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            
            {/* Mobile search button */}
            <button
              type="button"
              onClick={onOpenSearch}
              className="md:hidden w-8 h-8 rounded-[7px] bg-[#FFFDF7] hover:bg-[#F5EBD0] border border-[#EFE8D8] text-[#111111] flex items-center justify-center cursor-pointer transition-colors"
              title="Search orders"
            >
              <Search className="w-3.5 h-3.5" />
            </button>

            {/* Help & Demo Tour Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowHelpDropdown(prev => !prev)}
                className="h-8 w-8 px-0 sm:w-auto sm:px-2.5 justify-center rounded-[7px] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#111111] text-xs font-semibold flex items-center gap-1.5 border border-[#EFE8D8] transition-all cursor-pointer whitespace-nowrap"
                title="Help and Walkthrough"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#4A3E2D]" />
                <span className="hidden sm:inline">Help</span>
              </button>

              {showHelpDropdown && (
                <div 
                  className="absolute right-0 top-10 w-64 bg-white text-[#111111] rounded-[10px] shadow-2xl border border-[#EFE8D8] p-2 z-50 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100"
                  onClick={() => setShowHelpDropdown(false)}
                >
                  <div className="px-2.5 py-1.5 border-b border-[#EFE8D8]">
                    <span className="text-[11px] uppercase font-bold text-[#4A3E2D] tracking-wider block">
                      Support &amp; Training
                    </span>
                    <strong className="text-xs font-bold text-[#111111]">Giriraj Garments ERP</strong>
                  </div>

                  {onOpenDemo && (
                    <button
                      type="button"
                      onClick={onOpenDemo}
                      className="w-full text-left px-2.5 py-2 rounded-[7px] hover:bg-[#FFFDF7] text-[#111111] text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      <div>
                        <div className="font-bold text-[#111111]">Interactive Demo Tour</div>
                        <div className="text-[11px] text-[#4A3E2D] font-normal">Step-by-step feature walkthrough</div>
                      </div>
                    </button>
                  )}

                  <div className="px-2.5 py-1.5 text-[11px] text-[#4A3E2D] border-t border-[#EFE8D8] space-y-1">
                    <div className="flex justify-between">
                      <span>Quick Search:</span>
                      <strong className="font-mono text-[#111111]">Ctrl + K</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Save Draft:</span>
                      <strong className="font-mono text-[#111111]">Ctrl + S</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Previous Step:</span>
                      <strong className="font-mono text-[#111111]">Alt + P</strong>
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
                className="w-8 h-8 rounded-[7px] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#111111] border border-[#EFE8D8] flex items-center justify-center transition-colors cursor-pointer"
                title={pendingUrgentCount > 0 ? `${pendingUrgentCount} Urgent/Express orders — click to view` : 'No urgent orders right now'}
              >
                <Bell className="w-3.5 h-3.5" />
                {pendingUrgentCount > 0 && (
                  <span className="erp-dot absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#D6B66B] text-[#080808] text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {pendingUrgentCount}
                  </span>
                )}
              </button>
            </div>

            {/* Current Business Date (Asia/Kolkata) */}
            <div className="hidden lg:flex items-center h-8 px-2.5 rounded-[7px] bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-semibold text-[#111111] tabular-nums">
              {new Date().toLocaleDateString('en-IN', {
                timeZone: 'Asia/Kolkata',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </div>

            {/* Staff / Counter Badge & User Profile */}
            <div className="flex items-center gap-2 pl-1.5 sm:pl-2 border-l border-[#EFE8D8]">
              <div className="hidden xl:flex flex-col text-right">
                <span className="text-xs font-bold text-[#111111] leading-tight">
                  Master Counter
                </span>
                <span className="text-[10.5px] font-medium text-[#4A3E2D] flex items-center justify-end gap-1">
                  <Store className="w-3 h-3 text-[#8F702E]" />
                  <span>Main Studio</span>
                </span>
              </div>

              <div className="w-8 h-8 rounded-[7px] bg-[#111111] text-white flex items-center justify-center font-bold cursor-pointer hover:bg-[#1A1710] transition-colors">
                <User className="w-3.5 h-3.5" />
              </div>
            </div>

          </div>
          )}

        </div>
      </div>
    </header>
  );
};
