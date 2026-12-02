import crypto from 'crypto';
import mongoose from 'mongoose';
import { Readable } from 'stream';
import { MediaAssetModel, IMediaAssetDoc, MediaCategory } from '../models/MediaAsset';

export const MAX_MEDIA_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB max
export const BSON_INLINE_THRESHOLD_BYTES = 8 * 1024 * 1024; // <= 8 MB as BSON Binary, > 8 MB in GridFS

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

/**
 * Validates actual file magic bytes so spoofed MIME types or non-image payloads are rejected.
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

function getGridFSBucket(): mongoose.mongo.GridFSBucket {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('MongoDB connection is not initialized for GridFS');
  }
  return new mongoose.mongo.GridFSBucket(db, { bucketName: 'media_gridfs' });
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
  category?: MediaCategory;
  title?: string;
  altText?: string;
  notes?: string;
  tags?: string[];
  usageRefs?: string[];
  width?: number;
  height?: number;
}

export interface MediaMetadataDTO {
  fileId: string;
  url: string;
  originalFilename: string;
  mimeType: AllowedImageMime;
  fileSize: number;
  checksum: string;
  storageType: 'BSON' | 'GRIDFS';
  uploadedAt: string;
  uploadedBy: string;
  branchId: string;
  orderId: string;
  garmentItemId: string;
  garmentType: string;
  customerId: string;
  category: MediaCategory;
  title: string;
  altText: string;
  notes: string;
  tags: string[];
  usageRefs: string[];
  width?: number;
  height?: number;
}

export function toMediaDTO(doc: IMediaAssetDoc | any): MediaMetadataDTO {
  return {
    fileId: doc.fileId,
    url: `/api/media/${encodeURIComponent(doc.fileId)}`,
    originalFilename: doc.originalFilename,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    checksum: doc.checksum,
    storageType: doc.storageType,
    uploadedAt: doc.uploadedAt ? new Date(doc.uploadedAt).toISOString() : new Date().toISOString(),
    uploadedBy: doc.uploadedBy || 'SYSTEM',
    branchId: doc.branchId || 'BR-001',
    orderId: doc.orderId || '',
    garmentItemId: doc.garmentItemId || '',
    garmentType: doc.garmentType || '',
    customerId: doc.customerId || '',
    category: doc.category || 'ORDER_REFERENCE',
    title: doc.title || '',
    altText: doc.altText || doc.title || '',
    notes: doc.notes || '',
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    usageRefs: Array.isArray(doc.usageRefs) ? doc.usageRefs : [],
    width: doc.width,
    height: doc.height,
  };
}

export async function saveBinaryImageToMongo(input: SaveMediaInput): Promise<MediaMetadataDTO> {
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
  const fileId = `MED-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const sanitizedFilename = String(input.originalFilename || 'reference.jpg')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);

  let storageType: 'BSON' | 'GRIDFS' = 'BSON';
  let data: Buffer | undefined = input.buffer;
  let gridfsFileId: mongoose.Types.ObjectId | undefined;

  if (input.buffer.length > BSON_INLINE_THRESHOLD_BYTES) {
    storageType = 'GRIDFS';
    data = undefined;
    const bucket = getGridFSBucket();
    gridfsFileId = await new Promise<mongoose.Types.ObjectId>((resolve, reject) => {
      const uploadStream = bucket.openUploadStream(sanitizedFilename, {
        metadata: {
          fileId,
          mimeType: detectedMime,
          checksum,
          orderId: input.orderId || '',
          customerId: input.customerId || '',
        },
      });
      Readable.from(input.buffer)
        .pipe(uploadStream)
        .on('error', reject)
        .on('finish', () => resolve(uploadStream.id as mongoose.Types.ObjectId));
    });
  }

  const created = await MediaAssetModel.create({
    fileId,
    originalFilename: sanitizedFilename,
    mimeType: detectedMime,
    fileSize: input.buffer.length,
    checksum,
    storageType,
    data,
    gridfsFileId,
    uploadedAt: new Date(),
    uploadedBy: input.uploadedBy || 'SYSTEM',
    branchId: input.branchId || 'BR-001',
    orderId: input.orderId || '',
    garmentItemId: input.garmentItemId || '',
    garmentType: input.garmentType || '',
    customerId: input.customerId || '',
    category: input.category || 'ORDER_REFERENCE',
    title: input.title || '',
    altText: input.altText || input.title || '',
    notes: input.notes || '',
    tags: Array.isArray(input.tags) ? input.tags : [],
    usageRefs: Array.isArray(input.usageRefs) ? input.usageRefs : [],
    width: input.width,
    height: input.height,
    isDeleted: false,
  });

  return toMediaDTO(created);
}

export async function getMediaBinaryFromMongo(fileId: string): Promise<{
  meta: MediaMetadataDTO;
  buffer?: Buffer;
  stream?: NodeJS.ReadableStream;
} | null> {
  const doc = await MediaAssetModel.findOne({ fileId, isDeleted: false }).select('+data').lean();
  if (!doc) return null;

  const meta = toMediaDTO(doc);
  if (doc.storageType === 'GRIDFS' && doc.gridfsFileId) {
    const bucket = getGridFSBucket();
    const stream = bucket.openDownloadStream(new mongoose.Types.ObjectId(doc.gridfsFileId));
    return { meta, stream };
  }

  // Mongoose lean() returns Binary or Buffer for Buffer fields
  const raw = doc.data as any;
  const buffer = Buffer.isBuffer(raw)
    ? raw
    : raw?.buffer
      ? Buffer.from(raw.buffer)
      : Buffer.from(raw || []);

  return { meta, buffer };
}

export async function deleteMediaFromMongo(fileId: string): Promise<boolean> {
  const doc = await MediaAssetModel.findOne({ fileId });
  if (!doc) return false;

  if (doc.storageType === 'GRIDFS' && doc.gridfsFileId) {
    try {
      const bucket = getGridFSBucket();
      await bucket.delete(new mongoose.Types.ObjectId(doc.gridfsFileId));
    } catch (err) {
      console.warn('GridFS cleanup warning:', err);
    }
  }

  await MediaAssetModel.deleteOne({ fileId });
  return true;
}
