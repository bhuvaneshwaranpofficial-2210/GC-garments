import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';
import { GCG_FAQ_ITEMS } from '../src/data/faqItems';

const TEST_PREFIX = 'SEOTEST-';

describe('SEO + AEO + GEO Growth Engine', () => {
  let adminToken = '';

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    const prisma = getPrisma();
    adminToken = signAuthToken({
      staffId: 'SEOTEST-STAFF-1',
      name: 'SEO Test Admin',
      role: 'COMMERCE_SUPER_ADMIN',
      workspace: 'COMMERCE',
    });

    // Seed one PUBLISHED Kurthi, one PUBLISHED Gagra Top, and one DRAFT product
    await prisma.category.upsert({
      where: { name: 'Kurthi' },
      update: { isActive: true },
      create: { id: 'cat-kurthi', name: 'Kurthi', subtitle: 'Everyday Elegance', isActive: true, displayOrder: 1 },
    });

    await prisma.catalogProduct.upsert({
      where: { productId: `${TEST_PREFIX}KURTHI-1` },
      update: {
        name: 'Crimson Handloom Kurthi',
        categoryName: 'Kurthi',
        price: 1850,
        publicationStatus: 'PUBLISHED',
        isActive: true,
        mainImage: '/assets/fashion/categories/cat-kurthi.webp',
      },
      create: {
        productId: `${TEST_PREFIX}KURTHI-1`,
        sku: `${TEST_PREFIX}KRT-01`,
        name: 'Crimson Handloom Kurthi',
        categoryName: 'Kurthi',
        description: 'Pure cotton handloom straight kurthi with contrast piping.',
        price: 1850,
        mrp: 2200,
        availability: 'IN_STOCK',
        publicationStatus: 'PUBLISHED',
        isActive: true,
        customizable: true,
        mainImage: '/assets/fashion/categories/cat-kurthi.webp',
      },
    });

    await prisma.catalogProduct.upsert({
      where: { productId: `${TEST_PREFIX}GAGRA-1` },
      update: {
        name: 'Festive Mirrorwork Gagra Set',
        categoryName: 'Gagra Top',
        price: 4950,
        publicationStatus: 'PUBLISHED',
        isActive: true,
        mainImage: '/assets/fashion/categories/cat-gagra-top.webp',
      },
      create: {
        productId: `${TEST_PREFIX}GAGRA-1`,
        sku: `${TEST_PREFIX}GAG-01`,
        name: 'Festive Mirrorwork Gagra Set',
        categoryName: 'Gagra Top',
        description: 'Hand-finished festive gagra top and flared skirt ensemble.',
        price: 4950,
        availability: 'MADE_TO_ORDER',
        publicationStatus: 'PUBLISHED',
        isActive: true,
        customizable: true,
        mainImage: '/assets/fashion/categories/cat-gagra-top.webp',
      },
    });

    await prisma.catalogProduct.upsert({
      where: { productId: `${TEST_PREFIX}DRAFT-1` },
      update: { publicationStatus: 'DRAFT', isActive: true },
      create: {
        productId: `${TEST_PREFIX}DRAFT-1`,
        sku: `${TEST_PREFIX}DRF-01`,
        name: 'Unpublished Draft Kurthi',
        categoryName: 'Kurthi',
        description: 'Should never appear in public search or Merchant feed.',
        price: 1500,
        availability: 'IN_STOCK',
        publicationStatus: 'DRAFT',
        isActive: true,
        customizable: false,
        mainImage: '/assets/fashion/categories/cat-kurthi.webp',
      },
    });
  });

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.catalogProduct.deleteMany({
      where: {
        productId: {
          in: [`${TEST_PREFIX}KURTHI-1`, `${TEST_PREFIX}GAGRA-1`, `${TEST_PREFIX}DRAFT-1`],
        },
      },
    });
    setTestDatabaseReadyOverride(null);
  });

  it('has 1,000 non-fabricated keyword entries across 14 clusters on disk', () => {
    const jsonPath = path.resolve(process.cwd(), 'scripts/seo/reports/keyword_research_1000.json');
    expect(fs.existsSync(jsonPath)).toBe(true);
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBe(1000);
    const clusters = new Set(data.map((k: any) => k.cluster));
    expect(clusters.size).toBe(14);
    expect(data[0].searchVolume).toBeNull();
    expect(data[0].keywordDifficulty).toBeNull();
  });

  it('includes Content-Signal and /commerce/ disallow in public/robots.txt', () => {
    const robots = fs.readFileSync(path.resolve(process.cwd(), 'public/robots.txt'), 'utf8');
    expect(robots).toContain('Content-Signal: search=yes, ai-train=no');
    expect(robots).toContain('Disallow: /commerce/');
  });

  it('has expanded AEO FAQ items for sarees, tailoring, sizing, and care', () => {
    expect(GCG_FAQ_ITEMS.length).toBeGreaterThanOrEqual(12);
  });

  it('supports synonym-aware public garment search and excludes DRAFT products', async () => {
    const resKurti = await request(app).get('/api/public/search?q=kurti');
    expect(resKurti.status).toBe(200);
    const ids = (resKurti.body.products || []).map((p: any) => p.productId);
    expect(ids).toContain(`${TEST_PREFIX}KURTHI-1`);
    expect(ids).not.toContain(`${TEST_PREFIX}DRAFT-1`);

    const resGhagra = await request(app).get('/api/public/search?q=ghagra');
    expect(resGhagra.status).toBe(200);
    const gagraIds = (resGhagra.body.products || []).map((p: any) => p.productId);
    expect(gagraIds).toContain(`${TEST_PREFIX}GAGRA-1`);
  });

  it('returns structured autocomplete suggestions from /api/public/search/suggest', async () => {
    const res = await request(app).get('/api/public/search/suggest?q=kurti');
    expect(res.status).toBe(200);
    expect(res.body.suggestions).toBeDefined();
    expect(Array.isArray(res.body.suggestions.products)).toBe(true);
    expect(Array.isArray(res.body.suggestions.categories)).toBe(true);
  });

  it('serves Google Merchant Center XML and JSON feeds excluding DRAFT products', async () => {
    const [xmlRes, jsonRes] = await Promise.all([
      request(app).get('/api/public/merchant-feed.xml'),
      request(app).get('/api/public/merchant-feed.json'),
    ]);
    expect(xmlRes.status).toBe(200);
    expect(xmlRes.headers['content-type']).toContain('application/xml');
    expect(xmlRes.text).toContain(`${TEST_PREFIX}KURTHI-1`);
    expect(xmlRes.text).not.toContain(`${TEST_PREFIX}DRAFT-1`);

    expect(jsonRes.status).toBe(200);
    const jsonIds = (jsonRes.body.items || []).map((i: any) => i.id);
    expect(jsonIds).toContain(`${TEST_PREFIX}KURTHI-1`);
    expect(jsonIds).not.toContain(`${TEST_PREFIX}DRAFT-1`);
  });

  it('protects Admin SEO endpoints and returns overview + 1000 keywords when authenticated', async () => {
    const unauth = await request(app).get('/api/admin/seo/overview');
    expect(unauth.status).toBe(401);

    const ovRes = await request(app)
      .get('/api/admin/seo/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ovRes.status).toBe(200);
    expect(ovRes.body.health.technicalCompleteness).toBe(100);

    const kwRes = await request(app)
      .get('/api/admin/seo/keywords?q=kurthi')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(kwRes.status).toBe(200);
    expect(kwRes.body.totalAll).toBe(1000);
    expect(kwRes.body.clusters.length).toBe(14);
    expect(kwRes.body.keywords.length).toBeGreaterThan(0);
  });
});
