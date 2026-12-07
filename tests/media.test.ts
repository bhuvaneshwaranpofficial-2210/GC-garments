import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { app } from '../server/index';
import { signAuthToken } from '../server/middleware/auth';
import { detectImageMimeFromBytes, resolveMediaStorageRoot } from '../server/services/mediaStorageService';

describe('Order Reference Image — Binary Validation & Security', () => {
  const staffToken = signAuthToken({
    userId: 'USR-FD-01',
    username: 'frontdesk',
    fullName: 'Front Desk Staff',
    role: 'FRONT_DESK',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });

  const customerToken = signAuthToken({
    userId: 'USR-CUST-01',
    username: '9999999999',
    fullName: 'Customer A',
    role: 'CUSTOMER',
    branchIds: [],
    customerId: 'A001',
    tokenVersion: 1,
  });

  it('detects valid JPEG, PNG, and WEBP magic bytes and rejects invalid payloads', () => {
    const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const webpBuf = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'ascii');
    const fakeSvgBuf = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'utf8');

    expect(detectImageMimeFromBytes(jpegBuf)).toBe('image/jpeg');
    expect(detectImageMimeFromBytes(pngBuf)).toBe('image/png');
    expect(detectImageMimeFromBytes(webpBuf)).toBe('image/webp');
    expect(detectImageMimeFromBytes(fakeSvgBuf)).toBeNull();
  });

  it('rejects unauthenticated access to /api/media routes in test mode', async () => {
    const metaRes = await request(app).get('/api/media/MED-TEST-001/meta');
    expect(metaRes.status).toBe(401);

    const orderRes = await request(app).get('/api/media/order/ORD-001');
    expect(orderRes.status).toBe(401);
  });

  it('rejects CUSTOMER role from uploading order reference images', async () => {
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const res = await request(app)
      .post('/api/media/order-reference')
      .set('Authorization', `Bearer ${customerToken}`)
      .attach('image', pngBuf, { filename: 'test.png', contentType: 'image/png' });
    expect(res.status).toBe(403);
  });

  it('allows authenticated FRONT_DESK staff past auth/RBAC checks (503 when DB offline in unit test)', async () => {
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const res = await request(app)
      .post('/api/media/order-reference')
      .set('Authorization', `Bearer ${staffToken}`)
      .attach('image', pngBuf, { filename: 'blouse-ref.png', contentType: 'image/png' });
    // In unit tests without live Atlas initMongo, route reaches DB guard (503) rather than 401/403
    expect([201, 503]).toContain(res.status);
  });

  it('auto-resolves persistent private_media outside Hostinger hbuilds when MEDIA_STORAGE_ROOT is unset', () => {
    const prevEnv = process.env.MEDIA_STORAGE_ROOT;
    const cwdSpy = vi
      .spyOn(process, 'cwd')
      .mockReturnValue('/home/u728224207/domains/girirajcitygarments.com/hbuilds/versions/01a24f05/nodejs');
    try {
      delete process.env.MEDIA_STORAGE_ROOT;
      const resolved = resolveMediaStorageRoot().replace(/\\/g, '/');
      expect(resolved).toContain('girirajcitygarments.com/private_media');
      expect(resolved).not.toContain('/hbuilds');

      process.env.MEDIA_STORAGE_ROOT = '/home/u728224207/domains/girirajcitygarments.com/hbuilds/versions/abc/nodejs/.local_private_media';
      expect(() => resolveMediaStorageRoot()).toThrow(/Unsafe MEDIA_STORAGE_ROOT/);
    } finally {
      cwdSpy.mockRestore();
      if (prevEnv === undefined) delete process.env.MEDIA_STORAGE_ROOT;
      else process.env.MEDIA_STORAGE_ROOT = prevEnv;
    }
  });
});
