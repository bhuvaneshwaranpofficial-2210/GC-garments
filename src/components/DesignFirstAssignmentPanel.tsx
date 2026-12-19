import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Layers,
  BookOpen,
  Square,
  Edit3,
  Upload,
  Loader2,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { api } from '../services/api';
import type { GarmentSpecification } from '../types/order';
import {
  ANARKALI_MODEL_OPTIONS,
  BLOUSE_DESIGN_OPTIONS,
  BLOUSE_LINING_MATERIAL_OPTIONS,
  BLOUSE_LINING_OPTIONS,
  BLOUSE_LINING_SOURCE_OPTIONS,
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
  | 'knot'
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
  required?: boolean;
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
  { value: 'Boat Neck Design', label: 'Boat Neck Design' },
  { value: 'U Neck', label: 'U Neck' },
  { value: 'Square Neck', label: 'Square Neck' },
  { value: 'Design Neck', label: 'Design Neck' },
  { value: 'Fancy Neck', label: 'Fancy Neck' },
  { value: 'Work Blouse', label: 'Work Blouse', sublabel: 'With price' },
  { value: 'Hand Work Blouse', label: 'Hand Work Blouse', sublabel: 'With price' },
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
      key: 'lining',
      label: 'Lining',
      required: true,
      applicableFamilies: ['BLOUSE', 'SAREE', 'OFF_SAREE', 'LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP', 'SKIRT', 'BOTTOM'],
      options: [
        { value: 'Lining', label: 'With Lining', sublabel: 'Choose Cotton / Synthetic below' },
        { value: 'No Lining', label: 'No Lining' },
      ],
    },
    {
      key: 'sleeveType',
      label: 'Sleeve Design',
      required: true,
      applicableFamilies: ['BLOUSE', 'SAREE', 'OFF_SAREE', 'LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP'],
      options: BLOUSE_SLEEVE_OPTIONS.map((s) => ({ value: s, label: s })),
    },
    {
      key: 'neckDesign',
      label: 'Neck Design',
      required: true,
      applicableFamilies: ['BLOUSE', 'SAREE', 'OFF_SAREE', 'LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP'],
      options: [...NECK_OPTIONS_BASE, ...extraAdminNeckOptions],
    },
    {
      key: 'knot',
      label: 'Knot',
      required: false,
      applicableFamilies: ['BLOUSE', 'SAREE', 'OFF_SAREE', 'LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP'],
      options: [
        { value: 'Knot', label: 'Knot', sublabel: 'Standard tie knot' },
        { value: 'Design Knot', label: 'Design Knot', sublabel: 'Decorative / tassel knot' },
        { value: 'Not Selected', label: 'Not Selected', sublabel: 'No knot' },
      ],
    },
    {
      key: 'blouseType',
      label: 'Blouse Cut / Type',
      required: false,
      applicableFamilies: ['BLOUSE', 'SAREE', 'OFF_SAREE'],
      options: BLOUSE_TYPE_OPTIONS.map((t) => ({ value: t, label: t })),
    },
    {
      key: 'sareeFinishing',
      label: 'Saree Finishing',
      applicableFamilies: ['SAREE', 'OFF_SAREE'],
      options: SAREE_FINISHING_OPTIONS.map((o) => ({ value: o, label: o })),
    },
    {
      key: 'offSareeSkirtModel',
      label: 'Skirt / Pleat Model',
      applicableFamilies: ['OFF_SAREE', 'SKIRT'],
      options: OFF_SAREE_SKIRT_MODEL_OPTIONS.map((o) => ({ value: o, label: o })),
    },
    {
      key: 'materialSource',
      label: 'Material Source',
      applicableFamilies: ['BLOUSE', 'OFF_SAREE', 'SAREE', 'LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP', 'SKIRT', 'BOTTOM'],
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
    case 'neckDesign': {
      if (dyn.blouseDesign === 'Catalogue Design') {
        return dyn.catalogueFrontDesignName || dyn.catalogueDesignCode || 'Catalogue Design';
      }
      const baseDesign = dyn.blouseDesign || (spec.neckType && spec.neckType !== 'Standard' ? spec.neckType : '');
      if (
        (baseDesign === 'Work Blouse' || baseDesign === 'Hand Work Blouse') &&
        dyn.neckDesignPrice !== undefined &&
        dyn.neckDesignPrice > 0
      ) {
        return `${baseDesign} (₹${dyn.neckDesignPrice.toLocaleString('en-IN')})`;
      }
      return baseDesign;
    }
    case 'knot':
      return dyn.knotOption || '';
    case 'sleeveType':
      return dyn.sleeveType || spec.sleeveType || '';
    case 'blouseType':
      return dyn.blouseType || spec.garmentType || '';
    case 'lining': {
      const extras = [dyn.liningMaterial, dyn.liningSource].filter(Boolean).join(' · ');
      const mat = extras ? ` (${extras})` : '';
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
  extraDynamic?: Partial<DynamicGarmentSpecData>,
  categoryNote?: string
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
      if (optionValue !== 'Work Blouse' && optionValue !== 'Hand Work Blouse') {
        nextPartial.neckDesignPrice = undefined;
      }
    } else if (categoryKey === 'knot') {
      nextPartial.knotOption = optionValue as any;
    } else if (categoryKey === 'sleeveType') {
      nextPartial.sleeveType = optionValue as any;
    } else if (categoryKey === 'blouseType') {
      nextPartial.blouseType = optionValue;
    } else if (categoryKey === 'lining') {
      nextPartial.lining = optionValue as any;
      if (optionValue === 'No Lining') {
        nextPartial.liningMaterial = undefined;
        nextPartial.liningSource = undefined;
      }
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
      const prevFin = Array.isArray(curDyn.sareeFinishing) ? curDyn.sareeFinishing : [];
      if (optionValue === 'Falls & Zigzag') {
        nextPartial.sareeFinishing = ['Falls & Zigzag'];
      } else if (
        (optionValue === 'Falls' && prevFin.includes('Zigzag')) ||
        (optionValue === 'Zigzag' && prevFin.includes('Falls'))
      ) {
        nextPartial.sareeFinishing = ['Falls & Zigzag'];
      } else {
        nextPartial.sareeFinishing = [optionValue as any];
      }
    }

    if (categoryNote !== undefined) {
      const nextNotes = { ...(curDyn.categoryNotes || {}) };
      const trimmed = categoryNote.trim();
      if (trimmed) {
        nextNotes[categoryKey] = trimmed;
      } else {
        delete nextNotes[categoryKey];
      }
      nextPartial.categoryNotes = Object.keys(nextNotes).length > 0 ? nextNotes : undefined;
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

function renderOptionSymbol(
  categoryKey: AssignmentCategoryKey,
  value: string,
  isSelected: boolean
): React.ReactNode {
  const boxCls = `w-12 h-12 rounded-[12px] flex items-center justify-center shrink-0 text-sm font-extrabold border-2 transition-colors ${
    isSelected
      ? 'bg-[#080808] text-[#D6B66B] border-[#080808]'
      : 'bg-white text-[#8F702E] border-[#D6B66B]/60'
  }`;

  if (categoryKey === 'lining') {
    if (value === 'Lining') {
      return (
        <span className={`${boxCls} ${!isSelected ? 'text-[#168451] bg-[#168451]/10 border-[#168451]/30' : ''}`}>
          <Layers className="w-3.5 h-3.5" />
        </span>
      );
    }
    return <span className={boxCls}>✕</span>;
  }

  if (categoryKey === 'sleeveType') {
    const badgeMap: Record<string, string> = {
      Sleeveless: '0"',
      'Cap Sleeves': 'CAP',
      'Mega Sleeves': 'MGA',
      '1/4 Sleeves': '1/4',
      'Elbow Sleeves': 'ELB',
      '3/4 Sleeves': '3/4',
      'Full Sleeves': 'FUL',
    };
    return <span className={boxCls}>{badgeMap[value] || 'SLV'}</span>;
  }

  if (categoryKey === 'knot') {
    if (value === 'Design Knot') return <span className={boxCls}>DK</span>;
    if (value === 'Knot') return <span className={boxCls}>KN</span>;
    return <span className={boxCls}>✕</span>;
  }

  if (categoryKey === 'neckDesign') {
    if (value === 'Boat Neck') {
      return (
        <span className={boxCls}>
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M3 8c4 4 14 4 18 0" strokeLinecap="round" />
          </svg>
        </span>
      );
    }
    if (value === 'U Neck') {
      return (
        <span className={boxCls}>
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M6 6v6a6 6 0 0 0 12 0V6" strokeLinecap="round" />
          </svg>
        </span>
      );
    }
    if (value === 'Square Neck') {
      return (
        <span className={boxCls}>
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M6 6v10h12V6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      );
    }
    if (value === 'WhatsApp Design') {
      return (
        <span className={`${boxCls} ${!isSelected ? 'text-[#168451] bg-[#168451]/10 border-[#168451]/30' : ''}`}>
          <Upload className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (value === 'Shop Design') {
      return <span className={boxCls}>★</span>;
    }
    if (value === 'Fancy Neck' || value === 'Design Neck' || value === 'New Neck') {
      return (
        <span className={boxCls}>
          <Sparkles className="w-3.5 h-3.5" />
        </span>
      );
    }
    return <span className={boxCls}>✦</span>;
  }

  if (categoryKey === 'blouseType') {
    const cutMap: Record<string, string> = {
      '3-Dot': '3•',
      'Princess Cut': 'PC',
      'Princess Seam': 'PS',
      Katori: 'KT',
    };
    return <span className={boxCls}>{cutMap[value] || 'CUT'}</span>;
  }

  if (categoryKey === 'sareeFinishing') {
    const finMap: Record<string, string> = {
      Falls: '▬',
      Zigzag: '〰',
      'Falls & Zigzag': '▬〰',
    };
    return <span className={boxCls}>{finMap[value] || '✦'}</span>;
  }

  if (categoryKey === 'materialSource') {
    return <span className={boxCls}>{value === 'Self' ? 'SELF' : 'GCG'}</span>;
  }

  return <span className={boxCls}>◆</span>;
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

  const [activeCategoryKey, setActiveCategoryKey] = useState<AssignmentCategoryKey>('lining');
  const [selectedOption, setSelectedOption] = useState<AssignmentOptionItem | null>(null);
  const [knotChoice, setKnotChoice] = useState<'yes' | 'no' | null>(null);
  const [categoryNoteDraft, setCategoryNoteDraft] = useState<string>('');
  const [skippedCategories, setSkippedCategories] = useState<Set<AssignmentCategoryKey>>(new Set());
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

  const activeCategoryComplete = activeCategory ? isCategoryComplete(activeCategory) : false;
  const hasNextCategory = activeCategoryIndex < categories.length - 1;

  const compatibleIndices = useMemo(() => {
    if (!activeCategory) return [];
    return garmentSpecs
      .map((s, idx) => ({ idx, fam: resolveGarmentSpecFamily(s.category || s.title) }))
      .filter((x) => activeCategory.applicableFamilies.includes(x.fam))
      .map((x) => x.idx);
  }, [garmentSpecs, activeCategory]);

  const applyOptionNow = (indices: number[], optionOverride?: AssignmentOptionItem | null) => {
    const opt = optionOverride ?? selectedOption;
    if (!activeCategory || !opt || indices.length === 0) return;

    const updated = applyDesignOptionToPieces(
      garmentSpecs,
      indices,
      activeCategory.key,
      opt.value,
      opt.extraDynamic,
      categoryNoteDraft.trim() ? categoryNoteDraft : undefined
    );
    onApplyBatchUpdate(updated);

    const appliedNames = indices
      .map((i) => garmentSpecs[i]?.title || `Garment ${i + 1}`)
      .join(', ');
    setStatusMsg(`Saved "${opt.label}" for ${appliedNames}.`);
  };

  const applyNoteOnlyToCompatible = () => {
    if (!activeCategory || compatibleIndices.length === 0) return;
    const trimmed = categoryNoteDraft.trim();
    const updated = garmentSpecs.map((spec, idx) => {
      if (!compatibleIndices.includes(idx)) return spec;
      const family = resolveGarmentSpecFamily(spec.category || spec.title);
      const curDyn: DynamicGarmentSpecData =
        spec.dynamicSpecs ||
        decodeDynamicSpecsFromNeckDepthNotes(spec.neckDepthNotes).dynamicSpecs || {
          specVersion: 2,
          family,
        };
      const nextNotes = { ...(curDyn.categoryNotes || {}) };
      if (trimmed) {
        nextNotes[activeCategory.key] = trimmed;
      } else {
        delete nextNotes[activeCategory.key];
      }
      const patch = buildGarmentSpecPatchFromDynamic(spec.category || spec.title, {
        ...curDyn,
        specVersion: 2,
        family,
        categoryNotes: Object.keys(nextNotes).length > 0 ? nextNotes : undefined,
      });
      return { ...spec, ...patch };
    });
    onApplyBatchUpdate(updated);
    setStatusMsg(
      trimmed
        ? `Saved note for ${activeCategory.label}.`
        : `Cleared note for ${activeCategory.label}.`
    );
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

      {/* 8.2 Category Stepper + Design-First Assignment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Category Navigation (touch-friendly colorful kiosk pills) */}
        <div className="lg:col-span-3 space-y-2.5">
          <p className="text-sm font-extrabold uppercase tracking-wider text-[#8F702E] px-1">
            Customization Categories
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2.5">
            {categories.map((cat, idx) => {
              const completed = isCategoryComplete(cat);
              const isSkipped = !completed && skippedCategories.has(cat.key);
              const isActive = activeCategory.key === cat.key;
              const allPriorPassed = categories
                .slice(0, idx)
                .every((c) => isCategoryComplete(c) || skippedCategories.has(c.key));
              const canOpen = isActive || completed || isSkipped || allPriorPassed;
              const statusText = completed ? 'Completed' : isSkipped ? 'Skipped' : canOpen ? 'Pending' : 'Locked';
              return (
                <button
                  key={cat.key}
                  type="button"
                  disabled={!canOpen}
                  onClick={() => {
                    if (!canOpen) return;
                    setActiveCategoryKey(cat.key);
                    setSelectedOption(null);
                    setKnotChoice(null);
                    setCategoryNoteDraft('');
                    setStatusMsg(null);
                  }}
                  className={`w-full min-h-[56px] px-3.5 py-2.5 rounded-[12px] border-2 text-left text-base sm:text-lg font-extrabold flex items-center justify-between gap-2 transition-all ${
                    !canOpen
                      ? 'bg-[#F8F5EE] text-[#9A8E7A] border-[#EFE8D8] opacity-65 cursor-not-allowed'
                      : isActive
                        ? 'bg-[#080808] text-[#D6B66B] border-[#D6B66B] shadow-md cursor-pointer'
                        : completed
                          ? 'bg-emerald-50 text-emerald-950 border-emerald-500 hover:bg-emerald-100/70 cursor-pointer'
                          : 'bg-amber-50/70 text-[#080808] border-amber-300 hover:border-[#D6B66B] cursor-pointer'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block truncate">
                      {idx + 1}. {cat.label}
                    </span>
                    <span
                      className={`block text-xs sm:text-sm font-bold ${
                        !canOpen
                          ? 'text-[#9A8E7A]'
                          : isActive
                            ? 'text-[#D6B66B]/90'
                            : completed
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                      }`}
                    >
                      {statusText}
                    </span>
                  </div>
                  {completed && (
                    <span className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Workspace: Design Option First + Instant-Apply Pieces */}
        <div className="lg:col-span-9 space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Step A: Select Design Option First */}
            <div className="lg:col-span-6 p-5 rounded-[16px] border-2 border-[#EFE8D8] bg-white space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-base sm:text-lg font-extrabold uppercase tracking-wider text-[#080808]">
              1. Select {activeCategory.label} First
            </p>
            {activeCategory.key === 'neckDesign' && (
              <button
                type="button"
                onClick={() => setCatalogueOpen(true)}
                className="min-h-[48px] px-4 py-2 rounded-[10px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>168 Neck Catalogue</span>
              </button>
            )}
          </div>

          {activeCategory.key === 'knot' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setKnotChoice('yes');
                    setSelectedOption(null);
                    setStatusMsg(null);
                  }}
                  className={`min-h-[62px] p-3 rounded-[12px] border-2 text-center text-lg sm:text-xl font-extrabold cursor-pointer transition-all ${
                    knotChoice === 'yes'
                      ? 'border-[#080808] bg-[#080808] text-[#D6B66B] shadow-md'
                      : 'border-[#D6B66B]/40 bg-[#FFFDF7] text-[#080808] hover:border-[#D6B66B]'
                  }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKnotChoice('no');
                    setSelectedOption({ value: 'Not Selected', label: 'Not Selected', sublabel: 'No knot' });
                    setStatusMsg(null);
                  }}
                  className={`min-h-[62px] p-3 rounded-[12px] border-2 text-center text-lg sm:text-xl font-extrabold cursor-pointer transition-all ${
                    knotChoice === 'no'
                      ? 'border-[#080808] bg-[#080808] text-[#D6B66B] shadow-md'
                      : 'border-[#D6B66B]/40 bg-[#FFFDF7] text-[#080808] hover:border-[#D6B66B]'
                  }`}
                >
                  No
                </button>
              </div>

              {knotChoice === 'yes' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeCategory.options
                    .filter((opt) => opt.value === 'Knot' || opt.value === 'Design Knot')
                    .map((opt) => {
                      const isSelected = selectedOption?.value === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setSelectedOption(opt);
                            setStatusMsg(null);
                          }}
                          className={`min-h-[62px] p-3 rounded-[12px] border-2 text-left text-lg sm:text-xl font-extrabold cursor-pointer transition-all flex items-center gap-2.5 ${
                            isSelected
                              ? 'border-[#080808] bg-[#F5EBD0] text-[#080808] ring-2 ring-[#D6B66B] shadow-md'
                              : 'border-[#D6B66B]/40 bg-[#FFFDF7] text-[#080808] hover:border-[#D6B66B] hover:bg-white'
                          }`}
                        >
                          {renderOptionSymbol(activeCategory.key, opt.value, isSelected)}
                          <div className="min-w-0 flex-1">
                            <span className="block truncate">{opt.label}</span>
                            {opt.sublabel && (
                              <span className="block text-xs sm:text-sm font-semibold text-[#8F702E] truncate">{opt.sublabel}</span>
                            )}
                          </div>
                          {isSelected && (
                            <span className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                </div>
              )}

              {knotChoice === 'no' && (
                <p className="text-sm font-bold text-[#4A3E2D] bg-[#FFFDF7] border border-[#EFE8D8] rounded-[10px] px-3.5 py-2.5">
                  Marked as <strong>Not Selected</strong> — tap garments on the right (or Apply to All) to save.
                </p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeCategory.options.map((opt) => {
                const isSelected = selectedOption?.value === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setSelectedOption(opt);
                      setStatusMsg(null);
                    }}
                    className={`min-h-[62px] p-3 rounded-[12px] border-2 text-left text-lg sm:text-xl font-extrabold cursor-pointer transition-all flex items-center gap-2.5 ${
                      isSelected
                        ? 'border-[#080808] bg-[#F5EBD0] text-[#080808] ring-2 ring-[#D6B66B] shadow-md'
                        : 'border-[#D6B66B]/40 bg-[#FFFDF7] text-[#080808] hover:border-[#D6B66B] hover:bg-white'
                    }`}
                  >
                    {renderOptionSymbol(activeCategory.key, opt.value, isSelected)}
                    <div className="min-w-0 flex-1">
                      <span className="block truncate">{opt.label}</span>
                      {opt.sublabel && (
                        <span className="block text-xs sm:text-sm font-semibold text-[#8F702E] truncate">{opt.sublabel}</span>
                      )}
                    </div>
                    {isSelected && (
                      <span className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {activeCategory.key === 'lining' && selectedOption?.value === 'Lining' && (
            <div className="p-3.5 rounded-[10px] border-2 border-[#D6B66B] bg-[#FFFDF7] space-y-3 text-xs">
              <div className="space-y-2">
                <p className="font-extrabold uppercase tracking-wider text-[#080808]">Select Lining Material</p>
                <div className="grid grid-cols-2 gap-2">
                  {BLOUSE_LINING_MATERIAL_OPTIONS.map((mat) => {
                    const matSelected = selectedOption.extraDynamic?.liningMaterial === mat;
                    const curSource = selectedOption.extraDynamic?.liningSource;
                    const extras = [mat, curSource].filter(Boolean).join(' · ');
                    return (
                      <button
                        key={mat}
                        type="button"
                        onClick={() =>
                          setSelectedOption({
                            value: 'Lining',
                            label: `Lining (${extras})`,
                            extraDynamic: {
                              lining: 'Lining',
                              liningMaterial: mat,
                              ...(curSource ? { liningSource: curSource } : {}),
                            },
                          })
                        }
                        className={`min-h-[44px] p-2.5 rounded-[8px] border-2 text-sm font-extrabold cursor-pointer ${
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

              <div className="space-y-2 pt-2 border-t border-[#EFE8D8]">
                <p className="font-extrabold uppercase tracking-wider text-[#080808]">Lining Source (Shop / Given)</p>
                <div className="grid grid-cols-2 gap-2">
                  {BLOUSE_LINING_SOURCE_OPTIONS.map((src) => {
                    const srcSelected = selectedOption.extraDynamic?.liningSource === src;
                    const curMat = selectedOption.extraDynamic?.liningMaterial;
                    const extras = [curMat, src].filter(Boolean).join(' · ');
                    return (
                      <button
                        key={src}
                        type="button"
                        onClick={() =>
                          setSelectedOption({
                            value: 'Lining',
                            label: `Lining (${extras})`,
                            extraDynamic: {
                              lining: 'Lining',
                              ...(curMat ? { liningMaterial: curMat } : {}),
                              liningSource: src,
                            },
                          })
                        }
                        className={`min-h-[44px] p-2.5 rounded-[8px] border-2 text-sm font-extrabold cursor-pointer ${
                          srcSelected
                            ? 'bg-[#080808] text-[#D6B66B] border-[#080808]'
                            : 'bg-white text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B]'
                        }`}
                      >
                        {src}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeCategory.key === 'neckDesign' &&
            (selectedOption?.value === 'Work Blouse' || selectedOption?.value === 'Hand Work Blouse') && (
              <div className="p-3.5 rounded-[10px] border-2 border-[#D6B66B] bg-[#FFFDF7] space-y-2">
                <label className="block text-sm font-extrabold uppercase tracking-wider text-[#080808]">
                  {selectedOption.value} Price (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={
                    selectedOption.extraDynamic?.neckDesignPrice !== undefined
                      ? String(selectedOption.extraDynamic.neckDesignPrice)
                      : ''
                  }
                  onChange={(e) => {
                    const raw = e.target.value;
                    const num = raw === '' ? undefined : Math.max(0, Number(raw));
                    const validNum = num !== undefined && Number.isFinite(num) ? num : undefined;
                    setSelectedOption({
                      value: selectedOption.value,
                      label:
                        validNum && validNum > 0
                          ? `${selectedOption.value} (₹${validNum.toLocaleString('en-IN')})`
                          : selectedOption.value,
                      sublabel: 'With price',
                      extraDynamic: {
                        blouseDesign: selectedOption.value,
                        neckDesignPrice: validNum,
                      },
                    });
                  }}
                  placeholder={`Enter ${selectedOption.value} price in ₹`}
                  className="w-full min-h-[50px] px-3.5 py-2 rounded-[10px] border-2 border-[#D6B66B]/60 bg-white text-lg font-extrabold text-[#080808] focus:outline-none focus:border-[#080808]"
                />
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

          {/* Per-Design Note (at the last of every design category) */}
          <div className="pt-3 border-t border-[#EFE8D8] space-y-2">
            <label className="block text-sm font-extrabold uppercase tracking-wider text-[#4A3E2D]">
              Note for {activeCategory.label} (Optional)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={categoryNoteDraft}
                onChange={(e) => setCategoryNoteDraft(e.target.value)}
                placeholder={`Add note for ${activeCategory.label}...`}
                className="flex-1 min-h-[48px] px-3.5 py-2 rounded-[10px] border-2 border-[#D6B66B]/60 bg-[#FFFDF7] text-base font-medium text-[#080808] placeholder:text-[#8F702E]/70 focus:outline-none focus:border-[#080808]"
              />
              <button
                type="button"
                onClick={applyNoteOnlyToCompatible}
                className="min-h-[48px] px-4 py-2 rounded-[10px] bg-[#080808] text-[#D6B66B] border-2 border-[#080808] text-sm font-extrabold hover:bg-[#1A160B] cursor-pointer whitespace-nowrap"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>

        {/* Step B: Instant-Apply Garment List (No separate Apply button needed) */}
        <div className="lg:col-span-6 p-5 rounded-[14px] border-2 border-[#D6B66B] bg-[#FFFDF7] space-y-4">
          {(() => {
            const unassignedIndices = compatibleIndices.filter(
              (idx) => !getAssignedValueForCategory(garmentSpecs[idx], activeCategory.key)
            );
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-base sm:text-lg font-extrabold uppercase tracking-wider text-[#080808] leading-snug">
                    {selectedOption
                      ? `2. Tap garments for "${selectedOption.label}"`
                      : `2. Garments (${activeCategory.label})`}
                  </p>
                  {selectedOption && (
                    <div className="flex items-center gap-2 text-sm shrink-0 whitespace-nowrap">
                      {unassignedIndices.length > 0 && (
                        <button
                          type="button"
                          onClick={() => applyOptionNow(unassignedIndices)}
                          className="min-h-[46px] px-4 py-2 rounded-[10px] bg-[#D6B66B] border-2 border-[#080808] font-extrabold text-[#080808] hover:bg-[#E5C880] cursor-pointer whitespace-nowrap"
                        >
                          Apply to Remaining
                        </button>
                      )}
                      {compatibleIndices.length > 1 && (
                        <button
                          type="button"
                          onClick={() => applyOptionNow(compatibleIndices)}
                          className="min-h-[46px] px-4 py-2 rounded-[10px] bg-white border-2 border-[#D6B66B] font-extrabold text-[#080808] hover:bg-[#F5EBD0] cursor-pointer whitespace-nowrap"
                        >
                          Apply to All
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  {compatibleIndices.map((idx) => {
                    const spec = garmentSpecs[idx];
                    const existingVal = getAssignedValueForCategory(spec, activeCategory.key);
                    const isSameAsSelected = Boolean(
                      selectedOption &&
                        (existingVal === selectedOption.value || existingVal === selectedOption.label)
                    );
                    const thumbUrl =
                      Array.isArray(spec.referenceImages) && spec.referenceImages[0]?.url
                        ? spec.referenceImages[0].url
                        : '';
                    return (
                      <button
                        key={spec.id || idx}
                        type="button"
                        onClick={() => {
                          if (!selectedOption) {
                            setStatusMsg(`Please select a ${activeCategory.label} option on the left first.`);
                            return;
                          }
                          applyOptionNow([idx]);
                        }}
                        className={`w-full min-h-[68px] p-3 rounded-[12px] border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                          isSameAsSelected
                            ? 'border-[#D6B66B] bg-[#080808] text-white shadow-md'
                            : existingVal
                              ? 'border-emerald-500 bg-emerald-50/70 text-[#080808] hover:bg-emerald-100/60'
                              : 'border-rose-400 bg-rose-50/60 text-[#080808] hover:border-[#D6B66B]'
                        }`}
                      >
                        <div className="flex-1 flex items-center gap-3.5 min-w-0">
                          {isSameAsSelected ? (
                            <span className="w-8 h-8 rounded-full bg-[#D6B66B] text-[#080808] flex items-center justify-center shrink-0">
                              <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                            </span>
                          ) : existingVal ? (
                            <span className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                            </span>
                          ) : (
                            <span className="w-8 h-8 rounded-[8px] bg-white border-2 border-rose-500 text-rose-600 flex items-center justify-center shrink-0">
                              <Square className="w-5 h-5" />
                            </span>
                          )}
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={spec.title}
                              className="w-16 h-16 rounded-[10px] object-cover border-2 border-[#EFE8D8] shrink-0 bg-white"
                            />
                          ) : (
                            <div
                              className={`w-16 h-16 rounded-[10px] flex items-center justify-center text-xs font-bold shrink-0 border-2 ${
                                isSameAsSelected
                                  ? 'bg-[#1A160B] border-[#D6B66B]/60 text-[#D6B66B]'
                                  : 'bg-white border-[#EFE8D8] text-[#8F702E]'
                              }`}
                            >
                              No Photo
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-extrabold text-lg sm:text-xl truncate">{spec.title}</p>
                            <p
                              className={`text-sm sm:text-base truncate ${
                                isSameAsSelected
                                  ? 'text-[#D6B66B] font-bold'
                                  : !existingVal
                                    ? 'text-rose-700 font-bold'
                                    : 'text-emerald-800 font-bold'
                              }`}
                            >
                              {existingVal || 'Not selected yet'}
                            </p>
                            {(() => {
                              const dyn =
                                spec.dynamicSpecs ||
                                decodeDynamicSpecsFromNeckDepthNotes(spec.neckDepthNotes).dynamicSpecs;
                              const noteVal = dyn?.categoryNotes?.[activeCategory.key];
                              if (!noteVal) return null;
                              return (
                                <p
                                  className={`text-xs sm:text-sm truncate mt-0.5 ${
                                    isSameAsSelected ? 'text-white/80' : 'text-[#5A4B32]'
                                  }`}
                                >
                                  Note: {noteVal}
                                </p>
                              );
                            })()}
                          </div>
                        </div>
                        {selectedOption && !isSameAsSelected && (
                          <span
                            className={`px-4 py-2 rounded-[10px] text-sm font-extrabold shrink-0 whitespace-nowrap border-2 ${
                              existingVal
                                ? 'bg-[#080808] text-[#D6B66B] border-[#080808]'
                                : 'bg-[#D6B66B] text-[#080808] border-[#080808]'
                            }`}
                          >
                            {existingVal ? 'Switch' : 'Apply'}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {!selectedOption && (
                  <div className="p-4 rounded-[12px] border-2 border-dashed border-[#D6B66B] bg-white text-center text-base font-semibold text-[#4A3E2D]">
                    Select a {activeCategory.label} option on the left, then tap any garment above to save it immediately.
                  </div>
                )}

                {statusMsg && (
                  <p className="text-base font-bold text-emerald-900 bg-emerald-100 border-2 border-emerald-500 rounded-[12px] px-4 py-3">
                    {statusMsg}
                  </p>
                )}

                <div className="pt-3 border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3 text-base">
                  <span className={`text-base font-bold ${activeCategoryComplete ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {activeCategoryComplete
                      ? `✓ ${activeCategory.label} completed for all ${compatibleIndices.length} garments`
                      : `Select ${activeCategory.label} for all ${compatibleIndices.length} garments to continue`}
                  </span>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (categoryNoteDraft.trim()) applyNoteOnlyToCompatible();
                        setSkippedCategories((prev) => {
                          const next = new Set(prev);
                          next.add(activeCategory.key);
                          return next;
                        });
                        const nextCat = categories[activeCategoryIndex + 1];
                        if (nextCat) {
                          setActiveCategoryKey(nextCat.key);
                          setSelectedOption(null);
                          setKnotChoice(null);
                          setCategoryNoteDraft('');
                          setStatusMsg(null);
                        } else {
                          setStatusMsg(`Skipped ${activeCategory.label}. Tap "Review Complete Intake" below to continue.`);
                        }
                      }}
                      className="min-h-[62px] px-5 py-3.5 rounded-[12px] bg-white hover:bg-[#F5EBD0] text-[#4A3E2D] border-2 border-[#D6B66B] text-base font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <span>Skip</span>
                    </button>
                    {hasNextCategory && (
                      <button
                        type="button"
                        disabled={!activeCategoryComplete}
                        onClick={() => {
                          if (!activeCategoryComplete) return;
                          if (categoryNoteDraft.trim()) applyNoteOnlyToCompatible();
                          const nextCat = categories[activeCategoryIndex + 1];
                          if (!nextCat) return;
                          setActiveCategoryKey(nextCat.key);
                          setSelectedOption(null);
                          setKnotChoice(null);
                          setCategoryNoteDraft('');
                          setStatusMsg(null);
                        }}
                        className={`min-h-[62px] px-7 py-3.5 rounded-[12px] text-lg font-extrabold inline-flex items-center gap-2 shrink-0 whitespace-nowrap shadow-md transition-all ${
                          activeCategoryComplete
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                            : 'bg-[#E5DFD3] text-[#8A7E6B] cursor-not-allowed opacity-75'
                        }`}
                      >
                        <span>Next: {categories[activeCategoryIndex + 1]?.label}</span>
                        <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                      </button>
                    )}
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      </div>
        </div>
      </div>

      {/* Per-Dress Individual Notes (Every Dress Has Its Own Note) */}
      <div className="p-4 sm:p-5 rounded-[14px] border-2 border-[#D6B66B] bg-[#FFFDF7] space-y-3">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-[#080808]">
            Notes for Every Dress (Optional)
          </h3>
          <p className="text-xs font-semibold text-[#5A4B32]">
            Add specific instructions for each individual dress (saved to database, View Order, and Printout).
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {garmentSpecs.map((spec, idx) => (
            <div
              key={spec.id || idx}
              className="p-3 rounded-[10px] border border-[#EFE8D8] bg-white space-y-1.5"
            >
              <label className="block text-sm font-extrabold text-[#080808]">
                {idx + 1}. {spec.title || `${spec.category} 0${idx + 1}`}
              </label>
              <input
                type="text"
                value={spec.customerInstructions || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const updated = garmentSpecs.map((item, i) =>
                    i === idx ? { ...item, customerInstructions: val } : item
                  );
                  onApplyBatchUpdate(updated);
                }}
                placeholder={`Enter note for ${spec.title || spec.category}...`}
                className="w-full min-h-[46px] px-3.5 py-2 rounded-[8px] border-2 border-[#D6B66B]/60 bg-[#FFFDF7] text-sm sm:text-base font-medium text-[#080808] placeholder:text-[#8F702E]/70 focus:outline-none focus:border-[#080808]"
              />
            </div>
          ))}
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
