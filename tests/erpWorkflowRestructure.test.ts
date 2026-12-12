import { describe, it, expect } from 'vitest';
import {
  ROLE_ALLOWED_MODULES,
  isModuleAllowedForRole,
  getDefaultModuleForRole,
} from '../src/utils/rbac';
import {
  buildDynamicMeasurementPlan,
  BLOUSE_MEASUREMENT_IDS,
  TOP_WEAR_MEASUREMENT_IDS,
  BOTTOM_WEAR_MEASUREMENT_IDS,
} from '../src/data/dynamicMeasurementEngine';
import {
  getSanitizedB2Status,
  validateB2ObjectKey,
  buildB2ObjectKey,
} from '../server/services/backblazeB2Client';

describe('ERP Workflow Restructuring, RBAC, Measurements & B2 Security', () => {
  it('1. RBAC enforces approved role-to-module permissions and blocks unauthorized access', () => {
    expect(isModuleAllowedForRole('FRONT_DESK', 'FRONT_DESK')).toBe(true);
    expect(isModuleAllowedForRole('FRONT_DESK', 'ORDERS')).toBe(true);
    expect(isModuleAllowedForRole('FRONT_DESK', 'DISPATCH_DEPT')).toBe(true);
    expect(isModuleAllowedForRole('FRONT_DESK', 'CUSTOMERS')).toBe(true);
    expect(isModuleAllowedForRole('FRONT_DESK', 'ACCOUNTS')).toBe(false);
    expect(isModuleAllowedForRole('FRONT_DESK', 'SETTINGS')).toBe(false);

    expect(isModuleAllowedForRole('QC', 'ORDERS')).toBe(true);
    expect(isModuleAllowedForRole('QC', 'QC_DEPT')).toBe(true);
    expect(isModuleAllowedForRole('QC', 'SETTINGS')).toBe(false);

    expect(isModuleAllowedForRole('STITCHING', 'STITCHING_DEPT')).toBe(true);
    expect(isModuleAllowedForRole('STITCHING', 'INCOMING_COMMERCE')).toBe(true);
    expect(isModuleAllowedForRole('STITCHING', 'ACCOUNTS')).toBe(false);

    expect(isModuleAllowedForRole('CUTTING', 'CUTTING_DEPT')).toBe(true);
    expect(isModuleAllowedForRole('CUTTING', 'ACCOUNTS')).toBe(false);
    expect(isModuleAllowedForRole('CUTTING', 'SETTINGS')).toBe(false);

    expect(isModuleAllowedForRole('SUPER_ADMIN', 'SETTINGS')).toBe(true);
    expect(isModuleAllowedForRole('SUPER_ADMIN', 'WORKER_MANAGEMENT')).toBe(true);
    expect(ROLE_ALLOWED_MODULES.SUPER_ADMIN).toContain('STITCHING_DEPT');
    expect(getDefaultModuleForRole('STITCHING')).toBe('STITCHING_DEPT');
  });

  it('2. Dynamic measurement engine enforces Blouse, Top, Bottom & Mixed separation', () => {
    const blouse = buildDynamicMeasurementPlan('BLOUSE', [
      { id: 'blouse_normal_4dart', category: 'Normal / 4-Dart Blouse', label: 'Normal / 4-Dart Blouse', quantity: 2, section: 'BLOUSE' },
    ]);
    expect(blouse.bodyMeasurements.map((m) => m.num)).toEqual([...BLOUSE_MEASUREMENT_IDS]);
    expect(blouse.showNeckHeightGuide).toBe(true);

    const top = buildDynamicMeasurementPlan('KURTHI', [
      { id: 'top_nighty', category: 'Nighty', label: 'Nighty', quantity: 1, section: 'TOP_WEAR', requiresFullHeight: true },
    ]);
    expect(top.bodyMeasurements.map((m) => m.num)).toEqual([...TOP_WEAR_MEASUREMENT_IDS]);
    expect(top.bodyMeasurements.some((m) => [22, 23].includes(m.num))).toBe(false);
    expect(top.garmentHeightFields[0].isFullHeight).toBe(true);
    expect(top.showNeckHeightGuide).toBe(false);

    const bottom = buildDynamicMeasurementPlan('KURTHI', [
      { id: 'bottom_mini_skirt', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 1, section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
    ]);
    expect(bottom.bodyMeasurements.map((m) => m.num)).toEqual([...BOTTOM_WEAR_MEASUREMENT_IDS]);
    expect(bottom.includeSleeves).toBe(false);
    expect(bottom.skirtLengthFields).toHaveLength(1);
  });

  it('3. Backblaze B2 client sanitizes credentials and enforces structured, safe object keys', () => {
    const status = getSanitizedB2Status();
    expect(Object.keys(status)).not.toContain('accessKeyId');
    expect(Object.keys(status)).not.toContain('secretAccessKey');

    expect(() => validateB2ObjectKey('../traversal.png')).toThrow();
    expect(() => validateB2ObjectKey('/abs/path.png')).toThrow();
    expect(
      buildB2ObjectKey({
        category: 'ORDER_REFERENCE',
        fileId: 'MED-1',
        ext: 'jpg',
        orderId: 'ORD-1',
        garmentItemId: 'top_kurti',
      })
    ).toBe('orders/ORD-1/top_kurti/MED-1.jpg');
  });
});
