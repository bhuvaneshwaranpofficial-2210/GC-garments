import { Router, Request, Response } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  AuthenticatedRequest,
  requireAuth,
  requireStaff,
  requirePermission,
  canAccessBranch,
  extractToken,
  verifyAuthToken,
  isDevAuthBypassEnabled,
} from '../middleware/auth';
import { requireCommerceOrErpStaff } from '../middleware/commerceAuth';
import { prisma } from '../prisma';
import {
  MAX_MEDIA_FILE_SIZE_BYTES,
  PUBLIC_MEDIA_CATEGORIES,
  resolveMediaStorageRoot,
  saveBinaryImageToStorage,
  getMediaBinaryFromStorage,
  deleteMediaFromStorage,
  writeMediaBinaryAtomic,
  detectImageMimeFromBytes,
  auditMediaReferences,
  replaceMediaBinaryInPlace,
  cleanupOrphanMediaAssets,
  getAuthorizedMediaAccessUrl,
  toMediaDTO,
  type MediaCategoryType,
} from '../services/mediaStorageService';
import { getB2StorageUsageReport } from '../services/b2StorageMonitorService';

// In-memory LRU cache for resized WebP thumbnails (keyed by checksum + width + format)
const RESIZED_MEDIA_CACHE = new Map<string, { buf: Buffer; mime: string }>();
const MAX_RESIZED_CACHE_ENTRIES = 160;
const ALLOWED_WIDTHS = [240, 400, 600, 800, 1200];

function resolveRequestedWidth(raw: unknown): number | null {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return ALLOWED_WIDTHS.reduce((prev, curr) => (Math.abs(curr - n) < Math.abs(prev - n) ? curr : prev));
}

function setResizedCache(key: string, val: { buf: Buffer; mime: string }) {
  if (RESIZED_MEDIA_CACHE.size >= MAX_RESIZED_CACHE_ENTRIES) {
    const oldest = RESIZED_MEDIA_CACHE.keys().next().value;
    if (oldest) RESIZED_MEDIA_CACHE.delete(oldest);
  }
  RESIZED_MEDIA_CACHE.set(key, val);
}

export function createMediaRouter(isDbConnected: () => boolean) {
  const router = Router();

  // Strictly memoryStorage — binaries are magic-byte validated and atomically written to MEDIA_STORAGE_ROOT
  const memoryUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_MEDIA_FILE_SIZE_BYTES,
      files: 1,
    },
    fileFilter: (_req, file, cb) => {
      if (['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.mimetype.toLowerCase())) {
        cb(null, true);
      } else {
        cb(new Error('Only JPG, JPEG, PNG, and WEBP image files are allowed.'));
      }
    },
  });

  const DETERMINISTIC_CANARY_PNG = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex'
  );
  const EXPECTED_CANARY_SHA256 = crypto.createHash('sha256').update(DETERMINISTIC_CANARY_PNG).digest('hex');

  function runStorageDiagnostic(writeCanary: boolean) {
    const root = resolveMediaStorageRoot();
    fs.mkdirSync(root, { recursive: true, mode: 0o750 });
    const canonicalRoot = fs.realpathSync(root);
    const norm = canonicalRoot.replace(/\\/g, '/').toLowerCase();
    const outsideDeploymentPaths =
      !norm.includes('/hbuilds/') &&
      !norm.endsWith('/hbuilds') &&
      !norm.includes('/public_html/') &&
      !norm.endsWith('/public_html');

    const canaryDir = path.join(canonicalRoot, 'canary');
    const canaryPath = path.join(canaryDir, '__gcg_persistence_canary__.png');

    if (writeCanary) {
      fs.mkdirSync(canaryDir, { recursive: true, mode: 0o750 });
      const tmpPath = `${canaryPath}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
      fs.writeFileSync(tmpPath, DETERMINISTIC_CANARY_PNG, { mode: 0o640 });
      fs.renameSync(tmpPath, canaryPath);
      try {
        fs.chmodSync(canaryDir, 0o750);
        fs.chmodSync(canaryPath, 0o640);
      } catch {
        // chmod no-op on Windows
      }
    }

    const rootStat = fs.statSync(canonicalRoot);
    let freeBytes: number | null = null;
    try {
      const sfs = fs.statfsSync(canonicalRoot);
      freeBytes = Number(sfs.bavail) * Number(sfs.bsize);
    } catch {
      freeBytes = null;
    }

    const canaryExists = fs.existsSync(canaryPath);
    let canarySize: number | null = null;
    let canarySha256: string | null = null;
    let canaryMode: string | null = null;
    if (canaryExists) {
      const buf = fs.readFileSync(canaryPath);
      canarySize = buf.length;
      canarySha256 = crypto.createHash('sha256').update(buf).digest('hex');
      canaryMode = (fs.statSync(canaryPath).mode & 0o777).toString(8).padStart(4, '0');
    }

    const uInfo = os.userInfo();
    return {
      ok: outsideDeploymentPaths && (!writeCanary || (canaryExists && canarySha256 === EXPECTED_CANARY_SHA256)),
      outsideDeploymentPaths,
      canonicalRoot,
      rootMode: (rootStat.mode & 0o777).toString(8).padStart(4, '0'),
      ownership: { uid: rootStat.uid, gid: rootStat.gid },
      processUser: { username: uInfo.username, uid: uInfo.uid, gid: uInfo.gid },
      freeBytes,
      canaryExists,
      canarySize,
      canarySha256,
      expectedSha256: EXPECTED_CANARY_SHA256,
      checksumMatch: canaryExists ? canarySha256 === EXPECTED_CANARY_SHA256 : false,
      canaryMode,
    };
  }

  // Temporary Admin-Only Hostinger Persistent Storage Diagnostic (Phase 2.2)
  router.get(
    '/admin/storage-diagnostic',
    requireAuth,
    requireStaff,
    requirePermission('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      if (req.user?.role !== 'SUPER_ADMIN' && req.user?.role !== 'OWNER') {
        return res.status(403).json({ ok: false, error: 'Forbidden: SUPER_ADMIN required' });
      }
      try {
        const verifyOnly = String(req.query.action || '') === 'verify';
        res.json(runStorageDiagnostic(!verifyOnly));
      } catch (err: any) {
        res.status(500).json({ ok: false, error: err?.message || 'Storage diagnostic failed' });
      }
    }
  );

  router.post(
    '/admin/storage-diagnostic',
    requireAuth,
    requireStaff,
    requirePermission('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      if (req.user?.role !== 'SUPER_ADMIN' && req.user?.role !== 'OWNER') {
        return res.status(403).json({ ok: false, error: 'Forbidden: SUPER_ADMIN required' });
      }
      try {
        res.json(runStorageDiagnostic(true));
      } catch (err: any) {
        res.status(500).json({ ok: false, error: err?.message || 'Canary write failed' });
      }
    }
  );

  // Admin-only deterministic binary restore for existing MediaAsset rows (seeding private_media/)
  router.post(
    '/admin/restore-binary',
    requireAuth,
    requireStaff,
    requirePermission('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      if (req.user?.role !== 'SUPER_ADMIN' && req.user?.role !== 'OWNER') {
        return res.status(403).json({ ok: false, error: 'Forbidden: SUPER_ADMIN required' });
      }
      if (!isDbConnected()) {
        return res.status(503).json({ ok: false, error: 'Database unavailable' });
      }
      memoryUpload.single('image')(req as any, res as any, async (err: any) => {
        if (err) {
          return res.status(400).json({ ok: false, error: err.message || 'Upload failed' });
        }
        const file = (req as any).file as Express.Multer.File | undefined;
        const fileId = String(req.body?.fileId || '').trim();
        if (!file?.buffer || !fileId) {
          return res.status(400).json({ ok: false, error: 'fileId and image buffer are required' });
        }
        try {
          const doc = await prisma.mediaAsset.findUnique({ where: { fileId } });
          if (!doc || !doc.fileKey) {
            return res.status(404).json({ ok: false, error: `MediaAsset ${fileId} not found` });
          }
          const detectedMime = detectImageMimeFromBytes(file.buffer);
          if (!detectedMime) {
            return res.status(400).json({ ok: false, error: 'Invalid image magic bytes' });
          }
          const actualSha = crypto.createHash('sha256').update(file.buffer).digest('hex');
          if (doc.checksum && doc.checksum !== actualSha) {
            return res.status(409).json({
              ok: false,
              error: `SHA-256 mismatch for ${fileId}: expected ${doc.checksum}, got ${actualSha}`,
            });
          }
          writeMediaBinaryAtomic(doc.fileKey, file.buffer, doc.checksum || actualSha);
          res.status(201).json({ ok: true, fileId, fileKey: doc.fileKey, sha256: actualSha, bytes: file.buffer.length });
        } catch (restoreErr: any) {
          res.status(500).json({ ok: false, error: restoreErr?.message || 'Restore failed' });
        }
      });
    }
  );

  // Authoritative media reference & duplicate audit (SUPER_ADMIN / OWNER)
  router.get(
    '/admin/audit',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!req.user || !['SUPER_ADMIN', 'OWNER'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Forbidden: SUPER_ADMIN or OWNER required' });
      }
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable.' });
      try {
        const audit = await auditMediaReferences();
        return res.json({ ok: true, audit });
      } catch (err: any) {
        return res.status(500).json({ ok: false, error: err?.message || 'Media audit failed' });
      }
    }
  );

  // Backblaze B2 storage & cost monitoring status (SUPER_ADMIN / OWNER only, never returns secret keys)
  router.get(
    '/admin/b2-status',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!req.user || !['SUPER_ADMIN', 'OWNER'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Forbidden: SUPER_ADMIN or OWNER required' });
      }
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable.' });
      try {
        const report = await getB2StorageUsageReport();
        return res.json({ ok: true, ...report });
      } catch (err: any) {
        return res.status(500).json({ ok: false, error: err?.message || 'B2 storage status failed' });
      }
    }
  );

  // Non-destructive soft-archive cleanup for non-historical unreferenced assets (dryRun defaults to true)
  router.post(
    '/admin/cleanup-orphans',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!req.user || !['SUPER_ADMIN', 'OWNER'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Forbidden: SUPER_ADMIN or OWNER required' });
      }
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable.' });
      try {
        const dryRun = req.body?.dryRun !== false;
        const result = await cleanupOrphanMediaAssets({
          dryRun,
          actor: req.user.username || req.user.userId || 'STAFF',
        });
        return res.json({ ok: true, ...result });
      } catch (err: any) {
        return res.status(500).json({ ok: false, error: err?.message || 'Orphan cleanup failed' });
      }
    }
  );

  // Authoritative in-place media replacement (increments version & ?v=N cache buster, replaces binary atomically)
  router.post(
    '/admin/:fileId/replace',
    requireAuth,
    requireStaff,
    requirePermission('update'),
    (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable.' });
      memoryUpload.single('image')(req as any, res as any, async (err: any) => {
        if (err) return res.status(400).json({ ok: false, error: err.message || 'Upload error' });
        const file = (req as any).file as Express.Multer.File | undefined;
        if (!file || !file.buffer) {
          return res.status(400).json({ ok: false, error: 'Replacement image file ("image") is required.' });
        }
        try {
          const media = await replaceMediaBinaryInPlace(
            String(req.params.fileId || '').trim(),
            file.buffer,
            file.originalname,
            req.user?.username || req.user?.userId || 'STAFF'
          );
          return res.json({ ok: true, media });
        } catch (replaceErr: any) {
          const msg = replaceErr?.message || 'Media replacement failed';
          const status = msg.includes('not found') ? 404 : msg.includes('Invalid') ? 400 : 500;
          return res.status(status).json({ ok: false, error: msg });
        }
      });
    }
  );

  // Generic Central Media Library upload (CATALOG_PRODUCT, HERO_BANNER, CATEGORY_BANNER, etc.)
  router.post(
    '/upload',
    requireCommerceOrErpStaff,
    (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) {
        return res.status(503).json({ error: 'Database unavailable.' });
      }
      memoryUpload.single('image')(req as any, res as any, async (err: any) => {
        if (err) {
          return res.status(400).json({ error: err.message || 'Image upload failed' });
        }
        const file = (req as any).file as Express.Multer.File | undefined;
        if (!file || !file.buffer) {
          return res.status(400).json({ error: 'No image file provided' });
        }
        try {
          const commerceUser = (req as any).commerceUser;
          const branchId = String(req.body?.branchId || req.user?.branchIds?.[0] || 'BR-001').trim();
          if (req.user && !canAccessBranch(req.user, branchId)) {
            return res.status(403).json({ error: 'Forbidden: Branch access denied' });
          }
          const category = (String(req.body?.category || 'CATALOG_PRODUCT').toUpperCase() || 'CATALOG_PRODUCT') as MediaCategoryType;
          const savedMedia = await saveBinaryImageToStorage({
            buffer: file.buffer,
            originalFilename: file.originalname,
            declaredMimeType: file.mimetype,
            uploadedBy: req.user?.username || req.user?.fullName || commerceUser?.username || commerceUser?.fullName || 'STAFF',
            branchId,
            orderId: String(req.body?.orderId || '').trim(),
            customerId: String(req.body?.customerId || '').trim(),
            category,
            title: String(req.body?.title || '').trim(),
            altText: String(req.body?.altText || '').trim(),
            notes: String(req.body?.notes || '').trim(),
          });
          res.status(201).json({ media: savedMedia });
        } catch (uploadErr: any) {
          res.status(400).json({ error: uploadErr?.message || 'Failed to store image' });
        }
      });
    }
  );

  // Upload (or safely replace) an Order Reference Image
  router.post(
    '/order-reference',
    requireAuth,
    requireStaff,
    requirePermission('update'),
    (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) {
        return res.status(503).json({ error: 'Database unavailable. Cannot store image.' });
      }

      memoryUpload.single('image')(req as any, res as any, async (err: any) => {
        if (err) {
          return res.status(400).json({ error: err.message || 'Image upload failed' });
        }

        const file = (req as any).file as Express.Multer.File | undefined;
        if (!file || !file.buffer) {
          return res.status(400).json({ error: 'No image file provided' });
        }

        try {
          const orderId = String(req.body?.orderId || '').trim();
          const garmentItemId = String(req.body?.garmentItemId || '').trim();
          const garmentType = String(req.body?.garmentType || '').trim();
          const customerId = String(req.body?.customerId || '').trim();
          const branchId = String(req.body?.branchId || req.user?.branchIds?.[0] || 'BR-001').trim();
          const title = String(req.body?.title || '').trim();
          const notes = String(req.body?.notes || '').trim();
          const replaceMediaId = String(req.body?.replaceMediaId || '').trim();
          const width = req.body?.width ? Number(req.body.width) : undefined;
          const height = req.body?.height ? Number(req.body.height) : undefined;

          if (!canAccessBranch(req.user!, branchId)) {
            return res.status(403).json({ error: 'Forbidden: Branch access denied' });
          }

          // 1. Save new image binary & metadata FIRST
          const savedMedia = await saveBinaryImageToStorage({
            buffer: file.buffer,
            originalFilename: file.originalname,
            declaredMimeType: file.mimetype,
            uploadedBy: req.user?.username || req.user?.fullName || 'STAFF',
            branchId,
            orderId,
            garmentItemId,
            garmentType,
            customerId,
            category: 'ORDER_REFERENCE',
            title: title || (garmentType ? `${garmentType} Reference` : 'Design Reference'),
            notes,
            width: Number.isFinite(width) ? width : undefined,
            height: Number.isFinite(height) ? height : undefined,
          });

          // 2. If order already exists in MySQL, attach the media reference to it
          if (orderId) {
            const existingOrder = await prisma.order.findUnique({
              where: { id: orderId },
              include: { garmentSpecs: true },
            });
            if (existingOrder) {
              if (!canAccessBranch(req.user!, existingOrder.branchId)) {
                await deleteMediaFromStorage(savedMedia.fileId);
                return res.status(403).json({ error: 'Forbidden: Order branch access denied' });
              }

              const refEntry = {
                id: savedMedia.fileId,
                mediaId: savedMedia.fileId,
                url: savedMedia.url,
                title: savedMedia.title,
                notes: savedMedia.notes,
                garmentItemId,
                garmentType: savedMedia.garmentType,
                originalFilename: savedMedia.originalFilename,
                mimeType: savedMedia.mimeType,
                fileSize: savedMedia.fileSize,
                checksum: savedMedia.checksum,
                uploadedAt: savedMedia.uploadedAt,
                uploadedBy: savedMedia.uploadedBy,
              };

              const currentRefs: any[] = Array.isArray(existingOrder.referenceImagesJson)
                ? [...(existingOrder.referenceImagesJson as any[])]
                : [];
              const filteredRefs = replaceMediaId
                ? currentRefs.filter((r) => r.id !== replaceMediaId && r.mediaId !== replaceMediaId)
                : currentRefs;
              filteredRefs.push(refEntry);

              await prisma.$transaction(async (tx) => {
                await tx.order.update({
                  where: { id: orderId },
                  data: { referenceImagesJson: filteredRefs },
                });

                const validSpecId =
                  garmentItemId && existingOrder.garmentSpecs.some((s) => s.id === garmentItemId)
                    ? garmentItemId
                    : null;

                if (replaceMediaId) {
                  await tx.orderReferenceMedia.deleteMany({
                    where: { orderId, mediaId: replaceMediaId },
                  });
                }

                await tx.orderReferenceMedia.create({
                  data: {
                    orderId,
                    garmentSpecId: validSpecId,
                    mediaId: savedMedia.fileId,
                    garmentType: savedMedia.garmentType,
                    title: savedMedia.title,
                    notes: savedMedia.notes,
                  },
                });

                if (validSpecId) {
                  const spec = existingOrder.garmentSpecs.find((s) => s.id === validSpecId);
                  const specRefs = Array.isArray(spec?.referenceImagesJson)
                    ? [...(spec!.referenceImagesJson as any[])]
                    : [];
                  const nextSpecRefs = replaceMediaId
                    ? specRefs.filter((r: any) => r.id !== replaceMediaId && r.mediaId !== replaceMediaId)
                    : specRefs;
                  nextSpecRefs.push(refEntry);
                  await tx.orderGarmentSpec.update({
                    where: { id: validSpecId },
                    data: { referenceImagesJson: nextSpecRefs },
                  });
                }
              });
            }
          }

          // 3. Only after new image & order link succeeded, remove replaced unreferenced image
          if (replaceMediaId) {
            await deleteMediaFromStorage(replaceMediaId).catch((e) =>
              console.warn('Old media cleanup warning:', e)
            );
          }

          res.status(201).json({ media: savedMedia });
        } catch (uploadErr: any) {
          res.status(400).json({ error: uploadErr?.message || 'Failed to store reference image' });
        }
      });
    }
  );

  // List metadata of all reference images for an order
  router.get(
    '/order/:orderId',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const orderId = String(req.params.orderId || '');
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (order) {
          if (req.user?.role === 'CUSTOMER') {
            if ((order.customerId || order.rawCustomerId) !== req.user.customerId) {
              return res.status(403).json({ error: 'Forbidden: Cannot access another customer order images' });
            }
          } else if (!canAccessBranch(req.user!, order.branchId)) {
            return res.status(403).json({ error: 'Forbidden: Branch access denied' });
          }
        } else if (req.user?.role === 'CUSTOMER') {
          return res.status(403).json({ error: 'Forbidden' });
        }

        const links = await prisma.orderReferenceMedia.findMany({
          where: { orderId },
          include: { media: true },
          orderBy: { createdAt: 'asc' },
        });
        const direct = await prisma.mediaAsset.findMany({
          where: { legacyOrderId: orderId, isDeleted: false },
          orderBy: { uploadedAt: 'asc' },
        });

        const byId = new Map<string, any>();
        for (const d of direct) byId.set(d.fileId, toMediaDTO(d));
        for (const l of links) {
          if (l.media && !l.media.isDeleted) {
            byId.set(l.media.fileId, {
              ...toMediaDTO(l.media),
              garmentItemId: l.garmentSpecId || '',
              garmentType: l.garmentType || '',
            });
          }
        }
        res.json({ images: [...byId.values()] });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to list order images' });
      }
    }
  );

  // Get image metadata
  router.get(
    '/:fileId/meta',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const doc = await prisma.mediaAsset.findFirst({
          where: { fileId: String(req.params.fileId), isDeleted: false },
        });
        if (!doc) return res.status(404).json({ error: 'Image not found' });

        if (req.user?.role === 'CUSTOMER') {
          if (doc.legacyCustomerId !== req.user.customerId) {
            return res.status(403).json({ error: 'Forbidden' });
          }
        } else if (!canAccessBranch(req.user!, doc.branchId)) {
          return res.status(403).json({ error: 'Forbidden: Branch access denied' });
        }

        res.json({ media: toMediaDTO(doc) });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to load image metadata' });
      }
    }
  );

  // Central ERP Media Library listing (authenticated staff only)
  router.get(
    '/library',
    requireAuth,
    requireStaff,
    requirePermission('read'),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const category = String(req.query.category || '').trim();
        const q = String(req.query.q || '').trim();
        const where: any = { isDeleted: false };
        if (req.user && req.user.role !== 'SUPER_ADMIN' && req.user.role !== 'OWNER' && req.user.role !== 'ADMIN') {
          const allowedBranches = Array.isArray(req.user.branchIds) ? req.user.branchIds : [];
          where.AND = [
            {
              OR: [
                { branchId: null },
                { branchId: '' },
                ...(allowedBranches.length > 0 ? [{ branchId: { in: allowedBranches } }] : []),
              ],
            },
          ];
        }
        if (category && category !== 'ALL') where.category = category;
        if (q) {
          where.OR = [
            { title: { contains: q } },
            { altText: { contains: q } },
            { originalFilename: { contains: q } },
            { fileId: { contains: q } },
          ];
        }
        const docs = await prisma.mediaAsset.findMany({
          where,
          orderBy: { uploadedAt: 'desc' },
          take: 200,
        });
        res.json({ media: docs.map(toMediaDTO) });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to load media library' });
      }
    }
  );

  // Update Media SEO metadata (altText, title, tags) without modifying binary
  router.patch(
    '/:fileId',
    requireAuth,
    requireStaff,
    requirePermission('update'),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const data: Record<string, any> = {};
        if (typeof req.body?.title === 'string') data.title = req.body.title.trim().slice(0, 200);
        if (typeof req.body?.altText === 'string') data.altText = req.body.altText.trim().slice(0, 300);
        if (typeof req.body?.notes === 'string') data.notes = req.body.notes.trim().slice(0, 1000);
        if (Array.isArray(req.body?.tags)) {
          data.tagsJson = req.body.tags.map((t: any) => String(t).trim()).filter(Boolean).slice(0, 20);
        }
        if (Object.keys(data).length === 0) {
          return res.status(400).json({ error: 'No valid metadata fields provided' });
        }
        const existing = await prisma.mediaAsset.findFirst({
          where: { fileId: String(req.params.fileId), isDeleted: false },
        });
        if (!existing) return res.status(404).json({ error: 'Image not found' });
        if (existing.branchId && req.user && !canAccessBranch(req.user, existing.branchId)) {
          return res.status(403).json({ error: 'Forbidden: Branch access denied' });
        }

        const updated = await prisma.mediaAsset.update({
          where: { fileId: existing.fileId },
          data,
        });
        res.json({ media: toMediaDTO(updated) });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to update media metadata' });
      }
    }
  );

  // Authorized delivery URL resolver (public CDN/B2 URL for public assets, short-lived signed URL for private assets)
  router.get(
    '/:fileId/signed-url',
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const result = await getAuthorizedMediaAccessUrl(String(req.params.fileId));
        if (!result) return res.status(404).json({ error: 'Image not found' });

        if (result.visibility === 'PRIVATE') {
          const token = extractToken(req);
          const payload = token ? verifyAuthToken(token) : null;
          if (!payload) {
            if (isDevAuthBypassEnabled()) {
              req.user = {
                userId: 'USR-ADMIN-01',
                username: 'admin',
                fullName: 'Giriraj Super Admin',
                role: 'SUPER_ADMIN',
                branchIds: ['BR-001'],
                tokenVersion: 1,
              };
            } else {
              return res.status(401).json({ error: 'Authentication required' });
            }
          } else {
            req.user = payload;
          }

          if (req.user.role === 'CUSTOMER') {
            if (result.meta.customerId !== req.user.customerId) {
              return res.status(403).json({ error: 'Forbidden: Unauthorized image access' });
            }
          } else if (!canAccessBranch(req.user, result.meta.branchId)) {
            return res.status(403).json({ error: 'Forbidden: Branch access denied' });
          }
        }

        return res.json({
          ok: true,
          fileId: result.meta.fileId,
          url: result.url,
          visibility: result.visibility,
          storageProvider: result.storageProvider,
          expiresAt: result.expiresAt,
        });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to resolve media URL' });
      }
    }
  );

  // Stream / retrieve image binary from Backblaze B2 or Hostinger persistent filesystem
  router.get(
    '/:fileId',
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const result = await getMediaBinaryFromStorage(String(req.params.fileId));
        if (!result) return res.status(404).json({ error: 'Image not found' });

        const { meta, buffer } = result;
        if (!PUBLIC_MEDIA_CATEGORIES.has(meta.category)) {
          const token = extractToken(req);
          const payload = token ? verifyAuthToken(token) : null;
          if (!payload) {
            if (isDevAuthBypassEnabled()) {
              req.user = {
                userId: 'USR-ADMIN-01',
                username: 'admin',
                fullName: 'Giriraj Super Admin',
                role: 'SUPER_ADMIN',
                branchIds: ['BR-001'],
                tokenVersion: 1,
              };
            } else {
              return res.status(401).json({ error: 'Authentication required' });
            }
          } else {
            req.user = payload;
          }

          if (req.user.role === 'CUSTOMER') {
            if (meta.customerId !== req.user.customerId) {
              return res.status(403).json({ error: 'Forbidden: Unauthorized image access' });
            }
          } else if (!canAccessBranch(req.user, meta.branchId)) {
            return res.status(403).json({ error: 'Forbidden: Branch access denied' });
          }
        }

        const targetWidth = resolveRequestedWidth(req.query.w);
        const wantWebp =
          String(req.query.fmt || '').toLowerCase() === 'webp' ||
          (targetWidth !== null && String(req.headers.accept || '').includes('image/webp'));

        const variantSuffix = targetWidth || wantWebp ? `-w${targetWidth || 'orig'}-${wantWebp ? 'webp' : 'orig'}` : '';
        const etag = `"${meta.checksum}${variantSuffix}"`;
        const cacheControl = PUBLIC_MEDIA_CATEGORIES.has(meta.category)
          ? 'public, max-age=86400, stale-while-revalidate=604800'
          : 'private, max-age=3600';

        res.setHeader('ETag', etag);
        res.setHeader('Cache-Control', cacheControl);
        res.setHeader('Vary', 'Accept');
        res.setHeader('X-Content-Type-Options', 'nosniff');

        if (req.headers['if-none-match'] === etag) {
          return res.status(304).end();
        }

        let outBuf = buffer;
        let outMime = meta.mimeType;

        if ((targetWidth || wantWebp) && meta.mimeType.startsWith('image/') && !meta.mimeType.includes('svg')) {
          const cacheKey = `${meta.checksum}${variantSuffix}`;
          const cached = RESIZED_MEDIA_CACHE.get(cacheKey);
          if (cached) {
            outBuf = cached.buf;
            outMime = cached.mime;
          } else {
            try {
              const sharpMod = await import('sharp');
              const sharpFn = (sharpMod as any).default || sharpMod;
              let pipeline = sharpFn(buffer, { failOn: 'none' }).rotate();
              if (targetWidth) {
                pipeline = pipeline.resize({ width: targetWidth, withoutEnlargement: true });
              }
              if (wantWebp) {
                pipeline = pipeline.webp({ quality: 80, effort: 4 });
                outMime = 'image/webp';
              }
              outBuf = await pipeline.toBuffer();
              setResizedCache(cacheKey, { buf: outBuf, mime: outMime });
            } catch {
              // Fallback safely to original buffer if sharp transform fails
              outBuf = buffer;
              outMime = meta.mimeType;
            }
          }
        }

        res.setHeader('Content-Type', outMime);
        res.setHeader('Content-Length', String(outBuf.length));
        res.send(outBuf);
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to retrieve image' });
      }
    }
  );

  // Delete an image (protects historical order/product/category/collection references with HTTP 409)
  router.delete(
    '/:fileId',
    requireAuth,
    requireStaff,
    requirePermission('update'),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const fileId = String(req.params.fileId);
        const doc = await prisma.mediaAsset.findUnique({ where: { fileId } });
        if (!doc) return res.status(404).json({ error: 'Image not found' });

        if (!canAccessBranch(req.user!, doc.branchId)) {
          return res.status(403).json({ error: 'Forbidden: Branch access denied' });
        }

        const detachFromOrder = String(req.query.detachOrder || '') === 'true';
        if (detachFromOrder && doc.legacyOrderId) {
          const existingOrder = await prisma.order.findUnique({
            where: { id: doc.legacyOrderId },
            include: { garmentSpecs: true },
          });
          if (existingOrder) {
            const currentRefs: any[] = Array.isArray(existingOrder.referenceImagesJson)
              ? (existingOrder.referenceImagesJson as any[])
              : [];
            await prisma.$transaction(async (tx) => {
              await tx.order.update({
                where: { id: existingOrder.id },
                data: {
                  referenceImagesJson: currentRefs.filter((r) => r.id !== fileId && r.mediaId !== fileId),
                },
              });
              await tx.orderReferenceMedia.deleteMany({
                where: { orderId: existingOrder.id, mediaId: fileId },
              });
              for (const spec of existingOrder.garmentSpecs) {
                const sRefs = Array.isArray(spec.referenceImagesJson) ? (spec.referenceImagesJson as any[]) : [];
                await tx.orderGarmentSpec.update({
                  where: { id: spec.id },
                  data: {
                    referenceImagesJson: sRefs.filter((r: any) => r.id !== fileId && r.mediaId !== fileId),
                  },
                });
              }
            });
          }
        }

        const resDel = await deleteMediaFromStorage(fileId);
        if (resDel.conflictRefs && resDel.conflictRefs.length > 0) {
          return res.status(409).json({
            error: 'Cannot delete referenced media asset used by historical orders or storefront entities.',
            references: resDel.conflictRefs,
          });
        }
        res.json({ deleted: true, fileId });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to delete image' });
      }
    }
  );

  return router;
}

export function createLegacyMediaFallbackHandler(isDbConnected: () => boolean) {
  return async (req: Request, res: Response, next: () => void) => {
    if (!isDbConnected()) return next();
    try {
      const prisma = getPrisma();
      const lookupPath = decodeURIComponent(req.path || '');
      const doc = await prisma.mediaAsset.findFirst({
        where: {
          title: lookupPath,
          category: 'CATALOG_PRODUCT',
          isDeleted: false,
        },
        select: { fileId: true },
      });
      if (!doc?.fileId) return next();

      const result = await getMediaBinaryFromStorage(doc.fileId);
      if (!result) return next();

      res.setHeader('Content-Type', result.meta.mimeType);
      res.setHeader('Content-Length', String(result.buffer.length));
      res.setHeader('ETag', `"${result.meta.checksum}"`);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(result.buffer);
    } catch {
      next();
    }
  };
}
