import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma } from '../server/prisma';
import { parsePublicRoute } from '../src/utils/seoConfig';

const PREFIX = 'PH2TEST-';

describe('Phase 2 — Ready-to-Wear Cart Validation & Checkout Preparation (Payment On Hold)', () => {
  let createdDraftKey = '';

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    const prisma = getPrisma();

    await prisma.catalogProduct.upsert({
      where: { productId: `${PREFIX}IN-STOCK` },
      update: {
        price: 2400,
        availability: 'IN_STOCK',
        publicationStatus: 'PUBLISHED',
        isActive: true,
      },
      create: {
        productId: `${PREFIX}IN-STOCK`,
        sku: `${PREFIX}SKU-1`,
        name: 'Phase 2 Silk Kurthi',
        categoryName: 'Kurthi',
        description: 'Published in-stock kurthi for Phase 2 validation tests.',
        price: 2400,
        availability: 'IN_STOCK',
        publicationStatus: 'PUBLISHED',
        isActive: true,
        customizable: true,
        mainImage: '/assets/fashion/categories/cat-kurthi.webp',
        variants: {
          create: [
            {
              sku: `${PREFIX}SKU-1-M-RED`,
              size: 'M',
              color: 'Crimson',
              stock: 3,
              availability: 'IN_STOCK',
              priceAdjustment: 100,
            },
          ],
        },
      },
    });

    await prisma.catalogProduct.upsert({
      where: { productId: `${PREFIX}OOS` },
      update: {
        price: 1900,
        availability: 'OUT_OF_STOCK',
        publicationStatus: 'PUBLISHED',
        isActive: true,
      },
      create: {
        productId: `${PREFIX}OOS`,
        sku: `${PREFIX}SKU-OOS`,
        name: 'Out of Stock Saree',
        categoryName: 'Saree',
        description: 'Out of stock product.',
        price: 1900,
        availability: 'OUT_OF_STOCK',
        publicationStatus: 'PUBLISHED',
        isActive: true,
        customizable: false,
        mainImage: '/assets/fashion/categories/cat-saree.webp',
      },
    });
  });

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.catalogProduct.deleteMany({
      where: { productId: { in: [`${PREFIX}IN-STOCK`, `${PREFIX}OOS`] } },
    });
    if (createdDraftKey) {
      await prisma.siteContent.deleteMany({ where: { key: createdDraftKey } });
    }
    setTestDatabaseReadyOverride(null);
  });

  it('parses /checkout/review and /checkout/confirmation routes', () => {
    expect(parsePublicRoute('/checkout')).toEqual({ page: 'CHECKOUT', checkoutStep: 'details' });
    expect(parsePublicRoute('/checkout/review')).toEqual({ page: 'CHECKOUT', checkoutStep: 'review' });
    expect(parsePublicRoute('/checkout/confirmation')).toEqual({ page: 'CHECKOUT', checkoutStep: 'confirmation' });
  });

  it('validates cart items and calculates authoritative server prices + variant stock', async () => {
    const res = await request(app)
      .post('/api/public/cart/validate')
      .send({
        items: [{ productId: `${PREFIX}IN-STOCK`, size: 'M', color: 'Crimson', quantity: 2 }],
      });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.items[0].unitPrice).toBe(2500); // 2400 + 100 variant adjustment
    expect(res.body.subtotal).toBe(5000);
  });

  it('flags out-of-stock or excessive variant quantities during validation', async () => {
    const resOos = await request(app)
      .post('/api/public/cart/validate')
      .send({
        items: [{ productId: `${PREFIX}OOS`, quantity: 1 }],
      });
    expect(resOos.status).toBe(200);
    expect(resOos.body.ok).toBe(false);
    expect(resOos.body.warnings.length).toBeGreaterThan(0);

    const resExceed = await request(app)
      .post('/api/public/cart/validate')
      .send({
        items: [{ productId: `${PREFIX}IN-STOCK`, size: 'M', color: 'Crimson', quantity: 10 }],
      });
    expect(resExceed.status).toBe(200);
    expect(resExceed.body.ok).toBe(false);
  });

  it('saves checkout preparation draft with PAYMENT_ON_HOLD without creating any paid order', async () => {
    const prisma = getPrisma();
    const beforeOrders = await prisma.commerceOrder.count();

    const prepRes = await request(app)
      .post('/api/public/checkout/prepare')
      .send({
        customerName: 'Ananya Rao',
        primaryPhone: '9876543210',
        deliveryAddress: '12 MG Road, Bengaluru, Karnataka - 560001',
        items: [{ productId: `${PREFIX}IN-STOCK`, size: 'M', color: 'Crimson', quantity: 1 }],
      });

    expect(prepRes.status).toBe(200);
    expect(prepRes.body.ok).toBe(true);
    expect(prepRes.body.paymentStatus).toBe('PAYMENT_ON_HOLD');
    expect(prepRes.body.orderStatus).toBe('CHECKOUT_PREPARATION_ONLY');
    expect(prepRes.body.draftId).toMatch(/^CHK-DRAFT-/);
    expect(prepRes.body.totalPayable).toBe(2500);
    createdDraftKey = `CHECKOUT_DRAFT_${prepRes.body.draftId}`;

    const afterOrders = await prisma.commerceOrder.count();
    expect(afterOrders).toBe(beforeOrders);

    const resumeRes = await request(app).get(`/api/public/checkout/draft/${prepRes.body.draftId}`);
    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.customerName).toBe('Ananya Rao');
    expect(resumeRes.body.paymentStatus).toBe('PAYMENT_ON_HOLD');
  });
});
