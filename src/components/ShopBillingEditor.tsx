import React, { useEffect, useState } from 'react';
import { Plus, Trash2, IndianRupee, Sparkles, AlertCircle, Search, Barcode, Database, CheckCircle2 } from 'lucide-react';
import { shopApi, type ShopBillingLineItem, type ShopMaterialCatalogItem } from '../services/shopApi';

interface ShopBillingEditorProps {
  mode: 'ESTIMATE' | 'FINAL';
  section?: 'BLOUSE' | 'CHUDIDAR';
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

const BLOUSE_QUICK_ADD_PRESETS: Array<{ label: string; category: ShopBillingLineItem['category'] }> = [
  { label: 'Blouse Design', category: 'DESIGN' },
  { label: 'Shop Lining Material', category: 'MATERIAL' },
  { label: 'Embroidery Work', category: 'EMBROIDERY' },
  { label: 'Piping / Tassels', category: 'EXTRA' },
  { label: 'Falls / Pico Extra', category: 'EXTRA' },
];

const KURTI_QUICK_ADD_PRESETS: Array<{ label: string; category: ShopBillingLineItem['category'] }> = [
  { label: 'Kurti Set (Top, Bottom & Shawl)', category: 'GARMENT' },
  { label: 'Top', category: 'GARMENT' },
  { label: 'Bottom', category: 'GARMENT' },
  { label: 'Neck Design', category: 'DESIGN' },
  { label: 'Shop Lining Material', category: 'MATERIAL' },
  { label: 'Embroidery Work', category: 'EMBROIDERY' },
  { label: 'Piping / Tassels', category: 'EXTRA' },
];

/**
 * Builds auto-synced GARMENT billing rows from selected intake dress items.
 * - In BLOUSE section (billing only): Saree combines Falls & Zigzag as one row.
 * - In CHUDIDAR / KURTI section (billing only): matching Top + Bottom + Dupatta/Shawl
 *   combine into "Kurti Set (Top, Bottom & Shawl)", while any leftover Top, Bottom,
 *   or Shawl / Dupatta appear as separate rows.
 */
export function buildGarmentBillingRows(
  selectedGarments: Array<{ label: string; quantity: number }>,
  section: 'BLOUSE' | 'CHUDIDAR',
  existingRows: ShopBillingLineItem[] = []
): ShopBillingLineItem[] {
  const rateById = new Map<string, number>();
  const rateByLabel = new Map<string, number>();
  for (const row of existingRows) {
    rateById.set(row.id, row.unitPrice);
    rateByLabel.set(row.label.toLowerCase(), row.unitPrice);
  }

  const makeRow = (displayLabel: string, qty: number): ShopBillingLineItem => {
    const rowId = `garment-${displayLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const rate = rateById.get(rowId) ?? rateByLabel.get(displayLabel.toLowerCase()) ?? 0;
    return {
      id: rowId,
      label: displayLabel,
      category: 'GARMENT',
      qty,
      unitPrice: rate,
      total: qty * rate,
    };
  };

  const garmentRows: ShopBillingLineItem[] = [];

  if (section === 'CHUDIDAR') {
    let topQty = 0;
    let bottomQty = 0;
    let shawlQty = 0;
    const otherItems: Array<{ label: string; quantity: number }> = [];

    for (const g of selectedGarments) {
      const q = Math.max(0, Number(g.quantity || 0));
      if (q <= 0) continue;
      const lower = g.label.trim().toLowerCase();
      if (lower === 'top') topQty += q;
      else if (lower === 'bottom') bottomQty += q;
      else if (lower === 'dupatta' || lower === 'shawl' || lower === 'shawl / dupatta') shawlQty += q;
      else otherItems.push({ label: g.label, quantity: q });
    }

    const kurtiSetQty = Math.min(topQty, bottomQty, shawlQty);
    const remTop = topQty - kurtiSetQty;
    const remBottom = bottomQty - kurtiSetQty;
    const remShawl = shawlQty - kurtiSetQty;

    if (kurtiSetQty > 0) {
      garmentRows.push(makeRow('Kurti Set (Top, Bottom & Shawl)', kurtiSetQty));
    }
    if (remTop > 0) {
      garmentRows.push(makeRow('Top', remTop));
    }
    if (remBottom > 0) {
      garmentRows.push(makeRow('Bottom', remBottom));
    }
    if (remShawl > 0) {
      garmentRows.push(makeRow('Shawl / Dupatta', remShawl));
    }
    for (const o of otherItems) {
      garmentRows.push(makeRow(o.label, o.quantity));
    }
    return garmentRows;
  }

  const hasSareeInOrder = selectedGarments.some((g) => g.label.toLowerCase() === 'saree' && g.quantity > 0);
  for (const g of selectedGarments) {
    if (g.quantity <= 0) continue;
    const lowerLbl = g.label.toLowerCase();
    // In Billing ONLY: Sarees come along with Falls & Zigzag as one combined billing row
    if (hasSareeInOrder && (lowerLbl === 'falls' || lowerLbl === 'zigzag')) {
      continue;
    }
    const displayLabel = lowerLbl === 'saree' ? 'Saree (Falls & Zigzag)' : g.label;
    garmentRows.push(makeRow(displayLabel, g.quantity));
  }
  return garmentRows;
}

const CATEGORY_BADGE: Record<ShopBillingLineItem['category'], string> = {
  GARMENT: 'bg-[#FAF4EB] text-[#5A4B32] border-[#D6B66B]/60',
  DESIGN: 'bg-purple-50 text-purple-800 border-purple-200',
  MATERIAL: 'bg-sky-50 text-sky-800 border-sky-200',
  EMBROIDERY: 'bg-rose-50 text-rose-800 border-rose-200',
  EXTRA: 'bg-amber-50 text-amber-800 border-amber-200',
};

export const ShopBillingEditor: React.FC<ShopBillingEditorProps> = ({
  mode,
  section = 'BLOUSE',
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
  const [newCategory, setNewCategory] = useState<ShopBillingLineItem['category']>('MATERIAL');
  const [newUnit, setNewUnit] = useState<'pc' | 'mtr'>('mtr');
  const [newQty, setNewQty] = useState<string>('1');
  const [newRate, setNewRate] = useState<string>('');
  const [newBarcode, setNewBarcode] = useState<string>('');

  // Saved DB Materials / Products List & Barcode Scanner Lookup
  const [savedMaterials, setSavedMaterials] = useState<ShopMaterialCatalogItem[]>([]);
  const [materialSearch, setMaterialSearch] = useState('');
  const [showMaterialDropdown, setShowMaterialDropdown] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    shopApi
      .listMaterials()
      .then((res) => {
        if (alive && res?.ok && Array.isArray(res.materials)) {
          setSavedMaterials(res.materials);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const addSavedMaterialToBill = (mat: ShopMaterialCatalogItem) => {
    onChangeItems((prev) => {
      const existingIdx = prev.findIndex(
        (it) =>
          (mat.barcode && it.barcode && it.barcode.toUpperCase() === mat.barcode.toUpperCase()) ||
          it.label.trim().toLowerCase() === mat.name.trim().toLowerCase()
      );
      if (existingIdx >= 0) {
        return prev.map((it, i) => {
          if (i !== existingIdx) return it;
          const nextQty = Math.round((Number(it.qty || 0) + 1) * 1000) / 1000;
          const nextRate = Number(it.unitPrice || 0) > 0 ? Number(it.unitPrice) : Number(mat.defaultRate || 0);
          return {
            ...it,
            qty: nextQty,
            unitPrice: nextRate,
            total: Math.round(nextQty * nextRate * 100) / 100,
          };
        });
      }
      const rate = Math.max(0, Number(mat.defaultRate || 0));
      const resolvedUnit: 'pc' | 'mtr' =
        mat.unit === 'mtr' || mat.unit === 'pc'
          ? mat.unit
          : mat.category === 'MATERIAL'
            ? 'mtr'
            : 'pc';
      return [
        ...prev,
        {
          id: `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: mat.name,
          category: mat.category || 'MATERIAL',
          unit: resolvedUnit,
          qty: 1,
          unitPrice: rate,
          total: rate,
          barcode: mat.barcode,
        },
      ];
    });
    setMaterialSearch('');
    setShowMaterialDropdown(false);
    const unitTag = (mat.unit || (mat.category === 'MATERIAL' ? 'mtr' : 'pc')) === 'mtr' ? '/mtr' : '/pc';
    setScanFeedback(`Added "${mat.name}" (₹${Number(mat.defaultRate || 0).toLocaleString('en-IN')}${unitTag}) from saved list`);
    setTimeout(() => setScanFeedback(null), 3000);
    // Refresh usage count in DB asynchronously
    shopApi
      .upsertMaterial({
        name: mat.name,
        category: mat.category,
        unit: mat.unit,
        defaultRate: mat.defaultRate,
        barcode: mat.barcode,
      })
      .then((res) => {
        if (res?.ok && Array.isArray(res.materials)) setSavedMaterials(res.materials);
      })
      .catch(() => {});
  };

  const handleMaterialSearchEnter = () => {
    const q = materialSearch.trim();
    if (!q) return;
    const qLower = q.toLowerCase();
    // 1. Exact barcode match (for USB/Bluetooth barcode scanners)
    const exactBarcode = savedMaterials.find((m) => m.barcode.toLowerCase() === qLower);
    if (exactBarcode) {
      addSavedMaterialToBill(exactBarcode);
      return;
    }
    // 2. Exact name match
    const exactName = savedMaterials.find((m) => m.name.toLowerCase() === qLower);
    if (exactName) {
      addSavedMaterialToBill(exactName);
      return;
    }
    // 3. Single filtered match
    const matches = savedMaterials.filter(
      (m) => m.name.toLowerCase().includes(qLower) || m.barcode.toLowerCase().includes(qLower)
    );
    if (matches.length === 1) {
      addSavedMaterialToBill(matches[0]);
      return;
    }
    // 4. Not found yet — prefill manual add box so staff can enter rate once and save to DB!
    if (/^[A-Z0-9_-]{4,}$/i.test(q) && /\d/.test(q)) {
      setNewBarcode(q.toUpperCase());
      setScanFeedback(`New barcode "${q.toUpperCase()}" — enter Name & Rate below to save in database for future scans.`);
    } else {
      setNewLabel(q);
      setScanFeedback(`"${q}" is not in saved list yet — enter Rate below and click + Add to save it in database.`);
    }
    setShowMaterialDropdown(false);
  };

  const filteredSavedMaterials = savedMaterials.filter((m) => {
    const q = materialSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.barcode.toLowerCase().includes(q) ||
      m.category.toLowerCase().includes(q)
    );
  });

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
    const rawQty = Number(preset ? 1 : newQty);
    const qty = Number.isFinite(rawQty) && rawQty > 0 ? Math.round(rawQty * 1000) / 1000 : 1;
    const unitPrice = Math.max(0, Number(preset ? 0 : newRate) || 0);
    const unit: 'pc' | 'mtr' = preset ? (category === 'MATERIAL' ? 'mtr' : 'pc') : newUnit;
    const barcode = preset ? undefined : newBarcode.trim().toUpperCase() || undefined;
    const lineTotal = Math.round(qty * unitPrice * 100) / 100;
    onChangeItems((prev) => [
      ...prev,
      {
        id: `extra-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        category,
        unit,
        qty,
        unitPrice,
        total: lineTotal,
        barcode,
      },
    ]);
    if (!preset) {
      // Automatically persist newly added material/product in MariaDB for future customers
      shopApi
        .upsertMaterial({
          name: label,
          category,
          unit,
          defaultRate: unitPrice,
          barcode,
        })
        .then((res) => {
          if (res?.ok && Array.isArray(res.materials)) {
            setSavedMaterials(res.materials);
            setScanFeedback(
              `Saved "${label}"${res.material?.barcode ? ` (${res.material.barcode})` : ''} @ ₹${unitPrice}/${unit} to database!`
            );
            setTimeout(() => setScanFeedback(null), 3500);
          }
        })
        .catch(() => {});
      setNewLabel('');
      setNewQty('1');
      setNewRate('');
      setNewBarcode('');
    }
  };

  const updateRow = (id: string, patch: Partial<ShopBillingLineItem>) => {
    onChangeItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const nextQty =
          patch.qty !== undefined
            ? Math.max(0, Math.round((Number(patch.qty) || 0) * 1000) / 1000)
            : it.qty;
        const nextRate = patch.unitPrice !== undefined ? Math.max(0, Number(patch.unitPrice) || 0) : it.unitPrice;
        return {
          ...it,
          ...patch,
          qty: nextQty,
          unitPrice: nextRate,
          total: Math.round(nextQty * nextRate * 100) / 100,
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
                ? '4. Simple Billing (Rough Estimate)'
                : 'Final Delivery Billing (Modify Prices & Settle)'}
            </span>
          </h2>
          <p className="text-xs font-semibold text-[#5A4B32]">
            Enter price per piece (Qty × Rate auto-calculates). Add Blouse Designs, Shop Lining, Embroidery, or extra works below.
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

      {/* Saved Shop Materials / Products Picker + Barcode Scanner Input */}
      <div className="p-3.5 rounded-[10px] bg-[#FAF4EB] border-2 border-[#D6B66B]/80 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-[#080808] inline-flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-[#8F702E]" />
            <span>Shop Materials &amp; Products History ({savedMaterials.length} saved in DB)</span>
          </span>
          <span className="text-[10.5px] font-bold text-[#5A4B32] inline-flex items-center gap-1">
            <Barcode className="w-3.5 h-3.5 text-[#8F702E]" />
            <span>Choose from list or scan barcode + Enter</span>
          </span>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#8F702E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={materialSearch}
            onFocus={() => setShowMaterialDropdown(true)}
            onBlur={() => setTimeout(() => setShowMaterialDropdown(false), 180)}
            onChange={(e) => {
              setMaterialSearch(e.target.value);
              setShowMaterialDropdown(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleMaterialSearchEnter();
              }
            }}
            placeholder="Search saved material/product (e.g. Cotton Lining, Falls, Lace) or scan barcode..."
            className="w-full h-10 pl-9 pr-3 rounded-[8px] border border-[#D6B66B] bg-white text-xs font-bold text-[#080808] focus:outline-none focus:ring-2 focus:ring-[#D6B66B]/40"
          />

          {showMaterialDropdown && filteredSavedMaterials.length > 0 && (
            <div className="absolute z-30 left-0 right-0 mt-1 max-h-60 overflow-y-auto rounded-[10px] border border-[#D6B66B] bg-white shadow-xl divide-y divide-[#EFE8D8]">
              {filteredSavedMaterials.slice(0, 25).map((mat) => (
                <div
                  key={mat.id}
                  className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#FFFDF7]"
                >
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      addSavedMaterialToBill(mat);
                    }}
                    className="flex-1 text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#080808] truncate">{mat.name}</p>
                      <p className="text-[10px] font-semibold text-[#5A4B32]">
                        <span className="font-mono">{mat.barcode}</span> · {mat.category} · Used {mat.usageCount}×
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#FAF4EB] border border-[#D6B66B]/60 text-xs font-black text-[#080808] shrink-0">
                      ₹{Number(mat.defaultRate || 0).toLocaleString('en-IN')}/{(mat.unit || (mat.category === 'MATERIAL' ? 'mtr' : 'pc'))}
                    </span>
                  </button>
                  <button
                    type="button"
                    title="Delete from saved list"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      shopApi
                        .deleteMaterial(mat.id)
                        .then((r) => {
                          if (r?.ok && Array.isArray(r.materials)) setSavedMaterials(r.materials);
                        })
                        .catch(() => {});
                    }}
                    className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {savedMaterials.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-extrabold uppercase text-[#5A4B32] mr-0.5">Recent / Popular:</span>
            {savedMaterials.slice(0, 8).map((mat) => (
              <button
                key={mat.id}
                type="button"
                onClick={() => addSavedMaterialToBill(mat)}
                className="px-2.5 py-1 rounded-[7px] bg-white hover:bg-[#080808] hover:text-[#E8CC86] border border-[#D6B66B]/80 text-[11px] font-bold text-[#080808] cursor-pointer transition-colors"
              >
                + {mat.name} {mat.defaultRate > 0 ? `(₹${Math.round(mat.defaultRate)})` : ''}
              </button>
            ))}
          </div>
        )}

        {scanFeedback && (
          <p role="status" aria-live="polite" className="text-[11px] font-bold text-emerald-800 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>{scanFeedback}</span>
          </p>
        )}
      </div>

      {/* Itemized Price-per-Piece Table */}
      <div className="overflow-x-auto border border-[#EFE8D8] rounded-[10px]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#080808] text-[#D6B66B] uppercase text-[11px] font-extrabold">
              <th className="py-2.5 px-3">Item / Work</th>
              <th className="py-2.5 px-3 w-28">Type</th>
              <th className="py-2.5 px-3 w-36 text-center">Qty / Meters</th>
              <th className="py-2.5 px-3 w-32 text-right">Rate / Unit (₹)</th>
              <th className="py-2.5 px-3 w-28 text-right">Total (₹)</th>
              <th className="py-2.5 px-2 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-5 text-center text-xs font-semibold text-[#7A7165]">
                  Select dresses above or add Design / Lining / Embroidery charges below.
                </td>
              </tr>
            ) : (
              items.map((it) => {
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
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold border ${CATEGORY_BADGE[it.category]}`}
                      >
                        {it.category}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min={0}
                          value={it.qty}
                          onChange={(e) => updateRow(it.id, { qty: Number(e.target.value) })}
                          className="w-20 h-9 px-2 text-center rounded-[7px] border border-[#D6B66B]/70 bg-white text-sm font-black text-[#080808]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateRow(it.id, {
                              unit: (it.unit || (it.category === 'MATERIAL' ? 'mtr' : 'pc')) === 'mtr' ? 'pc' : 'mtr',
                            })
                          }
                          title="Click to switch between Piece (pc) and Meter (mtr)"
                          className="h-9 px-2 rounded-[7px] border border-[#EFE8D8] bg-[#FAF4EB] hover:border-[#D6B66B] text-[10px] font-black uppercase text-[#5A4B32] cursor-pointer"
                        >
                          {it.unit || (it.category === 'MATERIAL' ? 'mtr' : 'pc')}
                        </button>
                      </div>
                      {(it.unit === 'mtr' || (!it.unit && it.category === 'MATERIAL')) && (
                        <div className="flex flex-wrap justify-center gap-1 mt-1">
                          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => updateRow(it.id, { qty: m, unit: 'mtr' })}
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold border cursor-pointer ${
                                Number(it.qty) === m
                                  ? 'bg-[#080808] text-[#E8CC86] border-[#080808]'
                                  : 'bg-white text-[#5A4B32] border-[#EFE8D8] hover:border-[#D6B66B]'
                              }`}
                            >
                              {m}m
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min={0}
                        placeholder="0"
                        value={it.unitPrice || ''}
                        onChange={(e) => updateRow(it.id, { unitPrice: Number(e.target.value) })}
                        className="w-28 h-9 px-2.5 text-right rounded-[7px] border border-[#D6B66B]/70 bg-white text-sm font-black text-[#080808]"
                      />
                      <span className="block text-[9.5px] font-bold text-[#7A7165] mt-0.5">
                        per {(it.unit || (it.category === 'MATERIAL' ? 'mtr' : 'pc')) === 'mtr' ? 'meter' : 'piece'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right text-sm font-black text-[#080808] whitespace-nowrap">
                      ₹{(Math.round(rowTotal * 100) / 100).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 px-2 text-center">
                      {(it.category !== 'GARMENT' || !it.id.startsWith('garment-')) && (
                        <button
                          type="button"
                          onClick={() => removeRow(it.id)}
                          className="w-8 h-8 rounded-[7px] bg-rose-50 hover:bg-rose-100 text-rose-700 inline-flex items-center justify-center cursor-pointer"
                          title="Remove line"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Quick-Add Presets + Manual Extra Work Row (e.g. Embroidery x 3 x 1000 = 3000) */}
      <div className="p-3.5 rounded-[10px] bg-[#FFFDF7] border border-[#D6B66B]/60 space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-black uppercase text-[#5A4B32] inline-flex items-center gap-1 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-[#8F702E]" /> Quick Add:
          </span>
          {(section === 'CHUDIDAR' ? KURTI_QUICK_ADD_PRESETS : BLOUSE_QUICK_ADD_PRESETS).map((p) => (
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
          <div className="sm:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase text-[#5A4B32] mb-1">
              Material / Product / Work Name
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
              placeholder="e.g. Cotton Lining, Falls, Lace..."
              className="w-full h-10 px-3 rounded-[8px] border border-[#D6B66B]/70 bg-white text-xs font-bold text-[#080808]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-extrabold uppercase text-[#5A4B32] mb-1">Barcode (Optional)</label>
            <input
              type="text"
              value={newBarcode}
              onChange={(e) => setNewBarcode(e.target.value)}
              placeholder="Auto MAT-1001"
              className="w-full h-10 px-2.5 rounded-[8px] border border-[#D6B66B]/70 bg-white text-xs font-mono font-bold text-[#080808]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-extrabold uppercase text-[#5A4B32] mb-1">Category</label>
            <select
              value={newCategory}
              onChange={(e) => {
                const nextCat = e.target.value as ShopBillingLineItem['category'];
                setNewCategory(nextCat);
                setNewUnit(nextCat === 'MATERIAL' ? 'mtr' : 'pc');
              }}
              className="w-full h-10 px-2 rounded-[8px] border border-[#D6B66B]/70 bg-white text-xs font-bold text-[#080808]"
            >
              <option value="MATERIAL">Shop Material / Product</option>
              <option value="GARMENT">Garment / Set</option>
              <option value="EMBROIDERY">Embroidery</option>
              <option value="DESIGN">{section === 'CHUDIDAR' ? 'Neck / Kurti Design' : 'Blouse Design'}</option>
              <option value="EXTRA">Extra Work</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-extrabold uppercase text-[#5A4B32] mb-1">
              Qty ({newUnit === 'mtr' ? 'Meters' : 'Pcs'})
            </label>
            <div className="flex gap-1">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0.05}
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                placeholder={newUnit === 'mtr' ? '1.5' : '1'}
                className="w-full h-10 px-2 rounded-[8px] border border-[#D6B66B]/70 bg-white text-xs font-black text-center text-[#080808]"
              />
              <select
                aria-label="Unit"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value as 'pc' | 'mtr')}
                className="h-10 px-1.5 rounded-[8px] border border-[#D6B66B]/70 bg-[#FAF4EB] text-[11px] font-extrabold text-[#080808]"
              >
                <option value="mtr">mtr</option>
                <option value="pc">pc</option>
              </select>
            </div>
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
