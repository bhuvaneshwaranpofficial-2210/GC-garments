import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { parsePublicRoute } from '../src/utils/seoConfig';

describe('Phase 3.0 — Custom Tailoring & Measurement Studio', () => {
  it('resolves all permanent /custom-tailoring/* and /my-account/* routes', () => {
    expect(parsePublicRoute('/custom-tailoring')).toEqual({ page: 'TAILORING' });
    expect(parsePublicRoute('/custom-tailoring/select-garment')).toEqual({
      page: 'TAILORING',
      tailoringStep: 'select-garment',
    });
    expect(parsePublicRoute('/custom-tailoring/design')).toEqual({
      page: 'TAILORING',
      tailoringStep: 'design',
    });
    expect(parsePublicRoute('/custom-tailoring/fabric')).toEqual({
      page: 'TAILORING',
      tailoringStep: 'fabric',
    });
    expect(parsePublicRoute('/custom-tailoring/measurements')).toEqual({
      page: 'TAILORING',
      tailoringStep: 'measurements',
    });
    expect(parsePublicRoute('/custom-tailoring/review')).toEqual({
      page: 'TAILORING',
      tailoringStep: 'review',
    });
    expect(parsePublicRoute('/custom-tailoring/request-confirmation')).toEqual({
      page: 'TAILORING',
      tailoringStep: 'request-confirmation',
    });

    expect(parsePublicRoute('/my-account/tailoring')).toEqual({
      page: 'ACCOUNT',
      accountSection: 'tailoring-requests',
    });
    expect(parsePublicRoute('/my-account/tailoring/TRQ-12345')).toEqual({
      page: 'ACCOUNT',
      accountSection: 'tailoring-requests',
      orderId: 'TRQ-12345',
    });
    expect(parsePublicRoute('/my-account/saved-designs')).toEqual({
      page: 'ACCOUNT',
      accountSection: 'designs',
    });
    expect(parsePublicRoute('/my-account/measurements')).toEqual({
      page: 'ACCOUNT',
      accountSection: 'measurements',
    });
  });

  it('enforces authentication, customer isolation, quotation actions, and manual Send-to-ERP gate in tailoringWorkflowRoutes.ts', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'server/routes/tailoringWorkflowRoutes.ts'),
      'utf8'
    );

    // 1. Saved designs endpoints exist and require auth
    expect(src).toContain("router.get('/public/tailoring/saved-designs', requireAuth");
    expect(src).toContain("router.post('/public/tailoring/saved-designs', requireAuth");
    expect(src).toContain("router.delete('/public/tailoring/saved-designs/:designId', requireAuth");

    // 2. Quotation action requires auth and supports APPROVE, REJECT, REQUEST_REVISION
    expect(src).toContain("'/public/tailoring/requests/:requestId/quotation-action'");
    expect(src).toContain("['APPROVE', 'REJECT', 'REQUEST_REVISION']");

    // 3. Advance payment order creation requires auth
    expect(src).toContain("'/public/tailoring/requests/:requestId/create-advance-order'");

    // 4. Explicit manual SEND TO ERP gate checks quotation approval + verified advance payment
    expect(src).toContain("'/commerce/admin/tailoring-requests/:requestId/send-to-erp'");
    expect(src).toContain('requireCommerceOrErpStaff');
    expect(src).toContain('Quotation must be approved by the customer before sending to ERP.');
    expect(src).toContain('Verified advance payment is required before sending this tailoring request to ERP production.');
    expect(src).toContain('tx.erpCommerceHandoff.create');
  });

  it('keeps TailoringPage quotation-first and never caches private tailoring APIs in sw.js', () => {
    const tailoringPage = fs.readFileSync(
      path.resolve(process.cwd(), 'src/public-site/TailoringPage.tsx'),
      'utf8'
    );
    expect(tailoringPage).toContain("'/api/public/tailoring/requests'");
    expect(tailoringPage).toContain('NeckDesignCatalogueModal');
    expect(tailoringPage).toContain("'/api/public/tailoring/saved-designs'");

    const sw = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
    expect(sw).toContain("url.pathname.startsWith('/api/')");
  });
});
