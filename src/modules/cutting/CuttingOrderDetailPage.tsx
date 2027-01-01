import React, { useState, useEffect } from 'react';
import { Order, CuttingOrderType, CuttingStatus, MaterialCheckStatus, GarmentSpecification } from '../../types/order';
import { OrderTypeBadge } from '../../components/OrderTypeBadge';
import { OrderSummaryStrip } from '../../components/OrderSummaryStrip';
import { useOrder } from '../../context/OrderContext';
import { api } from '../../services/api';
import { shopApi } from '../../services/shopApi';
import { CuttingWorksheetPrint } from './CuttingWorksheetPrint';
import { OrderMaterialPanel } from '../inventory/OrderMaterialPanel';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import {
  MAIN_BODY_MEASUREMENTS,
  TOP_TYPE_REFERENCES,
  SLEEVE_CATEGORY_REFERENCES,
  resolveSavedMeasurementValue,
} from '../../data/longDressMeasurements';
import {
  buildDynamicMeasurementPlan,
  getGarmentSpecificMeasurementChips,
} from '../../data/dynamicMeasurementEngine';
import {
  DRESS_CONVERSION_RULES,
  resolveMeasurementByCode,
} from '../../data/dressConversionRules';
import {
  buildCustomerOrderDetailsHTML,
  printCustomerAndOrderDetails,
} from '../../components/print/CustomerOrderDetailsPrint';
import {
  CustomerMeasurementPrintModal,
  printCustomerMeasurementChart,
  printBlankMeasurementForm,
  extractMeasurementPrintInput,
} from '../../components/print/CustomerMeasurementPrint';
import {
  buildGarmentConversionHTML,
  printGarmentConversionSheet,
  printKurthiConversionOnlyA4,
  printStitchingConversionSlip4x6,
} from '../../components/print/GarmentConversionPrint';
import {
  buildBookingFormHTML,
  printCustomerBookingForm,
  printBlankBookingForm,
} from '../../components/CustomerBookingFormPrint';
import {
  buildCustomerOrderIntakeA4HTML,
  printCustomerOrderIntakeA4,
} from '../../components/print/CustomerOrderIntakePrint';
import { StatusChangeConfirmationModal } from '../../components/StatusChangeConfirmationModal';
import { OrderReferenceImageSection } from '../../components/OrderReferenceImageSection';
import { getGarmentSpecBadges } from '../../data/garmentSpecifications';
import { decodeShopOrderNotes } from '../../components/print/OrderIntakeThreeFoldPrint';
import {
  ArrowLeft,
  Scissors,
  Printer,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Phone,
  User,
  PauseCircle,
  Play,
  Layers,
  MapPin,
  Clock,
  MessageSquare,
  Eye,
  Save,
  Bell,
  Check,
  FileText,
  X,
  Trash2,
} from 'lucide-react';

interface CuttingOrderDetailPageProps {
  order: Order;
  onBack: () => void;
}

export const CuttingOrderDetailPage: React.FC<CuttingOrderDetailPageProps> = ({ order, onBack }) => {
  const { 
    customers,
    savedOrders,
    fetchCustomerById,
    updateCustomerRecord,
    updateCuttingStatus, 
    updateGarmentCuttingStatus, 
    updateMaterialCheck,
    markOrderCuttingNoted,
    saveOrderConversionRecords,
    updateOrderReferenceImages,
    classifyOrderCuttingType,
    deleteOrder,
  } = useOrder();

  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [selectedPrintGarmentIndex, setSelectedPrintGarmentIndex] = useState<number | 'ALL'>('ALL');
  const [showHoldDialog, setShowHoldDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [holdReasonInput, setHoldReasonInput] = useState(order.cuttingDetails?.holdReason || '');
  const [masterRemarks, setMasterRemarks] = useState(order.cuttingDetails?.cuttingRemarks || '');
  const [remarksSaved, setRemarksSaved] = useState(false);

  // Automatic Workspace Routing derived strictly from persisted order.cuttingOrderType (never manually toggled in normal workflow)
  const resolvedOrderType: CuttingOrderType | null =
    order.cuttingOrderType === 'BLOUSE' || order.cuttingOrderType === 'KURTHI'
      ? order.cuttingOrderType
      : null;

  // Controlled historical classification & reclassification states
  const [historicalChoice, setHistoricalChoice] = useState<CuttingOrderType | null>(null);
  const [historicalReason, setHistoricalReason] = useState('');
  const [isClassifyingOrder, setIsClassifyingOrder] = useState(false);
  const [showReclassifyModal, setShowReclassifyModal] = useState(false);
  const [reclassifyTarget, setReclassifyTarget] = useState<CuttingOrderType>('BLOUSE');
  const [reclassifyReason, setReclassifyReason] = useState('');
  const [reclassifyConfirmed, setReclassifyConfirmed] = useState(false);

  // Printout Preview Modals (Printout 1 Intake A4, Printout 1 Original 3-Fold, Printout 2, Printout 3)
  const [previewPrintoutType, setPreviewPrintoutType] = useState<'PRINTOUT_1_INTAKE' | 'PRINTOUT_1' | 'PRINTOUT_3' | null>(null);
  const [isMeasurementPreviewOpen, setIsMeasurementPreviewOpen] = useState(false);
  const conversionSectionTab: 'BLOUSE' | 'KURTHI' = resolvedOrderType || 'BLOUSE';
  const [includeRefInPrint, setIncludeRefInPrint] = useState(false);

  const linkedCustomer =
    customers.find((c) => c.customerId === order.customer.customerId) || null;

  const [localMeasurements, setLocalMeasurements] = useState<Record<string, string>>({});
  const [isSavingMeasurements, setIsSavingMeasurements] = useState(false);
  const [savedDbStatus, setSavedDbStatus] = useState<string | null>(null);

  // Always hydrate live permanent measurements from Customer DB (`customer_measurements`)
  // for ANY customer ID (works across all 4,236+ customers, not just top 50)
  React.useEffect(() => {
    setLocalMeasurements({});
    setSavedDbStatus(null);
    const cid = String(order.customer.customerId || '').trim();
    if (cid) {
      void fetchCustomerById(cid);
    }
  }, [order.id, order.customer.customerId, fetchCustomerById]);
  const customerDict: Record<string, string> = React.useMemo(() => {
    const merged: Record<string, string> = {};
    const cid = String(order.customer.customerId || '').trim();
    if (cid && Array.isArray(savedOrders)) {
      const siblingOrders = savedOrders
        .filter((o) => o.id !== order.id && String(o.customer?.customerId || '').trim() === cid)
        .sort((a, b) => new Date(a.updatedAt || a.createdAt || 0).getTime() - new Date(b.updatedAt || b.createdAt || 0).getTime());
      for (const sib of siblingOrders) {
        const sm = sib.measurements;
        if (!sm) continue;
        for (const def of MAIN_BODY_MEASUREMENTS) {
          const val = (sm as any)[def.orderField];
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            merged[def.key] = String(val).trim();
          }
        }
        if (Array.isArray(sm.customFields)) {
          for (const cf of sm.customFields) {
            const k = String(cf.id || cf.code || '').trim();
            if (!k || /^cf-\d+$/i.test(k)) continue;
            const v =
              cf.note !== undefined && String(cf.note).trim() !== ''
                ? String(cf.note).trim()
                : cf.value !== undefined && String(cf.value).trim() !== ''
                  ? String(cf.value).trim()
                  : '';
            if (v) merged[k] = v;
          }
        }
      }
    }
    const master = linkedCustomer?.longDressMeasurements || {};
    for (const [k, v] of Object.entries(master)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        merged[k] = String(v).trim();
      }
    }
    for (const [k, v] of Object.entries(localMeasurements)) {
      if (v !== undefined && v !== null) {
        if (String(v).trim() === '') {
          delete merged[k];
        } else {
          merged[k] = String(v).trim();
        }
      }
    }
    return merged;
  }, [order.id, order.customer.customerId, savedOrders, linkedCustomer?.longDressMeasurements, localMeasurements]);
  // Manual worksheet boxes must start blank for every order (never inherited from a previous order's conversionWorksheet)
  const savedCustomerWorksheet: Record<string, string> = {};
  const unit = order.measurements.unit || 'in';

  // Helper to safely evaluate a working box arithmetic expression like "15/2", "20 + 1", "36.5" into a clean decimal string
  const evaluateWorkingExpr = (raw?: string): string => {
    const str = String(raw || '').trim();
    if (!str) return '';
    if (!/^[0-9./+\-*\s]+$/.test(str)) return '';
    // Avoid trailing operator like "20+" or "15/"
    if (/[./+\-*]\s*$/.test(str)) return '';
    try {
      // Safe arithmetic evaluation over digits and +-*/. only
      const tokens = str.replace(/\s+/g, '');
      if (!tokens) return '';
      // Split by + and - keeping operators
      const addParts = tokens.split(/(?=[+-])|(?<=[+-])/);
      let total = 0;
      let currentOp = '+';
      for (const part of addParts) {
        if (part === '+' || part === '-') {
          currentOp = part;
          continue;
        }
        // Handle * and /
        const mulParts = part.split(/([*/])/);
        let subVal = parseFloat(mulParts[0]);
        if (isNaN(subVal)) return '';
        for (let i = 1; i < mulParts.length; i += 2) {
          const op = mulParts[i];
          const nextNum = parseFloat(mulParts[i + 1]);
          if (isNaN(nextNum)) return '';
          if (op === '*') subVal *= nextNum;
          else if (op === '/') {
            if (nextNum === 0) return '';
            subVal /= nextNum;
          }
        }
        if (currentOp === '+') total += subVal;
        else total -= subVal;
      }
      if (!isFinite(total)) return '';
      return String(Math.round(total * 100) / 100);
    } catch {
      return '';
    }
  };

  const getOrderCustomFieldVal = (keys: string[]): string => {
    const cfs = order.measurements?.customFields;
    if (!Array.isArray(cfs) || cfs.length === 0) return '';
    for (const key of keys) {
      const found = cfs.find((f) => f.code === key || f.id === key);
      if (found) {
        const val =
          found.note !== undefined && found.note !== ''
            ? String(found.note)
            : found.value !== '' && found.value !== undefined
              ? String(found.value)
              : '';
        if (val) return val;
      }
    }
    return '';
  };

  const getSavedSleeve = (sKey: string, legacy: string): string =>
    getOrderCustomFieldVal([sKey, legacy]) ||
    resolveSavedMeasurementValue(order.measurements as any, sKey, [legacy]) ||
    resolveSavedMeasurementValue(customerDict, sKey, [legacy]);

  const parseSlashMeasurement = (raw?: string): { num: string; den: string } => {
    const s = String(raw || '').trim();
    if (!s) return { num: '', den: '' };
    if (s.includes('/')) {
      const [n, d] = s.split('/', 2);
      return { num: (n || '').trim(), den: (d || '').trim() };
    }
    return { num: '', den: s };
  };

  const addHalfToDenominator = (raw?: string): string => {
    const { den } = parseSlashMeasurement(raw);
    const n = parseFloat(den);
    if (!Number.isFinite(n)) return '';
    return String(Math.round((n + 0.5) * 100) / 100);
  };

  const combineSleeveConverted = (rightVal?: string, leftVal?: string): string => {
    const { num } = parseSlashMeasurement(rightVal);
    const den = String(leftVal || '').trim();
    if (num && den) return `${num}/${den}`;
    if (den) return den;
    if (num) return num;
    return '';
  };

  const frontNeckVal =
    (order.measurements.frontNeckDepth !== undefined && order.measurements.frontNeckDepth !== ''
      ? String(order.measurements.frontNeckDepth)
      : '') || resolveSavedMeasurementValue(customerDict, 'frontNeckHeight', ['frontNeckDepth', 'frontNeckHeight', '20', '21', '22']);
  const backNeckVal =
    (order.measurements.backNeckDepth !== undefined && order.measurements.backNeckDepth !== ''
      ? String(order.measurements.backNeckDepth)
      : '') || resolveSavedMeasurementValue(customerDict, 'backNeckHeight', ['backNeckDepth', 'backNeckHeight', '21', '22', '23']);
  const defaultNeckRatio =
    frontNeckVal && backNeckVal ? `${frontNeckVal}/${backNeckVal}` : frontNeckVal || backNeckVal || '';

  const armholeVal =
    (order.measurements.armhole !== undefined && order.measurements.armhole !== ''
      ? String(order.measurements.armhole)
      : '') || resolveSavedMeasurementValue(customerDict, 'armhole', ['armHole', 'armhole', '20', '18']);

  // Resolve defaults from customer data (Blouse Height 08, Armhole 20 -> Calc 2/3, S1-S5, Front Neck FN & Back Neck BN)
  const customerExistingDefaults: Record<string, string> = {
    ah_work_box: armholeVal,
    main_bh:
      (order.measurements.blouseLength !== undefined && order.measurements.blouseLength !== ''
        ? String(order.measurements.blouseLength)
        : '') || resolveSavedMeasurementValue(customerDict, 'blouseHeight', ['blouseLength', 'blouseHeight', '08']),
    right_note_box: frontNeckVal,
    neck_entry_box: backNeckVal,
    bh_sub1: getSavedSleeve('S1', 'SL1'),
    bh_sub2: getSavedSleeve('S2', 'SL2'),
    bh_sub3: getSavedSleeve('S3', 'SL3'),
    bh_sub4: getSavedSleeve('S4', 'SL4'),
    bh_sub5: getSavedSleeve('S5', 'SL5'),
    kurthi_top_gt:
      getOrderCustomFieldVal(['garment_height:top_gagra_top', 'T1']) ||
      resolveSavedMeasurementValue(customerDict, 'garment_height:top_gagra_top', ['T1', '11', '09', '9', '08', '8']),
    kurthi_top_st:
      getOrderCustomFieldVal(['garment_height:top_skirt_top', 'T2']) ||
      resolveSavedMeasurementValue(customerDict, 'garment_height:top_skirt_top', ['T2', '12', '10', '09', '9']),
    kurthi_top_jt:
      getOrderCustomFieldVal(['garment_height:top_jean_top', 'T3']) ||
      resolveSavedMeasurementValue(customerDict, 'garment_height:top_jean_top', ['T3', '13', '11', '10']),
    kurthi_top_kt:
      getOrderCustomFieldVal(['garment_height:top_kurti', 'T4']) ||
      resolveSavedMeasurementValue(customerDict, 'garment_height:top_kurti', ['T4', '14', '12', '11']),
    kurthi_top_sht:
      getOrderCustomFieldVal(['garment_height:top_short_top', 'T5']) ||
      resolveSavedMeasurementValue(customerDict, 'garment_height:top_short_top', ['T5', '15', '13', '12']),
    kurthi_top_lt:
      getOrderCustomFieldVal(['garment_height:top_long_top', 'T6']) ||
      resolveSavedMeasurementValue(customerDict, 'garment_height:top_long_top', ['T6', '16', '14', '13']),
    kurthi_top_af:
      getOrderCustomFieldVal(['garment_height:top_anarkali', 'garment_height:top_frock', 'T7']) ||
      resolveSavedMeasurementValue(customerDict, 'garment_height:top_anarkali', ['garment_height:top_frock', 'T7', '17', '15', '14']),
    kurthi_top_fh:
      getOrderCustomFieldVal(['garment_height:top_nighty', 'bodyHeight']) ||
      (order.measurements.topLength !== undefined && order.measurements.topLength !== ''
        ? String(order.measurements.topLength)
        : '') ||
      resolveSavedMeasurementValue(customerDict, 'garment_height:top_nighty', ['bodyHeight', 'length', 'topLength', '18', '16']),
    kurthi_top_s1: getSavedSleeve('S1', 'SL1'),
    kurthi_top_s2: getSavedSleeve('S2', 'SL2'),
    kurthi_top_s3: getSavedSleeve('S3', 'SL3'),
    kurthi_top_s4: getSavedSleeve('S4', 'SL4'),
    kurthi_top_s5: getSavedSleeve('S5', 'SL5'),
    kurthi_front_neck: frontNeckVal,
    kurthi_back_neck: backNeckVal,
  };

  const isKurthiMode = resolvedOrderType === 'KURTHI';
  const activeWorksheetKey = isKurthiMode ? '__WORKSHEET_KURTHI__' : '__WORKSHEET__';

  // Track fields manually edited in this session per tab so auto-fill always reflects live measurements unless overridden
  const [manualOverridesByTab, setManualOverridesByTab] = useState<
    Record<'BLOUSE' | 'KURTHI', Record<string, boolean>>
  >({ BLOUSE: {}, KURTHI: {} });
  const manualOverrides = manualOverridesByTab[conversionSectionTab];

  // Auto-derive main_fc, main_fh, main_sh, main_ah, main_bh; for Blouse also auto-fill sleeves (Kurthi uses manual sleeve mode)
  const computeAutoMainFields = (
    ws: Record<string, string>,
    overrides: Record<string, boolean> = manualOverrides,
    kurthiMode: boolean = isKurthiMode
  ): Record<string, string> => {
    const fcAuto =
      evaluateWorkingExpr(ws.fc_box3) ||
      (!kurthiMode ? evaluateWorkingExpr(ws.fc_box2) : '') ||
      evaluateWorkingExpr(ws.fc_box1);
    const fhAuto =
      evaluateWorkingExpr(ws.fh_box3) ||
      (!kurthiMode ? evaluateWorkingExpr(ws.fh_box2) : '') ||
      evaluateWorkingExpr(ws.fh_box1);
    const shAuto = evaluateWorkingExpr(ws.left_work_box);
    const mainSh = overrides.main_sh
      ? (ws.main_sh ?? '')
      : (shAuto || (ws.left_work_box ? ws.main_sh || '' : ''));

    const resolveSleeve = (idx: 1 | 2 | 3 | 4 | 5) => {
      const subKey = `bh_sub${idx}`;
      const midKey = `mid_box${idx}`;
      const mainKey = `main_s${idx}`;

      if (kurthiMode) {
        return {
          subVal: ws[subKey] ?? '',
          midVal: ws[midKey] ?? '',
          mainVal: ws[mainKey] ?? '',
        };
      }

      const measVal = customerExistingDefaults[subKey] || '';
      const subVal = overrides[subKey] ? (ws[subKey] ?? '') : (measVal || ws[subKey] || '');

      const autoMid = addHalfToDenominator(subVal);
      const midVal = overrides[midKey] ? (ws[midKey] ?? '') : (autoMid || ws[midKey] || '');

      const autoMain = combineSleeveConverted(subVal, midVal);
      const mainVal = overrides[mainKey] ? (ws[mainKey] ?? '') : (autoMain || ws[mainKey] || '');

      return { subVal, midVal, mainVal };
    };

    const s1 = resolveSleeve(1);
    const s2 = resolveSleeve(2);
    const s3 = resolveSleeve(3);
    const s4 = resolveSleeve(4);
    const s5 = resolveSleeve(5);

    const bhAuto = customerExistingDefaults.main_bh || '';
    const mainBh = overrides.main_bh ? (ws.main_bh ?? '') : (bhAuto || ws.main_bh || '');

    const frontNeckAuto = customerExistingDefaults.right_note_box || '';
    const frontNeckEntry = overrides.right_note_box ? (ws.right_note_box ?? '') : (frontNeckAuto || ws.right_note_box || '');

    const neckAuto = customerExistingDefaults.neck_entry_box || '';
    const neckEntry = overrides.neck_entry_box ? (ws.neck_entry_box ?? '') : (neckAuto || ws.neck_entry_box || '');

    const ahWorkAuto = customerExistingDefaults.ah_work_box || '';
    const ahWorkBox = overrides.ah_work_box ? (ws.ah_work_box ?? '') : (ahWorkAuto || ws.ah_work_box || '');

    const kurthiTopKeys = [
      'kurthi_top_gt',
      'kurthi_top_st',
      'kurthi_top_jt',
      'kurthi_top_kt',
      'kurthi_top_sht',
      'kurthi_top_lt',
      'kurthi_top_af',
      'kurthi_top_fh',
      'kurthi_top_s1',
      'kurthi_top_s2',
      'kurthi_top_s3',
      'kurthi_top_s4',
      'kurthi_top_s5',
      'kurthi_front_neck',
      'kurthi_back_neck',
    ] as const;
    const kurthiAutoMap: Record<string, string> = {};
    if (kurthiMode) {
      kurthiTopKeys.forEach((k) => {
        const autoVal = customerExistingDefaults[k] || '';
        kurthiAutoMap[k] = overrides[k] ? (ws[k] ?? '') : (autoVal || ws[k] || '');
      });

      const addTwoToNumericValue = (raw?: string): string => {
        const s = String(raw || '').trim();
        if (!s) return '';
        const base = s.includes('/') ? s.split('/', 2)[0].trim() : s;
        if (!base) return '';
        const num = parseFloat(base);
        if (!Number.isFinite(num)) return base;
        return Number((num + 2).toFixed(2)).toString();
      };

      // Heights (GT..FH): convert actual height with +2
      (['gt', 'st', 'jt', 'kt', 'sht', 'lt', 'af', 'fh'] as const).forEach((suffix) => {
        const converted = addTwoToNumericValue(kurthiAutoMap[`kurthi_top_${suffix}`]);
        const convKey = `kurthi_conv_${suffix}`;
        kurthiAutoMap[convKey] = overrides[convKey] ? (ws[convKey] ?? '') : (converted || ws[convKey] || '');
      });

      // Sleeves (S1..S5): numerator = +2 converted measurement, denominator = top-left vertical box (mid_box1..mid_box5)
      // Bottom-left 3+2 sleeves (bh_sub1..bh_sub5): numerator = raw sleeve measurement, denominator = top-left vertical box (mid_box1..mid_box5)
      (['s1', 's2', 's3', 's4', 's5'] as const).forEach((suffix, i) => {
        const src = String(kurthiAutoMap[`kurthi_top_${suffix}`] || '').trim();
        const rawNum = src.includes('/') ? src.split('/', 2)[0].trim() : src;
        const convertedNum = addTwoToNumericValue(src);
        const topLeftDen = String(ws[`mid_box${i + 1}`] || '').trim();

        const combined = convertedNum && topLeftDen
          ? `${convertedNum}/${topLeftDen}`
          : (convertedNum || topLeftDen);
        const convKey = `kurthi_conv_${suffix}`;
        kurthiAutoMap[convKey] = overrides[convKey] ? (ws[convKey] ?? '') : (combined || ws[convKey] || '');

        const bottomLeftSleeve = rawNum && topLeftDen
          ? `${rawNum}/${topLeftDen}`
          : (rawNum || topLeftDen);
        const subKey = `bh_sub${i + 1}`;
        kurthiAutoMap[subKey] = overrides[subKey]
          ? (ws[subKey] ?? '')
          : (bottomLeftSleeve || ws[subKey] || '');
      });
    }

    return {
      ...ws,
      ...kurthiAutoMap,
      main_fc: fcAuto || ws.main_fc || '',
      main_fh: fhAuto || ws.main_fh || '',
      main_sh: mainSh,
      // AH uses direct 3rd-segment entry (ah_entry_box) unless user manually edited main_ah
      main_ah: overrides.main_ah
        ? (ws.main_ah ?? '')
        : ws.ah_entry_box !== undefined && ws.ah_entry_box !== ''
          ? ws.ah_entry_box
          : ws.main_ah || '',
      // BH auto-fills from Blouse Height (08)
      main_bh: mainBh,
      ah_work_box: ahWorkBox,
      right_note_box: frontNeckEntry,
      neck_entry_box: neckEntry,
      bh_sub1: kurthiMode ? (kurthiAutoMap.bh_sub1 ?? '') : s1.subVal,
      bh_sub2: kurthiMode ? (kurthiAutoMap.bh_sub2 ?? '') : s2.subVal,
      bh_sub3: kurthiMode ? (kurthiAutoMap.bh_sub3 ?? '') : s3.subVal,
      bh_sub4: kurthiMode ? (kurthiAutoMap.bh_sub4 ?? '') : s4.subVal,
      bh_sub5: kurthiMode ? (kurthiAutoMap.bh_sub5 ?? '') : s5.subVal,
      mid_box1: s1.midVal,
      mid_box2: s2.midVal,
      mid_box3: s3.midVal,
      mid_box4: s4.midVal,
      mid_box5: s5.midVal,
      main_s1: s1.mainVal,
      main_s2: s2.mainVal,
      main_s3: s3.mainVal,
      main_s4: s4.mainVal,
      main_s5: s5.mainVal,
    };
  };

  const stripEmptyWorksheetEntries = (
    raw?: Record<string, string> | null
  ): Record<string, string> => {
    if (!raw || typeof raw !== 'object') return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        out[k] = String(v);
      }
    }
    return out;
  };

  // Manual Conversion Records State (Loaded from order per tab: __WORKSHEET__ for Blouse, __WORKSHEET_KURTHI__ for Kurthi)
  const [conversionRecords, setConversionRecords] = useState<Record<string, Record<string, string>>>(() => {
    const existing = order.conversionRecords || {};
    const blouseInitial = computeAutoMainFields(
      {
        ...customerExistingDefaults,
        ...savedCustomerWorksheet,
        ...stripEmptyWorksheetEntries(existing.__WORKSHEET__),
      },
      {},
      false
    );
    const kurthiInitial = computeAutoMainFields(
      {
        ...customerExistingDefaults,
        ...savedCustomerWorksheet,
        ...stripEmptyWorksheetEntries(existing.__WORKSHEET_KURTHI__),
      },
      {},
      true
    );
    return {
      ...existing,
      __WORKSHEET__: blouseInitial,
      __WORKSHEET_KURTHI__: kurthiInitial,
    };
  });
  const [isSavingConversion, setIsSavingConversion] = useState(false);

  const customerDefaultsFingerprint = JSON.stringify(customerExistingDefaults);

  const resolvedCustomerId = String(linkedCustomer?.customerId || order.customer?.customerId || '').trim();

  // Reset worksheet state whenever switching to a different order or resolved order type,
  // and hydrate strictly from the matching Blouse or Kurthi DB collection (auto-filling from
  // the customer's saved reusable conversion profile when this is a new/next order).
  useEffect(() => {
    let cancelled = false;
    const existing = order.conversionRecords || {};
    setManualOverridesByTab({ BLOUSE: {}, KURTHI: {} });
    setHistoricalChoice(null);
    setHistoricalReason('');
    setShowReclassifyModal(false);
    setConversionRecords({
      ...existing,
      __WORKSHEET__: computeAutoMainFields(
        { ...customerExistingDefaults, ...stripEmptyWorksheetEntries(existing.__WORKSHEET__) },
        {},
        false
      ),
      __WORKSHEET_KURTHI__: computeAutoMainFields(
        { ...customerExistingDefaults, ...stripEmptyWorksheetEntries(existing.__WORKSHEET_KURTHI__) },
        {},
        true
      ),
    });

    const loadConvType: 'saree' | 'kurthi' = resolvedOrderType === 'KURTHI' ? 'kurthi' : 'saree';
    const targetTab: 'BLOUSE' | 'KURTHI' = resolvedOrderType === 'KURTHI' ? 'KURTHI' : 'BLOUSE';
    const targetWsKey = resolvedOrderType === 'KURTHI' ? '__WORKSHEET_KURTHI__' : '__WORKSHEET__';

    api.getConversionRecord(loadConvType, order.id, resolvedCustomerId)
      .then((rec) => {
        if (cancelled || !rec?.worksheet) return;
        const loadedWs = stripEmptyWorksheetEntries(rec.worksheet);
        if (Object.keys(loadedWs).length === 0) return;

        // Preserve every saved box value verbatim on reload so computeAutoMainFields never overwrites saved entries
        const loadedOverrides: Record<string, boolean> = {};
        for (const k of Object.keys(loadedWs)) {
          loadedOverrides[k] = true;
        }
        setManualOverridesByTab((prev) => ({
          ...prev,
          [targetTab]: { ...prev[targetTab], ...loadedOverrides },
        }));
        setConversionRecords((prev) => ({
          ...prev,
          [targetWsKey]: computeAutoMainFields(
            { ...customerExistingDefaults, ...loadedWs },
            loadedOverrides,
            resolvedOrderType === 'KURTHI'
          ),
        }));
        if (rec.fromCustomerProfile) {
          setSavedDbStatus('Auto-filled from Customer Saved Conversion');
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [order.id, resolvedOrderType, resolvedCustomerId]);

  const worksheetBoxValues: Record<string, string> = computeAutoMainFields(
    {
      ...customerExistingDefaults,
      ...savedCustomerWorksheet,
      ...stripEmptyWorksheetEntries(conversionRecords[activeWorksheetKey]),
    },
    manualOverrides,
    isKurthiMode
  );

  const hasExistingConversionData = React.useMemo(() => {
    const savedMap = order.conversionRecords || {};
    const checkRecord = (rec: Record<string, string> | undefined) =>
      Boolean(rec && Object.values(rec).some((v) => String(v ?? '').trim() !== ''));
    return (
      checkRecord(savedMap[activeWorksheetKey]) ||
      checkRecord(conversionRecords[activeWorksheetKey])
    );
  }, [order.conversionRecords, conversionRecords, activeWorksheetKey]);

  // Strictly NO alphabet inputs:
  // - Main converted boxes (FC, FH, SH, AH, BH, S1-S5) allow only numbers and decimal point (/^[0-9.]*$/)
  // - Working boxes allow only numbers and math symbols like /, +, -, ., spaces (/^[0-9./+\-*\s]*$/)
  // - Updating any working box above automatically fills main_fc, main_fh, main_sh, main_ah, main_bh below!
  const handleWorksheetBoxChange = (boxKey: string, val: string, decimalOnly: boolean = false) => {
    if (decimalOnly) {
      if (val !== '' && !/^[0-9./+\-\s]*$/.test(val)) {
        return;
      }
    }
    const isBottomSleeve = /^main_s[1-5]$/.test(boxKey);
    if (isBottomSleeve && val !== '' && !/^[0-9./+\-\s]*$/.test(val)) {
      return;
    }

    const nextOverrides: Record<string, boolean> = {
      ...manualOverrides,
      [boxKey]: true,
    };
    if (boxKey === 'left_work_box') {
      delete nextOverrides.main_sh;
    }
    if (boxKey === 'ah_entry_box') {
      delete nextOverrides.main_ah;
    }
    const bhSubMatch = boxKey.match(/^bh_sub([1-5])$/);
    if (bhSubMatch) {
      const idx = bhSubMatch[1];
      delete nextOverrides[`mid_box${idx}`];
      delete nextOverrides[`main_s${idx}`];
    }
    const midBoxMatch = boxKey.match(/^mid_box([1-5])$/);
    if (midBoxMatch) {
      const idx = midBoxMatch[1];
      delete nextOverrides[`main_s${idx}`];
      delete nextOverrides[`kurthi_conv_s${idx}`];
      if (isKurthiMode) {
        delete nextOverrides[`bh_sub${idx}`];
      }
    }
    setManualOverridesByTab((prev) => ({
      ...prev,
      [conversionSectionTab]: nextOverrides,
    }));

    setConversionRecords((prev) => {
      const baseWs = {
        ...customerExistingDefaults,
        ...savedCustomerWorksheet,
        ...(prev[activeWorksheetKey] || {}),
      };
      const updatedWs: Record<string, string> = {
        ...baseWs,
        [boxKey]: val,
        ...(boxKey === 'ah_entry_box' ? { main_ah: val } : {}),
      };

      const nextWs = decimalOnly || isBottomSleeve ? updatedWs : computeAutoMainFields(updatedWs, nextOverrides, isKurthiMode);
      return {
        ...prev,
        [activeWorksheetKey]: nextWs,
      };
    });
    autoSaveDirtyRef.current.conversions = true;
    setSavedDbStatus('Auto-saving...');
    setAutoSaveRev((r) => r + 1);
  };

  const handleInlineMeasurementChange = (fieldKey: string, val: string) => {
    if (val !== '' && !/^[0-9./+\-\s]*$/.test(val)) return;
    setLocalMeasurements((prev) => ({ ...prev, [fieldKey]: val }));
    autoSaveDirtyRef.current.measurements = true;
    setSavedDbStatus('Auto-saving...');
    setAutoSaveRev((r) => r + 1);
  };

  const autoSaveDirtyRef = React.useRef<{ measurements: boolean; conversions: boolean }>({
    measurements: false,
    conversions: false,
  });
  const autoSaveTimerRef = React.useRef<number | null>(null);
  const [autoSaveRev, setAutoSaveRev] = useState(0);

  useEffect(() => {
    autoSaveDirtyRef.current = { measurements: false, conversions: false };
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
  }, [order.id]);

  const handleSaveInlineMeasurements = async (silent = false) => {
    const cid = String(order.customer.customerId || '').trim();
    const cleanDict: Record<string, string> = {};
    for (const [k, v] of Object.entries(customerDict)) {
      const s = String(v ?? '').trim();
      if (s !== '') cleanDict[k] = s;
    }
    setIsSavingMeasurements(true);
    try {
      const tasks: Promise<unknown>[] = [];
      if (cid) {
        tasks.push(
          shopApi
            .saveCustomerMeasurements(cid, cleanDict, unit === 'cm' ? 'cm' : 'in')
            .catch(() => {})
        );
        tasks.push(
          updateCustomerRecord(cid, { longDressMeasurements: cleanDict }).catch(() => {})
        );
      }
      if (order.id) {
        tasks.push(
          shopApi
            .updateOrder(order.id, { measurements: cleanDict })
            .catch(() => {})
        );
      }
      await Promise.all(tasks);
      const timeLabel = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      setSavedDbStatus(`Saved to DB · ${timeLabel}`);
      if (!silent) {
        setToastNotification(
          `✓ Measurements saved to MariaDB for ${order.customer.customerName || cid || order.id}`
        );
        setTimeout(() => setToastNotification(null), 4000);
      }
    } finally {
      setIsSavingMeasurements(false);
    }
  };

  const handleSaveManualConversion = async () => {
    setIsSavingConversion(true);
    try {
      await handleSaveInlineMeasurements(true);
      const payloadToSave = {
        ...conversionRecords,
        [activeWorksheetKey]: worksheetBoxValues,
      };
      setConversionRecords(payloadToSave);
      await saveOrderConversionRecords(order.id, payloadToSave);

      // Also persist conversion worksheet directly for BOTH this order AND the customer's reusable profile
      const commonMeta = {
        customerId: resolvedCustomerId || order.customer?.customerId || '',
        customerName: order.customer?.customerName || '',
        billNumber: order.customer?.billNumber || '',
        unit: order.measurements?.unit || 'in',
      };
      const savedConvOk = await api
        .saveConversionRecord(isKurthiMode ? 'kurthi' : 'saree', order.id, {
          ...commonMeta,
          worksheet: worksheetBoxValues,
        })
        .catch(() => false);

      const timeLabel = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      if (savedConvOk) {
        autoSaveDirtyRef.current = { measurements: false, conversions: false };
        setSavedDbStatus(`Saved for Order & Customer · ${timeLabel}`);
        setToastNotification(
          `✓ Measurements & Conversions saved for Order #${order.customer?.billNumber || order.id} & Customer Profile (auto-fills next order)`
        );
      } else {
        setSavedDbStatus(`Save failed — check login / retry`);
        setToastNotification(`Could not save conversions to MariaDB. Please retry.`);
      }
      setTimeout(() => setToastNotification(null), 4000);
    } finally {
      setIsSavingConversion(false);
    }
  };

  const performAutoSaveRef = React.useRef<() => Promise<void>>(async () => {});
  performAutoSaveRef.current = async () => {
    const dirty = { ...autoSaveDirtyRef.current };
    if (!dirty.measurements && !dirty.conversions) return;
    autoSaveDirtyRef.current = { measurements: false, conversions: false };

    try {
      await handleSaveInlineMeasurements(true);
      if (dirty.conversions) {
        const payloadToSave = {
          ...conversionRecords,
          [activeWorksheetKey]: worksheetBoxValues,
        };
        await saveOrderConversionRecords(order.id, payloadToSave).catch(() => {});
        const commonMeta = {
          customerId: resolvedCustomerId || order.customer?.customerId || '',
          customerName: order.customer?.customerName || '',
          billNumber: order.customer?.billNumber || '',
          unit: order.measurements?.unit || 'in',
        };
        const savedConvOk = await api
          .saveConversionRecord(isKurthiMode ? 'kurthi' : 'saree', order.id, {
            ...commonMeta,
            worksheet: worksheetBoxValues,
          })
          .catch(() => false);
        const timeLabel = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        setSavedDbStatus(savedConvOk ? `Auto-saved · ${timeLabel}` : `Auto-save retry needed`);
      } else {
        const timeLabel = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        setSavedDbStatus(`Auto-saved · ${timeLabel}`);
      }
    } catch {
      setSavedDbStatus('Auto-save retry needed');
    }
  };

  useEffect(() => {
    if (autoSaveRev === 0) return;
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      void performAutoSaveRef.current();
    }, 800);
    return () => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [autoSaveRev]);

  useEffect(() => {
    return () => {
      if (autoSaveDirtyRef.current.measurements || autoSaveDirtyRef.current.conversions) {
        void performAutoSaveRef.current();
      }
    };
  }, []);

  const handleHistoricalClassifyConfirm = async () => {
    if (!historicalChoice) return;
    setIsClassifyingOrder(true);
    try {
      const res = await classifyOrderCuttingType(
        order.id,
        historicalChoice,
        historicalReason.trim() || `Historical order classified in Cutting Panel as ${historicalChoice}`,
        true
      );
      if (res.ok) {
        setToastNotification(`Order #${order.id} classified as ${historicalChoice}. Dedicated workspace opened.`);
        setTimeout(() => setToastNotification(null), 4000);
      }
    } finally {
      setIsClassifyingOrder(false);
    }
  };

  const handleReclassifyConfirm = async () => {
    const trimmedReason = reclassifyReason.trim();
    if (!trimmedReason || !reclassifyConfirmed) return;
    setIsClassifyingOrder(true);
    try {
      const res = await classifyOrderCuttingType(order.id, reclassifyTarget, trimmedReason, true);
      if (res.ok) {
        setShowReclassifyModal(false);
        setToastNotification(`Order #${order.id} reclassified to ${reclassifyTarget}. Existing records preserved.`);
        setTimeout(() => setToastNotification(null), 4000);
      }
    } finally {
      setIsClassifyingOrder(false);
    }
  };

  const buildMeasurementPrintPayload = () => {
    const base = extractMeasurementPrintInput({ customer: linkedCustomer, order });
    const mergedValues: Record<string, string> = {
      ...(base.values || {}),
      ...customerDict,
    };
    MAIN_BODY_MEASUREMENTS.forEach((m) => {
      const v = order.measurements[m.orderField];
      if (v !== undefined && v !== '') {
        mergedValues[m.key] = String(v);
      }
    });
    return {
      ...base,
      unit,
      values: mergedValues,
    };
  };

  const orderWithCurrentConversions = {
    ...order,
    customer: {
      ...order.customer,
      oldRNo: (order.customer as any)?.oldRNo || (linkedCustomer as any)?.oldRNo || '',
    },
    cuttingDetails: {
      ...(order.cuttingDetails as any),
      cuttingRemarks: masterRemarks,
    } as Order['cuttingDetails'],
    conversionRecords: {
      ...conversionRecords,
      [activeWorksheetKey]: worksheetBoxValues,
    },
  };

  // Status Change Confirmation & WhatsApp Notification State
  const [statusModalConfig, setStatusModalConfig] = useState<{
    isOpen: boolean;
    targetStatus: CuttingStatus;
    defaultRemarks?: string;
    garmentIndex?: number;
    targetGarmentStatus?: 'Pending' | 'In Progress' | 'Completed' | 'On Hold';
  } | null>(null);

  const [toastNotification, setToastNotification] = useState<string | null>(null);

  const cuttingDetails = order.cuttingDetails || {
    status: (order.status as CuttingStatus) || 'NEW',
    materialsCheck: {
      customerMaterial: 'Received',
      shopMaterial: 'Received',
      liningMaterial: 'Received',
      twoByTwoMaterial: 'Not Required',
      otherMaterials: 'Not Required',
    }
  };

  const matCheck = cuttingDetails.materialsCheck;
  const hasPendingMaterial = Object.values(matCheck).some(val => val === 'Pending');

  const totalGarments = order.garmentSpecs.length;
  const completedGarments = order.garmentSpecs.filter(g => g.cuttingStatus === 'Completed').length;
  const currentStatus = cuttingDetails.status || (order.status as CuttingStatus) || 'NEW';

  const handleModalConfirm = (remarks: string, sentWhatsApp: boolean) => {
    if (!statusModalConfig) return;

    if (statusModalConfig.garmentIndex !== undefined && statusModalConfig.targetGarmentStatus) {
      updateGarmentCuttingStatus(order.id, statusModalConfig.garmentIndex, statusModalConfig.targetGarmentStatus);
      setToastNotification(`Piece #${statusModalConfig.garmentIndex + 1} marked as ${statusModalConfig.targetGarmentStatus}${sentWhatsApp ? ' • WhatsApp live update dispatched!' : ''}`);
    } else {
      const target = statusModalConfig.targetStatus;
      const holdR = target === 'ON_HOLD' ? holdReasonInput : undefined;
      const actualQty = target === 'CUTTING_COMPLETED' ? totalGarments : undefined;
      updateCuttingStatus(order.id, target, remarks, holdR, actualQty);
      if (order.customer?.orderSource === 'SHOP_COUNTER') {
        void shopApi.updateOrder(order.id, { status: target }).catch(() => {});
      }
      setToastNotification(`Order status updated to ${target.replace(/_/g, ' ')}${sentWhatsApp ? ' • WhatsApp notification dispatched to customer!' : ''}`);
    }

    setStatusModalConfig(null);
    setTimeout(() => setToastNotification(null), 4000);
  };

  const handleStart = () => {
    setStatusModalConfig({
      isOpen: true,
      targetStatus: 'IN_CUTTING',
      defaultRemarks: masterRemarks || 'Cloth marked and cutting started.'
    });
  };

  const handleCompleteAll = () => {
    setStatusModalConfig({
      isOpen: true,
      targetStatus: 'CUTTING_COMPLETED',
      defaultRemarks: masterRemarks || 'All garments cut cleanly according to measurements. Handed over for stitching.'
    });
  };

  const handleConfirmHold = () => {
    if (!holdReasonInput.trim()) {
      alert('Please enter a reason for putting the order on hold.');
      return;
    }
    setShowHoldDialog(false);
    setStatusModalConfig({
      isOpen: true,
      targetStatus: 'ON_HOLD',
      defaultRemarks: `Order on hold: ${holdReasonInput.trim()}`
    });
  };

  const handleResume = () => {
    setStatusModalConfig({
      isOpen: true,
      targetStatus: 'IN_CUTTING',
      defaultRemarks: 'Cutting resumed after verification.'
    });
  };

  const handleOpenWhatsAppModal = () => {
    setStatusModalConfig({
      isOpen: true,
      targetStatus: currentStatus,
      defaultRemarks: masterRemarks || 'Work in progress on your order.'
    });
  };

  const handleMaterialToggle = (key: keyof typeof matCheck, currentVal: MaterialCheckStatus) => {
    const nextVal: MaterialCheckStatus = 
      currentVal === 'Received' ? 'Pending' : currentVal === 'Pending' ? 'Not Required' : 'Received';

    const updated = {
      ...matCheck,
      [key]: nextVal
    };
    updateMaterialCheck(order.id, updated);
  };

  const handleSaveRemarks = () => {
    updateCuttingStatus(order.id, currentStatus, masterRemarks);
    setRemarksSaved(true);
    setTimeout(() => setRemarksSaved(false), 3000);
  };

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-[#111111] pb-20">
      
      {/* Top Sticky Bar: Back Navigation, Identification & Grouped Actions */}
      <div className="bg-[#111111] text-white border-b border-[#1A1710] shadow-sm py-4 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1600px] mx-auto flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          
          {/* Back button and Order Identity */}
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Queue"
              className="h-10 w-10 rounded-[8px] bg-[#1A1710] hover:bg-[#111111] text-white flex items-center justify-center transition-colors cursor-pointer border border-[#D6B66B] shrink-0"
              title="Return to Cutting Work Queue"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">
                  {order.customer.customerName}
                </h1>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5EBD0] bg-[#1A1710] px-2.5 py-0.5 rounded-[6px] border border-[#D6B66B] tabular-nums">
                  <Phone className="w-3 h-3 text-[#4A3E2D]" />
                  {order.customer.primaryPhone}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold tracking-tight text-[#F5EBD0] font-mono">
                  #{order.id}
                </span>
                <OrderTypeBadge type={resolvedOrderType} showUnclassified variant="dark" size="sm" />
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-[6px] uppercase tracking-wider ${
                  currentStatus === 'CUTTING_COMPLETED' ? 'bg-emerald-600 text-white' :
                  currentStatus === 'IN_CUTTING' ? 'bg-[#D6B66B] text-[#080808]' :
                  currentStatus === 'ON_HOLD' ? 'bg-red-600 text-white' :
                  'bg-amber-600 text-white'
                }`}>
                  {currentStatus.replace(/_/g, ' ')}
                </span>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Live Toast Banner for confirmation and notifications */}
      {toastNotification && (
        <div className="bg-[#D6B66B] text-[#080808] px-4 py-3 text-center text-sm font-semibold shadow-sm flex items-center justify-center gap-2">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{toastNotification}</span>
        </div>
      )}

      {/* Main Page Container */}
      <div className="max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 mt-4 space-y-4">
        <OrderSummaryStrip order={order} />

        {/* Sticky Section Quick-Jump Bar */}
        <nav
          aria-label="Cutting Workspace Section Jump"
          className="sticky top-16 z-20 bg-white/95 backdrop-blur-xs border border-[#EFE8D8] rounded-[10px] px-3 py-2 shadow-xs flex items-center gap-2 overflow-x-auto no-print"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A3E2D] shrink-0 px-1">
            Jump to:
          </span>
          {[
            { href: '#section-printouts', label: '1. Printouts (A4/A6)' },
            { href: '#section-conversion', label: isKurthiMode ? '2. Kurthi Conversion' : '2. Blouse Conversion' },
            { href: '#section-materials', label: '3. Material Checklist' },
            { href: '#section-garments', label: `4. Garment Specs (${order.garmentSpecs.length})` },
          ].map((sec) => (
            <button
              key={sec.href}
              type="button"
              onClick={() => {
                const target = document.getElementById(sec.href.slice(1));
                if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="px-3 py-1.5 rounded-[7px] bg-[#FFFDF7] hover:bg-[#111111] hover:text-white border border-[#EFE8D8] text-xs font-semibold text-[#111111] whitespace-nowrap transition-colors cursor-pointer"
            >
              {sec.label}
            </button>
          ))}
        </nav>
        
        {/* On Hold Warning Banner */}
        {currentStatus === 'ON_HOLD' && (
          <div className="p-4 bg-red-50 border border-red-300 rounded-[10px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3">
              <PauseCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
              <div>
                <h4 className="text-base font-bold text-red-900 uppercase">Order is Currently On Hold</h4>
                <p className="text-sm font-medium text-red-800">
                  Reason: {cuttingDetails.holdReason || 'Awaiting customer fabric or workshop clarification.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResume}
              className="h-9 px-4 bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] font-semibold text-xs sm:text-sm rounded-[8px] cursor-pointer shrink-0"
            >
              Resume Cutting
            </button>
          </div>
        )}

        {/* Pending Material Warning */}
        {hasPendingMaterial && currentStatus !== 'ON_HOLD' && (
          <div className="p-4 bg-amber-50 border border-amber-300 rounded-[10px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0" />
              <div>
                <h4 className="text-base font-bold text-amber-900">Material Pending Alert</h4>
                <p className="text-sm font-medium text-amber-800">
                  Essential cloth or lining is marked as Pending. Check fabric before cutting.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowHoldDialog(true)}
              className="h-9 px-4 bg-[#111111] hover:bg-[#1A1710] text-white font-semibold text-xs rounded-[8px] uppercase tracking-wider cursor-pointer shrink-0"
            >
              Hold Order
            </button>
          </div>
        )}

        {/* AUTOMATIC WORKSPACE ROUTING: Show dedicated workspace for BLOUSE / KURTHI, or safe classification gate for historical orders */}
        {!resolvedOrderType ? (
          <div className="bg-white rounded-[10px] border-2 border-amber-300 p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-amber-200 pb-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-[8px] bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg sm:text-xl font-black text-[#111111]">
                      Order Workspace Classification Required
                    </h2>
                    <OrderTypeBadge type={null} showUnclassified size="sm" />
                  </div>
                  <p className="text-sm text-[#4A3E2D] mt-1">
                    This historical order was created without a saved <strong className="text-[#111111]">BLOUSE</strong> or <strong className="text-[#111111]">KURTHI</strong> cutting classification. To protect measurement integrity, unknown orders are never automatically defaulted. Select the correct workspace below to continue.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5" role="radiogroup" aria-label="Classify Historical Order Type">
              {(
                [
                  {
                    value: 'BLOUSE' as CuttingOrderType,
                    title: 'BLOUSE',
                    desc: 'Opens the dedicated Blouse cutting & conversion workspace (FC–BH, SH/AH, S1–S5, Blouse A4 & Red A6 slip).',
                    activeClass: 'border-red-600 bg-rose-50/70 ring-2 ring-red-600/20',
                    dotClass: 'bg-red-600',
                  },
                  {
                    value: 'KURTHI' as CuttingOrderType,
                    title: 'KURTHI',
                    desc: 'Opens the dedicated Kurthi & Other Dresses workspace (Tops +2, Sleeves +2, Kurthi A4 & Blue A6 slip).',
                    activeClass: 'border-[#B89545] bg-[#F5EBD0]/70 ring-2 ring-[#B89545]/20',
                    dotClass: 'bg-[#B89545]',
                  },
                ] as const
              ).map((opt) => {
                const chosen = historicalChoice === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    onClick={() => setHistoricalChoice(opt.value)}
                    className={`text-left p-4 rounded-[10px] border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                      chosen
                        ? opt.activeClass
                        : 'border-[#EFE8D8] bg-[#FFFDF7] hover:bg-white hover:border-[#EFE8D8]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`erp-dot w-2.5 h-2.5 rounded-full ${opt.dotClass}`} />
                        <span className="text-base font-black text-[#111111]">{opt.title}</span>
                      </div>
                      <p className="text-xs text-[#4A3E2D] mt-1 leading-relaxed">{opt.desc}</p>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-[6px] border flex items-center justify-center shrink-0 mt-0.5 ${
                        chosen ? 'bg-[#111111] border-[#111111] text-white' : 'bg-white border-[#EFE8D8] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
              <div className="flex-1">
                <label className="text-xs font-bold text-[#4A3E2D] uppercase tracking-wider block mb-1">
                  Classification Note (Optional)
                </label>
                <input
                  type="text"
                  value={historicalReason}
                  onChange={(e) => setHistoricalReason(e.target.value)}
                  placeholder="e.g. Verified physical booking slip — Blouse order"
                  className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] text-sm text-[#111111] bg-white"
                />
              </div>
              <button
                type="button"
                disabled={!historicalChoice || isClassifyingOrder}
                onClick={handleHistoricalClassifyConfirm}
                className="h-10 px-5 rounded-[8px] bg-[#111111] hover:bg-[#1A1710] disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{isClassifyingOrder ? 'Saving...' : 'Confirm & Open Workspace'}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* DEDICATED ORDER WORKSPACE HEADER BAR (AUTO-ROUTED — NO MANUAL TOGGLE) */}
            <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-3 flex-wrap min-w-0">
                <OrderTypeBadge type={resolvedOrderType} size="md" />
                <div className="min-w-0">
                  <div className="text-sm font-black text-[#111111]">
                    {isKurthiMode
                      ? 'Dedicated Kurthi & Other Dresses Workspace'
                      : 'Dedicated Blouse Cutting Workspace'}
                  </div>
                  <p className="text-xs text-[#4A3E2D]">
                    Automatically routed from Front Desk Order Intake (#{order.id})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedPrintGarmentIndex('ALL');
                  setIsPrintOpen(true);
                }}
                className="h-10 px-4 bg-[#111111] hover:bg-[#1A1710] text-white rounded-[8px] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
                title="Print Cutting Worksheets (1 Page Per Dress)"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>Print Worksheets (1 Page/Dress)</span>
              </button>
            </div>

            {/* CUTTING PRINTOUT MANAGEMENT — ALL 3 EQUAL-HEIGHT CARDS WITH UNIFORM CONTROLS */}
        <div
          id="section-printouts"
          className={`scroll-mt-28 bg-white rounded-[10px] border border-[#EFE8D8] border-t-4 p-5 shadow-2xs space-y-4 transition-colors ${
            isKurthiMode ? 'border-t-[#B89545]' : 'border-t-[#111111]'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#EFE8D8] pb-4">
            <div className="min-w-0">
              <span
                className={`text-[11px] font-bold uppercase tracking-wider block ${
                  isKurthiMode ? 'text-[#8F702E]' : 'text-[#4A3E2D]'
                }`}
              >
                Cutting / Admin Printout Center · {isKurthiMode ? 'Kurthi & Other Dresses Mode' : 'Blouse Mode'}
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-[#111111] tracking-tight mt-0.5">
                All 3 Required Order Printouts (Preview &amp; Print A4)
              </h2>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              <label className="inline-flex items-center gap-2 h-9 px-3 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-semibold text-[#111111] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeRefInPrint}
                  onChange={(e) => setIncludeRefInPrint(e.target.checked)}
                  className="accent-[#B89545] w-3.5 h-3.5 cursor-pointer"
                />
                <span>Include Customer Reference Image</span>
              </label>

              {!order.cuttingDetails?.isNoted ? (
                <button
                  type="button"
                  onClick={() => markOrderCuttingNoted(order.id, true)}
                  className="h-9 px-3.5 rounded-[8px] bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5 shrink-0" />
                  <span>Mark Order as Noted</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold whitespace-nowrap">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Order Noted in Cutting</span>
                </span>
              )}

              <button
                type="button"
                onClick={() => printBlankBookingForm()}
                className="h-9 px-3.5 rounded-[8px] bg-white hover:bg-[#FFFDF7] text-[#111111] border border-[#EFE8D8] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Print Blank 3-Fold A4 Customer Booking Form"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Blank 3-Fold Form</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            {/* Printout 1 – Redesigned Customer Order Intake A4 + Preserved Original 3-Fold A4 */}
            <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] flex flex-col justify-between gap-4 h-full">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-[6px] bg-[#111111] text-white">
                    Printout 1
                  </span>
                  <FileText className="w-4 h-4 text-[#4A3E2D]" />
                </div>
                <h4 className="text-sm font-bold text-[#111111] mt-2.5">
                  3-Fold Customer Booking Form (A4)
                </h4>
                <p className="text-xs text-[#4A3E2D] mt-1 leading-relaxed">
                  Original 3-Fold A4 worksheet (customer details, dress types, quantities &amp; workshop instructions).
                </p>
              </div>
              <div className="space-y-2 pt-3 border-t border-[#EFE8D8]">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewPrintoutType('PRINTOUT_1')}
                    className="h-8 px-2.5 rounded-[8px] bg-white border border-[#EFE8D8] hover:border-[#111111] text-[#111111] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-3 h-3 shrink-0" />
                    <span>Preview 3-Fold</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      printCustomerBookingForm(
                        orderWithCurrentConversions,
                        buildMeasurementPrintPayload().values,
                        { hideBottomFold: !isKurthiMode, includeReferenceImages: includeRefInPrint, mode: conversionSectionTab }
                      )
                    }
                    className="h-8 px-2.5 rounded-[8px] bg-white border border-[#EFE8D8] hover:border-[#111111] text-[#111111] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-3 h-3 shrink-0" />
                    <span>Original 3-Fold</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Printout 2 – Measurement Printout */}
            <div className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] flex flex-col justify-between gap-4 h-full">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-[6px] bg-[#111111] text-white">
                    Printout 2
                  </span>
                  <FileText className="w-4 h-4 text-[#4A3E2D]" />
                </div>
                <h4 className="text-sm font-bold text-[#111111] mt-2.5">
                  Measurement Printout
                </h4>
                <p className="text-xs text-[#4A3E2D] mt-1 leading-relaxed">
                  Customer master measurement chart (01–19 &amp; SL1–SL5) with approved body diagram.
                </p>
              </div>
              <div className="space-y-2 pt-3 border-t border-[#EFE8D8]">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsMeasurementPreviewOpen(true)}
                    className="h-9 px-3 rounded-[8px] bg-white hover:bg-[#F5EBD0] text-[#111111] border border-[#EFE8D8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => printCustomerMeasurementChart(buildMeasurementPrintPayload())}
                    className="h-9 px-3 rounded-[8px] bg-[#111111] hover:bg-[#1A1710] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>Print A4</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => printBlankMeasurementForm()}
                  className="w-full h-8 px-3 rounded-[8px] bg-white hover:bg-[#F5EBD0] text-[#111111] border border-[#EFE8D8] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  title="Print Blank Measurement Form"
                >
                  <Printer className="w-3 h-3 shrink-0" />
                  <span>Blank Form</span>
                </button>
              </div>
            </div>

            {/* Printout 3 – Conversion Printout */}
            <div
              className={`p-4 rounded-[10px] border flex flex-col justify-between gap-4 h-full ${
                isKurthiMode ? 'bg-[#F5EBD0]/60 border-[#D58A24]/40' : 'bg-[#FFFDF7] border-[#EFE8D8]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-[6px] text-white ${
                      isKurthiMode ? 'bg-[#B89545]' : 'bg-red-600'
                    }`}
                  >
                    Printout 3 · {isKurthiMode ? 'Kurthi' : 'Blouse'}
                  </span>
                  <Scissors className={`w-4 h-4 ${isKurthiMode ? 'text-[#8F702E]' : 'text-red-600'}`} />
                </div>
                <h4 className="text-sm font-bold text-[#111111] mt-2.5">
                  {isKurthiMode ? 'Kurthi & Other Dresses Conversion' : 'Blouse Conversion Printout'}
                </h4>
                <p className="text-xs text-[#4A3E2D] mt-1 leading-relaxed">
                  {isKurthiMode
                    ? 'Dedicated Kurthi A4 conversion layout (Tops +2, Sleeves Num +2, BH & manual boxes) + Blue A6 Slip.'
                    : 'Dedicated Blouse A4 conversion layout (FC–BH, SH/AH, S1–S5) + Red A6 Slip.'}
                </p>
              </div>
              <div className="space-y-2 pt-3 border-t border-[#EFE8D8]">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewPrintoutType('PRINTOUT_3')}
                    className="h-9 px-3 rounded-[8px] bg-white hover:bg-[#F5EBD0] text-[#111111] border border-[#EFE8D8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      printGarmentConversionSheet(
                        orderWithCurrentConversions,
                        buildMeasurementPrintPayload().values,
                        { mode: conversionSectionTab, includeReferenceImages: false }
                      )
                    }
                    className={`h-9 px-3 rounded-[8px] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs ${
                      isKurthiMode ? 'bg-[#168451] hover:bg-[#105C3B]' : 'bg-[#B42335] hover:bg-[#911B29]'
                    }`}
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>Print A4</span>
                  </button>
                </div>
                {isKurthiMode ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        printKurthiConversionOnlyA4(
                          orderWithCurrentConversions,
                          buildMeasurementPrintPayload().values
                        )
                      }
                      className="w-full h-9 px-3 rounded-[8px] border border-[#1B365D] text-[#1B365D] hover:bg-blue-50 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer bg-white"
                      title="Print standalone Kurthi Conversion Sheet (A4)"
                    >
                      <Printer className="w-3.5 h-3.5 shrink-0" />
                      <span>Conversion Only A4</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        printStitchingConversionSlip4x6(
                          orderWithCurrentConversions,
                          buildMeasurementPrintPayload().values,
                          { theme: conversionSectionTab }
                        )
                      }
                      className="w-full h-9 px-3 rounded-[8px] border border-[#B89545] text-[#8F702E] hover:bg-[#F5EBD0] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer bg-white"
                    >
                      <Printer className="w-3.5 h-3.5 shrink-0" />
                      <span>Print Kurthi (Blue) A6 Slip</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      printStitchingConversionSlip4x6(
                        orderWithCurrentConversions,
                        buildMeasurementPrintPayload().values,
                        { theme: conversionSectionTab }
                      )
                    }
                    className="w-full h-8 px-3 rounded-[8px] border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer bg-white border-red-600 text-red-700 hover:bg-red-50"
                  >
                    <Printer className="w-3 h-3 shrink-0" />
                    <span>Print Blouse (Red) A6 Slip</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
          </>
        )}

        {/* CUSTOMER DESIGN REFERENCE (Read-only view + Print with Order Header) */}
        <OrderReferenceImageSection
          order={order}
          onImagesChange={(updater) => updateOrderReferenceImages(order.id, updater)}
          title="CUSTOMER DESIGN REFERENCE"
          subtitle="Attached customer design reference image(s). Click to zoom or print with order details."
          readOnly
          allowPrint
        />

        {/* CONVERSION MANAGEMENT — BLOUSE (RED THEME) OR KURTHI (BLUE THEME) DEDICATED WORKSPACE */}
        {resolvedOrderType && (
        <div
          id="section-conversion"
          className={`scroll-mt-28 rounded-[10px] border border-[#EFE8D8] border-t-4 p-5 shadow-2xs space-y-5 transition-colors ${
            isKurthiMode
              ? 'bg-[#F5EBD0]/30 border-t-[#B89545]'
              : 'bg-white border-t-red-600'
          }`}
        >
          <div
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 ${
              isKurthiMode ? 'border-[#D58A24]/40' : 'border-[#EFE8D8]'
            }`}
          >
            <div>
              <span
                className={`text-[11px] font-black uppercase tracking-wider block ${
                  isKurthiMode ? 'text-[#8F702E]' : 'text-red-700'
                }`}
              >
                {isKurthiMode
                  ? 'Section 6 · Kurthi & Other Dresses Conversion (Manual Input Only)'
                  : 'Section 6 · Blouse Conversion Management (Manual Input Only)'}
              </span>
              <h3 className="text-base sm:text-lg font-black text-[#111111]">
                {isKurthiMode
                  ? `Kurthi & Other Dresses Conversion Entry (${unit === 'cm' ? 'CM' : '"'})`
                  : `Manual Cutting Conversion Entry (${unit === 'cm' ? 'CM' : '"'})`}
              </h3>
              <p className="text-xs text-[#4A3E2D]">
                Type customer measurements directly in the left Main Body Measurements table. Right side boxes accept manual working inputs (e.g. 15/2, 45, 20.5, 20+1) and final converted numbers (FC, FH, SH, AH, BH, S1–S5).
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {savedDbStatus && (
                <span className="h-9 px-3 rounded-[8px] bg-emerald-50 border border-emerald-300 text-emerald-800 text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{savedDbStatus}</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => void handleSaveInlineMeasurements(false)}
                disabled={isSavingMeasurements || isSavingConversion}
                className="h-9 px-3.5 rounded-[8px] bg-[#080808] hover:bg-[#1E1A12] text-[#D6B66B] border border-[#D6B66B] text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>{isSavingMeasurements ? 'Saving...' : 'Save Measurements'}</span>
              </button>
              <button
                type="button"
                onClick={handleSaveManualConversion}
                disabled={isSavingConversion || isSavingMeasurements}
                className="h-9 px-4 rounded-[8px] bg-[#16834A] hover:bg-[#126C3C] text-white text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>{isSavingConversion ? 'Saving...' : 'Save Measurements & Conversions'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  printStitchingConversionSlip4x6(
                    orderWithCurrentConversions,
                    buildMeasurementPrintPayload().values,
                    { theme: conversionSectionTab }
                  )
                }
                className={`h-9 px-3.5 rounded-[6px] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  isKurthiMode
                    ? 'bg-blue-900 hover:bg-blue-950'
                    : 'bg-[#B89545] hover:bg-[#3F121D]'
                }`}
                title="Print A6 2-Fold Stitching Slip (2 Columns: FC–BH & S1–S5)"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Print A6 Slip</span>
              </button>
            </div>
          </div>

          {/* TWO-COLUMN APPROVED CONVERSION WORKSHEET */}
          {(() => {
            const payloadVals = buildMeasurementPrintPayload().values || {};
            const dynamicPlan = buildDynamicMeasurementPlan(resolvedOrderType, order.garmentQuantities || []);
            const unitLabel = unit === 'cm' ? 'CM' : '"';
            const getExistingVal = (code: string, key: string, orderField?: string, legacyKeys?: string[]) => {
              if (Object.prototype.hasOwnProperty.call(localMeasurements, key)) {
                return localMeasurements[key];
              }
              if (payloadVals[key]) return payloadVals[key];
              if (orderField && (order.measurements as any)[orderField] !== undefined && (order.measurements as any)[orderField] !== '') {
                return String((order.measurements as any)[orderField]);
              }
              if (Array.isArray(order.measurements?.customFields)) {
                const cf = order.measurements.customFields.find(
                  (f) => f.code === key || f.id === key || f.code === code
                );
                if (cf) {
                  const cfVal = cf.note !== undefined && cf.note !== '' ? String(cf.note) : cf.value !== '' && cf.value !== undefined ? String(cf.value) : '';
                  if (cfVal) return cfVal;
                }
              }
              const fromOrderMeas = resolveSavedMeasurementValue(order.measurements as any, key, [...(legacyKeys || []), code]);
              if (fromOrderMeas) return fromOrderMeas;
              const fromCust = resolveSavedMeasurementValue(customerDict, key, [...(legacyKeys || []), code]);
              if (fromCust) return fromCust;
              return '';
            };

            const renderSquareInput = (
              boxKey: string,
              insideLabel?: string,
              decimalOnly: boolean = false,
              sizeClass: string = 'w-16 h-14 sm:w-[72px] sm:h-[62px]'
            ) => {
              const val = worksheetBoxValues[boxKey] ?? '';
              return (
                <div
                  key={boxKey}
                  className={`${sizeClass} border-2 border-[#111111] bg-white flex flex-col items-center justify-center relative focus-within:ring-2 focus-within:ring-[#D6B66B] focus-within:bg-[#FFFDF7]`}
                >
                  {insideLabel && (
                    <span className="text-[11px] font-black text-[#111111] leading-none pt-1 select-none">
                      {insideLabel}
                    </span>
                  )}
                  <input
                    type="text"
                    inputMode={decimalOnly ? 'decimal' : 'text'}
                    aria-label={insideLabel ? `${insideLabel} (${boxKey})` : boxKey}
                    value={val}
                    onChange={(e) => handleWorksheetBoxChange(boxKey, e.target.value, decimalOnly)}
                    placeholder={insideLabel && !val ? '' : ''}
                    className="w-full flex-1 !px-1 !py-0 !border-0 !shadow-none text-center font-black text-base text-[#111111] bg-transparent focus:outline-none"
                  />
                </div>
              );
            };

            const renderRoundedInput = (
              boxKey: string,
              insideLabel?: string,
              sizeClass: string = 'w-44 h-16'
            ) => {
              const val = worksheetBoxValues[boxKey] ?? '';
              return (
                <div
                  key={boxKey}
                  className={`${sizeClass} border-2 border-[#111111] rounded-[8px] bg-white flex flex-col items-center justify-center px-2 py-1 focus-within:ring-2 focus-within:ring-[#1A1710]`}
                >
                  {insideLabel && (
                    <span className="text-xs font-black text-[#111111] leading-none pt-0.5 select-none">
                      {insideLabel}
                    </span>
                  )}
                  <input
                    type="text"
                    aria-label={insideLabel ? `${insideLabel} (${boxKey})` : boxKey}
                    value={val}
                    onChange={(e) => handleWorksheetBoxChange(boxKey, e.target.value, false)}
                    className="w-full flex-1 text-center font-black text-sm text-[#111111] bg-transparent focus:outline-none"
                  />
                </div>
              );
            };

            const hasAnyExistingMeas =
              dynamicPlan.bodyMeasurements.some((d) => Boolean(getExistingVal(d.code, d.key, d.orderField, d.legacyKeys))) ||
              dynamicPlan.sleeveMeasurements.some((s) => Boolean(getExistingVal(s.code, s.key, undefined, s.legacyKeys)));

            return (
              <div className="space-y-3">
                {!hasAnyExistingMeas && (
                  <div className="px-3.5 py-2.5 rounded-[8px] border border-amber-300 bg-amber-50 text-amber-950 text-xs font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      Enter measurements directly in the <strong>MAIN BODY MEASUREMENTS</strong> table below for <strong>{order.customer.customerName || 'this order'}</strong> — Blouse/Sleeve auto-conversions (BH, Armhole, Neck N, SL1–SL5) update live and save to MariaDB.
                    </span>
                  </div>
                )}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT COLUMN: EDITABLE MAIN BODY MEASUREMENTS TABLE (01-08, 09-18, 19 & SL1-SL5) */}
                <div className={`lg:col-span-5 border-2 bg-white overflow-hidden rounded-[6px] ${isKurthiMode ? 'border-blue-700' : 'border-[#1e3a5f]'}`}>
                  <table className="w-full text-base border-collapse">
                    <thead>
                      <tr className={`text-white ${isKurthiMode ? 'bg-blue-700' : 'bg-[#1e3a5f]'}`}>
                        <th
                          colSpan={3}
                          className="py-2.5 px-3 text-left text-xs font-black uppercase tracking-wider"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span>MAIN BODY MEASUREMENTS ({unitLabel})</span>
                            <button
                              type="button"
                              disabled={isSavingMeasurements}
                              onClick={() => void handleSaveInlineMeasurements(false)}
                              className="px-3 py-1.5 rounded bg-[#D6B66B] hover:bg-[#E5C980] text-[#080808] text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{isSavingMeasurements ? 'Saving...' : 'Save'}</span>
                            </button>
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {dynamicPlan.bodyMeasurements.map((d) => {
                        const v = getExistingVal(d.code, d.key, d.orderField, d.legacyKeys);
                        return (
                          <tr key={d.code} className="border-b border-[#D6B66B] focus-within:bg-[#FFFDF7]">
                            <td className="py-2.5 px-2 w-11 text-center font-bold text-[#1A1710] border-r border-[#D6B66B]">
                              {d.code}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-[#111111] border-r border-[#D6B66B]">
                              {d.label}
                            </td>
                            <td className="p-0 w-32 sm:w-36">
                              <input
                                type="text"
                                inputMode="decimal"
                                aria-label={`${d.code} ${d.label}`}
                                value={v}
                                onChange={(e) => handleInlineMeasurementChange(d.key, e.target.value)}
                                placeholder="—"
                                className="w-full h-12 sm:h-14 !px-1.5 !py-0 !border-0 !shadow-none text-center font-black text-lg text-[#1A1710] bg-transparent focus:bg-[#FFF8E7] focus:ring-2 focus:ring-inset focus:ring-[#D6B66B] focus:outline-none"
                              />
                            </td>
                          </tr>
                        );
                      })}

                      {dynamicPlan.garmentHeightFields.length > 0 && (
                        <>
                          <tr className="bg-[#1e3a5f] text-white">
                            <td
                              colSpan={3}
                              className="py-2.5 px-3 text-xs font-black uppercase tracking-wider"
                            >
                              GARMENT-SPECIFIC HEIGHT
                            </td>
                          </tr>
                          {dynamicPlan.garmentHeightFields.map((hf) => {
                            const v = getExistingVal(
                              hf.isFullHeight ? 'FH' : 'HT',
                              hf.key,
                              undefined,
                              hf.fallbackRefKey ? [hf.fallbackRefKey] : undefined
                            );
                            return (
                              <tr key={hf.key} className="border-b border-[#D6B66B] focus-within:bg-[#FFFDF7]">
                                <td className="py-2.5 px-2 w-11 text-center font-bold text-[#1A1710] border-r border-[#D6B66B]">
                                  {hf.isFullHeight ? 'FH' : 'HT'}
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-[#111111] border-r border-[#D6B66B]">
                                  {hf.label}
                                </td>
                                <td className="p-0 w-32 sm:w-36">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    aria-label={hf.label}
                                    value={v}
                                    onChange={(e) => handleInlineMeasurementChange(hf.key, e.target.value)}
                                    placeholder="—"
                                    className="w-full h-12 sm:h-14 !px-1.5 !py-0 !border-0 !shadow-none text-center font-black text-lg text-[#1A1710] bg-transparent focus:bg-[#FFF8E7] focus:ring-2 focus:ring-inset focus:ring-[#D6B66B] focus:outline-none"
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </>
                      )}

                      {dynamicPlan.skirtLengthFields.length > 0 && (
                        <>
                          <tr className="bg-[#1e3a5f] text-white">
                            <td
                              colSpan={3}
                              className="py-2.5 px-3 text-xs font-black uppercase tracking-wider"
                            >
                              SKIRT LENGTH (CUSTOMER SPECIFIED)
                            </td>
                          </tr>
                          {dynamicPlan.skirtLengthFields.map((sf) => {
                            const v = getExistingVal('SK', sf.key);
                            return (
                              <tr key={sf.key} className="border-b border-[#D6B66B] focus-within:bg-[#FFFDF7]">
                                <td className="py-2.5 px-2 w-11 text-center font-bold text-[#1A1710] border-r border-[#D6B66B]">
                                  SK
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-[#111111] border-r border-[#D6B66B]">
                                  {sf.label}
                                </td>
                                <td className="p-0 w-32 sm:w-36">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    aria-label={sf.label}
                                    value={v}
                                    onChange={(e) => handleInlineMeasurementChange(sf.key, e.target.value)}
                                    placeholder="—"
                                    className="w-full h-12 sm:h-14 !px-1.5 !py-0 !border-0 !shadow-none text-center font-black text-lg text-[#1A1710] bg-transparent focus:bg-[#FFF8E7] focus:ring-2 focus:ring-inset focus:ring-[#D6B66B] focus:outline-none"
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </>
                      )}

                      {dynamicPlan.includeSleeves && (
                        <>
                          <tr className="bg-[#1e3a5f] text-white">
                            <td
                              colSpan={3}
                              className="py-2.5 px-3 text-xs font-black uppercase tracking-wider"
                            >
                              SLEEVE CATEGORIES (SL1–SL5)
                            </td>
                          </tr>
                          {dynamicPlan.sleeveMeasurements.map((s) => {
                            const v = getExistingVal(s.code, s.key, undefined, s.legacyKeys);
                            return (
                              <tr key={s.code} className="border-b border-[#D6B66B] last:border-b-0 focus-within:bg-[#FFFDF7]">
                                <td className="py-2.5 px-2 w-11 text-center font-bold text-[#1A1710] border-r border-[#D6B66B]">
                                  {s.code}
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-[#111111] border-r border-[#D6B66B]">
                                  {s.label}
                                </td>
                                <td className="p-0 w-32 sm:w-36">
                                  <input
                                    type="text"
                                    inputMode="text"
                                    aria-label={`${s.code} ${s.label}`}
                                    value={v}
                                    onChange={(e) => handleInlineMeasurementChange(s.key, e.target.value)}
                                    placeholder="e.g. 6/14"
                                    className="w-full h-12 sm:h-14 !px-1.5 !py-0 !border-0 !shadow-none text-center font-black text-lg text-[#1A1710] bg-transparent focus:bg-[#FFF8E7] focus:ring-2 focus:ring-inset focus:ring-[#D6B66B] focus:outline-none"
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* RIGHT COLUMN: CONVERSION INPUT BOXES (MATCHING REFERENCE DESIGN) */}
                <div
                  className={`lg:col-span-7 rounded-[8px] border p-5 sm:p-6 flex flex-col items-center gap-6 ${
                    isKurthiMode
                      ? 'bg-[#F5EBD0]/70 border-blue-300'
                      : 'bg-[#FFFDF7]/50 border-[#EFE8D8]'
                  }`}
                >
                  {/* Top Section: Left Cluster (3x2 + 5 vertical boxes) & Right Cluster (Top box, BH box, 4 joined boxes, rounded box) */}
                  <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                    {/* Left Cluster (7 cols) */}
                    <div className="md:col-span-7 flex flex-col items-center gap-3">
                      {/* Top FC row: 2x2 for Kurthi, 3x2 for Blouse */}
                      <div className="flex items-center gap-4">
                        {renderSquareInput('fc_box1')}
                        {!isKurthiMode && renderSquareInput('fc_box2')}
                        {renderSquareInput('fc_box3', isKurthiMode ? undefined : 'FC')}
                      </div>

                      {/* Second FH row: 2x2 for Kurthi, 3x2 for Blouse */}
                      <div className="flex items-center gap-4">
                        {renderSquareInput('fh_box1')}
                        {!isKurthiMode && renderSquareInput('fh_box2')}
                        {renderSquareInput('fh_box3', isKurthiMode ? undefined : 'FH')}
                      </div>

                      {/* 5 Vertical Stacked Boxes centered under the middle box */}
                      <div className="flex flex-col items-center gap-3 pt-1">
                        {renderSquareInput('mid_box1')}
                        {renderSquareInput('mid_box2')}
                        {renderSquareInput('mid_box3')}
                        {renderSquareInput('mid_box4')}
                        {renderSquareInput('mid_box5')}
                      </div>
                    </div>

                    {/* Right Cluster (5 cols): Blouse shows BH/Sleeves/N here; Kurthi shows Top Types (GT..FH) + 3+2 Sleeves here and moves BH/Sleeves/N to bottom */}
                    <div className="md:col-span-5 flex flex-col items-center gap-4">
                      {!isKurthiMode ? (
                        <>
                          {renderSquareInput('bh_top_box', undefined, false, 'w-36 h-13')}
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-xs font-black uppercase text-[#111111] leading-none">
                              BH
                            </span>
                            <div className="w-36 min-h-[5.5rem] border-2 border-[#111111] bg-white flex flex-col items-center justify-center px-1.5 py-1 relative">
                              <textarea
                                aria-label="bh_box"
                                rows={3}
                                value={worksheetBoxValues['bh_box'] ?? ''}
                                onChange={(e) => {
                                  handleWorksheetBoxChange('bh_box', e.target.value, false);
                                  e.target.style.height = 'auto';
                                  e.target.style.height = `${e.target.scrollHeight}px`;
                                }}
                                className="w-full text-center font-black text-sm text-[#111111] bg-transparent focus:outline-none focus:bg-[#FFFDF7] resize-none overflow-hidden leading-snug"
                              />
                            </div>
                          </div>

                          {/* Inverted Pyramid: 3 equal boxes in Row 1 (S1-S3) + 2 equal boxes centered in Row 2 (S4-S5), centered S1-S5 watermark disappears on entry */}
                          <div className="-ml-6 inline-flex flex-col items-center">
                            <div className="inline-flex border-2 border-[#111111] bg-white">
                              {(
                                [
                                  { key: 'bh_sub1', mark: 'S1' },
                                  { key: 'bh_sub2', mark: 'S2' },
                                  { key: 'bh_sub3', mark: 'S3' },
                                ] as const
                              ).map((cell, idx) => {
                                const val =
                                  worksheetBoxValues[cell.key] ??
                                  customerExistingDefaults[`main_${cell.mark.toLowerCase()}`] ??
                                  '';
                                return (
                                  <div
                                    key={cell.key}
                                    className={`relative w-20 h-13 ${idx < 2 ? 'border-r-2 border-[#111111]' : ''}`}
                                  >
                                    {!val && (
                                      <span className="absolute inset-0 flex items-center justify-center text-lg font-black text-[#111111]/20 pointer-events-none select-none">
                                        {cell.mark}
                                      </span>
                                    )}
                                    <input
                                      type="text"
                                      aria-label={`${cell.mark} (${cell.key})`}
                                      value={val}
                                      onChange={(e) => handleWorksheetBoxChange(cell.key, e.target.value, false)}
                                      className="relative z-10 w-full h-full !px-1 !py-0 !border-0 !shadow-none text-center font-black text-base text-[#111111] bg-transparent focus:outline-none focus:bg-[#FFFDF7]/60"
                                    />
                                  </div>
                                );
                              })}
                            </div>
                            <div className="inline-flex border-x-2 border-b-2 border-[#111111] bg-white">
                              {(
                                [
                                  { key: 'bh_sub4', mark: 'S4' },
                                  { key: 'bh_sub5', mark: 'S5' },
                                ] as const
                              ).map((cell, idx) => {
                                const val =
                                  worksheetBoxValues[cell.key] ??
                                  customerExistingDefaults[`main_${cell.mark.toLowerCase()}`] ??
                                  '';
                                return (
                                  <div
                                    key={cell.key}
                                    className={`relative w-20 h-13 ${idx === 0 ? 'border-r-2 border-[#111111]' : ''}`}
                                  >
                                    {!val && (
                                      <span className="absolute inset-0 flex items-center justify-center text-lg font-black text-[#111111]/20 pointer-events-none select-none">
                                        {cell.mark}
                                      </span>
                                    )}
                                    <input
                                      type="text"
                                      aria-label={`${cell.mark} (${cell.key})`}
                                      value={val}
                                      onChange={(e) => handleWorksheetBoxChange(cell.key, e.target.value, false)}
                                      className="relative z-10 w-full h-full !px-1 !py-0 !border-0 !shadow-none text-center font-black text-base text-[#111111] bg-transparent focus:outline-none focus:bg-[#FFFDF7]/60"
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Split Rounded Box under 5 joined boxes: First = Front Neck Height (FN), Second = Back Neck Height (BN) */}
                          <div className="w-56 h-16 border-2 border-[#111111] rounded-[8px] bg-white flex overflow-hidden shadow-xs">
                            <div className="w-1/2 border-r-2 border-[#111111] flex flex-col items-center justify-center px-1 py-0.5 bg-[#FFFDF7]/50">
                              <span className="text-[10px] font-black text-[#111111] leading-none mb-0.5">
                                FN
                              </span>
                              <input
                                type="text"
                                inputMode="decimal"
                                aria-label="Front Neck Height (right_note_box)"
                                value={worksheetBoxValues['right_note_box'] || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val !== '' && !/^[0-9./+\-\s]*$/.test(val)) return;
                                  handleWorksheetBoxChange('right_note_box', val, false);
                                }}
                                placeholder="Front"
                                className="w-full !px-1 !py-0.5 !border-0 !shadow-none text-center text-base font-black text-[#1A1710] bg-transparent focus:bg-[#FFF8E7] rounded focus:outline-none"
                              />
                            </div>
                            <div className="w-1/2 flex flex-col items-center justify-center px-1 py-0.5 bg-[#FFFDF7]/50">
                              <span className="text-[10px] font-black text-[#111111] leading-none mb-0.5">
                                BN
                              </span>
                              <input
                                type="text"
                                inputMode="decimal"
                                aria-label="Back Neck Height (neck_entry_box)"
                                value={worksheetBoxValues['neck_entry_box'] || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val !== '' && !/^[0-9./+\-\s]*$/.test(val)) return;
                                  handleWorksheetBoxChange('neck_entry_box', val, false);
                                }}
                                placeholder="Back"
                                className="w-full !px-1 !py-0.5 !border-0 !shadow-none text-center text-base font-black text-[#1A1710] bg-transparent focus:bg-[#FFF8E7] rounded focus:outline-none"
                              />
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="w-full flex flex-col items-center gap-4">
                          {/* Top Types (11–18) Auto-Filled Measurement Boxes with Short Names */}
                          <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {(
                              [
                                { key: 'kurthi_top_gt', label: 'GT', title: '11 · Gagra Top' },
                                { key: 'kurthi_top_st', label: 'ST', title: '12 · Skirt Top' },
                                { key: 'kurthi_top_jt', label: 'JT', title: '13 · Jean Top' },
                                { key: 'kurthi_top_kt', label: 'KT', title: '14 · Kurthi' },
                                { key: 'kurthi_top_sht', label: 'SHT', title: '15 · Short Top' },
                                { key: 'kurthi_top_lt', label: 'LT', title: '16 · Long Top' },
                                { key: 'kurthi_top_af', label: 'AF', title: '17 · Anarkali / Frock' },
                                { key: 'kurthi_top_fh', label: 'FH', title: '18 · Full Height' },
                              ] as const
                            ).map((top) => (
                              <div key={top.key} className="flex flex-col items-center gap-1" title={top.title}>
                                {renderSquareInput(top.key, top.label, false, 'w-full h-14')}
                              </div>
                            ))}
                          </div>

                          {/* 5 Sleeve Boxes from Measurements in 3 + 2 Inverted Pyramid */}
                          <div className="inline-flex flex-col items-center pt-1">
                            <div className="inline-flex border-2 border-[#111111] bg-white">
                              {(
                                [
                                  { key: 'kurthi_top_s1', mark: 'S1' },
                                  { key: 'kurthi_top_s2', mark: 'S2' },
                                  { key: 'kurthi_top_s3', mark: 'S3' },
                                ] as const
                              ).map((cell, idx) => {
                                const val = worksheetBoxValues[cell.key] ?? '';
                                return (
                                  <div
                                    key={cell.key}
                                    className={`relative w-16 h-12 ${idx < 2 ? 'border-r-2 border-[#111111]' : ''}`}
                                  >
                                    {!val && (
                                      <span className="absolute inset-0 flex items-center justify-center text-lg font-black text-[#111111]/20 pointer-events-none select-none">
                                        {cell.mark}
                                      </span>
                                    )}
                                    <input
                                      type="text"
                                      aria-label={`${cell.mark} (${cell.key})`}
                                      value={val}
                                      onChange={(e) => handleWorksheetBoxChange(cell.key, e.target.value, false)}
                                      className="relative z-10 w-full h-full text-center font-black text-sm text-[#111111] bg-transparent focus:outline-none focus:bg-[#F5EBD0]/60 px-1"
                                    />
                                  </div>
                                );
                              })}
                            </div>
                            <div className="inline-flex border-x-2 border-b-2 border-[#111111] bg-white">
                              {(
                                [
                                  { key: 'kurthi_top_s4', mark: 'S4' },
                                  { key: 'kurthi_top_s5', mark: 'S5' },
                                ] as const
                              ).map((cell, idx) => {
                                const val = worksheetBoxValues[cell.key] ?? '';
                                return (
                                  <div
                                    key={cell.key}
                                    className={`relative w-16 h-12 ${idx === 0 ? 'border-r-2 border-[#111111]' : ''}`}
                                  >
                                    {!val && (
                                      <span className="absolute inset-0 flex items-center justify-center text-lg font-black text-[#111111]/20 pointer-events-none select-none">
                                        {cell.mark}
                                      </span>
                                    )}
                                    <input
                                      type="text"
                                      aria-label={`${cell.mark} (${cell.key})`}
                                      value={val}
                                      onChange={(e) => handleWorksheetBoxChange(cell.key, e.target.value, false)}
                                      className="relative z-10 w-full h-full text-center font-black text-sm text-[#111111] bg-transparent focus:outline-none focus:bg-[#F5EBD0]/60 px-1"
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* 3 Rows x 2 Columns Boxes below Sleeves */}
                          <div className="grid grid-cols-2 gap-3 pt-2">
                            {(
                              [
                                'kurthi_extra_r1c1',
                                'kurthi_extra_r1c2',
                                'kurthi_extra_r2c1',
                                'kurthi_extra_r2c2',
                                'kurthi_extra_r3c1',
                                'kurthi_extra_r3c2',
                              ] as const
                            ).map((boxKey) => renderSquareInput(boxKey, undefined, false, 'w-16 h-12'))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Blouse: SH & AH Rounded Boxes | Kurthi: Tops (+2) Row & Sleeves (Numerator +2) Row */}
                  {!isKurthiMode ? (
                    <div className="w-full flex flex-wrap items-center justify-center gap-8 sm:gap-16 pt-2">
                      {renderRoundedInput('left_work_box', 'SH', 'w-48 h-16')}
                      {/* AH Box divided into 3 segments: first 2 combined (calculation/workings) + 3rd separate (AH measurement entry, no auto-calc) */}
                      <div className="w-64 h-16 border-2 border-[#111111] rounded-[8px] bg-white flex overflow-hidden shadow-xs">
                        <div className="w-3/5 border-r-2 border-[#111111] flex flex-col items-center justify-center px-1.5 py-0.5">
                          <span className="text-[10px] font-black text-[#1A1710] leading-none mb-0.5 uppercase tracking-wide">
                            Calc (2/3)
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label="AH Calc (ah_work_box)"
                            value={worksheetBoxValues['ah_work_box'] || ''}
                            onChange={(e) => handleWorksheetBoxChange('ah_work_box', e.target.value, false)}
                            placeholder=""
                            className="w-full !px-1 !py-0.5 !border-0 !shadow-none text-center text-base font-black text-[#111111] bg-transparent focus:bg-[#FFF8E7] rounded focus:outline-none"
                          />
                        </div>
                        <div className="w-2/5 flex flex-col items-center justify-center px-1 py-0.5 bg-[#FFFDF7]/50">
                          <span className="text-[10px] font-black text-[#111111] leading-none mb-0.5">
                            AH
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label="AH Entry (ah_entry_box)"
                            value={worksheetBoxValues['ah_entry_box'] || ''}
                            onChange={(e) => handleWorksheetBoxChange('ah_entry_box', e.target.value, false)}
                            placeholder=""
                            className="w-full !px-1 !py-0.5 !border-0 !shadow-none text-center text-base font-black text-[#1A1710] bg-transparent focus:bg-[#FFF8E7] rounded focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full flex flex-col items-center gap-4 pt-2">
                      {/* Row 1: Tops (+2 Converted Heights) */}
                      <div className="w-full flex flex-col items-center gap-1.5">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#8F702E]">
                          Tops (+2 Converted Heights)
                        </span>
                        <div className="flex flex-wrap items-center justify-center gap-2.5">
                          {(
                            [
                              { key: 'kurthi_conv_gt', label: 'GT' },
                              { key: 'kurthi_conv_st', label: 'ST' },
                              { key: 'kurthi_conv_jt', label: 'JT' },
                              { key: 'kurthi_conv_kt', label: 'KT' },
                              { key: 'kurthi_conv_sht', label: 'SHT' },
                              { key: 'kurthi_conv_lt', label: 'LT' },
                              { key: 'kurthi_conv_af', label: 'AF' },
                              { key: 'kurthi_conv_fh', label: 'FH' },
                            ] as const
                          ).map((top) => (
                            <div key={top.key} className="flex flex-col items-center gap-1">
                              {renderSquareInput(top.key, top.label, false, 'w-14 h-13')}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Row 2: Sleeves (+2 Converted / Top-Left Box) */}
                      <div className="w-full flex flex-col items-center gap-1.5">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#8F702E]">
                          Sleeves (+2 Converted / Top-Left Box)
                        </span>
                        <div className="flex flex-wrap items-center justify-center gap-3">
                          {(
                            [
                              { key: 'kurthi_conv_s1', label: 'S1' },
                              { key: 'kurthi_conv_s2', label: 'S2' },
                              { key: 'kurthi_conv_s3', label: 'S3' },
                              { key: 'kurthi_conv_s4', label: 'S4' },
                              { key: 'kurthi_conv_s5', label: 'S5' },
                            ] as const
                          ).map((sl) => (
                            <div key={sl.key} className="flex flex-col items-center gap-1">
                              {renderSquareInput(sl.key, sl.label, false, 'w-14 h-13')}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Bottom Main Converted Measurements & S1–S5 (Blouse Mode Only) */}
                  {!isKurthiMode && (
                    <>
                      <div className="flex flex-col items-center gap-2.5 pt-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#1A1710] mb-1">
                          Converted Main Measurements (Numeric / Decimal)
                        </span>
                        {(
                          [
                            { key: 'main_fc', label: 'FC', title: 'Front Chest' },
                            { key: 'main_fh', label: 'FH', title: 'Front Hip' },
                            { key: 'main_sh', label: 'SH', title: 'Shoulder' },
                            { key: 'main_ah', label: 'AH', title: 'Armhole' },
                            { key: 'main_bh', label: 'BH', title: 'Blouse Height (08)' },
                          ] as const
                        ).map((item) => (
                          <div key={item.key} className="flex items-center gap-4">
                            <span
                              className="w-10 text-right text-lg font-black text-[#111111]"
                              title={item.title}
                            >
                              {item.label}
                            </span>
                            {renderSquareInput(item.key, undefined, false, 'w-20 h-13')}
                          </div>
                        ))}
                      </div>

                      {/* Bottom 5 Sleeve Boxes: S1, S2, S3, S4, S5 (Auto-filled as right numerator / left converted denominator) */}
                      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        {(
                          [
                            { key: 'main_s1', label: 'S1' },
                            { key: 'main_s2', label: 'S2' },
                            { key: 'main_s3', label: 'S3' },
                            { key: 'main_s4', label: 'S4' },
                            { key: 'main_s5', label: 'S5' },
                          ] as const
                        ).map((sl) => (
                          <div key={sl.key} className="flex flex-col items-center gap-1">
                            <span className="text-xs font-black text-[#111111]">{sl.label}</span>
                            {renderSquareInput(sl.key, undefined, false, 'w-16 h-12')}
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {/* Bottom Block for Kurthi Mode: Left = BH Top, BH, Manual 3+2 Sleeves, BH Bottom | Right = 4 Boxes (FN/BN auto-fill + 2 manual hyphenated boxes) */}
                  {isKurthiMode && (
                    <div className="w-full pt-4 mt-2 border-t border-[#D58A24]/40 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                      {/* Left Side: Top Box, Second Box (same size, no BH label), 3+2 Sleeves, Bottom Box */}
                      <div className="md:col-span-6 flex flex-col items-center gap-4">
                        {renderSquareInput('bh_top_box', undefined, false, 'w-36 h-13')}
                        {renderSquareInput('bh_box', undefined, false, 'w-36 h-13')}

                        <div className="inline-flex flex-col items-center">
                          <div className="inline-flex border-2 border-[#111111] bg-white">
                            {(
                              [
                                { key: 'bh_sub1', mark: 'S1' },
                                { key: 'bh_sub2', mark: 'S2' },
                                { key: 'bh_sub3', mark: 'S3' },
                              ] as const
                            ).map((cell, idx) => {
                              const val = worksheetBoxValues[cell.key] ?? '';
                              return (
                                <div
                                  key={cell.key}
                                  className={`relative w-16 h-12 ${idx < 2 ? 'border-r-2 border-[#111111]' : ''}`}
                                >
                                  {!val && (
                                    <span className="absolute inset-0 flex items-center justify-center text-lg font-black text-[#111111]/20 pointer-events-none select-none">
                                      {cell.mark}
                                    </span>
                                  )}
                                  <input
                                    type="text"
                                    aria-label={`${cell.mark} (${cell.key})`}
                                    value={val}
                                    onChange={(e) => handleWorksheetBoxChange(cell.key, e.target.value, false)}
                                    className="relative z-10 w-full h-full text-center font-black text-sm text-[#111111] bg-transparent focus:outline-none focus:bg-[#F5EBD0]/60 px-1"
                                  />
                                </div>
                              );
                            })}
                          </div>
                          <div className="inline-flex border-x-2 border-b-2 border-[#111111] bg-white">
                            {(
                              [
                                { key: 'bh_sub4', mark: 'S4' },
                                { key: 'bh_sub5', mark: 'S5' },
                              ] as const
                            ).map((cell, idx) => {
                              const val = worksheetBoxValues[cell.key] ?? '';
                              return (
                                <div
                                  key={cell.key}
                                  className={`relative w-16 h-12 ${idx === 0 ? 'border-r-2 border-[#111111]' : ''}`}
                                >
                                  {!val && (
                                    <span className="absolute inset-0 flex items-center justify-center text-lg font-black text-[#111111]/20 pointer-events-none select-none">
                                      {cell.mark}
                                    </span>
                                  )}
                                  <input
                                    type="text"
                                    aria-label={`${cell.mark} (${cell.key})`}
                                    value={val}
                                    onChange={(e) => handleWorksheetBoxChange(cell.key, e.target.value, false)}
                                    className="relative z-10 w-full h-full text-center font-black text-sm text-[#111111] bg-transparent focus:outline-none focus:bg-[#F5EBD0]/60 px-1"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {renderSquareInput('bh_bottom_box', undefined, false, 'w-36 h-13')}
                      </div>

                      {/* Right Side: 4 Boxes (Left 2 = Front Neck & Back Neck auto-filled, Right 2 = Manual 3-5 / 8-2) */}
                      <div className="md:col-span-6 flex items-center justify-center">
                        <div className="grid grid-cols-2 gap-4">
                          {/* Row 1 Left: Front Neck (FN) */}
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-[11px] font-black uppercase text-blue-800 leading-none">
                              FN (Front Neck)
                            </span>
                            {renderSquareInput('kurthi_front_neck', undefined, false, 'w-20 h-14')}
                          </div>

                          {/* Row 1 Right: Manual Box 1 (e.g. 3-5) */}
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-[11px] font-black uppercase text-transparent select-none leading-none">
                              M1
                            </span>
                            <div className="w-20 h-14 border-2 border-[#111111] bg-white flex items-center justify-center">
                              <input
                                type="text"
                                inputMode="text"
                                aria-label="Kurthi manual pair 1 (kurthi_neck_right1)"
                                value={worksheetBoxValues['kurthi_neck_right1'] || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val !== '' && !/^\d*(?:\.\d*)?(?:-\d*(?:\.\d*)?)?$/.test(val)) return;
                                  handleWorksheetBoxChange('kurthi_neck_right1', val, false);
                                }}
                                placeholder="3-5"
                                className="w-full h-full text-center font-black text-sm text-[#111111] bg-transparent focus:outline-none focus:bg-[#F5EBD0]/60 px-1"
                              />
                            </div>
                          </div>

                          {/* Row 2 Left: Back Neck (BN) */}
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-[11px] font-black uppercase text-blue-800 leading-none">
                              BN (Back Neck)
                            </span>
                            {renderSquareInput('kurthi_back_neck', undefined, false, 'w-20 h-14')}
                          </div>

                          {/* Row 2 Right: Manual Box 2 (e.g. 8-2) */}
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-[11px] font-black uppercase text-transparent select-none leading-none">
                              M2
                            </span>
                            <div className="w-20 h-14 border-2 border-[#111111] bg-white flex items-center justify-center">
                              <input
                                type="text"
                                inputMode="text"
                                aria-label="Kurthi manual pair 2 (kurthi_neck_right2)"
                                value={worksheetBoxValues['kurthi_neck_right2'] || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val !== '' && !/^\d*(?:\.\d*)?(?:-\d*(?:\.\d*)?)?$/.test(val)) return;
                                  handleWorksheetBoxChange('kurthi_neck_right2', val, false);
                                }}
                                placeholder="8-2"
                                className="w-full h-full text-center font-black text-sm text-[#111111] bg-transparent focus:outline-none focus:bg-[#F5EBD0]/60 px-1"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Brief Box: A6 2-Fold Stitching Slip Print Button */}
                  <div
                    className={`w-full max-w-md mt-2 p-3 rounded-[8px] bg-white border-2 shadow-xs flex items-center justify-between gap-3 ${
                      isKurthiMode ? 'border-blue-600/50' : 'border-[#B89545]/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-black uppercase tracking-wider ${
                          isKurthiMode ? 'text-blue-800' : 'text-[#8F702E]'
                        }`}
                      >
                        A6 Stitching Slip (2-Fold)
                      </div>
                      <div className="text-[11px] font-semibold text-[#4A3E2D]">
                        Top &amp; Bottom Folds · Order, Name, R.NO, Due
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        printStitchingConversionSlip4x6(
                          orderWithCurrentConversions,
                          buildMeasurementPrintPayload().values,
                          { theme: conversionSectionTab }
                        )
                      }
                      className={`h-9 px-3.5 rounded-lg text-white text-xs font-black flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs ${
                        isKurthiMode
                          ? 'bg-blue-700 hover:bg-blue-800'
                          : 'bg-[#B89545] hover:bg-[#3F121D]'
                      }`}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print A6</span>
                    </button>
                  </div>
                </div>
              </div>
              </div>
            );
          })()}
        </div>
        )}

        {/* IMPORTANT SECTION 1: ESSENTIAL ORDER & CUSTOMER DATA */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          
          {/* Customer & Target Due Date */}
          <div className="md:col-span-2 bg-white rounded-[8px] border border-[#EFE8D8] p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2">
              <span className="text-xs font-black text-[#4A3E2D] uppercase tracking-wider">
                Production Order Info
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#4A3E2D]">Priority:</span>
                <span className={`px-2.5 py-0.5 rounded text-xs font-black uppercase ${
                  order.billing.priority === 'Express' ? 'bg-red-600 text-white' :
                  order.billing.priority === 'Urgent' ? 'bg-[#FFFDF7]0 text-white' :
                  'bg-blue-100 text-blue-900'
                }`}>
                  {order.billing.priority}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-bold text-[#4A3E2D] uppercase">Customer</div>
                <div className="text-xl font-black text-[#1A1710] flex items-center gap-1.5 mt-0.5">
                  <User className="w-4 h-4 text-[#4A3E2D]" />
                  <span>{order.customer.customerName}</span>
                </div>
                <div className="text-xs font-bold text-[#4A3E2D] mt-1 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#1A1710]" />
                  <span>{order.customer.primaryPhone}</span>
                  {order.customer.secondaryPhone && <span>/ {order.customer.secondaryPhone}</span>}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-[#4A3E2D] uppercase">Delivery Target</div>
                <div className="text-xl font-black text-red-600 flex items-center gap-1.5 mt-0.5">
                  <Calendar className="w-4 h-4" />
                  <span>Due: {formatDateDDMMYYYY(order.billing.dueDate)}</span>
                </div>
                <div className="text-xs text-[#4A3E2D] font-semibold mt-1">
                  Order Date: {formatDateDDMMYYYY(order.billing.orderDate)}
                </div>
              </div>
            </div>

            {order.billing.deliveryNotes && (
              <div className="p-2.5 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] text-xs text-[#111111]">
                <strong>Delivery Directive:</strong> {order.billing.deliveryNotes}
              </div>
            )}
          </div>

          {/* Progress & Cut Count */}
          <div className="bg-white rounded-[8px] border border-[#EFE8D8] p-5 shadow-sm flex flex-col justify-between space-y-3">
            <div>
              <span className="text-xs font-black text-[#4A3E2D] uppercase tracking-wider block mb-1">
                Cutting Progress
              </span>
              <div className="text-3xl font-black text-[#1A1710]">
                {completedGarments} / {totalGarments} <span className="text-base font-bold text-[#4A3E2D]">Cut</span>
              </div>
              <div className="w-full h-3 bg-[#F5EBD0] rounded-[6px] overflow-hidden border border-[#EFE8D8] mt-3">
                <div 
                  className={`h-full transition-all duration-300 ${
                    completedGarments === totalGarments ? 'bg-[#16834A]' : 'bg-[#1A1710]'
                  }`}
                  style={{ width: `${totalGarments > 0 ? (completedGarments / totalGarments) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div className="text-xs text-[#4A3E2D] font-bold border-t border-[#EFE8D8] pt-2 flex items-center justify-between">
              <span>Status:</span>
              <strong className="text-[#111111] uppercase">{currentStatus.replace(/_/g, ' ')}</strong>
            </div>
          </div>

        </div>

        {/* IMPORTANT SECTION 2: MATERIAL INTAKE CHECKLIST */}
        <div id="section-materials" className="scroll-mt-28 bg-white rounded-[8px] border border-[#EFE8D8] p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#1A1710]" />
              <h3 className="text-base font-black text-[#1A1710] uppercase tracking-wide">
                Material Checklist
              </h3>
            </div>
            <span className="text-xs text-[#4A3E2D] font-semibold">
              Click to toggle: Received • Pending • Not Required
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { key: 'customerMaterial', label: 'Customer Cloth' },
              { key: 'shopMaterial', label: 'Shop Provided' },
              { key: 'liningMaterial', label: 'Lining Cloth' },
              { key: 'twoByTwoMaterial', label: '2x2 Rubia' },
            ].map(item => {
              const val = (matCheck as any)[item.key] as MaterialCheckStatus;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleMaterialToggle(item.key as any, val)}
                  className={`p-3 rounded-[8px] border text-left transition-all cursor-pointer ${
                    val === 'Received' ? 'bg-[#FFFDF7] border-emerald-300 text-emerald-900' :
                    val === 'Pending' ? 'bg-[#FFFDF7] border-amber-400 text-amber-900' :
                    'bg-[#FFFDF7] border-[#EFE8D8] text-[#4A3E2D]'
                  }`}
                >
                  <span className="text-[11px] font-bold uppercase block text-[#4A3E2D]">{item.label}</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-sm font-black">{val}</span>
                    {val === 'Received' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                    {val === 'Pending' && <AlertTriangle className="w-4 h-4 text-amber-600" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* IMPORTANT SECTION 3: GARMENTS TO CUT (ONLY ESSENTIAL TAILORING DETAILS) */}
        <div id="section-garments" className="scroll-mt-28 space-y-4">
          <div className="flex items-center justify-between border-b-2 border-[#D6B66B] pb-2">
            <h3 className="text-xl font-black text-[#1A1710] uppercase tracking-wide flex items-center gap-2">
              <Scissors className="w-5 h-5" />
              <span>Garments for Cutting ({order.garmentSpecs.length} Pieces)</span>
            </h3>
            <span className="text-xs font-bold text-[#4A3E2D]">
              Units: <strong className="text-[#111111] uppercase">{order.measurements.unit}</strong>
            </span>
          </div>

          <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-2xs overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FFFDF7] border-b border-[#EFE8D8] text-[10.5px] font-extrabold uppercase tracking-wider text-[#8F702E]">
                  <th className="py-2.5 px-3 whitespace-nowrap"># / Garment</th>
                  <th className="py-2.5 px-3">Specifications</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8D8]">
                {order.garmentSpecs.map((spec: GarmentSpecification, idx: number) => {
                  const itemTitle = spec.title || `${spec.category} #${spec.garmentNumber}`;
                  const garmentStatus = spec.cuttingStatus || 'Pending';
                  const specBadges = getGarmentSpecBadges(spec);
                  const thumbUrl = Array.isArray(spec.referenceImages) && spec.referenceImages[0]?.url
                    ? spec.referenceImages[0].url
                    : '';

                  return (
                    <tr
                      key={spec.id || idx}
                      className={`align-top transition-colors ${
                        garmentStatus === 'Completed' ? 'bg-emerald-50/30' :
                        garmentStatus === 'In Progress' ? 'bg-[#FFFDF7]' :
                        garmentStatus === 'On Hold' ? 'bg-red-50/30' :
                        'bg-white hover:bg-[#FFFDF7]/60'
                      }`}
                    >
                      {/* # / Garment + Thumb */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <span className={`w-6 h-6 rounded-[5px] flex items-center justify-center font-black text-[11px] shrink-0 ${
                            garmentStatus === 'Completed' ? 'bg-[#16834A] text-white' : 'bg-[#1A1710] text-white'
                          }`}>
                            {idx + 1}
                          </span>
                          {thumbUrl && (
                            <img
                              src={thumbUrl}
                              alt={itemTitle}
                              className="w-20 h-20 rounded-[8px] object-cover border border-[#D6B66B]/60 shrink-0 shadow-xs"
                            />
                          )}
                          <div>
                            <div className="font-extrabold text-sm text-[#111111]">{itemTitle}</div>
                            <div className="text-[11px] font-semibold text-[#4A3E2D]">{spec.category}</div>
                          </div>
                        </div>
                      </td>

                      {/* Compact Specifications */}
                      <td className="py-2.5 px-3 min-w-[200px]">
                        {specBadges.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {specBadges.map((sb, sbIdx) => (
                              <span
                                key={sbIdx}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFFDF7] border border-[#EFE8D8] text-[11px]"
                              >
                                <span className="font-bold text-[#8F702E]">{sb.label}:</span>
                                <span className="font-extrabold text-[#111111]">{sb.value}</span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[#4A3E2D]">—</span>
                        )}
                        {(() => {
                          const rawInstr = String(spec.customerInstructions || '');
                          const displayNote = rawInstr.includes('---SPECS_JSON---') || rawInstr.includes('---FOLD3---')
                            ? (() => {
                                const dec = decodeShopOrderNotes(rawInstr);
                                return [dec.textNotes, dec.fold3Notes].filter(Boolean).join(' · ').trim();
                              })()
                            : rawInstr.trim();
                          if (!spec.tailorInstructions && !displayNote) return null;
                          return (
                            <div className="mt-1 space-y-0.5 text-[11px]">
                              {spec.tailorInstructions && (
                                <div className="text-amber-900 font-semibold">Directive: {spec.tailorInstructions}</div>
                              )}
                              {displayNote && (
                                <div className="text-[#4A3E2D]">Note: {displayNote}</div>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      {/* Compact Status Toggles */}
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 bg-[#F5EBD0] p-0.5 rounded-[7px] border border-[#EFE8D8]">
                          {(['Pending', 'In Progress', 'Completed', 'On Hold'] as const).map(st => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => {
                                if (garmentStatus === st) return;
                                const targetCuttingStatus: CuttingStatus =
                                  st === 'Completed' ? 'CUTTING_COMPLETED' :
                                  st === 'In Progress' ? 'IN_CUTTING' :
                                  st === 'On Hold' ? 'ON_HOLD' : 'READY_FOR_CUTTING';

                                setStatusModalConfig({
                                  isOpen: true,
                                  targetStatus: targetCuttingStatus,
                                  targetGarmentStatus: st,
                                  garmentIndex: idx,
                                  defaultRemarks: `${itemTitle} (${spec.category}) marked as ${st}.`
                                });
                              }}
                              className={`px-2 py-1 rounded-[5px] text-[11px] font-bold transition-all cursor-pointer ${
                                garmentStatus === st
                                  ? st === 'Completed' ? 'bg-[#16834A] text-white shadow-xs' :
                                    st === 'On Hold' ? 'bg-red-600 text-white shadow-xs' :
                                    'bg-[#1A1710] text-white shadow-xs'
                                  : 'text-[#4A3E2D] hover:bg-white/60'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* IMPORTANT SECTION 4: MASTER REMARKS / LOG */}
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2.5">
            <h3 className="text-base font-bold text-[#111111] uppercase tracking-wide">
              Cutting Master Observations
            </h3>
            {remarksSaved && (
              <span className="text-xs text-emerald-600 font-semibold">✓ Remarks Saved</span>
            )}
          </div>

          <textarea
            rows={2}
            value={masterRemarks}
            onChange={(e) => setMasterRemarks(e.target.value)}
            placeholder="Record any bias adjustments, cloth flaws, border alignments, or notes for tailors..."
            className="w-full p-3 rounded-[8px] border border-[#EFE8D8] text-sm bg-[#FFFDF7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B89545]/20 focus:border-[#B89545]"
          />

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveRemarks}
              className="h-9 px-4 bg-[#111111] hover:bg-[#1A1710] text-white rounded-[8px] text-xs font-semibold cursor-pointer shadow-2xs"
            >
              Save Remarks
            </button>
          </div>
        </div>

        {/* ORDER STATUS HISTORY & STAGE TRANSITION LOG */}
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-2.5">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#111111]" />
              <h3 className="text-base font-bold text-[#111111] uppercase tracking-wide">
                Order Workflow &amp; Stage Transition History
              </h3>
            </div>
            <span className="text-xs font-medium text-[#4A3E2D]">
              Explicit Stage Audit Trail
            </span>
          </div>

          {order.workflowHistory && order.workflowHistory.length > 0 ? (
            <div className="divide-y divide-[#EFE8D8] text-xs">
              {order.workflowHistory.map((entry, idx) => (
                <div key={idx} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#1A1710]/10 text-[#1A1710] font-black uppercase">
                      {entry.fromStatus} → {entry.toStatus}
                    </span>
                    <span className="font-bold text-[#111111]">{entry.note || 'Stage updated'}</span>
                  </div>
                  <div className="text-[#4A3E2D] font-semibold">
                    {entry.changedBy} ({entry.role}) • {new Date(entry.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#4A3E2D] font-semibold">
              Created on {order.createdAt ? new Date(order.createdAt).toLocaleString() : order.customer.date} • Current Stage: {order.status}
            </p>
          )}
        </div>

      </div>

      {/* Centered Delete Order Confirmation Modal */}
      {showDeleteDialog && (
        <div className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] max-w-md w-full p-6 shadow-2xl border border-[#EFE8D8] space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <div className="w-11 h-11 rounded-[8px] bg-red-50 border border-red-200 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#111111]">Delete Order #{order.id}?</h3>
                <p className="text-xs text-[#4A3E2D] font-medium">
                  Customer: <strong className="text-[#111111]">{order.customer.customerName}</strong> ({order.customer.customerId})
                </p>
              </div>
            </div>

            <p className="text-sm text-[#4A3E2D] bg-[#FFFDF7] p-3.5 rounded-[8px] border border-[#EFE8D8]">
              This will permanently remove order <strong>#{order.id}</strong>. The customer&apos;s profile and measurements will be preserved.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteDialog(false)}
                className="h-10 px-4 rounded-[8px] bg-white hover:bg-[#F5EBD0] border border-[#EFE8D8] text-[#111111] text-sm font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteDialog(false);
                  deleteOrder(order.id);
                  onBack();
                }}
                className="h-10 px-5 rounded-[8px] bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow-2xs cursor-pointer transition-colors inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hold Reason Dialog */}
      {showHoldDialog && (
        <div className="fixed inset-0 z-60 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] max-w-md w-full p-6 shadow-2xl border border-[#EFE8D8] space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <div className="w-10 h-10 rounded-[8px] bg-red-50 border border-red-200 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#111111]">Put Cutting Order On Hold</h3>
                <p className="text-xs text-[#4A3E2D] font-medium">Enter reason for front desk and stitching staff</p>
              </div>
            </div>

            <textarea
              rows={3}
              value={holdReasonInput}
              onChange={e => setHoldReasonInput(e.target.value)}
              placeholder="e.g. Saree border cloth is short by 0.5m. Awaiting customer confirmation."
              className="w-full p-3 rounded-[8px] border border-[#EFE8D8] text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            />

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowHoldDialog(false)}
                className="h-10 px-4 rounded-[8px] bg-white border border-[#EFE8D8] text-[#111111] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmHold}
                className="h-10 px-5 rounded-[8px] bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow-2xs cursor-pointer"
              >
                Confirm Hold
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printout 1 & Printout 3 A4 Preview Modal */}
      {previewPrintoutType && (
        <div className="fixed inset-0 z-60 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-[12px] max-w-5xl w-full max-h-[94vh] flex flex-col shadow-2xl border border-[#EFE8D8] overflow-hidden">
            <div className="px-5 py-3.5 bg-[#111111] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-[#4A3E2D] block">
                  A4 Print Preview
                </span>
                <h3 className="text-base font-bold">
                  {previewPrintoutType === 'PRINTOUT_1_INTAKE'
                    ? `Printout 1 — Redesigned Customer Order Intake A4 (#${order.id})`
                    : previewPrintoutType === 'PRINTOUT_1'
                      ? `Printout 1 — Original 3-Fold A4 Customer & Order Booking Form (#${order.id})`
                      : `Printout 3 — Conversion Printout (#${order.id})`}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (previewPrintoutType === 'PRINTOUT_1_INTAKE') {
                      printCustomerOrderIntakeA4(order);
                    } else if (previewPrintoutType === 'PRINTOUT_1') {
                      printCustomerBookingForm(
                        orderWithCurrentConversions,
                        buildMeasurementPrintPayload().values,
                        { hideBottomFold: !isKurthiMode, includeReferenceImages: includeRefInPrint, mode: conversionSectionTab }
                      );
                    } else {
                      printGarmentConversionSheet(
                        orderWithCurrentConversions,
                        buildMeasurementPrintPayload().values,
                        { mode: conversionSectionTab, includeReferenceImages: false }
                      );
                    }
                  }}
                  className="h-9 px-4 rounded-[8px] bg-white text-[#111111] hover:bg-[#F5EBD0] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewPrintoutType(null)}
                  className="h-9 w-9 rounded-[8px] bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Close Preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-y-auto bg-[#F5EBD0] flex-1 flex justify-center">
              {previewPrintoutType === 'PRINTOUT_1_INTAKE' ? (
                <iframe
                  title="Customer Order Intake A4 Preview"
                  srcDoc={buildCustomerOrderIntakeA4HTML(order)}
                  className="w-[210mm] min-h-[297mm] bg-white shadow-lg border border-[#EFE8D8]"
                />
              ) : previewPrintoutType === 'PRINTOUT_1' ? (
                <iframe
                  title="Approved 3-Fold A4 Customer Booking Form Preview"
                  srcDoc={buildBookingFormHTML(
                    orderWithCurrentConversions,
                    buildMeasurementPrintPayload().values,
                    { hideBottomFold: !isKurthiMode, includeReferenceImages: includeRefInPrint, mode: conversionSectionTab }
                  )}
                  className="w-[210mm] min-h-[297mm] bg-white shadow-lg border border-[#EFE8D8]"
                />
              ) : (
                <div
                  className="bg-white p-6 rounded-[8px] border border-[#EFE8D8] shadow-xs mx-auto w-[210mm]"
                  dangerouslySetInnerHTML={{
                    __html: buildGarmentConversionHTML(
                      orderWithCurrentConversions,
                      buildMeasurementPrintPayload().values,
                      { mode: conversionSectionTab, includeReferenceImages: false }
                    ),
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Printout 2 — Customer Measurement Print Preview Modal */}
      <CustomerMeasurementPrintModal
        isOpen={isMeasurementPreviewOpen}
        onClose={() => setIsMeasurementPreviewOpen(false)}
        input={buildMeasurementPrintPayload()}
      />

      {/* Print Worksheet View */}
      {isPrintOpen && (
        <CuttingWorksheetPrint 
          order={order} 
          initialGarmentIndex={selectedPrintGarmentIndex}
          onClose={() => setIsPrintOpen(false)} 
        />
      )}

      {/* Status Change & Live WhatsApp Confirmation Modal */}
      {statusModalConfig && statusModalConfig.isOpen && (
        <StatusChangeConfirmationModal
          isOpen={statusModalConfig.isOpen}
          order={order}
          currentStatus={currentStatus}
          targetStatus={statusModalConfig.targetStatus}
          defaultRemarks={statusModalConfig.defaultRemarks || masterRemarks}
          onConfirm={handleModalConfirm}
          onCancel={() => setStatusModalConfig(null)}
        />
      )}

      {/* Controlled Order Type Reclassification Modal */}
      {showReclassifyModal && resolvedOrderType && (
        <div className="fixed inset-0 z-60 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] max-w-lg w-full p-6 shadow-2xl border border-[#EFE8D8] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A3E2D]">
                  Authorised Workspace Correction
                </span>
                <h3 className="text-lg font-bold text-[#111111] mt-0.5">
                  Reclassify Order #{order.id}
                </h3>
              </div>
              <OrderTypeBadge type={resolvedOrderType} size="sm" />
            </div>

            {hasExistingConversionData && (
              <div className="p-3.5 rounded-[8px] bg-amber-50 border border-amber-300 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <strong className="block">Existing {resolvedOrderType} Conversion Data Detected</strong>
                  <span>
                    Switching to another workspace will NOT delete or mix your saved {resolvedOrderType} conversion data. Original conversion records and audit history remain preserved in MariaDB.
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#4A3E2D] block">
                New Workspace Classification *
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {(['BLOUSE', 'KURTHI'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setReclassifyTarget(opt)}
                    disabled={opt === resolvedOrderType}
                    className={`h-11 px-3 rounded-[8px] border text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-colors ${
                      opt === resolvedOrderType
                        ? 'bg-[#F5EBD0] border-[#EFE8D8] text-[#4A3E2D] cursor-not-allowed'
                        : reclassifyTarget === opt
                        ? opt === 'BLOUSE'
                          ? 'bg-red-600 border-red-600 text-white cursor-pointer'
                          : 'bg-[#B89545] border-[#B89545] text-white cursor-pointer'
                        : 'bg-white border-[#EFE8D8] text-[#111111] hover:bg-[#FFFDF7] cursor-pointer'
                    }`}
                  >
                    <span>{opt}</span>
                    {opt === resolvedOrderType && <span>(Current)</span>}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#4A3E2D] block mb-1">
                Mandatory Audit Reason *
              </label>
              <textarea
                rows={2}
                value={reclassifyReason}
                onChange={(e) => setReclassifyReason(e.target.value)}
                placeholder="Explain why the order type is being corrected (recorded in audit trail)..."
                className="w-full p-2.5 rounded-[8px] border border-[#EFE8D8] text-sm text-[#111111]"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#111111] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={reclassifyConfirmed}
                onChange={(e) => setReclassifyConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#111111] cursor-pointer"
              />
              <span>
                I confirm changing Order #{order.id} from <strong>{resolvedOrderType}</strong> to <strong>{reclassifyTarget}</strong> and understand existing measurements/conversion logs remain preserved.
              </span>
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#EFE8D8]">
              <button
                type="button"
                onClick={() => setShowReclassifyModal(false)}
                className="h-9 px-4 rounded-[8px] bg-white border border-[#EFE8D8] text-[#111111] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  isClassifyingOrder ||
                  reclassifyTarget === resolvedOrderType ||
                  !reclassifyReason.trim() ||
                  !reclassifyConfirmed
                }
                onClick={handleReclassifyConfirm}
                className="h-9 px-4 rounded-[8px] bg-[#111111] hover:bg-[#1A1710] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
              >
                {isClassifyingOrder ? 'Updating...' : 'Confirm Reclassification'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Centralized Shop Inventory — Order Material Requirements (BOM) & Issue/Return/Wastage */}
      <div className="no-print mt-4">
        <OrderMaterialPanel
          orderId={order.id}
          garmentType={resolvedOrderType || 'BLOUSE'}
          department="CUTTING"
          orderType={order.customer?.orderSource === 'SHOP_COUNTER' ? 'SHOP' : 'ERP'}
        />
      </div>

    </div>
  );
};
