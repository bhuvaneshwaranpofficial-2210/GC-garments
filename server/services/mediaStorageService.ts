import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getPrisma } from '../prisma';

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
  const fallbackLocal = path.resolve(process.cwd(), '.local_private_media');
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
  return {
    fileId: doc.fileId,
    fileKey: doc.fileKey || '',
    url: `/api/media/${encodeURIComponent(doc.fileId)}`,
    originalFilename: doc.originalFilename,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    checksum: doc.checksum,
    storageType: doc.storageType || 'FILESYSTEM',
    visibility: doc.visibility,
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
  const fileKey = buildMediaFileKey(category, fileId, detectedMime, uploadedAt);

  const destPath = writeMediaBinaryAtomic(fileKey, input.buffer, checksum);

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
        storageType: 'FILESYSTEM',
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
    try {
      if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
    } catch {
      // ignore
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

  const fullPath = resolveSafeMediaPath(doc.fileKey);
  if (!fs.existsSync(fullPath)) {
    return null;
  }
  const buffer = fs.readFileSync(fullPath);
  return { meta: toMediaDTO(doc), buffer };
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
    const fullPath = resolveSafeMediaPath(doc.fileKey);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch (err) {
    console.warn('Filesystem media cleanup warning:', err);
  }

  await prisma.mediaAsset.delete({ where: { fileId } });
  return { deleted: true };
}

// Compatibility aliases for existing imports during transition
export const saveBinaryImageToMongo = saveBinaryImageToStorage;
export const getMediaBinaryFromMongo = getMediaBinaryFromStorage;
export const deleteMediaFromMongo = async (fileId: string): Promise<boolean> => {
  const res = await deleteMediaFromStorage(fileId);
  return res.deleted;
};
