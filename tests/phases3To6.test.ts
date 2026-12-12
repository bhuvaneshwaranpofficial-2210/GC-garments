import { describe, it, expect } from 'vitest';
import { buildDynamicMeasurementPlan } from '../src/data/dynamicMeasurementEngine';
import {
  buildMeasurementPrintoutHTML,
  extractMeasurementPrintInput,
} from '../src/components/print/CustomerMeasurementPrint';
import type { CustomerRecord, Order } from '../src/types/order';

describe('Phases 3–6: Custom Garments, Order-Level Persistence & Printouts', () => {
  it('1. Custom Bottom Wear with subGroup SKIRT generates a skirt_length field', () => {
    const plan = buildDynamicMeasurementPlan('KURTHI', [
      {
        id: 'custom_bottom_wear_1',
        category: 'Wrap Lehenga Skirt',
        label: 'Wrap Lehenga Skirt',
        quantity: 2,
        isCustom: true,
        section: 'BOTTOM_WEAR',
        subGroup: 'SKIRT',
        measurementTemplate: 'SKIRT',
      },
    ]);

    expect(plan.mode).toBe('BOTTOM_ONLY');
    expect(plan.skirtLengthFields).toHaveLength(1);
    expect(plan.skirtLengthFields[0]).toMatchObject({
      key: 'skirt_length:custom_bottom_wear_1',
      skirtLabel: 'Wrap Lehenga Skirt',
      label: 'Wrap Lehenga Skirt Length',
    });
    expect(plan.selectedGarmentsSummary).toEqual([
      {
        id: 'custom_bottom_wear_1',
        label: 'Wrap Lehenga Skirt',
        quantity: 2,
        section: 'BOTTOM_WEAR',
        subGroup: 'SKIRT',
      },
    ]);
  });

  it('2. Custom garment with measurementTemplate NEEDS_CONFIG populates needsTemplateConfigLabels', () => {
    const plan = buildDynamicMeasurementPlan('KURTHI', [
      {
        id: 'custom_top_wear_99',
        category: 'Indo-Western Cape',
        label: 'Indo-Western Cape',
        quantity: 1,
        isCustom: true,
        section: 'TOP_WEAR',
        subGroup: 'TOP',
        measurementTemplate: 'NEEDS_CONFIG',
      },
    ]);

    expect(plan.hasCustomGarments).toBe(true);
    expect(plan.customGarmentLabels).toEqual(['Indo-Western Cape']);
    expect(plan.needsTemplateConfigLabels).toEqual(['Indo-Western Cape']);
  });

  it('3. extractMeasurementPrintInput gives order-level measurements and customFields precedence over customer defaults', () => {
    const customer = {
      customerId: 'GCG-101',
      customerName: 'Ananya',
      primaryPhone: '9876543210',
      measurementUnit: 'in',
      longDressMeasurements: {
        shoulder: '14.0',
        'garment_height:top_kurti': '36',
        'skirt_length:bottom_mini_skirt': '17',
      },
    } as unknown as CustomerRecord;

    const order = {
      id: 'ORD-001',
      cuttingOrderType: 'KURTHI',
      garmentQuantities: [
        { id: 'top_kurti', category: 'Kurti', label: 'Kurti', quantity: 2, section: 'TOP_WEAR' },
        { id: 'bottom_mini_skirt', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 1, section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
      ],
      customer: {
        customerId: 'GCG-101',
        customerName: 'Ananya',
        primaryPhone: '9876543210',
        date: '2026-12-09',
      },
      measurements: {
        unit: 'in',
        shoulder: 15.25,
        customFields: [
          { id: 'garment_height:top_kurti', code: 'garment_height:top_kurti', label: 'Kurti Height', value: 40, note: '40' },
          { id: 'skirt_length:bottom_mini_skirt', code: 'skirt_length:bottom_mini_skirt', label: 'Mini Skirt Length', value: 19.5, note: '19.5' },
        ],
      },
    } as unknown as Order;

    const extracted = extractMeasurementPrintInput({ customer, order });
    expect(extracted.values?.shoulder).toBe('15.25');
    expect(extracted.values?.['garment_height:top_kurti']).toBe('40');
    expect(extracted.values?.['skirt_length:bottom_mini_skirt']).toBe('19.5');
  });

  it('4. Printout renders Selected Garments & Quantities strip for Blouse, Top-only, Bottom-only, and Mixed orders, and gates neck-height-guide.png', () => {
    const blouseHtml = buildMeasurementPrintoutHTML({
      customerName: 'Sita',
      cuttingOrderType: 'BLOUSE',
      garmentQuantities: [
        { id: 'blouse_normal_4dart', category: 'Normal / 4-Dart Blouse', label: 'Normal / 4-Dart Blouse', quantity: 3, section: 'BLOUSE' },
      ],
      unit: 'in',
      values: {},
    });
    expect(blouseHtml).toContain('Selected Garments (3 pcs):');
    expect(blouseHtml).toContain('Normal / 4-Dart Blouse &times; 3');
    expect(blouseHtml).toContain('neck-height-guide.png');

    const topHtml = buildMeasurementPrintoutHTML({
      customerName: 'Radha',
      cuttingOrderType: 'KURTHI',
      garmentQuantities: [
        { id: 'top_gagra_top', category: 'Gagra Top', label: 'Gagra Top', quantity: 2, section: 'TOP_WEAR' },
      ],
      unit: 'in',
      values: {},
    });
    expect(topHtml).toContain('Selected Garments (2 pcs):');
    expect(topHtml).toContain('Gagra Top &times; 2');
    expect(topHtml).not.toContain('neck-height-guide.png');

    const bottomHtml = buildMeasurementPrintoutHTML({
      customerName: 'Priya',
      cuttingOrderType: 'KURTHI',
      garmentQuantities: [
        { id: 'bottom_palazzo', category: 'Palazzo', label: 'Palazzo', quantity: 2, section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
      ],
      unit: 'in',
      values: {},
    });
    expect(bottomHtml).toContain('Selected Garments (2 pcs):');
    expect(bottomHtml).toContain('Palazzo &times; 2');
    expect(bottomHtml).not.toContain('neck-height-guide.png');

    const mixedHtml = buildMeasurementPrintoutHTML({
      customerName: 'Lakshmi',
      cuttingOrderType: 'KURTHI',
      garmentQuantities: [
        { id: 'top_kurti', category: 'Kurti', label: 'Kurti', quantity: 2, section: 'TOP_WEAR' },
        { id: 'bottom_mini_skirt', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 2, section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
      ],
      unit: 'in',
      values: {},
    });
    expect(mixedHtml).toContain('Selected Garments (4 pcs):');
    expect(mixedHtml).toContain('Kurti &times; 2 &middot; Mini Skirt &times; 2');
    expect(mixedHtml).not.toContain('neck-height-guide.png');
  });
});
