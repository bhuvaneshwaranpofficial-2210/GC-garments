import React, { useState, useEffect, Suspense, lazy } from 'react';
import { OrderProvider, useOrder, useErpUi } from './context/OrderContext';
import { Header } from './components/Header';
import { SidebarNav } from './components/SidebarNav';
import { StepIndicator } from './components/StepIndicator';
import { BottomNav } from './components/BottomNav';
import { CheckCircle, Info, AlertTriangle, Lock, X } from 'lucide-react';
import { Order, WhatsAppNotificationRecord } from './types/order';

const Page1Customer = lazy(() => import('./pages/Page1Customer').then(m => ({ default: m.Page1Customer })));
const OrderIntakeQuickPage = lazy(() => import('./pages/OrderIntakeQuickPage').then(m => ({ default: m.OrderIntakeQuickPage })));
const ShopOrdersView = lazy(() => import('./modules/orders/ShopOrdersView').then(m => ({ default: m.ShopOrdersView })));
const ShopDashboardView = lazy(() => import('./modules/orders/ShopDashboardView').then(m => ({ default: m.ShopDashboardView })));
const ShopProductionView = lazy(() => import('./modules/orders/ShopProductionView').then(m => ({ default: m.ShopProductionView })));
const ShopCustomersView = lazy(() => import('./modules/orders/ShopCustomersView').then(m => ({ default: m.ShopCustomersView })));
const ShopDeliveryView = lazy(() => import('./modules/orders/ShopDeliveryView').then(m => ({ default: m.ShopDeliveryView })));
const ShopAuditView = lazy(() => import('./modules/orders/ShopAuditView').then(m => ({ default: m.ShopAuditView })));
const Page2Measurements = lazy(() => import('./pages/Page2Measurements').then(m => ({ default: m.Page2Measurements })));
const Page3BillingPayment = lazy(() => import('./pages/Page3BillingPayment').then(m => ({ default: m.Page3BillingPayment })));
const CustomerSearchModal = lazy(() => import('./components/CustomerSearchModal').then(m => ({ default: m.CustomerSearchModal })));
const OrderListModal = lazy(() => import('./components/OrderListModal').then(m => ({ default: m.OrderListModal })));
const OrderDetailModal = lazy(() => import('./components/OrderDetailModal').then(m => ({ default: m.OrderDetailModal })));
const DemoModeModal = lazy(() => import('./components/DemoModeModal').then(m => ({ default: m.DemoModeModal })));
const WhatsAppNotificationModal = lazy(() => import('./components/whatsapp/WhatsAppNotificationModal').then(m => ({ default: m.WhatsAppNotificationModal })));
const StaffLoginPage = lazy(() => import('./components/StaffLoginPage').then(m => ({ default: m.StaffLoginPage })));
const CommerceLoginView = lazy(() => import('./modules/commerce/CommerceLoginView').then(m => ({ default: m.CommerceLoginView })));

const PublicWebsite = lazy(() => import('./public-site/PublicWebsite').then(m => ({ default: m.PublicWebsite })));
const CuttingDashboard = lazy(() => import('./modules/cutting/CuttingDashboard').then(m => ({ default: m.CuttingDashboard })));
const StitchingDashboard = lazy(() => import('./modules/stitching/StitchingDashboard').then(m => ({ default: m.StitchingDashboard })));
const QCDashboard = lazy(() => import('./modules/qc/QCDashboard').then(m => ({ default: m.QCDashboard })));
const DispatchDashboard = lazy(() => import('./modules/dispatch/DispatchDashboard').then(m => ({ default: m.DispatchDashboard })));
const ManagementOverviewDashboard = lazy(() => import('./modules/overview/ManagementOverviewDashboard').then(m => ({ default: m.ManagementOverviewDashboard })));
const TailorMasterView = lazy(() => import('./modules/stitching/TailorMasterView').then(m => ({ default: m.TailorMasterView })));
const CustomerManagementView = lazy(() => import('./modules/customer/CustomerManagementView').then(m => ({ default: m.CustomerManagementView })));
const ReportsView = lazy(() => import('./modules/reports/ReportsView').then(m => ({ default: m.ReportsView })));
const SettingsView = lazy(() => import('./modules/settings/SettingsView').then(m => ({ default: m.SettingsView })));
const CustomerCommunicationView = lazy(() => import('./modules/whatsapp/CustomerCommunicationView').then(m => ({ default: m.CustomerCommunicationView })));
const InventoryView = lazy(() => import('./modules/inventory/InventoryView').then(m => ({ default: m.InventoryView })));
const AccountsView = lazy(() => import('./modules/accounts/AccountsView').then(m => ({ default: m.AccountsView })));
const EcommerceManagementView = lazy(() => import('./modules/ecommerce/EcommerceManagementView').then(m => ({ default: m.EcommerceManagementView })));
const WebsiteManagementView = lazy(() => import('./modules/website/WebsiteManagementView').then(m => ({ default: m.WebsiteManagementView })));
const OrdersManagementView = lazy(() => import('./modules/orders/OrdersManagementView').then(m => ({ default: m.OrdersManagementView })));
const OnlineOrdersManagementView = lazy(() => import('./modules/orders/OnlineOrdersManagementView').then(m => ({ default: m.OnlineOrdersManagementView })));
const CommerceWorkspaceView = lazy(() => import('./modules/commerce/CommerceWorkspaceView').then(m => ({ default: m.CommerceWorkspaceView })));
const IncomingCommerceWorkView = lazy(() => import('./modules/erp/IncomingCommerceWorkView').then(m => ({ default: m.IncomingCommerceWorkView })));
const WorkerManagementView = lazy(() => import('./modules/admin/WorkerManagementView').then(m => ({ default: m.WorkerManagementView })));
const QrJobActionView = lazy(() => import('./components/QrJobActionView').then(m => ({ default: m.QrJobActionView })));

import type { StaffUser } from './components/StaffLoginPage';
import type { CommerceAdminUser } from './modules/commerce/CommerceLoginView';
import { BrandLoader } from './components/BrandLoader';
import { ErrorBoundary, ConnectionStatus } from './design-system';
import { api } from './services/api';
import { getDefaultModuleForRole, isModuleAllowedForRole } from './utils/rbac';
import { ERP_MODULE_PATHS, isCommercePathname, isErpPathname, pathnameToErpModule } from './utils/seoConfig';
import { buildStaffLoginUrl, resolvePostLoginDestination } from './utils/authRedirect';

const PageLoader: React.FC = () => (
  <BrandLoader variant="erp" label="Loading workspace..." />
);

const MainLayout: React.FC<{
  staffUser: StaffUser;
  onLogout: () => void;
  onOpenPublicWebsite: () => void;
}> = ({
  staffUser,
  onLogout,
  onOpenPublicWebsite,
}) => {
  const { 
    currentStep,
    setCurrentStep,
    toastMessage,
    showToast,
    activeModule, 
    selectedDetailOrder, 
    setSelectedDetailOrder,
    setActiveModule,
    canGoBack,
    goBack,
    tailors,
    addTailor,
    updateTailor,
    recordNotificationLog,
    whatsAppModalOrder,
    whatsAppDefaultTemplate,
    closeWhatsAppModal,
    isSidebarCollapsed,
    refreshCustomers,
    refreshOrders
  } = useOrder();
  const { sidebarWidth: erpSidebarWidth, isSidebarResizing } = useErpUi();

  useEffect(() => {
    refreshCustomers();
    refreshOrders(true);
  }, [staffUser.userId]);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isDemoOpen, setIsDemoOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isKioskLocked, setIsKioskLocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gcg_erp_kiosk_locked_v1') === '1';
    } catch {
      return false;
    }
  });
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [unlockIdentifier, setUnlockIdentifier] = useState(staffUser.email || '');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const handleToggleKioskLock = () => {
    if (isKioskLocked) {
      setUnlockIdentifier(staffUser.email || '');
      setUnlockPassword('');
      setUnlockError(null);
      setShowUnlockModal(true);
      return;
    }
    try {
      localStorage.setItem('gcg_erp_kiosk_locked_v1', '1');
      sessionStorage.removeItem('gcg_walkin_intake_step_v1');
      sessionStorage.setItem('gcg_walkin_show_welcome_v1', '1');
      window.dispatchEvent(new CustomEvent('gcg:walkin-reset-kiosk'));
    } catch {}
    setIsKioskLocked(true);
    setActiveModule('FRONT_DESK');
    setCurrentStep(1);
    setIsMobileSidebarOpen(false);
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockIdentifier.trim() || !unlockPassword) {
      setUnlockError('Enter staff email/username and password to unlock.');
      return;
    }
    setUnlocking(true);
    setUnlockError(null);
    try {
      const res = await api.loginStaff(unlockIdentifier.trim(), unlockPassword);
      if (!res.ok || !res.user) {
        setUnlockError(res.error || 'Invalid staff credentials.');
        return;
      }
      try {
        localStorage.removeItem('gcg_erp_kiosk_locked_v1');
      } catch {}
      setIsKioskLocked(false);
      setShowUnlockModal(false);
      setUnlockPassword('');
      showToast('Kiosk unlocked for staff.', 'success');
    } finally {
      setUnlocking(false);
    }
  };

  // Reactive desktop detection so sidebar offset updates on window resize
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= 1024);
  useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sync ERP URL path with activeModule so browser refresh & Back/Forward preserve the exact ERP department
  useEffect(() => {
    const initialMod = pathnameToErpModule(window.location.pathname);
    if (initialMod && isModuleAllowedForRole(staffUser.role, initialMod as any) && initialMod !== activeModule) {
      setActiveModule(initialMod as any);
    }
    const onPopState = () => {
      const mod = pathnameToErpModule(window.location.pathname);
      if (mod && isModuleAllowedForRole(staffUser.role, mod as any)) {
        setActiveModule(mod as any);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [staffUser.role]);

  useEffect(() => {
    const targetPath = ERP_MODULE_PATHS[activeModule];
    if (targetPath && window.location.pathname !== targetPath) {
      window.history.pushState({ erpModule: activeModule }, '', targetPath);
    }
    document.title = `Giriraj City Garments ERP — ${activeModule.replace(/_/g, ' ')}`;
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.setAttribute('name', 'robots');
      document.head.appendChild(robots);
    }
    robots.setAttribute('content', 'noindex, nofollow');
  }, [staffUser.role, activeModule, setActiveModule]);

  // Only show modal when explicitly triggered (sidebar/header Orders now opens dedicated page)
  const isOrdersModalVisible = isOrdersOpen;

  // Reactive sidebar offset: 0 when kiosk-locked; user-resized width when expanded, 64px collapsed (desktop only)
  const sidebarWidth = isKioskLocked ? 0 : isDesktop ? (isSidebarCollapsed ? 64 : erpSidebarWidth) : 0;
  const defaultModule = getDefaultModuleForRole(staffUser.role);

  return (
    <div className="min-h-screen flex bg-[#FFFDF7] text-[#111111] management-shell erp-light">
      
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 right-4 sm:right-6 z-100 no-print animate-in fade-in slide-in-from-top-4 duration-200">
          <div className={`px-4 py-3 rounded-[10px] shadow-lg border flex items-center gap-2.5 font-semibold text-sm ${
            toastMessage.type === 'success'
              ? 'bg-[#16A34A] text-white border-[#15803D]'
              : toastMessage.type === 'warning'
              ? 'bg-[#D97706] text-white border-[#B45309]'
              : 'bg-[#111111] text-white border-[#1A1710]'
          }`}>
            {toastMessage.type === 'success' && <CheckCircle className="w-5 h-5 flex-shrink-0" />}
            {toastMessage.type === 'warning' && <AlertTriangle className="w-5 h-5 flex-shrink-0" />}
            {toastMessage.type === 'info' && <Info className="w-5 h-5 flex-shrink-0" />}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* Sticky / Fixed Side Navigation Bar (hidden when kiosk-locked) */}
      {!isKioskLocked && (
        <SidebarNav
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onOpenDemo={() => setIsDemoOpen(true)}
          onOpenOrdersModal={() => setActiveModule('ORDERS')}
          onOpenPublicWebsite={onOpenPublicWebsite}
          staffRole={staffUser.role}
          staffTabPermissions={staffUser.tabPermissions}
          onLogout={onLogout}
        />
      )}

      {/* Main Content Area — reactive to sidebar collapse & drag-resize state */}
      <div
        className={`flex-1 flex flex-col min-w-0 ${isSidebarResizing ? '' : 'transition-all duration-300'}`}
        style={sidebarWidth > 0 ? { paddingLeft: `${sidebarWidth}px` } : undefined}
      >
        
        {/* Top Header with Hamburger, Back Button, Lock Button and Department Switcher */}
        <Header 
          onOpenSearch={() => setIsSearchOpen(true)} 
          onOpenOrders={() => setActiveModule('ORDERS')}
          onOpenDemo={() => setIsDemoOpen(true)}
          onToggleMobileMenu={() => setIsMobileSidebarOpen(prev => !prev)}
          canGoBack={canGoBack || activeModule !== defaultModule}
          onBack={() => goBack(defaultModule)}
          isKioskLocked={isKioskLocked}
          onToggleKioskLock={handleToggleKioskLock}
        />

        {/* Content Container */}
        <div className="flex-1 flex flex-col">
          <Suspense fallback={<PageLoader />}>
          {/* Tab-Level Access Gate */}
          {!isModuleAllowedForRole(staffUser.role, activeModule, staffUser.tabPermissions) ? (
            <main className="flex-1 flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-white border border-[#EFE8D8] rounded-[10px] p-6 text-center space-y-3 shadow-2xs">
                <h2 className="text-lg font-bold text-[#111111]">Access Denied</h2>
                <p className="text-xs text-[#4A3E2D]">
                  Your account does not have permission to access <strong>{activeModule.replace(/_/g, ' ')}</strong>. Contact your Super Admin if you need access.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveModule((staffUser.allowedModules?.[0] as any) || defaultModule)}
                  className="px-4 py-2 rounded-[8px] bg-[#111111] text-white text-xs font-semibold cursor-pointer"
                >
                  Go to Permitted Workspace
                </button>
              </div>
            </main>
          ) : activeModule === 'SHOP_DASHBOARD' ? (
            <main className="flex-1 w-full min-w-0">
              <ShopDashboardView onOpenOrder={(ord) => setSelectedDetailOrder(ord)} />
            </main>
          ) : activeModule === 'ORDER_INTAKE' ? (
            <main className="flex-1 w-full min-w-0">
              <OrderIntakeQuickPage />
            </main>
          ) : activeModule === 'SHOP_ORDERS' ? (
            <main className="flex-1 w-full min-w-0">
              <ShopOrdersView onOpenOrder={(ord) => setSelectedDetailOrder(ord)} />
            </main>
          ) : activeModule === 'OVERVIEW' ? (
            <main className="flex-1 w-full min-w-0">
              <ManagementOverviewDashboard onOpenOrder={(ord) => setSelectedDetailOrder(ord)} />
            </main>
          ) : activeModule === 'SHOP_CUTTING_DEPT' ? (
            <main className="flex-1 w-full min-w-0">
              <CuttingDashboard orderScope="SHOP" />
            </main>
          ) : activeModule === 'SHOP_CUSTOMERS' ? (
            <main className="flex-1 w-full min-w-0">
              <ShopCustomersView />
            </main>
          ) : activeModule === 'SHOP_DELIVERY' ? (
            <main className="flex-1 w-full min-w-0">
              <ShopDeliveryView />
            </main>
          ) : activeModule === 'SHOP_AUDIT' ? (
            <main className="flex-1 w-full min-w-0">
              <ShopAuditView />
            </main>
          ) : activeModule === 'CUTTING_DEPT' ? (
            <main className="flex-1 w-full min-w-0">
              <CuttingDashboard orderScope="ONLINE" />
            </main>
          ) : activeModule === 'STITCHING_DEPT' ? (
            <main className="flex-1 w-full min-w-0">
              <StitchingDashboard />
            </main>
          ) : activeModule === 'QC_DEPT' ? (
            <main className="flex-1 w-full min-w-0">
              <QCDashboard />
            </main>
          ) : activeModule === 'DISPATCH_DEPT' ? (
            <main className="flex-1 w-full min-w-0">
              <DispatchDashboard />
            </main>
          ) : activeModule === 'ORDERS' ? (
            <main className="flex-1 w-full min-w-0">
              <OrdersManagementView />
            </main>
          ) : activeModule === 'CUSTOMERS' ? (
            <main className="flex-1 w-full min-w-0">
              <CustomerManagementView />
            </main>
          ) : activeModule === 'TAILORS' ? (
            <main className="flex-1 w-full min-w-0">
              <TailorMasterView 
                tailors={tailors}
                onAddTailor={addTailor}
                onUpdateTailor={updateTailor}
                onDeleteTailor={async (tailorId: string) => {
                  await updateTailor(tailorId, { active: false, availability: 'On Leave' });
                }}
              />
            </main>
          ) : activeModule === 'INVENTORY' ? (
            <main className="flex-1 w-full min-w-0">
              <InventoryView staffRole={staffUser.role} />
            </main>
          ) : activeModule === 'ACCOUNTS' ? (
            <main className="flex-1 w-full min-w-0">
              <AccountsView staffRole={staffUser.role} />
            </main>
          ) : activeModule === 'ECOMMERCE' ? (
            <main className="flex-1 w-full min-w-0">
              <EcommerceManagementView />
            </main>
          ) : activeModule === 'WEBSITE_MANAGEMENT' ? (
            <main className="flex-1 w-full min-w-0">
              <WebsiteManagementView />
            </main>
          ) : activeModule === 'ONLINE_ORDERS' ? (
            <main className="flex-1 w-full min-w-0">
              <OnlineOrdersManagementView />
            </main>
          ) : activeModule === 'INCOMING_COMMERCE' ? (
            <main className="flex-1 w-full min-w-0">
              <IncomingCommerceWorkView />
            </main>
          ) : activeModule === 'CUSTOMER_COMMUNICATION' ? (
            <main className="flex-1 w-full min-w-0">
              <CustomerCommunicationView />
            </main>
          ) : activeModule === 'REPORTS' ? (
            <main className="flex-1 w-full min-w-0">
              <ReportsView />
            </main>
          ) : activeModule === 'WORKER_MANAGEMENT' ? (
            <main className="flex-1 w-full min-w-0">
              <WorkerManagementView />
            </main>
          ) : activeModule === 'SETTINGS' ? (
            <main className="flex-1 w-full min-w-0">
              <SettingsView />
            </main>
          ) : (
            /* FRONT_DESK: Step 1 = Dedicated Customer Kiosk (no Measurement/Billing chrome); Steps 2-3 = Staff Measurement & Billing Processing */
            <div className="flex-1 flex flex-col w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6">
              {/* 3-Step Pipeline Indicator shown only during Staff Measurement & Billing processing (Steps 2-3) */}
              {currentStep >= 2 && <StepIndicator />}

              {/* Workflow Step Pages (Step 1 = Customer Kiosk Intake, Step 2 = Measurements, Step 3 = Billing & Payment) */}
              <main className={`flex-1 pt-2 w-full ${currentStep >= 2 ? 'pb-24' : 'pb-6'}`}>
                {currentStep === 1 && (
                  <Page1Customer
                    isKioskLocked={isKioskLocked}
                    onOpenSearch={() => {
                      if (!isKioskLocked) setIsSearchOpen(true);
                    }}
                  />
                )}
                {currentStep === 2 && <Page2Measurements />}
                {currentStep >= 3 && <Page3BillingPayment />}
              </main>

              {/* Sticky Bottom Actions Bar shown only during Staff Measurement & Billing processing */}
              {currentStep >= 2 && <BottomNav />}
            </div>
          )}
          </Suspense>

        </div>

      </div>

      <Suspense fallback={null}>
        {isSearchOpen && !isKioskLocked && (
          <CustomerSearchModal 
            isOpen={isSearchOpen} 
            onClose={() => setIsSearchOpen(false)} 
          />
        )}

        {isOrdersModalVisible && (
          <OrderListModal 
            isOpen={isOrdersModalVisible} 
            onClose={() => {
              setIsOrdersOpen(false);
              if (activeModule === 'ORDERS') {
                setActiveModule('OVERVIEW');
              }
            }} 
          />
        )}

        {selectedDetailOrder && (
          <OrderDetailModal 
            order={selectedDetailOrder}
            onClose={() => setSelectedDetailOrder(null)}
          />
        )}

        {isDemoOpen && (
          <DemoModeModal 
            isOpen={isDemoOpen} 
            onClose={() => setIsDemoOpen(false)} 
          />
        )}

        {whatsAppModalOrder && (
          <WhatsAppNotificationModal
            order={whatsAppModalOrder}
            defaultTemplate={whatsAppDefaultTemplate}
            isOpen={!!whatsAppModalOrder}
            onClose={closeWhatsAppModal}
            onRecordNotification={(orderId, record) => recordNotificationLog(orderId, record)}
          />
        )}
      </Suspense>

      {/* Staff Sign-In Modal to Unlock Kiosk */}
      {showUnlockModal && (
        <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border-2 border-[#D6B66B] rounded-[16px] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-[8px] bg-[#080808] text-[#D6B66B] flex items-center justify-center">
                  <Lock className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-[#080808]">Unlock Staff ERP</h3>
                  <p className="text-xs text-[#4A3E2D]">Sign in with your staff account to exit Kiosk Lock.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUnlockModal(false)}
                className="p-1.5 rounded-[8px] border border-[#EFE8D8] text-[#4A3E2D] hover:text-[#080808] cursor-pointer"
                aria-label="Close unlock dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleUnlockSubmit(e)} className="space-y-3">
              {unlockError && (
                <div className="p-3 rounded-[8px] bg-rose-50 border border-rose-300 text-xs font-semibold text-rose-700">
                  {unlockError}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
                  Staff Email / Username
                </label>
                <input
                  type="text"
                  autoFocus
                  value={unlockIdentifier}
                  onChange={(e) => setUnlockIdentifier(e.target.value)}
                  placeholder="staff@girirajcitygarments.com"
                  className="w-full h-11 px-3.5 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  value={unlockPassword}
                  onChange={(e) => setUnlockPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full h-11 px-3.5 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-sm font-semibold"
                />
              </div>
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUnlockModal(false)}
                  className="h-10 px-4 rounded-[8px] border border-[#EFE8D8] text-xs font-bold text-[#4A3E2D] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={unlocking}
                  className="h-10 px-5 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-xs font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {unlocking ? 'Verifying...' : 'Sign In & Unlock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export function App() {
  const [isAdminMode, setIsAdminMode] = useState(() =>
    isErpPathname(window.location.pathname, window.location.search)
  );
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [commerceUser, setCommerceUser] = useState<CommerceAdminUser | null>(null);
  const [commerceAuthChecked, setCommerceAuthChecked] = useState(false);
  const [currentPathname, setCurrentPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPathname(window.location.pathname);
      setIsAdminMode(isErpPathname(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openAdminPortal = () => {
    const target = staffUser
      ? ERP_MODULE_PATHS[getDefaultModuleForRole(staffUser.role)] || '/erp/order-intake'
      : '/staff/login';
    if (!isErpPathname(window.location.pathname, window.location.search)) {
      window.history.pushState({ erp: true }, '', target);
    }
    setIsAdminMode(true);
  };

  const openPublicWebsite = () => {
    if (isErpPathname(window.location.pathname, window.location.search)) {
      window.history.pushState({ page: 'HOME' }, '', '/');
    }
    setIsAdminMode(false);
  };

  useEffect(() => {
    let mounted = true;
    if (isAdminMode && !isCommercePathname(currentPathname)) {
      if (!staffUser) {
        api.getMe().then((u) => {
          if (mounted) {
            if (u && u.role !== 'CUSTOMER') setStaffUser(u);
            setAuthChecked(true);
          }
        });
      } else {
        setAuthChecked(true);
      }
    } else {
      setAuthChecked(true);
    }

    if (isAdminMode && isCommercePathname(currentPathname)) {
      if (!commerceUser) {
        fetch('/api/commerce/auth/me', { credentials: 'include' })
          .then(async (r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (mounted) {
              if (d?.user?.scope === 'COMMERCE_ADMIN') setCommerceUser(d.user);
              setCommerceAuthChecked(true);
            }
          })
          .catch(() => {
            if (mounted) setCommerceAuthChecked(true);
          });
      } else {
        setCommerceAuthChecked(true);
      }
    } else {
      setCommerceAuthChecked(true);
    }
    return () => { mounted = false; };
  }, [isAdminMode, currentPathname, staffUser, commerceUser]);

  // When an unauthenticated visitor opens a protected route directly,
  // redirect ERP routes to /staff/login and Commerce routes to /commerce/login independently.
  useEffect(() => {
    if (!isAdminMode) return;
    if (isCommercePathname(currentPathname)) {
      if (commerceAuthChecked && !commerceUser && currentPathname !== '/commerce/login') {
        window.history.replaceState({ commerceLogin: true }, '', '/commerce/login');
        setCurrentPathname('/commerce/login');
      } else if (commerceAuthChecked && commerceUser && currentPathname === '/commerce/login') {
        window.history.replaceState({ commerce: true }, '', '/commerce/dashboard');
        setCurrentPathname('/commerce/dashboard');
      }
      return;
    }
    if (!authChecked || staffUser) return;
    const currentPath = `${window.location.pathname}${window.location.search}`;
    if (window.location.pathname !== '/staff/login') {
      const loginUrl = buildStaffLoginUrl(currentPath);
      window.history.replaceState({ erpLogin: true }, '', loginUrl);
    }
  }, [isAdminMode, currentPathname, authChecked, staffUser, commerceAuthChecked, commerceUser]);

  const handleStaffLoginSuccess = (user: StaffUser) => {
    const dest = resolvePostLoginDestination(user.role, window.location.search);
    window.history.replaceState({ erpModule: dest.module }, '', dest.path);
    setStaffUser(user);
  };

  const handleLogout = async () => {
    await api.logoutStaff();
    setStaffUser(null);
    if (isAdminMode && !isCommercePathname(currentPathname)) {
      window.history.replaceState({ erpLogin: true }, '', '/staff/login');
      setCurrentPathname('/staff/login');
    }
  };

  const handleCommerceLogout = async () => {
    await fetch('/api/commerce/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    setCommerceUser(null);
    window.history.replaceState({ commerceLogin: true }, '', '/commerce/login');
    setCurrentPathname('/commerce/login');
  };

  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  useEffect(() => {
    const onOn = () => setOnline(true);
    const onOff = () => setOnline(false);
    window.addEventListener('online', onOn);
    window.addEventListener('offline', onOff);
    return () => {
      window.removeEventListener('online', onOn);
      window.removeEventListener('offline', onOff);
    };
  }, []);

  return (
    <ErrorBoundary>
      <ConnectionStatus online={online} />
      <OrderProvider isStaffAuthenticated={Boolean(staffUser)}>
      {isAdminMode ? (
        isCommercePathname(currentPathname) ? (
          !commerceAuthChecked ? (
            <BrandLoader fullScreen variant="erp" label="Authenticating Commerce Workspace..." />
          ) : !commerceUser || currentPathname === '/commerce/login' ? (
            <Suspense fallback={<BrandLoader fullScreen variant="erp" label="Loading Commerce Login..." />}>
              <CommerceLoginView
                onLoginSuccess={(u) => {
                  setCommerceUser(u);
                  window.history.replaceState({ commerce: true }, '', '/commerce/dashboard');
                  setCurrentPathname('/commerce/dashboard');
                }}
                onSwitchToErp={() => {
                  const target = staffUser ? '/erp/dashboard' : '/staff/login';
                  window.history.pushState({}, '', target);
                  setCurrentPathname(target);
                }}
                onBackToPublic={openPublicWebsite}
              />
            </Suspense>
          ) : (
            <Suspense fallback={<BrandLoader fullScreen variant="erp" label="Loading Commerce Console..." />}>
              <CommerceWorkspaceView
                staffName={commerceUser.fullName}
                staffRole={commerceUser.role}
                onSwitchToErp={() => {
                  const target = staffUser ? '/erp/dashboard' : '/staff/login';
                  window.history.pushState({}, '', target);
                  setCurrentPathname(target);
                }}
                onOpenStorefront={openPublicWebsite}
                onLogout={handleCommerceLogout}
              />
            </Suspense>
          )
        ) : !authChecked && window.location.pathname !== '/staff/login' ? (
          <BrandLoader fullScreen variant="erp" label="Opening Giriraj ERP..." />
        ) : !staffUser ? (
          <Suspense fallback={<BrandLoader fullScreen variant="erp" label="Loading Staff Login..." />}>
            <StaffLoginPage
              onLoginSuccess={handleStaffLoginSuccess}
              onBackToPublic={openPublicWebsite}
            />
          </Suspense>
        ) : /^\/staff\/job\/([^/]+)/i.test(currentPathname) ? (
          <Suspense fallback={<PageLoader />}>
            <QrJobActionView
              orderId={decodeURIComponent(currentPathname.match(/^\/staff\/job\/([^/]+)/i)![1])}
              onBackToErp={() => {
                window.history.pushState({}, '', '/erp/dashboard');
                setCurrentPathname('/erp/dashboard');
              }}
            />
          </Suspense>
        ) : (
          <MainLayout
            staffUser={staffUser}
            onLogout={handleLogout}
            onOpenPublicWebsite={openPublicWebsite}
          />
        )
      ) : (
        <Suspense fallback={<BrandLoader fullScreen variant="public" label="Opening Giriraj Atelier..." />}>
          <PublicWebsite onOpenAdmin={openAdminPortal} />
        </Suspense>
      )}
    </OrderProvider>
    </ErrorBoundary>
  );
}

export default App;
