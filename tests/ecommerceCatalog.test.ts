import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../server/index';
import { CatalogProductModel } from '../server/models/CatalogProduct';
import { UserModel } from '../server/models/User';
import { hashPassword } from '../server/middleware/auth';

describe('E-Commerce Catalogue & Publication Workflow API', () => {
  let staffCookie: string[] = [];

  beforeAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await UserModel.findOneAndUpdate(
        { username: 'test_ecom_admin' },
        {
          id: 'USR-ECOM-TEST',
          username: 'test_ecom_admin',
          name: 'Ecom Test Admin',
          passwordHash: hashPassword('TestPass123!'),
          role: 'ADMIN',
          isActive: true,
        },
        { upsert: true, new: true }
      );
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'test_ecom_admin', password: 'TestPass123!' });
      staffCookie = res.headers['set-cookie'] || [];
    }
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await CatalogProductModel.deleteMany({ sku: { $regex: /^TEST-SKU-/ } });
    }
  });

  it('blocks unauthorized ERP product creation', async () => {
    const res = await request(app)
      .post('/api/catalog')
      .send({ name: 'Unauthorized Saree', sku: 'TEST-SKU-UNAUTH', price: 1000 });
    expect(res.status).toBe(401);
  });

  it('rejects base64 product images', async () => {
    if (mongoose.connection.readyState !== 1) return;
    const res = await request(app)
      .post('/api/catalog')
      .set('Cookie', staffCookie)
      .send({
        name: 'Base64 Test',
        sku: 'TEST-SKU-B64',
        price: 1500,
        mainImage: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB',
      });
    expect(res.status).toBe(400);
  });

  it('enforces publication workflow, duplicate SKU, and strips costPrice publicly', async () => {
    if (mongoose.connection.readyState !== 1) return;

    // Create as DRAFT
    const createRes = await request(app)
      .post('/api/catalog')
      .set('Cookie', staffCookie)
      .send({
        productId: 'EC-TEST-001',
        name: 'Kanjeevaram Test Saree',
        sku: 'TEST-SKU-001',
        category: 'Saree',
        price: 4500,
        costPrice: 2200,
        publicationStatus: 'DRAFT',
        mainImage: '/images/storefront/cat-blouse.jpg',
        variants: [
          { sku: 'TEST-SKU-001-V1', size: 'Custom Fit', color: 'Burgundy', stock: 4, availability: 'IN_STOCK', priceAdjustment: 0 },
        ],
      });
    expect(createRes.status).toBe(201);

    // Duplicate SKU must return 409
    const dupRes = await request(app)
      .post('/api/catalog')
      .set('Cookie', staffCookie)
      .send({
        productId: 'EC-TEST-002',
        name: 'Duplicate SKU Item',
        sku: 'TEST-SKU-001',
        price: 3000,
      });
    expect(dupRes.status).toBe(409);

    // Public catalog must NOT include DRAFT
    const pubBefore = await request(app).get('/api/catalog');
    expect(pubBefore.status).toBe(200);
    expect(pubBefore.body.some((p: any) => p.productId === 'EC-TEST-001')).toBe(false);

    // Publish product
    const pubPatch = await request(app)
      .patch('/api/catalog/EC-TEST-001')
      .set('Cookie', staffCookie)
      .send({ publicationStatus: 'PUBLISHED', isActive: true });
    expect(pubPatch.status).toBe(200);

    // Public catalog MUST include PUBLISHED and MUST NOT expose costPrice
    const pubAfter = await request(app).get('/api/catalog');
    const found = pubAfter.body.find((p: any) => p.productId === 'EC-TEST-001');
    expect(found).toBeTruthy();
    expect(found.costPrice).toBeUndefined();
  });
});
