import React, { useState, useEffect, useMemo } from 'react';
import { Globe, RefreshCw, Search, Truck, CheckCircle2, CreditCard, MapPin } from 'lucide-react';

const ONLINE_TABS = [
  'ALL',
  'PAYMENT_PENDING',
  'PAID',
  'PROCESSING',
  'IN_PRODUCTION',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED',
] as const;

export const OnlineOrdersManagementView: React.FC = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchOnlineOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/orders', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        setOrders(list.filter((o: any) => o.orderSource === 'ONLINE'));
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOnlineOrders();
  }, []);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchesTab =
        activeTab === 'ALL' ||
        (activeTab === 'PAYMENT_PENDING' && o.billing?.paymentStatus !== 'PAID') ||
        (activeTab === 'PAID' && o.billing?.paymentStatus === 'PAID') ||
        o.fulfillmentStatus === activeTab ||
        o.status === activeTab;

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        String(o.id || '').toLowerCase().includes(q) ||
        String(o.customer?.customerName || o.customerName || '').toLowerCase().includes(q) ||
        String(o.customer?.customerId || o.customerId || '').toLowerCase().includes(q);

      return matchesTab && matchesSearch;
    });
  }, [orders, activeTab, searchQuery]);

  const updateFulfillment = async (orderId: string, fulfillmentStatus: string) => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ fulfillmentStatus }),
      });
      if (res.ok) {
        await fetchOnlineOrders();
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="bg-[#FFFFFF] border border-[#E8DFEA] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-[#70416F] text-[#FFFFFF] flex items-center justify-center">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl text-[#302936] leading-tight">Online Orders</h1>
            <p className="text-sm text-[#77717D]">
              Customer-facing e-commerce orders, delivery addresses, payment verification, and dispatch.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#77717D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order #, customer..."
              className="pl-9 pr-3 py-2 w-60"
            />
          </div>
          <button
            type="button"
            onClick={fetchOnlineOrders}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#F5F1F7] border border-[#E8DFEA] text-sm font-medium text-[#302936] hover:border-[#70416F] rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2">
        {ONLINE_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
              activeTab === tab
                ? 'bg-[#70416F] text-[#FFFFFF] border-[#70416F]'
                : 'bg-[#FFFFFF] text-[#77717D] border-[#E8DFEA] hover:border-[#70416F]'
            }`}
          >
            {tab.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {/* Online Orders List */}
      <div className="bg-[#FFFFFF] border border-[#E8DFEA] rounded-xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#77717D]">
            No online orders found for the selected filter.
          </div>
        ) : (
          <div className="divide-y divide-[#E8DFEA]">
            {filteredOrders.map((ord) => (
              <div key={ord.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F5F1F7]/50">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 text-xs font-bold bg-[#70416F] text-[#FFFFFF] rounded">
                      #{ord.id}
                    </span>
                    <span className="text-sm font-bold text-[#302936]">
                      {ord.customer?.customerName || ord.customerName || 'Online Customer'}
                    </span>
                    <span className="text-xs text-[#77717D]">
                      ({ord.customer?.customerId || ord.customerId || 'N/A'})
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-medium bg-[#F5F1F7] border border-[#A78BAF] text-[#70416F] rounded">
                      {ord.billing?.paymentStatus || 'UNPAID'}
                    </span>
                  </div>
                  <div className="text-xs text-[#77717D] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#70416F]" />
                    <span>
                      {ord.customer?.address?.city
                        ? `${ord.customer.address.street || ''}, ${ord.customer.address.city}, ${ord.customer.address.state || ''} ${ord.customer.address.pinCode || ''}`
                        : 'Delivery address attached'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[#302936] mr-2">
                    ₹{Number(ord.billing?.grandTotal || 0).toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateFulfillment(ord.id, 'READY_FOR_DISPATCH')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#F5F1F7] border border-[#E8DFEA] hover:border-[#70416F] text-[#302936] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5 text-[#70416F]" /> Ready to Dispatch
                  </button>
                  <button
                    type="button"
                    onClick={() => updateFulfillment(ord.id, 'DISPATCHED')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#70416F] hover:bg-[#40233F] text-[#FFFFFF] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Truck className="w-3.5 h-3.5" /> Dispatch
                  </button>
                  <button
                    type="button"
                    onClick={() => updateFulfillment(ord.id, 'DELIVERED')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#40233F] hover:bg-[#70416F] text-[#FFFFFF] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Delivered
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
