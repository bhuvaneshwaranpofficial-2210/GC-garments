import React, { useState, useEffect } from 'react';
import { Plus, Save, RefreshCw } from 'lucide-react';

type SubTab = 'GARMENTS' | 'FABRICS' | 'DESIGNS' | 'WORKS' | 'SETTINGS';

export const TailoringCatalogueAdmin: React.FC = () => {
  const [tab, setTab] = useState<SubTab>('GARMENTS');
  const [garments, setGarments] = useState<any[]>([]);
  const [fabrics, setFabrics] = useState<any[]>([]);
  const [designs, setDesigns] = useState<any[]>([]);
  const [works, setWorks] = useState<any[]>([]);
  const [advancePercentage, setAdvancePercentage] = useState<number>(50);
  const [deliveryCharge, setDeliveryCharge] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Quick-add form states
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('FRONT_NECK');

  const loadAll = async () => {
    try {
      const [g, f, d, w] = await Promise.all([
        fetch('/api/admin/tailoring/garments', { credentials: 'include' }).then((r) => (r.ok ? r.json() : [])),
        fetch('/api/admin/tailoring/fabrics', { credentials: 'include' }).then((r) => (r.ok ? r.json() : [])),
        fetch('/api/admin/tailoring/designs', { credentials: 'include' }).then((r) => (r.ok ? r.json() : [])),
        fetch('/api/admin/tailoring/works', { credentials: 'include' }).then((r) => (r.ok ? r.json() : [])),
      ]);
      setGarments(Array.isArray(g) ? g : []);
      setFabrics(Array.isArray(f) ? f : []);
      setDesigns(Array.isArray(d) ? d : []);
      setWorks(Array.isArray(w) ? w : []);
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
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ advancePercentage, deliveryCharge }),
    });
    setStatusMsg(res.ok ? 'Pricing & advance settings updated.' : 'Failed to update settings.');
  };

  return (
    <div className="bg-white rounded-[8px] border border-[#D7D1C9] p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D7D1C9] pb-4">
        <div>
          <h3 className="text-lg font-black text-[#3B2B25]">Bespoke Tailoring Catalogue</h3>
          <p className="text-xs text-[#706862]">Manage garments, fabrics, designs, additional works &amp; 50% advance policy.</p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="px-3 py-1.5 rounded-lg border border-[#D7D1C9] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['GARMENTS', 'FABRICS', 'DESIGNS', 'WORKS', 'SETTINGS'] as SubTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3.5 py-1.5 rounded-[6px] text-xs font-bold cursor-pointer ${
              tab === t ? 'bg-[#3B2B25] text-white' : 'bg-[#F0EFEB] text-[#2B211E] border border-[#D7D1C9]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9] text-xs font-bold text-[#3B2B25]">
          {statusMsg}
        </div>
      )}

      {tab === 'SETTINGS' ? (
        <form onSubmit={handleSaveSettings} className="max-w-md space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">
              Advance Payment Percentage (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={advancePercentage}
              onChange={(e) => setAdvancePercentage(Number(e.target.value))}
              className="w-full px-3 py-2 border border-[#D7D1C9] rounded-lg text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">
              Default Delivery Charge (₹)
            </label>
            <input
              type="number"
              min={0}
              value={deliveryCharge}
              onChange={(e) => setDeliveryCharge(Number(e.target.value))}
              className="w-full px-3 py-2 border border-[#D7D1C9] rounded-lg text-sm font-bold"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2 rounded-[6px] bg-[#3B2B25] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Settings</span>
          </button>
        </form>
      ) : (
        <div className="space-y-5">
          <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3 bg-[#F0EFEB] p-4 rounded-[8px] border border-[#D7D1C9]">
            <div className="flex-1 min-w-[180px]">
              <label className="block text-[10px] font-bold uppercase text-[#706862] mb-1">Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`New ${tab.toLowerCase().slice(0, -1)} name`}
                className="w-full px-3 py-2 bg-white border border-[#D7D1C9] rounded-lg text-xs font-bold"
              />
            </div>
            {tab === 'DESIGNS' && (
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#706862] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="px-3 py-2 bg-white border border-[#D7D1C9] rounded-lg text-xs font-bold"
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
              <label className="block text-[10px] font-bold uppercase text-[#706862] mb-1">Price (₹)</label>
              <input
                type="number"
                min={0}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#D7D1C9] rounded-lg text-xs font-bold"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#3B2B25] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(tab === 'GARMENTS' ? garments : tab === 'FABRICS' ? fabrics : tab === 'DESIGNS' ? designs : works).map(
              (item, idx) => (
                <div key={idx} className="p-3.5 rounded-[8px] border border-[#D7D1C9] bg-white flex justify-between items-center">
                  <div>
                    <p className="text-sm font-bold text-[#2B211E]">{item.name}</p>
                    <p className="text-xs text-[#706862]">
                      ₹{Number(item.basePrice ?? item.pricePerMetre ?? item.additionalPrice ?? item.price ?? 0).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-[5px] ${item.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-[#E6E3DD] text-[#706862]'}`}>
                    {item.isActive ? 'Active' : 'Archived'}
                  </span>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};
