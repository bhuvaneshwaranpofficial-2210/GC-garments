import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

export interface TracedRequest extends Request {
  traceId?: string;
}

export class AppHttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = 'APPLICATION_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function traceIdMiddleware(req: TracedRequest, res: Response, next: NextFunction) {
  const traceId = `GCG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  req.traceId = traceId;
  res.setHeader('X-Trace-Id', traceId);
  next();
}

export function centralErrorHandler(
  err: any,
  req: TracedRequest,
  res: Response,
  _next: NextFunction,
) {
  const traceId = req.traceId || `GCG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  let status = Number(err?.status || err?.statusCode || 500);
  let code = String(err?.code || 'INTERNAL_ERROR');
  let safeMessage = 'An unexpected server error occurred. Please try again or contact support.';

  if (err instanceof AppHttpError) {
    status = err.status;
    code = err.code;
    safeMessage = err.message;
  } else if (err?.code === 'P2002') {
    status = 409;
    code = 'DUPLICATE_RECORD';
    safeMessage = 'A record with this unique identifier already exists.';
  } else if (err?.code === 'P2025') {
    status = 404;
    code = 'RECORD_NOT_FOUND';
    safeMessage = 'The requested record could not be found.';
  } else if (err?.code === 'P1001' || err?.code === 'P1002') {
    status = 503;
    code = 'DATABASE_UNAVAILABLE';
    safeMessage = 'Database connection is temporarily unavailable.';
  } else if (status >= 400 && status < 500 && err?.message) {
    safeMessage = String(err.message);
  }

  // Log full detail server-side only; redact secret webhook URL tokens and never leak stack traces
  const safeLogUrl = String(req.originalUrl || '').replace(/(\/webhooks\/wati\/)[^/?#\s]+/gi, '$1[REDACTED]');
  console.error(`[${traceId}] ${req.method} ${safeLogUrl} -> ${status} (${code}):`, err?.message || err);

  if (res.headersSent) return;
  res.status(status).json({
    error: safeMessage,
    code,
    traceId,
  });
}
