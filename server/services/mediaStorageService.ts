import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getPrisma } from '../prisma';
import {
  isB2Enabled,
  getB2Config,
  buildB2ObjectKey,
  b2PutObject,
  b2HeadObject,
  b2GetObject,
  b2DeleteObject,
  createB2PresignedGetUrl,
} from './backblazeB2Client';
import { recordB2Operation } from './b2StorageMonitorService';

export const MAX_MEDIA_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB max

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export type MediaCategoryType =
  | 'ORDER_REFERENCE'
  | 'CATALOG_PRODUCT'
  | 'DESIGN_STUDIO'
  | 'ATTACHMENT'
  | 'HERO_BANNER'
  | 'CATEGORY_BANNER'
  | 'COLLECTION_COVER'
  | 'PROMO_BANNER'
  | 'EDITORIAL'
  | 'BRAND_ASSET'
  | 'INVENTORY_REFERENCE';

export const PUBLIC_MEDIA_CATEGORIES: ReadonlySet<string> = new Set([
  'CATALOG_PRODUCT',
  'HERO_BANNER',
  'CATEGORY_BANNER',
  'COLLECTION_COVER',
  'PROMO_BANNER',
  'EDITORIAL',
  'BRAND_ASSET',
]);

const CATEGORY_SUBFOLDER: Record<MediaCategoryType, string> = {
  CATALOG_PRODUCT: 'products',
  CATEGORY_BANNER: 'categories',
  HERO_BANNER: 'hero',
  COLLECTION_COVER: 'collections',
  PROMO_BANNER: 'promotions',
  EDITORIAL: 'editorial',
  BRAND_ASSET: 'brand',
  ORDER_REFERENCE: 'customer_references',
  DESIGN_STUDIO: 'design_studio',
  ATTACHMENT: 'attachments',
  INVENTORY_REFERENCE: 'inventory_references',
};

/**
 * Resolves the persistent filesystem root for media binaries.
 * Refuses deployment-managed paths (hbuilds, public_html) in production.
 */
export function resolveMediaStorageRoot(): string {
  const configured = (process.env.MEDIA_STORAGE_ROOT || '').trim();
  const cwdNorm = process.cwd().replace(/\\/g, '/');
  const hbuildsIdx = cwdNorm.toLowerCase().indexOf('/hbuilds');
  const publicHtmlIdx = cwdNorm.toLowerCase().indexOf('/public_html');
  const cutIdx = hbuildsIdx >= 0 ? hbuildsIdx : publicHtmlIdx;
  const fallbackLocal =
    cutIdx > 0
      ? path.resolve(cwdNorm.slice(0, cutIdx), 'private_media')
      : path.resolve(process.cwd(), '.local_private_media');

  const root = configured ? path.resolve(configured) : fallbackLocal;
  const normalized = root.replace(/\\/g, '/').toLowerCase();

  if (
    normalized.includes('/hbuilds/') ||
    normalized.endsWith('/hbuilds') ||
    normalized.includes('/public_html/') ||
    normalized.endsWith('/public_html')
  ) {
    throw new Error(
      `Unsafe MEDIA_STORAGE_ROOT "${root}": deployment-managed directories (hbuilds, public_html) are forbidden.`
    );
  }
  return root;
}

/**
 * Resolves a relative fileKey strictly inside MEDIA_STORAGE_ROOT, blocking path traversal.
 */
export function resolveSafeMediaPath(fileKey: string): string {
  const root = resolveMediaStorageRoot();
  const rawKey = String(fileKey || '').trim().replace(/\\/g, '/');
  if (!rawKey || rawKey.startsWith('/') || /^[a-zA-Z]:/.test(rawKey) || rawKey.includes('..')) {
    throw new Error('Invalid media fileKey: path traversal rejected.');
  }
  const target = path.resolve(root, rawKey);
  const rootWithSep = root.endsWith(path.sep) ? root : root + path.sep;
  if (!target.startsWith(rootWithSep)) {
    throw new Error('Invalid media fileKey: resolved path escapes MEDIA_STORAGE_ROOT.');
  }
  return target;
}

/**
 * Validates actual file magic bytes so spoofed MIME types or non-image payloads (SVG/HTML/PHP/JS/EXE) are rejected.
 */
export function detectImageMimeFromBytes(buffer: Buffer): AllowedImageMime | null {
  if (!buffer || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function mimeToExtension(mime: AllowedImageMime): 'jpg' | 'png' | 'webp' {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

export function buildMediaFileKey(category: MediaCategoryType, fileId: string, mime: AllowedImageMime, date = new Date()): string {
  const folder = CATEGORY_SUBFOLDER[category] || 'attachments';
  const yyyy = String(date.getUTCFullYear());
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const ext = mimeToExtension(mime);
  return `${folder}/${yyyy}/${mm}/${fileId}.${ext}`;
}

export interface SaveMediaInput {
  buffer: Buffer;
  originalFilename: string;
  declaredMimeType?: string;
  uploadedBy: string;
  branchId?: string;
  orderId?: string;
  garmentItemId?: string;
  garmentType?: string;
  customerId?: string;
  category?: MediaCategoryType;
  title?: string;
  altText?: string;
  notes?: string;
  tags?: string[];
  usageRefs?: string[];
  width?: number;
  height?: number;
  fileIdOverride?: string;
  uploadedAtOverride?: Date;
}

export interface MediaMetadataDTO {
  fileId: string;
  fileKey?: string;
  url: string;
  originalFilename: string;
  mimeType: AllowedImageMime;
  fileSize: number;
  checksum: string;
  storageType: string;
  visibility?: 'PUBLIC' | 'PRIVATE';
  version?: number;
  uploadedAt: string;
  uploadedBy: string;
  branchId: string;
  orderId: string;
  garmentItemId: string;
  garmentType: string;
  customerId: string;
  category: MediaCategoryType;
  title: string;
  altText: string;
  notes: string;
  tags: string[];
  usageRefs: string[];
  width?: number;
  height?: number;
}

export function toMediaDTO(doc: any): MediaMetadataDTO {
  const version = Number(doc.version || 1);
  return {
    fileId: doc.fileId,
    fileKey: doc.fileKey || '',
    url: `/api/media/${encodeURIComponent(doc.fileId)}${version > 1 ? `?v=${version}` : ''}`,
    originalFilename: doc.originalFilename,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    checksum: doc.checksum,
    storageType: doc.storageType || 'FILESYSTEM',
    visibility: doc.visibility,
    version,
    uploadedAt: doc.uploadedAt ? new Date(doc.uploadedAt).toISOString() : new Date().toISOString(),
    uploadedBy: doc.uploadedBy || 'SYSTEM',
    branchId: doc.branchId || 'BR-001',
    orderId: doc.legacyOrderId || doc.orderId || '',
    garmentItemId: doc.garmentItemId || '',
    garmentType: doc.garmentType || '',
    customerId: doc.legacyCustomerId || doc.customerId || '',
    category: (doc.category || 'ORDER_REFERENCE') as MediaCategoryType,
    title: doc.title || '',
    altText: doc.altText || doc.title || '',
    notes: doc.notes || '',
    tags: Array.isArray(doc.tagsJson) ? doc.tagsJson : Array.isArray(doc.tags) ? doc.tags : [],
    usageRefs: Array.isArray(doc.usageRefsJson) ? doc.usageRefsJson : Array.isArray(doc.usageRefs) ? doc.usageRefs : [],
    width: doc.width ?? undefined,
    height: doc.height ?? undefined,
  };
}

/**
 * Writes binary atomically (0750 dirs, 0640 file via temp+rename) and verifies size & SHA-256.
 */
export function writeMediaBinaryAtomic(fileKey: string, buffer: Buffer, expectedChecksum: string): string {
  const destPath = resolveSafeMediaPath(fileKey);
  const destDir = path.dirname(destPath);
  fs.mkdirSync(destDir, { recursive: true, mode: 0o750 });

  const tmpPath = `${destPath}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
  try {
    fs.writeFileSync(tmpPath, buffer, { mode: 0o640 });
    fs.renameSync(tmpPath, destPath);
    try {
      fs.chmodSync(destPath, 0o640);
    } catch {
      // chmod may be a no-op on Windows NTFS
    }

    const written = fs.readFileSync(destPath);
    const writtenHash = crypto.createHash('sha256').update(written).digest('hex');
    if (written.length !== buffer.length || writtenHash !== expectedChecksum) {
      throw new Error('Post-write binary size or SHA-256 verification failed.');
    }
    return destPath;
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup error
    }
    throw err;
  }
}

export async function findExistingAssetByChecksum(checksum: string, storageType?: string) {
  const prisma = getPrisma();
  return prisma.mediaAsset.findFirst({
    where: {
      checksum,
      isDeleted: false,
      ...(storageType ? { storageType } : {}),
    },
  });
}

export async function saveBinaryImageToStorage(input: SaveMediaInput): Promise<MediaMetadataDTO> {
  if (!input.buffer || input.buffer.length === 0) {
    throw new Error('Uploaded image file is empty');
  }
  if (input.buffer.length > MAX_MEDIA_FILE_SIZE_BYTES) {
    throw new Error('Image exceeds maximum allowed size of 15 MB');
  }

  const detectedMime = detectImageMimeFromBytes(input.buffer);
  if (!detectedMime) {
    throw new Error('Invalid image file content. Only valid JPG/JPEG, PNG, and WEBP images are allowed.');
  }

  const checksum = crypto.createHash('sha256').update(input.buffer).digest('hex');
  const fileId = input.fileIdOverride || `MED-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const sanitizedFilename = String(input.originalFilename || `image.${mimeToExtension(detectedMime)}`)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);

  const category: MediaCategoryType = input.category || 'ORDER_REFERENCE';
  const visibility = PUBLIC_MEDIA_CATEGORIES.has(category) ? 'PUBLIC' : 'PRIVATE';
  const uploadedAt = input.uploadedAtOverride || new Date();
  const useB2 = isB2Enabled();

  let fileKey = buildMediaFileKey(category, fileId, detectedMime, uploadedAt);
  let storageType = 'FILESYSTEM';
  let destPath: string | null = null;

  if (useB2) {
    const ext = mimeToExtension(detectedMime);
    fileKey = buildB2ObjectKey({
      category,
      fileId,
      ext,
      orderId: input.orderId,
      garmentItemId: input.garmentItemId,
      customerId: input.customerId,
    });
    await b2PutObject(fileKey, input.buffer, detectedMime, {
      fileid: fileId,
      category,
    });
    recordB2Operation('upload', input.buffer.length);

    const head = await b2HeadObject(fileKey);
    recordB2Operation('head');
    if (!head.exists || head.contentLength !== input.buffer.length) {
      await b2DeleteObject(fileKey).catch(() => {});
      throw new Error('Backblaze B2 post-upload object verification failed.');
    }
    storageType = 'BACKBLAZE_B2';
  } else {
    destPath = writeMediaBinaryAtomic(fileKey, input.buffer, checksum);
  }

  try {
    const prisma = getPrisma();
    const created = await prisma.mediaAsset.create({
      data: {
        fileId,
        fileKey,
        originalFilename: sanitizedFilename,
        mimeType: detectedMime,
        fileSize: input.buffer.length,
        checksum,
        storageType,
        width: input.width ?? null,
        height: input.height ?? null,
        category,
        title: input.title || '',
        altText: input.altText || input.title || '',
        notes: input.notes || '',
        tagsJson: Array.isArray(input.tags) ? input.tags : [],
        usageRefsJson: Array.isArray(input.usageRefs) ? input.usageRefs : [],
        visibility,
        version: 1,
        branchId: input.branchId || 'BR-001',
        uploadedBy: input.uploadedBy || 'SYSTEM',
        legacyOrderId: input.orderId || '',
        legacyCustomerId: input.customerId || '',
        legacyProductId: '',
        isDeleted: false,
        uploadedAt,
      },
    });
    return toMediaDTO(created);
  } catch (dbErr) {
    // Clean up orphaned binary if DB insert fails
    if (useB2) {
      await b2DeleteObject(fileKey).catch(() => {});
      recordB2Operation('delete');
    } else if (destPath) {
      try {
        if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
      } catch {
        // ignore
      }
    }
    throw dbErr;
  }
}

export async function getMediaBinaryFromStorage(fileId: string): Promise<{
  meta: MediaMetadataDTO;
  buffer: Buffer;
} | null> {
  const prisma = getPrisma();
  const doc = await prisma.mediaAsset.findFirst({
    where: { fileId, isDeleted: false },
  });
  if (!doc) return null;

  const cfg = getB2Config();
  if (doc.storageType === 'BACKBLAZE_B2' && isB2Enabled()) {
    const b2Obj = await b2GetObject(doc.fileKey);
    if (b2Obj) {
      recordB2Operation('download', b2Obj.buffer.length);
      return { meta: toMediaDTO(doc), buffer: b2Obj.buffer };
    }
    if (!cfg.legacyFallbackEnabled) {
      return null;
    }
  }

  try {
    const fullPath = resolveSafeMediaPath(doc.fileKey);
    if (!fs.existsSync(fullPath)) {
      return null;
    }
    const buffer = fs.readFileSync(fullPath);
    return { meta: toMediaDTO(doc), buffer };
  } catch {
    return null;
  }
}

export async function getAuthorizedMediaAccessUrl(fileId: string): Promise<{
  url: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  storageProvider: string;
  expiresAt: string | null;
  meta: MediaMetadataDTO;
} | null> {
  const prisma = getPrisma();
  const doc = await prisma.mediaAsset.findFirst({
    where: { fileId, isDeleted: false },
  });
  if (!doc) return null;

  const meta = toMediaDTO(doc);
  const visibility: 'PUBLIC' | 'PRIVATE' = PUBLIC_MEDIA_CATEGORIES.has(doc.category) ? 'PUBLIC' : 'PRIVATE';
  const cfg = getB2Config();

  if (doc.storageType === 'BACKBLAZE_B2' && isB2Enabled()) {
    if (visibility === 'PUBLIC' && cfg.publicBaseUrl) {
      return {
        url: `${cfg.publicBaseUrl}/${doc.fileKey}`,
        visibility,
        storageProvider: 'BACKBLAZE_B2',
        expiresAt: null,
        meta,
      };
    }
    const signedUrl = createB2PresignedGetUrl(doc.fileKey, cfg.signedUrlTtlSeconds);
    recordB2Operation('signedUrl');
    return {
      url: signedUrl,
      visibility,
      storageProvider: 'BACKBLAZE_B2',
      expiresAt: new Date(Date.now() + cfg.signedUrlTtlSeconds * 1000).toISOString(),
      meta,
    };
  }

  return {
    url: meta.url,
    visibility,
    storageProvider: doc.storageType || 'FILESYSTEM',
    expiresAt: null,
    meta,
  };
}

export async function checkMediaReferences(fileId: string): Promise<string[]> {
  const prisma = getPrisma();
  const refs: string[] = [];

  const [orderLinks, productLinks, categoryLinks, collectionLinks] = await Promise.all([
    prisma.orderReferenceMedia.count({ where: { mediaId: fileId } }),
    prisma.productMedia.count({ where: { mediaId: fileId } }),
    prisma.category.count({ where: { bannerMediaId: fileId } }),
    prisma.collection.count({ where: { coverMediaId: fileId } }),
  ]);

  if (orderLinks > 0) refs.push(`order_reference_media(${orderLinks})`);
  if (productLinks > 0) refs.push(`product_media(${productLinks})`);
  if (categoryLinks > 0) refs.push(`categories(${categoryLinks})`);
  if (collectionLinks > 0) refs.push(`collections(${collectionLinks})`);

  return refs;
}

export async function deleteMediaFromStorage(fileId: string): Promise<{ deleted: boolean; conflictRefs?: string[] }> {
  const prisma = getPrisma();
  const doc = await prisma.mediaAsset.findUnique({ where: { fileId } });
  if (!doc) return { deleted: false };

  const conflictRefs = await checkMediaReferences(fileId);
  if (conflictRefs.length > 0) {
    return { deleted: false, conflictRefs };
  }

  try {
    if (doc.storageType === 'BACKBLAZE_B2' && isB2Enabled()) {
      await b2DeleteObject(doc.fileKey);
      recordB2Operation('delete');
    } else {
      const fullPath = resolveSafeMediaPath(doc.fileKey);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
  } catch (err) {
    console.warn('Media binary cleanup warning:', err);
  }

  await prisma.mediaAsset.delete({ where: { fileId } });
  return { deleted: true };
}

const HISTORICAL_PROTECTED_CATEGORIES: ReadonlySet<string> = new Set([
  'ORDER_REFERENCE',
  'DESIGN_STUDIO',
  'ATTACHMENT',
  'INVENTORY_REFERENCE',
]);

function extractMediaIdsFromUnknown(value: unknown, out: string[]): void {
  if (!value) return;
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  const matches = serialized.match(/MED-[A-Z0-9-]+/g);
  if (matches) {
    for (const id of matches) {
      out.push(id);
    }
  }
}

export interface MediaReferenceAuditReport {
  auditedAt: string;
  storageRoot: string;
  totalAssets: number;
  referencedCount: number;
  missingOnDiskCount: number;
  missingOnDisk: Array<{ fileId: string; fileKey: string; category: string; title: string }>;
  brokenReferenceCount: number;
  brokenReferences: Array<{ fileId: string; referencedBy: string[] }>;
  duplicateChecksumGroupCount: number;
  duplicateChecksumGroups: Array<{
    checksum: string;
    fileIds: string[];
    titles: string[];
    categories: string[];
    fileSize: number;
  }>;
  safeOrphanCount: number;
  safeOrphans: Array<{ fileId: string; fileKey: string; category: string; title: string; fileSize: number }>;
  historicalUnreferencedCount: number;
}

/**
 * Audits all MediaAsset records against filesystem binaries and database references
 * across orders, catalog products, categories, collections, tailoring studio, and CMS.
 */
export async function auditMediaReferences(): Promise<MediaReferenceAuditReport> {
  const prisma = getPrisma();
  const storageRoot = resolveMediaStorageRoot();

  const [
    assets,
    orderRefs,
    productRefs,
    categoryRefs,
    collectionRefs,
    galleryRefs,
    catalogProducts,
    siteContents,
    garments,
    fabrics,
    designs,
    works,
  ] = await Promise.all([
    prisma.mediaAsset.findMany({ where: { isDeleted: false }, orderBy: { uploadedAt: 'desc' } }),
    prisma.orderReferenceMedia.findMany({ select: { mediaId: true } }),
    prisma.productMedia.findMany({ select: { mediaId: true } }),
    prisma.category.findMany({ select: { bannerMediaId: true, name: true } }),
    prisma.collection.findMany({ select: { coverMediaId: true, bannerMediaId: true, mobileCoverMediaId: true, name: true } }),
    prisma.productGalleryImage.findMany({ select: { mediaId: true, url: true } }),
    prisma.catalogProduct.findMany({ select: { productId: true, mainImage: true, imagesJson: true } }),
    prisma.siteContent.findMany({ select: { key: true, mediaFileIdsJson: true, dataJson: true } }),
    prisma.tailoringGarment.findMany({ select: { imageUrl: true } }),
    prisma.tailoringFabric.findMany({ select: { imageUrl: true } }),
    prisma.tailoringDesign.findMany({ select: { imageUrl: true } }),
    prisma.tailoringWork.findMany({ select: { imageUrl: true } }),
  ]);

  const assetMap = new Map<string, (typeof assets)[number]>();
  for (const asset of assets) {
    assetMap.set(asset.fileId, asset);
  }

  const referencedBy = new Map<string, Set<string>>();
  const addRef = (mediaId: string | null | undefined, source: string) => {
    const id = String(mediaId || '').trim();
    if (!id) return;
    if (!referencedBy.has(id)) referencedBy.set(id, new Set());
    referencedBy.get(id)!.add(source);
  };

  for (const row of orderRefs) addRef(row.mediaId, 'OrderReferenceMedia');
  for (const row of productRefs) addRef(row.mediaId, 'ProductMedia');
  for (const row of categoryRefs) addRef(row.bannerMediaId, `Category:${row.name}`);
  for (const row of collectionRefs) {
    addRef(row.coverMediaId, `CollectionCover:${row.name}`);
    addRef(row.bannerMediaId, `CollectionBanner:${row.name}`);
    addRef(row.mobileCoverMediaId, `CollectionMobile:${row.name}`);
  }
  for (const row of galleryRefs) {
    addRef(row.mediaId, 'ProductGalleryImage');
    const found: string[] = [];
    extractMediaIdsFromUnknown(row.url, found);
    found.forEach((id) => addRef(id, 'ProductGalleryImage.url'));
  }
  for (const prod of catalogProducts) {
    const found: string[] = [];
    extractMediaIdsFromUnknown(prod.mainImage, found);
    extractMediaIdsFromUnknown(prod.imagesJson, found);
    found.forEach((id) => addRef(id, `CatalogProduct:${prod.productId}`));
  }
  for (const sc of siteContents) {
    if (sc.key === 'MEDIA_REPLACEMENT_HISTORY' || sc.key === 'MEDIA_CLEANUP_HISTORY') continue;
    const found: string[] = [];
    extractMediaIdsFromUnknown(sc.mediaFileIdsJson, found);
    extractMediaIdsFromUnknown(sc.dataJson, found);
    found.forEach((id) => addRef(id, `SiteContent:${sc.key}`));
  }
  for (const row of garments) {
    const found: string[] = [];
    extractMediaIdsFromUnknown(row.imageUrl, found);
    found.forEach((id) => addRef(id, 'TailoringGarment'));
  }
  for (const row of fabrics) {
    const found: string[] = [];
    extractMediaIdsFromUnknown(row.imageUrl, found);
    found.forEach((id) => addRef(id, 'TailoringFabric'));
  }
  for (const row of designs) {
    const found: string[] = [];
    extractMediaIdsFromUnknown(row.imageUrl, found);
    found.forEach((id) => addRef(id, 'TailoringDesign'));
  }
  for (const row of works) {
    const found: string[] = [];
    extractMediaIdsFromUnknown(row.imageUrl, found);
    found.forEach((id) => addRef(id, 'TailoringWork'));
  }

  const missingOnDisk: MediaReferenceAuditReport['missingOnDisk'] = [];
  const checksumGroups = new Map<string, (typeof assets)[number][]>();
  const safeOrphans: MediaReferenceAuditReport['safeOrphans'] = [];
  let historicalUnreferencedCount = 0;

  for (const asset of assets) {
    let exists = false;
    if (asset.storageType === 'BACKBLAZE_B2') {
      // B2 objects are stored remotely in Backblaze B2, not on local filesystem
      exists = Boolean(asset.fileKey);
    } else {
      try {
        const fullPath = resolveSafeMediaPath(asset.fileKey);
        exists = fs.existsSync(fullPath);
      } catch {
        exists = false;
      }
    }
    if (!exists) {
      missingOnDisk.push({
        fileId: asset.fileId,
        fileKey: asset.fileKey,
        category: asset.category,
        title: asset.title,
      });
    }

    if (asset.checksum) {
      if (!checksumGroups.has(asset.checksum)) checksumGroups.set(asset.checksum, []);
      checksumGroups.get(asset.checksum)!.push(asset);
    }

    const isReferenced = referencedBy.has(asset.fileId);
    if (!isReferenced) {
      if (HISTORICAL_PROTECTED_CATEGORIES.has(asset.category)) {
        historicalUnreferencedCount += 1;
      } else {
        safeOrphans.push({
          fileId: asset.fileId,
          fileKey: asset.fileKey,
          category: asset.category,
          title: asset.title,
          fileSize: asset.fileSize,
        });
      }
    }
  }

  const missingSet = new Set(missingOnDisk.map((m) => m.fileId));
  const brokenReferences: MediaReferenceAuditReport['brokenReferences'] = [];
  for (const [id, sources] of referencedBy.entries()) {
    if (!assetMap.has(id) || missingSet.has(id)) {
      brokenReferences.push({
        fileId: id,
        referencedBy: Array.from(sources),
      });
    }
  }

  const duplicateChecksumGroups: MediaReferenceAuditReport['duplicateChecksumGroups'] = [];
  for (const [checksum, group] of checksumGroups.entries()) {
    if (group.length > 1) {
      duplicateChecksumGroups.push({
        checksum,
        fileIds: group.map((g) => g.fileId),
        titles: group.map((g) => g.title || g.originalFilename),
        categories: group.map((g) => g.category),
        fileSize: group[0]?.fileSize || 0,
      });
    }
  }

  const referencedCount = assets.filter((a) => referencedBy.has(a.fileId)).length;

  return {
    auditedAt: new Date().toISOString(),
    storageRoot,
    totalAssets: assets.length,
    referencedCount,
    missingOnDiskCount: missingOnDisk.length,
    missingOnDisk,
    brokenReferenceCount: brokenReferences.length,
    brokenReferences,
    duplicateChecksumGroupCount: duplicateChecksumGroups.length,
    duplicateChecksumGroups,
    safeOrphanCount: safeOrphans.length,
    safeOrphans,
    historicalUnreferencedCount,
  };
}

/**
 * Replaces an existing MediaAsset binary in place, increments version (?v=N cache busting),
 * updates SHA-256 checksum & ETag, removes the previous binary file, and records an audit entry.
 */
export async function replaceMediaBinaryInPlace(
  fileId: string,
  buffer: Buffer,
  originalFilename: string,
  actor = 'SYSTEM'
): Promise<MediaMetadataDTO> {
  if (!buffer || buffer.length === 0) {
    throw new Error('Replacement image file is empty');
  }
  if (buffer.length > MAX_MEDIA_FILE_SIZE_BYTES) {
    throw new Error('Replacement image exceeds maximum allowed size of 15 MB');
  }

  const detectedMime = detectImageMimeFromBytes(buffer);
  if (!detectedMime) {
    throw new Error('Invalid image file content: only real JPG, PNG, and WEBP binaries are accepted');
  }

  const prisma = getPrisma();
  const existing = await prisma.mediaAsset.findUnique({ where: { fileId } });
  if (!existing || existing.isDeleted) {
    throw new Error(`MediaAsset "${fileId}" not found`);
  }

  const nextVersion = Number(existing.version || 1) + 1;
  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
  const category = (existing.category || 'ORDER_REFERENCE') as MediaCategoryType;
  const folder = CATEGORY_SUBFOLDER[category] || 'attachments';
  const dt = existing.uploadedAt ? new Date(existing.uploadedAt) : new Date();
  const yyyy = String(dt.getUTCFullYear());
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const ext = mimeToExtension(detectedMime);
  const useB2 = isB2Enabled();
  const newFileKey = useB2
    ? buildB2ObjectKey({
        category,
        fileId: `${fileId}_v${nextVersion}`,
        ext,
        orderId: existing.legacyOrderId || undefined,
        customerId: existing.legacyCustomerId || undefined,
      })
    : `${folder}/${yyyy}/${mm}/${fileId}_v${nextVersion}.${ext}`;
  const storageType = useB2 ? 'BACKBLAZE_B2' : 'FILESYSTEM';

  if (useB2) {
    await b2PutObject(newFileKey, buffer, detectedMime, { fileid: fileId, version: String(nextVersion) });
    recordB2Operation('upload', buffer.length);
    const head = await b2HeadObject(newFileKey);
    recordB2Operation('head');
    if (!head.exists || head.contentLength !== buffer.length) {
      await b2DeleteObject(newFileKey).catch(() => {});
      throw new Error('Backblaze B2 replacement object verification failed.');
    }
  } else {
    writeMediaBinaryAtomic(newFileKey, buffer, checksum);
  }

  const updated = await prisma.mediaAsset.update({
    where: { fileId },
    data: {
      fileKey: newFileKey,
      storageType,
      originalFilename: String(originalFilename || existing.originalFilename || `${fileId}.${ext}`).slice(0, 160),
      mimeType: detectedMime,
      fileSize: buffer.length,
      checksum,
      version: nextVersion,
      uploadedBy: String(actor || existing.uploadedBy || 'SYSTEM').slice(0, 120),
    },
  });

  if (existing.fileKey && existing.fileKey !== newFileKey) {
    try {
      if (existing.storageType === 'BACKBLAZE_B2' && useB2) {
        await b2DeleteObject(existing.fileKey);
        recordB2Operation('delete');
      } else {
        const oldPath = resolveSafeMediaPath(existing.fileKey);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    } catch (cleanupErr) {
      console.warn('Old replaced media file cleanup warning:', cleanupErr);
    }
  }

  try {
    const historyRow = await prisma.siteContent.findUnique({ where: { key: 'MEDIA_REPLACEMENT_HISTORY' } });
    const prevEntries = Array.isArray((historyRow?.dataJson as any)?.entries)
      ? ((historyRow?.dataJson as any).entries as any[])
      : [];
    const nextEntries = [
      {
        fileId,
        category: existing.category,
        previousVersion: Number(existing.version || 1),
        newVersion: nextVersion,
        previousChecksum: existing.checksum,
        newChecksum: checksum,
        previousFileKey: existing.fileKey,
        newFileKey,
        replacedBy: actor || 'SYSTEM',
        replacedAt: new Date().toISOString(),
      },
      ...prevEntries,
    ].slice(0, 200);

    await prisma.siteContent.upsert({
      where: { key: 'MEDIA_REPLACEMENT_HISTORY' },
      update: {
        section: 'MEDIA_AUDIT',
        title: 'Media Replacement Audit History',
        dataJson: { entries: nextEntries },
        isPublished: false,
        updatedBy: String(actor || 'SYSTEM').slice(0, 80),
      },
      create: {
        key: 'MEDIA_REPLACEMENT_HISTORY',
        section: 'MEDIA_AUDIT',
        title: 'Media Replacement Audit History',
        dataJson: { entries: nextEntries },
        isPublished: false,
        updatedBy: String(actor || 'SYSTEM').slice(0, 80),
      },
    });
  } catch (historyErr) {
    console.warn('Failed to record MEDIA_REPLACEMENT_HISTORY entry:', historyErr);
  }

  return toMediaDTO(updated);
}

/**
 * Safely audits and optionally soft-archives non-historical unreferenced media assets.
 * Preserves all historical customer/order media and active product/CMS assets.
 */
export async function cleanupOrphanMediaAssets(options: {
  dryRun?: boolean;
  actor?: string;
} = {}) {
  const dryRun = options.dryRun !== false;
  const actor = options.actor || 'SYSTEM';
  const audit = await auditMediaReferences();
  const archivedIds: string[] = [];

  if (!dryRun && audit.safeOrphans.length > 0) {
    const prisma = getPrisma();
    for (const orphan of audit.safeOrphans) {
      await prisma.mediaAsset.update({
        where: { fileId: orphan.fileId },
        data: { isDeleted: true },
      });
      archivedIds.push(orphan.fileId);
    }

    try {
      const prevRow = await prisma.siteContent.findUnique({ where: { key: 'MEDIA_CLEANUP_HISTORY' } });
      const prevEntries = Array.isArray((prevRow?.dataJson as any)?.entries)
        ? ((prevRow?.dataJson as any).entries as any[])
        : [];
      const nextEntries = [
        {
          executedAt: new Date().toISOString(),
          actor,
          archivedCount: archivedIds.length,
          archivedFileIds: archivedIds,
        },
        ...prevEntries,
      ].slice(0, 50);
      await prisma.siteContent.upsert({
        where: { key: 'MEDIA_CLEANUP_HISTORY' },
        update: {
          section: 'MEDIA_AUDIT',
          title: 'Media Orphan Cleanup History',
          dataJson: { entries: nextEntries },
          isPublished: false,
          updatedBy: actor.slice(0, 80),
        },
        create: {
          key: 'MEDIA_CLEANUP_HISTORY',
          section: 'MEDIA_AUDIT',
          title: 'Media Orphan Cleanup History',
          dataJson: { entries: nextEntries },
          isPublished: false,
          updatedBy: actor.slice(0, 80),
        },
      });
    } catch (err) {
      console.warn('Failed to log MEDIA_CLEANUP_HISTORY:', err);
    }
  }

  return {
    dryRun,
    safeOrphanCount: audit.safeOrphanCount,
    archivedCount: archivedIds.length,
    archivedFileIds: archivedIds,
    preservedHistoricalUnreferenced: audit.historicalUnreferencedCount,
    audit,
  };
}

// Compatibility aliases for existing imports during transition
export const saveBinaryImageToMongo = saveBinaryImageToStorage;
export const getMediaBinaryFromMongo = getMediaBinaryFromStorage;
export const deleteMediaFromMongo = async (fileId: string): Promise<boolean> => {
  const res = await deleteMediaFromStorage(fileId);
  return res.deleted;
};
