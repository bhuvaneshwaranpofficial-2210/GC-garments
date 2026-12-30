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
  ChevronDown,
  ChevronUp,
  Sparkles,
  Lock,
  Mail,
  BookOpen,
} from 'lucide-react';
import {
  OnlineTailoringHeroGuide,
  StepCoachBanner,
  InlinePhotoReferenceGuide,
  TailoringHelpGuideModal,
  type GuideTab,
} from '../public-site/OnlineTailoringGuide';
import { BrandLogo } from '../components/BrandLogo';
import { api, getAuthHeaders } from '../services/api';
import { CustomerRecord, GarmentSpecification, OrderReferenceImage, RelationshipType } from '../types/order';
import { OrderIntakeGarmentSelector } from '../components/OrderIntakeGarmentSelector';
import {
  DesignFirstAssignmentPanel,
  type CatalogueAdminDesignItem,
} from '../components/DesignFirstAssignmentPanel';
import { getGarmentSpecBadges } from '../data/garmentSpecifications';
import { CustomDueDateCalendar } from '../components/CustomDueDateCalendar';

interface Page1CustomerProps {
  onOpenSearch?: () => void;
  isKioskLocked?: boolean;
  publicOnlineMode?: boolean;
  loggedInCustomer?: CustomerRecord | null;
  initialStudioDesign?: any;
  initialFabricName?: string;
  onTrackOrder?: (orderId: string) => void;
  onOpenMyTailoring?: (requestId?: string) => void;
  onBookAppointment?: () => void;
}

type IntakeStep = 1 | 2 | 3 | 4 | 5;

const STEP_ITEMS: { step: IntakeStep; code: string; label: string; title: string }[] = [
  { step: 1, code: '01', label: 'CUSTOMER', title: 'CUSTOMER DETAILS' },
  { step: 2, code: '02', label: 'GARMENTS', title: 'SELECT GARMENTS' },
  { step: 3, code: '03', label: 'PHOTOS', title: 'GARMENT PHOTOS' },
  { step: 4, code: '04', label: 'CUSTOMIZATION', title: 'CUSTOMIZATION STUDIO' },
  { step: 5, code: '05', label: 'REVIEW', title: 'FINAL REVIEW' },
];

const INTAKE_STEP_STORAGE_KEY = 'gcg_walkin_intake_step_v1';

export const Page1Customer: React.FC<Page1CustomerProps> = ({
  onOpenSearch = () => {},
  isKioskLocked = false,
  publicOnlineMode = false,
  loggedInCustomer = null,
  initialStudioDesign = null,
  initialFabricName = '',
  onTrackOrder,
  onOpenMyTailoring,
  onBookAppointment,
}) => {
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
    updateCustomerRecord,
    saveDraft,
    submitOrder,
    createNewOrder,
    nextStep,
    clearOrder,
    showToast,
  } = useOrder();

  const stepStorageKey = publicOnlineMode ? 'gcg_online_tailoring_step_v1' : INTAKE_STEP_STORAGE_KEY;
  const [intakeStep, setIntakeStep] = useState<IntakeStep>(() => {
    try {
      const saved = Number(sessionStorage.getItem(stepStorageKey));
      if (saved >= 1 && saved <= 5) return saved as IntakeStep;
    } catch {}
    return 1;
  });
  const [progressSavedAt, setProgressSavedAt] = useState<string>('Progress saved');

  useEffect(() => {
    try {
      sessionStorage.setItem(stepStorageKey, String(intakeStep));
      setProgressSavedAt('Progress saved');
      if (!publicOnlineMode) {
        window.dispatchEvent(new CustomEvent('gcg:walkin-intake-step', { detail: intakeStep }));
      }
    } catch {}
  }, [intakeStep, publicOnlineMode, stepStorageKey]);
  const [customerMode, setCustomerMode] = useState<boolean>(isKioskLocked);

  // Sync Kiosk Lock from App Header: enforce customer-only isolation & auto-reset on 3-minute inactivity
  useEffect(() => {
    if (isKioskLocked && !publicOnlineMode) {
      setCustomerMode(true);
    }
  }, [isKioskLocked, publicOnlineMode]);

  useEffect(() => {
    if (publicOnlineMode || (!isKioskLocked && !customerMode)) return;
    let idleTimer: number | null = null;
    const resetIdleTimer = () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        clearOrder();
        setIntakeStep(1);
        try {
          sessionStorage.removeItem(stepStorageKey);
        } catch {}
        window.dispatchEvent(new CustomEvent('gcg:kiosk-idle-reset'));
      }, 3 * 60 * 1000);
    };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetIdleTimer, { passive: true }));
    resetIdleTimer();
    return () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetIdleTimer));
    };
  }, [isKioskLocked, customerMode, publicOnlineMode, clearOrder, stepStorageKey]);
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    if (publicOnlineMode) return false;
    try {
      return sessionStorage.getItem('gcg_walkin_show_welcome_v1') === '1';
    } catch {
      return false;
    }
  });
  const [summaryExpanded, setSummaryExpanded] = useState<boolean>(false);
  const [guideModalOpen, setGuideModalOpen] = useState<boolean>(false);
  const [guideModalTab, setGuideModalTab] = useState<GuideTab>('HOW_TO_ORDER');
  const openGuideModal = (tab: GuideTab = 'HOW_TO_ORDER') => {
    setGuideModalTab(tab);
    setGuideModalOpen(true);
  };
  const [walkinSessionId, setWalkinSessionId] = useState<string | null>(null);
  const [walkinSessionToken, setWalkinSessionToken] = useState<string | null>(null);

  // Step 1 Customer Form State
  const [phoneInput, setPhoneInput] = useState<string>(order.customer.primaryPhone || '');
  const [nameInput, setNameInput] = useState<string>(order.customer.customerName || '');
  const [nicknameInput, setNicknameInput] = useState<string>(order.customer.nickname || '');
  const [relationshipTypeInput, setRelationshipTypeInput] = useState<RelationshipType>(
    order.customer.relationshipType || 'D/O'
  );
  const [fatherNameInput, setFatherNameInput] = useState<string>(order.customer.fatherName || '');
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
  const [customerTypeMode, setCustomerTypeMode] = useState<'NEW' | 'EXISTING'>('NEW');
  const [stepError, setStepError] = useState<string | null>(null);
  const [hasChosenGarmentGroup, setHasChosenGarmentGroup] = useState<boolean>(() =>
    order.garmentQuantities.some((g) => Math.floor(Number(g.quantity) || 0) > 0)
  );
  const [savingDraft, setSavingDraft] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    orderId: string;
    customerName: string;
    submittedAt: string;
    totalGarments: number;
    items: { label: string; quantity: number }[];
  } | null>(null);
  const [autoResetSeconds, setAutoResetSeconds] = useState<number>(30);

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
  const galleryInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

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

  // Reset walk-in intake to Step 1 + Welcome Screen when New Order or Confirm Order is triggered
  useEffect(() => {
    const onResetKiosk = () => {
      setIntakeStep(1);
      setShowWelcome(true);
      setNameInput('');
      setPhoneInput('');
      setRelationshipTypeInput('D/O');
      setFatherNameInput('');
      setAltPhoneInput('');
      setEmailInput('');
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
      setStepError(null);
    };
    window.addEventListener('gcg:walkin-reset-kiosk', onResetKiosk);
    return () => window.removeEventListener('gcg:walkin-reset-kiosk', onResetKiosk);
  }, []);

  // Sync local Step 1 fields when an existing customer is loaded into context (Walk-in ERP only)
  useEffect(() => {
    if (publicOnlineMode) return;
    if (order.customer.customerId && order.customer.customerName && order.customer.customerId !== selectedExistingId) {
      setSelectedExistingId(order.customer.customerId);
      setCustomerTypeMode('EXISTING');
      setNameInput(order.customer.customerName || '');
      setPhoneInput(order.customer.primaryPhone || '');
      if (order.customer.relationshipType === 'D/O' || order.customer.relationshipType === 'S/O' || order.customer.relationshipType === 'W/O') {
        setRelationshipTypeInput(order.customer.relationshipType);
      }
      setFatherNameInput(order.customer.fatherName || '');
      setAltPhoneInput(order.customer.secondaryPhone || '');
      setDoorNoInput(order.customer.doorNo || '');
      setStreetInput(order.customer.street || '');
      setAreaInput(order.customer.areaLocation || '');
      setLocalityInput(order.customer.city || '');
      setDistrictInput(order.customer.state || '');
      setPinCodeInput(order.customer.pinCode || '');
      setNotesInput(order.measurements?.notes || '');
    }
  }, [order.customer.customerId, publicOnlineMode]);

  // Fetch unified shared catalogue from backend (public endpoint for online customers, ERP endpoint for walk-in kiosk)
  useEffect(() => {
    const catalogueUrl = publicOnlineMode ? '/api/public/tailoring/catalogue' : '/api/erp/walkin-intake/catalogue';
    fetch(catalogueUrl, publicOnlineMode ? undefined : { credentials: 'include', headers: getAuthHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.designs)) {
          setAdminDesigns(d.designs);
        }
      })
      .catch(() => {});
  }, [publicOnlineMode]);

  // Existing customer detection when mobile number has 10 digits (DISABLED in publicOnlineMode to protect customer PII)
  useEffect(() => {
    if (publicOnlineMode) {
      setLookupMatches([]);
      return;
    }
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
  }, [phoneInput, customers, publicOnlineMode]);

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
        setShowWelcome(true);
        setIntakeStep(1);
        showToast(`Customer self-service session started (${d.session.sessionId}).`, 'success');
      }
    } catch {
      setCustomerMode(true);
      setShowWelcome(true);
      setIntakeStep(1);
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

    if (publicOnlineMode) {
      if (emailInput.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.trim())) {
        setStepError('Please enter a valid email address or leave it blank.');
        return;
      }
      if (pinCodeInput.trim() && pinCodeInput.trim().length !== 6) {
        setStepError('Please enter a valid 6-digit PIN code or leave it blank.');
        return;
      }
      updateCustomer({
        customerName: trimmedName,
        primaryPhone: cleanPhone,
        secondaryPhone: altPhoneInput.trim(),
        customerIntakeType: 'NEW',
        ...addressFields,
      });
    } else if (!selectedExistingId) {
      const res = await registerCustomer({
        customerName: trimmedName,
        relationshipType: relationshipTypeInput,
        fatherName: fatherNameInput.trim(),
        primaryPhone: cleanPhone,
        secondaryPhone: altPhoneInput.trim(),
        ...addressFields,
      }).catch(() => ({ ok: false as const }));

      if (res && 'ok' in res && res.ok && res.customer) {
        selectRegisteredCustomerForOrder(res.customer);
        updateCustomer({ customerIntakeType: 'NEW', nickname: nicknameInput.trim() });
        setSelectedExistingId(res.customer.customerId);
      } else if (res && 'existingCustomer' in res && res.existingCustomer) {
        // Never auto-merge silently if ambiguous; link explicit match returned by backend for this phone
        const existingId = res.existingCustomer.customerId;
        selectRegisteredCustomerForOrder(res.existingCustomer);
        updateCustomer({ customerIntakeType: 'EXISTING', nickname: nicknameInput.trim() });
        setSelectedExistingId(existingId);
        // Persist any newly entered address/details to the customer record in MariaDB
        if (assembledAddress || altPhoneInput.trim() || fatherNameInput.trim()) {
          await updateCustomerRecord(existingId, {
            customerName: trimmedName || res.existingCustomer.customerName,
            relationshipType: relationshipTypeInput,
            fatherName: fatherNameInput.trim() || res.existingCustomer.fatherName,
            secondaryPhone: altPhoneInput.trim() || res.existingCustomer.secondaryPhone,
            ...(assembledAddress ? addressFields : {}),
          }).catch(() => {});
          if (assembledAddress) {
            updateCustomer(addressFields);
          }
        }
      } else {
        updateCustomer({
          customerName: trimmedName,
          nickname: nicknameInput.trim(),
          relationshipType: relationshipTypeInput,
          fatherName: fatherNameInput.trim(),
          primaryPhone: cleanPhone,
          secondaryPhone: altPhoneInput.trim(),
          customerIntakeType: 'NEW',
          ...addressFields,
        });
      }
    } else {
      // Persist updated customer details & address to MariaDB for the selected existing customer
      await updateCustomerRecord(selectedExistingId, {
        customerName: trimmedName,
        relationshipType: relationshipTypeInput,
        fatherName: fatherNameInput.trim(),
        secondaryPhone: altPhoneInput.trim(),
        ...addressFields,
      }).catch(() => {});
      updateCustomer({
        customerName: trimmedName,
        nickname: nicknameInput.trim(),
        relationshipType: relationshipTypeInput,
        fatherName: fatherNameInput.trim(),
        primaryPhone: cleanPhone,
        secondaryPhone: altPhoneInput.trim(),
        customerIntakeType: 'EXISTING',
        ...addressFields,
      });
    }

    // Always persist Step 1 Special Instructions & Email into order.measurements.notes
    const combinedIntakeNotes = [
      notesInput.trim(),
      emailInput.trim() ? `Email: ${emailInput.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
    updateMeasurementField('notes', combinedIntakeNotes);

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
      if (publicOnlineMode) {
        const tokRes = await fetch('/api/public/tailoring/upload-token', {
          method: 'POST',
          credentials: 'include',
        });
        const tokJson = await tokRes.json().catch(() => ({}));
        const uploadToken = String(tokJson?.uploadToken || '');
        const fd = new FormData();
        fd.append('image', file);
        fd.append('garmentType', pieceLabel);
        fd.append('title', `${pieceLabel} — Reference Photo`);
        const uploadRes = await fetch('/api/public/tailoring/upload-photo', {
          method: 'POST',
          credentials: 'include',
          headers: uploadToken ? { 'x-tailoring-upload-token': uploadToken } : undefined,
          body: fd,
        });
        const uploadJson = await uploadRes.json().catch(() => ({}));
        if (uploadRes.ok && uploadJson?.ok && uploadJson?.media) {
          const newImg: OrderReferenceImage = {
            id: uploadJson.media.fileId,
            mediaId: uploadJson.media.fileId,
            url: uploadJson.media.url,
            title: uploadJson.media.title || `${pieceLabel} — Photo`,
            notes: uploadJson.media.notes || '',
            garmentItemId: spec.id,
            garmentType: pieceLabel,
          };
          updateGarmentSpec(pieceIdx, { referenceImages: [...currentImgs, newImg] });
        } else {
          setPhotoError(uploadJson?.error || 'Failed to upload reference photo. Please try a JPG, PNG, or WEBP under 10 MB.');
        }
      } else {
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
      }
    } catch (err: any) {
      setPhotoError(err?.message || 'Camera photo upload failed.');
    } finally {
      setUploadingPieceIdx(null);
    }
  };

  const handleGalleryUpload = async (pieceIdx: number, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPhotoError(null);
    for (const file of Array.from(files)) {
      const mime = (file.type || '').toLowerCase();
      if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mime)) {
        setPhotoError(`"${file.name}" skipped — please choose a JPG, PNG, or WEBP image.`);
        continue;
      }
      if (file.size > 15 * 1024 * 1024) {
        setPhotoError(`"${file.name}" skipped — image must be under 15 MB.`);
        continue;
      }
      await uploadSinglePiecePhoto(pieceIdx, file);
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

  const handleFinishAndResetKiosk = () => {
    setSubmittedReceipt(null);
    setWalkinSessionId(null);
    setWalkinSessionToken(null);
    setNameInput('');
    setPhoneInput('');
    setRelationshipTypeInput('D/O');
    setFatherNameInput('');
    setAltPhoneInput('');
    setEmailInput('');
    setDoorNoInput('');
    setStreetInput('');
    setAreaInput('');
    setLocalityInput('');
    setDistrictInput('');
    setPinCodeInput('');
    setNotesInput('');
    setSelectedExistingId('');
    setLookupMatches([]);
    setCustomerTypeMode('NEW');
    setHasChosenGarmentGroup(false);
    setStepError(null);
    setIntakeStep(1);
    setShowWelcome(!publicOnlineMode);
    try {
      sessionStorage.removeItem(stepStorageKey);
      if (!publicOnlineMode) {
        sessionStorage.setItem('gcg_walkin_show_welcome_v1', '1');
      }
    } catch {}
    createNewOrder();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Pre-fill Step 1 fields from logged-in website customer in Online Public Mode
  useEffect(() => {
    if (!publicOnlineMode || !loggedInCustomer) return;
    setNameInput((prev) => prev || loggedInCustomer.customerName || '');
    setPhoneInput((prev) => prev || loggedInCustomer.primaryPhone || '');
    setAltPhoneInput((prev) => prev || loggedInCustomer.secondaryPhone || '');
    setEmailInput((prev) => prev || String((loggedInCustomer as any).email || ''));
    setDoorNoInput((prev) => prev || loggedInCustomer.doorNo || '');
    setStreetInput((prev) => prev || loggedInCustomer.street || '');
    setAreaInput((prev) => prev || loggedInCustomer.areaLocation || '');
    setLocalityInput((prev) => prev || loggedInCustomer.city || '');
    setDistrictInput((prev) => prev || loggedInCustomer.state || '');
    setPinCodeInput((prev) => prev || loggedInCustomer.pinCode || '');
  }, [publicOnlineMode, loggedInCustomer]);

  // Automatic kiosk reset after 30s on the Order Success Screen (Walk-in Kiosk only)
  useEffect(() => {
    if (!submittedReceipt || publicOnlineMode) return;
    setAutoResetSeconds(30);
    const interval = window.setInterval(() => {
      setAutoResetSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          handleFinishAndResetKiosk();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [submittedReceipt]);

  // Online tailoring fabric & optional measurement state (publicOnlineMode only)
  const [onlineFabrics, setOnlineFabrics] = useState<Array<{ id: string; name: string; color?: string; pricePerMeter?: number }>>([]);
  const [fabricMode, setFabricMode] = useState<'OWN_FABRIC' | 'GCG_FABRIC'>(() =>
    initialFabricName ? 'GCG_FABRIC' : 'OWN_FABRIC'
  );
  const [selectedGcgFabric, setSelectedGcgFabric] = useState<string>(initialFabricName || '');
  const [onlineMeasurementMethod, setOnlineMeasurementMethod] = useState<'IN_STORE' | 'SAVED_PROFILE' | 'SELF_MEASURED'>('IN_STORE');
  const [onlineMeasurements, setOnlineMeasurements] = useState<Record<string, string>>({
    chest: '',
    waist: '',
    shoulder: '',
    blouseLength: '',
    sleeveLength: '',
    topLength: '',
  });

  useEffect(() => {
    if (!publicOnlineMode) return;
    if (initialFabricName) {
      setFabricMode('GCG_FABRIC');
      setSelectedGcgFabric(initialFabricName);
    }
    fetch('/api/public/tailoring/fabrics', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = Array.isArray(d?.fabrics) ? d.fabrics : Array.isArray(d) ? d : [];
        setOnlineFabrics(list);
      })
      .catch(() => {});
  }, [publicOnlineMode, initialFabricName]);

  useEffect(() => {
    if (!publicOnlineMode || !initialStudioDesign) return;
    const summary = [
      initialStudioDesign.garmentName || initialStudioDesign.garmentCategory,
      initialStudioDesign.fabric ? `Fabric: ${initialStudioDesign.fabric}` : '',
      initialStudioDesign.neckline ? `Neckline: ${initialStudioDesign.neckline}` : '',
      initialStudioDesign.sleeve ? `Sleeve: ${initialStudioDesign.sleeve}` : '',
      initialStudioDesign.color ? `Color: ${initialStudioDesign.color}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    if (summary) {
      setNotesInput((prev) => (prev.includes(summary) ? prev : [prev, `Design Studio Selection: ${summary}`].filter(Boolean).join(' | ')));
    }
    if (initialStudioDesign.fabric && !selectedGcgFabric) {
      setSelectedGcgFabric(String(initialStudioDesign.fabric));
    }
  }, [publicOnlineMode, initialStudioDesign]);

  const handleDirectSubmitOrder = async () => {
    if (isSubmittingOrder) return;
    setStepError(null);

    const customerName = (nameInput.trim() || order.customer.customerName || '').trim();
    const cleanPhone = (phoneInput || order.customer.primaryPhone || '').replace(/\D/g, '').slice(-10);
    if (!customerName || cleanPhone.length < 10) {
      setStepError('Please enter your name and 10-digit mobile number in Step 1 before submitting.');
      return;
    }
    if (order.garmentSpecs.length === 0) {
      setStepError('Please select at least one garment in Step 2 before submitting.');
      return;
    }

    setIsSubmittingOrder(true);
    try {
      if (publicOnlineMode) {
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

        const firstSpec = order.garmentSpecs[0];
        const primaryGarmentType = firstSpec?.category || firstSpec?.title || 'Blouse';
        const activeItems = (order.garmentQuantities || [])
          .filter((g) => Math.floor(Number(g.quantity) || 0) > 0)
          .map((g) => ({ label: g.label, quantity: Math.floor(Number(g.quantity) || 0) }));

        const summaryLines = order.garmentSpecs.map((sp, i) => {
          const badges = getGarmentSpecBadges(sp);
          return `${i + 1}. ${sp.title || sp.category}${badges.length ? ` (${badges.join(', ')})` : ''}${
            sp.customerInstructions ? ` — ${sp.customerInstructions}` : ''
          }`;
        });

        const pubRes = await fetch('/api/public/tailoring/requests', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerId: loggedInCustomer?.customerId || undefined,
            customerName,
            phone: cleanPhone,
            email: emailInput.trim(),
            deliveryAddress: assembledAddress || order.customer.fullAddress || '',
            garmentType: primaryGarmentType,
            customisationMethod: 'CATALOGUE_DESIGN',
            designSelection: {
              frontNeckName: firstSpec?.frontNeckDesign || 'Standard',
              backNeckName: firstSpec?.backNeckDesign || 'Standard',
              sleeveStyle: firstSpec?.sleeveType || 'Standard',
              liningOption: firstSpec?.lining === 'No' ? 'WITHOUT_LINING' : 'WITH_LINING',
              designNotes: summaryLines.join('\n'),
              garmentSpecs: order.garmentSpecs,
              ...(initialStudioDesign ? { studioDesignConfig: initialStudioDesign } : {}),
            },
            fabricSelection: {
              mode: fabricMode,
              ...(fabricMode === 'GCG_FABRIC' ? { fabricName: selectedGcgFabric || 'GCG Store Sourced Fabric' } : {}),
              ownFabricNotes: notesInput.trim() || 'Online Kiosk Custom Tailoring Order',
            },
            measurementMethod: onlineMeasurementMethod,
            measurementUnit: 'in',
            measurementSnapshot:
              onlineMeasurementMethod === 'SELF_MEASURED'
                ? Object.fromEntries(Object.entries(onlineMeasurements).filter(([, v]) => String(v).trim() !== ''))
                : order.measurements || {},
            instructions: [
              order.billing?.dueDate ? `Preferred Due Date: ${order.billing.dueDate}` : '',
              notesInput.trim(),
              ...summaryLines,
            ]
              .filter(Boolean)
              .join(' | '),
          }),
        });
        const pubData = await pubRes.json().catch(() => ({}));
        if (!pubRes.ok || !pubData?.ok || !pubData?.request) {
          setStepError(pubData?.error || 'Unable to submit your custom tailoring order. Please try again.');
          return;
        }

        setSubmittedReceipt({
          orderId: pubData.request.requestId,
          customerName,
          submittedAt: new Date().toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
          totalGarments: order.garmentSpecs.length,
          items: activeItems,
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const persisted = await submitOrder();
      if (!persisted) {
        setStepError('Unable to save your order right now. Your details and photos are preserved — please tap Confirm & Submit Order to retry.');
        return;
      }

      if (walkinSessionId) {
        await fetch(`/api/erp/walkin-intake/sessions/${encodeURIComponent(walkinSessionId)}/confirm`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
            ...(walkinSessionToken ? { 'X-Intake-Token': walkinSessionToken } : {}),
          },
          body: JSON.stringify({ erpOrderId: persisted.id || order.id || '' }),
        }).catch(() => {});
      }

      const activeItems = (persisted.garmentQuantities || order.garmentQuantities || [])
        .filter((g) => Math.floor(Number(g.quantity) || 0) > 0)
        .map((g) => ({ label: g.label, quantity: Math.floor(Number(g.quantity) || 0) }));

      setSubmittedReceipt({
        orderId: persisted.id || persisted.customer?.billNumber || order.id,
        customerName: persisted.customer?.customerName || customerName,
        submittedAt: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        totalGarments: (persisted.garmentSpecs || order.garmentSpecs || []).length,
        items: activeItems,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setStepError('Network error while submitting. Your details and photos are safe — please tap Confirm & Submit Order to retry.');
    } finally {
      setIsSubmittingOrder(false);
    }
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
  const activeStepMeta = STEP_ITEMS.find((s) => s.step === intakeStep) || STEP_ITEMS[0];
  const garmentsWithPhotos = order.garmentSpecs.filter(
    (s) => Array.isArray(s.referenceImages) && s.referenceImages.length > 0
  ).length;
  const customizedGarments = order.garmentSpecs.filter(
    (s) => getGarmentSpecBadges(s).length > 0
  ).length;

  return (
    <div className="w-full max-w-none py-3 space-y-4">
      {submittedReceipt ? (
        <div className="min-h-[calc(100vh-150px)] rounded-[22px] border-2 border-[#D6B66B] bg-[#080808] text-white p-6 sm:p-12 flex flex-col items-center justify-center text-center shadow-2xl space-y-6">
          <div className="w-20 h-20 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-[0_0_32px_rgba(16,185,129,0.45)]">
            <CheckCircle2 className="w-12 h-12 stroke-[2.5]" />
          </div>

          <div className="space-y-2 max-w-2xl">
            <span className="inline-block px-4 py-1 rounded-full bg-[#D6B66B]/20 border border-[#D6B66B]/60 text-xs sm:text-sm font-extrabold uppercase tracking-[0.2em] text-[#D6B66B]">
              Order Confirmed &amp; Saved
            </span>
            <h1 className="font-luxury-serif text-4xl sm:text-5xl font-bold text-white">
              YOUR ORDER HAS BEEN SUBMITTED!
            </h1>
            <p className="text-lg sm:text-xl text-[#EFE8D8]">
              Thank you for choosing Giriraj City Garments, <strong>{submittedReceipt.customerName}</strong>.
            </p>
          </div>

          <div className="w-full max-w-xl rounded-[16px] bg-white/5 border-2 border-[#D6B66B]/60 p-6 space-y-4 text-left">
            <div className="grid grid-cols-2 gap-4 border-b border-white/15 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#D6B66B]">Order Number</p>
                <p className="text-2xl sm:text-3xl font-black text-white mt-0.5">{submittedReceipt.orderId}</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold uppercase tracking-wider text-[#D6B66B]">Total Garments</p>
                <p className="text-2xl sm:text-3xl font-black text-emerald-400 mt-0.5">{submittedReceipt.totalGarments}</p>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm text-[#EFE8D8]/85">
              <span>Submitted</span>
              <strong className="text-white">{submittedReceipt.submittedAt}</strong>
            </div>

            {submittedReceipt.items.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <p className="text-xs font-bold uppercase tracking-wider text-[#D6B66B]">Garment Summary</p>
                <div className="flex flex-wrap gap-2">
                  {submittedReceipt.items.map((it) => (
                    <span
                      key={it.label}
                      className="px-3 py-1 rounded-full bg-[#1A160B] border border-[#D6B66B]/40 text-sm font-bold text-white"
                    >
                      {it.quantity} × {it.label}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center gap-3 pt-2">
            {publicOnlineMode ? (
              <div className="flex flex-wrap items-center justify-center gap-3">
                {onTrackOrder && (
                  <button
                    type="button"
                    onClick={() => onTrackOrder(submittedReceipt.orderId)}
                    style={{ backgroundColor: '#D6B66B', color: '#080808' }}
                    className="h-14 px-8 rounded-[12px] border-2 border-[#FFFDF7] text-base font-black uppercase tracking-wider inline-flex items-center gap-2 shadow-xl cursor-pointer hover:brightness-105"
                  >
                    <span>Track Order</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                )}
                {onOpenMyTailoring && (
                  <button
                    type="button"
                    onClick={() => onOpenMyTailoring(submittedReceipt.orderId)}
                    className="h-14 px-7 rounded-[12px] border-2 border-[#D6B66B] bg-[#1A160B] text-[#D6B66B] text-base font-black uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer hover:bg-[#2A2414]"
                  >
                    <span>My Tailoring Requests</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleFinishAndResetKiosk();
                    setShowWelcome(false);
                  }}
                  className="h-14 px-7 rounded-[12px] border border-white/30 bg-white/10 text-white text-sm font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer hover:bg-white/20"
                >
                  <span>Start New Order</span>
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleFinishAndResetKiosk}
                  style={{ backgroundColor: '#D6B66B', color: '#080808', padding: '18px 48px' }}
                  className="min-h-[76px] rounded-[16px] border-2 border-[#FFFDF7] text-2xl font-black uppercase tracking-wider inline-flex items-center gap-3 shadow-xl cursor-pointer hover:brightness-105"
                >
                  <span>Finish &amp; Start New Order</span>
                  <ArrowRight className="w-7 h-7 stroke-[2.75]" />
                </button>
                <p className="text-xs sm:text-sm text-[#EFE8D8]/70">
                  Automatically returning to the Welcome Screen in <strong>{autoResetSeconds}s</strong> for the next customer.
                </p>
              </>
            )}
          </div>
        </div>
      ) : showWelcome ? (
        <div className="relative min-h-[calc(100vh-140px)] rounded-[22px] border-2 border-[#D6B66B] bg-[#080808] text-white overflow-hidden shadow-2xl flex flex-col justify-between">
          {/* Full-Bleed Dynamic Atelier Background (Portrait vs Landscape) */}
          <picture className="contents">
            <source
              media="(orientation: portrait)"
              srcSet="/assets/fashion/hero/kiosk-welcome-bg-portrait.jpg"
            />
            <img
              src="/assets/fashion/hero/kiosk-welcome-bg.jpg"
              alt="Giriraj City Garments Atelier"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          </picture>
          <div className="absolute inset-0 bg-gradient-to-r from-[#080808]/95 via-[#080808]/75 to-[#080808]/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/80 via-transparent to-[#080808]/40" />

          {/* Foreground Content */}
          <div className="relative z-10 flex-1 p-6 sm:p-10 lg:p-14 flex flex-col justify-between gap-8 w-full">
            <div className="flex items-center justify-between gap-4">
              <div className="inline-flex items-center px-5 py-2.5 rounded-[16px] bg-[#FFFDF7] border-2 border-[#D6B66B] shadow-md sm:scale-115 origin-left">
                <BrandLogo variant="horizontal" />
              </div>
              {customerMode && !isKioskLocked && (
                <button
                  type="button"
                  onClick={() => {
                    setShowWelcome(false);
                    setCustomerMode(false);
                  }}
                  className="min-h-[48px] px-4 py-2 rounded-[10px] bg-[#080808]/80 border border-[#D6B66B]/60 text-sm font-bold text-[#D6B66B] hover:bg-[#080808] cursor-pointer"
                >
                  Staff Mode
                </button>
              )}
            </div>

            <div className="flex-1 flex flex-col items-center justify-center text-center gap-6 max-w-4xl mx-auto py-4">
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#080808]/80 border border-[#D6B66B]/60 text-xs sm:text-sm font-extrabold uppercase tracking-[0.2em] text-[#D6B66B]">
                <Sparkles className="w-4 h-4" />
                <span>Self-Service Tailoring Kiosk</span>
              </span>
              <h1
                className="font-luxury-serif font-bold text-white drop-shadow-lg"
                style={{ fontSize: 'clamp(2.25rem, 4.5vw, 4.25rem)', lineHeight: 1.08 }}
              >
                Welcome to{' '}
                <span className="block text-[#E8CC86] mt-1">Giriraj City Garments</span>
              </h1>
              <p className="text-xl sm:text-3xl text-[#EFE8D8] font-semibold drop-shadow">
                Let&apos;s create your custom tailoring order.
              </p>

              <div className="pt-3">
                <button
                  type="button"
                  onClick={() => {
                    try { sessionStorage.removeItem('gcg_walkin_show_welcome_v1'); } catch {}
                    setShowWelcome(false);
                    setCustomerTypeMode('NEW');
                  }}
                  style={{ backgroundColor: '#D6B66B', color: '#080808', padding: '18px 48px' }}
                  className="min-h-[80px] !bg-[#D6B66B] !text-[#080808] border-2 border-[#FFFDF7] rounded-[18px] hover:brightness-105 text-2xl sm:text-3xl font-black uppercase tracking-wider inline-flex items-center justify-center gap-3.5 shadow-[0_12px_36px_rgba(214,182,107,0.55)] cursor-pointer active:scale-[0.99] transition-all"
                >
                  <span>Place Order</span>
                  <ArrowRight className="w-8 h-8 stroke-[2.75]" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-4 max-w-3xl mx-auto w-full pt-3">
                {[
                  { step: '01', title: 'Your Details', sub: 'Name & mobile' },
                  { step: '02', title: 'Garments', sub: 'Qty & photos' },
                  { step: '03', title: 'Designs', sub: 'Neck & sleeves' },
                ].map((s) => (
                  <div
                    key={s.step}
                    className="p-3.5 sm:p-4 rounded-[14px] bg-[#080808]/80 backdrop-blur-xs border border-[#D6B66B]/50 text-center"
                  >
                    <span className="block text-xs sm:text-sm font-extrabold text-[#D6B66B] tracking-wider">{s.step}</span>
                    <span className="block text-base sm:text-lg font-extrabold text-white mt-0.5">{s.title}</span>
                    <span className="block text-xs sm:text-sm text-[#EFE8D8]/85">{s.sub}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
      <>
      {/* Beginner-Friendly Online Tailoring Guide Banner (Public Online Mode Only) */}
      {publicOnlineMode && (
        <OnlineTailoringHeroGuide
          currentStep={intakeStep}
          onOpenGuideModal={openGuideModal}
          onBookAppointment={onBookAppointment}
        />
      )}

      {/* Top Kiosk / Online Studio Header */}
      <div className="bg-white border border-[#E5D7B8] rounded-[16px] p-4 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_6px_24px_rgba(18,14,8,0.05)]">
        <div className="flex items-center gap-4 min-w-0">
          {!publicOnlineMode && (
            <div className="hidden sm:block shrink-0">
              <BrandLogo variant="compact" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#8F702E]">
                STEP {intakeStep} OF 5 — {activeStepMeta.title}
              </span>
              {publicOnlineMode ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F5FBF7] border border-emerald-200 text-emerald-800">
                  <Lock className="w-3 h-3" />
                  <span>Private &amp; Encrypted</span>
                </span>
              ) : (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#FFFDF7] border border-[#EFE8D8] text-[#105C3B]">
                  ✓ {progressSavedAt}
                </span>
              )}
            </div>
            <h1 className="font-luxury-serif text-2xl sm:text-4xl font-bold text-[#080808] mt-0.5 truncate">
              {publicOnlineMode ? (
                <>
                  {intakeStep === 1 && 'Your Contact & Delivery Details'}
                  {intakeStep === 2 && 'Choose Your Custom Garments'}
                  {intakeStep === 3 && 'Upload Fabric or Design Photos'}
                  {intakeStep === 4 && 'Customize Neck, Sleeve & Fit Details'}
                  {intakeStep === 5 && 'Review & Place Custom Order'}
                </>
              ) : (
                <>
                  {intakeStep === 1 && 'Tell us about yourself'}
                  {intakeStep === 2 && 'Select the garments you brought'}
                  {intakeStep === 3 && 'Take photographs of your garments'}
                  {intakeStep === 4 && 'Tell us how you want each garment customized'}
                  {intakeStep === 5 && 'Review everything and submit'}
                </>
              )}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {publicOnlineMode ? (
            <>
              <button
                type="button"
                onClick={() => openGuideModal(intakeStep === 3 ? 'PHOTO_GUIDE' : intakeStep === 4 ? 'HOW_TO_SELECT' : 'HOW_TO_ORDER')}
                className="min-h-[44px] px-3.5 rounded-[12px] border border-[#D6B66B] bg-[#FAF4E4] hover:bg-[#080808] hover:text-[#E8CC86] text-xs font-extrabold uppercase tracking-wider text-[#080808] inline-flex items-center gap-1.5 cursor-pointer transition-all shadow-xs active:scale-[0.98]"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#8F702E]" />
                <span>Order &amp; Photo Guide</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearOrder();
                  setIntakeStep(1);
                  try { sessionStorage.removeItem(stepStorageKey); } catch {}
                  setNameInput(loggedInCustomer?.customerName || '');
                  setPhoneInput(loggedInCustomer?.primaryPhone || '');
                  setAltPhoneInput(loggedInCustomer?.secondaryPhone || '');
                  setEmailInput(String((loggedInCustomer as any)?.email || ''));
                  setDoorNoInput(loggedInCustomer?.doorNo || '');
                  setStreetInput(loggedInCustomer?.street || '');
                  setAreaInput(loggedInCustomer?.areaLocation || '');
                  setLocalityInput(loggedInCustomer?.city || '');
                  setDistrictInput(loggedInCustomer?.state || '');
                  setPinCodeInput(loggedInCustomer?.pinCode || '');
                  setNotesInput('');
                  setSelectedExistingId('');
                  setLookupMatches([]);
                  setCustomerTypeMode('NEW');
                  setHasChosenGarmentGroup(false);
                  setStepError(null);
                }}
                className="min-h-[44px] px-4 rounded-[12px] border border-[#DFC996] bg-[#FFFDF7] hover:bg-[#080808] hover:text-[#E8CC86] hover:border-[#080808] text-xs font-extrabold uppercase tracking-wider text-[#4A3E2D] inline-flex items-center gap-2 cursor-pointer transition-all shadow-xs active:scale-[0.98]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Start Over</span>
              </button>
            </>
          ) : !customerMode ? (
            <>
              <button
                type="button"
                onClick={onOpenSearch}
                className="min-h-[48px] px-4 rounded-[10px] border border-[#EFE8D8] bg-[#FFFDF7] hover:border-[#D6B66B] text-sm font-semibold text-[#080808] inline-flex items-center gap-2 cursor-pointer transition-all"
              >
                <Search className="w-4 h-4 text-[#8F702E]" />
                <span>Find Customer</span>
              </button>
              <button
                type="button"
                onClick={() => void startKioskSession()}
                className="min-h-[48px] px-4 rounded-[10px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] hover:brightness-110 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-all"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Customer Tablet Mode</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearOrder();
                  setIntakeStep(1);
                  try { sessionStorage.removeItem(stepStorageKey); } catch {}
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
                className="min-h-[48px] px-4 rounded-[10px] border border-[#EFE8D8] hover:border-[#D6B66B] text-sm font-semibold text-[#4A3E2D] inline-flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>
            </>
          ) : !isKioskLocked ? (
            <button
              type="button"
              onClick={() => {
                setShowWelcome(false);
                setCustomerMode(false);
              }}
              className="min-h-[48px] px-4 rounded-[10px] border border-[#D6B66B] bg-[#FFFDF7] text-sm font-semibold text-[#080808] cursor-pointer"
            >
              Exit Customer Tablet Mode (Staff)
            </button>
          ) : null}
        </div>
      </div>

      {/* 5-Step Progress Indicator */}
      <div className="grid grid-cols-5 gap-2 sm:gap-3">
        {STEP_ITEMS.map((item) => {
          const active = intakeStep === item.step;
          const done = intakeStep > item.step;
          const stepLabel = publicOnlineMode && item.step === 1 ? 'DETAILS' : item.label;
          const mobileShortLabel =
            item.step === 1 ? 'Info' : item.step === 2 ? 'Dress' : item.step === 3 ? 'Photos' : item.step === 4 ? 'Style' : 'Submit';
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
              className={`min-h-[60px] sm:min-h-[64px] px-2 sm:px-4 py-2.5 sm:py-3 rounded-[14px] border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-1.5 sm:gap-2 active:scale-[0.99] ${
                active
                  ? 'bg-gradient-to-b from-[#17140E] to-[#080808] text-[#E8CC86] border-[#D6B66B] shadow-[0_10px_24px_rgba(8,8,8,0.18)]'
                  : done
                    ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs hover:bg-emerald-800'
                    : 'bg-[#FFFDF7] text-[#4A3E2D] border-[#E5D7B8] hover:border-[#D6B66B] hover:bg-white'
              }`}
            >
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-[11px] font-extrabold tracking-widest opacity-80">{item.code}</span>
                <span className="sm:hidden block text-[11px] font-extrabold truncate">{mobileShortLabel}</span>
                <span className="hidden sm:block text-sm lg:text-base font-extrabold truncate">{stepLabel}</span>
              </div>
              {done && (
                <span className="w-6 h-6 rounded-full bg-white text-emerald-700 items-center justify-center shrink-0 hidden sm:flex">
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Portrait Collapsible Order Summary (<lg screens) */}
      {intakeStep !== 4 && (
        <div className="lg:hidden bg-white border border-[#D6B66B] rounded-[12px] overflow-hidden">
          <button
            type="button"
            onClick={() => setSummaryExpanded((v) => !v)}
            className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-sm font-bold uppercase tracking-wider text-[#080808]">
                Order Summary
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F5EBD0] text-xs font-extrabold text-[#8F702E]">
                {totalGarments} {totalGarments === 1 ? 'Garment' : 'Garments'}
              </span>
            </div>
            {summaryExpanded ? <ChevronUp className="w-5 h-5 text-[#8F702E]" /> : <ChevronDown className="w-5 h-5 text-[#8F702E]" />}
          </button>
          {summaryExpanded && (
            <div className="px-4 pb-4 pt-2 border-t border-[#EFE8D8] space-y-2 text-sm">
              <p className="font-bold text-[#080808]">
                {nameInput.trim() || order.customer.customerName || 'Customer not entered'}
                {(phoneInput.trim() || order.customer.primaryPhone) ? ` · ${phoneInput.trim() || order.customer.primaryPhone}` : ''}
              </p>
              <p className="text-[#4A3E2D]">
                Photos: <strong>{garmentsWithPhotos}/{totalGarments}</strong> · Customized: <strong>{customizedGarments}/{totalGarments}</strong>
              </p>
            </div>
          )}
        </div>
      )}

      {stepError && (
        <div className="p-3.5 rounded-[10px] border border-[#B42335] bg-[#FFFDF7] text-[#B42335] text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{stepError}</span>
        </div>
      )}

      {/* Tablet/Desktop 2-Column Grid for Steps 1-3 & 5 (Step 4 uses full width) */}
      <div className={intakeStep === 4 ? '' : 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'}>
        <div className={intakeStep === 4 ? '' : 'lg:col-span-9 space-y-5'}>

      {/* ══ STEP 1: CUSTOMER DETAILS ══ */}
      {intakeStep === 1 && (
        <div className="bg-white border border-[#E5D7B8] rounded-[16px] p-5 sm:p-7 space-y-5 shadow-[0_6px_24px_rgba(18,14,8,0.04)]">
          {publicOnlineMode && <StepCoachBanner step={1} onOpenGuideModal={openGuideModal} />}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-luxury-serif text-xl sm:text-2xl font-bold text-[#080808] flex items-center gap-2">
                <User className="w-5 h-5 text-[#8F702E]" />
                <span>{publicOnlineMode ? 'Contact & Delivery Information' : 'Customer Details'}</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#4A3E2D] mt-0.5">
                {publicOnlineMode
                  ? 'Enter your contact and delivery details so our master tailors can share your quotation and deliver your custom garments.'
                  : 'Enter your mobile number to check for an existing GCG profile or create a new customer profile.'}
              </p>
            </div>

            {!publicOnlineMode && (
              <div className="inline-flex rounded-[10px] border border-[#D6B66B] bg-[#FFFDF7] p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setCustomerTypeMode('NEW');
                    setSelectedExistingId('');
                  }}
                  className={`px-3.5 py-1.5 rounded-[8px] cursor-pointer transition-colors ${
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
                  className={`px-3.5 py-1.5 rounded-[8px] cursor-pointer transition-colors flex items-center gap-1.5 ${
                    customerTypeMode === 'EXISTING'
                      ? 'bg-[#080808] text-[#D6B66B]'
                      : 'text-[#4A3E2D] hover:text-[#080808]'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Existing Customer</span>
                </button>
              </div>
            )}
          </div>

          {publicOnlineMode && (
            <div className="p-3.5 sm:p-4 rounded-[12px] bg-[#F6FBF8] border border-emerald-200/90 flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="text-xs sm:text-sm text-emerald-950 leading-relaxed">
                <p className="font-extrabold text-emerald-900">Your Personal Data Is Protected</p>
                <p className="text-emerald-800/90 mt-0.5">
                  Your name, mobile number, and address are encrypted in transit and used exclusively for your custom tailoring order and delivery. Customer profiles are never publicly searchable or shared.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {publicOnlineMode ? (
              <>
                <div>
                  <label className="block text-sm font-extrabold uppercase tracking-wide text-[#080808] mb-1.5">
                    Full Name *
                  </label>
                  <div className="flex items-center h-[56px] rounded-[12px] border-2 border-[#E5D7B8] focus-within:border-[#080808] bg-[#FFFDF7] px-4 gap-3 transition-colors">
                    <User className="w-5 h-5 text-[#8F702E] shrink-0" />
                    <input
                      autoFocus
                      type="text"
                      autoComplete="name"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Enter your full name"
                      className="flex-1 min-w-0 h-full !border-0 !bg-transparent !p-0 !shadow-none focus:!outline-none text-base font-bold text-[#080808]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-extrabold uppercase tracking-wide text-[#080808] mb-1.5">
                    Mobile Number (WhatsApp) *
                  </label>
                  <div className="flex items-center h-[56px] rounded-[12px] border-2 border-[#E5D7B8] focus-within:border-[#080808] bg-[#FFFDF7] px-4 gap-3 transition-colors">
                    <Phone className="w-5 h-5 text-[#8F702E] shrink-0" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      value={phoneInput}
                      onChange={(e) => {
                        setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10));
                        setSelectedExistingId('');
                      }}
                      placeholder="10-digit mobile number"
                      className="flex-1 min-w-0 h-full !border-0 !bg-transparent !p-0 !shadow-none focus:!outline-none text-base font-bold text-[#080808]"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-base sm:text-lg font-extrabold uppercase text-[#080808] mb-1.5">
                    Mobile Number *
                  </label>
                  <div className="flex items-center h-[64px] rounded-[12px] border-2 border-[#D6B66B]/60 focus-within:border-[#080808] bg-[#FFFDF7] px-4 gap-3">
                    <Phone className="w-6 h-6 text-[#8F702E] shrink-0" />
                    <input
                      autoFocus
                      type="tel"
                      inputMode="numeric"
                      value={phoneInput}
                      onChange={(e) => {
                        setPhoneInput(e.target.value);
                        setSelectedExistingId('');
                      }}
                      placeholder="10-digit mobile number"
                      className="flex-1 min-w-0 h-full !border-0 !bg-transparent !p-0 !shadow-none focus:!outline-none text-xl font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-base sm:text-lg font-extrabold uppercase text-[#080808] mb-1.5">
                      Customer Name *
                    </label>
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Full name"
                      className="w-full h-[64px] px-4 rounded-[12px] border-2 border-[#D6B66B]/60 focus:border-[#080808] bg-[#FFFDF7] text-xl font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-base sm:text-lg font-extrabold uppercase text-[#080808] mb-1.5">
                      Identification (Optional)
                    </label>
                    <input
                      type="text"
                      value={nicknameInput}
                      onChange={(e) => setNicknameInput(e.target.value)}
                      placeholder="Optional identification"
                      className="w-full h-[64px] px-4 rounded-[12px] border-2 border-[#D6B66B]/60 focus:border-[#080808] bg-[#FFFDF7] text-xl font-bold"
                    />
                  </div>
                </div>

                {/* Surname / Relation (D/O, S/O, W/O) */}
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-base font-extrabold uppercase text-[#080808] mb-1.5">
                      Relation (Surname)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['D/O', 'S/O', 'W/O'] as RelationshipType[]).map((rel) => (
                        <button
                          key={rel}
                          type="button"
                          onClick={() => setRelationshipTypeInput(rel)}
                          className={`h-[60px] rounded-[12px] border-2 text-lg font-extrabold cursor-pointer transition-all ${
                            relationshipTypeInput === rel
                              ? 'bg-[#080808] text-[#D6B66B] border-[#D6B66B] shadow-sm'
                              : 'bg-[#FFFDF7] text-[#4A3E2D] border-[#EFE8D8] hover:border-[#D6B66B]'
                          }`}
                        >
                          {rel}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-7">
                    <label className="block text-base font-extrabold uppercase text-[#080808] mb-1.5">
                      {relationshipTypeInput === 'W/O'
                        ? 'Husband Name (Surname)'
                        : 'Father / Guardian Name (Surname)'}
                    </label>
                    <input
                      type="text"
                      value={fatherNameInput}
                      onChange={(e) => setFatherNameInput(e.target.value)}
                      placeholder={
                        relationshipTypeInput === 'W/O'
                          ? 'Husband / family name'
                          : 'Father / family name'
                      }
                      className="w-full h-[60px] px-4 rounded-[12px] border-2 border-[#D6B66B]/60 focus:border-[#080808] bg-[#FFFDF7] text-lg font-bold"
                    />
                  </div>
                </div>

                {/* Existing Customer Detection Banner (Walk-in ERP only) */}
                {lookupMatches.length > 0 && (
                  <div className="sm:col-span-2 p-3.5 rounded-[10px] bg-[#FFFDF7] border border-[#D6B66B] space-y-2">
                    <p className="text-xs font-bold text-[#8F702E]">
                      Existing customer found. Is this you? Tap to reuse your saved profile &amp; measurements:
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
              </>
            )}

            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
                {publicOnlineMode ? 'Email Address (For Quotation & Order Updates)' : 'Email (Optional)'}
              </label>
              <div className="flex items-center h-11 rounded-[10px] border border-[#E5D7B8] focus-within:border-[#080808] bg-white px-3.5 gap-2.5">
                <Mail className="w-4 h-4 text-[#8F702E] shrink-0" />
                <input
                  type="email"
                  autoComplete="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="you@example.com"
                  className="flex-1 min-w-0 h-full !border-0 !bg-transparent !p-0 !shadow-none focus:!outline-none text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
                Alternate Contact (Optional)
              </label>
              <input
                type="tel"
                inputMode="numeric"
                value={altPhoneInput}
                onChange={(e) => setAltPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="Alternate 10-digit mobile number"
                className="w-full h-11 px-4 rounded-[10px] border border-[#E5D7B8] focus:border-[#080808] bg-white text-sm"
              />
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {/* Left Column: Address Details */}
              <div className="space-y-3 p-4 rounded-[12px] bg-[#FFFDF7] border border-[#E5D7B8]">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#8F702E]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{publicOnlineMode ? 'Delivery / Pickup Address' : 'Address Details (Optional)'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">
                      {publicOnlineMode ? 'House / Flat No' : 'Door No'}
                    </label>
                    <input
                      type="text"
                      value={doorNoInput}
                      onChange={(e) => setDoorNoInput(e.target.value)}
                      placeholder="e.g. 12/4A"
                      className="w-full h-10 px-3.5 rounded-[8px] border border-[#E5D7B8] focus:border-[#080808] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Street / Road</label>
                    <input
                      type="text"
                      value={streetInput}
                      onChange={(e) => setStreetInput(e.target.value)}
                      placeholder="Street / Road name"
                      className="w-full h-10 px-3.5 rounded-[8px] border border-[#E5D7B8] focus:border-[#080808] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Area / Landmark</label>
                    <input
                      type="text"
                      value={areaInput}
                      onChange={(e) => setAreaInput(e.target.value)}
                      placeholder="Area / Colony"
                      className="w-full h-10 px-3.5 rounded-[8px] border border-[#E5D7B8] focus:border-[#080808] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">City / Town</label>
                    <input
                      type="text"
                      value={localityInput}
                      onChange={(e) => setLocalityInput(e.target.value)}
                      placeholder="City / Town"
                      className="w-full h-10 px-3.5 rounded-[8px] border border-[#E5D7B8] focus:border-[#080808] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">
                      {publicOnlineMode ? 'State / District' : 'District'}
                    </label>
                    <input
                      type="text"
                      value={districtInput}
                      onChange={(e) => setDistrictInput(e.target.value)}
                      placeholder={publicOnlineMode ? 'State / District' : 'District'}
                      className="w-full h-10 px-3.5 rounded-[8px] border border-[#E5D7B8] focus:border-[#080808] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">PIN Code</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={pinCodeInput}
                      onChange={(e) => setPinCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit PIN code"
                      className="w-full h-10 px-3.5 rounded-[8px] border border-[#E5D7B8] focus:border-[#080808] bg-white text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: Special Instructions */}
              <div className="space-y-4">
                <div className="p-4 rounded-[12px] bg-[#FFFDF7] border border-[#E5D7B8]">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#8F702E] mb-2">
                    Special Instructions &amp; Occasion Notes (Optional)
                  </label>
                  <textarea
                    rows={6}
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    placeholder={
                      publicOnlineMode
                        ? 'Share your wedding/event date, fabric pickup preference, fitting comfort notes, or any special tailoring requests...'
                        : 'Occasion date, comfort preferences, or general notes...'
                    }
                    className="w-full px-4 py-3 rounded-[10px] border border-[#E5D7B8] focus:border-[#080808] bg-white text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3">
            {!publicOnlineMode ? (
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => void handleSaveDraftClick()}
                className="min-h-[54px] px-5 py-3 rounded-[12px] border-2 border-[#E5D7B8] bg-[#FFFDF7] hover:border-[#D6B66B] hover:bg-white text-sm font-bold text-[#080808] inline-flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
              >
                <Save className="w-4 h-4 text-[#8F702E]" />
                <span>{savingDraft ? 'Saving...' : 'Save Draft'}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C4E3A]">
                <Lock className="w-3.5 h-3.5 text-emerald-700" />
                <span>No payment required — quotation shared after review</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleStep1Continue()}
              className="min-h-[58px] px-8 py-3.5 rounded-[14px] bg-gradient-to-b from-[#17140E] to-[#080808] text-[#E8CC86] border-2 border-[#D6B66B] hover:border-[#E8CC86] hover:shadow-[0_12px_30px_rgba(214,182,107,0.3)] text-sm sm:text-base font-extrabold uppercase tracking-wider inline-flex items-center gap-2.5 cursor-pointer shadow-[0_8px_22px_rgba(8,8,8,0.18)] transition-all active:scale-[0.98]"
            >
              <span>Continue to Garments</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* ══ STEP 2: GARMENT SELECTION & QUANTITY ══ */}
      {intakeStep === 2 && (
        <div className="bg-white border border-[#EFE8D8] rounded-[12px] p-5 sm:p-6 space-y-5 shadow-xs">
          {publicOnlineMode && <StepCoachBanner step={2} onOpenGuideModal={openGuideModal} />}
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
                  Blouse, Blouse &amp; Saree, Half Saree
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
              className="min-h-[56px] px-6 py-3 rounded-[12px] border-2 border-[#E5D7B8] bg-[#FFFDF7] hover:border-[#D6B66B] hover:bg-white text-sm sm:text-base font-bold text-[#080808] inline-flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
            >
              <ArrowLeft className="w-5 h-5 text-[#8F702E]" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={handleStep2Continue}
              className="min-h-[58px] px-8 py-3.5 rounded-[14px] bg-gradient-to-b from-[#17140E] to-[#080808] text-[#E8CC86] border-2 border-[#D6B66B] hover:border-[#E8CC86] hover:shadow-[0_12px_30px_rgba(214,182,107,0.3)] text-sm sm:text-base font-extrabold uppercase tracking-wider inline-flex items-center gap-2.5 cursor-pointer shadow-[0_8px_22px_rgba(8,8,8,0.18)] transition-all active:scale-[0.98]"
            >
              <span>{publicOnlineMode ? 'Continue to Reference Photos' : 'Continue to Garment Photos'}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* ══ STEP 3: INDIVIDUAL GARMENT PHOTOGRAPHY ══ */}
      {intakeStep === 3 && (
        <div className="bg-white border border-[#E5D7B8] rounded-[16px] p-5 sm:p-6 space-y-5 shadow-[0_6px_24px_rgba(18,14,8,0.04)]">
          {publicOnlineMode && <StepCoachBanner step={3} onOpenGuideModal={openGuideModal} />}
          {publicOnlineMode && <InlinePhotoReferenceGuide onOpenFullGuide={() => openGuideModal('PHOTO_GUIDE')} />}
          <div>
            <h2 className="font-luxury-serif text-xl sm:text-2xl font-bold text-[#080808] flex items-center gap-2">
              <Camera className="w-5 h-5 text-[#8F702E]" />
              <span>{publicOnlineMode ? 'Fabric & Design Reference Photos (Optional)' : 'Individual Garment Photography'}</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#4A3E2D] mt-0.5">
              {publicOnlineMode
                ? 'Upload photos of your saree, fabric, or design inspiration for each garment (optional). All photos are stored securely in private encrypted cloud storage.'
                : 'Capture photographs directly using your camera for each garment piece. Photos are stored securely in private GCG storage and linked strictly to that garment piece.'}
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
                      className={`p-5 rounded-[14px] border-2 space-y-3.5 ${
                        imgs.length > 0
                          ? 'border-emerald-500 bg-emerald-50/40'
                          : 'border-amber-400 bg-amber-50/30'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                              imgs.length > 0
                                ? 'bg-emerald-600 text-white'
                                : 'bg-amber-500 text-white'
                            }`}
                          >
                            {imgs.length > 0 ? <CheckCircle2 className="w-5 h-5 stroke-[2.5]" /> : <Camera className="w-4 h-4" />}
                          </span>
                          <div>
                            <p className="font-extrabold text-lg text-[#080808]">{spec.title}</p>
                            <p className={`text-sm font-bold ${imgs.length > 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                              {imgs.length > 0
                                ? `${imgs.length} ${imgs.length === 1 ? 'Photo added' : 'Photos added'}`
                                : 'No photo added yet'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            ref={(el) => { galleryInputRefs.current[idx] = el; }}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              void handleGalleryUpload(idx, e.target.files);
                              e.target.value = '';
                            }}
                          />
                          <button
                            type="button"
                            disabled={isUploadingThis}
                            onClick={() => galleryInputRefs.current[idx]?.click()}
                            className="min-h-[52px] px-5 rounded-[12px] bg-gradient-to-b from-[#17140E] to-[#080808] text-[#E8CC86] border-2 border-[#D6B66B] hover:border-[#E8CC86] text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all shadow-sm active:scale-[0.98]"
                          >
                            {isUploadingThis ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                            <span>{publicOnlineMode ? 'Upload Photo' : 'Gallery'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isUploadingThis}
                            onClick={() => openLiveCamera(idx)}
                            className="min-h-[52px] px-4 rounded-[12px] border-2 border-[#DFC996] bg-white hover:border-[#080808] text-[#080808] text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all active:scale-[0.98]"
                          >
                            <Camera className="w-4 h-4 text-[#8F702E]" />
                            <span>{publicOnlineMode ? 'Camera' : 'Take Photo'}</span>
                          </button>
                        </div>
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
              className="min-h-[56px] px-6 py-3 rounded-[12px] border-2 border-[#E5D7B8] bg-[#FFFDF7] hover:border-[#D6B66B] hover:bg-white text-sm sm:text-base font-bold text-[#080808] inline-flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
            >
              <ArrowLeft className="w-5 h-5 text-[#8F702E]" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIntakeStep(4);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-h-[58px] px-8 py-3.5 rounded-[14px] bg-gradient-to-b from-[#17140E] to-[#080808] text-[#E8CC86] border-2 border-[#D6B66B] hover:border-[#E8CC86] hover:shadow-[0_12px_30px_rgba(214,182,107,0.3)] text-sm sm:text-base font-extrabold uppercase tracking-wider inline-flex items-center gap-2.5 cursor-pointer shadow-[0_8px_22px_rgba(8,8,8,0.18)] transition-all active:scale-[0.98]"
            >
              <span>{publicOnlineMode ? 'Continue to Design Studio' : 'Continue to Design Assignment'}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* ══ STEP 4: DESIGN-FIRST MULTI-GARMENT ASSIGNMENT ══ */}
      {intakeStep === 4 && (
        <div className="bg-white border border-[#EFE8D8] rounded-[12px] p-5 sm:p-6 space-y-5 shadow-xs">
          {publicOnlineMode && <StepCoachBanner step={4} onOpenGuideModal={openGuideModal} />}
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
              className="min-h-[56px] px-6 py-3 rounded-[12px] border-2 border-[#E5D7B8] bg-[#FFFDF7] hover:border-[#D6B66B] hover:bg-white text-sm sm:text-base font-bold text-[#080808] inline-flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
            >
              <ArrowLeft className="w-5 h-5 text-[#8F702E]" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIntakeStep(5);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-h-[58px] px-8 py-3.5 rounded-[14px] bg-gradient-to-b from-[#17140E] to-[#080808] text-[#E8CC86] border-2 border-[#D6B66B] hover:border-[#E8CC86] hover:shadow-[0_12px_30px_rgba(214,182,107,0.3)] text-sm sm:text-base font-extrabold uppercase tracking-wider inline-flex items-center gap-2.5 cursor-pointer shadow-[0_8px_22px_rgba(8,8,8,0.18)] transition-all active:scale-[0.98]"
            >
              <span>{publicOnlineMode ? 'Review Your Order' : 'Review Complete Intake'}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* ══ STEP 5: REVIEW & CONFIRMATION ══ */}
      {intakeStep === 5 && (
        <div className="bg-white border border-[#E5D7B8] rounded-[16px] p-5 sm:p-6 space-y-5 shadow-[0_6px_24px_rgba(18,14,8,0.04)]">
          {publicOnlineMode && <StepCoachBanner step={5} onOpenGuideModal={openGuideModal} />}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE8D8] pb-3">
            <div>
              <h2 className="font-luxury-serif text-xl sm:text-2xl font-bold text-[#080808] flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#8F702E]" />
                <span>Review &amp; Confirmation</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#4A3E2D] mt-0.5">
                {publicOnlineMode
                  ? 'Review your contact details, reference photos, and custom design selections before placing your tailoring order.'
                  : 'Verify customer details, individual garment photos, and all assigned designs before continuing to Measurements & Billing.'}
              </p>
            </div>
          </div>

          {/* Customer Summary */}
          <div className="p-4 rounded-[12px] bg-[#FFFDF7] border border-[#E5D7B8] flex flex-wrap items-start justify-between gap-3 text-xs">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F702E]">
                {publicOnlineMode ? 'Contact & Delivery Summary' : 'Customer Summary'}
              </span>
              <p className="text-sm font-bold text-[#080808]">
                {order.customer.customerName || nameInput} · {order.customer.primaryPhone || phoneInput}
              </p>
              {!publicOnlineMode && order.customer.customerId && (
                <p className="text-[#4A3E2D]">Customer ID: <strong>{order.customer.customerId}</strong></p>
              )}
              {publicOnlineMode && emailInput.trim() && (
                <p className="text-[#4A3E2D]">Email: <strong>{emailInput.trim()}</strong></p>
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
                <p className="text-[#4A3E2D]">Preferred Delivery Date: <strong>{order.billing.dueDate}</strong></p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIntakeStep(1)}
              className="px-4 py-2 rounded-[10px] border border-[#DFC996] bg-white hover:bg-[#080808] hover:text-[#E8CC86] hover:border-[#080808] text-xs font-extrabold uppercase tracking-wider text-[#080808] cursor-pointer transition-all"
            >
              {publicOnlineMode ? 'Edit Details' : 'Edit Customer'}
            </button>
          </div>

          {/* Expected Delivery Date Calendar (Step 5) */}
          <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-2">
            <label className="block text-xs font-bold uppercase text-[#4A3E2D] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#8F702E]" />
              <span>Expected Delivery Date</span>
            </label>
            <CustomDueDateCalendar
              value={order.billing?.dueDate || ''}
              onChange={(val) => updateBillingMeta({ dueDate: val })}
            />
          </div>

          {publicOnlineMode && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Public GCG Fabric Source Selector */}
              <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#080808]">
                  Fabric Selection
                </p>
                <div className="flex gap-2">
                  {(['OWN_FABRIC', 'GCG_FABRIC'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFabricMode(m)}
                      className={`flex-1 py-2 px-3 rounded-[8px] text-xs font-bold cursor-pointer border ${
                        fabricMode === m
                          ? 'bg-[#080808] text-[#E8CC86] border-[#080808]'
                          : 'bg-white text-[#4A3E2D] border-[#EFE8D8]'
                      }`}
                    >
                      {m === 'OWN_FABRIC' ? 'My Own Fabric' : 'GCG Fabric Catalogue'}
                    </button>
                  ))}
                </div>
                {fabricMode === 'GCG_FABRIC' && (
                  <div className="space-y-2">
                    <select
                      aria-label="Choose GCG Fabric"
                      value={selectedGcgFabric}
                      onChange={(e) => setSelectedGcgFabric(e.target.value)}
                      className="w-full px-3 py-2 rounded-[8px] border border-[#E5D4A6] bg-white text-xs text-[#080808]"
                    >
                      <option value="">Choose fabric from GCG store...</option>
                      {onlineFabrics.map((f, idx) => (
                        <option key={f.id || idx} value={f.name}>
                          {f.name}{f.color ? ` (${f.color})` : ''}{f.pricePerMeter ? ` — ₹${f.pricePerMeter}/m` : ''}
                        </option>
                      ))}
                      <option value="GCG Store Matching Silk / Lining">GCG Store Matching Silk / Lining</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Public Optional Measurements Selector */}
              <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#080808]">
                  Measurement Preference
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'IN_STORE' as const, label: 'In-Store / Sample' },
                    { id: 'SAVED_PROFILE' as const, label: 'Saved on File' },
                    { id: 'SELF_MEASURED' as const, label: 'Enter Online' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setOnlineMeasurementMethod(opt.id)}
                      className={`py-2 px-2 rounded-[8px] text-[11px] font-bold cursor-pointer border ${
                        onlineMeasurementMethod === opt.id
                          ? 'bg-[#080808] text-[#E8CC86] border-[#080808]'
                          : 'bg-white text-[#4A3E2D] border-[#EFE8D8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {onlineMeasurementMethod === 'SELF_MEASURED' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                    {[
                      { k: 'chest', label: 'Chest (in)' },
                      { k: 'waist', label: 'Waist (in)' },
                      { k: 'shoulder', label: 'Shoulder (in)' },
                      { k: 'blouseLength', label: 'Blouse Len (in)' },
                      { k: 'sleeveLength', label: 'Sleeve Len (in)' },
                      { k: 'topLength', label: 'Kurthi Len (in)' },
                    ].map((field) => (
                      <input
                        key={field.k}
                        type="text"
                        placeholder={field.label}
                        value={onlineMeasurements[field.k] || ''}
                        onChange={(e) =>
                          setOnlineMeasurements((prev) => ({ ...prev, [field.k]: e.target.value }))
                        }
                        className="px-2.5 py-1.5 rounded-[6px] border border-[#E5D4A6] bg-white text-xs text-[#080808]"
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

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

          {/* Final Customer Confirmation Banner */}
          <div className="p-4 sm:p-5 rounded-[14px] bg-[#FFFDF7] border-2 border-[#D6B66B] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-base sm:text-lg font-extrabold text-[#080808]">
                {publicOnlineMode
                  ? 'Ready to send your custom tailoring order to our atelier?'
                  : 'Please check your order details carefully before submitting.'}
              </p>
              <p className="text-xs sm:text-sm text-[#4A3E2D] mt-0.5">
                {publicOnlineMode
                  ? `No upfront payment is charged now. Our master tailors will review all ${totalGarments} garment(s), photos, and design selections and share a transparent quotation via WhatsApp or email before stitching begins.`
                  : `Your order will be sent directly to Giriraj City Garments Order Book with all ${totalGarments} garment(s), photos, and design selections.`}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isSubmittingOrder}
                onClick={() => setIntakeStep(4)}
                className="min-h-[56px] px-6 py-3 rounded-[12px] border-2 border-[#E5D7B8] bg-[#FFFDF7] hover:border-[#D6B66B] hover:bg-white text-sm sm:text-base font-bold text-[#080808] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all active:scale-[0.98]"
              >
                <ArrowLeft className="w-5 h-5 text-[#8F702E]" />
                <span>Go Back &amp; Edit</span>
              </button>
              {!publicOnlineMode && (
                <button
                  type="button"
                  disabled={savingDraft || isSubmittingOrder}
                  onClick={() => void handleSaveDraftClick()}
                  className="min-h-[56px] px-5 py-3 rounded-[12px] border-2 border-[#D6B66B] bg-[#FFFDF7] hover:bg-white text-sm font-bold text-[#080808] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all active:scale-[0.98]"
                >
                  <Save className="w-4 h-4 text-[#8F702E]" />
                  <span>{savingDraft ? 'Saving...' : 'Save Draft'}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={isSubmittingOrder}
              onClick={() => void handleDirectSubmitOrder()}
              className="min-h-[64px] px-8 sm:px-10 py-4 rounded-[14px] bg-gradient-to-b from-[#17140E] to-[#080808] text-[#E8CC86] border-2 border-[#D6B66B] hover:border-[#F2DC9B] hover:shadow-[0_14px_36px_rgba(214,182,107,0.35)] text-base sm:text-lg font-extrabold uppercase tracking-wider inline-flex items-center gap-3 cursor-pointer shadow-[0_10px_28px_rgba(8,8,8,0.22)] transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmittingOrder ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <CheckCircle2 className="w-6 h-6 stroke-[2.5] text-[#D6B66B]" />
              )}
              <span>
                {isSubmittingOrder
                  ? 'Submitting Order...'
                  : publicOnlineMode
                    ? 'Place Custom Tailoring Order'
                    : 'Confirm & Submit Order'}
              </span>
              {!isSubmittingOrder && <ArrowRight className="w-5 h-5 stroke-[2.5]" />}
            </button>
          </div>
        </div>
      )}
        </div>

        {/* Right Column: Live Order Summary (Landscape Tablet & Desktop) */}
        {intakeStep !== 4 && (
          <aside className="hidden lg:block lg:col-span-3 bg-white border-2 border-[#D6B66B] rounded-[14px] p-5 space-y-4 shadow-xs lg:sticky lg:top-4">
            <div className="border-b border-[#EFE8D8] pb-3 flex items-center justify-between">
              <span className="text-sm font-extrabold uppercase tracking-wider text-[#080808]">
                Your Order
              </span>
              <span className="px-3 py-1 rounded-full bg-[#F5EBD0] text-xs font-extrabold text-[#8F702E]">
                {totalGarments} {totalGarments === 1 ? 'Garment' : 'Garments'}
              </span>
            </div>

            <div className="space-y-3 text-sm">
              <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <p className="text-[11px] font-bold uppercase text-[#8F702E]">Customer</p>
                <p className="font-bold text-base text-[#080808] mt-0.5">
                  {nameInput.trim() || order.customer.customerName || 'Not entered yet'}
                </p>
                {(phoneInput.trim() || order.customer.primaryPhone) && (
                  <p className="text-[#4A3E2D] text-sm">{phoneInput.trim() || order.customer.primaryPhone}</p>
                )}
              </div>

              <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <p className="text-[11px] font-bold uppercase text-[#8F702E]">Selected Garments</p>
                {order.garmentQuantities.some((g) => Number(g.quantity || 0) > 0) ? (
                  <ul className="mt-1.5 space-y-1 text-[#080808]">
                    {order.garmentQuantities
                      .filter((g) => Number(g.quantity || 0) > 0)
                      .map((g) => (
                        <li key={g.id} className="flex justify-between font-semibold">
                          <span>{g.label}</span>
                          <strong className="text-[#8F702E]">× {g.quantity}</strong>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="text-[#4A3E2D] mt-0.5">No garments selected yet</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                  <p className="text-[11px] font-bold uppercase text-[#8F702E]">Photos</p>
                  <p className="font-extrabold text-base text-[#080808] mt-0.5">
                    {garmentsWithPhotos} / {totalGarments}
                  </p>
                </div>
                <div className="p-3 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8]">
                  <p className="text-[11px] font-bold uppercase text-[#8F702E]">Customized</p>
                  <p className="font-extrabold text-base text-[#080808] mt-0.5">
                    {customizedGarments} / {totalGarments}
                  </p>
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>
      </>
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

      {publicOnlineMode && (
        <TailoringHelpGuideModal
          open={guideModalOpen}
          initialTab={guideModalTab}
          onClose={() => setGuideModalOpen(false)}
        />
      )}
    </div>
  );
};
