import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';

const COUPON_CODE = `GCGTEST${Date.now().toString().slice(-5)}`;
const TEST_CUST_ID = `CC-FIN-${Date.now()}`;
const TEST_PHONE = `9876${Date.now().toString().slice(-6)}`;
const TEST_PROD_ID = `PRD-FIN-${Date.now()}`;
const TEST_SKU = `SKU-FIN-${Date.now()}`;

let staffToken = '';
let customerToken = '';

describe('Final Completion Features — Coupons, Wishlist, Cart Sync, PEN-03 Draft Token & Public SEO Routes', () => {
  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    const prisma = getPrisma();
    staffToken = signAuthToken({
      userId: 'USR-TEST-FINAL',
      username: 'final_tester',
      fullName: 'Final Tester',
      role: 'SUPER_ADMIN',
      branchIds: ['BR-001'],
      tokenVersion: 1,
    });
    await prisma.commerceCustomer.create({
      data: {
        customerId: TEST_CUST_ID,
        customerName: 'Final Test Customer',
        primaryPhone: TEST_PHONE,
        email: `final-${Date.now()}@example.com`,
        isActive: true,
        tokenVersion: 1,
      },
    });
    customerToken = signAuthToken({
      userId: TEST_CUST_ID,
      username: TEST_PHONE,
      fullName: 'Final Test Customer',
      role: 'CUSTOMER',
      branchIds: [],
      customerId: TEST_CUST_ID,
      tokenVersion: 1,
    });
    await prisma.catalogProduct.create({
      data: {
        productId: TEST_PROD_ID,
        sku: TEST_SKU,
        name: 'Test Silk Kurthi',
        categoryName: 'Kurthi',
        price: 2000,
        costPrice: 1000,
        publicationStatus: 'PUBLISHED',
        isActive: true,
        availability: 'IN_STOCK',
        mainImage: '/assets/fashion/categories/cat-kurthi.webp',
      },
    });
  }, 25000);

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.commerceCoupon.deleteMany({ where: { code: COUPON_CODE } }).catch(() => {});
    await prisma.commerceWishlist.deleteMany({ where: { customerId: TEST_CUST_ID } }).catch(() => {});
    await prisma.commerceCart.deleteMany({ where: { customerId: TEST_CUST_ID } }).catch(() => {});
    await prisma.commerceCustomer.deleteMany({ where: { customerId: TEST_CUST_ID } }).catch(() => {});
    await prisma.catalogProduct.deleteMany({ where: { productId: TEST_PROD_ID } }).catch(() => {});
  }, 25000);

  it('creates, lists, validates, and deletes a server-side coupon', async () => {
    const createRes = await request(app)
      .post('/api/commerce/admin/coupons')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        code: COUPON_CODE,
        discountType: 'PERCENT',
        discountValue: 15,
        minOrderValue: 1000,
        maxDiscount: 400,
        description: 'Automated 15% test offer',
        showOnOffers: true,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.ok).toBe(true);

    const pubList = await request(app).get('/api/public/coupons');
    expect(pubList.status).toBe(200);
    expect(pubList.body.coupons.some((c: any) => c.code === COUPON_CODE)).toBe(true);

    const lowSub = await request(app)
      .post('/api/public/coupons/validate')
      .send({ code: COUPON_CODE, subtotal: 500 });
    expect(lowSub.status).toBe(400);
    expect(lowSub.body.valid).toBe(false);

    const okVal = await request(app)
      .post('/api/public/coupons/validate')
      .send({ code: COUPON_CODE, subtotal: 2000, primaryPhone: TEST_PHONE });
    expect(okVal.status).toBe(200);
    expect(okVal.body.valid).toBe(true);
    expect(okVal.body.discountAmount).toBe(300);
    expect(okVal.body.finalAmount).toBe(1700);

    const delRes = await request(app)
      .delete(`/api/commerce/admin/coupons/${COUPON_CODE}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(delRes.status).toBe(200);
  }, 25000);

  it('persists authenticated customer wishlist and cart sync in MariaDB', async () => {
    const addW = await request(app)
      .post('/api/customer/wishlist')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: TEST_PROD_ID });
    expect(addW.status).toBe(201);
    expect(addW.body.productIds).toContain(TEST_PROD_ID);

    const getW = await request(app)
      .get('/api/customer/wishlist')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(getW.status).toBe(200);
    expect(getW.body.productIds).toContain(TEST_PROD_ID);

    const delW = await request(app)
      .delete(`/api/customer/wishlist/${TEST_PROD_ID}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(delW.status).toBe(200);
    expect(delW.body.productIds).not.toContain(TEST_PROD_ID);

    const syncCart = await request(app)
      .put('/api/cart/sync')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ items: [{ productId: TEST_PROD_ID, quantity: 2, size: 'M', color: 'Gold' }] });
    expect(syncCart.status).toBe(200);
    expect(syncCart.body.items.length).toBe(1);
    expect(syncCart.body.items[0].quantity).toBe(2);
  }, 25000);

  it('enforces PEN-03 signed draftToken on checkout draft retrieval', async () => {
    const prep = await request(app)
      .post('/api/public/checkout/prepare')
      .send({
        customerName: 'Draft Security Tester',
        primaryPhone: TEST_PHONE,
        deliveryAddress: '12 RS Puram, Coimbatore 641002',
        items: [{ productId: TEST_PROD_ID, quantity: 1 }],
      });
    expect(prep.status).toBe(200);
    expect(prep.body.draftId).toMatch(/^CHK-DRAFT-/);
    expect(prep.body.draftToken).toBeTruthy();

    // Without token -> 403
    const unauth = await request(app).get(`/api/public/checkout/draft/${prep.body.draftId}`);
    expect(unauth.status).toBe(403);

    // With signed token -> 200
    const auth = await request(app)
      .get(`/api/public/checkout/draft/${prep.body.draftId}`)
      .set('x-draft-token', prep.body.draftToken);
    expect(auth.status).toBe(200);
    expect(auth.body.draftId).toBe(prep.body.draftId);
  }, 25000);

  it('serves SSR metadata for /collections/blouse, /fabrics, and /offers', async () => {
    for (const p of ['/collections/blouse', '/fabrics', '/offers']) {
      const res = await request(app).get(p);
      expect(res.status).toBe(200);
      expect(res.text).toContain('Giriraj City Garments');
    }
  }, 25000);
});
