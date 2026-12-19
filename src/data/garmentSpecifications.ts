import type { GarmentSpecification } from '../types/order';

export type BlouseLiningOption = 'No Lining' | 'Lining';
export type BlouseLiningMaterialOption = 'Synthetic' | 'Cotton';
export type BlouseLiningSourceOption = 'Shop' | 'Given';
export type BlouseTypeOption = '3-Dot' | 'Princess Cut' | 'Princess Seam' | 'Katori' | string;
export type BlouseSleeveOption =
  | 'Sleeveless'
  | 'Cap Sleeves'
  | 'Mega Sleeves'
  | '1/4 Sleeves'
  | 'Elbow Sleeves'
  | '3/4 Sleeves'
  | 'Full Sleeves';
export type KnotOption = 'Knot' | 'Design Knot' | 'Not Selected';
export type SareeFinishingOption = 'Falls' | 'Zigzag' | 'Falls & Zigzag';
export type BlouseDesignOption =
  | 'Round Neck'
  | 'Square Neck'
  | 'New Neck'
  | 'Shop Design'
  | 'WhatsApp Design'
  | 'Catalogue Design'
  | string;
export type OffSareeComponentOption = 'Half Saree Blouse' | 'Half Saree' | 'Skirt';
export type OffSareeSkirtModelOption =
  | 'Box Pleat'
  | '1×2 Half-Inch Pleat'
  | 'One-Inch Pleat'
  | 'Gathering'
  | 'Half Umbrella'
  | 'Full Umbrella'
  | 'Kali Type'
  | 'Fish Cut';

export type MaterialSourceOption = 'Self' | 'Shop';
export type LongTopSlitOption = 'Slit' | 'Narrow Long Side Slit' | 'No Slit';
export type LongTopFlareOption = 'Full Flare' | 'Half Umbrella' | 'Full Umbrella';
export type AnarkaliModelOption = 'Half Umbrella' | 'Full Umbrella';
export type FrockLengthOption = 'Full Length Frock' | '3×4 Frock' | 'Half Length Frock';

export interface NeckShapeCatalogEntry {
  id: string;
  label: string;
  code?: string;
}

/**
 * Data-driven manual Neck Shape catalog.
 * Entries will be populated from the approved boutique catalog without hardcoding invented names.
 * Previously saved neck shape labels are always preserved and selectable.
 */
export const NECK_SHAPE_CATALOG: readonly NeckShapeCatalogEntry[] = [] as const;

export const BLOUSE_LINING_OPTIONS: readonly BlouseLiningOption[] = ['No Lining', 'Lining'] as const;
export const BLOUSE_LINING_MATERIAL_OPTIONS: readonly BlouseLiningMaterialOption[] = ['Synthetic', 'Cotton'] as const;
export const BLOUSE_LINING_SOURCE_OPTIONS: readonly BlouseLiningSourceOption[] = ['Shop', 'Given'] as const;
export const BLOUSE_TYPE_OPTIONS: readonly string[] = [
  '3-Dot',
  'Princess Cut',
  'Princess Seam',
  'Katori',
] as const;
export const BLOUSE_SLEEVE_OPTIONS: readonly BlouseSleeveOption[] = [
  'Sleeveless',
  'Cap Sleeves',
  'Mega Sleeves',
  '1/4 Sleeves',
  'Elbow Sleeves',
  '3/4 Sleeves',
  'Full Sleeves',
] as const;
export const KNOT_OPTIONS: readonly KnotOption[] = ['Knot', 'Design Knot', 'Not Selected'] as const;
export const SAREE_FINISHING_OPTIONS: readonly SareeFinishingOption[] = ['Falls', 'Zigzag', 'Falls & Zigzag'] as const;
export const BLOUSE_DESIGN_OPTIONS: readonly BlouseDesignOption[] = [
  'Round Neck',
  'Square Neck',
  'New Neck',
  'Shop Design',
  'WhatsApp Design',
  'Catalogue Design',
] as const;
export const OFF_SAREE_COMPONENT_OPTIONS: readonly OffSareeComponentOption[] = [
  'Half Saree Blouse',
  'Half Saree',
  'Skirt',
] as const;
export const OFF_SAREE_SKIRT_MODEL_OPTIONS: readonly OffSareeSkirtModelOption[] = [
  'Box Pleat',
  '1×2 Half-Inch Pleat',
  'One-Inch Pleat',
  'Gathering',
  'Half Umbrella',
  'Full Umbrella',
  'Kali Type',
  'Fish Cut',
] as const;

export const MATERIAL_SOURCE_OPTIONS: readonly MaterialSourceOption[] = ['Self', 'Shop'] as const;
export const LONG_TOP_SLIT_OPTIONS: readonly LongTopSlitOption[] = ['Slit', 'Narrow Long Side Slit', 'No Slit'] as const;
export const LONG_TOP_FLARE_OPTIONS: readonly LongTopFlareOption[] = [
  'Full Flare',
  'Half Umbrella',
  'Full Umbrella',
] as const;
export const ANARKALI_MODEL_OPTIONS: readonly AnarkaliModelOption[] = [
  'Half Umbrella',
  'Full Umbrella',
] as const;
export const FROCK_LENGTH_OPTIONS: readonly FrockLengthOption[] = [
  'Full Length Frock',
  '3×4 Frock',
  'Half Length Frock',
] as const;

export type GarmentSpecFamily =
  | 'BLOUSE'
  | 'SAREE'
  | 'OFF_SAREE'
  | 'LONG_TOP'
  | 'ANARKALI'
  | 'FROCK'
  | 'NIGHTY'
  | 'OTHER_TOP'
  | 'SKIRT'
  | 'BOTTOM';

export interface DynamicGarmentSpecData {
  specVersion: 2;
  sourceGarmentId?: string;
  pieceIndex?: number;
  family?: GarmentSpecFamily;

  // Material source (Self = Customer material | Shop = Shop provided material) + optional Shop price for Page 3 Billing
  materialSource?: MaterialSourceOption;
  shopMaterialPrice?: number;

  // Blouse specifications
  lining?: BlouseLiningOption;
  liningMaterial?: BlouseLiningMaterialOption;
  liningSource?: BlouseLiningSourceOption;
  blouseType?: BlouseTypeOption;
  sleeveType?: BlouseSleeveOption;
  neckShapeId?: string;
  neckShapeLabel?: string;
  blouseDesign?: BlouseDesignOption;
  neckDesignPrice?: number;
  knotOption?: KnotOption;
  categoryNotes?: Record<string, string>;
  catalogueDesignCode?: string;
  catalogueFrontDesignId?: string;
  catalogueFrontDesignCode?: string;
  catalogueFrontDesignName?: string;
  catalogueFrontDesignImage?: string;
  catalogueBackDesignId?: string;
  catalogueBackDesignCode?: string;
  catalogueBackDesignName?: string;
  catalogueBackDesignImage?: string;
  whatsappDesignImageUrl?: string;

  // Off-Saree specifications
  offSareeEnabled?: boolean;
  offSareeComponents?: OffSareeComponentOption[];
  offSareeSkirtModel?: OffSareeSkirtModelOption;

  // Saree / Off-Saree finishing
  sareeFinishing?: SareeFinishingOption[];

  // Kurthi / Top specific specifications
  longTopSlit?: LongTopSlitOption;
  longTopFlare?: LongTopFlareOption;
  anarkaliModel?: AnarkaliModelOption;
  frockLength?: FrockLengthOption;
}

export function resolveGarmentSpecFamily(categoryOrLabel: string): GarmentSpecFamily {
  const lower = String(categoryOrLabel || '').trim().toLowerCase();
  if (
    lower.includes('half-saree') ||
    lower.includes('half saree') ||
    lower.includes('off-saree') ||
    lower.includes('off saree')
  ) {
    return 'OFF_SAREE';
  }
  if (
    lower.includes('saree') ||
    lower.includes('fall') ||
    lower.includes('pico') ||
    lower.includes('kuchu') ||
    lower.includes('tassel') ||
    lower.includes('lace / border')
  ) {
    return 'SAREE';
  }
  if (lower.includes('blouse')) return 'BLOUSE';
  if (lower.includes('long top')) return 'LONG_TOP';
  if (lower.includes('anarkali')) return 'ANARKALI';
  if (lower.includes('frock')) return 'FROCK';
  if (lower.includes('nighty')) return 'NIGHTY';
  if (
    lower.includes('skirt top') ||
    lower.includes('gagra top') ||
    lower.includes('jean top') ||
    lower.includes('short top') ||
    lower.includes('kurti') ||
    lower.includes('kurthi') ||
    lower.includes('six piece') ||
    lower.includes('princess seam top')
  ) {
    return 'OTHER_TOP';
  }
  if (lower.includes('skirt')) {
    return 'SKIRT';
  }
  if (
    lower.includes('salwar') ||
    lower.includes('pattela') ||
    lower.includes('punjabi') ||
    lower.includes('pant') ||
    lower.includes('bell bottom') ||
    lower.includes('gathering') ||
    lower.includes('palazzo') ||
    lower.includes('bottom')
  ) {
    return 'BOTTOM';
  }
  return 'OTHER_TOP';
}

function copyCatalogueDesignFields(
  base: DynamicGarmentSpecData,
  raw: Partial<DynamicGarmentSpecData>
) {
  if (raw.catalogueFrontDesignId) {
    base.catalogueFrontDesignId = String(raw.catalogueFrontDesignId).trim();
  }
  if (raw.catalogueFrontDesignCode) {
    base.catalogueFrontDesignCode = String(raw.catalogueFrontDesignCode).trim();
  }
  if (raw.catalogueFrontDesignName) {
    base.catalogueFrontDesignName = String(raw.catalogueFrontDesignName).trim();
  }
  if (raw.catalogueFrontDesignImage) {
    base.catalogueFrontDesignImage = String(raw.catalogueFrontDesignImage).trim();
  }
  if (raw.catalogueBackDesignId) {
    base.catalogueBackDesignId = String(raw.catalogueBackDesignId).trim();
  }
  if (raw.catalogueBackDesignCode) {
    base.catalogueBackDesignCode = String(raw.catalogueBackDesignCode).trim();
  }
  if (raw.catalogueBackDesignName) {
    base.catalogueBackDesignName = String(raw.catalogueBackDesignName).trim();
  }
  if (raw.catalogueBackDesignImage) {
    base.catalogueBackDesignImage = String(raw.catalogueBackDesignImage).trim();
  }
  if (raw.catalogueDesignCode) {
    base.catalogueDesignCode = String(raw.catalogueDesignCode).trim();
  } else if (base.catalogueFrontDesignCode || base.catalogueBackDesignCode) {
    const parts: string[] = [];
    if (base.catalogueFrontDesignCode) parts.push(`Front: ${base.catalogueFrontDesignCode}`);
    if (base.catalogueBackDesignCode) parts.push(`Back: ${base.catalogueBackDesignCode}`);
    base.catalogueDesignCode = parts.join(' | ');
  }
}

/**
 * Strips hidden or inactive conditional fields so stale selections
 * never remain active when a parent toggle is turned off or changed.
 */
export function sanitizeDynamicSpecs(
  categoryOrLabel: string,
  raw: Partial<DynamicGarmentSpecData> | undefined
): DynamicGarmentSpecData {
  const family = resolveGarmentSpecFamily(categoryOrLabel);
  const base: DynamicGarmentSpecData = {
    specVersion: 2,
    family,
    ...(raw?.sourceGarmentId ? { sourceGarmentId: raw.sourceGarmentId } : {}),
    ...(typeof raw?.pieceIndex === 'number' ? { pieceIndex: raw.pieceIndex } : {}),
  };

  if (!raw) return base;

  if (raw.materialSource === 'Self' || raw.materialSource === 'Shop') {
    base.materialSource = raw.materialSource;
    if (
      raw.materialSource === 'Shop' &&
      raw.shopMaterialPrice !== undefined &&
      raw.shopMaterialPrice !== null &&
      Number.isFinite(Number(raw.shopMaterialPrice)) &&
      Number(raw.shopMaterialPrice) >= 0
    ) {
      base.shopMaterialPrice = Number(raw.shopMaterialPrice);
    }
  }

  if (raw.liningSource === 'Shop' || raw.liningSource === 'Given') {
    base.liningSource = raw.liningSource;
  }
  if (
    raw.neckDesignPrice !== undefined &&
    raw.neckDesignPrice !== null &&
    Number.isFinite(Number(raw.neckDesignPrice)) &&
    Number(raw.neckDesignPrice) >= 0
  ) {
    base.neckDesignPrice = Number(raw.neckDesignPrice);
  }
  if (raw.knotOption && KNOT_OPTIONS.includes(raw.knotOption)) {
    base.knotOption = raw.knotOption;
  }

  if (raw.categoryNotes && typeof raw.categoryNotes === 'object') {
    const cleanedNotes: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw.categoryNotes)) {
      const trimmed = String(v || '').trim();
      if (trimmed) cleanedNotes[k] = trimmed;
    }
    if (Object.keys(cleanedNotes).length > 0) {
      base.categoryNotes = cleanedNotes;
    }
  }

  const normalizeSleeve = (val: unknown): BlouseSleeveOption | undefined => {
    const s = String(val || '').trim();
    if (s === '1×2 Sleeves' || s === '1x2 Sleeves') return '1/4 Sleeves';
    if (s === '3×4 Sleeves' || s === '3x4 Sleeves') return '3/4 Sleeves';
    return BLOUSE_SLEEVE_OPTIONS.includes(s as BlouseSleeveOption)
      ? (s as BlouseSleeveOption)
      : undefined;
  };

  if (family === 'BLOUSE') {
    if (raw.lining === 'No Lining' || raw.lining === 'Lining') {
      base.lining = raw.lining;
      if (
        raw.lining === 'Lining' &&
        (raw.liningMaterial === 'Synthetic' || raw.liningMaterial === 'Cotton')
      ) {
        base.liningMaterial = raw.liningMaterial;
      }
    }
    if (raw.blouseType && String(raw.blouseType).trim() !== '') {
      base.blouseType = String(raw.blouseType).trim();
    }
    const normSleeve = normalizeSleeve(raw.sleeveType);
    if (normSleeve) {
      base.sleeveType = normSleeve;
    }
    if (raw.neckShapeId) base.neckShapeId = String(raw.neckShapeId).trim();
    if (raw.neckShapeLabel) base.neckShapeLabel = String(raw.neckShapeLabel).trim();
    if (raw.blouseDesign && String(raw.blouseDesign).trim() !== '') {
      base.blouseDesign = String(raw.blouseDesign).trim();
      if (base.blouseDesign === 'Catalogue Design') {
        copyCatalogueDesignFields(base, raw);
      }
      if (base.blouseDesign === 'WhatsApp Design' && raw.whatsappDesignImageUrl) {
        base.whatsappDesignImageUrl = String(raw.whatsappDesignImageUrl).trim();
      }
    }
    if (raw.offSareeEnabled) {
      base.offSareeEnabled = true;
      const validComps = Array.isArray(raw.offSareeComponents)
        ? Array.from(
            new Set(raw.offSareeComponents.filter((c) => OFF_SAREE_COMPONENT_OPTIONS.includes(c)))
          )
        : [];
      if (validComps.length > 0) {
        base.offSareeComponents = validComps;
      }
      if (
        validComps.includes('Skirt') &&
        raw.offSareeSkirtModel &&
        OFF_SAREE_SKIRT_MODEL_OPTIONS.includes(raw.offSareeSkirtModel)
      ) {
        base.offSareeSkirtModel = raw.offSareeSkirtModel;
      }
      if (validComps.includes('Half Saree') && Array.isArray(raw.sareeFinishing)) {
        const validFin = Array.from(
          new Set(raw.sareeFinishing.filter((f) => SAREE_FINISHING_OPTIONS.includes(f)))
        );
        if (validFin.length > 0) base.sareeFinishing = validFin;
      }
    }
    return base;
  }

  if (family === 'OFF_SAREE') {
    base.offSareeEnabled = true;
    const validComps = Array.isArray(raw.offSareeComponents)
      ? Array.from(
          new Set(raw.offSareeComponents.filter((c) => OFF_SAREE_COMPONENT_OPTIONS.includes(c)))
        )
      : [];
    if (validComps.length > 0) {
      base.offSareeComponents = validComps;
    }
    if (validComps.includes('Half Saree Blouse')) {
      if (raw.lining === 'No Lining' || raw.lining === 'Lining') {
        base.lining = raw.lining;
        if (
          raw.lining === 'Lining' &&
          (raw.liningMaterial === 'Synthetic' || raw.liningMaterial === 'Cotton')
        ) {
          base.liningMaterial = raw.liningMaterial;
        }
      }
      if (raw.blouseType && String(raw.blouseType).trim() !== '') {
        base.blouseType = String(raw.blouseType).trim();
      }
      if (raw.sleeveType && BLOUSE_SLEEVE_OPTIONS.includes(raw.sleeveType)) {
        base.sleeveType = raw.sleeveType;
      }
      if (raw.neckShapeId) base.neckShapeId = String(raw.neckShapeId).trim();
      if (raw.neckShapeLabel) base.neckShapeLabel = String(raw.neckShapeLabel).trim();
      if (raw.blouseDesign && String(raw.blouseDesign).trim() !== '') {
        base.blouseDesign = String(raw.blouseDesign).trim();
        if (base.blouseDesign === 'Catalogue Design') {
          copyCatalogueDesignFields(base, raw);
        }
        if (base.blouseDesign === 'WhatsApp Design' && raw.whatsappDesignImageUrl) {
          base.whatsappDesignImageUrl = String(raw.whatsappDesignImageUrl).trim();
        }
      }
    }
    if (
      raw.offSareeSkirtModel &&
      OFF_SAREE_SKIRT_MODEL_OPTIONS.includes(raw.offSareeSkirtModel) &&
      (validComps.length === 0 || validComps.includes('Skirt'))
    ) {
      base.offSareeSkirtModel = raw.offSareeSkirtModel;
    }
    if (
      Array.isArray(raw.sareeFinishing) &&
      (validComps.length === 0 || validComps.includes('Half Saree'))
    ) {
      const validFin = Array.from(
        new Set(raw.sareeFinishing.filter((f) => SAREE_FINISHING_OPTIONS.includes(f)))
      );
      if (validFin.length > 0) base.sareeFinishing = validFin;
    }
    return base;
  }

  if (family === 'SAREE') {
    if (raw.lining === 'No Lining' || raw.lining === 'Lining') {
      base.lining = raw.lining;
      if (
        raw.lining === 'Lining' &&
        (raw.liningMaterial === 'Synthetic' || raw.liningMaterial === 'Cotton')
      ) {
        base.liningMaterial = raw.liningMaterial;
      }
    }
    if (raw.blouseType && String(raw.blouseType).trim() !== '') {
      base.blouseType = String(raw.blouseType).trim();
    }
    const normSleeve = normalizeSleeve(raw.sleeveType);
    if (normSleeve) {
      base.sleeveType = normSleeve;
    }
    if (raw.neckShapeId) base.neckShapeId = String(raw.neckShapeId).trim();
    if (raw.neckShapeLabel) base.neckShapeLabel = String(raw.neckShapeLabel).trim();
    if (raw.blouseDesign && String(raw.blouseDesign).trim() !== '') {
      base.blouseDesign = String(raw.blouseDesign).trim();
      if (base.blouseDesign === 'Catalogue Design') {
        copyCatalogueDesignFields(base, raw);
      }
      if (base.blouseDesign === 'WhatsApp Design' && raw.whatsappDesignImageUrl) {
        base.whatsappDesignImageUrl = String(raw.whatsappDesignImageUrl).trim();
      }
    }
    if (Array.isArray(raw.sareeFinishing)) {
      const validFin = Array.from(
        new Set(raw.sareeFinishing.filter((f) => SAREE_FINISHING_OPTIONS.includes(f)))
      );
      if (validFin.length > 0) base.sareeFinishing = validFin;
    }
    return base;
  }

  // Lining / No Lining (+ conditional Lining Material) applies to all Kurthi Tops, Bottoms & Skirts
  if (raw.lining === 'No Lining' || raw.lining === 'Lining') {
    base.lining = raw.lining;
    if (
      raw.lining === 'Lining' &&
      (raw.liningMaterial === 'Synthetic' || raw.liningMaterial === 'Cotton')
    ) {
      base.liningMaterial = raw.liningMaterial;
    }
  }

  // Sleeve Type, Neck Shape Catalog & Neck Design apply to all Kurthi Tops (reused from Blouse options)
  if (['LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP'].includes(family)) {
    const normSleeve = normalizeSleeve(raw.sleeveType);
    if (normSleeve) {
      base.sleeveType = normSleeve;
    }
    if (raw.neckShapeId) base.neckShapeId = String(raw.neckShapeId).trim();
    if (raw.neckShapeLabel) base.neckShapeLabel = String(raw.neckShapeLabel).trim();
    if (raw.blouseDesign && String(raw.blouseDesign).trim() !== '') {
      base.blouseDesign = String(raw.blouseDesign).trim();
      if (base.blouseDesign === 'Catalogue Design') {
        copyCatalogueDesignFields(base, raw);
      }
      if (base.blouseDesign === 'WhatsApp Design' && raw.whatsappDesignImageUrl) {
        base.whatsappDesignImageUrl = String(raw.whatsappDesignImageUrl).trim();
      }
    }
  }

  if (family === 'LONG_TOP' || family === 'OTHER_TOP') {
    if (raw.longTopSlit && LONG_TOP_SLIT_OPTIONS.includes(raw.longTopSlit)) {
      base.longTopSlit = raw.longTopSlit;
    }
    if (raw.longTopFlare && LONG_TOP_FLARE_OPTIONS.includes(raw.longTopFlare)) {
      base.longTopFlare = raw.longTopFlare;
    }
    return base;
  }

  if (family === 'SKIRT') {
    if (raw.offSareeSkirtModel && OFF_SAREE_SKIRT_MODEL_OPTIONS.includes(raw.offSareeSkirtModel)) {
      base.offSareeSkirtModel = raw.offSareeSkirtModel;
    }
    return base;
  }

  if (family === 'BOTTOM') {
    return base;
  }

  if (family === 'ANARKALI') {
    if (raw.anarkaliModel && ANARKALI_MODEL_OPTIONS.includes(raw.anarkaliModel)) {
      base.anarkaliModel = raw.anarkaliModel;
    }
    return base;
  }

  if (family === 'FROCK') {
    if (raw.frockLength && FROCK_LENGTH_OPTIONS.includes(raw.frockLength)) {
      base.frockLength = raw.frockLength;
    }
    return base;
  }

  return base;
}

const SPEC_V2_PREFIX = 'GCG_SPEC_V2:';

export function encodeDynamicSpecsToNeckDepthNotes(
  dynamicSpecs: DynamicGarmentSpecData | undefined,
  existingPlainNote = ''
): string {
  if (!dynamicSpecs) return existingPlainNote;
  const payload: Record<string, unknown> = { ...dynamicSpecs };
  const cleanPlain = String(existingPlainNote || '').trim();
  if (cleanPlain && !cleanPlain.startsWith(SPEC_V2_PREFIX)) {
    payload.legacyNote = cleanPlain;
  }
  return `${SPEC_V2_PREFIX}${JSON.stringify(payload)}`;
}

export function decodeDynamicSpecsFromNeckDepthNotes(
  neckDepthNotes: string | undefined | null
): { dynamicSpecs?: DynamicGarmentSpecData; plainNote: string } {
  const raw = String(neckDepthNotes || '');
  if (!raw.startsWith(SPEC_V2_PREFIX)) {
    return { dynamicSpecs: undefined, plainNote: raw };
  }
  try {
    const parsed = JSON.parse(raw.slice(SPEC_V2_PREFIX.length));
    if (parsed && typeof parsed === 'object' && parsed.specVersion === 2) {
      const plainNote = typeof parsed.legacyNote === 'string' ? parsed.legacyNote : '';
      const { legacyNote: _ignored, ...rest } = parsed;
      return {
        dynamicSpecs: rest as DynamicGarmentSpecData,
        plainNote,
      };
    }
  } catch {
    // Preserve raw note on malformed JSON
  }
  return { dynamicSpecs: undefined, plainNote: raw };
}

/**
 * Maps a sanitized DynamicGarmentSpecData onto the legacy OrderGarmentSpec
 * columns so existing Production Worksheet / Cutting / Order views stay in sync.
 */
export function buildGarmentSpecPatchFromDynamic(
  categoryOrLabel: string,
  rawDynamic: Partial<DynamicGarmentSpecData>
): Partial<GarmentSpecification> {
  const clean = sanitizeDynamicSpecs(categoryOrLabel, rawDynamic);
  const patch: Partial<GarmentSpecification> = {
    dynamicSpecs: clean,
    neckDepthNotes: encodeDynamicSpecsToNeckDepthNotes(clean),
  };

  if (clean.family === 'BLOUSE') {
    patch.lining = clean.lining === 'Lining' ? 'Yes' : 'No';
    if (clean.blouseType) patch.garmentType = clean.blouseType;
    if (clean.sleeveType) patch.sleeveType = clean.sleeveType;
    if (clean.neckShapeLabel !== undefined) patch.frontNeckDesign = clean.neckShapeLabel;
    if (clean.blouseDesign) patch.regionalStyle = clean.blouseDesign;
  } else if (clean.family === 'LONG_TOP') {
    if (clean.lining) patch.lining = clean.lining === 'Lining' ? 'Yes' : 'No';
    if (clean.sleeveType) patch.sleeveType = clean.sleeveType;
    if (clean.neckShapeLabel !== undefined) patch.frontNeckDesign = clean.neckShapeLabel;
    if (clean.blouseDesign) patch.regionalStyle = clean.blouseDesign;
    patch.slit = clean.longTopSlit === 'Slit' ? 'Yes' : clean.longTopSlit === 'No Slit' ? 'No' : 'N/A';
    if (clean.longTopFlare) patch.garmentType = clean.longTopFlare;
  } else if (clean.family === 'ANARKALI') {
    if (clean.lining) patch.lining = clean.lining === 'Lining' ? 'Yes' : 'No';
    if (clean.sleeveType) patch.sleeveType = clean.sleeveType;
    if (clean.neckShapeLabel !== undefined) patch.frontNeckDesign = clean.neckShapeLabel;
    if (clean.blouseDesign) patch.regionalStyle = clean.blouseDesign;
    if (clean.anarkaliModel) patch.garmentType = clean.anarkaliModel;
  } else if (clean.family === 'FROCK') {
    if (clean.lining) patch.lining = clean.lining === 'Lining' ? 'Yes' : 'No';
    if (clean.sleeveType) patch.sleeveType = clean.sleeveType;
    if (clean.neckShapeLabel !== undefined) patch.frontNeckDesign = clean.neckShapeLabel;
    if (clean.blouseDesign) patch.regionalStyle = clean.blouseDesign;
    if (clean.frockLength) patch.garmentType = clean.frockLength;
  } else if (clean.family === 'NIGHTY' || clean.family === 'OTHER_TOP') {
    if (clean.lining) patch.lining = clean.lining === 'Lining' ? 'Yes' : 'No';
    if (clean.sleeveType) patch.sleeveType = clean.sleeveType;
    if (clean.neckShapeLabel !== undefined) patch.frontNeckDesign = clean.neckShapeLabel;
    if (clean.blouseDesign) patch.regionalStyle = clean.blouseDesign;
  } else if (clean.family === 'BOTTOM') {
    if (clean.lining) patch.lining = clean.lining === 'Lining' ? 'Yes' : 'No';
  } else if (clean.family === 'OFF_SAREE') {
    const parts: string[] = [];
    if (clean.offSareeComponents && clean.offSareeComponents.length > 0) {
      parts.push(clean.offSareeComponents.join(', '));
    }
    if (clean.blouseType) parts.push(`Blouse: ${clean.blouseType}`);
    if (clean.offSareeSkirtModel) parts.push(`Skirt: ${clean.offSareeSkirtModel}`);
    if (clean.sareeFinishing && clean.sareeFinishing.length > 0) {
      parts.push(clean.sareeFinishing.join(' + '));
    }
    if (parts.length > 0) patch.garmentType = parts.join(' | ');
    if (clean.lining) patch.lining = clean.lining === 'Lining' ? 'Yes' : 'No';
    if (clean.sleeveType) patch.sleeveType = clean.sleeveType;
    if (clean.neckShapeLabel !== undefined) patch.frontNeckDesign = clean.neckShapeLabel;
    if (clean.blouseDesign) patch.regionalStyle = clean.blouseDesign;
  } else if (clean.family === 'SAREE') {
    if (clean.lining) patch.lining = clean.lining === 'Lining' ? 'Yes' : 'No';
    if (clean.sleeveType) patch.sleeveType = clean.sleeveType;
    if (clean.neckShapeLabel !== undefined) patch.frontNeckDesign = clean.neckShapeLabel;
    if (clean.blouseDesign) patch.regionalStyle = clean.blouseDesign;
    const sareeParts: string[] = [];
    if (clean.blouseType) sareeParts.push(clean.blouseType);
    if (clean.sareeFinishing && clean.sareeFinishing.length > 0) {
      sareeParts.push(clean.sareeFinishing.join(' + '));
    }
    if (sareeParts.length > 0) {
      patch.garmentType = sareeParts.join(' | ');
    }
  }

  if (clean.blouseDesign === 'Catalogue Design') {
    if (clean.catalogueFrontDesignCode) {
      patch.frontNeckDesign = `Catalogue ${clean.catalogueFrontDesignCode}${clean.catalogueFrontDesignName ? ` - ${clean.catalogueFrontDesignName}` : ''}`;
    }
    if (clean.catalogueBackDesignCode) {
      patch.backNeckDesign = `Catalogue ${clean.catalogueBackDesignCode}${clean.catalogueBackDesignName ? ` - ${clean.catalogueBackDesignName}` : ''}`;
    }
  }

  return patch;
}

export interface ProductionSpecBadge {
  label: string;
  value: string;
}

/**
 * Produces the exact garment-specific specification badges for the Production Worksheet
 * and Order Inspector, supporting both V2 dynamic specs and historical legacy specs.
 */
export function getGarmentSpecBadges(spec: GarmentSpecification): ProductionSpecBadge[] {
  const decoded =
    spec.dynamicSpecs ||
    decodeDynamicSpecsFromNeckDepthNotes(spec.neckDepthNotes).dynamicSpecs;

  if (decoded && decoded.specVersion === 2) {
    const clean = sanitizeDynamicSpecs(spec.category || spec.title, decoded);
    const out: ProductionSpecBadge[] = [];

    if (clean.materialSource) {
      out.push({
        label: 'Material',
        value:
          clean.materialSource === 'Shop' && clean.shopMaterialPrice && clean.shopMaterialPrice > 0
            ? `Shop (₹${clean.shopMaterialPrice.toLocaleString('en-IN')})`
            : clean.materialSource,
      });
    }

    if (clean.family === 'BLOUSE') {
      if (clean.lining) {
        const liningExtras = [clean.liningMaterial, clean.liningSource].filter(Boolean).join(' · ');
        out.push({
          label: 'Lining',
          value: clean.lining === 'Lining' && liningExtras ? `Lining (${liningExtras})` : clean.lining,
        });
      }
      if (clean.blouseType) out.push({ label: 'Blouse Type', value: clean.blouseType });
      if (clean.sleeveType) out.push({ label: 'Sleeve', value: clean.sleeveType });
      if (clean.neckShapeLabel) out.push({ label: 'Neck Shape', value: clean.neckShapeLabel });
      if (clean.blouseDesign) {
        const priceSuffix =
          (clean.blouseDesign === 'Work Blouse' || clean.blouseDesign === 'Hand Work Blouse') &&
          clean.neckDesignPrice !== undefined &&
          clean.neckDesignPrice > 0
            ? ` (₹${clean.neckDesignPrice.toLocaleString('en-IN')})`
            : '';
        out.push({
          label: 'Neck Design',
          value:
            clean.blouseDesign === 'Catalogue Design' && clean.catalogueDesignCode
              ? `Catalogue (${clean.catalogueDesignCode})`
              : clean.blouseDesign === 'WhatsApp Design' && clean.whatsappDesignImageUrl
                ? 'WhatsApp Design (Image)'
                : `${clean.blouseDesign}${priceSuffix}`,
        });
      }
      if (clean.knotOption) {
        out.push({ label: 'Knot', value: clean.knotOption });
      }
      if (clean.categoryNotes) {
        for (const [k, v] of Object.entries(clean.categoryNotes)) {
          if (v) out.push({ label: `Note (${k})`, value: v });
        }
      }
      if (clean.offSareeEnabled) {
        out.push({
          label: 'Half Saree',
          value:
            clean.offSareeComponents && clean.offSareeComponents.length > 0
              ? clean.offSareeComponents.join(', ')
              : 'Selected',
        });
        if (clean.offSareeSkirtModel) {
          out.push({ label: 'Skirt Model', value: clean.offSareeSkirtModel });
        }
        if (clean.sareeFinishing && clean.sareeFinishing.length > 0) {
          out.push({ label: 'Saree Finishing', value: clean.sareeFinishing.join(' + ') });
        }
      }
      return out;
    }

    if (clean.family === 'OFF_SAREE') {
      if (clean.offSareeComponents && clean.offSareeComponents.length > 0) {
        out.push({ label: 'Half Saree Components', value: clean.offSareeComponents.join(', ') });
      }
      if (clean.lining) {
        out.push({
          label: 'Blouse Lining',
          value:
            clean.lining === 'Lining' && clean.liningMaterial
              ? `Lining (${clean.liningMaterial})`
              : clean.lining,
        });
      }
      if (clean.blouseType) out.push({ label: 'Blouse Type', value: clean.blouseType });
      if (clean.sleeveType) out.push({ label: 'Blouse Sleeve', value: clean.sleeveType });
      if (clean.neckShapeLabel) out.push({ label: 'Neck Shape', value: clean.neckShapeLabel });
      if (clean.blouseDesign) {
        const priceSuffix =
          (clean.blouseDesign === 'Work Blouse' || clean.blouseDesign === 'Hand Work Blouse') &&
          clean.neckDesignPrice !== undefined &&
          clean.neckDesignPrice > 0
            ? ` (₹${clean.neckDesignPrice.toLocaleString('en-IN')})`
            : '';
        out.push({
          label: 'Neck Design',
          value:
            clean.blouseDesign === 'Catalogue Design' && clean.catalogueDesignCode
              ? `Catalogue (${clean.catalogueDesignCode})`
              : clean.blouseDesign === 'WhatsApp Design' && clean.whatsappDesignImageUrl
                ? 'WhatsApp Design (Image)'
                : `${clean.blouseDesign}${priceSuffix}`,
        });
      }
      if (clean.knotOption) {
        out.push({ label: 'Knot', value: clean.knotOption });
      }
      if (clean.categoryNotes) {
        for (const [k, v] of Object.entries(clean.categoryNotes)) {
          if (v) out.push({ label: `Note (${k})`, value: v });
        }
      }
      if (clean.offSareeSkirtModel) {
        out.push({ label: 'Skirt Work / Model', value: clean.offSareeSkirtModel });
      }
      if (clean.sareeFinishing && clean.sareeFinishing.length > 0) {
        out.push({ label: 'Saree Finishing', value: clean.sareeFinishing.join(' + ') });
      }
      return out;
    }

    if (clean.family === 'SAREE') {
      if (clean.lining) {
        const liningExtras = [clean.liningMaterial, clean.liningSource].filter(Boolean).join(' · ');
        out.push({
          label: 'Lining',
          value: clean.lining === 'Lining' && liningExtras ? `Lining (${liningExtras})` : clean.lining,
        });
      }
      if (clean.blouseType) out.push({ label: 'Blouse Type', value: clean.blouseType });
      if (clean.sleeveType) out.push({ label: 'Sleeve', value: clean.sleeveType });
      if (clean.neckShapeLabel) out.push({ label: 'Neck Shape', value: clean.neckShapeLabel });
      if (clean.blouseDesign) {
        const priceSuffix =
          (clean.blouseDesign === 'Work Blouse' || clean.blouseDesign === 'Hand Work Blouse') &&
          clean.neckDesignPrice !== undefined &&
          clean.neckDesignPrice > 0
            ? ` (₹${clean.neckDesignPrice.toLocaleString('en-IN')})`
            : '';
        out.push({
          label: 'Neck Design',
          value:
            clean.blouseDesign === 'Catalogue Design' && clean.catalogueDesignCode
              ? `Catalogue (${clean.catalogueDesignCode})`
              : clean.blouseDesign === 'WhatsApp Design' && clean.whatsappDesignImageUrl
                ? 'WhatsApp Design (Image)'
                : `${clean.blouseDesign}${priceSuffix}`,
        });
      }
      if (clean.knotOption) {
        out.push({ label: 'Knot', value: clean.knotOption });
      }
      if (clean.categoryNotes) {
        for (const [k, v] of Object.entries(clean.categoryNotes)) {
          if (v) out.push({ label: `Note (${k})`, value: v });
        }
      }
      if (clean.sareeFinishing && clean.sareeFinishing.length > 0) {
        out.push({ label: 'Saree Finishing', value: clean.sareeFinishing.join(' + ') });
      }
      return out;
    }

    if (clean.lining) {
      const liningExtras = [clean.liningMaterial, clean.liningSource].filter(Boolean).join(' · ');
      out.push({
        label: 'Lining',
        value: clean.lining === 'Lining' && liningExtras ? `Lining (${liningExtras})` : clean.lining,
      });
    }
    if (clean.sleeveType) out.push({ label: 'Sleeve', value: clean.sleeveType });
    if (clean.neckShapeLabel) out.push({ label: 'Neck Shape', value: clean.neckShapeLabel });
    if (clean.blouseDesign) {
      out.push({
        label: 'Neck Design',
        value:
          clean.blouseDesign === 'Catalogue Design' && clean.catalogueDesignCode
            ? `Catalogue (${clean.catalogueDesignCode})`
            : clean.blouseDesign === 'WhatsApp Design' && clean.whatsappDesignImageUrl
              ? 'WhatsApp Design (Image)'
              : clean.blouseDesign,
      });
    }
    if (clean.knotOption) {
      out.push({ label: 'Knot', value: clean.knotOption });
    }
    if (clean.categoryNotes) {
      for (const [k, v] of Object.entries(clean.categoryNotes)) {
        if (v) out.push({ label: `Note (${k})`, value: v });
      }
    }

    if (clean.family === 'LONG_TOP') {
      if (clean.longTopSlit) out.push({ label: 'Slit', value: clean.longTopSlit });
      if (clean.longTopFlare) out.push({ label: 'Flare / Model', value: clean.longTopFlare });
      return out;
    }

    if (clean.family === 'ANARKALI') {
      if (clean.anarkaliModel) out.push({ label: 'Anarkali Model', value: clean.anarkaliModel });
      return out;
    }

    if (clean.family === 'FROCK') {
      if (clean.frockLength) out.push({ label: 'Frock Length', value: clean.frockLength });
      return out;
    }

    return out;
  }

  // Historical / Legacy fallback (preserves old orders without mutating them)
  const legacy: ProductionSpecBadge[] = [];
  if (spec.garmentType) legacy.push({ label: 'Type', value: spec.garmentType });
  if (spec.sleeveType) legacy.push({ label: 'Sleeve', value: spec.sleeveType });
  if (spec.lining) legacy.push({ label: 'Lining', value: spec.lining });
  if (spec.frontNeckDesign) legacy.push({ label: 'Front Neck', value: spec.frontNeckDesign });
  if (spec.backNeckDesign) legacy.push({ label: 'Back Neck', value: spec.backNeckDesign });
  if (spec.slit && spec.slit !== 'N/A') legacy.push({ label: 'Slit', value: spec.slit });
  if (spec.fitting) legacy.push({ label: 'Fitting', value: spec.fitting });
  return legacy;
}
