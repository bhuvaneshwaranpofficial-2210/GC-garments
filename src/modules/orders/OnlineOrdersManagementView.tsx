import React, { useState, useEffect, useMemo } from 'react';
import { Globe, RefreshCw, Search, Truck, CheckCircle2, CreditCard } from 'lucide-react';
import { ErpDataTable, ErpTableColumn } from '../../components/erp-ui/ErpDataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';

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
  const [tailoringRequests, setTailoringRequests] = useState<any[]>([]);
  const [trMsg, setTrMsg] = useState<string | null>(null);
  const [quotingReqId, setQuotingReqId] = useState<string | null>(null);
  const [quoteForm, setQuoteForm] = useState({ stitchingCharge: '1200', fabricCharge: '0', customisationCharge: '0', taxAmount: '0' });
  const [sendingErpId, setSendingErpId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const getAuthHeaders = (): Record<string, string> => {
    const token =
      localStorage.getItem('giriraj_commerce_token') ||
      localStorage.getItem('giriraj_staff_token') ||
      localStorage.getItem('giriraj_auth_token') ||
      '';
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchOnlineOrders = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const headers = getAuthHeaders();
      const [commerceRes, erpRes, trRes] = await Promise.all([
        fetch('/api/commerce/admin/orders', { credentials: 'include', headers }).catch(() => null),
        fetch('/api/orders', { credentials: 'include', headers }).catch(() => null),
        fetch('/api/commerce/admin/tailoring-requests', { credentials: 'include', headers }).catch(() => null),
      ]);

      if (trRes && trRes.ok) {
        const trData = await trRes.json().catch(() => ({}));
        if (Array.isArray(trData?.requests)) setTailoringRequests(trData.requests);
      }

      const merged: any[] = [];
      const seenIds = new Set<string>();

      if (commerceRes && commerceRes.ok) {
        const cData = await commerceRes.json();
        const cList = Array.isArray(cData?.orders) ? cData.orders : Array.isArray(cData) ? cData : [];
        for (const co of cList) {
          const id = String(co.orderId || co.orderNumber || co.id);
          if (!id || seenIds.has(id)) continue;
          seenIds.add(id);
          merged.push({
            id,
            _source: 'COMMERCE',
            orderSource: 'ONLINE',
            customerName: co.customerName,
            customerId: co.customerId,
            customer: {
              customerName: co.customerName,
              customerId: co.customerId,
              primaryPhone: co.customerPhone,
            },
            billing: {
              grandTotal: Number(co.totalAmount || 0),
              amountPaid: Number(co.advanceAmount || 0),
              balanceAmount: Number(co.balanceAmount || 0),
              paymentStatus: co.paymentStatus || 'PAYMENT_PENDING',
            },
            status: co.status || 'NEW',
            fulfillmentStatus: co.status || 'NEW',
            createdAt: co.createdAt,
            deliveryAddress: co.shippingAddress || co.deliveryAddress || '',
            items: co.items || [],
          });
        }
      }

      if (erpRes && erpRes.ok) {
        const eData = await erpRes.json();
        const eList = Array.isArray(eData) ? eData : [];
        for (const eo of eList) {
          if (eo.orderSource !== 'ONLINE') continue;
          const id = String(eo.id);
          if (seenIds.has(id)) continue;
          seenIds.add(id);
          merged.push({ ...eo, _source: 'ERP' });
        }
      }

      if ((!commerceRes || !commerceRes.ok) && (!erpRes || !erpRes.ok)) {
        setErrorMsg('Unable to load online orders. Verify your Commerce or ERP Admin session.');
      }
      setOrders(merged);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load online orders');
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
    setErrorMsg(null);
    const target = orders.find((o) => o.id === orderId);
    try {
      const headers = { 'Content-Type': 'application/json', ...getAuthHeaders() };
      const res =
        target?._source === 'COMMERCE'
          ? await fetch(`/api/commerce/admin/orders/${encodeURIComponent(orderId)}/status`, {
              method: 'PATCH',
              headers,
              credentials: 'include',
              body: JSON.stringify({ status: fulfillmentStatus }),
            })
          : await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
              method: 'PUT',
              headers,
              credentials: 'include',
              body: JSON.stringify({ fulfillmentStatus }),
            });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || `Failed to update order ${orderId}`);
        return;
      }
      await fetchOnlineOrders();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error updating order');
    }
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
      <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#111111] leading-tight">Online Orders</h1>
            <p className="text-sm text-[#4A3E2D]">
              Customer-facing e-commerce orders, delivery addresses, payment verification, and dispatch.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order #, customer..."
              className="h-10 !pl-9 pr-3 w-64 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-sm"
            />
          </div>
          <button
            type="button"
            onClick={fetchOnlineOrders}
            className="h-10 inline-flex items-center gap-2 px-4 bg-white border border-[#EFE8D8] text-sm font-semibold text-[#111111] hover:bg-[#FFFDF7] rounded-[8px] cursor-pointer"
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
                ? 'bg-[#D6B66B] text-[#080808] border-[#B89545]'
                : 'bg-white text-[#4A3E2D] border-[#EFE8D8] hover:border-[#111111] hover:text-[#111111]'
            }`}
          >
            {tab.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {/* Standardized Online Orders Table */}
      {(() => {
        const columns: ErpTableColumn<any>[] = [
          {
            key: 'orderNo',
            header: 'Order No',
            sortable: true,
            sortValue: (o) => o.id,
            render: (ord) => <span className="font-bold text-[#1A1710] whitespace-nowrap">#{ord.id}</span>,
          },
          {
            key: 'date',
            header: 'Date',
            sortable: true,
            sortValue: (o) => o.createdAt || '',
            render: (ord) => (
              <span className="whitespace-nowrap text-[#4A3E2D]">
                {ord.createdAt ? formatDateDDMMYYYY(ord.createdAt) : '—'}
              </span>
            ),
          },
          {
            key: 'customer',
            header: 'Customer',
            sortable: true,
            sortValue: (o) => o.customer?.customerName || o.customerName || '',
            render: (ord) => (
              <div className="max-w-[180px]">
                <div className="font-bold text-[#111111] truncate">
                  {ord.customer?.customerName || ord.customerName || 'Online Customer'}
                </div>
                <div className="text-[11px] text-[#4A3E2D] truncate">
                  {ord.customer?.address?.city
                    ? `${ord.customer.address.city}${ord.customer.address.pinCode ? ` · ${ord.customer.address.pinCode}` : ''}`
                    : ord.customer?.customerId || ord.customerId || '—'}
                </div>
              </div>
            ),
          },
          {
            key: 'items',
            header: 'Items',
            align: 'right',
            render: (ord) => (
              <span className="font-semibold">
                {Array.isArray(ord.garmentSpecs) ? ord.garmentSpecs.length : Array.isArray(ord.items) ? ord.items.length : 1}
              </span>
            ),
          },
          {
            key: 'amount',
            header: 'Amount',
            align: 'right',
            sortable: true,
            sortValue: (o) => Number(o.billing?.grandTotal || 0),
            render: (ord) => (
              <span className="font-bold text-[#111111]">
                ₹{Number(ord.billing?.grandTotal || 0).toLocaleString('en-IN')}
              </span>
            ),
          },
          {
            key: 'payment',
            header: 'Payment',
            render: (ord) => <StatusBadge status={ord.billing?.paymentStatus || 'UNPAID'} />,
          },
          {
            key: 'fulfillment',
            header: 'Fulfillment',
            render: (ord) => <StatusBadge status={ord.fulfillmentStatus || 'NOT_READY'} />,
          },
          {
            key: 'action',
            header: 'Action',
            align: 'right',
            render: (ord) => {
              const st = String(ord.fulfillmentStatus || 'NOT_READY').toUpperCase();
              if (st === 'DELIVERED') {
                return <span className="text-[11px] font-semibold text-emerald-700">Completed</span>;
              }
              if (st === 'DISPATCHED') {
                return (
                  <button
                    type="button"
                    onClick={() => updateFulfillment(ord.id, 'DELIVERED')}
                    className="h-7 px-2.5 text-[11px] font-semibold bg-[#111111] hover:bg-[#1A1710] text-white rounded-[5px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3 h-3" /> Mark Delivered
                  </button>
                );
              }
              if (st === 'READY_FOR_DISPATCH') {
                return (
                  <button
                    type="button"
                    onClick={() => updateFulfillment(ord.id, 'DISPATCHED')}
                    className="h-7 px-2.5 text-[11px] font-semibold bg-[#1A1710] hover:bg-[#111111] text-white rounded-[5px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Truck className="w-3 h-3" /> Dispatch
                  </button>
                );
              }
              return (
                <button
                  type="button"
                  onClick={() => updateFulfillment(ord.id, 'READY_FOR_DISPATCH')}
                  className="h-7 px-2.5 text-[11px] font-semibold bg-[#FFFDF7] border border-[#EFE8D8] hover:border-[#1A1710] text-[#111111] rounded-[5px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <CreditCard className="w-3 h-3 text-[#1A1710]" /> Ready to Dispatch
                </button>
              );
            },
          },
        ];

        return (
          <ErpDataTable
            data={filteredOrders}
            columns={columns}
            rowKey={(o) => o.id}
            pageSize={25}
            emptyMessage="No online orders found for the selected filter."
          />
        );
      })()}

      {/* Custom Tailoring Requests — Quotation & Authorized Manual Send to ERP */}
      <div className="mt-6 bg-white border border-[#EFE8D8] rounded-[10px] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#080808]">
              Custom Tailoring Requests ({tailoringRequests.length})
            </h2>
            <p className="text-[11px] text-[#4A3E2D]">
              Review customer designs &amp; measurements, send itemized quotations, and manually trigger Send to ERP only after approval &amp; advance payment.
            </p>
          </div>
        </div>
        {trMsg && (
          <div className="p-2.5 rounded-[6px] bg-[#FFFDF7] border border-[#D6B66B] text-xs font-semibold text-[#080808]">
            {trMsg}
          </div>
        )}
        {tailoringRequests.length === 0 ? (
          <p className="text-xs text-[#4A3E2D]">No custom tailoring requests submitted yet.</p>
        ) : (
          <div className="space-y-2.5">
            {tailoringRequests.map((tr) => {
              const isQuoting = quotingReqId === tr.requestId;
              const canSendToErp = tr.status === 'ADVANCE_PAID_READY_FOR_ERP';
              return (
                <div key={tr.requestId} className="p-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#080808]">
                        {tr.requestId} · {tr.garmentType} · {tr.customerName} ({tr.phone})
                      </p>
                      <p className="text-[11px] text-[#4A3E2D]">
                        Status: <strong>{tr.status}</strong> · Payment: <strong>{tr.paymentStatus}</strong>
                        {tr.activeQuotation ? ` · Quote v${tr.activeQuotation.version}: ₹${tr.activeQuotation.totalQuotation}` : ''}
                        {tr.erpReference ? ` · ERP Ref: ${tr.erpReference}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {tr.status !== 'SENT_TO_ERP' && tr.status !== 'REJECTED' && (
                        <button
                          type="button"
                          onClick={() => setQuotingReqId(isQuoting ? null : tr.requestId)}
                          className="h-7 px-3 rounded-[5px] border border-[#D6B66B] bg-white text-[#080808] font-semibold cursor-pointer"
                        >
                          {tr.activeQuotation ? 'Revise Quote' : 'Send Quotation'}
                        </button>
                      )}
                      {canSendToErp && (
                        <button
                          type="button"
                          disabled={sendingErpId === tr.requestId}
                          onClick={async () => {
                            setSendingErpId(tr.requestId);
                            setTrMsg(null);
                            try {
                              const r = await fetch(
                                `/api/commerce/admin/tailoring-requests/${encodeURIComponent(tr.requestId)}/send-to-erp`,
                                {
                                  method: 'POST',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
                                  body: JSON.stringify({}),
                                }
                              );
                              const d = await r.json().catch(() => ({}));
                              if (r.ok && d?.ok && d.request) {
                                setTailoringRequests((prev) =>
                                  prev.map((item) => (item.requestId === tr.requestId ? d.request : item))
                                );
                                setTrMsg(`Sent ${tr.requestId} to ERP Production (${d.erpReference}).`);
                              } else {
                                setTrMsg(d?.error || 'Could not send tailoring request to ERP.');
                              }
                            } finally {
                              setSendingErpId(null);
                            }
                          }}
                          className="h-7 px-3 rounded-[5px] bg-[#168451] text-white font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {sendingErpId === tr.requestId ? 'Sending...' : 'Send to ERP'}
                        </button>
                      )}
                    </div>
                  </div>
                  {isQuoting && (
                    <div className="pt-2 border-t border-[#EFE8D8] grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#4A3E2D]">Stitching (₹)</label>
                        <input
                          type="number"
                          value={quoteForm.stitchingCharge}
                          onChange={(e) => setQuoteForm((f) => ({ ...f, stitchingCharge: e.target.value }))}
                          className="w-full px-2 py-1 rounded border border-[#EFE8D8] bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#4A3E2D]">Fabric (₹)</label>
                        <input
                          type="number"
                          value={quoteForm.fabricCharge}
                          onChange={(e) => setQuoteForm((f) => ({ ...f, fabricCharge: e.target.value }))}
                          className="w-full px-2 py-1 rounded border border-[#EFE8D8] bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#4A3E2D]">Custom (₹)</label>
                        <input
                          type="number"
                          value={quoteForm.customisationCharge}
                          onChange={(e) => setQuoteForm((f) => ({ ...f, customisationCharge: e.target.value }))}
                          className="w-full px-2 py-1 rounded border border-[#EFE8D8] bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#4A3E2D]">GST / Tax (₹)</label>
                        <input
                          type="number"
                          value={quoteForm.taxAmount}
                          onChange={(e) => setQuoteForm((f) => ({ ...f, taxAmount: e.target.value }))}
                          className="w-full px-2 py-1 rounded border border-[#EFE8D8] bg-white text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          setTrMsg(null);
                          const r = await fetch(
                            `/api/commerce/admin/tailoring-requests/${encodeURIComponent(tr.requestId)}/quotation`,
                            {
                              method: 'PATCH',
                              credentials: 'include',
                              headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
                              body: JSON.stringify({
                                stitchingCharge: Number(quoteForm.stitchingCharge || 0),
                                fabricCharge: Number(quoteForm.fabricCharge || 0),
                                customisationCharge: Number(quoteForm.customisationCharge || 0),
                                taxAmount: Number(quoteForm.taxAmount || 0),
                              }),
                            }
                          );
                          const d = await r.json().catch(() => ({}));
                          if (r.ok && d?.ok && d.request) {
                            setTailoringRequests((prev) =>
                              prev.map((item) => (item.requestId === tr.requestId ? d.request : item))
                            );
                            setQuotingReqId(null);
                            setTrMsg(`Quotation v${d.request.activeQuotation?.version} sent for ${tr.requestId}.`);
                          } else {
                            setTrMsg(d?.error || 'Could not send quotation.');
                          }
                        }}
                        className="h-7 px-3 rounded-[5px] bg-[#080808] text-[#D6B66B] font-semibold cursor-pointer"
                      >
                        Publish Quote
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
