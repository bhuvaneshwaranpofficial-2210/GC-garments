import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { pathnameToErpModule } from '../utils/seoConfig';
import { clampSidebarWidth, readPersistedSidebarWidth } from '../hooks/useResizableSidebar';

export type AppModule =
  | 'OVERVIEW'
  | 'SHOP_DASHBOARD'
  | 'ORDER_INTAKE'
  | 'SHOP_ORDERS'
  | 'SHOP_CUTTING_DEPT'
  | 'SHOP_CUSTOMERS'
  | 'SHOP_DELIVERY'
  | 'SHOP_AUDIT'
  | 'FRONT_DESK'
  | 'CUTTING_DEPT'
  | 'STITCHING_DEPT'
  | 'QC_DEPT'
  | 'DISPATCH_DEPT'
  | 'ORDERS'
  | 'ONLINE_ORDERS'
  | 'INCOMING_COMMERCE'
  | 'CUSTOMERS'
  | 'TAILORS'
  | 'INVENTORY'
  | 'ACCOUNTS'
  | 'ECOMMERCE'
  | 'WEBSITE_MANAGEMENT'
  | 'CUSTOMER_COMMUNICATION'
  | 'REPORTS'
  | 'WORKER_MANAGEMENT'
  | 'SETTINGS';

export interface ToastMessage {
  text: string;
  type: 'success' | 'info' | 'warning';
}

export interface ErpUiContextType {
  activeModule: AppModule;
  setActiveModule: React.Dispatch<React.SetStateAction<AppModule>>;
  canGoBack: boolean;
  goBack: (fallbackModule?: AppModule) => void;
  currentStep: number;
  setCurrentStep: React.Dispatch<React.SetStateAction<number>>;
  isSidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapse: () => void;
  sidebarWidth: number;
  setSidebarWidth: (width: number) => void;
  isSidebarResizing: boolean;
  setIsSidebarResizing: (resizing: boolean) => void;
  toastMessage: ToastMessage | null;
  showToast: (text: string, type?: 'success' | 'info' | 'warning') => void;
}

export const ErpUiContext = createContext<ErpUiContextType | undefined>(undefined);

export const ErpUiProvider: React.FC<{
  children: React.ReactNode;
  isStaffAuthenticated?: boolean;
  initialStep?: number;
}> = ({ children, isStaffAuthenticated = false, initialStep = 1 }) => {
  const [isSidebarCollapsed, setIsSidebarCollapsedState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('giriraj_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setIsSidebarCollapsedState(collapsed);
    try {
      localStorage.setItem('giriraj_sidebar_collapsed', String(collapsed));
    } catch {}
  }, []);

  const toggleSidebarCollapse = useCallback(() => {
    setIsSidebarCollapsedState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('giriraj_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  }, []);

  const [sidebarWidth, setSidebarWidthState] = useState<number>(() =>
    readPersistedSidebarWidth('giriraj_erp_sidebar_width', 240, 190, 420)
  );
  const [isSidebarResizing, setIsSidebarResizing] = useState(false);

  const setSidebarWidth = useCallback((nextWidth: number) => {
    const clamped = clampSidebarWidth(nextWidth, 190, 420);
    setSidebarWidthState(clamped);
    try {
      localStorage.setItem('giriraj_erp_sidebar_width', String(clamped));
    } catch {}
  }, []);

  const [currentStep, setCurrentStepState] = useState<number>(() => {
    const m = window.location.hash.match(/^#\/(?:FRONT_DESK|ORDERS)\/(\d+)/i);
    if (m) return Math.min(3, Math.max(1, parseInt(m[1], 10)));
    try {
      const savedStep = localStorage.getItem('giriraj_order_intake_step_v1');
      if (savedStep) {
        const parsed = parseInt(savedStep, 10);
        if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 3) return parsed;
      }
    } catch {}
    return initialStep;
  });

  const setCurrentStep = useCallback<React.Dispatch<React.SetStateAction<number>>>((next) => {
    setCurrentStepState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      const clamped = Math.min(3, Math.max(1, Number(resolved) || 1));
      try {
        localStorage.setItem('giriraj_order_intake_step_v1', String(clamped));
      } catch {}
      return clamped;
    });
  }, []);

  const [navState, setNavState] = useState<{ current: AppModule; history: AppModule[] }>(() => {
    const pathMod = pathnameToErpModule(window.location.pathname);
    if (pathMod) return { current: pathMod as AppModule, history: [] };
    const raw = window.location.hash.replace(/^#\/?/, '').split('/')[0]?.toUpperCase();
    if (raw) return { current: raw as AppModule, history: [] };
    try {
      const savedMod = localStorage.getItem('giriraj_active_module_v1');
      if (savedMod) return { current: savedMod as AppModule, history: [] };
    } catch {}
    return { current: 'OVERVIEW', history: [] };
  });

  const activeModule = navState.current;
  const canGoBack = navState.history.length > 0 || navState.current !== 'OVERVIEW';

  const setActiveModule = useCallback<React.Dispatch<React.SetStateAction<AppModule>>>((next) => {
    setNavState((prev) => {
      const resolved = typeof next === 'function' ? next(prev.current) : next;
      if (resolved === prev.current) return prev;
      return {
        current: resolved,
        history: [...prev.history.slice(-29), prev.current],
      };
    });
  }, []);

  const goBack = useCallback((fallbackModule: AppModule = 'OVERVIEW') => {
    setNavState((prev) => {
      if (prev.history.length > 0) {
        const target = prev.history[prev.history.length - 1];
        return { current: target, history: prev.history.slice(0, -1) };
      }
      if (prev.current !== fallbackModule) {
        return { current: fallbackModule, history: [] };
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    if (!isStaffAuthenticated) return;
    try {
      localStorage.setItem('giriraj_active_module_v1', activeModule);
      localStorage.setItem('giriraj_order_intake_step_v1', String(currentStep));
    } catch {}
    const targetHash =
      activeModule === 'FRONT_DESK' || activeModule === 'ORDERS'
        ? `#/${activeModule}/${currentStep}`
        : `#/${activeModule}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }, [activeModule, currentStep, isStaffAuthenticated]);

  useEffect(() => {
    const onHashChange = () => {
      const parts = window.location.hash.replace(/^#\/?/, '').split('/');
      const mod = parts[0]?.toUpperCase() as AppModule;
      if (mod) setActiveModule(mod);
      if ((mod === 'FRONT_DESK' || mod === 'ORDERS') && parts[1]) {
        const step = parseInt(parts[1], 10);
        if (!isNaN(step)) setCurrentStep(Math.min(3, Math.max(1, step)));
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [setActiveModule, setCurrentStep]);

  const [toastMessage, setToastMessage] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'info' | 'warning' = 'success') => {
    setToastMessage({ text, type });
    window.setTimeout(() => {
      setToastMessage((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  const value = useMemo(
    () => ({
      activeModule,
      setActiveModule,
      canGoBack,
      goBack,
      currentStep,
      setCurrentStep,
      isSidebarCollapsed,
      setSidebarCollapsed,
      toggleSidebarCollapse,
      sidebarWidth,
      setSidebarWidth,
      isSidebarResizing,
      setIsSidebarResizing,
      toastMessage,
      showToast,
    }),
    [
      activeModule,
      setActiveModule,
      canGoBack,
      goBack,
      currentStep,
      isSidebarCollapsed,
      setSidebarCollapsed,
      toggleSidebarCollapse,
      sidebarWidth,
      setSidebarWidth,
      isSidebarResizing,
      toastMessage,
      showToast,
    ]
  );

  return <ErpUiContext.Provider value={value}>{children}</ErpUiContext.Provider>;
};

export const useErpUi = (): ErpUiContextType => {
  const ctx = useContext(ErpUiContext);
  if (!ctx) {
    throw new Error('useErpUi must be used within an ErpUiProvider');
  }
  return ctx;
};
