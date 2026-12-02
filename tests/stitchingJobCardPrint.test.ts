import { describe, it, expect } from 'vitest';
import {
  buildStitchingJobCardDocumentHTML,
  extractStitchingJobCardItems,
  getSixRelevantMeasurements,
  formatJobStatusLabel,
} from '../src/components/print/StitchingJobCardPrint';

const SAMPLE_ORDER: any = {
  id: 'ORD-2026-0912',
  serialNumber: '0912',
  status: 'IN_STITCHING',
  customer: {
    customerId: 'A032',
    billNumber: 'B-912',
    date: '2026-11-30',
    customerName: 'Ashwini K',
    relationshipType: 'D/O',
    fatherName: '',
    husbandName: '',
    primaryPhone: '9486660633',
    secondaryPhone: '',
    fullAddress: 'Erode',
    areaLocation: 'Erode',
  },
  garmentQuantities: [
    { id: 'cat-blouses', category: 'Blouses', label: 'Designer Blouse', quantity: 2 },
  ],
  measurements: {
    id: 'm1',
    name: 'Master',
    unit: 'in',
    date: '2026-11-30',
    shoulder: 14.5,
    upperBust: 36,
    waist: 30,
    blouseLength: 14,
    armhole: 16,
    frontNeckDepth: '',
    customFields: [],
    notes: '',
  },
  garmentSpecs: [
    {
      id: 'gs-1',
      garmentNumber: 1,
      category: 'Blouses',
      title: 'Designer Blouse',
      tailorInstructions: 'Gold piping on front & back neck',
      stitchingStatus: 'STITCHING_IN_PROGRESS',
    },
  ],
  billing: {
    dueDate: '2026-12-05',
    orderDate: '2026-11-30',
  },
  stitchingDetails: {
    status: 'STITCHING_IN_PROGRESS',
  },
};

describe('Stitching Job Card (4 × 6 inch) Print Implementation', () => {
  it('uses exact 4in x 6in portrait @page CSS and pure white background', () => {
    const html = buildStitchingJobCardDocumentHTML(SAMPLE_ORDER);
    expect(html).toContain('size: 4in 6in portrait;');
    expect(html).toContain('width: 4in;');
    expect(html).toContain('height: 6in;');
    expect(html).toContain('background: #FFFFFF;');
    expect(html).toContain('GIRIRAJ CITY GARMENTS');
    expect(html).toContain('STITCHING JOB CARD');
  });

  it('places R.NO directly above DUE DATE and formats due date as dd-mm-yyyy', () => {
    const html = buildStitchingJobCardDocumentHTML(SAMPLE_ORDER);
    const rnoIdx = html.indexOf('R.NO:');
    const dueIdx = html.indexOf('DUE DATE:');
    expect(rnoIdx).toBeGreaterThan(-1);
    expect(dueIdx).toBeGreaterThan(rnoIdx);
    expect(html).toContain('A032');
    expect(html).toContain('05-12-2026');
    expect(html).toContain('ORD-2026-0912');
    expect(html).toContain('Ashwini K');
  });

  it('extracts 6 relevant measurements preserving units and using dash for missing values', () => {
    const rows = getSixRelevantMeasurements(SAMPLE_ORDER, 'Designer Blouse');
    expect(rows).toHaveLength(6);
    expect(rows[0]).toEqual({ label: '01 · Shoulder', value: '14.5 in' });
    expect(rows[5]).toEqual({ label: '22 · Front Neck', value: '—' });
  });

  it('extracts garment quantity, instructions, and live status', () => {
    const items = extractStitchingJobCardItems(SAMPLE_ORDER);
    expect(items).toHaveLength(1);
    expect(items[0].dressType).toBe('Designer Blouse');
    expect(items[0].quantity).toBe(2);
    expect(formatJobStatusLabel(items[0].statusLabel)).toBe('In Progress');

    const html = buildStitchingJobCardDocumentHTML(SAMPLE_ORDER);
    expect(html).toContain('Gold piping on front &amp; back neck');
    expect(html).toContain('In Progress');
  });
});
