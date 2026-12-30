import React, { useEffect, useState } from 'react';
import { Tag, Plus, Trash2, Edit3, CheckCircle2, XCircle, Mail, ShoppingCart, Star, RefreshCw, Play } from 'lucide-react';
import { getAuthHeaders } from '../../services/api';

export const CommerceCouponsPanel: React.FC = () => {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: '',
    discountType: 'PERCENT' as 'PERCENT' | 'FLAT',
    discountValue: '10',
    minOrderValue: '0',
    maxDiscount: '500',
    usageLimit: '',
    perCustomerLimit: '1',
    expiresAt: '',
    description: '',
    isActive: true,
    showOnOffers: true,
  });

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/commerce/admin/coupons', {
        credentials: 'include',
        headers: getAuthHeaders(),
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.coupons)) setCoupons(data.coupons);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCoupons();
  }, []);

  const resetForm = () => {
    setEditingCode(null);
    setForm({
      code: '',
      discountType: 'PERCENT',
      discountValue: '10',
      minOrderValue: '0',
      maxDiscount: '500',
      usageLimit: '',
      perCustomerLimit: '1',
      expiresAt: '',
      description: '',
      isActive: true,
      showOnOffers: true,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const isEdit = Boolean(editingCode);
    const url = isEdit
      ? `/api/commerce/admin/coupons/${encodeURIComponent(editingCode!)}`
      : '/api/commerce/admin/coupons';
    const res = await fetch(url, {
      method: isEdit ? 'PUT' : 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({
        code: form.code.trim().toUpperCase(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue || 0),
        minOrderValue: Number(form.minOrderValue || 0),
        maxDiscount: Number(form.maxDiscount || 0),
        usageLimit: form.usageLimit.trim() ? Number(form.usageLimit) : null,
        perCustomerLimit: Number(form.perCustomerLimit || 1),
        expiresAt: form.expiresAt || null,
        description: form.description.trim(),
        isActive: form.isActive,
        showOnOffers: form.showOnOffers,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      setMsg({ type: 'err', text: data.error || 'Could not save coupon.' });
      return;
    }
    setMsg({ type: 'ok', text: isEdit ? `Coupon ${editingCode} updated.` : `Coupon ${form.code.toUpperCase()} created.` });
    resetForm();
    void loadCoupons();
  };

  const handleToggleActive = async (c: any) => {
    const res = await fetch(`/api/commerce/admin/coupons/${encodeURIComponent(c.code)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    if (res.ok) {
      setMsg({ type: 'ok', text: `Coupon ${c.code} ${!c.isActive ? 'activated' : 'deactivated'}.` });
      void loadCoupons();
    }
  };

  const handleDelete = async (code: string) => {
    const res = await fetch(`/api/commerce/admin/coupons/${encodeURIComponent(code)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      setMsg({ type: 'ok', text: `Coupon ${code} removed.` });
      void loadCoupons();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-[#080808] flex items-center gap-2">
            <Tag className="w-5 h-5 text-[#8F702E]" />
            <span>Coupons &amp; Discounts</span>
          </h2>
          <p className="text-xs text-[#4A3E2D]">
            Server-validated promo codes synced directly with Checkout and the public Offers page.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadCoupons()}
          className="h-9 px-3.5 rounded-lg border border-[#EFE8D8] bg-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {msg && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-lg border text-xs font-semibold ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black uppercase tracking-wider text-[#8F702E]">
            {editingCode ? `Edit Coupon: ${editingCode}` : 'Create New Coupon'}
          </h3>
          {editingCode && (
            <button type="button" onClick={resetForm} className="text-xs font-bold text-red-700 hover:underline cursor-pointer">
              Cancel Edit
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-bold text-[#4A3E2D] mb-1">Coupon Code *</label>
            <input
              required
              disabled={Boolean(editingCode)}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="FESTIVE10"
              className="w-full h-9 px-2.5 border border-[#EFE8D8] rounded-lg uppercase font-mono disabled:bg-[#FAF6F0]"
            />
          </div>
          <div>
            <label className="block font-bold text-[#4A3E2D] mb-1">Discount Type</label>
            <select
              value={form.discountType}
              onChange={(e) => setForm({ ...form, discountType: e.target.value as 'PERCENT' | 'FLAT' })}
              className="w-full h-9 px-2.5 border border-[#EFE8D8] rounded-lg bg-white"
            >
              <option value="PERCENT">Percentage (%)</option>
              <option value="FLAT">Flat Amount (₹)</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-[#4A3E2D] mb-1">
              {form.discountType === 'FLAT' ? 'Flat Discount (₹) *' : 'Discount % *'}
            </label>
            <input
              required
              type="number"
              min={1}
              max={form.discountType === 'PERCENT' ? 90 : 100000}
              value={form.discountValue}
              onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
              className="w-full h-9 px-2.5 border border-[#EFE8D8] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-bold text-[#4A3E2D] mb-1">Min. Order Value (₹)</label>
            <input
              type="number"
              min={0}
              value={form.minOrderValue}
              onChange={(e) => setForm({ ...form, minOrderValue: e.target.value })}
              className="w-full h-9 px-2.5 border border-[#EFE8D8] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-bold text-[#4A3E2D] mb-1">Max Discount Cap (₹)</label>
            <input
              type="number"
              min={0}
              value={form.maxDiscount}
              onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
              className="w-full h-9 px-2.5 border border-[#EFE8D8] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-bold text-[#4A3E2D] mb-1">Total Usage Limit</label>
            <input
              type="number"
              min={1}
              placeholder="Unlimited"
              value={form.usageLimit}
              onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
              className="w-full h-9 px-2.5 border border-[#EFE8D8] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-bold text-[#4A3E2D] mb-1">Per-Customer Limit</label>
            <input
              type="number"
              min={0}
              value={form.perCustomerLimit}
              onChange={(e) => setForm({ ...form, perCustomerLimit: e.target.value })}
              className="w-full h-9 px-2.5 border border-[#EFE8D8] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-bold text-[#4A3E2D] mb-1">Expiry Date</label>
            <input
              type="date"
              value={form.expiresAt}
              onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
              className="w-full h-9 px-2.5 border border-[#EFE8D8] rounded-lg"
            />
          </div>
          <div className="col-span-2 md:col-span-3">
            <label className="block font-bold text-[#4A3E2D] mb-1">Offer Description</label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g., Festive 10% off on orders above ₹1,500"
              className="w-full h-9 px-2.5 border border-[#EFE8D8] rounded-lg"
            />
          </div>
          <div className="flex items-end gap-3">
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.showOnOffers}
                onChange={(e) => setForm({ ...form, showOnOffers: e.target.checked })}
              />
              <span>Show on /offers</span>
            </label>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-[#080808] text-[#D6B66B] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{editingCode ? 'Update' : 'Create'}</span>
            </button>
          </div>
        </div>
      </form>

      <div className="bg-white border border-[#EFE8D8] rounded-[10px] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-[#D6B66B] uppercase text-[11px]">
            <tr>
              <th className="p-3">Code</th>
              <th className="p-3">Discount</th>
              <th className="p-3">Min / Cap</th>
              <th className="p-3">Redemptions</th>
              <th className="p-3">Expiry</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="p-6 text-center text-[#4A3E2D]">Loading coupons...</td></tr>
            ) : coupons.length === 0 ? (
              <tr><td colSpan={7} className="p-6 text-center text-[#4A3E2D]">No coupons created yet.</td></tr>
            ) : (
              coupons.map((c) => (
                <tr key={c.code} className="border-b border-[#F3EEE6] last:border-b-0">
                  <td className="p-3 font-mono font-bold text-[#080808]">
                    {c.code}
                    {c.description && <p className="font-sans font-normal text-[11px] text-[#4A3E2D]">{c.description}</p>}
                  </td>
                  <td className="p-3 font-bold">
                    {c.discountType === 'FLAT' ? `₹${c.discountValue} Flat` : `${c.discountValue || c.discountPct}%`}
                  </td>
                  <td className="p-3 text-[#4A3E2D]">
                    Min ₹{Number(c.minOrderValue || 0).toLocaleString('en-IN')}
                    {c.maxDiscount > 0 ? ` · Max ₹${Number(c.maxDiscount).toLocaleString('en-IN')}` : ''}
                  </td>
                  <td className="p-3 font-bold">
                    {c.usedCount || 0}{c.usageLimit ? ` / ${c.usageLimit}` : ''}
                    {Number(c.totalDiscountGiven || 0) > 0 && (
                      <span className="block text-[10px] font-normal text-[#4A3E2D]">
                        ₹{Number(c.totalDiscountGiven).toLocaleString('en-IN')} given
                      </span>
                    )}
                  </td>
                  <td className="p-3">{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString('en-IN') : 'No Expiry'}</td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        c.isActive ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {c.isActive ? 'ACTIVE' : 'PAUSED'}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCode(c.code);
                          setForm({
                            code: c.code,
                            discountType: c.discountType || 'PERCENT',
                            discountValue: String(c.discountValue || c.discountPct || 10),
                            minOrderValue: String(c.minOrderValue || 0),
                            maxDiscount: String(c.maxDiscount || 0),
                            usageLimit: c.usageLimit ? String(c.usageLimit) : '',
                            perCustomerLimit: String(c.perCustomerLimit ?? 1),
                            expiresAt: c.expiresAt ? String(c.expiresAt).slice(0, 10) : '',
                            description: c.description || '',
                            isActive: Boolean(c.isActive),
                            showOnOffers: c.showOnOffers !== false,
                          });
                        }}
                        className="p-1.5 rounded border border-[#EFE8D8] hover:border-[#D6B66B] cursor-pointer"
                        title="Edit coupon"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(c)}
                        className="p-1.5 rounded border border-[#EFE8D8] hover:border-[#D6B66B] cursor-pointer"
                        title={c.isActive ? 'Pause coupon' : 'Activate coupon'}
                      >
                        {c.isActive ? <XCircle className="w-3.5 h-3.5 text-amber-700" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(c.code)}
                        className="p-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                        title="Delete coupon"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const CommerceAutomationPanel: React.FC = () => {
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState<'ABANDONED' | 'REVIEWS' | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadSubscribers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/commerce/admin/newsletter/subscribers', {
        credentials: 'include',
        headers: getAuthHeaders(),
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.subscribers)) setSubscribers(data.subscribers);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSubscribers();
  }, []);

  const triggerSweep = async (kind: 'ABANDONED' | 'REVIEWS') => {
    setRunning(kind);
    setStatusMsg(null);
    const url =
      kind === 'ABANDONED'
        ? '/api/commerce/admin/automation/abandoned-carts/run'
        : '/api/commerce/admin/automation/review-invites/run';
    try {
      const res = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(kind === 'ABANDONED' ? { olderThanHours: 24 } : { delayHours: 48 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg(data.error || 'Sweep failed.');
      } else {
        setStatusMsg(
          kind === 'ABANDONED'
            ? `Abandoned Cart sweep completed: ${data.queued ?? data.processed ?? 0} eligible reminder(s) queued (respecting customer opt-in consent).`
            : `Post-Delivery Review Invite sweep completed: ${data.queued ?? data.processed ?? 0} invite(s) queued.`
        );
      }
    } finally {
      setRunning(null);
    }
  };

  const activeSubs = subscribers.filter((s) => s.status === 'SUBSCRIBED');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-[#080808]">Commerce Automations &amp; Newsletter</h2>
          <p className="text-xs text-[#4A3E2D]">
            Manage consented newsletter subscribers, abandoned cart recovery sweeps, and post-delivery review invitations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadSubscribers()}
          className="h-9 px-3.5 rounded-lg border border-[#EFE8D8] bg-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {statusMsg && (
        <div role="status" className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#080808]">
            <ShoppingCart className="w-4 h-4 text-[#8F702E]" />
            <h3 className="font-bold text-sm">Abandoned Cart Recovery</h3>
          </div>
          <p className="text-xs text-[#4A3E2D]">
            Identifies active customer carts idle for 24+ hours and queues reminders via the WhatsApp outbox only for customers who opted in.
          </p>
          <button
            type="button"
            disabled={running !== null}
            onClick={() => void triggerSweep('ABANDONED')}
            className="h-9 px-4 rounded-lg bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{running === 'ABANDONED' ? 'Running Sweep...' : 'Run Abandoned Cart Sweep'}</span>
          </button>
        </div>

        <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#080808]">
            <Star className="w-4 h-4 text-[#8F702E]" />
            <h3 className="font-bold text-sm">Post-Delivery Review Invitations</h3>
          </div>
          <p className="text-xs text-[#4A3E2D]">
            Queues review requests for delivered orders (48+ hours after delivery) respecting customer notification preferences.
          </p>
          <button
            type="button"
            disabled={running !== null}
            onClick={() => void triggerSweep('REVIEWS')}
            className="h-9 px-4 rounded-lg bg-[#D6B66B] text-[#080808] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{running === 'REVIEWS' ? 'Running Sweep...' : 'Run Review Invite Sweep'}</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#EFE8D8] rounded-[10px] overflow-x-auto">
        <div className="px-4 py-3 border-b border-[#EFE8D8] flex items-center justify-between">
          <span className="text-sm font-bold text-[#080808] flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#8F702E]" />
            Newsletter Subscribers ({activeSubs.length} active / {subscribers.length} total)
          </span>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-[#D6B66B] uppercase text-[11px]">
            <tr>
              <th className="p-3">Email</th>
              <th className="p-3">Source</th>
              <th className="p-3">Status</th>
              <th className="p-3">Consent Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="p-6 text-center text-[#4A3E2D]">Loading subscribers...</td></tr>
            ) : subscribers.length === 0 ? (
              <tr><td colSpan={4} className="p-6 text-center text-[#4A3E2D]">No newsletter subscribers yet.</td></tr>
            ) : (
              subscribers.map((sub) => (
                <tr key={sub.subscriberId} className="border-b border-[#F3EEE6] last:border-b-0">
                  <td className="p-3 font-semibold text-[#080808]">{sub.email}</td>
                  <td className="p-3">{sub.source || 'FOOTER'}</td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        sub.status === 'SUBSCRIBED' ? 'bg-emerald-50 text-emerald-800' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {sub.status}
                    </span>
                  </td>
                  <td className="p-3 text-[#4A3E2D]">
                    {sub.consentTimestamp ? new Date(sub.consentTimestamp).toLocaleDateString('en-IN') : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
