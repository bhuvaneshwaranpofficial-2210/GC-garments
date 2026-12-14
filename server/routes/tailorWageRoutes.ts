import type { Express, Response } from 'express';
import ExcelJS from 'exceljs';
import { getPrisma } from '../prisma';
import { AuthenticatedRequest, requireAuth, requireStaff, requirePermission } from '../middleware/auth';

const LEDGER_KEY = 'STAGE4_TAILOR_WAGE_LEDGER';

export interface SyncedWageEntry {
  entryId: string;
  productionJobId: string;
  orderId: string;
  tailorId: string;
  tailorName: string;
  garmentType: string;
  stage: string;
  piecesCompleted: number;
  pieceRate: number;
  amount: number;
  adjustment: number;
  netPayable: number;
  payoutStatus: 'UNPAID' | 'PAID';
  paidAt?: string;
  notes?: string;
  syncedAt: string;
}

const DEFAULT_PIECE_RATES: Record<string, number> = {
  blouse: 350,
  kurti: 300,
  salwar: 450,
  churidar: 450,
  lehenga: 950,
  gown: 850,
  dress: 650,
  shirt: 320,
  pant: 380,
};

export function resolveJobPieceRate(garmentType: string, existingRate: number): number {
  if (Number.isFinite(existingRate) && existingRate > 0) return existingRate;
  const g = String(garmentType || '').toLowerCase();
  for (const [k, rate] of Object.entries(DEFAULT_PIECE_RATES)) {
    if (g.includes(k)) return rate;
  }
  return 350;
}

export async function readWageLedger(): Promise<SyncedWageEntry[]> {
  const prisma = getPrisma();
  const row = await prisma.siteContent.findUnique({ where: { key: LEDGER_KEY } }).catch(() => null);
  const raw = row?.dataJson as any;
  return Array.isArray(raw?.entries) ? raw.entries : [];
}

async function saveWageLedger(entries: SyncedWageEntry[], updatedBy: string): Promise<void> {
  const prisma = getPrisma();
  await prisma.siteContent.upsert({
    where: { key: LEDGER_KEY },
    update: {
      dataJson: { entries, updatedAt: new Date().toISOString() } as any,
      updatedBy: updatedBy.slice(0, 80),
    },
    create: {
      key: LEDGER_KEY,
      section: 'STAGE4_WAGES',
      title: 'Tailor Production Wage Ledger',
      dataJson: { entries, updatedAt: new Date().toISOString() } as any,
      updatedBy: updatedBy.slice(0, 80),
    },
  });
}

export function buildTailorWageSummary(entries: SyncedWageEntry[]) {
  const byTailor = new Map<
    string,
    {
      tailorId: string;
      tailorName: string;
      totalPieces: number;
      grossAmount: number;
      adjustments: number;
      netPayable: number;
      paidAmount: number;
      pendingAmount: number;
      entryCount: number;
    }
  >();

  for (const e of entries) {
    const key = e.tailorName || e.tailorId || 'Unassigned';
    const cur = byTailor.get(key) || {
      tailorId: e.tailorId || key,
      tailorName: e.tailorName || 'Unassigned',
      totalPieces: 0,
      grossAmount: 0,
      adjustments: 0,
      netPayable: 0,
      paidAmount: 0,
      pendingAmount: 0,
      entryCount: 0,
    };
    cur.totalPieces += Number(e.piecesCompleted || 0);
    cur.grossAmount += Number(e.amount || 0);
    cur.adjustments += Number(e.adjustment || 0);
    cur.netPayable += Number(e.netPayable || 0);
    if (e.payoutStatus === 'PAID') cur.paidAmount += Number(e.netPayable || 0);
    else cur.pendingAmount += Number(e.netPayable || 0);
    cur.entryCount += 1;
    byTailor.set(key, cur);
  }
  return Array.from(byTailor.values());
}

export async function syncCompletedProductionJobsToWages(actor = 'SYSTEM') {
  const prisma = getPrisma();
  const [jobs, tailors, existingEntries] = await Promise.all([
    prisma.productionJob.findMany({ orderBy: { updatedAt: 'desc' }, take: 500 }),
    prisma.tailor.findMany(),
    readWageLedger(),
  ]);

  const tailorByName = new Map(tailors.map((t) => [t.name.trim().toLowerCase(), t]));
  const seenJobIds = new Set(existingEntries.map((e) => e.productionJobId));

  const ELIGIBLE_STATUSES = new Set([
    'COMPLETED',
    'READY_FOR_QC',
    'QC_PASSED',
    'DISPATCHED',
    'DELIVERED',
    'STITCHING_COMPLETED',
  ]);

  const newlyAdded: SyncedWageEntry[] = [];
  const nowIso = new Date().toISOString();

  for (const job of jobs) {
    const jobKey = String(job.jobId || job.id || '').trim();
    if (!jobKey || !job.assignedEmployee || seenJobIds.has(jobKey)) continue;
    const status = String(job.productionStatus || job.status || '').toUpperCase();
    const isCompleted =
      Boolean(job.completedAt) ||
      ELIGIBLE_STATUSES.has(status) ||
      Number(job.tailorWage || 0) > 0;
    if (!isCompleted) continue;

    const tailor = tailorByName.get(String(job.assignedEmployee).trim().toLowerCase());
    const garmentLabel = String(job.garmentName || job.garmentType || job.assignedDepartment || 'Garment');
    const stageLabel = String(job.assignedDepartment || job.stage || 'STITCHING');
    const piecesCompleted = Math.max(1, Number(job.quantity || 1));
    const pieceRate = resolveJobPieceRate(
      garmentLabel,
      Number(tailor?.defaultPieceRate || 0)
    );
    const amount =
      Number(job.tailorWage || 0) > 0
        ? Number(job.tailorWage)
        : pieceRate * piecesCompleted;

    newlyAdded.push({
      entryId: `TW-${jobKey}`,
      productionJobId: jobKey,
      orderId: job.orderId,
      tailorId: tailor?.id || job.assignedEmployee,
      tailorName: tailor?.name || job.assignedEmployee,
      garmentType: garmentLabel,
      stage: stageLabel,
      piecesCompleted,
      pieceRate,
      amount,
      adjustment: 0,
      netPayable: amount,
      payoutStatus: 'UNPAID',
      syncedAt: nowIso,
    });
    seenJobIds.add(jobKey);
  }

  const merged = [...newlyAdded, ...existingEntries];
  if (newlyAdded.length > 0) {
    await saveWageLedger(merged, actor);
  }

  return {
    ok: true,
    syncedCount: newlyAdded.length,
    totalEntries: merged.length,
    entries: merged,
    summaryByTailor: buildTailorWageSummary(merged),
  };
}

export function registerTailorWageRoutes(app: Express, isDbConnected: () => boolean = () => true) {
  app.get('/api/erp/tailor-wages', requireAuth, requireStaff, requirePermission('read'), async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const entries = await readWageLedger();
      return res.json({
        ok: true,
        entries,
        summaryByTailor: buildTailorWageSummary(entries),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to read tailor wage ledger' });
    }
  });

  app.post('/api/erp/tailor-wages/sync', requireAuth, requireStaff, requirePermission('update'), async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const result = await syncCompletedProductionJobsToWages(req.user?.username || req.user?.userId || 'STAFF');
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to sync tailor wages' });
    }
  });

  app.post('/api/erp/tailor-wages/adjustment', requireAuth, requireStaff, requirePermission('update'), async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const entryId = String(req.body?.entryId || '').trim();
      const adjustment = req.body?.adjustment !== undefined ? Number(req.body.adjustment) : undefined;
      const payoutStatus = req.body?.payoutStatus === 'PAID' ? 'PAID' : req.body?.payoutStatus === 'UNPAID' ? 'UNPAID' : undefined;
      const notes = req.body?.notes !== undefined ? String(req.body.notes).slice(0, 200) : undefined;

      const entries = await readWageLedger();
      const idx = entries.findIndex((e) => e.entryId === entryId);
      if (idx < 0) return res.status(404).json({ error: 'Wage entry not found.' });

      const current = entries[idx];
      const nextAdj = adjustment !== undefined && Number.isFinite(adjustment) ? adjustment : current.adjustment;
      const nextNet = Math.max(0, Math.round((current.amount + nextAdj) * 100) / 100);
      const nextStatus = payoutStatus || current.payoutStatus;
      entries[idx] = {
        ...current,
        adjustment: nextAdj,
        netPayable: nextNet,
        payoutStatus: nextStatus,
        paidAt: nextStatus === 'PAID' ? current.paidAt || new Date().toISOString() : undefined,
        notes: notes !== undefined ? notes : current.notes,
      };

      await saveWageLedger(entries, req.user?.username || req.user?.userId || 'STAFF');
      return res.json({
        ok: true,
        entry: entries[idx],
        entries,
        summaryByTailor: buildTailorWageSummary(entries),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to update wage adjustment' });
    }
  });

  app.get('/api/erp/tailor-wages/export', requireAuth, requireStaff, requirePermission('read'), async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const entries = await readWageLedger();
      const summaries = buildTailorWageSummary(entries);
      const workbook = new ExcelJS.Workbook();
      const sumSheet = workbook.addWorksheet('Tailor Payout Summary');
      sumSheet.addRow(['Tailor Name', 'Completed Pieces', 'Gross Earned (INR)', 'Adjustments (INR)', 'Net Payable (INR)', 'Paid (INR)', 'Pending (INR)']);
      for (const s of summaries) {
        sumSheet.addRow([s.tailorName, s.totalPieces, s.grossAmount, s.adjustments, s.netPayable, s.paidAmount, s.pendingAmount]);
      }

      const detSheet = workbook.addWorksheet('Completed Job Entries');
      detSheet.addRow(['Entry ID', 'Order ID', 'Tailor Name', 'Garment', 'Stage', 'Pieces', 'Base Wage (INR)', 'Adjustment (INR)', 'Net Payable (INR)', 'Payout Status', 'Notes']);
      for (const e of entries) {
        detSheet.addRow([e.entryId, e.orderId, e.tailorName, e.garmentType, e.stage, e.piecesCompleted, e.amount, e.adjustment, e.netPayable, e.payoutStatus, e.notes || '']);
      }

      const buf = await workbook.xlsx.writeBuffer();
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="tailor-wages-${new Date().toISOString().slice(0, 10)}.xlsx"`);
      return res.send(Buffer.from(buf));
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to export tailor wage Excel' });
    }
  });
}
