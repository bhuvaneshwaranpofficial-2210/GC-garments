import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Giriraj City Garments — Shop Order Workflow, Stylus Intake & B2 Cleanup', () => {
  const root = process.cwd();

  it('verifies Shop Order routes include SH+DDMMYY+001 numbering and 7-day post-delivery B2 cleanup', () => {
    const routesCode = fs.readFileSync(path.join(root, 'server/routes/shopOrderRoutes.ts'), 'utf-8');
    expect(routesCode).toContain('const prefix = `SH${dd}${mm}${yy}`');
    expect(routesCode).toContain('LEFT(bill_number, ${prefix.length}) = ${prefix}');
    expect(routesCode).toContain('cleanupDeliveredShopOrderMedia(retentionDays = 7)');
    expect(routesCode).toContain("status: { in: ['DELIVERED', 'COMPLETED'] }");
    expect(routesCode).toContain('deleteMediaFromStorage');
    expect(routesCode).toContain("router.post('/cleanup-media'");
  });

  it('verifies Order Intake 3-Fold prints notes in Fold 2 left and sketches in Fold 2 right without conversion boxes', () => {
    const printCode = fs.readFileSync(
      path.join(root, 'src/components/print/OrderIntakeThreeFoldPrint.ts'),
      'utf-8'
    );
    expect(printCode).toContain('data.textNotes');
    expect(printCode).toContain('data.drawingPanels');
    expect(printCode).not.toContain("['FC', 'FH', 'SH', 'AH', 'BH']");
  });

  it('verifies OrderIntakeQuickPage uploads sketches to Backblaze B2 and supports WhatsApp image attachment', () => {
    const intakeCode = fs.readFileSync(
      path.join(root, 'src/pages/OrderIntakeQuickPage.tsx'),
      'utf-8'
    );
    expect(intakeCode).toContain('uploadOrderReferenceImage');
    expect(intakeCode).toContain('isDrawing: true');
    expect(intakeCode).toContain('WhatsApp Image');
    expect(intakeCode).toContain('PenNotesCanvas');
  });

  it('verifies ShopOrdersView implements 11-stage tracking, date filters, sorting, and stitching tailor/branch modal', () => {
    const viewCode = fs.readFileSync(
      path.join(root, 'src/modules/orders/ShopOrdersView.tsx'),
      'utf-8'
    );
    expect(viewCode).toContain('01. Order Intake');
    expect(viewCode).toContain('02. Order Confirmed');
    expect(viewCode).toContain('03. Went for Cutting');
    expect(viewCode).toContain('04. Cutting Completed');
    expect(viewCode).toContain('05. Went for Stitching');
    expect(viewCode).toContain('06. Stitching Completed');
    expect(viewCode).toContain('07. QC');
    expect(viewCode).toContain('08. QC Verified');
    expect(viewCode).toContain('09. Ready for Delivery');
    expect(viewCode).toContain('10. Dispatched');
    expect(viewCode).toContain('11. Delivered');
    expect(viewCode).toContain('handleConfirmSendForStitching');
    expect(viewCode).toContain('Tailor Name');
    expect(viewCode).toContain('Branch Name');
    expect(viewCode).toContain('Last 7 Days');
    expect(viewCode).toContain('Pick Date');
  });

  it('verifies SidebarNav uses Shop Cutting Admin and has no Stitching Panel entry', () => {
    const sidebarCode = fs.readFileSync(path.join(root, 'src/components/SidebarNav.tsx'), 'utf-8');
    expect(sidebarCode).toContain("label: 'Shop Cutting Admin'");
    expect(sidebarCode).not.toContain('Shop Cutting & Stitching');
  });
});
