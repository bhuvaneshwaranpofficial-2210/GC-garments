import { Router, Request, Response } from 'express';
import multer from 'multer';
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
import { OrderModel } from '../models/Order';
import { MediaAssetModel, PUBLIC_MEDIA_CATEGORIES } from '../models/MediaAsset';
import {
  MAX_MEDIA_FILE_SIZE_BYTES,
  saveBinaryImageToMongo,
  getMediaBinaryFromMongo,
  deleteMediaFromMongo,
  toMediaDTO,
} from '../services/mediaStorageService';

export function createMediaRouter(isDbConnected: () => boolean) {
  const router = Router();

  // Strictly memoryStorage — binaries go directly into MongoDB Atlas (BSON / GridFS), never local disk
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

  // Upload (or safely replace) an Order Reference Image into MongoDB Atlas
  router.post(
    '/order-reference',
    requireAuth,
    requireStaff,
    requirePermission('create'),
    (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) {
        return res.status(503).json({ error: 'Database unavailable. Cannot store image in MongoDB.' });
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

          // 1. Save new image binary to MongoDB Atlas FIRST (so replacement never destroys valid image on failure)
          const savedMedia = await saveBinaryImageToMongo({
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

          // 2. If order already exists in MongoDB, attach the media reference to it
          if (orderId) {
            const existingOrder = await OrderModel.findOne({ id: orderId });
            if (existingOrder) {
              if (!canAccessBranch(req.user!, (existingOrder as any).branchId)) {
                // Compensating cleanup to avoid orphaned media
                await deleteMediaFromMongo(savedMedia.fileId);
                return res.status(403).json({ error: 'Forbidden: Order branch access denied' });
              }

              const refEntry = {
                id: savedMedia.fileId,
                mediaId: savedMedia.fileId,
                url: savedMedia.url,
                title: savedMedia.title,
                notes: savedMedia.notes,
                garmentItemId: savedMedia.garmentItemId,
                garmentType: savedMedia.garmentType,
                originalFilename: savedMedia.originalFilename,
                mimeType: savedMedia.mimeType,
                fileSize: savedMedia.fileSize,
                checksum: savedMedia.checksum,
                uploadedAt: savedMedia.uploadedAt,
                uploadedBy: savedMedia.uploadedBy,
              };

              const currentRefs: any[] = Array.isArray((existingOrder as any).referenceImages)
                ? [...(existingOrder as any).referenceImages]
                : [];
              const filteredRefs = replaceMediaId
                ? currentRefs.filter((r) => r.id !== replaceMediaId && r.mediaId !== replaceMediaId)
                : currentRefs;
              filteredRefs.push(refEntry);
              (existingOrder as any).referenceImages = filteredRefs;

              if (Array.isArray(existingOrder.garmentSpecs) && garmentItemId) {
                existingOrder.garmentSpecs = existingOrder.garmentSpecs.map((spec: any) => {
                  if (spec.id !== garmentItemId) return spec;
                  const specRefs = Array.isArray(spec.referenceImages) ? [...spec.referenceImages] : [];
                  const nextSpecRefs = replaceMediaId
                    ? specRefs.filter((r: any) => r.id !== replaceMediaId && r.mediaId !== replaceMediaId)
                    : specRefs;
                  nextSpecRefs.push(refEntry);
                  return { ...spec, referenceImages: nextSpecRefs };
                });
              }

              await existingOrder.save();
            }
          }

          // 3. Only after new image & order link succeeded, remove replaced image if requested
          if (replaceMediaId) {
            await deleteMediaFromMongo(replaceMediaId).catch((e) =>
              console.warn('Old media cleanup warning:', e)
            );
          }

          res.status(201).json({ media: savedMedia });
        } catch (uploadErr: any) {
          res.status(400).json({ error: uploadErr?.message || 'Failed to store reference image in MongoDB' });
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
        const order = await OrderModel.findOne({ id: orderId }).lean();
        if (order) {
          if (req.user?.role === 'CUSTOMER') {
            if (order.customer?.customerId !== req.user.customerId) {
              return res.status(403).json({ error: 'Forbidden: Cannot access another customer order images' });
            }
          } else if (!canAccessBranch(req.user!, (order as any).branchId)) {
            return res.status(403).json({ error: 'Forbidden: Branch access denied' });
          }
        } else if (req.user?.role === 'CUSTOMER') {
          return res.status(403).json({ error: 'Forbidden' });
        }

        const docs = await MediaAssetModel.find({ orderId, isDeleted: false })
          .sort({ uploadedAt: 1 })
          .lean();
        res.json({ images: docs.map(toMediaDTO) });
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
        const doc = await MediaAssetModel.findOne({
          fileId: String(req.params.fileId),
          isDeleted: false,
        }).lean();
        if (!doc) return res.status(404).json({ error: 'Image not found' });

        if (req.user?.role === 'CUSTOMER') {
          if (doc.customerId !== req.user.customerId) {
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

  // Central ERP Media Library listing (authenticated staff only, supports category & search filter)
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
        const filter: any = { isDeleted: false };
        if (category && category !== 'ALL') filter.category = category;
        if (q) {
          const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
          filter.$or = [
            { title: regex },
            { altText: regex },
            { originalFilename: regex },
            { fileId: regex },
            { tags: regex },
          ];
        }
        const docs = await MediaAssetModel.find(filter).sort({ uploadedAt: -1 }).limit(200).lean();
        res.json({ media: docs.map(toMediaDTO) });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to load media library' });
      }
    }
  );

  // Update Media SEO metadata (altText, title, tags, category) without modifying binary
  router.patch(
    '/:fileId',
    requireAuth,
    requireStaff,
    requirePermission('update'),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const updates: Record<string, any> = {};
        if (typeof req.body?.title === 'string') updates.title = req.body.title.trim().slice(0, 200);
        if (typeof req.body?.altText === 'string') updates.altText = req.body.altText.trim().slice(0, 300);
        if (typeof req.body?.notes === 'string') updates.notes = req.body.notes.trim().slice(0, 1000);
        if (Array.isArray(req.body?.tags)) {
          updates.tags = req.body.tags.map((t: any) => String(t).trim()).filter(Boolean).slice(0, 20);
        }
        if (Object.keys(updates).length === 0) {
          return res.status(400).json({ error: 'No valid metadata fields provided' });
        }
        const updated = await MediaAssetModel.findOneAndUpdate(
          { fileId: String(req.params.fileId), isDeleted: false },
          { $set: updates },
          { new: true }
        ).lean();
        if (!updated) return res.status(404).json({ error: 'Image not found' });
        res.json({ media: toMediaDTO(updated) });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to update media metadata' });
      }
    }
  );

  // Stream / retrieve image binary from MongoDB Atlas
  // Public storefront website assets (CATALOG_PRODUCT, HERO_BANNER, CATEGORY_BANNER, etc.) are readable publicly;
  // private customer/order reference images enforce strict authentication, RBAC, and branch/customer ownership.
  router.get(
    '/:fileId',
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const result = await getMediaBinaryFromMongo(String(req.params.fileId));
        if (!result) return res.status(404).json({ error: 'Image not found' });

        const { meta, buffer, stream } = result;
        if (!PUBLIC_MEDIA_CATEGORIES.includes(meta.category)) {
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

        res.setHeader('Content-Type', meta.mimeType);
        res.setHeader('Content-Length', String(meta.fileSize));
        res.setHeader('ETag', `"${meta.checksum}"`);
        res.setHeader('Cache-Control', meta.category === 'CATALOG_PRODUCT' ? 'public, max-age=86400' : 'private, max-age=3600');
        res.setHeader('X-Content-Type-Options', 'nosniff');

        if (stream) {
          stream.on('error', () => {
            if (!res.headersSent) res.status(500).end();
          });
          stream.pipe(res);
          return;
        }

        res.send(buffer);
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to retrieve image' });
      }
    }
  );

  // Delete an image from MongoDB Atlas and unlink from order
  router.delete(
    '/:fileId',
    requireAuth,
    requireStaff,
    requirePermission('update'),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const fileId = String(req.params.fileId);
        const doc = await MediaAssetModel.findOne({ fileId }).lean();
        if (!doc) return res.status(404).json({ error: 'Image not found' });

        if (!canAccessBranch(req.user!, doc.branchId)) {
          return res.status(403).json({ error: 'Forbidden: Branch access denied' });
        }

        if (doc.orderId) {
          const existingOrder = await OrderModel.findOne({ id: doc.orderId });
          if (existingOrder) {
            const currentRefs: any[] = Array.isArray((existingOrder as any).referenceImages)
              ? (existingOrder as any).referenceImages
              : [];
            (existingOrder as any).referenceImages = currentRefs.filter(
              (r) => r.id !== fileId && r.mediaId !== fileId
            );
            if (Array.isArray(existingOrder.garmentSpecs)) {
              existingOrder.garmentSpecs = existingOrder.garmentSpecs.map((spec: any) => ({
                ...spec,
                referenceImages: Array.isArray(spec.referenceImages)
                  ? spec.referenceImages.filter((r: any) => r.id !== fileId && r.mediaId !== fileId)
                  : [],
              }));
            }
            await existingOrder.save();
          }
        }

        await deleteMediaFromMongo(fileId);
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
      const lookupPath = decodeURIComponent(req.path || '');
      const doc = await MediaAssetModel.findOne({
        title: lookupPath,
        category: 'CATALOG_PRODUCT',
        isDeleted: false,
      })
        .select('fileId')
        .lean();
      if (!doc?.fileId) return next();

      const result = await getMediaBinaryFromMongo(doc.fileId);
      if (!result) return next();

      res.setHeader('Content-Type', result.meta.mimeType);
      res.setHeader('Content-Length', String(result.meta.fileSize));
      res.setHeader('ETag', `"${result.meta.checksum}"`);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');

      if (result.stream) {
        result.stream.pipe(res);
        return;
      }
      res.send(result.buffer);
    } catch {
      next();
    }
  };
}
