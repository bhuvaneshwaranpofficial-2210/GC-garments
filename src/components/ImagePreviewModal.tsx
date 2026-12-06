import React, { useEffect, useState } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw, Calendar, Tag, ImageOff } from 'lucide-react';
import { OrderReferenceImage } from '../types/order';
import { formatDateTimeDDMMYYYY } from '../utils/dateFormat';

interface ImagePreviewModalProps {
  image: OrderReferenceImage | null;
  onClose: () => void;
}

export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({ image, onClose }) => {
  const [zoom, setZoom] = useState(1);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setZoom(1);
    setHasError(false);
  }, [image?.id, image?.url]);

  useEffect(() => {
    if (!image) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
      if (e.key === '-') setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [image, onClose]);

  if (!image) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-4xl max-h-[94vh] rounded-[8px] shadow-2xl border border-[#E2E8F0] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 bg-[#1E293B] text-white flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-black truncate">
                {image.title || 'Customer Design Reference'}
              </h3>
              {image.garmentType && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-white/20 text-[11px] font-bold">
                  <Tag className="w-3 h-3" />
                  {image.garmentType}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#E8DDEC] mt-0.5 flex-wrap">
              {image.uploadedAt && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {formatDateTimeDDMMYYYY(image.uploadedAt)}
                </span>
              )}
              {image.fileSize ? (
                <span>{(image.fileSize / 1024).toFixed(0)} KB</span>
              ) : null}
              {image.uploadedBy && <span>By {image.uploadedBy}</span>}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
              className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-black px-1.5 min-w-[44px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
              className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="Reset Zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-lg bg-white text-[#1E293B] hover:bg-slate-100 text-xs font-black flex items-center gap-1 cursor-pointer ml-1"
              aria-label="Close Preview"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Image Viewport */}
        <div className="flex-1 bg-slate-900/95 overflow-auto flex items-center justify-center p-4 min-h-[300px]">
          {hasError ? (
            <div className="text-center text-slate-300 space-y-2 py-12">
              <ImageOff className="w-10 h-10 mx-auto text-slate-400" />
              <p className="text-sm font-bold">Reference image could not be loaded</p>
              <p className="text-xs text-slate-400">It may have been removed or you may lack permission.</p>
            </div>
          ) : (
            <img
              src={image.url}
              alt={image.title || 'Reference Image'}
              onError={() => setHasError(true)}
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'center center',
                transition: 'transform 150ms ease',
              }}
              className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-lg select-none"
            />
          )}
        </div>

        {/* Footer Notes */}
        {image.notes && (
          <div className="px-4 sm:px-5 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] text-xs font-semibold text-[#0F172A]">
            <span className="font-black text-[#1E293B] uppercase mr-2">Design Notes:</span>
            {image.notes}
          </div>
        )}
      </div>
    </div>
  );
};
