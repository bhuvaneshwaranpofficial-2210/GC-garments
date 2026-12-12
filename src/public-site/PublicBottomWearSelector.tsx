import React, { useState } from 'react';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import { FullColorPicker } from '../components/FullColorPicker';
import { BOTTOM_WEAR_TYPES, BottomWearRecord } from '../components/BottomWearSelector';

interface PublicBottomWearSelectorProps {
  records: BottomWearRecord[];
  onChange: (records: BottomWearRecord[]) => void;
}

export const PublicBottomWearSelector: React.FC<PublicBottomWearSelectorProps> = ({
  records,
  onChange,
}) => {
  const [selectedType, setSelectedType] = useState<string>(BOTTOM_WEAR_TYPES[0]);
  const [quantity, setQuantity] = useState<number>(1);
  const [hexColor, setHexColor] = useState<string>('#EC4899');
  const [activePickerIndex, setActivePickerIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const maxReached = records.length >= 5;

  const handleAdd = () => {
    setError(null);
    if (maxReached) {
      setError('Maximum of 5 different bottom-wear types per order.');
      return;
    }
    if (records.some((r) => r.type === selectedType)) {
      setError(`"${selectedType}" is already selected.`);
      return;
    }
    onChange([
      ...records,
      {
        type: selectedType,
        quantity: Math.max(1, quantity),
        identificationColor: hexColor,
      },
    ]);
    setQuantity(1);
  };

  const handleUpdate = (index: number, patch: Partial<BottomWearRecord>) => {
    onChange(records.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };

  const handleRemove = (index: number) => {
    setError(null);
    if (activePickerIndex === index) setActivePickerIndex(null);
    onChange(records.filter((_, i) => i !== index));
  };

  return (
    <div className="bg-white border border-[#EFE8D8] rounded-[8px] p-4 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#080808] uppercase">Bottom Wear Selection</h3>
          <p className="text-xs text-[#4A3E2D]">
            Select up to 5 bottom-wear types and pick an identification colour for each.
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[#F5EBD0] text-[#080808]">
          {records.length} / 5
        </span>
      </div>

      {maxReached && (
        <div className="flex items-center gap-2 p-2.5 bg-[#FFFDF7] border border-[#D6B66B] rounded-lg text-xs text-[#111111]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Maximum of 5 bottom-wear types selected.</span>
        </div>
      )}

      {error && (
        <div className="p-2 bg-[#FFFDF7] border border-[#111111] rounded-lg text-xs text-[#111111]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#080808] mb-1">Bottom Wear Type</label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              disabled={maxReached}
              className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg bg-white"
            >
              {BOTTOM_WEAR_TYPES.map((t) => (
                <option key={t} value={t} disabled={records.some((r) => r.type === t)}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#080808] mb-1">Quantity</label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              disabled={maxReached}
              className="w-full px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
            />
          </div>

          <button
            type="button"
            disabled={maxReached}
            onClick={handleAdd}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#233B5D] hover:bg-[#1a2d47] disabled:opacity-50 rounded-lg"
          >
            <Plus className="w-4 h-4" /> Add Bottom Wear
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#080808] mb-1">
            Select Custom Colour
          </label>
          <FullColorPicker value={hexColor} onChange={setHexColor} />
        </div>
      </div>

      {records.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[#EFE8D8]">
          {records.map((rec, idx) => (
            <div
              key={rec.type}
              className="flex flex-wrap items-center justify-between gap-2 p-2.5 border border-[#EFE8D8] rounded-lg bg-[#FFFDF7]"
            >
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActivePickerIndex(activePickerIndex === idx ? null : idx)}
                  className="w-5 h-5 rounded-full border border-[#D6B66B] shrink-0"
                  style={{ backgroundColor: rec.identificationColor }}
                  title="Click to change colour"
                />
                <span className="text-xs font-bold text-[#080808]">{rec.type}</span>
                <span className="text-xs text-[#4A3E2D]">— Qty: {rec.quantity}</span>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="inline-flex items-center gap-1 text-xs text-[#111111] hover:text-[#111111] font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
              {activePickerIndex === idx && (
                <div className="w-full pt-2">
                  <FullColorPicker
                    value={rec.identificationColor}
                    onChange={(nextHex) => handleUpdate(idx, { identificationColor: nextHex })}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
