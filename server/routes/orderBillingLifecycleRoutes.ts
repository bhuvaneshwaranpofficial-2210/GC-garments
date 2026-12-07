import { Router, Request, Response } from 'express';
import {
  AuthenticatedRequest,
  requireAuth,
  requireStaff,
  requirePermission,
  requireTabPermission,
} from '../middleware/auth';
import { PaymentIntegrityError } from '../services/paymentIntegrityService';
import {
  BillingLifecycleError,
  getOrderBillingLifecycle,
  addAdditionalWorkItem,
  updateAdditionalWorkItem,
  finalizeStage13Invoice,
  reviseFinalInvoice,
  authorizeCreditException,
  collectDispatchPayment,
} from '../services/orderBillingLifecycleService';

export function createOrderBillingLifecycleRouter(isDbConnected: () => boolean): Router {
  const router = Router();

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  };

  const handleError = (res: Response, err: any, fallback: string) => {
    if (err instanceof BillingLifecycleError || err instanceof PaymentIntegrityError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    const msg = process.env.NODE_ENV === 'production' ? fallback : (err?.message || fallback);
    return res.status(500).json({ error: msg });
  };

  // GET full Provisional -> Additional Work -> Final Invoice -> Dispatch Payment state
  router.get(
    '/orders/:orderId/billing-lifecycle',
    requireAuth,
    requireStaff,
    requireTabPermission('ORDERS', 'view'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const billing = await getOrderBillingLifecycle(String(req.params.orderId || '').trim(), req.user!);
        return res.json({ ok: true, billing });
      } catch (err: any) {
        return handleError(res, err, 'Failed to load billing lifecycle');
      }
    }
  );

  // POST record additional production work (defaults to PENDING_APPROVAL unless explicitly approved)
  router.post(
    '/orders/:orderId/billing/additional-work',
    requireAuth,
    requireStaff,
    requireTabPermission('ORDERS', 'edit'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const billing = await addAdditionalWorkItem(
          String(req.params.orderId || '').trim(),
          req.body || {},
          req.user!
        );
        return res.status(201).json({ ok: true, billing });
      } catch (err: any) {
        return handleError(res, err, 'Failed to add additional production work');
      }
    }
  );

  // PATCH update or approve/reject/cancel additional production work entry
  router.patch(
    '/orders/:orderId/billing/additional-work/:itemId',
    requireAuth,
    requireStaff,
    requireTabPermission('ORDERS', 'edit'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const billing = await updateAdditionalWorkItem(
          String(req.params.orderId || '').trim(),
          String(req.params.itemId || '').trim(),
          req.body || {},
          req.user!
        );
        return res.json({ ok: true, billing });
      } catch (err: any) {
        return handleError(res, err, 'Failed to update additional production work');
      }
    }
  );

  // POST Stage 13: Finalize & lock Final Invoice (idempotent)
  router.post(
    '/orders/:orderId/billing/finalize-invoice',
    requireAuth,
    requireStaff,
    requirePermission('financial'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const idempotencyKey =
          String(req.headers['idempotency-key'] || req.body?.idempotencyKey || '').trim() || undefined;
        const result = await finalizeStage13Invoice(
          String(req.params.orderId || '').trim(),
          { ...(req.body || {}), idempotencyKey },
          req.user!
        );
        return res.status(result.deduplicated ? 200 : 201).json({
          ok: true,
          deduplicated: result.deduplicated,
          billing: result.billing,
        });
      } catch (err: any) {
        return handleError(res, err, 'Failed to finalize Stage 13 invoice');
      }
    }
  );

  // POST Authorized revision of finalized invoice (preserves revision history)
  router.post(
    '/orders/:orderId/billing/revise-invoice',
    requireAuth,
    requireStaff,
    requirePermission('financial'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const billing = await reviseFinalInvoice(
          String(req.params.orderId || '').trim(),
          req.body || {},
          req.user!
        );
        return res.json({ ok: true, billing });
      } catch (err: any) {
        return handleError(res, err, 'Failed to revise finalized invoice');
      }
    }
  );

  // POST Authorize dispatch credit exception (Manager / Accounts / Owner)
  router.post(
    '/orders/:orderId/billing/credit-exception',
    requireAuth,
    requireStaff,
    requirePermission('financial'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const billing = await authorizeCreditException(
          String(req.params.orderId || '').trim(),
          req.body || {},
          req.user!
        );
        return res.json({ ok: true, billing });
      } catch (err: any) {
        return handleError(res, err, 'Failed to authorize credit exception');
      }
    }
  );

  // POST Stage 15: Collect dispatch payment & generate receipt (atomic + idempotent)
  router.post(
    '/orders/:orderId/billing/dispatch-payment',
    requireAuth,
    requireStaff,
    requirePermission('financial'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const idempotencyKey =
          String(req.headers['idempotency-key'] || req.body?.idempotencyKey || '').trim() || undefined;
        const result = await collectDispatchPayment(
          String(req.params.orderId || '').trim(),
          { ...(req.body || {}), idempotencyKey },
          req.user!
        );
        return res.status(result.duplicatePrevented ? 200 : 201).json({
          ok: true,
          duplicatePrevented: result.duplicatePrevented,
          payment: result.payment,
          receipt: result.receipt,
          billing: result.billing,
        });
      } catch (err: any) {
        return handleError(res, err, 'Failed to collect dispatch payment');
      }
    }
  );

  return router;
}
