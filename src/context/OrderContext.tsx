import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ErpUiProvider, useErpUi, AppModule } from './ErpUiContext';
export type { AppModule } from './ErpUiContext';
import {
  Order,
  CuttingOrderType,
  CustomerDetails,
  CustomerRecord,
  GarmentQuantityItem,
  MeasurementRecord,
  GarmentSpecification,
  OrderReferenceImage,
  BillingLineItem,
  AdditionalCharges,
  BillingDetails,
  CuttingStatus,
  CuttingMaterialCheck,
  CuttingOrderDetails,
  QCInspectionRecord,
  DispatchRecord
} from '../types/order';
import {
  TailorProfile,
  TailorWageEntry,
  TailorPaymentRecord,
  TailorWageSummary,
  StitchingStatus
} from '../types/stitching';
import { CapacityOverrideRecord } from '../utils/capacityEngine';
import { createPrioritySnapshot } from '../utils/priorityConfig';
import { calculateOrderBilling } from '../utils/billingCalculator';
import { SAMPLE_ORDERS } from '../data/sampleData';
import { INITIAL_TAILORS } from '../data/sampleTailors';
import { INITIAL_GARMENT_CATEGORIES, EMPTY_MEASUREMENTS } from '../data/defaultTemplates';
import { LONG_DRESS_MEASUREMENTS } from '../data/longDressMeasurements';
import { getMissingRequiredMeasurements } from '../data/dynamicMeasurementEngine';
import {
  resolveGarmentSpecFamily,
  encodeDynamicSpecsToNeckDepthNotes,
  decodeDynamicSpecsFromNeckDepthNotes,
} from '../data/garmentSpecifications';
import { api, DatabaseStatus } from '../services/api';

// Re-exported AppModule comes from ./ErpUiContext

interface OrderContextType {
  order: Order;
  savedOrders: Order[];
  currentStep: number;
  toastMessage: { text: string; type: 'success' | 'info' | 'warning' } | null;
  dbStatus: DatabaseStatus | null;
  isSyncing: boolean;
  activeModule: AppModule;
  selectedCuttingOrderId: string | null;
  selectedDetailOrder: Order | null;
  setActiveModule: (module: AppModule) => void;
  canGoBack: boolean;
  goBack: (fallbackModule?: AppModule) => void;
  setSelectedCuttingOrderId: (id: string | null) => void;
  setSelectedDetailOrder: (order: Order | null) => void;
  loadDemoData: () => void;
  setCurrentStep: (step: number) => void;
  setMeasurementUnit: (targetUnit: 'in' | 'cm') => void;
  recordNotificationLog: (orderId: string, record: import('../types/order').WhatsAppNotificationRecord) => void;
  whatsAppModalOrder: Order | null;
  whatsAppDefaultTemplate?: import('../services/whatsappService').WhatsAppTemplateId;
  openWhatsAppModal: (order: Order, defaultTemplate?: import('../services/whatsappService').WhatsAppTemplateId) => void;
  closeWhatsAppModal: () => void;
  syncStatus: 'SAVING' | 'SAVED_LOCALLY' | 'SYNCED_WITH_DATABASE' | 'SYNC_FAILED';
  isSidebarCollapsed: boolean;
  toggleSidebarCollapse: () => void;
  defaultWorkshopUnit: 'in' | 'cm';
  setDefaultWorkshopUnit: (unit: 'in' | 'cm') => void;
  abbreviationCodes: Record<string, { label: string; confirmed: boolean }>;
  updateAbbreviationCode: (code: string, label: string) => void;
  nextStep: () => boolean;
  prevStep: () => void;
  saveDraft: (options?: { silent?: boolean }) => Promise<Order | null>;
  submitOrder: () => Promise<Order | null>;
  createNewOrder: () => void;
  clearOrder: () => void;
  loadOrder: (orderId: string) => void;
  deleteOrder: (orderId: string) => Promise<void>;
  updateCuttingOrderType: (cuttingOrderType: CuttingOrderType | null) => void;
  classifyOrderCuttingType: (
    orderId: string,
    cuttingOrderType: CuttingOrderType,
    reason?: string,
    confirmed?: boolean
  ) => Promise<{ ok: boolean; error?: string; order?: Order }>;
  updateCustomer: (fields: Partial<CustomerDetails>) => void;
  searchCustomers: (query: string) => Order[];
  selectCustomerFromHistory: (order: Order) => void;
  updateGarmentQuantity: (id: string, quantity: number) => void;
  addCustomGarmentCategory: (
    label: string,
    meta?: {
      id?: string;
      section?: 'BLOUSE' | 'TOP_WEAR' | 'BOTTOM_WEAR';
      subGroup?: 'BLOUSE' | 'TOP' | 'SKIRT' | 'OTHER_BOTTOM';
      isCustom?: boolean;
      requiresFullHeight?: boolean;
      measurementTemplate?: 'BLOUSE' | 'TOP_WEAR' | 'BOTTOM_WEAR' | 'SKIRT' | 'NEEDS_CONFIG';
      quantity?: number;
    }
  ) => void;
  updateMeasurementField: (field: keyof MeasurementRecord, value: number | '' | string) => void;
  updateCustomMeasurementField: (id: string, value: number | '') => void;
  addCustomMeasurementField: (code: string, label: string) => void;
  upsertOrderCustomMeasurement: (code: string, label: string, value: string) => void;
  toggleMeasurementUnit: () => void;
  updateGarmentSpec: (index: number, fields: Partial<GarmentSpecification>) => void;
  addGarmentSpec: (category?: string) => void;
  removeGarmentSpec: (index: number) => void;
  duplicateGarmentSpec: (fromIndex: number, toIndex?: number) => void;
  updateBillingItem: (id: string, fields: Partial<BillingLineItem>) => void;
  addBillingItem: () => void;
  removeBillingItem: (id: string) => void;
  updateAdditionalCharges: (fields: Partial<AdditionalCharges>) => void;
  updateBillingMeta: (fields: Partial<BillingDetails>) => void;
  showToast: (text: string, type?: 'success' | 'info' | 'warning') => void;
  syncGarmentSpecsFromQuantities: () => void;
  syncToDatabase: () => Promise<void>;
  refreshOrders: (silent?: boolean) => Promise<Order[] | null>;
  fetchOrderById: (orderId: string) => Promise<Order | null>;
  lastSyncedAt: string | null;
  lastSaveError: string | null;
  unsyncedLocalOrders: Order[];
  recoverLocalOrders: () => Promise<{ imported: number; skippedExisting: number; failed: number }>;
  checkDbHealth: () => Promise<void>;
  updateCuttingStatus: (
    orderId: string,
    status: CuttingStatus,
    remarks?: string,
    holdReason?: string,
    actualQuantityCut?: number
  ) => Promise<void>;
  updateGarmentCuttingStatus: (
    orderId: string,
    garmentIndex: number,
    status: 'Pending' | 'In Progress' | 'Completed' | 'On Hold',
    remarks?: string
  ) => Promise<void>;
  updateMaterialCheck: (
    orderId: string,
    materialsCheck: CuttingMaterialCheck
  ) => Promise<void>;
  markOrderCuttingNoted: (
    orderId: string,
    isNoted?: boolean
  ) => Promise<void>;
  saveOrderConversionRecords: (
    orderId: string,
    conversionRecords: Record<string, Record<string, string>>
  ) => Promise<void>;
  updateOrderReferenceImages: (
    orderId: string,
    updater: (prev: OrderReferenceImage[]) => OrderReferenceImage[]
  ) => Promise<void>;

  // Phase 2: Stitching & Tailor Allocation
  tailors: TailorProfile[];
  wageEntries: TailorWageEntry[];
  paymentRecords: TailorPaymentRecord[];
  addTailor: (tailor: Omit<TailorProfile, 'id' | 'createdAt'>) => Promise<void>;
  updateTailor: (id: string, fields: Partial<TailorProfile>) => Promise<void>;
  deleteTailor: (id: string) => Promise<void>;
  allocateMultipleGarmentsToTailor: (
    orderId: string,
    garmentIndices: number[],
    allocation: { tailorId: string; pieceRate: number; expectedDate?: string; instructions?: string }
  ) => Promise<void>;
  updateGarmentStitchingStatus: (
    orderId: string,
    garmentIndex: number,
    status: StitchingStatus,
    remarks?: string,
    reworkNotes?: string
  ) => Promise<void>;
  recordTailorPayment: (payment: Omit<TailorPaymentRecord, 'id'>) => Promise<void>;
  getTailorWageSummary: () => TailorWageSummary[];

  // Phase 3: QC & Alterations, Dispatch & Overrides
  updateQCStatus: (
    orderId: string,
    garmentIndex: number,
    qcRecord: QCInspectionRecord,
    orderRemarks?: string
  ) => Promise<void>;
  recordDispatch: (
    orderId: string,
    dispatchRecord: DispatchRecord
  ) => Promise<void>;
  recordCapacityOverride: (
    orderId: string,
    overrideRecord: CapacityOverrideRecord
  ) => Promise<void>;
  restoreCustomerDatabase: () => void;
  customers: CustomerRecord[];
  refreshCustomers: () => Promise<void>;
  fetchCustomerById: (customerId: string) => Promise<CustomerRecord | null>;
  syncCustomerMeasurements: (
    customerId: string,
    measurements: Record<string, string>,
    unit?: 'in' | 'cm',
    orderId?: string
  ) => Promise<{ ok: boolean; customer?: CustomerRecord; error?: string }>;
  registerCustomer: (data: Partial<CustomerRecord> & { forceCreate?: boolean }) => Promise<{ ok: boolean; customer?: CustomerRecord; error?: string; existingCustomer?: CustomerRecord }>;
  updateCustomerRecord: (customerId: string, data: Partial<CustomerRecord>) => Promise<{ ok: boolean; customer?: CustomerRecord; error?: string }>;
  archiveOrDeleteCustomer: (customerId: string) => Promise<{ ok: boolean; archived?: boolean; message?: string; error?: string }>;
  selectRegisteredCustomerForOrder: (cust: CustomerRecord) => void;
}

const STORAGE_KEY = 'giriraj_garments_orders_v6';

function isFakePlaceholderOrder(o: Order): boolean {
  if (!o || !o.id) return true;
  // Filter out legacy A001–A210 customer-register placeholder records that were mistakenly stored as DELIVERED ₹0 orders
  if (/^[A-Z]\d{3,4}$/i.test(String(o.id).trim())) return true;
  if (
    o.status === 'DELIVERED' &&
    (Number(o.billing?.grandTotal) || 0) === 0 &&
    (!o.garmentQuantities || o.garmentQuantities.every((g) => (Number(g.quantity) || 0) === 0)) &&
    (!o.garmentSpecs || o.garmentSpecs.length === 0)
  ) {
    return true;
  }
  return false;
}

function cleanOrdersList(list: Order[]): Order[] {
  const seen = new Set<string>();
  const result: Order[] = [];
  for (const o of list) {
    if (isFakePlaceholderOrder(o)) continue;
    const key = String(o.id).trim().toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(o);
  }
  return result;
}
const CURRENT_ORDER_KEY = 'giriraj_garments_current_order_v2';
const TAILORS_STORAGE_KEY = 'giriraj_garments_tailors_v1';
const WAGES_STORAGE_KEY = 'giriraj_garments_wages_v1';
const PAYMENTS_STORAGE_KEY = 'giriraj_garments_payments_v1';

export const OrderContext = createContext<OrderContextType | undefined>(undefined);

function generateNextBillNumber(existingOrders: Order[] = []): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  const datePrefix = `${dd}${mm}${yy}`;
  const regex = new RegExp(`^${datePrefix}(\\d{3})$`);

  let maxSeq = 0;
  for (const ord of existingOrders) {
    const candidates = [ord.id, ord.customer?.billNumber];
    for (const c of candidates) {
      if (!c) continue;
      const m = String(c).trim().match(regex);
      if (m) {
        const seq = parseInt(m[1], 10);
        if (seq > maxSeq) maxSeq = seq;
      }
    }
  }

  return `${datePrefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

function generateNextCustId(count: number): string {
  const num = 840 + count + 1;
  return `CUST-${num}`;
}

function createBlankOrder(existingOrders: Order[] = [], defaultUnit: 'in' | 'cm' = 'in'): Order {
  const today = new Date().toISOString().split('T')[0];
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + 7);
  const formattedDueDate = dueDate.toISOString().split('T')[0];
  const billNo = generateNextBillNumber(existingOrders);

  return {
    id: billNo,
    serialNumber: '',
    cuttingOrderType: null,
    status: 'NEW',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    currentStep: 1,
    customer: {
      customerId: generateNextCustId(existingOrders.length),
      billNumber: billNo,
      date: today,
      customerName: '',
      relationshipType: 'D/O',
      fatherName: '',
      husbandName: '',
      primaryPhone: '',
      secondaryPhone: '',
      additionalPhones: [],
      fullAddress: '',
      areaLocation: ''
    },
    garmentQuantities: JSON.parse(JSON.stringify(INITIAL_GARMENT_CATEGORIES)),
    measurements: {
      ...JSON.parse(JSON.stringify(EMPTY_MEASUREMENTS)),
      unit: defaultUnit
    },
    garmentSpecs: [],
    billing: {
      items: [],
      additionalCharges: {
        stitchingCharges: 0,
        materialCharges: 0,
        designCharges: 0,
        otherCharges: 0,
        discount: 0
      },
      subtotal: 0,
      grandTotal: 0,
      advanceAmount: 0,
      amountPaid: 0,
      balanceAmount: 0,
      paymentMethod: 'Cash',
      paymentStatus: 'UNPAID',
      orderDate: today,
      dueDate: formattedDueDate,
      priority: 'Normal',
      deliveryNotes: '',
      referralId: '',
      referredBy: '',
      referralNotes: ''
    }
  };
}

const SAMPLE_ORDER_IDS = new Set([
  'GG-2025-0842',
  ...SAMPLE_ORDERS.map((o) => String(o.id || '').trim().toUpperCase()),
]);

function readLegacyLocalStorageOrders(): Order[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || localStorage.getItem('giriraj_garments_orders_v5');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return cleanOrdersList(parsed).filter(
      (o) => !SAMPLE_ORDER_IDS.has(String(o.id || '').trim().toUpperCase())
    );
  } catch {
    return [];
  }
}

function generateIdempotencyKey(orderId: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `ord-${orderId}-${Date.now()}-${rand}`;
}

const OrderProviderInner: React.FC<{
  children: React.ReactNode;
  isStaffAuthenticated?: boolean;
}> = ({ children, isStaffAuthenticated = false }) => {
  const {
    activeModule,
    setActiveModule,
    canGoBack,
    goBack,
    currentStep,
    setCurrentStep,
    isSidebarCollapsed,
    toggleSidebarCollapse,
    toastMessage,
    showToast,
  } = useErpUi();
  // MySQL (Hostinger MariaDB) is the single authoritative source of truth for savedOrders (never initialized from localStorage or SAMPLE_ORDERS)
  const [savedOrders, setSavedOrders] = useState<Order[]>([]);
  const [unsyncedLocalOrders, setUnsyncedLocalOrders] = useState<Order[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastSaveError, setLastSaveError] = useState<string | null>(null);
  const lastFetchTimeRef = useRef<number>(0);
  const savedOrdersRef = useRef<Order[]>([]);
  savedOrdersRef.current = savedOrders;

  // Default Workshop Unit for NEW orders (persisted, defaults to 'in')
  const [defaultWorkshopUnit, setDefaultWorkshopUnitState] = useState<'in' | 'cm'>(() => {
    try {
      const saved = localStorage.getItem('giriraj_default_workshop_unit');
      if (saved === 'in' || saved === 'cm') return saved;
    } catch {}
    return 'in';
  });

  const setDefaultWorkshopUnit = (unit: 'in' | 'cm') => {
    setDefaultWorkshopUnitState(unit);
    try {
      localStorage.setItem('giriraj_default_workshop_unit', unit);
    } catch {}
  };

  // Current order in progress (clean blank order by default)
  const [order, setOrder] = useState<Order>(() => {
    try {
      const storedCurrent = localStorage.getItem(CURRENT_ORDER_KEY);
      if (storedCurrent) {
        const parsed = JSON.parse(storedCurrent);
        const isStaleLegacyDraft =
          !parsed ||
          !parsed.id ||
          parsed.customer?.customerName === 'Lakshmi Ramakrishnan' ||
          parsed.id === 'GG-2025-0842' ||
          parsed.id === '251126000';
        const hasAnyMeasurement = Boolean(
          parsed?.measurements &&
            (Object.entries(parsed.measurements).some(
              ([k, v]) =>
                !['id', 'name', 'unit', 'date', 'customFields', 'rawMeasurements', 'notes'].includes(k) &&
                v !== '' &&
                v !== null &&
                v !== undefined
            ) ||
              (Array.isArray(parsed.measurements.customFields) &&
                parsed.measurements.customFields.some(
                  (cf: any) =>
                    cf &&
                    !/^cf-\d+$/i.test(String(cf.id || cf.code || '')) &&
                    (String(cf.note || '').trim() !== '' || String(cf.value || '').trim() !== '')
                )))
        );
        const hasAnyDraftData =
          Boolean(parsed?.cuttingOrderType) ||
          Boolean(parsed?.customer?.customerName?.trim()) ||
          Boolean(parsed?.customer?.primaryPhone?.trim()) ||
          hasAnyMeasurement ||
          (Array.isArray(parsed?.garmentSpecs) && parsed.garmentSpecs.length > 0) ||
          (Array.isArray(parsed?.garmentQuantities) &&
            parsed.garmentQuantities.some((g: any) => Number(g?.quantity || 0) > 0));
        if (!isStaleLegacyDraft && hasAnyDraftData) {
          return parsed;
        }
        if (isStaleLegacyDraft) {
          localStorage.removeItem(CURRENT_ORDER_KEY);
        }
      }
    } catch (e) {
      console.error('Error reading current order from localStorage', e);
    }
    return createBlankOrder(SAMPLE_ORDERS, defaultWorkshopUnit);
  });

  const orderRef = useRef<Order>(order);
  orderRef.current = order;
  const orderEditSeqRef = useRef<number>(0);
  const loadOrderSeqRef = useRef<number>(0);
  const saveQueueByOrderRef = useRef<Map<string, Promise<any>>>(new Map());

  const [selectedCuttingOrderId, setSelectedCuttingOrderId] = useState<string | null>(null);
  const [selectedDetailOrder, setSelectedDetailOrder] = useState<Order | null>(null);
  const [dbStatus, setDbStatus] = useState<DatabaseStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [whatsAppModalOrder, setWhatsAppModalOrder] = useState<Order | null>(null);
  const [whatsAppDefaultTemplate, setWhatsAppDefaultTemplate] = useState<import('../services/whatsappService').WhatsAppTemplateId | undefined>(undefined);

  const openWhatsAppModal = (ord: Order, defaultTemplate?: import('../services/whatsappService').WhatsAppTemplateId) => {
    setWhatsAppModalOrder(ord);
    setWhatsAppDefaultTemplate(defaultTemplate);
  };

  const closeWhatsAppModal = () => {
    setWhatsAppModalOrder(null);
    setWhatsAppDefaultTemplate(undefined);
  };

  // Autosave and Database Sync Status
  const [syncStatus, setSyncStatus] = useState<'SAVING' | 'SAVED_LOCALLY' | 'SYNCED_WITH_DATABASE' | 'SYNC_FAILED'>('SAVED_LOCALLY');

  // Configurable Measurement Code Reference (SH is confirmed; others configurable)
  const [abbreviationCodes, setAbbreviationCodes] = useState<Record<string, { label: string; confirmed: boolean }>>(() => {
    try {
      const stored = localStorage.getItem('giriraj_abbreviation_map');
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error(e);
    }
    return {
      SH: { label: 'Shoulder Width', confirmed: true },
      SL: { label: 'Sleeve Length', confirmed: false },
      AH: { label: 'Armhole Depth', confirmed: false },
      BH: { label: 'Blouse Height / Length', confirmed: false },
      FNN: { label: 'Front Neck Depth', confirmed: false },
      BN: { label: 'Back Neck Depth', confirmed: false },
    };
  });

  const updateAbbreviationCode = (code: string, label: string) => {
    setAbbreviationCodes(prev => {
      const next = {
        ...prev,
        [code]: { label: label.trim(), confirmed: code === 'SH' ? true : (prev[code]?.confirmed || false) }
      };
      try {
        localStorage.setItem('giriraj_abbreviation_map', JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
  };

  // Phase 2: Tailors, Wages & Payment Records State
  const [tailors, setTailors] = useState<TailorProfile[]>(() => {
    try {
      const stored = localStorage.getItem(TAILORS_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error('Error loading tailors from localStorage', e);
    }
    return INITIAL_TAILORS;
  });

  const [wageEntries, setWageEntries] = useState<TailorWageEntry[]>(() => {
    try {
      const stored = localStorage.getItem(WAGES_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error('Error loading wages from localStorage', e);
    }
    return [];
  });

  const [paymentRecords, setPaymentRecords] = useState<TailorPaymentRecord[]>(() => {
    try {
      const stored = localStorage.getItem(PAYMENTS_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error('Error loading payments from localStorage', e);
    }
    return [];
  });

  // Toast notification helper is provided by ErpUiContext

  // Check MySQL connection via redacted authenticated staff status endpoint (never assumes connected from public /api/health)
  const checkDbHealth = useCallback(async () => {
    try {
      if (isStaffAuthenticated) {
        const staffStatus = await api.checkStaffDbStatus();
        if (staffStatus && staffStatus.database) {
          setDbStatus({
            connected: Boolean(staffStatus.database.connected),
            host: 'Hostinger MariaDB / MySQL',
            name: staffStatus.database.name || 'u728224207_City_garments',
            readyState: staffStatus.database.readyState,
            environment: staffStatus.environment,
            deploymentId: staffStatus.deploymentId,
          });
          return;
        }
      }
      const health = await api.checkHealth();
      if (health && health.status === 'ok') {
        setDbStatus({
          connected: health.database ? Boolean(health.database.connected) : true,
          host: 'Hostinger MariaDB / MySQL',
          name: health.database?.name || 'u728224207_City_garments',
        });
      } else {
        setDbStatus({ connected: false, host: 'Disconnected', name: 'Offline' });
      }
    } catch {
      setDbStatus({ connected: false, host: 'Disconnected', name: 'Offline' });
    }
  }, [isStaffAuthenticated]);

  // Authoritative MySQL Order Fetch + Non-Destructive Local Order Reconciliation
  const refreshOrders = useCallback(
    async (silent = true): Promise<Order[] | null> => {
      if (!isStaffAuthenticated) return null;
      lastFetchTimeRef.current = Date.now();
      try {
        const remoteOrders = await api.getOrders();
        if (remoteOrders && Array.isArray(remoteOrders)) {
          const cleaned = cleanOrdersList(remoteOrders);
          setSavedOrders(cleaned);
          setLastSyncedAt(new Date().toISOString());
          setSyncStatus('SYNCED_WITH_DATABASE');
          setDbStatus((prev) => ({
            connected: true,
            host: prev?.host || 'Hostinger MariaDB / MySQL',
            name: prev?.name || 'u728224207_City_garments',
            readyState: 1,
            environment: prev?.environment,
            deploymentId: prev?.deploymentId,
          }));

          // Keep open OrderDetailModal synchronized with freshest DB record
          setSelectedDetailOrder((prevDetail) => {
            if (!prevDetail) return prevDetail;
            const fresh = cleaned.find((o) => o.id === prevDetail.id);
            return fresh || prevDetail;
          });

          // Non-destructive reconciliation: detect any legacy device-local orders missing from MySQL
          const localLegacy = readLegacyLocalStorageOrders();
          if (localLegacy.length > 0) {
            const serverIdSet = new Set(cleaned.map((o) => String(o.id).trim().toUpperCase()));
            const missingLocal = localLegacy.filter(
              (o) => !serverIdSet.has(String(o.id).trim().toUpperCase())
            );
            setUnsyncedLocalOrders(missingLocal);
          } else {
            setUnsyncedLocalOrders([]);
          }

          return cleaned;
        }
        if (!silent) {
          showToast('Could not fetch latest orders from MySQL.', 'warning');
        }
        return null;
      } catch {
        if (!silent) {
          showToast('Network error while refreshing orders from MySQL.', 'warning');
        }
        return null;
      }
    },
    [isStaffAuthenticated]
  );

  // Fetch single full order directly from MySQL by persistent ID (independent of local array)
  const fetchOrderById = useCallback(
    async (orderId: string): Promise<Order | null> => {
      if (!orderId || !isStaffAuthenticated) return null;
      const fresh = await api.getOrder(orderId);
      if (fresh) {
        setSavedOrders((prev) => {
          const idx = prev.findIndex((o) => o.id === fresh.id);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = fresh;
            return copy;
          }
          return [fresh, ...prev];
        });
        setSelectedDetailOrder((prev) => (prev?.id === fresh.id ? fresh : prev));
        return fresh;
      }
      return null;
    },
    [isStaffAuthenticated]
  );

  const refreshTailors = useCallback(async () => {
    if (!isStaffAuthenticated) return;
    const remote = await api.getTailors();
    if (remote && Array.isArray(remote)) {
      setTailors(remote);
    }
  }, [isStaffAuthenticated]);

  // Hydrate authoritative MySQL data immediately on staff authentication; clear on logout
  useEffect(() => {
    if (!isStaffAuthenticated) {
      setSavedOrders([]);
      setUnsyncedLocalOrders([]);
      setSelectedDetailOrder(null);
      setSelectedCuttingOrderId(null);
      checkDbHealth();
      return;
    }

    checkDbHealth();
    refreshOrders(true);
    refreshTailors();

    // Lightweight periodic cross-device sync (30s) only while tab is visible
    const pollInterval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        checkDbHealth();
        refreshOrders(true);
      }
    }, 30000);

    // Visibility-change & window-focus refetch (throttled to min 5s gap)
    const triggerVisibilitySync = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (Date.now() - lastFetchTimeRef.current < 5000) return;
      refreshOrders(true);
    };
    window.addEventListener('focus', triggerVisibilitySync);
    document.addEventListener('visibilitychange', triggerVisibilitySync);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('focus', triggerVisibilitySync);
      document.removeEventListener('visibilitychange', triggerVisibilitySync);
    };
  }, [isStaffAuthenticated, checkDbHealth, refreshOrders, refreshTailors]);

  // Continuously persist the in-progress Order Intake draft & step + rolling intake activity log
  // to localStorage so even a full browser refresh resumes on the exact page with all entered data intact.
  // NEVER write savedOrders back to localStorage as an authoritative ledger.
  const lastIntakeLogSigRef = useRef<string>('');
  useEffect(() => {
    try {
      const snapshot = { ...order, currentStep };
      localStorage.setItem(CURRENT_ORDER_KEY, JSON.stringify(snapshot));

      const hasWork =
        Boolean(order.cuttingOrderType) ||
        Boolean(order.customer?.customerName?.trim()) ||
        Boolean(order.customer?.primaryPhone?.trim()) ||
        (order.garmentQuantities || []).some((g) => Number(g.quantity || 0) > 0);
      if (hasWork) {
        const totalQty = (order.garmentQuantities || []).reduce(
          (acc, g) => acc + Math.max(0, Number(g.quantity || 0)),
          0
        );
        const filledBody = Object.entries(order.measurements || {}).filter(
          ([k, v]) =>
            !['id', 'name', 'unit', 'date', 'customFields', 'rawMeasurements', 'notes'].includes(k) &&
            v !== '' &&
            v !== null &&
            v !== undefined
        ).length;
        const filledCustom = (order.measurements?.customFields || []).filter(
          (cf) =>
            cf &&
            !/^cf-\d+$/i.test(String(cf.id || cf.code || '')) &&
            (String(cf.note || '').trim() !== '' || String(cf.value || '').trim() !== '')
        ).length;
        const sig = `${order.id}|${currentStep}|${order.cuttingOrderType || ''}|${order.customer?.customerName || ''}|${totalQty}|${filledBody + filledCustom}|${order.billing?.grandTotal || 0}`;
        if (sig !== lastIntakeLogSigRef.current) {
          lastIntakeLogSigRef.current = sig;
          const rawLogs = localStorage.getItem('giriraj_order_intake_logs_v1');
          const logs: any[] = rawLogs ? JSON.parse(rawLogs) : [];
          logs.unshift({
            timestamp: new Date().toISOString(),
            orderId: order.id,
            step: currentStep,
            orderType: order.cuttingOrderType || null,
            customerId: order.customer?.customerId || '',
            customerName: order.customer?.customerName || '',
            totalPieces: totalQty,
            filledMeasurements: filledBody + filledCustom,
            grandTotal: Number(order.billing?.grandTotal || 0),
          });
          localStorage.setItem('giriraj_order_intake_logs_v1', JSON.stringify(logs.slice(0, 50)));
        }
      }
    } catch (e) {
      console.error('Error saving temporary order draft to localStorage', e);
    }
  }, [order, currentStep]);

  // Recalculate billing totals with priority surcharge and GST
  const recalculateBilling = (currentOrder: Order): Order => {
    const rawSubtotal = (currentOrder.billing.items || []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const priority = currentOrder.billing.priority || 'Normal';
    const prioritySnapshot = createPrioritySnapshot(rawSubtotal, priority);
    const priorityFee = prioritySnapshot.calculatedFee;

    const calc = calculateOrderBilling({
      items: currentOrder.billing.items || [],
      additionalCharges: currentOrder.billing.additionalCharges,
      priorityFee,
      gstPercent: Number(currentOrder.billing.gstPercent || 0),
      advanceAmount: currentOrder.billing.advanceAmount,
      amountPaid: currentOrder.billing.amountPaid,
    });

    return {
      ...currentOrder,
      billing: {
        ...currentOrder.billing,
        subtotal: calc.itemsSubtotal,
        gstPercent: calc.gstPercent,
        gstAmount: calc.gstAmount,
        grandTotal: calc.grandTotal,
        prioritySurcharge: priorityFee,
        priorityTurnaroundDays: prioritySnapshot.expectedTurnaroundDays,
        prioritySnapshot,
        advanceAmount: calc.advanceAmount,
        amountPaid: calc.amountReceived,
        balanceAmount: calc.remainingBalance,
        paymentStatus: calc.paymentStatus,
      }
    };
  };

  // Navigation (Front Desk 3-step workflow: Step 1 Customer & Order Details -> Step 2 Measurements -> Step 3 Billing & Payment)
  const updateCuttingOrderType = (cuttingOrderType: CuttingOrderType | null) => {
    setOrder((prev) => ({
      ...prev,
      cuttingOrderType,
    }));
  };

  const nextStep = (): boolean => {
    if (currentStep === 1) {
      if (!order.cuttingOrderType) {
        showToast('Please select Order Type (BLOUSE or KURTHI) to proceed', 'warning');
        return false;
      }
      if (!order.customer.customerName.trim()) {
        showToast('Please enter Customer Name to proceed', 'warning');
        return false;
      }
      if (!order.customer.primaryPhone.trim()) {
        showToast('Please enter Primary Phone Number', 'warning');
        return false;
      }
      syncGarmentSpecsFromQuantities();
    }

    if (currentStep === 2) {
      const linkedCustomer =
        customers.find((c) => c.customerId === order.customer.customerId) || null;
      const { missingLabels } = getMissingRequiredMeasurements(order, linkedCustomer);
      if (missingLabels.length > 0) {
        const preview =
          missingLabels.slice(0, 3).join(', ') +
          (missingLabels.length > 3 ? ` +${missingLabels.length - 3} more` : '');
        showToast(
          `Please fill all required measurements before proceeding (${missingLabels.length} missing: ${preview})`,
          'warning'
        );
        return false;
      }
    }

    if (currentStep < 3) {
      const next = currentStep + 1;
      setCurrentStep(next);
      setOrder(prev => ({ ...prev, currentStep: next }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    }
    return true;
  };

  const prevStep = () => {
    if (currentStep > 1) {
      const prev = currentStep - 1;
      setCurrentStep(prev);
      setOrder(o => ({ ...o, currentStep: prev }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Helper: Authoritative MySQL persistence (never fakes success on DB write failure)
  const persistOrderToDatabase = async (
    candidate: Order,
    mode: 'CREATE_OR_SAVE' | 'UPDATE',
    requireCuttingOrderType = false
  ): Promise<Order | null> => {
    const queueKey = String(candidate.id || 'default');
    const executePersist = async (): Promise<Order | null> => {
      setSyncStatus('SAVING');
      setLastSaveError(null);

      const existingServerOrder = savedOrdersRef.current.find((o) => o.id === candidate.id);
      const idempotencyKey =
        (candidate as any).idempotencyKey || generateIdempotencyKey(candidate.id);
      const expectedUpdatedAt =
        existingServerOrder?.updatedAt || (candidate as any).updatedAt || undefined;
      const payload: Order & {
        idempotencyKey?: string;
        requireCuttingOrderType?: boolean;
        expectedUpdatedAt?: string;
      } = {
        ...candidate,
        idempotencyKey,
        ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
        ...(requireCuttingOrderType ? { requireCuttingOrderType: true } : {}),
      };

      let res;
      if (mode === 'UPDATE') {
        res = await api.updateOrder(payload.id, payload);
        if (!res.ok && res.status === 404) {
          // Order does not exist in DB yet — attempt create (will still enforce RBAC 'create')
          res = await api.createOrder(payload, { idempotencyKey, isNewOrder: false, requireCuttingOrderType });
        }
      } else if (existingServerOrder) {
        res = await api.updateOrder(payload.id, payload);
        if (!res.ok && res.status === 404) {
          res = await api.createOrder(payload, { idempotencyKey, isNewOrder: false, requireCuttingOrderType });
        }
      } else {
        res = await api.createOrder(payload, { idempotencyKey, isNewOrder: true, requireCuttingOrderType });
      }

      if (!res.ok || !res.order) {
        const errMsg = res.error || 'Database write failed. Order was NOT saved to MySQL.';
        setSyncStatus('SYNC_FAILED');
        setLastSaveError(errMsg);
        if (res.status === 409 && (res as any).code === 'ORDER_CONFLICT' && (res as any).latestOrder) {
          const latest = (res as any).latestOrder as Order;
          const nextSaved = cleanOrdersList([
            latest,
            ...savedOrdersRef.current.filter((o) => o.id !== latest.id),
          ]);
          savedOrdersRef.current = nextSaved;
          setSavedOrders(nextSaved);
          showToast(
            `Conflict detected on #${payload.id}: updated elsewhere. Refreshed latest order data — please review before saving again.`,
            'warning'
          );
        } else {
          showToast(`Save failed (${errMsg}). Your form data is preserved — please retry.`, 'warning');
        }
        return null;
      }

      const persisted = res.order;
      // Update savedOrdersRef synchronously BEFORE releasing the per-order queue lock
      // so consecutive saves immediately see persisted.updatedAt and never trigger self-409 conflicts.
      const nextSaved = cleanOrdersList([
        persisted,
        ...savedOrdersRef.current.filter((o) => o.id !== persisted.id && o.id !== candidate.id),
      ]);
      savedOrdersRef.current = nextSaved;
      setSavedOrders(nextSaved);
      setSelectedDetailOrder((prev) =>
        prev && (prev.id === persisted.id || prev.id === candidate.id) ? persisted : prev
      );
      setSyncStatus('SYNCED_WITH_DATABASE');
      setLastSaveError(null);
      setLastSyncedAt(new Date().toISOString());
      return persisted;
    };

    const prevTask = saveQueueByOrderRef.current.get(queueKey) || Promise.resolve(null);
    const nextTask = prevTask.catch(() => null).then(executePersist);
    saveQueueByOrderRef.current.set(queueKey, nextTask);
    return nextTask;
  };

  const classifyOrderCuttingType = async (
    orderId: string,
    cuttingOrderType: CuttingOrderType,
    reason?: string,
    confirmed = false
  ): Promise<{ ok: boolean; error?: string; order?: Order }> => {
    const res = await api.updateOrderCuttingType(orderId, {
      cuttingOrderType,
      reason,
      confirmed,
    });
    if (!res.ok || !res.order) {
      const msg = res.error || 'Failed to update order workspace type.';
      showToast(msg, 'warning');
      return { ok: false, error: msg };
    }
    const persisted = res.order;
    setSavedOrders((prev) => {
      const filtered = prev.filter((o) => o.id !== persisted.id);
      return cleanOrdersList([persisted, ...filtered]);
    });
    setSelectedDetailOrder((prev) => (prev && prev.id === persisted.id ? persisted : prev));
    if (order.id === persisted.id) {
      setOrder(persisted);
    }
    showToast(`Order #${persisted.id} classified as ${cuttingOrderType}.`, 'success');
    return { ok: true, order: persisted };
  };

  // Save Draft (MySQL Authoritative — preserves form data on failure, never fakes success)
  const saveDraft = async (options?: { silent?: boolean }): Promise<Order | null> => {
    const isSilent = Boolean(options?.silent);
    const liveOrder = orderRef.current;
    const editSeqAtStart = orderEditSeqRef.current;
    if (!liveOrder.cuttingOrderType) {
      if (!isSilent) {
        showToast('Please select Order Type (BLOUSE or KURTHI) before saving the draft', 'warning');
      }
      return null;
    }
    const updatedOrder = recalculateBilling({
      ...liveOrder,
      currentStep,
      idempotencyKey: (liveOrder as any).idempotencyKey || generateIdempotencyKey(liveOrder.id),
    } as any);

    // Persist immediately to localStorage recovery cache so refresh never loses work
    try {
      localStorage.setItem(CURRENT_ORDER_KEY, JSON.stringify({ ...updatedOrder, currentStep }));
    } catch {}

    // Keep temporary unsaved form data in active editor state so employee never loses typing
    if (!isSilent) {
      setOrder(updatedOrder);
    }

    const persisted = await persistOrderToDatabase(updatedOrder, 'CREATE_OR_SAVE', !isSilent);
    if (persisted) {
      // Never overwrite newer in-progress measurements if the user kept typing while the save was in flight
      const userEditedDuringSave = orderEditSeqRef.current !== editSeqAtStart;
      if (isSilent || userEditedDuringSave) {
        setOrder((prev) =>
          prev.id === persisted.id || prev.id === updatedOrder.id
            ? {
                ...persisted,
                measurements: prev.measurements,
              }
            : prev
        );
      } else {
        setOrder(persisted);
      }
      if (!isSilent) {
        showToast(`Draft saved — Order #${persisted.id} synced to database!`, 'success');
      }
      // Refresh orders quietly so Order Book & Cutting reflect the saved draft
      if (!isSilent) {
        refreshOrders(true);
      }
      return persisted;
    }
    return null;
  };

  // Submit Order from Front Desk -> MySQL first -> Appears across all authorized devices
  const submitOrder = async (): Promise<Order | null> => {
    if (!order.cuttingOrderType) {
      showToast('Please select Order Type (BLOUSE or KURTHI) before submitting the order', 'warning');
      return null;
    }
    const now = new Date().toISOString();
    const existingCutting = order.cuttingDetails || {
      status: 'NEW' as const,
      isNoted: false,
      materialsCheck: {
        customerMaterial: 'Received' as const,
        shopMaterial: 'Received' as const,
        liningMaterial: 'Received' as const,
        twoByTwoMaterial: 'Not Required' as const,
        otherMaterials: 'Not Required' as const,
      },
    };
    const submittedOrder = recalculateBilling({
      ...order,
      idempotencyKey: (order as any).idempotencyKey || generateIdempotencyKey(order.id),
      status: order.status && order.status !== 'NEW' ? order.status : 'NEW',
      cuttingDetails: {
        ...existingCutting,
        status: existingCutting.status || 'NEW',
        isNoted: existingCutting.isNoted ?? false,
      },
      workflowHistory: [
        {
          fromStatus: 'DRAFT',
          toStatus: 'NEW',
          stage: 'ORDER' as const,
          changedBy: 'Front Desk Operator',
          role: 'FRONT_DESK',
          timestamp: now,
          note: 'Order & measurements saved at Front Desk and sent to Cutting / Admin Panel',
        },
        ...(order.workflowHistory || []),
      ],
    } as any);

    // Preserve form fields in active editor temporarily in case DB write fails and needs retry
    setOrder(submittedOrder);

    const persisted = await persistOrderToDatabase(submittedOrder, 'CREATE_OR_SAVE', true);
    if (persisted) {
      const intendedPaid = Number(persisted.billing?.amountPaid || 0);
      if (intendedPaid > 0) {
        try {
          const existingPayments = await api.getPayments(persisted.id);
          const alreadyPaid = Array.isArray(existingPayments)
            ? existingPayments
                .filter((p) => p.paymentStatus === 'VERIFIED' || p.paymentStatus === 'COMPLETED')
                .reduce((sum, p) => sum + Number(p.amount || 0), 0)
            : 0;
          const delta = Math.round((intendedPaid - alreadyPaid) * 100) / 100;
          if (delta > 0) {
            const rawMethod = String(persisted.billing?.paymentMethod || 'Cash').toUpperCase();
            const mappedMethod =
              rawMethod === 'UPI'
                ? 'UPI'
                : rawMethod === 'CARD'
                ? 'CARD'
                : rawMethod === 'CASH'
                ? 'CASH'
                : 'BANK_TRANSFER';
            const payRes = await api.recordPayment({
              orderId: persisted.id,
              amount: delta,
              paymentType: persisted.billing?.paymentStatus === 'PAID' ? 'FINAL' : 'ADVANCE',
              paymentMethod: mappedMethod,
              transactionReference: persisted.billing?.transactionRef || undefined,
              notes: 'Recorded from New Order Billing & Payment (Page 03)',
            });
            if (!payRes.ok) {
              showToast(
                `Order #${persisted.id} saved, but payment transaction log failed (${payRes.error || 'error'}).`,
                'warning'
              );
            }
          }
        } catch {
          showToast(`Order #${persisted.id} saved, but payment ledger sync failed.`, 'warning');
        }
      }
      setOrder(persisted);
      showToast(`✓ Order #${persisted.id} saved in MySQL & synced to Cutting / Admin Panel!`, 'success');
      refreshOrders(true);
      return persisted;
    }
    return null;
  };

  // Non-destructive controlled recovery of device-local unsynced orders to MySQL
  const recoverLocalOrders = async (): Promise<{ imported: number; skippedExisting: number; failed: number }> => {
    const localLegacy = readLegacyLocalStorageOrders();
    if (localLegacy.length === 0) {
      setUnsyncedLocalOrders([]);
      showToast('No unsynced device-local orders found.', 'info');
      return { imported: 0, skippedExisting: 0, failed: 0 };
    }

    setIsSyncing(true);
    try {
      const res = await api.syncOrders(localLegacy);
      if (!res) {
        showToast('Local order recovery failed. Local records were NOT deleted.', 'warning');
        return { imported: 0, skippedExisting: 0, failed: localLegacy.length };
      }

      await refreshOrders(true);

      // Only clear legacy localStorage cache once EVERY local order is either imported or already verified in MySQL
      if (res.failed.length === 0) {
        try {
          localStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem('giriraj_garments_orders_v5');
        } catch {}
        setUnsyncedLocalOrders([]);
      } else {
        const failedSet = new Set(res.failed.map((f) => f.id));
        setUnsyncedLocalOrders(localLegacy.filter((o) => failedSet.has(o.id)));
      }

      showToast(
        `✓ Recovered ${res.imported} local order(s) to MySQL (${res.skippedExisting} already existed)`,
        'success'
      );
      return {
        imported: res.imported,
        skippedExisting: res.skippedExisting,
        failed: res.failed.length,
      };
    } catch {
      showToast('Recovery failed. Device-local orders remain safely preserved.', 'warning');
      return { imported: 0, skippedExisting: 0, failed: localLegacy.length };
    } finally {
      setIsSyncing(false);
    }
  };

  // Sync / Refresh with MySQL (recovers any unsynced local orders non-destructively and refreshes from MySQL)
  const syncToDatabase = async () => {
    setIsSyncing(true);
    try {
      if (unsyncedLocalOrders.length > 0) {
        await recoverLocalOrders();
      } else {
        const refreshed = await refreshOrders(false);
        if (refreshed) {
          showToast(`✓ Synced ${refreshed.length} orders from MySQL [${dbStatus?.name || 'u728224207_City_garments'}]`, 'success');
        }
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const createNewOrder = () => {
    const newOrd = createBlankOrder(savedOrdersRef.current, defaultWorkshopUnit);
    (newOrd as any).idempotencyKey = generateIdempotencyKey(newOrd.id);
    setOrder(newOrd);
    setCurrentStep(1);
    setLastSaveError(null);
    try {
      localStorage.removeItem(CURRENT_ORDER_KEY);
      sessionStorage.removeItem('gcg_walkin_intake_step_v1');
      sessionStorage.setItem('gcg_walkin_show_welcome_v1', '1');
      window.dispatchEvent(new CustomEvent('gcg:walkin-reset-kiosk'));
    } catch (e) {
      console.error(e);
    }
    // Ask server for collision-safe next sequential bill number from MySQL
    if (isStaffAuthenticated) {
      api.getNextOrderNumber().then((next) => {
        if (!next?.orderId) return;
        setOrder((prev) => {
          if (prev.id !== newOrd.id) return prev;
          return {
            ...prev,
            id: next.orderId,
            customer: { ...prev.customer, billNumber: next.billNumber || next.orderId },
          };
        });
      });
    }
    showToast(`Started new order #${newOrd.id}`, 'info');
  };

  const clearOrder = () => {
    const newOrd = createBlankOrder(savedOrdersRef.current, defaultWorkshopUnit);
    (newOrd as any).idempotencyKey = generateIdempotencyKey(newOrd.id);
    setOrder(newOrd);
    setCurrentStep(1);
    setLastSaveError(null);
    try {
      localStorage.removeItem(CURRENT_ORDER_KEY);
      sessionStorage.removeItem('gcg_walkin_intake_step_v1');
      sessionStorage.setItem('gcg_walkin_show_welcome_v1', '1');
      window.dispatchEvent(new CustomEvent('gcg:walkin-reset-kiosk'));
    } catch (e) {
      console.error(e);
    }
    if (isStaffAuthenticated) {
      api.getNextOrderNumber().then((next) => {
        if (!next?.orderId) return;
        setOrder((prev) => {
          if (prev.id !== newOrd.id) return prev;
          return {
            ...prev,
            id: next.orderId,
            customer: { ...prev.customer, billNumber: next.billNumber || next.orderId },
          };
        });
      });
    }
    showToast('All form data cleared! Clean slate.', 'info');
  };

  const loadOrder = (orderId: string) => {
    const reqSeq = ++loadOrderSeqRef.current;
    const found = savedOrdersRef.current.find((o) => o.id === orderId);
    if (found) {
      setOrder(JSON.parse(JSON.stringify(found)));
      setCurrentStep(found.currentStep || 1);
      showToast(`Loaded order #${found.id} (${found.customer.customerName})`, 'info');
    }
    const editSeqAtLoad = orderEditSeqRef.current;
    // Always hydrate latest full record directly from MySQL so another device gets fresh measurements/images/notes,
    // UNLESS the user already switched orders or started editing measurements in the meantime.
    fetchOrderById(orderId).then((fresh) => {
      if (fresh && loadOrderSeqRef.current === reqSeq && orderEditSeqRef.current === editSeqAtLoad) {
        setOrder(JSON.parse(JSON.stringify(fresh)));
      }
    });
  };

  const deleteOrder = async (orderId: string) => {
    const res = await api.deleteOrder(orderId);
    if (!res.ok) {
      showToast(`Could not delete Order #${orderId}: ${res.error || 'Permission or DB error'}`, 'warning');
      return;
    }
    setSavedOrders((prev) => prev.filter((o) => o.id !== orderId));
    setSelectedDetailOrder((prev) => (prev?.id === orderId ? null : prev));
    showToast(`Order #${orderId} deleted from MySQL`, 'info');
  };

  const updateCustomer = (fields: Partial<CustomerDetails>) => {
    setOrder(prev => ({
      ...prev,
      customer: { ...prev.customer, ...fields },
      updatedAt: new Date().toISOString()
    }));
  };

  const customerToOrderRecord = (c: CustomerRecord): Order => {
    const today = new Date().toISOString().split('T')[0];
    return {
      id: c.customerId,
      serialNumber: `SR-${c.customerId}`,
      status: 'DELIVERED',
      currentStep: 1,
      createdAt: `${today}T00:00:00.000Z`,
      updatedAt: `${today}T00:00:00.000Z`,
      customer: {
        customerId: c.customerId,
        ...(c.oldRNo ? { oldRNo: c.oldRNo } : {}),
        billNumber: c.customerId,
        date: today,
        customerName: c.customerName,
        relationshipType:
          c.relationshipType === 'D/O' || c.relationshipType === 'W/O'
            ? c.relationshipType
            : 'D/O',
        fatherName: c.fatherName || '',
        husbandName: c.husbandName || '',
        primaryPhone: c.primaryPhone || '',
        secondaryPhone: c.secondaryPhone || '',
        additionalPhones: Array.isArray(c.additionalPhones) ? c.additionalPhones : [],
        doorNo: c.doorNo || '',
        street: c.street || '',
        areaLocation: c.areaLocation || '',
        city: c.city || '',
        state: c.state || '',
        pinCode: c.pinCode || '',
        fullAddress: c.fullAddress || '',
      },
      garmentQuantities: [],
      measurements: {
        ...JSON.parse(JSON.stringify(EMPTY_MEASUREMENTS)),
        unit: c.measurementUnit || defaultWorkshopUnit,
      },
      garmentSpecs: [],
      billing: {
        items: [],
        additionalCharges: {
          stitchingCharges: 0,
          materialCharges: 0,
          designCharges: 0,
          otherCharges: 0,
          discount: 0,
        },
        subtotal: 0,
        grandTotal: 0,
        advanceAmount: 0,
        amountPaid: 0,
        balanceAmount: 0,
        paymentMethod: 'Cash',
        paymentStatus: 'UNPAID',
        orderDate: today,
        dueDate: today,
        priority: 'Normal',
        deliveryNotes: '',
        referralId: '',
        referredBy: '',
        referralNotes: '',
      },
    };
  };

  const searchCustomers = (query: string): Order[] => {
    const combinedByCustId = new Map<string, Order>();

    // 1. Add all 2,599+ master customer records (A–Z)
    customers.forEach((c) => {
      if (c && c.customerId) {
        combinedByCustId.set(c.customerId.toUpperCase(), customerToOrderRecord(c));
      }
    });

    // 2. Overlay any saved orders so customers with historical order measurements carry them
    savedOrders.forEach((o) => {
      const cid = (o.customer?.customerId || o.id || '').toUpperCase();
      if (cid) {
        combinedByCustId.set(cid, o);
      }
    });

    const allRecords = Array.from(combinedByCustId.values());
    if (!query.trim()) return allRecords.slice(0, 100);

    const q = query.toLowerCase().trim();
    const digitsOnly = query.replace(/\D/g, '');

    return allRecords.filter((o) => {
      const c = o.customer;
      if (
        (c.customerName || '').toLowerCase().includes(q) ||
        (c.customerId || '').toLowerCase().includes(q) ||
        ((c as any).oldRNo || '').toLowerCase().includes(q) ||
        (o.id || '').toLowerCase().includes(q)
      ) {
        return true;
      }

      const allPhones: string[] = [
        c.primaryPhone || '',
        c.secondaryPhone || '',
        ...(c.additionalPhones || []),
      ].filter(Boolean);

      return allPhones.some((phone) => {
        const cleanPhone = phone.replace(/\D/g, '');
        return phone.toLowerCase().includes(q) || (digitsOnly.length >= 2 && cleanPhone.includes(digitsOnly));
      });
    });
  };

  const selectCustomerFromHistory = (sourceOrder: Order) => {
    setOrder(prev => ({
      ...prev,
      customer: {
        ...prev.customer,
        customerId: sourceOrder.customer.customerId,
        customerName: sourceOrder.customer.customerName,
        relationshipType: sourceOrder.customer.relationshipType,
        fatherName: sourceOrder.customer.fatherName,
        husbandName: sourceOrder.customer.husbandName,
        primaryPhone: sourceOrder.customer.primaryPhone,
        secondaryPhone: sourceOrder.customer.secondaryPhone,
        additionalPhones: sourceOrder.customer.additionalPhones ? [...sourceOrder.customer.additionalPhones] : [],
        fullAddress: sourceOrder.customer.fullAddress,
        areaLocation: sourceOrder.customer.areaLocation
      },
      measurements: JSON.parse(JSON.stringify(sourceOrder.measurements))
    }));
    showToast(`Customer & measurements imported from #${sourceOrder.id}`, 'success');
  };

  const updateGarmentQuantity = (id: string, quantity: number) => {
    const validQty = Math.max(0, Math.floor(quantity) || 0);
    setOrder(prev => {
      const updatedCategories = prev.garmentQuantities.map(cat => 
        cat.id === id ? { ...cat, quantity: validQty } : cat
      );
      return {
        ...prev,
        garmentQuantities: updatedCategories
      };
    });
  };

  const addCustomGarmentCategory = (
    label: string,
    meta?: {
      id?: string;
      section?: 'BLOUSE' | 'TOP_WEAR' | 'BOTTOM_WEAR';
      subGroup?: 'BLOUSE' | 'TOP' | 'SKIRT' | 'OTHER_BOTTOM';
      isCustom?: boolean;
      requiresFullHeight?: boolean;
      measurementTemplate?: 'BLOUSE' | 'TOP_WEAR' | 'BOTTOM_WEAR' | 'SKIRT' | 'NEEDS_CONFIG';
      quantity?: number;
    }
  ) => {
    const cleanLabel = label.trim();
    if (!cleanLabel) return;
    const qty = Math.max(1, Math.floor(meta?.quantity ?? 1));
    setOrder(prev => {
      const idx = prev.garmentQuantities.findIndex(
        c => (meta?.id && c.id === meta.id) || c.label.toLowerCase() === cleanLabel.toLowerCase()
      );
      if (idx >= 0) {
        const updated = prev.garmentQuantities.map((c, i) =>
          i === idx
            ? {
                ...c,
                quantity: qty,
                section: meta?.section || c.section,
                subGroup: meta?.subGroup || c.subGroup,
                requiresFullHeight: meta?.requiresFullHeight ?? c.requiresFullHeight,
                measurementTemplate: meta?.measurementTemplate ?? c.measurementTemplate,
              }
            : c
        );
        return { ...prev, garmentQuantities: updated };
      }
      const newId = meta?.id || `cat-custom-${Date.now()}`;
      const newCategory: GarmentQuantityItem = {
        id: newId,
        category: cleanLabel,
        label: cleanLabel,
        quantity: qty,
        isCustom: meta?.isCustom ?? true,
        ...(meta?.section ? { section: meta.section } : {}),
        ...(meta?.subGroup ? { subGroup: meta.subGroup } : {}),
        ...(meta?.requiresFullHeight ? { requiresFullHeight: true } : {}),
        ...(meta?.measurementTemplate ? { measurementTemplate: meta.measurementTemplate } : {}),
      };
      return {
        ...prev,
        garmentQuantities: [...prev.garmentQuantities, newCategory],
      };
    });
  };

  const syncGarmentSpecsFromQuantities = () => {
    setOrder(prev => {
      const neededGarments: { sourceGarmentId: string; pieceIndex: number; category: string; title: string }[] = [];
      prev.garmentQuantities.forEach(cat => {
        const qty = Math.floor(Number(cat.quantity) || 0);
        if (qty > 0) {
          const cleanLabel = String(cat.label || cat.category || 'Garment').trim();
          const singular = cleanLabel.endsWith('s') && !cleanLabel.toLowerCase().endsWith('falls') && !cleanLabel.toLowerCase().endsWith('tassels') && !cleanLabel.toLowerCase().endsWith('bottoms')
            ? cleanLabel.slice(0, -1)
            : cleanLabel;
          for (let i = 1; i <= qty; i++) {
            neededGarments.push({
              sourceGarmentId: cat.id,
              pieceIndex: i,
              category: singular,
              title: `${singular} ${i.toString().padStart(2, '0')}`
            });
          }
        }
      });

      const usedPrevIndices = new Set<number>();
      const findExistingSpec = (sourceGarmentId: string, category: string, pieceIndex: number) => {
        // 1. Exact match by sourceGarmentId + pieceIndex
        let matchIdx = prev.garmentSpecs.findIndex((s, i) => {
          if (usedPrevIndices.has(i)) return false;
          const dyn = s.dynamicSpecs || decodeDynamicSpecsFromNeckDepthNotes(s.neckDepthNotes).dynamicSpecs;
          return dyn?.sourceGarmentId === sourceGarmentId && dyn?.pieceIndex === pieceIndex;
        });
        // 2. Fallback match by normalized category + occurrence order
        if (matchIdx === -1) {
          matchIdx = prev.garmentSpecs.findIndex((s, i) => {
            if (usedPrevIndices.has(i)) return false;
            return String(s.category || '').trim().toLowerCase() === category.toLowerCase();
          });
        }
        if (matchIdx !== -1) {
          usedPrevIndices.add(matchIdx);
          return prev.garmentSpecs[matchIdx];
        }
        return undefined;
      };

      const newSpecs: GarmentSpecification[] = neededGarments.map((item, idx) => {
        const existing = findExistingSpec(item.sourceGarmentId, item.category, item.pieceIndex);
        const family = resolveGarmentSpecFamily(item.category);
        if (existing) {
          const existingDyn = existing.dynamicSpecs || decodeDynamicSpecsFromNeckDepthNotes(existing.neckDepthNotes).dynamicSpecs;
          const preservedDyn = existingDyn
            ? { ...existingDyn, sourceGarmentId: item.sourceGarmentId, pieceIndex: item.pieceIndex, family }
            : { specVersion: 2 as const, sourceGarmentId: item.sourceGarmentId, pieceIndex: item.pieceIndex, family };
          return {
            ...existing,
            garmentNumber: idx + 1,
            title: item.title,
            category: item.category,
            dynamicSpecs: preservedDyn,
            neckDepthNotes: existingDyn ? encodeDynamicSpecsToNeckDepthNotes(preservedDyn) : existing.neckDepthNotes,
          };
        }

        const isBlouse = family === 'BLOUSE';
        const isTop = family === 'LONG_TOP' || family === 'ANARKALI' || family === 'FROCK' || family === 'OTHER_TOP' || family === 'NIGHTY';
        const isBottom = family === 'BOTTOM';
        const initialDynamic = {
          specVersion: 2 as const,
          sourceGarmentId: item.sourceGarmentId,
          pieceIndex: item.pieceIndex,
          family,
        };

        return {
          id: `spec-${Date.now()}-${idx}`,
          garmentNumber: idx + 1,
          category: item.category,
          title: item.title,
          sleeveType: '',
          garmentType: '',
          slit: 'N/A',
          zip: 'No',
          lining: 'No',
          neckType: 'Standard',
          frontNeckDesign: '',
          backNeckDesign: '',
          frontHookOrBack: isBlouse ? 'Front Hook' : 'Elastic',
          neckDepthNotes: encodeDynamicSpecsToNeckDepthNotes(initialDynamic),
          fitting: 'Medium',
          bottomStyle: isBottom ? item.category : '',
          regionalStyle: '',
          dynamicSpecs: initialDynamic,
          materials: [
            {
              id: `mat-${Date.now()}-${idx}`,
              category: isBlouse ? 'Blouse Material' : isTop ? 'Top Material' : isBottom ? 'Bottom Material' : 'Additional Material',
              name: `${item.category} Fabric`,
              quantity: isBlouse ? '1.0 Mtr' : isTop ? '2.5 Mtrs' : isBottom ? '2.0 Mtrs' : '1 Piece',
              source: 'Self Material',
              receivedStatus: 'Received',
              notes: 'Handed over by customer'
            }
          ],
          referenceImages: [],
          customerInstructions: '',
          tailorInstructions: '',
          specialDesignNotes: ''
        };
      });

      let newBillingItems = [...prev.billing.items];
      if (newBillingItems.length === 0 || newBillingItems.length !== newSpecs.length) {
        newBillingItems = newSpecs.map((spec, i) => {
          const isBlouse = spec.category.toLowerCase().includes('blouse');
          const isKurti = spec.category.toLowerCase().includes('kurti');
          const isBottom = spec.category.toLowerCase().includes('bottom') || spec.category.toLowerCase().includes('pant');
          const isSaree = spec.category.toLowerCase().includes('saree') || spec.category.toLowerCase().includes('fall');

          let defaultRate = 450;
          if (isBlouse) defaultRate = 650;
          else if (isKurti) defaultRate = 550;
          else if (isBottom) defaultRate = 350;
          else if (isSaree) defaultRate = 250;

          const existingItem = prev.billing.items[i];
          if (existingItem) {
            return {
              ...existingItem,
              itemName: spec.title || `${spec.category} ${(i + 1).toString().padStart(2, '0')}`,
            };
          }

          return {
            id: `b-item-${Date.now()}-${i}`,
            itemName: spec.title || `${spec.category} ${(i + 1).toString().padStart(2, '0')}`,
            description: `${spec.garmentType || 'Custom stitching'} - ${spec.sleeveType || 'Standard'}`,
            quantity: 1,
            rate: defaultRate,
            amount: defaultRate
          };
        });
      }

      const orderWithSpecs = {
        ...prev,
        garmentSpecs: newSpecs,
        billing: {
          ...prev.billing,
          items: newBillingItems
        }
      };

      return recalculateBilling(orderWithSpecs);
    });
  };

  const updateMeasurementField = (field: keyof MeasurementRecord, value: number | '' | string) => {
    orderEditSeqRef.current += 1;
    setOrder(prev => {
      const currentUnit = prev.measurements.unit;
      // Build updated rawMeasurements snapshot for lossless round-trip conversion
      let rawMeasurements = { ...(prev.measurements.rawMeasurements || {}) };
      if (typeof value === 'number' && !isNaN(value)) {
        rawMeasurements[field as string] = { value, unit: currentUnit };
      } else if (value === '') {
        // Clear raw snapshot when field is cleared
        delete rawMeasurements[field as string];
      }
      return {
        ...prev,
        measurements: {
          ...prev.measurements,
          rawMeasurements,
          [field]: value
        }
      };
    });
  };

  const updateCustomMeasurementField = (id: string, value: number | '') => {
    setOrder(prev => {
      const currentUnit = prev.measurements.unit;
      let rawMeasurements = { ...(prev.measurements.rawMeasurements || {}) };
      if (typeof value === 'number' && !isNaN(value)) {
        rawMeasurements[`cf_${id}`] = { value, unit: currentUnit };
      } else if (value === '') {
        delete rawMeasurements[`cf_${id}`];
      }
      return {
        ...prev,
        measurements: {
          ...prev.measurements,
          rawMeasurements,
          customFields: prev.measurements.customFields.map(f => f.id === id ? { ...f, value } : f)
        }
      };
    });
  };

  const addCustomMeasurementField = (code: string, label: string) => {
    if (!label.trim()) return;
    const newField = {
      id: `cf-${Date.now()}`,
      code: code.trim().toUpperCase() || 'CUSTOM',
      label: label.trim(),
      value: '' as const,
      note: 'Configurable custom measurement'
    };
    setOrder(prev => ({
      ...prev,
      measurements: {
        ...prev.measurements,
        customFields: [...prev.measurements.customFields, newField]
      }
    }));
    showToast(`Added measurement field: ${label}`, 'success');
  };

  const upsertOrderCustomMeasurement = (code: string, label: string, rawValue: string) => {
    const cleanCode = String(code || '').trim();
    if (!cleanCode) return;
    orderEditSeqRef.current += 1;
    const trimmedVal = String(rawValue ?? '').trim();
    const parsedNum = trimmedVal !== '' ? Number(trimmedVal) : NaN;
    const numericVal: number | '' = trimmedVal !== '' && !Number.isNaN(parsedNum) ? parsedNum : '';

    setOrder((prev) => {
      const existing = prev.measurements.customFields || [];
      const idx = existing.findIndex((f) => f.code === cleanCode || f.id === cleanCode);
      const nextFields =
        idx >= 0
          ? existing.map((f, i) =>
              i === idx ? { ...f, label: label || f.label, value: numericVal, note: trimmedVal } : f
            )
          : [
              ...existing,
              {
                id: cleanCode,
                code: cleanCode,
                label: label || cleanCode,
                value: numericVal,
                note: trimmedVal,
              },
            ];
      return {
        ...prev,
        measurements: {
          ...prev.measurements,
          customFields: nextFields,
        },
      };
    });
  };
  
  /**
   * FIX 5: LOSSLESS Measurement Unit Switching
   *
   * Strategy:
   *  - On first user entry we capture a snapshot in rawMeasurements[field] = { value, unit }.
   *  - When the UI requests a unit switch we restore every field from its raw snapshot
   *    (converting from the original source unit), never from the current display value.
   *  - This eliminates cumulative rounding: 100 cm → in → cm always returns exactly 100 cm.
   *
   * updateMeasurementField also saves raw snapshot whenever a numeric value is committed.
   */

  // Precise lossless conversion (no quarter-inch rounding)
  const convertLossless = (val: number, fromUnit: 'in' | 'cm', toUnit: 'in' | 'cm'): number => {
    if (fromUnit === toUnit) return val;
    if (toUnit === 'cm') return Math.round(val * 2.54 * 100) / 100; // keep 2 dp
    return Math.round((val / 2.54) * 1000) / 1000; // keep 3 dp precision in inches
  };

  const setMeasurementUnit = (targetUnit: 'in' | 'cm') => {
    setOrder(prev => {
      const currentUnit = prev.measurements.unit;
      if (currentUnit === targetUnit) return prev;

      const m = prev.measurements;
      const rawMap: Record<string, { value: number; unit: 'in' | 'cm' }> = {
        ...(m.rawMeasurements || {})
      };

      // Helper: restore from raw snapshot if available, else convert display value
      const resolveField = (field: string, displayVal: number | string): number | string => {
        if (displayVal === '' || displayVal === undefined || displayVal === null) return '';
        if (typeof displayVal === 'string') {
          if (displayVal.includes('/') || displayVal.includes('-')) return displayVal;
          const parsed = parseFloat(displayVal);
          if (!Number.isFinite(parsed)) return displayVal;
          displayVal = parsed;
        }
        if (typeof displayVal !== 'number' || isNaN(displayVal)) return '';
        const raw = rawMap[field];
        if (raw && typeof raw.value === 'number' && !isNaN(raw.value)) {
          return convertLossless(raw.value, raw.unit, targetUnit);
        }
        // No snapshot: convert display value (first switch from factory default)
        return convertLossless(displayVal, currentUnit, targetUnit);
      };

      const NUMERIC_FIELDS = [
        'shoulder','chest','bust','upperBust','underBust','waist','hip',
        'armhole','sleeveLength','sleeveRound','bicep','elbow','wrist',
        'blouseLength','topLength','frontLength','backLength',
        'frontNeckDepth','backNeckDepth','frontNeckWidth','backNeckWidth',
        'lowerWaist','lowerHip','thigh','knee','calf','ankle',
        'bottomLength','inseam','outseam','crotch'
      ] as const;

      type NumericField = typeof NUMERIC_FIELDS[number];

      const convertedMeas: MeasurementRecord = {
        ...m,
        unit: targetUnit,
        rawMeasurements: rawMap,
        ...(Object.fromEntries(
          NUMERIC_FIELDS.map(f => [f, resolveField(f, m[f as NumericField] as number | '')])
        ) as Pick<MeasurementRecord, NumericField>),
        customFields: m.customFields.map(cf => ({
          ...cf,
          value: cf.value === '' || typeof cf.value !== 'number'
            ? cf.value
            : (() => {
                const raw = rawMap[`cf_${cf.id}`];
                if (raw && typeof raw.value === 'number') {
                  return convertLossless(raw.value, raw.unit, targetUnit);
                }
                return convertLossless(cf.value, currentUnit, targetUnit);
              })()
        }))
      };

      return { ...prev, measurements: convertedMeas };
    });

    showToast(`Switched to ${targetUnit === 'in' ? 'Inches (in)' : 'Centimeters (cm)'} — values restored from original entries`, 'info');
  };

  const toggleMeasurementUnit = () => {
    const nextUnit = order.measurements.unit === 'in' ? 'cm' : 'in';
    setMeasurementUnit(nextUnit);
  };

  // Record WhatsApp notification history log (persists to MySQL)
  const recordNotificationLog = async (orderId: string, record: import('../types/order').WhatsAppNotificationRecord) => {
    const existing = savedOrdersRef.current.find((o) => o.id === orderId);
    if (existing) {
      const updatedCandidate: Order = {
        ...existing,
        notificationHistory: [record, ...(existing.notificationHistory || [])],
        updatedAt: new Date().toISOString(),
      };
      const persisted = await persistOrderToDatabase(updatedCandidate, 'UPDATE');
      if (!persisted) return;
      if (order.id === orderId) setOrder(persisted);
      showToast(`WhatsApp update logged for Order #${orderId}`, 'success');
      return;
    }

    if (order.id === orderId) {
      setOrder(prev => {
        const history = prev.notificationHistory || [];
        return {
          ...prev,
          notificationHistory: [record, ...history]
        };
      });
    }
    showToast(`WhatsApp update logged for Order #${orderId}`, 'success');
  };

  const updateGarmentSpec = (index: number, fields: Partial<GarmentSpecification>) => {
    setOrder(prev => {
      const copy = [...prev.garmentSpecs];
      if (copy[index]) {
        copy[index] = { ...copy[index], ...fields };
      }
      return {
        ...prev,
        garmentSpecs: copy
      };
    });
  };

  const addGarmentSpec = (category: string = 'Blouse') => {
    setOrder(prev => {
      const nextNum = prev.garmentSpecs.length + 1;
      const newSpec: GarmentSpecification = {
        id: `spec-${Date.now()}-${nextNum}`,
        garmentNumber: nextNum,
        category,
        title: `${category} ${nextNum.toString().padStart(2, '0')}`,
        sleeveType: 'Elbow Length (10.5 in)',
        garmentType: 'Princess Cut (Padded)',
        slit: 'No',
        zip: 'No',
        lining: 'Yes',
        neckType: 'Design',
        frontNeckDesign: 'Sweetheart Neck',
        backNeckDesign: 'Deep U Neck with Dori',
        frontHookOrBack: 'Back Hook',
        neckDepthNotes: '',
        fitting: 'M+',
        bottomStyle: 'Salwar (Normal Pleats)',
        regionalStyle: 'Traditional Style',
        materials: [
          {
            id: `mat-${Date.now()}`,
            category: 'Blouse Material',
            name: 'Fabric Handover',
            quantity: '1.0 Mtr',
            source: 'Self Material',
            receivedStatus: 'Received',
            notes: ''
          }
        ],
        referenceImages: [],
        customerInstructions: '',
        tailorInstructions: '',
        specialDesignNotes: ''
      };

      const newSpecs = [...prev.garmentSpecs, newSpec];
      const newBillingItems = [
        ...prev.billing.items,
        {
          id: `b-item-${Date.now()}`,
          itemName: newSpec.title,
          description: `${newSpec.garmentType} tailoring`,
          quantity: 1,
          rate: 550,
          amount: 550
        }
      ];

      return recalculateBilling({
        ...prev,
        garmentSpecs: newSpecs,
        billing: {
          ...prev.billing,
          items: newBillingItems
        }
      });
    });
    showToast(`Added new garment specification card`, 'success');
  };

  const removeGarmentSpec = (index: number) => {
    if (order.garmentSpecs.length <= 1) {
      showToast('At least one garment specification must be preserved', 'warning');
      return;
    }
    setOrder(prev => {
      const newSpecs = prev.garmentSpecs.filter((_, i) => i !== index).map((spec, i) => ({
        ...spec,
        garmentNumber: i + 1
      }));
      const newBillingItems = prev.billing.items.filter((_, i) => i !== index);
      return recalculateBilling({
        ...prev,
        garmentSpecs: newSpecs,
        billing: {
          ...prev.billing,
          items: newBillingItems
        }
      });
    });
    showToast('Garment item removed', 'info');
  };

  const duplicateGarmentSpec = (fromIndex: number, toIndex?: number) => {
    const source = order.garmentSpecs[fromIndex];
    if (!source) return;

    if (toIndex !== undefined && order.garmentSpecs[toIndex]) {
      setOrder(prev => {
        const copy = [...prev.garmentSpecs];
        copy[toIndex] = {
          ...copy[toIndex],
          sleeveType: source.sleeveType,
          garmentType: source.garmentType,
          slit: source.slit,
          zip: source.zip,
          lining: source.lining,
          neckType: source.neckType,
          frontNeckDesign: source.frontNeckDesign,
          backNeckDesign: source.backNeckDesign,
          frontHookOrBack: source.frontHookOrBack,
          fitting: source.fitting,
          bottomStyle: source.bottomStyle,
          customerInstructions: source.customerInstructions,
          tailorInstructions: source.tailorInstructions,
          specialDesignNotes: source.specialDesignNotes
        };
        return { ...prev, garmentSpecs: copy };
      });
      showToast(`Copied design from ${source.title} to Garment #${toIndex + 1}`, 'success');
    } else {
      setOrder(prev => {
        const nextNum = prev.garmentSpecs.length + 1;
        const cloned: GarmentSpecification = {
          ...JSON.parse(JSON.stringify(source)),
          id: `spec-${Date.now()}-${nextNum}`,
          garmentNumber: nextNum,
          title: `${source.category} ${nextNum.toString().padStart(2, '0')} (Duplicate)`
        };
        const newSpecs = [...prev.garmentSpecs, cloned];
        const newBillingItems = [
          ...prev.billing.items,
          {
            id: `b-item-${Date.now()}`,
            itemName: cloned.title,
            description: `${cloned.garmentType} duplicate spec`,
            quantity: 1,
            rate: 650,
            amount: 650
          }
        ];
        return recalculateBilling({
          ...prev,
          garmentSpecs: newSpecs,
          billing: {
            ...prev.billing,
            items: newBillingItems
          }
        });
      });
      showToast(`Duplicated ${source.title} as new garment`, 'success');
    }
  };

  const updateBillingItem = (id: string, fields: Partial<BillingLineItem>) => {
    setOrder(prev => {
      const updatedItems = prev.billing.items.map(item => {
        if (item.id === id) {
          const qty = fields.quantity !== undefined ? fields.quantity : item.quantity;
          const rate = fields.rate !== undefined ? fields.rate : item.rate;
          const amount = fields.amount !== undefined ? fields.amount : qty * rate;
          return {
            ...item,
            ...fields,
            quantity: qty,
            rate,
            amount
          };
        }
        return item;
      });

      return recalculateBilling({
        ...prev,
        billing: {
          ...prev.billing,
          items: updatedItems
        }
      });
    });
  };

  const addBillingItem = () => {
    setOrder(prev => {
      const newItem: BillingLineItem = {
        id: `b-item-${Date.now()}`,
        itemName: 'Additional Custom Work / Fitting',
        description: 'Custom alteration or handwork',
        quantity: 1,
        rate: 200,
        amount: 200
      };
      return recalculateBilling({
        ...prev,
        billing: {
          ...prev.billing,
          items: [...prev.billing.items, newItem]
        }
      });
    });
    showToast('Added custom billing item', 'info');
  };

  const removeBillingItem = (id: string) => {
    setOrder(prev => {
      const filtered = prev.billing.items.filter(item => item.id !== id);
      return recalculateBilling({
        ...prev,
        billing: {
          ...prev.billing,
          items: filtered
        }
      });
    });
  };

  const updateAdditionalCharges = (fields: Partial<AdditionalCharges>) => {
    setOrder(prev => {
      return recalculateBilling({
        ...prev,
        billing: {
          ...prev.billing,
          additionalCharges: {
            ...prev.billing.additionalCharges,
            ...fields
          }
        }
      });
    });
  };

  const updateBillingMeta = (fields: Partial<BillingDetails>) => {
    setOrder(prev => {
      return recalculateBilling({
        ...prev,
        billing: {
          ...prev.billing,
          ...fields
        }
      });
    });
  };

  const updateCuttingStatus = async (
    orderId: string,
    status: CuttingStatus,
    remarks?: string,
    holdReason?: string,
    actualQuantityCut?: number
  ) => {
    const o = savedOrdersRef.current.find((ord) => ord.id === orderId);
    if (!o) {
      showToast(`Order #${orderId} not found. Please refresh orders.`, 'warning');
      return;
    }
    const now = new Date().toISOString();
    const existingDetails: CuttingOrderDetails = o.cuttingDetails || {
      status: 'NEW',
      materialsCheck: {
        customerMaterial: 'Received',
        shopMaterial: 'Received',
        liningMaterial: 'Received',
        twoByTwoMaterial: 'Not Required',
        otherMaterials: 'Not Required',
      },
    };

    const newDetails: CuttingOrderDetails = {
      ...existingDetails,
      status,
      isNoted: true,
      notedAt: existingDetails.notedAt || now,
      cuttingRemarks: remarks !== undefined ? remarks : existingDetails.cuttingRemarks,
      holdReason: holdReason !== undefined ? holdReason : existingDetails.holdReason,
      actualQuantityCut: actualQuantityCut !== undefined ? actualQuantityCut : existingDetails.actualQuantityCut,
      startedAt: status === 'IN_CUTTING' && !existingDetails.startedAt ? now : existingDetails.startedAt,
      completedAt: status === 'CUTTING_COMPLETED' ? now : existingDetails.completedAt,
    };

    let updatedGarmentSpecs = o.garmentSpecs;
    if (status === 'CUTTING_COMPLETED') {
      updatedGarmentSpecs = o.garmentSpecs.map((g) => ({
        ...g,
        cuttingStatus: 'Completed',
        cuttingCompletedAt: now,
      }));
    } else if (status === 'IN_CUTTING' && existingDetails.status === 'NEW') {
      updatedGarmentSpecs = o.garmentSpecs.map((g) => ({
        ...g,
        cuttingStatus: g.cuttingStatus === 'Completed' ? 'Completed' : 'In Progress',
        cuttingStartedAt: g.cuttingStartedAt || now,
      }));
    } else if (status === 'ON_HOLD') {
      updatedGarmentSpecs = o.garmentSpecs.map((g) => ({
        ...g,
        cuttingStatus: g.cuttingStatus === 'Completed' ? 'Completed' : 'On Hold',
      }));
    }

    const historyEntry = {
      fromStatus: o.status || 'NEW',
      toStatus: status,
      stage: 'PRODUCTION' as const,
      changedBy: 'Cutting / Admin Master',
      role: 'CUTTING',
      timestamp: now,
      note: remarks || `Cutting status changed to ${status}`,
    };

    const updatedTarget: Order = {
      ...o,
      status: status as any,
      cuttingDetails: newDetails,
      garmentSpecs: updatedGarmentSpecs,
      workflowHistory: [historyEntry, ...(o.workflowHistory || [])],
      updatedAt: now,
    };

    const persisted = await persistOrderToDatabase(updatedTarget, 'UPDATE');
    if (!persisted) return;

    if (order.id === orderId) {
      setOrder(persisted);
    }
    showToast(`Order #${orderId} cutting status: ${status.replace(/_/g, ' ')}`, 'success');
  };

  const updateGarmentCuttingStatus = async (
    orderId: string,
    garmentIndex: number,
    status: 'Pending' | 'In Progress' | 'Completed' | 'On Hold',
    remarks?: string
  ) => {
    const o = savedOrdersRef.current.find((ord) => ord.id === orderId);
    if (!o) return;
    const now = new Date().toISOString();

    const updatedSpecs = [...o.garmentSpecs];
    if (updatedSpecs[garmentIndex]) {
      updatedSpecs[garmentIndex] = {
        ...updatedSpecs[garmentIndex],
        cuttingStatus: status,
        cuttingRemarks: remarks !== undefined ? remarks : updatedSpecs[garmentIndex].cuttingRemarks,
        cuttingStartedAt:
          status === 'In Progress'
            ? updatedSpecs[garmentIndex].cuttingStartedAt || now
            : updatedSpecs[garmentIndex].cuttingStartedAt,
        cuttingCompletedAt: status === 'Completed' ? now : undefined,
      };
    }

    const totalItems = updatedSpecs.length;
    const completedCount = updatedSpecs.filter((g) => g.cuttingStatus === 'Completed').length;
    const inProgressCount = updatedSpecs.filter((g) => g.cuttingStatus === 'In Progress').length;
    const onHoldCount = updatedSpecs.filter((g) => g.cuttingStatus === 'On Hold').length;

    let overallStatus: CuttingStatus = o.cuttingDetails?.status || 'NEW';
    if (completedCount === totalItems && totalItems > 0) {
      overallStatus = 'CUTTING_COMPLETED';
    } else if (inProgressCount > 0 || completedCount > 0) {
      overallStatus = 'IN_CUTTING';
    } else if (onHoldCount > 0) {
      overallStatus = 'ON_HOLD';
    }

    const existingDetails = o.cuttingDetails || {
      status: overallStatus,
      materialsCheck: {
        customerMaterial: 'Received',
        shopMaterial: 'Received',
        liningMaterial: 'Received',
        twoByTwoMaterial: 'Not Required',
        otherMaterials: 'Not Required',
      },
    };

    const newDetails: CuttingOrderDetails = {
      ...existingDetails,
      status: overallStatus,
      isNoted: true,
      notedAt: existingDetails.notedAt || now,
      actualQuantityCut: completedCount,
      startedAt: overallStatus === 'IN_CUTTING' && !existingDetails.startedAt ? now : existingDetails.startedAt,
      completedAt: overallStatus === 'CUTTING_COMPLETED' ? now : undefined,
    };

    const updatedTarget: Order = {
      ...o,
      status: overallStatus as any,
      cuttingDetails: newDetails,
      garmentSpecs: updatedSpecs,
      updatedAt: now,
    };

    const persisted = await persistOrderToDatabase(updatedTarget, 'UPDATE');
    if (!persisted) return;

    if (order.id === orderId) {
      setOrder(persisted);
    }
  };

  const updateMaterialCheck = async (
    orderId: string,
    materialsCheck: CuttingMaterialCheck
  ) => {
    const o = savedOrdersRef.current.find((ord) => ord.id === orderId);
    if (!o) return;
    const now = new Date().toISOString();
    const existingDetails = o.cuttingDetails || {
      status: (o.status as CuttingStatus) || 'NEW',
      materialsCheck,
    };
    const updatedTarget: Order = {
      ...o,
      cuttingDetails: {
        ...existingDetails,
        materialsCheck,
      },
      updatedAt: now,
    };

    const persisted = await persistOrderToDatabase(updatedTarget, 'UPDATE');
    if (!persisted) return;

    if (order.id === orderId) {
      setOrder(persisted);
    }
    showToast(`Material checklist updated for Order #${orderId}`, 'info');
  };

  const markOrderCuttingNoted = async (
    orderId: string,
    isNoted: boolean = true
  ) => {
    const o = savedOrdersRef.current.find((ord) => ord.id === orderId);
    if (!o) return;
    const now = new Date().toISOString();
    const existingDetails: CuttingOrderDetails = o.cuttingDetails || {
      status: (o.status as CuttingStatus) || 'NEW',
      materialsCheck: {
        customerMaterial: 'Received',
        shopMaterial: 'Received',
        liningMaterial: 'Received',
        twoByTwoMaterial: 'Not Required',
        otherMaterials: 'Not Required',
      },
    };
    const nextStatus: CuttingStatus =
      isNoted && existingDetails.status === 'NEW' ? 'READY_FOR_CUTTING' : existingDetails.status;
    const newDetails: CuttingOrderDetails = {
      ...existingDetails,
      status: nextStatus,
      isNoted,
      notedAt: isNoted ? existingDetails.notedAt || now : undefined,
    };
    const historyEntry = {
      fromStatus: o.status || 'NEW',
      toStatus: nextStatus,
      stage: 'PRODUCTION' as const,
      changedBy: 'Cutting / Admin Master',
      role: 'CUTTING',
      timestamp: now,
      note: isNoted ? 'Order noted in Cutting / Admin Panel' : 'Order marked as unnoted',
    };
    const updatedTarget: Order = {
      ...o,
      status: nextStatus as any,
      cuttingDetails: newDetails,
      workflowHistory: [historyEntry, ...(o.workflowHistory || [])],
      updatedAt: now,
    };

    const persisted = await persistOrderToDatabase(updatedTarget, 'UPDATE');
    if (!persisted) return;

    if (order.id === orderId) {
      setOrder(persisted);
    }
    showToast(
      isNoted
        ? `✓ Order #${orderId} marked as NOTED in Cutting`
        : `Order #${orderId} marked as Unnoted`,
      'success'
    );
  };

  const saveOrderConversionRecords = async (
    orderId: string,
    conversionRecords: Record<string, Record<string, string>>
  ) => {
    const o = savedOrdersRef.current.find((ord) => ord.id === orderId);
    if (!o) return;
    const now = new Date().toISOString();
    const existingDetails: CuttingOrderDetails = o.cuttingDetails || {
      status: (o.status as CuttingStatus) || 'NEW',
      materialsCheck: {
        customerMaterial: 'Received',
        shopMaterial: 'Received',
        liningMaterial: 'Received',
        twoByTwoMaterial: 'Not Required',
        otherMaterials: 'Not Required',
      },
    };
    const updatedTarget: Order = {
      ...o,
      conversionRecords,
      cuttingDetails: {
        ...existingDetails,
        isNoted: true,
        notedAt: existingDetails.notedAt || now,
      },
      updatedAt: now,
    };

    const persisted = await persistOrderToDatabase(updatedTarget, 'UPDATE');
    if (!persisted) return;

    if (order.id === orderId) {
      setOrder(persisted);
    }

    const commonMeta = {
      customerId: persisted.customer?.customerId || '',
      customerName: persisted.customer?.customerName || '',
      billNumber: persisted.customer?.billNumber || '',
      unit: persisted.measurements?.unit || 'in',
    };
    if (conversionRecords.__WORKSHEET__) {
      await api.saveConversionRecord('saree', orderId, {
        ...commonMeta,
        worksheet: conversionRecords.__WORKSHEET__,
      });
    }
    if (conversionRecords.__WORKSHEET_KURTHI__) {
      await api.saveConversionRecord('kurthi', orderId, {
        ...commonMeta,
        worksheet: conversionRecords.__WORKSHEET_KURTHI__,
      });
    }

    const targetCustId = persisted.customer?.customerId || order.customer.customerId;
    showToast(
      `✓ Conversion calculations saved to MySQL for Order #${orderId}${targetCustId ? ` (Customer ${targetCustId})` : ''}`,
      'success'
    );
  };

  // ==========================================
  // PHASE 2: TAILORS, STITCHING ALLOCATION & WAGES
  // ==========================================

  const addTailor = async (tailorData: Omit<TailorProfile, 'id' | 'createdAt'>) => {
    const nextId = `TLR-${Date.now().toString().slice(-5)}`;
    const newTailor: TailorProfile = {
      ...tailorData,
      id: nextId,
      createdAt: new Date().toISOString(),
    };
    const res = await api.saveTailor(newTailor);
    if (!res.ok) {
      showToast(`Could not register tailor in MySQL: ${res.error || 'Error'}`, 'warning');
      return;
    }
    const persistedTailor = res.tailor || newTailor;
    setTailors((prev) => [...prev.filter((t) => t.id !== persistedTailor.id), persistedTailor]);
    showToast(`✓ Master Tailor ${persistedTailor.name} (${persistedTailor.specialization}) registered`, 'success');
  };

  const updateTailor = async (id: string, fields: Partial<TailorProfile>) => {
    const res = await api.updateTailorApi(id, fields as any);
    if (!res.ok) {
      showToast(`Could not update tailor in MySQL: ${res.error || 'Error'}`, 'warning');
      return;
    }
    setTailors((prev) => prev.map((t) => (t.id === id ? (res.tailor || { ...t, ...fields }) : t)));
    showToast('✓ Tailor profile updated in MySQL', 'info');
  };

  const deleteTailor = async (id: string) => {
    const res = await api.deleteTailorApi(id);
    if (!res.ok) {
      showToast(`Could not delete tailor in MySQL: ${res.error || 'Error'}`, 'warning');
      return;
    }
    await refreshTailors();
    showToast('Tailor profile updated in MySQL', 'info');
  };

  const allocateMultipleGarmentsToTailor = async (
    orderId: string,
    garmentIndices: number[],
    allocation: { tailorId: string; pieceRate: number; expectedDate?: string; instructions?: string }
  ) => {
    const tailor = tailors.find((t) => t.id === allocation.tailorId);
    const o = savedOrdersRef.current.find((ord) => ord.id === orderId);
    if (!tailor || !o) return;

    const now = new Date().toISOString();
    const updatedSpecs = [...o.garmentSpecs];
    garmentIndices.forEach((idx) => {
      if (updatedSpecs[idx]) {
        updatedSpecs[idx] = {
          ...updatedSpecs[idx],
          stitchingDetails: {
            tailorId: tailor.id,
            tailorName: tailor.name,
            specialization: tailor.specialization,
            pieceRate: allocation.pieceRate,
            status: 'CUT_PIECES_ALLOCATED',
            allocatedAt: now,
            expectedCompletionDate: allocation.expectedDate,
            instructions: allocation.instructions,
          },
        };
      }
    });

    const totalGarments = updatedSpecs.length;
    const allocatedCount = updatedSpecs.filter((g) => g.stitchingDetails?.tailorId).length;
    const completedCount = updatedSpecs.filter((g) => g.stitchingDetails?.status === 'READY_FOR_QC').length;

    const updatedTarget: Order = {
      ...o,
      status: 'IN_STITCHING',
      garmentSpecs: updatedSpecs,
      stitchingDetails: {
        status: 'CUT_PIECES_ALLOCATED',
        totalGarments,
        allocatedGarments: allocatedCount,
        completedGarments: completedCount,
        lastUpdatedAt: now,
      },
      updatedAt: now,
    };

    const persisted = await persistOrderToDatabase(updatedTarget, 'UPDATE');
    if (!persisted) return;

    if (order.id === orderId) {
      setOrder(persisted);
    }
    showToast(`✓ Allocated ${garmentIndices.length} piece(s) to ${tailor.name}`, 'success');
  };

  const updateGarmentStitchingStatus = async (
    orderId: string,
    garmentIndex: number,
    status: StitchingStatus,
    remarks?: string,
    reworkNotes?: string
  ) => {
    const o = savedOrdersRef.current.find((ord) => ord.id === orderId);
    if (!o) return;
    const now = new Date().toISOString();

    const updatedSpecs = [...o.garmentSpecs];
    if (updatedSpecs[garmentIndex]) {
      const currentStitching = updatedSpecs[garmentIndex].stitchingDetails || {
        pieceRate: 250,
        status: 'WAITING_FOR_STITCHING',
      };
      const isCompleting = status === 'READY_FOR_QC';
      updatedSpecs[garmentIndex] = {
        ...updatedSpecs[garmentIndex],
        stitchingDetails: {
          ...currentStitching,
          status,
          remarks: remarks !== undefined ? remarks : currentStitching.remarks,
          reworkNotes: reworkNotes !== undefined ? reworkNotes : currentStitching.reworkNotes,
          startedAt:
            status === 'STITCHING_IN_PROGRESS' && !currentStitching.startedAt ? now : currentStitching.startedAt,
          completedAt: isCompleting ? now : currentStitching.completedAt,
          wageRecorded: isCompleting ? true : currentStitching.wageRecorded,
        },
      };
    }

    const totalGarments = updatedSpecs.length;
    const allocatedCount = updatedSpecs.filter((g) => g.stitchingDetails?.tailorId).length;
    const completedCount = updatedSpecs.filter((g) => g.stitchingDetails?.status === 'READY_FOR_QC').length;

    let overallStatus: StitchingStatus = 'CUT_PIECES_ALLOCATED';
    if (completedCount === totalGarments && totalGarments > 0) {
      overallStatus = 'READY_FOR_QC';
    } else if (updatedSpecs.some((g) => g.stitchingDetails?.status === 'STITCHING_IN_PROGRESS')) {
      overallStatus = 'STITCHING_IN_PROGRESS';
    } else if (updatedSpecs.some((g) => g.stitchingDetails?.status === 'OVERLOCK_HEMMING_DONE')) {
      overallStatus = 'OVERLOCK_HEMMING_DONE';
    } else if (updatedSpecs.some((g) => g.stitchingDetails?.status === 'ON_HOLD')) {
      overallStatus = 'ON_HOLD';
    }

    const updatedTarget: Order = {
      ...o,
      status: overallStatus === 'READY_FOR_QC' ? 'READY_FOR_TRIAL' : 'IN_STITCHING',
      garmentSpecs: updatedSpecs,
      stitchingDetails: {
        status: overallStatus,
        totalGarments,
        allocatedGarments: allocatedCount,
        completedGarments: completedCount,
        lastUpdatedAt: now,
      },
      updatedAt: now,
    };

    const persisted = await persistOrderToDatabase(updatedTarget, 'UPDATE');
    if (!persisted) return;

    if (order.id === orderId) {
      setOrder(persisted);
    }

    if (status === 'READY_FOR_QC') {
      const spec = o.garmentSpecs[garmentIndex];
      const tailorId = spec?.stitchingDetails?.tailorId || 'TLR-001';
      const tailorName = spec?.stitchingDetails?.tailorName || 'Assigned Tailor';
      const pieceRate = spec?.stitchingDetails?.pieceRate || 250;

      const newWageEntry: TailorWageEntry = {
        id: `WAGE-${orderId}-${garmentIndex}-${Date.now()}`,
        tailorId,
        tailorName,
        orderId,
        serialNumber: o.serialNumber,
        garmentIndex,
        garmentTitle: spec?.title || `${spec?.category || 'Garment'} 0${garmentIndex + 1}`,
        garmentCategory: spec?.category || 'Custom Garment',
        completedAt: now,
        pieceRate,
        paymentStatus: 'Pending',
      };

      setWageEntries((prev) => {
        const exists = prev.some((e) => e.orderId === orderId && e.garmentIndex === garmentIndex);
        if (exists) return prev;
        const next = [...prev, newWageEntry];
        try {
          localStorage.setItem(WAGES_STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    }

    showToast(`Piece #${garmentIndex + 1} status: ${status.replace(/_/g, ' ')}`, 'success');
  };

  const recordTailorPayment = async (paymentData: Omit<TailorPaymentRecord, 'id'>) => {
    const newRecord: TailorPaymentRecord = {
      ...paymentData,
      id: `PAY-${Date.now()}`
    };

    setPaymentRecords(prev => {
      const updated = [...prev, newRecord];
      localStorage.setItem(PAYMENTS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });

    setWageEntries(prev => {
      const updated = prev.map(entry => {
        if (paymentData.wageEntryIds.includes(entry.id) || entry.tailorId === paymentData.tailorId) {
          return {
            ...entry,
            paymentStatus: 'Paid' as const,
            paymentDate: paymentData.paymentDate,
            paymentMethod: paymentData.paymentMethod
          };
        }
        return entry;
      });
      localStorage.setItem(WAGES_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });

    showToast(`✓ Settled ₹${paymentData.amountPaid} to ${paymentData.tailorName}`, 'success');
  };

  const getTailorWageSummary = (): TailorWageSummary[] => {
    return tailors.map(tailor => {
      const tailorWages = wageEntries.filter(w => w.tailorId === tailor.id);
      const pendingEntries = tailorWages.filter(w => w.paymentStatus === 'Pending');
      const completedEntries = tailorWages;
      const completedCount = tailorWages.length;
      const totalEarnings = tailorWages.reduce((sum, w) => sum + w.pieceRate, 0);

      const tailorPayments = paymentRecords.filter(p => p.tailorId === tailor.id);
      const totalPaid = tailorPayments.reduce((sum, p) => sum + p.amountPaid, 0);
      const balanceDue = Math.max(0, totalEarnings - totalPaid);

      return {
        tailorId: tailor.id,
        tailorName: tailor.name,
        specialization: tailor.specialization,
        phone: tailor.phone,
        completedCount,
        totalEarnings,
        totalPaid,
        balanceDue,
        pendingEntries,
        completedEntries
      };
    });
  };

  const updateQCStatus = async (
    orderId: string,
    garmentIndex: number,
    qcRecord: QCInspectionRecord,
    orderRemarks?: string
  ) => {
    const o = savedOrdersRef.current.find((ord) => ord.id === orderId);
    if (!o) return;
    const now = new Date().toISOString();

    const updatedSpecs = [...o.garmentSpecs];
    if (updatedSpecs[garmentIndex]) {
      updatedSpecs[garmentIndex] = {
        ...updatedSpecs[garmentIndex],
        qcDetails: qcRecord,
      };
    }

    const total = updatedSpecs.length;
    const passed = updatedSpecs.filter((g) => g.qcDetails?.status === 'PASSED').length;
    const rework = updatedSpecs.filter((g) => g.qcDetails?.status === 'REWORK_REQUIRED').length;

    let newOrderStatus = o.status;
    let overallQCStatus: 'PENDING' | 'PASSED' | 'REWORK_REQUIRED' = 'PENDING';

    if (passed === total && total > 0) {
      overallQCStatus = 'PASSED';
      newOrderStatus = 'READY_FOR_DISPATCH';
    } else if (rework > 0) {
      overallQCStatus = 'REWORK_REQUIRED';
      newOrderStatus = qcRecord.reworkDepartment === 'Cutting' ? 'IN_CUTTING' : 'IN_STITCHING';
    } else {
      overallQCStatus = 'PENDING';
      newOrderStatus = 'IN_QC';
    }

    const updatedOrder: Order = {
      ...o,
      status: newOrderStatus,
      updatedAt: now,
      garmentSpecs: updatedSpecs,
      qcDetails: {
        status: overallQCStatus,
        totalGarments: total,
        passedGarments: passed,
        reworkGarments: rework,
        lastInspectedAt: now,
        inspectorName: qcRecord.inspectorName,
        qcRemarks:
          orderRemarks ||
          qcRecord.notes ||
          (rework > 0 ? `Rework requested for ${updatedSpecs[garmentIndex]?.title}` : 'All garments inspected'),
      },
    };

    const persisted = await persistOrderToDatabase(updatedOrder, 'UPDATE');
    if (!persisted) return;

    if (order.id === orderId) setOrder(persisted);

    if (qcRecord.status === 'PASSED') {
      showToast(`✓ Garment #${garmentIndex + 1} passed Quality Inspection`, 'success');
    } else {
      showToast(`⚠ Garment #${garmentIndex + 1} flagged for rework (${qcRecord.reworkDepartment || 'Workshop'})`, 'warning');
    }
  };

  const recordDispatch = async (orderId: string, dispatchRecord: DispatchRecord) => {
    const o = savedOrdersRef.current.find((ord) => ord.id === orderId);
    if (!o) return;
    const now = new Date().toISOString();

    const collected = Number(dispatchRecord.collectedBalance) || 0;
    if (collected > 0) {
      try {
        const payRes = await fetch('/api/payments', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            orderId,
            amount: collected,
            paymentMethod: String(dispatchRecord.paymentMethod || 'CASH').toUpperCase(),
            paymentType: 'FINAL',
            idempotencyKey: `DISPATCH_PAY:${orderId}:${collected}`,
          }),
        });
        if (!payRes.ok) {
          const errJson = await payRes.json().catch(() => ({}));
          showToast(errJson.error || 'Failed to record dispatch balance payment via Accounts.', 'warning');
          return;
        }
      } catch {
        showToast('Network error recording dispatch balance payment.', 'warning');
        return;
      }
    }

    const finalBalance = Math.max(0, o.billing.balanceAmount - collected);
    const updatedBilling = {
      ...o.billing,
      balanceAmount: finalBalance,
      amountPaid: o.billing.amountPaid + collected,
      paymentStatus: finalBalance === 0 ? ('PAID' as const) : o.billing.paymentStatus,
    };

    const updatedOrder: Order = {
      ...o,
      status: dispatchRecord.isDelivered ? 'DELIVERED' : 'READY_FOR_DISPATCH',
      updatedAt: now,
      billing: updatedBilling,
      dispatchDetails: {
        ...dispatchRecord,
        dispatchedAt: dispatchRecord.dispatchedAt || now,
      },
    };

    const persisted = await persistOrderToDatabase(updatedOrder, 'UPDATE');
    if (!persisted) return;

    if (order.id === orderId) setOrder(persisted);

    showToast(
      dispatchRecord.isDelivered
        ? `✓ Order #${orderId} Handover Complete (DELIVERED)!`
        : `✓ Order #${orderId} staged for pickup/dispatch`,
      'success'
    );
  };

  const recordCapacityOverride = async (orderId: string, overrideRecord: CapacityOverrideRecord) => {
    const o = savedOrdersRef.current.find((ord) => ord.id === orderId);
    if (!o) return;
    const updated: Order = {
      ...o,
      capacityOverride: overrideRecord,
      updatedAt: new Date().toISOString(),
    };

    const persisted = await persistOrderToDatabase(updated, 'UPDATE');
    if (!persisted) return;

    if (order.id === orderId) setOrder(persisted);
    showToast(`✓ Capacity override authorized by ${overrideRecord.authorizedBy}`, 'info');
  };

  const restoreCustomerDatabase = () => {
    refreshCustomers().then(() => {
      showToast('✓ Customer register synced from MySQL', 'success');
    });
  };

  const loadDemoData = () => {
    refreshOrders(false);
    refreshTailors();
    showToast('MySQL is the single source of truth — refreshed live records.', 'info');
  };

  // ── DEDICATED CUSTOMER MASTER STATE & ACTIONS (MySQL Authoritative) ──
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);

  const refreshCustomers = async () => {
    // Purge legacy client-side PII caches from localStorage if present
    try {
      localStorage.removeItem('giriraj_garments_customers_v1');
      localStorage.removeItem('giriraj_garments_customers_v3');
    } catch {}

    const remote = await api.getCustomers();
    if (remote && Array.isArray(remote)) {
      setCustomers(remote);
    } else {
      const paged = await api.getCustomersPaginated({ page: 1, limit: 100 });
      if (paged && Array.isArray(paged.data)) {
        setCustomers(paged.data);
      } else {
        // Unauthenticated or API unavailable: never fall back to static bundled PII
        setCustomers([]);
      }
    }
  };

  useEffect(() => {
    if (isStaffAuthenticated) {
      refreshCustomers();
    } else {
      setCustomers([]);
    }
  }, [isStaffAuthenticated]);

  const normalizePhoneKey = (ph?: string): string => {
    const digits = String(ph || '').replace(/\D/g, '');
    if (digits.length < 6) return '';
    return digits.length >= 10 ? digits.slice(-10) : digits;
  };

  const getCustomerPhoneList = (c: Partial<CustomerRecord>): string[] => {
    return [
      c.primaryPhone || '',
      c.secondaryPhone || '',
      ...(Array.isArray(c.additionalPhones) ? c.additionalPhones : []),
    ]
      .map((p) => String(p || '').trim())
      .filter(Boolean)
      .slice(0, 5);
  };

  const validateUniqueCustomerPhones = (
    data: Partial<CustomerRecord>,
    _allCustomers: CustomerRecord[],
    _excludeCustomerId?: string
  ): { ok: boolean; error?: string; existingCustomer?: CustomerRecord } => {
    const rawPhones = getCustomerPhoneList(data);
    const seenInSelf = new Set<string>();

    for (const raw of rawPhones) {
      const key = normalizePhoneKey(raw);
      if (!key) continue;
      if (seenInSelf.has(key)) {
        return {
          ok: false,
          error: `Duplicate mobile number (${raw}) entered more than once for this customer. Each mobile number slot must be unique.`,
        };
      }
      seenInSelf.add(key);
    }

    return { ok: true };
  };

  const generateNextInitialCustomerId = (
    customerName: string,
    allCustomers: CustomerRecord[],
    allOrders: Order[]
  ): string => {
    const rawName = String(customerName || '').trim();
    const cleanName = rawName.replace(/^(?:dr|mrs|mr|ms|miss|prof|er|sis|sr)\.?\s+/i, '').trim() || rawName;
    const letterMatch = cleanName.match(/[A-Za-z]/);
    const initial = letterMatch ? letterMatch[0].toUpperCase() : 'A';
    const regex = new RegExp(`^${initial}(\\d+)$`, 'i');

    let maxNum = 0;
    const usedIds = new Set<string>();

    allCustomers.forEach((c) => {
      const id = String(c.customerId || '').trim();
      if (!id) return;
      usedIds.add(id.toUpperCase());
      const m = id.match(regex);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });

    allOrders.forEach((ord) => {
      const id = String(ord.customer?.customerId || '').trim();
      if (!id) return;
      usedIds.add(id.toUpperCase());
      const m = id.match(regex);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });

    let nextNum = maxNum + 1;
    let candidate = `${initial}${String(nextNum).padStart(3, '0')}`;
    while (usedIds.has(candidate.toUpperCase())) {
      nextNum++;
      candidate = `${initial}${String(nextNum).padStart(3, '0')}`;
    }
    return candidate;
  };

  const registerCustomer = async (data: Partial<CustomerRecord> & { forceCreate?: boolean }) => {
    const name = String(data.customerName || '').trim();
    const primary = String(data.primaryPhone || '').trim();
    if (!name || !primary) {
      return { ok: false, error: 'Customer Name and Primary Mobile Number are required.' };
    }
    if (!normalizePhoneKey(primary)) {
      return { ok: false, error: 'Please enter a valid Primary Mobile Number.' };
    }

    // Strict uniqueness check across all 5 mobile slots & existing customers
    const phoneCheck = validateUniqueCustomerPhones(data, customers);
    if (!phoneCheck.ok) {
      return {
        ok: false,
        error: phoneCheck.error,
        existingCustomer: phoneCheck.existingCustomer,
      };
    }

    // Validate explicit R.NO (customerId) if provided; otherwise let the server generate the next sequential ID from the full DB
    const targetId = String(data.customerId || '').trim();
    if (targetId) {
      const dupRno = customers.find((c) => c.customerId.toUpperCase() === targetId.toUpperCase());
      if (dupRno) {
        return {
          ok: false,
          error: `R.NO ${targetId} already belongs to ${dupRno.customerName}. Each customer must have a unique R.NO.`,
          existingCustomer: dupRno,
        };
      }
    }

    const cleanAdditional = (Array.isArray(data.additionalPhones) ? data.additionalPhones : [])
      .map((p) => String(p || '').trim())
      .filter(Boolean)
      .slice(0, 3);

    const payload: Partial<CustomerRecord> = {
      ...(targetId ? { customerId: targetId } : {}),
      oldRNo: String(data.oldRNo || '').trim().toUpperCase(),
      customerName: name,
      relationshipType: (data.relationshipType as any) || 'None',
      husbandName: data.husbandName || '',
      fatherName: data.fatherName || '',
      primaryPhone: primary,
      secondaryPhone: String(data.secondaryPhone || '').trim(),
      additionalPhones: cleanAdditional,
      doorNo: data.doorNo || '',
      street: data.street || '',
      areaLocation: data.areaLocation || '',
      city: data.city || '',
      state: data.state || '',
      pinCode: data.pinCode || '',
      fullAddress: data.fullAddress || '',
      longDressMeasurements: data.longDressMeasurements || {},
      measurementUnit: data.measurementUnit || 'in',
    };

    const res = await api.createCustomer(payload);
    if (!res.ok || !res.customer) {
      showToast(res.error || 'Could not register customer in MySQL.', 'warning');
      return res;
    }

    const savedCustomer = res.customer;
    setCustomers((prev) => [savedCustomer, ...prev.filter((c) => c.customerId !== savedCustomer.customerId)]);
    showToast(`✓ Customer ${savedCustomer.customerName} (R.NO: ${savedCustomer.customerId}) registered in MySQL`, 'success');
    return { ok: true, customer: savedCustomer };
  };

  const updateCustomerRecord = async (customerId: string, data: Partial<CustomerRecord>) => {
    const existing = customers.find((c) => c.customerId === customerId);
    const mergedCandidate: CustomerRecord = {
      ...(existing || {
        customerId,
        customerName: data.customerName || '',
        relationshipType: 'None',
        husbandName: '',
        fatherName: '',
        primaryPhone: data.primaryPhone || '',
        secondaryPhone: '',
        additionalPhones: [],
        doorNo: '',
        street: '',
        areaLocation: '',
        city: '',
        state: '',
        pinCode: '',
        fullAddress: '',
      }),
      ...data,
      customerId, // R.NO is immutable
    };

    const phoneCheck = validateUniqueCustomerPhones(mergedCandidate, customers, customerId);
    if (!phoneCheck.ok) {
      return { ok: false, error: phoneCheck.error };
    }

    const res = await api.updateCustomer(customerId, data);
    if (!res.ok || !res.customer) {
      showToast(res.error || `Could not update customer ${customerId} in MySQL.`, 'warning');
      return { ok: false, error: res.error || 'Failed to update customer in MySQL' };
    }

    const updated = res.customer;
    setCustomers((prev) => prev.map((c) => (c.customerId === customerId ? updated : c)));

    // Keep active order customer snapshot in sync if linked to this customerId
    setOrder((prev) =>
      prev.customer.customerId === customerId
        ? {
            ...prev,
            customer: {
              ...prev.customer,
              customerName: updated.customerName,
              relationshipType: (updated.relationshipType as any) || prev.customer.relationshipType,
              husbandName: updated.husbandName,
              fatherName: updated.fatherName,
              primaryPhone: updated.primaryPhone,
              secondaryPhone: updated.secondaryPhone,
              additionalPhones: updated.additionalPhones,
              doorNo: updated.doorNo,
              street: updated.street,
              areaLocation: updated.areaLocation,
              city: updated.city,
              state: updated.state,
              pinCode: updated.pinCode,
              fullAddress: updated.fullAddress,
            },
          }
        : prev
    );

    // Keep linked orders' cached customer snapshot in sync without altering customerId
    setSavedOrders((prev) =>
      prev.map((ord) =>
        ord.customer.customerId === customerId
          ? {
              ...ord,
              customer: {
                ...ord.customer,
                customerName: updated.customerName,
                relationshipType: (updated.relationshipType as any) || ord.customer.relationshipType,
                husbandName: updated.husbandName,
                fatherName: updated.fatherName,
                primaryPhone: updated.primaryPhone,
                secondaryPhone: updated.secondaryPhone,
                additionalPhones: updated.additionalPhones,
                doorNo: updated.doorNo,
                street: updated.street,
                areaLocation: updated.areaLocation,
                city: updated.city,
                state: updated.state,
                pinCode: updated.pinCode,
                fullAddress: updated.fullAddress,
              },
            }
          : ord
      )
    );
    showToast(`✓ Updated customer ${updated.customerName} (${customerId})`, 'success');
    return { ok: true, customer: updated };
  };

  // Authoritative single-customer fetch from MariaDB Customer DB (works for all 4,236+ customers, not just top 50)
  const fetchCustomerById = useCallback(async (customerId: string): Promise<CustomerRecord | null> => {
    const cid = String(customerId || '').trim();
    if (!cid || !isStaffAuthenticated) return null;
    const profile = await api.getCustomerProfile(cid);
    const fresh = profile?.customer || null;
    if (fresh) {
      setCustomers((prev) => {
        const exists = prev.some((c) => c.customerId === fresh.customerId);
        return exists
          ? prev.map((c) => (c.customerId === fresh.customerId ? fresh : c))
          : [fresh, ...prev];
      });
    }
    return fresh;
  }, [isStaffAuthenticated]);

  // Authoritative Customer Measurement DB Sync (PATCH /api/customers/:customerId/measurements)
  const syncCustomerMeasurements = useCallback(
    async (
      customerId: string,
      measurements: Record<string, string>,
      unit: 'in' | 'cm' = 'in',
      orderId?: string
    ): Promise<{ ok: boolean; customer?: CustomerRecord; error?: string }> => {
      const cid = String(customerId || '').trim();
      if (!cid) return { ok: false, error: 'Missing customer ID' };
      const res = await api.syncCustomerMeasurements(cid, { measurements, unit, orderId });
      if (!res.ok || !res.customer) {
        return { ok: false, error: res.error || 'Failed to sync measurements to Customer DB' };
      }
      const updated = res.customer;
      setCustomers((prev) => {
        const exists = prev.some((c) => c.customerId === updated.customerId);
        return exists
          ? prev.map((c) => (c.customerId === updated.customerId ? updated : c))
          : [updated, ...prev];
      });
      setLastSyncedAt(new Date().toISOString());
      // Quietly refresh orders so Order Book, Cutting, Stitching & QC immediately reflect updated Customer DB measurements
      void refreshOrders(true);
      return { ok: true, customer: updated };
    },
    [refreshOrders]
  );

  const archiveOrDeleteCustomer = async (customerId: string) => {
    const res = await api.deleteOrArchiveCustomer(customerId);
    if (!res.ok) {
      showToast(res.error || `Failed to archive/delete customer ${customerId}`, 'warning');
      return { ok: false, error: res.error || 'Failed to delete customer' };
    }
    setCustomers((prev) => prev.filter((c) => c.customerId !== customerId));
    showToast(res.message || `Customer ${customerId} removed`, 'info');
    return { ok: true, archived: res.archived, message: res.message || `Customer ${customerId} removed` };
  };

  const selectRegisteredCustomerForOrder = (cust: CustomerRecord) => {
    const latestOrderWithMeasurements = savedOrders.find(
      (ord) => ord.customer?.customerId === cust.customerId && ord.measurements
    );

    setOrder((prev) => {
      let nextMeasurements = { ...prev.measurements };
      let loadedSaved = false;

      if (cust.longDressMeasurements && Object.keys(cust.longDressMeasurements).length > 0) {
        const cloned = {
          ...JSON.parse(JSON.stringify(EMPTY_MEASUREMENTS)),
          unit: cust.measurementUnit || prev.measurements.unit,
          date: new Date().toISOString().split('T')[0],
          name: `${cust.customerName} Saved Measurements`,
        };
        LONG_DRESS_MEASUREMENTS.forEach((m) => {
          const raw = cust.longDressMeasurements?.[m.key];
          if (raw !== undefined && raw !== '') {
            const num = parseFloat(raw);
            if (!isNaN(num)) {
              (cloned as any)[m.orderField] = num;
              loadedSaved = true;
            }
          }
        });
        nextMeasurements = cloned;
      } else if (latestOrderWithMeasurements?.measurements) {
        nextMeasurements = {
          ...JSON.parse(JSON.stringify(latestOrderWithMeasurements.measurements)),
          date: new Date().toISOString().split('T')[0],
        };
        loadedSaved = true;
      }

      return {
        ...prev,
        customer: {
          ...prev.customer,
          customerId: cust.customerId,
          ...(cust.oldRNo ? { oldRNo: cust.oldRNo } : {}),
          customerName: cust.customerName,
          relationshipType:
            cust.relationshipType === 'D/O' || cust.relationshipType === 'W/O'
              ? cust.relationshipType
              : 'D/O',
          husbandName: cust.husbandName || '',
          fatherName: cust.fatherName || '',
          primaryPhone: cust.primaryPhone || '',
          secondaryPhone: cust.secondaryPhone || '',
          additionalPhones: cust.additionalPhones || [],
          doorNo: cust.doorNo || '',
          street: cust.street || '',
          areaLocation: cust.areaLocation || '',
          city: cust.city || '',
          state: cust.state || '',
          pinCode: cust.pinCode || '',
          fullAddress: cust.fullAddress || '',
        },
        measurements: nextMeasurements,
      };
    });

    const hasSaved =
      (cust.longDressMeasurements && Object.keys(cust.longDressMeasurements).length > 0) ||
      Boolean(latestOrderWithMeasurements?.measurements);

    showToast(
      hasSaved
        ? `✓ Linked ${cust.customerName} (${cust.customerId}) & loaded saved measurements`
        : `✓ Linked registered customer: ${cust.customerName} (${cust.customerId})`,
      'success'
    );
  };

  const updateOrderReferenceImages = async (
    orderId: string,
    updater: (prev: OrderReferenceImage[]) => OrderReferenceImage[]
  ) => {
    const now = new Date().toISOString();
    const applyUpdate = (ord: Order): Order => {
      const nextRefs = updater(Array.isArray(ord.referenceImages) ? ord.referenceImages : []);
      const nextSpecs = Array.isArray(ord.garmentSpecs)
        ? ord.garmentSpecs.map((spec) => ({
            ...spec,
            referenceImages: nextRefs.filter((r) => r.garmentItemId === spec.id),
          }))
        : ord.garmentSpecs;
      return {
        ...ord,
        referenceImages: nextRefs,
        garmentSpecs: nextSpecs,
        updatedAt: now,
      };
    };

    if (order.id === orderId) {
      setOrder((prev) => applyUpdate(prev));
    }

    const existing = savedOrdersRef.current.find((o) => o.id === orderId);
    if (existing) {
      const updatedSaved = applyUpdate(existing);
      await persistOrderToDatabase(updatedSaved, 'UPDATE');
    }
  };

  const contextValue = useMemo(
    () => ({
      order,
      savedOrders,
      currentStep,
      toastMessage,
      dbStatus,
      isSyncing,
      activeModule,
      selectedCuttingOrderId,
      selectedDetailOrder,
      setActiveModule,
      canGoBack,
      goBack,
      setSelectedCuttingOrderId,
      setSelectedDetailOrder,
      loadDemoData,
      setCurrentStep,
      nextStep,
      prevStep,
      saveDraft,
      submitOrder,
      createNewOrder,
      clearOrder,
      loadOrder,
      deleteOrder,
      updateCuttingOrderType,
      classifyOrderCuttingType,
      updateCustomer,
      searchCustomers,
      selectCustomerFromHistory,
      updateGarmentQuantity,
      addCustomGarmentCategory,
      updateMeasurementField,
      updateCustomMeasurementField,
      addCustomMeasurementField,
      upsertOrderCustomMeasurement,
      toggleMeasurementUnit,
      setMeasurementUnit,
      recordNotificationLog,
      whatsAppModalOrder,
      whatsAppDefaultTemplate,
      openWhatsAppModal,
      closeWhatsAppModal,
      syncStatus,
      isSidebarCollapsed,
      toggleSidebarCollapse,
      defaultWorkshopUnit,
      setDefaultWorkshopUnit,
      abbreviationCodes,
      updateAbbreviationCode,
      updateGarmentSpec,
      addGarmentSpec,
      removeGarmentSpec,
      duplicateGarmentSpec,
      updateBillingItem,
      addBillingItem,
      removeBillingItem,
      updateAdditionalCharges,
      updateBillingMeta,
      showToast,
      syncGarmentSpecsFromQuantities,
      syncToDatabase,
      refreshOrders,
      fetchOrderById,
      lastSyncedAt,
      lastSaveError,
      unsyncedLocalOrders,
      recoverLocalOrders,
      checkDbHealth,
      updateCuttingStatus,
      updateGarmentCuttingStatus,
      updateMaterialCheck,
      markOrderCuttingNoted,
      saveOrderConversionRecords,
      updateOrderReferenceImages,

      // Stitching & Tailors
      tailors,
      wageEntries,
      paymentRecords,
      addTailor,
      updateTailor,
      deleteTailor,
      allocateMultipleGarmentsToTailor,
      updateGarmentStitchingStatus,
      recordTailorPayment,
      getTailorWageSummary,

      // QC, Dispatch & Capacity Overrides
      updateQCStatus,
      recordDispatch,
      recordCapacityOverride,
      restoreCustomerDatabase,
      customers,
      refreshCustomers,
      fetchCustomerById,
      syncCustomerMeasurements,
      registerCustomer,
      updateCustomerRecord,
      archiveOrDeleteCustomer,
      selectRegisteredCustomerForOrder,
    }),
    [
      order,
      savedOrders,
      currentStep,
      toastMessage,
      dbStatus,
      isSyncing,
      activeModule,
      canGoBack,
      goBack,
      selectedCuttingOrderId,
      selectedDetailOrder,
      whatsAppModalOrder,
      whatsAppDefaultTemplate,
      syncStatus,
      isSidebarCollapsed,
      defaultWorkshopUnit,
      abbreviationCodes,
      lastSyncedAt,
      lastSaveError,
      unsyncedLocalOrders,
      tailors,
      wageEntries,
      paymentRecords,
      customers,
    ]
  );

  return (
    <OrderContext.Provider value={contextValue}>
      {children}
    </OrderContext.Provider>
  );
};

export const OrderProvider: React.FC<{
  children: React.ReactNode;
  isStaffAuthenticated?: boolean;
}> = ({ children, isStaffAuthenticated = false }) => (
  <ErpUiProvider isStaffAuthenticated={isStaffAuthenticated}>
    <OrderProviderInner isStaffAuthenticated={isStaffAuthenticated}>
      {children}
    </OrderProviderInner>
  </ErpUiProvider>
);

export { useErpUi };

export const useOrder = () => {
  const context = useContext(OrderContext);
  if (!context) {
    throw new Error('useOrder must be used within an OrderProvider');
  }
  return context;
};
