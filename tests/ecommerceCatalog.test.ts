import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { hashPassword } from '../server/middleware/auth';
import { seedCoreRbacAndDefaults } from '../prisma/seed';

function assertSafeIsolatedTestDatabaseUrl(rawUrl: string | undefined, nodeEnv = process.env.NODE_ENV): string {
  if (nodeEnv === 'production' || !rawUrl || rawUrl.includes('u728224207_City_garments?')) {
    throw new Error('Unsafe database configuration for integration tests');
  }
  const parsed = new URL(rawUrl);
  const dbName = parsed.pathname.replace(/^\//, '');
  if (!dbName || dbName.toLowerCase() === 'u728224207_city_garments') {
    throw new Error(`Unsafe database name "${dbName}" for integration tests: production database is forbidden.`);
  }
  return rawUrl;
}

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
let hasIsolatedTestDb = false;
try {
  if (rawTestDbUrl) {
    assertSafeIsolatedTestDatabaseUrl(rawTestDbUrl);
    process.env.DATABASE_URL = rawTestDbUrl;
    hasIsolatedTestDb = true;
  }
} catch {
  hasIsolatedTestDb = false;
}

describe.skipIf(!hasIsolatedTestDb)('E-Commerce Catalogue & Publication Workflow API (MySQL)', () => {
  let staffCookie: string[] = [];

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    await seedCoreRbacAndDefaults();
    const prisma = getPrisma();

    await prisma.catalogProduct.deleteMany({
      where: { sku: { in: ['TEST-SKU-001', 'TEST-SKU-UNAUTH', 'TEST-SKU-B64'] } },
    });

    const passwordHash = await hashPassword('TestPass123!');
    await prisma.staffUser.upsert({
      where: { username: 'test_ecom_admin' },
      update: { passwordHash, roleCode: 'SUPER_ADMIN', isActive: true },
      create: {
        userId: 'USR-ECOM-TEST',
        username: 'test_ecom_admin',
        fullName: 'Ecom Test Admin',
        passwordHash,
        roleCode: 'SUPER_ADMIN',
        isActive: true,
        branchAccess: { create: [{ branchId: 'BR-001' }] },
      },
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'test_ecom_admin', password: 'TestPass123!' });
    staffCookie = res.headers['set-cookie'] || [];
  }, 20000);

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.catalogProduct.deleteMany({
      where: { sku: { in: ['TEST-SKU-001', 'TEST-SKU-UNAUTH', 'TEST-SKU-B64'] } },
    }).catch(() => {});
    await prisma.staffUser.deleteMany({ where: { username: 'test_ecom_admin' } }).catch(() => {});
    setTestDatabaseReadyOverride(null);
    await disconnectPrisma();
  });

  it('blocks unauthorized ERP product creation', async () => {
    const res = await request(app)
      .post('/api/catalog')
      .send({ name: 'Unauthorized Saree', sku: 'TEST-SKU-UNAUTH', price: 1000 });
    expect(res.status).toBe(401);
  });

  it('rejects base64 product images', async () => {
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
  }, 15000);
});
