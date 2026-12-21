import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import type { GarmentSpecification } from '../src/types/order';
import {
  applyDesignOptionToPieces,
  buildAssignmentCategories,
  getAssignedValueForCategory,
} from '../src/components/DesignFirstAssignmentPanel';

function makeBlouseSpec(num: number): GarmentSpecification {
  return {
    id: `spec-blouse-${num}`,
    garmentNumber: num,
    category: 'Blouse',
    title: `Blouse 0${num}`,
    sleeveType: '',
    garmentType: '3-Dot',
    slit: 'No',
    zip: 'No',
    lining: 'Yes',
    neckType: 'Standard',
    frontNeckDesign: '',
    backNeckDesign: '',
    frontHookOrBack: 'Front Hook',
    neckDepthNotes: '',
    fitting: 'M+',
    bottomStyle: '',
    regionalStyle: '',
    customerInstructions: '',
    tailorInstructions: '',
    specialDesignNotes: '',
    materials: [],
    referenceImages: [],
    cuttingStatus: 'Pending',
  };
}

describe('Walk-In New Order Intake — Design-First Multi-Garment Assignment', () => {
  it('applies Boat Neck to Blouse 01 & 03 and U Neck to Blouse 02 & 04 simultaneously, followed by Sleeves & Lining', () => {
    let specs: GarmentSpecification[] = [
      makeBlouseSpec(1),
      makeBlouseSpec(2),
      makeBlouseSpec(3),
      makeBlouseSpec(4),
    ];

    // 1. Select Boat Neck -> apply to Blouse 01 (idx 0) and Blouse 03 (idx 2)
    specs = applyDesignOptionToPieces(specs, [0, 2], 'neckDesign', 'Boat Neck');
    expect(getAssignedValueForCategory(specs[0], 'neckDesign')).toBe('Boat Neck');
    expect(getAssignedValueForCategory(specs[1], 'neckDesign')).toBe('');
    expect(getAssignedValueForCategory(specs[2], 'neckDesign')).toBe('Boat Neck');
    expect(getAssignedValueForCategory(specs[3], 'neckDesign')).toBe('');

    // 2. Select U Neck -> apply to Blouse 02 (idx 1) and Blouse 04 (idx 3)
    specs = applyDesignOptionToPieces(specs, [1, 3], 'neckDesign', 'U Neck');
    expect(getAssignedValueForCategory(specs[0], 'neckDesign')).toBe('Boat Neck');
    expect(getAssignedValueForCategory(specs[1], 'neckDesign')).toBe('U Neck');
    expect(getAssignedValueForCategory(specs[2], 'neckDesign')).toBe('Boat Neck');
    expect(getAssignedValueForCategory(specs[3], 'neckDesign')).toBe('U Neck');

    // 3. Select Sleeves -> 1/4 Sleeves to 01 & 03, Full Sleeves to 02 & 04
    specs = applyDesignOptionToPieces(specs, [0, 2], 'sleeveType', '1/4 Sleeves');
    specs = applyDesignOptionToPieces(specs, [1, 3], 'sleeveType', 'Full Sleeves');
    expect(getAssignedValueForCategory(specs[0], 'sleeveType')).toBe('1/4 Sleeves');
    expect(getAssignedValueForCategory(specs[1], 'sleeveType')).toBe('Full Sleeves');
    expect(getAssignedValueForCategory(specs[2], 'sleeveType')).toBe('1/4 Sleeves');
    expect(getAssignedValueForCategory(specs[3], 'sleeveType')).toBe('Full Sleeves');

    // 4. Select Lining -> Cotton on 01 & 03, No Lining on 02 & 04
    specs = applyDesignOptionToPieces(specs, [0, 2], 'liningMaterial', 'Cotton');
    specs = applyDesignOptionToPieces(specs, [1, 3], 'lining', 'No Lining');
    expect(getAssignedValueForCategory(specs[0], 'liningMaterial')).toBe('Cotton');
    expect(getAssignedValueForCategory(specs[1], 'lining')).toBe('No Lining');
    expect(getAssignedValueForCategory(specs[2], 'liningMaterial')).toBe('Cotton');
    expect(getAssignedValueForCategory(specs[3], 'lining')).toBe('No Lining');

    // Existing neck assignments remain intact after sleeve & lining updates
    expect(getAssignedValueForCategory(specs[0], 'neckDesign')).toBe('Boat Neck');
    expect(getAssignedValueForCategory(specs[1], 'neckDesign')).toBe('U Neck');
  });

  it('persists Neck, Sleeve, and Lining assignments on Half Saree (OFF_SAREE) without stripping fields', () => {
    let specs: GarmentSpecification[] = [
      makeBlouseSpec(1),
      { ...makeBlouseSpec(2), id: 'spec-hs-1', category: 'Half Saree', title: 'Half Saree 01' },
    ];
    specs = applyDesignOptionToPieces(specs, [0, 1], 'neckDesign', 'Square Neck');
    expect(getAssignedValueForCategory(specs[0], 'neckDesign')).toBe('Square Neck');
    expect(getAssignedValueForCategory(specs[1], 'neckDesign')).toBe('Square Neck');

    specs = applyDesignOptionToPieces(specs, [1], 'sleeveType', 'Full Sleeves');
    expect(getAssignedValueForCategory(specs[1], 'sleeveType')).toBe('Full Sleeves');
  });

  it('filters conditional configuration categories strictly by garment family', () => {
    const kurtiOnly: GarmentSpecification[] = [
      { ...makeBlouseSpec(1), category: 'Kurti', title: 'Kurti 01' },
    ];
    const kurtiCats = buildAssignmentCategories(kurtiOnly).map((c) => c.key);
    expect(kurtiCats).toContain('neckDesign');
    expect(kurtiCats).toContain('sleeveType');
    expect(kurtiCats).toContain('longTopSlit');
    expect(kurtiCats).toContain('longTopFlare');
    expect(kurtiCats).not.toContain('blouseType');
    expect(kurtiCats).not.toContain('anarkaliModel');
  });

  it('secures walk-in intake sessions, customer lookup & idempotent confirmation in walkinIntakeRoutes.ts', () => {
    const routeSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'server/routes/walkinIntakeRoutes.ts'),
      'utf8'
    );
    expect(routeSrc).toContain("router.get('/erp/walkin-intake/catalogue', requireAuth, requireStaff");
    expect(routeSrc).toContain("router.post('/erp/walkin-intake/sessions', requireAuth, requireStaff");
    expect(routeSrc).toContain("router.post('/erp/walkin-intake/customer-lookup', requireAuth");
    expect(routeSrc).toContain("router.post('/erp/walkin-intake/sessions/:sessionId/confirm', requireAuth, requireStaff");
    expect(routeSrc).toContain('deduplicated: true');
  });

  it('supports 4 Blouses + 2 Kurtis with per-piece photos and direct kiosk submission without staff review', () => {
    let specs: GarmentSpecification[] = [
      { ...makeBlouseSpec(1), referenceImages: [{ id: 'img-b1', url: '/media/b1.jpg', garmentItemId: 'spec-blouse-1' }] },
      { ...makeBlouseSpec(2), referenceImages: [{ id: 'img-b2', url: '/media/b2.jpg', garmentItemId: 'spec-blouse-2' }] },
      { ...makeBlouseSpec(3), referenceImages: [{ id: 'img-b3', url: '/media/b3.jpg', garmentItemId: 'spec-blouse-3' }] },
      { ...makeBlouseSpec(4), referenceImages: [{ id: 'img-b4', url: '/media/b4.jpg', garmentItemId: 'spec-blouse-4' }] },
      { ...makeBlouseSpec(5), id: 'spec-kurti-1', category: 'Kurti', title: 'Kurti 01', referenceImages: [{ id: 'img-k1', url: '/media/k1.jpg', garmentItemId: 'spec-kurti-1' }] },
      { ...makeBlouseSpec(6), id: 'spec-kurti-2', category: 'Kurti', title: 'Kurti 02', referenceImages: [{ id: 'img-k2', url: '/media/k2.jpg', garmentItemId: 'spec-kurti-2' }] },
    ];

    specs = applyDesignOptionToPieces(specs, [0, 2], 'neckDesign', 'Boat Neck');
    specs = applyDesignOptionToPieces(specs, [1, 3], 'neckDesign', 'U Neck');
    specs = applyDesignOptionToPieces(specs, [0, 2], 'sleeveType', '1/4 Sleeves');
    specs = applyDesignOptionToPieces(specs, [1, 3], 'sleeveType', 'Full Sleeves');

    expect(specs).toHaveLength(6);
    expect(specs.every((s) => Array.isArray(s.referenceImages) && s.referenceImages.length === 1)).toBe(true);
    expect(getAssignedValueForCategory(specs[0], 'neckDesign')).toBe('Boat Neck');
    expect(getAssignedValueForCategory(specs[1], 'neckDesign')).toBe('U Neck');
    expect(getAssignedValueForCategory(specs[2], 'sleeveType')).toBe('1/4 Sleeves');
    expect(getAssignedValueForCategory(specs[3], 'sleeveType')).toBe('Full Sleeves');
    expect(specs[4].referenceImages?.[0]?.id).toBe('img-k1');
    expect(specs[5].referenceImages?.[0]?.id).toBe('img-k2');

    const page1Src = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Page1Customer.tsx'), 'utf8');
    expect(page1Src).toContain('handleDirectSubmitOrder');
    expect(page1Src).toContain('YOUR ORDER HAS BEEN SUBMITTED!');
    expect(page1Src).toContain('handleFinishAndResetKiosk');
  });
});
