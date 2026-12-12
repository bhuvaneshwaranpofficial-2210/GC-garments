import crypto from 'crypto';

export interface B2Config {
  enabled: boolean;
  region: string;
  endpoint: string;
  bucketName: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
  signedUrlTtlSeconds: number;
  freeStorageLimitBytes: number;
  legacyFallbackEnabled: boolean;
}

export interface B2PutResult {
  objectKey: string;
  etag: string;
  sha256: string;
  bytes: number;
}

export interface B2HeadResult {
  exists: boolean;
  contentLength: number;
  contentType: string;
  etag: string;
  sha256Metadata?: string;
}

export interface B2GetResult {
  buffer: Buffer;
  contentType: string;
  contentLength: number;
  etag: string;
}

export interface B2ListedObject {
  key: string;
  size: number;
  etag: string;
  lastModified: string;
}

export interface B2ListResult {
  objects: B2ListedObject[];
  isTruncated: boolean;
  nextContinuationToken?: string;
}

export function getB2Config(): B2Config {
  const enabled = String(process.env.B2_ENABLED || 'false').trim().toLowerCase() === 'true';
  const region = String(process.env.B2_ACCOUNT_REGION || '').trim();
  const endpoint = String(process.env.B2_ENDPOINT || '').trim().replace(/\/+$/, '');
  const bucketName = String(process.env.B2_BUCKET_NAME || 'gcg-media').trim() || 'gcg-media';
  const accessKeyId = String(process.env.B2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = String(process.env.B2_SECRET_ACCESS_KEY || '').trim();
  const publicBaseUrl = String(process.env.B2_PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  const ttlParsed = parseInt(String(process.env.B2_SIGNED_URL_TTL_SECONDS || '300'), 10);
  const signedUrlTtlSeconds = Number.isFinite(ttlParsed) && ttlParsed >= 30 && ttlParsed <= 3600 ? ttlParsed : 300;
  const limitParsed = parseInt(String(process.env.B2_FREE_STORAGE_LIMIT_BYTES || '10737418240'), 10);
  const freeStorageLimitBytes =
    Number.isFinite(limitParsed) && limitParsed > 0 ? limitParsed : 10 * 1024 * 1024 * 1024;
  const legacyFallbackEnabled =
    String(process.env.B2_LEGACY_FALLBACK_ENABLED || 'true').trim().toLowerCase() !== 'false';

  return {
    enabled,
    region,
    endpoint,
    bucketName,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl,
    signedUrlTtlSeconds,
    freeStorageLimitBytes,
    legacyFallbackEnabled,
  };
}

export function isB2Enabled(): boolean {
  const cfg = getB2Config();
  return cfg.enabled && Boolean(cfg.endpoint && cfg.region && cfg.bucketName && cfg.accessKeyId && cfg.secretAccessKey);
}

export function assertB2Configured(): B2Config {
  const cfg = getB2Config();
  if (!cfg.enabled) {
    throw new Error('Backblaze B2 is disabled (B2_ENABLED is not true).');
  }
  const missing: string[] = [];
  if (!cfg.region) missing.push('B2_ACCOUNT_REGION');
  if (!cfg.endpoint) missing.push('B2_ENDPOINT');
  if (!cfg.bucketName) missing.push('B2_BUCKET_NAME');
  if (!cfg.accessKeyId) missing.push('B2_ACCESS_KEY_ID');
  if (!cfg.secretAccessKey) missing.push('B2_SECRET_ACCESS_KEY');
  if (missing.length > 0) {
    throw new Error(`Backblaze B2 configuration incomplete: missing ${missing.join(', ')}`);
  }
  return cfg;
}

export function getSanitizedB2Status() {
  const cfg = getB2Config();
  return {
    enabled: cfg.enabled,
    configured: Boolean(cfg.endpoint && cfg.region && cfg.bucketName && cfg.accessKeyId && cfg.secretAccessKey),
    active: isB2Enabled(),
    region: cfg.region || null,
    endpoint: cfg.endpoint || null,
    bucketName: cfg.bucketName,
    publicBaseUrl: cfg.publicBaseUrl || null,
    signedUrlTtlSeconds: cfg.signedUrlTtlSeconds,
    freeStorageLimitBytes: cfg.freeStorageLimitBytes,
    legacyFallbackEnabled: cfg.legacyFallbackEnabled,
    credentialsPresent: {
      accessKeyId: Boolean(cfg.accessKeyId),
      secretAccessKey: Boolean(cfg.secretAccessKey),
    },
  };
}

export function validateB2ObjectKey(rawKey: string): string {
  const key = String(rawKey || '').trim().replace(/\\/g, '/');
  if (
    !key ||
    key.startsWith('/') ||
    key.endsWith('/') ||
    /^[a-zA-Z]:/.test(key) ||
    key.includes('..') ||
    key.includes('//') ||
    /[\x00-\x1f\x7f]/.test(key)
  ) {
    throw new Error(`Invalid B2 object key rejected: "${key}"`);
  }
  const segments = key.split('/');
  if (segments.some((s) => !s || s === '.' || s === '..')) {
    throw new Error(`Invalid B2 object key segment rejected: "${key}"`);
  }
  return key;
}

export function buildB2ObjectKey(params: {
  category: string;
  fileId: string;
  ext: string;
  subCategory?: string;
  orderId?: string;
  garmentItemId?: string;
  customerId?: string;
}): string {
  const safeId = String(params.fileId || '').replace(/[^a-zA-Z0-9._-]/g, '_');
  const safeExt = String(params.ext || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
  const safeSub = String(params.subCategory || 'general')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-') || 'general';
  const cat = String(params.category || 'ORDER_REFERENCE').toUpperCase();

  let rawKey: string;
  if (cat === 'CATALOG_PRODUCT') {
    rawKey = `products/${safeSub}/${safeId}.${safeExt}`;
  } else if (cat === 'MEASUREMENT_REFERENCE') {
    rawKey = `measurement-reference/${safeSub}/${safeId}.${safeExt}`;
  } else if (cat === 'ORDER_REFERENCE') {
    const safeOrder = String(params.orderId || 'unassigned').replace(/[^a-zA-Z0-9_-]/g, '_') || 'unassigned';
    const safeGarment = String(params.garmentItemId || 'general').replace(/[^a-zA-Z0-9_-]/g, '_') || 'general';
    rawKey = `orders/${safeOrder}/${safeGarment}/${safeId}.${safeExt}`;
  } else if (cat === 'CUSTOMER_UPLOAD' || cat === 'ATTACHMENT') {
    const safeCust = String(params.customerId || 'unassigned').replace(/[^a-zA-Z0-9_-]/g, '_') || 'unassigned';
    rawKey = `customers/${safeCust}/${safeId}.${safeExt}`;
  } else if (
    ['HERO_BANNER', 'PROMO_BANNER', 'EDITORIAL', 'COLLECTION_COVER', 'CATEGORY_BANNER', 'BRAND_ASSET'].includes(cat)
  ) {
    const folderMap: Record<string, string> = {
      HERO_BANNER: 'hero',
      PROMO_BANNER: 'promotions',
      EDITORIAL: 'editorial',
      COLLECTION_COVER: 'collections',
      CATEGORY_BANNER: 'categories',
      BRAND_ASSET: 'brand',
    };
    rawKey = `approved-marketing/${folderMap[cat] || 'general'}/${safeId}.${safeExt}`;
  } else {
    const folder = cat === 'DESIGN_STUDIO' ? 'design-studio' : 'inventory-references';
    rawKey = `internal/${folder}/${safeId}.${safeExt}`;
  }

  return validateB2ObjectKey(rawKey);
}

function encodeS3KeyPath(objectKey: string): string {
  return validateB2ObjectKey(objectKey)
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function deriveSigningKey(secretAccessKey: string, dateStamp: string, region: string, service = 's3'): Buffer {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

function formatAmzDates(now = new Date()): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

export function signAwsV4Headers(params: {
  method: string;
  url: URL;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  payloadHash: string;
  extraHeaders?: Record<string, string>;
  now?: Date;
}): Record<string, string> {
  const { amzDate, dateStamp } = formatAmzDates(params.now);
  const headers: Record<string, string> = {
    host: params.url.host,
    'x-amz-content-sha256': params.payloadHash,
    'x-amz-date': amzDate,
  };
  if (params.extraHeaders) {
    for (const [k, v] of Object.entries(params.extraHeaders)) {
      headers[k.toLowerCase()] = String(v).trim();
    }
  }

  const sortedHeaderKeys = Object.keys(headers).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headers[k]}\n`).join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const queryPairs: Array<[string, string]> = [];
  params.url.searchParams.forEach((v, k) => {
    queryPairs.push([encodeRfc3986(k), encodeRfc3986(v)]);
  });
  queryPairs.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));
  const canonicalQuery = queryPairs.map(([k, v]) => `${k}=${v}`).join('&');

  const canonicalRequest = [
    params.method.toUpperCase(),
    params.url.pathname,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    params.payloadHash,
  ].join('\n');

  const scope = `${dateStamp}/${params.region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const signingKey = deriveSigningKey(params.secretAccessKey, dateStamp, params.region, 's3');
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex');

  return {
    ...headers,
    Authorization: `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

export function createB2PresignedGetUrl(objectKey: string, ttlSeconds?: number, now = new Date()): string {
  const cfg = assertB2Configured();
  const safeKey = encodeS3KeyPath(objectKey);
  const ttl = Math.max(30, Math.min(3600, Math.floor(ttlSeconds ?? cfg.signedUrlTtlSeconds)));
  const { amzDate, dateStamp } = formatAmzDates(now);
  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;

  const url = new URL(`${cfg.endpoint}/${cfg.bucketName}/${safeKey}`);
  const queryParams: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${cfg.accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(ttl),
    'X-Amz-SignedHeaders': 'host',
  };

  const sortedQuery = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k])}`)
    .join('&');

  const canonicalRequest = [
    'GET',
    url.pathname,
    sortedQuery,
    `host:${url.host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const signingKey = deriveSigningKey(cfg.secretAccessKey, dateStamp, cfg.region, 's3');
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex');

  return `${url.origin}${url.pathname}?${sortedQuery}&X-Amz-Signature=${signature}`;
}

export async function b2PutObject(
  objectKey: string,
  buffer: Buffer,
  contentType: string,
  metadata: Record<string, string> = {}
): Promise<B2PutResult> {
  const cfg = assertB2Configured();
  const safeKey = validateB2ObjectKey(objectKey);
  const url = new URL(`${cfg.endpoint}/${cfg.bucketName}/${encodeS3KeyPath(safeKey)}`);
  const sha256 = sha256Hex(buffer);
  const contentMd5 = crypto.createHash('md5').update(buffer).digest('base64');

  const extraHeaders: Record<string, string> = {
    'content-type': contentType,
    'content-length': String(buffer.length),
    'content-md5': contentMd5,
    'x-amz-meta-sha256': sha256,
  };
  for (const [k, v] of Object.entries(metadata)) {
    const cleanMetaKey = k.toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (cleanMetaKey) {
      extraHeaders[`x-amz-meta-${cleanMetaKey}`] = String(v).slice(0, 256);
    }
  }

  const headers = signAwsV4Headers({
    method: 'PUT',
    url,
    region: cfg.region,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    payloadHash: sha256,
    extraHeaders,
  });

  const res = await fetch(url.toString(), {
    method: 'PUT',
    headers,
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Backblaze B2 PutObject failed (${res.status}): ${text.slice(0, 200)}`);
  }

  const etag = String(res.headers.get('etag') || '').replace(/"/g, '');
  return {
    objectKey: safeKey,
    etag,
    sha256,
    bytes: buffer.length,
  };
}

export async function b2HeadObject(objectKey: string): Promise<B2HeadResult> {
  const cfg = assertB2Configured();
  const safeKey = validateB2ObjectKey(objectKey);
  const url = new URL(`${cfg.endpoint}/${cfg.bucketName}/${encodeS3KeyPath(safeKey)}`);
  const emptyHash = sha256Hex('');

  const headers = signAwsV4Headers({
    method: 'HEAD',
    url,
    region: cfg.region,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    payloadHash: emptyHash,
  });

  const res = await fetch(url.toString(), { method: 'HEAD', headers });
  if (res.status === 404) {
    return { exists: false, contentLength: 0, contentType: '', etag: '' };
  }
  if (!res.ok) {
    throw new Error(`Backblaze B2 HeadObject failed (${res.status})`);
  }

  return {
    exists: true,
    contentLength: parseInt(String(res.headers.get('content-length') || '0'), 10) || 0,
    contentType: String(res.headers.get('content-type') || 'application/octet-stream'),
    etag: String(res.headers.get('etag') || '').replace(/"/g, ''),
    sha256Metadata: res.headers.get('x-amz-meta-sha256') || undefined,
  };
}

export async function b2GetObject(objectKey: string): Promise<B2GetResult | null> {
  const cfg = assertB2Configured();
  const safeKey = validateB2ObjectKey(objectKey);
  const url = new URL(`${cfg.endpoint}/${cfg.bucketName}/${encodeS3KeyPath(safeKey)}`);
  const emptyHash = sha256Hex('');

  const headers = signAwsV4Headers({
    method: 'GET',
    url,
    region: cfg.region,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    payloadHash: emptyHash,
  });

  const res = await fetch(url.toString(), { method: 'GET', headers });
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Backblaze B2 GetObject failed (${res.status}): ${text.slice(0, 200)}`);
  }

  const ab = await res.arrayBuffer();
  const buffer = Buffer.from(ab);
  return {
    buffer,
    contentType: String(res.headers.get('content-type') || 'application/octet-stream'),
    contentLength: buffer.length,
    etag: String(res.headers.get('etag') || '').replace(/"/g, ''),
  };
}

export async function b2DeleteObject(objectKey: string): Promise<boolean> {
  const cfg = assertB2Configured();
  const safeKey = validateB2ObjectKey(objectKey);
  const url = new URL(`${cfg.endpoint}/${cfg.bucketName}/${encodeS3KeyPath(safeKey)}`);
  const emptyHash = sha256Hex('');

  const headers = signAwsV4Headers({
    method: 'DELETE',
    url,
    region: cfg.region,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    payloadHash: emptyHash,
  });

  const res = await fetch(url.toString(), { method: 'DELETE', headers });
  if (res.status === 404) return false;
  if (!res.ok && res.status !== 204) {
    const text = await res.text().catch(() => '');
    throw new Error(`Backblaze B2 DeleteObject failed (${res.status}): ${text.slice(0, 200)}`);
  }
  return true;
}

function extractXmlTag(xmlBlock: string, tag: string): string {
  const m = xmlBlock.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i'));
  return m ? m[1].trim() : '';
}

export async function b2ListObjects(prefix = '', continuationToken?: string): Promise<B2ListResult> {
  const cfg = assertB2Configured();
  const url = new URL(`${cfg.endpoint}/${cfg.bucketName}`);
  url.searchParams.set('list-type', '2');
  if (prefix) url.searchParams.set('prefix', prefix);
  if (continuationToken) url.searchParams.set('continuation-token', continuationToken);

  const emptyHash = sha256Hex('');
  const headers = signAwsV4Headers({
    method: 'GET',
    url,
    region: cfg.region,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    payloadHash: emptyHash,
  });

  const res = await fetch(url.toString(), { method: 'GET', headers });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Backblaze B2 ListObjectsV2 failed (${res.status}): ${text.slice(0, 200)}`);
  }

  const xml = await res.text();
  const objects: B2ListedObject[] = [];
  const contentsRegex = /<Contents>([\s\S]*?)<\/Contents>/gi;
  let match: RegExpExecArray | null;
  while ((match = contentsRegex.exec(xml)) !== null) {
    const block = match[1];
    objects.push({
      key: extractXmlTag(block, 'Key'),
      size: parseInt(extractXmlTag(block, 'Size') || '0', 10) || 0,
      etag: extractXmlTag(block, 'ETag').replace(/"/g, ''),
      lastModified: extractXmlTag(block, 'LastModified'),
    });
  }

  const isTruncated = extractXmlTag(xml, 'IsTruncated').toLowerCase() === 'true';
  const nextContinuationToken = extractXmlTag(xml, 'NextContinuationToken') || undefined;

  return { objects, isTruncated, nextContinuationToken };
}
