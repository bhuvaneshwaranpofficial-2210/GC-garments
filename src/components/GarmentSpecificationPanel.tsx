import React, { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, Check, Info, Camera, Upload, Trash2, Loader2, BookOpen, Sparkles } from 'lucide-react';
import type { GarmentSpecification, OrderReferenceImage } from '../types/order';
import { api } from '../services/api';
import {
  NeckDesignCatalogueModal,
  type SelectedCatalogueNeckPair,
} from './NeckDesignCatalogueModal';
import {
  formatCatalogueDisplayCode,
  formatCombinedCatalogueSummary,
} from '../data/neckDesignCatalog';
import {
  ANARKALI_MODEL_OPTIONS,
  BLOUSE_DESIGN_OPTIONS,
  BLOUSE_LINING_MATERIAL_OPTIONS,
  BLOUSE_LINING_OPTIONS,
  BLOUSE_SLEEVE_OPTIONS,
  BLOUSE_TYPE_OPTIONS,
  FROCK_LENGTH_OPTIONS,
  LONG_TOP_FLARE_OPTIONS,
  LONG_TOP_SLIT_OPTIONS,
  MATERIAL_SOURCE_OPTIONS,
  NECK_SHAPE_CATALOG,
  OFF_SAREE_COMPONENT_OPTIONS,
  OFF_SAREE_SKIRT_MODEL_OPTIONS,
  SAREE_FINISHING_OPTIONS,
  buildGarmentSpecPatchFromDynamic,
  decodeDynamicSpecsFromNeckDepthNotes,
  getGarmentSpecBadges,
  resolveGarmentSpecFamily,
  sanitizeDynamicSpecs,
  type DynamicGarmentSpecData,
  type OffSareeComponentOption,
  type SareeFinishingOption,
} from '../data/garmentSpecifications';

interface GarmentSpecificationPanelProps {
  garmentSpecs: GarmentSpecification[];
  onUpdateSpec: (index: number, fields: Partial<GarmentSpecification>) => void;
  orderId?: string;
  customerId?: string;
  branchId?: string;
}

export const GarmentSpecificationPanel: React.FC<GarmentSpecificationPanelProps> = ({
  garmentSpecs,
  onUpdateSpec,
  orderId,
  customerId,
  branchId,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [catalogueModalOpen, setCatalogueModalOpen] = useState(false);
  const [catalogueModalTab, setCatalogueModalTab] = useState<'FRONT' | 'BACK'>('FRONT');
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeIdx >= garmentSpecs.length && garmentSpecs.length > 0) {
      setActiveIdx(garmentSpecs.length - 1);
    }
  }, [garmentSpecs.length, activeIdx]);

  if (!Array.isArray(garmentSpecs) || garmentSpecs.length === 0) {
    return null;
  }

  const safeIdx = Math.min(activeIdx, garmentSpecs.length - 1);
  const spec = garmentSpecs[safeIdx];
  const family = resolveGarmentSpecFamily(spec.category || spec.title);
  const currentDynamic: DynamicGarmentSpecData =
    spec.dynamicSpecs ||
    decodeDynamicSpecsFromNeckDepthNotes(spec.neckDepthNotes).dynamicSpecs || {
      specVersion: 2,
      family,
    };

  const applyDynamicUpdate = (partial: Partial<DynamicGarmentSpecData>) => {
    const merged: Partial<DynamicGarmentSpecData> = {
      ...currentDynamic,
      ...partial,
      specVersion: 2,
      family,
    };
    const patch = buildGarmentSpecPatchFromDynamic(spec.category || spec.title, merged);
    onUpdateSpec(safeIdx, patch);
  };

  const toggleSareeFinishing = (opt: SareeFinishingOption) => {
    const cur = Array.isArray(currentDynamic.sareeFinishing) ? currentDynamic.sareeFinishing : [];
    const next = cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt];
    applyDynamicUpdate({ sareeFinishing: next });
  };

  const toggleOffSareeComponent = (comp: OffSareeComponentOption) => {
    const cur = Array.isArray(currentDynamic.offSareeComponents)
      ? currentDynamic.offSareeComponents
      : [];
    const next = cur.includes(comp) ? cur.filter((x) => x !== comp) : [...cur, comp];
    applyDynamicUpdate({
      offSareeEnabled: true,
      offSareeComponents: next,
      ...(next.includes('Skirt') ? {} : { offSareeSkirtModel: undefined }),
      ...(next.includes('Half Saree') ? {} : { sareeFinishing: undefined }),
    });
  };

  const handleMaterialPhotoFile = async (file?: File | null) => {
    if (!file) return;
    setPhotoError(null);
    const mime = (file.type || '').toLowerCase();
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mime)) {
      setPhotoError('Please select a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setPhotoError('Image must be under 15 MB.');
      return;
    }
    setIsUploadingPhoto(true);
    try {
      const pieceLabel = spec.title || spec.category || `Garment ${safeIdx + 1}`;
      const res = await api.uploadOrderReferenceImage({
        file,
        orderId: orderId || '',
        garmentItemId: spec.id,
        garmentType: pieceLabel,
        customerId: customerId || '',
        branchId: branchId || 'BR-001',
        title: `${pieceLabel} — Material Photo`,
        notes: currentDynamic.materialSource ? `Material: ${currentDynamic.materialSource}` : 'Material Photo',
      });
      if (!res.ok || !res.media) {
        setPhotoError(res.error || 'Failed to upload material photo.');
        return;
      }
      const newImg: OrderReferenceImage = {
        id: res.media.fileId,
        mediaId: res.media.fileId,
        url: res.media.url,
        title: res.media.title || `${pieceLabel} — Material Photo`,
        notes: res.media.notes || '',
        garmentItemId: spec.id,
        garmentType: pieceLabel,
      };
      const existingImgs = Array.isArray(spec.referenceImages) ? spec.referenceImages : [];
      onUpdateSpec(safeIdx, { referenceImages: [...existingImgs, newImg] });
    } catch (err: any) {
      setPhotoError(err?.message || 'Upload failed. Please try again.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleRemoveMaterialPhoto = (imgId: string) => {
    const existingImgs = Array.isArray(spec.referenceImages) ? spec.referenceImages : [];
    onUpdateSpec(safeIdx, {
      referenceImages: existingImgs.filter((im) => (im.id || im.mediaId || im.url) !== imgId),
    });
  };

  const handleWhatsappDesignPhotoFile = async (file?: File | null) => {
    if (!file) return;
    setPhotoError(null);
    const mime = (file.type || '').toLowerCase();
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mime)) {
      setPhotoError('Please select a JPG, PNG, or WEBP image for WhatsApp Design.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setPhotoError('WhatsApp Design image must be under 15 MB.');
      return;
    }
    setIsUploadingPhoto(true);
    try {
      const pieceLabel = spec.title || spec.category || `Garment ${safeIdx + 1}`;
      const res = await api.uploadOrderReferenceImage({
        file,
        orderId: orderId || '',
        garmentItemId: spec.id,
        garmentType: pieceLabel,
        customerId: customerId || '',
        branchId: branchId || 'BR-001',
        title: `${pieceLabel} — WhatsApp Design`,
        notes: 'WhatsApp Neck Design Reference',
      });
      if (!res.ok || !res.media) {
        setPhotoError(res.error || 'Failed to upload WhatsApp Design image.');
        return;
      }
      const newImg: OrderReferenceImage = {
        id: res.media.fileId,
        mediaId: res.media.fileId,
        url: res.media.url,
        title: res.media.title || `${pieceLabel} — WhatsApp Design`,
        notes: 'WhatsApp Neck Design Reference',
        garmentItemId: spec.id,
        garmentType: pieceLabel,
      };
      const existingImgs = Array.isArray(spec.referenceImages) ? spec.referenceImages : [];
      const mergedDynamic = sanitizeDynamicSpecs(spec.category || spec.title, {
        ...currentDynamic,
        blouseDesign: 'WhatsApp Design',
        whatsappDesignImageUrl: res.media.url,
      });
      const patch = buildGarmentSpecPatchFromDynamic(spec.category || spec.title, mergedDynamic);
      onUpdateSpec(safeIdx, {
        ...patch,
        referenceImages: [...existingImgs, newImg],
      });
    } catch (err: any) {
      setPhotoError(err?.message || 'WhatsApp Design upload failed.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const renderNeckDesignIcon = (des: string) => {
    if (des === 'Round Neck') {
      return (
        <svg
          viewBox="0 0 18 16"
          className="w-4 h-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 2.5h2.5v4.5a4.5 4.5 0 0 0 9 0V2.5H16" />
        </svg>
      );
    }
    if (des === 'Square Neck') {
      return (
        <svg
          viewBox="0 0 18 16"
          className="w-4 h-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 2.5h2.5v9.5h9V2.5H16" />
        </svg>
      );
    }
    return null;
  };

  const renderNeckDesignSelector = (label = 'Neck Design') => (
    <div className="space-y-2">
      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
        {label}
      </label>
      <div className="flex flex-wrap gap-1.5">
        {BLOUSE_DESIGN_OPTIONS.map((des) => {
          const selected = currentDynamic.blouseDesign === des;
          return (
            <button
              key={des}
              type="button"
              onClick={() => {
                applyDynamicUpdate({
                  blouseDesign: des,
                  ...(des !== 'Catalogue Design'
                    ? {
                        catalogueDesignCode: undefined,
                        catalogueFrontDesignId: undefined,
                        catalogueFrontDesignCode: undefined,
                        catalogueFrontDesignName: undefined,
                        catalogueFrontDesignImage: undefined,
                        catalogueBackDesignId: undefined,
                        catalogueBackDesignCode: undefined,
                        catalogueBackDesignName: undefined,
                        catalogueBackDesignImage: undefined,
                      }
                    : {}),
                  ...(des !== 'WhatsApp Design' ? { whatsappDesignImageUrl: undefined } : {}),
                });
                if (des === 'Catalogue Design') {
                  setCatalogueModalTab('FRONT');
                  setCatalogueModalOpen(true);
                }
              }}
              className={optionBtnClass(selected)}
            >
              {selected && <Check className="w-3 h-3" />}
              {renderNeckDesignIcon(des)}
              <span>{des}</span>
            </button>
          );
        })}
      </div>

      {/* Conditional WhatsApp Design — Required Reference Image Upload */}
      {currentDynamic.blouseDesign === 'WhatsApp Design' && (
        <div className="p-2.5 rounded-[8px] border border-emerald-300 bg-emerald-50/60 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-900">
                WhatsApp Design Image (Required)
              </span>
              <span className="text-[11px] text-emerald-800">
                Upload the WhatsApp design screenshot or photo shared by the customer.
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <label className="h-8 px-2.5 rounded-[7px] bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{isUploadingPhoto ? 'Uploading...' : 'Upload WhatsApp Image'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={isUploadingPhoto}
                  onChange={(e) => {
                    void handleWhatsappDesignPhotoFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              <label className="h-8 px-2.5 rounded-[7px] bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-400 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                <span>Camera</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  disabled={isUploadingPhoto}
                  onChange={(e) => {
                    void handleWhatsappDesignPhotoFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          {currentDynamic.whatsappDesignImageUrl ? (
            <div className="flex items-center gap-2.5 bg-white p-2 rounded-[7px] border border-emerald-200">
              <img
                src={currentDynamic.whatsappDesignImageUrl}
                alt="WhatsApp Design Reference"
                className="w-14 h-14 object-cover rounded border border-[#EFE8D8]"
              />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-emerald-900">WhatsApp Design Attached</div>
                <div className="text-[11px] text-[#4A3E2D] truncate">Saved to Backblaze B2 &amp; linked to this garment</div>
              </div>
              <button
                type="button"
                onClick={() => applyDynamicUpdate({ whatsappDesignImageUrl: undefined })}
                className="p-1.5 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                title="Remove WhatsApp Design Image"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <p className="text-[11px] font-semibold text-amber-800">
              Please upload the customer&apos;s WhatsApp design image above.
            </p>
          )}
        </div>
      )}

      {/* Conditional Shop Catalogue Design — Visual Front & Back Picker with Recommendations */}
      {currentDynamic.blouseDesign === 'Catalogue Design' && (
        <div className="p-3 rounded-[8px] border border-[#B89545] bg-[#FFFDF7] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
                <BookOpen className="w-3.5 h-3.5 text-[#8F702E]" />
                <span>GCG Shop Catalogue Designs (Front &amp; Back)</span>
              </span>
              <span className="text-[11px] text-[#8F702E] font-medium">
                Select a Front design to get instant tailor-matched Back recommendations.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setCatalogueModalTab(currentDynamic.catalogueFrontDesignId ? 'BACK' : 'FRONT');
                setCatalogueModalOpen(true);
              }}
              className="h-8 px-3 rounded-[7px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {currentDynamic.catalogueFrontDesignId || currentDynamic.catalogueBackDesignId
                  ? 'Change Designs'
                  : 'Browse 168 Designs'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Front Selected Card */}
            <div className="flex items-center gap-2.5 p-2 rounded-[8px] border border-[#D6B66B]/60 bg-white">
              <div className="w-14 h-14 rounded bg-white border border-[#EFE8D8] flex items-center justify-center overflow-hidden shrink-0">
                {currentDynamic.catalogueFrontDesignImage ? (
                  <img
                    src={currentDynamic.catalogueFrontDesignImage}
                    alt={currentDynamic.catalogueFrontDesignName || 'Front Neck Design'}
                    className="w-full h-full object-contain p-0.5"
                  />
                ) : (
                  <span className="text-[9px] font-black uppercase text-[#8F702E]">FRONT</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#8F702E]">
                  Front Neck Design
                </div>
                {currentDynamic.catalogueFrontDesignCode ? (
                  <>
                    <div className="text-xs font-extrabold text-[#111111] truncate">
                      {currentDynamic.catalogueFrontDesignCode}
                    </div>
                    <div className="text-[11px] text-[#4A3E2D] truncate">
                      {currentDynamic.catalogueFrontDesignName}
                    </div>
                  </>
                ) : (
                  <div className="text-xs font-semibold text-[#8F702E]">Not selected yet</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setCatalogueModalTab('FRONT');
                  setCatalogueModalOpen(true);
                }}
                className="h-7 px-2.5 rounded-[6px] border border-[#D6B66B] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[11px] font-bold text-[#111111] cursor-pointer shrink-0"
              >
                {currentDynamic.catalogueFrontDesignCode ? 'Edit' : 'Choose'}
              </button>
            </div>

            {/* Back Selected Card */}
            <div className="flex items-center gap-2.5 p-2 rounded-[8px] border border-[#D6B66B]/60 bg-white">
              <div className="w-14 h-14 rounded bg-white border border-[#EFE8D8] flex items-center justify-center overflow-hidden shrink-0">
                {currentDynamic.catalogueBackDesignImage ? (
                  <img
                    src={currentDynamic.catalogueBackDesignImage}
                    alt={currentDynamic.catalogueBackDesignName || 'Back Neck Design'}
                    className="w-full h-full object-contain p-0.5"
                  />
                ) : (
                  <span className="text-[9px] font-black uppercase text-[#8F702E]">BACK</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#8F702E]">
                  Back Neck Design
                </div>
                {currentDynamic.catalogueBackDesignCode ? (
                  <>
                    <div className="text-xs font-extrabold text-[#111111] truncate">
                      {currentDynamic.catalogueBackDesignCode}
                    </div>
                    <div className="text-[11px] text-[#4A3E2D] truncate">
                      {currentDynamic.catalogueBackDesignName}
                    </div>
                  </>
                ) : (
                  <div className="text-xs font-semibold text-[#8F702E]">Not selected yet</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setCatalogueModalTab('BACK');
                  setCatalogueModalOpen(true);
                }}
                className="h-7 px-2.5 rounded-[6px] border border-[#D6B66B] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[11px] font-bold text-[#111111] cursor-pointer shrink-0"
              >
                {currentDynamic.catalogueBackDesignCode ? 'Edit' : 'Choose'}
              </button>
            </div>
          </div>

          {currentDynamic.catalogueDesignCode && (
            <div className="text-[11px] font-bold text-[#168451] flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>Saved Code: {currentDynamic.catalogueDesignCode}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const optionBtnClass = (selected: boolean) =>
    `px-2.5 py-1.5 rounded-[7px] border text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
      selected
        ? 'bg-[#1A1710] border-[#1A1710] text-white shadow-2xs'
        : 'bg-white border-[#EFE8D8] text-[#111111] hover:border-[#B89545] hover:bg-[#FFFDF7]'
    }`;

  return (
    <div
      data-testid="second-folder-dress-specs"
      className="pt-4 mt-2 border-t border-[#EFE8D8] space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-[7px] bg-[#1A1710]/10 text-[#1A1710] flex items-center justify-center">
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-[#1A1710]">
              Second Folder — Dress Specifications (Garment-Wise)
            </h3>
            <p className="text-[11px] text-[#4A3E2D]">
              Configure independent specifications for each selected garment piece.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-[6px] bg-[#FFFDF7] border border-[#EFE8D8] text-[#111111]">
          {garmentSpecs.length} {garmentSpecs.length === 1 ? 'Garment Piece' : 'Garment Pieces'}
        </span>
      </div>

      {/* Individual Garment Selector Strip */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Individual Garment Specifications">
        {garmentSpecs.map((item, idx) => {
          const isActive = idx === safeIdx;
          const badgeCount = getGarmentSpecBadges(item).length;
          return (
            <button
              key={item.id || idx}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveIdx(idx)}
              className={`px-3 py-1.5 rounded-[7px] border text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                isActive
                  ? 'bg-[#111111] border-[#111111] text-white shadow-xs'
                  : 'bg-[#F7F5F2] border-[#EFE8D8] text-[#111111] hover:border-[#B89545]'
              }`}
            >
              <span>{item.title || `${item.category} ${String(idx + 1).padStart(2, '0')}`}</span>
              {badgeCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-black ${
                    isActive ? 'bg-[#D6B66B] text-[#080808]' : 'bg-[#F5EBD0] text-[#1A1710]'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

        {/* Active Garment Dynamic Specification Card */}
      <div className="p-3.5 rounded-[10px] border border-[#EFE8D8] bg-[#FFFDF7] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EFE8D8]">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F702E] block">
              Editing Garment #{spec.garmentNumber || safeIdx + 1} · {spec.category}
            </span>
            <h4 className="text-sm font-black text-[#111111]">
              {spec.title || `${spec.category} ${String(safeIdx + 1).padStart(2, '0')}`}
            </h4>
          </div>
          <span className="text-[10.5px] font-bold uppercase px-2 py-0.5 rounded bg-white border border-[#EFE8D8] text-[#4A3E2D]">
            Independent Record
          </span>
        </div>

        {/* MATERIAL SOURCE (SELF / SHOP) — Required per piece */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[8px] bg-white border border-[#EFE8D8]">
          <div>
            <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
              Material Source
            </span>
            <span className="text-[11px] text-[#4A3E2D]">
              {currentDynamic.materialSource === 'Shop'
                ? 'Shop material selected — enter material price on Step 3 (Billing).'
                : 'Mark whether this cloth/material is Self (Customer) or Shop provided.'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {MATERIAL_SOURCE_OPTIONS.map((src) => {
              const selected = (currentDynamic.materialSource || 'Self') === src;
              return (
                <button
                  key={src}
                  type="button"
                  onClick={() =>
                    applyDynamicUpdate({
                      materialSource: src,
                      ...(src === 'Self' ? { shopMaterialPrice: undefined } : {}),
                    })
                  }
                  className={optionBtnClass(selected)}
                >
                  {selected && <Check className="w-3 h-3" />}
                  <span>{src}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── BLOUSE SPECIFICATIONS ── */}
        {(family === 'BLOUSE' || family === 'SAREE') && (
          <div className="space-y-3.5">
            {/* A. Lining + Conditional Lining Material */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                  Lining
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {BLOUSE_LINING_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        applyDynamicUpdate({
                          lining: opt,
                          ...(opt === 'No Lining' ? { liningMaterial: undefined } : {}),
                        })
                      }
                      className={optionBtnClass(currentDynamic.lining === opt)}
                    >
                      {currentDynamic.lining === opt && <Check className="w-3 h-3" />}
                      <span>{opt}</span>
                    </button>
                  ))}
                </div>
              </div>

              {currentDynamic.lining === 'Lining' && (
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#8F702E]">
                    Lining Material
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {BLOUSE_LINING_MATERIAL_OPTIONS.map((mat) => (
                      <button
                        key={mat}
                        type="button"
                        onClick={() => applyDynamicUpdate({ liningMaterial: mat })}
                        className={optionBtnClass(currentDynamic.liningMaterial === mat)}
                      >
                        {currentDynamic.liningMaterial === mat && <Check className="w-3 h-3" />}
                        <span>{mat}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* B. Blouse Type (3-Dot, Princess Cut, Princess Seam, Katori + Manual Other) */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                Blouse Type
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {BLOUSE_TYPE_OPTIONS.map((bt) => (
                  <button
                    key={bt}
                    type="button"
                    onClick={() => applyDynamicUpdate({ blouseType: bt })}
                    className={optionBtnClass(currentDynamic.blouseType === bt)}
                  >
                    {currentDynamic.blouseType === bt && <Check className="w-3 h-3" />}
                    <span>{bt}</span>
                  </button>
                ))}
                <input
                  type="text"
                  value={
                    currentDynamic.blouseType && !BLOUSE_TYPE_OPTIONS.includes(currentDynamic.blouseType)
                      ? currentDynamic.blouseType
                      : ''
                  }
                  onChange={(e) => applyDynamicUpdate({ blouseType: e.target.value || undefined })}
                  placeholder="Other type (manual)..."
                  aria-label="Other Blouse Type"
                  className="h-8 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-semibold text-[#111111] w-44 focus:outline-none focus:border-[#B89545]"
                />
              </div>
            </div>

            {/* C. Sleeve Type */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                Sleeve Type
              </label>
              <div className="flex flex-wrap gap-1.5">
                {BLOUSE_SLEEVE_OPTIONS.map((sl) => (
                  <button
                    key={sl}
                    type="button"
                    onClick={() => applyDynamicUpdate({ sleeveType: sl })}
                    className={optionBtnClass(currentDynamic.sleeveType === sl)}
                  >
                    {currentDynamic.sleeveType === sl && <Check className="w-3 h-3" />}
                    <span>{sl}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* E. Neck Shape – Manual Design Catalog */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                Neck Shape (Manual Design Catalog)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={currentDynamic.neckShapeId || ''}
                  onChange={(e) => {
                    const id = e.target.value;
                    const found = NECK_SHAPE_CATALOG.find((n) => n.id === id);
                    applyDynamicUpdate({
                      neckShapeId: id || undefined,
                      neckShapeLabel: found ? found.label : currentDynamic.neckShapeLabel,
                    });
                  }}
                  aria-label="Neck Shape Catalog"
                  className="h-9 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-semibold text-[#111111]"
                >
                  <option value="">
                    {NECK_SHAPE_CATALOG.length > 0
                      ? 'Select from Neck Shape Catalog...'
                      : 'Catalog ready (awaiting manual entries)'}
                  </option>
                  {NECK_SHAPE_CATALOG.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.code ? `${entry.code} — ${entry.label}` : entry.label}
                    </option>
                  ))}
                  {currentDynamic.neckShapeId &&
                    !NECK_SHAPE_CATALOG.some((n) => n.id === currentDynamic.neckShapeId) && (
                      <option value={currentDynamic.neckShapeId}>
                        {currentDynamic.neckShapeLabel || currentDynamic.neckShapeId}
                      </option>
                    )}
                </select>
                <input
                  type="text"
                  value={currentDynamic.neckShapeLabel || ''}
                  onChange={(e) =>
                    applyDynamicUpdate({
                      neckShapeLabel: e.target.value,
                      neckShapeId: e.target.value ? currentDynamic.neckShapeId || 'MANUAL' : undefined,
                    })
                  }
                  placeholder="Manual catalog ref / code (optional)"
                  aria-label="Neck Shape Manual Reference"
                  className="h-9 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-semibold text-[#111111]"
                />
              </div>
            </div>

            {/* F. Neck / Blouse Design */}
            {renderNeckDesignSelector('Neck / Blouse Design')}
          </div>
        )}

        {/* ── HALF SAREE SPECIFICATIONS (COMPONENTS + CONDITIONAL BLOUSE / FINISHING / SKIRT WORK) ── */}
        {family === 'OFF_SAREE' && (
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                Half Saree Components
              </label>
              <div className="flex flex-wrap gap-1.5">
                {OFF_SAREE_COMPONENT_OPTIONS.map((comp) => {
                  const selected = Boolean(currentDynamic.offSareeComponents?.includes(comp));
                  return (
                    <button
                      key={comp}
                      type="button"
                      onClick={() => {
                        const cur = Array.isArray(currentDynamic.offSareeComponents)
                          ? currentDynamic.offSareeComponents
                          : [];
                        const next = cur.includes(comp) ? cur.filter((x) => x !== comp) : [...cur, comp];
                        applyDynamicUpdate({
                          offSareeEnabled: true,
                          offSareeComponents: next,
                          ...(next.length > 0 && !next.includes('Skirt') ? { offSareeSkirtModel: undefined } : {}),
                          ...(next.length > 0 && !next.includes('Half Saree') ? { sareeFinishing: undefined } : {}),
                          ...(!next.includes('Half Saree Blouse')
                            ? {
                                lining: undefined,
                                liningMaterial: undefined,
                                blouseType: undefined,
                                sleeveType: undefined,
                                neckShapeId: undefined,
                                neckShapeLabel: undefined,
                                blouseDesign: undefined,
                              }
                            : {}),
                        });
                      }}
                      className={optionBtnClass(selected)}
                    >
                      {selected && <Check className="w-3 h-3" />}
                      <span>{comp}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Conditional Half Saree Blouse Specifications (identical to Blouse order) */}
            {currentDynamic.offSareeComponents?.includes('Half Saree Blouse') && (
              <div className="p-3 rounded-[8px] border border-[#1A1710]/30 bg-white space-y-3">
                <div className="text-[11px] font-black uppercase tracking-wider text-[#8F702E] border-b border-[#F5EBD0] pb-1.5">
                  Half Saree Blouse Specifications
                </div>

                {/* Lining + Conditional Lining Material */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                      Lining
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {BLOUSE_LINING_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            applyDynamicUpdate({
                              lining: opt,
                              ...(opt === 'No Lining' ? { liningMaterial: undefined } : {}),
                            })
                          }
                          className={optionBtnClass(currentDynamic.lining === opt)}
                        >
                          {currentDynamic.lining === opt && <Check className="w-3 h-3" />}
                          <span>{opt}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {currentDynamic.lining === 'Lining' && (
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#8F702E]">
                        Lining Material
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {BLOUSE_LINING_MATERIAL_OPTIONS.map((mat) => (
                          <button
                            key={mat}
                            type="button"
                            onClick={() => applyDynamicUpdate({ liningMaterial: mat })}
                            className={optionBtnClass(currentDynamic.liningMaterial === mat)}
                          >
                            {currentDynamic.liningMaterial === mat && <Check className="w-3 h-3" />}
                            <span>{mat}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Blouse Type */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                    Blouse Type
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {BLOUSE_TYPE_OPTIONS.map((bt) => (
                      <button
                        key={bt}
                        type="button"
                        onClick={() => applyDynamicUpdate({ blouseType: bt })}
                        className={optionBtnClass(currentDynamic.blouseType === bt)}
                      >
                        {currentDynamic.blouseType === bt && <Check className="w-3 h-3" />}
                        <span>{bt}</span>
                      </button>
                    ))}
                    <input
                      type="text"
                      value={
                        currentDynamic.blouseType && !BLOUSE_TYPE_OPTIONS.includes(currentDynamic.blouseType)
                          ? currentDynamic.blouseType
                          : ''
                      }
                      onChange={(e) => applyDynamicUpdate({ blouseType: e.target.value || undefined })}
                      placeholder="Other type (manual)..."
                      aria-label="Half Saree Other Blouse Type"
                      className="h-8 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-semibold text-[#111111] w-44 focus:outline-none focus:border-[#B89545]"
                    />
                  </div>
                </div>

                {/* Sleeve Type */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                    Sleeve Type
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {BLOUSE_SLEEVE_OPTIONS.map((sl) => (
                      <button
                        key={sl}
                        type="button"
                        onClick={() => applyDynamicUpdate({ sleeveType: sl })}
                        className={optionBtnClass(currentDynamic.sleeveType === sl)}
                      >
                        {currentDynamic.sleeveType === sl && <Check className="w-3 h-3" />}
                        <span>{sl}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Neck Shape – Manual Design Catalog */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                    Neck Shape (Manual Design Catalog)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={currentDynamic.neckShapeId || ''}
                      onChange={(e) => {
                        const id = e.target.value;
                        const found = NECK_SHAPE_CATALOG.find((n) => n.id === id);
                        applyDynamicUpdate({
                          neckShapeId: id || undefined,
                          neckShapeLabel: found ? found.label : currentDynamic.neckShapeLabel,
                        });
                      }}
                      aria-label="Half Saree Blouse Neck Shape Catalog"
                      className="h-9 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-semibold text-[#111111]"
                    >
                      <option value="">
                        {NECK_SHAPE_CATALOG.length > 0
                          ? 'Select from Neck Shape Catalog...'
                          : 'Catalog ready (awaiting manual entries)'}
                      </option>
                      {NECK_SHAPE_CATALOG.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.code ? `${entry.code} — ${entry.label}` : entry.label}
                        </option>
                      ))}
                      {currentDynamic.neckShapeId &&
                        !NECK_SHAPE_CATALOG.some((n) => n.id === currentDynamic.neckShapeId) && (
                          <option value={currentDynamic.neckShapeId}>
                            {currentDynamic.neckShapeLabel || currentDynamic.neckShapeId}
                          </option>
                        )}
                    </select>
                    <input
                      type="text"
                      value={currentDynamic.neckShapeLabel || ''}
                      onChange={(e) =>
                        applyDynamicUpdate({
                          neckShapeLabel: e.target.value,
                          neckShapeId: e.target.value ? currentDynamic.neckShapeId || 'MANUAL' : undefined,
                        })
                      }
                      placeholder="Manual catalog ref / code (optional)"
                      aria-label="Half Saree Blouse Neck Shape Manual Reference"
                      className="h-9 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-semibold text-[#111111]"
                    />
                  </div>
                </div>

                {/* Neck / Blouse Design */}
                {renderNeckDesignSelector('Neck / Blouse Design')}
              </div>
            )}

            {/* Conditional Saree Finishing (when Half Saree is selected or no component picked yet) */}
            {(!currentDynamic.offSareeComponents ||
              currentDynamic.offSareeComponents.length === 0 ||
              currentDynamic.offSareeComponents.includes('Half Saree')) && (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                  Saree Finishing
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SAREE_FINISHING_OPTIONS.map((fin) => {
                    const selected = Boolean(currentDynamic.sareeFinishing?.includes(fin));
                    return (
                      <button
                        key={fin}
                        type="button"
                        onClick={() => toggleSareeFinishing(fin)}
                        className={optionBtnClass(selected)}
                      >
                        {selected && <Check className="w-3 h-3" />}
                        <span>{fin}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Conditional Skirt Work / Skirt Model */}
            {(!currentDynamic.offSareeComponents ||
              currentDynamic.offSareeComponents.length === 0 ||
              currentDynamic.offSareeComponents.includes('Skirt')) && (
              <div className="p-3 rounded-[8px] border border-[#D6B66B]/60 bg-white space-y-1.5">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#8F702E]">
                  Skirt Work / Skirt Model (Half Saree)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {OFF_SAREE_SKIRT_MODEL_OPTIONS.map((sm) => (
                    <button
                      key={sm}
                      type="button"
                      onClick={() =>
                        applyDynamicUpdate({
                          offSareeEnabled: true,
                          offSareeComponents: currentDynamic.offSareeComponents?.includes('Skirt')
                            ? currentDynamic.offSareeComponents
                            : [...(currentDynamic.offSareeComponents || []), 'Skirt'],
                          offSareeSkirtModel: sm,
                        })
                      }
                      className={optionBtnClass(currentDynamic.offSareeSkirtModel === sm)}
                    >
                      {currentDynamic.offSareeSkirtModel === sm && <Check className="w-3 h-3" />}
                      <span>{sm}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── SAREE FINISHING ── */}
        {family === 'SAREE' && (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
              Saree Finishing
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SAREE_FINISHING_OPTIONS.map((fin) => {
                const selected = Boolean(currentDynamic.sareeFinishing?.includes(fin));
                return (
                  <button
                    key={fin}
                    type="button"
                    onClick={() => toggleSareeFinishing(fin)}
                    className={optionBtnClass(selected)}
                  >
                    {selected && <Check className="w-3 h-3" />}
                    <span>{fin}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── LINING / NO LINING (All Kurthi Tops, Bottoms & Skirts) ── */}
        {['LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP', 'BOTTOM'].includes(family) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                Lining
              </label>
              <div className="flex flex-wrap gap-1.5">
                {BLOUSE_LINING_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      applyDynamicUpdate({
                        lining: opt,
                        ...(opt === 'No Lining' ? { liningMaterial: undefined } : {}),
                      })
                    }
                    className={optionBtnClass(currentDynamic.lining === opt)}
                  >
                    {currentDynamic.lining === opt && <Check className="w-3 h-3" />}
                    <span>{opt}</span>
                  </button>
                ))}
              </div>
            </div>

            {currentDynamic.lining === 'Lining' && (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#8F702E]">
                  Lining Material
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {BLOUSE_LINING_MATERIAL_OPTIONS.map((mat) => (
                    <button
                      key={mat}
                      type="button"
                      onClick={() => applyDynamicUpdate({ liningMaterial: mat })}
                      className={optionBtnClass(currentDynamic.liningMaterial === mat)}
                    >
                      {currentDynamic.liningMaterial === mat && <Check className="w-3 h-3" />}
                      <span>{mat}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── SLEEVE TYPE, NECK SHAPE & NECK DESIGN (All Kurthi Tops) ── */}
        {['LONG_TOP', 'ANARKALI', 'FROCK', 'NIGHTY', 'OTHER_TOP'].includes(family) && (
          <div className="space-y-3">
            {/* Sleeve Type */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                Sleeve Type
              </label>
              <div className="flex flex-wrap gap-1.5">
                {BLOUSE_SLEEVE_OPTIONS.map((sl) => (
                  <button
                    key={sl}
                    type="button"
                    onClick={() => applyDynamicUpdate({ sleeveType: sl })}
                    className={optionBtnClass(currentDynamic.sleeveType === sl)}
                  >
                    {currentDynamic.sleeveType === sl && <Check className="w-3 h-3" />}
                    <span>{sl}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Neck Shape (Manual Design Catalog) */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                Neck Shape (Manual Design Catalog)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={currentDynamic.neckShapeId || ''}
                  onChange={(e) => {
                    const id = e.target.value;
                    const entry = NECK_SHAPE_CATALOG.find((n) => n.id === id);
                    applyDynamicUpdate({
                      neckShapeId: id || undefined,
                      neckShapeLabel: entry ? entry.label : id ? currentDynamic.neckShapeLabel : undefined,
                    });
                  }}
                  aria-label="Top Neck Shape Catalog"
                  className="h-9 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-semibold text-[#111111]"
                >
                  <option value="">
                    {NECK_SHAPE_CATALOG.length > 0
                      ? 'Select from Neck Shape Catalog...'
                      : 'Catalog ready (awaiting manual entries)'}
                  </option>
                  {NECK_SHAPE_CATALOG.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.code ? `${entry.code} — ${entry.label}` : entry.label}
                    </option>
                  ))}
                  {currentDynamic.neckShapeId &&
                    !NECK_SHAPE_CATALOG.some((n) => n.id === currentDynamic.neckShapeId) && (
                      <option value={currentDynamic.neckShapeId}>
                        {currentDynamic.neckShapeLabel || currentDynamic.neckShapeId}
                      </option>
                    )}
                </select>
                <input
                  type="text"
                  value={currentDynamic.neckShapeLabel || ''}
                  onChange={(e) =>
                    applyDynamicUpdate({
                      neckShapeLabel: e.target.value,
                      neckShapeId: e.target.value ? currentDynamic.neckShapeId || 'MANUAL' : undefined,
                    })
                  }
                  placeholder="Manual neck shape / catalog ref (optional)"
                  aria-label="Top Neck Shape Manual Reference"
                  className="h-9 px-2.5 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-semibold text-[#111111]"
                />
              </div>
            </div>

            {/* Neck Design (Shared with Blouses) */}
            {renderNeckDesignSelector('Neck Design')}
          </div>
        )}

        {/* ── LONG TOP SPECIFICATIONS ── */}
        {family === 'LONG_TOP' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                Slit
              </label>
              <div className="flex flex-wrap gap-1.5">
                {LONG_TOP_SLIT_OPTIONS.map((slitOpt) => (
                  <button
                    key={slitOpt}
                    type="button"
                    onClick={() => applyDynamicUpdate({ longTopSlit: slitOpt })}
                    className={optionBtnClass(currentDynamic.longTopSlit === slitOpt)}
                  >
                    {currentDynamic.longTopSlit === slitOpt && <Check className="w-3 h-3" />}
                    <span>{slitOpt}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                Flare / Model
              </label>
              <div className="flex flex-wrap gap-1.5">
                {LONG_TOP_FLARE_OPTIONS.map((flare) => (
                  <button
                    key={flare}
                    type="button"
                    onClick={() => applyDynamicUpdate({ longTopFlare: flare })}
                    className={optionBtnClass(currentDynamic.longTopFlare === flare)}
                  >
                    {currentDynamic.longTopFlare === flare && <Check className="w-3 h-3" />}
                    <span>{flare}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── ANARKALI SPECIFICATIONS ── */}
        {family === 'ANARKALI' && (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
              Anarkali Model
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ANARKALI_MODEL_OPTIONS.map((model) => (
                <button
                  key={model}
                  type="button"
                  onClick={() => applyDynamicUpdate({ anarkaliModel: model })}
                  className={optionBtnClass(currentDynamic.anarkaliModel === model)}
                >
                  {currentDynamic.anarkaliModel === model && <Check className="w-3 h-3" />}
                  <span>{model}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── FROCK SPECIFICATIONS ── */}
        {family === 'FROCK' && (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1A1710]">
              Frock Length / Model
            </label>
            <div className="flex flex-wrap gap-1.5">
              {FROCK_LENGTH_OPTIONS.map((flen) => (
                <button
                  key={flen}
                  type="button"
                  onClick={() => applyDynamicUpdate({ frockLength: flen })}
                  className={optionBtnClass(currentDynamic.frockLength === flen)}
                >
                  {currentDynamic.frockLength === flen && <Check className="w-3 h-3" />}
                  <span>{flen}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── NIGHTY (PENDING FUTURE SPECIFICATION CATALOG) ── */}
        {family === 'NIGHTY' && (
          <div className="flex items-start gap-2 p-2.5 rounded-[7px] bg-white border border-[#EFE8D8] text-xs text-[#4A3E2D]">
            <Info className="w-4 h-4 text-[#8F702E] shrink-0 mt-0.5" />
            <span>
              Nighty category is active. Detailed Nighty specifications will be added in a future phase. You may record garment-specific notes below.
            </span>
          </div>
        )}

        {/* ── OTHER TOP / BOTTOM (NO IRRELEVANT SPEC OPTIONS) ── */}
        {(family === 'OTHER_TOP' || family === 'BOTTOM') && (
          <div className="flex items-start gap-2 p-2.5 rounded-[7px] bg-white border border-[#EFE8D8] text-xs text-[#4A3E2D]">
            <Info className="w-4 h-4 text-[#1A1710] shrink-0 mt-0.5" />
            <span>
              <strong>{spec.category}</strong> selected. Record any garment-specific instructions below.
            </span>
          </div>
        )}

        {/* Optional Material Photo (Camera / Upload -> Backblaze B2) */}
        <div className="pt-2.5 border-t border-[#EFE8D8] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="block text-[10.5px] font-extrabold uppercase tracking-wider text-[#1A1710]">
                Material Photo for {spec.title || spec.category} (Optional)
              </span>
              <span className="text-[11px] text-[#4A3E2D]">
                Capture cloth/material photo with camera or upload image if needed.
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  void handleMaterialPhotoFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <input
                ref={uploadInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  void handleMaterialPhotoFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={isUploadingPhoto}
                onClick={() => cameraInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-[7px] border border-[#B89545] bg-[#D6B66B] text-[#080808] hover:bg-[#B89545] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isUploadingPhoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                <span>Take Photo</span>
              </button>
              <button
                type="button"
                disabled={isUploadingPhoto}
                onClick={() => uploadInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-[7px] border border-[#EFE8D8] bg-white text-[#111111] hover:border-[#1A1710] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload</span>
              </button>
            </div>
          </div>

          {photoError && (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-[6px] px-2.5 py-1.5">
              {photoError}
            </p>
          )}

          {Array.isArray(spec.referenceImages) && spec.referenceImages.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {spec.referenceImages.map((img) => {
                const key = img.id || img.mediaId || img.url;
                return (
                  <div
                    key={key}
                    className="relative group w-20 h-20 rounded-[8px] border border-[#EFE8D8] bg-white overflow-hidden shadow-2xs"
                  >
                    <img
                      src={img.url}
                      alt={img.title || 'Material photo'}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveMaterialPhoto(key)}
                      title="Remove material photo"
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Per-Garment Special Instructions */}
        <div className="pt-2 border-t border-[#EFE8D8]">
          <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-[#4A3E2D] mb-1">
            Special Instructions for {spec.title || spec.category} (Optional)
          </label>
          <input
            type="text"
            value={spec.customerInstructions || ''}
            onChange={(e) => onUpdateSpec(safeIdx, { customerInstructions: e.target.value })}
            placeholder={`Enter notes specifically for ${spec.title || spec.category}...`}
            className="w-full h-9 px-3 rounded-[7px] border border-[#EFE8D8] bg-white text-xs font-medium text-[#111111] focus:outline-none focus:border-[#B89545]"
          />
        </div>
      </div>

      {/* Visual 168-Design Neck Catalogue Modal with Live Back Recommendations */}
      <NeckDesignCatalogueModal
        isOpen={catalogueModalOpen}
        garmentLabel={spec.title || spec.category || 'Garment'}
        initialFrontId={currentDynamic.catalogueFrontDesignId}
        initialBackId={currentDynamic.catalogueBackDesignId}
        initialTab={catalogueModalTab}
        onClose={() => setCatalogueModalOpen(false)}
        onConfirm={(selection: SelectedCatalogueNeckPair) => {
          const frontCode = selection.front ? formatCatalogueDisplayCode(selection.front) : undefined;
          const backCode = selection.back ? formatCatalogueDisplayCode(selection.back) : undefined;
          const combined = formatCombinedCatalogueSummary(frontCode, backCode);
          applyDynamicUpdate({
            blouseDesign: 'Catalogue Design',
            catalogueFrontDesignId: selection.front?.id,
            catalogueFrontDesignCode: frontCode,
            catalogueFrontDesignName: selection.front?.name,
            catalogueFrontDesignImage: selection.front?.image,
            catalogueBackDesignId: selection.back?.id,
            catalogueBackDesignCode: backCode,
            catalogueBackDesignName: selection.back?.name,
            catalogueBackDesignImage: selection.back?.image,
            catalogueDesignCode: combined || undefined,
          });
        }}
      />
    </div>
  );
};
