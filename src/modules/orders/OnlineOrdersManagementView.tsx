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
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
      <div className="bg-white border border-[#D7D1C9] rounded-[10px] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#2B211E] text-white flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#2B211E] leading-tight">Online Orders</h1>
            <p className="text-sm text-[#706862]">
              Customer-facing e-commerce orders, delivery addresses, payment verification, and dispatch.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#706862] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order #, customer..."
              className="h-10 !pl-9 pr-3 w-64 rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB] text-sm"
            />
          </div>
          <button
            type="button"
            onClick={fetchOnlineOrders}
            className="h-10 inline-flex items-center gap-2 px-4 bg-white border border-[#D7D1C9] text-sm font-semibold text-[#2B211E] hover:bg-[#F0EFEB] rounded-[8px] cursor-pointer"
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
            className={`h-9 px-3.5 text-xs font-semibold rounded-[8px] border cursor-pointer transition-colors ${
              activeTab === tab
                ? 'bg-[#B84F35] text-white border-[#B84F35]'
                : 'bg-white text-[#706862] border-[#D7D1C9] hover:border-[#2B211E] hover:text-[#2B211E]'
            }`}
          >
            {tab.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {/* Online Orders List */}
      <div className="bg-[#FFFFFF] border border-[#D7D1C9] rounded-[10px] overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#706862]">
            No online orders found for the selected filter.
          </div>
        ) : (
          <div className="divide-y divide-[#D7D1C9]">
            {filteredOrders.map((ord) => (
              <div key={ord.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F0EFEB]/50">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 text-xs font-bold bg-[#3B2B25] text-[#FFFFFF] rounded">
                      #{ord.id}
                    </span>
                    <span className="text-sm font-bold text-[#2B211E]">
                      {ord.customer?.customerName || ord.customerName || 'Online Customer'}
                    </span>
                    <span className="text-xs text-[#706862]">
                      ({ord.customer?.customerId || ord.customerId || 'N/A'})
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-medium bg-[#F0EFEB] border border-[#706862] text-[#3B2B25] rounded">
                      {ord.billing?.paymentStatus || 'UNPAID'}
                    </span>
                  </div>
                  <div className="text-xs text-[#706862] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#3B2B25]" />
                    <span>
                      {ord.customer?.address?.city
                        ? `${ord.customer.address.street || ''}, ${ord.customer.address.city}, ${ord.customer.address.state || ''} ${ord.customer.address.pinCode || ''}`
                        : 'Delivery address attached'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[#2B211E] mr-2">
                    ₹{Number(ord.billing?.grandTotal || 0).toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateFulfillment(ord.id, 'READY_FOR_DISPATCH')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#F0EFEB] border border-[#D7D1C9] hover:border-[#3B2B25] text-[#2B211E] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5 text-[#3B2B25]" /> Ready to Dispatch
                  </button>
                  <button
                    type="button"
                    onClick={() => updateFulfillment(ord.id, 'DISPATCHED')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#3B2B25] hover:bg-[#2B211E] text-[#FFFFFF] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Truck className="w-3.5 h-3.5" /> Dispatch
                  </button>
                  <button
                    type="button"
                    onClick={() => updateFulfillment(ord.id, 'DELIVERED')}
                    className="px-3 py-1.5 text-xs font-medium bg-[#2B211E] hover:bg-[#3B2B25] text-[#FFFFFF] rounded-lg inline-flex items-center gap-1 cursor-pointer"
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
