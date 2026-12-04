import React, { useEffect, useState } from 'react';
import {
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
} from 'lucide-react';
import { getAuthHeaders } from '../../services/api';
import { EcommerceManagementView } from '../ecommerce/EcommerceManagementView';
import { WebsiteManagementView } from '../website/WebsiteManagementView';

type CommerceTab = 'OVERVIEW' | 'ORDERS' | 'CUSTOMERS' | 'PRODUCTS' | 'WEBSITE' | 'FINANCE';

interface CommerceWorkspaceViewProps {
  staffName?: string;
  staffRole?: string;
  onSwitchToErp: () => void;
  onOpenStorefront: () => void;
  onLogout: () => void;
}

export const CommerceWorkspaceView: React.FC<CommerceWorkspaceViewProps> = ({
  staffName,
  staffRole,
  onSwitchToErp,
  onOpenStorefront,
  onLogout,
}) => {
  const pathToTab = (p: string): CommerceTab => {
    const l = p.toLowerCase();
    if (l.includes('/commerce/orders')) return 'ORDERS';
    if (l.includes('/commerce/customers')) return 'CUSTOMERS';
    if (l.includes('/commerce/products')) return 'PRODUCTS';
    if (l.includes('/commerce/website')) return 'WEBSITE';
    if (l.includes('/commerce/finance')) return 'FINANCE';
    return 'OVERVIEW';
  };

  const [activeTab, setActiveTab] = useState<CommerceTab>(() => pathToTab(window.location.pathname));
  const [overview, setOverview] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [finance, setFinance] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmTransferOrder, setConfirmTransferOrder] = useState<any | null>(null);
  const [transferring, setTransferring] = useState(false);

  const navigateTab = (tab: CommerceTab) => {
    setActiveTab(tab);
    const paths: Record<CommerceTab, string> = {
      OVERVIEW: '/commerce/dashboard',
      ORDERS: '/commerce/orders',
      CUSTOMERS: '/commerce/customers',
      PRODUCTS: '/commerce/products',
      WEBSITE: '/commerce/website',
      FINANCE: '/commerce/finance',
    };
    if (window.location.pathname !== paths[tab]) {
      window.history.pushState({}, '', paths[tab]);
    }
  };

  const loadCommerceData = async () => {
    setLoading(true);
    try {
      const headers = getAuthHeaders();
      const [ovRes, ordRes, custRes, finRes] = await Promise.all([
        fetch('/api/commerce/admin/overview', { credentials: 'include', headers }),
        fetch(`/api/commerce/admin/orders?status=${encodeURIComponent(statusFilter)}`, { credentials: 'include', headers }),
        fetch('/api/commerce/admin/customers', { credentials: 'include', headers }),
        fetch('/api/commerce/admin/finance', { credentials: 'include', headers }),
      ]);
      if (ovRes.ok) setOverview(await ovRes.json());
      if (ordRes.ok) setOrders((await ordRes.json()).orders || []);
      if (custRes.ok) setCustomers((await custRes.json()).customers || []);
      if (finRes.ok) setFinance(await finRes.json());
    } catch (err: any) {
      setToast({ type: 'err', text: err?.message || 'Failed to load E-commerce data' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommerceData();
  }, [statusFilter]);

  const handleStatusChange = async (orderId: string, status: string) => {
    setToast(null);
    const res = await fetch(`/api/commerce/admin/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setToast({ type: 'err', text: data.error || 'Failed to update status' });
      return;
    }
    setToast({ type: 'ok', text: `Order ${orderId} updated to ${status}.` });
    await loadCommerceData();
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

  const navItems: { id: CommerceTab; label: string; icon: React.ReactNode }[] = [
    { id: 'OVERVIEW', label: 'Commerce Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'ORDERS', label: 'Online Orders & Send to ERP', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'CUSTOMERS', label: 'Online Customers', icon: <Users className="w-4 h-4" /> },
    { id: 'PRODUCTS', label: 'Catalogue & Variants', icon: <Package className="w-4 h-4" /> },
    { id: 'WEBSITE', label: 'Website & Media Studio', icon: <Globe className="w-4 h-4" /> },
    { id: 'FINANCE', label: 'Online Finance', icon: <IndianRupee className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F6] text-[#181615] flex flex-col lg:flex-row">
      {/* Independent Commerce Sidebar */}
      <aside className="w-full lg:w-64 bg-[#181615] text-white flex flex-col justify-between shrink-0">
        <div>
          <div className="p-5 border-b border-white/10">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#E6C79C] font-bold">
              Giriraj Online Store
            </p>
            <h1 className="text-lg font-black tracking-tight mt-0.5">E-Commerce Workspace</h1>
            <p className="text-[11px] text-white/60 mt-1">
              {staffName || 'Admin'} · {staffRole || 'ADMIN'}
            </p>
          </div>
          <nav className="p-3 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-[#B84323] text-white'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="p-3 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={onSwitchToErp}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Open ERP Workspace</span>
          </button>
          <button
            type="button"
            onClick={onOpenStorefront}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/20 hover:bg-white/10 text-xs font-semibold cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Live Website</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-red-300 hover:bg-red-500/20 text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-7 overflow-y-auto space-y-6">
        {toast && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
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

        {activeTab === 'OVERVIEW' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-black text-[#181615]">E-Commerce Overview</h2>
                <p className="text-xs text-[#6E6A66]">
                  Isolated online dataset (`commerce_*`). Orders never enter ERP unless manually sent.
                </p>
              </div>
              <button
                type="button"
                onClick={loadCommerceData}
                className="px-3.5 py-2 rounded-lg border border-[#EAE6E1] bg-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#EAE6E1] rounded-xl p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#6E6A66] font-bold">Online Customers</p>
                <p className="text-2xl font-black mt-1">{overview?.totalCustomers ?? 0}</p>
              </div>
              <div className="bg-white border border-[#EAE6E1] rounded-xl p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#6E6A66] font-bold">Online Orders</p>
                <p className="text-2xl font-black mt-1">{overview?.totalOrders ?? 0}</p>
                <p className="text-[11px] text-[#B84323] font-semibold mt-0.5">
                  {overview?.confirmedOrders ?? 0} Confirmed · {overview?.sentToErpOrders ?? 0} Sent to ERP
                </p>
              </div>
              <div className="bg-white border border-[#EAE6E1] rounded-xl p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#6E6A66] font-bold">Online Gross Revenue</p>
                <p className="text-2xl font-black mt-1">₹{Number(overview?.grossRevenue || 0).toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-white border border-[#EAE6E1] rounded-xl p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#6E6A66] font-bold">Published Catalogue</p>
                <p className="text-2xl font-black mt-1">{overview?.publishedProducts ?? 0}</p>
                <p className="text-[11px] text-[#6E6A66] mt-0.5">of {overview?.totalProducts ?? 0} active items</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ORDERS' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black text-[#181615]">Online Orders &amp; Manual ERP Handoff</h2>
                <p className="text-xs text-[#6E6A66]">
                  Confirm verified online orders, then click <strong>SEND TO ERP</strong> when ready for workshop production.
                </p>
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs font-semibold bg-white border border-[#EAE6E1] rounded-lg"
              >
                <option value="ALL">All Statuses</option>
                {['NEW', 'CONFIRMED', 'PAYMENT_PENDING', 'PARTIALLY_PAID', 'PAID', 'PROCESSING', 'SENT_TO_ERP', 'READY_FOR_DISPATCH', 'DISPATCHED', 'DELIVERED', 'CANCELLED', 'REFUNDED'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {orders.length === 0 ? (
              <div className="bg-white border border-[#EAE6E1] rounded-xl p-8 text-center text-sm text-[#6E6A66]">
                No online orders in `commerce_orders` yet.
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((ord) => (
                  <div key={ord.orderId} className="bg-white border border-[#EAE6E1] rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-black text-base text-[#181615]">{ord.orderId}</span>
                        <span className="ml-2 text-xs font-bold text-[#6E6A66]">
                          {ord.customerName} ({ord.customerPhone})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FAF8F6] border border-[#EAE6E1]">
                          Order: {ord.status}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                          Transfer: {ord.transferStatus}
                        </span>
                        {ord.erpReference && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {ord.erpReference} · {ord.productionStatus || 'RECEIVED'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-[#4A4642] flex flex-wrap gap-4">
                      <span>Total: <strong>₹{Number(ord.totalAmount).toLocaleString('en-IN')}</strong></span>
                      <span>Paid: <strong>₹{Number(ord.advanceAmount).toLocaleString('en-IN')}</strong></span>
                      <span>Balance: <strong>₹{Number(ord.balanceAmount).toLocaleString('en-IN')}</strong></span>
                      <span>Items: <strong>{(ord.items || []).length}</strong></span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EAE6E1]">
                      {ord.status === 'NEW' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(ord.orderId, 'CONFIRMED')}
                          className="px-3.5 py-1.5 rounded-lg bg-[#181615] hover:bg-[#B84323] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirm Order</span>
                        </button>
                      )}
                      {ord.status === 'CONFIRMED' && ord.transferStatus === 'NOT_SENT' && (
                        <button
                          type="button"
                          onClick={() => setConfirmTransferOrder(ord)}
                          className="px-4 py-1.5 rounded-lg bg-[#B84323] hover:bg-[#973419] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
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

        {activeTab === 'CUSTOMERS' && (
          <div className="space-y-4">
            <h2 className="text-2xl font-black text-[#181615]">Online Customers (`commerce_customers`)</h2>
            <div className="bg-white border border-[#EAE6E1] rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F6] border-b border-[#EAE6E1] text-[#6E6A66] uppercase">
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
                    <tr key={c.customerId} className="border-b border-[#EAE6E1] last:border-b-0">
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

        {activeTab === 'PRODUCTS' && <EcommerceManagementView />}
        {activeTab === 'WEBSITE' && <WebsiteManagementView />}

        {activeTab === 'FINANCE' && (
          <div className="space-y-4">
            <h2 className="text-2xl font-black text-[#181615]">E-Commerce Finance (Online Only)</h2>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-[#EAE6E1] rounded-xl p-4">
                <p className="text-[11px] uppercase text-[#6E6A66] font-bold">Collected</p>
                <p className="text-xl font-black mt-1">₹{Number(finance?.summary?.collected || 0).toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-white border border-[#EAE6E1] rounded-xl p-4">
                <p className="text-[11px] uppercase text-[#6E6A66] font-bold">Gateway Fees</p>
                <p className="text-xl font-black mt-1">₹{Number(finance?.summary?.gatewayFees || 0).toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-white border border-[#EAE6E1] rounded-xl p-4">
                <p className="text-[11px] uppercase text-[#6E6A66] font-bold">Refunds</p>
                <p className="text-xl font-black mt-1">₹{Number(finance?.summary?.refunded || 0).toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-white border border-[#EAE6E1] rounded-xl p-4">
                <p className="text-[11px] uppercase text-[#6E6A66] font-bold">Expenses</p>
                <p className="text-xl font-black mt-1">₹{Number(finance?.summary?.expenseTotal || 0).toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-white border border-[#EAE6E1] rounded-xl p-4">
                <p className="text-[11px] uppercase text-[#B84323] font-bold">Net Online Profit</p>
                <p className="text-xl font-black mt-1">₹{Number(finance?.summary?.netProfit || 0).toLocaleString('en-IN')}</p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* SEND TO ERP Confirmation Modal */}
      {confirmTransferOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-[#EAE6E1]">
            <div className="flex items-center justify-between border-b border-[#EAE6E1] pb-3">
              <h3 className="text-lg font-black text-[#181615]">Send Order to ERP?</h3>
              <button type="button" onClick={() => setConfirmTransferOrder(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs space-y-2 text-[#4A4642]">
              <p><strong>Commerce Order ID:</strong> {confirmTransferOrder.orderId}</p>
              <p><strong>Customer:</strong> {confirmTransferOrder.customerName} ({confirmTransferOrder.customerPhone})</p>
              <p><strong>Items:</strong> {(confirmTransferOrder.items || []).map((i: any) => `${i.garmentName} × ${i.quantity}`).join(', ')}</p>
              <p><strong>Payment Summary:</strong> Total ₹{Number(confirmTransferOrder.totalAmount).toLocaleString('en-IN')} · Paid ₹{Number(confirmTransferOrder.advanceAmount).toLocaleString('en-IN')}</p>
              {confirmTransferOrder.specialInstructions && (
                <p><strong>Special Instructions:</strong> {confirmTransferOrder.specialInstructions}</p>
              )}
              <p className="p-2.5 rounded-lg bg-[#FAF8F6] border border-[#EAE6E1] text-[11px]">
                This creates an operational intake record in <strong>ERP → Incoming E-commerce Work</strong> without duplicating sales, payments, revenue, or creating an ERP customer master.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmTransferOrder(null)}
                className="px-4 py-2 rounded-lg border border-[#EAE6E1] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={transferring}
                onClick={handleConfirmSendToErp}
                className="px-5 py-2 rounded-lg bg-[#B84323] hover:bg-[#973419] text-white text-xs font-black cursor-pointer disabled:opacity-60"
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
