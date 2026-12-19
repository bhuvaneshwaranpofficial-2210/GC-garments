export type RelationshipType = 'D/O' | 'S/O' | 'W/O';

export type GarmentSection = 'BLOUSE' | 'TOP_WEAR' | 'BOTTOM_WEAR';
export type GarmentSubGroup = 'BLOUSE' | 'TOP' | 'SKIRT' | 'OTHER_BOTTOM';
export type CustomGarmentMeasurementTemplate =
  | 'BLOUSE'
  | 'TOP_WEAR'
  | 'BOTTOM_WEAR'
  | 'SKIRT'
  | 'NEEDS_CONFIG';

export interface GarmentQuantityItem {
  id: string;
  category: string;
  label: string;
  quantity: number;
  isCustom?: boolean;
  section?: GarmentSection;
  subGroup?: GarmentSubGroup;
  requiresFullHeight?: boolean;
  measurementTemplate?: CustomGarmentMeasurementTemplate;
}

export interface CustomerDetails {
  customerId: string;
  billNumber: string;
  date: string;
  customerName: string;
  nickname?: string;
  relationshipType: RelationshipType;
  fatherName: string;
  husbandName: string;
  primaryPhone: string;
  secondaryPhone: string;
  additionalPhones?: string[]; // Up to 3 additional contact numbers (5 total)
  customerIntakeType?: 'NEW' | 'EXISTING';
  orderSource?: 'SHOP_COUNTER' | 'KIOSK' | 'ONLINE';
  fullAddress: string;
  areaLocation: string;
  doorNo?: string;
  street?: string;
  city?: string;
  district?: string;
  state?: string;
  pinCode?: string;
}

export interface CustomerHistoryEntry {
  action: 'CREATED' | 'UPDATED' | 'ARCHIVED';
  timestamp: string;
  note?: string;
}

export interface CustomerRecord {
  customerId: string;
  customerName: string;
  relationshipType: 'W/O' | 'D/O' | 'S/O' | 'None';
  husbandName: string;
  fatherName: string;
  primaryPhone: string;
  secondaryPhone: string;
  additionalPhones: string[];
  doorNo: string;
  street: string;
  areaLocation: string;
  city: string;
  state: string;
  pinCode: string;
  fullAddress: string;
  longDressMeasurements?: Record<string, string>;
  conversionWorksheet?: Record<string, string>;
  measurementUnit?: 'in' | 'cm';
  chudiRegisterRef?: string;
  oldRNo?: string;
  isArchived?: boolean;
  history?: CustomerHistoryEntry[];
  createdAt?: string;
  updatedAt?: string;
}

export interface WhatsAppNotificationRecord {
  id: string;
  templateType: string;
  sentAt: string;
  recipientPhone: string;
  messageText: string;
  channel: 'WHATSAPP_WEB' | 'WHATSAPP_API';
  status: 'OPENED' | 'SENT';
}

export interface MeasurementRecord {
  id: string;
  name: string;
  unit: 'in' | 'cm';
  date: string;
  // Upper Body
  shoulder: number | ''; // SH
  chest: number | '';
  bust: number | '';
  upperBust: number | '';
  underBust: number | '';
  shLowerChest?: number | '';
  shUpperHip?: number | '';
  waist: number | '';
  hip: number | string;
  armhole: number | string; // AH
  sleeveLength: number | ''; // SL
  sleeveRound: number | '';
  bicep: number | '';
  elbow: number | '';
  wrist: number | '';
  blouseLength: number | ''; // BH / L
  topLength: number | '';
  frontLength: number | '';
  backLength: number | '';
  // Neck
  frontNeckDepth: number | string; // FNN (supports plain number e.g. 7 or range/slash e.g. 3-7, 3/7)
  backNeckDepth: number | string; // BN (supports plain number e.g. 8 or range/slash e.g. 3-7, 3/7)
  frontNeckWidth: number | '';
  backNeckWidth: number | '';
  // Lower Body
  lowerWaist: number | '';
  lowerHip: number | '';
  thigh: number | '';
  knee: number | '';
  calf: number | '';
  ankle: number | '';
  bottomLength: number | '';
  inseam: number | '';
  outseam: number | '';
  crotch: number | '';
  // Custom configurable measurements
  customFields: { id: string; code: string; label: string; value: number | ''; note?: string }[];
  // Lossless raw measurements ledger (preserves exact source value & unit)
  rawMeasurements?: Record<string, { value: number; unit: 'in' | 'cm' }>;
  notes: string;
}

export type MaterialSource = 'Self Material' | 'Shop Material' | 'To Be Purchased' | 'Pending';

export interface MaterialItem {
  id: string;
  category: 'Top Material' | 'Bottom Material' | 'Blouse Material' | 'Lining Material' | 'Two-by-Two Material' | 'Additional Material' | 'Others';
  name: string;
  quantity: string; // e.g. "1.25 Mtrs"
  source: MaterialSource;
  receivedStatus: 'Received' | 'Pending' | 'In Stock';
  notes: string;
}

export interface GarmentSpecification {
  id: string;
  garmentNumber: number; // e.g. 1
  category: string; // Blouse, Kurti, Bottom, Saree, etc.
  title: string; // "Blouse 01: Tamil Bridal Traditional Silk"
  
  // Design details
  sleeveType: string; // Mega Sleeve, 1/4 Sleeve, 3/4 Sleeve, Full Sleeve, Custom
  garmentType: string; // SH Top, J Top, Long Top, FH, SKT Top, Skirt Top, Princess Cut, Custom
  slit: 'Yes' | 'No' | 'N/A';
  zip: 'Yes' | 'No' | 'Side Zip' | 'Back Zip';
  lining: 'Yes' | 'No' | 'Double';
  neckType: 'New Neck' | 'Design' | 'Standard';
  frontNeckDesign: string;
  backNeckDesign: string;
  frontHookOrBack: 'Front Hook' | 'Back Hook' | 'Side Hook' | 'Side Zip' | 'Elastic';
  neckDepthNotes: string;
  fitting: 'Tight' | 'M+' | 'Medium' | 'Loose Fit';
  bottomStyle: string;
  regionalStyle: string; // e.g. "Tamil Bridal with Aari Work"
  
  // Materials list for this garment
  materials: MaterialItem[];
  
  // Images
  referenceImages: OrderReferenceImage[];
  
  // Instructions
  customerInstructions: string;
  tailorInstructions: string;
  specialDesignNotes: string;

  // Dynamic garment-wise specifications (V2)
  dynamicSpecs?: import('../data/garmentSpecifications').DynamicGarmentSpecData;

  // Cutting Department tracking
  cuttingStatus?: 'Pending' | 'In Progress' | 'Completed' | 'On Hold';
  cuttingStartedAt?: string;
  cuttingCompletedAt?: string;
  cuttingRemarks?: string;

  // Stitching Department tracking
  stitchingDetails?: import('./stitching').GarmentStitchingDetails;

  // Quality Control tracking
  qcDetails?: QCInspectionRecord;
}

export type QCStatus = 'PENDING' | 'PASSED' | 'REWORK_REQUIRED';

export interface QCInspectionRecord {
  inspectorName: string;
  inspectedAt: string;
  status: QCStatus;
  measurementsVerified: boolean;
  measurementToleranceMm: number; // Configurable tolerance e.g. within 6mm (0.25 inch)
  stitchingQualityPassed: boolean;
  designMatchesSpec: boolean;
  fittingPassed: boolean;
  finishingPassed: boolean;
  notes?: string;
  reworkDepartment?: 'Cutting' | 'Stitching';
  reworkInstructions?: string;
}

export interface DispatchRecord {
  dispatchedAt?: string;
  deliveredAt?: string;
  handedOverTo?: string;
  recipientPhone?: string;
  collectedBalance?: number;
  paymentMethod?: string;
  customerSignature?: string;
  dispatchNotes?: string;
  isDelivered: boolean;
}

export interface BillingLineItem {
  id: string;
  itemName: string;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface AdditionalCharges {
  stitchingCharges: number;
  materialCharges: number;
  designCharges: number;
  otherCharges: number;
  discount: number;
}

export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Bank Transfer' | 'Other';
export type OrderPriority = 'Normal' | 'Urgent' | 'Express';
export type OrderStatus = 
  | 'NEW' 
  | 'READY_FOR_CUTTING' 
  | 'IN_CUTTING' 
  | 'CUTTING_COMPLETED' 
  | 'IN_STITCHING' 
  | 'READY_FOR_QC' 
  | 'IN_QC' 
  | 'READY_FOR_DISPATCH' 
  | 'READY_FOR_TRIAL'
  | 'COMPLETED' 
  | 'DELIVERED' 
  | 'ON_HOLD';

export type CuttingStatus = 'NEW' | 'READY_FOR_CUTTING' | 'IN_CUTTING' | 'CUTTING_COMPLETED' | 'ON_HOLD';
export type MaterialCheckStatus = 'Received' | 'Pending' | 'Not Required';

export interface CuttingMaterialCheck {
  customerMaterial: MaterialCheckStatus;
  shopMaterial: MaterialCheckStatus;
  liningMaterial: MaterialCheckStatus;
  twoByTwoMaterial: MaterialCheckStatus;
  otherMaterials: MaterialCheckStatus;
  remarks?: string;
}

export interface CuttingOrderDetails {
  status: CuttingStatus;
  isNoted?: boolean;
  notedAt?: string;
  notedBy?: string;
  startedAt?: string;
  completedAt?: string;
  actualQuantityCut?: number;
  cuttingRemarks?: string;
  holdReason?: string;
  assignedMaster?: string;
  materialsCheck: CuttingMaterialCheck;
}

export interface BillingDetails {
  items: BillingLineItem[];
  additionalCharges: AdditionalCharges;
  subtotal: number;
  gstPercent?: number;
  gstAmount?: number;
  transactionRef?: string;
  grandTotal: number;
  advanceAmount: number;
  amountPaid: number;
  balanceAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
  
  // Delivery & Priority
  orderDate: string;
  dueDate: string;
  priority: OrderPriority;
  prioritySurcharge?: number; // Snapshot of additional priority fee
  priorityTurnaroundDays?: number;
  prioritySnapshot?: import('../utils/priorityConfig').PrioritySnapshot;
  deliveryNotes: string;
  
  // Referral
  referralId: string;
  referredBy: string;
  referralNotes: string;
}

export type OrderLifecycleStatus =
  | 'DRAFT'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type ProductionLifecycleStatus =
  | 'AWAITING_CUTTING'
  | 'CUTTING'
  | 'AWAITING_STITCHING'
  | 'STITCHING'
  | 'AWAITING_QC'
  | 'REWORK'
  | 'QC_APPROVED';

export type FulfillmentLifecycleStatus =
  | 'NOT_READY'
  | 'READY_FOR_PICKUP'
  | 'READY_FOR_DISPATCH'
  | 'DISPATCHED'
  | 'DELIVERED';

export type PaymentLifecycleStatus =
  | 'UNPAID'
  | 'PARTIAL'
  | 'PAID'
  | 'REFUND_PENDING'
  | 'REFUNDED';

export interface WorkflowTransitionEntry {
  fromStatus: string;
  toStatus: string;
  stage: 'ORDER' | 'PRODUCTION' | 'FULFILLMENT';
  changedBy: string;
  role: string;
  timestamp: string;
  note?: string;
}

export interface GarmentProductionJob {
  jobId: string;
  garmentLabel: string;
  quantity: number;
  productionStatus: ProductionLifecycleStatus;
  assignedCutter?: string;
  assignedTailor?: string;
  reworkCount: number;
  reworkTarget?: 'CUTTING' | 'STITCHING';
  defectNote?: string;
  updatedAt: string;
}

export interface OrderReferenceImage {
  id: string;
  mediaId?: string;
  url: string;
  title: string;
  notes: string;
  garmentItemId?: string;
  garmentType?: string;
  originalFilename?: string;
  mimeType?: string;
  fileSize?: number;
  checksum?: string;
  uploadedAt?: string;
  uploadedBy?: string;
}

export type CuttingOrderType = 'BLOUSE' | 'KURTHI';

export interface Order {
  id: string; // Unique order reference e.g. GG-2025-0842
  serialNumber: string; // SR-094
  cuttingOrderType?: CuttingOrderType | null;
  status: OrderStatus;
  orderStatus?: OrderLifecycleStatus;
  productionStatus?: ProductionLifecycleStatus;
  fulfillmentStatus?: FulfillmentLifecycleStatus;
  branchId?: string;
  garmentJobs?: GarmentProductionJob[];
  workflowHistory?: WorkflowTransitionEntry[];
  referenceImages?: OrderReferenceImage[];
  createdAt: string;
  updatedAt: string;
  currentStep: number;
  customer: CustomerDetails;
  garmentQuantities: GarmentQuantityItem[];
  bottomWearRecords?: {
    type: string;
    quantity: number;
    identificationColor?: string;
    identificationColors?: string[];
  }[];
  conversionRecords?: Record<string, Record<string, string>>;
  measurements: MeasurementRecord;
  garmentSpecs: GarmentSpecification[];
  billing: BillingDetails;
  cuttingDetails?: CuttingOrderDetails;
  stitchingDetails?: {
    status: import('./stitching').StitchingStatus;
    totalGarments: number;
    allocatedGarments: number;
    completedGarments: number;
    lastUpdatedAt?: string;
    stitchingRemarks?: string;
    holdReason?: string;
  };
  qcDetails?: {
    status: QCStatus;
    totalGarments: number;
    passedGarments: number;
    reworkGarments: number;
    lastInspectedAt?: string;
    inspectorName?: string;
    qcRemarks?: string;
  };
  dispatchDetails?: DispatchRecord;
  capacityOverride?: import('../utils/capacityEngine').CapacityOverrideRecord;
  notificationHistory?: WhatsAppNotificationRecord[];
}
