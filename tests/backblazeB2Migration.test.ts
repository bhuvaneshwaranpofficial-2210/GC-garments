import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'http';
import crypto from 'crypto';
import {
  b2PutObject,
  b2HeadObject,
  b2GetObject,
  b2DeleteObject,
  b2ListObjects,
  buildB2ObjectKey,
  validateB2ObjectKey,
  createB2PresignedGetUrl,
  getSanitizedB2Status,
} from '../server/services/backblazeB2Client';
import {
  detectImageMimeFromBytes,
  MAX_MEDIA_FILE_SIZE_BYTES,
} from '../server/services/mediaStorageService';
import { evaluateB2UsageAlert } from '../server/services/b2StorageMonitorService';
import { buildLocalImageInventory } from '../scripts/migrateMediaToB2';

const SAMPLE_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

describe('Backblaze B2 Media Storage Migration & Security', () => {
  let server: http.Server;
  let baseUrl = '';
  const storedObjects = new Map<string, { body: Buffer; contentType: string; etag: string; sha256Meta: string }>();
  const prevEnv: Record<string, string | undefined> = {};

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const parsed = new URL(req.url || '/', 'http://127.0.0.1');
      // ListObjectsV2: GET /<bucket>?list-type=2
      if (req.method === 'GET' && parsed.searchParams.get('list-type') === '2') {
        const prefix = parsed.searchParams.get('prefix') || '';
        const bucketPrefix = '/gcg-media/';
        const rows: string[] = [];
        for (const [fullPath, obj] of storedObjects.entries()) {
          const key = fullPath.startsWith(bucketPrefix) ? fullPath.slice(bucketPrefix.length) : fullPath;
          if (!prefix || key.startsWith(prefix)) {
            rows.push(
              `<Contents><Key>${key}</Key><Size>${obj.body.length}</Size><ETag>"${obj.etag}"</ETag><LastModified>2026-12-09T00:00:00.000Z</LastModified></Contents>`
            );
          }
        }
        res.writeHead(200, { 'Content-Type': 'application/xml' });
        res.end(`<ListBucketResult><IsTruncated>false</IsTruncated>${rows.join('')}</ListBucketResult>`);
        return;
      }

      const key = decodeURIComponent(parsed.pathname);
      // Presigned URL expiry simulation
      const amzExpires = parsed.searchParams.get('X-Amz-Expires');
      if (amzExpires && parsed.searchParams.get('X-Amz-Date') === '20200101T000000Z') {
        res.writeHead(403, { 'Content-Type': 'application/xml' });
        res.end('<Error><Code>AccessDenied</Code><Message>Request has expired</Message></Error>');
        return;
      }

      if (req.method === 'PUT') {
        const auth = String(req.headers.authorization || '');
        if (!auth.startsWith('AWS4-HMAC-SHA256 ')) {
          res.writeHead(403);
          res.end('Missing SigV4');
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          const body = Buffer.concat(chunks);
          const etag = crypto.createHash('md5').update(body).digest('hex');
          storedObjects.set(key, {
            body,
            contentType: String(req.headers['content-type'] || 'application/octet-stream'),
            etag,
            sha256Meta: String(req.headers['x-amz-meta-sha256'] || ''),
          });
          res.writeHead(200, { ETag: `"${etag}"` });
          res.end();
        });
        return;
      }

      if (req.method === 'HEAD') {
        const found = storedObjects.get(key);
        if (!found) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, {
          'Content-Length': String(found.body.length),
          'Content-Type': found.contentType,
          ETag: `"${found.etag}"`,
          'x-amz-meta-sha256': found.sha256Meta,
        });
        res.end();
        return;
      }

      if (req.method === 'GET') {
        const found = storedObjects.get(key);
        if (!found) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, {
          'Content-Length': String(found.body.length),
          'Content-Type': found.contentType,
          ETag: `"${found.etag}"`,
        });
        res.end(found.body);
        return;
      }

      if (req.method === 'DELETE') {
        const existed = storedObjects.delete(key);
        res.writeHead(existed ? 204 : 404);
        res.end();
        return;
      }

      res.writeHead(405);
      res.end();
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;

    for (const k of [
      'B2_ENABLED',
      'B2_ACCOUNT_REGION',
      'B2_ENDPOINT',
      'B2_BUCKET_NAME',
      'B2_ACCESS_KEY_ID',
      'B2_SECRET_ACCESS_KEY',
    ]) {
      prevEnv[k] = process.env[k];
    }

    process.env.B2_ENABLED = 'true';
    process.env.B2_ACCOUNT_REGION = 'us-west-004';
    process.env.B2_ENDPOINT = baseUrl;
    process.env.B2_BUCKET_NAME = 'gcg-media';
    process.env.B2_ACCESS_KEY_ID = 'test-key-id-001';
    process.env.B2_SECRET_ACCESS_KEY = 'test-secret-key-001-do-not-leak';
  });

  afterAll(async () => {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('1. Authenticated PutObject, HeadObject, GetObject, ListObjectsV2, DeleteObject & SHA-256 round-trip', async () => {
    const key = buildB2ObjectKey({
      category: 'ORDER_REFERENCE',
      fileId: 'MED-TEST-001',
      ext: 'png',
      orderId: 'ORD-1001',
      garmentItemId: 'top_kurti',
    });
    expect(key).toBe('orders/ORD-1001/top_kurti/MED-TEST-001.png');

    const expectedSha = crypto.createHash('sha256').update(SAMPLE_PNG).digest('hex');
    const putRes = await b2PutObject(key, SAMPLE_PNG, 'image/png', { fileid: 'MED-TEST-001' });
    expect(putRes.sha256).toBe(expectedSha);
    expect(putRes.bytes).toBe(SAMPLE_PNG.length);

    const headRes = await b2HeadObject(key);
    expect(headRes.exists).toBe(true);
    expect(headRes.contentLength).toBe(SAMPLE_PNG.length);
    expect(headRes.sha256Metadata).toBe(expectedSha);

    const getRes = await b2GetObject(key);
    expect(getRes).not.toBeNull();
    expect(crypto.createHash('sha256').update(getRes!.buffer).digest('hex')).toBe(expectedSha);

    const listRes = await b2ListObjects('orders/ORD-1001/');
    expect(listRes.objects.map((o) => o.key)).toContain(key);

    const deleted = await b2DeleteObject(key);
    expect(deleted).toBe(true);
    const headAfter = await b2HeadObject(key);
    expect(headAfter.exists).toBe(false);
  });

  it('2. Presigned GET URL generation works for valid TTL and rejects expired timestamps', async () => {
    const key = buildB2ObjectKey({
      category: 'CUSTOMER_UPLOAD',
      fileId: 'MED-CUST-99',
      ext: 'png',
      customerId: 'GCG-841',
    });
    expect(key).toBe('customers/GCG-841/MED-CUST-99.png');

    await b2PutObject(key, SAMPLE_PNG, 'image/png');

    const signedUrl = createB2PresignedGetUrl(key, 120);
    expect(signedUrl).toContain('X-Amz-Algorithm=AWS4-HMAC-SHA256');
    expect(signedUrl).toContain('X-Amz-Expires=120');
    expect(signedUrl).toContain('X-Amz-Signature=');

    const validFetch = await fetch(signedUrl);
    expect(validFetch.status).toBe(200);

    const expiredUrl = createB2PresignedGetUrl(key, 120, new Date('2020-01-01T00:00:00Z'));
    const expiredFetch = await fetch(expiredUrl);
    expect(expiredFetch.status).toBe(403);
  });

  it('3. Security: rejects tampered object keys, spoofed MIME types, oversized payloads, and never leaks credentials', () => {
    expect(() => validateB2ObjectKey('../secret.png')).toThrow();
    expect(() => validateB2ObjectKey('/etc/passwd')).toThrow();
    expect(() => validateB2ObjectKey('orders//bad.png')).toThrow();
    expect(() => validateB2ObjectKey('C:\\windows\\win.ini')).toThrow();

    const spoofedHtml = Buffer.from('<script>alert(1)</script>', 'utf8');
    expect(detectImageMimeFromBytes(spoofedHtml)).toBeNull();
    expect(detectImageMimeFromBytes(SAMPLE_PNG)).toBe('image/png');
    expect(MAX_MEDIA_FILE_SIZE_BYTES).toBe(15 * 1024 * 1024);

    const sanitized = getSanitizedB2Status();
    const serialized = JSON.stringify(sanitized);
    expect(serialized).not.toContain('test-key-id-001');
    expect(serialized).not.toContain('test-secret-key-001-do-not-leak');
    expect(sanitized.credentialsPresent).toEqual({ accessKeyId: true, secretAccessKey: true });
  });

  it('4. Storage monitor: evaluates OK, WARNING (>=80%), and ALERT (>=100%) without auto-upgrading', () => {
    const tenGb = 10 * 1024 * 1024 * 1024;
    expect(evaluateB2UsageAlert(2 * 1024 * 1024 * 1024, tenGb).alertLevel).toBe('OK');
    expect(evaluateB2UsageAlert(8.5 * 1024 * 1024 * 1024, tenGb).alertLevel).toBe('WARNING');
    const over = evaluateB2UsageAlert(12 * 1024 * 1024 * 1024, tenGb);
    expect(over.alertLevel).toBe('ALERT');
    expect(over.alertMessage).toContain('paid upgrades are never auto-enabled');
  });

  it('5. Local image inventory detects exact SHA-256 duplicates across .local_private_media and public/', () => {
    const inv = buildLocalImageInventory();
    expect(inv.totalFiles).toBe(134);
    expect(inv.uniqueContentFiles).toBe(77);
    expect(inv.duplicateFileCount).toBe(57);
  });
});
