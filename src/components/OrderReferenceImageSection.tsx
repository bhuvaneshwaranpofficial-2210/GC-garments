import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  Eye,
  Trash2,
  RefreshCw,
  Image as ImageIcon,
  AlertCircle,
  Loader2,
  Tag,
  ClipboardPaste,
  Printer,
} from 'lucide-react';
import { Order, OrderReferenceImage } from '../types/order';
import { api } from '../services/api';
import { ImagePreviewModal } from './ImagePreviewModal';
import { formatDateDDMMYYYY } from '../utils/dateFormat';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

interface OrderReferenceImageSectionProps {
  order: Order;
  onImagesChange: (updater: (prev: OrderReferenceImage[]) => OrderReferenceImage[]) => void;
  title?: string;
  subtitle?: string;
  readOnly?: boolean;
  allowPrint?: boolean;
}

function escapePrintHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printOrderReferenceImages(order: Order, targetImages: OrderReferenceImage[]): void {
  if (!targetImages || targetImages.length === 0) return;

  // Print directly via a hidden iframe so no extra browser popup/tab opens
  const existingFrame = document.getElementById('gcg-ref-print-iframe');
  if (existingFrame && existingFrame.parentNode) {
    existingFrame.parentNode.removeChild(existingFrame);
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'gcg-ref-print-iframe';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    return;
  }

  const c = (order.customer || {}) as any;
  const dueDateRaw = order.billing?.dueDate || '';
  const dueDateFormatted = dueDateRaw ? formatDateDDMMYYYY(dueDateRaw) : '—';
  const rNoDisplay = c.oldRNo ? `${c.customerId || '—'} (Old: ${c.oldRNo})` : (c.customerId || '—');

  const imagesHtml = targetImages
    .map(
      (img, idx) => `
      <div class="img-block${idx > 0 ? ' next-page' : ''}">
        ${
          targetImages.length > 1 || img.garmentType || img.notes
            ? `<div class="img-caption">
                <strong>${escapePrintHtml(img.garmentType || `Reference Image ${idx + 1}`)}</strong>
                ${img.notes ? `<span> — ${escapePrintHtml(img.notes)}</span>` : ''}
              </div>`
            : ''
        }
        <img src="${escapePrintHtml(img.url)}" alt="${escapePrintHtml(img.title || 'Customer Design Reference')}" />
      </div>`
    )
    .join('\n');

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Design Reference — ${escapePrintHtml(order.id)} (${escapePrintHtml(c.customerName || 'Customer')})</title>
    <style>
      @page { size: A4 portrait; margin: 10mm; }
      * { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 0;
        font-family: 'Segoe UI', Arial, sans-serif;
        color: #111827;
        background: #ffffff;
      }
      .header-card {
        border: 2px solid #2B211E;
        border-radius: 6px;
        padding: 8px 12px;
        margin-bottom: 10px;
      }
      .brand-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid #d1d5db;
        padding-bottom: 5px;
        margin-bottom: 6px;
      }
      .brand-title {
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.08em;
        color: #2B211E;
        text-transform: uppercase;
      }
      .doc-label {
        font-size: 10px;
        font-weight: 700;
        color: #4b5563;
        text-transform: uppercase;
      }
      .meta-grid {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 6px;
      }
      .meta-item {
        background: #f9fafb;
        border: 1px solid #e5e7eb;
        border-radius: 4px;
        padding: 4px 7px;
      }
      .meta-label {
        font-size: 8.5px;
        font-weight: 700;
        text-transform: uppercase;
        color: #6b7280;
        letter-spacing: 0.04em;
      }
      .meta-value {
        font-size: 12px;
        font-weight: 800;
        color: #111827;
        margin-top: 2px;
        word-break: break-word;
      }
      .img-block {
        margin: 0;
        text-align: center;
        page-break-inside: avoid;
      }
      .img-block.next-page {
        page-break-before: always;
      }
      .img-caption {
        font-size: 11px;
        color: #374151;
        margin-bottom: 6px;
        text-align: left;
      }
      .img-block img {
        max-width: 100%;
        max-height: 215mm;
        object-fit: contain;
        border: 1px solid #d1d5db;
        border-radius: 4px;
        display: block;
        margin: 0 auto;
      }
    </style>
  </head>
  <body>
    <div class="header-card">
      <div class="brand-row">
        <span class="brand-title">Giriraj City Garments</span>
        <span class="doc-label">Customer Design Reference</span>
      </div>
      <div class="meta-grid">
        <div class="meta-item">
          <div class="meta-label">Name</div>
          <div class="meta-value">${escapePrintHtml(c.customerName || '—')}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Order No</div>
          <div class="meta-value">${escapePrintHtml(order.id || '—')}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">R.No</div>
          <div class="meta-value">${escapePrintHtml(rNoDisplay)}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Phone No</div>
          <div class="meta-value">${escapePrintHtml(c.primaryPhone || '—')}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Due Date</div>
          <div class="meta-value">${escapePrintHtml(dueDateFormatted)}</div>
        </div>
      </div>
    </div>
    ${imagesHtml}
  </body>
</html>`;

  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  };

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    win.addEventListener('afterprint', cleanup, { once: true });
    setTimeout(() => {
      win.focus();
      win.print();
      setTimeout(cleanup, 60000);
    }, 150);
  };

  const imgs = Array.from(doc.images || []);
  let remaining = imgs.length;
  if (remaining === 0) {
    triggerPrint();
  } else {
    imgs.forEach((img) => {
      if (img.complete) {
        remaining -= 1;
        if (remaining <= 0) triggerPrint();
      } else {
        img.addEventListener('load', () => {
          remaining -= 1;
          if (remaining <= 0) triggerPrint();
        });
        img.addEventListener('error', () => {
          remaining -= 1;
          if (remaining <= 0) triggerPrint();
        });
      }
    });
    setTimeout(triggerPrint, 3500);
  }
}

export function getAllOrderReferenceImages(order: Order | null | undefined): OrderReferenceImage[] {
  if (!order) return [];
  const map = new Map<string, OrderReferenceImage>();

  if (Array.isArray(order.referenceImages)) {
    for (const img of order.referenceImages) {
      if (img && img.url) {
        map.set(img.id || img.mediaId || img.url, img);
      }
    }
  }

  if (Array.isArray(order.garmentSpecs)) {
    for (const spec of order.garmentSpecs) {
      if (Array.isArray(spec.referenceImages)) {
        for (const img of spec.referenceImages) {
          if (img && img.url && !map.has(img.id || img.url)) {
            map.set(img.id || img.url, {
              ...img,
              garmentItemId: (img as any).garmentItemId || spec.id,
              garmentType: (img as any).garmentType || spec.category || spec.title,
            });
          }
        }
      }
    }
  }

  return Array.from(map.values());
}

export const OrderReferenceImageSection: React.FC<OrderReferenceImageSectionProps> = ({
  order,
  onImagesChange,
  title = 'DESIGN / GARMENT REFERENCE IMAGE',
  subtitle = 'Optional — upload or capture customer reference photos (JPG, PNG, WEBP up to 15 MB). Stored in Hostinger Media Vault.',
  readOnly = false,
  allowPrint = false,
}) => {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedGarmentId, setSelectedGarmentId] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<OrderReferenceImage | null>(null);
  const [previewImage, setPreviewImage] = useState<OrderReferenceImage | null>(null);

  const images = getAllOrderReferenceImages(order);

  // Build garment choices from garmentSpecs or active garmentQuantities
  const garmentOptions: { id: string; label: string }[] = React.useMemo(() => {
    if (Array.isArray(order.garmentSpecs) && order.garmentSpecs.length > 0) {
      return order.garmentSpecs.map((s, idx) => ({
        id: s.id,
        label: s.title || `${s.category || 'Garment'} ${idx + 1}`,
      }));
    }
    return (order.garmentQuantities || [])
      .filter((g) => Number(g.quantity) > 0)
      .map((g) => ({
        id: g.id,
        label: g.label || g.category,
      }));
  }, [order.garmentSpecs, order.garmentQuantities]);

  const validateImageDimensions = (file: File): Promise<{ width: number; height: number }> =>
    new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        const width = img.naturalWidth;
        const height = img.naturalHeight;
        URL.revokeObjectURL(objectUrl);
        if (width < 10 || height < 10) {
          reject(new Error('Image dimensions are too small or invalid.'));
          return;
        }
        resolve({ width, height });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Invalid or corrupted image file.'));
      };
      img.src = objectUrl;
    });

  const handleFileSelected = async (
    file: File | undefined,
    replaceImg: OrderReferenceImage | null = null
  ) => {
    if (!file) return;
    setErrorMsg(null);

    const mime = (file.type || '').toLowerCase();
    if (!ALLOWED_TYPES.includes(mime)) {
      setErrorMsg('Invalid format. Please upload a JPG, JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setErrorMsg('File too large. Maximum allowed image size is 15 MB.');
      return;
    }

    setIsUploading(true);
    try {
      const dims = await validateImageDimensions(file);
      const targetGarmentId = replaceImg?.garmentItemId ?? selectedGarmentId;
      const matchedOpt = garmentOptions.find((g) => g.id === targetGarmentId);
      const garmentType = replaceImg?.garmentType || matchedOpt?.label || 'General Design';

      const res = await api.uploadOrderReferenceImage({
        file,
        orderId: order.id,
        garmentItemId: targetGarmentId || undefined,
        garmentType,
        customerId: order.customer?.customerId || '',
        branchId: order.branchId || 'BR-001',
        title: `${garmentType} Reference`,
        notes: (replaceImg?.notes ?? notes).trim(),
        replaceMediaId: replaceImg?.mediaId || replaceImg?.id,
        width: dims.width,
        height: dims.height,
      });

      if (!res.ok || !res.media) {
        setErrorMsg(res.error || 'Failed to upload image to Media Vault.');
        return;
      }

      const newRef: OrderReferenceImage = {
        id: res.media.fileId,
        mediaId: res.media.fileId,
        url: res.media.url,
        title: res.media.title,
        notes: res.media.notes || '',
        garmentItemId: res.media.garmentItemId || targetGarmentId || undefined,
        garmentType: res.media.garmentType || garmentType,
        originalFilename: res.media.originalFilename,
        mimeType: res.media.mimeType,
        fileSize: res.media.fileSize,
        checksum: res.media.checksum,
        uploadedAt: res.media.uploadedAt,
        uploadedBy: res.media.uploadedBy,
      };

      onImagesChange((prev) => {
        const filtered = replaceImg
          ? prev.filter((item) => item.id !== replaceImg.id && item.mediaId !== replaceImg.id)
          : prev;
        return [...filtered, newRef];
      });

      if (!replaceImg) {
        setNotes('');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not process selected image.');
    } finally {
      setIsUploading(false);
      setReplaceTarget(null);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const extractClipboardImage = (clipboardData: DataTransfer | null | undefined): File | null => {
    if (!clipboardData) return null;
    if (clipboardData.items) {
      for (let i = 0; i < clipboardData.items.length; i += 1) {
        const item = clipboardData.items[i];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) return f;
        }
      }
    }
    if (clipboardData.files && clipboardData.files.length > 0) {
      const f = clipboardData.files[0];
      if (f && f.type.startsWith('image/')) return f;
    }
    return null;
  };

  useEffect(() => {
    if (readOnly) return;
    const onWindowPaste = (e: ClipboardEvent) => {
      if (isUploading) return;
      const file = extractClipboardImage(e.clipboardData);
      if (file) {
        e.preventDefault();
        handleFileSelected(file, null);
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  });

  const handleRemoveImage = async (img: OrderReferenceImage) => {
    setErrorMsg(null);
    const fileId = img.mediaId || img.id;
    if (fileId) {
      const res = await api.deleteOrderReferenceImage(fileId);
      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to remove image from database.');
        return;
      }
    }
    onImagesChange((prev) => prev.filter((item) => item.id !== img.id && item.mediaId !== fileId));
  };

  return (
    <div className="bg-white rounded-[10px] border border-[#D7D1C9] shadow-2xs p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9] text-[#2B211E] flex items-center justify-center shrink-0">
            <ImageIcon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold uppercase tracking-wider text-[#2B211E]">
              {title}
            </h3>
            <p className="text-xs font-normal text-[#706862]">{subtitle}</p>
          </div>
        </div>
        {images.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-[6px] bg-[#F0EFEB] border border-[#D7D1C9] text-xs font-semibold text-[#2B211E]">
              {images.length} Image{images.length === 1 ? '' : 's'} Attached
            </span>
            {allowPrint && (
              <button
                type="button"
                onClick={() => printOrderReferenceImages(order, images)}
                className="h-9 px-3.5 rounded-[8px] bg-[#2B211E] hover:bg-[#3B2B25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Image</span>
              </button>
            )}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!readOnly && (
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isUploading) setIsDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isUploading) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
            if (isUploading) return;
            const droppedFile = e.dataTransfer?.files?.[0];
            if (droppedFile) {
              handleFileSelected(droppedFile, null);
            }
          }}
          onPaste={(e) => {
            if (isUploading) return;
            const pastedFile = extractClipboardImage(e.clipboardData);
            if (pastedFile) {
              e.preventDefault();
              handleFileSelected(pastedFile, null);
            }
          }}
          className={`p-3 rounded-[8px] border-2 transition-colors space-y-2.5 ${
            isDragging
              ? 'bg-[#3B2B25]/10 border-dashed border-[#3B2B25]'
              : 'bg-[#F0EFEB]/70 border-dashed border-[#D7D1C9]'
          }`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-black uppercase text-[#706862] mb-1">
                Associate With Garment
              </label>
              <select
                value={selectedGarmentId}
                onChange={(e) => setSelectedGarmentId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#D7D1C9] bg-white text-xs font-bold text-[#2B211E] focus:outline-none focus:border-[#3B2B25]"
              >
                <option value="">General Order Reference</option>
                {garmentOptions.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase text-[#706862] mb-1">
                Design Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Boat neck, maggam sleeve, deep U back..."
                className="w-full h-9 px-2.5 rounded-lg border border-[#D7D1C9] bg-white text-xs font-semibold text-[#2B211E] focus:outline-none focus:border-[#3B2B25]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0], null)}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0], null)}
            />
            <input
              ref={replaceInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0], replaceTarget)}
            />

            <button
              type="button"
              disabled={isUploading}
              onClick={() => uploadInputRef.current?.click()}
              className="h-9 px-3.5 rounded-lg bg-[#3B2B25] hover:bg-[#2B211E] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              {isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{isUploading ? 'Uploading...' : 'Upload Image'}</span>
            </button>

            <button
              type="button"
              disabled={isUploading}
              onClick={() => cameraInputRef.current?.click()}
              className="h-9 px-3.5 rounded-lg bg-white hover:bg-[#F0EFEB] disabled:opacity-60 text-[#3B2B25] border border-[#3B2B25]/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Capture Photo</span>
            </button>

            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#706862] ml-auto">
              <ClipboardPaste className="w-3.5 h-3.5 text-[#3B2B25]" />
              <span>
                {isDragging
                  ? 'Drop image to upload...'
                  : 'Drag & drop image here or press Ctrl+V to paste'}
              </span>
            </span>
          </div>
        </div>
      )}

      {/* Thumbnails Grid */}
      {images.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {images.map((img) => (
            <div
              key={img.id || img.url}
              className="rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB]/40 overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => setPreviewImage(img)}
                className="relative h-36 w-full bg-[#E6E3DD] overflow-hidden group cursor-pointer"
                title="View Full Image"
              >
                <img
                  src={img.url}
                  alt={img.title || 'Customer Reference'}
                  loading="lazy"
                  className="w-full h-full object-contain bg-white group-hover:scale-105 transition-transform duration-150"
                />
                <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-bold flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  Zoom
                </span>
              </button>

              <div className="p-2.5 flex-1 flex flex-col justify-between gap-2 bg-white">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#3B2B25] truncate">
                      <Tag className="w-3 h-3 shrink-0" />
                      {img.garmentType || 'General Design'}
                    </span>
                    {img.uploadedAt && (
                      <span className="text-[10px] font-semibold text-[#706862] shrink-0">
                        {formatDateDDMMYYYY(img.uploadedAt)}
                      </span>
                    )}
                  </div>
                  {img.notes && (
                    <p className="text-[11px] text-[#2B211E] font-medium line-clamp-2">{img.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 pt-1.5 border-t border-[#D7D1C9]">
                  <button
                    type="button"
                    onClick={() => setPreviewImage(img)}
                    className="flex-1 h-7 px-2 rounded-md bg-[#F0EFEB] hover:bg-[#D7D1C9] text-[#2B211E] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    <span>View</span>
                  </button>

                  {allowPrint && (
                    <button
                      type="button"
                      onClick={() => printOrderReferenceImages(order, [img])}
                      className="h-7 px-2.5 rounded-md bg-[#3B2B25] hover:bg-[#2B211E] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      title="Print Reference Image"
                    >
                      <Printer className="w-3 h-3" />
                      <span>Print</span>
                    </button>
                  )}

                  {!readOnly && (
                    <>
                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => {
                          setReplaceTarget(img);
                          replaceInputRef.current?.click();
                        }}
                        className="h-7 px-2 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        title="Replace Image"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Replace</span>
                      </button>

                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => handleRemoveImage(img)}
                        className="h-7 px-2 rounded-md bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        title="Remove Image"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-4 text-xs font-medium text-[#706862] bg-[#F0EFEB] rounded-lg border border-dashed border-[#D7D1C9]">
          No customer design reference image uploaded for this order.
        </div>
      )}

      <ImagePreviewModal image={previewImage} onClose={() => setPreviewImage(null)} />
    </div>
  );
};
