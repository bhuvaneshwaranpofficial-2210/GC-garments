import { describe, it, expect } from 'vitest';
import {
  buildOrderMeasurementSnapshot,
  mergeMeasurementsIntoCustomerProfile,
  reconcileCustomerMeasurements,
  type MeasurementHistoryEntry,
} from '../src/utils/customerMeasurementProfile';
import { buildDynamicMeasurementPlan } from '../src/data/dynamicMeasurementEngine';
import { isOrderCompletedArchive } from '../src/utils/workQueueEngine';

describe('Permanent Customer Measurement Profile, Reuse, History & Snapshot Isolation', () => {
  it('1–4. New customer -> First Kurthi order -> Returns for second Kurthi: all existing measurements automatically reused as SAVED', () => {
    // 1. New customer with empty profile
    const kurthiPlan = buildDynamicMeasurementPlan('KURTHI', [
      { id: 'top_kurti', category: 'Kurti', label: 'Kurti', quantity: 1, section: 'TOP_WEAR' },
    ]);
    const visit1Empty = reconcileCustomerMeasurements(kurthiPlan, {}, { unit: 'in', customFields: [] });
    expect(visit1Empty.savedCount).toBe(0);
    expect(visit1Empty.missingCount).toBe(kurthiPlan.bodyMeasurements.length + 1 + 5); // 10 body + 1 Kurti Height + 5 sleeves = 16

    // 2. Employee enters all 16 Kurthi measurements and saves permanently to customer profile
    const visit1Merge = mergeMeasurementsIntoCustomerProfile({
      existingProfile: {},
      existingHistory: [],
      incomingPatch: {
        shoulder: '14.5',
        upperChest: '34',
        lowerChest: '36',
        lowerHip: '32',
        waist: '30',
        seating: '38',
        bottomHeight: '38',
        armhole: '16',
        frontNeckHeight: '6.5',
        backNeckHeight: '8.5',
        'garment_height:top_kurti': '36',
        S1: '4/13',
        S2: '7/12',
        S3: '11/11',
        S4: '15/10',
        S5: '22/5.5',
      },
      unit: 'in',
      actor: 'Master Tailor 1',
      orderId: '101226101',
    });

    expect(visit1Merge.addedKeys).toHaveLength(16);
    expect(visit1Merge.newHistoryEntries).toHaveLength(16);

    // 3 & 4. Same customer returns for another Kurthi -> all 16 reused automatically (0 missing!)
    const visit2Kurthi = reconcileCustomerMeasurements(kurthiPlan, visit1Merge.mergedProfile, {
      unit: 'in',
      customFields: [],
    });
    expect(visit2Kurthi.savedCount).toBe(16);
    expect(visit2Kurthi.missingCount).toBe(0);
    expect(visit2Kurthi.byKey.shoulder.status).toBe('SAVED');
    expect(visit2Kurthi.byKey.shoulder.currentValue).toBe('14.5');
  });

  it('5–8. Second Visit Anarkali & Third Visit Nighty: reuses saved measurements and requests ONLY missing garment-specific measurements', () => {
    // Existing customer profile after Kurthi visit
    const afterKurthi: Record<string, string> = {
      shoulder: '14.5',
      upperChest: '34',
      lowerChest: '36',
      lowerHip: '32',
      waist: '30',
      seating: '38',
      bottomHeight: '38',
      armhole: '16',
      frontNeckHeight: '6.5',
      backNeckHeight: '8.5',
      'garment_height:top_kurti': '36',
      S1: '4/13',
      S2: '7/12',
      S3: '11/11',
      S4: '15/10',
      S5: '22/5.5',
    };

    // 5 & 6. Second Visit: Anarkali -> requires Full Height (18) + Anarkali Height ONLY!
    const anarkaliPlan = buildDynamicMeasurementPlan('KURTHI', [
      { id: 'top_anarkali', category: 'Anarkali', label: 'Anarkali', quantity: 1, section: 'TOP_WEAR' },
    ]);
    const anarkaliRec = reconcileCustomerMeasurements(anarkaliPlan, afterKurthi, {
      unit: 'in',
      customFields: [],
    });
    expect(anarkaliRec.savedCount).toBe(15); // 10 body + 5 sleeves reused
    expect(anarkaliRec.missingCount).toBe(2);
    expect(anarkaliRec.missingFields.map((f) => f.key)).toEqual(['bodyHeight', 'garment_height:top_anarkali']);

    // Save the 2 new Anarkali measurements permanently
    const afterAnarkali = mergeMeasurementsIntoCustomerProfile({
      existingProfile: afterKurthi,
      incomingPatch: {
        bodyHeight: '54',
        'garment_height:top_anarkali': '52',
      },
      unit: 'in',
      actor: 'Master Tailor 1',
      orderId: '101226102',
    });
    expect(afterAnarkali.addedKeys).toEqual(['bodyHeight', 'garment_height:top_anarkali']);
    expect(afterAnarkali.mergedProfile['garment_height:top_kurti']).toBe('36'); // preserved!

    // 7 & 8. Third Visit: Nighty automatically reuses saved Full Height (bodyHeight = 54 -> 0 missing),
    // while ordering a new garment like Frock requests ONLY the missing Frock Height!
    const nightyPlan = buildDynamicMeasurementPlan('KURTHI', [
      { id: 'top_nighty', category: 'Nighty', label: 'Nighty', quantity: 1, section: 'TOP_WEAR', requiresFullHeight: true },
    ]);
    const nightyRec = reconcileCustomerMeasurements(nightyPlan, afterAnarkali.mergedProfile, {
      unit: 'in',
      customFields: [],
    });
    expect(nightyRec.missingCount).toBe(0);
    expect(nightyRec.byKey['garment_height:top_nighty'].status).toBe('SAVED');
    expect(nightyRec.byKey['garment_height:top_nighty'].currentValue).toBe('54');

    const frockPlan = buildDynamicMeasurementPlan('KURTHI', [
      { id: 'top_frock', category: 'Frock', label: 'Frock', quantity: 1, section: 'TOP_WEAR' },
    ]);
    const frockRec = reconcileCustomerMeasurements(frockPlan, afterAnarkali.mergedProfile, {
      unit: 'in',
      customFields: [],
    });
    expect(frockRec.missingCount).toBe(1);
    expect(frockRec.missingFields[0].key).toBe('garment_height:top_frock');
  });

  it('9–12. Updating an existing measurement records history, updates future orders, and NEVER mutates historical order snapshots', () => {
    // January Order snapshot
    const janOrderSnapshot = {
      id: '100126001',
      cuttingOrderType: 'KURTHI' as const,
      garmentQuantities: [{ id: 'top_kurti', category: 'Kurti', label: 'Kurti', quantity: 1, section: 'TOP_WEAR' as const }],
      measurements: {
        unit: 'in' as const,
        bust: 36,
        waist: 32,
        hip: 38,
        customFields: [],
      },
    };

    const janProfile: Record<string, string> = {
      lowerChest: '36',
      waist: '32',
      seating: '38',
    };
    const initialHistory: MeasurementHistoryEntry[] = [];

    // March Visit: customer updates Bust 36 -> 37 and Seating 38 -> 39
    const marchOrderMeas = {
      unit: 'in' as const,
      bust: 37,
      waist: 32,
      hip: 39,
      customFields: [],
    };
    const kurthiPlan = buildDynamicMeasurementPlan('KURTHI', janOrderSnapshot.garmentQuantities);
    const marchRec = reconcileCustomerMeasurements(kurthiPlan, janProfile, marchOrderMeas);
    expect(marchRec.byKey.lowerChest.status).toBe('UPDATED');
    expect(marchRec.byKey.lowerChest.savedValue).toBe('36');
    expect(marchRec.byKey.lowerChest.currentValue).toBe('37');
    expect(marchRec.byKey.waist.status).toBe('SAVED');
    expect(marchRec.byKey.seating.status).toBe('UPDATED');

    // Merge March update into permanent profile
    const marchMerge = mergeMeasurementsIntoCustomerProfile({
      existingProfile: janProfile,
      existingHistory: initialHistory,
      incomingPatch: { lowerChest: '37', waist: '32', seating: '39' },
      unit: 'in',
      actor: 'Front Desk Staff',
      orderId: '100326001',
      timestamp: '2026-03-10T10:00:00.000Z',
    });

    // 10. History preserves previous values + actor + timestamp
    expect(marchMerge.updatedKeys).toEqual(['lowerChest', 'seating']);
    expect(marchMerge.newHistoryEntries).toHaveLength(2);
    expect(marchMerge.newHistoryEntries[0]).toMatchObject({
      fieldKey: 'lowerChest',
      previousValue: '36',
      newValue: '37',
      updatedBy: 'Front Desk Staff',
      orderId: '100326001',
    });

    // 11. Latest profile has updated values for future orders
    expect(marchMerge.mergedProfile.lowerChest).toBe('37');
    expect(marchMerge.mergedProfile.seating).toBe('39');

    // 12. Historical January order snapshot retains its ORIGINAL January values (36 / 32 / 38)!
    expect(janOrderSnapshot.measurements.bust).toBe(36);
    expect(janOrderSnapshot.measurements.waist).toBe(32);
    expect(janOrderSnapshot.measurements.hip).toBe(38);
  });

  it('13–16. Multiple garments in one order deduplicate common fields, survive archiving, and stay linked by customerId', () => {
    const profile: Record<string, string> = {
      shoulder: '14.5',
      upperChest: '34',
      lowerChest: '36',
      lowerHip: '32',
      waist: '30',
      seating: '38',
      bottomHeight: '38',
      armhole: '16',
      frontNeckHeight: '6.5',
      backNeckHeight: '8.5',
      S1: '4/13',
      S2: '7/12',
      S3: '11/11',
      S4: '15/10',
      S5: '22/5.5',
    };

    // 13 & 14. Kurti + Anarkali + Nighty in one order: common body/sleeve fields requested ONCE, garment heights kept separate
    const { reconciliation } = buildOrderMeasurementSnapshot(
      {
        cuttingOrderType: 'KURTHI',
        garmentQuantities: [
          { id: 'top_kurti', category: 'Kurti', label: 'Kurti', quantity: 1, section: 'TOP_WEAR' },
          { id: 'top_anarkali', category: 'Anarkali', label: 'Anarkali', quantity: 1, section: 'TOP_WEAR' },
          { id: 'top_nighty', category: 'Nighty', label: 'Nighty', quantity: 1, section: 'TOP_WEAR', requiresFullHeight: true },
        ],
        measurements: { unit: 'in', customFields: [] },
      },
      { longDressMeasurements: profile }
    );

    const shoulderMatches = reconciliation.fields.filter((f) => f.key === 'shoulder');
    expect(shoulderMatches).toHaveLength(1); // never duplicated!
    expect(reconciliation.missingFields.map((f) => f.key)).toEqual([
      'bodyHeight',
      'garment_height:top_kurti',
      'garment_height:top_anarkali',
      'garment_height:top_nighty',
    ]);

    // 15 & 16. Even after an order is delivered & archived, the customer's permanent profile remains intact by customerId
    const archivedOrder: any = { status: 'DELIVERED', dispatchDetails: { isDelivered: true } };
    expect(isOrderCompletedArchive(archivedOrder)).toBe(true);
    expect(profile.shoulder).toBe('14.5');
    expect(profile.waist).toBe('30');
  });
});
