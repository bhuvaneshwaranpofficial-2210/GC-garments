import React, { useState } from 'react';
import { Plus, Trash2, IndianRupee, Sparkles, AlertCircle } from 'lucide-react';
import type { ShopBillingLineItem } from '../services/shopApi';

interface ShopBillingEditorProps {
  mode: 'ESTIMATE' | 'FINAL';
  items: ShopBillingLineItem[];
  onChangeItems: React.Dispatch<React.SetStateAction<ShopBillingLineItem[]>>;
  discount: number;
  onChangeDiscount: (val: number) => void;
  advancePaid: number;
  onChangeAdvancePaid: (val: number) => void;
  deliveryPaid: number;
  onChangeDeliveryPaid: (val: number) => void;
  paymentMode: 'CASH' | 'UPI' | 'CARD' | 'MIXED';
  onChangePaymentMode: (val: 'CASH' | 'UPI' | 'CARD' | 'MIXED') => void;
  roughEstimateTotal?: number;
  billingNotes: string;
  onChangeBillingNotes: (val: string) => void;
}

const QUICK_ADD_PRESETS: Array<{ label: string; category: ShopBillingLineItem['category'] }> = [
  { label: 'Blouse Design', category: 'DESIGN' },
  { label: 'Shop Lining Material', category: 'MATERIAL' },
  { label: 'Embroidery Work', category: 'EMBROIDERY' },
  { label: 'Piping / Tassels', category: 'EXTRA' },
  { label: 'Falls / Pico Extra', category: 'EXTRA' },
];

const CATEGORY_SECTIONS: Array<{
  key: ShopBillingLineItem['category'];
  title: string;
  badgeClass: string;
  headerBg: string;
  defaultPlaceholder: string;
}> = [
  {
    key: 'GARMENT',
    title: 'Garments & Design Groups',
    badgeClass: 'bg-[#FAF4EB] text-[#5A4B32] border-[#D6B66B]/60',
    headerBg: 'bg-[#FAF4E4] text-[#5A4B32]',
    defaultPlaceholder: 'e.g. Blouse Group 01, Kurti...',
  },
  {
    key: 'DESIGN',
    title: 'Designs & Neck Work',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
    headerBg: 'bg-purple-50 text-purple-900',
    defaultPlaceholder: 'e.g. Boat Neck Design, Princess Cut Extra...',
  },
  {
    key: 'MATERIAL',
    title: 'Lining & Shop Materials',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    headerBg: 'bg-sky-50 text-sky-900',
    defaultPlaceholder: 'e.g. Cotton Shop Lining, Satin Cloth...',
  },
  {
    key: 'EMBROIDERY',
    title: 'Embroidery & Maggam Work',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    headerBg: 'bg-rose-50 text-rose-900',
    defaultPlaceholder: 'e.g. Aari Embroidery, Maggam Sleeve Work...',
  },
  {
    key: 'EXTRA',
    title: 'Extras & Finishing',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    headerBg: 'bg-amber-50 text-amber-900',
    defaultPlaceholder: 'e.g. Piping, Tassels, Falls & Pico...',
  },
];

const CATEGORY_BADGE: Record<ShopBillingLineItem['category'], string> = {
  GARMENT: 'bg-[#FAF4EB] text-[#5A4B32] border-[#D6B66B]/60',
  DESIGN: 'bg-purple-50 text-purple-800 border-purple-200',
  MATERIAL: 'bg-sky-50 text-sky-800 border-sky-200',
  EMBROIDERY: 'bg-rose-50 text-rose-800 border-rose-200',
  EXTRA: 'bg-amber-50 text-amber-800 border-amber-200',
};

export const ShopBillingEditor: React.FC<ShopBillingEditorProps> = ({
  mode,
  items,
  onChangeItems,
  discount,
  onChangeDiscount,
  advancePaid,
  onChangeAdvancePaid,
  deliveryPaid,
  onChangeDeliveryPaid,
  paymentMode,
  onChangePaymentMode,
  roughEstimateTotal,
  billingNotes,
  onChangeBillingNotes,
}) => {
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState<ShopBillingLineItem['category']>('EMBROIDERY');
  const [newQty, setNewQty] = useState<string>('1');
  const [newRate, setNewRate] = useState<string>('');

  const subtotal = items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0), 0);
  const safeDiscount = Math.max(0, Number(discount || 0));
  const finalTotal = Math.max(0, subtotal - safeDiscount);
  const safeAdvance = Math.max(0, Number(advancePaid || 0));
  const safeDeliveryPaid = mode === 'FINAL' ? Math.max(0, Number(deliveryPaid || 0)) : 0;
  const totalPaid = safeAdvance + safeDeliveryPaid;
  const balanceDue = Math.max(0, finalTotal - totalPaid);

  const handleAddRow = (preset?: { label: string; category: ShopBillingLineItem['category'] }) => {
    const label = preset ? preset.label : newLabel.trim();
    const category = preset ? preset.category : newCategory;
    if (!label) return;
    const qty = Math.max(1, Number(preset ? 1 : newQty) || 1);
    const unitPrice = Math.max(0, Number(preset ? 0 : newRate) || 0);
    onChangeItems((prev) => [
      ...prev,
      {
        id: `extra-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        category,
        qty,
        unitPrice,
        total: qty * unitPrice,
      },
    ]);
    if (!preset) {
      setNewLabel('');
      setNewQty('1');
      setNewRate('');
    }
  };

  const updateRow = (id: string, patch: Partial<ShopBillingLineItem>) => {
    onChangeItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const nextQty = patch.qty !== undefined ? Math.max(0, Number(patch.qty) || 0) : it.qty;
        const nextRate = patch.unitPrice !== undefined ? Math.max(0, Number(patch.unitPrice) || 0) : it.unitPrice;
        return {
          ...it,
          ...patch,
          qty: nextQty,
          unitPrice: nextRate,
          total: nextQty * nextRate,
        };
      })
    );
  };

  const removeRow = (id: string) => {
    onChangeItems((prev) => prev.filter((it) => it.id !== id));
  };

  return (
    <div className="bg-white rounded-[14px] border-2 border-[#EFE8D8] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8D8] pb-3">
        <div>
          <h2 className="text-base font-black uppercase tracking-wider text-[#080808] flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-[#8F702E]" />
            <span>
              {mode === 'ESTIMATE'
                ? 'Category-Wise Billing (Rough Estimate)'
                : 'Category-Wise Final Delivery Billing'}
            </span>
          </h2>
          <p className="text-xs font-semibold text-[#5A4B32]">
            Price each garment category group, design work, lining material, embroidery &amp; extras separately (Qty × Rate auto-calculates per category).
          </p>
        </div>
        {mode === 'FINAL' && typeof roughEstimateTotal === 'number' && roughEstimateTotal > 0 && (
          <div className="px-3 py-1.5 rounded-[8px] bg-amber-50 border border-amber-300 text-xs font-extrabold text-amber-900">
            Intake Rough Estimate: ₹{Math.round(roughEstimateTotal).toLocaleString('en-IN')}
          </div>
        )}
      </div>

      {mode === 'ESTIMATE' && (
        <div className="p-3 rounded-[10px] bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>
            <strong>Rough Estimate Note (prints on bill):</strong> This is a rough calculation only. Final billing will be confirmed &amp; modified in the Delivery Section based on actual designs, embroidery, shop lining materials, and work completed.
          </span>
        </div>
      )}

      {/* Category-Wise Grouped Price-per-Piece Table */}
      <div className="overflow-x-auto border border-[#EFE8D8] rounded-[10px]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#080808] text-[#D6B66B] uppercase text-[11px] font-extrabold">
              <th className="py-2.5 px-3">Category / Item / Work</th>
              <th className="py-2.5 px-3 w-28">Category</th>
              <th className="py-2.5 px-3 w-24 text-center">Qty / Count</th>
              <th className="py-2.5 px-3 w-32 text-right">Rate / Piece (₹)</th>
              <th className="py-2.5 px-3 w-28 text-right">Total (₹)</th>
              <th className="py-2.5 px-2 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-5 text-center text-xs font-semibold text-[#7A7165]">
                  Select dresses / design groups above or add Design / Lining / Embroidery charges below.
                </td>
              </tr>
            ) : (
              CATEGORY_SECTIONS.map((sec) => {
                const catRows = items.filter((it) => it.category === sec.key);
                if (catRows.length === 0) return null;
                const catSubtotal = catRows.reduce(
                  (s, r) => s + Number(r.qty || 0) * Number(r.unitPrice || 0),
                  0
                );
                const catQty = catRows.reduce((s, r) => s + Number(r.qty || 0), 0);
                return (
                  <React.Fragment key={sec.key}>
                    <tr className={`${sec.headerBg} border-t border-[#D6B66B]/40`}>
                      <td colSpan={4} className="py-1.5 px-3 text-[11px] font-black uppercase tracking-wider">
                        {sec.title} ({catRows.length} {catRows.length === 1 ? 'line' : 'lines'} · {catQty} qty)
                      </td>
                      <td className="py-1.5 px-3 text-right text-xs font-black whitespace-nowrap">
                        ₹{Math.round(catSubtotal).toLocaleString('en-IN')}
                      </td>
                      <td className="py-1.5 px-2 text-center">
                        <button
                          type="button"
                          title={`Add row in ${sec.title}`}
                          onClick={() =>
                            handleAddRow({
                              label:
                                sec.key === 'GARMENT'
                                  ? 'Additional Garment'
                                  : sec.key === 'DESIGN'
                                    ? 'Blouse / Kurti Design'
                                    : sec.key === 'MATERIAL'
                                      ? 'Shop Lining Material'
                                      : sec.key === 'EMBROIDERY'
                                        ? 'Embroidery Work'
                                        : 'Extra Finishing',
                              category: sec.key,
                            })
                          }
                          className="w-6 h-6 rounded bg-white/80 hover:bg-white border border-current/25 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                    {catRows.map((it) => {
                      const rowTotal = Number(it.qty || 0) * Number(it.unitPrice || 0);
                      return (
                        <tr key={it.id} className="hover:bg-[#FFFDF7]">
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={it.label}
                              onChange={(e) => updateRow(it.id, { label: e.target.value })}
                              className="w-full h-9 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-extrabold text-[#080808]"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <select
                              value={it.category}
                              onChange={(e) =>
                                updateRow(it.id, { category: e.target.value as ShopBillingLineItem['category'] })
                              }
                              className={`h-8 px-1.5 rounded text-[10px] font-extrabold border cursor-pointer ${CATEGORY_BADGE[it.category]}`}
                            >
                              <option value="GARMENT">GARMENT</option>
                              <option value="DESIGN">DESIGN</option>
                              <option value="MATERIAL">MATERIAL</option>
                              <option value="EMBROIDERY">EMBROIDERY</option>
                              <option value="EXTRA">EXTRA</option>
                            </select>
                          </td>
                          <td className="py-2 px-3 text-center">
                            <input
                              type="number"
                              min={0}
                              value={it.qty}
                              onChange={(e) => updateRow(it.id, { qty: Number(e.target.value) })}
                              className="w-20 h-9 px-2 text-center rounded-[7px] border border-[#D6B66B]/70 bg-white text-sm font-black text-[#080808]"
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              min={0}
                              placeholder="0"
                              value={it.unitPrice || ''}
                              onChange={(e) => updateRow(it.id, { unitPrice: Number(e.target.value) })}
                              className="w-28 h-9 px-2.5 text-right rounded-[7px] border border-[#D6B66B]/70 bg-white text-sm font-black text-[#080808]"
                            />
                          </td>
                          <td className="py-2 px-3 text-right text-sm font-black text-[#080808] whitespace-nowrap">
                            ₹{Math.round(rowTotal).toLocaleString('en-IN')}
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeRow(it.id)}
                              className="w-8 h-8 rounded-[7px] bg-rose-50 hover:bg-rose-100 text-rose-700 inline-flex items-center justify-center cursor-pointer"
                              title="Remove line"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Category-Wise Subtotal Pills */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORY_SECTIONS.map((sec) => {
            const catTotal = items
              .filter((it) => it.category === sec.key)
              .reduce((s, r) => s + Number(r.qty || 0) * Number(r.unitPrice || 0), 0);
            if (catTotal <= 0) return null;
            return (
              <span
                key={sec.key}
                className={`px-2.5 py-1 rounded-[7px] border text-[11px] font-black ${sec.badgeClass}`}
              >
                {sec.title}: ₹{Math.round(catTotal).toLocaleString('en-IN')}
              </span>
            );
          })}
        </div>
      )}

      {/* Quick-Add Presets + Manual Extra Work Row (e.g. Embroidery x 3 x 1000 = 3000) */}
      <div className="p-3.5 rounded-[10px] bg-[#FFFDF7] border border-[#D6B66B]/60 space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-black uppercase text-[#5A4B32] inline-flex items-center gap-1 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-[#8F702E]" /> Quick Add:
          </span>
          {QUICK_ADD_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => handleAddRow(p)}
              className="px-2.5 py-1 rounded-[7px] bg-white hover:bg-[#FAF4EB] border border-[#D6B66B] text-[11px] font-extrabold text-[#080808] cursor-pointer"
            >
              + {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
          <div className="sm:col-span-4">
            <label className="block text-[10px] font-extrabold uppercase text-[#5A4B32] mb-1">
              Manual Work / Material Name
            </label>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddRow();
                }
              }}
              placeholder="e.g. Embroidery, Designer Neck, Shop Lining..."
              className="w-full h-10 px-3 rounded-[8px] border border-[#D6B66B]/70 bg-white text-xs font-bold text-[#080808]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-extrabold uppercase text-[#5A4B32] mb-1">Category</label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as ShopBillingLineItem['category'])}
              className="w-full h-10 px-2 rounded-[8px] border border-[#D6B66B]/70 bg-white text-xs font-bold text-[#080808]"
            >
              <option value="EMBROIDERY">Embroidery</option>
              <option value="DESIGN">Blouse Design</option>
              <option value="MATERIAL">Shop Lining / Material</option>
              <option value="EXTRA">Extra Work</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-extrabold uppercase text-[#5A4B32] mb-1">Count / Qty</label>
            <input
              type="number"
              min={1}
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
              className="w-full h-10 px-2.5 rounded-[8px] border border-[#D6B66B]/70 bg-white text-xs font-black text-center text-[#080808]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-extrabold uppercase text-[#5A4B32] mb-1">Rate (₹)</label>
            <input
              type="number"
              min={0}
              value={newRate}
              onChange={(e) => setNewRate(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddRow();
                }
              }}
              placeholder="1000"
              className="w-full h-10 px-2.5 rounded-[8px] border border-[#D6B66B]/70 bg-white text-xs font-black text-right text-[#080808]"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={() => handleAddRow()}
              className="w-full h-10 px-3 rounded-[8px] bg-[#080808] hover:bg-[#1f1c16] text-[#D6B66B] text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </div>

      {/* Totals, Advance Paid & Remaining Balance */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
        <div>
          <label className="block text-[11px] font-extrabold uppercase text-[#4A3E2D] mb-1">
            Advance Paid (₹)
          </label>
          <input
            type="number"
            min={0}
            value={advancePaid || ''}
            onChange={(e) => onChangeAdvancePaid(Math.max(0, Number(e.target.value) || 0))}
            placeholder="0"
            className="w-full h-11 px-3 rounded-[8px] border-2 border-emerald-400 bg-emerald-50/40 text-base font-black text-emerald-900"
          />
        </div>

        {mode === 'FINAL' && (
          <div>
            <label className="block text-[11px] font-extrabold uppercase text-[#4A3E2D] mb-1">
              Paid at Delivery (₹)
            </label>
            <input
              type="number"
              min={0}
              value={deliveryPaid || ''}
              onChange={(e) => onChangeDeliveryPaid(Math.max(0, Number(e.target.value) || 0))}
              placeholder="0"
              className="w-full h-11 px-3 rounded-[8px] border-2 border-sky-400 bg-sky-50/40 text-base font-black text-sky-900"
            />
          </div>
        )}

        <div>
          <label className="block text-[11px] font-extrabold uppercase text-[#4A3E2D] mb-1">
            Discount (₹)
          </label>
          <input
            type="number"
            min={0}
            value={discount || ''}
            onChange={(e) => onChangeDiscount(Math.max(0, Number(e.target.value) || 0))}
            placeholder="0"
            className="w-full h-11 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-base font-black text-[#080808]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-extrabold uppercase text-[#4A3E2D] mb-1">
            Payment Mode
          </label>
          <select
            value={paymentMode}
            onChange={(e) => onChangePaymentMode(e.target.value as any)}
            className="w-full h-11 px-3 rounded-[8px] border border-[#D6B66B]/70 bg-[#FFFDF7] text-sm font-extrabold text-[#080808]"
          >
            <option value="CASH">Cash</option>
            <option value="UPI">UPI / GPay</option>
            <option value="CARD">Card</option>
            <option value="MIXED">Mixed</option>
          </select>
        </div>
      </div>

      {/* Live Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-[10px] bg-[#080808] text-white">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#D6B66B]">
            {mode === 'ESTIMATE' ? 'Rough Estimated Total' : 'Final Bill Total'}
          </p>
          <p className="text-2xl font-black mt-0.5">₹{Math.round(finalTotal).toLocaleString('en-IN')}</p>
        </div>
        <div className="p-3.5 rounded-[10px] bg-emerald-50 border border-emerald-300 text-emerald-900">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
            Total Paid (Advance{mode === 'FINAL' ? ' + Delivery' : ''})
          </p>
          <p className="text-2xl font-black mt-0.5">₹{Math.round(totalPaid).toLocaleString('en-IN')}</p>
        </div>
        <div
          className={`p-3.5 rounded-[10px] border ${
            balanceDue > 0
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-emerald-50 border-emerald-300 text-emerald-900'
          }`}
        >
          <p className="text-[10px] font-extrabold uppercase tracking-wider">
            {mode === 'ESTIMATE' ? 'Estimated Balance Due' : 'Remaining Balance to Collect'}
          </p>
          <p className="text-2xl font-black mt-0.5">₹{Math.round(balanceDue).toLocaleString('en-IN')}</p>
        </div>
      </div>

      {mode === 'FINAL' && (
        <div>
          <label className="block text-[11px] font-extrabold uppercase text-[#4A3E2D] mb-1">
            Final Billing Note (Optional)
          </label>
          <input
            type="text"
            value={billingNotes}
            onChange={(e) => onChangeBillingNotes(e.target.value)}
            placeholder="e.g. Added bridal maggam work + 2m shop lining..."
            className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-bold text-[#080808]"
          />
        </div>
      )}
    </div>
  );
};
