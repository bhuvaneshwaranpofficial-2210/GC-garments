import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useOrder } from '../context/OrderContext';
import {
  User,
  Phone,
  MapPin,
  Search,
  CheckCircle2,
  Camera,
  Upload,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Save,
  AlertCircle,
  Scissors,
  Layers,
  ShieldCheck,
  Loader2,
  RotateCcw,
  Calendar,
  FileText,
  X,
  RefreshCw,
} from 'lucide-react';
import { api, getAuthHeaders } from '../services/api';
import { CustomerRecord, GarmentSpecification, OrderReferenceImage } from '../types/order';
import { OrderIntakeGarmentSelector } from '../components/OrderIntakeGarmentSelector';
import {
  DesignFirstAssignmentPanel,
  type CatalogueAdminDesignItem,
} from '../components/DesignFirstAssignmentPanel';
import { getGarmentSpecBadges } from '../data/garmentSpecifications';
import { CustomDueDateCalendar } from '../components/CustomDueDateCalendar';

interface Page1CustomerProps {
  onOpenSearch: () => void;
}

type IntakeStep = 1 | 2 | 3 | 4 | 5;

const STEP_ITEMS: { step: IntakeStep; label: string; short: string }[] = [
  { step: 1, label: '1. Customer Details', short: 'Customer' },
  { step: 2, label: '2. Garments & Qty', short: 'Garments' },
  { step: 3, label: '3. Garment Photos', short: 'Photos' },
  { step: 4, label: '4. Design Assignment', short: 'Designs' },
  { step: 5, label: '5. Review & Confirm', short: 'Review' },
];

export const Page1Customer: React.FC<Page1CustomerProps> = ({ onOpenSearch }) => {
  const {
    order,
    customers,
    updateCuttingOrderType,
    updateCustomer,
    updateBillingMeta,
    updateMeasurementField,
    updateGarmentQuantity,
    addCustomGarmentCategory,
    updateGarmentSpec,
    syncGarmentSpecsFromQuantities,
    selectRegisteredCustomerForOrder,
    registerCustomer,
    saveDraft,
    nextStep,
    clearOrder,
    showToast,
  } = useOrder();

  const [intakeStep, setIntakeStep] = useState<IntakeStep>(1);
  const [customerMode, setCustomerMode] = useState<boolean>(false);
  const [walkinSessionId, setWalkinSessionId] = useState<string | null>(null);
  const [walkinSessionToken, setWalkinSessionToken] = useState<string | null>(null);

  // Step 1 Customer Form State
  const [phoneInput, setPhoneInput] = useState<string>(order.customer.primaryPhone || '');
  const [nameInput, setNameInput] = useState<string>(order.customer.customerName || '');
  const [altPhoneInput, setAltPhoneInput] = useState<string>(order.customer.secondaryPhone || '');
  const [emailInput, setEmailInput] = useState<string>('');
  const [doorNoInput, setDoorNoInput] = useState<string>(order.customer.doorNo || '');
  const [streetInput, setStreetInput] = useState<string>(order.customer.street || '');
  const [areaInput, setAreaInput] = useState<string>(order.customer.areaLocation || '');
  const [localityInput, setLocalityInput] = useState<string>(order.customer.city || '');
  const [districtInput, setDistrictInput] = useState<string>(order.customer.state || '');
  const [pinCodeInput, setPinCodeInput] = useState<string>(order.customer.pinCode || '');
  const [notesInput, setNotesInput] = useState<string>(order.measurements?.notes || '');
  const [lookupMatches, setLookupMatches] = useState<
    { customerId: string; customerName: string; primaryPhone: string; city?: string; areaLocation?: string }[]
  >([]);
  const [selectedExistingId, setSelectedExistingId] = useState<string>(order.customer.customerId || '');
  const [customerTypeMode, setCustomerTypeMode] = useState<'NEW' | 'EXISTING'>(
    order.customer.customerId ? 'EXISTING' : 'NEW'
  );
  const [stepError, setStepError] = useState<string | null>(null);
  const [hasChosenGarmentGroup, setHasChosenGarmentGroup] = useState<boolean>(() =>
    order.garmentQuantities.some((g) => Math.floor(Number(g.quantity) || 0) > 0)
  );
  const [savingDraft, setSavingDraft] = useState(false);

  // Admin shared catalogue (designs from TailoringDesign so new admin designs appear automatically)
  const [adminDesigns, setAdminDesigns] = useState<CatalogueAdminDesignItem[]>([]);

  // Step 3 Live Camera & photo upload state per garment piece
  const [uploadingPieceIdx, setUploadingPieceIdx] = useState<number | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [cameraPieceIdx, setCameraPieceIdx] = useState<number | null>(null);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const startCameraStream = async (facing: 'environment' | 'user') => {
    stopCameraStream();
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera is not supported in this browser or requires HTTPS/localhost.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      // Fallback to any available camera if exact facingMode fails (e.g., laptop webcam)
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        streamRef.current = fallbackStream;
        if (videoRef.current) {
          videoRef.current.srcObject = fallbackStream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        setCameraError(err?.message || 'Camera permission denied or no camera device found.');
      }
    }
  };

  const openLiveCamera = (pieceIdx: number) => {
    setPhotoError(null);
    setCameraPieceIdx(pieceIdx);
    void startCameraStream(cameraFacing);
  };

  const closeLiveCamera = () => {
    stopCameraStream();
    setCameraPieceIdx(null);
    setCameraError(null);
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const captureFromLiveCamera = async () => {
    if (cameraPieceIdx === null || !videoRef.current) return;
    const video = videoRef.current;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) {
      setCameraError('Could not capture photo from camera.');
      return;
    }
    const pieceTitle = order.garmentSpecs[cameraPieceIdx]?.title || `garment-${cameraPieceIdx + 1}`;
    const file = new File([blob], `${pieceTitle.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.jpg`, {
      type: 'image/jpeg',
    });

    const targetIdx = cameraPieceIdx;
    closeLiveCamera();
    await uploadSinglePiecePhoto(targetIdx, file);
  };

  // Sync local Step 1 fields when an existing customer is loaded into context
  useEffect(() => {
    if (order.customer.customerId && order.customer.customerId !== selectedExistingId) {
      setSelectedExistingId(order.customer.customerId);
      setCustomerTypeMode('EXISTING');
      setNameInput(order.customer.customerName || '');
      setPhoneInput(order.customer.primaryPhone || '');
      setAltPhoneInput(order.customer.secondaryPhone || '');
      setDoorNoInput(order.customer.doorNo || '');
      setStreetInput(order.customer.street || '');
      setAreaInput(order.customer.areaLocation || '');
      setLocalityInput(order.customer.city || '');
      setDistrictInput(order.customer.state || '');
      setPinCodeInput(order.customer.pinCode || '');
      setNotesInput(order.measurements?.notes || '');
    }
  }, [order.customer.customerId]);

  // Fetch unified shared catalogue from backend
  useEffect(() => {
    fetch('/api/erp/walkin-intake/catalogue', { credentials: 'include', headers: getAuthHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.designs)) {
          setAdminDesigns(d.designs);
        }
      })
      .catch(() => {});
  }, []);

  // Existing customer detection when mobile number has 10 digits
  useEffect(() => {
    const clean = phoneInput.replace(/\D/g, '').slice(-10);
    if (clean.length < 10) {
      setLookupMatches([]);
      return;
    }

    // Check in-memory customers first and also query backend lookup
    const localMatches = customers
      .filter((c) => {
        const phones = [c.primaryPhone, c.secondaryPhone, ...(c.additionalPhones || [])];
        return phones.some((p) => String(p || '').replace(/\D/g, '').endsWith(clean));
      })
      .map((c) => ({
        customerId: c.customerId,
        customerName: c.customerName,
        primaryPhone: c.primaryPhone,
        city: c.city,
        areaLocation: c.areaLocation,
      }));
    setLookupMatches(localMatches);

    fetch('/api/erp/walkin-intake/customer-lookup', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ phone: clean }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.matches) && d.matches.length > 0) {
          setLookupMatches(d.matches);
        }
      })
      .catch(() => {});
  }, [phoneInput, customers]);

  const startKioskSession = async () => {
    try {
      const res = await fetch('/api/erp/walkin-intake/sessions', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ branchId: order.branchId || 'BR-001' }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d?.ok && d.session) {
        setWalkinSessionId(d.session.sessionId);
        setWalkinSessionToken(d.session.sessionToken);
        setCustomerMode(true);
        showToast(`Customer self-service session started (${d.session.sessionId}).`, 'success');
      }
    } catch {
      setCustomerMode(true);
    }
  };

  const handleSelectExistingCustomer = (match: {
    customerId: string;
    customerName: string;
    primaryPhone: string;
  }) => {
    const fullRec = customers.find((c) => c.customerId === match.customerId);
    if (fullRec) {
      selectRegisteredCustomerForOrder(fullRec);
    } else {
      updateCustomer({
        customerId: match.customerId,
        customerName: match.customerName,
        primaryPhone: match.primaryPhone,
      });
    }
    setSelectedExistingId(match.customerId);
    setNameInput(match.customerName);
    setPhoneInput(match.primaryPhone);
    setStepError(null);
    showToast(`Linked existing customer: ${match.customerName} (${match.customerId})`, 'success');
  };

  const handleStep1Continue = async () => {
    setStepError(null);
    const trimmedName = nameInput.trim();
    const cleanPhone = phoneInput.replace(/\D/g, '').slice(-10);
    if (!trimmedName) {
      setStepError('Please enter the customer name.');
      return;
    }
    if (cleanPhone.length < 10) {
      setStepError('Please enter a valid 10-digit mobile number.');
      return;
    }

    const assembledAddress = [
      doorNoInput.trim() ? `No. ${doorNoInput.trim()}` : '',
      streetInput.trim(),
      areaInput.trim(),
      localityInput.trim(),
      districtInput.trim(),
      pinCodeInput.trim() ? `PIN: ${pinCodeInput.trim()}` : '',
    ]
      .filter(Boolean)
      .join(', ');

    const addressFields = {
      doorNo: doorNoInput.trim(),
      street: streetInput.trim(),
      areaLocation: areaInput.trim(),
      city: localityInput.trim(),
      state: districtInput.trim(),
      pinCode: pinCodeInput.trim(),
      fullAddress: assembledAddress,
    };

    // If an existing customer was not yet selected, check if register or update is needed
    if (!selectedExistingId) {
      const res = await registerCustomer({
        customerName: trimmedName,
        primaryPhone: cleanPhone,
        secondaryPhone: altPhoneInput.trim(),
        ...addressFields,
      }).catch(() => ({ ok: false as const }));

      if (res && 'ok' in res && res.ok && res.customer) {
        selectRegisteredCustomerForOrder(res.customer);
        setSelectedExistingId(res.customer.customerId);
      } else if (res && 'existingCustomer' in res && res.existingCustomer) {
        // Never auto-merge silently if ambiguous; link explicit match returned by backend for this phone
        selectRegisteredCustomerForOrder(res.existingCustomer);
        setSelectedExistingId(res.existingCustomer.customerId);
      } else {
        updateCustomer({
          customerName: trimmedName,
          primaryPhone: cleanPhone,
          secondaryPhone: altPhoneInput.trim(),
          ...addressFields,
        });
        updateMeasurementField('notes', [notesInput.trim(), emailInput.trim() ? `Email: ${emailInput.trim()}` : ''].filter(Boolean).join(' | '));
      }
    } else {
      updateCustomer({
        customerName: trimmedName,
        primaryPhone: cleanPhone,
        secondaryPhone: altPhoneInput.trim(),
        ...addressFields,
      });
      updateMeasurementField('notes', [notesInput.trim(), emailInput.trim() ? `Email: ${emailInput.trim()}` : ''].filter(Boolean).join(' | '));
    }

    setIntakeStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStep2Continue = () => {
    setStepError(null);
    const totalQty = order.garmentQuantities.reduce((s, g) => s + Math.max(0, Math.floor(Number(g.quantity) || 0)), 0);
    if (totalQty <= 0) {
      setStepError('Please select at least 1 garment to continue.');
      return;
    }
    syncGarmentSpecsFromQuantities();
    setIntakeStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const uploadSinglePiecePhoto = async (pieceIdx: number, file: File) => {
    setPhotoError(null);
    const spec = order.garmentSpecs[pieceIdx];
    if (!spec) return;

    setUploadingPieceIdx(pieceIdx);
    try {
      const currentImgs = Array.isArray(spec.referenceImages) ? [...spec.referenceImages] : [];
      const pieceLabel = spec.title || spec.category || `Garment ${pieceIdx + 1}`;
      const res = await api.uploadOrderReferenceImage({
        file,
        orderId: order.id || '',
        garmentItemId: spec.id,
        garmentType: pieceLabel,
        customerId: order.customer.customerId || '',
        branchId: order.branchId || 'BR-001',
        title: `${pieceLabel} — Camera Photo`,
        notes: 'Walk-in garment camera capture',
      });
      if (res.ok && res.media) {
        const newImg: OrderReferenceImage = {
          id: res.media.fileId,
          mediaId: res.media.fileId,
          url: res.media.url,
          title: res.media.title || `${pieceLabel} — Photo`,
          notes: res.media.notes || '',
          garmentItemId: spec.id,
          garmentType: pieceLabel,
        };
        updateGarmentSpec(pieceIdx, { referenceImages: [...currentImgs, newImg] });
      } else {
        setPhotoError(res.error || 'Failed to save captured photo.');
      }
    } catch (err: any) {
      setPhotoError(err?.message || 'Camera photo upload failed.');
    } finally {
      setUploadingPieceIdx(null);
    }
  };

  const handleRemovePiecePhoto = (pieceIdx: number, imgKey: string) => {
    const spec = order.garmentSpecs[pieceIdx];
    if (!spec) return;
    const existing = Array.isArray(spec.referenceImages) ? spec.referenceImages : [];
    updateGarmentSpec(pieceIdx, {
      referenceImages: existing.filter((im) => (im.id || im.mediaId || im.url) !== imgKey),
    });
  };

  const handleBatchApplyDesigns = (updatedSpecs: GarmentSpecification[]) => {
    updatedSpecs.forEach((nextSpec, idx) => {
      updateGarmentSpec(idx, nextSpec);
    });
  };

  const handleSaveDraftClick = async () => {
    setSavingDraft(true);
    try {
      await saveDraft({ silent: false });
      if (walkinSessionId) {
        await fetch(`/api/erp/walkin-intake/sessions/${encodeURIComponent(walkinSessionId)}`, {
          method: 'PUT',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
            ...(walkinSessionToken ? { 'X-Intake-Token': walkinSessionToken } : {}),
          },
          body: JSON.stringify({ draft: { customer: order.customer, garmentQuantities: order.garmentQuantities } }),
        }).catch(() => {});
      }
    } finally {
      setSavingDraft(false);
    }
  };

  const handleStaffConfirmAndProceed = async () => {
    setStepError(null);
    if (walkinSessionId) {
      await fetch(`/api/erp/walkin-intake/sessions/${encodeURIComponent(walkinSessionId)}/confirm`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ erpOrderId: order.id || '' }),
      }).catch(() => {});
    }
    setCustomerMode(false);
    nextStep();
  };

  // Group garmentSpecs by category for Step 3 & Step 5
  const groupedSpecs = useMemo(() => {
    const map = new Map<string, { spec: GarmentSpecification; idx: number }[]>();
    order.garmentSpecs.forEach((spec, idx) => {
      const cat = String(spec.category || 'Garment').trim();
      const list = map.get(cat) || [];
      list.push({ spec, idx });
      map.set(cat, list);
    });
    return Array.from(map.entries());
  }, [order.garmentSpecs]);

  const totalGarments = order.garmentSpecs.length;

  return (
    <div className="max-w-6xl mx-auto py-4 space-y-5">
      {/* Top Intake Header */}
      <div className="bg-white border border-[#EFE8D8] rounded-[12px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8F702E]">
            Giriraj City Garments · Walk-In Order Intake
          </span>
          <h1 className="font-luxury-serif text-2xl font-bold text-[#080808]">
            {customerMode ? 'Welcome — Self-Service Tailoring Intake' : 'New Walk-In Order Intake'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!customerMode ? (
            <>
              <button
                type="button"
                onClick={onOpenSearch}
                className="h-9 px-3.5 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-semibold text-[#080808] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-[#8F702E]" />
                <span>Find Customer</span>
              </button>
              <button
                type="button"
                onClick={() => void startKioskSession()}
                className="h-9 px-3.5 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Hand Tablet to Customer</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearOrder();
                  setIntakeStep(1);
                  setNameInput('');
                  setPhoneInput('');
                  setAltPhoneInput('');
                  setDoorNoInput('');
                  setStreetInput('');
                  setAreaInput('');
                  setLocalityInput('');
                  setDistrictInput('');
                  setPinCodeInput('');
                  setNotesInput('');
                  setSelectedExistingId('');
                  setCustomerTypeMode('NEW');
                  setHasChosenGarmentGroup(false);
                }}
                className="h-9 px-3 rounded-[8px] border border-[#EFE8D8] text-xs font-semibold text-[#4A3E2D] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setCustomerMode(false)}
              className="h-9 px-3.5 rounded-[8px] border border-[#D6B66B] bg-[#FFFDF7] text-xs font-semibold text-[#080808] cursor-pointer"
            >
              Exit Customer Kiosk Mode (Staff)
            </button>
          )}
        </div>
      </div>

      {/* 5-Step Progress Indicator */}
      <div className="grid grid-cols-5 gap-2">
        {STEP_ITEMS.map((item) => {
          const active = intakeStep === item.step;
          const done = intakeStep > item.step;
          return (
            <button
              key={item.step}
              type="button"
              onClick={() => {
                if (item.step <= intakeStep || (item.step <= 5 && totalGarments > 0 && nameInput.trim())) {
                  if (item.step >= 3 && order.garmentSpecs.length === 0) {
                    syncGarmentSpecsFromQuantities();
                  }
                  setIntakeStep(item.step);
                }
              }}
              className={`px-3 py-2.5 rounded-[8px] border text-xs font-bold text-center transition-colors cursor-pointer ${
                active
                  ? 'bg-[#080808] text-[#D6B66B] border-[#080808]'
                  : done
                    ? 'bg-[#F5EBD0] text-[#080808] border-[#D6B66B]'
                    : 'bg-white text-[#4A3E2D] border-[#EFE8D8]'
              }`}
            >
              <span className="hidden sm:inline">{item.label}</span>
              <span className="sm:hidden">{item.step}. {item.short}</span>
            </button>
          );
        })}
      </div>

      {stepError && (
        <div className="p-3.5 rounded-[10px] border border-[#B42335] bg-[#FFFDF7] text-[#B42335] text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{stepError}</span>
        </div>
      )}

      {/* ══ STEP 1: CUSTOMER DETAILS ══ */}
      {intakeStep === 1 && (
        <div className="bg-white border border-[#EFE8D8] rounded-[12px] p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-luxury-serif text-xl font-bold text-[#080808] flex items-center gap-2">
                <User className="w-5 h-5 text-[#8F702E]" />
                <span>Customer Details</span>
              </h2>
              <p className="text-xs text-[#4A3E2D] mt-0.5">
                Enter your mobile number to check for an existing GCG profile or create a new customer profile.
              </p>
            </div>

            <div className="inline-flex rounded-[8px] border border-[#D6B66B] bg-[#FFFDF7] p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setCustomerTypeMode('NEW');
                  setSelectedExistingId('');
                }}
                className={`px-3.5 py-1.5 rounded-[6px] cursor-pointer transition-colors ${
                  customerTypeMode === 'NEW'
                    ? 'bg-[#080808] text-[#D6B66B]'
                    : 'text-[#4A3E2D] hover:text-[#080808]'
                }`}
              >
                New Customer
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomerTypeMode('EXISTING');
                  onOpenSearch();
                }}
                className={`px-3.5 py-1.5 rounded-[6px] cursor-pointer transition-colors flex items-center gap-1.5 ${
                  customerTypeMode === 'EXISTING'
                    ? 'bg-[#080808] text-[#D6B66B]'
                    : 'text-[#4A3E2D] hover:text-[#080808]'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Existing Customer</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
                Mobile Number *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#8F702E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phoneInput}
                  onChange={(e) => {
                    setPhoneInput(e.target.value);
                    setSelectedExistingId('');
                  }}
                  placeholder="10-digit mobile number"
                  className="w-full h-11 !pl-10 pr-4 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
                Customer Name *
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Full name"
                className="w-full h-11 px-4 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
              />
            </div>

            {/* Existing Customer Detection Banner */}
            {lookupMatches.length > 0 && (
              <div className="sm:col-span-2 p-3.5 rounded-[10px] bg-[#FFFDF7] border border-[#D6B66B] space-y-2">
                <p className="text-xs font-bold text-[#8F702E]">
                  Existing Customer Profile(s) Found for This Number — Select to Reuse Measurements:
                </p>
                <div className="flex flex-wrap gap-2">
                  {lookupMatches.map((m) => (
                    <button
                      key={m.customerId}
                      type="button"
                      onClick={() => handleSelectExistingCustomer(m)}
                      className={`px-3.5 py-2 rounded-[8px] border text-xs font-semibold cursor-pointer flex items-center gap-2 ${
                        selectedExistingId === m.customerId
                          ? 'bg-[#080808] text-[#D6B66B] border-[#080808]'
                          : 'bg-white text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {m.customerName} · {m.primaryPhone}
                        {m.city ? ` (${m.city})` : ''}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
                Alternate Contact (Optional)
              </label>
              <input
                type="tel"
                inputMode="numeric"
                value={altPhoneInput}
                onChange={(e) => setAltPhoneInput(e.target.value)}
                placeholder="Alternate mobile number"
                className="w-full h-10 px-4 rounded-[8px] border border-[#EFE8D8] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
                Email (Optional)
              </label>
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 px-4 rounded-[8px] border border-[#EFE8D8] text-sm"
              />
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {/* Left Column: Address Details in single vertical column */}
              <div className="space-y-3 p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#8F702E]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Address Details (Optional)</span>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Door No</label>
                  <input
                    type="text"
                    value={doorNoInput}
                    onChange={(e) => setDoorNoInput(e.target.value)}
                    placeholder="e.g. 12/4A"
                    className="w-full h-9 px-3.5 rounded-[8px] border border-[#EFE8D8] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Street</label>
                  <input
                    type="text"
                    value={streetInput}
                    onChange={(e) => setStreetInput(e.target.value)}
                    placeholder="Street / Road name"
                    className="w-full h-9 px-3.5 rounded-[8px] border border-[#EFE8D8] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Area</label>
                  <input
                    type="text"
                    value={areaInput}
                    onChange={(e) => setAreaInput(e.target.value)}
                    placeholder="Area / Colony"
                    className="w-full h-9 px-3.5 rounded-[8px] border border-[#EFE8D8] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Locality / City</label>
                  <input
                    type="text"
                    value={localityInput}
                    onChange={(e) => setLocalityInput(e.target.value)}
                    placeholder="Locality / Town / City"
                    className="w-full h-9 px-3.5 rounded-[8px] border border-[#EFE8D8] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">District</label>
                  <input
                    type="text"
                    value={districtInput}
                    onChange={(e) => setDistrictInput(e.target.value)}
                    placeholder="District"
                    className="w-full h-9 px-3.5 rounded-[8px] border border-[#EFE8D8] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Pincode</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinCodeInput}
                    onChange={(e) => setPinCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit Pincode"
                    className="w-full h-9 px-3.5 rounded-[8px] border border-[#EFE8D8] bg-white text-sm"
                  />
                </div>
              </div>

              {/* Right Column: Expected Delivery Date + Special Instructions */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#8F702E]" />
                    <span>Expected Delivery Date</span>
                  </label>
                  <CustomDueDateCalendar
                    value={order.billing?.dueDate || ''}
                    onChange={(val) => updateBillingMeta({ dueDate: val })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
                    Special Instructions (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    placeholder="Occasion date, comfort preferences, or general notes..."
                    className="w-full px-4 py-2 rounded-[8px] border border-[#EFE8D8] text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={savingDraft}
              onClick={() => void handleSaveDraftClick()}
              className="px-4 py-2 rounded-[8px] border border-[#EFE8D8] text-xs font-semibold text-[#080808] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-[#8F702E]" />
              <span>{savingDraft ? 'Saving...' : 'Save Draft'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleStep1Continue()}
              className="px-6 py-2.5 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Continue to Garments</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ══ STEP 2: GARMENT SELECTION & QUANTITY ══ */}
      {intakeStep === 2 && (
        <div className="bg-white border border-[#EFE8D8] rounded-[12px] p-5 sm:p-6 space-y-5 shadow-xs">
          <div>
            <h2 className="font-luxury-serif text-xl font-bold text-[#080808] flex items-center gap-2">
              <Scissors className="w-5 h-5 text-[#8F702E]" />
              <span>Garment Selection &amp; Quantity</span>
            </h2>
            <p className="text-xs text-[#4A3E2D] mt-0.5">
              First select your garment category below to view the dress types and enter quantities.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => {
                updateCuttingOrderType('BLOUSE');
                setHasChosenGarmentGroup(true);
              }}
              className={`p-5 rounded-[12px] border-2 text-left cursor-pointer transition-all flex items-center justify-between gap-3 ${
                hasChosenGarmentGroup && order.cuttingOrderType === 'BLOUSE'
                  ? 'bg-[#080808] text-white border-[#D6B66B] shadow-md'
                  : 'bg-[#FFFDF7] text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B]'
              }`}
            >
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#D6B66B]">
                  Category 01
                </span>
                <p className="font-luxury-serif text-2xl font-bold mt-0.5">Blouse &amp; Saree</p>
                <p
                  className={`text-xs mt-1 ${
                    hasChosenGarmentGroup && order.cuttingOrderType === 'BLOUSE'
                      ? 'text-white/80'
                      : 'text-[#4A3E2D]'
                  }`}
                >
                  Saree, Blouse &amp; Half Saree
                </p>
              </div>
              <Scissors className="w-6 h-6 text-[#D6B66B] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                updateCuttingOrderType('KURTHI');
                setHasChosenGarmentGroup(true);
              }}
              className={`p-5 rounded-[12px] border-2 text-left cursor-pointer transition-all flex items-center justify-between gap-3 ${
                hasChosenGarmentGroup && order.cuttingOrderType === 'KURTHI'
                  ? 'bg-[#080808] text-white border-[#D6B66B] shadow-md'
                  : 'bg-[#FFFDF7] text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B]'
              }`}
            >
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#D6B66B]">
                  Category 02
                </span>
                <p className="font-luxury-serif text-2xl font-bold mt-0.5">Kurti &amp; Others</p>
                <p
                  className={`text-xs mt-1 ${
                    hasChosenGarmentGroup && order.cuttingOrderType === 'KURTHI'
                      ? 'text-white/80'
                      : 'text-[#4A3E2D]'
                  }`}
                >
                  Tops, Bottoms &amp; Others
                </p>
              </div>
              <Layers className="w-6 h-6 text-[#D6B66B] shrink-0" />
            </button>
          </div>

          {hasChosenGarmentGroup ? (
            <OrderIntakeGarmentSelector
              cuttingOrderType={order.cuttingOrderType}
              garmentQuantities={order.garmentQuantities}
              onUpdateQuantity={updateGarmentQuantity}
              onAddOrActivateGarment={(label, meta) => addCustomGarmentCategory(label, meta)}
            />
          ) : (
            <div className="p-6 rounded-[10px] border border-dashed border-[#D6B66B] bg-[#FFFDF7] text-center text-xs font-semibold text-[#4A3E2D]">
              Select <strong>Blouse &amp; Saree</strong> or <strong>Kurti &amp; Others</strong> above to choose dress types and quantities.
            </div>
          )}

          <div className="pt-4 border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIntakeStep(1)}
              className="px-5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={handleStep2Continue}
              className="px-6 py-2.5 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Continue to Garment Photos</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ══ STEP 3: INDIVIDUAL GARMENT PHOTOGRAPHY ══ */}
      {intakeStep === 3 && (
        <div className="bg-white border border-[#EFE8D8] rounded-[12px] p-5 sm:p-6 space-y-5 shadow-xs">
          <div>
            <h2 className="font-luxury-serif text-xl font-bold text-[#080808] flex items-center gap-2">
              <Camera className="w-5 h-5 text-[#8F702E]" />
              <span>Individual Garment Photography</span>
            </h2>
            <p className="text-xs text-[#4A3E2D] mt-0.5">
              Capture photographs directly using your camera for each garment piece. Photos are stored securely in private GCG storage and linked strictly to that garment piece.
            </p>
          </div>

          {photoError && (
            <div className="p-3 rounded-[8px] border border-[#B42335] bg-[#FFFDF7] text-xs font-semibold text-[#B42335]">
              {photoError}
            </div>
          )}

          {groupedSpecs.map(([categoryName, pieces]) => (
            <div key={categoryName} className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8F702E] border-b border-[#EFE8D8] pb-1.5">
                {categoryName} ({pieces.length} {pieces.length === 1 ? 'Piece' : 'Pieces'})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pieces.map(({ spec, idx }) => {
                  const imgs = Array.isArray(spec.referenceImages) ? spec.referenceImages : [];
                  const isUploadingThis = uploadingPieceIdx === idx;
                  return (
                    <div
                      key={spec.id || idx}
                      className="p-4 rounded-[10px] border border-[#EFE8D8] bg-[#FFFDF7] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-sm text-[#080808]">{spec.title}</p>
                          <p className="text-[11px] text-[#4A3E2D]">
                            {imgs.length} {imgs.length === 1 ? 'photograph' : 'photographs'} captured
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isUploadingThis}
                          onClick={() => openLiveCamera(idx)}
                          className="h-8 px-3.5 rounded-[6px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {isUploadingThis ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                          <span>Open Camera</span>
                        </button>
                      </div>

                      {imgs.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2">
                          {imgs.map((im) => {
                            const key = im.id || im.mediaId || im.url;
                            return (
                              <div key={key} className="relative group rounded-[6px] overflow-hidden border border-[#EFE8D8] bg-white aspect-square">
                                <img src={im.url} alt={im.title || spec.title} className="w-full h-full object-cover" />
                                <button
                                  type="button"
                                  title="Remove photo"
                                  onClick={() => handleRemovePiecePhoto(idx, key)}
                                  className="absolute top-1 right-1 p-1 rounded bg-[#080808]/80 text-white hover:bg-[#B42335] cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-3 rounded-[6px] border border-dashed border-[#D6B66B]/60 bg-white text-center text-[11px] text-[#4A3E2D]">
                          No photos added for {spec.title} yet.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="pt-4 border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIntakeStep(2)}
              className="px-5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIntakeStep(4);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-6 py-2.5 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Continue to Design Assignment</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ══ STEP 4: DESIGN-FIRST MULTI-GARMENT ASSIGNMENT ══ */}
      {intakeStep === 4 && (
        <div className="bg-white border border-[#EFE8D8] rounded-[12px] p-5 sm:p-6 space-y-5 shadow-xs">
          <div>
            <h2 className="font-luxury-serif text-xl font-bold text-[#080808] flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#8F702E]" />
              <span>Design &amp; Requirement Assignment</span>
            </h2>
            <p className="text-xs text-[#4A3E2D] mt-0.5">
              Select a design option first, then select all garment pieces that should receive that design and click Apply.
            </p>
          </div>

          <DesignFirstAssignmentPanel
            garmentSpecs={order.garmentSpecs}
            adminDesigns={adminDesigns}
            onApplyBatchUpdate={handleBatchApplyDesigns}
          />

          <div className="pt-4 border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIntakeStep(3)}
              className="px-5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIntakeStep(5);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-6 py-2.5 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Review Complete Intake</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ══ STEP 5: REVIEW & CONFIRMATION ══ */}
      {intakeStep === 5 && (
        <div className="bg-white border border-[#EFE8D8] rounded-[12px] p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE8D8] pb-3">
            <div>
              <h2 className="font-luxury-serif text-xl font-bold text-[#080808] flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#8F702E]" />
                <span>Review &amp; Confirmation</span>
              </h2>
              <p className="text-xs text-[#4A3E2D] mt-0.5">
                Verify customer details, individual garment photos, and all assigned designs before continuing to Measurements &amp; Billing.
              </p>
            </div>
          </div>

          {/* Customer Summary */}
          <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] flex flex-wrap items-start justify-between gap-3 text-xs">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F702E]">Customer Summary</span>
              <p className="text-sm font-bold text-[#080808]">
                {order.customer.customerName || nameInput} · {order.customer.primaryPhone || phoneInput}
              </p>
              {order.customer.customerId && (
                <p className="text-[#4A3E2D]">Customer ID: <strong>{order.customer.customerId}</strong></p>
              )}
              {(order.customer.fullAddress || doorNoInput || streetInput || areaInput || localityInput || districtInput || pinCodeInput) && (
                <p className="text-[#4A3E2D]">
                  {order.customer.fullAddress ||
                    [doorNoInput ? `No. ${doorNoInput}` : '', streetInput, areaInput, localityInput, districtInput, pinCodeInput ? `PIN: ${pinCodeInput}` : '']
                      .filter(Boolean)
                      .join(', ')}
                </p>
              )}
              {order.billing?.dueDate && (
                <p className="text-[#4A3E2D]">Due Date: <strong>{order.billing.dueDate}</strong></p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIntakeStep(1)}
              className="px-3 py-1 rounded-[6px] border border-[#EFE8D8] bg-white font-semibold cursor-pointer"
            >
              Edit Customer
            </button>
          </div>

          {/* Garment Pieces + Photos + Specifications */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#080808]">
                Individual Garment Pieces ({totalGarments})
              </h3>
              <div className="flex gap-2 text-xs">
                <button type="button" onClick={() => setIntakeStep(2)} className="underline font-semibold cursor-pointer">
                  Edit Quantities
                </button>
                <button type="button" onClick={() => setIntakeStep(4)} className="underline font-semibold text-[#8F702E] cursor-pointer">
                  Edit Designs
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {order.garmentSpecs.map((spec, idx) => {
                const imgs = Array.isArray(spec.referenceImages) ? spec.referenceImages : [];
                const badges = getGarmentSpecBadges(spec);
                return (
                  <div key={spec.id || idx} className="p-4 rounded-[10px] border border-[#EFE8D8] bg-[#FFFDF7] space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#080808]">{spec.title}</span>
                      <span className="text-[11px] font-semibold text-[#8F702E]">
                        {imgs.length} photo(s)
                      </span>
                    </div>
                    {imgs.length > 0 && (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {imgs.map((im) => (
                          <img
                            key={im.id || im.mediaId || im.url}
                            src={im.url}
                            alt={spec.title}
                            className="w-14 h-14 rounded object-cover border border-[#EFE8D8] shrink-0"
                          />
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {badges.length > 0 ? (
                        badges.map((b, bIdx) => (
                          <span key={`${b.label}-${bIdx}`} className="px-2 py-0.5 rounded bg-white border border-[#EFE8D8] text-[11px] font-medium text-[#080808]">
                            {b.value ? `${b.label}: ${b.value}` : b.label}
                          </span>
                        ))
                      ) : (
                        <span className="text-[#4A3E2D]">Standard tailoring specifications</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIntakeStep(4)}
                className="px-4 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => void handleSaveDraftClick()}
                className="px-4 py-2.5 rounded-[8px] border border-[#D6B66B] bg-[#FFFDF7] text-xs font-bold text-[#080808] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#8F702E]" />
                <span>{savingDraft ? 'Saving...' : 'Save Draft'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleStaffConfirmAndProceed()}
              className="px-6 py-2.5 rounded-[8px] bg-[#168451] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Staff Confirm &amp; Continue to Measurements</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Live Camera Capture Modal */}
      {cameraPieceIdx !== null && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#080808] border border-[#D6B66B] rounded-[14px] max-w-lg w-full p-4 sm:p-5 space-y-4 text-white shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#D6B66B]">Live Camera Capture</span>
                <h3 className="font-luxury-serif text-lg font-bold">
                  {order.garmentSpecs[cameraPieceIdx]?.title || 'Garment Photo'}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeLiveCamera}
                className="p-1.5 rounded-[6px] border border-[#D6B66B]/40 text-white hover:bg-[#1A160B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {cameraError ? (
              <div className="p-4 rounded-[8px] border border-[#B42335] bg-[#1A0D10] text-xs text-red-200">
                {cameraError}
              </div>
            ) : (
              <div className="relative rounded-[10px] overflow-hidden bg-black border border-[#D6B66B]/30 aspect-video flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  const next = cameraFacing === 'environment' ? 'user' : 'environment';
                  setCameraFacing(next);
                  void startCameraStream(next);
                }}
                className="px-3.5 py-2 rounded-[8px] border border-[#D6B66B]/40 text-xs font-semibold text-[#D6B66B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Switch Camera</span>
              </button>
              <button
                type="button"
                disabled={Boolean(cameraError)}
                onClick={() => void captureFromLiveCamera()}
                className="px-5 py-2.5 rounded-[8px] bg-[#D6B66B] text-[#080808] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Camera className="w-4 h-4" />
                <span>Capture Photo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
