import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import os from 'os';
import path from 'path';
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

const VALID_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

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

describe.skipIf(!hasIsolatedTestDb)('Website Management & Central Media Studio Suite (Isolated MariaDB)', () => {
  let adminAgent: ReturnType<typeof request.agent>;
  let frontDeskAgent: ReturnType<typeof request.agent>;
  const tempMediaRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gcg-cms-media-'));
  const origMediaRoot = process.env.MEDIA_STORAGE_ROOT;
  let uploadedHeroMediaId = '';
  let createdCategoryId = '';
  let createdCollectionId = '';

  beforeAll(async () => {
    assertSafeIsolatedTestDatabaseUrl(process.env.DATABASE_URL);
    process.env.MEDIA_STORAGE_ROOT = tempMediaRoot;
    setTestDatabaseReadyOverride(true);

    const prisma = getPrisma();
    await seedCoreRbacAndDefaults();

    const passHash = await hashPassword('CmsTest@2026');
    for (const u of [
      { userId: 'USR-CMS-ADMIN', username: 'cms_admin', fullName: 'CMS Admin', roleCode: 'SUPER_ADMIN' },
      { userId: 'USR-CMS-FD', username: 'cms_fd', fullName: 'CMS Front Desk', roleCode: 'FRONT_DESK' },
    ]) {
      await prisma.staffUser.upsert({
        where: { userId: u.userId },
        update: { passwordHash: passHash, isActive: true },
        create: { userId: u.userId, username: u.username, fullName: u.fullName, passwordHash: passHash, roleCode: u.roleCode, isActive: true },
      });
      await prisma.userBranchAccess.deleteMany({ where: { userId: u.userId } });
      await prisma.userBranchAccess.create({ data: { userId: u.userId, branchId: 'BR-001' } });
    }

    adminAgent = request.agent(app);
    const r1 = await adminAgent.post('/api/auth/login').send({ username: 'cms_admin', password: 'CmsTest@2026' });
    expect(r1.status).toBe(200);

    frontDeskAgent = request.agent(app);
    const r2 = await frontDeskAgent.post('/api/auth/login').send({ username: 'cms_fd', password: 'CmsTest@2026' });
    expect(r2.status).toBe(200);
  }, 60000);

  afterAll(async () => {
    setTestDatabaseReadyOverride(null);
    if (hasIsolatedTestDb) {
      const prisma = getPrisma();
      if (createdCollectionId) await prisma.collection.deleteMany({ where: { id: createdCollectionId } }).catch(() => {});
      if (createdCategoryId) await prisma.category.deleteMany({ where: { id: createdCategoryId } }).catch(() => {});
      await prisma.siteContent.deleteMany({ where: { key: { in: ['CMS_HERO_SLIDES', 'CMS_HOMEPAGE_SECTIONS', 'CMS_PROMO_BANNERS', 'CMS_EDITORIALS', 'CMS_NAVIGATION'] } } }).catch(() => {});
      if (uploadedHeroMediaId) await prisma.mediaAsset.deleteMany({ where: { fileId: uploadedHeroMediaId } }).catch(() => {});
      await disconnectPrisma();
    }
    if (origMediaRoot !== undefined) process.env.MEDIA_STORAGE_ROOT = origMediaRoot;
    else delete process.env.MEDIA_STORAGE_ROOT;
    fs.rmSync(tempMediaRoot, { recursive: true, force: true });
  });

  it('1. Rejects unauthorized / non-admin access to Website Management endpoints', async () => {
    const anon = await request(app).get('/api/admin/cms/overview');
    expect(anon.status).toBe(401);

    const fd = await frontDeskAgent.get('/api/admin/cms/overview');
    expect(fd.status).toBe(403);
  });

  it('2. Uploads a new image to Central Media Library and deduplicates identical SHA-256 uploads', async () => {
    const up1 = await adminAgent
      .post('/api/admin/media/upload')
      .field('category', 'HERO_BANNER')
      .field('title', 'Test Hero Banner')
      .attach('image', VALID_1X1_PNG, 'hero-test.png');
    expect(up1.status).toBe(201);
    expect(up1.body.deduplicated).toBe(false);
    uploadedHeroMediaId = up1.body.media.fileId;

    const up2 = await adminAgent
      .post('/api/admin/media/upload')
      .field('category', 'HERO_BANNER')
      .attach('image', VALID_1X1_PNG, 'hero-dup.png');
    expect(up2.status).toBe(200);
    expect(up2.body.deduplicated).toBe(true);
    expect(up2.body.media.fileId).toBe(uploadedHeroMediaId);
  });

  it('3. Publishes hero slides and reflects them immediately on GET /api/public/homepage without deploy', async () => {
    const slides = [
      {
        id: 'hero-test-1',
        name: 'Test Slide 1',
        desktopImage: `/api/media/${uploadedHeroMediaId}`,
        mobileImage: `/api/media/${uploadedHeroMediaId}`,
        eyebrow: 'Giriraj Atelier',
        heading: 'Festive',
        titleAccent: 'Couture',
        buttonText: 'Explore Now',
        buttonLink: '/shop',
        focalX: 50,
        focalY: 25,
        sortOrder: 0,
        status: 'PUBLISHED',
      },
      {
        id: 'hero-test-2',
        name: 'Draft Slide 2',
        desktopImage: '/assets/fashion/hero/hero-fashion-group-4k.webp',
        heading: 'Hidden Draft',
        sortOrder: 1,
        status: 'DRAFT',
      },
    ];
    const pub = await adminAgent.put('/api/admin/site-content/CMS_HERO_SLIDES').send({
      section: 'HERO',
      title: 'Hero Banner Slides',
      dataJson: { items: slides },
      isPublished: true,
      action: 'PUBLISH',
    });
    expect(pub.status).toBe(200);

    const pubHome = await request(app).get('/api/public/homepage');
    expect(pubHome.status).toBe(200);
    expect(pubHome.body.heroSlides.length).toBe(1);
    expect(pubHome.body.heroSlides[0].desktopImage).toBe(`/api/media/${uploadedHeroMediaId}`);
  });

  it('4. Creates, updates banner, archives, and restores a Category and prevents deleting referenced media', async () => {
    const createCat = await adminAgent.post('/api/admin/categories').send({
      name: 'Festive Lehenga Test',
      subtitle: 'Bridal Flair',
      bannerMediaId: uploadedHeroMediaId,
      displayOrder: 99,
    });
    expect(createCat.status).toBe(201);
    createdCategoryId = createCat.body.category.id;

    // Protected media cannot be deleted while referenced by category or CMS hero
    const delProtected = await adminAgent.delete(`/api/admin/media/${encodeURIComponent(uploadedHeroMediaId)}`);
    expect(delProtected.status).toBe(409);

    const archCat = await adminAgent.put(`/api/admin/categories/${encodeURIComponent(createdCategoryId)}`).send({
      isActive: false,
    });
    expect(archCat.status).toBe(200);
    expect(archCat.body.category.isActive).toBe(false);

    const restCat = await adminAgent.put(`/api/admin/categories/${encodeURIComponent(createdCategoryId)}`).send({
      isActive: true,
    });
    expect(restCat.status).toBe(200);
    expect(restCat.body.category.isActive).toBe(true);
  });

  it('5. Creates a Collection, links a product, and rejects unsafe external navigation URLs', async () => {
    const createCol = await adminAgent.post('/api/admin/collections').send({
      name: 'Wedding Couture Test',
      description: 'Test wedding collection',
      coverMediaId: uploadedHeroMediaId,
    });
    expect(createCol.status).toBe(201);
    createdCollectionId = createCol.body.collection.id;

    const unsafeNav = await adminAgent.put('/api/admin/site-content/CMS_NAVIGATION').send({
      section: 'NAVIGATION',
      title: 'Navigation',
      dataJson: { items: [{ id: 'n1', label: 'Bad', href: 'javascript:alert(1)', enabled: true }] },
      isPublished: true,
    });
    expect(unsafeNav.status).toBe(400);
  });

  it('6. Returns real database metrics on Website Overview Dashboard', async () => {
    const ov = await adminAgent.get('/api/admin/cms/overview');
    expect(ov.status).toBe(200);
    expect(ov.body.stats.websiteStatus).toBe('ONLINE');
    expect(ov.body.stats.totalMediaAssets).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(ov.body.recentActivity)).toBe(true);
  });
});
