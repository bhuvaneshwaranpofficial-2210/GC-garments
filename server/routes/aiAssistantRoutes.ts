import { Router, Request, Response } from 'express';
import { createRateLimiter, requireAuth, requireStaff } from '../middleware/auth';
import {
  answerPublicAssistantQuery,
  classifyEnquiryIntent,
  draftProductCatalogCopy,
  getExecutiveAnalyticsSummary,
  searchCatalogNaturalLanguage,
  suggestWhatsAppInboxReply,
} from '../services/aiAssistantService';

export function createAiAssistantRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  const assistantLimiter = createRateLimiter(30, 5 * 60 * 1000);

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  };

  // Workstream I: Dedicated NL Search endpoint
  router.get('/public/assistant/search', noCache, assistantLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const q = String(req.query.q || '').trim();
      const result = await searchCatalogNaturalLanguage(q, {
        category: req.query.category ? String(req.query.category) : undefined,
        availability: req.query.availability ? String(req.query.availability) : undefined,
        sort: req.query.sort ? String(req.query.sort) : undefined,
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Natural language search failed' });
    }
  });

  // Workstream J: Grounded Public Shopping & Tailoring Assistant
  router.post('/public/assistant/query', noCache, assistantLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const query = String(req.body?.query || '');
      const result = await answerPublicAssistantQuery({
        query,
        sessionId: req.body?.sessionId ? String(req.body.sessionId) : undefined,
      });
      if (!result.ok) {
        return res.status(400).json(result);
      }
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Assistant query failed' });
    }
  });

  // Workstream K: Staff Inbox Triage + Reply Draft (Never Auto-Sent)
  router.post(
    '/erp/whatsapp/inbox/conversations/:conversationId/suggest-reply',
    noCache,
    requireAuth,
    requireStaff,
    async (req: Request, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const result = await suggestWhatsAppInboxReply(String(req.params.conversationId || ''));
        if (!result.ok) return res.status(404).json(result);
        return res.json(result);
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Could not generate staff reply draft' });
      }
    }
  );

  // Workstream K: Classify arbitrary customer inquiry text
  router.post('/erp/ai/classify-inquiry', noCache, requireAuth, requireStaff, (req: Request, res: Response) => {
    const messageText = String(req.body?.message || '');
    return res.json({ ok: true, ...classifyEnquiryIntent(messageText) });
  });

  // Workstream K: Merchandising Product Copy & SEO Draft (Never Auto-Published)
  router.post('/erp/ai/draft-product-copy', noCache, requireAuth, requireStaff, (req: Request, res: Response) => {
    return res.json(draftProductCatalogCopy(req.body || {}));
  });

  // Workstream K: Verified SQL Owner Executive Summary
  router.get('/erp/analytics/executive-summary', noCache, requireAuth, requireStaff, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const summary = await getExecutiveAnalyticsSummary();
      return res.json(summary);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to compute executive analytics summary' });
    }
  });

  return router;
}
