import crypto from 'crypto';
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  normalizeIndianWhatsAppPhone,
  isWhatsAppProviderConfigured,
  verifyWhatsAppWebhookSignature,
} from '../server/services/whatsappBusinessService';

describe('Phase 5 — ProductReview Prisma MySQL Validation', () => {
  it('defines ProductReview model with unique (productId, customerId) and PENDING default', () => {
    const schema = fs.readFileSync(path.resolve('prisma/schema.prisma'), 'utf8');
    expect(schema).toContain('model ProductReview');
    expect(schema).toMatch(/model ProductReview[\s\S]*?moderationStatus\s+String\s+@default\("PENDING"\)/);
    expect(schema).toMatch(/model ProductReview[\s\S]*?@@unique\(\[productId, customerId\]\)/);
  });
});

describe('Phase 5 — Direct Server-Side WhatsApp Business Service', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('normalizes 10-digit Indian phone numbers to 91 prefix', () => {
    expect(normalizeIndianWhatsAppPhone('9876543210')).toBe('919876543210');
    expect(normalizeIndianWhatsAppPhone('09876543210')).toBe('919876543210');
    expect(normalizeIndianWhatsAppPhone('+91 98765 43210')).toBe('919876543210');
  });

  it('reports unconfigured honestly when WhatsApp API env vars are missing', () => {
    delete process.env.WHATSAPP_API_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    expect(isWhatsAppProviderConfigured()).toBe(false);
  });

  it('verifies Meta WhatsApp webhook HMAC-SHA256 signatures accurately', () => {
    process.env.WHATSAPP_APP_SECRET = 'test_secret_123';
    const body = JSON.stringify({ entry: [] });
    const sig =
      'sha256=' + crypto.createHmac('sha256', 'test_secret_123').update(body).digest('hex');

    expect(verifyWhatsAppWebhookSignature(body, sig)).toBe(true);
    expect(verifyWhatsAppWebhookSignature(body, 'sha256=deadbeef')).toBe(false);
  });
});
