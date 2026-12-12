import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  BACK_COMPATIBLE_DESIGNS,
  FRONT_COMPATIBLE_DESIGNS,
  NECK_DESIGN_CATALOG,
  formatCatalogueDisplayCode,
  formatCombinedCatalogueSummary,
  getRecommendedBackDesigns,
} from '../src/data/neckDesignCatalog';
import {
  buildGarmentSpecPatchFromDynamic,
  sanitizeDynamicSpecs,
} from '../src/data/garmentSpecifications';

describe('GCG 168-Design Neck Catalogue & Front -> Back Recommendation Engine', () => {
  it('loads all 168 unique designs across FRONT (54), BACK (57), and FRONT & BACK (57) with existing PNG assets', () => {
    expect(NECK_DESIGN_CATALOG.length).toBe(168);

    const frontOnly = NECK_DESIGN_CATALOG.filter((d) => d.section === 'FRONT');
    const backOnly = NECK_DESIGN_CATALOG.filter((d) => d.section === 'BACK');
    const both = NECK_DESIGN_CATALOG.filter((d) => d.section === 'FRONT & BACK');

    expect(frontOnly.length).toBe(54);
    expect(backOnly.length).toBe(57);
    expect(both.length).toBe(57);
    expect(FRONT_COMPATIBLE_DESIGNS.length).toBe(111);
    expect(BACK_COMPATIBLE_DESIGNS.length).toBe(114);

    const ids = new Set(NECK_DESIGN_CATALOG.map((d) => d.id));
    expect(ids.size).toBe(168);

    const publicDir = path.resolve(process.cwd(), 'public');
    for (const item of NECK_DESIGN_CATALOG) {
      const filePath = path.join(publicDir, item.image.replace(/^\//, ''));
      expect(fs.existsSync(filePath), `Missing image asset: ${item.image}`).toBe(true);
    }
  });

  it('returns tailor-matched Back recommendations when a Front design is selected', () => {
    const sweetheartRecs = getRecommendedBackDesigns('F001', 8);
    expect(sweetheartRecs.length).toBe(8);
    expect(sweetheartRecs[0].design.id).toBe('B054');
    expect(sweetheartRecs.every((r) => r.design.section !== 'FRONT')).toBe(true);

    const halterRecs = getRecommendedBackDesigns('F011', 8);
    expect(halterRecs.length).toBe(8);
    expect(halterRecs[0].design.id).toBe('B036'); // Racerback matches Halter Front

    const reversibleRecs = getRecommendedBackDesigns('FULL_F022', 8);
    expect(reversibleRecs.length).toBe(8);
    // Exact matching reversible set is recommended #1
    expect(reversibleRecs[0].design.id).toBe('FULL_F022');
    expect(reversibleRecs[0].reason).toContain('Exact Matching');
  });

  it('persists Front & Back catalogue designs cleanly in dynamicSpecs and clears them when switching neck design', () => {
    const front = NECK_DESIGN_CATALOG.find((d) => d.id === 'F001')!;
    const back = NECK_DESIGN_CATALOG.find((d) => d.id === 'B054')!;
    const frontCode = formatCatalogueDisplayCode(front);
    const backCode = formatCatalogueDisplayCode(back);

    const patch = buildGarmentSpecPatchFromDynamic('Blouse', {
      blouseDesign: 'Catalogue Design',
      catalogueFrontDesignId: front.id,
      catalogueFrontDesignCode: frontCode,
      catalogueFrontDesignName: front.name,
      catalogueFrontDesignImage: front.image,
      catalogueBackDesignId: back.id,
      catalogueBackDesignCode: backCode,
      catalogueBackDesignName: back.name,
      catalogueBackDesignImage: back.image,
      catalogueDesignCode: formatCombinedCatalogueSummary(frontCode, backCode),
    });

    expect(patch.dynamicSpecs?.catalogueFrontDesignId).toBe('F001');
    expect(patch.dynamicSpecs?.catalogueBackDesignId).toBe('B054');
    expect(patch.dynamicSpecs?.catalogueDesignCode).toBe('Front: F001 | Back: B054');
    expect(patch.frontNeckDesign).toContain('F001');
    expect(patch.backNeckDesign).toContain('B054');

    // Switching away from Catalogue Design strips catalogue fields
    const switched = sanitizeDynamicSpecs('Blouse', {
      ...patch.dynamicSpecs,
      blouseDesign: 'Round Neck',
    });
    expect(switched.catalogueFrontDesignId).toBeUndefined();
    expect(switched.catalogueBackDesignId).toBeUndefined();
    expect(switched.catalogueDesignCode).toBeUndefined();
  });
});
