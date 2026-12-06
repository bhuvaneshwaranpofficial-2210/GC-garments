import type { Express, Request, Response } from 'express';
import ExcelJS from 'exceljs';
import { getPrisma } from '../prisma';
import { requireAuth, requireStaff, requirePermission } from '../middleware/auth';
import { normalizePhone10 } from '../repositories/customerRepository';

const IMPORT_HISTORY_KEY = 'STAGE4_CUSTOMER_IMPORT_HISTORY';

export interface ParsedCustomerImportRow {
  rowNumber: number;
  customerId?: string;
  oldRNo: string;
  customerName: string;
  relationshipType: 'W_O' | 'D_O' | 'S_O' | 'None';
  fatherName: string;
  husbandName: string;
  primaryPhone: string;
  secondaryPhone: string;
  fullAddress: string;
  areaLocation: string;
  city: string;
  pinCode: string;
}

export interface AnalyzedImportRow {
  rowNumber: number;
  status: 'VALID' | 'WARNING' | 'ERROR' | 'DUPLICATE';
  code: string;
  message: string;
  data: ParsedCustomerImportRow;
  matchedCustomerId?: string;
}

function normalizeHeaderKey(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function mapRelationshipSql(v: unknown): 'W_O' | 'D_O' | 'S_O' | 'None' {
  const s = String(v || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (s === 'WO') return 'W_O';
  if (s === 'DO') return 'D_O';
  if (s === 'SO') return 'S_O';
  return 'None';
}

function mapRawObjectToCustomerRow(raw: Record<string, unknown>, rowNumber: number): ParsedCustomerImportRow {
  const entries = new Map<string, string>();
  for (const [k, v] of Object.entries(raw || {})) {
    const norm = normalizeHeaderKey(k);
    if (norm) entries.set(norm, String(v ?? '').trim());
  }
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const val = entries.get(k);
      if (val !== undefined && val !== '') return val;
    }
    return '';
  };

  return {
    rowNumber,
    customerId: pick('customerid', 'custid', 'id').toUpperCase() || undefined,
    oldRNo: pick('oldrno', 'rno', 'regno', 'oldregno', 'oldregister', 'registernumber').toUpperCase(),
    customerName: pick('customername', 'name', 'fullname', 'clientname'),
    relationshipType: mapRelationshipSql(pick('relationshiptype', 'rel', 'relation')),
    fatherName: pick('fathername', 'father'),
    husbandName: pick('husbandname', 'husband', 'spouse'),
    primaryPhone: pick('primaryphone', 'phone', 'mobile', 'mobilenumber', 'contact', 'phoneno'),
    secondaryPhone: pick('secondaryphone', 'altphone', 'alternatephone', 'mobile2'),
    fullAddress: pick('fulladdress', 'address', 'addr'),
    areaLocation: pick('arealocation', 'area', 'locality'),
    city: pick('city', 'town'),
    pinCode: pick('pincode', 'pin', 'postalcode', 'zip'),
  };
}

export function parseCsvLines(csvText: string): Array<Record<string, string>> {
  const clean = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  const nonEmpty = rows.filter((r) => r.some((cell) => cell.trim() !== ''));
  if (nonEmpty.length < 2) return [];

  const headers = nonEmpty[0].map((h) => h.trim());
  const out: Array<Record<string, string>> = [];
  for (let i = 1; i < nonEmpty.length; i++) {
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      if (!headers[c]) continue;
      obj[headers[c]] = (nonEmpty[i][c] ?? '').trim();
    }
    out.push(obj);
  }
  return out;
}

export async function parseXlsxBufferToObjects(buf: Buffer): Promise<Array<Record<string, string>>> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buf as any);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const headers: string[] = [];
  const headerRow = sheet.getRow(1);
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.text || cell.value || '').trim();
  });

  const out: Array<Record<string, string>> = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNum) => {
    if (rowNum === 1) return;
    const obj: Record<string, string> = {};
    let hasValue = false;
    for (let c = 1; c < headers.length; c++) {
      const h = headers[c];
      if (!h) continue;
      const cellVal = row.getCell(c).text ?? row.getCell(c).value ?? '';
      const strVal = String(cellVal).trim();
      if (strVal) hasValue = true;
      obj[h] = strVal;
    }
    if (hasValue) out.push(obj);
  });
  return out;
}

async function extractRowsFromPayload(body: any): Promise<ParsedCustomerImportRow[]> {
  if (Array.isArray(body?.rows)) {
    return body.rows.map((r: any, idx: number) => mapRawObjectToCustomerRow(r, idx + 2));
  }
  const format = String(body?.format || '').toLowerCase();
  const fileName = String(body?.fileName || '').toLowerCase();
  const isXlsx = format === 'xlsx' || fileName.endsWith('.xlsx');
  if (isXlsx && body?.base64Data) {
    const rawB64 = String(body.base64Data).includes(',')
      ? String(body.base64Data).split(',')[1]
      : String(body.base64Data);
    const buf = Buffer.from(rawB64, 'base64');
    const objects = await parseXlsxBufferToObjects(buf);
    return objects.map((r, idx) => mapRawObjectToCustomerRow(r, idx + 2));
  }
  const csvText = body?.csvText
    ? String(body.csvText)
    : body?.base64Data
      ? Buffer.from(
          String(body.base64Data).includes(',') ? String(body.base64Data).split(',')[1] : String(body.base64Data),
          'base64'
        ).toString('utf8')
      : '';
  if (!csvText.trim()) return [];
  return parseCsvLines(csvText).map((r, idx) => mapRawObjectToCustomerRow(r, idx + 2));
}

function escapeCsvCell(v: unknown): string {
  const s = String(v ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function analyzeCustomerImportRows(
  parsedRows: ParsedCustomerImportRow[],
  existingDb: {
    customers: Array<{ customerId: string; oldRNo: string; customerName: string }>;
    phones: Array<{ normalized10: string; customerId: string }>;
  }
) {
  const existingIds = new Set(existingDb.customers.map((c) => c.customerId.toUpperCase()));
  const existingOldRNo = new Map<string, string>();
  const existingNames = new Map<string, string>();
  for (const c of existingDb.customers) {
    if (c.oldRNo?.trim()) existingOldRNo.set(c.oldRNo.trim().toUpperCase(), c.customerId);
    if (c.customerName?.trim()) existingNames.set(c.customerName.trim().toLowerCase(), c.customerId);
  }
  const existingPhones = new Map<string, string>();
  for (const p of existingDb.phones) {
    if (p.normalized10) existingPhones.set(p.normalized10, p.customerId);
  }

  const seenPhonesInFile = new Set<string>();
  const seenIdsInFile = new Set<string>();
  const seenOldRNoInFile = new Set<string>();

  const analyzed: AnalyzedImportRow[] = [];
  for (const row of parsedRows) {
    if (!row.customerName) {
      analyzed.push({ rowNumber: row.rowNumber, status: 'ERROR', code: 'MISSING_NAME', message: 'Customer name is required', data: row });
      continue;
    }
    const normPhone = normalizePhone10(row.primaryPhone);
    if (!normPhone || normPhone.length < 6) {
      analyzed.push({ rowNumber: row.rowNumber, status: 'ERROR', code: 'INVALID_PHONE', message: 'Valid primary phone number (min 6 digits) is required', data: row });
      continue;
    }
    if (row.customerId && existingIds.has(row.customerId.toUpperCase())) {
      analyzed.push({
        rowNumber: row.rowNumber,
        status: 'DUPLICATE',
        code: 'DUPLICATE_ID_DB',
        message: `Customer ID ${row.customerId} already exists in database`,
        matchedCustomerId: row.customerId,
        data: row,
      });
      continue;
    }
    if (row.customerId && seenIdsInFile.has(row.customerId.toUpperCase())) {
      analyzed.push({ rowNumber: row.rowNumber, status: 'DUPLICATE', code: 'DUPLICATE_ID_FILE', message: `Duplicate Customer ID ${row.customerId} inside file`, data: row });
      continue;
    }
    const dbPhoneMatch = existingPhones.get(normPhone);
    if (dbPhoneMatch) {
      analyzed.push({
        rowNumber: row.rowNumber,
        status: 'DUPLICATE',
        code: 'DUPLICATE_PHONE_DB',
        message: `Phone ${row.primaryPhone} already registered to ${dbPhoneMatch}`,
        matchedCustomerId: dbPhoneMatch,
        data: row,
      });
      continue;
    }
    if (seenPhonesInFile.has(normPhone)) {
      analyzed.push({ rowNumber: row.rowNumber, status: 'DUPLICATE', code: 'DUPLICATE_PHONE_FILE', message: `Duplicate phone ${row.primaryPhone} inside uploaded file`, data: row });
      continue;
    }
    if (row.oldRNo && existingOldRNo.has(row.oldRNo.toUpperCase())) {
      analyzed.push({
        rowNumber: row.rowNumber,
        status: 'DUPLICATE',
        code: 'DUPLICATE_OLDRNO_DB',
        message: `Old R.No ${row.oldRNo} already exists for ${existingOldRNo.get(row.oldRNo.toUpperCase())}`,
        matchedCustomerId: existingOldRNo.get(row.oldRNo.toUpperCase()),
        data: row,
      });
      continue;
    }
    if (row.oldRNo && seenOldRNoInFile.has(row.oldRNo.toUpperCase())) {
      analyzed.push({ rowNumber: row.rowNumber, status: 'DUPLICATE', code: 'DUPLICATE_OLDRNO_FILE', message: `Duplicate Old R.No ${row.oldRNo} inside uploaded file`, data: row });
      continue;
    }

    if (row.customerId) seenIdsInFile.add(row.customerId.toUpperCase());
    if (row.oldRNo) seenOldRNoInFile.add(row.oldRNo.toUpperCase());
    seenPhonesInFile.add(normPhone);

    const sameNameCust = existingNames.get(row.customerName.trim().toLowerCase());
    if (sameNameCust) {
      analyzed.push({
        rowNumber: row.rowNumber,
        status: 'WARNING',
        code: 'NAME_MATCH_DIFF_PHONE',
        message: `Customer name matches ${sameNameCust} (different phone — allowed)`,
        matchedCustomerId: sameNameCust,
        data: row,
      });
      continue;
    }

    analyzed.push({ rowNumber: row.rowNumber, status: 'VALID', code: 'OK', message: 'Ready to import', data: row });
  }

  const issueRows = analyzed.filter((r) => r.status === 'ERROR' || r.status === 'DUPLICATE');
  const csvLines = [
    ['RowNumber', 'Status', 'Code', 'Message', 'CustomerID', 'OldRNo', 'CustomerName', 'PrimaryPhone', 'MatchedCustomerID'].join(','),
    ...issueRows.map((r) =>
      [
        r.rowNumber,
        r.status,
        r.code,
        escapeCsvCell(r.message),
        escapeCsvCell(r.data.customerId || ''),
        escapeCsvCell(r.data.oldRNo),
        escapeCsvCell(r.data.customerName),
        escapeCsvCell(r.data.primaryPhone),
        escapeCsvCell(r.matchedCustomerId || ''),
      ].join(',')
    ),
  ];

  const summary = {
    totalRows: analyzed.length,
    validCount: analyzed.filter((r) => r.status === 'VALID').length,
    warningCount: analyzed.filter((r) => r.status === 'WARNING').length,
    duplicateCount: analyzed.filter((r) => r.status === 'DUPLICATE').length,
    errorCount: analyzed.filter((r) => r.status === 'ERROR').length,
    importableCount: analyzed.filter((r) => r.status === 'VALID' || r.status === 'WARNING').length,
  };

  return {
    summary,
    rows: analyzed,
    errorReportCsv: issueRows.length > 0 ? csvLines.join('\n') : '',
  };
}

export function registerCustomerImportRoutes(app: Express, isDbConnected: () => boolean = () => true) {
  app.get('/api/customers/import/history', requireAuth, requireStaff, requirePermission('read'), async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const prisma = getPrisma();
      const row = await prisma.siteContent.findUnique({ where: { key: IMPORT_HISTORY_KEY } });
      const history = Array.isArray(row?.dataJson) ? row.dataJson : [];
      return res.json({ ok: true, history });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to read import history' });
    }
  });

  app.post('/api/customers/import/preview', requireAuth, requireStaff, requirePermission('create'), async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const parsedRows = await extractRowsFromPayload(req.body);
      if (parsedRows.length === 0) {
        return res.status(400).json({ error: 'No customer rows detected in uploaded CSV/XLSX file.' });
      }
      if (parsedRows.length > 2500) {
        return res.status(400).json({ error: 'Maximum 2500 rows per import batch.' });
      }
      const prisma = getPrisma();
      const [customers, phones] = await Promise.all([
        prisma.customer.findMany({ select: { customerId: true, oldRNo: true, customerName: true } }),
        prisma.customerPhone.findMany({ select: { normalized10: true, customerId: true } }),
      ]);
      const result = await analyzeCustomerImportRows(parsedRows, { customers, phones });
      return res.json({ ok: true, ...result });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Failed to parse customer import file' });
    }
  });

  app.post('/api/customers/import/commit', requireAuth, requireStaff, requirePermission('create'), async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const parsedRows = await extractRowsFromPayload(req.body);
      if (parsedRows.length === 0) {
        return res.status(400).json({ error: 'No customer rows supplied to commit.' });
      }
      if (parsedRows.length > 2500) {
        return res.status(400).json({ error: 'Maximum 2500 rows per import batch.' });
      }

      const fileName = String(req.body?.fileName || 'bulk-upload');
      const allowWarnings = req.body?.allowWarnings !== false;
      const prisma = getPrisma();

      const commitOutcome = await prisma.$transaction(async (tx) => {
        const [customers, phones] = await Promise.all([
          tx.customer.findMany({ select: { customerId: true, oldRNo: true, customerName: true } }),
          tx.customerPhone.findMany({ select: { normalized10: true, customerId: true } }),
        ]);

        const analysis = await analyzeCustomerImportRows(parsedRows, { customers, phones });
        const importable = analysis.rows.filter((r) =>
          r.status === 'VALID' || (allowWarnings && r.status === 'WARNING')
        );

        let maxSeq = 840;
        for (const c of customers) {
          const m = c.customerId.match(/^C(?:UST-)?(\d+)$/i);
          if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
        }
        const allocateNextId = () => {
          maxSeq += 1;
          return `C${String(maxSeq).padStart(4, '0')}`;
        };

        const importedIds: string[] = [];
        for (const item of importable) {
          const r = item.data;
          const customerId = r.customerId || allocateNextId();
          const composedFullAddress =
            r.fullAddress ||
            [r.areaLocation, r.city, r.pinCode ? `PIN ${r.pinCode}` : ''].filter(Boolean).join(', ');

          await tx.customer.create({
            data: {
              customerId,
              oldRNo: r.oldRNo,
              customerName: r.customerName,
              relationshipType: r.relationshipType,
              fatherName: r.fatherName,
              husbandName: r.husbandName,
              primaryPhone: r.primaryPhone,
              secondaryPhone: r.secondaryPhone,
              additionalPhonesJson: [],
              measurementUnit: 'in',
              isArchived: false,
            },
          });

          const norm1 = normalizePhone10(r.primaryPhone);
          if (norm1) {
            await tx.customerPhone.create({
              data: {
                customerId,
                slotType: 'PRIMARY',
                slotOrder: 1,
                rawPhone: r.primaryPhone.slice(0, 32),
                normalized10: norm1.slice(0, 16),
              },
            });
          }
          const norm2 = normalizePhone10(r.secondaryPhone);
          if (norm2 && norm2 !== norm1) {
            await tx.customerPhone.create({
              data: {
                customerId,
                slotType: 'SECONDARY',
                slotOrder: 2,
                rawPhone: r.secondaryPhone.slice(0, 32),
                normalized10: norm2.slice(0, 16),
              },
            });
          }

          await tx.customerAddress.create({
            data: {
              customerId,
              label: 'DEFAULT',
              doorNo: '',
              street: '',
              areaLocation: r.areaLocation,
              city: r.city,
              district: '',
              state: '',
              pinCode: r.pinCode,
              fullAddress: composedFullAddress,
              isDefault: true,
            },
          });

          await tx.customerHistory.create({
            data: {
              customerId,
              action: 'REGISTERED',
              note: `Bulk CSV/Excel import (${fileName}, row ${item.rowNumber})`,
            },
          });

          importedIds.push(customerId);
        }

        const existingHistoryRow = await tx.siteContent.findUnique({ where: { key: IMPORT_HISTORY_KEY } });
        const existingHistory = Array.isArray(existingHistoryRow?.dataJson) ? existingHistoryRow.dataJson : [];
        const entry = {
          id: `imp-${Date.now()}`,
          fileName,
          importedBy: req.user?.name || 'Admin',
          createdAt: new Date().toISOString(),
          importedCount: importedIds.length,
          skippedCount: analysis.summary.duplicateCount + analysis.summary.errorCount,
          warningCount: analysis.summary.warningCount,
          totalRows: analysis.summary.totalRows,
        };
        const updatedHistory = [entry, ...existingHistory].slice(0, 30);

        await tx.siteContent.upsert({
          where: { key: IMPORT_HISTORY_KEY },
          update: {
            dataJson: updatedHistory as any,
            updatedBy: String(req.user?.name || 'Admin').slice(0, 80),
          },
          create: {
            key: IMPORT_HISTORY_KEY,
            section: 'STAGE4_IMPORT',
            title: 'Bulk Customer Import History',
            dataJson: updatedHistory as any,
            updatedBy: String(req.user?.name || 'Admin').slice(0, 80),
          },
        });

        return {
          entry,
          summary: analysis.summary,
          importedCount: importedIds.length,
          importedIds: importedIds.slice(0, 50),
          errorReportCsv: analysis.errorReportCsv,
        };
      });

      return res.json({ ok: true, ...commitOutcome });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Customer import commit failed' });
    }
  });
}
