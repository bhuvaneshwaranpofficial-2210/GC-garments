import React, { useEffect } from 'react';
import { useOrder, AppModule, useErpUi } from '../context/OrderContext';
import { useResizableSidebar } from '../hooks/useResizableSidebar';
import { 
  LayoutDashboard,
  TrendingUp, 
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
  LogOut,
  Megaphone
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
  staffTabPermissions?: Record<string, any>;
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
  staffTabPermissions,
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

  const {
    setSidebarCollapsed,
    sidebarWidth,
    setSidebarWidth,
    isSidebarResizing,
    setIsSidebarResizing,
  } = useErpUi();

  const {
    width: draggedWidth,
    isResizing: localResizing,
    handlePointerDown: handleResizePointerDown,
    handleDoubleClick: handleResizeDoubleClick,
  } = useResizableSidebar({
    storageKey: 'giriraj_erp_sidebar_width',
    defaultWidth: 240,
    minWidth: 190,
    maxWidth: 420,
    isCollapsed,
    onExpandFromDrag: () => setSidebarCollapsed(false),
  });

  useEffect(() => {
    setSidebarWidth(draggedWidth);
  }, [draggedWidth, setSidebarWidth]);

  useEffect(() => {
    setIsSidebarResizing(localResizing);
  }, [localResizing, setIsSidebarResizing]);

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
    // ── SHOP ORDERS SECTION ──
    {
      id: 'SHOP_DASHBOARD',
      label: 'Shop Dashboard',
      shortLabel: 'Shop Dash',
      icon: LayoutDashboard,
      section: 'SHOP ORDERS'
    },
    {
      id: 'ORDER_INTAKE',
      label: 'Order Intake',
      shortLabel: 'Intake',
      icon: PlusCircle,
    },
    {
      id: 'SHOP_ORDERS',
      label: 'Shop Order Management',
      shortLabel: 'Shop Orders',
      icon: ShoppingBag,
      badge:
        savedOrders.filter((o) => o.customer?.orderSource === 'SHOP_COUNTER').length > 0
          ? String(savedOrders.filter((o) => o.customer?.orderSource === 'SHOP_COUNTER').length)
          : undefined,
    },
    {
      id: 'SHOP_CUTTING_DEPT',
      label: 'Shop Cutting Admin',
      shortLabel: 'Shop Cut',
      icon: Scissors,
    },
    {
      id: 'SHOP_CUSTOMERS',
      label: 'Shop Customers',
      shortLabel: 'Shop Cust',
      icon: UserCheck,
    },
    {
      id: 'SHOP_DELIVERY',
      label: 'Shop Delivery & Billing',
      shortLabel: 'Delivery',
      icon: Package,
    },
    {
      id: 'SHOP_AUDIT',
      label: 'Shop Business Audit',
      shortLabel: 'Shop Audit',
      icon: BarChart3,
    },
    // ── ONLINE ORDERS SECTION ──
    {
      id: 'OVERVIEW',
      label: 'Online Dashboard',
      shortLabel: 'Online Dash',
      icon: TrendingUp,
      section: 'ONLINE ORDERS'
    },
    {
      id: 'FRONT_DESK',
      label: 'Walk-in Customer',
      shortLabel: 'Walk-in',
      icon: Users,
    },
    {
      id: 'ORDERS',
      label: 'Existing Order Book',
      shortLabel: 'Order Book',
      icon: BookOpen,
      badge: savedOrders.length > 0 ? String(savedOrders.length) : undefined
    },
    {
      id: 'CUTTING_DEPT',
      label: 'Online Cutting Admin',
      shortLabel: 'Online Cut',
      icon: Scissors,
      badge:
        savedOrders.filter(
          (o) => o.customer?.orderSource !== 'SHOP_COUNTER' && getOrderPipelineBucket(o) === 'CUTTING'
        ).length > 0
          ? String(
              savedOrders.filter(
                (o) => o.customer?.orderSource !== 'SHOP_COUNTER' && getOrderPipelineBucket(o) === 'CUTTING'
              ).length
            )
          : undefined,
      badgeColor: 'bg-[#FFFDF7] text-[#111111]'
    },
    {
      id: 'STITCHING_DEPT',
      label: 'Stitching & Wages',
      shortLabel: 'Stitching',
      icon: Sparkles,
      badge: stitchingCount > 0 ? String(stitchingCount) : undefined,
    },
    {
      id: 'DISPATCH_DEPT',
      label: 'Dispatch & Delivery',
      shortLabel: 'Dispatch',
      icon: Package,
      badge: dispatchCount > 0 ? String(dispatchCount) : undefined,
    },
    {
      id: 'INCOMING_COMMERCE',
      label: 'Incoming Commerce Work',
      shortLabel: 'Commerce In',
      icon: Globe,
    },
    {
      id: 'CUSTOMERS',
      label: 'Customer Management',
      shortLabel: 'Customers',
      icon: UserCheck,
      section: 'CUSTOMERS'
    },
    {
      id: 'CUSTOMER_COMMUNICATION',
      label: 'Customer Communication',
      shortLabel: 'Campaigns',
      icon: Megaphone,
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
      id: 'INVENTORY',
      label: 'Material Inventory',
      shortLabel: 'Inventory',
      icon: Boxes,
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
      id: 'WORKER_MANAGEMENT',
      label: 'Worker Management',
      shortLabel: 'Workers',
      icon: ShieldCheck,
      section: 'ADMINISTRATION'
    },
    {
      id: 'SETTINGS',
      label: 'Settings',
      shortLabel: 'Settings',
      icon: Settings,
      section: 'SYSTEM'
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
        style={{ ['--erp-sidebar-w' as any]: `${isCollapsed ? 64 : sidebarWidth}px` }}
        className={`fixed top-0 bottom-0 left-0 z-40 bg-[#080808] text-white border-r border-[#D6B66B]/25 flex flex-col ${
          isSidebarResizing ? '' : 'transition-all duration-300'
        } no-print ${
          // Mobile drawer classes
          isMobileOpen 
            ? 'translate-x-0 w-72 shadow-2xl' 
            : '-translate-x-full lg:translate-x-0'
        } lg:w-[var(--erp-sidebar-w)]`}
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
        <div
          className={`h-12 flex items-center border-b border-[#D6B66B]/25 bg-[#080808] ${
            isCollapsed && !isMobileOpen ? 'px-0 justify-center' : 'px-3 justify-between'
          }`}
        >
          {(!isCollapsed || isMobileOpen) && (
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-7 h-7 rounded-[6px] bg-[#D6B66B] text-[#080808] flex items-center justify-center font-bold text-[11px] flex-shrink-0 shadow-2xs">
                GCG
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[12px] font-bold text-white tracking-tight leading-tight truncate">
                  GIRIRAJ CITY GARMENTS
                </span>
                <span className="text-[10px] text-[#D6B66B] font-medium uppercase truncate">
                  {staffRole ? `${staffRole} · ERP` : 'Enterprise ERP'}
                </span>
              </div>
            </div>
          )}

          {/* Desktop Collapse / Expand Toggle Button */}
          <button
            type="button"
            onClick={toggleCollapse}
            className={`hidden lg:flex items-center justify-center transition-all cursor-pointer ${
              isCollapsed && !isMobileOpen
                ? 'w-9 h-9 rounded-[8px] bg-[#14120A] hover:bg-[#1E190C] text-[#D6B66B] border border-[#D6B66B]/45'
                : 'w-7 h-7 rounded-[6px] bg-[#111111] hover:bg-[#1E190C] text-[#D6B66B] border border-[#D6B66B]/35'
            }`}
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden w-7 h-7 rounded-[6px] bg-[#111111] border border-[#D6B66B]/35 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Action: Order Intake (Role-gated) */}
        {(!staffRole || isModuleAllowedForRole(staffRole, 'ORDER_INTAKE', staffTabPermissions)) && (
          <div className="p-2 border-b border-[#D6B66B]/20 bg-[#080808] flex justify-center">
            <button
              type="button"
              onClick={() => {
                createNewOrder();
                setActiveModule('ORDER_INTAKE');
                onCloseMobile();
              }}
              className={`bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs ${
                isCollapsed && !isMobileOpen
                  ? 'w-9 h-9 rounded-[8px] px-0'
                  : 'w-full h-8 rounded-[6px] px-2.5'
              }`}
              title="Open Quick Order Intake & Three-Fold Printout"
            >
              <PlusCircle className="w-4 h-4 flex-shrink-0" />
              {(!isCollapsed || isMobileOpen) && <span>Order Intake</span>}
            </button>
          </div>
        )}

        {/* Main Navigation List */}
        <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-1 bg-[#080808]">
          {NAV_ITEMS.filter((item) => !staffRole || isModuleAllowedForRole(staffRole, item.id, staffTabPermissions)).map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;

            return (
              <React.Fragment key={item.id}>
                {item.section && (!isCollapsed || isMobileOpen) && (
                  <div className="px-2 pt-2 pb-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#D6B66B]/85">
                    {item.section}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`flex items-center transition-all group relative cursor-pointer ${
                    isCollapsed && !isMobileOpen
                      ? `w-10 h-9 mx-auto justify-center rounded-[8px] px-0 border ${
                          isActive
                            ? 'bg-[#1A160B] text-[#D6B66B] border-[#D6B66B]/60 shadow-2xs'
                            : 'text-white/80 hover:bg-[#14120A] hover:text-[#D6B66B] border-transparent'
                        }`
                      : `w-full h-8 gap-2 px-2 rounded-[6px] text-[12px] border-l-2 ${
                          isActive
                            ? 'bg-[#1A160B] text-[#D6B66B] font-semibold border-[#D6B66B] shadow-2xs'
                            : 'text-white/90 hover:bg-[#14120A] hover:text-[#D6B66B] font-medium border-transparent'
                        }`
                  }`}
                  title={isCollapsed ? item.label : undefined}
                >
                <Icon 
                  className={`w-[15px] h-[15px] flex-shrink-0 transition-colors ${
                    isActive ? 'text-[#D6B66B]' : 'text-white/75 group-hover:text-[#D6B66B]'
                  }`} 
                />

                {(!isCollapsed || isMobileOpen) && (
                  <span className="flex-1 text-left truncate">
                    {item.label}
                  </span>
                )}

                {/* Badge indicator */}
                {item.badge && (!isCollapsed || isMobileOpen) && (
                  <span className={`text-[10.5px] font-bold px-1.5 py-0.5 rounded-[5px] tabular-nums ${
                    isActive
                      ? 'bg-[#D6B66B] text-[#080808]'
                      : 'bg-[#1A160B] text-[#F5EBD0] border border-[#D6B66B]/30'
                  }`}>
                    {item.badge}
                  </span>
                )}

                {/* Collapsed Tooltip Hover */}
                {isCollapsed && !isMobileOpen && (
                  <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-[#080808] border border-[#D6B66B] text-white text-xs font-semibold rounded-[7px] shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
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
        <div className="p-2 border-t border-[#D6B66B]/25 bg-[#080808] space-y-1.5 flex flex-col items-center">
          {/* Staff Sign Out Button */}
          {onLogout && (
            <button
              type="button"
              onClick={() => {
                onLogout();
                onCloseMobile();
              }}
              className={`bg-[#111111] hover:bg-[#1A160B] text-white border border-[#D6B66B]/30 hover:border-[#D6B66B] font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isCollapsed && !isMobileOpen ? 'w-10 h-8 rounded-[8px] px-0' : 'w-full h-8 rounded-[7px] px-3'
              }`}
              title="Sign Out of ERP"
            >
              <LogOut className="w-3.5 h-3.5 flex-shrink-0 text-[#D6B66B]" />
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
              className={`bg-[#111111] border border-[#D6B66B]/30 hover:border-[#D6B66B] hover:bg-[#1A160B] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isCollapsed && !isMobileOpen ? 'w-10 h-8 rounded-[8px] px-0' : 'w-full h-8 rounded-[7px] px-3'
              }`}
              title="View Public Website"
            >
              <ExternalLink className="w-3.5 h-3.5 flex-shrink-0 text-[#D6B66B]" />
              {(!isCollapsed || isMobileOpen) && <span>View Public Website</span>}
            </button>
          )}

          {/* Database Health Pill */}
          <div 
            className={`flex items-center gap-1.5 border text-xs font-semibold ${
              isConnected
                ? 'bg-[#0C261A] border-[#168451]/60 text-[#6EE7B7]'
                : 'bg-[#2B1D0A] border-[#D58A24]/60 text-[#FCD34D]'
            } ${isCollapsed && !isMobileOpen ? 'w-10 h-8 rounded-[8px] justify-center px-0' : 'w-full px-2.5 py-1.5 rounded-[7px]'}`}
            title={isConnected ? `Connected to MySQL: ${dbStatus?.name}` : 'Storage: Offline'}
          >
            <Database className="w-3.5 h-3.5 flex-shrink-0" />
            {(!isCollapsed || isMobileOpen) && (
              <span className="truncate flex-1">
                {isConnected ? 'MariaDB Live' : 'Offline Fallback'}
              </span>
            )}
            <span className={`erp-dot w-2 h-2 rounded-full flex-shrink-0 ${isConnected ? 'bg-[#168451] animate-pulse' : 'bg-[#B42335]'}`} />
          </div>
        </div>

        {/* Desktop Right-Edge Drag-to-Resize Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize ERP sidebar"
          title="Drag edge to resize sidebar (double-click to reset)"
          onPointerDown={handleResizePointerDown}
          onDoubleClick={handleResizeDoubleClick}
          className={`hidden lg:block absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize z-50 transition-colors ${
            localResizing ? 'bg-[#D6B66B]' : 'hover:bg-[#D6B66B]/60'
          }`}
        />

      </aside>
    </>
  );
};
