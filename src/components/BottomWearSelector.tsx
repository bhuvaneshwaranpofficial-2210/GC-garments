import React, { useState } from 'react';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import { FullColorPicker } from './FullColorPicker';

export const BOTTOM_WEAR_TYPES = [
  'Salwar',
  'Pattela',
  'Panjabi',
  'Dhoti Type',
  'Gathering',
  'Pant Type',
  'Narrow Pant',
  'Bell Bottom',
  'Pellaso',
  'Parallel',
  '3/4th Pant',
  'Ankle Pant',
] as const;

export const IDENTIFICATION_COLOURS = [
  { name: 'Pink', hex: '#EC4899' },
  { name: 'Yellow', hex: '#EAB308' },
  { name: 'Blue', hex: '#B84F35' },
  { name: 'Green', hex: '#22C55E' },
  { name: 'Orange', hex: '#F97316' },
  { name: 'Purple', hex: '#A855F7' },
  { name: 'Red', hex: '#EF4444' },
  { name: 'Teal', hex: '#14B8A6' },
  { name: 'Brown', hex: '#92400E' },
  { name: 'Grey', hex: '#706862' },
] as const;

export interface BottomWearRecord {
  type: string;
  quantity: number;
  identificationColor: string;
  identificationColors?: string[];
  measurements?: Record<string, any>;
  convertedMeasurements?: Record<string, any>;
}

interface BottomWearSelectorProps {
  records: BottomWearRecord[];
  onChange: (records: BottomWearRecord[]) => void;
}

const getDefaultHex = (seed: number) =>
  IDENTIFICATION_COLOURS[seed % IDENTIFICATION_COLOURS.length].hex;

const normalizeColorsForQty = (
  qty: number,
  existing: string[] | undefined,
  fallback: string,
  seedOffset = 0
): string[] => {
  const base = existing && existing.length > 0 ? existing : [fallback || getDefaultHex(seedOffset)];
  return Array.from({ length: Math.max(1, qty) }, (_, i) => base[i] || getDefaultHex(seedOffset + i));
};

export const BottomWearSelector: React.FC<BottomWearSelectorProps> = ({ records, onChange }) => {
  const [selectedType, setSelectedType] = useState<string>(BOTTOM_WEAR_TYPES[0]);
  const [quantity, setQuantity] = useState<number>(1);
  const [colors, setColors] = useState<string[]>([IDENTIFICATION_COLOURS[0].hex]);
  const [activeAddSlot, setActiveAddSlot] = useState<number | null>(null);
  const [editingPicker, setEditingPicker] = useState<{ row: number; slot: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const maxReached = records.length >= 5;

  const handleQuantityInputChange = (nextQty: number) => {
    const safeQty = Math.max(1, nextQty || 1);
    setQuantity(safeQty);
    setColors((prev) => normalizeColorsForQty(safeQty, prev, prev[0] || IDENTIFICATION_COLOURS[0].hex, records.length));
    if (activeAddSlot !== null && activeAddSlot >= safeQty) {
      setActiveAddSlot(null);
    }
  };

  const handleAdd = () => {
    setError(null);
    if (maxReached) {
      setError('Maximum of 5 different bottom-wear types per parent bill has been reached.');
      return;
    }
    if (records.some((r) => r.type === selectedType)) {
      setError(`"${selectedType}" is already added. Edit its quantity or colours below.`);
      return;
    }
    if (!quantity || quantity < 1) {
      setError('Quantity must be at least 1.');
      return;
    }

    const finalColors = normalizeColorsForQty(quantity, colors, colors[0], records.length);
    onChange([
      ...records,
      {
        type: selectedType,
        quantity,
        identificationColor: finalColors[0],
        identificationColors: finalColors,
      },
    ]);
    setQuantity(1);
    setActiveAddSlot(null);
    setColors([getDefaultHex(records.length + 1)]);
  };

  const handleUpdate = (index: number, patch: Partial<BottomWearRecord>) => {
    const next = records.map((r, i) => (i === index ? { ...r, ...patch } : r));
    onChange(next);
  };

  const handleRowQuantityChange = (index: number, nextQty: number) => {
    const rec = records[index];
    const safeQty = Math.max(1, nextQty || 1);
    const nextColors = normalizeColorsForQty(
      safeQty,
      rec.identificationColors,
      rec.identificationColor,
      index
    );
    handleUpdate(index, {
      quantity: safeQty,
      identificationColor: nextColors[0],
      identificationColors: nextColors,
    });
  };

  const handleRowColorChange = (index: number, slot: number, nextHex: string) => {
    const rec = records[index];
    const nextColors = normalizeColorsForQty(
      rec.quantity,
      rec.identificationColors,
      rec.identificationColor,
      index
    );
    nextColors[slot] = nextHex;
    handleUpdate(index, {
      identificationColor: nextColors[0],
      identificationColors: nextColors,
    });
  };

  const handleRemove = (index: number) => {
    setError(null);
    setEditingPicker(null);
    onChange(records.filter((_, i) => i !== index));
  };

  return (
    <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-4 shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#2B211E] uppercase tracking-wide">
            BOTTOM WEAR DETAILS
          </h3>
          <p className="text-xs text-[#706862]">
            Select up to 5 bottom-wear types with quantity and identification colour tag for each piece.
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[#E6E3DD] text-[#2B211E]">
          {records.length} / 5 Selected
        </span>
      </div>

      {maxReached && (
        <div className="flex items-center gap-2 p-2.5 bg-[#F0EFEB] border border-[#706862] rounded-lg text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Maximum limit of 5 bottom-wear types reached for this parent bill.</span>
        </div>
      )}

      {error && (
        <div className="p-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
        <div>
          <label className="block text-xs font-semibold text-[#2B211E] mb-1">Bottom Wear Type</label>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            disabled={maxReached}
            className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg bg-white"
          >
            {BOTTOM_WEAR_TYPES.map((t) => (
              <option key={t} value={t} disabled={records.some((r) => r.type === t)}>
                {t} {records.some((r) => r.type === t) ? '(Added)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#2B211E] mb-1">Quantity</label>
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => handleQuantityInputChange(Number(e.target.value))}
            disabled={maxReached}
            className="w-full px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg"
          />
        </div>

        <div className="relative sm:col-span-2">
          <label className="block text-xs font-semibold text-[#2B211E] mb-1">
            Identification Colour{quantity > 1 ? `s (${quantity} pieces)` : ''}
          </label>
          <div className="flex flex-wrap gap-1.5 items-center">
            {colors.slice(0, quantity).map((slotHex, slotIdx) => (
              <div key={slotIdx} className="relative">
                <button
                  type="button"
                  disabled={maxReached}
                  onClick={() => {
                    setEditingPicker(null);
                    setActiveAddSlot(activeAddSlot === slotIdx ? null : slotIdx);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-[#D7D1C9] rounded-lg bg-white hover:bg-[#F0EFEB]"
                >
                  {quantity > 1 && <span className="text-[10px] font-bold text-[#706862]">#{slotIdx + 1}</span>}
                  <span
                    className="w-4 h-4 rounded-full border border-[#D7D1C9] shrink-0"
                    style={{ backgroundColor: slotHex }}
                  />
                  <span className="font-mono text-[#2B211E]">{slotHex}</span>
                </button>
                {activeAddSlot === slotIdx && !maxReached && (
                  <div className="absolute z-50 mt-1 left-0">
                    <FullColorPicker
                      value={slotHex}
                      onChange={(nextHex) =>
                        setColors((prev) => prev.map((c, i) => (i === slotIdx ? nextHex : c)))
                      }
                    />
                  </div>
                )}
              </div>
            ))}

            <button
              type="button"
              disabled={maxReached}
              onClick={handleAdd}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#3B2B25] hover:bg-[#1a2d47] disabled:opacity-50 rounded-lg ml-auto"
            >
              <Plus className="w-3.5 h-3.5" /> Add Bottom Wear
            </button>
          </div>
        </div>
      </div>

      {records.length > 0 && (
        <div className="overflow-visible border border-[#D7D1C9] rounded-lg">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F0EFEB] text-[#706862] uppercase text-[11px] border-b border-[#D7D1C9]">
              <tr>
                <th className="py-2 px-3">Type</th>
                <th className="py-2 px-3">Quantity</th>
                <th className="py-2 px-3">Identification Colours</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {records.map((rec, idx) => {
                const swatchHex =
                  IDENTIFICATION_COLOURS.find((c) => c.name === rec.identificationColor)?.hex ||
                  '#706862';
                const rowColors = normalizeColorsForQty(
                  rec.quantity,
                  rec.identificationColors,
                  rec.identificationColor || swatchHex,
                  idx
                );
                return (
                  <tr key={rec.type} className="bg-white">
                    <td className="py-2 px-3 font-semibold text-[#2B211E]">{rec.type}</td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min={1}
                        value={rec.quantity}
                        onChange={(e) => handleRowQuantityChange(idx, Number(e.target.value))}
                        className="w-16 px-2 py-1 text-xs border border-[#D7D1C9] rounded"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        {rowColors.map((slotHex, slotIdx) => {
                          const isOpen = editingPicker?.row === idx && editingPicker?.slot === slotIdx;
                          return (
                            <div key={slotIdx} className="relative">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveAddSlot(null);
                                  setEditingPicker(isOpen ? null : { row: idx, slot: slotIdx });
                                }}
                                className="inline-flex items-center gap-1.5 px-2 py-1 text-xs border border-[#D7D1C9] rounded bg-white hover:bg-[#F0EFEB]"
                              >
                                {rec.quantity > 1 && (
                                  <span className="text-[10px] font-bold text-[#706862]">#{slotIdx + 1}</span>
                                )}
                                <span
                                  className="w-3.5 h-3.5 rounded-full border border-[#D7D1C9] shrink-0"
                                  style={{ backgroundColor: slotHex }}
                                />
                                <span className="font-mono text-[#2B211E]">{slotHex}</span>
                              </button>
                              {isOpen && (
                                <div className="absolute z-30 mt-1 left-0">
                                  <FullColorPicker
                                    value={slotHex}
                                    onChange={(nextHex) => handleRowColorChange(idx, slotIdx, nextHex)}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemove(idx)}
                        className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 font-medium"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
