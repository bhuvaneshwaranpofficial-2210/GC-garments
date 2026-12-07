import { Router, Request, Response } from 'express';
import {
  AuthenticatedRequest,
  ROLE_PERMISSIONS,
  canAccessBranch,
  requireAuth,
  requireStaff,
} from '../middleware/auth';
import {
  ProductionRegisterActionType,
  ProductionRegisterError,
  applyProductionRegisterAction,
  buildProductionRegisterSummary,
  getProductionRegisterOrderDetail,
} from '../services/productionRegisterService';

const VALID_ACTIONS = new Set<ProductionRegisterActionType>([
  'CUTTING_START',
  'CUTTING_COMPLETE',
  'HANDOVER_INITIATE',
  'HANDOVER_ACCEPT',
  'HANDOVER_DISCREPANCY',
  'STITCHING_START',
  'STITCHING_COMPLETE',
  'PHYSICAL_RETURN',
  'RETURN_VERIFY',
  'REWORK_REOPEN',
  'RESOLVE_DISCREPANCY',
  'AUTHORIZED_CORRECTION',
  'BRANCH_CONFIGURE',
  'BRANCH_UPDATE',
  'STAGE_UPDATE',
]);

export function createProductionRegisterRouter(isDbConnected: () => boolean): Router {
  const router = Router();

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  };

  router.get(
    '/production-register/summary',
    requireAuth,
    requireStaff,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const actor = req.user!;
        const perms = ROLE_PERMISSIONS[actor.role];
        const summary = await buildProductionRegisterSummary({
          date: typeof req.query.date === 'string' ? req.query.date : undefined,
          garmentType: typeof req.query.garmentType === 'string' ? req.query.garmentType : undefined,
          employee: typeof req.query.employee === 'string' ? req.query.employee : undefined,
          q: typeof req.query.q === 'string' ? req.query.q : undefined,
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
          allBranches: Boolean(perms?.allBranches),
          branchIds: actor.branchIds,
        });

        return res.json({
          ok: true,
          actor: {
            userId: actor.userId,
            username: actor.username,
            fullName: actor.fullName,
            role: actor.role,
          },
          ...summary,
        });
      } catch (err: any) {
        if (err instanceof ProductionRegisterError) {
          return res.status(err.status).json({ error: err.message, code: err.code });
        }
        return res.status(500).json({ error: err?.message || 'Failed to load production register summary' });
      }
    }
  );

  router.get(
    '/production-register/orders/:orderId',
    requireAuth,
    requireStaff,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const record = await getProductionRegisterOrderDetail(String(req.params.orderId));
        if (!canAccessBranch(req.user, record.branchId)) {
          return res.status(403).json({ error: 'Access denied for this branch order.' });
        }
        return res.json({ ok: true, record });
      } catch (err: any) {
        if (err instanceof ProductionRegisterError) {
          return res.status(err.status).json({ error: err.message, code: err.code });
        }
        return res.status(500).json({ error: err?.message || 'Failed to load order production register' });
      }
    }
  );

  router.post(
    '/production-register/orders/:orderId/action',
    requireAuth,
    requireStaff,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const action = String(req.body?.action || '').trim() as ProductionRegisterActionType;
        if (!VALID_ACTIONS.has(action)) {
          return res.status(400).json({ error: 'Invalid production register action.', code: 'INVALID_ACTION' });
        }

        const existing = await getProductionRegisterOrderDetail(String(req.params.orderId));
        if (!canAccessBranch(req.user, existing.branchId)) {
          return res.status(403).json({ error: 'Access denied for this branch order.' });
        }

        const record = await applyProductionRegisterAction({
          orderId: String(req.params.orderId),
          action,
          actor: req.user!,
          expectedVersion:
            req.body?.expectedVersion !== undefined ? Number(req.body.expectedVersion) : undefined,
          piecesCut: req.body?.piecesCut !== undefined ? Number(req.body.piecesCut) : undefined,
          cuttingRemarks:
            typeof req.body?.cuttingRemarks === 'string' ? req.body.cuttingRemarks : undefined,
          piecesHandedOver:
            req.body?.piecesHandedOver !== undefined ? Number(req.body.piecesHandedOver) : undefined,
          reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
          discrepancyNotes:
            typeof req.body?.discrepancyNotes === 'string' ? req.body.discrepancyNotes : undefined,
          targetStage:
            req.body?.targetStage === 'PENDING_CUTTING' ||
            req.body?.targetStage === 'STITCHING_RECEIVED_NOT_STARTED'
              ? req.body.targetStage
              : undefined,
          correctionField: req.body?.correctionField,
          correctionValue: req.body?.correctionValue,
          branchKey: req.body?.branchKey,
          required: req.body?.required !== undefined ? Boolean(req.body.required) : undefined,
          branchStatus: req.body?.branchStatus,
          quantity: req.body?.quantity !== undefined ? Number(req.body.quantity) : undefined,
          assignedEmployee: typeof req.body?.assignedEmployee === 'string' ? req.body.assignedEmployee : undefined,
          remarks: typeof req.body?.remarks === 'string' ? req.body.remarks : undefined,
          stageId: typeof req.body?.stageId === 'string' ? req.body.stageId : undefined,
          stageStatus: req.body?.stageStatus,
        });

        return res.json({ ok: true, record });
      } catch (err: any) {
        if (err instanceof ProductionRegisterError) {
          return res.status(err.status).json({ error: err.message, code: err.code });
        }
        return res.status(500).json({ error: err?.message || 'Failed to update production register' });
      }
    }
  );

  return router;
}
