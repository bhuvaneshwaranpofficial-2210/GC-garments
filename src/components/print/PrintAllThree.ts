import { buildCustomerOrderDetailsHTML } from './CustomerOrderDetailsPrint';
import { buildGarmentConversionHTML } from './GarmentConversionPrint';

export function printAllThreeDocuments(
  order: any,
  resolvedValues?: Record<string, string>
): void {
  const part1 = buildCustomerOrderDetailsHTML(order);
  const part3 = buildGarmentConversionHTML(order, resolvedValues);

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Order Print Packet #${order?.id || ''}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: 'EB Garamond', Georgia, serif; color: #0F172A; margin: 0; }
    .page-break { page-break-after: always; break-after: page; }
  </style>
</head>
<body>
  <div class="page-break">${part1}</div>
  <div>${part3}</div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}
