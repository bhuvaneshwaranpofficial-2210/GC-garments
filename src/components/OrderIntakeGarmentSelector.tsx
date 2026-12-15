import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Minus, PlusCircle, Check, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import type {
  CustomGarmentMeasurementTemplate,
  CuttingOrderType,
  GarmentQuantityItem,
  GarmentSection,
  GarmentSubGroup,
} from '../types/order';
import {
  PREDEFINED_BLOUSE_MODELS,
  PREDEFINED_SAREE_WORKS,
  PREDEFINED_TOP_WEAR,
  PREDEFINED_BOTTOM_SKIRTS,
  PREDEFINED_BOTTOM_OTHERS,
  CustomGarmentTypeRecord,
  PredefinedGarmentOption,
  computeOrderQuantitySummary,
  validateCustomGarmentName,
  inferGarmentSection,
} from '../data/orderIntakeGarments';

interface OrderIntakeGarmentSelectorProps {
  cuttingOrderType: CuttingOrderType | null | undefined;
  garmentQuantities: GarmentQuantityItem[];
  onUpdateQuantity: (id: string, quantity: number) => void;
  onAddOrActivateGarment: (
    label: string,
    meta: {
      id?: string;
      section: GarmentSection;
      subGroup: GarmentSubGroup;
      isCustom?: boolean;
      requiresFullHeight?: boolean;
      measurementTemplate?: CustomGarmentMeasurementTemplate;
      quantity?: number;
    }
  ) => void;
}

function resolveKioskGarmentImage(opt: PredefinedGarmentOption): string {
  const lower = opt.label.toLowerCase();
  if (lower.includes('gagra')) return '/assets/fashion/categories/cat-gagra-top.webp';
  if (lower.includes('jean')) return '/assets/fashion/categories/cat-jean-top.webp';
  if (lower.includes('short top')) return '/assets/fashion/categories/cat-short-top.webp';
  if (lower.includes('long top')) return '/assets/fashion/categories/cat-long-top.webp';
  if (lower.includes('anarkali') || lower.includes('frock')) return '/assets/fashion/categories/cat-anarkali.webp';
  if (lower.includes('skirt')) return '/assets/fashion/categories/cat-skirt-top.webp';
  if (lower.includes('saree') || lower.includes('blouse')) return '/assets/fashion/categories/cat-saree.webp';
  if (opt.section === 'BOTTOM_WEAR') return '/assets/fashion/categories/cat-skirt-top.webp';
  return '/assets/fashion/categories/cat-kurthi.webp';
}

export const OrderIntakeGarmentSelector: React.FC<OrderIntakeGarmentSelectorProps> = ({
  cuttingOrderType,
  garmentQuantities,
  onUpdateQuantity,
  onAddOrActivateGarment,
}) => {
  const [customTypes, setCustomTypes] = useState<CustomGarmentTypeRecord[]>([]);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customSection, setCustomSection] = useState<GarmentSection>(
    cuttingOrderType === 'BLOUSE' ? 'BLOUSE' : 'TOP_WEAR'
  );
  const [customSubGroup, setCustomSubGroup] = useState<GarmentSubGroup>(
    cuttingOrderType === 'BLOUSE' ? 'BLOUSE' : 'TOP'
  );
  const [customTemplate, setCustomTemplate] = useState<CustomGarmentMeasurementTemplate>(
    cuttingOrderType === 'BLOUSE' ? 'BLOUSE' : 'TOP_WEAR'
  );
  const [customError, setCustomError] = useState<string | null>(null);
  const [qtyWarning, setQtyWarning] = useState<string | null>(null);
  const [savingCustom, setSavingCustom] = useState(false);

  useEffect(() => {
    const nextSec: GarmentSection = cuttingOrderType === 'BLOUSE' ? 'BLOUSE' : 'TOP_WEAR';
    setCustomSection(nextSec);
    setCustomSubGroup(nextSec === 'BLOUSE' ? 'BLOUSE' : 'TOP');
    setCustomTemplate(nextSec === 'BLOUSE' ? 'BLOUSE' : 'TOP_WEAR');
  }, [cuttingOrderType]);

  useEffect(() => {
    const RETIRED_SAREE_IDS = new Set([
      'saree_falls_stitching',
      'saree_pico_edging',
      'saree_embroidery_aari',
      'saree_kuchu_tassels',
      'saree_pre_pleating',
      'saree_lace_border',
      'saree_rolling_polishing',
      'saree_alteration_darning',
    ]);
    for (const g of garmentQuantities) {
      if (RETIRED_SAREE_IDS.has(g.id) && Number(g.quantity || 0) > 0) {
        onUpdateQuantity(g.id, 0);
      }
    }
  }, [garmentQuantities, onUpdateQuantity]);

  useEffect(() => {
    let active = true;
    api.getCustomGarmentTypes().then((res) => {
      if (active && res.ok) {
        setCustomTypes(res.items);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const findExisting = (opt: { id: string; label: string }) =>
    garmentQuantities.find(
      (g) => g.id === opt.id || g.label.trim().toLowerCase() === opt.label.trim().toLowerCase()
    );

  const toggleOption = (opt: PredefinedGarmentOption, isCustom = false) => {
    const existing = findExisting(opt);
    const qty = existing ? Math.floor(Number(existing.quantity) || 0) : 0;
    if (qty > 0 && existing) {
      onUpdateQuantity(existing.id, 0);
    } else if (existing) {
      onUpdateQuantity(existing.id, 1);
    } else {
      onAddOrActivateGarment(opt.label, {
        id: opt.id,
        section: opt.section,
        subGroup: opt.subGroup,
        isCustom,
        requiresFullHeight: opt.requiresFullHeight,
        measurementTemplate: opt.measurementTemplate,
        quantity: 1,
      });
    }
  };

  const setOptionQuantity = (opt: PredefinedGarmentOption, rawVal: number, isCustom = false) => {
    const validQty = Math.max(0, Math.floor(Number(rawVal) || 0));
    const existing = findExisting(opt);
    if (existing) {
      onUpdateQuantity(existing.id, validQty);
    } else if (validQty > 0) {
      onAddOrActivateGarment(opt.label, {
        id: opt.id,
        section: opt.section,
        subGroup: opt.subGroup,
        isCustom,
        requiresFullHeight: opt.requiresFullHeight,
        measurementTemplate: opt.measurementTemplate,
        quantity: validQty,
      });
    }
  };

  const handleSaveCustomType = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError(null);
    const check = validateCustomGarmentName(customName, customSection, customTypes);
    if (!check.valid || !check.normalizedName) {
      setCustomError(check.error || 'Invalid custom garment name.');
      return;
    }
    setSavingCustom(true);
    const res = await api.createCustomGarmentType({
      name: check.normalizedName,
      section: customSection,
      subGroup: customSubGroup,
      measurementTemplate: customTemplate,
    });
    setSavingCustom(false);
    if (!res.ok || !res.item) {
      setCustomError(res.error || 'Could not save custom garment type.');
      return;
    }
    if (Array.isArray(res.items)) {
      setCustomTypes(res.items);
    } else {
      setCustomTypes((prev) => [...prev, res.item]);
    }
    onAddOrActivateGarment(res.item.name, {
      id: res.item.id,
      section: res.item.section,
      subGroup: res.item.subGroup,
      isCustom: true,
      measurementTemplate: res.item.measurementTemplate,
      quantity: 1,
    });
    setCustomName('');
    setShowCustomForm(false);
  };

  const summary = useMemo(() => computeOrderQuantitySummary(garmentQuantities), [garmentQuantities]);

  const customBlouses: PredefinedGarmentOption[] = customTypes
    .filter((c) => c.section === 'BLOUSE')
    .map((c) => ({
      id: c.id,
      label: c.name,
      section: 'BLOUSE',
      subGroup: 'BLOUSE',
      measurementTemplate: c.measurementTemplate,
    }));

  const customTops: PredefinedGarmentOption[] = customTypes
    .filter((c) => c.section === 'TOP_WEAR')
    .map((c) => ({
      id: c.id,
      label: c.name,
      section: 'TOP_WEAR',
      subGroup: 'TOP',
      measurementTemplate: c.measurementTemplate,
    }));

  const customBottomSkirts: PredefinedGarmentOption[] = customTypes
    .filter((c) => c.section === 'BOTTOM_WEAR' && c.subGroup === 'SKIRT')
    .map((c) => ({
      id: c.id,
      label: c.name,
      section: 'BOTTOM_WEAR',
      subGroup: 'SKIRT',
      measurementTemplate: c.measurementTemplate,
    }));

  const customBottomOthers: PredefinedGarmentOption[] = customTypes
    .filter((c) => c.section === 'BOTTOM_WEAR' && c.subGroup !== 'SKIRT')
    .map((c) => ({
      id: c.id,
      label: c.name,
      section: 'BOTTOM_WEAR',
      subGroup: 'OTHER_BOTTOM',
      measurementTemplate: c.measurementTemplate,
    }));

  const renderGarmentRow = (opt: PredefinedGarmentOption, isCustom = false) => {
    const existing = findExisting(opt);
    const qty = existing ? Math.max(0, Math.floor(Number(existing.quantity) || 0)) : 0;
    const isSelected = qty > 0;
    const imgUrl = resolveKioskGarmentImage(opt);

    return (
      <div
        key={opt.id}
        data-garment-option={opt.label}
        className={`rounded-[16px] border-2 transition-all overflow-hidden flex flex-col justify-between ${
          isSelected
            ? 'bg-[#080808] border-[#D6B66B] text-white shadow-xl ring-2 ring-[#D6B66B]/60'
            : 'bg-white border-[#D6B66B]/50 text-[#080808] hover:border-[#D6B66B] shadow-xs'
        }`}
      >
        <button
          type="button"
          onClick={() => toggleOption(opt, isCustom)}
          className="w-full text-left cursor-pointer flex flex-col"
        >
          <div className="relative w-full aspect-[4/5] max-h-56 bg-[#FFFDF7] overflow-hidden border-b border-[#EFE8D8]/60">
            <img
              src={imgUrl}
              alt={opt.label}
              className="w-full h-full object-cover object-top"
              loading="lazy"
            />
            <span
              className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center border-2 shadow-md ${
                isSelected
                  ? 'bg-emerald-500 border-white text-white'
                  : 'bg-white/95 border-[#D6B66B] text-transparent'
              }`}
            >
              <Check className="w-5 h-5 stroke-[3]" />
            </span>
            {isCustom && (
              <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#080808]/90 border border-[#D6B66B] text-xs font-bold uppercase text-[#D6B66B]">
                Custom
              </span>
            )}
          </div>
          <div className="px-3 pt-2.5 pb-1.5 flex items-center justify-between gap-2">
            <span className={`text-xl sm:text-2xl font-extrabold leading-tight ${isSelected ? 'text-white' : 'text-[#080808]'}`}>
              {opt.label}
            </span>
            {isSelected && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-sm font-extrabold tabular-nums">
                × {qty}
              </span>
            )}
          </div>
        </button>

        <div className="px-3 pb-3 pt-1">
          {isSelected ? (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setOptionQuantity(opt, Math.max(0, qty - 1), isCustom)}
                className="w-12 h-12 flex items-center justify-center rounded-[10px] border-2 border-[#D6B66B] bg-[#1A160B] hover:bg-[#2A2312] text-[#D6B66B] cursor-pointer active:scale-95 transition-transform"
                aria-label={`Decrease ${opt.label} quantity`}
              >
                <Minus className="w-6 h-6 stroke-[2.5]" />
              </button>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={String(qty)}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, '');
                  const parsed = parseInt(raw, 10);
                  if (raw === '' || Number.isNaN(parsed) || parsed < 1) {
                    setQtyWarning(`${opt.label}: Selected garments must have quantity >= 1 (tap minus to remove).`);
                    return;
                  }
                  setQtyWarning(null);
                  setOptionQuantity(opt, parsed, isCustom);
                }}
                aria-label={`${opt.label} quantity`}
                className="w-16 h-12 !px-1 !py-0 text-center tabular-nums rounded-[10px] border-2 border-[#D6B66B] text-2xl font-black text-white bg-[#1A160B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOptionQuantity(opt, qty + 1, isCustom)}
                className="w-12 h-12 flex items-center justify-center rounded-[10px] bg-[#D6B66B] hover:bg-[#E5C880] text-[#080808] cursor-pointer active:scale-95 transition-transform"
                aria-label={`Increase ${opt.label} quantity`}
              >
                <Plus className="w-6 h-6 stroke-[2.5]" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => toggleOption(opt, isCustom)}
              className="w-full h-12 rounded-[10px] border-2 border-[#D6B66B] bg-[#F5EBD0] hover:bg-[#EFE4D4] text-base font-extrabold uppercase tracking-wider text-[#080808] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
              <span>Tap to Add</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="pt-3 border-t border-[#EFE8D8] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-black text-[#1A1710] uppercase tracking-wide">
            {cuttingOrderType === 'BLOUSE'
              ? 'Blouse Model Selection & Quantity'
              : 'Kurti & Others — Dress Category Selection & Quantity'}
          </span>
          <p className="text-[11px] text-[#4A3E2D]">
            {cuttingOrderType === 'BLOUSE'
              ? 'Select one or more blouse models and record individual quantities.'
              : 'Select Top Wear, Bottom Wear, or both with individual garment quantities.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-[6px] bg-[#F5EBD0] text-[#111111]">
            {summary.activeItems.length} selected · Total Qty: {summary.totalOrderQty}
          </span>
          <button
            type="button"
            onClick={() => {
              setShowCustomForm((v) => !v);
              setCustomError(null);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#D6B66B] bg-[#FAF4EB] hover:bg-[#EFE4D4] text-[11px] font-bold text-[#111111] cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5 text-[#8F702E]" />
            <span>Add Custom Type</span>
          </button>
        </div>
      </div>

      {qtyWarning && (
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-amber-50 border border-amber-300 text-xs font-semibold text-amber-900">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{qtyWarning}</span>
        </div>
      )}

      {showCustomForm && (
        <form
          onSubmit={handleSaveCustomType}
          className="p-3 rounded-[10px] border border-[#D6B66B] bg-[#FAF4EB] space-y-2.5"
        >
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[180px]">
              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">
                Custom Garment Name
              </label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Designer Peplum Top"
                className="w-full px-2.5 py-1.5 text-xs rounded-[6px] border border-[#EFE8D8] bg-white text-[#111111]"
              />
            </div>
            {cuttingOrderType !== 'BLOUSE' && (
              <div className="w-36">
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">
                  Category
                </label>
                <select
                  value={customSection}
                  onChange={(e) => {
                    const nextSec = e.target.value as GarmentSection;
                    setCustomSection(nextSec);
                    const nextSub: GarmentSubGroup =
                      nextSec === 'BLOUSE' ? 'BLOUSE' : nextSec === 'BOTTOM_WEAR' ? 'OTHER_BOTTOM' : 'TOP';
                    setCustomSubGroup(nextSub);
                    setCustomTemplate(
                      nextSec === 'BLOUSE' ? 'BLOUSE' : nextSec === 'BOTTOM_WEAR' ? 'BOTTOM_WEAR' : 'TOP_WEAR'
                    );
                  }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-[6px] border border-[#EFE8D8] bg-white text-[#111111] font-semibold"
                >
                  <option value="TOP_WEAR">Top Wear</option>
                  <option value="BOTTOM_WEAR">Bottom Wear</option>
                </select>
              </div>
            )}
            {cuttingOrderType !== 'BLOUSE' && customSection === 'BOTTOM_WEAR' && (
              <div className="w-40">
                <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">
                  Subgroup
                </label>
                <select
                  value={customSubGroup}
                  onChange={(e) => {
                    const nextSub = e.target.value as GarmentSubGroup;
                    setCustomSubGroup(nextSub);
                    if (customTemplate !== 'NEEDS_CONFIG') {
                      setCustomTemplate(nextSub === 'SKIRT' ? 'SKIRT' : 'BOTTOM_WEAR');
                    }
                  }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-[6px] border border-[#EFE8D8] bg-white text-[#111111] font-semibold"
                >
                  <option value="SKIRT">Skirt</option>
                  <option value="OTHER_BOTTOM">Other Bottom Wear</option>
                </select>
              </div>
            )}
            <div className="w-48">
              <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-1">
                Measurement Template
              </label>
              <select
                value={customTemplate}
                onChange={(e) => setCustomTemplate(e.target.value as CustomGarmentMeasurementTemplate)}
                className="w-full px-2.5 py-1.5 text-xs rounded-[6px] border border-[#EFE8D8] bg-white text-[#111111] font-semibold"
              >
                {cuttingOrderType === 'BLOUSE' ? (
                  <option value="BLOUSE">Blouse Template</option>
                ) : (
                  <>
                    <option value="TOP_WEAR">Top Wear Template</option>
                    <option value="BOTTOM_WEAR">Bottom Wear Template</option>
                    <option value="SKIRT">Skirt Template (Length)</option>
                  </>
                )}
                <option value="NEEDS_CONFIG">Flag for Template Config</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={savingCustom}
              className="px-3.5 py-1.5 rounded-[6px] bg-[#111111] hover:bg-[#1A1710] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {savingCustom ? 'Saving...' : 'Save & Select'}
            </button>
          </div>
          {customError && (
            <div className="flex items-center gap-1.5 text-xs text-red-700 font-semibold">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{customError}</span>
            </div>
          )}
        </form>
      )}

      {cuttingOrderType === 'BLOUSE' ? (
        <div className="space-y-4">
          {/* 1. BLOUSE */}
          <div className="p-3 rounded-[10px] border border-[#EFE8D8] bg-[#F7F5F2] space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-[#111111]">
                1. Blouse
              </h4>
              <span className="text-[11px] font-bold text-[#8F702E]">
                Blouse Qty:{' '}
                {PREDEFINED_BLOUSE_MODELS.concat(customBlouses).reduce((sum, opt) => {
                  const ex = findExisting(opt);
                  return sum + (ex ? Math.max(0, Math.floor(Number(ex.quantity) || 0)) : 0);
                }, 0)}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {PREDEFINED_BLOUSE_MODELS.map((opt) => renderGarmentRow(opt, false))}
              {customBlouses.map((opt) => renderGarmentRow(opt, true))}
            </div>
          </div>

          {/* 2. BLOUSE & SAREE / HALF SAREE */}
          <div className="p-3.5 rounded-[12px] border border-[#EFE8D8] bg-[#F7F5F2] space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black uppercase tracking-wider text-[#111111]">
                2. Blouse &amp; Saree / Half Saree
              </h4>
              <span className="text-sm font-bold text-[#8F702E]">
                Qty:{' '}
                {PREDEFINED_SAREE_WORKS.reduce((sum, opt) => {
                  const ex = findExisting(opt);
                  return sum + (ex ? Math.max(0, Math.floor(Number(ex.quantity) || 0)) : 0);
                }, 0)}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {PREDEFINED_SAREE_WORKS.map((opt) => renderGarmentRow(opt, false))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* 1. TOP WEAR */}
          <div className="p-3.5 rounded-[12px] border border-[#EFE8D8] bg-[#F7F5F2] space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black uppercase tracking-wider text-[#111111]">
                1. Top Wear (Predefined + Custom)
              </h4>
              <span className="text-sm font-bold text-[#8F702E]">
                Top Qty: {summary.totalTopQty}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {PREDEFINED_TOP_WEAR.map((opt) => renderGarmentRow(opt, false))}
              {customTops.map((opt) => renderGarmentRow(opt, true))}
            </div>
          </div>

          {/* 2. BOTTOM WEAR */}
          <div className="p-3.5 rounded-[12px] border border-[#EFE8D8] bg-[#F7F5F2] space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black uppercase tracking-wider text-[#111111]">
                2. Bottom Wear (Skirts &amp; Other Bottoms)
              </h4>
              <span className="text-sm font-bold text-[#8F702E]">
                Bottom Qty: {summary.totalBottomQty}
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-bold uppercase tracking-wider text-[#4A3E2D]">
                A. Skirt Types
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {PREDEFINED_BOTTOM_SKIRTS.map((opt) => renderGarmentRow(opt, false))}
                {customBottomSkirts.map((opt) => renderGarmentRow(opt, true))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-bold uppercase tracking-wider text-[#4A3E2D]">
                B. Other Bottom Wear
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {PREDEFINED_BOTTOM_OTHERS.map((opt) => renderGarmentRow(opt, false))}
                {customBottomOthers.map((opt) => renderGarmentRow(opt, true))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
