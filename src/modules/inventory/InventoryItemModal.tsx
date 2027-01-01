import React, { useEffect, useState } from 'react';
import { X, Plus, Star, Trash2, ZoomIn, Image as ImageIcon } from 'lucide-react';
import { MediaPickerModal, MediaLibraryAsset } from '../website/MediaPickerModal';

interface InventoryItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (payload: any, itemId?: string) => Promise<void>;
  editingItem?: any | null;
  categories: any[];
  locations: any[];
  suppliers: any[];
  units: any[];
}

export const InventoryItemModal: React.FC<InventoryItemModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingItem,
  categories,
  locations,
  suppliers,
  units,
}) => {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState('Fabrics');
  const [subcategory, setSubcategory] = useState('');
  const [itemType, setItemType] = useState('FABRIC');
  const [unit, setUnit] = useState('Metre');
  const [quantity, setQuantity] = useState('0');
  const [minStock, setMinStock] = useState('10');
  const [maxStock, setMaxStock] = useState('');
  const [reorderLevel, setReorderLevel] = useState('10');
  const [reorderQty, setReorderQty] = useState('20');
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [sellingPrice, setSellingPrice] = useState('0');
  const [defaultLocationId, setDefaultLocationId] = useState('LOC-SHOP');
  const [supplierId, setSupplierId] = useState('');
  const [brand, setBrand] = useState('');
  const [materialComposition, setMaterialComposition] = useState('');
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [pattern, setPattern] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [images, setImages] = useState<string[]>([]);
  const [primaryImageUrl, setPrimaryImageUrl] = useState('');
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingItem) {
      setName(editingItem.name || '');
      setSku(editingItem.sku || '');
      setBarcode(editingItem.barcode || '');
      setCategory(editingItem.category || 'Fabrics');
      setSubcategory(editingItem.subcategory || '');
      setItemType(editingItem.itemType || 'MATERIAL');
      setUnit(editingItem.unit || 'Piece');
      setQuantity(String(editingItem.quantity ?? 0));
      setMinStock(String(editingItem.minStock ?? 10));
      setMaxStock(editingItem.maxStock !== null && editingItem.maxStock !== undefined ? String(editingItem.maxStock) : '');
      setReorderLevel(String(editingItem.reorderLevel ?? editingItem.minStock ?? 10));
      setReorderQty(String(editingItem.reorderQty ?? 20));
      setPurchasePrice(String(editingItem.purchasePrice ?? 0));
      setSellingPrice(String(editingItem.sellingPrice ?? 0));
      setDefaultLocationId(editingItem.defaultLocationId || 'LOC-SHOP');
      setSupplierId(editingItem.supplierId || '');
      setBrand(editingItem.brand || '');
      setMaterialComposition(editingItem.materialComposition || '');
      setColor(editingItem.color || '');
      setSize(editingItem.size || '');
      setPattern(editingItem.pattern || '');
      setDescription(editingItem.description || '');
      setIsActive(editingItem.isActive !== false);
      const imgs = Array.isArray(editingItem.images) ? editingItem.images : [];
      setImages(imgs);
      setPrimaryImageUrl(editingItem.primaryImageUrl || imgs[0] || '');
    } else {
      setName('');
      setSku('');
      setBarcode('');
      setCategory(categories[0]?.name || 'Fabrics');
      setSubcategory('');
      setItemType('FABRIC');
      setUnit('Metre');
      setQuantity('0');
      setMinStock('10');
      setMaxStock('');
      setReorderLevel('10');
      setReorderQty('20');
      setPurchasePrice('0');
      setSellingPrice('0');
      setDefaultLocationId('LOC-SHOP');
      setSupplierId('');
      setBrand('');
      setMaterialComposition('');
      setColor('');
      setSize('');
      setPattern('');
      setDescription('');
      setIsActive(true);
      setImages([]);
      setPrimaryImageUrl('');
    }
  }, [isOpen, editingItem, categories]);

  if (!isOpen) return null;

  const handleAddMedia = (asset: MediaLibraryAsset) => {
    const url = asset.url;
    if (!url) return;
    setImages((prev) => (prev.includes(url) ? prev : [...prev, url]));
    if (!primaryImageUrl) setPrimaryImageUrl(url);
    setShowMediaPicker(false);
  };

  const handleRemoveImage = (url: string) => {
    const next = images.filter((u) => u !== url);
    setImages(next);
    if (primaryImageUrl === url) setPrimaryImageUrl(next[0] || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !category.trim() || !unit.trim()) {
      setError('Item Name, Category, and Unit are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          name: name.trim(),
          sku: sku.trim() || undefined,
          barcode: barcode.trim() || undefined,
          category: category.trim(),
          subcategory: subcategory.trim() || undefined,
          itemType,
          unit: unit.trim(),
          quantity: Number(quantity) || 0,
          minStock: Number(minStock) || 0,
          maxStock: maxStock === '' ? null : Number(maxStock),
          reorderLevel: Number(reorderLevel) || 0,
          reorderQty: Number(reorderQty) || 0,
          purchasePrice: Number(purchasePrice) || 0,
          sellingPrice: Number(sellingPrice) || 0,
          defaultLocationId,
          supplierId: supplierId || null,
          brand: brand.trim() || undefined,
          materialComposition: materialComposition.trim() || undefined,
          color: color.trim() || undefined,
          size: size.trim() || undefined,
          pattern: pattern.trim() || undefined,
          description: description.trim(),
          isActive,
          images,
          primaryImageUrl: primaryImageUrl || images[0] || null,
        },
        editingItem?.itemId
      );
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save inventory item');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-[#E5D4A6] shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-[#111111] text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <div>
            <h3 className="text-base font-bold tracking-tight">
              {editingItem ? `Edit Inventory Item — ${editingItem.itemId}` : 'Add New Shop Inventory Item'}
            </h3>
            <p className="text-xs text-[#C6A75E]">
              Centralized master record linked to Shop Billing, Tailoring BOM, Cutting & E-Commerce
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {/* Core Identity */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#111111] mb-1">Item Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kanchipuram Silk Fabric — Ruby Red"
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg focus:outline-none focus:border-[#111111]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Item Type</label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
              >
                <option value="FABRIC">Fabric</option>
                <option value="ACCESSORY">Accessory / Trim</option>
                <option value="READY_MADE">Ready-Made Garment</option>
                <option value="MATERIAL">General Material</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">SKU (Unique)</label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="Auto-generated if blank"
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Barcode</label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Defaults to SKU"
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
              >
                {categories.map((c) => (
                  <option key={c.categoryId} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Subcategory</label>
              <input
                type="text"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="e.g. Pure Zari, Bridal"
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Unit of Measurement *</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
              >
                {units.map((u) => (
                  <option key={u.name} value={u.name}>
                    {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Storage Location</label>
              <select
                value={defaultLocationId}
                onChange={(e) => setDefaultLocationId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
              >
                {locations.map((loc) => (
                  <option key={loc.locationId} value={loc.locationId}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Stock & Pricing */}
          <div className="bg-[#FAF7F0] border border-[#E5D4A6] rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
            {!editingItem && (
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">Opening Stock</label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Purchase Price (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Selling Price (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Min Stock</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Reorder Level</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={reorderLevel}
                onChange={(e) => setReorderLevel(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Reorder Qty</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={reorderQty}
                onChange={(e) => setReorderQty(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Max Stock</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={maxStock}
                onChange={(e) => setMaxStock(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Primary Supplier</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg bg-white"
              >
                <option value="">None</option>
                {suppliers.map((s) => (
                  <option key={s.supplierId} value={s.supplierId}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Attributes */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Brand</label>
              <input value={brand} onChange={(e) => setBrand(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-[#D4D4D4] rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Material</label>
              <input value={materialComposition} onChange={(e) => setMaterialComposition(e.target.value)} placeholder="100% Cotton" className="w-full px-3 py-1.5 text-sm border border-[#D4D4D4] rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Color</label>
              <input value={color} onChange={(e) => setColor(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-[#D4D4D4] rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Size</label>
              <input value={size} onChange={(e) => setSize(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-[#D4D4D4] rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Pattern</label>
              <input value={pattern} onChange={(e) => setPattern(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-[#D4D4D4] rounded-lg" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111111] mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D4D4D4] rounded-lg"
            />
          </div>

          {/* Reference Image Gallery (Backblaze B2 via MediaPickerModal) */}
          <div className="border border-[#E5E5E5] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#C6A75E]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                  Reference Images ({images.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowMediaPicker(true)}
                className="px-3 py-1.5 text-xs font-semibold bg-[#111111] text-white rounded-lg hover:bg-[#2A2A2A] flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5 text-[#C6A75E]" />
                Add from Media / B2
              </button>
            </div>

            {images.length === 0 ? (
              <p className="text-xs text-[#777777]">No reference images attached yet. Click "Add from Media / B2" to upload or pick images.</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {images.map((url) => {
                  const isPrimary = primaryImageUrl === url;
                  return (
                    <div
                      key={url}
                      className={`relative group rounded-lg overflow-hidden border-2 ${
                        isPrimary ? 'border-[#C6A75E]' : 'border-[#E5E5E5]'
                      }`}
                    >
                      <img src={url} alt="Inventory reference" className="w-full h-24 object-cover" />
                      <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          title="Set as Primary"
                          onClick={() => setPrimaryImageUrl(url)}
                          className="p-1.5 rounded bg-white/90 text-[#111111] hover:bg-[#C6A75E]"
                        >
                          <Star className={`w-3.5 h-3.5 ${isPrimary ? 'fill-[#C6A75E] text-[#C6A75E]' : ''}`} />
                        </button>
                        <button
                          type="button"
                          title="Zoom Preview"
                          onClick={() => setZoomUrl(url)}
                          className="p-1.5 rounded bg-white/90 text-[#111111]"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Remove"
                          onClick={() => handleRemoveImage(url)}
                          className="p-1.5 rounded bg-red-600 text-white"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {isPrimary && (
                        <span className="absolute top-1 left-1 bg-[#111111]/85 text-[#C6A75E] text-[9px] font-bold px-1.5 py-0.5 rounded">
                          PRIMARY
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#E5E5E5]">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#111111] cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#111111]"
              />
              Active in Shop Inventory & Billing
            </label>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold border border-[#D4D4D4] rounded-lg hover:bg-[#F5F5F5]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-bold bg-[#111111] text-white rounded-lg hover:bg-[#2A2A2A] disabled:opacity-50"
              >
                {saving ? 'Saving…' : editingItem ? 'Update Item' : 'Create Inventory Item'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <MediaPickerModal
        isOpen={showMediaPicker}
        onClose={() => setShowMediaPicker(false)}
        onSelect={handleAddMedia}
        defaultCategory="CATALOG_PRODUCT"
        title="Select Inventory Reference Image"
      />

      {zoomUrl && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-6"
          onClick={() => setZoomUrl(null)}
        >
          <img src={zoomUrl} alt="Zoom preview" className="max-w-full max-h-[85vh] rounded-xl shadow-2xl" />
        </div>
      )}
    </div>
  );
};
