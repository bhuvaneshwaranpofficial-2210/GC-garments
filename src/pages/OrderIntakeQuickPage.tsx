import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Camera,
  Image as ImageIcon,
  Printer,
  CheckCircle2,
  Trash2,
  Plus,
  Minus,
  RotateCcw,
  Loader2,
  X,
  MessageCircle,
} from 'lucide-react';
import { useOrder } from '../context/OrderContext';
import { api } from '../services/api';
import { shopApi, type ShopBillingLineItem } from '../services/shopApi';
import { RelationshipType } from '../types/order';
import { formatDateDDMMYYYY } from '../utils/dateFormat';
import {
  printOrderIntakeThreeFold,
  printOrderIntakePhotosSheet,
  printOrderIntakeDrawings,
  encodeShopOrderNotes,
  type QuickIntakePrintData,
} from '../components/print/OrderIntakeThreeFoldPrint';
import { printShopBill } from '../components/print/ShopBillPrint';
import { ShopBillingEditor } from '../components/ShopBillingEditor';
import { PenNotesCanvas, type GarmentDrawingPanel } from '../components/PenNotesCanvas';
import {
  ShopTailoringSpecsEditor,
  type ShopTailoringSpecGroup,
} from '../components/ShopTailoringSpecsEditor';

type IntakeSection = 'BLOUSE' | 'CHUDIDAR';

const BLOUSE_ITEMS = [
  { key: 'blouse', label: 'Blouse' },
  { key: 'saree', label: 'Saree' },
  { key: 'falls', label: 'Falls' },
  { key: 'zigzag', label: 'Zigzag' },
  { key: 'shopLining', label: 'Shop Lining' },
  { key: 'selfLining', label: 'Self Lining' },
] as const;

const CHUDIDAR_SET_ITEMS = [
  { key: 'top', label: 'Top' },
  { key: 'bottom', label: 'Bottom' },
  { key: 'dupatta', label: 'Dupatta' },
] as const;

const CHUDIDAR_OTHER_ITEMS = [
  { key: 'frock', label: 'Frock' },
  { key: 'anarkali', label: 'Anarkali' },
  { key: 'nighty', label: 'Nighty' },
  { key: 'slip', label: 'Slip' },
  { key: 'lehenga', label: 'Lehenga' },
  { key: 'skirtTop', label: 'Skirt Top' },
  { key: 'skirt', label: 'Skirt' },
] as const;

interface UploadedPhoto {
  id: string;
  url: string;
  label?: string;
  kind?: 'MATERIAL' | 'DESIGN';
}

export const OrderIntakeQuickPage: React.FC = () => {
  const {
    order,
    customers,
    registerCustomer,
    updateCustomerRecord,
    selectRegisteredCustomerForOrder,
    updateCustomer,
    updateCuttingOrderType,
    updateBillingMeta,
    createNewOrder,
    showToast,
  } = useOrder();

  const [customerMode, setCustomerMode] = useState<'NEW' | 'EXISTING'>('NEW');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedExisting, setSelectedExisting] = useState<any | null>(null);

  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [relationType, setRelationType] = useState<RelationshipType>('D/O');
  const [relationName, setRelationName] = useState('');
  const [extraPhones, setExtraPhones] = useState<string[]>([]);
  const [doorNo, setDoorNo] = useState('');
  const [street, setStreet] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [dueDate, setDueDate] = useState('');

  const [section, setSection] = useState<IntakeSection>('BLOUSE');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [customDressName, setCustomDressName] = useState('');
  const [customDressQty, setCustomDressQty] = useState(1);
  const [customItems, setCustomItems] = useState<Array<{ id: string; label: string; quantity: number }>>([]);
  const [specGroups, setSpecGroups] = useState<ShopTailoringSpecGroup[]>([]);
  const [activeGroupPhotoTarget, setActiveGroupPhotoTarget] = useState<{ groupId: string; groupLabel: string } | null>(null);
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [textNotes, setTextNotes] = useState<string>('');
  const [fold3Notes, setFold3Notes] = useState<string>('');
  const [drawingPanels, setDrawingPanels] = useState<GarmentDrawingPanel[]>([]);
  const [billingItems, setBillingItems] = useState<ShopBillingLineItem[]>([]);
  const [billingDiscount, setBillingDiscount] = useState<number>(0);
  const [advancePaid, setAdvancePaid] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'CARD' | 'MIXED'>('CASH');
  const [billingNotes, setBillingNotes] = useState<string>('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setCameraError(null);
  };

  const openPortraitCamera = async () => {
    setCameraError(null);
    setCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1080 },
          height: { ideal: 1440 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      setCameraError(err?.message || 'Unable to access camera. Please allow camera permission.');
    }
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const capturePortraitPhoto = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    // Strictly crop center to 3:4 Portrait aspect ratio (900x1200) — never square or landscape
    const targetRatio = 3 / 4;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    let sx = 0;
    let sy = 0;
    let sw = vw;
    let sh = vh;

    if (vw / vh > targetRatio) {
      sw = Math.round(vh * targetRatio);
      sx = Math.round((vw - sw) / 2);
    } else {
      sh = Math.round(vw / targetRatio);
      sy = Math.round((vh - sh) / 2);
    }

    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
    );
    if (!blob) return;

    const file = new File([blob], `order-photo-${Date.now()}.jpg`, { type: 'image/jpeg' });
    setUploadingPhoto(true);
    try {
      const res = await api.uploadOrderReferenceImage({
        file,
        orderId: '',
        garmentItemId: `intake-photo-${Date.now()}`,
        garmentType: section === 'CHUDIDAR' ? 'Chudidar' : 'Blouse',
        customerId: selectedExisting?.customerId || '',
        branchId: 'BR-001',
        title: `Portrait Photo ${photos.length + 1}`,
        notes: 'Quick Order Intake Portrait Photo',
      });
      if (res.ok && res.media?.url) {
        const photoLabel = activeGroupPhotoTarget?.groupLabel || 'Material Image';
        setPhotos((prev) => [
          ...prev,
          { id: res.media.id || `${Date.now()}-${Math.random()}`, url: res.media.url, label: photoLabel, kind: 'MATERIAL' },
        ]);
        if (activeGroupPhotoTarget) {
          const targetId = activeGroupPhotoTarget.groupId;
          setSpecGroups((prev) =>
            prev.map((g) =>
              g.id === targetId ? { ...g, photoUrls: [...(g.photoUrls || []), res.media.url] } : g
            )
          );
          setActiveGroupPhotoTarget(null);
          stopCamera();
        }
        showToast(`Portrait photo #${photos.length + 1} captured!`, 'success');
      }
    } catch (err: any) {
      setCameraError(err?.message || 'Upload failed.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [clientOrderKey, setClientOrderKey] = useState<string>(
    () => `intake-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [savedOrderRef, setSavedOrderRef] = useState<{ billNumber: string; rNo: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live search existing shop customers from /api/shop/customers with instant fallback to loaded customers
  useEffect(() => {
    if (customerMode !== 'EXISTING') return;
    const q = searchQuery.trim();
    const ql = q.toLowerCase();

    // Instant local results from already-loaded customers while server search runs
    const localMatches = (customers || [])
      .filter((c) => {
        if (!ql) return true;
        return (
          String(c.customerName || '').toLowerCase().includes(ql) ||
          String(c.primaryPhone || '').toLowerCase().includes(ql) ||
          String(c.secondaryPhone || '').toLowerCase().includes(ql) ||
          String(c.customerId || '').toLowerCase().includes(ql) ||
          String(c.oldRNo || '').toLowerCase().includes(ql)
        );
      })
      .slice(0, 30);
    setSearchResults(localMatches);

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await shopApi.searchCustomers(q, 30);
        if (res.ok && Array.isArray(res.customers) && res.customers.length > 0) {
          setSearchResults(
            res.customers.map((c) => ({
              ...c,
              customerId: c.shopCustomerId,
              nickname: c.identification,
              fatherName: c.relationName,
              state: c.district,
            }))
          );
        }
      } catch {
        // Keep localMatches on transient error
      } finally {
        setSearching(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, customerMode, customers]);

  const handlePickExisting = (c: any) => {
    setSelectedExisting(c);
    const loaded: string[] = [];
    const pushPh = (v?: string | null) => {
      const s = String(v || '').trim();
      if (s && !loaded.includes(s) && loaded.length < 5) loaded.push(s);
    };
    if (Array.isArray(c.allPhones) && c.allPhones.length > 0) {
      c.allPhones.forEach(pushPh);
    } else {
      pushPh(c.primaryPhone);
      pushPh(c.secondaryPhone);
      if (Array.isArray(c.additionalPhones)) c.additionalPhones.forEach(pushPh);
      if (Array.isArray(c.additionalPhonesJson)) c.additionalPhonesJson.forEach(pushPh);
    }
    setPhone(loaded[0] || '');
    setExtraPhones(loaded.slice(1, 5));
    setName(c.customerName || '');
    setNickname(c.nickname || '');
    setRelationType((c.relationshipType as RelationshipType) || 'D/O');
    setRelationName(c.fatherName || c.husbandName || '');
    setDoorNo(c.doorNo || '');
    setStreet(c.street || '');
    setArea(c.areaLocation || '');
    setCity(c.city || '');
    setDistrict(c.state || '');
    setPinCode(c.pinCode || '');
    selectRegisteredCustomerForOrder(c);
    setSearchOpen(false);
    setErrorMsg(null);
  };

  const adjustQty = (key: string, delta: number) => {
    setQuantities((prev) => ({
      ...prev,
      [key]: Math.max(0, (prev[key] || 0) + delta),
    }));
  };

  const handlePhotoFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingPhoto(true);
    setErrorMsg(null);
    try {
      const files = Array.from(fileList);
      for (const file of files) {
        const res = await api.uploadOrderReferenceImage({
          file,
          orderId: '',
          garmentItemId: `intake-photo-${Date.now()}`,
          garmentType: section === 'CHUDIDAR' ? 'Chudidar' : 'Blouse',
          customerId: selectedExisting?.customerId || '',
          branchId: 'BR-001',
          title: file.name || 'Order Intake Photo',
          notes: 'Quick Order Intake Photo',
        });
        if (res.ok && res.media?.url) {
          setPhotos((prev) => [
            ...prev,
            { id: res.media.id || `${Date.now()}-${Math.random()}`, url: res.media.url, label: 'Design Image (WhatsApp)', kind: 'DESIGN' },
          ]);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddCustomItem = () => {
    const trimmed = customDressName.trim();
    if (!trimmed) return;
    const qty = Math.max(1, Math.floor(Number(customDressQty) || 1));
    setCustomItems((prev) => [
      ...prev,
      { id: `other-${Date.now()}-${Math.random()}`, label: trimmed, quantity: qty },
    ]);
    setCustomDressName('');
    setCustomDressQty(1);
  };

  const baseSectionItems =
    section === 'BLOUSE'
      ? BLOUSE_ITEMS.map((i) => ({ label: i.label, quantity: quantities[i.key] || 0 }))
      : [...CHUDIDAR_SET_ITEMS, ...CHUDIDAR_OTHER_ITEMS].map((i) => ({
          label: i.label,
          quantity: quantities[i.key] || 0,
        }));

  const activeItemList = [
    ...baseSectionItems,
    ...customItems.map((c) => ({ label: c.label, quantity: c.quantity })),
  ];

  const totalQty = activeItemList.reduce((sum, i) => sum + i.quantity, 0);

  // Sync selected dress quantities & Category-Wise Design Groups into GARMENT billing rows
  // (preserving typed rates, manual GARMENT additions & all DESIGN / MATERIAL / EMBROIDERY / EXTRA rows)
  useEffect(() => {
    const selectedGarments = activeItemList.filter((i) => i.quantity > 0);
    setBillingItems((prev) => {
      const rateById = new Map<string, number>();
      const rateByLabel = new Map<string, number>();
      for (const row of prev) {
        rateById.set(row.id, row.unitPrice);
        rateByLabel.set(row.label.toLowerCase(), row.unitPrice);
      }

      const garmentRows: ShopBillingLineItem[] = [];

      const hasSareeInOrder = selectedGarments.some((g) => g.label.toLowerCase() === 'saree' && g.quantity > 0);
      const pushBillingGarmentRow = (g: { label: string; quantity: number }) => {
        const lowerLbl = g.label.toLowerCase();
        // In Billing ONLY: Sarees come along with Falls & Zigzag as one combined billing row
        if (hasSareeInOrder && (lowerLbl === 'falls' || lowerLbl === 'zigzag')) {
          return;
        }
        const displayLabel = lowerLbl === 'saree' ? 'Saree (Falls & Zigzag)' : g.label;
        const autoCategory: ShopBillingLineItem['category'] =
          lowerLbl.includes('shop lining')
            ? 'MATERIAL'
            : lowerLbl === 'falls' || lowerLbl === 'zigzag'
              ? 'EXTRA'
              : 'GARMENT';
        const rowId = `garment-${displayLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        const rate = rateById.get(rowId) ?? rateByLabel.get(displayLabel.toLowerCase()) ?? 0;
        garmentRows.push({
          id: rowId,
          label: displayLabel,
          category: autoCategory,
          qty: g.quantity,
          unitPrice: rate,
          total: g.quantity * rate,
        });
      };

      if (specGroups.length > 0) {
        // 1. Add one dedicated billing line per Category Design Group (e.g. Blouse Group 01 — Princess Cut × 3)
        for (const grp of specGroups) {
          const rowId = `specgrp-${grp.id}`;
          const summaryParts = [grp.cutType, grp.lining, grp.neckPreset].filter(Boolean);
          const label = summaryParts.length > 0 ? `${grp.pieceLabel} (${summaryParts.join(' · ')})` : grp.pieceLabel;
          const rate = rateById.get(rowId) ?? rateByLabel.get(label.toLowerCase()) ?? 0;
          const qty = Math.max(1, Number(grp.quantity || 1));
          garmentRows.push({
            id: rowId,
            label,
            category: 'GARMENT',
            qty,
            unitPrice: rate,
            total: qty * rate,
          });
        }

        // 2. Keep secondary/other items (Saree with Falls & Zigzag, Shop Lining, Bottom, Dupatta, Custom) as separate lines
        const primarySet = new Set(
          section === 'CHUDIDAR'
            ? ['top', 'frock', 'anarkali', 'nighty', 'lehenga', 'skirt top']
            : ['blouse']
        );
        const assignedGroupQty = specGroups.reduce((s, g) => s + Math.max(0, Number(g.quantity || 0)), 0);
        const totalPrimary = selectedGarments
          .filter((g) => primarySet.has(g.label.toLowerCase()))
          .reduce((s, g) => s + g.quantity, 0);
        const unassignedPrimary = Math.max(0, totalPrimary - assignedGroupQty);
        if (unassignedPrimary > 0) {
          const remId = `garment-unassigned-${section.toLowerCase()}`;
          const remLabel = section === 'CHUDIDAR' ? 'Other Kurti / Top (Unassigned)' : 'Other Blouse (Unassigned)';
          const rate = rateById.get(remId) ?? rateByLabel.get(remLabel.toLowerCase()) ?? 0;
          garmentRows.push({
            id: remId,
            label: remLabel,
            category: 'GARMENT',
            qty: unassignedPrimary,
            unitPrice: rate,
            total: unassignedPrimary * rate,
          });
        }
        for (const g of selectedGarments) {
          if (primarySet.has(g.label.toLowerCase())) continue;
          pushBillingGarmentRow(g);
        }
      } else {
        for (const g of selectedGarments) {
          pushBillingGarmentRow(g);
        }
      }

      const manualRows = prev.filter(
        (r) => !r.id.startsWith('garment-') && !r.id.startsWith('specgrp-')
      );
      return [...garmentRows, ...manualRows];
    });
  }, [section, quantities, customItems, specGroups]);

  const buildPrintData = (overrideBill?: string, overrideRNo?: string): QuickIntakePrintData => {
    const assembledAddress = [
      doorNo.trim() ? `No. ${doorNo.trim()}` : '',
      street.trim(),
      area.trim(),
      city.trim(),
      district.trim(),
      pinCode.trim() ? `PIN: ${pinCode.trim()}` : '',
    ]
      .filter(Boolean)
      .join(', ');

    const todayStr = formatDateDDMMYYYY(new Date().toISOString().slice(0, 10));
    return {
      billNumber: overrideBill || savedOrderRef?.billNumber || order.customer.billNumber || order.id,
      rNo: overrideRNo || savedOrderRef?.rNo || selectedExisting?.customerId || order.customer.customerId || '',
      oldRNo: selectedExisting?.oldRNo || '',
      customerIntakeType: customerMode,
      date: todayStr,
      dueDate: dueDate ? formatDateDDMMYYYY(dueDate) : '',
      customerName: name.trim() || 'Customer',
      nickname: nickname.trim() || undefined,
      relationshipType: relationType,
      relationName: relationName.trim() || undefined,
      phones: [phone.trim(), ...extraPhones.map((p) => p.trim())].filter(Boolean).slice(0, 5),
      address: assembledAddress,
      section,
      items: activeItemList.filter((i) => i.quantity > 0),
      specGroups,
      photos,
      textNotes: textNotes.trim() || undefined,
      fold3Notes: fold3Notes.trim() || undefined,
      drawingPanels: drawingPanels
        .filter((d) => Boolean(d.dataUrl))
        .map((d) => ({ label: d.label, dataUrl: d.dataUrl })),
      measurements:
        selectedExisting?.measurements?.measurementsJson ||
        selectedExisting?.longDressMeasurements ||
        undefined,
      measurementUnit: selectedExisting?.measurements?.unit === 'cm' ? 'cm' : 'in',
    };
  };

  const handleSaveOrder = async (): Promise<QuickIntakePrintData | null> => {
    // Synchronous guard to prevent duplicate order creation on double-tap / fast re-click
    if (savingRef.current) return null;
    setErrorMsg(null);
    setAttemptedSubmit(true);
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const missing: string[] = [];
    if (cleanPhone.length < 10) missing.push('10-digit Mobile Number');
    if (!name.trim()) missing.push('Customer Name');
    if (!dueDate.trim()) missing.push('Due Date');
    if (missing.length > 0) {
      setErrorMsg(`Please fill required fields before saving: ${missing.join(', ')}.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return null;
    }
    if (totalQty <= 0) {
      setErrorMsg('Please select at least 1 dress item.');
      return null;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const assembledAddress = [
        doorNo.trim() ? `No. ${doorNo.trim()}` : '',
        street.trim(),
        area.trim(),
        city.trim(),
        district.trim(),
        pinCode.trim() ? `PIN: ${pinCode.trim()}` : '',
      ]
        .filter(Boolean)
        .join(', ');

      // 1. Save / upsert customer in isolated shop_customers table (with up to 5 phone numbers)
      const cleanedExtraPhones = extraPhones
        .map((p) => p.trim())
        .filter((p) => Boolean(p) && p !== cleanPhone)
        .slice(0, 4);
      const all5Phones = [cleanPhone, ...cleanedExtraPhones].slice(0, 5);

      const custRes = await shopApi.saveCustomer({
        shopCustomerId: selectedExisting?.shopCustomerId || selectedExisting?.customerId || undefined,
        oldRNo: selectedExisting?.oldRNo || '',
        customerName: name.trim(),
        identification: nickname.trim(),
        relationshipType: relationType,
        relationName: relationName.trim(),
        primaryPhone: all5Phones[0] || cleanPhone,
        secondaryPhone: all5Phones[1] || '',
        additionalPhones: all5Phones.slice(2, 5),
        allPhones: all5Phones,
        doorNo: doorNo.trim(),
        street: street.trim(),
        areaLocation: area.trim(),
        city: city.trim(),
        district: district.trim(),
        pinCode: pinCode.trim(),
        fullAddress: assembledAddress,
      });

      if (!custRes.ok || !custRes.customer) {
        setErrorMsg(custRes.error || 'Could not save shop customer.');
        return null;
      }

      const savedShopCustomer = custRes.customer;
      setSelectedExisting({
        ...savedShopCustomer,
        customerId: savedShopCustomer.shopCustomerId,
        nickname: savedShopCustomer.identification,
        fatherName: savedShopCustomer.relationName,
        state: savedShopCustomer.district,
      });

      // 2. Upload any drawn garment sketches to Backblaze B2 (never store base64 in MariaDB)
      const uploadedDrawings: Array<{ id?: string; url: string; label?: string; isDrawing: boolean }> = [];
      for (const panel of drawingPanels) {
        if (!panel.dataUrl) continue;
        try {
          const blob = await (await fetch(panel.dataUrl)).blob();
          const safeName = panel.label.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'sketch';
          const file = new File([blob], `sketch-${safeName}-${Date.now()}.png`, { type: 'image/png' });
          const upRes = await api.uploadOrderReferenceImage({
            file,
            orderId: '',
            garmentItemId: panel.id,
            garmentType: panel.garmentType,
            customerId: savedShopCustomer.shopCustomerId,
            branchId: 'BR-001',
            title: panel.label,
            notes: `Stylus Design Sketch — ${panel.label}`,
          });
          if (upRes.ok && upRes.media?.url) {
            uploadedDrawings.push({
              id: upRes.media.id || panel.id,
              url: upRes.media.url,
              label: panel.label,
              isDrawing: true,
            });
          }
        } catch {
          // Continue saving order even if one sketch upload fails
        }
      }

      // 3. Save order in isolated shop_orders table (if already saved, UPDATE existing order — never create duplicates)
      const combinedNotes = encodeShopOrderNotes(textNotes, fold3Notes, specGroups);
      const filteredItems = activeItemList.filter((i) => i.quantity > 0);
      const allPhotos = [...photos, ...uploadedDrawings];

      const ordRes = savedOrderRef
        ? await shopApi.updateOrder(savedOrderRef.billNumber, {
            customerIntakeType: customerMode,
            section,
            dueDate: dueDate || '',
            items: filteredItems,
            photos: allPhotos,
            notes: combinedNotes,
          })
        : await shopApi.createOrder({
            clientOrderKey,
            shopCustomerId: savedShopCustomer.shopCustomerId,
            customerIntakeType: customerMode,
            section,
            dueDate: dueDate || '',
            items: filteredItems,
            photos: allPhotos,
            notes: combinedNotes,
          });

      if (!ordRes.ok || !ordRes.order) {
        setErrorMsg(ordRes.error || 'Could not save shop order.');
        return null;
      }

      const ref = {
        billNumber: ordRes.order.billNumber,
        rNo: savedShopCustomer.shopCustomerId,
      };

      // 4. Persist Rough Estimate Billing (items, designs, lining, embroidery, advance & balance) in MariaDB
      const roughSubtotal = billingItems.reduce(
        (sum, it) => sum + Number(it.qty || 0) * Number(it.unitPrice || 0),
        0
      );
      const roughEstimateTotal = Math.max(0, roughSubtotal - Math.max(0, Number(billingDiscount || 0)));
      await shopApi
        .saveOrderBilling(ref.billNumber, {
          isFinalized: false,
          items: billingItems,
          roughEstimateTotal,
          discount: Math.max(0, Number(billingDiscount || 0)),
          advancePaid: Math.max(0, Number(advancePaid || 0)),
          deliveryPaid: 0,
          paymentMode,
          notes: billingNotes.trim(),
        })
        .catch(() => {});

      setSavedOrderRef(ref);
      showToast(
        savedOrderRef
          ? `Shop Order #${ref.billNumber} & Rough Billing updated in Shop DB!`
          : `Shop Order #${ref.billNumber} confirmed & saved to Shop DB!`,
        'success'
      );
      return buildPrintData(ref.billNumber, ref.rNo);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save order.');
      return null;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleReset = () => {
    createNewOrder();
    setCustomerMode('NEW');
    setSearchQuery('');
    setSelectedExisting(null);
    setPhone('');
    setName('');
    setNickname('');
    setRelationType('D/O');
    setRelationName('');
    setExtraPhones([]);
    setDoorNo('');
    setStreet('');
    setArea('');
    setCity('');
    setDistrict('');
    setPinCode('');
    setDueDate('');
    setQuantities({});
    setCustomItems([]);
    setSpecGroups([]);
    setActiveGroupPhotoTarget(null);
    setCustomDressName('');
    setCustomDressQty(1);
    setPhotos([]);
    setTextNotes('');
    setFold3Notes('');
    setDrawingPanels([]);
    setBillingItems([]);
    setBillingDiscount(0);
    setAdvancePaid(0);
    setPaymentMode('CASH');
    setBillingNotes('');
    setSavedOrderRef(null);
    setClientOrderKey(`intake-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setAttemptedSubmit(false);
    setErrorMsg(null);
  };

  const roughEstimateTotalLive = Math.max(
    0,
    billingItems.reduce((sum, it) => sum + Number(it.qty || 0) * Number(it.unitPrice || 0), 0) -
      Math.max(0, Number(billingDiscount || 0))
  );
  const block1Ready = Boolean(name.trim() && phone.replace(/\D/g, '').length >= 10 && dueDate.trim());
  const scrollToBlock = (blockId: string) => {
    const el = document.getElementById(blockId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="max-w-6xl mx-auto p-3 sm:p-5 space-y-5">
      {/* Header + 4-Block Quick Jump Strip */}
      <div className="bg-[#080808] text-white rounded-[16px] p-4 sm:p-5 border-2 border-[#D6B66B]/60 space-y-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#D6B66B]">
              Giriraj City Garments — Quick Counter Intake
            </p>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight mt-0.5">
              Order Intake &amp; Three-Fold Printout
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {savedOrderRef && (
              <span className="px-3 py-1.5 rounded-[8px] bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-extrabold">
                ✓ Order #{savedOrderRef.billNumber}
              </span>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="h-10 px-4 rounded-[8px] bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>New Order</span>
            </button>
          </div>
        </div>

        {/* 4-Block Overview & Quick Scroll Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1 border-t border-white/10">
          {[
            {
              id: 'intake-block-1',
              num: '01',
              title: 'Customer & Due',
              meta: block1Ready ? `${name.trim().slice(0, 14)} · Ready` : 'Name, Phone & Due',
              accent: 'border-amber-400/60 bg-amber-500/10',
              done: block1Ready,
            },
            {
              id: 'intake-block-2',
              num: '02',
              title: 'Garments & Design',
              meta: `${totalQty} pcs · ${specGroups.length} group${specGroups.length === 1 ? '' : 's'}`,
              accent: 'border-sky-400/60 bg-sky-500/10',
              done: totalQty > 0,
            },
            {
              id: 'intake-block-3',
              num: '03',
              title: 'Notes & Photos',
              meta: `${photos.length} photo${photos.length === 1 ? '' : 's'} · ${drawingPanels.filter((d) => Boolean(d.dataUrl)).length} sketch`,
              accent: 'border-emerald-400/60 bg-emerald-500/10',
              done: photos.length > 0 || Boolean(textNotes.trim()) || drawingPanels.some((d) => Boolean(d.dataUrl)),
            },
            {
              id: 'intake-block-4',
              num: '04',
              title: 'Billing & Print',
              meta: savedOrderRef ? `Saved #${savedOrderRef.billNumber}` : `Est. ₹${roughEstimateTotalLive.toLocaleString('en-IN')}`,
              accent: 'border-[#D6B66B] bg-[#D6B66B]/15',
              done: Boolean(savedOrderRef),
            },
          ].map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => scrollToBlock(b.id)}
              className={`px-3 py-2 rounded-[10px] border text-left transition-all hover:brightness-110 cursor-pointer flex items-center gap-2.5 ${b.accent}`}
            >
              <span
                className={`w-7 h-7 rounded-[7px] flex items-center justify-center text-xs font-black shrink-0 ${
                  b.done ? 'bg-emerald-500 text-white' : 'bg-[#D6B66B] text-[#080808]'
                }`}
              >
                {b.num}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-black text-white truncate">{b.title}</p>
                <p className="text-[10.5px] font-semibold text-white/75 truncate">{b.meta}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-[10px] bg-rose-50 border-2 border-rose-400 text-rose-900 text-sm font-bold">
          {errorMsg}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          BLOCK 01 — CUSTOMER & DELIVERY DETAILS
         ═══════════════════════════════════════════════════════════════════════ */}
      <section
        id="intake-block-1"
        className="scroll-mt-4 bg-white rounded-[16px] border-2 border-[#D6B66B] shadow-xs overflow-hidden"
      >
        <div className="bg-[#FAF4E4] border-b-2 border-[#D6B66B]/70 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-[7px] bg-[#080808] text-[#E8CC86] text-xs font-black tracking-wider">
              BLOCK 01
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-[#080808]">
                Customer &amp; Due Date Details
              </h2>
            </div>
          </div>
          <div className="inline-flex rounded-[8px] border border-[#D6B66B] p-0.5 bg-white text-xs font-extrabold">
            <button
              type="button"
              onClick={() => {
                setCustomerMode('NEW');
                setSelectedExisting(null);
                setSearchOpen(false);
              }}
              className={`px-4 py-1.5 rounded-[6px] cursor-pointer ${
                customerMode === 'NEW' ? 'bg-[#080808] text-[#D6B66B]' : 'text-[#4A3E2D]'
              }`}
            >
              New Customer
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomerMode('EXISTING');
                setSearchOpen(true);
              }}
              className={`px-4 py-1.5 rounded-[6px] cursor-pointer inline-flex items-center gap-1.5 ${
                customerMode === 'EXISTING' ? 'bg-[#080808] text-[#D6B66B]' : 'text-[#4A3E2D]'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Existing Customer</span>
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">

        {customerMode === 'EXISTING' && searchOpen && (
          <div className="p-3.5 rounded-[10px] bg-[#FFFDF7] border border-[#D6B66B] space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8F702E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Name, Mobile, R.NO, or Old R.No..."
                className="w-full h-11 !pl-10 pr-4 rounded-[8px] border border-[#D6B66B] bg-white text-sm font-bold"
              />
            </div>
            {searching && <p className="text-xs text-[#8F702E] font-semibold">Searching customers...</p>}
            {searchResults.length > 0 && (
              <div className="max-h-48 overflow-y-auto divide-y divide-[#EFE8D8] border border-[#EFE8D8] rounded-[8px] bg-white">
                {searchResults.map((c) => (
                  <button
                    key={c.customerId}
                    type="button"
                    onClick={() => handlePickExisting(c)}
                    className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-[#FAF4EB] cursor-pointer ${
                      selectedExisting?.customerId === c.customerId ? 'bg-[#F5EBD0]' : ''
                    }`}
                  >
                    <div>
                      <p className="text-sm font-extrabold text-[#080808]">
                        {c.customerName}{' '}
                        <span className="text-xs font-bold text-[#8F702E]">
                          · R.NO: {c.customerId}
                          {c.oldRNo ? ` (Old: ${c.oldRNo})` : ''}
                        </span>
                      </p>
                      <p className="text-xs text-[#4A3E2D]">
                        {Array.isArray(c.allPhones) && c.allPhones.length > 0
                          ? c.allPhones.slice(0, 5).join(' · ')
                          : c.primaryPhone}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-[#080808] px-2.5 py-1 rounded bg-[#D6B66B]/30">
                      Select
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {selectedExisting && (
          <div className="px-3.5 py-2 rounded-[8px] bg-[#EEF2FF] border border-[#C7D2FE] text-xs font-extrabold text-[#1E3A8A] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span>EXISTING CUSTOMER</span>
              <span>R.NO: {selectedExisting.customerId}</span>
              {selectedExisting.oldRNo && <span>OLD R.NO: {selectedExisting.oldRNo}</span>}
            </div>
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              className="px-2.5 py-1 rounded bg-white border border-[#C7D2FE] text-[#1E3A8A] text-[11px] font-extrabold cursor-pointer"
            >
              {searchOpen ? 'Close Search' : 'Change Customer'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">
              Mobile Number <span className="text-rose-600">*</span>
            </label>
            <input
              type="tel"
              inputMode="numeric"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile"
              className={`w-full h-11 px-3 rounded-[8px] border-2 text-sm font-bold ${
                attemptedSubmit && phone.replace(/\D/g, '').slice(-10).length < 10
                  ? 'border-rose-500 bg-rose-50/70 ring-2 ring-rose-200'
                  : 'border-[#D6B66B]/70 bg-[#FFFDF7]'
              }`}
            />
            {attemptedSubmit && phone.replace(/\D/g, '').slice(-10).length < 10 && (
              <p className="text-[11px] font-bold text-rose-600 mt-1">10-digit mobile number is required</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">
              Customer Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              className={`w-full h-11 px-3 rounded-[8px] border-2 text-sm font-bold ${
                attemptedSubmit && !name.trim()
                  ? 'border-rose-500 bg-rose-50/70 ring-2 ring-rose-200'
                  : 'border-[#D6B66B]/70 bg-[#FFFDF7]'
              }`}
            />
            {attemptedSubmit && !name.trim() && (
              <p className="text-[11px] font-bold text-rose-600 mt-1">Customer name is required</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">Identification (Optional)</label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Optional identification"
              className="w-full h-11 px-3 rounded-[8px] border border-[#D6B66B]/70 bg-[#FFFDF7] text-sm font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">Relation</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['D/O', 'S/O', 'W/O'] as RelationshipType[]).map((rel) => (
                <button
                  key={rel}
                  type="button"
                  onClick={() => setRelationType(rel)}
                  className={`h-11 rounded-[8px] border text-xs font-extrabold cursor-pointer ${
                    relationType === rel
                      ? 'bg-[#080808] text-[#D6B66B] border-[#080808]'
                      : 'bg-[#FFFDF7] text-[#4A3E2D] border-[#EFE8D8]'
                  }`}
                >
                  {rel}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">Father / Husband Name</label>
            <input
              type="text"
              value={relationName}
              onChange={(e) => setRelationName(e.target.value)}
              placeholder="Surname / guardian"
              className="w-full h-11 px-3 rounded-[8px] border border-[#D6B66B]/70 bg-[#FFFDF7] text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">
              Due Date <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={`w-full h-11 px-3 rounded-[8px] border-2 text-sm font-bold ${
                attemptedSubmit && !dueDate.trim()
                  ? 'border-rose-500 bg-rose-50/70 ring-2 ring-rose-200'
                  : 'border-[#D6B66B]/70 bg-[#FFFDF7]'
              }`}
            />
            {attemptedSubmit && !dueDate.trim() && (
              <p className="text-[11px] font-bold text-rose-600 mt-1">Due date is required</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">Door No</label>
            <input
              type="text"
              value={doorNo}
              onChange={(e) => setDoorNo(e.target.value)}
              placeholder="Door No"
              className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">Street</label>
            <input
              type="text"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="Street"
              className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">Area</label>
            <input
              type="text"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="Area / Colony"
              className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">Locality / City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">District</label>
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="District"
              className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold uppercase text-[#4A3E2D] mb-1">Pincode</label>
            <input
              type="text"
              inputMode="numeric"
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6-digit Pincode"
              className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-sm font-semibold"
            />
          </div>

          <div className="sm:col-span-3 pt-2 border-t border-[#F4EFE4] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase text-[#4A3E2D]">
                Additional Mobile / Phone Numbers ({1 + extraPhones.length}/5 Max)
              </span>
              {extraPhones.length < 4 && (
                <button
                  type="button"
                  onClick={() => setExtraPhones((prev) => (prev.length < 4 ? [...prev, ''] : prev))}
                  className="h-8 px-3 rounded-[7px] bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Phone</span>
                </button>
              )}
            </div>
            {extraPhones.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {extraPhones.map((ph, idx) => (
                  <div key={`extra-ph-${idx}`} className="flex items-center gap-1.5">
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={ph}
                      onChange={(e) =>
                        setExtraPhones((prev) => prev.map((item, i) => (i === idx ? e.target.value : item)))
                      }
                      placeholder={`Phone ${idx + 2}`}
                      className="flex-1 h-10 px-3 rounded-[8px] border border-[#D6B66B]/60 bg-[#FFFDF7] text-sm font-bold text-[#080808]"
                    />
                    <button
                      type="button"
                      onClick={() => setExtraPhones((prev) => prev.filter((_, i) => i !== idx))}
                      className="w-9 h-10 rounded-[8px] border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
                      title="Remove phone number"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          BLOCK 02 — GARMENT QUANTITIES & CATEGORY-WISE DESIGN GROUPS
         ═══════════════════════════════════════════════════════════════════════ */}
      <section
        id="intake-block-2"
        className="scroll-mt-4 bg-white rounded-[16px] border-2 border-sky-700/40 shadow-xs overflow-hidden"
      >
        <div className="bg-sky-50/90 border-b-2 border-sky-700/25 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-[7px] bg-sky-900 text-white text-xs font-black tracking-wider">
              BLOCK 02
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-[#080808]">
                Garments &amp; Category Design Groups
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSection('BLOUSE')}
              className={`h-10 px-5 rounded-[9px] border-2 text-xs sm:text-sm font-extrabold cursor-pointer ${
                section === 'BLOUSE'
                  ? 'bg-[#080808] text-[#D6B66B] border-[#D6B66B]'
                  : 'bg-white text-[#4A3E2D] border-[#EFE8D8]'
              }`}
            >
              Blouse Section
            </button>
            <button
              type="button"
              onClick={() => setSection('CHUDIDAR')}
              className={`h-10 px-5 rounded-[9px] border-2 text-xs sm:text-sm font-extrabold cursor-pointer ${
                section === 'CHUDIDAR'
                  ? 'bg-[#080808] text-[#D6B66B] border-[#D6B66B]'
                  : 'bg-white text-[#4A3E2D] border-[#EFE8D8]'
              }`}
            >
              Chudidar Section
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-5">

        {section === 'BLOUSE' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {BLOUSE_ITEMS.map((item) => {
              const qty = quantities[item.key] || 0;
              return (
                <div
                  key={item.key}
                  className={`p-3.5 rounded-[12px] border-2 flex items-center justify-between gap-2 ${
                    qty > 0 ? 'border-[#080808] bg-[#FAF4EB]' : 'border-[#EFE8D8] bg-[#FFFDF7]'
                  }`}
                >
                  <span className="text-sm sm:text-base font-extrabold text-[#080808]">{item.label}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => adjustQty(item.key, -1)}
                      className="w-9 h-9 rounded-[8px] border border-[#D6B66B] bg-white flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-6 text-center text-base font-black">{qty}</span>
                    <button
                      type="button"
                      onClick={() => adjustQty(item.key, 1)}
                      className="w-9 h-9 rounded-[8px] bg-[#080808] text-[#D6B66B] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#8F702E] mb-2">
                Chudidar Set (Top / Bottom / Dupatta)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {CHUDIDAR_SET_ITEMS.map((item) => {
                  const qty = quantities[item.key] || 0;
                  return (
                    <div
                      key={item.key}
                      className={`p-3.5 rounded-[12px] border-2 flex items-center justify-between gap-2 ${
                        qty > 0 ? 'border-[#080808] bg-[#FAF4EB]' : 'border-[#EFE8D8] bg-[#FFFDF7]'
                      }`}
                    >
                      <span className="text-sm sm:text-base font-extrabold text-[#080808]">{item.label}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => adjustQty(item.key, -1)}
                          className="w-9 h-9 rounded-[8px] border border-[#D6B66B] bg-white flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-6 text-center text-base font-black">{qty}</span>
                        <button
                          type="button"
                          onClick={() => adjustQty(item.key, 1)}
                          className="w-9 h-9 rounded-[8px] bg-[#080808] text-[#D6B66B] flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#8F702E] mb-2">
                Other Ethnic / Dress Types
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {CHUDIDAR_OTHER_ITEMS.map((item) => {
                  const qty = quantities[item.key] || 0;
                  return (
                    <div
                      key={item.key}
                      className={`p-3.5 rounded-[12px] border-2 flex items-center justify-between gap-2 ${
                        qty > 0 ? 'border-[#080808] bg-[#FAF4EB]' : 'border-[#EFE8D8] bg-[#FFFDF7]'
                      }`}
                    >
                      <span className="text-sm font-extrabold text-[#080808]">{item.label}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustQty(item.key, -1)}
                          className="w-8 h-8 rounded-[8px] border border-[#D6B66B] bg-white flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-5 text-center text-sm font-black">{qty}</span>
                        <button
                          type="button"
                          onClick={() => adjustQty(item.key, 1)}
                          className="w-8 h-8 rounded-[8px] bg-[#080808] text-[#D6B66B] flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Others (Manual Custom Dress Type) — shown at the very end of both Blouse & Chudidar sections */}
        <div className="pt-3 border-t border-[#EFE8D8] space-y-2.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#8F702E]">
            Others (Type Manual Dress Type)
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={customDressName}
              onChange={(e) => setCustomDressName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomItem();
                }
              }}
              placeholder="e.g. Gown, Pavadai, Kaftan, Alteration..."
              className="flex-1 min-w-[200px] h-11 px-3.5 rounded-[8px] border border-[#D6B66B]/70 bg-[#FFFDF7] text-sm font-bold text-[#080808]"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCustomDressQty((q) => Math.max(1, q - 1))}
                className="w-9 h-11 rounded-[8px] border border-[#D6B66B] bg-white flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-7 text-center text-sm font-black">{customDressQty}</span>
              <button
                type="button"
                onClick={() => setCustomDressQty((q) => q + 1)}
                className="w-9 h-11 rounded-[8px] bg-[#080808] text-[#D6B66B] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleAddCustomItem}
              className="h-11 px-5 rounded-[8px] bg-[#080808] hover:bg-[#1A160B] text-[#D6B66B] text-xs font-extrabold uppercase tracking-wider cursor-pointer"
            >
              + Add Other
            </button>
          </div>

          {customItems.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {customItems.map((ci) => (
                <span
                  key={ci.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-[#FAF4EB] border border-[#D6B66B] text-xs font-extrabold text-[#080808]"
                >
                  <span>
                    {ci.label} × {ci.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustomItems((prev) => prev.filter((x) => x.id !== ci.id))}
                    className="text-rose-600 hover:text-rose-800 cursor-pointer"
                    title="Remove"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 2B. CATEGORY-WISE BLOUSE & KURTI DESIGN GROUPS (Saved to DB & Printed on Fold 2) */}
        <ShopTailoringSpecsEditor
        section={section}
        totalPrimaryQty={
          section === 'CHUDIDAR'
            ? (quantities.top || 0) +
              (quantities.frock || 0) +
              (quantities.anarkali || 0) +
              (quantities.nighty || 0) +
              (quantities.lehenga || 0) +
              (quantities.skirtTop || 0)
            : quantities.blouse || 0
        }
        primaryLabel={section === 'CHUDIDAR' ? 'Kurti / Top' : 'Blouse'}
        groups={specGroups}
        onChange={setSpecGroups}
        uploadingPhoto={uploadingPhoto}
        onOpenGroupCamera={(groupId, groupLabel) => {
          setActiveGroupPhotoTarget({ groupId, groupLabel });
          void openPortraitCamera();
        }}
        onUploadGroupFiles={async (groupId, groupLabel, files) => {
          if (!files || files.length === 0) return;
          setUploadingPhoto(true);
          try {
            const uploadedUrls: string[] = [];
            for (const file of Array.from(files)) {
              const res = await api.uploadOrderReferenceImage({
                file,
                orderId: '',
                garmentItemId: `intake-group-${groupId}-${Date.now()}`,
                garmentType: section === 'CHUDIDAR' ? 'Chudidar' : 'Blouse',
                customerId: selectedExisting?.customerId || '',
                branchId: 'BR-001',
                title: groupLabel,
                notes: groupLabel,
              });
              if (res.ok && res.media?.url) {
                uploadedUrls.push(res.media.url);
                setPhotos((prev) => [
                  ...prev,
                  {
                    id: res.media.id || `${Date.now()}-${Math.random()}`,
                    url: res.media.url,
                    label: groupLabel,
                    kind: 'MATERIAL',
                  },
                ]);
              }
            }
            if (uploadedUrls.length > 0) {
              setSpecGroups((prev) =>
                prev.map((g) =>
                  g.id === groupId
                    ? { ...g, photoUrls: [...(g.photoUrls || []), ...uploadedUrls] }
                    : g
                )
              );
              showToast(`Added ${uploadedUrls.length} photo(s) to ${groupLabel}`, 'success');
            }
          } catch (err: any) {
            setErrorMsg(err?.message || 'Photo upload failed.');
          } finally {
            setUploadingPhoto(false);
          }
        }}
      />
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          BLOCK 03 — WRITING NOTES, DRAWINGS & ORDER PHOTOS
         ═══════════════════════════════════════════════════════════════════════ */}
      <section
        id="intake-block-3"
        className="scroll-mt-4 bg-white rounded-[16px] border-2 border-emerald-700/40 shadow-xs overflow-hidden"
      >
        <div className="bg-emerald-50/90 border-b-2 border-emerald-700/25 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-[7px] bg-emerald-900 text-white text-xs font-black tracking-wider">
              BLOCK 03
            </span>
            <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-[#080808]">
              Writing Notes, Drawings &amp; Order Photos
            </h2>
          </div>
          <span className="text-xs font-extrabold text-emerald-900">
            Photos: {photos.length} · Sketches: {drawingPanels.filter((d) => Boolean(d.dataUrl)).length}
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-5">
          {/* Stylus Write-to-Text Notes & Drawings (Prints on Fold 3) */}
          <PenNotesCanvas
            textNotes={textNotes}
            onChangeTextNotes={setTextNotes}
            fold3Notes={fold3Notes}
            onChangeFold3Notes={setFold3Notes}
            drawingPanels={drawingPanels}
            onChangeDrawingPanels={setDrawingPanels}
          />

          {/* Order Photos (Prints separately 6-per-A4 sheet) */}
          <div className="bg-[#FFFDF7] rounded-[12px] border border-[#E5D7B8] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-[#080808]">
                  Order Photos ({photos.length})
                </h3>
                <p className="text-xs font-semibold text-[#5A4B32]">
                  Capture or upload material &amp; design photos. Prints on separate A4 sheet (6 per page).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
              disabled={uploadingPhoto}
              onClick={() => void openPortraitCamera()}
              className="h-12 px-5 rounded-[10px] bg-[#080808] text-[#D6B66B] text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
            >
              {uploadingPhoto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
              <span>Take Photo</span>
            </button>
            <label className="h-12 px-5 rounded-[10px] bg-[#25D366] hover:bg-[#1EB958] text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-sm">
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Image</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                disabled={uploadingPhoto}
                onChange={(e) => {
                  void handlePhotoFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
            <label className="h-12 px-5 rounded-[10px] bg-[#FFFDF7] border-2 border-[#D6B66B] text-[#080808] text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer">
              <ImageIcon className="w-4 h-4 text-[#8F702E]" />
              <span>Gallery</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                disabled={uploadingPhoto}
                onChange={(e) => {
                  void handlePhotoFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {photos.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {photos.map((ph, idx) => (
              <div
                key={ph.id}
                className="relative rounded-[10px] overflow-hidden border-2 border-[#D6B66B]/60 bg-[#080808] aspect-[3/4]"
              >
                <img src={ph.url} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-[11px] font-bold">
                  #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPhotos((prev) =>
                      prev.map((x) =>
                        x.id === ph.id
                          ? {
                              ...x,
                              kind: x.kind === 'DESIGN' ? 'MATERIAL' : 'DESIGN',
                              label: x.kind === 'DESIGN' ? 'Material Image' : 'Design Image',
                            }
                          : x
                      )
                    )
                  }
                  className={`absolute bottom-2 left-2 px-2 py-0.5 rounded text-[10px] font-black uppercase cursor-pointer shadow ${
                    ph.kind === 'DESIGN'
                      ? 'bg-rose-700 text-white'
                      : 'bg-emerald-700 text-white'
                  }`}
                  title="Tap to toggle Material Image / Design Image"
                >
                  {ph.kind === 'DESIGN' ? 'Design Image' : 'Material Image'}
                </button>
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((x) => x.id !== ph.id))}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                  title="Remove photo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          BLOCK 04 — ROUGH BILLING, CONFIRM ORDER & PRINT
         ═══════════════════════════════════════════════════════════════════════ */}
      <section
        id="intake-block-4"
        className="scroll-mt-4 bg-white rounded-[16px] border-2 border-[#080808] shadow-sm overflow-hidden"
      >
        <div className="bg-[#080808] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#D6B66B]">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-[7px] bg-[#D6B66B] text-[#080808] text-xs font-black tracking-wider">
              BLOCK 04
            </span>
            <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-[#E8CC86]">
              Rough Estimate Billing, Confirm &amp; Print
            </h2>
          </div>
          <span className="text-xs font-extrabold text-white/90">
            Est. ₹{roughEstimateTotalLive.toLocaleString('en-IN')} · Advance ₹{Number(advancePaid || 0).toLocaleString('en-IN')}
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <ShopBillingEditor
            mode="ESTIMATE"
            items={billingItems}
            onChangeItems={setBillingItems}
            discount={billingDiscount}
            onChangeDiscount={setBillingDiscount}
            advancePaid={advancePaid}
            onChangeAdvancePaid={setAdvancePaid}
            deliveryPaid={0}
            onChangeDeliveryPaid={() => {}}
            paymentMode={paymentMode}
            onChangePaymentMode={setPaymentMode}
            billingNotes={billingNotes}
            onChangeBillingNotes={setBillingNotes}
          />

      {/* ACTION BAR: CONFIRM ORDER + PRINT THREE-FOLD + PRINT ROUGH BILL + PRINT PHOTOS */}
      <div className="bg-[#FFFDF7] rounded-[14px] border-2 border-[#D6B66B] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-extrabold text-[#080808]">
          Total Items: <span className="text-[#8F702E]">{totalQty}</span> · Photos:{' '}
          <span className="text-[#8F702E]">{photos.length}</span>
          {savedOrderRef && (
            <span className="ml-3 text-emerald-700">✓ Confirmed Order #{savedOrderRef.billNumber}</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveOrder()}
            className="h-12 px-6 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{saving ? 'Confirming...' : savedOrderRef ? 'Update Confirmed Order' : 'Confirm Order'}</span>
          </button>

          <button
            type="button"
            disabled={saving || !savedOrderRef}
            onClick={() => {
              if (!savedOrderRef) {
                setErrorMsg('Please click "Confirm Order" first before printing.');
                return;
              }
              printShopBill({
                billNumber: savedOrderRef.billNumber,
                rNo: savedOrderRef.rNo,
                oldRNo: selectedExisting?.oldRNo || '',
                customerName: name.trim() || 'Customer',
                phone: phone.trim(),
                orderDate: formatDateDDMMYYYY(new Date().toISOString().slice(0, 10)),
                dueDate: dueDate ? formatDateDDMMYYYY(dueDate) : '',
                section,
                mode: 'ESTIMATE',
                items: billingItems,
                discount: billingDiscount,
                advancePaid,
                deliveryPaid: 0,
                paymentMode,
                notes: billingNotes,
              });
            }}
            title={!savedOrderRef ? 'Click Confirm Order first to print rough bill' : 'Print Rough Estimate Bill'}
            className={`h-12 px-5 rounded-[10px] border-2 text-sm font-extrabold inline-flex items-center gap-2 ${
              savedOrderRef
                ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border-amber-500 cursor-pointer'
                : 'bg-[#F3EFE6] text-[#9A8E7A] border-[#EFE8D8] cursor-not-allowed'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>Print Rough Bill</span>
          </button>

          <button
            type="button"
            disabled={saving || !savedOrderRef}
            onClick={() => {
              if (!savedOrderRef) {
                setErrorMsg('Please click "Confirm Order" first before printing.');
                return;
              }
              printOrderIntakeThreeFold(buildPrintData());
            }}
            title={!savedOrderRef ? 'Click Confirm Order first to enable printing' : 'Print Three-Fold'}
            className={`h-12 px-6 rounded-[10px] border-2 text-sm font-extrabold inline-flex items-center gap-2 ${
              savedOrderRef
                ? 'bg-[#080808] hover:bg-[#1A160B] text-[#D6B66B] border-[#D6B66B] cursor-pointer'
                : 'bg-[#F3EFE6] text-[#9A8E7A] border-[#EFE8D8] cursor-not-allowed'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>Print Three-Fold</span>
          </button>

          {(() => {
            const totalSheetCount = photos.length + drawingPanels.filter((d) => Boolean(d.dataUrl)).length;
            const canPrintSheet = Boolean(savedOrderRef) && totalSheetCount > 0;
            return (
              <button
                type="button"
                disabled={!canPrintSheet}
                onClick={() => {
                  if (!savedOrderRef) {
                    setErrorMsg('Please click "Save Order" first before printing.');
                    return;
                  }
                  printOrderIntakePhotosSheet(buildPrintData());
                }}
                title={!savedOrderRef ? 'Click Save Order first to enable printing' : 'Print Images & Drawings'}
                className={`h-12 px-6 rounded-[10px] border-2 text-sm font-extrabold inline-flex items-center gap-2 ${
                  canPrintSheet
                    ? 'bg-white hover:bg-[#F5EBD0] text-[#080808] border-[#080808] cursor-pointer'
                    : 'bg-[#F3EFE6] text-[#9A8E7A] border-[#EFE8D8] cursor-not-allowed'
                }`}
              >
                <Printer className="w-4 h-4" />
                <span>Print Images &amp; Drawings (6/A4 · {totalSheetCount})</span>
              </button>
            );
          })()}
        </div>
      </div>
        </div>
      </section>

      {/* LIVE PORTRAIT (3:4) CAMERA CAPTURE MODAL */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#080808] border-2 border-[#D6B66B] rounded-[16px] w-full max-w-md overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-[#D6B66B]/30 flex items-center justify-between text-white">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#D6B66B]">
                  Portrait Camera (3:4)
                </p>
                <p className="text-[11px] text-white/70">Captured photos: {photos.length}</p>
              </div>
              <button
                type="button"
                onClick={stopCamera}
                className="w-8 h-8 rounded-[8px] bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {cameraError ? (
              <div className="p-6 text-center text-rose-300 text-sm font-bold">{cameraError}</div>
            ) : (
              <div className="p-4 flex justify-center bg-black">
                <div className="w-full max-w-[300px] aspect-[3/4] rounded-[12px] overflow-hidden border-2 border-[#D6B66B] bg-black relative">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}

            <div className="p-4 border-t border-[#D6B66B]/30 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={stopCamera}
                className="h-12 px-5 rounded-[10px] bg-white/10 hover:bg-white/20 text-white text-sm font-bold cursor-pointer"
              >
                Done
              </button>
              <button
                type="button"
                disabled={uploadingPhoto || Boolean(cameraError)}
                onClick={() => void capturePortraitPhoto()}
                className="flex-1 h-12 px-6 rounded-[10px] bg-[#D6B66B] hover:bg-[#E5C880] text-[#080808] text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {uploadingPhoto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                <span>{uploadingPhoto ? 'Saving...' : 'Capture Portrait Photo'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
