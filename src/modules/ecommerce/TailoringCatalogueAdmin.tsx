import React, { useState, useEffect } from 'react';
import { Plus, Save, RefreshCw, Send, IndianRupee } from 'lucide-react';
import { FabricCatalogueAdminPanel } from './FabricCatalogueAdminPanel';

type SubTab = 'FABRICS' | 'REQUESTS' | 'DESIGNS' | 'GARMENTS' | 'WORKS' | 'SETTINGS';

export const TailoringCatalogueAdmin: React.FC = () => {
  const [tab, setTab] = useState<SubTab>('FABRICS');
  const [garments, setGarments] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [designs, setDesigns] = useState<any[]>([]);
  const [works, setWorks] = useState<any[]>([]);
  const [advancePercentage, setAdvancePercentage] = useState<number>(50);
  const [deliveryCharge, setDeliveryCharge] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Quick-add form states
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('FRONT_NECK');

  // Tailoring Request Quotation & Send-to-ERP states
  const [quotingReqId, setQuotingReqId] = useState<string | null>(null);
  const [quoteForm, setQuoteForm] = useState({
    stitchingCharge: '850',
    fabricCharge: '0',
    customisationCharge: '0',
    taxAmount: '0',
    conditions: 'Standard 10-day bespoke delivery',
  });
  const [skipPaymentGate, setSkipPaymentGate] = useState<Record<string, boolean>>({});
  const [busyReqId, setBusyReqId] = useState<string | null>(null);

  const getAuthHeaders = (): Record<string, string> => {
    const token =
      localStorage.getItem('giriraj_commerce_token') ||
      localStorage.getItem('giriraj_staff_token') ||
      localStorage.getItem('giriraj_auth_token') ||
      '';
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const loadAll = async () => {
    try {
      const headers = getAuthHeaders();
      const [g, reqs, d, w, pub] = await Promise.all([
        fetch('/api/admin/tailoring/garments', { credentials: 'include', headers }).then((r) => (r.ok ? r.json() : [])),
        fetch('/api/commerce/admin/tailoring-requests', { credentials: 'include', headers }).then((r) => (r.ok ? r.json() : { requests: [] })),
        fetch('/api/admin/tailoring/designs', { credentials: 'include', headers }).then((r) => (r.ok ? r.json() : [])),
        fetch('/api/admin/tailoring/works', { credentials: 'include', headers }).then((r) => (r.ok ? r.json() : [])),
        fetch('/api/public/tailoring/options').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      setGarments(Array.isArray(g) ? g : []);
      setRequests(Array.isArray(reqs?.requests) ? reqs.requests : []);
      setDesigns(Array.isArray(d) ? d : []);
      setWorks(Array.isArray(w) ? w : []);
      if (pub?.settings) {
        if (typeof pub.settings.advancePercentage === 'number') setAdvancePercentage(pub.settings.advancePercentage);
        if (typeof pub.settings.deliveryCharge === 'number') setDeliveryCharge(pub.settings.deliveryCharge);
      }
    } catch {}
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setStatusMsg(null);
    const numPrice = Number(price) || 0;
    let url = '/api/admin/tailoring/garments';
    let body: any = { name: name.trim(), category: 'Bespoke', basePrice: numPrice };
    if (tab === 'FABRICS') {
      url = '/api/admin/tailoring/fabrics';
      body = { name: name.trim(), pricePerMetre: numPrice, defaultMetres: 2 };
    } else if (tab === 'DESIGNS') {
      url = '/api/admin/tailoring/designs';
      body = { name: name.trim(), designCategory: category, additionalPrice: numPrice };
    } else if (tab === 'WORKS') {
      url = '/api/admin/tailoring/works';
      body = { name: name.trim(), pricingMethod: 'FIXED', price: numPrice };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      credentials: 'include',
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setName('');
      setPrice('');
      setStatusMsg('Saved successfully.');
      loadAll();
    } else {
      setStatusMsg('Failed to save item.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/tailoring/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      credentials: 'include',
      body: JSON.stringify({ advancePercentage, deliveryCharge }),
    });
    setStatusMsg(res.ok ? 'Pricing & advance settings updated.' : 'Failed to update settings.');
  };

  const handleIssueQuotation = async (requestId: string) => {
    setBusyReqId(requestId);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/commerce/admin/tailoring-requests/${encodeURIComponent(requestId)}/quotation`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'include',
        body: JSON.stringify({
          garmentCharge: 0,
          stitchingCharge: Number(quoteForm.stitchingCharge || 0),
          fabricCharge: Number(quoteForm.fabricCharge || 0),
          customisationCharge: Number(quoteForm.customisationCharge || 0),
          otherCharge: 0,
          taxAmount: Number(quoteForm.taxAmount || 0),
          conditions: quoteForm.conditions,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setStatusMsg(`Quotation issued for ${requestId} (₹${data.request?.activeQuotation?.totalQuotation ?? 0}).`);
        setQuotingReqId(null);
        await loadAll();
      } else {
        setStatusMsg(data.error || 'Failed to issue quotation.');
      }
    } finally {
      setBusyReqId(null);
    }
  };

  const handleSendRequestToErp = async (requestId: string) => {
    setBusyReqId(requestId);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/commerce/admin/tailoring-requests/${encodeURIComponent(requestId)}/send-to-erp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'include',
        body: JSON.stringify({
          overridePaymentGate: Boolean(skipPaymentGate[requestId]),
          priority: 'Normal',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setStatusMsg(`Sent ${requestId} to Online Cutting Admin as ${data.erpReference}.`);
        await loadAll();
      } else {
        setStatusMsg(data.error || 'Could not send to ERP (check quotation/payment or enable Skip Payment override).');
      }
    } finally {
      setBusyReqId(null);
    }
  };

  return (
    <div className="bg-white rounded-[8px] border border-[#EFE8D8] p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE8D8] pb-4">
        <div>
          <h3 className="text-lg font-black text-[#1A1710]">Bespoke Tailoring Catalogue</h3>
          <p className="text-xs text-[#4A3E2D]">Manage garments, fabrics, designs, additional works &amp; 50% advance policy.</p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="px-3 py-1.5 rounded-lg border border-[#EFE8D8] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {([
          { id: 'FABRICS', label: 'Fabric Catalogue' },
          { id: 'REQUESTS', label: `Tailoring Requests (${requests.length})` },
          { id: 'DESIGNS', label: 'Design Catalogue' },
          { id: 'GARMENTS', label: 'Garments' },
          { id: 'WORKS', label: 'Embroidery & Works' },
          { id: 'SETTINGS', label: 'Tailoring Settings' },
        ] as { id: SubTab; label: string }[]).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 rounded-[6px] text-xs font-bold cursor-pointer ${
              tab === t.id ? 'bg-[#080808] text-[#D6B66B] border border-[#D6B66B]' : 'bg-[#FFFDF7] text-[#111111] border border-[#EFE8D8]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-bold text-[#1A1710]">
          {statusMsg}
        </div>
      )}

      {tab === 'FABRICS' ? (
        <FabricCatalogueAdminPanel />
      ) : tab === 'REQUESTS' ? (
        <div className="space-y-3">
          {requests.length === 0 ? (
            <p className="text-xs text-[#4A3E2D]">No custom tailoring requests submitted yet.</p>
          ) : (
            requests.map((tr) => {
              const isQuoting = quotingReqId === tr.requestId;
              const isSent = tr.status === 'SENT_TO_ERP' || Boolean(tr.erpReference);
              const measCount =
                tr.measurementSnapshot && typeof tr.measurementSnapshot === 'object'
                  ? Object.values(tr.measurementSnapshot).filter((v) => String(v ?? '').trim() !== '').length
                  : 0;
              return (
                <div key={tr.requestId} className="p-4 rounded-[10px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-black text-sm text-[#080808]">
                          {tr.requestId} · {tr.garmentType} · {tr.customerName} ({tr.phone})
                        </p>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          isSent
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : tr.activeQuotation
                              ? 'bg-blue-50 text-blue-800 border-blue-300'
                              : 'bg-amber-50 text-amber-800 border-amber-300'
                        }`}>
                          {String(tr.status || 'SUBMITTED').replace(/_/g, ' ')}
                        </span>
                        {tr.erpReference && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#080808] text-[#D6B66B]">
                            ERP: {tr.erpReference}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#4A3E2D]">
                        Fabric:{' '}
                        <strong>
                          {tr.fabricSelection?.fabricSnapshot?.name ||
                            tr.fabricSelection?.fabricName ||
                            tr.fabricSelection?.mode ||
                            'Own Fabric'}
                        </strong>
                        {tr.designSelection?.frontNeckName ? ` · Front: ${tr.designSelection.frontNeckName}` : ''}
                        {tr.designSelection?.backNeckName ? ` · Back: ${tr.designSelection.backNeckName}` : ''}
                        {tr.designSelection?.sleeveStyle ? ` · Sleeve: ${tr.designSelection.sleeveStyle}` : ''}
                        {` · Measurements: ${measCount} saved`}
                      </p>
                      {tr.instructions && (
                        <p className="text-[11px] text-[#5A4B32]">Notes: {tr.instructions}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-[#D6B66B]/60 font-extrabold text-[#080808]">
                        {tr.activeQuotation ? `Quote v${tr.activeQuotation.version}: ₹${Number(tr.activeQuotation.totalQuotation || 0).toLocaleString('en-IN')}` : 'Awaiting Quote'}
                      </span>
                      {!isSent && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isQuoting) {
                              setQuotingReqId(null);
                            } else {
                              setQuotingReqId(tr.requestId);
                              setQuoteForm({
                                stitchingCharge: String(tr.activeQuotation?.stitchingCharge ?? 850),
                                fabricCharge: String(tr.activeQuotation?.fabricCharge ?? tr.fabricSelection?.fabricSnapshot?.estimatedFabricCost ?? 0),
                                customisationCharge: String(tr.activeQuotation?.customisationCharge ?? 0),
                                taxAmount: String(tr.activeQuotation?.taxAmount ?? 0),
                                conditions: tr.activeQuotation?.conditions || 'Standard 10-day bespoke delivery',
                              });
                            }
                          }}
                          className="h-8 px-3 rounded-lg border border-[#EFE8D8] bg-white hover:border-[#D6B66B] text-[#080808] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <IndianRupee className="w-3.5 h-3.5 text-[#8F702E]" />
                          <span>{tr.activeQuotation ? 'Edit Quote' : 'Set Quote'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isQuoting && (
                    <div className="p-3 rounded-lg bg-white border border-[#D6B66B] grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Stitching (₹)</label>
                        <input
                          type="number"
                          value={quoteForm.stitchingCharge}
                          onChange={(e) => setQuoteForm({ ...quoteForm, stitchingCharge: e.target.value })}
                          className="w-full h-8 px-2 border border-[#EFE8D8] rounded text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Fabric (₹)</label>
                        <input
                          type="number"
                          value={quoteForm.fabricCharge}
                          onChange={(e) => setQuoteForm({ ...quoteForm, fabricCharge: e.target.value })}
                          className="w-full h-8 px-2 border border-[#EFE8D8] rounded text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Design/Work (₹)</label>
                        <input
                          type="number"
                          value={quoteForm.customisationCharge}
                          onChange={(e) => setQuoteForm({ ...quoteForm, customisationCharge: e.target.value })}
                          className="w-full h-8 px-2 border border-[#EFE8D8] rounded text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Notes</label>
                        <input
                          type="text"
                          value={quoteForm.conditions}
                          onChange={(e) => setQuoteForm({ ...quoteForm, conditions: e.target.value })}
                          className="w-full h-8 px-2 border border-[#EFE8D8] rounded text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={busyReqId === tr.requestId}
                        onClick={() => void handleIssueQuotation(tr.requestId)}
                        className="h-8 px-3 rounded-lg bg-[#080808] text-[#D6B66B] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        {busyReqId === tr.requestId ? 'Saving...' : 'Save Quote'}
                      </button>
                    </div>
                  )}

                  {!isSent && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EFE8D8]">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5A4B32] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(skipPaymentGate[tr.requestId])}
                          onChange={(e) =>
                            setSkipPaymentGate((prev) => ({ ...prev, [tr.requestId]: e.target.checked }))
                          }
                          className="rounded border-[#D6B66B]"
                        />
                        <span>Skip Payment Gate (Pay Later / Admin Override)</span>
                      </label>
                      <button
                        type="button"
                        disabled={busyReqId === tr.requestId}
                        onClick={() => void handleSendRequestToErp(tr.requestId)}
                        className="h-8 px-4 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{busyReqId === tr.requestId ? 'Sending...' : 'Send to Online Cutting Admin'}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : tab === 'SETTINGS' ? (
        <form onSubmit={handleSaveSettings} className="max-w-md space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
              Advance Payment Percentage (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={advancePercentage}
              onChange={(e) => setAdvancePercentage(Number(e.target.value))}
              className="w-full px-3 py-2 border border-[#EFE8D8] rounded-lg text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
              Default Delivery Charge (₹)
            </label>
            <input
              type="number"
              min={0}
              value={deliveryCharge}
              onChange={(e) => setDeliveryCharge(Number(e.target.value))}
              className="w-full px-3 py-2 border border-[#EFE8D8] rounded-lg text-sm font-bold"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2 rounded-[6px] bg-[#1A1710] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Settings</span>
          </button>
        </form>
      ) : (
        <div className="space-y-5">
          <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3 bg-[#FFFDF7] p-4 rounded-[8px] border border-[#EFE8D8]">
            <div className="flex-1 min-w-[180px]">
              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`New ${tab.toLowerCase().slice(0, -1)} name`}
                className="w-full px-3 py-2 bg-white border border-[#EFE8D8] rounded-lg text-xs font-bold"
              />
            </div>
            {tab === 'DESIGNS' && (
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="px-3 py-2 bg-white border border-[#EFE8D8] rounded-lg text-xs font-bold"
                >
                  <option value="FRONT_NECK">Front Neck</option>
                  <option value="BACK_NECK">Back Neck</option>
                  <option value="SLEEVE">Sleeve</option>
                  <option value="SHOULDER">Shoulder</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            )}
            <div className="w-32">
              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">Price (₹)</label>
              <input
                type="number"
                min={0}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#EFE8D8] rounded-lg text-xs font-bold"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#1A1710] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(tab === 'GARMENTS' ? garments : tab === 'DESIGNS' ? designs : works).map(
              (item, idx) => {
                const itemId = item.garmentId || item.designId || item.workId || item.id;
                const endpoint =
                  tab === 'GARMENTS'
                    ? `/api/admin/tailoring/garments/${encodeURIComponent(itemId)}`
                    : tab === 'DESIGNS'
                      ? `/api/admin/tailoring/designs/${encodeURIComponent(itemId)}`
                      : `/api/admin/tailoring/works/${encodeURIComponent(itemId)}`;
                const currentPrice = Number(item.basePrice ?? item.additionalPrice ?? item.price ?? 0);
                return (
                  <div key={itemId || idx} className="p-3.5 rounded-[8px] border border-[#EFE8D8] bg-white flex flex-col gap-2.5 justify-between">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#111111]">{item.name}</p>
                        <p className="text-xs text-[#4A3E2D]">
                          ₹{currentPrice.toLocaleString('en-IN')}
                          {item.designCategory ? ` · ${item.designCategory}` : ''}
                        </p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-[5px] ${item.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-[#F5EBD0] text-[#4A3E2D]'}`}>
                        {item.isActive ? 'Active' : 'Archived'}
                      </span>
                    </div>
                    {itemId && (
                      <div className="flex items-center gap-2 pt-1 border-t border-[#F3EEE6]">
                        <button
                          type="button"
                          onClick={async () => {
                            const nextName = window.prompt('Edit name:', item.name);
                            if (nextName === null || !nextName.trim()) return;
                            const nextPriceStr = window.prompt('Edit price (₹):', String(currentPrice));
                            if (nextPriceStr === null) return;
                            const nextPrice = Math.max(0, Number(nextPriceStr) || 0);
                            const payload =
                              tab === 'GARMENTS'
                                ? { name: nextName.trim(), basePrice: nextPrice }
                                : tab === 'DESIGNS'
                                  ? { name: nextName.trim(), additionalPrice: nextPrice }
                                  : { name: nextName.trim(), price: nextPrice };
                            const r = await fetch(endpoint, {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
                              credentials: 'include',
                              body: JSON.stringify(payload),
                            });
                            if (r.ok) {
                              setStatusMsg(`Updated "${nextName.trim()}".`);
                              void loadAll();
                            }
                          }}
                          className="px-2.5 py-1 rounded border border-[#D6B66B] bg-[#FFFDF7] text-[11px] font-bold text-[#080808] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await fetch(endpoint, {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
                              credentials: 'include',
                              body: JSON.stringify({ isActive: !item.isActive }),
                            });
                            if (r.ok) {
                              setStatusMsg(`${item.name} ${item.isActive ? 'archived' : 'restored'}.`);
                              void loadAll();
                            }
                          }}
                          className="px-2.5 py-1 rounded border border-[#EFE8D8] bg-white text-[11px] font-semibold text-[#4A3E2D] cursor-pointer"
                        >
                          {item.isActive ? 'Archive' : 'Restore'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              }
            )}
          </div>
        </div>
      )}
    </div>
  );
};
