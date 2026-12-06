import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';
import { deleteMediaFromStorage } from '../server/services/mediaStorageService';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments'),
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

describe('Global Asset Management & Design Consistency Suite', () => {
  describe('Single Authoritative Typography, Theme & Component Geometry', () => {
    it('defines single authoritative tokens.css with Modern Luxury, ERP Slate, and EB Garamond', () => {
      const tokensCss = readRepoFile('src/styles/tokens.css');
      const indexCss = readRepoFile('src/styles/index.css');
      const luxuryCss = readRepoFile('src/public-site/luxuryTheme.css');

      expect(tokensCss).toContain('--gcg-black: #171717;');
      expect(tokensCss).toContain('--gcg-ivory: #F7F5EF;');
      expect(tokensCss).toContain('--gcg-champagne: #C8B88A;');
      expect(tokensCss).toContain('--erp-sidebar: #0F172A;');
      expect(tokensCss).toContain('--erp-brand: #1E293B;');
      expect(tokensCss).toContain("EB Garamond");
      expect(tokensCss).toContain('--button-radius: 6px;');

      expect(indexCss).toContain("@import './tokens.css';");
      expect(indexCss).not.toContain('DM Sans');
      expect(luxuryCss).not.toContain('--gcg-black: #171717;');
      expect(luxuryCss).toMatch(/\.font-luxury-serif\s*\{\s*font-family:\s*var\(--gcg-font-serif\);\s*letter-spacing:\s*-0\.015em;\s*\}/);

      expect(fs.existsSync(path.resolve(process.cwd(), 'src/styles/design-system.css'))).toBe(false);
      expect(fs.existsSync(path.resolve(process.cwd(), 'src/styles/erpTheme.ts'))).toBe(false);
    });

    it('removes obsolete DM Sans/Roboto fonts and Burgundy defaults from SEO, CMS, and print templates', () => {
      const seoSvc = readRepoFile('server/services/seoService.ts');
      const cmsRoutes = readRepoFile('server/routes/cmsRoutes.ts');
      const print1 = readRepoFile('src/components/print/DedicatedDressPrint.ts');
      const print2 = readRepoFile('src/components/print/GarmentWorksheets.tsx');
      const print3 = readRepoFile('src/components/print/PrintAllThree.ts');
      const print4 = readRepoFile('src/components/print/StitchingJobCardPrint.tsx');

      for (const content of [seoSvc, cmsRoutes, print1, print2, print3, print4]) {
        expect(content).not.toContain('DM Sans');
        expect(content).not.toContain('DM Serif Display');
        expect(content).not.toContain('Roboto');
      }
      expect(seoSvc).not.toContain('#571B2A');
      expect(seoSvc).not.toContain('#3E111E');
      expect(seoSvc).toContain('EB Garamond');
      expect(cmsRoutes).not.toContain("bgStyle: 'burgundy'");
      expect(cmsRoutes).toContain("bgStyle: 'black'");
    });

    it('uses contained editorial hero and removes unused static hero/category duplicates', () => {
      const homeTsx = readRepoFile('src/public-site/HomePage.tsx');
      expect(homeTsx).toContain('CONTAINED MODERN LUXURY EDITORIAL HERO BANNER');
      expect(homeTsx).toContain('rounded-[8px] bg-[#0D0D0D]');

      const unusedStatic = [
        'public/assets/fashion/hero/hero-fashion-group-desktop.webp',
        'public/assets/fashion/hero/hero-fashion-group-raw.jpg',
        'public/assets/fashion/hero/hero-fashion-group.jpg',
        'public/assets/fashion/categories/category-indo-western.webp',
        'public/assets/fashion/categories/category-western-wear.webp',
      ];
      for (const rel of unusedStatic) {
        expect(fs.existsSync(path.resolve(process.cwd(), rel))).toBe(false);
      }
    });
  });

  describe.skipIf(!hasIsolatedTestDb)('Media Replacement, Reference Audit & ETag Cache Invalidation (Isolated Test DB)', () => {
    const adminToken = signAuthToken({
      userId: 'USR-ADMIN-ASSET',
      username: 'asset_admin',
      fullName: 'Asset Admin',
      role: 'SUPER_ADMIN',
      branchIds: ['BR-001'],
      tokenVersion: 1,
    });

    const createdFileIds: string[] = [];

    beforeAll(async () => {
      await disconnectPrisma();
      setTestDatabaseReadyOverride(true);
    }, 60000);

    afterAll(async () => {
      for (const id of createdFileIds) {
        await deleteMediaFromStorage(id).catch(() => {});
      }
      setTestDatabaseReadyOverride(null);
    }, 30000);

    it('uploads media, replaces binary in-place (?v=2), invalidates ETag, returns 304 on match, and audits cleanly', async () => {
      const pngV1 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x01]);
      const pngV2 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x02]);

      const upRes = await request(app)
        .post('/api/media/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('category', 'HERO_BANNER')
        .field('title', 'Test Replaceable Hero')
        .attach('image', pngV1, { filename: 'hero-v1.png', contentType: 'image/png' });

      expect(upRes.status).toBe(201);
      const fileId = upRes.body?.media?.fileId;
      expect(fileId).toBeTruthy();
      createdFileIds.push(fileId);
      expect(upRes.body.media.version).toBe(1);
      expect(upRes.body.media.url).toBe(`/api/media/${fileId}`);

      const getV1 = await request(app).get(`/api/media/${fileId}`);
      expect(getV1.status).toBe(200);
      expect(getV1.headers['cache-control']).toBe('public, max-age=300, must-revalidate');
      const etagV1 = getV1.headers.etag;
      expect(etagV1).toBeTruthy();

      const getV1Cached = await request(app)
        .get(`/api/media/${fileId}`)
        .set('If-None-Match', etagV1);
      expect(getV1Cached.status).toBe(304);

      const repRes = await request(app)
        .post(`/api/media/admin/${fileId}/replace`)
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', pngV2, { filename: 'hero-v2.png', contentType: 'image/png' });

      expect(repRes.status).toBe(200);
      expect(repRes.body.ok).toBe(true);
      expect(repRes.body.media.version).toBe(2);
      expect(repRes.body.media.url).toBe(`/api/media/${fileId}?v=2`);

      const getV2 = await request(app).get(`/api/media/${fileId}?v=2`);
      expect(getV2.status).toBe(200);
      expect(getV2.headers.etag).toBeTruthy();
      expect(getV2.headers.etag).not.toBe(etagV1);

      const staleCacheCheck = await request(app)
        .get(`/api/media/${fileId}`)
        .set('If-None-Match', etagV1);
      expect(staleCacheCheck.status).toBe(200);

      const historyRow = await prisma.siteContent.findUnique({ where: { key: 'MEDIA_REPLACEMENT_HISTORY' } });
      const entries = (historyRow?.dataJson as any)?.entries || [];
      expect(entries.some((e: any) => e.fileId === fileId && e.newVersion === 2)).toBe(true);

      const auditRes = await request(app)
        .get('/api/media/admin/audit')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(auditRes.status).toBe(200);
      expect(auditRes.body.ok).toBe(true);
      expect(typeof auditRes.body.audit.totalAssets).toBe('number');
    });
  });
});
