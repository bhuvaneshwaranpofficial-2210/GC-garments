import React, { useEffect } from 'react';
import { useOrder, AppModule } from '../context/OrderContext';
import { 
  LayoutDashboard,
  TrendingUp, 
  Store, 
  BookOpen, 
  Scissors, 
  Users, 
  ShieldCheck, 
  Package, 
  UserCheck, 
  Briefcase, 
  BarChart3, 
  Settings, 
  ChevronLeft, 
  ChevronRight, 
  Database, 
  Sparkles,
  PlusCircle,
  X,
  Menu,
  Boxes,
  IndianRupee,
  Building2,
  Globe,
  ShoppingBag,
  LayoutGrid,
  ExternalLink,
  Activity,
  MessageSquare,
  LogOut
} from 'lucide-react';
import { isModuleAllowedForRole } from '../utils/rbac';
import { getOrderPipelineBucket } from '../utils/pipelineStage';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';

interface SidebarNavProps {
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenDemo?: () => void;
  onOpenOrdersModal?: () => void;
  onOpenPublicWebsite?: () => void;
  staffRole?: string;
  onLogout?: () => void;
}

interface NavItem {
  id: AppModule;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  section?: string;
  badge?: string;
  badgeColor?: string;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  isMobileOpen,
  onCloseMobile,
  onOpenDemo,
  onOpenOrdersModal,
  onOpenPublicWebsite,
  staffRole,
  onLogout
}) => {
  const { 
    activeModule, 
    setActiveModule, 
    createNewOrder, 
    dbStatus, 
    savedOrders,
    isSidebarCollapsed: isCollapsed,
    toggleSidebarCollapse: toggleCollapse,
  } = useOrder();

  // Close mobile drawer on resize to desktop or Escape key
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024 && isMobileOpen) {
        onCloseMobile();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMobileOpen) {
        onCloseMobile();
      }
    };
    window.addEventListener('resize', handleResize);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileOpen, onCloseMobile]);

  // Compute live counts using shared mutually exclusive pipeline bucket helper
  const cuttingCount = savedOrders.filter(o => getOrderPipelineBucket(o) === 'CUTTING').length;
  const stitchingCount = savedOrders.filter(o => getOrderPipelineBucket(o) === 'STITCHING').length;
  const qcCount = savedOrders.filter(o => getOrderPipelineBucket(o) === 'QC').length;
  const dispatchCount = savedOrders.filter(o => getOrderPipelineBucket(o) === 'DISPATCH').length;

  const NAV_ITEMS: NavItem[] = [
    {
      id: 'OVERVIEW',
      label: 'Dashboard',
      shortLabel: 'Dashboard',
      icon: LayoutDashboard,
      section: 'OVERVIEW'
    },
    {
      id: 'CUSTOMERS',
      label: 'Customer Management',
      shortLabel: 'Customers',
      icon: UserCheck,
      section: 'CUSTOMERS'
    },
    {
      id: 'FRONT_DESK',
      label: 'New Orders',
      shortLabel: 'New Orders',
      icon: Store,
      section: 'ORDER MANAGEMENT'
    },
    {
      id: 'ORDERS',
      label: 'Existing Order Book',
      shortLabel: 'Order Book',
      icon: BookOpen,
      badge: savedOrders.length > 0 ? String(savedOrders.length) : undefined
    },
    {
      id: 'ONLINE_ORDERS',
      label: 'Online Orders',
      shortLabel: 'Online',
      icon: ShoppingBag
    },
    {
      id: 'INCOMING_COMMERCE',
      label: 'Incoming E-commerce Work',
      shortLabel: 'Commerce Work',
      icon: ShoppingBag
    },
    {
      id: 'CUTTING_DEPT',
      label: 'Cutting Admin Panel',
      shortLabel: 'Cutting',
      icon: Scissors,
      section: 'PRODUCTION',
      badge: cuttingCount > 0 ? String(cuttingCount) : undefined,
      badgeColor: 'bg-[#F0EFEB] text-[#2B211E]'
    },
    {
      id: 'DISPATCH_DEPT',
      label: 'Front Desk (Dispatch)',
      shortLabel: 'Front Desk',
      icon: Package,
      badge: dispatchCount > 0 ? String(dispatchCount) : undefined,
      badgeColor: 'bg-teal-50 text-teal-800'
    },
    {
      id: 'WHATSAPP_INBOX',
      label: 'WhatsApp Inbox',
      shortLabel: 'WA Inbox',
      icon: MessageSquare,
      section: 'CUSTOMER SUPPORT'
    },
    {
      id: 'TAILORS',
      label: 'Employee Management',
      shortLabel: 'Employees',
      icon: Briefcase,
      section: 'BUSINESS MANAGEMENT'
    },
    {
      id: 'BRANCHES',
      label: 'Branch Management',
      shortLabel: 'Branches',
      icon: Building2
    },
    {
      id: 'ACCOUNTS',
      label: 'Accounts & Finance',
      shortLabel: 'Accounts',
      icon: IndianRupee,
      section: 'FINANCE'
    },
    {
      id: 'REPORTS',
      label: 'Business Reports',
      shortLabel: 'Reports',
      icon: BarChart3,
      section: 'ANALYTICS'
    },
    {
      id: 'ACTIVITY_LOGS',
      label: 'Activity Logs',
      shortLabel: 'Logs',
      icon: Activity,
      section: 'SYSTEM'
    },
    {
      id: 'SETTINGS',
      label: 'Settings',
      shortLabel: 'Settings',
      icon: Settings
    }
  ];

  const handleNavClick = (id: AppModule) => {
    setActiveModule(id);
    onCloseMobile();
  };

  const isConnected = dbStatus?.connected;

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden transition-opacity"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 bg-[#2B211E] text-slate-100 border-r border-[#3B2B25] flex flex-col transition-all duration-300 no-print ${
          // Mobile drawer classes
          isMobileOpen 
            ? 'translate-x-0 w-72 shadow-2xl' 
            : '-translate-x-full lg:translate-x-0'
        } ${
          // Desktop collapsed vs expanded width
          isCollapsed ? 'lg:w-[76px]' : 'lg:w-[260px]'
        }`}
      >
        {/* Permanent Workspace Switcher */}
        <WorkspaceSwitcher
          activeWorkspace="ERP"
          collapsed={isCollapsed && !isMobileOpen}
          onSwitchToErp={() => onCloseMobile()}
          onSwitchToCommerce={() => {
            onCloseMobile();
            window.history.pushState({}, '', '/commerce/dashboard');
            window.dispatchEvent(new PopStateEvent('popstate'));
          }}
        />

        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#3B2B25] bg-[#2B211E]">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-[8px] bg-[#B84F35] text-white flex items-center justify-center font-bold text-xs flex-shrink-0 shadow-2xs">
              GCG
            </div>
            {(!isCollapsed || isMobileOpen) && (
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] font-bold text-white tracking-tight leading-tight truncate">
                  GIRIRAJ CITY GARMENTS
                </span>
                <span className="text-[11px] text-slate-400 font-medium uppercase truncate">
                  {staffRole ? `${staffRole} · ERP` : 'Enterprise ERP'}
                </span>
              </div>
            )}
          </div>

          {/* Desktop Collapse Toggle Button */}
          <button
            type="button"
            onClick={toggleCollapse}
            className="hidden lg:flex w-8 h-8 rounded-[8px] bg-[#3B2B25] hover:bg-slate-700 text-slate-200 border border-slate-700 items-center justify-center transition-all cursor-pointer"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden w-8 h-8 rounded-[8px] bg-[#3B2B25] text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Action: New Order Booking */}
        <div className="p-3 border-b border-[#3B2B25]">
          <button
            type="button"
            onClick={() => {
              createNewOrder();
              setActiveModule('FRONT_DESK');
              onCloseMobile();
            }}
            className={`w-full h-10 rounded-[8px] bg-[#B84F35] hover:bg-[#9E3F28] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs ${
              isCollapsed && !isMobileOpen ? 'px-0' : 'px-3'
            }`}
            title="Book New Customer Order"
          >
            <PlusCircle className="w-4 h-4 flex-shrink-0" />
            {(!isCollapsed || isMobileOpen) && <span>New Order</span>}
          </button>
        </div>

        {/* Main Navigation List */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5 bg-[#2B211E]">
          {NAV_ITEMS.filter((item) => !staffRole || isModuleAllowedForRole(staffRole, item.id)).map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;

            return (
              <React.Fragment key={item.id}>
                {item.section && (!isCollapsed || isMobileOpen) && (
                  <div className="px-3 pt-3.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                    {item.section}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-[8px] text-[13px] transition-all group relative cursor-pointer ${
                    isActive
                      ? 'bg-[#3B2B25] text-white font-semibold border-l-2 border-[#B84F35] shadow-2xs'
                      : 'text-slate-300 hover:bg-[#3B2B25]/70 hover:text-white font-medium border-l-2 border-transparent'
                  } ${isCollapsed && !isMobileOpen ? 'justify-center px-0' : ''}`}
                  title={isCollapsed ? item.label : undefined}
                >
                <Icon 
                  className={`w-4 h-4 flex-shrink-0 transition-colors ${
                    isActive ? 'text-[#60A5FA]' : 'text-slate-400 group-hover:text-white'
                  }`} 
                />

                {(!isCollapsed || isMobileOpen) && (
                  <span className="flex-1 text-left truncate">
                    {item.label}
                  </span>
                )}

                {/* Badge indicator */}
                {item.badge && (!isCollapsed || isMobileOpen) && (
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-[6px] tabular-nums ${
                    isActive
                      ? 'bg-[#B84F35]/25 text-blue-200'
                      : 'bg-[#3B2B25] text-slate-300'
                  }`}>
                    {item.badge}
                  </span>
                )}

                {/* Collapsed Tooltip Hover */}
                {isCollapsed && !isMobileOpen && (
                  <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-[#2B211E] border border-[#3B2B25] text-white text-xs font-semibold rounded-[8px] shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
                    {item.label}
                    {item.badge && ` (${item.badge})`}
                  </div>
                )}
              </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Bottom Section: Database & Public Site */}
        <div className="p-3 border-t border-[#3B2B25] bg-[#2B211E] space-y-2">
          {/* Staff Sign Out Button */}
          {onLogout && (
            <button
              type="button"
              onClick={() => {
                onLogout();
                onCloseMobile();
              }}
              className={`w-full h-9 rounded-[8px] bg-[#3B2B25] hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isCollapsed && !isMobileOpen ? 'px-0' : 'px-3'
              }`}
              title="Sign Out of ERP"
            >
              <LogOut className="w-3.5 h-3.5 flex-shrink-0 text-slate-300" />
              {(!isCollapsed || isMobileOpen) && <span>Sign Out</span>}
            </button>
          )}

          {/* View Public Website Link */}
          {onOpenPublicWebsite && (
            <button
              type="button"
              onClick={() => {
                onOpenPublicWebsite();
                onCloseMobile();
              }}
              className={`w-full h-9 rounded-[8px] bg-[#3B2B25] border border-slate-700 hover:border-[#B84F35] text-slate-100 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isCollapsed && !isMobileOpen ? 'px-0' : 'px-3'
              }`}
              title="View Public Website"
            >
              <ExternalLink className="w-3.5 h-3.5 flex-shrink-0 text-slate-300" />
              {(!isCollapsed || isMobileOpen) && <span>View Public Website</span>}
            </button>
          )}

          {/* Database Health Pill */}
          <div 
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] border text-xs font-semibold ${
              isConnected
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                : 'bg-amber-950/60 border-amber-700/60 text-amber-300'
            } ${isCollapsed && !isMobileOpen ? 'justify-center px-0' : ''}`}
            title={isConnected ? `Connected to MySQL: ${dbStatus?.name}` : 'Storage: Offline'}
          >
            <Database className="w-3.5 h-3.5 flex-shrink-0" />
            {(!isCollapsed || isMobileOpen) && (
              <span className="truncate flex-1">
                {isConnected ? 'MariaDB Live' : 'Offline Fallback'}
              </span>
            )}
            <span className={`erp-dot w-2 h-2 rounded-full flex-shrink-0 ${isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
          </div>
        </div>

      </aside>
    </>
  );
};
