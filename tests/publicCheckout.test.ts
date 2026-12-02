import { describe, it, expect } from 'vitest';
import {
  MAIN_BODY_MEASUREMENTS,
  TOP_TYPE_REFERENCES,
  SLEEVE_CATEGORY_REFERENCES,
  resolveSavedMeasurementValue,
} from '../src/data/longDressMeasurements';
import {
  validateLongDressMeasurement,
  areAllLongDressMeasurementsValid,
} from '../src/public-site/LongDressMeasurementSection';
import {
  createEmptyPublicAddress,
  validatePublicAddress,
} from '../src/public-site/PublicAddressForm';
import { buildMeasurementPrintoutHTML } from '../src/components/print/CustomerMeasurementPrint';

describe('Final Measurement Master Specification & Checkout Address Validation', () => {
  it('defines exact 15 Main Body Measurements (with 08 Blouse Height, 09 SH - Lower Chest, 10 SH - Upper Hip, 22 Front Neck Height, 23 Back Neck Height), 7 Top Types (11–17), and 5 Sleeve Categories (SL1–SL5)', () => {
    expect(MAIN_BODY_MEASUREMENTS).toHaveLength(15);
    expect(MAIN_BODY_MEASUREMENTS.map((m) => `${m.code} ${m.label}`)).toEqual([
      '01 Shoulder',
      '02 Upper Chest',
      '03 Lower Chest',
      '04 Upper Hip',
      '05 Lower Hip',
      '06 Waist',
      '07 Seating (Butt)',
      '08 Blouse Height',
      '09 SH to Centre',
      '10 SH to Lower Chest',
      '18 Full Height',
      '19 Bottom Height',
      '20 Armhole',
      '22 Front Neck Height',
      '23 Back Neck Height',
    ]);

    expect(TOP_TYPE_REFERENCES).toHaveLength(7);
    expect(TOP_TYPE_REFERENCES.map((t) => `${t.code} ${t.label}`)).toEqual([
      '11 Gagra Top',
      '12 Skirt Top',
      '13 Jean Top',
      '14 Kurthi',
      '15 Short Top',
      '16 Long Top',
      '17 Anarkali or Frock',
    ]);

    expect(SLEEVE_CATEGORY_REFERENCES).toHaveLength(5);
    expect(SLEEVE_CATEGORY_REFERENCES.map((s) => `${s.code} ${s.label}`)).toEqual([
      'SL1 Mega Sleeve',
      'SL2 1/4 Sleeve',
      'SL3 Elbow Sleeve',
      'SL4 3/4 Sleeve',
      'SL5 Full Sleeve',
    ]);
  });

  it('safely maps legacy measurement keys and validates values', () => {
    expect(validateLongDressMeasurement('')).not.toBeNull();
    expect(validateLongDressMeasurement('0')).not.toBeNull();
    expect(validateLongDressMeasurement('-5')).not.toBeNull();
    expect(validateLongDressMeasurement('abc')).not.toBeNull();
    expect(validateLongDressMeasurement('14.5')).toBeNull();
    expect(validateLongDressMeasurement('SL3')).toBeNull();

    // Legacy key fallback test
    const legacyRecord = { xFront: '13.5', hips: '38', length: '54', armHole: '16' };
    expect(resolveSavedMeasurementValue(legacyRecord, 'upperChest', ['xFront'])).toBe('13.5');
    expect(resolveSavedMeasurementValue(legacyRecord, 'seating', ['hips'])).toBe('38');
  });

  it('requires all 15 Main Body measurements and generates complete A4 printout HTML', () => {
    const partial: Record<string, string> = {};
    MAIN_BODY_MEASUREMENTS.slice(0, 14).forEach((m) => {
      partial[m.key] = '15';
    });
    expect(areAllLongDressMeasurementsValid(partial)).toBe(false);

    const complete = { ...partial, [MAIN_BODY_MEASUREMENTS[14].key]: '8.5', T1: '15', S3: '11.5' };
    expect(areAllLongDressMeasurementsValid(complete)).toBe(true);

    const html = buildMeasurementPrintoutHTML({
      customerName: 'Ashwini K',
      customerId: 'A032',
      primaryPhone: '9486660633',
      unit: 'in',
      values: complete,
    });
    expect(html).toContain('MEASUREMENT CHART');
    expect(html).toContain('FULL BODY MEASUREMENT');
    expect(html).toContain('SLEEVE + ARM HOLE MEASUREMENT');
    expect(html).toContain('Seating (Butt)');
    expect(html).toContain('Anarkali or Frock');
    expect(html).toContain('Mega Sleeve');
    expect(html).toContain('Front Neck Height');
    expect(html).toContain('Back Neck Height');
  });

  it('blocks public checkout when mandatory address fields are missing or invalid', () => {
    const empty = createEmptyPublicAddress();
    const errs = validatePublicAddress(empty);
    expect(errs.fullName).toBeDefined();
    expect(errs.mobileNumber).toBeDefined();
    expect(errs.doorNo).toBeDefined();
    expect(errs.streetArea).toBeDefined();
    expect(errs.city).toBeDefined();
    expect(errs.district).toBeDefined();
    expect(errs.pinCode).toBeDefined();

    const valid = {
      ...empty,
      fullName: 'Ananya Sharma',
      mobileNumber: '9876543210',
      email: 'ananya@example.com',
      doorNo: '12A',
      streetArea: 'Gandhi Road',
      landmark: 'Near Clock Tower',
      city: 'Erode',
      district: 'Erode',
      state: 'Tamil Nadu',
      pinCode: '638001',
      country: 'India',
    };
    expect(validatePublicAddress(valid)).toEqual({});
  });
});
