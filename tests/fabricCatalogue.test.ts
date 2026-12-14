import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('GCG Custom Tailoring — Dedicated Fabric Catalogue Management', () => {
  it('enforces staff auth, unique SKU validation, soft-archiving & audit logging on backend fabric catalogue routes', () => {
    const erpRoutes = fs.readFileSync(path.resolve(process.cwd(), 'server/routes/erpRoutes.ts'), 'utf8');

    expect(erpRoutes).toContain("router.get('/public/tailoring/fabrics'");
    expect(erpRoutes).toContain("router.get('/admin/tailoring/fabrics', requireCommerceOrErpStaff");
    expect(erpRoutes).toContain("router.post('/admin/tailoring/fabrics', requireCommerceOrErpStaff");
    expect(erpRoutes).toContain("router.patch('/admin/tailoring/fabrics/:fabricId', requireCommerceOrErpStaff");
    expect(erpRoutes).toContain("router.delete('/admin/tailoring/fabrics/:fabricId', requireCommerceOrErpStaff");

    // Duplicate SKU prevention & audit log
    expect(erpRoutes).toContain('already exists.');
    expect(erpRoutes).toContain("writeErpAudit(req, 'TAILORING_FABRIC'");
    // Archived & inactive fabrics excluded from public endpoint
    expect(erpRoutes).toContain('.filter((f) => !f.isArchived && f.isActive)');
  });

  it('validates fabric availability and captures immutable fabricSnapshot on tailoring request submission', () => {
    const workflowRoutes = fs.readFileSync(
      path.resolve(process.cwd(), 'server/routes/tailoringWorkflowRoutes.ts'),
      'utf8'
    );

    expect(workflowRoutes).toContain("String(rawFabricSel.mode || '').toUpperCase() === 'GCG_FABRIC'");
    expect(workflowRoutes).toContain('prisma.tailoringFabric.findUnique');
    expect(workflowRoutes).toContain('Selected fabric is no longer available in the GCG Fabric Catalogue.');
    expect(workflowRoutes).toContain("if (availability !== 'AVAILABLE')");
    expect(workflowRoutes).toContain('fabricSnapshot: {');
    expect(workflowRoutes).toContain('cataloguePricePerUnit:');
  });

  it('wires dedicated Custom Tailoring -> Fabric Catalogue in E-Commerce Admin and GCG Fabric / My Own Fabric in TailoringPage', () => {
    const ecomView = fs.readFileSync(
      path.resolve(process.cwd(), 'src/modules/ecommerce/EcommerceManagementView.tsx'),
      'utf8'
    );
    expect(ecomView).toContain("activeTab === 'TAILORING'");
    expect(ecomView).toContain('<TailoringCatalogueAdmin />');

    const tailoringAdmin = fs.readFileSync(
      path.resolve(process.cwd(), 'src/modules/ecommerce/TailoringCatalogueAdmin.tsx'),
      'utf8'
    );
    expect(tailoringAdmin).toContain('<FabricCatalogueAdminPanel />');

    const tailoringPage = fs.readFileSync(
      path.resolve(process.cwd(), 'src/public-site/TailoringPage.tsx'),
      'utf8'
    );
    expect(tailoringPage).toContain("title: 'GCG Fabric'");
    expect(tailoringPage).toContain("title: 'My Own Fabric'");
    expect(tailoringPage).toContain('Price confirmed during quotation');
    expect(tailoringPage).toContain('disabled={!isAvailable}');
  });
});
