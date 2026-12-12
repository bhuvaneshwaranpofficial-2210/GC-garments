import { describe, it, expect } from 'vitest';
import { buildCustomerOrderIntakeA4HTML } from '../src/components/print/CustomerOrderIntakePrint';
import { buildBookingFormHTML } from '../src/components/CustomerBookingFormPrint';
import type { Order } from '../src/types/order';

function makeBaseOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: '091226009',
    createdAt: '2026-12-09T10:30:00.000Z',
    updatedAt: '2026-12-09T10:35:00.000Z',
    status: 'NEW',
    cuttingOrderType: 'KURTHI',
    customer: {
      customerId: 'S798',
      oldRNo: 'CS242',
      billNumber: '091226009',
      date: '2026-12-09',
      customerName: 'Saraswathi',
      relationshipType: 'None',
      fatherName: '',
      husbandName: '',
      primaryPhone: '9626244751',
      secondaryPhone: '9489933756',
      additionalPhones: ['2226182'],
      doorNo: '14',
      street: 'Gandhi Road',
      areaLocation: 'RS Puram',
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      pinCode: '641002',
      fullAddress: 'No. 14, Gandhi Road, RS Puram, Coimbatore, Tamil Nadu, PIN: 641002',
    },
    garmentQuantities: [
      { id: 'top_anarkali', category: 'Anarkali', label: 'Anarkali', quantity: 2, section: 'TOP_WEAR' },
      { id: 'top_nighty', category: 'Nighty', label: 'Nighty', quantity: 1, section: 'TOP_WEAR', requiresFullHeight: true },
      { id: 'bottom_mini_skirt', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 2, section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
      { id: 'custom_cape', category: 'Cape Top', label: 'Cape Top', quantity: 1, section: 'TOP_WEAR', isCustom: true },
    ],
    garmentSpecs: [
      {
        id: 'spec-1',
        title: 'Anarkali',
        category: 'Anarkali',
        customerInstructions: 'Keep flare light and breathable for summer wear',
        tailorInstructions: 'Use 1.5 inch seam allowance at side seam',
      } as any,
    ],
    measurements: {
      unit: 'in',
      shoulder: 14.5,
      bust: 36,
      waist: 30,
      hip: 38.5,
      armhole: 16.5,
      frontNeckDepth: 6.5,
      backNeckDepth: 8.5,
      notes: 'SECRET_MEASUREMENT_NOTE_MUST_NOT_APPEAR',
      customFields: [],
    },
    billing: {
      dueDate: '2026-12-19',
      priority: 'Express',
      baseAmount: 2250,
      addOnsAmount: 300,
      discountAmount: 100,
      taxAmount: 120,
      grandTotal: 2570,
      advancePaid: 1000,
      balanceDue: 1570,
      paymentStatus: 'PARTIAL',
      paymentMethod: 'UPI',
    } as any,
    referenceImages: [
      { id: 'ref-1', url: '/api/media/ref-1', title: 'Neck Reference' } as any,
    ],
    ...overrides,
  } as Order;
}

describe('Page 1 — Redesigned Customer Order Intake A4 Printout & Blank Form Preservation', () => {
  it('1. Renders Kurthi & Others order with all mandatory intake details and strictly excludes measurements, billing, and production stages', () => {
    const order = makeBaseOrder();
    const html = buildCustomerOrderIntakeA4HTML(order);

    // Branding, A4 layout & order identification
    expect(html).toContain('GIRIRAJ CITY GARMENTS');
    expect(html).toContain('size: A4 portrait');
    expect(html).toContain('#091226009');
    expect(html).toContain('09-12-2026');
    expect(html).toContain('19-12-2026');
    expect(html).toContain('KURTHI &amp; OTHERS');
    expect(html).toContain('Priority: Express');

    // Customer details & contacts
    expect(html).toContain('Saraswathi');
    expect(html).toContain('S798');
    expect(html).toContain('Old R.No: CS242');
    expect(html).toContain('9626244751');
    expect(html).toContain('9489933756');
    expect(html).toContain('2226182');
    expect(html).toContain('RS Puram, Coimbatore');

    // Garment selections, groups, custom tag & totals
    expect(html).toContain('TOP WEAR');
    expect(html).toContain('BOTTOM WEAR');
    expect(html).toContain('Anarkali');
    expect(html).toContain('Nighty');
    expect(html).toContain('Mini Skirt');
    expect(html).toContain('Cape Top');
    expect(html).toContain('Custom');
    expect(html).toContain('Top Wear Qty</span><strong>4</strong>');
    expect(html).toContain('Bottom Wear Qty</span><strong>2</strong>');
    expect(html).toContain('Total Garments</span><strong>6</strong>');

    // Intake notes & reference count
    expect(html).toContain('Keep flare light and breathable for summer wear');
    expect(html).toContain('1 Design Reference Photo Attached');

    // STRICT EXCLUSIONS: no measurements, no billing/prices/taxes/payments, no cutting/stitching/QC/dispatch
    expect(html).not.toContain('SECRET_MEASUREMENT_NOTE_MUST_NOT_APPEAR');
    expect(html).not.toContain('measurement-reference-diagram');
    expect(html).not.toContain('neck-height-guide');
    expect(html).not.toContain('Armhole');
    expect(html).not.toContain('Shoulder');
    expect(html).not.toContain('₹');
    expect(html).not.toContain('2570');
    expect(html).not.toContain('1570');
    expect(html).not.toContain('Provisional');
    expect(html).not.toContain('Final Invoice');
    expect(html).not.toContain('GST');
    expect(html).not.toContain('Payment');
    expect(html).not.toContain('1.5 inch seam allowance');
    expect(html).not.toContain('Cutting');
    expect(html).not.toContain('Stitching');
    expect(html).not.toContain('Dispatch');
  });

  it('2. Renders Blouse order cleanly and omits empty optional fields without misleading placeholders', () => {
    const blouseOrder = makeBaseOrder({
      id: '091226012',
      cuttingOrderType: 'BLOUSE',
      customer: {
        customerId: 'S801',
        billNumber: '091226012',
        date: '2026-12-09',
        customerName: 'Kavitha Devi',
        relationshipType: 'None',
        fatherName: '',
        husbandName: '',
        primaryPhone: '9876543210',
        secondaryPhone: '',
        additionalPhones: [],
        doorNo: '',
        street: '',
        areaLocation: '',
        city: '',
        state: '',
        pinCode: '',
        fullAddress: '',
      },
      garmentQuantities: [
        { id: 'blouse_normal_4dart', category: 'Normal / 4-Dart Blouse', label: 'Normal / 4-Dart Blouse', quantity: 2, section: 'BLOUSE' },
        { id: 'blouse_princess_cut', category: 'Princess Cut Blouse', label: 'Princess Cut Blouse', quantity: 1, section: 'BLOUSE' },
      ],
      garmentSpecs: [],
      referenceImages: [],
      billing: {
        dueDate: '2026-12-15',
        priority: 'Normal',
      } as any,
    });

    const html = buildCustomerOrderIntakeA4HTML(blouseOrder);
    expect(html).toContain('BLOUSE');
    expect(html).toContain('Kavitha Devi');
    expect(html).toContain('#091226012');
    expect(html).toContain('15-12-2026');
    expect(html).toContain('Normal / 4-Dart Blouse');
    expect(html).toContain('Princess Cut Blouse');
    expect(html).toContain('Blouse Qty</span><strong>3</strong>');
    expect(html).toContain('Total Garments</span><strong>3</strong>');

    // Optional fields cleanly omitted when empty
    expect(html).not.toContain('Additional Contact');
    expect(html).not.toContain('Family Reference');
    expect(html).not.toContain('Old R.No:');
    expect(html).not.toContain('Priority: Normal');
  });

  it('3. Original Blank A4 Customer Booking Form remains completely intact and independent', () => {
    const blankHtml = buildBookingFormHTML(null);
    expect(blankHtml).toContain('GIRIRAJ CITY GARMENTS');
    expect(blankHtml).toContain('FORM 1 (THREE-FOLD WORKSHEET)');
    expect(blankHtml).toContain('OTHER INSTRUCTIONS :');
    expect(blankHtml).toContain('TAILORING SPECIFICATIONS &amp; CUTTING INSTRUCTIONS');
    expect(blankHtml).not.toContain('Page 1 — Customer Order Intake Summary');
  });

  it('4. Populated Form 1 Fold 1 removes S.NO, uses single D/O or W/O, single-line PHONE NO, side-by-side ADDRESS + auto-filled ITEMS with total, and removes NO. OF grid', () => {
    const order = makeBaseOrder({
      customer: {
        ...makeBaseOrder().customer,
        relationshipType: 'W/O',
        husbandName: 'Ramesh',
      },
    });
    const html = buildBookingFormHTML(order, {}, { mode: 'KURTHI' });
    expect(html).not.toContain('S.NO&nbsp;:');
    expect(html).toContain('R.NO&nbsp;:');
    expect(html).toContain('W/O&nbsp;:');
    expect(html).toContain('Ramesh');
    expect(html).not.toContain('FATHER NAME&nbsp;:');
    expect(html).not.toContain('HUSBAND NAME&nbsp;:');
    expect(html).toContain('PHONE NO&nbsp;:');
    expect(html).toContain('9626244751, 9489933756, 2226182');
    expect(html).toContain('ADDRESS&nbsp;:');
    expect(html).toContain('DRESS TYPE');
    expect(html).toContain('QTY');
    expect(html).toContain('TOTAL QUANTITY');
    expect(html).toContain('6 Pieces Ordered');
    expect(html).toContain('Anarkali');
    expect(html).toContain('Nighty');
    expect(html).toContain('Mini Skirt');
    expect(html).toContain('Cape Top');
    expect(html).toContain('data-dynamic-cols="4"');
    expect(html).not.toContain('NO. OF&nbsp;:');
    expect(html).not.toContain('DHUPATTA');

    // 1–2 garments -> 2 columns (1 Dress Type + 1 Qty)
    const twoItemHtml = buildBookingFormHTML(
      makeBaseOrder({
        garmentQuantities: [
          { id: 'b1', category: 'Normal Blouse', label: 'Normal Blouse', quantity: 2, section: 'BLOUSE' },
        ],
      }),
      {},
      { mode: 'BLOUSE' }
    );
    expect(twoItemHtml).toContain('data-dynamic-cols="2"');

    // 7+ garments -> 6 columns (3 Dress Type + 3 Qty pairs)
    const sevenItemHtml = buildBookingFormHTML(
      makeBaseOrder({
        garmentQuantities: [
          { id: '1', category: 'Gagra Top', label: 'Gagra Top', quantity: 1 },
          { id: '2', category: 'Skirt Top', label: 'Skirt Top', quantity: 1 },
          { id: '3', category: 'Jean Top', label: 'Jean Top', quantity: 1 },
          { id: '4', category: 'Kurti', label: 'Kurti', quantity: 1 },
          { id: '5', category: 'Anarkali', label: 'Anarkali', quantity: 1 },
          { id: '6', category: 'Nighty', label: 'Nighty', quantity: 1 },
          { id: '7', category: 'Palazzo', label: 'Palazzo', quantity: 2 },
        ],
      }),
      {},
      { mode: 'KURTHI' }
    );
    expect(sevenItemHtml).toContain('data-dynamic-cols="6"');
    expect(sevenItemHtml).toContain('8 Pieces Ordered');
  });

  it('5. Fold 2 renders piece-wise V2 Blouse/Top specs and Fold 3 renders Half Saree Skirt, Saree Falls/Zigzag & Bottom Wear', () => {
    // Blouse + Half Saree + Saree with V2 specs
    const blouseHalfSareeHtml = buildBookingFormHTML(
      makeBaseOrder({
        cuttingOrderType: 'BLOUSE',
        garmentQuantities: [
          { id: 'blouse_standard', category: 'Blouse', label: 'Blouse', quantity: 2, section: 'BLOUSE' },
          { id: 'saree_half_saree', category: 'Half Saree', label: 'Half Saree', quantity: 1, section: 'BLOUSE' },
          { id: 'saree_standard', category: 'Saree', label: 'Saree', quantity: 1, section: 'BLOUSE' },
        ],
        garmentSpecs: [
          {
            id: 'sp-b1',
            title: 'Blouse 01',
            category: 'Blouse',
            neckDepthNotes:
              'GCG_SPEC_V2:{"specVersion":2,"family":"BLOUSE","sourceGarmentId":"blouse_standard","pieceIndex":1,"lining":"Lining","liningMaterial":"Synthetic","blouseType":"Princess Seam","sleeveType":"3×4 Sleeves","blouseDesign":"Grand Work"}',
          } as any,
          {
            id: 'sp-hs1',
            title: 'Half Saree 01',
            category: 'Half Saree',
            neckDepthNotes:
              'GCG_SPEC_V2:{"specVersion":2,"family":"OFF_SAREE","sourceGarmentId":"saree_half_saree","pieceIndex":1,"offSareeEnabled":true,"offSareeComponents":["Half Saree Blouse","Skirt"],"lining":"Lining","liningMaterial":"Cotton","blouseType":"Princess Cut","sleeveType":"1×2 Sleeves","blouseDesign":"Embroidery","offSareeSkirtModel":"Gathering"}',
          } as any,
          {
            id: 'sp-s1',
            title: 'Saree 01',
            category: 'Saree',
            neckDepthNotes:
              'GCG_SPEC_V2:{"specVersion":2,"family":"SAREE","sourceGarmentId":"saree_standard","pieceIndex":1,"sareeFinishing":["Falls","Zigzag"]}',
          } as any,
        ],
        measurements: {
          unit: 'in',
          waist: 30,
          bottomLength: 39,
          customFields: [],
        },
      }),
      {},
      { mode: 'BLOUSE' }
    );

    // Fold 2 shows individual Blouse & Half Saree Blouse pieces
    expect(blouseHalfSareeHtml).toContain('data-fold2-spec-table="true"');
    expect(blouseHalfSareeHtml).toContain('>PIECE<');
    expect(blouseHalfSareeHtml).toContain('>LINING<');
    expect(blouseHalfSareeHtml).toContain('>TYPE<');
    expect(blouseHalfSareeHtml).toContain('>SLEEVE<');
    expect(blouseHalfSareeHtml).toContain('>DESIGN / NECK<');
    expect(blouseHalfSareeHtml).toContain('Blouse 01');
    expect(blouseHalfSareeHtml).toContain('Princess Seam');
    expect(blouseHalfSareeHtml).toContain('Half Saree 01 (Blouse)');
    expect(blouseHalfSareeHtml).toContain('Embroidery');

    // Fold 3 shows Half Saree Skirt (with Gathering, Waist, Height) & Saree 01 (Falls + Zigzag) in left table + single notes block on right
    expect(blouseHalfSareeHtml).toContain('data-fold3-bottom-table="true"');
    expect(blouseHalfSareeHtml).not.toContain('data-fold3-measurements="true"');
    expect(blouseHalfSareeHtml).toContain('HALF SAREE SKIRT &amp; SAREE FINISHING');
    expect(blouseHalfSareeHtml).toContain('Half Saree 01 (Skirt)');
    expect(blouseHalfSareeHtml).toContain('Gathering');
    expect(blouseHalfSareeHtml).toContain('Saree 01');
    expect(blouseHalfSareeHtml).toContain('Falls + Zigzag');
    expect(blouseHalfSareeHtml).toContain('>WAIST (06)<');
    expect(blouseHalfSareeHtml).toContain('>HEIGHT (19)<');
    expect(blouseHalfSareeHtml).toContain('>30<');
    expect(blouseHalfSareeHtml).toContain('>39<');

    // Kurthi Top + Bottom (Fold 2 uses exact V2 top specs without fake Lining; Fold 3 uses clean text summary + Instructions block)
    const kurthiHtml = buildBookingFormHTML(
      makeBaseOrder({
        cuttingOrderType: 'KURTHI',
        garmentQuantities: [
          { id: 'top_long_top', category: 'Long Top', label: 'Long Top', quantity: 1, section: 'TOP_WEAR' },
          { id: 'bottom_3_4_skirt', category: '3/4 Length Skirt', label: '3/4 Length Skirt', quantity: 1, section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
          { id: 'bottom_punjabi', category: 'Punjabi', label: 'Punjabi', quantity: 1, section: 'BOTTOM_WEAR', subGroup: 'OTHER_BOTTOM' },
        ],
        garmentSpecs: [
          {
            id: 'sp-lt1',
            title: 'Long Top 01',
            category: 'Long Top',
            neckDepthNotes:
              'GCG_SPEC_V2:{"specVersion":2,"family":"LONG_TOP","sourceGarmentId":"top_long_top","pieceIndex":1,"longTopSlit":"Slit","longTopFlare":"Full Umbrella"}',
          } as any,
        ],
        measurements: {
          unit: 'in',
          waist: 28,
          hip: 32,
          bottomLength: 37,
          customFields: [
            { id: 'garment_height:top_long_top', code: 'garment_height:top_long_top', label: 'Long Top Height', value: 44, note: '44' },
            { id: 'skirt_length:bottom_3_4_skirt', code: 'skirt_length:bottom_3_4_skirt', label: '3/4 Length Skirt', value: 30, note: '30' },
          ],
        },
      }),
      {},
      { mode: 'KURTHI' }
    );
    expect(kurthiHtml).toContain('>PIECE<');
    expect(kurthiHtml).toContain('SPECIFICATIONS &amp; INSTRUCTIONS');
    expect(kurthiHtml).toContain('Long Top 01');
    expect(kurthiHtml).toContain('Slit: Slit');
    expect(kurthiHtml).toContain('Flare / Model: Full Umbrella');
    expect(kurthiHtml).toContain('Height: 44 in');
    expect(kurthiHtml).not.toContain('>LINING<');
    expect(kurthiHtml).toContain('data-fold3-kurthi-summary="true"');
    expect(kurthiHtml).not.toContain('data-fold3-bottom-table="true"');
    expect(kurthiHtml).toContain('ORDER NO :');
    expect(kurthiHtml).toContain('MOBILE :');
    expect(kurthiHtml).toContain('INSTRUCTIONS :');
    expect(kurthiHtml).toContain('Waist :');
    expect(kurthiHtml).toContain('28 in');
    expect(kurthiHtml).toContain('Seating :');
    expect(kurthiHtml).toContain('32 in');
    expect(kurthiHtml).toContain('3/4 Length Skirt :');
    expect(kurthiHtml).toContain('30 in');
    expect(kurthiHtml).toContain('Punjabi :');
    expect(kurthiHtml).toContain('37 in');
    expect(kurthiHtml).not.toContain('(bottom height)');
  });

  it('6. Everything adapts dynamically: omits empty optional rows, preserves 2:2:1.3 fold ratio, and auto-fills Kurthi Fold 3 summary', () => {
    const bottomOnlyHtml = buildBookingFormHTML(
      makeBaseOrder({
        cuttingOrderType: 'KURTHI',
        customer: {
          ...makeBaseOrder().customer,
          fatherName: '',
          husbandName: '',
          fullAddress: '',
          doorNo: '',
          street: '',
          areaLocation: '',
          city: '',
          state: '',
          pinCode: '',
        },
        garmentQuantities: [
          { id: 'bottom_mini_skirt', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 2, section: 'BOTTOM_WEAR', subGroup: 'SKIRT' },
        ],
        garmentSpecs: [],
        measurements: {
          unit: 'in',
          waist: 29,
          hip: 36,
          customFields: [
            { id: 'skirt_length:bottom_mini_skirt', code: 'skirt_length:bottom_mini_skirt', label: 'Mini Skirt Length', value: 18, note: '18' },
          ],
        },
      }),
      {},
      { mode: 'KURTHI' }
    );

    // Empty optional customer rows omitted dynamically
    expect(bottomOnlyHtml).not.toContain('D/O / W/O&nbsp;:');
    expect(bottomOnlyHtml).not.toContain('ADDRESS&nbsp;:');
    // Physical 3-fold dimensions preserved at exact 2:2:1.3 ratio
    expect(bottomOnlyHtml).toContain('<div class="fold-section fold-1">');
    expect(bottomOnlyHtml).toContain('<div class="fold-section fold-2">');
    expect(bottomOnlyHtml).toContain('flex: 2 0 0;');
    expect(bottomOnlyHtml).toContain('flex: 1.3 0 0;');
    // Fold 3 Kurthi summary renders with auto-filled Waist, Seating & skirt height (no table)
    expect(bottomOnlyHtml).toContain('data-fold3-kurthi-summary="true"');
    expect(bottomOnlyHtml).not.toContain('data-fold3-bottom-table="true"');
    expect(bottomOnlyHtml).toContain('29 in');
    expect(bottomOnlyHtml).toContain('36 in');
    expect(bottomOnlyHtml).toContain('18 in');
  });
});
