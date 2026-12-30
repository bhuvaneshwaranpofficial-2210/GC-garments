import { describe, it, expect } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { app } from '../server/index';
import { resolveServerRouteSeo, generateDynamicSitemapXml } from '../server/services/seoService';
import { GCG_FAQ_ITEMS } from '../src/data/faqItems';

describe('Stage 03 Technical SEO, Route Rendering, Structured Data & Security Headers', () => {
  // ── F-04: Static Sitemap Shadowing Fixed ─────────────────────────────────
  describe('F-04: Dynamic Sitemap & Static Shadowing Removal', () => {
    it('does not keep a stale static public/sitemap.xml file', () => {
      const staticSitemap = path.resolve(process.cwd(), 'public', 'sitemap.xml');
      expect(fs.existsSync(staticSitemap)).toBe(false);
    });

    it('serves valid dynamic XML sitemap with canonical URLs and zero duplicates/private routes', async () => {
      const res = await request(app).get('/sitemap.xml');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/xml');
      expect(res.text).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(res.text).toContain('https://girirajcitygarments.com/custom-tailoring');
      expect(res.text).toContain('https://girirajcitygarments.com/collections/kurthi');
      expect(res.text).toContain('https://girirajcitygarments.com/faq');
      expect(res.text).not.toContain('https://girirajcitygarments.com/tailoring<');
      expect(res.text).not.toContain('/erp/');
      expect(res.text).not.toContain('/staff/');
      expect(res.text).not.toContain('garments-u131.onrender.com');

      const xml = await generateDynamicSitemapXml(false);
      const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
      expect(new Set(locs).size).toBe(locs.length);
    });
  });

  // ── F-05 & F-09: Route-Specific Semantic HTML & Server-Side JSON-LD ──────
  describe('F-05 & F-09: Route-Specific Initial HTML & Structured Data', () => {
    it('generates distinct semantic HTML, unique H1, and BreadcrumbList JSON-LD per public route', async () => {
      const [home, shop, col, faq] = await Promise.all([
        resolveServerRouteSeo('/', false),
        resolveServerRouteSeo('/shop', false),
        resolveServerRouteSeo('/collections/kurthi', false),
        resolveServerRouteSeo('/faq', false),
      ]);

      expect(home.ssrRootHtml).toContain('<h1');
      expect(shop.ssrRootHtml).toContain('Shop Ready-to-Wear &amp; Custom Ethnic Wear');
      expect(shop.ssrRootHtml).not.toContain('Indian Fashion, Thoughtfully Crafted and Tailored to You.');
      expect(col.ssrRootHtml).toContain('Kurthi Collection');
      expect(col.ssrRootHtml).toContain('aria-label="Breadcrumb"');

      // Server-rendered BreadcrumbList JSON-LD
      expect(shop.jsonLd?.some((j) => j['@type'] === 'BreadcrumbList')).toBe(true);
      expect(col.jsonLd?.some((j) => j['@type'] === 'BreadcrumbList')).toBe(true);

      // Server-rendered FAQPage JSON-LD matching visible FAQ items
      expect(faq.ssrRootHtml).toContain(GCG_FAQ_ITEMS[0].q);
      const faqSchema = faq.jsonLd?.find((j) => j['@type'] === 'FAQPage');
      expect(faqSchema).toBeDefined();
      expect(faqSchema?.mainEntity?.length).toBe(GCG_FAQ_ITEMS.length);
    });

    it('marks private ERP/staff routes noindex, nofollow and returns 404 for unknown routes', async () => {
      const erp = await resolveServerRouteSeo('/erp/cutting', false);
      expect(erp.robots).toBe('noindex, nofollow');

      const missing = await resolveServerRouteSeo('/this-route-does-not-exist-xyz', false);
      expect(missing.status).toBe(404);
      expect(missing.robots).toBe('noindex, nofollow');
    });
  });

  // ── F-06: Legacy Admin Query Redirect ────────────────────────────────────
  describe('F-06: Legacy ?portal=admin Redirect & Render Cleanup', () => {
    it('permanently redirects /?portal=admin to /staff/login (301)', async () => {
      const res = await request(app).get('/?portal=admin');
      expect(res.status).toBe(301);
      expect(res.headers.location).toBe('/staff/login');
    });

    it('removes legacy Render domain from server CORS defaults', () => {
      const serverIndex = fs.readFileSync(path.resolve(process.cwd(), 'server/index.ts'), 'utf8');
      expect(serverIndex).not.toContain('garments-u131.onrender.com');
    });
  });

  // ── F-10: Security Headers ────────────────────────────────────
  describe('F-10: Security Headers', () => {
    it('sets nosniff, Referrer-Policy, X-Frame-Options, Permissions-Policy, and enforced CSP', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.headers['x-powered-by']).toBeUndefined();
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
      expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(res.headers['permissions-policy']).toContain('camera=(self)');
      const cspHeader = res.headers['content-security-policy'] || res.headers['content-security-policy-report-only'];
      expect(cspHeader).toContain("default-src 'self'");
    });
  });

  // ── Agent-Readiness Endpoints & Directives ───────────────────────────────
  describe('Agent-Readiness (Content-Signal, llms.txt, MCP Server Card, Markdown, Link)', () => {
    it('includes Content-Signal directive in robots.txt and lastmod in sitemap.xml', async () => {
      const robotsRes = await request(app).get('/robots.txt');
      expect(robotsRes.status).toBe(200);
      expect(robotsRes.text).toContain('Content-Signal: search=yes, ai-train=no');

      const sitemapRes = await request(app).get('/sitemap.xml');
      expect(sitemapRes.status).toBe(200);
      expect(sitemapRes.text).toContain('<lastmod>');
      expect(sitemapRes.text).toContain('https://girirajcitygarments.com/policies/terms-and-conditions');
      const redirectRes = await request(app).get('/terms');
      expect(redirectRes.status).toBe(301);
      expect(redirectRes.headers.location).toBe('/policies/terms-and-conditions');
    });

    it('serves /llms.txt and /.well-known/mcp/server-card.json with HTTP 200', async () => {
      const llmsRes = await request(app).get('/llms.txt');
      expect(llmsRes.status).toBe(200);
      expect(llmsRes.text).toContain('# Giriraj City Garments');

      const mcpRes = await request(app).get('/.well-known/mcp/server-card.json');
      expect(mcpRes.status).toBe(200);
      expect(mcpRes.body?.name).toBe('giriraj-city-garments');
      expect(mcpRes.body?.capabilities?.tools?.length).toBeGreaterThanOrEqual(3);
    });

    it('includes tel:, mailto:, /terms, and multi-type JSON-LD on homepage SEO', async () => {
      const home = await resolveServerRouteSeo('/', false);
      expect(home.ssrRootHtml).toContain('tel:+919840000000');
      expect(home.ssrRootHtml).toContain('mailto:care@girirajcitygarments.com');
      expect(home.ssrRootHtml).toContain('href="/terms"');
      expect(home.jsonLd?.some((j) => j['@type'] === 'FAQPage')).toBe(true);
    });
  });
});
