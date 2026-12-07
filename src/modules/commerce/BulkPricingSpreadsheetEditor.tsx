import React, { useState, useEffect, useCallback } from 'react';
import { Save, Loader2, RefreshCw, AlertTriangle, CheckCircle2, Plus } from 'lucide-react';

interface VariantDraft {
  sku: string;
  size: string;
  color: string;
  stock: number;
  priceAdjustment: number;
}

interface ProductPricingRow {
  productId: string;
  sku: string;
  name: string;
  categoryName: string;
  price: number;
  mrp: number | null;
  availability: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'MADE_TO_ORDER';
  customizable: boolean;
  variants: VariantDraft[];
  dirty?: boolean;
}

export const BulkPricingSpreadsheetEditor: React.FC = () => {
  const [rows, setRows] = useState<ProductPricingRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const getHeaders = (): HeadersInit => {
    const token =
      localStorage.getItem('giriraj_commerce_token') ||
      localStorage.getItem('giriraj_staff_token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadSheet = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/commerce/admin/catalog/bulk-pricing', {
        credentials: 'include',
        headers: getHeaders(),
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.ok && Array.isArray(json.products)) {
        setRows(json.products.map((p: any) => ({ ...p, dirty: false })));
      } else {
        setFeedback({ type: 'err', text: json.error || 'Failed to load catalog pricing sheet.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error loading catalog pricing sheet.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSheet();
  }, [loadSheet]);

  const updateRowField = (productId: string, patch: Partial<ProductPricingRow>) => {
    setRows((prev) =>
      prev.map((r) => (r.productId === productId ? { ...r, ...patch, dirty: true } : r))
    );
  };

  const updateVariantField = (
    productId: string,
    variantIdx: number,
    patch: Partial<VariantDraft>
  ) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.productId !== productId) return r;
        const nextVars = r.variants.map((v, i) => (i === variantIdx ? { ...v, ...patch } : v));
        return { ...r, variants: nextVars, dirty: true };
      })
    );
  };

  const addVariantRow = (productId: string) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.productId !== productId) return r;
        const idx = r.variants.length + 1;
        return {
          ...r,
          dirty: true,
          variants: [
            ...r.variants,
            {
              sku: `${r.sku}-V${idx}`.toUpperCase(),
              size: 'M',
              color: 'Standard',
              stock: 0,
              priceAdjustment: 0,
            },
          ],
        };
      })
    );
  };

  const dirtyRows = rows.filter((r) => r.dirty);

  const handleSaveChanges = async () => {
    if (dirtyRows.length === 0) return;
    setFeedback(null);

    for (const r of dirtyRows) {
      if (!Number.isFinite(r.price) || r.price < 0) {
        setFeedback({ type: 'err', text: `${r.sku}: Selling price must be >= 0.` });
        return;
      }
      if (r.price === 0 && r.availability !== 'MADE_TO_ORDER') {
        setFeedback({
          type: 'err',
          text: `${r.sku}: Price ₹0 requires Custom Quote (MADE_TO_ORDER) mode.`,
        });
        return;
      }
      if (r.mrp !== null && (r.mrp < 0 || (r.mrp > 0 && r.mrp < r.price))) {
        setFeedback({
          type: 'err',
          text: `${r.sku}: MRP must be greater than or equal to selling price.`,
        });
        return;
      }
    }

    setSaving(true);
    try {
      const updates = dirtyRows.map((r) => ({
        productId: r.productId,
        price: r.price,
        mrp: r.mrp,
        availability: r.availability,
        customQuote: r.availability === 'MADE_TO_ORDER',
        variants: r.variants.length > 0 ? r.variants : undefined,
      }));
      const res = await fetch('/api/commerce/admin/catalog/bulk-pricing', {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({ updates }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: json.error || 'Failed to save pricing updates.' });
      } else {
        setFeedback({
          type: 'ok',
          text: `Saved ${json.updatedCount} catalog item(s) cleanly and refreshed storefront cache.`,
        });
        await loadSheet();
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error saving bulk pricing changes.' });
    } finally {
      setSaving(false);
    }
  };

  const visibleRows = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.name.toLowerCase().includes(q) ||
      r.sku.toLowerCase().includes(q) ||
      r.categoryName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="bg-white border border-[#D7D1C9] rounded-[10px] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-[#2B211E]">
            Ready-to-Wear Bulk Pricing &amp; Variants Spreadsheet
          </h3>
          <p className="text-xs text-[#706862]">
            Edit selling price, MRP, stock variants, or Custom Quote (Made-to-Order) status inline. Zero-price items are strictly guarded.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter SKU or name..."
            className="h-9 px-3 rounded-[8px] border border-[#D7D1C9] text-xs font-semibold text-[#2B211E] w-48"
          />
          <button
            type="button"
            onClick={() => void loadSheet()}
            disabled={loading}
            className="h-9 px-3 rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB] hover:bg-[#E6E3DD] text-xs font-bold text-[#2B211E] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Reload</span>
          </button>
          <button
            type="button"
            disabled={saving || dirtyRows.length === 0}
            onClick={() => void handleSaveChanges()}
            className="h-9 px-4 rounded-[8px] bg-[#2B211E] hover:bg-[#3B2B25] disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save {dirtyRows.length} Modified</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-[8px] border px-4 py-2.5 text-xs font-bold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="overflow-x-auto border border-[#D7D1C9] rounded-[8px]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F0EFEB] border-b border-[#D7D1C9] text-[#706862] uppercase">
            <tr>
              <th className="px-3 py-2.5">SKU</th>
              <th className="px-3 py-2.5">Product Name</th>
              <th className="px-3 py-2.5">Selling Price (₹)</th>
              <th className="px-3 py-2.5">MRP (₹)</th>
              <th className="px-3 py-2.5">Availability</th>
              <th className="px-3 py-2.5">Custom Quote</th>
              <th className="px-3 py-2.5">Variants / Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D7D1C9]">
            {visibleRows.map((row) => {
              const isExpanded = expandedProductId === row.productId;
              const totalStock = row.variants.reduce((sum, v) => sum + Number(v.stock || 0), 0);
              return (
                <React.Fragment key={row.productId}>
                  <tr className={row.dirty ? 'bg-amber-50/40' : 'hover:bg-[#F0EFEB]'}>
                    <td className="px-3 py-2 font-mono font-bold text-[#2B211E]">{row.sku}</td>
                    <td className="px-3 py-2 font-semibold text-[#2B211E]">
                      <div>{row.name}</div>
                      <span className="text-[10px] text-[#706862]">{row.categoryName}</span>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min="0"
                        value={row.price}
                        onChange={(e) =>
                          updateRowField(row.productId, { price: Number(e.target.value) || 0 })
                        }
                        className="w-24 h-8 px-2 rounded-[6px] border border-[#D7D1C9] font-bold text-[#2B211E]"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min="0"
                        value={row.mrp ?? ''}
                        placeholder="Optional"
                        onChange={(e) =>
                          updateRowField(row.productId, {
                            mrp: e.target.value === '' ? null : Number(e.target.value) || 0,
                          })
                        }
                        className="w-24 h-8 px-2 rounded-[6px] border border-[#D7D1C9] font-semibold text-[#2B211E]"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={row.availability}
                        onChange={(e) =>
                          updateRowField(row.productId, {
                            availability: e.target.value as ProductPricingRow['availability'],
                          })
                        }
                        className="h-8 px-2 rounded-[6px] border border-[#D7D1C9] font-semibold text-[#2B211E]"
                      >
                        <option value="IN_STOCK">IN_STOCK</option>
                        <option value="LOW_STOCK">LOW_STOCK</option>
                        <option value="OUT_OF_STOCK">OUT_OF_STOCK</option>
                        <option value="MADE_TO_ORDER">MADE_TO_ORDER</option>
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={row.availability === 'MADE_TO_ORDER'}
                          onChange={(e) =>
                            updateRowField(row.productId, {
                              availability: e.target.checked ? 'MADE_TO_ORDER' : 'IN_STOCK',
                            })
                          }
                        />
                        <span className="text-[11px] font-semibold text-[#706862]">Quote</span>
                      </label>
                    </td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedProductId(isExpanded ? null : row.productId)
                        }
                        className="px-2.5 py-1 rounded-[6px] border border-[#D7D1C9] bg-[#F0EFEB] hover:bg-[#E6E3DD] text-[11px] font-bold text-[#2B211E] cursor-pointer"
                      >
                        {row.variants.length} var ({totalStock} pcs)
                      </button>
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr className="bg-[#F0EFEB]">
                      <td colSpan={7} className="px-4 py-3">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black uppercase text-[#706862]">
                              Variants for {row.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => addVariantRow(row.productId)}
                              className="px-2.5 py-1 rounded-[6px] bg-[#2B211E] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Size / Colour</span>
                            </button>
                          </div>
                          {row.variants.map((v, vIdx) => (
                            <div key={`${v.sku}-${vIdx}`} className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={v.size}
                                onChange={(e) =>
                                  updateVariantField(row.productId, vIdx, { size: e.target.value })
                                }
                                placeholder="Size"
                                className="w-24 h-8 px-2 rounded-[6px] border border-[#D7D1C9] text-xs font-semibold"
                              />
                              <input
                                type="text"
                                value={v.color}
                                onChange={(e) =>
                                  updateVariantField(row.productId, vIdx, { color: e.target.value })
                                }
                                placeholder="Colour"
                                className="w-28 h-8 px-2 rounded-[6px] border border-[#D7D1C9] text-xs font-semibold"
                              />
                              <input
                                type="number"
                                min="0"
                                value={v.stock}
                                onChange={(e) =>
                                  updateVariantField(row.productId, vIdx, {
                                    stock: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                placeholder="Stock"
                                className="w-20 h-8 px-2 rounded-[6px] border border-[#D7D1C9] text-xs font-bold"
                              />
                              <input
                                type="number"
                                value={v.priceAdjustment}
                                onChange={(e) =>
                                  updateVariantField(row.productId, vIdx, {
                                    priceAdjustment: Number(e.target.value) || 0,
                                  })
                                }
                                placeholder="+/- ₹"
                                className="w-24 h-8 px-2 rounded-[6px] border border-[#D7D1C9] text-xs font-semibold"
                              />
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
            {!loading && visibleRows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#706862]">
                  No catalog products match your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
