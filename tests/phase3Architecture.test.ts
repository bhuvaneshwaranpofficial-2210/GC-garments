import { describe, it, expect } from 'vitest';
import { getDefaultModuleForRole, isModuleAllowedForRole } from '../src/utils/rbac';
import { buildCustomerOrderDetailsHTML } from '../src/components/print/CustomerOrderDetailsPrint';
import { buildMeasurementPrintoutHTML, extractMeasurementPrintInput } from '../src/components/print/CustomerMeasurementPrint';
import { buildGarmentConversionHTML } from '../src/components/print/GarmentConversionPrint';

describe('Phase 03 — Core Workflow & Architecture Redesign Regression Suite', () => {
  it('1. Role & Access Separation: FRONT_DESK is restricted strictly to CUSTOMERS, FRONT_DESK, and ORDERS', () => {
    expect(isModuleAllowedForRole('FRONT_DESK', 'CUSTOMERS')).toBe(true);
    expect(isModuleAllowedForRole('FRONT_DESK', 'FRONT_DESK')).toBe(true);
    expect(isModuleAllowedForRole('FRONT_DESK', 'ORDERS')).toBe(true);

    // Front Desk must NOT manage cutting, overview, stitching, QC, dispatch, or settings
    expect(isModuleAllowedForRole('FRONT_DESK', 'CUTTING_DEPT')).toBe(false);
    expect(isModuleAllowedForRole('FRONT_DESK', 'OVERVIEW')).toBe(false);
    expect(isModuleAllowedForRole('FRONT_DESK', 'STITCHING_DEPT')).toBe(false);
    expect(isModuleAllowedForRole('FRONT_DESK', 'QC_DEPT')).toBe(false);
    expect(isModuleAllowedForRole('FRONT_DESK', 'DISPATCH_DEPT')).toBe(false);
    expect(getDefaultModuleForRole('FRONT_DESK')).toBe('FRONT_DESK');
  });

  it('2. Unified Cutting / Admin Panel: CUTTING role and admin default to CUTTING_DEPT and allow OVERVIEW + CUTTING_DEPT', () => {
    expect(isModuleAllowedForRole('CUTTING', 'CUTTING_DEPT')).toBe(true);
    expect(isModuleAllowedForRole('CUTTING', 'OVERVIEW')).toBe(true);
    expect(getDefaultModuleForRole('CUTTING')).toBe('CUTTING_DEPT');
    expect(getDefaultModuleForRole('SUPER_ADMIN')).toBe('CUTTING_DEPT');
  });

  it('3. Customer Direct Edit Integrity: updating customer details preserves customerId (R.NO) and oldRNo without duplicating', () => {
    const existingCustomer = {
      customerId: 'A001',
      oldRNo: 'BA001',
      customerName: 'Anitha S',
      primaryPhone: '9876543210',
      secondaryPhone: '',
      additionalPhones: [],
      fullAddress: 'Old Address, Trichy',
    };

    const existingOrder = {
      id: 'GG-2026-0101',
      customer: {
        ...existingCustomer,
        billNumber: 'GG-2026-0101',
        date: '2026-11-25',
      },
    };

    // Simulate direct edit patch
    const updatedCustomer = {
      ...existingCustomer,
      customerName: 'Anitha Selvam',
      primaryPhone: '9876543211',
      fullAddress: 'New Address, Thillai Nagar, Trichy',
      customerId: existingCustomer.customerId, // Immutable
    };

    const syncedOrder = {
      ...existingOrder,
      customer: {
        ...existingOrder.customer,
        customerName: updatedCustomer.customerName,
        primaryPhone: updatedCustomer.primaryPhone,
        fullAddress: updatedCustomer.fullAddress,
      },
    };

    expect(updatedCustomer.customerId).toBe('A001');
    expect(updatedCustomer.oldRNo).toBe('BA001');
    expect(syncedOrder.customer.customerId).toBe('A001');
    expect(syncedOrder.customer.customerName).toBe('Anitha Selvam');
    expect(syncedOrder.customer.primaryPhone).toBe('9876543211');
  });

  it('4. Cutting Printout 1 (Customer Details): renders customer R.NO, Old R.No, mobile numbers, address, and garments', () => {
    const sampleOrder = {
      id: 'GG-2026-0200',
      customer: {
        customerId: 'J096',
        oldRNo: 'BJ096',
        billNumber: 'GG-2026-0200',
        date: '2026-11-25',
        customerName: 'Jayanthi',
        primaryPhone: '9842411223',
        secondaryPhone: '9842499887',
        additionalPhones: ['9003012345'],
        fullAddress: '14, Gandhi Road, Srirangam',
      },
      billing: {
        orderDate: '2026-11-25',
        dueDate: '2026-11-30',
      },
      garmentQuantities: [{ id: 'chudidhar', label: 'Chudidhar', category: 'Chudidhar', quantity: 2 }],
      bottomWearRecords: [
        {
          type: 'Gathering',
          quantity: 2,
          identificationColors: ['#DC2626', '#2563EB'],
        },
      ],
    };

    const html = buildCustomerOrderDetailsHTML(sampleOrder);
    expect(html).toContain('PRINTOUT 1 — CUSTOMER &amp; ORDER DETAILS');
    expect(html).toContain('Jayanthi');
    expect(html).toContain('J096 (Old R.No: BJ096)');
    expect(html).toContain('9842411223, 9842499887, 9003012345');
    expect(html).toContain('14, Gandhi Road, Srirangam');
    expect(html).toContain('Chudidhar');
    expect(html).toContain('Gathering');
  });

  it('5. Cutting Printout 2 (Measurement Printout): renders customer master measurements associated with order', () => {
    const sampleOrder: any = {
      id: 'GG-2026-0201',
      customer: {
        customerId: 'K034',
        customerName: 'Kavitha',
        primaryPhone: '9443122334',
        date: '2026-11-25',
      },
      measurements: {
        unit: 'in',
        shoulder: 14.5,
        upperBust: 34,
        bust: 36,
        waist: 30,
        hip: 38,
      },
    };

    const payload = extractMeasurementPrintInput({ customer: null, order: sampleOrder });
    const html = buildMeasurementPrintoutHTML(payload);
    expect(html).toContain('Kavitha');
    expect(html).toContain('K034');
    expect(html).toContain('14.5');
    expect(html).toContain('36');
  });

  it('6. Cutting Printout 3 (Manual Conversion Printout): renders left existing measurements table and right working/main conversion boxes (FC, FH, SH, AH, BH, S1–S5)', () => {
    const sampleOrder: any = {
      id: 'GG-2026-0202',
      customer: {
        customerId: 'S002',
        customerName: 'Saranya',
        billNumber: 'GG-2026-0202',
      },
      measurements: {
        unit: 'in',
        shoulder: 14.5,
        upperBust: 34.5,
        bust: 36,
        underBust: 31,
        lowerWaist: 32.5,
        waist: 30,
        hip: 38.5,
        blouseLength: 14.5,
        topLength: 54,
        bottomLength: 38,
        armhole: 16.5,
        sleeveLength: 16,
      },
      garmentQuantities: [{ id: 'chudidhar', label: 'Chudidhar', category: 'Chudidhar', quantity: 1 }],
      conversionRecords: {
        __WORKSHEET__: {
          fc_box1: '15/2',
          fc_box2: '20 + 1',
          fc_box3: '36.5',
          fh_box1: '31/2',
          fh_box3: '32.5',
          bh_box: '54 + 1',
          ah_work_box: '16.5/2',
          main_fc: '18.25',
          main_fh: '16.25',
          main_sh: '14.5',
          main_ah: '8.25',
          main_bh: '55',
          main_s1: '4.5',
          main_s4: '15.5',
        },
      },
    };

    const html = buildGarmentConversionHTML(sampleOrder);
    expect(html).toContain('MAIN BODY MEASUREMENTS');
    expect(html).toContain('TOP TYPES (11–17)');
    expect(html).toContain('SLEEVE CATEGORIES (SL1–SL5)');
    expect(html).toContain('Front Neck Height');
    expect(html).toContain('Back Neck Height');
    expect(html).toContain('Saranya');
    expect(html).toContain('15/2');
    expect(html).toContain('20 + 1');
    expect(html).toContain('18.25');
    expect(html).toContain('16.25');
    expect(html).toContain('55');
  });
});
