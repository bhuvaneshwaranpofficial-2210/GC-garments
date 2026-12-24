import React, { useState } from 'react';
import {
  Plus,
  Minus,
  Trash2,
  Copy,
  Camera,
  Image as ImageIcon,
  Layers,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import {
  BLOUSE_TYPE_OPTIONS,
  BLOUSE_SLEEVE_OPTIONS,
  BLOUSE_DESIGN_OPTIONS,
  LONG_TOP_SLIT_OPTIONS,
  ANARKALI_MODEL_OPTIONS,
} from '../data/garmentSpecifications';

export interface ShopTailoringSpecGroup {
  id: string;
  pieceLabel: string;
  quantity: number;
  lining: string; // e.g. 'Lining (Shop)', 'Lining (Given)', 'No Lining'
  liningMaterial?: string; // 'Cotton' | 'Synthetic' | ''
  cutType: string; // e.g. 'Princess Cut', '3-Dot', 'Straight / Slit', 'Anarkali'
  sleeve: string; // e.g. 'Elbow Sleeves', '3/4 Sleeves'
  neckPreset: string; // e.g. 'Boat Neck', 'Design Neck', 'Round Neck'
  frontNeckDetail?: string;
  backNeckDetail?: string;
  neckDetail: string; // detailed neck/design description
  notes: string; // extra notes e.g. 'All shop lining, back hook'
  photoUrls?: string[];
}

interface ShopTailoringSpecsEditorProps {
  section: 'BLOUSE' | 'CHUDIDAR';
  totalPrimaryQty: number;
  primaryLabel: string;
  groups: ShopTailoringSpecGroup[];
  onChange: (next: ShopTailoringSpecGroup[]) => void;
  onUploadGroupFiles?: (groupId: string, groupLabel: string, files: FileList | null) => Promise<void>;
  onOpenGroupCamera?: (groupId: string, groupLabel: string) => void;
  uploadingPhoto?: boolean;
}

const LINING_PILLS = [
  'Lining (Shop)',
  'Lining (Given)',
  'No Lining',
] as const;

const LINING_MATERIALS = ['Cotton', 'Synthetic'] as const;

const BLOUSE_CUT_PILLS = [
  ...BLOUSE_TYPE_OPTIONS,
  'Cross Cut',
  'Boat Neck Cut',
  'Padded',
];

const KURTI_CUT_PILLS = [
  ...LONG_TOP_SLIT_OPTIONS,
  'Princess Cut',
  'A-Line',
  'Anarkali',
  ...ANARKALI_MODEL_OPTIONS,
  'Frock',
];

const SLEEVE_PILLS = [
  ...BLOUSE_SLEEVE_OPTIONS,
  'Short Sleeves',
  'Puff Sleeves',
];

const NECK_DESIGN_PILLS = [
  'Round Neck',
  'Square Neck',
  'Boat Neck',
  'V-Neck',
  'Sweetheart',
  'Design Neck',
  ...BLOUSE_DESIGN_OPTIONS.filter((d) => !['Round Neck', 'Square Neck'].includes(d)),
];

export function createDefaultSpecGroup(
  section: 'BLOUSE' | 'CHUDIDAR',
  index: number,
  quantity: number,
  primaryLabel: string
): ShopTailoringSpecGroup {
  const baseName = primaryLabel || (section === 'CHUDIDAR' ? 'Kurti / Top' : 'Blouse');
  const padded = String(index + 1).padStart(2, '0');
  return {
    id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    pieceLabel: quantity > 1 ? `${baseName} Group ${padded}` : `${baseName} ${padded}`,
    quantity: Math.max(1, quantity),
    lining: 'Lining (Shop)',
    liningMaterial: 'Cotton',
    cutType: section === 'CHUDIDAR' ? 'Slit' : 'Princess Cut',
    sleeve: 'Elbow Sleeves',
    neckPreset: 'Design Neck',
    frontNeckDetail: '',
    backNeckDetail: '',
    neckDetail: '',
    notes: '',
    photoUrls: [],
  };
}

export const ShopTailoringSpecsEditor: React.FC<ShopTailoringSpecsEditorProps> = ({
  section,
  totalPrimaryQty,
  primaryLabel,
  groups,
  onChange,
  onUploadGroupFiles,
  onOpenGroupCamera,
  uploadingPhoto = false,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const cutOptions = section === 'CHUDIDAR' ? KURTI_CUT_PILLS : BLOUSE_CUT_PILLS;
  const assignedQty = groups.reduce((sum, g) => sum + Math.max(0, Number(g.quantity || 0)), 0);
  const remainingQty = Math.max(0, totalPrimaryQty - assignedQty);

  const addGroup = (qty?: number) => {
    const useQty = qty && qty > 0 ? qty : remainingQty > 0 ? remainingQty : 1;
    const nextGroup = createDefaultSpecGroup(section, groups.length, useQty, primaryLabel);
    onChange([...groups, nextGroup]);
    setExpandedId(nextGroup.id);
  };

  const duplicateGroup = (grp: ShopTailoringSpecGroup) => {
    const nextIdx = groups.length;
    const baseName = primaryLabel || (section === 'CHUDIDAR' ? 'Kurti / Top' : 'Blouse');
    const copy: ShopTailoringSpecGroup = {
      ...grp,
      id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pieceLabel: `${baseName} Group ${String(nextIdx + 1).padStart(2, '0')}`,
      quantity: remainingQty > 0 ? remainingQty : grp.quantity,
      photoUrls: [],
    };
    onChange([...groups, copy]);
    setExpandedId(copy.id);
  };

  const updateGroup = (id: string, patch: Partial<ShopTailoringSpecGroup>) => {
    onChange(groups.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  };

  const removeGroup = (id: string) => {
    onChange(groups.filter((g) => g.id !== id));
    if (expandedId === id) setExpandedId(null);
  };

  return (
    <div className="bg-white rounded-[14px] border-2 border-[#D6B66B]/80 p-5 space-y-4 shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-black uppercase tracking-wider text-[#080808] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#8F702E]" />
              <span>
                2B. Category-Wise {section === 'CHUDIDAR' ? 'Kurti / Chudidar' : 'Blouse'} Design Groups
              </span>
            </h2>
            {totalPrimaryQty > 0 && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${
                  remainingQty === 0 && assignedQty > 0
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-amber-50 text-amber-900 border-amber-300'
                }`}
              >
                {assignedQty} / {totalPrimaryQty} Assigned
                {remainingQty > 0 ? ` (${remainingQty} left)` : ''}
              </span>
            )}
          </div>
          <p className="text-xs font-semibold text-[#5A4B32] mt-0.5">
            Split multiple pieces into design groups (e.g. 3 pcs Princess Cut + 3 pcs 3-Dot + 4 pcs Boat Neck). Saved to DB &amp; printed on Fold 2.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {remainingQty > 0 && groups.length > 0 && (
            <button
              type="button"
              onClick={() => addGroup(remainingQty)}
              className="h-10 px-3.5 rounded-[10px] bg-[#FAF4E4] hover:bg-[#EFE2C2] border border-[#D6B66B] text-[#080808] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#8F702E]" />
              <span>Add Remaining ({remainingQty})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => addGroup(groups.length === 0 && totalPrimaryQty > 0 ? Math.min(totalPrimaryQty, 3) : 1)}
            className="h-10 px-4 rounded-[10px] bg-[#080808] hover:bg-[#1E1A12] text-[#E8CC86] border border-[#D6B66B] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Category Group</span>
          </button>
        </div>
      </div>

      {/* Empty State with Quick Split Buttons */}
      {groups.length === 0 ? (
        <div className="p-4 rounded-[12px] border border-dashed border-[#D6B66B] bg-[#FFFDF7] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-[#4A3E2D]">
            No category design groups added yet. Tap <strong>Add Category Group</strong> to set Lining, Cut, Sleeve, Neck Design &amp; Group Photos (prints as the Tailoring Specifications Table on Fold 2).
          </div>
          {totalPrimaryQty > 1 && (
            <button
              type="button"
              onClick={() => addGroup(totalPrimaryQty)}
              className="px-3.5 py-2 rounded-[8px] bg-white border border-[#D6B66B] hover:bg-[#080808] hover:text-[#E8CC86] text-xs font-extrabold text-[#080808] cursor-pointer transition-colors"
            >
              Start 1 Group for All {totalPrimaryQty} {primaryLabel}s
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((grp, idx) => {
            const isOpen = expandedId === grp.id || groups.length === 1;
            const photoCount = Array.isArray(grp.photoUrls) ? grp.photoUrls.length : 0;

            return (
              <div
                key={grp.id}
                className={`rounded-[12px] border-2 overflow-hidden transition-colors ${
                  isOpen ? 'border-[#080808] bg-white shadow-sm' : 'border-[#E5D7B8] bg-[#FFFDF7]'
                }`}
              >
                {/* Group Summary Header Bar */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setExpandedId(isOpen && groups.length > 1 ? null : grp.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedId(isOpen && groups.length > 1 ? null : grp.id);
                    }
                  }}
                  className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 cursor-pointer select-none ${
                    isOpen ? 'bg-[#FAF4E8] border-b border-[#E5D7B8]' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded bg-[#080808] text-[#E8CC86] text-[11px] font-black">
                      G{idx + 1}
                    </span>
                    <span className="font-black text-sm text-[#080808]">{grp.pieceLabel}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#D6B66B]/25 border border-[#D6B66B] text-[#080808] text-xs font-black">
                      × {grp.quantity} {grp.quantity === 1 ? 'pc' : 'pcs'}
                    </span>
                    <span className="text-xs font-semibold text-[#5A4B32] truncate">
                      {grp.lining} · {grp.cutType} · {grp.sleeve} · {grp.neckPreset}
                    </span>
                    {photoCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-[10.5px] font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        {photoCount} photo{photoCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      title="Duplicate Group"
                      onClick={() => duplicateGroup(grp)}
                      className="p-1.5 rounded-[7px] border border-[#D6B66B]/70 bg-white hover:bg-[#FAF4E8] text-[#080808] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Remove Group"
                      onClick={() => removeGroup(grp.id)}
                      className="p-1.5 rounded-[7px] border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    {groups.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : grp.id)}
                        className="px-2.5 py-1 rounded-[7px] bg-[#080808] text-[#E8CC86] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>{isOpen ? 'Hide' : 'Edit'}</span>
                        {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Expanded Editor Body */}
                {isOpen && (
                  <div className="p-4 space-y-4">
                    {/* Row 1: Group Label, Quantity & Group Photos */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      <div className="md:col-span-5 space-y-1">
                        <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-[#5A4B32]">
                          Piece / Category Label
                        </label>
                        <input
                          type="text"
                          value={grp.pieceLabel}
                          onChange={(e) => updateGroup(grp.id, { pieceLabel: e.target.value })}
                          placeholder="e.g. Blouse & Saree 01-03"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#D6B66B]/70 bg-[#FFFDF7] text-sm font-bold text-[#080808]"
                        />
                      </div>

                      <div className="md:col-span-3 space-y-1">
                        <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-[#5A4B32]">
                          No. of Pieces in Group
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateGroup(grp.id, { quantity: Math.max(1, grp.quantity - 1) })}
                            className="w-10 h-10 rounded-[8px] border border-[#D6B66B] bg-white hover:bg-[#FAF4E8] flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={grp.quantity}
                            onChange={(e) =>
                              updateGroup(grp.id, { quantity: Math.max(1, Number(e.target.value) || 1) })
                            }
                            className="w-16 h-10 text-center rounded-[8px] border border-[#D6B66B]/70 bg-[#FFFDF7] text-sm font-black text-[#080808]"
                          />
                          <button
                            type="button"
                            onClick={() => updateGroup(grp.id, { quantity: grp.quantity + 1 })}
                            className="w-10 h-10 rounded-[8px] bg-[#080808] text-[#E8CC86] flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="md:col-span-4 flex flex-wrap items-center justify-end gap-2">
                        {onOpenGroupCamera && (
                          <button
                            type="button"
                            disabled={uploadingPhoto}
                            onClick={() =>
                              onOpenGroupCamera(
                                grp.id,
                                `Category ${idx + 1} (${grp.quantity} ${grp.quantity === 1 ? 'pc' : 'pcs'}) · ${grp.pieceLabel}`
                              )
                            }
                            className="h-10 px-3.5 rounded-[8px] bg-[#080808] text-[#E8CC86] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {uploadingPhoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                            <span>Photo</span>
                          </button>
                        )}
                        {onUploadGroupFiles && (
                          <label className="h-10 px-3.5 rounded-[8px] bg-[#FFFDF7] border border-[#D6B66B] text-[#080808] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                            <ImageIcon className="w-3.5 h-3.5 text-[#8F702E]" />
                            <span>Gallery</span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              className="hidden"
                              disabled={uploadingPhoto}
                              onChange={(e) => {
                                void onUploadGroupFiles(
                                  grp.id,
                                  `Category ${idx + 1} (${grp.quantity} ${grp.quantity === 1 ? 'pc' : 'pcs'}) · ${grp.pieceLabel}`,
                                  e.target.files
                                );
                                e.target.value = '';
                              }}
                            />
                          </label>
                        )}
                      </div>
                    </div>

                    {/* Group Photo Thumbnails */}
                    {photoCount > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {(grp.photoUrls || []).map((url, pIdx) => (
                          <div key={`${url}-${pIdx}`} className="relative w-14 h-16 rounded-[6px] overflow-hidden border border-[#D6B66B]">
                            <img src={url} alt={`${grp.pieceLabel} #${pIdx + 1}`} className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() =>
                                updateGroup(grp.id, {
                                  photoUrls: (grp.photoUrls || []).filter((_, i) => i !== pIdx),
                                })
                              }
                              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Row 2: Lining + Material */}
                    <div className="space-y-1.5">
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-[#5A4B32]">
                        Lining Option
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        {LINING_PILLS.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              updateGroup(grp.id, {
                                lining: opt,
                                liningMaterial: opt === 'No Lining' ? '' : grp.liningMaterial || 'Cotton',
                              })
                            }
                            className={`px-3 py-1.5 rounded-[8px] border text-xs font-extrabold cursor-pointer transition-colors ${
                              grp.lining === opt
                                ? 'bg-[#080808] text-[#E8CC86] border-[#080808]'
                                : 'bg-[#FFFDF7] text-[#080808] border-[#E5D7B8] hover:border-[#D6B66B]'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                        {grp.lining !== 'No Lining' && (
                          <div className="flex items-center gap-1.5 ml-2 pl-2 border-l border-[#E5D7B8]">
                            <span className="text-[10px] font-bold uppercase text-[#8F702E]">Cloth:</span>
                            {LINING_MATERIALS.map((mat) => (
                              <button
                                key={mat}
                                type="button"
                                onClick={() => updateGroup(grp.id, { liningMaterial: mat })}
                                className={`px-2.5 py-1 rounded-[6px] border text-[11px] font-bold cursor-pointer ${
                                  grp.liningMaterial === mat
                                    ? 'bg-[#8F702E] text-white border-[#8F702E]'
                                    : 'bg-white text-[#4A3E2D] border-[#E5D7B8]'
                                }`}
                              >
                                {mat}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Row 3: Cut / Type */}
                    <div className="space-y-1.5">
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-[#5A4B32]">
                        Cut / Garment Type
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {cutOptions.map((cut) => (
                          <button
                            key={cut}
                            type="button"
                            onClick={() => updateGroup(grp.id, { cutType: cut })}
                            className={`px-3 py-1.5 rounded-[8px] border text-xs font-bold cursor-pointer transition-colors ${
                              grp.cutType === cut
                                ? 'bg-[#080808] text-[#E8CC86] border-[#080808]'
                                : 'bg-[#FFFDF7] text-[#080808] border-[#E5D7B8] hover:border-[#D6B66B]'
                            }`}
                          >
                            {cut}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Row 4: Sleeve */}
                    <div className="space-y-1.5">
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-[#5A4B32]">
                        Sleeve Style
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {SLEEVE_PILLS.map((sl) => (
                          <button
                            key={sl}
                            type="button"
                            onClick={() => updateGroup(grp.id, { sleeve: sl })}
                            className={`px-3 py-1.5 rounded-[8px] border text-xs font-bold cursor-pointer transition-colors ${
                              grp.sleeve === sl
                                ? 'bg-[#080808] text-[#E8CC86] border-[#080808]'
                                : 'bg-[#FFFDF7] text-[#080808] border-[#E5D7B8] hover:border-[#D6B66B]'
                            }`}
                          >
                            {sl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Row 5: Neck Design (Presets + Detailed Front/Back Neck) */}
                    <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#E5D7B8] space-y-2.5">
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-[#8F702E]">
                        Design / Neck Details
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {NECK_DESIGN_PILLS.map((nk) => (
                          <button
                            key={nk}
                            type="button"
                            onClick={() => updateGroup(grp.id, { neckPreset: nk })}
                            className={`px-2.5 py-1 rounded-[7px] border text-[11.5px] font-bold cursor-pointer transition-colors ${
                              grp.neckPreset === nk
                                ? 'bg-[#080808] text-[#E8CC86] border-[#080808]'
                                : 'bg-white text-[#080808] border-[#E5D7B8] hover:border-[#D6B66B]'
                            }`}
                          >
                            {nk}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <input
                          type="text"
                          value={grp.frontNeckDetail || ''}
                          onChange={(e) => updateGroup(grp.id, { frontNeckDetail: e.target.value })}
                          placeholder="Front Neck detail (e.g. Boat neck 4.5, Piping)"
                          className="h-9 px-3 rounded-[8px] border border-[#D6B66B]/60 bg-white text-xs font-semibold text-[#080808]"
                        />
                        <input
                          type="text"
                          value={grp.backNeckDetail || ''}
                          onChange={(e) => updateGroup(grp.id, { backNeckDetail: e.target.value })}
                          placeholder="Back Neck detail (e.g. Deep pot neck + dori tassels)"
                          className="h-9 px-3 rounded-[8px] border border-[#D6B66B]/60 bg-white text-xs font-semibold text-[#080808]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={grp.neckDetail}
                          onChange={(e) => updateGroup(grp.id, { neckDetail: e.target.value })}
                          placeholder="Design / Neck Note (e.g. Sandle - boat neck design)"
                          className="h-9 px-3 rounded-[8px] border border-[#D6B66B]/60 bg-white text-xs font-semibold text-[#080808]"
                        />
                        <input
                          type="text"
                          value={grp.notes}
                          onChange={(e) => updateGroup(grp.id, { notes: e.target.value })}
                          placeholder="Extra Notes (e.g. All shop lining, back hook, lace)"
                          className="h-9 px-3 rounded-[8px] border border-[#D6B66B]/60 bg-white text-xs font-semibold text-[#080808]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
