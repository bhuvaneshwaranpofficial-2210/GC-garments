import React, { Suspense, lazy, useEffect, useState } from 'react';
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
  Printer,
  Download,
  ChevronDown,
  ChevronUp,
  Tag,
  Sparkles,
  Settings,
} from 'lucide-react';
import { getAuthHeaders } from '../../services/api';
import { printHtmlDocument } from '../../utils/printHtmlDocument';
import { WorkspaceSwitcher } from '../../components/WorkspaceSwitcher';
import { PageHeader, StatusBadge, IconButton } from '../../design-system';

const EcommerceManagementView = lazy(() =>
  import('../ecommerce/EcommerceManagementView').then((m) => ({ default: m.EcommerceManagementView }))
);
const BulkPricingSpreadsheetEditor = lazy(() =>
  import('./BulkPricingSpreadsheetEditor').then((m) => ({ default: m.BulkPricingSpreadsheetEditor }))
);
const WebsiteManagementView = lazy(() =>
  import('../website/WebsiteManagementView').then((m) => ({ default: m.WebsiteManagementView }))
);
const TailoringCatalogueAdmin = lazy(() =>
  import('../ecommerce/TailoringCatalogueAdmin').then((m) => ({ default: m.TailoringCatalogueAdmin }))
);
const StorefrontControlPanel = lazy(() =>
  import('../ecommerce/StorefrontControlPanel').then((m) => ({ default: m.StorefrontControlPanel }))
);
const CollectionsManagerPanel = lazy(() =>
  import('./CollectionsManagerPanel').then((m) => ({ default: m.CollectionsManagerPanel }))
);
const EditorialManagerPanel = lazy(() =>
  import('./EditorialManagerPanel').then((m) => ({ default: m.EditorialManagerPanel }))
);
const SeoIntelligencePanel = lazy(() =>
  import('./SeoIntelligencePanel').then((m) => ({ default: m.SeoIntelligencePanel }))
);
const CommerceCouponsPanel = lazy(() =>
  import('./CommerceCouponsAndAutomationPanel').then((m) => ({ default: m.CommerceCouponsPanel }))
);
const CommerceAutomationPanel = lazy(() =>
  import('./CommerceCouponsAndAutomationPanel').then((m) => ({ default: m.CommerceAutomationPanel }))
);
const EcommerceAdminSettingsPanel = lazy(() =>
  import('../../components/EcommerceAdminSettingsPanel').then((m) => ({ default: m.EcommerceAdminSettingsPanel }))
);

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
  | 'COUPONS'
  | 'AUTOMATION'
  | 'WEBSITE'
  | 'STUDIO'
  | 'FINANCE'
  | 'REPORTS'
  | 'SEO'
  | 'SETTINGS';

type DateRangePreset = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'this_month' | 'prev_month' | 'custom';

interface CommerceWorkspaceViewProps {
  staffName?: string;
  staffRole?: string;
  onSwitchToErp: () => void;
  onOpenStorefront: () => void;
  onLogout: () => void;
}

const INR = (v: any) => `₹${Number(v || 0).toLocaleString('en-IN')}`;

const friendlyLabel = (raw: unknown): string =>
  String(raw || '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());

const FULFILMENT_PATH_LABEL: Record<string, string> = {
  GCG_FULFILLED: 'Ready Stock (Direct Ship)',
  ERP_PRODUCED: 'Made to Order (Workshop)',
};

const HEALTH_BADGE_STYLE: Record<string, string> = {
  HEALTHY: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  LOW_STOCK: 'bg-amber-50 text-amber-800 border-amber-300',
  OUT_OF_STOCK: 'bg-rose-50 text-rose-800 border-rose-300',
  DAMAGED: 'bg-rose-50 text-rose-800 border-rose-300',
  EXCESS: 'bg-blue-50 text-blue-800 border-blue-300',
  SLOW_MOVING: 'bg-orange-50 text-orange-800 border-orange-300',
  AGED: 'bg-stone-100 text-stone-700 border-stone-300',
  RESERVED: 'bg-indigo-50 text-indigo-800 border-indigo-300',
};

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
    if (l.includes('/commerce/studio')) return 'STUDIO';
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

  // Collapsible Quick-Add Forms for clean, clutter-free pages
  const [showAddSkuForm, setShowAddSkuForm] = useState(false);
  const [showAddPoForm, setShowAddPoForm] = useState(false);
  const [showAddFulfilForm, setShowAddFulfilForm] = useState(false);
  const [showAddReturnForm, setShowAddReturnForm] = useState(false);
  const [showAddSettlementForm, setShowAddSettlementForm] = useState(false);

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
    COUPONS: '/commerce/coupons',
    AUTOMATION: '/commerce/automation',
    WEBSITE: '/commerce/website',
    STUDIO: '/commerce/studio',
    FINANCE: '/commerce/finance',
    REPORTS: '/commerce/reports',
    SEO: '/commerce/seo',
    SETTINGS: '/commerce/settings',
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

  useEffect(() => {
    if (!toast || toast.type !== 'ok') return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const exportCsvFile = (filename: string, headers: string[], rows: Array<Array<unknown>>) => {
    const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const printOnlineOrderSlip = (ord: any) => {
    const esc = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const itemsRows = (ord.items || [])
      .map(
        (it: any, i: number) => `
      <tr>
        <td style="border:1px solid #222;padding:6px;text-align:center;">${i + 1}</td>
        <td style="border:1px solid #222;padding:6px;font-weight:700;">${esc(it.garmentName || it.name || 'Item')}${it.sku ? ` <span style="color:#555;">(${esc(it.sku)})</span>` : ''}</td>
        <td style="border:1px solid #222;padding:6px;text-align:center;font-weight:700;">${esc(it.quantity || 1)}</td>
        <td style="border:1px solid #222;padding:6px;text-align:right;font-weight:700;">${esc(INR(it.lineTotal ?? it.totalPrice ?? it.unitPrice))}</td>
      </tr>`
      )
      .join('');
    printHtmlDocument(`<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Online Order ${esc(ord.orderId)}</title>
      <style>@page{size:A4 portrait;margin:12mm;}body{font-family:Arial,sans-serif;color:#111;margin:0;}table{width:100%;border-collapse:collapse;margin-top:12px;}</style>
      </head><body>
      <div style="border-bottom:2px solid #111;padding-bottom:8px;display:flex;justify-content:space-between;align-items:flex-end;">
        <div><h1 style="margin:0;font-size:18pt;">GIRIRAJ CITY GARMENTS</h1><div style="font-size:9pt;color:#555;">Online Order Invoice &amp; Packing Slip</div></div>
        <div style="text-align:right;font-size:10pt;"><strong>Order:</strong> ${esc(ord.orderId)}<br/><strong>Status:</strong> ${esc(friendlyLabel(ord.status))}</div>
      </div>
      <div style="margin-top:12px;font-size:10pt;line-height:1.6;">
        <strong>Customer:</strong> ${esc(ord.customerName)} (${esc(ord.customerPhone)})<br/>
        <strong>Delivery Address:</strong> ${esc(ord.deliveryAddress || (ord.addresses?.[0] ? [ord.addresses[0].fullAddress, ord.addresses[0].city, ord.addresses[0].state, ord.addresses[0].pinCode].filter(Boolean).join(', ') : '—'))}<br/>
        ${ord.specialInstructions ? `<strong>Special Instructions:</strong> ${esc(ord.specialInstructions)}<br/>` : ''}
      </div>
      <table>
        <thead><tr style="background:#f5f0e6;"><th style="border:1px solid #222;padding:6px;width:40px;">#</th><th style="border:1px solid #222;padding:6px;text-align:left;">Product / Garment</th><th style="border:1px solid #222;padding:6px;width:60px;">Qty</th><th style="border:1px solid #222;padding:6px;width:110px;text-align:right;">Amount</th></tr></thead>
        <tbody>${itemsRows || '<tr><td colspan="4" style="border:1px solid #222;padding:10px;text-align:center;">No items</td></tr>'}</tbody>
      </table>
      <div style="margin-top:14px;text-align:right;font-size:11pt;line-height:1.7;">
        <div>Total Amount: <strong>${esc(INR(ord.totalAmount))}</strong></div>
        <div>Paid: <strong>${esc(INR(ord.advanceAmount))}</strong></div>
        <div>Balance Due: <strong>${esc(INR(ord.balanceAmount))}</strong></div>
      </div>
      </body></html>`);
  };

  const printCommerceReportsSummary = () => {
    const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    printHtmlDocument(`<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Giriraj Commerce Analytics Report</title>
      <style>@page{size:A4 portrait;margin:12mm;}body{font-family:Arial,sans-serif;color:#111;margin:0;}h1{margin:0;font-size:18pt;}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:16px;}.card{border:1.5px solid #222;border-radius:6px;padding:12px;font-size:10pt;line-height:1.7;}</style>
      </head><body>
      <div style="border-bottom:2px solid #111;padding-bottom:8px;display:flex;justify-content:space-between;">
        <div><h1>GIRIRAJ CITY GARMENTS — E-COMMERCE REPORT</h1><div style="font-size:9pt;color:#555;">Generated on ${esc(new Date().toLocaleString('en-IN'))}</div></div>
      </div>
      <div class="grid">
        <div class="card"><strong>Sales Summary</strong><br/>Orders: ${esc(reportsData?.sales?.orderCount ?? 0)}<br/>Gross Value: ${esc(INR(reportsData?.sales?.grossOrderValue))}<br/>Discounts: ${esc(INR(reportsData?.sales?.discounts))}</div>
        <div class="card"><strong>Inventory Summary</strong><br/>Total SKUs: ${esc(reportsData?.inventory?.totalSkus ?? 0)}<br/>Available Units: ${esc(reportsData?.inventory?.totalAvailableUnits ?? 0)}<br/>Valuation: ${esc(INR(reportsData?.inventory?.valuation))}</div>
        <div class="card"><strong>Operations Summary</strong><br/>Total Shipments: ${esc(reportsData?.operations?.totalShipments ?? 0)}<br/>Delivered: ${esc(reportsData?.operations?.deliveredShipments ?? 0)}<br/>Returns: ${esc(reportsData?.operations?.totalReturns ?? 0)} (${esc(reportsData?.operations?.returnRatePct ?? 0)}%)</div>
        <div class="card"><strong>Financial Summary</strong><br/>Collected: ${esc(INR(reportsData?.financial?.collected))}<br/>Net Settled: ${esc(INR(reportsData?.financial?.settled))}<br/>Refunds: ${esc(INR(reportsData?.financial?.refunded))}</div>
      </div></body></html>`);
  };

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
        { id: 'COUPONS', label: 'Coupons & Discounts', icon: <Tag className="w-4 h-4" /> },
        { id: 'AUTOMATION', label: 'Automations & Newsletter', icon: <Sparkles className="w-4 h-4" /> },
        { id: 'WEBSITE', label: 'Website & Media Studio', icon: <Globe className="w-4 h-4" /> },
        { id: 'STUDIO', label: 'Design & Tailoring Studio', icon: <Scissors className="w-4 h-4" /> },
        { id: 'FINANCE', label: 'Finance & Settlements', icon: <IndianRupee className="w-4 h-4" /> },
        { id: 'REPORTS', label: 'Analytics & Reports', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'SEO', label: 'SEO & Search Intelligence', icon: <Globe className="w-4 h-4" /> },
        { id: 'SETTINGS', label: 'Store & COD Settings', icon: <Settings className="w-4 h-4" /> },
      ],
    },
  ];
  const [customerPage, setCustomerPage] = useState(1);
  const [selectedCustomerDetail, setSelectedCustomerDetail] = useState<any | null>(null);
  const CUSTOMERS_PER_PAGE = 20;

  const qLower = globalSearch.trim().toLowerCase();

  const resolveInvHealth = (it: any): string =>
    String(it?.healthStatus || (Array.isArray(it?.healthFlags) && it.healthFlags[0]) || 'HEALTHY');

  const filteredInventory = inventoryItems.filter((it) => {
    const health = resolveInvHealth(it);
    if (inventoryFilter !== 'ALL' && health !== inventoryFilter && !(Array.isArray(it?.healthFlags) && it.healthFlags.includes(inventoryFilter))) return false;
    if (!qLower) return true;
    return (
      String(it.sku || '').toLowerCase().includes(qLower) ||
      String(it.title || '').toLowerCase().includes(qLower) ||
      String(it.category || '').toLowerCase().includes(qLower)
    );
  });

  const filteredOrders = orders.filter((ord) => {
    if (!qLower) return true;
    return (
      String(ord.orderId || '').toLowerCase().includes(qLower) ||
      String(ord.customerName || '').toLowerCase().includes(qLower) ||
      String(ord.customerPhone || '').toLowerCase().includes(qLower) ||
      String(ord.erpReference || '').toLowerCase().includes(qLower)
    );
  });

  const filteredInbound = inboundShipments.filter((s) => {
    if (!qLower) return true;
    return (
      String(s.shipmentId || '').toLowerCase().includes(qLower) ||
      String(s.supplierName || '').toLowerCase().includes(qLower) ||
      String(s.poNumber || '').toLowerCase().includes(qLower) ||
      (s.items || []).some((i: any) => String(i.sku || '').toLowerCase().includes(qLower))
    );
  });

  const filteredFulfilment = fulfilmentShipments.filter((sh) => {
    if (!qLower) return true;
    return (
      String(sh.shipmentId || '').toLowerCase().includes(qLower) ||
      String(sh.orderId || '').toLowerCase().includes(qLower) ||
      String(sh.carrier || '').toLowerCase().includes(qLower) ||
      String(sh.trackingNumber || '').toLowerCase().includes(qLower)
    );
  });

  const filteredReturns = returnsList.filter((r) => {
    if (!qLower) return true;
    return (
      String(r.returnId || '').toLowerCase().includes(qLower) ||
      String(r.orderId || '').toLowerCase().includes(qLower) ||
      String(r.reason || '').toLowerCase().includes(qLower)
    );
  });

  const filteredCustomers = customers.filter((c) => {
    if (!qLower) return true;
    return (
      String(c.customerId || '').toLowerCase().includes(qLower) ||
      String(c.customerName || '').toLowerCase().includes(qLower) ||
      String(c.primaryPhone || '').toLowerCase().includes(qLower) ||
      String(c.email || '').toLowerCase().includes(qLower)
    );
  });

  const filteredSettlements = settlements.filter((s) => {
    if (!qLower) return true;
    return (
      String(s.settlementId || '').toLowerCase().includes(qLower) ||
      String(s.gateway || '').toLowerCase().includes(qLower) ||
      String(s.referenceNotes || '').toLowerCase().includes(qLower)
    );
  });

  const sidebarBadges: Partial<Record<CommerceTab, number>> = {
    ORDERS: orders.filter((o) => o.status === 'NEW' || o.status === 'CONFIRMED').length,
    INVENTORY: inventoryItems.filter((i) => {
      const h = resolveInvHealth(i);
      return h === 'LOW_STOCK' || h === 'OUT_OF_STOCK' || (Array.isArray(i.healthFlags) && (i.healthFlags.includes('LOW_STOCK') || i.healthFlags.includes('OUT_OF_STOCK')));
    }).length,
    FULFILMENT: fulfilmentShipments.filter((s) => s.fulfillmentStatus !== 'DELIVERED').length,
    RETURNS: returnsList.filter((r) => r.status !== 'REFUNDED' && r.status !== 'REJECTED').length,
  };

  const kpis = opsOverview?.kpis || {};
  const actionCentre = opsOverview?.actionCentre || {};

  const actionCount =
    Number(actionCentre.pendingConfirmation || 0) +
    Number(actionCentre.awaitingErpTransfer || 0) +
    Number(actionCentre.lowStockAlerts || 0) +
    Number(actionCentre.returnsPending || 0);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row management-shell erp-light bg-[#FFFDF7] text-[#080808]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Fixed/Sticky Resizable E-Commerce Sidebar — Matches ERP Obsidian Black × Gold Sidebar */}
      <aside
        style={{ ['--commerce-sidebar-w' as any]: `${sidebarCollapsed ? 64 : commerceSidebarWidth}px` }}
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen flex flex-col justify-between shrink-0 ${
          isCommerceSidebarResizing ? '' : 'transition-all duration-200'
        } border-r bg-[#080808] text-white border-[#D6B66B]/25 ${
          mobileMenuOpen ? 'translate-x-0 w-72 shadow-2xl' : '-translate-x-full lg:translate-x-0'
        } lg:w-[var(--commerce-sidebar-w)]`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <WorkspaceSwitcher
            activeWorkspace="COMMERCE"
            collapsed={sidebarCollapsed && !mobileMenuOpen}
            onSwitchToErp={onSwitchToErp}
            onSwitchToCommerce={() => {}}
          />
          <div className="h-12 px-3 border-b border-[#D6B66B]/25 bg-[#080808] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-7 h-7 rounded-[6px] bg-[#D6B66B] text-[#080808] flex items-center justify-center font-bold text-[11px] flex-shrink-0 shadow-2xs">
                GCG
              </div>
              {(!sidebarCollapsed || mobileMenuOpen) && (
                <div className="flex flex-col min-w-0">
                  <span className="text-[12px] font-bold text-white tracking-tight leading-tight truncate">
                    GIRIRAJ COMMERCE
                  </span>
                  <span className="text-[10px] text-[#D6B66B] font-medium uppercase truncate">
                    {staffName || 'Admin'}
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:flex w-7 h-7 rounded-[6px] bg-[#111111] hover:bg-[#1E190C] text-[#D6B66B] border border-[#D6B66B]/35 items-center justify-center transition-all cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden w-7 h-7 rounded-[6px] bg-[#111111] border border-[#D6B66B]/35 text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="px-2 py-1.5 space-y-1 overflow-y-auto flex-1 bg-[#080808]">
            {navGroups.map((grp) => (
              <div key={grp.group}>
                {(!sidebarCollapsed || mobileMenuOpen) && (
                  <p className="px-2 pt-2 pb-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#D6B66B]/85">
                    {grp.group}
                  </p>
                )}
                <div className="space-y-0.5">
                  {grp.items.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={sidebarCollapsed ? item.label : undefined}
                        onClick={() => {
                          setSelectedOnlineOrder(null);
                          navigateTab(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full h-8 flex items-center gap-2 px-2 rounded-[6px] text-[12px] transition-all cursor-pointer ${
                          sidebarCollapsed && !mobileMenuOpen ? 'justify-center px-0' : ''
                        } ${
                          isActive
                            ? 'bg-[#1A160B] text-[#D6B66B] font-semibold border-l-2 border-[#D6B66B] shadow-2xs'
                            : 'text-white/90 hover:bg-[#14120A] hover:text-[#D6B66B] font-medium border-l-2 border-transparent'
                        }`}
                      >
                        <span className={isActive ? 'text-[#D6B66B]' : 'text-white/75'}>{item.icon}</span>
                        {(!sidebarCollapsed || mobileMenuOpen) && (
                          <span className="truncate flex-1 text-left">{item.label}</span>
                        )}
                        {(!sidebarCollapsed || mobileMenuOpen) && (sidebarBadges[item.id] ?? 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-[#D6B66B]/20 text-[#D6B66B] tabular-nums">
                            {sidebarBadges[item.id]}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="p-2.5 border-t border-[#D6B66B]/25 bg-[#080808] space-y-1.5">
          <button
            type="button"
            onClick={onSwitchToErp}
            title="Open Walk-in ERP Workspace"
            className="w-full h-8 flex items-center justify-center gap-1.5 px-2.5 rounded-[7px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-bold cursor-pointer transition-colors"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
            {(!sidebarCollapsed || mobileMenuOpen) && <span>Open ERP Workspace</span>}
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onOpenStorefront}
              title="View Live Website"
              className="h-8 flex items-center justify-center gap-1 px-2 rounded-[7px] bg-[#111111] border border-[#D6B66B]/30 hover:border-[#D6B66B] hover:bg-[#1A160B] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              <ExternalLink className="w-3 h-3 shrink-0 text-[#D6B66B]" />
              {(!sidebarCollapsed || mobileMenuOpen) && <span>Store</span>}
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className="h-8 flex items-center justify-center gap-1 px-2 rounded-[7px] bg-[#111111] border border-[#D6B66B]/30 hover:border-[#B42335] hover:bg-[#B42335]/15 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              <LogOut className="w-3 h-3 shrink-0 text-[#D6B66B]" />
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
            isCommerceSidebarResizing ? 'bg-[#D6B66B]' : 'hover:bg-[#D6B66B]/70'
          }`}
        />
      </aside>

      {/* Main Content Shell — Matches ERP 52px Pure White Header & Compact Ivory Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-[52px] px-3 sm:px-5 lg:px-6 border-b bg-white border-[#EFE8D8] flex items-center justify-between gap-3 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-8 h-8 rounded-[7px] bg-[#FFFDF7] border border-[#EFE8D8] text-[#080808] flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goBackTab}
              disabled={tabHistory.length === 0 && activeTab === 'OVERVIEW'}
              aria-label="Go Back"
              title="Go back to previous workspace page"
              className="h-8 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#080808] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="relative w-56 sm:w-80 hidden sm:block">
              <Search className="w-3.5 h-3.5 text-[#4A3E2D] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search orders, SKUs, customers..."
                className="w-full h-8 !pl-8 pr-7 text-xs rounded-[7px] border border-[#EFE8D8] bg-[#FFFDF7] text-[#080808] placeholder:text-[#4A3E2D]/80 focus:outline-none focus:border-[#D6B66B]"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#4A3E2D] hover:text-[#080808] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateTab('OVERVIEW')}
              aria-label="Action Centre Notifications"
              className="relative h-8 px-2.5 rounded-[7px] bg-[#FFFDF7] border border-[#EFE8D8] hover:bg-[#F5EBD0] hover:border-[#D6B66B] text-[#080808] inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors"
            >
              <Bell className="w-3.5 h-3.5 text-[#8F702E]" />
              <span className="tabular-nums">{actionCount}</span>
            </button>
            <div className="hidden md:flex items-center gap-2 pl-2 border-l border-[#EFE8D8] text-xs">
              <span className="font-bold text-[#080808]">{staffName || 'Admin'}</span>
              <span className="text-[11px] font-medium text-[#4A3E2D]">({staffRole || 'COMMERCE_SUPER_ADMIN'})</span>
            </div>
          </div>
        </header>

        <main className="flex-1 px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 overflow-y-auto space-y-4">
        <Suspense fallback={<div className="p-8 text-center text-xs font-bold text-[#5A4B32]">Loading workspace panel...</div>}>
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
                <h2 className="text-2xl font-black text-[#080808]">Business Overview</h2>
                <p className="text-xs text-[#4A3E2D]">
                  Live E-Commerce Storefront Operations. Workshop ERP stays separate until you click Send to ERP.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-white border border-[#EFE8D8] rounded-lg px-2.5 py-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#8F702E]" />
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
                      className="px-2 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded-lg"
                    />
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="px-2 py-1.5 text-xs bg-white border border-[#EFE8D8] rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={loadCommerceData}
                      className="px-2.5 py-1.5 rounded-lg bg-[#D6B66B] text-[#080808] text-xs font-bold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={loadCommerceData}
                  className="px-3.5 py-2 rounded-lg border border-[#EFE8D8] bg-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#B89545]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* Quick Actions Strip */}
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#5A4B32]">Quick Actions</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigateTab('CATALOGUE')}
                  className="h-8 px-3 rounded-[7px] bg-[#080808] text-[#D6B66B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Manage Products</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTab('ORDERS')}
                  className="h-8 px-3 rounded-[7px] border border-[#D6B66B] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#080808] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#8F702E]" />
                  <span>Online Orders ({orders.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddSkuForm(true);
                    navigateTab('INVENTORY');
                  }}
                  className="h-8 px-3 rounded-[7px] border border-[#EFE8D8] bg-[#FFFDF7] hover:border-[#D6B66B] text-[#080808] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Boxes className="w-3.5 h-3.5 text-[#8F702E]" />
                  <span>Add Stock SKU</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenStorefront}
                  className="h-8 px-3 rounded-[7px] border border-[#EFE8D8] bg-[#FFFDF7] hover:border-[#D6B66B] text-[#080808] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#8F702E]" />
                  <span>Open Live Store</span>
                </button>
              </div>
            </div>

            {/* 8-Card KPI Grid (4-column desktop with Vibrant Accents) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#4A3E2D]">Gross Sales</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#105C3B] tabular-nums">{INR(kpis.grossSales)}</p>
                  <p className="text-xs text-[#7F899F] mt-1">Net: {INR(kpis.netSales)}</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#4ADE80]/12 text-[#105C3B] flex items-center justify-center shrink-0">
                  <IndianRupee className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#4A3E2D]">Orders Placed</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#2458A6] tabular-nums">{kpis.ordersReceived ?? 0}</p>
                  <p className="text-xs text-[#7F899F] mt-1">{kpis.unitsSold ?? 0} units sold</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#60A5FA]/15 text-[#2458A6] flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#4A3E2D]">Payments Collected</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#105C3B] tabular-nums">{INR(kpis.paymentsCollected)}</p>
                  <p className="text-xs text-[#7F899F] mt-1">Pending: {INR(kpis.pendingPayments)}</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#4ADE80]/12 text-[#105C3B] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#4A3E2D]">Average Order Value</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#D6B66B] tabular-nums">{INR(kpis.averageOrderValue)}</p>
                  <p className="text-xs text-[#7F899F] mt-1">{kpis.totalCustomers ?? 0} online customers</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#D6B66B]/15 text-[#D6B66B] flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#4A3E2D]">Inventory Value</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#22D3EE] tabular-nums">{INR(kpis.availableStockValue)}</p>
                  <p className="text-xs text-[#D58A24] mt-1">
                    {kpis.lowStockProducts ?? 0} low · {kpis.outOfStockProducts ?? 0} out of stock
                  </p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#22D3EE]/12 text-[#22D3EE] flex items-center justify-center shrink-0">
                  <Boxes className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#4A3E2D]">Fulfilment Queue</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#2458A6] tabular-nums">{kpis.fulfilmentPendingCount ?? 0}</p>
                  <p className="text-xs text-[#7F899F] mt-1">{kpis.inboundReceivingCount ?? 0} inbound open</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#60A5FA]/15 text-[#2458A6] flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#4A3E2D]">Open Returns</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#B42335] tabular-nums">{kpis.returnsPendingCount ?? 0}</p>
                  <p className="text-xs text-[#7F899F] mt-1">Refunds: {INR(kpis.refunds)}</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#FB7185]/12 text-[#B42335] flex items-center justify-center shrink-0">
                  <RotateCcw className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#4A3E2D]">Pending Settlements</p>
                  <p className="text-[27px] font-semibold mt-1 text-[#FB923C] tabular-nums">{kpis.pendingSettlementsCount ?? 0}</p>
                  <p className="text-xs text-[#7F899F] mt-1">Settled: {INR(opsOverview?.settlementsOverview?.settledTotal)}</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#FB923C]/12 text-[#FB923C] flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Action Centre */}
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#D58A24]" />
                <h3 className="text-[17px] font-medium text-[#080808]">Action Centre</h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Confirm Orders', count: actionCentre.pendingConfirmation || 0, tab: 'ORDERS' as CommerceTab, color: 'text-[#2458A6]' },
                  { label: 'Ready for ERP', count: actionCentre.awaitingErpTransfer || 0, tab: 'ORDERS' as CommerceTab, color: 'text-[#D6B477]' },
                  { label: 'Shipments Pending', count: actionCentre.shipmentsPending || 0, tab: 'FULFILMENT' as CommerceTab, color: 'text-[#22D3EE]' },
                  { label: 'Stock Alerts', count: actionCentre.lowStockAlerts || 0, tab: 'INVENTORY' as CommerceTab, color: 'text-[#FB923C]' },
                  { label: 'Returns to Inspect', count: actionCentre.returnsPending || 0, tab: 'RETURNS' as CommerceTab, color: 'text-[#B42335]' },
                  { label: 'Listing Issues', count: actionCentre.listingIssues || 0, tab: 'CATALOGUE' as CommerceTab, color: 'text-[#D6B66B]' },
                ].map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    onClick={() => navigateTab(act.tab)}
                    className="text-left p-3.5 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] hover:border-[#D6B66B] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-medium text-[#4A3E2D]">{act.label}</p>
                    <p className={`text-2xl font-semibold mt-1 tabular-nums ${act.count > 0 ? act.color : 'text-[#105C3B]'}`}>
                      {act.count}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Top Products, Recent Orders & Reviews */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5">
                <h3 className="text-[15px] font-medium mb-3 text-[#080808]">Top Selling Products</h3>
                {(opsOverview?.topSellingProducts || []).length === 0 ? (
                  <p className="text-xs text-[#4A3E2D]">No sales recorded in selected period.</p>
                ) : (
                  <div className="space-y-2.5">
                    {(opsOverview?.topSellingProducts || []).map((p: any, idx: number) => (
                      <div key={p.sku || `${p.name}-${idx}`} className="flex items-center justify-between text-xs py-2 border-b border-[#EFE8D8] last:border-b-0">
                        <div>
                          <p className="font-medium text-[#080808]">{idx + 1}. {p.name}</p>
                          <p className="text-[11px] text-[#7F899F]">SKU: {p.sku} · {p.units} units ({p.contributionPct ?? 0}%)</p>
                        </div>
                        <span className="font-semibold text-[#105C3B] tabular-nums">{INR(p.revenue)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[15px] font-medium text-[#080808]">Recent Online Orders</h3>
                  <button type="button" onClick={() => navigateTab('ORDERS')} className="text-xs text-[#D6B66B] hover:underline cursor-pointer">
                    View All
                  </button>
                </div>
                {(opsOverview?.recentOrders || []).length === 0 ? (
                  <p className="text-xs text-[#4A3E2D]">No orders in selected period.</p>
                ) : (
                  <div className="space-y-2.5">
                    {(opsOverview?.recentOrders || []).map((o: any) => (
                      <div key={o.orderId} className="flex items-center justify-between text-xs py-2 border-b border-[#EFE8D8] last:border-b-0 gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-[#080808] truncate">{o.orderId} · {o.customerName}</p>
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

              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-medium text-[#080808] flex items-center gap-1.5">
                    <Star className="w-4 h-4 text-[#D58A24]" />
                    <span>Reviews &amp; Ratings</span>
                  </h3>
                  <span className="text-xs font-semibold text-[#D58A24]">
                    {reviewsData?.averageRating ?? 0} ★ ({reviewsData?.totalPublished ?? 0} published)
                  </span>
                </div>
                <p className="text-xs text-[#7F899F]">
                  Pending moderation: <strong className="text-[#FB923C]">{reviewsData?.pendingModeration ?? 0}</strong>
                </p>
                {(reviewsData?.reviews || []).length === 0 ? (
                  <p className="text-xs text-[#4A3E2D]">No customer product reviews submitted yet.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {(reviewsData?.reviews || []).slice(0, 5).map((r: any) => (
                      <div key={r.reviewId} className="p-2.5 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8] text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#080808] truncate">{r.product?.name || r.productId}</span>
                          <span className="text-[#D58A24]">{r.rating} ★</span>
                        </div>
                        <p className="text-[11px] text-[#4A3E2D] line-clamp-2">{r.comment}</p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[10px] text-[#7F899F]">{r.moderationStatus}</span>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => apiCall(`/api/commerce/ops/reviews/${encodeURIComponent(r.reviewId)}`, 'PATCH', { moderationStatus: 'APPROVED' }, 'Review approved.')}
                              className="px-2 py-0.5 rounded bg-[#4ADE80]/15 text-[#105C3B] text-[10px] font-semibold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => apiCall(`/api/commerce/ops/reviews/${encodeURIComponent(r.reviewId)}`, 'PATCH', { moderationStatus: 'HIDDEN' }, 'Review hidden.')}
                              className="px-2 py-0.5 rounded bg-[#FB7185]/15 text-[#B42335] text-[10px] font-semibold cursor-pointer"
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
                <p className="text-xs text-[#4A3E2D]">Manage products, variants, and audit listing completeness.</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCatalogueSubTab('MANAGE')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    catalogueSubTab === 'MANAGE' ? 'bg-[#D6B66B] text-[#111111]' : 'bg-[#FFFDF7] border border-[#EFE8D8] text-[#080808]'
                  }`}
                >
                  Manage Products
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogueSubTab('BULK_PRICING')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    catalogueSubTab === 'BULK_PRICING' ? 'bg-[#D6B66B] text-[#111111]' : 'bg-[#FFFDF7] border border-[#EFE8D8] text-[#080808]'
                  }`}
                >
                  Bulk Pricing &amp; Stock
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogueSubTab('HEALTH')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                    catalogueSubTab === 'HEALTH' ? 'bg-[#D6B66B] text-[#111111]' : 'bg-[#FFFDF7] border border-[#EFE8D8] text-[#080808]'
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
                    catalogueSubTab === 'AUDIT' ? 'bg-[#D6B66B] text-[#111111]' : 'bg-[#FFFDF7] border border-[#EFE8D8] text-[#080808]'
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
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-4">
                <h3 className="text-sm font-black uppercase text-[#8F702E]">Product Image Quality Audit Report</h3>
                {!imageAudit ? (
                  <p className="text-xs text-[#4A3E2D]">Running image audit...</p>
                ) : (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                      <div className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]"><p className="text-[10px] uppercase text-[#4A3E2D] font-bold">Total Products</p><p className="text-lg font-black">{imageAudit.totalProducts}</p></div>
                      <div className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]"><p className="text-[10px] uppercase text-[#4A3E2D] font-bold">Missing Primary</p><p className="text-lg font-black text-amber-700">{imageAudit.summary?.missingPrimaryCount ?? 0}</p></div>
                      <div className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]"><p className="text-[10px] uppercase text-[#4A3E2D] font-bold">Duplicate Images</p><p className="text-lg font-black text-amber-700">{imageAudit.summary?.duplicateImageCount ?? 0}</p></div>
                      <div className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]"><p className="text-[10px] uppercase text-[#4A3E2D] font-bold">Low Resolution</p><p className="text-lg font-black text-red-700">{imageAudit.summary?.lowResolutionCount ?? 0}</p></div>
                      <div className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]"><p className="text-[10px] uppercase text-[#4A3E2D] font-bold">Wide / Collage</p><p className="text-lg font-black">{imageAudit.summary?.aspectIssueCount ?? 0}</p></div>
                    </div>
                    {imageAudit.duplicateImages?.length > 0 && (
                      <div>
                        <p className="font-bold mb-1">Duplicate Image Assignments</p>
                        {imageAudit.duplicateImages.map((d: any) => (
                          <p key={d.url} className="text-[11px] text-[#4A3E2D]">{d.url} → SKUs: {d.skus.join(', ')}</p>
                        ))}
                      </div>
                    )}
                    {imageAudit.missingImages?.length > 0 && (
                      <div>
                        <p className="font-bold mb-1">Products Missing Primary Image</p>
                        {imageAudit.missingImages.map((m: any) => (
                          <p key={m.sku} className="text-[11px] text-[#4A3E2D]">{m.sku} — {m.name}</p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8] text-[#4A3E2D] uppercase">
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
                        <td className="p-3 font-black">{l.healthScore ?? Math.max(0, 100 - (Array.isArray(l.issues) ? l.issues.length * 20 : 0))}%</td>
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
                      <tr><td colSpan={4} className="p-6 text-center text-[#4A3E2D]">No active listings found.</td></tr>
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
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Inventory &amp; Stock Management</h2>
                <p className="text-xs text-[#4A3E2D]">
                  Available Stock = On-Hand − Reserved − Damaged. Showing {filteredInventory.length} of {inventoryItems.length} SKUs.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={inventoryFilter}
                  onChange={(e) => setInventoryFilter(e.target.value)}
                  className="h-9 px-3 text-xs font-bold bg-white border border-[#EFE8D8] rounded-lg cursor-pointer"
                >
                  <option value="ALL">All Stock Statuses</option>
                  {['HEALTHY', 'LOW_STOCK', 'OUT_OF_STOCK', 'EXCESS', 'SLOW_MOVING', 'AGED', 'DAMAGED', 'RESERVED'].map((s) => (
                    <option key={s} value={s}>{friendlyLabel(s)}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowAddSkuForm((v) => !v)}
                  className="h-9 px-3.5 rounded-lg bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add / Update SKU</span>
                  {showAddSkuForm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {showAddSkuForm && (
            <form onSubmit={handleUpsertSku} className="bg-white border-2 border-[#D6B66B]/60 rounded-[8px] p-4 grid grid-cols-2 md:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">SKU *</label>
                <input
                  value={skuForm.sku}
                  onChange={(e) => setSkuForm({ ...skuForm, sku: e.target.value })}
                  placeholder="GCG-KRT-001"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                  required
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Product Title *</label>
                <input
                  value={skuForm.title}
                  onChange={(e) => setSkuForm({ ...skuForm, title: e.target.value })}
                  placeholder="Crimson Silk Kurthi"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">On Hand</label>
                <input
                  type="number"
                  value={skuForm.onHandQty}
                  onChange={(e) => setSkuForm({ ...skuForm, onHandQty: e.target.value })}
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Reorder Point</label>
                <input
                  type="number"
                  value={skuForm.reorderPoint}
                  onChange={(e) => setSkuForm({ ...skuForm, reorderPoint: e.target.value })}
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3.5 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save SKU</span>
              </button>
            </form>
            )}

            <div className="bg-white border border-[#EFE8D8] rounded-[8px] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#080808] text-[#D6B66B] uppercase text-[11px]">
                  <tr>
                    <th className="p-3">SKU &amp; Product</th>
                    <th className="p-3">On Hand / Available</th>
                    <th className="p-3">Reserved / Damaged</th>
                    <th className="p-3">Stock Health</th>
                    <th className="p-3">30d Sales / Restock</th>
                    <th className="p-3">Quick Adjust</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInventory.map((it) => (
                    <tr key={it.sku} className="border-b border-[#F3EEE6] last:border-b-0 hover:bg-[#FFFDF7]">
                      <td className="p-3">
                        <p className="font-bold text-[#080808]">{it.sku}</p>
                        <p className="text-[11px] text-[#4A3E2D]">{it.title}</p>
                      </td>
                      <td className="p-3 font-bold">
                        {it.onHandQty} / <span className="text-[#8F702E]">{it.availableQty}</span>
                      </td>
                      <td className="p-3 text-[#4A3E2D]">
                        {it.reservedQty} reserved · {it.damagedQty} damaged
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${HEALTH_BADGE_STYLE[resolveInvHealth(it)] || 'bg-[#FFFDF7] border-[#EFE8D8] text-[#080808]'}`}>
                          {friendlyLabel(resolveInvHealth(it))}
                        </span>
                      </td>
                      <td className="p-3">
                        {it.velocity?.insufficientHistory ? (
                          <span className="text-[11px] text-[#7F899F]">New / No 30d sales yet</span>
                        ) : (
                          <span className="text-[11px] font-semibold">
                            {it.velocity?.units30d ?? it.sales30d ?? 0} sold / 30d · Restock +{it.suggestedReplenishment ?? 0}
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(it.sku, 1, 0, 'Quick +1 restock')}
                            className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-[10px] cursor-pointer"
                          >
                            +1
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(it.sku, 5, 0, 'Quick +5 restock')}
                            className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-[10px] cursor-pointer"
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(it.sku, -1, 0, 'Quick -1 write-off')}
                            className="px-2 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[10px] cursor-pointer"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(it.sku, 0, 1, 'Marked 1 damaged')}
                            className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold text-[10px] cursor-pointer"
                          >
                            +1 Dmg
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredInventory.length === 0 && (
                    <tr><td colSpan={6} className="p-6 text-center text-[#4A3E2D]">No matching inventory SKUs found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* INBOUND SHIPMENTS */}
        {activeTab === 'INBOUND' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Inbound Purchase Orders &amp; Receiving</h2>
                <p className="text-xs text-[#4A3E2D]">
                  Inspect supplier deliveries before adding accepted units into sellable stock. ({filteredInbound.length} purchase orders)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddPoForm((v) => !v)}
                className="h-9 px-3.5 rounded-lg bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Purchase Order</span>
                {showAddPoForm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {showAddPoForm && (
            <form onSubmit={handleCreateInbound} className="bg-white border-2 border-[#D6B66B]/60 rounded-[8px] p-4 grid grid-cols-2 md:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Supplier *</label>
                <input
                  value={poForm.supplierName}
                  onChange={(e) => setPoForm({ ...poForm, supplierName: e.target.value })}
                  placeholder="Jaipur Looms"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">PO Number</label>
                <input
                  value={poForm.poNumber}
                  onChange={(e) => setPoForm({ ...poForm, poNumber: e.target.value })}
                  placeholder="PO-2026-01"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">SKU *</label>
                <input
                  value={poForm.sku}
                  onChange={(e) => setPoForm({ ...poForm, sku: e.target.value })}
                  placeholder="GCG-KRT-001"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Ordered Qty</label>
                <input
                  type="number"
                  value={poForm.orderedQty}
                  onChange={(e) => setPoForm({ ...poForm, orderedQty: e.target.value })}
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Unit Cost (₹)</label>
                <input
                  type="number"
                  value={poForm.purchasePrice}
                  onChange={(e) => setPoForm({ ...poForm, purchasePrice: e.target.value })}
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3.5 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-extrabold cursor-pointer"
              >
                Create PO
              </button>
            </form>
            )}

            <div className="space-y-3">
              {filteredInbound.map((s) => (
                <div key={s.shipmentId} className="bg-white border border-[#EFE8D8] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-black text-sm text-[#080808]">
                        {s.shipmentId} · {s.supplierName} {s.poNumber ? `(${s.poNumber})` : ''}
                      </p>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                        s.status === 'COMPLETED' || s.status === 'RECEIVED' || s.status === 'CLOSED'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : s.status === 'CANCELLED'
                            ? 'bg-rose-50 text-rose-800 border-rose-300'
                            : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}>
                        {friendlyLabel(s.status)}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A3E2D] mt-1">
                      Items:{' '}
                      {(s.items || []).map((i: any) => `${i.sku} (${i.acceptedQty}/${i.orderedQty} accepted, ${i.damagedQty} damaged)`).join(', ')}
                    </p>
                  </div>
                  {s.status !== 'COMPLETED' && s.status !== 'RECEIVED' && s.status !== 'CLOSED' && s.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      onClick={() => openReceiveModal(s)}
                      className="h-9 px-4 rounded-lg bg-[#080808] hover:bg-[#1E190C] text-[#D6B66B] text-xs font-extrabold cursor-pointer"
                    >
                      Receive &amp; Inspect
                    </button>
                  )}
                </div>
              ))}
              {filteredInbound.length === 0 && (
                <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-6 text-center text-xs text-[#4A3E2D]">
                  No matching inbound purchase orders found.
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
                  <button
                    type="button"
                    onClick={() => printOnlineOrderSlip(selectedOnlineOrder)}
                    className="h-9 px-3.5 rounded-lg border border-[#EFE8D8] bg-white hover:bg-[#FAF4EB] text-[#080808] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Slip</span>
                  </button>
                  {selectedOnlineOrder.status === 'CONFIRMED' && selectedOnlineOrder.transferStatus === 'NOT_SENT' && (
                    <button
                      type="button"
                      onClick={() => setConfirmTransferOrder(selectedOnlineOrder)}
                      className="h-9 px-4 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send to ERP</span>
                    </button>
                  )}
                </>
              }
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-2">
                <h3 className="text-sm font-bold text-[#8F702E]">Customer &amp; Delivery</h3>
                <p><strong>Name:</strong> {selectedOnlineOrder.customerName}</p>
                <p><strong>Phone:</strong> {selectedOnlineOrder.customerPhone}</p>
                <p><strong>Address:</strong> {selectedOnlineOrder.deliveryAddress || (selectedOnlineOrder.addresses?.[0] ? [selectedOnlineOrder.addresses[0].fullAddress, selectedOnlineOrder.addresses[0].city, selectedOnlineOrder.addresses[0].state, selectedOnlineOrder.addresses[0].pinCode].filter(Boolean).join(', ') : '—')}</p>
                <p><strong>Special Instructions:</strong> {selectedOnlineOrder.specialInstructions || '—'}</p>
              </div>
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-2">
                <h3 className="text-sm font-bold text-[#8F702E]">Pricing &amp; ERP Handoff</h3>
                <p><strong>Total:</strong> {INR(selectedOnlineOrder.totalAmount)}</p>
                <p><strong>Paid:</strong> {INR(selectedOnlineOrder.advanceAmount)}</p>
                <p><strong>Balance:</strong> {INR(selectedOnlineOrder.balanceAmount)}</p>
                <p><strong>ERP Reference:</strong> {selectedOnlineOrder.erpReference || 'Not Sent to ERP'}</p>
                {selectedOnlineOrder.productionStatus && (
                  <p><strong>Workshop Status:</strong> {selectedOnlineOrder.productionStatus}</p>
                )}
              </div>
            </div>
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-2 text-xs">
              <h3 className="text-sm font-bold text-[#8F702E]">Order Items ({(selectedOnlineOrder.items || []).length})</h3>
              {(selectedOnlineOrder.items || []).map((it: any, idx: number) => (
                <div key={idx} className="py-2 border-b border-[#F3EEE6] last:border-b-0 flex justify-between">
                  <span>{it.garmentName || it.name} × {it.quantity} {it.sku ? `(${it.sku})` : ''}</span>
                  <span className="font-bold">{INR(it.lineTotal ?? it.totalPrice ?? it.unitPrice)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'ORDERS' && !selectedOnlineOrder && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Online Orders</h2>
                <p className="text-xs text-[#4A3E2D]">
                  Showing {filteredOrders.length} of {orders.length} online orders. Update status, print slips, start shipping, or send to ERP workshop.
                </p>
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 px-3 text-xs font-bold bg-white border border-[#EFE8D8] rounded-lg cursor-pointer"
              >
                <option value="ALL">All Statuses ({orders.length})</option>
                {['NEW', 'CONFIRMED', 'PAYMENT_PENDING', 'PARTIALLY_PAID', 'PAID', 'PROCESSING', 'SENT_TO_ERP', 'READY_FOR_DISPATCH', 'DISPATCHED', 'DELIVERED', 'CANCELLED', 'REFUNDED'].map((s) => (
                  <option key={s} value={s}>{friendlyLabel(s)}</option>
                ))}
              </select>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-8 text-center text-sm text-[#4A3E2D]">
                No matching online orders found.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredOrders.map((ord) => (
                  <div key={ord.orderId} className="bg-white border border-[#EFE8D8] rounded-[8px] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-black text-base text-[#080808]">{ord.orderId}</span>
                        <span className="ml-2 text-xs font-bold text-[#4A3E2D]">
                          {ord.customerName} ({ord.customerPhone})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFFDF7] border border-[#EFE8D8]">
                          {friendlyLabel(ord.status)}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F5EBD0] text-[#5A4B32] border border-[#D6B66B]/60">
                          ERP: {friendlyLabel(ord.transferStatus)}
                        </span>
                        {ord.erpReference && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {ord.erpReference} · {friendlyLabel(ord.productionStatus || 'RECEIVED')}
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

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F3EEE6]">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedOnlineOrder(ord)}
                          className="h-8 px-3 rounded-lg border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#FAF4EB] text-[#080808] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => printOnlineOrderSlip(ord)}
                          className="h-8 px-3 rounded-lg border border-[#EFE8D8] bg-white hover:bg-[#FAF4EB] text-[#080808] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print Slip</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFulfilForm((prev) => ({ ...prev, orderId: ord.orderId }));
                            setShowAddFulfilForm(true);
                            navigateTab('FULFILMENT');
                          }}
                          className="h-8 px-3 rounded-lg border border-[#EFE8D8] bg-white hover:border-[#D6B66B] text-[#080808] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Truck className="w-3.5 h-3.5 text-[#8F702E]" />
                          <span>Ship</span>
                        </button>
                        {ord.status === 'NEW' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(ord.orderId, 'CONFIRMED')}
                            className="h-8 px-3.5 rounded-lg bg-[#080808] hover:bg-[#1E190C] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Confirm Order</span>
                          </button>
                        )}
                        {ord.status === 'CONFIRMED' && ord.transferStatus === 'NOT_SENT' && (
                          <button
                            type="button"
                            onClick={() => setConfirmTransferOrder(ord)}
                            className="h-8 px-3.5 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send to ERP</span>
                          </button>
                        )}
                      </div>

                      <select
                        value={ord.status}
                        onChange={(e) => void handleStatusChange(ord.orderId, e.target.value)}
                        aria-label={`Update status for ${ord.orderId}`}
                        className="h-8 px-2.5 rounded-lg border border-[#D6B66B]/70 bg-[#FFFDF7] text-xs font-bold text-[#080808] cursor-pointer"
                      >
                        {['NEW', 'CONFIRMED', 'PAYMENT_PENDING', 'PARTIALLY_PAID', 'PAID', 'PROCESSING', 'SENT_TO_ERP', 'READY_FOR_DISPATCH', 'DISPATCHED', 'DELIVERED', 'CANCELLED', 'REFUNDED'].map((st) => (
                          <option key={st} value={st}>Status: {friendlyLabel(st)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* FULFILMENT */}
        {activeTab === 'FULFILMENT' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Picking, Packing &amp; Shipments</h2>
                <p className="text-xs text-[#4A3E2D]">
                  Track shipments for Ready Stock (Direct Ship) and Made to Order (Workshop) orders. ({filteredFulfilment.length} shipments)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddFulfilForm((v) => !v)}
                className="h-9 px-3.5 rounded-lg bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Start New Shipment</span>
                {showAddFulfilForm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {showAddFulfilForm && (
            <form onSubmit={handleCreateFulfilment} className="bg-white border-2 border-[#D6B66B]/60 rounded-[8px] p-4 grid grid-cols-2 md:grid-cols-5 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Order ID *</label>
                <input
                  list="commerce-order-ids"
                  value={fulfilForm.orderId}
                  onChange={(e) => setFulfilForm({ ...fulfilForm, orderId: e.target.value })}
                  placeholder="Select or type Order ID"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                  required
                />
                <datalist id="commerce-order-ids">
                  {orders.map((o) => (
                    <option key={o.orderId} value={o.orderId}>{o.orderId} — {o.customerName}</option>
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Fulfilment Type</label>
                <select
                  value={fulfilForm.fulfillmentPath}
                  onChange={(e) => setFulfilForm({ ...fulfilForm, fulfillmentPath: e.target.value })}
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg bg-white"
                >
                  <option value="GCG_FULFILLED">Ready Stock (Direct Ship)</option>
                  <option value="ERP_PRODUCED">Made to Order (Workshop)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Courier / Carrier</label>
                <input
                  value={fulfilForm.carrier}
                  onChange={(e) => setFulfilForm({ ...fulfilForm, carrier: e.target.value })}
                  placeholder="Delhivery / BlueDart"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Tracking / AWB #</label>
                <input
                  value={fulfilForm.trackingNumber}
                  onChange={(e) => setFulfilForm({ ...fulfilForm, trackingNumber: e.target.value })}
                  placeholder="AWB12345"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3.5 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-extrabold cursor-pointer"
              >
                Start Picking
              </button>
            </form>
            )}

            <div className="space-y-2.5">
              {filteredFulfilment.map((sh) => (
                <div key={sh.shipmentId} className="bg-white border border-[#EFE8D8] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-black text-sm text-[#080808]">
                      {sh.shipmentId} · Order {sh.orderId}
                    </p>
                    <p className="text-xs text-[#4A3E2D] mt-0.5">
                      {FULFILMENT_PATH_LABEL[sh.fulfillmentPath] || friendlyLabel(sh.fulfillmentPath)} · Current:{' '}
                      <strong className="text-[#080808]">{friendlyLabel(sh.fulfillmentStatus)}</strong>
                      {sh.carrier ? ` · ${sh.carrier} (${sh.trackingNumber || 'No AWB'})` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['PICKING', 'PACKING', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED'].map((step) => {
                      const isCurrent = sh.fulfillmentStatus === step;
                      return (
                        <button
                          key={step}
                          type="button"
                          disabled={isCurrent}
                          onClick={() => handleAdvanceFulfilment(sh.shipmentId, step)}
                          className={`h-8 px-2.5 rounded-lg text-[11px] font-extrabold transition-colors ${
                            isCurrent
                              ? 'bg-[#080808] text-[#D6B66B] border border-[#080808] cursor-default'
                              : 'bg-[#FFFDF7] border border-[#EFE8D8] hover:border-[#D6B66B] text-[#080808] cursor-pointer'
                          }`}
                        >
                          {friendlyLabel(step)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {filteredFulfilment.length === 0 && (
                <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-6 text-center text-xs text-[#4A3E2D]">
                  No matching fulfilment shipments found.
                </div>
              )}
            </div>
          </div>
        )}

        {/* RETURNS & REFUNDS */}
        {activeTab === 'RETURNS' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Returns &amp; Refunds</h2>
                <p className="text-xs text-[#4A3E2D]">
                  Inspect returned items, approve restock, and issue customer refunds. ({filteredReturns.length} requests)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddReturnForm((v) => !v)}
                className="h-9 px-3.5 rounded-lg bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Return Request</span>
                {showAddReturnForm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {showAddReturnForm && (
            <form onSubmit={handleCreateReturn} className="bg-white border-2 border-[#D6B66B]/60 rounded-[8px] p-4 grid grid-cols-2 md:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Order ID *</label>
                <input
                  list="commerce-return-order-ids"
                  value={returnForm.orderId}
                  onChange={(e) => setReturnForm({ ...returnForm, orderId: e.target.value })}
                  placeholder="Select or type Order ID"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                  required
                />
                <datalist id="commerce-return-order-ids">
                  {orders.map((o) => (
                    <option key={o.orderId} value={o.orderId}>{o.orderId} — {o.customerName}</option>
                  ))}
                </datalist>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Return Reason *</label>
                <input
                  value={returnForm.reason}
                  onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
                  placeholder="Size exchange / colour mismatch"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">SKU *</label>
                <input
                  required
                  value={returnForm.sku}
                  onChange={(e) => setReturnForm({ ...returnForm, sku: e.target.value })}
                  placeholder="GCG-KRT-001"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Refund (₹)</label>
                <input
                  type="number"
                  value={returnForm.refundAmount}
                  onChange={(e) => setReturnForm({ ...returnForm, refundAmount: e.target.value })}
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3.5 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-extrabold cursor-pointer"
              >
                Create Return
              </button>
            </form>
            )}

            <div className="space-y-2.5">
              {filteredReturns.map((r) => (
                <div key={r.returnId} className="bg-white border border-[#EFE8D8] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-black text-sm text-[#080808]">
                        {r.returnId} · Order {r.orderId}
                      </p>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                        r.status === 'REFUNDED'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : r.status === 'ACCEPTED'
                            ? 'bg-blue-50 text-blue-800 border-blue-300'
                            : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}>
                        {friendlyLabel(r.status)}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A3E2D] mt-1">
                      Refund: <strong>{INR(r.refundAmount)}</strong> · Reason: {r.reason}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {r.status !== 'ACCEPTED' && r.status !== 'REFUNDED' && (
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateReturn(
                            r.returnId,
                            { status: 'ACCEPTED', restockApproved: true, inspectionResult: 'SELLABLE' },
                            `Return ${r.returnId} accepted & restocked.`,
                          )
                        }
                        className="h-8 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer"
                      >
                        Accept &amp; Restock
                      </button>
                    )}
                    {r.status !== 'REFUNDED' && (
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateReturn(
                            r.returnId,
                            { status: 'REFUNDED', refundAmount: Number(r.refundAmount || 0) },
                            `Refund recorded for ${r.returnId}.`,
                          )
                        }
                        className="h-8 px-3 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-extrabold cursor-pointer"
                      >
                        Issue Refund
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {filteredReturns.length === 0 && (
                <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-6 text-center text-xs text-[#4A3E2D]">
                  No matching return requests found.
                </div>
              )}
            </div>
          </div>
        )}

        {/* CUSTOMERS */}
        {activeTab === 'CUSTOMERS' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Online Customers</h2>
                <p className="text-xs text-[#4A3E2D]">
                  Showing {filteredCustomers.length} of {customers.length} storefront customers.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportCsvFile(
                    `giriraj-online-customers-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Customer ID', 'Name', 'Phone', 'Email', 'Orders'],
                    filteredCustomers.map((c) => [c.customerId, c.customerName, c.primaryPhone, c.email || '', c._count?.orders ?? 0])
                  )
                }
                className="h-9 px-3.5 rounded-lg border border-[#D6B66B] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#080808] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#8F702E]" />
                <span>Export CSV</span>
              </button>
            </div>
            <div className="bg-white border border-[#EFE8D8] rounded-[8px] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#080808] text-[#D6B66B] uppercase text-[11px]">
                  <tr>
                    <th className="p-3">Customer ID</th>
                    <th className="p-3">Name</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Orders</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers
                    .slice((customerPage - 1) * CUSTOMERS_PER_PAGE, customerPage * CUSTOMERS_PER_PAGE)
                    .map((c) => (
                    <tr key={c.customerId} className="border-b border-[#F3EEE6] last:border-b-0 hover:bg-[#FFFDF7]">
                      <td className="p-3 font-bold text-[#080808]">{c.customerId}</td>
                      <td className="p-3 font-semibold text-[#080808]">{c.customerName}</td>
                      <td className="p-3">{c.primaryPhone}</td>
                      <td className="p-3">{c.email || '—'}</td>
                      <td className="p-3 font-bold">{c._count?.orders ?? 0}</td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedCustomerDetail(c)}
                            className="h-7 px-2.5 rounded-md border border-[#EFE8D8] bg-white hover:border-[#D6B66B] text-[11px] font-bold text-[#080808] cursor-pointer"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setGlobalSearch(c.primaryPhone || c.customerName || '');
                              navigateTab('ORDERS');
                            }}
                            className="h-7 px-2.5 rounded-md border border-[#EFE8D8] bg-[#FFFDF7] hover:border-[#D6B66B] text-[11px] font-bold text-[#080808] cursor-pointer"
                          >
                            View Orders
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredCustomers.length === 0 && (
                    <tr><td colSpan={6} className="p-6 text-center text-[#4A3E2D]">No matching online customers found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {filteredCustomers.length > CUSTOMERS_PER_PAGE && (
              <div className="flex items-center justify-between text-xs pt-2">
                <span className="text-[#4A3E2D]">
                  Page {customerPage} of {Math.ceil(filteredCustomers.length / CUSTOMERS_PER_PAGE)} ({filteredCustomers.length} customers)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={customerPage <= 1}
                    onClick={() => setCustomerPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-[#EFE8D8] bg-white font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={customerPage >= Math.ceil(filteredCustomers.length / CUSTOMERS_PER_PAGE)}
                    onClick={() => setCustomerPage((p) => p + 1)}
                    className="px-3 py-1.5 rounded-lg border border-[#EFE8D8] bg-white font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
            {selectedCustomerDetail && (
              <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
                <div className="bg-white w-full max-w-md h-full p-6 overflow-y-auto shadow-2xl border-l border-[#EFE8D8] space-y-4">
                  <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
                    <div>
                      <h3 className="text-lg font-black text-[#080808]">{selectedCustomerDetail.customerName}</h3>
                      <p className="text-xs text-[#4A3E2D]">{selectedCustomerDetail.customerId}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerDetail(null)}
                      aria-label="Close customer details"
                      className="p-1.5 rounded-lg border border-[#EFE8D8] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-2 text-xs">
                    <p><strong>Phone:</strong> {selectedCustomerDetail.primaryPhone}</p>
                    <p><strong>Email:</strong> {selectedCustomerDetail.email || '—'}</p>
                    <p><strong>Status:</strong> {selectedCustomerDetail.isActive === false ? 'Inactive' : 'Active'}</p>
                    <p><strong>Orders Count:</strong> {selectedCustomerDetail._count?.orders ?? 0}</p>
                  </div>
                  <div className="space-y-2 text-xs border-t border-[#EFE8D8] pt-3">
                    <h4 className="font-bold uppercase tracking-wider text-[#8F702E]">
                      Saved Addresses ({Array.isArray(selectedCustomerDetail.addresses) ? selectedCustomerDetail.addresses.length : 0})
                    </h4>
                    {Array.isArray(selectedCustomerDetail.addresses) && selectedCustomerDetail.addresses.length > 0 ? (
                      selectedCustomerDetail.addresses.map((a: any, idx: number) => (
                        <div key={a.id || idx} className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]">
                          <p className="font-bold">{a.label || 'Home'} {a.isDefault ? '· Default' : ''}</p>
                          <p className="text-[#4A3E2D]">
                            {[a.addressLine1, a.city, a.state, a.pinCode].filter(Boolean).join(', ')}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-[#4A3E2D]">No saved delivery addresses.</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setGlobalSearch(selectedCustomerDetail.primaryPhone || selectedCustomerDetail.customerName || '');
                      setSelectedCustomerDetail(null);
                      navigateTab('ORDERS');
                    }}
                    className="w-full py-2.5 rounded-lg bg-[#080808] text-[#D6B66B] text-xs font-extrabold cursor-pointer"
                  >
                    Filter Orders for This Customer →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'COUPONS' && <CommerceCouponsPanel />}
        {activeTab === 'AUTOMATION' && <CommerceAutomationPanel />}
        {activeTab === 'SETTINGS' && <EcommerceAdminSettingsPanel />}

        {activeTab === 'WEBSITE' && <WebsiteManagementView />}
        {activeTab === 'STUDIO' && (
          <div className="space-y-8">
            <TailoringCatalogueAdmin />
            <StorefrontControlPanel />
          </div>
        )}

        {/* FINANCE & SETTLEMENTS */}
        {activeTab === 'FINANCE' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Finance &amp; Gateway Settlements</h2>
                <p className="text-xs text-[#4A3E2D]">Online revenue, payment gateway fees, refunds, expenses, and payout batches.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportCsvFile(
                      `giriraj-commerce-settlements-${new Date().toISOString().slice(0, 10)}.csv`,
                      ['Settlement ID', 'Gateway', 'Gross', 'Fees', 'Net Settled', 'Status', 'Reference'],
                      filteredSettlements.map((s) => [
                        s.settlementId,
                        s.gateway,
                        s.grossAmount,
                        s.feeAmount,
                        s.netSettled ?? s.netAmount,
                        s.status,
                        s.referenceNotes || '',
                      ])
                    )
                  }
                  className="h-9 px-3.5 rounded-lg border border-[#D6B66B] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#080808] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#8F702E]" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddSettlementForm((v) => !v)}
                  className="h-9 px-3.5 rounded-lg bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Settlement</span>
                  {showAddSettlementForm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-4">
                <p className="text-[11px] uppercase text-[#4A3E2D] font-bold">Collected</p>
                <p className="text-xl font-black mt-1 text-[#105C3B]">{INR(finance?.summary?.collected)}</p>
              </div>
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-4">
                <p className="text-[11px] uppercase text-[#4A3E2D] font-bold">Gateway Fees</p>
                <p className="text-xl font-black mt-1">{INR(finance?.summary?.gatewayFees)}</p>
              </div>
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-4">
                <p className="text-[11px] uppercase text-[#4A3E2D] font-bold">Refunds</p>
                <p className="text-xl font-black mt-1 text-rose-700">{INR(finance?.summary?.refunded)}</p>
              </div>
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-4">
                <p className="text-[11px] uppercase text-[#4A3E2D] font-bold">Expenses</p>
                <p className="text-xl font-black mt-1">{INR(finance?.summary?.expenseTotal)}</p>
              </div>
              <div className="bg-[#FFFDF7] border-2 border-[#D6B66B] rounded-[8px] p-4">
                <p className="text-[11px] uppercase text-[#8F702E] font-bold">Net Online Profit</p>
                <p className="text-xl font-black mt-1 text-[#080808]">{INR(finance?.summary?.netProfit)}</p>
              </div>
            </div>

            {showAddSettlementForm && (
            <form onSubmit={handleAddSettlement} className="bg-white border-2 border-[#D6B66B]/60 rounded-[8px] p-4 grid grid-cols-2 md:grid-cols-5 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Gateway</label>
                <select
                  value={settlementForm.gateway}
                  onChange={(e) => setSettlementForm({ ...settlementForm, gateway: e.target.value })}
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg bg-white"
                >
                  <option value="RAZORPAY">Razorpay</option>
                  <option value="CASHFREE">Cashfree</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Gross Amount (₹) *</label>
                <input
                  type="number"
                  value={settlementForm.grossAmount}
                  onChange={(e) => setSettlementForm({ ...settlementForm, grossAmount: e.target.value })}
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Fee Amount (₹)</label>
                <input
                  type="number"
                  value={settlementForm.feeAmount}
                  onChange={(e) => setSettlementForm({ ...settlementForm, feeAmount: e.target.value })}
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">UTR / Reference</label>
                <input
                  value={settlementForm.referenceNotes}
                  onChange={(e) => setSettlementForm({ ...settlementForm, referenceNotes: e.target.value })}
                  placeholder="UTR / Batch ref"
                  className="w-full h-9 px-2.5 text-xs border border-[#EFE8D8] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3.5 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-extrabold cursor-pointer"
              >
                Save Settlement
              </button>
            </form>
            )}

            <div className="bg-white border border-[#EFE8D8] rounded-[8px] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#080808] text-[#D6B66B] uppercase text-[11px]">
                  <tr>
                    <th className="p-3">Settlement ID</th>
                    <th className="p-3">Gateway</th>
                    <th className="p-3">Gross</th>
                    <th className="p-3">Fees</th>
                    <th className="p-3">Net Settled</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSettlements.map((s) => (
                    <tr key={s.settlementId} className="border-b border-[#F3EEE6] last:border-b-0 hover:bg-[#FFFDF7]">
                      <td className="p-3 font-bold text-[#080808]">{s.settlementId}</td>
                      <td className="p-3">{friendlyLabel(s.gateway)}</td>
                      <td className="p-3">{INR(s.grossAmount)}</td>
                      <td className="p-3">{INR(s.feeAmount)}</td>
                      <td className="p-3 font-black text-[#8F702E]">{INR(s.netSettled ?? s.netAmount)}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {friendlyLabel(s.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredSettlements.length === 0 && (
                    <tr><td colSpan={6} className="p-6 text-center text-[#4A3E2D]">No matching gateway settlements found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* REPORTS */}
        {activeTab === 'REPORTS' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Analytics &amp; Operational Reports</h2>
                <p className="text-xs text-[#4A3E2D]">Live sales, inventory, fulfilment, and financial summary.</p>
              </div>
              <button
                type="button"
                onClick={printCommerceReportsSummary}
                className="h-9 px-4 rounded-lg bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Report Summary</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-2 text-xs">
                <h3 className="text-sm font-black uppercase text-[#8F702E]">Sales Summary</h3>
                <p>Orders: <strong>{reportsData?.sales?.orderCount ?? 0}</strong></p>
                <p>Gross Order Value: <strong>{INR(reportsData?.sales?.grossOrderValue)}</strong></p>
                <p>Discounts: <strong>{INR(reportsData?.sales?.discounts)}</strong></p>
              </div>
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-2 text-xs">
                <h3 className="text-sm font-black uppercase text-[#8F702E]">Inventory Summary</h3>
                <p>Total SKUs: <strong>{reportsData?.inventory?.totalSkus ?? 0}</strong></p>
                <p>Available Units: <strong>{reportsData?.inventory?.totalAvailableUnits ?? 0}</strong></p>
                <p>Valuation: <strong>{INR(reportsData?.inventory?.valuation)}</strong></p>
              </div>
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-2 text-xs">
                <h3 className="text-sm font-black uppercase text-[#8F702E]">Operations Summary</h3>
                <p>Total Shipments: <strong>{reportsData?.operations?.totalShipments ?? 0}</strong></p>
                <p>Delivered Shipments: <strong>{reportsData?.operations?.deliveredShipments ?? 0}</strong></p>
                <p>Returns Logged: <strong>{reportsData?.operations?.totalReturns ?? 0}</strong></p>
                <p>Return Rate: <strong>{reportsData?.operations?.returnRatePct ?? 0}%</strong></p>
              </div>
              <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-5 space-y-2 text-xs">
                <h3 className="text-sm font-black uppercase text-[#8F702E]">Financial Summary</h3>
                <p>Collected: <strong>{INR(reportsData?.financial?.collected)}</strong></p>
                <p>Net Settled: <strong>{INR(reportsData?.financial?.settled)}</strong></p>
                <p>Refunds Issued: <strong>{INR(reportsData?.financial?.refunded)}</strong></p>
              </div>
            </div>
          </div>
        )}
        </Suspense>
        </main>
      </div>

      {/* Inbound Receive & Inspect Modal */}
      {receiveModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitReceive} className="bg-white rounded-[8px] max-w-xl w-full p-6 space-y-4 shadow-2xl border border-[#EFE8D8]">
            <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
              <h3 className="text-lg font-black">Receive &amp; Inspect {receiveModal.shipmentId}</h3>
              <button type="button" onClick={() => setReceiveModal(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {(receiveModal.items || []).map((item: any) => (
                <div key={item.sku} className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-2 text-xs">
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
                        className="w-full px-2 py-1 border border-[#EFE8D8] rounded bg-white"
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
                        className="w-full px-2 py-1 border border-[#EFE8D8] rounded bg-white"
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
                        className="w-full px-2 py-1 border border-[#EFE8D8] rounded bg-white"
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
                className="px-4 py-2 rounded-lg border border-[#EFE8D8] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-black cursor-pointer"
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
          <div className="bg-white rounded-[8px] max-w-lg w-full p-6 space-y-4 shadow-2xl border border-[#EFE8D8]">
            <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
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
              <p className="p-2.5 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8] text-[11px]">
                This creates an operational intake record in <strong>ERP → Incoming E-commerce Work</strong> without duplicating sales, payments, revenue, or creating an ERP customer master.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmTransferOrder(null)}
                className="px-4 py-2 rounded-lg border border-[#EFE8D8] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={transferring}
                onClick={handleConfirmSendToErp}
                className="px-5 py-2 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-black cursor-pointer disabled:opacity-60"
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
