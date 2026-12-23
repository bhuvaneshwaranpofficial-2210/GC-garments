import React, { useState, useEffect, useRef } from 'react';
import { CustomerRecord } from '../types/order';
import {
  Scissors,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Ruler,
  MapPin,
  Sparkles,
  Bookmark,
  Layers,
  Calendar,
  ShieldCheck,
  Search,
  Eye,
  X,
} from 'lucide-react';
import { LONG_DRESS_MEASUREMENTS } from './LongDressIllustration';
import {
  LongDressMeasurementSection,
  LongDressMeasurementValues,
  MeasurementUnit,
  areAllLongDressMeasurementsValid,
} from './LongDressMeasurementSection';
import {
  PublicAddressForm,
  PublicDeliveryAddress,
  createEmptyPublicAddress,
  validatePublicAddress,
  formatPublicAddressLine,
} from './PublicAddressForm';
import {
  NeckDesignCatalogueModal,
  SelectedCatalogueNeckPair,
} from '../components/NeckDesignCatalogueModal';
import {
  findNeckDesignById,
  formatCatalogueDisplayCode,
} from '../data/neckDesignCatalog';
import type { DesignStudioConfig } from './DesignStudioPage';

interface TailoringPageProps {
  initialCategory?: string;
  initialStepSlug?: string;
  initialDesignConfig?: DesignStudioConfig | null;
  loggedInCustomer: CustomerRecord | null;
  onLoginCustomer: (cust: CustomerRecord) => void;
  onTrackOrder: (orderId: string) => void;
  onStepUrlChange?: (stepSlug: string) => void;
  onOpenMyTailoring?: (requestId?: string) => void;
  onBookAppointment?: () => void;
}

const TAILORING_STEP_SLUGS = [
  'select-garment',
  'design',
  'fabric',
  'measurements',
  'review',
  'request-confirmation',
] as const;

const GARMENT_OPTIONS: { name: string; subtitle: string; defaultPrice: number; badge?: string }[] = [
  { name: 'Blouse', subtitle: 'Designer, Bridal, Princess Cut, Boat Neck & Maggam Blouses', defaultPrice: 850, badge: '168 Neck Designs' },
  { name: 'Kurthi', subtitle: 'Straight, A-Line, Slit & Festive Custom Kurthis', defaultPrice: 950 },
  { name: 'Anarkali / Frock', subtitle: 'Floor-Length Flared Anarkalis & Designer Frocks', defaultPrice: 1850, badge: '13-Pt Studio' },
  { name: 'Long Dress', subtitle: 'Bespoke Gowns & Ethnic Long Dresses', defaultPrice: 1950, badge: '13-Pt Studio' },
  { name: 'Gagra Top', subtitle: 'Festive & Bridal Lehenga / Gagra Choli Tops', defaultPrice: 1650, badge: '13-Pt Studio' },
  { name: 'Skirt Top', subtitle: 'Traditional & Contemporary Skirt-Top Ensembles', defaultPrice: 1750, badge: '13-Pt Studio' },
  { name: 'Jean Top', subtitle: 'Fusion Casual & Indo-Western Tops', defaultPrice: 750 },
  { name: 'Short Top', subtitle: 'Tailored Daily & Office Wear Short Tops', defaultPrice: 650 },
  { name: 'Long Top', subtitle: 'Flowing Everyday & Occasion Long Tops', defaultPrice: 900 },
  { name: 'Bottom / Salwar', subtitle: 'Churidar, Palazzo, Straight Pant & Patiala', defaultPrice: 550 },
  { name: 'Nighty', subtitle: 'Comfort-Fit Cotton & Designer Nighties', defaultPrice: 450 },
  { name: 'Saree Falls & Pico', subtitle: 'Precision Saree Falls, Pico & Tassel Finishing', defaultPrice: 250 },
];

const SLEEVE_OPTIONS = [
  'Sleeveless',
  'Cap Sleeve',
  'Short Sleeve (4–6")',
  'Elbow Sleeve (9–11")',
  '3/4 Sleeve (14–16")',
  'Full Sleeve',
  'Puff Sleeve',
  'Custom / As Discussed',
];

const RELEVANT_MEASUREMENTS: Record<string, string[]> = {
  Blouse: ['Full Length', 'Chest / Bust', 'Waist', 'Shoulder', 'Sleeve Length', 'Armhole', 'Front Neck Depth', 'Back Neck Depth'],
  Kurthi: ['Full Length', 'Chest / Bust', 'Waist', 'Hip', 'Shoulder', 'Sleeve Length', 'Armhole', 'Slit Length', 'Front Neck Depth', 'Back Neck Depth'],
  'Tops / Kurti': ['Full Length', 'Chest / Bust', 'Waist', 'Hip', 'Shoulder', 'Sleeve Length', 'Slit Length'],
  'Short Top': ['Full Length', 'Chest / Bust', 'Waist', 'Shoulder', 'Sleeve Length', 'Front Neck Depth', 'Back Neck Depth'],
  'Long Top': ['Full Length', 'Chest / Bust', 'Waist', 'Hip', 'Shoulder', 'Sleeve Length', 'Front Neck Depth', 'Back Neck Depth'],
  'Jean Top': ['Full Length', 'Chest / Bust', 'Waist', 'Shoulder', 'Sleeve Length', 'Front Neck Depth'],
  'Bottom / Salwar': ['Bottom Length', 'Waist', 'Hip', 'Thigh Round', 'Knee Round', 'Ankle / Bottom Round'],
  'Saree Falls & Pico': ['Saree Falls Required (Yes/No)', 'Pico Edging (Yes/No)'],
  Nighty: ['Full Length', 'Chest / Bust', 'Shoulder', 'Sleeve Length'],
};

const PUBLIC_DRAFT_KEY = 'giriraj_public_tailoring_draft_v2';

type FabricMode = 'OWN_FABRIC' | 'GCG_FABRIC' | 'ASSISTANCE';
type MeasurementMethod = 'SAVED_PROFILE' | 'NEW' | 'IN_STORE';

interface DraftState {
  step: number;
  garment: string;
  frontNeckId: string;
  backNeckId: string;
  sleeveStyle: string;
  liningOption: 'WITH_LINING' | 'WITHOUT_LINING';
  selectedWorkIds: string[];
  designNotes: string;
  fabricMode: FabricMode;
  selectedFabricId: string;
  ownFabricNotes: string;
  measurementMethod: MeasurementMethod;
  selectedProfileId: string;
  measurementUnit: MeasurementUnit;
  longDressMeasurements: LongDressMeasurementValues;
  measurements: Record<string, string>;
  saveProfileName: string;
  instructions: string;
  deliveryAddress?: PublicDeliveryAddress;
}

function readDraft(): Partial<DraftState> {
  try {
    const raw = sessionStorage.getItem(PUBLIC_DRAFT_KEY) || localStorage.getItem(PUBLIC_DRAFT_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {};
}

export const TailoringPage: React.FC<TailoringPageProps> = ({
  initialCategory,
  initialStepSlug,
  initialDesignConfig,
  loggedInCustomer,
  onLoginCustomer,
  onTrackOrder,
  onStepUrlChange,
  onOpenMyTailoring,
  onBookAppointment,
}) => {
  const savedDraft = useRef<Partial<DraftState>>(readDraft()).current;

  const [step, setStep] = useState<number>(() => {
    if (initialStepSlug) {
      const idx = TAILORING_STEP_SLUGS.indexOf(initialStepSlug as any);
      if (idx >= 0) return idx + 1;
    }
    if (savedDraft.step && savedDraft.step >= 1 && savedDraft.step <= 5) return savedDraft.step;
    return 1;
  });

  // Sync step when browser Back/Forward updates initialStepSlug
  useEffect(() => {
    if (!initialStepSlug) return;
    const idx = TAILORING_STEP_SLUGS.indexOf(initialStepSlug as any);
    if (idx >= 0 && idx + 1 !== step) {
      setStep(idx + 1);
    }
  }, [initialStepSlug]);

  const [garment, setGarment] = useState<string>(initialCategory || savedDraft.garment || 'Blouse');
  const [frontNeckId, setFrontNeckId] = useState<string>(
    initialDesignConfig?.frontNeckId || savedDraft.frontNeckId || ''
  );
  const [backNeckId, setBackNeckId] = useState<string>(
    initialDesignConfig?.backNeckId || savedDraft.backNeckId || ''
  );
  const [sleeveStyle, setSleeveStyle] = useState<string>(
    initialDesignConfig?.sleeveLength || savedDraft.sleeveStyle || 'Elbow Sleeve (9–11")'
  );
  const [liningOption, setLiningOption] = useState<'WITH_LINING' | 'WITHOUT_LINING'>(
    savedDraft.liningOption || 'WITH_LINING'
  );
  const [selectedWorkIds, setSelectedWorkIds] = useState<string[]>(
    initialDesignConfig?.workIds || savedDraft.selectedWorkIds || []
  );
  const [designNotes, setDesignNotes] = useState<string>(savedDraft.designNotes || '');
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const [catalogueTab, setCatalogueTab] = useState<'FRONT' | 'BACK'>('FRONT');

  // Fabric state
  const [fabricMode, setFabricMode] = useState<FabricMode>(
    initialDesignConfig?.customerProvidedFabric === false
      ? 'GCG_FABRIC'
      : savedDraft.fabricMode || 'GCG_FABRIC'
  );
  const [selectedFabricId, setSelectedFabricId] = useState<string>(
    initialDesignConfig?.fabricId || savedDraft.selectedFabricId || ''
  );
  const [fabricQuantity, setFabricQuantity] = useState<string>('2');
  const [ownFabricNotes, setOwnFabricNotes] = useState<string>(savedDraft.ownFabricNotes || '');
  const [fabricSearch, setFabricSearch] = useState<string>('');
  const [fabricCatFilter, setFabricCatFilter] = useState<string>('ALL');
  const [fabricColorFilter, setFabricColorFilter] = useState<string>('ALL');
  const [fabricPatternFilter, setFabricPatternFilter] = useState<string>('ALL');
  const [fabricAvailFilter, setFabricAvailFilter] = useState<'ALL' | 'AVAILABLE'>('ALL');
  const [detailFabric, setDetailFabric] = useState<any | null>(null);
  const [detailImageIdx, setDetailImageIdx] = useState<number>(0);

  // Measurement state
  const [measurementMethod, setMeasurementMethod] = useState<MeasurementMethod>(
    savedDraft.measurementMethod || 'NEW'
  );
  const [selectedProfileId, setSelectedProfileId] = useState<string>(savedDraft.selectedProfileId || '');
  const [measurementUnit, setMeasurementUnit] = useState<MeasurementUnit>(
    savedDraft.measurementUnit === 'cm' ? 'cm' : 'in'
  );
  const [longDressMeasurements, setLongDressMeasurements] = useState<LongDressMeasurementValues>(
    savedDraft.longDressMeasurements || {}
  );
  const [measurements, setMeasurements] = useState<Record<string, string>>(savedDraft.measurements || {});
  const [saveProfileName, setSaveProfileName] = useState<string>(savedDraft.saveProfileName || '');
  const [saveProfileChecked, setSaveProfileChecked] = useState<boolean>(true);
  const [instructions, setInstructions] = useState<string>(savedDraft.instructions || '');

  // Customer & Address state
  const [phoneLookup, setPhoneLookup] = useState(loggedInCustomer?.primaryPhone || '');
  const [custName, setCustName] = useState(loggedInCustomer?.customerName || '');
  const [custEmail, setCustEmail] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState<PublicDeliveryAddress>(
    () => savedDraft.deliveryAddress || createEmptyPublicAddress(loggedInCustomer)
  );

  // Remote options, saved profiles & saved designs
  const [tailoringOptions, setTailoringOptions] = useState<{
    garments: any[];
    fabrics: any[];
    designs: any[];
    works: any[];
    settings: { advancePercentage: number; deliveryCharge: number };
  }>({ garments: [], fabrics: [], designs: [], works: [], settings: { advancePercentage: 50, deliveryCharge: 0 } });
  const [savedProfiles, setSavedProfiles] = useState<any[]>([]);
  const [savedDesigns, setSavedDesigns] = useState<any[]>([]);
  const [designSaveTitle, setDesignSaveTitle] = useState('');
  const [designSaveMsg, setDesignSaveMsg] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<any | null>(null);
  const submissionKeyRef = useRef<string>('');

  useEffect(() => {
    fetch('/api/public/tailoring/options')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setTailoringOptions(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!loggedInCustomer) return;
    setPhoneLookup((prev) => prev || loggedInCustomer.primaryPhone || '');
    setCustName((prev) => prev || loggedInCustomer.customerName || '');
    setDeliveryAddress((prev) => {
      if (prev.fullName && prev.doorNo && prev.pinCode) return prev;
      return {
        ...createEmptyPublicAddress(loggedInCustomer),
        ...Object.fromEntries(Object.entries(prev).filter(([, v]) => typeof v === 'string' && v.trim() !== '')),
      };
    });

    fetch('/api/public/tailoring/measurements', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.profiles)) {
          setSavedProfiles(d.profiles);
        }
      })
      .catch(() => {});

    fetch('/api/public/tailoring/saved-designs', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.designs)) {
          setSavedDesigns(d.designs);
        }
      })
      .catch(() => {});
  }, [loggedInCustomer?.customerId]);

  useEffect(() => {
    if (initialCategory) setGarment(initialCategory);
  }, [initialCategory]);

  // Persist draft safely across refreshes
  useEffect(() => {
    if (submittedRequest) return;
    const payload: DraftState = {
      step: Math.min(step, 5),
      garment,
      frontNeckId,
      backNeckId,
      sleeveStyle,
      liningOption,
      selectedWorkIds,
      designNotes,
      fabricMode,
      selectedFabricId,
      ownFabricNotes,
      measurementMethod,
      selectedProfileId,
      measurementUnit,
      longDressMeasurements,
      measurements,
      saveProfileName,
      instructions,
      deliveryAddress,
    };
    try {
      const serialized = JSON.stringify(payload);
      sessionStorage.setItem(PUBLIC_DRAFT_KEY, serialized);
      localStorage.setItem(PUBLIC_DRAFT_KEY, serialized);
    } catch {}
  }, [
    step,
    garment,
    frontNeckId,
    backNeckId,
    sleeveStyle,
    liningOption,
    selectedWorkIds,
    designNotes,
    fabricMode,
    selectedFabricId,
    ownFabricNotes,
    measurementMethod,
    selectedProfileId,
    measurementUnit,
    longDressMeasurements,
    measurements,
    saveProfileName,
    instructions,
    deliveryAddress,
    submittedRequest,
  ]);

  const goToStep = (nextStep: number) => {
    setError(null);
    const bounded = Math.max(1, Math.min(6, nextStep));
    setStep(bounded);
    const slug = TAILORING_STEP_SLUGS[bounded - 1];
    if (onStepUrlChange && slug) onStepUrlChange(slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isLongDress = /long dress|anarkali|gagra|skirt|frock|gown/i.test(String(garment || ''));
  const fields = RELEVANT_MEASUREMENTS[garment] || ['Full Length', 'Chest / Bust', 'Waist', 'Shoulder', 'Sleeve Length'];
  const frontNeckObj = frontNeckId ? findNeckDesignById(frontNeckId) : undefined;
  const backNeckObj = backNeckId ? findNeckDesignById(backNeckId) : undefined;
  const selectedFabricObj = tailoringOptions.fabrics.find((f) => f.id === selectedFabricId);

  const handleSaveDesignConfig = async () => {
    setDesignSaveMsg(null);
    if (!loggedInCustomer) {
      setDesignSaveMsg('Sign in to your account to save design configurations permanently.');
      return;
    }
    const title = designSaveTitle.trim() || `${garment} — ${frontNeckObj?.name || 'Custom Design'}`;
    try {
      const res = await fetch('/api/public/tailoring/saved-designs', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          garmentType: garment,
          designSelection: {
            frontNeckId,
            frontNeckCode: frontNeckObj ? formatCatalogueDisplayCode(frontNeckObj) : '',
            frontNeckName: frontNeckObj?.name || '',
            backNeckId,
            backNeckCode: backNeckObj ? formatCatalogueDisplayCode(backNeckObj) : '',
            backNeckName: backNeckObj?.name || '',
            sleeveStyle,
            liningOption,
            workIds: selectedWorkIds,
          },
          fabricSelection: {
            mode: fabricMode,
            fabricId: selectedFabricId,
            fabricName: selectedFabricObj?.name || '',
            ownFabricNotes,
          },
          notes: designNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        setSavedDesigns(Array.isArray(data.designs) ? data.designs : [data.design, ...savedDesigns]);
        setDesignSaveTitle('');
        setDesignSaveMsg(`Design "${title}" saved to your account.`);
      } else {
        setDesignSaveMsg(data?.error || 'Could not save design configuration.');
      }
    } catch {
      setDesignSaveMsg('Network error while saving design.');
    }
  };

  const applySavedDesign = (d: any) => {
    if (!d) return;
    if (d.garmentType) setGarment(d.garmentType);
    const ds = d.designSelection || {};
    if (ds.frontNeckId !== undefined) setFrontNeckId(ds.frontNeckId || '');
    if (ds.backNeckId !== undefined) setBackNeckId(ds.backNeckId || '');
    if (ds.sleeveStyle) setSleeveStyle(ds.sleeveStyle);
    if (ds.liningOption) setLiningOption(ds.liningOption);
    if (Array.isArray(ds.workIds)) setSelectedWorkIds(ds.workIds);
    if (d.notes) setDesignNotes(d.notes);
    setDesignSaveMsg(`Loaded saved design "${d.title}".`);
  };

  const applySavedProfile = (prof: any) => {
    if (!prof) return;
    setSelectedProfileId(prof.profileId);
    setMeasurementMethod('SAVED_PROFILE');
    setMeasurementUnit(prof.unit === 'cm' ? 'cm' : 'in');
    if (prof.values && typeof prof.values === 'object') {
      if (isLongDress) {
        setLongDressMeasurements(prof.values as LongDressMeasurementValues);
      } else {
        const stringVals: Record<string, string> = {};
        for (const [k, v] of Object.entries(prof.values)) {
          stringVals[k] = String(v ?? '');
        }
        setMeasurements(stringVals);
      }
    }
  };

  const buildMeasurementSnapshot = (): Record<string, any> => {
    if (measurementMethod === 'IN_STORE') {
      return { mode: 'IN_STORE_APPOINTMENT', note: 'Customer opted for in-store measurement at Giriraj City Garments.' };
    }
    if (measurementMethod === 'SAVED_PROFILE') {
      const prof = savedProfiles.find((p) => p.profileId === selectedProfileId);
      if (prof) {
        return {
          profileId: prof.profileId,
          profileName: prof.profileName,
          profileVersion: prof.version || 1,
          unit: prof.unit || measurementUnit,
          values: prof.values || {},
        };
      }
    }
    if (isLongDress) {
      return { unit: measurementUnit, values: { ...longDressMeasurements } };
    }
    return { unit: measurementUnit, values: { ...measurements } };
  };

  const handleSubmitTailoringRequest = async () => {
    setError(null);
    const cleanPhone = (deliveryAddress.mobileNumber || phoneLookup || loggedInCustomer?.primaryPhone || '')
      .replace(/\D/g, '')
      .slice(-10);
    const resolvedName = (deliveryAddress.fullName || custName || loggedInCustomer?.customerName || '').trim();

    if (!resolvedName || cleanPhone.length < 10) {
      setError('Please enter your full name and a valid 10-digit mobile number.');
      return;
    }

    const addrErrors = validatePublicAddress(deliveryAddress);
    if (Object.keys(addrErrors).length > 0) {
      setError('Please complete all required delivery address fields before submitting.');
      return;
    }

    if (measurementMethod === 'NEW' && isLongDress && !areAllLongDressMeasurementsValid(longDressMeasurements)) {
      setError('All 13 Long Dress measurements are required (or switch to In-Store Measurement).');
      goToStep(4);
      return;
    }

    setSubmitting(true);
    const formattedAddress = formatPublicAddressLine(deliveryAddress);
    const snapshot = buildMeasurementSnapshot();

    // Save versioned measurement profile if requested
    if (measurementMethod === 'NEW' && saveProfileChecked && cleanPhone.length === 10) {
      const valuesToSave = isLongDress ? longDressMeasurements : measurements;
      const hasAnyValue = Object.values(valuesToSave).some((v) => String(v ?? '').trim() !== '');
      if (hasAnyValue) {
        await fetch('/api/public/tailoring/measurements', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: cleanPhone,
            garmentType: garment,
            profileName: saveProfileName.trim() || `${garment} Fit (${new Date().toLocaleDateString('en-IN')})`,
            unit: measurementUnit,
            values: valuesToSave,
          }),
        }).catch(() => {});
      }
    }

    if (!submissionKeyRef.current) {
      submissionKeyRef.current = `trq-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    try {
      const res = await fetch('/api/public/tailoring/requests', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': submissionKeyRef.current,
        },
        body: JSON.stringify({
          idempotencyKey: submissionKeyRef.current,
          customerId: loggedInCustomer?.customerId || undefined,
          customerName: resolvedName,
          phone: cleanPhone,
          email: deliveryAddress.email || custEmail || '',
          deliveryAddress: formattedAddress,
          garmentType: garment,
          customisationMethod: frontNeckId || backNeckId ? 'CATALOGUE_DESIGN' : 'CUSTOM_BESPOKE',
          designSelection: {
            frontNeckId,
            frontNeckCode: frontNeckObj ? formatCatalogueDisplayCode(frontNeckObj) : '',
            frontNeckName: frontNeckObj?.name || 'Standard',
            backNeckId,
            backNeckCode: backNeckObj ? formatCatalogueDisplayCode(backNeckObj) : '',
            backNeckName: backNeckObj?.name || 'Standard',
            sleeveStyle,
            liningOption,
            workIds: selectedWorkIds,
            designNotes,
          },
          fabricSelection: {
            mode: fabricMode,
            fabricId: fabricMode === 'GCG_FABRIC' ? selectedFabricId || undefined : undefined,
            fabricName: fabricMode === 'GCG_FABRIC' ? selectedFabricObj?.name || '' : '',
            quantity: fabricMode === 'GCG_FABRIC' && selectedFabricObj ? Number(fabricQuantity || selectedFabricObj.defaultMetres || 2) : undefined,
            pricingUnit: fabricMode === 'GCG_FABRIC' && selectedFabricObj ? selectedFabricObj.pricingUnit || 'per_metre' : undefined,
            ownFabricNotes,
          },
          measurementMethod,
          measurementUnit,
          measurementSnapshot: snapshot,
          instructions: instructions.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.request) {
        setError(data?.error || 'Could not submit tailoring request right now. Your draft has been preserved.');
        setSubmitting(false);
        return;
      }

      if (!loggedInCustomer) {
        onLoginCustomer({
          customerId: `WEB-CUST-${cleanPhone.slice(-6)}`,
          customerName: resolvedName,
          primaryPhone: cleanPhone,
          relationshipType: 'None',
          husbandName: '',
          fatherName: '',
          secondaryPhone: '',
          additionalPhones: [],
          doorNo: deliveryAddress.doorNo || '',
          street: deliveryAddress.streetArea || '',
          areaLocation: deliveryAddress.district || '',
          city: deliveryAddress.city || '',
          state: deliveryAddress.state || '',
          pinCode: deliveryAddress.pinCode || '',
          fullAddress: formattedAddress,
        });
      }

      try {
        sessionStorage.removeItem(PUBLIC_DRAFT_KEY);
        localStorage.removeItem(PUBLIC_DRAFT_KEY);
      } catch {}
      submissionKeyRef.current = '';
      setSubmittedRequest(data.request);
      setSubmitting(false);
      goToStep(6);
    } catch {
      setError('Network error while submitting your tailoring request. Your draft is safely preserved.');
      setSubmitting(false);
    }
  };

  const stepLabels = [
    { num: 1, slug: 'select-garment', label: '1. Garment' },
    { num: 2, slug: 'design', label: '2. Design Studio' },
    { num: 3, slug: 'fabric', label: '3. Fabric' },
    { num: 4, slug: 'measurements', label: '4. Measurements' },
    { num: 5, slug: 'review', label: '5. Review & Submit' },
  ];

  const addressIsValid = Object.keys(validatePublicAddress(deliveryAddress)).length === 0;

  // STEP 6 — Request Confirmation
  if (step === 6 || submittedRequest) {
    const reqId = submittedRequest?.requestId || 'TRQ-SUBMITTED';
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
        <div className="panel-luxury rounded-[14px] border border-[#D6B66B] bg-white p-8 text-center space-y-5 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-[#F5EBD0] text-[#080808] flex items-center justify-center mx-auto border border-[#D6B66B]">
            <CheckCircle2 className="w-9 h-9 text-[#8F702E]" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8F702E]">
              Tailoring Request Submitted
            </span>
            <h1 className="font-luxury-serif text-3xl font-bold text-[#080808] mt-1">
              Request #{reqId} Received
            </h1>
          </div>
          <p className="text-sm text-[#4A3E2D] max-w-xl mx-auto">
            Your custom <strong>{submittedRequest?.garmentType || garment}</strong> configuration has been saved with an
            immutable measurement snapshot. <strong>No payment has been charged yet.</strong>
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-left pt-2">
            {[
              { n: '1', t: 'Submitted', d: 'Specs & measurements locked for review', active: true },
              { n: '2', t: 'GCG Quotation', d: 'Master tailor prepares itemized quote', active: false },
              { n: '3', t: 'Approve & Pay', d: 'Approve quote & pay advance online', active: false },
              { n: '4', t: 'Production', d: 'Cutting, stitching, QC & delivery', active: false },
            ].map((s) => (
              <div
                key={s.n}
                className={`p-3 rounded-[8px] border text-xs ${
                  s.active ? 'bg-[#080808] text-white border-[#D6B66B]' : 'bg-[#FFFDF7] text-[#080808] border-[#EFE8D8]'
                }`}
              >
                <p className={`font-bold ${s.active ? 'text-[#D6B66B]' : 'text-[#8F702E]'}`}>Step {s.n} · {s.t}</p>
                <p className={`mt-1 text-[11px] ${s.active ? 'text-white/80' : 'text-[#4A3E2D]'}`}>{s.d}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 flex flex-wrap justify-center gap-3">
            {onOpenMyTailoring ? (
              <button
                type="button"
                onClick={() => onOpenMyTailoring(submittedRequest?.requestId)}
                className="px-6 py-3 rounded-[8px] bg-[#080808] text-[#D6B66B] border border-[#D6B66B] text-sm font-semibold cursor-pointer"
              >
                View Request in My Account
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onTrackOrder(reqId)}
                className="px-6 py-3 rounded-[8px] bg-[#080808] text-white text-sm font-semibold cursor-pointer"
              >
                Track Request
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSubmittedRequest(null);
                goToStep(1);
              }}
              className="px-6 py-3 rounded-[8px] border border-[#EFE8D8] hover:border-[#D6B66B] text-sm font-semibold text-[#080808] cursor-pointer"
            >
              Configure Another Garment
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8F702E]">
            Giriraj City Garments · Bespoke Studio
          </span>
          <h1 className="font-luxury-serif text-[26px] sm:text-[34px] font-bold text-[#080808] mt-1">
            Custom Tailoring &amp; Measurement Studio
          </h1>
        </div>
        {onOpenMyTailoring && (
          <button
            type="button"
            onClick={() => onOpenMyTailoring()}
            className="px-4 py-2 rounded-[8px] border border-[#D6B66B] bg-[#FFFDF7] text-xs font-semibold text-[#080808] hover:bg-[#F5EBD0] cursor-pointer"
          >
            My Tailoring Requests →
          </button>
        )}
      </div>

      {/* 5-Step Guided Progress Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6">
        {stepLabels.map((s) => (
          <button
            key={s.slug}
            type="button"
            onClick={() => {
              if (s.num <= step) goToStep(s.num);
            }}
            className={`px-3.5 py-2 rounded-[8px] text-xs font-semibold whitespace-nowrap transition-colors ${
              step === s.num
                ? 'bg-[#080808] text-[#D6B66B] border border-[#D6B66B]'
                : step > s.num
                  ? 'bg-[#F5EBD0] text-[#080808] border border-[#D6B66B] cursor-pointer'
                  : 'bg-white border border-[#EFE8D8] text-[#4A3E2D]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-5 p-4 rounded-[10px] bg-[#FFFDF7] border border-[#B42335] text-[#B42335] text-sm font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="panel-luxury rounded-[14px] border border-[#EFE8D8] bg-white p-5 sm:p-8 shadow-sm">
        {/* STEP 1 — SELECT GARMENT */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-luxury-serif text-2xl font-bold text-[#080808]">Select Garment Category</h2>
              <p className="text-xs text-[#4A3E2D] mt-1">
                Choose the garment you want custom tailored. Garment-specific design options and measurement templates will load automatically.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {GARMENT_OPTIONS.map((opt) => {
                const active = garment === opt.name;
                const dbMatch = (tailoringOptions.garments || []).find(
                  (g: any) => String(g?.name || '').trim().toLowerCase() === opt.name.toLowerCase()
                );
                const livePrice = Number(dbMatch?.basePrice || opt.defaultPrice || 0);
                return (
                  <button
                    key={opt.name}
                    type="button"
                    onClick={() => setGarment(opt.name)}
                    className={`p-4 rounded-[10px] border text-left flex flex-col justify-between gap-2 cursor-pointer transition-all ${
                      active
                        ? 'border-[#080808] bg-[#FFFDF7] ring-1 ring-[#D6B66B]'
                        : 'border-[#EFE8D8] bg-white hover:border-[#D6B66B]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-sm text-[#080808]">{opt.name}</span>
                      <Scissors className={`w-4 h-4 flex-shrink-0 ${active ? 'text-[#8F702E]' : 'text-[#4A3E2D]'}`} />
                    </div>
                    <p className="text-[11px] text-[#4A3E2D] leading-relaxed">{opt.subtitle}</p>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#080808] text-[#D6B66B] text-[11px] font-extrabold tabular-nums">
                        Starts at ₹{livePrice.toLocaleString('en-IN')}
                      </span>
                      {opt.badge && (
                        <span className="inline-block px-2 py-0.5 rounded bg-[#F5EBD0] text-[#080808] text-[10px] font-bold uppercase tracking-wider">
                          {opt.badge}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="pt-4 border-t border-[#EFE8D8] flex justify-end">
              <button
                type="button"
                onClick={() => goToStep(2)}
                className="px-6 py-2.5 rounded-[8px] bg-[#080808] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <span>Continue to Design Studio</span>
                <ArrowRight className="w-4 h-4 text-[#D6B66B]" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2 — DESIGN STUDIO */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-luxury-serif text-2xl font-bold text-[#080808]">
                  Design Studio · {garment}
                </h2>
                <p className="text-xs text-[#4A3E2D] mt-1">
                  Pick from our 168-design Front &amp; Back Neck Catalogue with automatic pairing recommendations, plus sleeve, lining, and embroidery options.
                </p>
              </div>
              {savedDesigns.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const found = savedDesigns.find((d) => d.designId === e.target.value);
                    if (found) applySavedDesign(found);
                  }}
                  className="px-3 py-2 rounded-[8px] border border-[#D6B66B] bg-[#FFFDF7] text-xs font-semibold text-[#080808]"
                >
                  <option value="">Load Saved Design ({savedDesigns.length})</option>
                  {savedDesigns.map((d) => (
                    <option key={d.designId} value={d.designId}>
                      {d.title} ({d.garmentType})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* 168-Design Neck Catalogue Picker */}
            <div className="p-4 rounded-[12px] bg-[#FFFDF7] border border-[#D6B66B] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#8F702E]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#080808]">
                    GCG Neckline Catalogue (168 Designs)
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogueTab('FRONT');
                      setCatalogueOpen(true);
                    }}
                    className="px-3.5 py-1.5 rounded-[6px] bg-[#080808] text-[#D6B66B] text-xs font-semibold cursor-pointer"
                  >
                    Browse Front Necks
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogueTab('BACK');
                      setCatalogueOpen(true);
                    }}
                    className="px-3.5 py-1.5 rounded-[6px] border border-[#080808] bg-white text-[#080808] text-xs font-semibold cursor-pointer"
                  >
                    Browse Back Necks
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-[8px] bg-white border border-[#EFE8D8] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-[#8F702E]">Front Neck</p>
                    <p className="font-bold text-[#080808] mt-0.5">
                      {frontNeckObj ? `${formatCatalogueDisplayCode(frontNeckObj)} — ${frontNeckObj.name}` : 'Not selected (Standard / Custom)'}
                    </p>
                  </div>
                  {frontNeckObj?.image && (
                    <img src={frontNeckObj.image} alt={frontNeckObj.name} className="w-11 h-11 object-contain rounded border border-[#EFE8D8]" />
                  )}
                </div>
                <div className="p-3 rounded-[8px] bg-white border border-[#EFE8D8] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-[#8F702E]">Back Neck</p>
                    <p className="font-bold text-[#080808] mt-0.5">
                      {backNeckObj ? `${formatCatalogueDisplayCode(backNeckObj)} — ${backNeckObj.name}` : 'Not selected (Standard / Custom)'}
                    </p>
                  </div>
                  {backNeckObj?.image && (
                    <img src={backNeckObj.image} alt={backNeckObj.name} className="w-11 h-11 object-contain rounded border border-[#EFE8D8]" />
                  )}
                </div>
              </div>
            </div>

            {/* Sleeve & Lining */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-2">Sleeve Style</label>
                <div className="grid grid-cols-2 gap-2">
                  {SLEEVE_OPTIONS.map((sl) => (
                    <button
                      key={sl}
                      type="button"
                      onClick={() => setSleeveStyle(sl)}
                      className={`px-3 py-2 rounded-[8px] border text-xs font-semibold text-left cursor-pointer ${
                        sleeveStyle === sl
                          ? 'bg-[#080808] text-white border-[#080808]'
                          : 'bg-white text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B]'
                      }`}
                    >
                      {sl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-2">Lining Preference</label>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { id: 'WITH_LINING', label: 'With Lining' },
                      { id: 'WITHOUT_LINING', label: 'Without Lining' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLiningOption(opt.id)}
                        className={`px-3 py-2.5 rounded-[8px] border text-xs font-semibold cursor-pointer ${
                          liningOption === opt.id
                            ? 'bg-[#080808] text-[#D6B66B] border-[#080808]'
                            : 'bg-white text-[#080808] border-[#EFE8D8] hover:border-[#D6B66B]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {tailoringOptions.works.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-2">
                      Embroidery / Add-on Work (Optional)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {tailoringOptions.works.map((w) => {
                        const checked = selectedWorkIds.includes(w.id);
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() =>
                              setSelectedWorkIds((prev) =>
                                prev.includes(w.id) ? prev.filter((id) => id !== w.id) : [...prev, w.id]
                              )
                            }
                            className={`px-3 py-1.5 rounded-[6px] border text-xs font-semibold cursor-pointer ${
                              checked
                                ? 'bg-[#F5EBD0] border-[#8F702E] text-[#080808]'
                                : 'bg-white border-[#EFE8D8] text-[#4A3E2D]'
                            }`}
                          >
                            {w.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
                    Design / Piping / Tassel Notes
                  </label>
                  <textarea
                    rows={2}
                    value={designNotes}
                    onChange={(e) => setDesignNotes(e.target.value)}
                    placeholder="Dori / tassels, piping color, hooks front/back, padded cups, etc."
                    className="w-full px-3.5 py-2 rounded-[8px] border border-[#EFE8D8] text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Save Design to Account */}
            <div className="p-3.5 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] flex flex-wrap items-center gap-2.5">
              <Bookmark className="w-4 h-4 text-[#8F702E] flex-shrink-0" />
              <input
                type="text"
                value={designSaveTitle}
                onChange={(e) => setDesignSaveTitle(e.target.value)}
                placeholder="Name this design (e.g. Diwali Silk Blouse)"
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
              />
              <button
                type="button"
                onClick={() => void handleSaveDesignConfig()}
                className="px-4 py-1.5 rounded-[6px] border border-[#080808] bg-white hover:bg-[#080808] hover:text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Save Design for Future Orders
              </button>
              {designSaveMsg && <span className="w-full text-xs font-semibold text-[#8F702E]">{designSaveMsg}</span>}
            </div>

            <div className="pt-4 border-t border-[#EFE8D8] flex justify-between">
              <button
                type="button"
                onClick={() => goToStep(1)}
                className="px-5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => goToStep(3)}
                className="px-6 py-2.5 rounded-[8px] bg-[#080808] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <span>Continue to Fabric Selection</span>
                <ArrowRight className="w-4 h-4 text-[#D6B66B]" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 — FABRIC SELECTION */}
        {step === 3 && (() => {
          const allFabrics = tailoringOptions.fabrics || [];
          const uniqueCats = Array.from(new Set(allFabrics.map((f) => f.category).filter(Boolean)));
          const uniqueColors = Array.from(new Set(allFabrics.map((f) => f.color).filter(Boolean)));
          const uniquePatterns = Array.from(new Set(allFabrics.map((f) => f.pattern).filter(Boolean)));
          const q = fabricSearch.trim().toLowerCase();
          const filteredFabrics = allFabrics.filter((f) => {
            if (fabricCatFilter !== 'ALL' && f.category !== fabricCatFilter) return false;
            if (fabricColorFilter !== 'ALL' && f.color !== fabricColorFilter) return false;
            if (fabricPatternFilter !== 'ALL' && f.pattern !== fabricPatternFilter) return false;
            if (fabricAvailFilter === 'AVAILABLE' && f.availability !== 'AVAILABLE') return false;
            if (
              q &&
              !String(f.name || '').toLowerCase().includes(q) &&
              !String(f.code || '').toLowerCase().includes(q) &&
              !String(f.color || '').toLowerCase().includes(q) &&
              !String(f.composition || '').toLowerCase().includes(q) &&
              !String(f.pattern || '').toLowerCase().includes(q)
            ) {
              return false;
            }
            return true;
          });
          const unitLabel = (u?: string) => (u === 'per_yard' ? 'yard' : u === 'per_piece' ? 'piece' : 'metre');

          return (
            <div className="space-y-5">
              <div>
                <h2 className="font-luxury-serif text-2xl font-bold text-[#080808] flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#8F702E]" />
                  <span>Fabric Selection</span>
                </h2>
                <p className="text-xs text-[#4A3E2D] mt-1">
                  Choose a curated fabric from the Giriraj City Garments Fabric Catalogue, or provide your own fabric.
                </p>
              </div>

              {/* Two Primary Choices: Option A (GCG Fabric) & Option B (My Own Fabric) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  {
                    id: 'GCG_FABRIC',
                    badge: 'Option A',
                    title: 'GCG Fabric',
                    desc: 'Browse our dedicated custom-tailoring fabric catalogue with live availability, specifications & pricing.',
                  },
                  {
                    id: 'OWN_FABRIC',
                    badge: 'Option B',
                    title: 'My Own Fabric',
                    desc: 'Bring, drop off, or courier your own saree blouse piece or dress material to Giriraj City Garments.',
                  },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setFabricMode(m.id);
                      if (m.id !== 'GCG_FABRIC') setSelectedFabricId('');
                    }}
                    className={`p-4 rounded-[10px] border text-left cursor-pointer transition-all ${
                      fabricMode === m.id
                        ? 'border-[#080808] bg-[#FFFDF7] ring-1 ring-[#D6B66B]'
                        : 'border-[#EFE8D8] bg-white hover:border-[#D6B66B]'
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F702E]">{m.badge}</span>
                    <p className="font-bold text-base text-[#080808] mt-0.5">{m.title}</p>
                    <p className="text-xs text-[#4A3E2D] mt-1">{m.desc}</p>
                  </button>
                ))}
              </div>

              {fabricMode === 'OWN_FABRIC' && (
                <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-2">
                  <label className="block text-xs font-bold uppercase text-[#4A3E2D]">
                    Your Fabric Details (Optional)
                  </label>
                  <input
                    type="text"
                    value={ownFabricNotes}
                    onChange={(e) => setOwnFabricNotes(e.target.value)}
                    placeholder="e.g. Kanchipuram Silk blouse piece, maroon with gold zari border, 1 metre"
                    className="w-full px-4 py-2.5 rounded-[8px] border border-[#EFE8D8] bg-white text-sm"
                  />
                  <p className="text-[11px] text-[#4A3E2D]">
                    No fabric charge will be added for customer-provided fabric. Lining or accessory charges (if requested) are confirmed in your quotation.
                  </p>
                </div>
              )}

              {fabricMode === 'GCG_FABRIC' && (
                <div className="space-y-4">
                  {/* Search & Filters */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={fabricSearch}
                        onChange={(e) => setFabricSearch(e.target.value)}
                        placeholder="Search GCG fabrics by name, code, colour, material..."
                        className="w-full h-9 !pl-9 pr-3 rounded-[8px] border border-[#EFE8D8] bg-white text-xs"
                      />
                    </div>
                    {uniqueCats.length > 0 && (
                      <select
                        value={fabricCatFilter}
                        onChange={(e) => setFabricCatFilter(e.target.value)}
                        className="h-9 px-2.5 rounded-[8px] border border-[#EFE8D8] bg-white text-xs"
                      >
                        <option value="ALL">All Categories</option>
                        {uniqueCats.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    )}
                    {uniqueColors.length > 0 && (
                      <select
                        value={fabricColorFilter}
                        onChange={(e) => setFabricColorFilter(e.target.value)}
                        className="h-9 px-2.5 rounded-[8px] border border-[#EFE8D8] bg-white text-xs"
                      >
                        <option value="ALL">All Colours</option>
                        {uniqueColors.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    )}
                    {uniquePatterns.length > 0 && (
                      <select
                        value={fabricPatternFilter}
                        onChange={(e) => setFabricPatternFilter(e.target.value)}
                        className="h-9 px-2.5 rounded-[8px] border border-[#EFE8D8] bg-white text-xs"
                      >
                        <option value="ALL">All Patterns</option>
                        {uniquePatterns.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    )}
                    <select
                      value={fabricAvailFilter}
                      onChange={(e) => setFabricAvailFilter(e.target.value as any)}
                      className="h-9 px-2.5 rounded-[8px] border border-[#EFE8D8] bg-white text-xs"
                    >
                      <option value="ALL">All Availability</option>
                      <option value="AVAILABLE">Available Only</option>
                    </select>
                  </div>

                  {/* Fabric Cards Grid */}
                  {filteredFabrics.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredFabrics.map((fab) => {
                        const isAvailable = (fab.availability || 'AVAILABLE') === 'AVAILABLE';
                        const isSelected = selectedFabricId === fab.id;
                        return (
                          <div
                            key={fab.id}
                            className={`rounded-[12px] border overflow-hidden flex flex-col justify-between transition-all ${
                              isSelected
                                ? 'border-[#080808] bg-[#FFFDF7] ring-2 ring-[#D6B66B]'
                                : isAvailable
                                  ? 'border-[#EFE8D8] bg-white hover:border-[#D6B66B]'
                                  : 'border-[#EFE8D8] bg-[#FFFDF7]/60 opacity-80'
                            }`}
                          >
                            <div>
                              <div className="relative h-40 bg-[#FFFDF7] border-b border-[#EFE8D8] overflow-hidden">
                                {fab.imageUrl ? (
                                  <img src={fab.imageUrl} alt={fab.name} className="w-full h-full object-cover" />
                                ) : (
                                  <div className="w-full h-full flex flex-col items-center justify-center text-[#8F702E] gap-1">
                                    <Layers className="w-7 h-7" />
                                    <span className="text-[10px] font-bold uppercase tracking-wider">{fab.category}</span>
                                  </div>
                                )}
                                <span
                                  className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                    isAvailable
                                      ? 'bg-[#168451] text-white'
                                      : 'bg-[#080808]/85 text-[#D6B66B]'
                                  }`}
                                >
                                  {isAvailable ? 'Available' : String(fab.availability || 'Unavailable').replace(/_/g, ' ')}
                                </span>
                                {isSelected && (
                                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#080808] text-[#D6B66B] text-[10px] font-bold uppercase">
                                    Selected
                                  </span>
                                )}
                              </div>
                              <div className="p-3.5 space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="font-bold text-sm text-[#080808] leading-snug">{fab.name}</p>
                                    <p className="text-[11px] text-[#8F702E] font-semibold">
                                      {fab.category}{fab.code ? ` · ${fab.code}` : ''}
                                    </p>
                                  </div>
                                </div>
                                <p className="text-[11px] text-[#4A3E2D]">
                                  {[fab.color, fab.pattern, fab.composition].filter(Boolean).join(' · ') || 'Bespoke studio fabric'}
                                </p>
                                {fab.width && (
                                  <p className="text-[10px] text-[#4A3E2D]">Width: {fab.width}</p>
                                )}
                                <p className="text-xs font-bold text-[#080808] pt-1">
                                  {fab.priceConfigured && fab.pricePerUnit !== null
                                    ? `₹${Number(fab.pricePerUnit).toLocaleString('en-IN')} / ${unitLabel(fab.pricingUnit)}`
                                    : 'Price confirmed during quotation'}
                                </p>
                              </div>
                            </div>
                            <div className="p-3 pt-0 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setDetailFabric(fab);
                                  setDetailImageIdx(0);
                                }}
                                className="px-3 py-1.5 rounded-[6px] border border-[#EFE8D8] hover:border-[#D6B66B] bg-white text-[11px] font-semibold text-[#080808] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Details</span>
                              </button>
                              <button
                                type="button"
                                disabled={!isAvailable}
                                onClick={() => {
                                  if (!isAvailable) return;
                                  setSelectedFabricId(fab.id);
                                  setFabricQuantity(String(fab.defaultMetres || 2));
                                }}
                                className={`flex-1 py-1.5 rounded-[6px] text-[11px] font-bold transition-colors ${
                                  !isAvailable
                                    ? 'bg-[#EFE8D8] text-[#4A3E2D] cursor-not-allowed'
                                    : isSelected
                                      ? 'bg-[#168451] text-white cursor-pointer'
                                      : 'bg-[#080808] text-[#D6B66B] cursor-pointer'
                                }`}
                              >
                                {!isAvailable ? 'Unavailable' : isSelected ? 'Selected ✓' : 'Select Fabric'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-5 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] text-xs text-[#4A3E2D] text-center">
                      {allFabrics.length === 0
                        ? 'No GCG fabrics are currently published in the Fabric Catalogue. Describe your preferred fabric below or switch to My Own Fabric.'
                        : 'No fabrics match your current search/filter. Try clearing filters.'}
                    </div>
                  )}

                  {/* Selected Fabric Quantity & Estimate Box */}
                  {selectedFabricObj && (
                    <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#D6B66B] flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F702E]">
                          Selected GCG Fabric
                        </span>
                        <p className="font-bold text-sm text-[#080808]">
                          {selectedFabricObj.name} {selectedFabricObj.code ? `(${selectedFabricObj.code})` : ''}
                        </p>
                        <p className="text-[11px] text-[#4A3E2D]">
                          Actual fabric requirement &amp; final fabric charge are confirmed by GCG in your official quotation.
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-[#4A3E2D] mb-0.5">
                            Est. Qty ({unitLabel(selectedFabricObj.pricingUnit)}s)
                          </label>
                          <input
                            type="number"
                            min="0.5"
                            step="0.5"
                            onWheel={(e) => (e.currentTarget as HTMLInputElement).blur()}
                            value={fabricQuantity}
                            onChange={(e) => setFabricQuantity(e.target.value)}
                            className="w-24 h-8 px-2.5 rounded-[6px] border border-[#D6B66B] bg-white text-xs font-bold"
                          />
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] font-bold uppercase text-[#4A3E2D]">Est. Fabric Cost</span>
                          <span className="font-bold text-sm text-[#080808]">
                            {selectedFabricObj.priceConfigured && selectedFabricObj.pricePerUnit !== null
                              ? `₹${(Number(selectedFabricObj.pricePerUnit) * Math.max(0.5, Number(fabricQuantity || 1))).toLocaleString('en-IN')}`
                              : 'Confirmed in Quote'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  <input
                    type="text"
                    value={ownFabricNotes}
                    onChange={(e) => setOwnFabricNotes(e.target.value)}
                    placeholder="Optional fabric preference, border, or shade note for our master tailor"
                    className="w-full px-4 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm"
                  />
                </div>
              )}

              <div className="pt-4 border-t border-[#EFE8D8] flex justify-between">
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="px-5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => goToStep(4)}
                  className="px-6 py-2.5 rounded-[8px] bg-[#080808] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <span>Continue to Measurement Studio</span>
                  <ArrowRight className="w-4 h-4 text-[#D6B66B]" />
                </button>
              </div>
            </div>
          );
        })()}

        {/* STEP 4 — MEASUREMENT STUDIO */}
        {step === 4 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-luxury-serif text-2xl font-bold text-[#080808] flex items-center gap-2">
                  <Ruler className="w-5 h-5 text-[#8F702E]" />
                  <span>Measurement Studio · {garment}</span>
                </h2>
                <p className="text-xs text-[#4A3E2D] mt-1">
                  Reuse a saved profile, enter garment-specific measurements, or choose in-store fitting at Giriraj City Garments.
                </p>
              </div>
              <div className="inline-flex rounded-[8px] border border-[#EFE8D8] overflow-hidden text-xs font-bold">
                {(['in', 'cm'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setMeasurementUnit(u)}
                    className={`px-3.5 py-1.5 cursor-pointer ${
                      measurementUnit === u ? 'bg-[#080808] text-[#D6B66B]' : 'bg-white text-[#4A3E2D]'
                    }`}
                  >
                    {u === 'in' ? 'Inches (")' : 'Centimeters (cm)'}
                  </button>
                ))}
              </div>
            </div>

            {/* Measurement Method Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {([
                {
                  id: 'SAVED_PROFILE',
                  title: 'Use Saved Profile',
                  desc: savedProfiles.length > 0 ? `${savedProfiles.length} saved profile(s) available` : 'Sign in to access saved measurements',
                },
                {
                  id: 'NEW',
                  title: 'Enter Measurements Now',
                  desc: isLongDress ? 'Guided 13-point visual studio' : `Garment-specific ${garment} template`,
                },
                {
                  id: 'IN_STORE',
                  title: 'In-Store Measurement',
                  desc: 'Visit GCG boutique for master tailor measurement',
                },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMeasurementMethod(m.id)}
                  className={`p-3.5 rounded-[10px] border text-left cursor-pointer ${
                    measurementMethod === m.id
                      ? 'border-[#080808] bg-[#FFFDF7] ring-1 ring-[#D6B66B]'
                      : 'border-[#EFE8D8] bg-white hover:border-[#D6B66B]'
                  }`}
                >
                  <p className="font-bold text-xs text-[#080808]">{m.title}</p>
                  <p className="text-[11px] text-[#4A3E2D] mt-0.5">{m.desc}</p>
                </button>
              ))}
            </div>

            {measurementMethod === 'SAVED_PROFILE' && (
              <div className="space-y-3">
                {savedProfiles.length === 0 ? (
                  <div className="p-4 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] text-xs text-[#4A3E2D]">
                    No saved measurement profiles found for your account yet. Switch to <strong>Enter Measurements Now</strong> to create and save your first profile.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {savedProfiles.map((prof) => (
                      <button
                        key={prof.profileId}
                        type="button"
                        onClick={() => applySavedProfile(prof)}
                        className={`p-4 rounded-[10px] border text-left cursor-pointer ${
                          selectedProfileId === prof.profileId
                            ? 'border-[#080808] bg-[#F5EBD0]'
                            : 'border-[#EFE8D8] bg-[#FFFDF7] hover:border-[#D6B66B]'
                        }`}
                      >
                        <p className="font-bold text-sm text-[#080808]">{prof.profileName}</p>
                        <p className="text-[11px] text-[#4A3E2D] mt-0.5">
                          {prof.garmentType} · v{prof.version || 1} · {prof.unit || 'in'} · Updated {String(prof.updatedAt || '').slice(0, 10)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
                <div className="pt-4 border-t border-[#EFE8D8] flex justify-between">
                  <button
                    type="button"
                    onClick={() => goToStep(3)}
                    className="px-5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep(5)}
                    className="px-6 py-2.5 rounded-[8px] bg-[#080808] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <span>Review Configuration</span>
                    <ArrowRight className="w-4 h-4 text-[#D6B66B]" />
                  </button>
                </div>
              </div>
            )}

            {measurementMethod === 'IN_STORE' && (
              <div className="space-y-4">
                <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#D6B66B] text-sm space-y-2">
                  <p className="font-bold text-[#080808] flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#8F702E]" />
                    <span>In-Store Master Tailor Measurement Selected</span>
                  </p>
                  <p className="text-xs text-[#4A3E2D]">
                    You can submit your tailoring request now without entering measurements — our master tailor will take your exact measurements when you visit, or you can book a dedicated time slot.
                  </p>
                  {onBookAppointment && (
                    <button
                      type="button"
                      onClick={onBookAppointment}
                      className="px-4 py-2 rounded-[6px] border border-[#080808] bg-white text-xs font-semibold text-[#080808] cursor-pointer"
                    >
                      Book In-Store Appointment Slot →
                    </button>
                  )}
                </div>
                <div className="pt-4 border-t border-[#EFE8D8] flex justify-between">
                  <button
                    type="button"
                    onClick={() => goToStep(3)}
                    className="px-5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep(5)}
                    className="px-6 py-2.5 rounded-[8px] bg-[#080808] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <span>Review Configuration</span>
                    <ArrowRight className="w-4 h-4 text-[#D6B66B]" />
                  </button>
                </div>
              </div>
            )}

            {measurementMethod === 'NEW' && (
              isLongDress ? (
                <div className="space-y-4">
                  <LongDressMeasurementSection
                    values={longDressMeasurements}
                    unit={measurementUnit}
                    onChangeValues={setLongDressMeasurements}
                    onChangeUnit={setMeasurementUnit}
                    onBack={() => goToStep(3)}
                    onNext={() => goToStep(5)}
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {fields.map((f) => (
                      <div key={f}>
                        <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">
                          {f} ({measurementUnit === 'in' ? '"' : 'cm'})
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          onWheel={(e) => (e.currentTarget as HTMLInputElement).blur()}
                          value={measurements[f] || ''}
                          onChange={(e) => setMeasurements({ ...measurements, [f]: e.target.value })}
                          placeholder={/neck/i.test(f) ? 'e.g. 6.5 or 3-7' : `e.g. 14.5`}
                          className="w-full px-3.5 py-2 rounded-[8px] border border-[#EFE8D8] text-sm"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#080808] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveProfileChecked}
                        onChange={(e) => setSaveProfileChecked(e.target.checked)}
                      />
                      <span>Save measurements permanently to my profile</span>
                    </label>
                    {saveProfileChecked && (
                      <input
                        type="text"
                        value={saveProfileName}
                        onChange={(e) => setSaveProfileName(e.target.value)}
                        placeholder={`Profile name (e.g. ${garment} Regular Fit)`}
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
                      />
                    )}
                  </div>

                  <div className="pt-4 border-t border-[#EFE8D8] flex justify-between">
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="px-5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => goToStep(5)}
                      className="px-6 py-2.5 rounded-[8px] bg-[#080808] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                    >
                      <span>Review Configuration</span>
                      <ArrowRight className="w-4 h-4 text-[#D6B66B]" />
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* STEP 5 — COMPLETE REVIEW & SUBMIT REQUEST */}
        {step === 5 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-luxury-serif text-2xl font-bold text-[#080808]">Review &amp; Submit Tailoring Request</h2>
              <p className="text-xs text-[#4A3E2D] mt-1">
                Verify your garment, design, fabric, measurements, and delivery address. Submitting creates a quotation request — no payment is charged until you approve GCG&apos;s quotation.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider text-[#8F702E]">Garment &amp; Design</span>
                  <button type="button" onClick={() => goToStep(2)} className="underline font-semibold cursor-pointer">Edit</button>
                </div>
                <p><strong>Garment:</strong> {garment}</p>
                <p><strong>Front Neck:</strong> {frontNeckObj ? `${formatCatalogueDisplayCode(frontNeckObj)} (${frontNeckObj.name})` : 'Standard'}</p>
                <p><strong>Back Neck:</strong> {backNeckObj ? `${formatCatalogueDisplayCode(backNeckObj)} (${backNeckObj.name})` : 'Standard'}</p>
                <p><strong>Sleeve:</strong> {sleeveStyle}</p>
                <p><strong>Lining:</strong> {liningOption === 'WITH_LINING' ? 'With Lining' : 'Without Lining'}</p>
              </div>

              <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider text-[#8F702E]">Fabric</span>
                  <button type="button" onClick={() => goToStep(3)} className="underline font-semibold cursor-pointer">Edit</button>
                </div>
                <p><strong>Mode:</strong> {fabricMode === 'OWN_FABRIC' ? "Customer's Own Fabric" : fabricMode === 'GCG_FABRIC' ? 'GCG Studio Fabric' : 'Stylist Assistance'}</p>
                {selectedFabricObj && <p><strong>Selected:</strong> {selectedFabricObj.name}</p>}
                {ownFabricNotes && <p><strong>Notes:</strong> {ownFabricNotes}</p>}
              </div>

              <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider text-[#8F702E]">Measurements</span>
                  <button type="button" onClick={() => goToStep(4)} className="underline font-semibold cursor-pointer">Edit</button>
                </div>
                <p><strong>Method:</strong> {measurementMethod === 'IN_STORE' ? 'In-Store Fitting' : measurementMethod === 'SAVED_PROFILE' ? 'Saved Profile' : `Entered (${measurementUnit})`}</p>
                <p className="text-[11px] text-[#4A3E2D]">An immutable snapshot is attached to this request so future profile edits never alter this order.</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">
                Additional Tailoring Instructions (Optional)
              </label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Urgency date, fitting preferences, or pickup notes..."
                className="w-full px-3.5 py-2 rounded-[8px] border border-[#EFE8D8] text-sm"
              />
            </div>

            {/* Delivery Address & Contact */}
            <div className="pt-2 border-t border-[#EFE8D8]">
              <h3 className="font-luxury-serif text-lg font-bold text-[#080808] flex items-center gap-1.5 mb-3">
                <MapPin className="w-4 h-4 text-[#8F702E]" />
                <span>Customer Contact &amp; Delivery Address</span>
              </h3>
              <PublicAddressForm
                value={deliveryAddress}
                loggedInCustomer={loggedInCustomer}
                onChange={setDeliveryAddress}
                onBack={() => goToStep(4)}
                onNext={() => void handleSubmitTailoringRequest()}
                nextLabel={submitting ? 'Submitting Request...' : 'Submit Tailoring Request (No Payment Yet)'}
              />
            </div>

            <div className="p-3.5 rounded-[10px] bg-[#080808] text-white text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#D6B66B] flex-shrink-0" />
                <span>
                  Quotation-First Protection: Pay advance ({tailoringOptions.settings.advancePercentage}% configurable) only after you review &amp; approve GCG&apos;s official quotation.
                </span>
              </div>
              <button
                type="button"
                disabled={submitting || !addressIsValid}
                onClick={() => void handleSubmitTailoringRequest()}
                className="px-5 py-2 rounded-[6px] bg-[#D6B66B] text-[#080808] font-bold whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 168-Design Neck Catalogue Modal */}
      <NeckDesignCatalogueModal
        isOpen={catalogueOpen}
        garmentLabel={garment}
        initialFrontId={frontNeckId || undefined}
        initialBackId={backNeckId || undefined}
        initialTab={catalogueTab}
        onClose={() => setCatalogueOpen(false)}
        onConfirm={(pair: SelectedCatalogueNeckPair) => {
          if (pair.front) setFrontNeckId(pair.front.id);
          if (pair.back) setBackNeckId(pair.back.id);
          setCatalogueOpen(false);
        }}
      />

      {/* Fabric Detail Modal (multi-image gallery + full specs) */}
      {detailFabric && (() => {
        const imgs = Array.from(
          new Set([detailFabric.imageUrl, ...(Array.isArray(detailFabric.galleryImages) ? detailFabric.galleryImages : [])].filter(Boolean))
        );
        const isAvail = (detailFabric.availability || 'AVAILABLE') === 'AVAILABLE';
        return (
          <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
            <div className="bg-white rounded-[14px] border border-[#D6B66B] max-w-xl w-full p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F702E]">
                    {detailFabric.category}{detailFabric.code ? ` · ${detailFabric.code}` : ''}
                  </span>
                  <h3 className="font-luxury-serif text-2xl font-bold text-[#080808]">{detailFabric.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailFabric(null)}
                  className="p-1.5 rounded-[6px] border border-[#EFE8D8] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {imgs.length > 0 && (
                <div className="space-y-2">
                  <img
                    src={imgs[Math.min(detailImageIdx, imgs.length - 1)]}
                    alt={detailFabric.name}
                    className="w-full h-64 object-cover rounded-[10px] border border-[#EFE8D8]"
                  />
                  {imgs.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto">
                      {imgs.map((u, idx) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setDetailImageIdx(idx)}
                          className={`w-14 h-14 rounded overflow-hidden border cursor-pointer shrink-0 ${
                            detailImageIdx === idx ? 'border-[#080808] ring-1 ring-[#D6B66B]' : 'border-[#EFE8D8]'
                          }`}
                        >
                          <img src={u} alt={`View ${idx + 1}`} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-2.5 rounded bg-[#FFFDF7] border border-[#EFE8D8]">
                  <span className="text-[10px] uppercase font-bold text-[#8F702E]">Colour</span>
                  <p className="font-semibold text-[#080808] mt-0.5">{detailFabric.color || 'Standard'}</p>
                </div>
                <div className="p-2.5 rounded bg-[#FFFDF7] border border-[#EFE8D8]">
                  <span className="text-[10px] uppercase font-bold text-[#8F702E]">Pattern</span>
                  <p className="font-semibold text-[#080808] mt-0.5">{detailFabric.pattern || 'Standard'}</p>
                </div>
                <div className="p-2.5 rounded bg-[#FFFDF7] border border-[#EFE8D8]">
                  <span className="text-[10px] uppercase font-bold text-[#8F702E]">Material</span>
                  <p className="font-semibold text-[#080808] mt-0.5">{detailFabric.composition || 'Studio Quality'}</p>
                </div>
                {detailFabric.width && (
                  <div className="p-2.5 rounded bg-[#FFFDF7] border border-[#EFE8D8]">
                    <span className="text-[10px] uppercase font-bold text-[#8F702E]">Width</span>
                    <p className="font-semibold text-[#080808] mt-0.5">{detailFabric.width}</p>
                  </div>
                )}
                <div className="p-2.5 rounded bg-[#FFFDF7] border border-[#EFE8D8] sm:col-span-2">
                  <span className="text-[10px] uppercase font-bold text-[#8F702E]">Pricing</span>
                  <p className="font-semibold text-[#080808] mt-0.5">
                    {detailFabric.priceConfigured && detailFabric.pricePerUnit !== null
                      ? `₹${Number(detailFabric.pricePerUnit).toLocaleString('en-IN')} (${String(detailFabric.pricingUnit || 'per_metre').replace('_', ' ')})`
                      : 'Price confirmed during quotation'}
                  </p>
                </div>
              </div>

              {detailFabric.description && (
                <p className="text-xs text-[#4A3E2D] leading-relaxed">{detailFabric.description}</p>
              )}

              <div className="pt-3 border-t border-[#EFE8D8] flex items-center justify-between gap-3">
                <span className={`text-xs font-bold ${isAvail ? 'text-[#168451]' : 'text-[#B42335]'}`}>
                  {isAvail ? 'Available for Custom Tailoring' : `Unavailable (${String(detailFabric.availability || '').replace(/_/g, ' ')})`}
                </span>
                <button
                  type="button"
                  disabled={!isAvail}
                  onClick={() => {
                    if (!isAvail) return;
                    setSelectedFabricId(detailFabric.id);
                    setFabricQuantity(String(detailFabric.defaultMetres || 2));
                    setDetailFabric(null);
                  }}
                  className={`px-5 py-2 rounded-[8px] text-xs font-bold ${
                    isAvail
                      ? 'bg-[#080808] text-[#D6B66B] border border-[#D6B66B] cursor-pointer'
                      : 'bg-[#EFE8D8] text-[#4A3E2D] cursor-not-allowed'
                  }`}
                >
                  {isAvail ? 'Select This Fabric' : 'Unavailable'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
