import React, { useState, useEffect } from 'react';
import { MapPin, CreditCard, Plug, Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useOrder } from '../context/OrderContext';

interface ServiceablePin {
  pinCode: string;
  area: string;
  city: string;
  district: string;
  state: string;
  active: boolean;
}

export const EcommerceAdminSettingsPanel: React.FC = () => {
  const { showToast } = useOrder();
  const [pincodes, setPincodes] = useState<ServiceablePin[]>([]);
  const [pinSearch, setPinSearch] = useState('');
  const [newPin, setNewPin] = useState({ pinCode: '', area: '', city: '', district: '', state: '' });
  const [codEnabled, setCodEnabled] = useState(false);
  const [codMin, setCodMin] = useState(500);
  const [codMax, setCodMax] = useState(25000);
  const [integrations, setIntegrations] = useState<any>(null);
  const [savingPin, setSavingPin] = useState(false);
  const [savingCod, setSavingCod] = useState(false);

  const loadAll = async () => {
    try {
      const [pinRes, codRes, intRes] = await Promise.all([
        fetch('/api/commerce/admin/serviceable-pincodes', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/commerce/admin/cod-config', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/erp/integrations/status', { credentials: 'include', cache: 'no-store' }),
      ]);
      if (pinRes.ok) {
        const pd = await pinRes.json();
        setPincodes(Array.isArray(pd.pincodes) ? pd.pincodes : []);
      }
      if (codRes.ok) {
        const cd = await codRes.json();
        const cfg = cd.config || cd;
        setCodEnabled(Boolean(cfg.enabled));
        setCodMin(Number(cfg.minOrderValue ?? 500));
        setCodMax(Number(cfg.maxOrderValue ?? 25000));
      }
      if (intRes.ok) {
        setIntegrations(await intRes.json());
      }
    } catch {}
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(newPin.pinCode.trim())) {
      showToast('Enter a valid 6-digit Indian PIN code.', 'warning');
      return;
    }
    setSavingPin(true);
    try {
      const res = await fetch('/api/commerce/admin/serviceable-pincodes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ ...newPin, pinCode: newPin.pinCode.trim(), active: true }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setPincodes(data.pincodes || []);
        setNewPin({ pinCode: '', area: '', city: '', district: '', state: '' });
        showToast('Serviceable PIN code saved.', 'success');
      } else {
        showToast(data.error || 'Failed to save PIN code.', 'warning');
      }
    } finally {
      setSavingPin(false);
    }
  };

  const handleTogglePin = async (pin: ServiceablePin) => {
    const res = await fetch('/api/commerce/admin/serviceable-pincodes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ ...pin, active: !pin.active }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setPincodes(data.pincodes || []);
      showToast(`PIN ${pin.pinCode} ${!pin.active ? 'activated' : 'deactivated'}.`, 'success');
    }
  };

  const handleDeletePin = async (pinCode: string) => {
    const res = await fetch(`/api/commerce/admin/serviceable-pincodes/${encodeURIComponent(pinCode)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setPincodes(data.pincodes || []);
      showToast(`PIN ${pinCode} removed.`, 'success');
    }
  };

  const handleSaveCod = async () => {
    setSavingCod(true);
    try {
      const res = await fetch('/api/commerce/admin/cod-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ enabled: codEnabled, minOrderValue: codMin, maxOrderValue: codMax }),
      });
      if (res.ok) {
        showToast('COD configuration saved.', 'success');
      } else {
        showToast('Failed to update COD settings.', 'warning');
      }
    } finally {
      setSavingCod(false);
    }
  };

  const filteredPins = pincodes.filter((p) => {
    const q = pinSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.pinCode.includes(q) ||
      p.area.toLowerCase().includes(q) ||
      p.city.toLowerCase().includes(q) ||
      p.state.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* 1. External Integrations Status (Honest Server Env Check) */}
      <div className="bg-white rounded-[8px] border border-[#DED5CA] p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <Plug className="w-5 h-5 text-[#1E293B]" />
          <h3 className="text-lg font-extrabold text-[#0F172A]">External Gateway &amp; Notification Status</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Email SMTP (OTP & Orders)', info: integrations?.smtp },
            { label: 'Razorpay Payment Gateway', info: integrations?.razorpay },
            { label: 'WhatsApp Business API', info: integrations?.whatsapp },
            { label: 'SMS OTP Gateway', info: integrations?.sms },
          ].map((item) => {
            const ok = Boolean(item.info?.configured);
            return (
              <div key={item.label} className="p-4 rounded-[8px] border border-[#EAE6E1] bg-[#F8F5EF]/60 space-y-1.5">
                <p className="text-xs font-bold text-[#625C57] uppercase tracking-wider">{item.label}</p>
                <div className="flex items-center gap-1.5">
                  {ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                  )}
                  <span className={`text-xs font-extrabold ${ok ? 'text-emerald-800' : 'text-amber-800'}`}>
                    {item.info?.status || 'NOT_CONFIGURED'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Cash On Delivery (COD) Configuration */}
      <div className="bg-white rounded-[8px] border border-[#DED5CA] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            <CreditCard className="w-5 h-5 text-[#1E293B]" />
            <h3 className="text-lg font-extrabold text-[#0F172A]">E-Commerce Cash on Delivery (COD) Control</h3>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={codEnabled}
              onChange={(e) => setCodEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#1E293B]"
            />
            <span>{codEnabled ? 'COD Enabled for Storefront' : 'COD Disabled (Online Payment Only)'}</span>
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Minimum COD Order (₹)</label>
            <input
              type="number"
              value={codMin}
              onChange={(e) => setCodMin(Number(e.target.value || 0))}
              className="w-full px-3 py-2 border border-[#DED5CA] rounded-[6px] text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#625C57] mb-1">Maximum COD Order (₹)</label>
            <input
              type="number"
              value={codMax}
              onChange={(e) => setCodMax(Number(e.target.value || 0))}
              className="w-full px-3 py-2 border border-[#DED5CA] rounded-[6px] text-sm font-bold"
            />
          </div>
          <button
            type="button"
            disabled={savingCod}
            onClick={handleSaveCod}
            className="px-5 py-2.5 bg-[#1E293B] hover:bg-[#0F172A] text-white text-sm font-bold rounded-[6px] cursor-pointer disabled:opacity-50"
          >
            {savingCod ? 'Saving...' : 'Save COD Settings'}
          </button>
        </div>
      </div>

      {/* 3. Serviceable Delivery PIN Codes */}
      <div className="bg-white rounded-[8px] border border-[#DED5CA] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            <MapPin className="w-5 h-5 text-[#1E293B]" />
            <h3 className="text-lg font-extrabold text-[#0F172A]">
              Delivery Area PIN Code Serviceability ({pincodes.length})
            </h3>
          </div>
          <input
            type="text"
            value={pinSearch}
            onChange={(e) => setPinSearch(e.target.value)}
            placeholder="Search PIN, area, city..."
            className="px-3.5 py-2 border border-[#DED5CA] rounded-[6px] text-sm w-full sm:w-64"
          />
        </div>

        <form onSubmit={handleAddPin} className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
          <input
            required
            maxLength={6}
            placeholder="PIN (6 digits)"
            value={newPin.pinCode}
            onChange={(e) => setNewPin((p) => ({ ...p, pinCode: e.target.value.replace(/\D/g, '') }))}
            className="px-3 py-2 border border-[#DED5CA] rounded-[6px] text-sm"
          />
          <input
            required
            placeholder="Area"
            value={newPin.area}
            onChange={(e) => setNewPin((p) => ({ ...p, area: e.target.value }))}
            className="px-3 py-2 border border-[#DED5CA] rounded-[6px] text-sm"
          />
          <input
            required
            placeholder="City"
            value={newPin.city}
            onChange={(e) => setNewPin((p) => ({ ...p, city: e.target.value }))}
            className="px-3 py-2 border border-[#DED5CA] rounded-[6px] text-sm"
          />
          <input
            placeholder="District"
            value={newPin.district}
            onChange={(e) => setNewPin((p) => ({ ...p, district: e.target.value }))}
            className="px-3 py-2 border border-[#DED5CA] rounded-[6px] text-sm"
          />
          <input
            required
            placeholder="State"
            value={newPin.state}
            onChange={(e) => setNewPin((p) => ({ ...p, state: e.target.value }))}
            className="px-3 py-2 border border-[#DED5CA] rounded-[6px] text-sm"
          />
          <button
            type="submit"
            disabled={savingPin}
            className="px-4 py-2 bg-[#0F172A] text-white text-sm font-bold rounded-[6px] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add PIN</span>
          </button>
        </form>

        <div className="overflow-x-auto max-h-64 overflow-y-auto border border-[#EAE6E1] rounded-[8px]">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FAFC] text-[#0F172A] text-xs uppercase font-bold sticky top-0">
              <tr>
                <th className="px-3 py-2.5">PIN Code</th>
                <th className="px-3 py-2.5">Area</th>
                <th className="px-3 py-2.5">City / District</th>
                <th className="px-3 py-2.5">State</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE6E1]">
              {filteredPins.map((pin) => (
                <tr key={pin.pinCode}>
                  <td className="px-3 py-2 font-bold tabular-nums">{pin.pinCode}</td>
                  <td className="px-3 py-2">{pin.area}</td>
                  <td className="px-3 py-2">{pin.city}{pin.district ? `, ${pin.district}` : ''}</td>
                  <td className="px-3 py-2">{pin.state}</td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => handleTogglePin(pin)}
                      className={`px-2.5 py-0.5 rounded-[6px] text-xs font-bold cursor-pointer ${
                        pin.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {pin.active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleDeletePin(pin.pinCode)}
                      className="p-1 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                      aria-label={`Delete PIN ${pin.pinCode}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
