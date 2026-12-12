import { describe, it, expect } from 'vitest';
import {
  BLOUSE_MEASUREMENT_IDS,
  TOP_WEAR_MEASUREMENT_IDS,
  BOTTOM_WEAR_MEASUREMENT_IDS,
  buildDynamicMeasurementPlan,
  getMissingRequiredMeasurements,
  getGarmentSpecificMeasurementChips,
} from '../src/data/dynamicMeasurementEngine';
import {
  PREDEFINED_TOP_WEAR,
  PREDEFINED_BOTTOM_SKIRTS,
  PREDEFINED_BOTTOM_OTHERS,
} from '../src/data/orderIntakeGarments';
import { SLEEVE_CATEGORY_REFERENCES } from '../src/data/longDressMeasurements';
import { buildMeasurementPrintoutHTML } from '../src/components/print/CustomerMeasurementPrint';

describe('Phase 2: Dynamic Measurement Sheet & Printout', () => {
  it('1. Blouse: displays only 1, 2, 3, 4, 8, 9, 10, 20, 22, 23 + all 5 sleeves + blouse neck guide', () => {
    const plan = buildDynamicMeasurementPlan('BLOUSE', [
      { id: 'blouse_normal_4dart', category: 'Normal / 4-Dart Blouse', label: 'Normal / 4-Dart Blouse', quantity: 2, section: 'BLOUSE' },
    ]);

    expect(plan.mode).toBe('BLOUSE');
    expect(plan.bodyMeasurements.map((m) => m.num)).toEqual([...BLOUSE_MEASUREMENT_IDS]);
    expect(plan.bodyMeasurements.some((m) => [5, 6, 7, 18, 19].includes(m.num))).toBe(false);
    expect(plan.includeSleeves).toBe(true);
    expect(plan.sleeveMeasurements.map((s) => s.code)).toEqual(SLEEVE_CATEGORY_REFERENCES.map((s) => s.code));
    expect(plan.showNeckHeightGuide).toBe(true);
    expect(plan.garmentHeightFields).toHaveLength(0);
    expect(plan.skirtLengthFields).toHaveLength(0);
  });

  it('2. Top Wear: excludes 04 (Upper Hip) & 8/9/10; includes 18 (Full Height) ONLY for Frock, Anarkali & Nighty; includes 22/23 & sleeves', () => {
    for (const top of PREDEFINED_TOP_WEAR) {
      const plan = buildDynamicMeasurementPlan('KURTHI', [
        {
          id: top.id,
          category: top.label,
          label: top.label,
          quantity: 1,
          section: 'TOP_WEAR',
          requiresFullHeight: top.requiresFullHeight,
        },
      ]);

      const lower = top.label.toLowerCase();
      const expectsFullHeight =
        lower.includes('frock') || lower.includes('anarkali') || lower.includes('nighty');
      const expectedIds = expectsFullHeight
        ? [1, 2, 3, 5, 6, 7, 18, 19, 20, 22, 23]
        : [...TOP_WEAR_MEASUREMENT_IDS];

      expect(plan.mode).toBe('TOP_ONLY');
      expect(plan.bodyMeasurements.map((m) => m.num)).toEqual(expectedIds);
      expect(plan.bodyMeasurements.some((m) => [4, 8, 9, 10].includes(m.num))).toBe(false);
      expect(plan.bodyMeasurements.some((m) => m.num === 18)).toBe(expectsFullHeight);
      expect(plan.bodyMeasurements.some((m) => m.num === 22)).toBe(true);
      expect(plan.bodyMeasurements.some((m) => m.num === 23)).toBe(true);
      expect(plan.includeSleeves).toBe(true);
      expect(plan.sleeveMeasurements).toHaveLength(SLEEVE_CATEGORY_REFERENCES.length);
      expect(plan.showNeckHeightGuide).toBe(true);
      expect(plan.referenceImages.some((img) => img.id === 'neck-height-guide')).toBe(true);
      expect(plan.garmentHeightFields).toHaveLength(1);

      if (top.label === 'Nighty') {
        expect(plan.garmentHeightFields[0].isFullHeight).toBe(true);
        expect(plan.garmentHeightFields[0].label).toContain('Full Height');
      } else {
        expect(plan.garmentHeightFields[0].isFullHeight).toBe(false);
        expect(plan.garmentHeightFields[0].label).toBe(`${top.label} Height`);
      }
    }
  });

  it('3. Bottom Wear: displays only 6, 7, 19; skirts get individual length fields; non-skirts do not; no sleeves', () => {
    for (const skirt of PREDEFINED_BOTTOM_SKIRTS) {
      const plan = buildDynamicMeasurementPlan('KURTHI', [
        { id: skirt.id, category: skirt.label, label: skirt.label, quantity: 1, section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
      ]);
      expect(plan.mode).toBe('BOTTOM_ONLY');
      expect(plan.bodyMeasurements.map((m) => m.num)).toEqual([...BOTTOM_WEAR_MEASUREMENT_IDS]);
      expect(plan.includeSleeves).toBe(false);
      expect(plan.sleeveMeasurements).toHaveLength(0);
      expect(plan.showNeckHeightGuide).toBe(false);
      expect(plan.skirtLengthFields).toHaveLength(1);
      expect(plan.skirtLengthFields[0].skirtLabel).toBe(skirt.label);
    }

    for (const bot of PREDEFINED_BOTTOM_OTHERS) {
      const plan = buildDynamicMeasurementPlan('KURTHI', [
        { id: bot.id, category: bot.label, label: bot.label, quantity: 1, section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
      ]);
      expect(plan.mode).toBe('BOTTOM_ONLY');
      expect(plan.bodyMeasurements.map((m) => m.num)).toEqual([...BOTTOM_WEAR_MEASUREMENT_IDS]);
      expect(plan.includeSleeves).toBe(false);
      expect(plan.skirtLengthFields).toHaveLength(0);
    }
  });

  it('4. Multiple garments: multiple tops + multiple skirts preserve independent height/length keys without overwriting', () => {
    const plan = buildDynamicMeasurementPlan('KURTHI', [
      { id: 'top_short_top', category: 'Short Top', label: 'Short Top', quantity: 1, section: 'TOP_WEAR' },
      { id: 'top_long_top', category: 'Long Top', label: 'Long Top', quantity: 1, section: 'TOP_WEAR' },
      { id: 'top_nighty', category: 'Nighty', label: 'Nighty', quantity: 2, section: 'TOP_WEAR', requiresFullHeight: true },
      { id: 'bottom_mini_skirt', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 1, section: 'BOTTOM_WEAR' },
      { id: 'bottom_full_skirt', category: 'Full Skirt', label: 'Full Skirt', quantity: 1, section: 'BOTTOM_WEAR' },
    ]);

    expect(plan.mode).toBe('TOP_AND_BOTTOM');
    expect(plan.garmentHeightFields.map((f) => f.key)).toEqual([
      'garment_height:top_short_top',
      'garment_height:top_long_top',
      'garment_height:top_nighty',
    ]);
    expect(plan.skirtLengthFields.map((f) => f.key)).toEqual([
      'skirt_length:bottom_mini_skirt',
      'skirt_length:bottom_full_skirt',
    ]);
  });

  it('5. Printouts render garment-specific measurements and reference images accurately', () => {
    const blouseHtml = buildMeasurementPrintoutHTML({
      customerName: 'Kavya',
      cuttingOrderType: 'BLOUSE',
      garmentQuantities: [{ id: 'blouse_normal_4dart', category: 'Normal / 4-Dart Blouse', label: 'Normal / 4-Dart Blouse', quantity: 2, section: 'BLOUSE' }],
      unit: 'in',
      values: { shoulder: '14.5', frontNeckHeight: '6.5', backNeckHeight: '8.5', S1: '4/13' },
    });
    expect(blouseHtml).toContain('Front Neck Height');
    expect(blouseHtml).toContain('Back Neck Height');
    expect(blouseHtml).toContain('neck-height-guide.png');
    expect(blouseHtml).not.toContain('Bottom Height');

    const topHtml = buildMeasurementPrintoutHTML({
      customerName: 'Meera',
      cuttingOrderType: 'KURTHI',
      garmentQuantities: [{ id: 'top_nighty', category: 'Nighty', label: 'Nighty', quantity: 1, section: 'TOP_WEAR', requiresFullHeight: true }],
      unit: 'in',
      values: { shoulder: '14', armhole: '16', 'garment_height:top_nighty': '55' },
    });
    expect(topHtml).toContain('Nighty — Full Height');
    expect(topHtml).toContain('55');
    expect(topHtml).toContain('Armhole');
    expect(topHtml).toContain('Front Neck Height');
    expect(topHtml).toContain('Back Neck Height');
    expect(topHtml).toContain('neck-height-guide.png');

    const bottomHtml = buildMeasurementPrintoutHTML({
      customerName: 'Divya',
      cuttingOrderType: 'KURTHI',
      garmentQuantities: [{ id: 'bottom_mini_skirt', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 1, section: 'BOTTOM_WEAR' }],
      unit: 'in',
      values: { waist: '30', seating: '38', bottomHeight: '38', 'skirt_length:bottom_mini_skirt': '18' },
    });
    expect(bottomHtml).toContain('Mini Skirt Length');
    expect(bottomHtml).toContain('18');
    expect(bottomHtml).not.toContain('Sleeve Categories');
    expect(bottomHtml).not.toContain('neck-height-guide.png');
  });

  it('6. getMissingRequiredMeasurements enforces all active body, height, skirt-length, and sleeve fields', () => {
    const emptyOrder: any = {
      cuttingOrderType: 'KURTHI',
      garmentQuantities: [
        { id: 'top_anarkali', category: 'Anarkali', label: 'Anarkali', quantity: 1, section: 'TOP_WEAR' },
        { id: 'bottom_mini_skirt', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 1, section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
      ],
      measurements: {
        unit: 'in',
        shoulder: '',
        customFields: [],
      },
    };

    const initial = getMissingRequiredMeasurements(emptyOrder, null);
    // Anarkali includes 18 (Full Height) and excludes 04 (Upper Hip) -> 11 body + 1 top height + 1 skirt length + 5 sleeves = 18
    expect(initial.totalRequired).toBe(11 + 1 + 1 + 5);
    expect(initial.missingLabels).toHaveLength(18);
    expect(initial.filledCount).toBe(0);

    const fullOrder: any = {
      cuttingOrderType: 'KURTHI',
      garmentQuantities: emptyOrder.garmentQuantities,
      measurements: {
        unit: 'in',
        shoulder: 14.5,
        upperBust: 34.5,
        bust: 36,
        lowerWaist: 32.5,
        waist: 30,
        hip: 38.5,
        topLength: 54,
        bottomLength: 38,
        armhole: 16.5,
        frontNeckDepth: 6.5,
        backNeckDepth: 8.5,
        customFields: [
          { id: 'garment_height:top_anarkali', code: 'garment_height:top_anarkali', label: 'Anarkali Height', value: 52, note: '52' },
          { id: 'skirt_length:bottom_mini_skirt', code: 'skirt_length:bottom_mini_skirt', label: 'Mini Skirt Length', value: 17, note: '17' },
          { id: 'S1', code: 'S1', label: 'SL1 - Mega Sleeve', value: '', note: '4/13' },
          { id: 'S2', code: 'S2', label: 'SL2 - 1/4 Sleeve', value: '', note: '7/12' },
          { id: 'S3', code: 'S3', label: 'SL3 - Elbow Sleeve', value: '', note: '11/11' },
          { id: 'S4', code: 'S4', label: 'SL4 - 3/4 Sleeve', value: '', note: '15/10' },
          { id: 'S5', code: 'S5', label: 'SL5 - Full Sleeve', value: '', note: '22/5.5' },
        ],
      },
    };

    const complete = getMissingRequiredMeasurements(fullOrder, null);
    expect(complete.missingLabels).toHaveLength(0);
    expect(complete.filledCount).toBe(18);

    const bottomOnlyOrder: any = {
      cuttingOrderType: 'KURTHI',
      garmentQuantities: [
        { id: 'bottom_mini_skirt', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 1, section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
      ],
      measurements: {
        unit: 'in',
        waist: 28,
        hip: 36,
        bottomLength: 38,
        customFields: [
          { id: 'skirt_length:bottom_mini_skirt', code: 'skirt_length:bottom_mini_skirt', label: 'Mini Skirt Length', value: 17, note: '17' },
        ],
      },
    };
    const bottomComplete = getMissingRequiredMeasurements(bottomOnlyOrder, null);
    expect(bottomComplete.totalRequired).toBe(4);
    expect(bottomComplete.missingLabels).toHaveLength(0);
  });

  it('7. getGarmentSpecificMeasurementChips isolates Top Wear vs Bottom Wear measurements', () => {
    const mixedOrder: any = {
      cuttingOrderType: 'KURTHI',
      garmentQuantities: [
        { id: 'top_jean_top', category: 'Jean Top', label: 'Jean Top', quantity: 1, section: 'TOP_WEAR' },
        { id: 'top_long_top', category: 'Long Top', label: 'Long Top', quantity: 1, section: 'TOP_WEAR' },
        { id: 'bottom_3_4_skirt', category: '3/4 Length Skirt', label: '3/4 Length Skirt', quantity: 1, section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
        { id: 'bottom_salwar', category: 'Salwar', label: 'Salwar', quantity: 1, section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
      ],
      measurements: {
        unit: 'in',
        shoulder: 14.5,
        upperBust: 34.5,
        bust: 36,
        underBust: 31,
        lowerWaist: 32.5,
        waist: 30,
        hip: 38.5,
        topLength: 54,
        bottomLength: 38,
        armhole: 16.5,
        frontNeckDepth: 6.5,
        backNeckDepth: 8.5,
        customFields: [
          { id: 'garment_height:top_jean_top', code: 'garment_height:top_jean_top', label: 'Jean Top Height', value: 24, note: '24' },
          { id: 'garment_height:top_long_top', code: 'garment_height:top_long_top', label: 'Long Top Height', value: 44, note: '44' },
          { id: 'skirt_length:bottom_3_4_skirt', code: 'skirt_length:bottom_3_4_skirt', label: '3/4 Length Skirt', value: 28, note: '28' },
        ],
      },
    };

    const skirtChips = getGarmentSpecificMeasurementChips(mixedOrder, '3/4 Length Skirt');
    expect(skirtChips.map((c) => c.label)).toEqual(['Waist', 'Seating (Butt)', 'Bottom Height', '3/4 Length Skirt']);

    const salwarChips = getGarmentSpecificMeasurementChips(mixedOrder, 'Salwar');
    expect(salwarChips.map((c) => c.label)).toEqual(['Waist', 'Seating (Butt)', 'Bottom Height']);

    const jeanTopChips = getGarmentSpecificMeasurementChips(mixedOrder, 'Jean Top');
    expect(jeanTopChips.some((c) => c.label === 'Bottom Height')).toBe(false);
    expect(jeanTopChips.some((c) => c.label === 'Jean Top Height' && c.val === '24')).toBe(true);
    expect(jeanTopChips.some((c) => c.label === 'Shoulder')).toBe(true);
  });

  it('8. Half Saree in BLOUSE workspace adds Waist (06) and Bottom Height (19) measurements', () => {
    const plan = buildDynamicMeasurementPlan('BLOUSE', [
      { id: 'saree_half_saree', category: 'Half Saree', label: 'Half Saree', quantity: 1, section: 'BLOUSE' },
    ]);

    expect(plan.mode).toBe('BLOUSE');
    expect(plan.bodyMeasurements.map((m) => m.num)).toEqual([1, 2, 3, 4, 6, 8, 9, 10, 19, 20, 22, 23]);
    expect(plan.bodyMeasurements.some((m) => m.num === 6 && m.label === 'Waist')).toBe(true);
    expect(plan.bodyMeasurements.some((m) => m.num === 19 && m.label === 'Bottom Height')).toBe(true);
    expect(plan.includeSleeves).toBe(true);

    const missing = getMissingRequiredMeasurements({
      cuttingOrderType: 'BLOUSE',
      garmentQuantities: [
        { id: 'saree_half_saree', category: 'Half Saree', label: 'Half Saree', quantity: 1, section: 'BLOUSE' },
      ],
      measurements: {
        unit: 'in',
        shoulder: 14,
        upperBust: 34,
        bust: 36,
        underBust: 30,
        blouseLength: 14.5,
        shLowerChest: 10,
        shUpperHip: 13,
        armhole: 16,
        frontNeckDepth: 6.5,
        backNeckDepth: 8.5,
      } as any,
    });

    expect(missing.missingLabels).toContain('06. Waist');
    expect(missing.missingLabels).toContain('19. Bottom Height');
  });
});
