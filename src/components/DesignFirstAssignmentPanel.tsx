import React, { useMemo, useState } from 'react';
import {
  Check,
  Sparkles,
  Layers,
  AlertTriangle,
  BookOpen,
  CheckSquare,
  Square,
  Edit3,
  Upload,
  Loader2,
  CheckCircle2,
  Lock,
  ArrowRight,
} from 'lucide-react';
import { api } from '../services/api';
import type { GarmentSpecification } from '../types/order';
import {
  ANARKALI_MODEL_OPTIONS,
  BLOUSE_DESIGN_OPTIONS,
  BLOUSE_LINING_MATERIAL_OPTIONS,
  BLOUSE_LINING_OPTIONS,
  BLOUSE_SLEEVE_OPTIONS,
  BLOUSE_TYPE_OPTIONS,
  FROCK_LENGTH_OPTIONS,
  LONG_TOP_FLARE_OPTIONS,
  LONG_TOP_SLIT_OPTIONS,
  MATERIAL_SOURCE_OPTIONS,
  OFF_SAREE_SKIRT_MODEL_OPTIONS,
  SAREE_FINISHING_OPTIONS,
  buildGarmentSpecPatchFromDynamic,
  decodeDynamicSpecsFromNeckDepthNotes,
  getGarmentSpecBadges,
  resolveGarmentSpecFamily,
  type DynamicGarmentSpecData,
  type GarmentSpecFamily,
} from '../data/garmentSpecifications';
import {
  NeckDesignCatalogueModal,
  type SelectedCatalogueNeckPair,
} from './NeckDesignCatalogueModal';
import { formatCatalogueDisplayCode } from '../data/neckDesignCatalog';

export type AssignmentCategoryKey =
  | 'neckDesign'
  | 'sleeveType'
  | 'blouseType'
  | 'lining'
  | 'liningMaterial'
  | 'materialSource'
  | 'longTopSlit'
  | 'longTopFlare'
  | 'anarkaliModel'
  | 'frockLength'
  | 'offSareeSkirtModel'
  | 'sareeFinishing';

export interface AssignmentOptionItem {
  value: string;
  label: string;
  sublabel?: string;
  extraDynamic?: Partial<DynamicGarmentSpecData>;
}

export interface AssignmentCategoryDef {
  key: AssignmentCategoryKey;
  label: string;
  applicableFamilies: GarmentSpecFamily[];
  options: AssignmentOptionItem[];
}

export interface CatalogueAdminDesignItem {
  id: string;
  name: string;
  code?: string;
  designCategory?: string;
  compatibleGarments?: string[];
}

const NECK_OPTIONS_BASE: AssignmentOptionItem[] = [
  { value: 'Boat Neck', label: 'Boat Neck' },
  { value: 'U Neck', label: 'U Neck' },
  { value: 'Square Neck', label: 'Square Neck' },
  { value: 'Design Neck', label: 'Design Neck' },
  { value: 'Fancy Neck', label: 'Fancy Neck' },
  { value: 'New Neck', label: 'New Neck' },
  { value: 'Shop Design', label: 'Shop Design' },
  { value: 'WhatsApp Design', label: 'WhatsApp Design', sublabel: 'Upload screenshot' },
  ...BLOUSE_DESIGN_OPTIONS.filter(
    (d) =>
      ![
        'Round Neck',
        'V Neck',
        'Square Neck',
        'Design Neck',
        'Fancy Neck',
        'New Neck',
        'Shop Design',
        'WhatsApp Design',
        'Catalogue Design',
      ].includes(d)
  ).map((d) => ({ value: d, label: d })),
];

export function buildAssignmentCategories(
  garmentSpecs: GarmentSpecification[],
  adminDesigns: CatalogueAdminDesignItem[] = []
): AssignmentCategoryDef[] {
  const presentFamilies = new Set<GarmentSpecFamily>(
    garmentSpecs.map((s) => resolveGarmentSpecFamily(s.category || s.title))
  );

  const extraAdminNeckOptions: AssignmentOptionItem[] = adminDesigns
    .filter((d) => ['FRONT_NECK', 'BACK_NECK', 'NECK', 'OTHER'].includes(String(d.designCategory || '').toUpperCase()))
    .filter((d) => !NECK_OPTIONS_BASE.some((b) => b.value.toLowerCase() === String(d.name || '').toLowerCase()))
    .map((d) => ({
      value: d.name,
      label: d.code ? `${d.name} (${d.code})` : d.name,
      sublabel: 'Admin Catalogue',
    }));

  const allDefs: AssignmentCategoryDef[] = [
    {
      key: 'neckDesign',
      label: 'Neck Design',
      applicableFamilies: ['BLOUSE', 'OFF_SAREE', 'LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP'],
      options: [...NECK_OPTIONS_BASE, ...extraAdminNeckOptions],
    },
    {
      key: 'sleeveType',
      label: 'Sleeve Design',
      applicableFamilies: ['BLOUSE', 'OFF_SAREE', 'LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP'],
      options: BLOUSE_SLEEVE_OPTIONS.map((s) => ({ value: s, label: s })),
    },
    {
      key: 'blouseType',
      label: 'Blouse Cut / Type',
      applicableFamilies: ['BLOUSE', 'OFF_SAREE'],
      options: BLOUSE_TYPE_OPTIONS.map((t) => ({ value: t, label: t })),
    },
    {
      key: 'lining',
      label: 'Lining',
      applicableFamilies: ['BLOUSE', 'OFF_SAREE', 'LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP', 'BOTTOM'],
      options: [
        { value: 'Lining', label: 'With Lining', sublabel: 'Choose Cotton / Synthetic below' },
        { value: 'No Lining', label: 'No Lining' },
      ],
    },
    {
      key: 'materialSource',
      label: 'Material Source',
      applicableFamilies: ['BLOUSE', 'OFF_SAREE', 'SAREE', 'LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP', 'BOTTOM'],
      options: MATERIAL_SOURCE_OPTIONS.map((m) => ({
        value: m,
        label: m === 'Self' ? 'Self (Customer Material)' : 'Shop Material',
      })),
    },
    {
      key: 'longTopSlit',
      label: 'Kurti / Top Slit',
      applicableFamilies: ['LONG_TOP', 'OTHER_TOP'],
      options: LONG_TOP_SLIT_OPTIONS.map((o) => ({ value: o, label: o })),
    },
    {
      key: 'longTopFlare',
      label: 'Kurti / Top Flare',
      applicableFamilies: ['LONG_TOP', 'OTHER_TOP'],
      options: LONG_TOP_FLARE_OPTIONS.map((o) => ({ value: o, label: o })),
    },
    {
      key: 'anarkaliModel',
      label: 'Anarkali Model',
      applicableFamilies: ['ANARKALI'],
      options: ANARKALI_MODEL_OPTIONS.map((o) => ({ value: o, label: o })),
    },
    {
      key: 'frockLength',
      label: 'Frock Length',
      applicableFamilies: ['FROCK'],
      options: FROCK_LENGTH_OPTIONS.map((o) => ({ value: o, label: o })),
    },
    {
      key: 'offSareeSkirtModel',
      label: 'Skirt / Pleat Model',
      applicableFamilies: ['OFF_SAREE', 'BOTTOM'],
      options: OFF_SAREE_SKIRT_MODEL_OPTIONS.map((o) => ({ value: o, label: o })),
    },
    {
      key: 'sareeFinishing',
      label: 'Saree Finishing',
      applicableFamilies: ['SAREE', 'OFF_SAREE'],
      options: SAREE_FINISHING_OPTIONS.map((o) => ({ value: o, label: o })),
    },
  ];

  return allDefs.filter((def) => def.applicableFamilies.some((f) => presentFamilies.has(f)));
}

export function getAssignedValueForCategory(
  spec: GarmentSpecification,
  key: AssignmentCategoryKey
): string {
  const dyn: DynamicGarmentSpecData =
    spec.dynamicSpecs || decodeDynamicSpecsFromNeckDepthNotes(spec.neckDepthNotes).dynamicSpecs || { specVersion: 2 };

  switch (key) {
    case 'neckDesign':
      if (dyn.blouseDesign === 'Catalogue Design') {
        return dyn.catalogueFrontDesignName || dyn.catalogueDesignCode || 'Catalogue Design';
      }
      return dyn.blouseDesign || (spec.neckType && spec.neckType !== 'Standard' ? spec.neckType : '');
    case 'sleeveType':
      return dyn.sleeveType || spec.sleeveType || '';
    case 'blouseType':
      return dyn.blouseType || spec.garmentType || '';
    case 'lining': {
      const mat = dyn.liningMaterial ? ` (${dyn.liningMaterial})` : '';
      if (dyn.lining === 'Lining') return `Lining${mat}`;
      if (dyn.lining === 'No Lining') return 'No Lining';
      return spec.lining === 'No' ? 'No Lining' : spec.lining === 'Yes' ? 'Lining' : '';
    }
    case 'liningMaterial':
      return dyn.liningMaterial || '';
    case 'materialSource':
      return dyn.materialSource || '';
    case 'longTopSlit':
      return dyn.longTopSlit || '';
    case 'longTopFlare':
      return dyn.longTopFlare || '';
    case 'anarkaliModel':
      return dyn.anarkaliModel || '';
    case 'frockLength':
      return dyn.frockLength || '';
    case 'offSareeSkirtModel':
      return dyn.offSareeSkirtModel || '';
    case 'sareeFinishing':
      return Array.isArray(dyn.sareeFinishing) ? dyn.sareeFinishing.join(', ') : '';
    default:
      return '';
  }
}

/**
 * Pure helper: Applies a selected design option to all selected garment piece indices
 * simultaneously while leaving unselected pieces untouched.
 */
export function applyDesignOptionToPieces(
  garmentSpecs: GarmentSpecification[],
  selectedIndices: number[],
  categoryKey: AssignmentCategoryKey,
  optionValue: string,
  extraDynamic?: Partial<DynamicGarmentSpecData>
): GarmentSpecification[] {
  const selectedSet = new Set(selectedIndices);
  return garmentSpecs.map((spec, idx) => {
    if (!selectedSet.has(idx)) return spec;
    const family = resolveGarmentSpecFamily(spec.category || spec.title);
    const curDyn: DynamicGarmentSpecData =
      spec.dynamicSpecs ||
      decodeDynamicSpecsFromNeckDepthNotes(spec.neckDepthNotes).dynamicSpecs || {
        specVersion: 2,
        family,
      };

    const nextPartial: Partial<DynamicGarmentSpecData> = {
      ...curDyn,
      ...(extraDynamic || {}),
      specVersion: 2,
      family,
    };

    // Ensure Half Saree (OFF_SAREE) preserves the active component so sanitizeDynamicSpecs never strips assigned fields
    if (family === 'OFF_SAREE') {
      nextPartial.offSareeEnabled = true;
      const existingComps = Array.isArray(curDyn.offSareeComponents) ? [...curDyn.offSareeComponents] : [];
      if (['neckDesign', 'sleeveType', 'blouseType', 'lining', 'liningMaterial'].includes(categoryKey)) {
        if (!existingComps.includes('Half Saree Blouse')) existingComps.push('Half Saree Blouse');
      } else if (categoryKey === 'offSareeSkirtModel') {
        if (!existingComps.includes('Skirt')) existingComps.push('Skirt');
      } else if (categoryKey === 'sareeFinishing') {
        if (!existingComps.includes('Half Saree')) existingComps.push('Half Saree');
      }
      nextPartial.offSareeComponents = existingComps;
    }

    if (categoryKey === 'neckDesign') {
      nextPartial.blouseDesign = optionValue as any;
    } else if (categoryKey === 'sleeveType') {
      nextPartial.sleeveType = optionValue as any;
    } else if (categoryKey === 'blouseType') {
      nextPartial.blouseType = optionValue;
    } else if (categoryKey === 'lining') {
      nextPartial.lining = optionValue as any;
      if (optionValue === 'No Lining') nextPartial.liningMaterial = undefined;
    } else if (categoryKey === 'liningMaterial') {
      nextPartial.lining = 'Lining';
      nextPartial.liningMaterial = optionValue as any;
    } else if (categoryKey === 'materialSource') {
      nextPartial.materialSource = optionValue as any;
    } else if (categoryKey === 'longTopSlit') {
      nextPartial.longTopSlit = optionValue as any;
    } else if (categoryKey === 'longTopFlare') {
      nextPartial.longTopFlare = optionValue as any;
    } else if (categoryKey === 'anarkaliModel') {
      nextPartial.anarkaliModel = optionValue as any;
    } else if (categoryKey === 'frockLength') {
      nextPartial.frockLength = optionValue as any;
    } else if (categoryKey === 'offSareeSkirtModel') {
      nextPartial.offSareeSkirtModel = optionValue as any;
    } else if (categoryKey === 'sareeFinishing') {
      nextPartial.sareeFinishing = [optionValue as any];
    }

    const patch = buildGarmentSpecPatchFromDynamic(spec.category || spec.title, nextPartial);
    return {
      ...spec,
      ...patch,
      ...(categoryKey === 'neckDesign' && optionValue !== 'Catalogue Design'
        ? { frontNeckDesign: optionValue }
        : {}),
      ...(categoryKey === 'sleeveType' ? { sleeveType: optionValue } : {}),
      ...(categoryKey === 'blouseType' ? { garmentType: optionValue } : {}),
    };
  });
}

interface DesignFirstAssignmentPanelProps {
  garmentSpecs: GarmentSpecification[];
  adminDesigns?: CatalogueAdminDesignItem[];
  onApplyBatchUpdate: (updatedSpecs: GarmentSpecification[]) => void;
}

export const DesignFirstAssignmentPanel: React.FC<DesignFirstAssignmentPanelProps> = ({
  garmentSpecs,
  adminDesigns = [],
  onApplyBatchUpdate,
}) => {
  const categories = useMemo(
    () => buildAssignmentCategories(garmentSpecs, adminDesigns),
    [garmentSpecs, adminDesigns]
  );

  const [activeCategoryKey, setActiveCategoryKey] = useState<AssignmentCategoryKey>('neckDesign');
  const [selectedOption, setSelectedOption] = useState<AssignmentOptionItem | null>(null);
  const [selectedPieceIndices, setSelectedPieceIndices] = useState<number[]>([]);
  const [unlockedPieceIndices, setUnlockedPieceIndices] = useState<number[]>([]);
  const [confirmOverwrite, setConfirmOverwrite] = useState<{
    conflicts: { title: string; existingValue: string }[];
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const [waDesignUrl, setWaDesignUrl] = useState<string>('');
  const [uploadingWa, setUploadingWa] = useState<boolean>(false);
  const [waError, setWaError] = useState<string | null>(null);

  const handleUploadWaDesign = async (file?: File | null) => {
    if (!file) return;
    setWaError(null);
    const mime = (file.type || '').toLowerCase();
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mime)) {
      setWaError('Please select a JPG, PNG, or WEBP screenshot.');
      return;
    }
    setUploadingWa(true);
    try {
      const res = await api.uploadOrderReferenceImage({
        file,
        orderId: '',
        garmentItemId: 'whatsapp-design',
        garmentType: 'Neck Design',
        customerId: '',
        branchId: 'BR-001',
        title: 'WhatsApp Neck Design Reference',
        notes: 'WhatsApp Design',
      });
      if (res.ok && res.media?.url) {
        setWaDesignUrl(res.media.url);
        setSelectedOption({
          value: 'WhatsApp Design',
          label: 'WhatsApp Design',
          sublabel: 'Image attached',
          extraDynamic: { whatsappDesignImageUrl: res.media.url },
        });
      } else {
        setWaError(res.error || 'Failed to upload WhatsApp design image.');
      }
    } catch (err: any) {
      setWaError(err?.message || 'Upload failed.');
    } finally {
      setUploadingWa(false);
    }
  };

  const activeCategoryIndex = Math.max(
    0,
    categories.findIndex((c) => c.key === activeCategoryKey)
  );
  const activeCategory = categories[activeCategoryIndex] || categories[0];

  const isCategoryComplete = (cat: AssignmentCategoryDef): boolean => {
    const compat = garmentSpecs.filter((s) =>
      cat.applicableFamilies.includes(resolveGarmentSpecFamily(s.category || s.title))
    );
    if (compat.length === 0) return true;
    return compat.every((s) => Boolean(getAssignedValueForCategory(s, cat.key)));
  };

  // Highest unlocked step index: sequential gating so user cannot skip ahead without completing prior steps
  const highestUnlockedIndex = useMemo(() => {
    let unlocked = 0;
    for (let i = 0; i < categories.length; i++) {
      if (isCategoryComplete(categories[i])) {
        unlocked = Math.min(categories.length - 1, i + 1);
      } else {
        break;
      }
    }
    return unlocked;
  }, [categories, garmentSpecs]);

  const activeCategoryComplete = activeCategory ? isCategoryComplete(activeCategory) : false;
  const hasNextCategory = activeCategoryIndex < categories.length - 1;

  const compatibleIndices = useMemo(() => {
    if (!activeCategory) return [];
    return garmentSpecs
      .map((s, idx) => ({ idx, fam: resolveGarmentSpecFamily(s.category || s.title) }))
      .filter((x) => activeCategory.applicableFamilies.includes(x.fam))
      .map((x) => x.idx);
  }, [garmentSpecs, activeCategory]);

  const togglePiece = (idx: number) => {
    setConfirmOverwrite(null);
    setSelectedPieceIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const executeApply = (skipConfirm = false) => {
    if (!activeCategory || !selectedOption || selectedPieceIndices.length === 0) return;

    if (!skipConfirm) {
      const conflicts = selectedPieceIndices
        .filter((idx) => !unlockedPieceIndices.includes(idx))
        .map((idx) => ({
          title: garmentSpecs[idx]?.title || `Garment ${idx + 1}`,
          existingValue: getAssignedValueForCategory(garmentSpecs[idx], activeCategory.key),
        }))
        .filter((c) => c.existingValue && c.existingValue !== selectedOption.value);

      if (conflicts.length > 0) {
        setConfirmOverwrite({ conflicts });
        return;
      }
    }

    const updated = applyDesignOptionToPieces(
      garmentSpecs,
      selectedPieceIndices,
      activeCategory.key,
      selectedOption.value,
      selectedOption.extraDynamic
    );
    onApplyBatchUpdate(updated);

    const appliedNames = selectedPieceIndices
      .map((i) => garmentSpecs[i]?.title || `Piece ${i + 1}`)
      .join(', ');
    setStatusMsg(`Applied "${selectedOption.label}" (${activeCategory.label}) to ${appliedNames}.`);
    setConfirmOverwrite(null);
    setSelectedPieceIndices([]);
    setUnlockedPieceIndices([]);
  };

  // Group garment pieces by category label for display
  const groupedPieces = useMemo(() => {
    const map = new Map<string, { spec: GarmentSpecification; idx: number }[]>();
    garmentSpecs.forEach((spec, idx) => {
      const key = String(spec.category || 'Garment').trim();
      const list = map.get(key) || [];
      list.push({ spec, idx });
      map.set(key, list);
    });
    return Array.from(map.entries());
  }, [garmentSpecs]);

  if (!garmentSpecs.length || !activeCategory) {
    return (
      <div className="p-6 rounded-[10px] border border-[#EFE8D8] bg-[#FFFDF7] text-center text-xs text-[#4A3E2D]">
        Select at least one garment in Step 2 to assign designs.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 8.1 Garment Groups Overview */}
      <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#8F702E]">
          Your Garments ({garmentSpecs.length} Individual Pieces)
        </p>
        <div className="flex flex-wrap gap-4">
          {groupedPieces.map(([catName, items]) => (
            <div key={catName} className="space-y-1">
              <p className="text-[10px] font-bold uppercase text-[#4A3E2D]">
                {catName} — {items.length} {items.length === 1 ? 'Piece' : 'Pieces'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {items.map(({ spec, idx }) => {
                  const val = getAssignedValueForCategory(spec, activeCategory.key);
                  return (
                    <span
                      key={spec.id || idx}
                      className="px-2.5 py-1 rounded-[6px] border border-[#EFE8D8] bg-white text-[11px] font-semibold text-[#080808]"
                    >
                      {spec.title}
                      {val ? <span className="text-[#8F702E]"> · {val}</span> : null}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 8.2 Vertical Step-by-Step Configuration + Design-First Assignment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Vertical Stepper */}
        <div className="lg:col-span-3 space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8F702E] px-1">
            Design Steps (Complete in Order)
          </p>
          {categories.map((cat, idx) => {
            const completed = isCategoryComplete(cat);
            const unlocked = idx <= highestUnlockedIndex;
            const isActive = activeCategory.key === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  if (!unlocked) return;
                  setActiveCategoryKey(cat.key);
                  setSelectedOption(null);
                  setSelectedPieceIndices([]);
                  setConfirmOverwrite(null);
                  setStatusMsg(null);
                }}
                className={`w-full px-3 py-2.5 rounded-[8px] border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-all ${
                  isActive
                    ? 'bg-[#080808] text-[#D6B66B] border-[#080808] shadow-xs cursor-pointer'
                    : completed
                      ? 'bg-[#FFFDF7] text-[#105C3B] border-[#168451]/40 hover:border-[#168451] cursor-pointer'
                      : unlocked
                        ? 'bg-white text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B] cursor-pointer'
                        : 'bg-[#FFFDF7]/60 text-[#4A3E2D]/50 border-[#EFE8D8] cursor-not-allowed'
                }`}
              >
                <span className="truncate">
                  {idx + 1}. {cat.label}
                </span>
                {completed ? (
                  <CheckCircle2 className="w-4 h-4 text-[#168451] shrink-0" />
                ) : !unlocked ? (
                  <Lock className="w-3.5 h-3.5 text-[#4A3E2D]/50 shrink-0" />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Right Workspace: Design Option First + Multi-Select Pieces */}
        <div className="lg:col-span-9 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Step A: Select Design Option First */}
            <div className="lg:col-span-6 p-4 rounded-[10px] border border-[#EFE8D8] bg-white space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#080808]">
              1. Select {activeCategory.label} First
            </p>
            {activeCategory.key === 'neckDesign' && (
              <button
                type="button"
                onClick={() => setCatalogueOpen(true)}
                className="px-3 py-1 rounded-[6px] bg-[#080808] text-[#D6B66B] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <BookOpen className="w-3 h-3" />
                <span>168 Neck Catalogue</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {activeCategory.options.map((opt) => {
              const isSelected = selectedOption?.value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setSelectedOption(opt);
                    setSelectedPieceIndices([]);
                    setUnlockedPieceIndices([]);
                    setConfirmOverwrite(null);
                  }}
                  className={`p-2.5 rounded-[8px] border text-left text-xs font-semibold cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#080808] bg-[#F5EBD0] text-[#080808] ring-1 ring-[#D6B66B]'
                      : 'border-[#EFE8D8] bg-[#FFFDF7] text-[#080808] hover:border-[#D6B66B]'
                  }`}
                >
                  <span className="block">{opt.label}</span>
                  {opt.sublabel && (
                    <span className="block text-[10px] font-normal text-[#8F702E]">{opt.sublabel}</span>
                  )}
                </button>
              );
            })}
          </div>

          {activeCategory.key === 'lining' && selectedOption?.value === 'Lining' && (
            <div className="p-3 rounded-[8px] border border-[#D6B66B] bg-[#FFFDF7] space-y-2 text-xs">
              <p className="font-bold text-[#080808]">Select Lining Material</p>
              <div className="grid grid-cols-2 gap-2">
                {BLOUSE_LINING_MATERIAL_OPTIONS.map((mat) => {
                  const matSelected = selectedOption.extraDynamic?.liningMaterial === mat;
                  return (
                    <button
                      key={mat}
                      type="button"
                      onClick={() =>
                        setSelectedOption({
                          value: 'Lining',
                          label: `Lining (${mat})`,
                          extraDynamic: { lining: 'Lining', liningMaterial: mat },
                        })
                      }
                      className={`p-2 rounded-[6px] border font-semibold cursor-pointer ${
                        matSelected
                          ? 'bg-[#080808] text-[#D6B66B] border-[#080808]'
                          : 'bg-white text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B]'
                      }`}
                    >
                      {mat}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeCategory.key === 'neckDesign' && selectedOption?.value === 'WhatsApp Design' && (
            <div className="p-3 rounded-[8px] border border-[#D6B66B] bg-[#FFFDF7] space-y-2 text-xs">
              <p className="font-bold text-[#080808]">Upload WhatsApp Design Reference Image</p>
              {waError && <p className="text-[#B42335] font-semibold">{waError}</p>}
              <div className="flex flex-wrap items-center gap-3">
                <label className="h-8 px-3 rounded-[6px] bg-[#080808] text-[#D6B66B] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  {uploadingWa ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>{uploadingWa ? 'Uploading...' : waDesignUrl ? 'Replace WhatsApp Image' : 'Upload WhatsApp Image'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploadingWa}
                    onChange={(e) => {
                      void handleUploadWaDesign(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                {waDesignUrl && (
                  <img
                    src={waDesignUrl}
                    alt="WhatsApp Design Preview"
                    className="w-12 h-12 rounded object-cover border border-[#D6B66B]"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Step B: Select Multiple Garment Pieces & Apply Simultaneously */}
        <div className="lg:col-span-6 p-4 rounded-[10px] border border-[#D6B66B] bg-[#FFFDF7] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#080808]">
              2. Apply {selectedOption ? `"${selectedOption.label}"` : activeCategory.label} to Which Pieces?
            </p>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  const unlockedIndices = compatibleIndices.filter((idx) => {
                    const existingVal = getAssignedValueForCategory(garmentSpecs[idx], activeCategory.key);
                    return !existingVal || unlockedPieceIndices.includes(idx);
                  });
                  setSelectedPieceIndices(unlockedIndices);
                }}
                className="font-semibold text-[#8F702E] underline cursor-pointer"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setSelectedPieceIndices([])}
                className="font-semibold text-[#4A3E2D] underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {compatibleIndices.map((idx) => {
              const spec = garmentSpecs[idx];
              const existingVal = getAssignedValueForCategory(spec, activeCategory.key);
              const isLockedByOtherDesign =
                Boolean(existingVal) && !unlockedPieceIndices.includes(idx);
              const checked = !isLockedByOtherDesign && selectedPieceIndices.includes(idx);
              const thumbUrl = Array.isArray(spec.referenceImages) && spec.referenceImages[0]?.url
                ? spec.referenceImages[0].url
                : '';
              return (
                <div
                  key={spec.id || idx}
                  className={`w-full p-2.5 rounded-[8px] border text-left text-xs transition-all flex items-center justify-between gap-2 ${
                    isLockedByOtherDesign
                      ? 'border-[#EFE8D8] bg-[#FFFDF7]/60 text-[#4A3E2D]/70'
                      : checked
                        ? 'border-[#080808] bg-[#080808] text-white'
                        : 'border-[#EFE8D8] bg-white text-[#080808] hover:border-[#D6B66B]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={isLockedByOtherDesign}
                    onClick={() => {
                      if (!isLockedByOtherDesign) togglePiece(idx);
                    }}
                    className={`flex-1 flex items-center gap-2.5 min-w-0 text-left ${
                      isLockedByOtherDesign ? 'cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    {isLockedByOtherDesign ? (
                      <Lock className="w-4 h-4 text-[#8F702E] shrink-0" />
                    ) : checked ? (
                      <CheckSquare className="w-4 h-4 text-[#D6B66B] shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-[#4A3E2D] shrink-0" />
                    )}
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={spec.title}
                        className="w-10 h-10 rounded-[6px] object-cover border border-[#EFE8D8] shrink-0 bg-white"
                      />
                    ) : (
                      <div
                        className={`w-10 h-10 rounded-[6px] flex items-center justify-center text-[10px] font-bold shrink-0 border ${
                          checked
                            ? 'bg-[#1A160B] border-[#D6B66B]/40 text-[#D6B66B]'
                            : 'bg-[#FFFDF7] border-[#EFE8D8] text-[#8F702E]'
                        }`}
                      >
                        No Img
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold truncate">{spec.title}</p>
                      <p
                        className={`text-[11px] truncate ${
                          isLockedByOtherDesign
                            ? 'text-[#8F702E] font-semibold'
                            : checked
                              ? 'text-[#D6B66B]'
                              : !existingVal
                                ? 'text-[#B42335] font-semibold'
                                : 'text-[#105C3B] font-semibold'
                        }`}
                      >
                        {isLockedByOtherDesign
                          ? `Locked: ${existingVal}`
                          : checked && selectedOption
                            ? existingVal && existingVal !== selectedOption.value
                              ? `${existingVal} → ${selectedOption.label} (click Apply)`
                              : `${selectedOption.label} (click Apply)`
                            : existingVal || 'Not assigned'}
                      </p>
                    </div>
                  </button>
                  {isLockedByOtherDesign && (
                    <button
                      type="button"
                      onClick={() => setUnlockedPieceIndices((prev) => [...prev, idx])}
                      className="px-2 py-1 rounded-[5px] border border-[#D6B66B] bg-white text-[10px] font-bold text-[#8F702E] hover:bg-[#F5EBD0] cursor-pointer shrink-0"
                    >
                      Unlock
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {confirmOverwrite && (
            <div className="p-3 rounded-[8px] border border-[#D58A24] bg-white text-xs space-y-2">
              <p className="font-bold text-[#8F702E] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Confirm Replacement</span>
              </p>
              <p className="text-[#4A3E2D]">
                {confirmOverwrite.conflicts.map((c) => `${c.title} (${c.existingValue})`).join(', ')} already have a{' '}
                {activeCategory.label} assigned. Replace with <strong>{selectedOption?.label}</strong>?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => executeApply(true)}
                  className="px-3 py-1.5 rounded-[6px] bg-[#080808] text-[#D6B66B] font-bold cursor-pointer"
                >
                  Confirm &amp; Replace
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmOverwrite(null)}
                  className="px-3 py-1.5 rounded-[6px] border border-[#EFE8D8] text-[#4A3E2D] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={!selectedOption || selectedPieceIndices.length === 0}
            onClick={() => executeApply(false)}
            className="w-full py-2.5 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" />
            <span>
              Apply {selectedOption ? selectedOption.label : 'Option'} to {selectedPieceIndices.length} Selected Piece(s)
            </span>
          </button>

          {statusMsg && (
            <p className="text-xs font-semibold text-[#105C3B] bg-[#168451]/10 border border-[#168451]/30 rounded-[6px] px-3 py-2">
              {statusMsg}
            </p>
          )}

          {hasNextCategory && (
            <div className="pt-2 border-t border-[#EFE8D8] flex items-center justify-between gap-2 text-xs">
              <span className="text-[11px] text-[#4A3E2D]">
                {activeCategoryComplete
                  ? `${activeCategory.label} completed for all pieces!`
                  : `Assign ${activeCategory.label} to all pieces above to unlock next step.`}
              </span>
              <button
                type="button"
                disabled={!activeCategoryComplete}
                onClick={() => {
                  const nextCat = categories[activeCategoryIndex + 1];
                  if (!nextCat) return;
                  setActiveCategoryKey(nextCat.key);
                  setSelectedOption(null);
                  setSelectedPieceIndices([]);
                  setConfirmOverwrite(null);
                  setStatusMsg(null);
                }}
                className="px-3.5 py-1.5 rounded-[6px] bg-[#168451] text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>Next Step</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
        </div>
      </div>

      {/* 8.5 Live Assignment Summary Grouped by Category + Per-Piece Badges */}
      <div className="p-4 rounded-[10px] border border-[#EFE8D8] bg-white space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#080808] flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#8F702E]" />
            <span>Live Assignment Summary</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {categories.map((cat) => {
            const grouped = new Map<string, string[]>();
            garmentSpecs.forEach((s) => {
              const fam = resolveGarmentSpecFamily(s.category || s.title);
              if (!cat.applicableFamilies.includes(fam)) return;
              const val = getAssignedValueForCategory(s, cat.key);
              if (!val) return;
              const list = grouped.get(val) || [];
              list.push(s.title);
              grouped.set(val, list);
            });
            if (grouped.size === 0) return null;
            return (
              <div key={cat.key} className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F702E]">
                    {cat.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveCategoryKey(cat.key)}
                    className="text-[10px] font-semibold text-[#080808] underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Edit3 className="w-2.5 h-2.5" /> Edit
                  </button>
                </div>
                {Array.from(grouped.entries()).map(([optVal, pieces]) => (
                  <p key={optVal} className="text-[#080808]">
                    <strong>{optVal}:</strong> <span className="text-[#4A3E2D]">{pieces.join(', ')}</span>
                  </p>
                ))}
              </div>
            );
          })}
        </div>

        {/* Per-Piece Specification Table */}
        <div className="overflow-x-auto border-t border-[#EFE8D8] pt-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="text-[10px] font-bold uppercase text-[#4A3E2D] border-b border-[#EFE8D8]">
                <th className="py-1.5 pr-3">Garment Piece</th>
                <th className="py-1.5 pr-3">Assigned Specifications</th>
              </tr>
            </thead>
            <tbody>
              {garmentSpecs.map((spec, idx) => {
                const badges = getGarmentSpecBadges(spec);
                return (
                  <tr key={spec.id || idx} className="border-b border-[#EFE8D8]/60 last:border-b-0">
                    <td className="py-2 pr-3 font-bold text-[#080808] whitespace-nowrap">{spec.title}</td>
                    <td className="py-2 pr-3 text-[#4A3E2D]">
                      {badges.length > 0
                        ? badges.map((b) => (b.value ? `${b.label}: ${b.value}` : b.label)).join(' · ')
                        : 'No specifications assigned yet'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 168-Design Neck Catalogue Modal */}
      <NeckDesignCatalogueModal
        isOpen={catalogueOpen}
        garmentLabel="Selected Garments"
        onClose={() => setCatalogueOpen(false)}
        onConfirm={(pair: SelectedCatalogueNeckPair) => {
          const frontCode = pair.front ? formatCatalogueDisplayCode(pair.front) : '';
          const backCode = pair.back ? formatCatalogueDisplayCode(pair.back) : '';
          const summaryName = [
            pair.front ? `Front ${frontCode} (${pair.front.name})` : '',
            pair.back ? `Back ${backCode} (${pair.back.name})` : '',
          ]
            .filter(Boolean)
            .join(' + ');
          setSelectedOption({
            value: 'Catalogue Design',
            label: summaryName || 'Catalogue Design',
            sublabel: '168-Design Catalogue',
            extraDynamic: {
              blouseDesign: 'Catalogue Design',
              catalogueFrontDesignId: pair.front?.id,
              catalogueFrontDesignCode: frontCode,
              catalogueFrontDesignName: pair.front?.name,
              catalogueFrontDesignImage: pair.front?.image,
              catalogueBackDesignId: pair.back?.id,
              catalogueBackDesignCode: backCode,
              catalogueBackDesignName: pair.back?.name,
              catalogueBackDesignImage: pair.back?.image,
            },
          });
          setCatalogueOpen(false);
        }}
      />
    </div>
  );
};
