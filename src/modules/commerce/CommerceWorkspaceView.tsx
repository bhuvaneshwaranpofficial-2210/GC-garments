import React, { useEffect, useState } from 'react';
import { useResizableSidebar } from '../../hooks/useResizableSidebar';
import {
  ArrowLeft,
  LayoutDashboard,
  ShoppingBag,
  Users,
  Package,
  Globe,
  IndianRupee,
  Send,
  CheckCircle2,
  ExternalLink,
  ArrowRightLeft,
  RefreshCw,
  LogOut,
  X,
  Boxes,
  Truck,
  ClipboardCheck,
  RotateCcw,
  BarChart3,
  AlertTriangle,
  Plus,
  ShieldAlert,
  Calendar,
  Layers,
  BookOpen,
  Camera,
  Eye,
  Search,
  Bell,
  ChevronLeft,
  ChevronRight,
  Scissors,
  Sun,
  Moon,
  Menu,
  Star,
} from 'lucide-react';
import { getAuthHeaders } from '../../services/api';
import { EcommerceManagementView } from '../ecommerce/EcommerceManagementView';
import { BulkPricingSpreadsheetEditor } from './BulkPricingSpreadsheetEditor';
import { WebsiteManagementView } from '../website/WebsiteManagementView';
import { TailoringCatalogueAdmin } from '../ecommerce/TailoringCatalogueAdmin';
import { StorefrontControlPanel } from '../ecommerce/StorefrontControlPanel';
import { CollectionsManagerPanel } from './CollectionsManagerPanel';
import { EditorialManagerPanel } from './EditorialManagerPanel';
import { SeoIntelligencePanel } from './SeoIntelligencePanel';
import { WorkspaceSwitcher } from '../../components/WorkspaceSwitcher';
import { PageHeader, StatusBadge, IconButton } from '../../design-system';

type CommerceTab =
  | 'OVERVIEW'
  | 'CATALOGUE'
  | 'COLLECTIONS'
  | 'EDITORIAL'
  | 'INVENTORY'
  | 'INBOUND'
  | 'ORDERS'
  | 'FULFILMENT'
  | 'RETURNS'
  | 'CUSTOMERS'
  | 'WEBSITE'
  | 'STUDIO'
  | 'FINANCE'
  | 'REPORTS'
  | 'SEO';

type DateRangePreset = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'this_month' | 'prev_month' | 'custom';

interface CommerceWorkspaceViewProps {
  staffName?: string;
  staffRole?: string;
  onSwitchToErp: () => void;
  onOpenStorefront: () => void;
  onLogout: () => void;
}

const INR = (v: any) => `₹${Number(v || 0).toLocaleString('en-IN')}`;

export const CommerceWorkspaceView: React.FC<CommerceWorkspaceViewProps> = ({
  staffName,
  staffRole,
  onSwitchToErp,
  onOpenStorefront,
  onLogout,
}) => {
  const pathToTab = (p: string): CommerceTab => {
    const l = p.toLowerCase();
    if (l.includes('/commerce/catalogue') || l.includes('/commerce/products')) return 'CATALOGUE';
    if (l.includes('/commerce/collections')) return 'COLLECTIONS';
    if (l.includes('/commerce/editorial')) return 'EDITORIAL';
    if (l.includes('/commerce/inventory')) return 'INVENTORY';
    if (l.includes('/commerce/inbound')) return 'INBOUND';
    if (l.includes('/commerce/orders')) return 'ORDERS';
    if (l.includes('/commerce/fulfilment')) return 'FULFILMENT';
    if (l.includes('/commerce/returns')) return 'RETURNS';
    if (l.includes('/commerce/customers')) return 'CUSTOMERS';
    if (l.includes('/commerce/website')) return 'WEBSITE';
    if (l.includes('/commerce/finance')) return 'FINANCE';
    if (l.includes('/commerce/reports')) return 'REPORTS';
    if (l.includes('/commerce/seo')) return 'SEO';
    return 'OVERVIEW';
  };

  const [activeTab, setActiveTab] = useState<CommerceTab>(() => pathToTab(window.location.pathname));
  const [tabHistory, setTabHistory] = useState<CommerceTab[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const {
    width: commerceSidebarWidth,
    isResizing: isCommerceSidebarResizing,
    handlePointerDown: handleCommerceResizePointerDown,
    handleDoubleClick: handleCommerceResizeDoubleClick,
  } = useResizableSidebar({
    storageKey: 'giriraj_commerce_sidebar_width',
    defaultWidth: 260,
    minWidth: 190,
    maxWidth: 420,
    isCollapsed: sidebarCollapsed,
    onExpandFromDrag: () => setSidebarCollapsed(false),
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return (localStorage.getItem('gcg_commerce_theme') || 'dark') !== 'light';
    } catch {
      return true;
    }
  });
  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('gcg_commerce_theme', next ? 'dark' : 'light');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const [dateRange, setDateRange] = useState<DateRangePreset>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const [opsOverview, setOpsOverview] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [finance, setFinance] = useState<any>(null);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [listingHealth, setListingHealth] = useState<any>(null);
  const [inboundShipments, setInboundShipments] = useState<any[]>([]);
  const [fulfilmentShipments, setFulfilmentShipments] = useState<any[]>([]);
  const [returnsList, setReturnsList] = useState<any[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [reportsData, setReportsData] = useState<any>(null);
  const [reviewsData, setReviewsData] = useState<any>(null);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [inventoryFilter, setInventoryFilter] = useState('ALL');
  const [catalogueSubTab, setCatalogueSubTab] = useState<'MANAGE' | 'BULK_PRICING' | 'HEALTH' | 'AUDIT'>('MANAGE');
  const [imageAudit, setImageAudit] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmTransferOrder, setConfirmTransferOrder] = useState<any | null>(null);
  const [selectedOnlineOrder, setSelectedOnlineOrder] = useState<any | null>(null);
  const [transferring, setTransferring] = useState(false);

  // Forms & Modals
  const [skuForm, setSkuForm] = useState({ sku: '', title: '', category: '', onHandQty: '10', reorderPoint: '5', unitCost: '0' });
  const [poForm, setPoForm] = useState({ supplierName: '', poNumber: '', sku: '', productName: '', orderedQty: '10', purchasePrice: '0' });
  const [receiveModal, setReceiveModal] = useState<any | null>(null);
  const [receiveValues, setReceiveValues] = useState<Record<string, { acceptedQty: string; damagedQty: string; rejectedQty: string; inspectionNotes: string }>>({});
  const [fulfilForm, setFulfilForm] = useState({ orderId: '', fulfillmentPath: 'GCG_FULFILLED', carrier: '', trackingNumber: '' });
  const [returnForm, setReturnForm] = useState({ orderId: '', reason: '', refundAmount: '0', sku: '', quantity: '1' });
  const [settlementForm, setSettlementForm] = useState({ gateway: 'RAZORPAY', grossAmount: '', feeAmount: '', referenceNotes: '' });

  const COMMERCE_PATHS: Record<CommerceTab, string> = {
    OVERVIEW: '/commerce/dashboard',
    CATALOGUE: '/commerce/catalogue',
    COLLECTIONS: '/commerce/collections',
    EDITORIAL: '/commerce/editorial',
    INVENTORY: '/commerce/inventory',
    INBOUND: '/commerce/inbound',
    ORDERS: '/commerce/orders',
    FULFILMENT: '/commerce/fulfilment',
    RETURNS: '/commerce/returns',
    CUSTOMERS: '/commerce/customers',
    WEBSITE: '/commerce/website',
    STUDIO: '/commerce/studio',
    FINANCE: '/commerce/finance',
    REPORTS: '/commerce/reports',
    SEO: '/commerce/seo',
  };

  const navigateTab = (tab: CommerceTab) => {
    if (tab !== activeTab) {
      setTabHistory((prev) => [...prev.slice(-29), activeTab]);
    }
    setActiveTab(tab);
    if (window.location.pathname !== COMMERCE_PATHS[tab]) {
      window.history.pushState({}, '', COMMERCE_PATHS[tab]);
    }
  };

  const goBackTab = () => {
    let target: CommerceTab = 'OVERVIEW';
    if (tabHistory.length > 0) {
      target = tabHistory[tabHistory.length - 1];
      setTabHistory((prev) => prev.slice(0, -1));
    }
    if (target === activeTab) return;
    setActiveTab(target);
    if (window.location.pathname !== COMMERCE_PATHS[target]) {
      window.history.pushState({}, '', COMMERCE_PATHS[target]);
    }
  };

  const loadCommerceData = async () => {
    setLoading(true);
    try {
      const headers = getAuthHeaders();
      const rangeQuery =
        dateRange === 'custom' && customFrom && customTo
          ? `range=custom&from=${encodeURIComponent(customFrom)}&to=${encodeURIComponent(customTo)}`
          : `range=${encodeURIComponent(dateRange)}`;

      const [
        ovRes,
        ordRes,
        custRes,
        finRes,
        invRes,
        lhRes,
        inbRes,
        fulRes,
        retRes,
        setRes,
        repRes,
        revRes,
      ] = await Promise.all([
        fetch(`/api/commerce/ops/overview?${rangeQuery}`, { credentials: 'include', headers }),
        fetch(`/api/commerce/admin/orders?status=${encodeURIComponent(statusFilter)}`, { credentials: 'include', headers }),
        fetch('/api/commerce/admin/customers', { credentials: 'include', headers }),
        fetch('/api/commerce/admin/finance', { credentials: 'include', headers }),
        fetch('/api/commerce/ops/inventory', { credentials: 'include', headers }),
        fetch('/api/commerce/ops/listing-health', { credentials: 'include', headers }),
        fetch('/api/commerce/ops/inbound', { credentials: 'include', headers }),
        fetch('/api/commerce/ops/fulfilment', { credentials: 'include', headers }),
        fetch('/api/commerce/ops/returns', { credentials: 'include', headers }),
        fetch('/api/commerce/ops/settlements', { credentials: 'include', headers }),
        fetch('/api/commerce/ops/reports', { credentials: 'include', headers }),
        fetch('/api/commerce/ops/reviews', { credentials: 'include', headers }),
      ]);

      if (ovRes.ok) setOpsOverview(await ovRes.json());
      if (ordRes.ok) setOrders((await ordRes.json()).orders || []);
      if (custRes.ok) setCustomers((await custRes.json()).customers || []);
      if (finRes.ok) setFinance(await finRes.json());
      if (invRes.ok) setInventoryItems((await invRes.json()).items || []);
      if (lhRes.ok) setListingHealth(await lhRes.json());
      if (inbRes.ok) setInboundShipments((await inbRes.json()).shipments || []);
      if (fulRes.ok) setFulfilmentShipments((await fulRes.json()).shipments || []);
      if (retRes.ok) setReturnsList((await retRes.json()).returns || []);
      if (setRes.ok) setSettlements((await setRes.json()).settlements || []);
      if (repRes.ok) setReportsData(await repRes.json());
      if (revRes.ok) setReviewsData(await revRes.json());
    } catch (err: any) {
      setToast({ type: 'err', text: err?.message || 'Failed to load Commerce Operations data' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommerceData();
  }, [statusFilter, dateRange]);

  const apiCall = async (url: string, method: string, body?: any, successMsg?: string) => {
    setToast(null);
    const res = await fetch(url, {
      method,
      credentials: 'include',
      headers: getAuthHeaders(body ? { 'Content-Type': 'application/json' } : undefined),
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setToast({ type: 'err', text: data.error || 'Operation failed' });
      return null;
    }
    if (successMsg) setToast({ type: 'ok', text: successMsg });
    await loadCommerceData();
    return data;
  };

  const handleStatusChange = async (orderId: string, status: string) => {
    await apiCall(
      `/api/commerce/admin/orders/${encodeURIComponent(orderId)}/status`,
      'PATCH',
      { status },
      `Order ${orderId} updated to ${status}.`,
    );
  };

  const handleConfirmSendToErp = async () => {
    if (!confirmTransferOrder) return;
    setTransferring(true);
    setToast(null);
    try {
      const res = await fetch(`/api/commerce/admin/orders/${encodeURIComponent(confirmTransferOrder.orderId)}/send-to-erp`, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders({
          'Content-Type': 'application/json',
          'Idempotency-Key': `TRANSFER-${confirmTransferOrder.orderId}-v${confirmTransferOrder.version || 1}`,
        }),
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ type: 'err', text: data.error || 'Transfer failed' });
      } else {
        setToast({
          type: 'ok',
          text: `Sent ${confirmTransferOrder.orderId} to ERP as ${data.handoff?.erpReference}. Revenue remains in Commerce.`,
        });
        setConfirmTransferOrder(null);
        await loadCommerceData();
      }
    } finally {
      setTransferring(false);
    }
  };

  const handleUpsertSku = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skuForm.sku.trim() || !skuForm.title.trim()) return;
    const ok = await apiCall(
      '/api/commerce/ops/inventory/upsert',
      'POST',
      {
        sku: skuForm.sku.trim(),
        title: skuForm.title.trim(),
        category: skuForm.category.trim() || undefined,
        onHandQty: Number(skuForm.onHandQty || 0),
        reorderPoint: Number(skuForm.reorderPoint || 5),
        unitCost: Number(skuForm.unitCost || 0),
      },
      `SKU ${skuForm.sku.trim()} saved to Commerce inventory.`,
    );
    if (ok) setSkuForm({ sku: '', title: '', category: '', onHandQty: '10', reorderPoint: '5', unitCost: '0' });
  };

  const handleAdjustStock = async (sku: string, onHandDelta: number, damagedDelta = 0, note = 'Manual adjustment') => {
    await apiCall(
      '/api/commerce/ops/inventory/adjust',
      'POST',
      { sku, onHandDelta, damagedDelta, note },
      `Adjusted stock for ${sku}.`,
    );
  };

  const handleCreateInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poForm.supplierName.trim() || !poForm.sku.trim()) return;
    const ok = await apiCall(
      '/api/commerce/ops/inbound',
      'POST',
      {
        supplierName: poForm.supplierName.trim(),
        poNumber: poForm.poNumber.trim() || undefined,
        items: [
          {
            sku: poForm.sku.trim(),
            productName: poForm.productName.trim() || poForm.sku.trim(),
            orderedQty: Number(poForm.orderedQty || 1),
            purchasePrice: Number(poForm.purchasePrice || 0),
          },
        ],
      },
      'Inbound Purchase Order created.',
    );
    if (ok) setPoForm({ supplierName: '', poNumber: '', sku: '', productName: '', orderedQty: '10', purchasePrice: '0' });
  };

  const openReceiveModal = (shipment: any) => {
    const initial: Record<string, { acceptedQty: string; damagedQty: string; rejectedQty: string; inspectionNotes: string }> = {};
    for (const item of shipment.items || []) {
      const remaining = Math.max(0, Number(item.orderedQty) - Number(item.acceptedQty) - Number(item.damagedQty) - Number(item.rejectedQty));
      initial[item.sku] = { acceptedQty: String(remaining), damagedQty: '0', rejectedQty: '0', inspectionNotes: '' };
    }
    setReceiveValues(initial);
    setReceiveModal(shipment);
  };

  const handleSubmitReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiveModal) return;
    const items = Object.entries(receiveValues).map(([sku, v]) => ({
      sku,
      acceptedQty: Number(v.acceptedQty || 0),
      damagedQty: Number(v.damagedQty || 0),
      rejectedQty: Number(v.rejectedQty || 0),
      inspectionNotes: v.inspectionNotes,
    }));
    const ok = await apiCall(
      `/api/commerce/ops/inbound/${encodeURIComponent(receiveModal.shipmentId)}/receive`,
      'PATCH',
      { items },
      `Inbound ${receiveModal.shipmentId} inspected & received.`,
    );
    if (ok) setReceiveModal(null);
  };

  const handleCreateFulfilment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fulfilForm.orderId.trim()) return;
    const ok = await apiCall(
      '/api/commerce/ops/fulfilment',
      'POST',
      {
        orderId: fulfilForm.orderId.trim(),
        fulfillmentPath: fulfilForm.fulfillmentPath,
        fulfillmentStatus: 'PICKING',
        carrier: fulfilForm.carrier.trim() || undefined,
        trackingNumber: fulfilForm.trackingNumber.trim() || undefined,
      },
      `Fulfilment shipment started for ${fulfilForm.orderId.trim()}.`,
    );
    if (ok) setFulfilForm({ orderId: '', fulfillmentPath: 'GCG_FULFILLED', carrier: '', trackingNumber: '' });
  };

  const handleAdvanceFulfilment = async (shipmentId: string, fulfillmentStatus: string) => {
    await apiCall(
      `/api/commerce/ops/fulfilment/${encodeURIComponent(shipmentId)}`,
      'PATCH',
      { fulfillmentStatus },
      `Shipment ${shipmentId} moved to ${fulfillmentStatus}.`,
    );
  };

  const handleCreateReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnForm.orderId.trim() || !returnForm.reason.trim()) return;
    const ok = await apiCall(
      '/api/commerce/ops/returns',
      'POST',
      {
        orderId: returnForm.orderId.trim(),
        reason: returnForm.reason.trim(),
        refundAmount: Number(returnForm.refundAmount || 0),
        items: returnForm.sku.trim() ? [{ sku: returnForm.sku.trim(), quantity: Number(returnForm.quantity || 1) }] : [],
      },
      `Return request created for ${returnForm.orderId.trim()}.`,
    );
    if (ok) setReturnForm({ orderId: '', reason: '', refundAmount: '0', sku: '', quantity: '1' });
  };

  const handleUpdateReturn = async (returnId: string, payload: any, msg: string) => {
    await apiCall(`/api/commerce/ops/returns/${encodeURIComponent(returnId)}`, 'PATCH', payload, msg);
  };

  const handleAddSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlementForm.grossAmount) return;
    const ok = await apiCall(
      '/api/commerce/ops/settlements',
      'POST',
      {
        gateway: settlementForm.gateway,
        grossAmount: Number(settlementForm.grossAmount),
        feeAmount: Number(settlementForm.feeAmount || 0),
        status: 'SETTLED',
        referenceNotes: settlementForm.referenceNotes.trim() || undefined,
      },
      'Gateway settlement recorded.',
    );
    if (ok) setSettlementForm({ gateway: 'RAZORPAY', grossAmount: '', feeAmount: '', referenceNotes: '' });
  };

  const navGroups: { group: string; items: { id: CommerceTab; label: string; icon: React.ReactNode }[] }[] = [
    {
      group: 'Overview',
      items: [{ id: 'OVERVIEW', label: 'Business Overview', icon: <LayoutDashboard className="w-4 h-4" /> }],
    },
    {
      group: 'Catalogue & Stock',
      items: [
        { id: 'CATALOGUE', label: 'Catalogue & Listing Health', icon: <Package className="w-4 h-4" /> },
        { id: 'COLLECTIONS', label: 'Collections', icon: <Layers className="w-4 h-4" /> },
        { id: 'EDITORIAL', label: 'Editorial Manager', icon: <BookOpen className="w-4 h-4" /> },
        { id: 'INVENTORY', label: 'Inventory & Replenishment', icon: <Boxes className="w-4 h-4" /> },
        { id: 'INBOUND', label: 'Inbound & Receiving', icon: <ClipboardCheck className="w-4 h-4" /> },
      ],
    },
    {
      group: 'Orders & Fulfilment',
      items: [
        { id: 'ORDERS', label: 'Online Orders & Send to ERP', icon: <ShoppingBag className="w-4 h-4" /> },
        { id: 'FULFILMENT', label: 'Picking, Packing & Shipments', icon: <Truck className="w-4 h-4" /> },
        { id: 'RETURNS', label: 'Returns & Refunds', icon: <RotateCcw className="w-4 h-4" /> },
      ],
    },
    {
      group: 'Store & Finance',
      items: [
        { id: 'CUSTOMERS', label: 'Online Customers', icon: <Users className="w-4 h-4" /> },
        { id: 'WEBSITE', label: 'Website & Media Studio', icon: <Globe className="w-4 h-4" /> },
        { id: 'STUDIO', label: 'Design & Tailoring Studio', icon: <Scissors className="w-4 h-4" /> },
        { id: 'FINANCE', label: 'Finance & Settlements', icon: <IndianRupee className="w-4 h-4" /> },
        { id: 'REPORTS', label: 'Analytics & Reports', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'SEO', label: 'SEO & Search Intelligence', icon: <Globe className="w-4 h-4" /> },
      ],
    },
  ];

  const filteredInventory = inventoryItems.filter((it) => {
    if (inventoryFilter === 'ALL') return true;
    return it.healthStatus === inventoryFilter;
  });

  const kpis = opsOverview?.kpis || {};
  const actionCentre = opsOverview?.actionCentre || {};

  const actionCount =
    Number(actionCentre.pendingConfirmation || 0) +
    Number(actionCentre.awaitingErpTransfer || 0) +
    Number(actionCentre.lowStockAlerts || 0) +
    Number(actionCentre.returnsPending || 0);

  return (
    <div
      className={`min-h-screen flex flex-col lg:flex-row management-shell ${
        isDark ? 'commerce-dark bg-[#2B211E] text-[#E8EAF2]' : 'bg-[#F0EFEB] text-[#282321]'
      }`}
    >
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Fixed/Sticky Resizable E-Commerce Sidebar (190-420px / 70px) */}
      <aside
        style={{ ['--commerce-sidebar-w' as any]: `${sidebarCollapsed ? 70 : commerceSidebarWidth}px` }}
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen flex flex-col justify-between shrink-0 ${
          isCommerceSidebarResizing ? '' : 'transition-all duration-200'
        } border-r ${
          isDark
            ? 'bg-[#2B211E] text-[#E8EAF2] border-[#55423A]'
            : 'bg-[#9E3F28] text-white border-[#B84F35]'
        } ${
          mobileMenuOpen ? 'translate-x-0 w-[260px]' : '-translate-x-full lg:translate-x-0'
        } lg:w-[var(--commerce-sidebar-w)]`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <WorkspaceSwitcher
            activeWorkspace="COMMERCE"
            collapsed={sidebarCollapsed && !mobileMenuOpen}
            onSwitchToErp={onSwitchToErp}
            onSwitchToCommerce={() => {}}
          />
          <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${isDark ? 'border-[#303642]' : 'border-white/10'}`}>
            {(!sidebarCollapsed || mobileMenuOpen) && (
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-widest text-[#C69B45] font-semibold truncate">
                  Giriraj Commerce
                </p>
                <p className="text-xs font-bold truncate">{staffName || 'Admin'}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:flex w-7 h-7 rounded-md border border-[#303642] items-center justify-center hover:border-[#C69B45] cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          <nav className="p-2 space-y-1.5 overflow-y-auto flex-1">
            {navGroups.map((grp) => (
              <div key={grp.group}>
                {(!sidebarCollapsed || mobileMenuOpen) && (
                  <p className="px-2.5 mb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#929AAA]">
                    {grp.group}
                  </p>
                )}
                <div className="space-y-0.5">
                  {grp.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      title={sidebarCollapsed ? item.label : undefined}
                      onClick={() => {
                        setSelectedOnlineOrder(null);
                        navigateTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                        sidebarCollapsed && !mobileMenuOpen ? 'justify-center' : ''
                      } ${
                        activeTab === item.id
                          ? 'bg-[#C69B45]/15 text-[#C69B45] font-semibold border border-[#C69B45]/30'
                          : 'text-[#A5ADC0] hover:bg-[#46352E]/70 hover:text-[#E8EAF2]'
                      }`}
                    >
                      {item.icon}
                      {(!sidebarCollapsed || mobileMenuOpen) && <span className="truncate">{item.label}</span>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className={`p-2 border-t space-y-1.5 ${isDark ? 'border-[#303642] bg-[#111318]' : 'border-white/10 bg-[#2D0B15]'}`}>
          <button
            type="button"
            onClick={onSwitchToErp}
            title="Open Walk-in ERP Workspace"
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#252A35] hover:bg-[#303642] text-[11px] font-semibold cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
            {(!sidebarCollapsed || mobileMenuOpen) && <span>Open ERP Workspace</span>}
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onOpenStorefront}
              title="View Live Website"
              className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#C69B45]/40 hover:bg-[#252A35] text-[11px] font-semibold cursor-pointer text-[#E8EAF0]"
            >
              <ExternalLink className="w-3 h-3 shrink-0" />
              {(!sidebarCollapsed || mobileMenuOpen) && <span>Store</span>}
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[#CF7777] hover:bg-red-500/15 text-[11px] font-semibold cursor-pointer border border-[#303642]"
            >
              <LogOut className="w-3 h-3 shrink-0" />
              {(!sidebarCollapsed || mobileMenuOpen) && <span>Sign Out</span>}
            </button>
          </div>
        </div>

        {/* Desktop Right-Edge Drag-to-Resize Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize E-Commerce sidebar"
          title="Drag edge to resize sidebar (double-click to reset)"
          onPointerDown={handleCommerceResizePointerDown}
          onDoubleClick={handleCommerceResizeDoubleClick}
          className={`hidden lg:block absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize z-50 transition-colors ${
            isCommerceSidebarResizing ? 'bg-[#C69B45]' : 'hover:bg-[#C69B45]/70'
          }`}
        />
      </aside>

      {/* Main Content Shell with 62px Top Header */}
      <div className="flex-1 flex flex-col min-w-0">
        <header
          className={`h-[62px] px-4 sm:px-7 border-b flex items-center justify-between gap-4 shrink-0 ${
            isDark ? 'bg-[#171A21] border-[#303642]' : 'bg-white border-[#D7D1C9]'
          }`}
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-[#303642] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goBackTab}
              disabled={tabHistory.length === 0 && activeTab === 'OVERVIEW'}
              aria-label="Go Back"
              title="Go back to previous workspace page"
              className={`h-9 px-2.5 sm:px-3 rounded-[8px] border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
                isDark
                  ? 'border-[#303642] bg-[#252A35] hover:bg-[#523F37] text-[#E8EAF2]'
                  : 'border-[#D7D1C9] bg-[#F0EFEB] hover:bg-[#E6E3DD] text-[#282321]'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="relative w-56 sm:w-80 hidden sm:block">
              <Search className="w-4 h-4 text-[#929AAA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search orders, SKUs, customers..."
                className="w-full h-10 pl-9 pr-3 text-xs rounded-lg border border-[#303642] bg-[#252A35] text-[#E8EAF0] focus:outline-none focus:border-[#C69B45]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigateTab('OVERVIEW')}
              aria-label="Action Centre Notifications"
              className="relative h-9 px-3 rounded-lg border border-[#303642] inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:border-[#C69B45]"
            >
              <Bell className="w-4 h-4 text-[#C69B45]" />
              <span>{actionCount}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="h-9 w-9 rounded-lg border border-[#303642] inline-flex items-center justify-center cursor-pointer hover:border-[#C69B45]"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#C69B45]" /> : <Moon className="w-4 h-4" />}
            </button>
            <div className="hidden md:flex items-center gap-2 pl-2 border-l border-[#303642] text-xs">
              <span className="font-semibold">{staffName || 'Admin'}</span>
              <span className="text-[11px] text-[#929AAA]">({staffRole || 'COMMERCE_SUPER_ADMIN'})</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 sm:px-7 sm:py-6 overflow-y-auto space-y-6">
        {toast && (
          <div
            className={`px-4 py-3 rounded-[6px] border text-xs font-semibold flex items-center justify-between ${
              toast.type === 'ok'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-red-50 border-red-300 text-red-900'
            }`}
          >
            <span>{toast.text}</span>
            <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* OVERVIEW */}
        {activeTab === 'OVERVIEW' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black text-[#282321]">Business Overview</h2>
                <p className="text-xs text-[#6E6A66]">
                  Live Commerce Seller Operations (`commerce_*`). Workshop ERP stays strictly separate until manual SEND TO ERP.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-white border border-[#D7D1C9] rounded-lg px-2.5 py-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#B84F35]" />
                  <select
                    value={dateRange}
                    onChange={(e) => setDateRange(e.target.value as DateRangePreset)}
                    className="text-xs font-bold bg-transparent outline-none cursor-pointer"
                  >
                    <option value="today">Today</option>
                    <option value="yesterday">Yesterday</option>
                    <option value="7d">Last 7 Days</option>
                    <option value="30d">Last 30 Days</option>
                    <option value="90d">Last 90 Days</option>
                    <option value="this_month">This Month</option>
                    <option value="prev_month">Previous Month</option>
                    <option value="custom">Custom Range</option>
                  </select>
                </div>
                {dateRange === 'custom' && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="px-2 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded-lg"
                    />
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="px-2 py-1.5 text-xs bg-white border border-[#D7D1C9] rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={loadCommerceData}
                      className="px-2.5 py-1.5 rounded-lg bg-[#B84F35] text-white text-xs font-bold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={loadCommerceData}
                  className="px-3.5 py-2 rounded-lg border border-[#D7D1C9] bg-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#B84F35]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* 8-Card KPI Grid (4-column desktop with Vibrant Accents) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#A5ADC0]">Gross Sales</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#4ADE80] tabular-nums">{INR(kpis.grossSales)}</p>
                  <p className="text-xs text-[#7F899F] mt-1">Net: {INR(kpis.netSales)}</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#4ADE80]/12 text-[#4ADE80] flex items-center justify-center shrink-0">
                  <IndianRupee className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#A5ADC0]">Orders Placed</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#60A5FA] tabular-nums">{kpis.ordersReceived ?? 0}</p>
                  <p className="text-xs text-[#7F899F] mt-1">{kpis.unitsSold ?? 0} units sold</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#60A5FA]/15 text-[#60A5FA] flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#A5ADC0]">Payments Collected</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#4ADE80] tabular-nums">{INR(kpis.paymentsCollected)}</p>
                  <p className="text-xs text-[#7F899F] mt-1">Pending: {INR(kpis.pendingPayments)}</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#4ADE80]/12 text-[#4ADE80] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#A5ADC0]">Average Order Value</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#C69B45] tabular-nums">{INR(kpis.averageOrderValue)}</p>
                  <p className="text-xs text-[#7F899F] mt-1">{kpis.totalCustomers ?? 0} online customers</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#C69B45]/15 text-[#C69B45] flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#A5ADC0]">Inventory Value</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#22D3EE] tabular-nums">{INR(kpis.availableStockValue)}</p>
                  <p className="text-xs text-[#FBBF24] mt-1">
                    {kpis.lowStockProducts ?? 0} low · {kpis.outOfStockProducts ?? 0} out of stock
                  </p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#22D3EE]/12 text-[#22D3EE] flex items-center justify-center shrink-0">
                  <Boxes className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#A5ADC0]">Fulfilment Queue</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#60A5FA] tabular-nums">{kpis.fulfilmentPendingCount ?? 0}</p>
                  <p className="text-xs text-[#7F899F] mt-1">{kpis.inboundReceivingCount ?? 0} inbound open</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#60A5FA]/15 text-[#60A5FA] flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#A5ADC0]">Open Returns</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#FB7185] tabular-nums">{kpis.returnsPendingCount ?? 0}</p>
                  <p className="text-xs text-[#7F899F] mt-1">Refunds: {INR(kpis.refunds)}</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#FB7185]/12 text-[#FB7185] flex items-center justify-center shrink-0">
                  <RotateCcw className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#A5ADC0]">Pending Settlements</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#FB923C] tabular-nums">{kpis.pendingSettlementsCount ?? 0}</p>
                  <p className="text-xs text-[#7F899F] mt-1">Settled: {INR(opsOverview?.settlementsOverview?.settledTotal)}</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#FB923C]/12 text-[#FB923C] flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Action Centre */}
            <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#FBBF24]" />
                <h3 className="text-[17px] font-medium text-[#E8EAF2]">Action Centre</h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Confirm Orders', count: actionCentre.pendingConfirmation || 0, tab: 'ORDERS' as CommerceTab, color: 'text-[#60A5FA]' },
                  { label: 'Ready for ERP', count: actionCentre.awaitingErpTransfer || 0, tab: 'ORDERS' as CommerceTab, color: 'text-[#D6B477]' },
                  { label: 'Shipments Pending', count: actionCentre.shipmentsPending || 0, tab: 'FULFILMENT' as CommerceTab, color: 'text-[#22D3EE]' },
                  { label: 'Stock Alerts', count: actionCentre.lowStockAlerts || 0, tab: 'INVENTORY' as CommerceTab, color: 'text-[#FB923C]' },
                  { label: 'Returns to Inspect', count: actionCentre.returnsPending || 0, tab: 'RETURNS' as CommerceTab, color: 'text-[#FB7185]' },
                  { label: 'Listing Issues', count: actionCentre.listingIssues || 0, tab: 'CATALOGUE' as CommerceTab, color: 'text-[#C69B45]' },
                ].map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    onClick={() => navigateTab(act.tab)}
                    className="text-left p-3.5 rounded-[8px] bg-[#46352E] border border-[#55423A] hover:border-[#C69B45] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-medium text-[#A5ADC0]">{act.label}</p>
                    <p className={`text-2xl font-semibold mt-1 tabular-nums ${act.count > 0 ? act.color : 'text-[#4ADE80]'}`}>
                      {act.count}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Top Products, Recent Orders & Reviews */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5">
                <h3 className="text-[15px] font-medium mb-3 text-[#E8EAF2]">Top Selling Products</h3>
                {(opsOverview?.topSellingProducts || []).length === 0 ? (
                  <p className="text-xs text-[#A5ADC0]">No sales recorded in selected period.</p>
                ) : (
                  <div className="space-y-2.5">
                    {(opsOverview?.topSellingProducts || []).map((p: any, idx: number) => (
                      <div key={p.sku || `${p.name}-${idx}`} className="flex items-center justify-between text-xs py-2 border-b border-[#55423A] last:border-b-0">
                        <div>
                          <p className="font-medium text-[#E8EAF2]">{idx + 1}. {p.name}</p>
                          <p className="text-[11px] text-[#7F899F]">SKU: {p.sku} · {p.units} units ({p.contributionPct ?? 0}%)</p>
                        </div>
                        <span className="font-semibold text-[#4ADE80] tabular-nums">{INR(p.revenue)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[15px] font-medium text-[#E8EAF2]">Recent Online Orders</h3>
                  <button type="button" onClick={() => navigateTab('ORDERS')} className="text-xs text-[#C69B45] hover:underline cursor-pointer">
                    View All
                  </button>
                </div>
                {(opsOverview?.recentOrders || []).length === 0 ? (
                  <p className="text-xs text-[#A5ADC0]">No orders in selected period.</p>
                ) : (
                  <div className="space-y-2.5">
                    {(opsOverview?.recentOrders || []).map((o: any) => (
                      <div key={o.orderId} className="flex items-center justify-between text-xs py-2 border-b border-[#55423A] last:border-b-0 gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-[#E8EAF2] truncate">{o.orderId} · {o.customerName}</p>
                          <p className="text-[11px] text-[#7F899F]">{o.status} · {o.transferStatus}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-semibold tabular-nums">{INR(o.totalAmount)}</span>
                          <IconButton
                            label={`Inspect ${o.orderId}`}
                            onClick={() => {
                              setSelectedOnlineOrder(o);
                              navigateTab('ORDERS');
                            }}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </IconButton>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-[#362822] border border-[#55423A] rounded-[8px] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-medium text-[#E8EAF2] flex items-center gap-1.5">
                    <Star className="w-4 h-4 text-[#FBBF24]" />
                    <span>Reviews &amp; Ratings</span>
                  </h3>
                  <span className="text-xs font-semibold text-[#FBBF24]">
                    {reviewsData?.averageRating ?? 0} ★ ({reviewsData?.totalPublished ?? 0} published)
                  </span>
                </div>
                <p className="text-xs text-[#7F899F]">
                  Pending moderation: <strong className="text-[#FB923C]">{reviewsData?.pendingModeration ?? 0}</strong>
                </p>
                {(reviewsData?.reviews || []).length === 0 ? (
                  <p className="text-xs text-[#A5ADC0]">No customer product reviews submitted yet.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {(reviewsData?.reviews || []).slice(0, 5).map((r: any) => (
                      <div key={r.reviewId} className="p-2.5 rounded-lg bg-[#46352E] border border-[#55423A] text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#E8EAF2] truncate">{r.product?.name || r.productId}</span>
                          <span className="text-[#FBBF24]">{r.rating} ★</span>
                        </div>
                        <p className="text-[11px] text-[#A5ADC0] line-clamp-2">{r.comment}</p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[10px] text-[#7F899F]">{r.moderationStatus}</span>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => apiCall(`/api/commerce/ops/reviews/${encodeURIComponent(r.reviewId)}`, 'PATCH', { moderationStatus: 'APPROVED' }, 'Review approved.')}
                              className="px-2 py-0.5 rounded bg-[#4ADE80]/15 text-[#4ADE80] text-[10px] font-semibold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => apiCall(`/api/commerce/ops/reviews/${encodeURIComponent(r.reviewId)}`, 'PATCH', { moderationStatus: 'HIDDEN' }, 'Review hidden.')}
                              className="px-2 py-0.5 rounded bg-[#FB7185]/15 text-[#FB7185] text-[10px] font-semibold cursor-pointer"
                            >
                              Hide
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* CATALOGUE & LISTING HEALTH */}
        {activeTab === 'CATALOGUE' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Catalogue &amp; Listing Health</h2>
                <p className="text-xs text-[#6E6A66]">Manage products, variants, and audit listing completeness.</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCatalogueSubTab('MANAGE')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    catalogueSubTab === 'MANAGE' ? 'bg-[#C69B45] text-[#2B211E]' : 'bg-[#46352E] border border-[#55423A] text-[#E8EAF2]'
                  }`}
                >
                  Manage Products
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogueSubTab('BULK_PRICING')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    catalogueSubTab === 'BULK_PRICING' ? 'bg-[#C69B45] text-[#2B211E]' : 'bg-[#46352E] border border-[#55423A] text-[#E8EAF2]'
                  }`}
                >
                  Bulk Pricing &amp; Stock
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogueSubTab('HEALTH')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                    catalogueSubTab === 'HEALTH' ? 'bg-[#C69B45] text-[#2B211E]' : 'bg-[#46352E] border border-[#55423A] text-[#E8EAF2]'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Listing Health ({listingHealth?.issuesCount ?? 0} issues)</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setCatalogueSubTab('AUDIT');
                    const r = await fetch('/api/admin/media/audit', { credentials: 'include', headers: getAuthHeaders() });
                    if (r.ok) setImageAudit(await r.json());
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                    catalogueSubTab === 'AUDIT' ? 'bg-[#C69B45] text-[#2B211E]' : 'bg-[#46352E] border border-[#55423A] text-[#E8EAF2]'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Image Quality Audit</span>
                </button>
              </div>
            </div>

            {catalogueSubTab === 'MANAGE' ? (
              <EcommerceManagementView />
            ) : catalogueSubTab === 'BULK_PRICING' ? (
              <BulkPricingSpreadsheetEditor />
            ) : catalogueSubTab === 'AUDIT' ? (
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-4">
                <h3 className="text-sm font-black uppercase text-[#B84F35]">Product Image Quality Audit Report</h3>
                {!imageAudit ? (
                  <p className="text-xs text-[#6E6A66]">Running image audit...</p>
                ) : (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                      <div className="p-3 rounded-lg bg-[#F0EFEB] border border-[#D7D1C9]"><p className="text-[10px] uppercase text-[#6E6A66] font-bold">Total Products</p><p className="text-lg font-black">{imageAudit.totalProducts}</p></div>
                      <div className="p-3 rounded-lg bg-[#F0EFEB] border border-[#D7D1C9]"><p className="text-[10px] uppercase text-[#6E6A66] font-bold">Missing Primary</p><p className="text-lg font-black text-amber-700">{imageAudit.summary?.missingPrimaryCount ?? 0}</p></div>
                      <div className="p-3 rounded-lg bg-[#F0EFEB] border border-[#D7D1C9]"><p className="text-[10px] uppercase text-[#6E6A66] font-bold">Duplicate Images</p><p className="text-lg font-black text-amber-700">{imageAudit.summary?.duplicateImageCount ?? 0}</p></div>
                      <div className="p-3 rounded-lg bg-[#F0EFEB] border border-[#D7D1C9]"><p className="text-[10px] uppercase text-[#6E6A66] font-bold">Low Resolution</p><p className="text-lg font-black text-red-700">{imageAudit.summary?.lowResolutionCount ?? 0}</p></div>
                      <div className="p-3 rounded-lg bg-[#F0EFEB] border border-[#D7D1C9]"><p className="text-[10px] uppercase text-[#6E6A66] font-bold">Wide / Collage</p><p className="text-lg font-black">{imageAudit.summary?.aspectIssueCount ?? 0}</p></div>
                    </div>
                    {imageAudit.duplicateImages?.length > 0 && (
                      <div>
                        <p className="font-bold mb-1">Duplicate Image Assignments</p>
                        {imageAudit.duplicateImages.map((d: any) => (
                          <p key={d.url} className="text-[11px] text-[#6E6A66]">{d.url} → SKUs: {d.skus.join(', ')}</p>
                        ))}
                      </div>
                    )}
                    {imageAudit.missingImages?.length > 0 && (
                      <div>
                        <p className="font-bold mb-1">Products Missing Primary Image</p>
                        {imageAudit.missingImages.map((m: any) => (
                          <p key={m.sku} className="text-[11px] text-[#6E6A66]">{m.sku} — {m.name}</p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F0EFEB] border-b border-[#D7D1C9] text-[#6E6A66] uppercase">
                    <tr>
                      <th className="p-3">SKU</th>
                      <th className="p-3">Product</th>
                      <th className="p-3">Score</th>
                      <th className="p-3">Flags</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(listingHealth?.listings || []).map((l: any) => (
                      <tr key={l.productId} className="border-b border-[#F3EEE6] last:border-b-0">
                        <td className="p-3 font-bold">{l.sku}</td>
                        <td className="p-3 font-semibold">{l.name}</td>
                        <td className="p-3 font-black">{l.healthScore}%</td>
                        <td className="p-3">
                          {(() => {
                            const rowFlags: string[] = Array.isArray(l.flags)
                              ? l.flags
                              : Array.isArray(l.issues)
                                ? l.issues
                                : [];
                            if (rowFlags.length === 0) {
                              return (
                                <span className="px-2 py-0.5 rounded-[5px] bg-emerald-50 text-emerald-800 font-bold text-[10px]">
                                  COMPLETE
                                </span>
                              );
                            }
                            return (
                              <div className="flex flex-wrap gap-1">
                                {rowFlags.map((f: string) => (
                                  <span key={f} className="px-2 py-0.5 rounded-[5px] bg-amber-50 text-amber-800 font-bold text-[10px]">
                                    {f}
                                  </span>
                                ))}
                              </div>
                            );
                          })()}
                        </td>
                      </tr>
                    ))}
                    {(listingHealth?.listings || []).length === 0 && (
                      <tr><td colSpan={4} className="p-6 text-center text-[#6E6A66]">No active listings found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'COLLECTIONS' && <CollectionsManagerPanel />}
        {activeTab === 'EDITORIAL' && <EditorialManagerPanel />}
        {activeTab === 'SEO' && <SeoIntelligencePanel />}

        {/* INVENTORY & REPLENISHMENT */}
        {activeTab === 'INVENTORY' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Inventory Health &amp; Replenishment</h2>
                <p className="text-xs text-[#6E6A66]">
                  Available = On-Hand − Reserved − Damaged. Velocity &amp; restock suggestions computed from Commerce orders.
                </p>
              </div>
              <select
                value={inventoryFilter}
                onChange={(e) => setInventoryFilter(e.target.value)}
                className="px-3 py-2 text-xs font-semibold bg-white border border-[#D7D1C9] rounded-lg"
              >
                <option value="ALL">All Health States</option>
                {['HEALTHY', 'LOW_STOCK', 'OUT_OF_STOCK', 'EXCESS', 'SLOW_MOVING', 'AGED', 'DAMAGED', 'RESERVED'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <form onSubmit={handleUpsertSku} className="bg-white border border-[#D7D1C9] rounded-[8px] p-4 grid grid-cols-2 md:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">SKU *</label>
                <input
                  value={skuForm.sku}
                  onChange={(e) => setSkuForm({ ...skuForm, sku: e.target.value })}
                  placeholder="GCG-KRT-001"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                  required
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Product Title *</label>
                <input
                  value={skuForm.title}
                  onChange={(e) => setSkuForm({ ...skuForm, title: e.target.value })}
                  placeholder="Crimson Silk Kurthi"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">On Hand</label>
                <input
                  type="number"
                  value={skuForm.onHandQty}
                  onChange={(e) => setSkuForm({ ...skuForm, onHandQty: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Reorder Pt</label>
                <input
                  type="number"
                  value={skuForm.reorderPoint}
                  onChange={(e) => setSkuForm({ ...skuForm, reorderPoint: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add / Update SKU</span>
              </button>
            </form>

            <div className="bg-white border border-[#D7D1C9] rounded-[8px] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F0EFEB] border-b border-[#D7D1C9] text-[#6E6A66] uppercase">
                  <tr>
                    <th className="p-3">SKU &amp; Title</th>
                    <th className="p-3">On Hand / Avail</th>
                    <th className="p-3">Reserved / Dmg</th>
                    <th className="p-3">Health</th>
                    <th className="p-3">30d Velocity / Restock</th>
                    <th className="p-3">Quick Adjust</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInventory.map((it) => (
                    <tr key={it.sku} className="border-b border-[#F3EEE6] last:border-b-0">
                      <td className="p-3">
                        <p className="font-bold">{it.sku}</p>
                        <p className="text-[11px] text-[#6E6A66]">{it.title}</p>
                      </td>
                      <td className="p-3 font-bold">
                        {it.onHandQty} / <span className="text-[#B84F35]">{it.availableQty}</span>
                      </td>
                      <td className="p-3 text-[#6E6A66]">
                        {it.reservedQty} res · {it.damagedQty} dmg
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-[5px] text-[10px] font-bold bg-[#F0EFEB] border border-[#D7D1C9]">
                          {it.healthStatus}
                        </span>
                      </td>
                      <td className="p-3">
                        {it.velocity?.insufficientHistory ? (
                          <span className="text-[11px] text-[#6E6A66]">Insufficient sales history</span>
                        ) : (
                          <span className="text-[11px] font-semibold">
                            {it.velocity?.units30d}u / 30d · Suggest +{it.suggestedReplenishment}
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(it.sku, 5, 0, 'Quick +5 restock')}
                            className="px-2 py-1 rounded bg-emerald-50 text-emerald-800 font-bold text-[10px] cursor-pointer"
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(it.sku, -1, 0, 'Quick -1 write-off')}
                            className="px-2 py-1 rounded bg-amber-50 text-amber-800 font-bold text-[10px] cursor-pointer"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(it.sku, 0, 1, 'Marked 1 damaged')}
                            className="px-2 py-1 rounded bg-red-50 text-red-800 font-bold text-[10px] cursor-pointer"
                          >
                            +1 Dmg
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredInventory.length === 0 && (
                    <tr><td colSpan={6} className="p-6 text-center text-[#6E6A66]">No SKU inventory records yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* INBOUND SHIPMENTS */}
        {activeTab === 'INBOUND' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-black">Inbound Purchase Orders &amp; Receiving</h2>
              <p className="text-xs text-[#6E6A66]">
                Partial receiving &amp; stock inspection. Only accepted units enter sellable Commerce inventory.
              </p>
            </div>

            <form onSubmit={handleCreateInbound} className="bg-white border border-[#D7D1C9] rounded-[8px] p-4 grid grid-cols-2 md:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Supplier *</label>
                <input
                  value={poForm.supplierName}
                  onChange={(e) => setPoForm({ ...poForm, supplierName: e.target.value })}
                  placeholder="Jaipur Looms"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">PO Number</label>
                <input
                  value={poForm.poNumber}
                  onChange={(e) => setPoForm({ ...poForm, poNumber: e.target.value })}
                  placeholder="PO-2026-01"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">SKU *</label>
                <input
                  value={poForm.sku}
                  onChange={(e) => setPoForm({ ...poForm, sku: e.target.value })}
                  placeholder="GCG-KRT-001"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Ordered Qty</label>
                <input
                  type="number"
                  value={poForm.orderedQty}
                  onChange={(e) => setPoForm({ ...poForm, orderedQty: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Unit Cost</label>
                <input
                  type="number"
                  value={poForm.purchasePrice}
                  onChange={(e) => setPoForm({ ...poForm, purchasePrice: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-bold cursor-pointer"
              >
                Create Inbound PO
              </button>
            </form>

            <div className="space-y-3">
              {inboundShipments.map((s) => (
                <div key={s.shipmentId} className="bg-white border border-[#D7D1C9] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-black text-sm">
                      {s.shipmentId} · {s.supplierName} {s.poNumber ? `(${s.poNumber})` : ''}
                    </p>
                    <p className="text-xs text-[#6E6A66] mt-0.5">
                      Status: <strong>{s.status}</strong> · Items:{' '}
                      {(s.items || []).map((i: any) => `${i.sku} (${i.acceptedQty}/${i.orderedQty} acc, ${i.damagedQty} dmg)`).join(', ')}
                    </p>
                  </div>
                  {s.status !== 'COMPLETED' && s.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      onClick={() => openReceiveModal(s)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-bold cursor-pointer"
                    >
                      Receive &amp; Inspect
                    </button>
                  )}
                </div>
              ))}
              {inboundShipments.length === 0 && (
                <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-6 text-center text-xs text-[#6E6A66]">
                  No inbound shipments yet.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ORDERS & SEND TO ERP */}
        {activeTab === 'ORDERS' && selectedOnlineOrder && (
          <div className="space-y-6">
            <PageHeader
              title={`Online Order ${selectedOnlineOrder.orderId}`}
              description={`Customer: ${selectedOnlineOrder.customerName} (${selectedOnlineOrder.customerPhone})`}
              onBack={() => setSelectedOnlineOrder(null)}
              backLabel="Back to Online Orders"
              breadcrumbs={[
                { label: 'Online Orders', onClick: () => setSelectedOnlineOrder(null) },
                { label: selectedOnlineOrder.orderId },
              ]}
              actions={
                <>
                  <StatusBadge status={selectedOnlineOrder.status} domain="order" />
                  <StatusBadge status={selectedOnlineOrder.transferStatus} domain="fulfillment" />
                  {selectedOnlineOrder.status === 'CONFIRMED' && selectedOnlineOrder.transferStatus === 'NOT_SENT' && (
                    <button
                      type="button"
                      onClick={() => setConfirmTransferOrder(selectedOnlineOrder)}
                      className="px-4 py-2 rounded-lg bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>SEND TO ERP</span>
                    </button>
                  )}
                </>
              }
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-2">
                <h3 className="text-sm font-bold text-[#B84F35]">Customer &amp; Delivery</h3>
                <p><strong>Name:</strong> {selectedOnlineOrder.customerName}</p>
                <p><strong>Phone:</strong> {selectedOnlineOrder.customerPhone}</p>
                <p><strong>Address:</strong> {selectedOnlineOrder.deliveryAddress || '—'}</p>
                <p><strong>Special Instructions:</strong> {selectedOnlineOrder.specialInstructions || '—'}</p>
              </div>
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-2">
                <h3 className="text-sm font-bold text-[#B84F35]">Pricing &amp; ERP Handoff</h3>
                <p><strong>Total:</strong> {INR(selectedOnlineOrder.totalAmount)}</p>
                <p><strong>Paid:</strong> {INR(selectedOnlineOrder.advanceAmount)}</p>
                <p><strong>Balance:</strong> {INR(selectedOnlineOrder.balanceAmount)}</p>
                <p><strong>ERP Reference:</strong> {selectedOnlineOrder.erpReference || 'Not Sent to ERP'}</p>
                {selectedOnlineOrder.productionStatus && (
                  <p><strong>Workshop Status:</strong> {selectedOnlineOrder.productionStatus}</p>
                )}
              </div>
            </div>
            <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-2 text-xs">
              <h3 className="text-sm font-bold text-[#B84F35]">Order Items ({(selectedOnlineOrder.items || []).length})</h3>
              {(selectedOnlineOrder.items || []).map((it: any, idx: number) => (
                <div key={idx} className="py-2 border-b border-[#F3EEE6] last:border-b-0 flex justify-between">
                  <span>{it.garmentName || it.name} × {it.quantity} {it.sku ? `(${it.sku})` : ''}</span>
                  <span className="font-bold">{INR(it.totalPrice ?? it.unitPrice)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'ORDERS' && !selectedOnlineOrder && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Online Orders &amp; Manual ERP Handoff</h2>
                <p className="text-xs text-[#6E6A66]">
                  Confirm verified online orders, then click <strong>SEND TO ERP</strong> when ready for workshop production.
                </p>
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs font-semibold bg-white border border-[#D7D1C9] rounded-lg"
              >
                <option value="ALL">All Statuses</option>
                {['NEW', 'CONFIRMED', 'PAYMENT_PENDING', 'PARTIALLY_PAID', 'PAID', 'PROCESSING', 'SENT_TO_ERP', 'READY_FOR_DISPATCH', 'DISPATCHED', 'DELIVERED', 'CANCELLED', 'REFUNDED'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {orders.length === 0 ? (
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-8 text-center text-sm text-[#6E6A66]">
                No online orders in `commerce_orders` yet.
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((ord) => (
                  <div key={ord.orderId} className="bg-white border border-[#D7D1C9] rounded-[8px] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-black text-base">{ord.orderId}</span>
                        <span className="ml-2 text-xs font-bold text-[#6E6A66]">
                          {ord.customerName} ({ord.customerPhone})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-[5px] text-[11px] font-bold bg-[#F0EFEB] border border-[#D7D1C9]">
                          Order: {ord.status}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-[5px] text-[11px] font-bold bg-[#F6E9E4] text-blue-800 border border-[#CC7755]/40">
                          Transfer: {ord.transferStatus}
                        </span>
                        {ord.erpReference && (
                          <span className="px-2.5 py-0.5 rounded-[5px] text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {ord.erpReference} · {ord.productionStatus || 'RECEIVED'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-[#4A4642] flex flex-wrap gap-4">
                      <span>Total: <strong>{INR(ord.totalAmount)}</strong></span>
                      <span>Paid: <strong>{INR(ord.advanceAmount)}</strong></span>
                      <span>Balance: <strong>{INR(ord.balanceAmount)}</strong></span>
                      <span>Items: <strong>{(ord.items || []).length}</strong></span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F3EEE6]">
                      <IconButton
                        label={`Inspect order ${ord.orderId}`}
                        onClick={() => setSelectedOnlineOrder(ord)}
                      >
                        <Eye className="w-4 h-4" />
                      </IconButton>
                      {ord.status === 'NEW' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(ord.orderId, 'CONFIRMED')}
                          className="px-3.5 py-1.5 rounded-lg bg-[#282321] hover:bg-[#B84F35] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirm Order</span>
                        </button>
                      )}
                      {ord.status === 'CONFIRMED' && ord.transferStatus === 'NOT_SENT' && (
                        <button
                          type="button"
                          onClick={() => setConfirmTransferOrder(ord)}
                          className="px-4 py-1.5 rounded-lg bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>SEND TO ERP</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* FULFILMENT */}
        {activeTab === 'FULFILMENT' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-black">Fulfilment &amp; Shipment Tracking</h2>
              <p className="text-xs text-[#6E6A66]">
                Supports both Ready-Stock (`GCG_FULFILLED`) and Made-to-Order (`ERP_PRODUCED`) workflows.
              </p>
            </div>

            <form onSubmit={handleCreateFulfilment} className="bg-white border border-[#D7D1C9] rounded-[8px] p-4 grid grid-cols-2 md:grid-cols-5 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Order ID *</label>
                <input
                  value={fulfilForm.orderId}
                  onChange={(e) => setFulfilForm({ ...fulfilForm, orderId: e.target.value })}
                  placeholder="COM-..."
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Path</label>
                <select
                  value={fulfilForm.fulfillmentPath}
                  onChange={(e) => setFulfilForm({ ...fulfilForm, fulfillmentPath: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg bg-white"
                >
                  <option value="GCG_FULFILLED">GCG_FULFILLED</option>
                  <option value="ERP_PRODUCED">ERP_PRODUCED</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Carrier</label>
                <input
                  value={fulfilForm.carrier}
                  onChange={(e) => setFulfilForm({ ...fulfilForm, carrier: e.target.value })}
                  placeholder="Delhivery / BlueDart"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Tracking #</label>
                <input
                  value={fulfilForm.trackingNumber}
                  onChange={(e) => setFulfilForm({ ...fulfilForm, trackingNumber: e.target.value })}
                  placeholder="AWB12345"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-bold cursor-pointer"
              >
                Start Picking
              </button>
            </form>

            <div className="space-y-2.5">
              {fulfilmentShipments.map((sh) => (
                <div key={sh.shipmentId} className="bg-white border border-[#D7D1C9] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-black text-sm">
                      {sh.shipmentId} · Order {sh.orderId}
                    </p>
                    <p className="text-xs text-[#6E6A66]">
                      {sh.fulfillmentPath} · Status: <strong>{sh.fulfillmentStatus}</strong>
                      {sh.carrier ? ` · ${sh.carrier} (${sh.trackingNumber || 'No AWB'})` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['PACKING', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED'].map((next) => (
                      <button
                        key={next}
                        type="button"
                        onClick={() => handleAdvanceFulfilment(sh.shipmentId, next)}
                        className="px-2.5 py-1 rounded-lg border border-[#D7D1C9] hover:border-[#B84F35] text-[11px] font-bold cursor-pointer"
                      >
                        {next}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {fulfilmentShipments.length === 0 && (
                <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-6 text-center text-xs text-[#6E6A66]">
                  No fulfilment shipments created yet.
                </div>
              )}
            </div>
          </div>
        )}

        {/* RETURNS & REFUNDS */}
        {activeTab === 'RETURNS' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-black">Returns, Inspection &amp; Independent Refunds</h2>
              <p className="text-xs text-[#6E6A66]">
                Returned items are inspected before optional restock. Refunds remain inside Commerce ledgers.
              </p>
            </div>

            <form onSubmit={handleCreateReturn} className="bg-white border border-[#D7D1C9] rounded-[8px] p-4 grid grid-cols-2 md:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Order ID *</label>
                <input
                  value={returnForm.orderId}
                  onChange={(e) => setReturnForm({ ...returnForm, orderId: e.target.value })}
                  placeholder="COM-..."
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                  required
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Reason *</label>
                <input
                  value={returnForm.reason}
                  onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
                  placeholder="Size exchange / colour mismatch"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">SKU</label>
                <input
                  value={returnForm.sku}
                  onChange={(e) => setReturnForm({ ...returnForm, sku: e.target.value })}
                  placeholder="GCG-KRT-001"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Refund (₹)</label>
                <input
                  type="number"
                  value={returnForm.refundAmount}
                  onChange={(e) => setReturnForm({ ...returnForm, refundAmount: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-bold cursor-pointer"
              >
                Create Return
              </button>
            </form>

            <div className="space-y-2.5">
              {returnsList.map((r) => (
                <div key={r.returnId} className="bg-white border border-[#D7D1C9] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-black text-sm">
                      {r.returnId} · Order {r.orderId}
                    </p>
                    <p className="text-xs text-[#6E6A66]">
                      Status: <strong>{r.status}</strong> · Refund: {INR(r.refundAmount)} · Reason: {r.reason}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateReturn(
                          r.returnId,
                          { status: 'ACCEPTED', restockApproved: true, inspectionResult: 'SELLABLE' },
                          `Return ${r.returnId} accepted & restocked.`,
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-bold cursor-pointer"
                    >
                      Accept &amp; Restock
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateReturn(
                          r.returnId,
                          { status: 'REFUNDED', refundAmount: Number(r.refundAmount || 0) },
                          `Refund recorded for ${r.returnId}.`,
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#B84F35] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Issue Refund
                    </button>
                  </div>
                </div>
              ))}
              {returnsList.length === 0 && (
                <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-6 text-center text-xs text-[#6E6A66]">
                  No return requests recorded yet.
                </div>
              )}
            </div>
          </div>
        )}

        {/* CUSTOMERS */}
        {activeTab === 'CUSTOMERS' && (
          <div className="space-y-4">
            <h2 className="text-2xl font-black">Online Customers (`commerce_customers`)</h2>
            <div className="bg-white border border-[#D7D1C9] rounded-[8px] overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F0EFEB] border-b border-[#D7D1C9] text-[#6E6A66] uppercase">
                  <tr>
                    <th className="p-3">Customer ID</th>
                    <th className="p-3">Name</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Orders</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.customerId} className="border-b border-[#F3EEE6] last:border-b-0">
                      <td className="p-3 font-bold">{c.customerId}</td>
                      <td className="p-3 font-semibold">{c.customerName}</td>
                      <td className="p-3">{c.primaryPhone}</td>
                      <td className="p-3">{c.email || '—'}</td>
                      <td className="p-3 font-bold">{c._count?.orders ?? 0}</td>
                    </tr>
                  ))}
                  {customers.length === 0 && (
                    <tr><td colSpan={5} className="p-6 text-center text-[#6E6A66]">No online customers recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'WEBSITE' && <WebsiteManagementView />}
        {activeTab === 'STUDIO' && (
          <div className="space-y-8">
            <TailoringCatalogueAdmin />
            <StorefrontControlPanel />
          </div>
        )}

        {/* FINANCE & SETTLEMENTS */}
        {activeTab === 'FINANCE' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-black">E-Commerce Finance &amp; Gateway Settlements</h2>
              <p className="text-xs text-[#6E6A66]">Online-only revenue, gateway fees, refunds, expenses, and payout batches.</p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-4">
                <p className="text-[11px] uppercase text-[#6E6A66] font-bold">Collected</p>
                <p className="text-xl font-black mt-1">{INR(finance?.summary?.collected)}</p>
              </div>
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-4">
                <p className="text-[11px] uppercase text-[#6E6A66] font-bold">Gateway Fees</p>
                <p className="text-xl font-black mt-1">{INR(finance?.summary?.gatewayFees)}</p>
              </div>
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-4">
                <p className="text-[11px] uppercase text-[#6E6A66] font-bold">Refunds</p>
                <p className="text-xl font-black mt-1">{INR(finance?.summary?.refunded)}</p>
              </div>
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-4">
                <p className="text-[11px] uppercase text-[#6E6A66] font-bold">Expenses</p>
                <p className="text-xl font-black mt-1">{INR(finance?.summary?.expenseTotal)}</p>
              </div>
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-4">
                <p className="text-[11px] uppercase text-[#B84F35] font-bold">Net Online Profit</p>
                <p className="text-xl font-black mt-1 text-[#B84F35]">{INR(finance?.summary?.netProfit)}</p>
              </div>
            </div>

            <form onSubmit={handleAddSettlement} className="bg-white border border-[#D7D1C9] rounded-[8px] p-4 grid grid-cols-2 md:grid-cols-5 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Gateway</label>
                <select
                  value={settlementForm.gateway}
                  onChange={(e) => setSettlementForm({ ...settlementForm, gateway: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg bg-white"
                >
                  <option value="RAZORPAY">RAZORPAY</option>
                  <option value="CASHFREE">CASHFREE</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Gross Amount *</label>
                <input
                  type="number"
                  value={settlementForm.grossAmount}
                  onChange={(e) => setSettlementForm({ ...settlementForm, grossAmount: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Fee Amount</label>
                <input
                  type="number"
                  value={settlementForm.feeAmount}
                  onChange={(e) => setSettlementForm({ ...settlementForm, feeAmount: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6E6A66] mb-1">Reference</label>
                <input
                  value={settlementForm.referenceNotes}
                  onChange={(e) => setSettlementForm({ ...settlementForm, referenceNotes: e.target.value })}
                  placeholder="UTR / Batch ref"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-bold cursor-pointer"
              >
                Record Settlement
              </button>
            </form>

            <div className="bg-white border border-[#D7D1C9] rounded-[8px] overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F0EFEB] border-b border-[#D7D1C9] text-[#6E6A66] uppercase">
                  <tr>
                    <th className="p-3">Settlement ID</th>
                    <th className="p-3">Gateway</th>
                    <th className="p-3">Gross</th>
                    <th className="p-3">Fees</th>
                    <th className="p-3">Net</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {settlements.map((s) => (
                    <tr key={s.settlementId} className="border-b border-[#F3EEE6] last:border-b-0">
                      <td className="p-3 font-bold">{s.settlementId}</td>
                      <td className="p-3">{s.gateway}</td>
                      <td className="p-3">{INR(s.grossAmount)}</td>
                      <td className="p-3">{INR(s.feeAmount)}</td>
                      <td className="p-3 font-black text-[#B84F35]">{INR(s.netSettled ?? s.netAmount)}</td>
                      <td className="p-3 font-bold">{s.status}</td>
                    </tr>
                  ))}
                  {settlements.length === 0 && (
                    <tr><td colSpan={6} className="p-6 text-center text-[#6E6A66]">No gateway settlements recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* REPORTS */}
        {activeTab === 'REPORTS' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-black">Analytics &amp; Operational Reports</h2>
              <p className="text-xs text-[#6E6A66]">Computed from real Commerce tables (`commerce_*`) with zero fabricated estimates.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-2 text-xs">
                <h3 className="text-sm font-black uppercase text-[#B84F35]">Sales Summary</h3>
                <p>Orders: <strong>{reportsData?.sales?.orderCount ?? 0}</strong></p>
                <p>Gross Order Value: <strong>{INR(reportsData?.sales?.grossOrderValue)}</strong></p>
                <p>Discounts: <strong>{INR(reportsData?.sales?.discounts)}</strong></p>
              </div>
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-2 text-xs">
                <h3 className="text-sm font-black uppercase text-[#B84F35]">Inventory Summary</h3>
                <p>Total SKUs: <strong>{reportsData?.inventory?.totalSkus ?? 0}</strong></p>
                <p>Available Units: <strong>{reportsData?.inventory?.totalAvailableUnits ?? 0}</strong></p>
                <p>Valuation: <strong>{INR(reportsData?.inventory?.valuation)}</strong></p>
              </div>
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-2 text-xs">
                <h3 className="text-sm font-black uppercase text-[#B84F35]">Operations Summary</h3>
                <p>Total Shipments: <strong>{reportsData?.operations?.totalShipments ?? 0}</strong></p>
                <p>Delivered Shipments: <strong>{reportsData?.operations?.deliveredShipments ?? 0}</strong></p>
                <p>Returns Logged: <strong>{reportsData?.operations?.totalReturns ?? 0}</strong></p>
                <p>Return Rate: <strong>{reportsData?.operations?.returnRatePct ?? 0}%</strong></p>
              </div>
              <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-5 space-y-2 text-xs">
                <h3 className="text-sm font-black uppercase text-[#B84F35]">Financial Summary</h3>
                <p>Collected: <strong>{INR(reportsData?.financial?.collected)}</strong></p>
                <p>Net Settled: <strong>{INR(reportsData?.financial?.settled)}</strong></p>
                <p>Refunds Issued: <strong>{INR(reportsData?.financial?.refunded)}</strong></p>
              </div>
            </div>
          </div>
        )}
        </main>
      </div>

      {/* Inbound Receive & Inspect Modal */}
      {receiveModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitReceive} className="bg-white rounded-[8px] max-w-xl w-full p-6 space-y-4 shadow-2xl border border-[#D7D1C9]">
            <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-3">
              <h3 className="text-lg font-black">Receive &amp; Inspect {receiveModal.shipmentId}</h3>
              <button type="button" onClick={() => setReceiveModal(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {(receiveModal.items || []).map((item: any) => (
                <div key={item.sku} className="p-3 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9] space-y-2 text-xs">
                  <p className="font-bold">{item.sku} · Ordered {item.orderedQty}</p>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold">Accepted</label>
                      <input
                        type="number"
                        value={receiveValues[item.sku]?.acceptedQty || '0'}
                        onChange={(e) =>
                          setReceiveValues({
                            ...receiveValues,
                            [item.sku]: { ...receiveValues[item.sku], acceptedQty: e.target.value },
                          })
                        }
                        className="w-full px-2 py-1 border border-[#D7D1C9] rounded bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold">Damaged</label>
                      <input
                        type="number"
                        value={receiveValues[item.sku]?.damagedQty || '0'}
                        onChange={(e) =>
                          setReceiveValues({
                            ...receiveValues,
                            [item.sku]: { ...receiveValues[item.sku], damagedQty: e.target.value },
                          })
                        }
                        className="w-full px-2 py-1 border border-[#D7D1C9] rounded bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold">Rejected</label>
                      <input
                        type="number"
                        value={receiveValues[item.sku]?.rejectedQty || '0'}
                        onChange={(e) =>
                          setReceiveValues({
                            ...receiveValues,
                            [item.sku]: { ...receiveValues[item.sku], rejectedQty: e.target.value },
                          })
                        }
                        className="w-full px-2 py-1 border border-[#D7D1C9] rounded bg-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReceiveModal(null)}
                className="px-4 py-2 rounded-lg border border-[#D7D1C9] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-black cursor-pointer"
              >
                Confirm Receipt
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SEND TO ERP Confirmation Modal */}
      {confirmTransferOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[8px] max-w-lg w-full p-6 space-y-4 shadow-2xl border border-[#D7D1C9]">
            <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-3">
              <h3 className="text-lg font-black">Send Order to ERP?</h3>
              <button type="button" onClick={() => setConfirmTransferOrder(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs space-y-2 text-[#4A4642]">
              <p><strong>Commerce Order ID:</strong> {confirmTransferOrder.orderId}</p>
              <p><strong>Customer:</strong> {confirmTransferOrder.customerName} ({confirmTransferOrder.customerPhone})</p>
              <p><strong>Items:</strong> {(confirmTransferOrder.items || []).map((i: any) => `${i.garmentName} × ${i.quantity}`).join(', ')}</p>
              <p><strong>Payment Summary:</strong> Total {INR(confirmTransferOrder.totalAmount)} · Paid {INR(confirmTransferOrder.advanceAmount)}</p>
              {confirmTransferOrder.specialInstructions && (
                <p><strong>Special Instructions:</strong> {confirmTransferOrder.specialInstructions}</p>
              )}
              <p className="p-2.5 rounded-lg bg-[#F0EFEB] border border-[#D7D1C9] text-[11px]">
                This creates an operational intake record in <strong>ERP → Incoming E-commerce Work</strong> without duplicating sales, payments, revenue, or creating an ERP customer master.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmTransferOrder(null)}
                className="px-4 py-2 rounded-lg border border-[#D7D1C9] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={transferring}
                onClick={handleConfirmSendToErp}
                className="px-5 py-2 rounded-lg bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-black cursor-pointer disabled:opacity-60"
              >
                {transferring ? 'Transferring...' : 'Confirm & Send to ERP'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
