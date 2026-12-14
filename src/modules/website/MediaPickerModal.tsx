import React, { useState, useEffect } from 'react';
import { X, Search, Upload, Check, Image as ImageIcon, ShieldAlert, Trash2 } from 'lucide-react';
import { getAuthHeaders } from '../../services/api';
import { ConfirmationDialog } from '../../components/ui/Overlays';

export interface MediaLibraryAsset {
  fileId: string;
  fileKey: string;
  url: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  category: string;
  title: string;
  altText: string;
  tags?: string[];
  visibility: 'PUBLIC' | 'PRIVATE';
  source?: 'DATABASE' | 'STATIC_PUBLIC';
  uploadedAt?: string;
  usageRefs?: Array<{ type: string; id: string; label: string }>;
}

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (asset: MediaLibraryAsset) => void;
  defaultCategory?: string;
  title?: string;
}

const MEDIA_CATEGORIES = [
  'ALL',
  'HERO_BANNER',
  'CATEGORY_BANNER',
  'COLLECTION_COVER',
  'PROMO_BANNER',
  'EDITORIAL',
  'CATALOG_PRODUCT',
  'BRAND_ASSET',
];

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  defaultCategory = 'ALL',
  title = 'Select Image from Central Media Library',
}) => {
  const [assets, setAssets] = useState<MediaLibraryAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(defaultCategory);
  const [selected, setSelected] = useState<MediaLibraryAsset | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmAsset, setConfirmAsset] = useState<MediaLibraryAsset | null>(null);
  const [duplicatePrompt, setDuplicatePrompt] = useState<{
    file: File;
    existing: MediaLibraryAsset;
  } | null>(null);

  const loadAssets = async (catFilter = category, qFilter = search) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (catFilter && catFilter !== 'ALL') params.set('category', catFilter);
      if (qFilter.trim()) params.set('q', qFilter.trim());
      const res = await fetch(`/api/admin/media?${params.toString()}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      if (res.status === 401) throw new Error('Session expired or missing. Please Sign Out and sign in again.');
      const data = await res.json();
      if (res.ok && Array.isArray(data.media)) {
        setAssets(data.media);
      }
    } catch {
      setNotice('Failed to load Media Library assets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setCategory(defaultCategory);
      setSelected(null);
      setNotice(null);
      setDuplicatePrompt(null);
      loadAssets(defaultCategory, search);
    }
  }, [isOpen, defaultCategory]);

  const handleUpload = async (file?: File, replaceExisting = false) => {
    if (!file) return;
    setUploading(true);
    setNotice(null);
    if (replaceExisting) setDuplicatePrompt(null);
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('category', category !== 'ALL' ? category : defaultCategory !== 'ALL' ? defaultCategory : 'HERO_BANNER');
      fd.append('title', file.name.replace(/\.[^.]+$/, ''));
      if (replaceExisting) {
        fd.append('replaceExisting', 'true');
      }
      const res = await fetch('/api/admin/media/upload', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: fd,
      });
      if (res.status === 401) throw new Error('Session expired or missing. Please Sign Out and sign in again.');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      if (data.deduplicated && !replaceExisting) {
        setDuplicatePrompt({ file, existing: data.media });
        setNotice(`Identical image already exists (${data.media.fileId}). Choose whether to replace or reuse it.`);
        return;
      }
      if (data.replaced) {
        setNotice(`Replaced existing asset (${data.media.fileId}) in ${data.media.category}.`);
      } else {
        setNotice(`Uploaded ${data.media.fileId} to persistent storage.`);
      }
      await loadAssets(category, search);
      if (data.media) setSelected(data.media);
    } catch (err: any) {
      setNotice(err.message || 'Upload error');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = (asset: MediaLibraryAsset) => {
    setConfirmAsset(asset);
  };

  const executeDelete = async () => {
    if (!confirmAsset) return;
    const asset = confirmAsset;
    const label = asset.title || asset.originalFilename || asset.fileId;
    setDeletingId(asset.fileId);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/media/${encodeURIComponent(asset.fileId)}?force=true`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const refDetail =
          Array.isArray(data.references) && data.references.length > 0
            ? ` (Referenced by: ${data.references.join(', ')})`
            : '';
        setNotice(`${data.error || 'Cannot delete media asset'}${refDetail}`);
        setConfirmAsset(null);
        return;
      }
      if (selected?.fileId === asset.fileId) {
        setSelected(null);
      }
      setConfirmAsset(null);
      setNotice(`Deleted "${label}" from Central Media Library.`);
      await loadAssets(category, search);
    } catch {
      setNotice('Failed to delete media asset.');
      setConfirmAsset(null);
    } finally {
      setDeletingId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#FFFDF7] border border-[#EFE8D8] w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl rounded-[8px] overflow-hidden">
        <div className="bg-[#D6B66B] text-[#080808] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ImageIcon className="w-5 h-5 text-[#080808]" />
            <h2 className="font-luxury-serif text-lg tracking-wide text-[#080808]">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-black/10 rounded cursor-pointer text-[#080808]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-white border-b border-[#EFE8D8] px-6 py-3 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                loadAssets(category, e.target.value);
              }}
              placeholder="Search by title, alt text, filename, or MED ID..."
              className="w-full pl-10 pr-3 py-2 text-xs border border-[#EFE8D8] rounded-lg"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              loadAssets(e.target.value, search);
            }}
            className="px-3 py-2 text-xs border border-[#EFE8D8] rounded-lg bg-white"
          >
            {MEDIA_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload New Image'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleUpload(e.target.files?.[0])}
              className="hidden"
            />
          </label>
        </div>

        {duplicatePrompt && (
          <div className="px-6 py-2.5 bg-[#FFFDF7] border-b border-[#B89545] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#111111]">
              Replace existing image <strong className="font-mono">{duplicatePrompt.existing.fileId}</strong> ({duplicatePrompt.existing.category}) with this upload?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => void handleUpload(duplicatePrompt.file, true)}
                className="px-3 py-1.5 rounded-[7px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] font-black uppercase tracking-wider cursor-pointer"
              >
                Replace Existing Image
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={async () => {
                  const existing = duplicatePrompt.existing;
                  setDuplicatePrompt(null);
                  setSelected(existing);
                  setNotice(`Reused existing asset (${existing.fileId}).`);
                  await loadAssets(category, search);
                }}
                className="px-3 py-1.5 rounded-[7px] border border-[#D6B66B] bg-white hover:bg-[#F5EBD0] text-[#111111] font-bold cursor-pointer"
              >
                Reuse Existing
              </button>
            </div>
          </div>
        )}

        {notice && (
          <div className="bg-[#FFF9ED] border-b border-[#D6B66B]/40 px-6 py-2 text-xs text-[#8F702E] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#D6B66B] shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-8 overflow-y-auto p-5">
            {loading ? (
              <p className="text-sm text-[#4A3E2D]">Loading media assets...</p>
            ) : assets.length === 0 ? (
              <p className="text-sm text-[#4A3E2D]">No matching images found. Upload a new image above.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                {assets.map((asset) => {
                  const isSel = selected?.fileId === asset.fileId;
                  return (
                    <div
                      key={asset.fileId}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelected(asset)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelected(asset);
                        }
                      }}
                      className={`group text-left bg-white border rounded-lg overflow-hidden transition-all cursor-pointer ${
                        isSel ? 'border-[#B89545] ring-2 ring-[#B89545]' : 'border-[#EFE8D8] hover:border-[#D6B66B]'
                      }`}
                    >
                      <div className="aspect-[4/3] bg-[#F5EBD0] overflow-hidden relative">
                        <img
                          src={asset.url}
                          alt={asset.altText || asset.title || asset.originalFilename}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          disabled={deletingId === asset.fileId}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(asset);
                          }}
                          title="Delete photo from Media Library"
                          aria-label={`Delete ${asset.title || asset.originalFilename}`}
                          className="absolute top-2 left-2 w-7 h-7 rounded-md bg-white/95 hover:bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shadow-xs cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        {isSel && (
                          <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#D6B66B] text-[#080808] flex items-center justify-center">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <div className="p-2 space-y-0.5">
                        <p className="text-[11px] font-semibold text-[#080808] truncate">
                          {asset.title || asset.originalFilename}
                        </p>
                        <p className="text-[10px] text-[#4A3E2D] uppercase truncate">
                          {asset.category} · {(asset.fileSize / 1024).toFixed(0)} KB
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-white border-t lg:border-t-0 lg:border-l border-[#EFE8D8] p-5 overflow-y-auto space-y-4">
            {selected ? (
              <>
                <div className="aspect-[4/3] bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg overflow-hidden">
                  <img src={selected.url} alt={selected.title} className="w-full h-full object-contain" />
                </div>
                <div className="space-y-1.5 text-xs">
                  <p className="font-bold text-[#080808]">{selected.title || selected.originalFilename}</p>
                  <p className="text-[#4A3E2D]">ID: <code className="text-[11px]">{selected.fileId}</code></p>
                  <p className="text-[#4A3E2D]">URL: <code className="text-[11px] break-all">{selected.url}</code></p>
                  <p className="text-[#4A3E2D]">Type: {selected.mimeType} · {(selected.fileSize / 1024).toFixed(1)} KB</p>
                  <p className="text-[#4A3E2D]">Visibility: {selected.visibility}</p>
                </div>
                {Array.isArray(selected.usageRefs) && selected.usageRefs.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase text-[#8F702E]">Used In</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.usageRefs.map((u, i) => (
                        <span key={i} className="px-2 py-0.5 bg-[#FFFDF7] border border-[#EFE8D8] text-[10px] rounded">
                          {u.label}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSelect(selected);
                    onClose();
                  }}
                  className="w-full py-2.5 bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer"
                >
                  Select Image
                </button>
                <button
                  type="button"
                  disabled={deletingId === selected.fileId}
                  onClick={() => handleDelete(selected)}
                  className="w-full py-2.5 border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-bold uppercase tracking-wider rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingId === selected.fileId ? 'Deleting...' : 'Delete Photo'}</span>
                </button>
              </>
            ) : (
              <div className="text-center py-12 text-xs text-[#4A3E2D]">
                Click any image on the left to inspect its metadata, usage references, and select it.
              </div>
            )}
          </div>
        </div>
      </div>
      <ConfirmationDialog
        isOpen={Boolean(confirmAsset)}
        onClose={() => !deletingId && setConfirmAsset(null)}
        onConfirm={executeDelete}
        title="Delete Media Photo"
        description={
          confirmAsset
            ? `Delete "${confirmAsset.title || confirmAsset.originalFilename || confirmAsset.fileId}" permanently from the Central Media Library?`
            : ''
        }
        confirmLabel="Delete Photo"
        cancelLabel="Cancel"
        destructive={true}
        loading={Boolean(deletingId)}
      />
    </div>
  );
};
