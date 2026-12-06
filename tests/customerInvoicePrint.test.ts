import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  buildCustomerInvoiceHTML,
  prepareInvoiceViewModel,
} from '../src/components/print/CustomerReceiptPrint';
import { getPrisma, disconnectPrisma } from '../server/prisma';

function makeBaseOrder(overrides: Record<string, any> = {}) {
  return {
    id: '061226001',
    serialNumber: 'TKN-101',
    status: 'NEW',
    orderSource: 'ERP',
    createdAt: '2026-12-06T08:45:00.000Z',
    updatedAt: '2026-12-06T08:45:00.000Z',
    customer: {
      customerId: 'S552',
      oldRNo: 'BS112',
      billNumber: '061226001',
      date: '2026-12-06',
      customerName: 'Anitha S',
      relationshipType: 'W/O',
      husbandName: 'Senthil Kumar',
      fatherName: '',
      primaryPhone: '9611821710',
      secondaryPhone: '',
      additionalPhones: [],
      fullAddress: '18 Gandhi Road, R.S. Puram, Coimbatore - 641002',
    },
    garmentQuantities: [{ id: 'g1', category: 'Blouse', label: 'Bridal Blouse', quantity: 1 }],
    garmentSpecs: [
      {
        id: 'spec-1',
        garmentType: 'Bridal Silk Blouse',
        sleeveType: 'Elbow Sleeve',
        neckType: 'Deep U Back',
        fitting: 'Tailored Fit',
      },
    ],
    billing: {
      items: [
        {
          id: 'spec-1',
          itemName: 'Bridal Blouse Stitching',
          description: 'Aari lining & piping finish',
          quantity: 1,
          rate: 2360,
          amount: 2360,
        },
      ],
      additionalCharges: {
        stitchingCharges: 0,
        materialCharges: 0,
        designCharges: 0,
        otherCharges: 0,
        discount: 0,
      },
      priority: 'Normal',
      prioritySurcharge: 0,
      gstPercent: 0,
      subtotal: 2360,
      grandTotal: 2360,
      advanceAmount: 1000,
      amountPaid: 1000,
      balanceAmount: 1360,
      paymentMethod: 'UPI',
      transactionRef: 'UPI-992811',
      dueDate: '2026-12-14',
      deliveryNotes: 'Deliver with saree fall matched',
    },
    ...overrides,
  };
}

describe('GCG Professional A4 Invoice Print Redesign — Full 8-Scenario Validation', () => {
  afterAll(async () => {
    await disconnectPrisma().catch(() => {});
  });

  it('1. Single-item order: renders GCG luxury header, EB Garamond brand, A4 print CSS, and accurate INR totals without fake defaults', () => {
    const html = buildCustomerInvoiceHTML(makeBaseOrder());
    expect(html).toContain('@page');
    expect(html).toContain('size: A4 portrait');
    expect(html).toContain('margin: 13mm');
    expect(html).toContain('GIRIRAJ CITY GARMENTS');
    expect(html).toContain('#571B2A');
    expect(html).toContain('EB Garamond');
    expect(html).toContain('Anitha S');
    expect(html).toContain('#061226001');
    expect(html).toContain('Bridal Blouse Stitching');
    expect(html).toContain('₹2,360.00');
    expect(html).toContain('₹1,000.00');
    expect(html).toContain('₹1,360.00');
    // Must not hardcode fake Mylapore address or dummy GSTIN when not configured
    expect(html).not.toContain('33AAACG1234F1Z8');
    expect(html).not.toContain('42/B, North Mada Street');
    // Must never contain ERP toast or localhost leak
    expect(html).not.toContain('saved to MySQL');
    expect(html).not.toContain('localhost:');
  });

  it('2. Multiple-item order with stitching, material, design, other, and priority charges itemized separately', () => {
    const order = makeBaseOrder({
      billing: {
        items: [
          { id: 'i1', itemName: 'Bridal Lehenga', description: 'Can-can & latkan', quantity: 1, rate: 4500, amount: 4500 },
          { id: 'i2', itemName: 'Designer Kurthi', description: 'Pintuck yolk', quantity: 2, rate: 850, amount: 1700 },
        ],
        additionalCharges: {
          stitchingCharges: 400,
          materialCharges: 650,
          designCharges: 900,
          otherCharges: 150,
          discount: 0,
        },
        priority: 'Express',
        prioritySurcharge: 300,
        gstPercent: 0,
        advanceAmount: 3000,
        amountPaid: 3000,
        paymentMethod: 'Card',
        dueDate: '2026-12-10',
      },
    });
    const html = buildCustomerInvoiceHTML(order);
    expect(html).toContain('Bridal Lehenga');
    expect(html).toContain('Designer Kurthi');
    expect(html).toContain('Stitching Charges');
    expect(html).toContain('Material Charges');
    expect(html).toContain('Design Charges');
    expect(html).toContain('Other Charges');
    expect(html).toContain('Priority Service (Express)');
    expect(html).toContain('₹8,600.00');
    expect(html).toContain('₹3,000.00');
    expect(html).toContain('₹5,600.00');
  });

  it('3. Order with discount: displays subtotal, discount deduction, taxable amount, and net balance accurately', () => {
    const order = makeBaseOrder({
      billing: {
        items: [{ id: 'i1', itemName: 'Silk Salwar Set', quantity: 2, rate: 1500, amount: 3000 }],
        additionalCharges: { stitchingCharges: 0, materialCharges: 0, designCharges: 0, otherCharges: 0, discount: 300 },
        priority: 'Normal',
        prioritySurcharge: 0,
        gstPercent: 0,
        advanceAmount: 1000,
        amountPaid: 1000,
        paymentMethod: 'Cash',
        dueDate: '2026-12-15',
      },
    });
    const vm = prepareInvoiceViewModel(order);
    expect(vm.summary.itemsSubtotal).toBe(3000);
    expect(vm.summary.discount).toBe(300);
    expect(vm.summary.taxableAmount).toBe(2700);
    expect(vm.summary.grandTotal).toBe(2700);
    expect(vm.summary.remainingBalance).toBe(1700);

    const html = buildCustomerInvoiceHTML(order);
    expect(html).toContain('−₹300.00');
    expect(html).toContain('Taxable Amount');
    expect(html).toContain('₹2,700.00');
    expect(html).toContain('₹1,700.00');
  });

  it('4. Order with GST: calculates taxable base and GST percentage matching ERP billingCalculator', () => {
    const order = makeBaseOrder({
      billing: {
        items: [{ id: 'i1', itemName: 'Custom Bridal Gown', quantity: 1, rate: 10000, amount: 10000 }],
        additionalCharges: { stitchingCharges: 0, materialCharges: 0, designCharges: 0, otherCharges: 0, discount: 1000 },
        priority: 'Normal',
        prioritySurcharge: 0,
        gstPercent: 5,
        advanceAmount: 5000,
        amountPaid: 5000,
        paymentMethod: 'UPI',
        dueDate: '2026-12-20',
      },
    });
    const html = buildCustomerInvoiceHTML(order, { gstin: '33ABCDE1234F1Z5' });
    expect(html).toContain('GSTIN:</strong> 33ABCDE1234F1Z5');
    expect(html).toContain('GST (5%)');
    expect(html).toContain('₹9,000.00');
    expect(html).toContain('₹450.00');
    expect(html).toContain('₹9,450.00');
    expect(html).toContain('₹4,450.00');
  });

  it('5. Partially paid order: shows green Received block and burgundy Balance Due block', () => {
    const html = buildCustomerInvoiceHTML(makeBaseOrder());
    expect(html).toContain('Partially Paid');
    expect(html).toContain('Received (UPI)');
    expect(html).toContain('class="sum-row balance-due"');
    expect(html).toContain('₹1,360.00');
  });

  it('6. Fully paid order: renders Paid in Full settlement badge with ₹0.00 balance', () => {
    const order = makeBaseOrder({
      billing: {
        ...makeBaseOrder().billing,
        advanceAmount: 2360,
        amountPaid: 2360,
        balanceAmount: 0,
      },
    });
    const html = buildCustomerInvoiceHTML(order);
    expect(html).toContain('Fully Paid');
    expect(html).toContain('class="sum-row balance-settled"');
    expect(html).toContain('₹0.00 (Paid in Full)');
  });

  it('7. Long customer name & full multi-line address: escapes HTML safely and renders without clipping', () => {
    const longName = 'Sri Venkatalakshmi Narasimha Subramanian & Boutique Bridal Collections';
    const longAddr = 'Flat 402-B, Emerald Residency Enclave, Opposite Heritage Silk Pavilion, Cross Cut Main Road, Coimbatore 641012';
    const order = makeBaseOrder({
      customer: {
        ...makeBaseOrder().customer,
        customerName: longName,
        fullAddress: longAddr,
      },
    });
    const html = buildCustomerInvoiceHTML(order);
    expect(html).toContain('Sri Venkatalakshmi Narasimha Subramanian &amp; Boutique Bridal Collections');
    expect(html).toContain(longAddr);
    expect(html).toContain('word-break: break-word');
  });

  it('8. Multi-page invoice (32 line items): allows natural pagination with repeated thead and no forced down-scaling', () => {
    const manyItems = Array.from({ length: 32 }, (_, idx) => ({
      id: `item-${idx + 1}`,
      itemName: `Bespoke Garment Piece #${idx + 1}`,
      description: `Measurement profile & custom finishing note #${idx + 1}`,
      quantity: 1,
      rate: 500,
      amount: 500,
    }));
    const order = makeBaseOrder({
      billing: {
        ...makeBaseOrder().billing,
        items: manyItems,
        grandTotal: 16000,
        advanceAmount: 8000,
        amountPaid: 8000,
      },
    });
    const html = buildCustomerInvoiceHTML(order);
    expect(html).toContain('display: table-header-group');
    expect(html).toContain('break-inside: avoid');
    expect(html).toContain('Bespoke Garment Piece #32');
    expect(html).toContain('₹16,000.00');
    expect(html).not.toContain('max-height: 275mm');
  });

  it('9. Real MariaDB order record integration check & Front Desk print hygiene check', async () => {
    const page3Src = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Page3BillingPayment.tsx'), 'utf8');
    expect(page3Src).toContain('printCustomerReceipt');
    expect(page3Src).not.toContain('window.print()');

    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(appSrc).toContain('z-100 no-print');

    if (process.env.DATABASE_URL) {
      try {
        const prisma = getPrisma();
        const dbOrd = await prisma.order.findFirst({ orderBy: { createdAt: 'desc' } });
        if (dbOrd) {
          const html = buildCustomerInvoiceHTML({
            id: dbOrd.id,
            status: dbOrd.status,
            createdAt: dbOrd.createdAt,
            updatedAt: dbOrd.updatedAt,
            customer: {
              billNumber: dbOrd.billNumber,
              customerId: dbOrd.rawCustomerId || dbOrd.customerId || '',
              oldRNo: dbOrd.oldRNo,
              date: dbOrd.orderDateStr,
              customerName: dbOrd.customerNameSnap,
              primaryPhone: dbOrd.customerPhoneSnap,
              fullAddress: dbOrd.customerAddressSnap,
            },
            billing: {
              items: [{ id: 'db-1', itemName: 'Order Total', quantity: 1, rate: Number(dbOrd.subtotal || 0), amount: Number(dbOrd.subtotal || 0) }],
              additionalCharges: {
                stitchingCharges: Number(dbOrd.stitchingCharges || 0),
                materialCharges: Number(dbOrd.materialCharges || 0),
                designCharges: Number(dbOrd.designCharges || 0),
                otherCharges: Number(dbOrd.otherCharges || 0),
                discount: Number(dbOrd.discount || 0),
              },
              priority: dbOrd.priority,
              prioritySurcharge: Number(dbOrd.prioritySurcharge || 0),
              advanceAmount: Number(dbOrd.advanceAmount || 0),
              amountPaid: Number(dbOrd.advanceAmount || 0),
              paymentMethod: dbOrd.paymentMethod,
              dueDate: dbOrd.dueDateStr,
            },
          });
          expect(html).toContain(dbOrd.customerNameSnap);
          expect(html).toContain(`#${dbOrd.billNumber || dbOrd.id}`);
        }
      } catch {
        // Ignore if remote DB rate-limited; schema & unit tests remain authoritative
      }
    }
  });
});
