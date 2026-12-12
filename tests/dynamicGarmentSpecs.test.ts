import { describe, it, expect } from 'vitest';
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
  NECK_SHAPE_CATALOG,
  OFF_SAREE_COMPONENT_OPTIONS,
  OFF_SAREE_SKIRT_MODEL_OPTIONS,
  SAREE_FINISHING_OPTIONS,
  buildGarmentSpecPatchFromDynamic,
  decodeDynamicSpecsFromNeckDepthNotes,
  encodeDynamicSpecsToNeckDepthNotes,
  getGarmentSpecBadges,
  resolveGarmentSpecFamily,
  sanitizeDynamicSpecs,
} from '../src/data/garmentSpecifications';
import { PREDEFINED_TOP_WEAR } from '../src/data/orderIntakeGarments';
import type { GarmentSpecification } from '../src/types/order';

function makeSpec(category: string, title: string, patch: Partial<GarmentSpecification> = {}): GarmentSpecification {
  return {
    id: `spec-${title.toLowerCase().replace(/\s+/g, '-')}`,
    garmentNumber: 1,
    category,
    title,
    sleeveType: '',
    garmentType: '',
    slit: 'N/A',
    zip: 'No',
    lining: 'No',
    neckType: 'Standard',
    frontNeckDesign: '',
    backNeckDesign: '',
    frontHookOrBack: 'Front Hook',
    neckDepthNotes: '',
    fitting: 'Medium',
    bottomStyle: '',
    regionalStyle: '',
    materials: [],
    referenceImages: [],
    customerInstructions: '',
    tailorInstructions: '',
    specialDesignNotes: '',
    ...patch,
  };
}

describe('Dynamic Garment-Wise Order Specifications & Production Worksheet Integration', () => {
  it('1. Blouse options match exact approved specification lists', () => {
    expect([...BLOUSE_LINING_OPTIONS]).toEqual(['No Lining', 'Lining']);
    expect([...BLOUSE_LINING_MATERIAL_OPTIONS]).toEqual(['Synthetic', 'Cotton']);
    expect([...BLOUSE_TYPE_OPTIONS]).toEqual(['3-Dot', 'Princess Cut', 'Princess Seam', 'Katori']);
    expect([...BLOUSE_SLEEVE_OPTIONS]).toEqual([
      'Sleeveless',
      'Cap Sleeves',
      'Mega Sleeves',
      '1×2 Sleeves',
      'Elbow Sleeves',
      '3×4 Sleeves',
      'Full Sleeves',
    ]);
    expect([...SAREE_FINISHING_OPTIONS]).toEqual(['Falls', 'Zigzag']);
    expect([...BLOUSE_DESIGN_OPTIONS]).toEqual([
      'Round Neck',
      'Square Neck',
      'New Neck',
      'Shop Design',
      'WhatsApp Design',
      'Catalogue Design',
    ]);
    expect([...OFF_SAREE_COMPONENT_OPTIONS]).toEqual(['Half Saree Blouse', 'Half Saree', 'Skirt']);
    expect([...OFF_SAREE_SKIRT_MODEL_OPTIONS]).toEqual([
      'Box Pleat',
      '1×2 Half-Inch Pleat',
      'One-Inch Pleat',
      'Gathering',
      'Half Umbrella',
      'Full Umbrella',
      'Kali Type',
      'Fish Cut',
    ]);
    // Manual Neck Shape catalog must not invent hardcoded neck design names
    expect(NECK_SHAPE_CATALOG).toHaveLength(0);
  });

  it('2. Blouse conditional lining & Off-Saree sanitization strips inactive hidden fields', () => {
    // Switching to No Lining must clear previous Cotton/Synthetic material
    const noLining = sanitizeDynamicSpecs('Blouse', {
      lining: 'No Lining',
      liningMaterial: 'Cotton',
      blouseType: '3-Dot',
      sleeveType: 'Mega Sleeves',
    });
    expect(noLining.lining).toBe('No Lining');
    expect(noLining.liningMaterial).toBeUndefined();

    // Turning off Off-Saree must strip components, skirt model, and saree finishing
    const offDisabled = sanitizeDynamicSpecs('Blouse', {
      offSareeEnabled: false,
      offSareeComponents: ['Half Saree Blouse', 'Half Saree', 'Skirt'],
      offSareeSkirtModel: 'Fish Cut',
      sareeFinishing: ['Falls', 'Zigzag'],
    });
    expect(offDisabled.offSareeEnabled).toBeUndefined();
    expect(offDisabled.offSareeComponents).toBeUndefined();
    expect(offDisabled.offSareeSkirtModel).toBeUndefined();
    expect(offDisabled.sareeFinishing).toBeUndefined();

    // Half Saree with Skirt unchecked must strip skirt model
    const noSkirt = sanitizeDynamicSpecs('Blouse', {
      offSareeEnabled: true,
      offSareeComponents: ['Half Saree Blouse', 'Half Saree'],
      offSareeSkirtModel: 'Full Umbrella',
      sareeFinishing: ['Falls'],
    });
    expect(noSkirt.offSareeComponents).toEqual(['Half Saree Blouse', 'Half Saree']);
    expect(noSkirt.offSareeSkirtModel).toBeUndefined();
    expect(noSkirt.sareeFinishing).toEqual(['Falls']);

    // Off-Saree with Skirt checked retains all 8 valid skirt models
    for (const model of OFF_SAREE_SKIRT_MODEL_OPTIONS) {
      const withSkirt = sanitizeDynamicSpecs('Blouse', {
        offSareeEnabled: true,
        offSareeComponents: ['Skirt'],
        offSareeSkirtModel: model,
      });
      expect(withSkirt.offSareeSkirtModel).toBe(model);
    }
  });

  it('3. Three Blouses in one order retain completely independent specifications and map cleanly to Production Worksheet', () => {
    const blouse1 = makeSpec(
      'Normal / 4-Dart Blouse',
      'Blouse 01',
      buildGarmentSpecPatchFromDynamic('Blouse', {
        sourceGarmentId: 'blouse_normal_4dart',
        pieceIndex: 1,
        lining: 'No Lining',
        blouseType: '3-Dot',
        sleeveType: 'Mega Sleeves',
        neckShapeId: 'CAT-01',
        neckShapeLabel: 'Catalog #01',
        blouseDesign: 'Normal Design',
      })
    );

    const blouse2 = makeSpec(
      'Princess Cut Blouse',
      'Blouse 02',
      buildGarmentSpecPatchFromDynamic('Blouse', {
        sourceGarmentId: 'blouse_princess_cut',
        pieceIndex: 2,
        lining: 'Lining',
        liningMaterial: 'Cotton',
        blouseType: 'Princess Cut',
        sleeveType: 'Elbow Sleeves',
        blouseDesign: 'Hand Work',
      })
    );

    const blouse3 = makeSpec(
      'Princess Cut Blouse',
      'Blouse 03',
      buildGarmentSpecPatchFromDynamic('Blouse', {
        sourceGarmentId: 'blouse_princess_cut',
        pieceIndex: 3,
        lining: 'Lining',
        liningMaterial: 'Synthetic',
        blouseType: 'Princess Seam',
        sleeveType: 'Full Sleeves',
        blouseDesign: 'Grand Work',
      })
    );

    expect(getGarmentSpecBadges(blouse1)).toEqual([
      { label: 'Lining', value: 'No Lining' },
      { label: 'Blouse Type', value: '3-Dot' },
      { label: 'Sleeve', value: 'Mega Sleeves' },
      { label: 'Neck Shape', value: 'Catalog #01' },
      { label: 'Neck Design', value: 'Normal Design' },
    ]);

    expect(getGarmentSpecBadges(blouse2)).toEqual([
      { label: 'Lining', value: 'Lining (Cotton)' },
      { label: 'Blouse Type', value: 'Princess Cut' },
      { label: 'Sleeve', value: 'Elbow Sleeves' },
      { label: 'Neck Design', value: 'Hand Work' },
    ]);

    expect(getGarmentSpecBadges(blouse3)).toEqual([
      { label: 'Lining', value: 'Lining (Synthetic)' },
      { label: 'Blouse Type', value: 'Princess Seam' },
      { label: 'Sleeve', value: 'Full Sleeves' },
      { label: 'Neck Design', value: 'Grand Work' },
    ]);
  });

  it('4. Kurthi & Others: Long Top, Anarkali, Frock, Six Piece Cutting, Princess Seam Top, Nighty & Other Tops', () => {
    const topLabels = PREDEFINED_TOP_WEAR.map((t) => t.label);
    expect(topLabels).toContain('Six Piece Cutting');
    expect(topLabels).toContain('Princess Seam Top');
    expect(topLabels).toContain('Gagra Top');
    expect(topLabels).toContain('Skirt Top');
    expect(topLabels).toContain('Jean Top');
    expect(topLabels).toContain('Short Top');
    expect(topLabels).toContain('Long Top');
    expect(topLabels).toContain('Anarkali');
    expect(topLabels).toContain('Frock');
    expect(topLabels).toContain('Nighty');

    expect([...LONG_TOP_SLIT_OPTIONS]).toEqual(['Slit', 'Narrow Long Side Slit', 'No Slit']);
    expect([...LONG_TOP_FLARE_OPTIONS]).toEqual(['Full Flare', 'Half Umbrella', 'Full Umbrella']);
    expect([...ANARKALI_MODEL_OPTIONS]).toEqual(['Half Umbrella', 'Full Umbrella']);
    expect([...FROCK_LENGTH_OPTIONS]).toEqual(['Full Length Frock', '3×4 Frock', 'Half Length Frock']);

    const narrowSlitShopTop = makeSpec(
      'Long Top',
      'Long Top 02',
      buildGarmentSpecPatchFromDynamic('Long Top', {
        materialSource: 'Shop',
        shopMaterialPrice: 650,
        longTopSlit: 'Narrow Long Side Slit',
      })
    );
    expect(getGarmentSpecBadges(narrowSlitShopTop)).toEqual([
      { label: 'Material', value: 'Shop (₹650)' },
      { label: 'Slit', value: 'Narrow Long Side Slit' },
    ]);
    const switchedToSelf = sanitizeDynamicSpecs('Long Top', {
      materialSource: 'Self',
      shopMaterialPrice: 650, // must be stripped when Self
    });
    expect(switchedToSelf.materialSource).toBe('Self');
    expect(switchedToSelf.shopMaterialPrice).toBeUndefined();

    const longTop = makeSpec(
      'Long Top',
      'Long Top 01',
      buildGarmentSpecPatchFromDynamic('Long Top', {
        longTopSlit: 'Slit',
        longTopFlare: 'Full Umbrella',
        anarkaliModel: 'Half Umbrella', // must be stripped!
      })
    );
    expect(getGarmentSpecBadges(longTop)).toEqual([
      { label: 'Slit', value: 'Slit' },
      { label: 'Flare / Model', value: 'Full Umbrella' },
    ]);

    const anarkali = makeSpec(
      'Anarkali',
      'Anarkali 01',
      buildGarmentSpecPatchFromDynamic('Anarkali', {
        anarkaliModel: 'Half Umbrella',
        longTopSlit: 'Slit', // must be stripped!
      })
    );
    expect(getGarmentSpecBadges(anarkali)).toEqual([
      { label: 'Anarkali Model', value: 'Half Umbrella' },
    ]);

    const frock = makeSpec(
      'Frock',
      'Frock 01',
      buildGarmentSpecPatchFromDynamic('Frock', {
        frockLength: '3×4 Frock',
      })
    );
    expect(getGarmentSpecBadges(frock)).toEqual([
      { label: 'Frock Length', value: '3×4 Frock' },
    ]);

    // Nighty & Other Tops must not invent or leak Long Top/Anarkali/Frock fields
    expect(resolveGarmentSpecFamily('Nighty')).toBe('NIGHTY');
    expect(resolveGarmentSpecFamily('Gagra Top')).toBe('OTHER_TOP');
    expect(resolveGarmentSpecFamily('Six Piece Cutting')).toBe('OTHER_TOP');
    expect(resolveGarmentSpecFamily('Princess Seam Top')).toBe('OTHER_TOP');
  });

  it('5. Lossless DB round-trip encoding & historical legacy order compatibility', () => {
    const original = sanitizeDynamicSpecs('Blouse', {
      sourceGarmentId: 'blouse_padded_bridal',
      pieceIndex: 1,
      lining: 'Lining',
      liningMaterial: 'Cotton',
      blouseType: 'Katori',
      sleeveType: '3×4 Sleeves',
      blouseDesign: 'Embroidery',
      offSareeEnabled: true,
      offSareeComponents: ['Half Saree Blouse', 'Half Saree', 'Skirt'],
      offSareeSkirtModel: 'Kali Type',
      sareeFinishing: ['Falls', 'Zigzag'],
    });

    const encoded = encodeDynamicSpecsToNeckDepthNotes(original);
    const decoded = decodeDynamicSpecsFromNeckDepthNotes(encoded);
    expect(decoded.dynamicSpecs).toEqual(original);

    // Historical order with legacy plain text in neckDepthNotes remains untouched
    const legacySpec = makeSpec('Blouse', 'Legacy Blouse 01', {
      garmentType: 'Princess Cut (Padded)',
      sleeveType: 'Elbow Length (10.5 in)',
      lining: 'Yes',
      neckDepthNotes: 'Old plain text note from 2025',
    });
    const legacyDecoded = decodeDynamicSpecsFromNeckDepthNotes(legacySpec.neckDepthNotes);
    expect(legacyDecoded.dynamicSpecs).toBeUndefined();
    expect(legacyDecoded.plainNote).toBe('Old plain text note from 2025');
    expect(getGarmentSpecBadges(legacySpec).some((b) => b.value === 'Princess Cut (Padded)')).toBe(true);
  });

  it('6. Half Saree with Half Saree Blouse selected preserves full Blouse specifications and maps them to Production Worksheet', () => {
    const hsWithBlouse = makeSpec(
      'Half Saree',
      'Half Saree 02',
      buildGarmentSpecPatchFromDynamic('Half Saree', {
        offSareeEnabled: true,
        offSareeComponents: ['Half Saree Blouse', 'Skirt'],
        lining: 'Lining',
        liningMaterial: 'Cotton',
        blouseType: 'Princess Cut',
        sleeveType: 'Elbow Sleeves',
        blouseDesign: 'Hand Work',
        offSareeSkirtModel: 'Full Umbrella',
      })
    );

    expect(getGarmentSpecBadges(hsWithBlouse)).toEqual([
      { label: 'Half Saree Components', value: 'Half Saree Blouse, Skirt' },
      { label: 'Blouse Lining', value: 'Lining (Cotton)' },
      { label: 'Blouse Type', value: 'Princess Cut' },
      { label: 'Blouse Sleeve', value: 'Elbow Sleeves' },
      { label: 'Neck Design', value: 'Hand Work' },
      { label: 'Skirt Work / Model', value: 'Full Umbrella' },
    ]);

    // Unchecking Half Saree Blouse strips stale blouse fields cleanly
    const hsWithoutBlouse = sanitizeDynamicSpecs('Half Saree', {
      offSareeEnabled: true,
      offSareeComponents: ['Skirt'],
      lining: 'Lining',
      liningMaterial: 'Cotton',
      blouseType: 'Princess Cut',
      offSareeSkirtModel: 'Box Pleat',
    });
    expect(hsWithoutBlouse.lining).toBeUndefined();
    expect(hsWithoutBlouse.blouseType).toBeUndefined();
    expect(hsWithoutBlouse.offSareeSkirtModel).toBe('Box Pleat');
  });
});
