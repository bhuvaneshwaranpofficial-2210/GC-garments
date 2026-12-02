import crypto from 'crypto';
import { describe, it, expect, afterEach } from 'vitest';
import { ProductReviewModel } from '../server/models/ProductReview';
import {
  normalizeIndianWhatsAppPhone,
  isWhatsAppProviderConfigured,
  verifyWhatsAppWebhookSignature,
} from '../server/services/whatsappBusinessService';

describe('Phase 5 — ProductReviewModel Validation', () => {
  it('validates review rating bounds (1-5) and defaults moderationStatus to PENDING', () => {
    const validDoc = new ProductReviewModel({
      reviewId: 'REV-001',
      productId: 'EC-001',
      customerId: 'A001',
      customerDisplayName: 'Anitha',
      rating: 5,
      comment: 'Excellent silk finish and tailoring.',
      verifiedPurchase: true,
    });
    expect(validDoc.validateSync()).toBeUndefined();
    expect(validDoc.moderationStatus).toBe('PENDING');

    const badDoc = new ProductReviewModel({
      reviewId: 'REV-002',
      productId: 'EC-001',
      customerId: 'A002',
      customerDisplayName: 'Kavya',
      rating: 6,
      comment: 'Out of range rating',
    });
    expect(badDoc.validateSync()?.errors?.rating).toBeDefined();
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
