import { describe, it, expect } from 'vitest';
import { SavedDesignModel } from '../server/models/SavedDesign';

describe('Phase 3 — SavedDesignModel Schema & Validation', () => {
  it('validates a complete custom design project without base64 images', () => {
    const doc = new SavedDesignModel({
      designProjectId: 'DSN-TEST-001',
      customerId: 'A001',
      title: 'Festive Silk Blouse',
      garmentId: 'G-BLOUSE',
      garmentName: 'Designer Blouse',
      garmentCategory: 'Blouse',
      silhouette: { view: 'front', style: 'Blouse' },
      fabricId: 'F-SILK',
      fabricName: 'Kanchipuram Silk',
      customerProvidedFabric: false,
      colorName: 'Royal Burgundy',
      colorHex: '#571B2A',
      sleeveLength: 'Elbow',
      borderStyle: 'Gold Zari Border',
      liningOption: 'Cotton Lining',
    });

    const err = doc.validateSync();
    expect(err).toBeUndefined();
    expect(doc.status).toBe('DRAFT');
    expect(doc.version).toBe(1);
  });

  it('requires customerId, garmentId, and designProjectId', () => {
    const doc = new SavedDesignModel({
      title: 'Incomplete',
    });
    const err = doc.validateSync();
    expect(err).toBeDefined();
    expect(err?.errors?.customerId).toBeDefined();
    expect(err?.errors?.garmentId).toBeDefined();
    expect(err?.errors?.designProjectId).toBeDefined();
  });
});
