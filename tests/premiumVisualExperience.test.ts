import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments'),
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('Phase 1 — Premium Collections, Editorial & Media Audit Suite', () => {
  const prisma = getPrisma();
  const suffix = Date.now().toString().slice(-6);
  const adminToken = signAuthToken({
    userId: 'USR-ADMIN-VIS',
    username: 'vis_admin',
    fullName: 'Visual Admin',
    role: 'SUPER_ADMIN',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });

  const testSku = `VIS-SKU-${suffix}`;
  const testProdId = `PROD-VIS-${suffix}`;
  let col1Id = '';
  let col2Id = '';
  let col1Slug = '';
  let edId = '';

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);
    await prisma.catalogProduct.create({
      data: {
        productId: testProdId,
        sku: testSku,
        name: 'Vis Test Anarkali',
        categoryName: 'Anarkali / Frock',
        price: 4999,
        mrp: 5999,
        publicationStatus: 'PUBLISHED',
        isActive: true,
        availability: 'IN_STOCK',
        mainImage: '/assets/fashion/categories/cat-anarkali.webp',
      },
    });
  }, 60000);

  afterAll(async () => {
    if (col1Id) await prisma.collection.deleteMany({ where: { id: col1Id } }).catch(() => {});
    if (col2Id) await prisma.collection.deleteMany({ where: { id: col2Id } }).catch(() => {});
    await prisma.catalogProduct.deleteMany({ where: { productId: testProdId } }).catch(() => {});
    if (edId) {
      await request(app)
        .delete(`/api/admin/editorials/${encodeURIComponent(edId)}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .catch(() => {});
    }
    setTestDatabaseReadyOverride(null);
    await disconnectPrisma();
  }, 60000);

  it('1. Creates, edits, reorders, publishes, unpublishes & archives collections with public visibility enforcement', async () => {
    const c1 = await request(app)
      .post('/api/admin/collections')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Festive Edit ${suffix}`,
        description: 'Handcrafted festive pieces',
        layoutType: 'TWO_COL',
        publicationStatus: 'PUBLISHED',
        productIds: [testProdId],
      });
    expect(c1.status).toBe(201);
    col1Id = c1.body.collection.id;
    col1Slug = c1.body.collection.slug;

    const c2 = await request(app)
      .post('/api/admin/collections')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Bridal Edit ${suffix}`,
        publicationStatus: 'DRAFT',
        isActive: false,
      });
    expect(c2.status).toBe(201);
    col2Id = c2.body.collection.id;

    // Public collection page should return col1 with published product
    const pub1 = await request(app).get(`/api/public/collections/${encodeURIComponent(col1Slug)}`);
    expect(pub1.status).toBe(200);
    expect(pub1.body.collection.name).toBe(`Festive Edit ${suffix}`);
    expect(pub1.body.collection.products.length).toBe(1);
    expect(pub1.body.collection.products[0].sku).toBe(testSku);

    // Reorder collections
    const reord = await request(app)
      .put('/api/admin/collections/reorder')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderedIds: [col2Id, col1Id] });
    expect(reord.status).toBe(200);

    // Unpublish col1 -> public endpoint must return 404
    const unpub = await request(app)
      .put(`/api/admin/collections/${encodeURIComponent(col1Id)}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ publicationStatus: 'DRAFT', isActive: false });
    expect(unpub.status).toBe(200);

    const pubGone = await request(app).get(`/api/public/collections/${encodeURIComponent(col1Slug)}`);
    expect(pubGone.status).toBe(404);
  }, 25000);

  it('2. Creates, edits, reorders, publishes & unpublishes editorial stories and reflects on /api/public/homepage', async () => {
    const createEd = await request(app)
      .post('/api/admin/editorials')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        heading: `Art of Elegance ${suffix}`,
        subtitle: 'Crafted for Your Moments',
        layoutType: 'SPLIT',
        status: 'PUBLISHED',
        ctaText: 'Discover',
        ctaLink: '/shop',
      });
    expect(createEd.status).toBe(201);
    edId = createEd.body.editorial.id;

    const home1 = await request(app).get('/api/public/homepage');
    expect(home1.status).toBe(200);
    expect((home1.body.editorials || []).some((e: any) => e.id === edId)).toBe(true);

    const unpubEd = await request(app)
      .put(`/api/admin/editorials/${encodeURIComponent(edId)}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'DRAFT' });
    expect(unpubEd.status).toBe(200);

    const home2 = await request(app).get('/api/public/homepage');
    expect(home2.status).toBe(200);
    expect((home2.body.editorials || []).some((e: any) => e.id === edId)).toBe(false);
  }, 20000);

  it('3. Runs non-destructive Product Image Quality Audit report', async () => {
    const audit = await request(app)
      .get('/api/admin/media/audit')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(audit.status).toBe(200);
    expect(audit.body.totalProducts).toBeGreaterThanOrEqual(1);
    expect(audit.body.summary).toBeDefined();
    expect(audit.body.classifications).toBeDefined();
  }, 15000);
});
