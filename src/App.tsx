import React, { useState, useEffect, Suspense, lazy } from 'react';
import { OrderProvider, useOrder } from './context/OrderContext';
import { Header } from './components/Header';
import { SidebarNav } from './components/SidebarNav';
import { StepIndicator } from './components/StepIndicator';
import { BottomNav } from './components/BottomNav';
import { CustomerSearchModal } from './components/CustomerSearchModal';
import { OrderListModal } from './components/OrderListModal';
import { Page1Customer } from './pages/Page1Customer';
import { Page2Measurements } from './pages/Page2Measurements';
import { Page3Conversion } from './pages/Page3Conversion';
import { Page4Printing } from './pages/Page4Printing';
import { OrderDetailModal } from './components/OrderDetailModal';
import { DemoModeModal } from './components/DemoModeModal';
import { WhatsAppNotificationModal } from './components/whatsapp/WhatsAppNotificationModal';
import { CheckCircle, Info, AlertTriangle } from 'lucide-react';
import { Order, WhatsAppNotificationRecord } from './types/order';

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
const InventoryView = lazy(() => import('./modules/inventory/InventoryView').then(m => ({ default: m.InventoryView })));
const AccountsView = lazy(() => import('./modules/accounts/AccountsView').then(m => ({ default: m.AccountsView })));
const BranchManagementView = lazy(() => import('./modules/branches/BranchManagementView').then(m => ({ default: m.BranchManagementView })));
const EcommerceManagementView = lazy(() => import('./modules/ecommerce/EcommerceManagementView').then(m => ({ default: m.EcommerceManagementView })));
const WebsiteManagementView = lazy(() => import('./modules/website/WebsiteManagementView').then(m => ({ default: m.WebsiteManagementView })));
const ActivityLogsView = lazy(() => import('./modules/system/ActivityLogsView').then(m => ({ default: m.ActivityLogsView })));
const OrdersManagementView = lazy(() => import('./modules/orders/OrdersManagementView').then(m => ({ default: m.OrdersManagementView })));
const OnlineOrdersManagementView = lazy(() => import('./modules/orders/OnlineOrdersManagementView').then(m => ({ default: m.OnlineOrdersManagementView })));
const CommerceWorkspaceView = lazy(() => import('./modules/commerce/CommerceWorkspaceView').then(m => ({ default: m.CommerceWorkspaceView })));
const IncomingCommerceWorkView = lazy(() => import('./modules/erp/IncomingCommerceWorkView').then(m => ({ default: m.IncomingCommerceWorkView })));

import { StaffLoginPage, StaffUser } from './components/StaffLoginPage';
import { api } from './services/api';
import { getDefaultModuleForRole, isModuleAllowedForRole } from './utils/rbac';
import { ERP_MODULE_PATHS, isCommercePathname, isErpPathname, pathnameToErpModule } from './utils/seoConfig';
import { buildStaffLoginUrl, resolvePostLoginDestination } from './utils/authRedirect';

const PageLoader: React.FC = () => (
  <div className="flex items-center justify-center p-12 text-sm font-semibold text-[#77717D]">
    Loading module...
  </div>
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
    toastMessage, 
    activeModule, 
    selectedDetailOrder, 
    setSelectedDetailOrder,
    setActiveModule,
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

  useEffect(() => {
    refreshCustomers();
    refreshOrders(true);
  }, [staffUser.userId]);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isDemoOpen, setIsDemoOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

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
    if (!isModuleAllowedForRole(staffUser.role, activeModule)) {
      setActiveModule(getDefaultModuleForRole(staffUser.role));
      return;
    }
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

  // Reactive sidebar offset: 260px expanded, 76px collapsed (desktop only; mobile uses drawer overlay)
  const sidebarWidth = isDesktop ? (isSidebarCollapsed ? 76 : 260) : 0;

  return (
    <div className="min-h-screen flex bg-[#F5F1F7] text-[#302936]">
      
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 right-4 sm:right-6 z-100 animate-in fade-in slide-in-from-top-4 duration-200">
          <div className={`px-4 py-3 rounded-xl shadow-lg border flex items-center gap-2.5 font-bold text-[15px] ${
            toastMessage.type === 'success'
              ? 'bg-[#16834A] text-white border-[#126C3C]'
              : toastMessage.type === 'warning'
              ? 'bg-[#D68B20] text-white border-[#B47417]'
              : 'bg-[#70416F] text-white border-[#40233F]'
          }`}>
            {toastMessage.type === 'success' && <CheckCircle className="w-5 h-5 flex-shrink-0" />}
            {toastMessage.type === 'warning' && <AlertTriangle className="w-5 h-5 flex-shrink-0" />}
            {toastMessage.type === 'info' && <Info className="w-5 h-5 flex-shrink-0" />}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* Sticky / Fixed Side Navigation Bar */}
      <SidebarNav
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onOpenDemo={() => setIsDemoOpen(true)}
        onOpenOrdersModal={() => setActiveModule('ORDERS')}
        onOpenPublicWebsite={onOpenPublicWebsite}
        staffRole={staffUser.role}
        onLogout={onLogout}
      />

      {/* Main Content Area — reactive to sidebar collapse state */}
      {/* paddingLeft matches sidebar: 260px expanded, 76px collapsed (desktop only) */}
      <div
        className="flex-1 flex flex-col min-w-0 transition-all duration-300"
        style={sidebarWidth > 0 ? { paddingLeft: `${sidebarWidth}px` } : undefined}
      >
        
        {/* Top Header with Hamburger and Department Switcher */}
        <Header 
          onOpenSearch={() => setIsSearchOpen(true)} 
          onOpenOrders={() => setActiveModule('ORDERS')}
          onOpenDemo={() => setIsDemoOpen(true)}
          onToggleMobileMenu={() => setIsMobileSidebarOpen(prev => !prev)}
        />

        {/* Content Container */}
        <div className="flex-1 flex flex-col">
          <Suspense fallback={<PageLoader />}>
          {/* Conditional Module Routing */}
          {activeModule === 'OVERVIEW' ? (
            <main className="flex-1 w-full min-w-0">
              <ManagementOverviewDashboard onOpenOrder={(ord) => setSelectedDetailOrder(ord)} />
            </main>
          ) : activeModule === 'CUTTING_DEPT' ? (
            <main className="flex-1 w-full min-w-0">
              <CuttingDashboard />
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
            <main className="flex-1 w-full min-w-0 p-4 sm:p-6 lg:p-8">
              <TailorMasterView 
                tailors={tailors}
                onAddTailor={addTailor}
                onUpdateTailor={updateTailor}
                onDeleteTailor={() => {}}
              />
            </main>
          ) : activeModule === 'INVENTORY' ? (
            <main className="flex-1 w-full min-w-0">
              <InventoryView />
            </main>
          ) : activeModule === 'ACCOUNTS' ? (
            <main className="flex-1 w-full min-w-0">
              <AccountsView />
            </main>
          ) : activeModule === 'BRANCHES' ? (
            <main className="flex-1 w-full min-w-0">
              <BranchManagementView />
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
          ) : activeModule === 'ACTIVITY_LOGS' ? (
            <main className="flex-1 w-full min-w-0">
              <ActivityLogsView />
            </main>
          ) : activeModule === 'REPORTS' ? (
            <main className="flex-1 w-full min-w-0">
              <ReportsView />
            </main>
          ) : activeModule === 'SETTINGS' ? (
            <main className="flex-1 w-full min-w-0">
              <SettingsView />
            </main>
          ) : (
            /* FRONT_DESK: Customer Management, Order Entry & Measurement Entry */
            <div className="flex-1 flex flex-col w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
              {/* 2-Step Front Desk Pipeline Indicator */}
              <StepIndicator />

              {/* Workflow Step Pages (Front Desk: Step 1 Customer & Order Entry, Step 2 Master Measurements) */}
              <main className="flex-1 pb-44 pt-3 w-full">
                {currentStep === 1 && <Page1Customer onOpenSearch={() => setIsSearchOpen(true)} />}
                {currentStep >= 2 && <Page2Measurements />}
              </main>

              {/* Sticky Bottom Actions Bar */}
              <BottomNav />
            </div>
          )}
          </Suspense>

        </div>

      </div>

      {/* Customer Search Modal */}
      <CustomerSearchModal 
        isOpen={isSearchOpen} 
        onClose={() => setIsSearchOpen(false)} 
      />

      {/* Orders Book Modal */}
      <OrderListModal 
        isOpen={isOrdersModalVisible} 
        onClose={() => {
          setIsOrdersOpen(false);
          if (activeModule === 'ORDERS') {
            setActiveModule('OVERVIEW');
          }
        }} 
      />

      {/* Universal Order Detail Inspector */}
      <OrderDetailModal 
        order={selectedDetailOrder}
        onClose={() => setSelectedDetailOrder(null)}
      />

      {/* Demo Tour Station Modal */}
      <DemoModeModal 
        isOpen={isDemoOpen} 
        onClose={() => setIsDemoOpen(false)} 
      />

      {/* Centralized WhatsApp Notification Modal */}
      <WhatsAppNotificationModal
        order={whatsAppModalOrder}
        defaultTemplate={whatsAppDefaultTemplate}
        isOpen={!!whatsAppModalOrder}
        onClose={closeWhatsAppModal}
        onRecordNotification={(orderId, record) => recordNotificationLog(orderId, record)}
      />

    </div>
  );
};

export function App() {
  const [isAdminMode, setIsAdminMode] = useState(() =>
    isErpPathname(window.location.pathname, window.location.search)
  );
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setIsAdminMode(isErpPathname(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openAdminPortal = () => {
    const target = staffUser
      ? ERP_MODULE_PATHS[getDefaultModuleForRole(staffUser.role)] || '/erp/dashboard'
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
    api.getMe().then((u) => {
      if (mounted) {
        if (u && u.role !== 'CUSTOMER') setStaffUser(u);
        setAuthChecked(true);
      }
    });
    return () => { mounted = false; };
  }, []);

  // When an unauthenticated visitor opens a protected ERP route directly (e.g. /erp/cutting),
  // redirect the URL cleanly to /staff/login?returnTo=%2Ferp%2Fcutting without losing their destination.
  useEffect(() => {
    if (!isAdminMode || !authChecked || staffUser) return;
    const currentPath = `${window.location.pathname}${window.location.search}`;
    if (window.location.pathname !== '/staff/login') {
      const loginUrl = buildStaffLoginUrl(currentPath);
      window.history.replaceState({ erpLogin: true }, '', loginUrl);
    }
  }, [isAdminMode, authChecked, staffUser]);

  const handleStaffLoginSuccess = (user: StaffUser) => {
    const dest = resolvePostLoginDestination(user.role, window.location.search);
    window.history.replaceState({ erpModule: dest.module }, '', dest.path);
    setStaffUser(user);
  };

  const handleLogout = async () => {
    await api.logoutStaff();
    setStaffUser(null);
    if (isAdminMode) {
      window.history.replaceState({ erpLogin: true }, '', '/staff/login');
    }
  };

  return (
    <OrderProvider isStaffAuthenticated={Boolean(staffUser)}>
      {isAdminMode ? (
        !authChecked ? (
          <PageLoader />
        ) : !staffUser ? (
          <StaffLoginPage
            onLoginSuccess={handleStaffLoginSuccess}
            onBackToPublic={openPublicWebsite}
          />
        ) : isCommercePathname(window.location.pathname) ? (
          <Suspense fallback={<PageLoader />}>
            <CommerceWorkspaceView
              staffName={staffUser.fullName}
              staffRole={staffUser.role}
              onSwitchToErp={() => {
                window.history.pushState({}, '', '/erp/dashboard');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }}
              onOpenStorefront={openPublicWebsite}
              onLogout={handleLogout}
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
        <Suspense fallback={<PageLoader />}>
          <PublicWebsite onOpenAdmin={openAdminPortal} />
        </Suspense>
      )}
    </OrderProvider>
  );
}

export default App;
