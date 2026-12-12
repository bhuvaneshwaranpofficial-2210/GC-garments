import React, { useState, useEffect, useCallback } from 'react';
import { useOrder } from '../../context/OrderContext';
import { api } from '../../services/api';
import { CustomerRecord, Order } from '../../types/order';
import { CustomerBulkImportModal } from './CustomerBulkImportModal';
import { ConfirmationDialog } from '../../components/ui/Overlays';
import { ErpDataTable, ErpTableColumn } from '../../components/erp-ui/ErpDataTable';
import { StatusBadge } from '../../components/StatusBadge';
import {
  MAIN_BODY_MEASUREMENTS,
  TOP_TYPE_REFERENCES,
  SLEEVE_CATEGORY_REFERENCES,
  resolveSavedMeasurementValue,
  SLASH_MEASUREMENT_KEYS,
  isValidSlashMeasurementInput,
} from '../../data/longDressMeasurements';
import { LongDressIllustration } from '../../public-site/LongDressIllustration';
import {
  printCustomerMeasurementChart,
  extractMeasurementPrintInput,
} from '../../components/print/CustomerMeasurementPrint';
import {
  UserCheck,
  Search,
  Phone,
  MapPin,
  PlusCircle,
  Edit3,
  Save,
  X,
  History,
  BookOpen,
  ExternalLink,
  AlertTriangle,
  Archive,
  Trash2,
  UserPlus,
  Ruler,
  Printer,
  TrendingUp,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Loader2,
  FileSpreadsheet,
} from 'lucide-react';

interface CustomerFormState {
  oldRNo: string;
  customerName: string;
  relationshipType: 'W/O' | 'D/O' | 'S/O' | 'None';
  fatherName: string;
  husbandName: string;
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
  longDressMeasurements: Record<string, string>;
  measurementUnit: 'in' | 'cm';
}

const EMPTY_FORM: CustomerFormState = {
  oldRNo: '',
  customerName: '',
  relationshipType: 'None',
  fatherName: '',
  husbandName: '',
  primaryPhone: '',
  secondaryPhone: '',
  additionalPhones: [],
  doorNo: '',
  street: '',
  areaLocation: '',
  city: '',
  state: '',
  pinCode: '',
  fullAddress: '',
  longDressMeasurements: {},
  measurementUnit: 'in',
};

export const CustomerManagementView: React.FC = () => {
  const {
    customers,
    savedOrders,
    fetchCustomerById,
    registerCustomer,
    updateCustomerRecord,
    archiveOrDeleteCustomer,
    selectRegisteredCustomerForOrder,
    setActiveModule,
    setSelectedDetailOrder,
    createNewOrder,
  } = useOrder();

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_LIMIT = 30;
  const [serverCustomers, setServerCustomers] = useState<CustomerRecord[] | null>(null);
  const [serverTotal, setServerTotal] = useState(0);
  const [serverTotalPages, setServerTotalPages] = useState(1);
  const [isLoadingPage, setIsLoadingPage] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<CustomerFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateCustomer, setDuplicateCustomer] = useState<CustomerRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteCustomer, setConfirmDeleteCustomer] = useState<CustomerRecord | null>(null);
  const [isDeletingCustomer, setIsDeletingCustomer] = useState(false);

  // Sprint 3 Customer Intelligence & CLV
  const [intelData, setIntelData] = useState<{
    customers: any[];
    segmentCounts: Record<string, number>;
    totals: any;
    settings: any;
    clvDefinition: string;
  } | null>(null);
  const [segmentFilter, setSegmentFilter] = useState<string>('ALL');
  const [minOrdersFilter, setMinOrdersFilter] = useState<string>('');
  const [minLtvFilter, setMinLtvFilter] = useState<string>('');
  const [showThresholdModal, setShowThresholdModal] = useState(false);
  const [thresholdForm, setThresholdForm] = useState({ vipMinOrders: 5, vipMinValue: 25000, highValueThreshold: 15000, inactiveDays: 90 });

  const loadCustomerIntelligence = useCallback(async () => {
    try {
      const token = localStorage.getItem('giriraj_staff_token');
      const qs = new URLSearchParams();
      if (segmentFilter !== 'ALL') qs.set('segment', segmentFilter);
      if (minOrdersFilter) qs.set('minOrders', minOrdersFilter);
      if (minLtvFilter) qs.set('minLtv', minLtvFilter);
      const res = await fetch(`/api/erp/analytics/customers?${qs.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.ok) {
        const d = await res.json();
        if (d?.ok) {
          setIntelData(d);
          if (d.settings) setThresholdForm(d.settings);
        }
      }
    } catch {}
  }, [segmentFilter, minOrdersFilter, minLtvFilter]);

  useEffect(() => {
    void loadCustomerIntelligence();
  }, [loadCustomerIntelligence, savedOrders.length, customers.length]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    let cancelled = false;
    const loadPage = async () => {
      setIsLoadingPage(true);
      const res = await api.getCustomersPaginated({
        q: debouncedQuery,
        page,
        limit: PAGE_LIMIT,
      });
      if (cancelled) return;
      if (res) {
        setServerCustomers(res.data);
        setServerTotal(res.total);
        setServerTotalPages(Math.max(1, res.totalPages || 1));
      } else {
        setServerCustomers(null);
      }
      setIsLoadingPage(false);
    };
    void loadPage();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, page, reloadTick]);

  const intelMap = new Map<string, any>((intelData?.customers || []).map((c) => [c.customerId, c]));

  const baseCustomerList = serverCustomers ?? customers;
  const filteredCustomers = baseCustomerList.filter((cust) => {
    const intel = intelMap.get(cust.customerId);
    if (intelData && segmentFilter !== 'ALL' && !intel) return false;
    if (intelData && (minOrdersFilter || minLtvFilter) && !intel) return false;
    if (serverCustomers !== null) return true;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const digitsOnly = searchQuery.replace(/\D/g, '');
    const allPhones = [
      cust.primaryPhone || '',
      cust.secondaryPhone || '',
      ...(cust.additionalPhones || []),
    ].filter(Boolean);

    const phoneMatch = allPhones.some((p) => {
      const clean = p.replace(/\D/g, '');
      return p.toLowerCase().includes(q) || (digitsOnly && clean.includes(digitsOnly));
    });

    return (
      phoneMatch ||
      cust.customerName.toLowerCase().includes(q) ||
      cust.customerId.toLowerCase().includes(q) ||
      (cust.oldRNo || '').toLowerCase().includes(q) ||
      (cust.areaLocation || '').toLowerCase().includes(q) ||
      (cust.fullAddress || '').toLowerCase().includes(q)
    );
  });

  const getCustomerOrders = (customerId: string): Order[] =>
    savedOrders.filter((o) => o.customer.customerId === customerId);

  const openRegisterModal = () => {
    setForm(EMPTY_FORM);
    setFormError(null);
    setDuplicateCustomer(null);
    setIsRegisterOpen(true);
  };

  const openCustomerProfile = (cust: CustomerRecord, editMode = false) => {
    setSelectedCustomer(cust);
    setIsEditing(editMode);
    setFormError(null);
    setDuplicateCustomer(null);
    setForm({
      oldRNo: cust.oldRNo || '',
      customerName: cust.customerName || '',
      relationshipType: cust.relationshipType || 'None',
      fatherName: cust.fatherName || '',
      husbandName: cust.husbandName || '',
      primaryPhone: cust.primaryPhone || '',
      secondaryPhone: cust.secondaryPhone || '',
      additionalPhones: Array.isArray(cust.additionalPhones) ? [...cust.additionalPhones].slice(0, 3) : [],
      doorNo: cust.doorNo || '',
      street: cust.street || '',
      areaLocation: cust.areaLocation || '',
      city: cust.city || '',
      state: cust.state || '',
      pinCode: cust.pinCode || '',
      fullAddress: cust.fullAddress || '',
      longDressMeasurements: cust.longDressMeasurements ? { ...cust.longDressMeasurements } : {},
      measurementUnit: cust.measurementUnit || 'in',
    });

    // Always fetch latest measurements & history directly from Customer DB (`customer_measurements`)
    if (cust.customerId) {
      void fetchCustomerById(cust.customerId).then((fresh) => {
        if (!fresh) return;
        setSelectedCustomer((prev) => (prev?.customerId === fresh.customerId ? fresh : prev));
        setForm((prev) => ({
          ...prev,
          longDressMeasurements: fresh.longDressMeasurements ? { ...fresh.longDressMeasurements } : {},
          measurementUnit: fresh.measurementUnit || 'in',
        }));
      });
    }
  };

  const handleRegisterSubmit = async (forceCreate = false) => {
    if (!form.customerName.trim() || !form.primaryPhone.trim()) {
      setFormError('Customer Name and Primary Mobile Number are required.');
      return;
    }
    setIsSaving(true);
    setFormError(null);
    const composedAddress =
      form.fullAddress.trim() ||
      [form.doorNo, form.street, form.areaLocation, form.city, form.state, form.pinCode ? `PIN ${form.pinCode}` : '']
        .filter(Boolean)
        .join(', ');

    const res = await registerCustomer({
      ...form,
      fullAddress: composedAddress,
      forceCreate,
    });
    setIsSaving(false);

    if (!res.ok) {
      setFormError(res.error || 'Could not register customer.');
      if (res.existingCustomer) {
        setDuplicateCustomer(res.existingCustomer);
      }
      return;
    }

    setIsRegisterOpen(false);
    setDuplicateCustomer(null);
    setReloadTick((t) => t + 1);
    if (res.customer) {
      openCustomerProfile(res.customer, false);
    }
  };

  const handleUpdateSubmit = async () => {
    if (!selectedCustomer) return;
    if (!form.customerName.trim() || !form.primaryPhone.trim()) {
      setFormError('Customer Name and Primary Mobile Number are required.');
      return;
    }
    setIsSaving(true);
    setFormError(null);
    const composedAddress =
      form.fullAddress.trim() ||
      [form.doorNo, form.street, form.areaLocation, form.city, form.state, form.pinCode ? `PIN ${form.pinCode}` : '']
        .filter(Boolean)
        .join(', ');

    const res = await updateCustomerRecord(selectedCustomer.customerId, {
      ...form,
      fullAddress: composedAddress,
    });
    setIsSaving(false);

    if (!res.ok) {
      setFormError(res.error || 'Failed to update customer.');
      return;
    }

    if (res.customer) {
      setSelectedCustomer(res.customer);
    }
    setReloadTick((t) => t + 1);
    setIsEditing(false);
  };

  const handleArchiveOrDelete = (cust: CustomerRecord) => {
    setConfirmDeleteCustomer(cust);
  };

  const executeArchiveOrDelete = async () => {
    if (!confirmDeleteCustomer) return;
    setIsDeletingCustomer(true);
    try {
      const res = await archiveOrDeleteCustomer(confirmDeleteCustomer.customerId);
      if (res.ok) {
        setReloadTick((t) => t + 1);
        if (selectedCustomer?.customerId === confirmDeleteCustomer.customerId) {
          setSelectedCustomer(null);
        }
        setConfirmDeleteCustomer(null);
      }
    } finally {
      setIsDeletingCustomer(false);
    }
  };

  const handleStartNewOrderForCustomer = (cust: CustomerRecord) => {
    createNewOrder();
    selectRegisteredCustomerForOrder(cust);
    setActiveModule('FRONT_DESK');
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto flex flex-col gap-4 px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4">
      {/* Unified Header Card */}
      <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
                Customer Details
              </h1>
              <span className="bg-[#FFFDF7] border border-[#EFE8D8] text-[#111111] text-[11px] font-semibold px-2.5 py-0.5 rounded-[6px] uppercase tracking-wider">
                {serverCustomers !== null ? serverTotal : customers.length} Registered Profiles
              </span>
            </div>
            <p className="text-sm text-[#4A3E2D] mt-0.5">
              Dedicated Customer Master — register, search, edit profiles, and view linked order history
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setIsImportOpen(true)}
            className="h-10 px-4 rounded-[8px] bg-white hover:bg-[#FFFDF7] border border-[#EFE8D8] text-[#111111] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#4A3E2D]" />
            <span>Import Excel / CSV</span>
          </button>
          <button
            type="button"
            onClick={openRegisterModal}
            className="h-10 px-4 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 shadow-2xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Register New Customer</span>
          </button>
        </div>
      </div>

      {/* Search & Customer Segmentation Filters */}
      <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-4 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4A3E2D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customers by Name, Mobile Number, Customer ID (e.g. C0101), Old R.No (e.g. BA001), or Address..."
              className="w-full h-10 !pl-10 pr-4 rounded-[8px] border border-[#EFE8D8] focus:border-[#B89545] focus:outline-none text-sm font-medium text-[#111111]"
            />
          </div>
          <input
            type="number"
            min="0"
            value={minOrdersFilter}
            onChange={(e) => setMinOrdersFilter(e.target.value)}
            placeholder="Min orders..."
            className="h-10 px-3 rounded-[8px] border border-[#EFE8D8] text-xs font-medium w-32"
          />
          <input
            type="number"
            min="0"
            value={minLtvFilter}
            onChange={(e) => setMinLtvFilter(e.target.value)}
            placeholder="Min CLV ₹..."
            className="h-10 px-3 rounded-[8px] border border-[#EFE8D8] text-xs font-medium w-32"
          />
          <button
            type="button"
            onClick={() => setShowThresholdModal(true)}
            className="h-10 px-3.5 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#F5EBD0] text-[#111111] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#4A3E2D]" />
            <span>Segment Rules</span>
          </button>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="h-10 px-4 rounded-[8px] bg-[#F5EBD0] hover:bg-[#F5EBD0] text-[#111111] text-xs font-semibold cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {/* Segment Filter Pills */}
        {intelData && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EFE8D8]">
            <div className="flex flex-wrap gap-1.5">
              {([
                ['ALL', 'All'],
                ['VIP', 'VIP'],
                ['HIGH_VALUE', 'High-Value'],
                ['REPEAT', 'Repeat'],
                ['NEW', 'New'],
                ['INACTIVE', `Inactive ${intelData.settings?.inactiveDays || 90}d+`],
                ['REGULAR', 'Regular'],
              ] as const).map(([seg, label]) => (
                <button
                  key={seg}
                  type="button"
                  onClick={() => setSegmentFilter(seg)}
                  className={`h-8 px-3 rounded-[8px] text-xs font-semibold cursor-pointer transition-colors ${
                    segmentFilter === seg ? 'bg-[#D6B66B] text-[#080808]' : 'bg-[#FFFDF7] border border-[#EFE8D8] text-[#111111] hover:bg-[#F5EBD0]'
                  }`}
                >
                  {label} ({intelData.segmentCounts?.[seg] ?? 0})
                </button>
              ))}
            </div>
            <div className="text-xs text-[#4A3E2D] font-medium">
              Eligible CLV Total: <strong className="text-[#111111]">₹{(intelData.totals?.totalLifetimeValue ?? 0).toLocaleString('en-IN')}</strong> ·
              Collected: <strong className="text-emerald-700">₹{(intelData.totals?.totalCollected ?? 0).toLocaleString('en-IN')}</strong>
            </div>
          </div>
        )}
      </div>

      {/* Customer List Grid */}
      {isLoadingPage && filteredCustomers.length === 0 ? (
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-10 text-center flex flex-col items-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-[#8F702E]" />
          <p className="text-[#4A3E2D] font-semibold text-sm">Searching customer database...</p>
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-10 text-center">
          <p className="text-[#111111] font-bold text-base">No matching customers found.</p>
          <p className="text-[#4A3E2D] text-sm mt-1">Try a different search term or register a new customer.</p>
        </div>
      ) : (
        <>
          <ErpDataTable
            data={filteredCustomers}
            rowKey={(c) => c.customerId}
            emptyMessage="No matching customers found."
            columns={[
              {
                key: 'name',
                header: 'Customer Name',
                sortable: true,
                sortValue: (c) => c.customerName || '',
                render: (cust) => (
                  <div className="max-w-[200px]" title={cust.fullAddress || cust.customerName}>
                    <div className="font-bold text-[#111111] truncate">{cust.customerName}</div>
                    {cust.fullAddress && (
                      <div className="text-[11px] text-[#4A3E2D] truncate">{cust.fullAddress}</div>
                    )}
                  </div>
                ),
              },
              {
                key: 'phone',
                header: 'Phone',
                render: (cust) => (
                  <div className="whitespace-nowrap">
                    <div className="font-semibold text-[#111111]">{cust.primaryPhone}</div>
                    {cust.secondaryPhone && (
                      <div className="text-[10.5px] text-[#4A3E2D]">{cust.secondaryPhone}</div>
                    )}
                  </div>
                ),
              },
              {
                key: 'id',
                header: 'Customer ID / R.No',
                sortable: true,
                sortValue: (c) => c.customerId,
                render: (cust) => (
                  <div className="whitespace-nowrap">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                      {cust.customerId}
                    </span>
                    {cust.oldRNo && (
                      <span className="ml-1 text-[10.5px] font-semibold text-amber-800">
                        ({cust.oldRNo})
                      </span>
                    )}
                  </div>
                ),
              },
              {
                key: 'segment',
                header: 'Segment',
                render: (cust) => {
                  const intel = intelMap.get(cust.customerId);
                  return intel?.primarySegment ? (
                    <StatusBadge status="NEW" label={intel.primarySegment} />
                  ) : (
                    <span className="text-[#4A3E2D]">—</span>
                  );
                },
              },
              {
                key: 'orders',
                header: 'Orders',
                align: 'right',
                sortable: true,
                sortValue: (c) => {
                  const intel = intelMap.get(c.customerId);
                  return intel ? intel.totalOrders : getCustomerOrders(c.customerId).length;
                },
                render: (cust) => {
                  const intel = intelMap.get(cust.customerId);
                  const count = intel ? intel.totalOrders : getCustomerOrders(cust.customerId).length;
                  return <span className="font-bold text-[#111111]">{count}</span>;
                },
              },
              {
                key: 'clv',
                header: 'Total Spend / Paid',
                align: 'right',
                sortable: true,
                sortValue: (c) => intelMap.get(c.customerId)?.lifetimeValue ?? 0,
                render: (cust) => {
                  const intel = intelMap.get(cust.customerId);
                  if (!intel) return <span className="text-[#4A3E2D]">—</span>;
                  return (
                    <div className="whitespace-nowrap">
                      <div className="font-bold text-[#111111]">₹{intel.lifetimeValue.toLocaleString('en-IN')}</div>
                      <div className="text-[10.5px] text-emerald-700">Paid: ₹{intel.totalCollected.toLocaleString('en-IN')}</div>
                    </div>
                  );
                },
              },
              {
                key: 'actions',
                header: 'Actions',
                align: 'right',
                render: (cust) => (
                  <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openCustomerProfile(cust, false)}
                      className="h-7 px-2.5 rounded-[5px] bg-[#F5EBD0] hover:bg-[#EFE8D8] text-[#111111] text-[11px] font-bold cursor-pointer"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartNewOrderForCustomer(cust)}
                      className="h-7 px-2.5 rounded-[5px] bg-[#1A1710] hover:bg-[#111111] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="w-3 h-3" />
                      <span>New Order</span>
                    </button>
                  </div>
                ),
              },
            ] as ErpTableColumn<CustomerRecord>[]}
          />

          {serverCustomers !== null && (
            <div className="bg-white rounded-[10px] border border-[#EFE8D8] px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs font-semibold text-[#4A3E2D] flex items-center gap-2">
                {isLoadingPage && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#111111]" />}
                <span>
                  Page <strong className="text-[#111111]">{page}</strong> of{' '}
                  <strong className="text-[#111111]">{serverTotalPages}</strong> ({serverTotal} matching profiles)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || isLoadingPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#F5EBD0] disabled:opacity-40 text-xs font-bold text-[#111111] flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={page >= serverTotalPages || isLoadingPage}
                  onClick={() => setPage((p) => Math.min(serverTotalPages, p + 1))}
                  className="px-3 py-1.5 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] hover:bg-[#F5EBD0] disabled:opacity-40 text-xs font-bold text-[#111111] flex items-center gap-1 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Register New Customer Modal */}
      {isRegisterOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#EFE8D8] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#EFE8D8]">
              <div className="flex items-center gap-2.5">
                <UserPlus className="w-6 h-6 text-[#1A1710]" />
                <h2 className="text-xl font-black text-[#111111]">Register New Customer</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsRegisterOpen(false)}
                className="p-2 rounded-lg hover:bg-[#F5EBD0] text-[#4A3E2D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 p-3.5 rounded-[10px] bg-[#FFFDF7] border border-amber-300 text-amber-900 text-sm font-semibold flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
                {duplicateCustomer && (
                  <div className="flex items-center gap-2 pl-7">
                    <button
                      type="button"
                      onClick={() => {
                        setIsRegisterOpen(false);
                        openCustomerProfile(duplicateCustomer, false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1A1710] text-white text-xs font-black cursor-pointer"
                    >
                      Open Existing Profile ({duplicateCustomer.customerId})
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  placeholder="Full Name"
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                  Old R.No (Optional)
                </label>
                <input
                  type="text"
                  value={form.oldRNo}
                  onChange={(e) => setForm({ ...form, oldRNo: e.target.value.toUpperCase() })}
                  placeholder="e.g. BS552, BA001 (Old Register Entry)"
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                  Primary Mobile Number *
                </label>
                <input
                  type="tel"
                  value={form.primaryPhone}
                  onChange={(e) => setForm({ ...form, primaryPhone: e.target.value })}
                  placeholder="10-digit Mobile"
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-black text-[#4A3E2D] uppercase">
                    Secondary Mobile
                  </label>
                  {form.additionalPhones.length < 3 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, additionalPhones: [...form.additionalPhones, ''] })
                      }
                      className="text-[11px] font-bold text-[#1A1710] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>+ Add Mobile ({2 + form.additionalPhones.length}/5)</span>
                    </button>
                  )}
                </div>
                <input
                  type="tel"
                  value={form.secondaryPhone}
                  onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value })}
                  placeholder="Optional"
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                />
              </div>

              {form.additionalPhones.map((ph, idx) => (
                <div key={idx}>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-black text-[#4A3E2D] uppercase">
                      Mobile #{idx + 3}
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          additionalPhones: form.additionalPhones.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                  <input
                    type="tel"
                    value={ph}
                    onChange={(e) => {
                      const next = [...form.additionalPhones];
                      next[idx] = e.target.value;
                      setForm({ ...form, additionalPhones: next });
                    }}
                    placeholder={`Mobile #${idx + 3}`}
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                  />
                </div>
              ))}

              <div>
                <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                  Relationship
                </label>
                <select
                  value={form.relationshipType}
                  onChange={(e) => setForm({ ...form, relationshipType: e.target.value as any })}
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold bg-white"
                >
                  <option value="None">None</option>
                  <option value="W/O">W/O (Wife of)</option>
                  <option value="D/O">D/O (Daughter of)</option>
                  <option value="S/O">S/O (Son of)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                  Father Name
                </label>
                <input
                  type="text"
                  value={form.fatherName}
                  onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                  Husband Name
                </label>
                <input
                  type="text"
                  value={form.husbandName}
                  onChange={(e) => setForm({ ...form, husbandName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                  Full Address
                </label>
                <textarea
                  rows={2}
                  value={form.fullAddress}
                  onChange={(e) => setForm({ ...form, fullAddress: e.target.value })}
                  placeholder="Door No, Street, Area, City, PIN"
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                />
              </div>

              {/* Master Measurement Reference Image & Optional Measurement Entry during Registration */}
              <div className="sm:col-span-2 pt-3 border-t border-[#EFE8D8] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#1A1710] uppercase flex items-center gap-1.5">
                    <Ruler className="w-4 h-4 text-[#1A1710]" />
                    <span>Master Measurements (01–07 · 08–14 · 15–18 · SL1–SL5) — Optional</span>
                  </span>
                  <select
                    value={form.measurementUnit}
                    onChange={(e) => setForm({ ...form, measurementUnit: e.target.value as 'in' | 'cm' })}
                    className="px-2.5 py-1 rounded-lg border border-[#EFE8D8] text-xs font-bold bg-white"
                  >
                    <option value="in">Inches (in)</option>
                    <option value="cm">Centimeters (cm)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-5">
                    <LongDressIllustration activeNum={null} />
                  </div>
                  <div className="lg:col-span-7 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {MAIN_BODY_MEASUREMENTS.map((m) => (
                        <div key={m.key}>
                          <label className="block text-[11px] font-bold text-[#4A3E2D] mb-0.5">
                            {m.code}. {m.label}
                          </label>
                          <input
                            type="text"
                            inputMode={SLASH_MEASUREMENT_KEYS.has(m.key) ? 'text' : 'decimal'}
                            value={resolveSavedMeasurementValue(form.longDressMeasurements, m.key, m.legacyKeys)}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (SLASH_MEASUREMENT_KEYS.has(m.key)) {
                                if (!isValidSlashMeasurementInput(val)) return;
                              } else if (val !== '' && !/^[A-Za-z0-9./\s-]*$/.test(val)) {
                                return;
                              }
                              setForm({
                                ...form,
                                longDressMeasurements: {
                                  ...form.longDressMeasurements,
                                  [m.key]: val,
                                },
                              });
                            }}
                            placeholder={SLASH_MEASUREMENT_KEYS.has(m.key) ? 'e.g. 5/13' : `0.0 ${form.measurementUnit}`}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#EFE8D8] text-xs font-semibold"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-[#EFE8D8]">
              <button
                type="button"
                onClick={() => setIsRegisterOpen(false)}
                className="px-4 py-2.5 rounded-[8px] bg-[#F5EBD0] hover:bg-[#F5EBD0] text-[#111111] text-sm font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleRegisterSubmit(false)}
                className="px-5 py-2.5 rounded-[8px] bg-[#1A1710] hover:bg-[#111111] text-white text-sm font-black flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Saving...' : 'Register Customer'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Profile & Edit Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#EFE8D8] p-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EFE8D8]">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="inline-block text-xs font-black px-2.5 py-0.5 rounded-[6px] bg-red-50 text-red-700 border border-red-200">
                    Permanent ID: {selectedCustomer.customerId}
                  </span>
                  {selectedCustomer.oldRNo && (
                    <span className="inline-block text-xs font-bold px-2.5 py-0.5 rounded-[6px] bg-amber-50 text-amber-800 border border-amber-200">
                      Old R.No: {selectedCustomer.oldRNo}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl font-black text-[#111111]">
                  {selectedCustomer.customerName}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="px-3.5 py-2 rounded-[8px] bg-[#FFFDF7] hover:bg-amber-100 text-amber-900 text-xs font-black flex items-center gap-1.5 border border-amber-300 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleArchiveOrDelete(selectedCustomer)}
                  className="p-2 rounded-[8px] bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                  title="Archive or Delete Customer"
                >
                  {getCustomerOrders(selectedCustomer.customerId).length > 0 ? (
                    <Archive className="w-4 h-4" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="p-2 rounded-lg hover:bg-[#F5EBD0] text-[#4A3E2D] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {formError && (
              <div className="mt-4 p-3 rounded-[8px] bg-red-50 border border-red-200 text-red-800 text-sm font-semibold">
                {formError}
              </div>
            )}

            {isEditing ? (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                      Customer Name *
                    </label>
                    <input
                      type="text"
                      value={form.customerName}
                      onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                      Old R.No (Optional)
                    </label>
                    <input
                      type="text"
                      value={form.oldRNo}
                      onChange={(e) => setForm({ ...form, oldRNo: e.target.value.toUpperCase() })}
                      placeholder="e.g. BS552, BA001"
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                      Primary Mobile *
                    </label>
                    <input
                      type="tel"
                      value={form.primaryPhone}
                      onChange={(e) => setForm({ ...form, primaryPhone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-black text-[#4A3E2D] uppercase">
                        Secondary Mobile
                      </label>
                      {form.additionalPhones.length < 3 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm({ ...form, additionalPhones: [...form.additionalPhones, ''] })
                          }
                          className="text-[11px] font-bold text-[#1A1710] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>+ Add Mobile ({2 + form.additionalPhones.length}/5)</span>
                        </button>
                      )}
                    </div>
                    <input
                      type="tel"
                      value={form.secondaryPhone}
                      onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                    />
                  </div>
                  {form.additionalPhones.map((ph, idx) => (
                    <div key={idx}>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-black text-[#4A3E2D] uppercase">
                          Mobile #{idx + 3}
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              additionalPhones: form.additionalPhones.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        type="tel"
                        value={ph}
                        onChange={(e) => {
                          const next = [...form.additionalPhones];
                          next[idx] = e.target.value;
                          setForm({ ...form, additionalPhones: next });
                        }}
                        placeholder={`Mobile #${idx + 3}`}
                        className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                      />
                    </div>
                  ))}
                  <div>
                    <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                      Father Name
                    </label>
                    <input
                      type="text"
                      value={form.fatherName}
                      onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                      Husband Name
                    </label>
                    <input
                      type="text"
                      value={form.husbandName}
                      onChange={(e) => setForm({ ...form, husbandName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-black text-[#4A3E2D] uppercase mb-1">
                      Full Address
                    </label>
                    <textarea
                      rows={2}
                      value={form.fullAddress}
                      onChange={(e) => setForm({ ...form, fullAddress: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#EFE8D8] text-sm font-semibold"
                    />
                  </div>

                  {/* Saved Master Measurements (01–07 · 08–14 Top Types · 15–17 · 18 SL1–SL5 Sleeve Categories) */}
                  <div className="sm:col-span-2 pt-3 border-t border-[#EFE8D8] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-[#1A1710] uppercase flex items-center gap-1.5">
                        <Ruler className="w-4 h-4 text-[#1A1710]" />
                        <span>Saved Master Measurements (01–07 · 08–14 · 15–18 · SL1–SL5)</span>
                      </span>
                      <select
                        value={form.measurementUnit}
                        onChange={(e) => setForm({ ...form, measurementUnit: e.target.value as 'in' | 'cm' })}
                        className="px-2.5 py-1 rounded-lg border border-[#EFE8D8] text-xs font-bold bg-white"
                      >
                        <option value="in">Inches (in)</option>
                        <option value="cm">Centimeters (cm)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                      <div className="lg:col-span-5">
                        <LongDressIllustration activeNum={null} />
                      </div>

                      <div className="lg:col-span-7 space-y-3">
                        <div className="space-y-1.5">
                          <span className="text-[11px] font-black text-[#4A3E2D] uppercase">Main Body (01–07 · 15–18)</span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {MAIN_BODY_MEASUREMENTS.map((m) => (
                              <div key={m.key}>
                                <label className="block text-[11px] font-bold text-[#4A3E2D] mb-0.5">
                                  {m.code}. {m.label}
                                </label>
                                <input
                                  type="text"
                                  inputMode={SLASH_MEASUREMENT_KEYS.has(m.key) ? 'text' : 'decimal'}
                                  value={resolveSavedMeasurementValue(form.longDressMeasurements, m.key, m.legacyKeys)}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (SLASH_MEASUREMENT_KEYS.has(m.key)) {
                                      if (!isValidSlashMeasurementInput(val)) return;
                                    } else if (val !== '' && !/^[A-Za-z0-9./\s-]*$/.test(val)) {
                                      return;
                                    }
                                    setForm({
                                      ...form,
                                      longDressMeasurements: {
                                        ...form.longDressMeasurements,
                                        [m.key]: val,
                                      },
                                    });
                                  }}
                                  placeholder={SLASH_MEASUREMENT_KEYS.has(m.key) ? 'e.g. 5/13' : `0.0 ${form.measurementUnit}`}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#EFE8D8] text-xs font-semibold"
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-2 border-t border-[#EFE8D8]">
                          <span className="text-[11px] font-black text-[#4A3E2D] uppercase">Top Types (08–14)</span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {TOP_TYPE_REFERENCES.map((t) => (
                              <div key={t.code}>
                                <label className="block text-[11px] font-bold text-[#4A3E2D] mb-0.5">
                                  {t.code} — {t.label}
                                </label>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={form.longDressMeasurements[t.key] || ''}
                                  onChange={(e) =>
                                    setForm({
                                      ...form,
                                      longDressMeasurements: {
                                        ...form.longDressMeasurements,
                                        [t.key]: e.target.value,
                                      },
                                    })
                                  }
                                  placeholder={`0.0 ${form.measurementUnit}`}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#EFE8D8] text-xs font-semibold"
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-2 border-t border-[#EFE8D8]">
                          <span className="text-[11px] font-black text-[#4A3E2D] uppercase">18 · Sleeve Categories (SL1–SL5)</span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {SLEEVE_CATEGORY_REFERENCES.map((s) => (
                              <div key={s.code}>
                                <label className="block text-[11px] font-bold text-[#4A3E2D] mb-0.5">
                                  {s.code} — {s.label}
                                </label>
                                <input
                                  type="text"
                                  inputMode="text"
                                  value={form.longDressMeasurements[s.key] || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (!isValidSlashMeasurementInput(val)) return;
                                    setForm({
                                      ...form,
                                      longDressMeasurements: {
                                        ...form.longDressMeasurements,
                                        [s.key]: val,
                                      },
                                    });
                                  }}
                                  placeholder="e.g. 5/13"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#EFE8D8] text-xs font-semibold"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EFE8D8]">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2 rounded-[8px] bg-[#F5EBD0] text-[#111111] text-sm font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleUpdateSubmit}
                    className="px-5 py-2 rounded-[8px] bg-[#16834A] hover:bg-[#126C3C] text-white text-sm font-black flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSaving ? 'Updating...' : 'Save Changes (Update Existing)'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-6">
                {/* Read-only details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FFFDF7] p-4 rounded-[10px] border border-[#EFE8D8] text-sm">
                  <div>
                    <span className="text-xs font-bold text-[#4A3E2D] uppercase">Primary Mobile</span>
                    <p className="font-black text-[#111111]">{selectedCustomer.primaryPhone}</p>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#4A3E2D] uppercase">Additional Mobiles</span>
                    <p className="font-semibold text-[#111111]">
                      {[selectedCustomer.secondaryPhone, ...(selectedCustomer.additionalPhones || [])]
                        .filter(Boolean)
                        .join(', ') || '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#4A3E2D] uppercase">Father / Husband</span>
                    <p className="font-semibold text-[#111111]">
                      {[selectedCustomer.fatherName, selectedCustomer.husbandName].filter(Boolean).join(' / ') || '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#4A3E2D] uppercase">Address</span>
                    <p className="font-semibold text-[#111111]">{selectedCustomer.fullAddress || '—'}</p>
                  </div>
                </div>

                {/* Sprint 3 Customer Lifetime Value & Intelligence */}
                {(() => {
                  const detailIntel = intelMap.get(selectedCustomer.customerId);
                  if (!detailIntel) return null;
                  return (
                    <div className="bg-white p-4 rounded-[10px] border border-[#EFE8D8] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-black text-[#111111] uppercase flex items-center gap-1.5">
                          <TrendingUp className="w-4 h-4 text-[#1A1710]" />
                          <span>Customer Lifetime Value &amp; Intelligence</span>
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {(detailIntel.segments || []).map((seg: string) => (
                            <span key={seg} className="px-2 py-0.5 rounded-[8px] bg-[#111111] text-white text-[10px] font-bold uppercase">
                              {seg}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                        <div className="p-2.5 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8]">
                          <span className="text-[#4A3E2D] block">Lifetime Value (Net)</span>
                          <strong className="text-sm font-black text-[#111111]">₹{detailIntel.lifetimeValue.toLocaleString('en-IN')}</strong>
                        </div>
                        <div className="p-2.5 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8]">
                          <span className="text-[#4A3E2D] block">Total Collected</span>
                          <strong className="text-sm font-black text-emerald-700">₹{detailIntel.totalCollected.toLocaleString('en-IN')}</strong>
                        </div>
                        <div className="p-2.5 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8]">
                          <span className="text-[#4A3E2D] block">Outstanding</span>
                          <strong className="text-sm font-black text-amber-700">₹{detailIntel.totalOutstanding.toLocaleString('en-IN')}</strong>
                        </div>
                        <div className="p-2.5 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8]">
                          <span className="text-[#4A3E2D] block">Avg Order Value</span>
                          <strong className="text-sm font-black text-[#111111]">₹{detailIntel.averageOrderValue.toLocaleString('en-IN')}</strong>
                        </div>
                        <div className="p-2.5 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8]">
                          <span className="text-[#4A3E2D] block">Orders (Repeat)</span>
                          <strong className="text-sm font-black text-[#111111]">{detailIntel.totalOrders} ({detailIntel.repeatPurchaseCount})</strong>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-2.5 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8]">
                          <span className="font-bold text-[#4A3E2D] block mb-1">Most Purchased Garments</span>
                          {detailIntel.mostPurchasedGarments?.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {detailIntel.mostPurchasedGarments.map((g: any) => (
                                <span key={g.garment} className="px-2 py-0.5 rounded-[8px] bg-white border border-[#EFE8D8] font-semibold">
                                  {g.garment} ({g.count})
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[#4A3E2D]">No item breakdown recorded</span>
                          )}
                        </div>
                        <div className="p-2.5 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8]">
                          <span className="font-bold text-[#4A3E2D] block mb-1">Purchase Span</span>
                          <span className="text-[#111111]">
                            First: <strong>{detailIntel.firstPurchaseDate || '—'}</strong> · Last: <strong>{detailIntel.lastPurchaseDate || '—'}</strong>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Saved Master Measurements + Diagram + A4 Print Button */}
                <div className="bg-[#FFFDF7] p-4 rounded-[10px] border border-[#EFE8D8] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-black text-[#1A1710] uppercase flex items-center gap-1.5">
                      <Ruler className="w-4 h-4 text-[#1A1710]" />
                      <span>
                        Saved Master Measurements ({selectedCustomer.measurementUnit || 'in'})
                      </span>
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        printCustomerMeasurementChart(
                          extractMeasurementPrintInput({ customer: selectedCustomer })
                        )
                      }
                      className="h-7 px-3 rounded-lg bg-[#1A1710] hover:bg-[#111111] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print A4 Measurement Chart</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div className="lg:col-span-5">
                      <LongDressIllustration activeNum={null} />
                    </div>
                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {MAIN_BODY_MEASUREMENTS.map((m) => (
                        <div key={m.key} className="bg-white px-2.5 py-1.5 rounded-lg border border-[#EFE8D8] flex justify-between gap-2">
                          <span className="text-[#4A3E2D] font-semibold truncate">
                            {m.code}. {m.label}
                          </span>
                          <span className="font-black text-[#111111]">
                            {resolveSavedMeasurementValue(selectedCustomer.longDressMeasurements, m.key, m.legacyKeys) || '—'}
                          </span>
                        </div>
                      ))}
                      {TOP_TYPE_REFERENCES.map((t) => (
                        <div key={t.code} className="bg-white px-2.5 py-1.5 rounded-lg border border-[#EFE8D8] flex justify-between gap-2">
                          <span className="text-[#4A3E2D] font-semibold truncate">
                            {t.code} — {t.label}
                          </span>
                          <span className="font-black text-[#111111]">
                            {selectedCustomer.longDressMeasurements?.[t.key] || '—'}
                          </span>
                        </div>
                      ))}
                      {SLEEVE_CATEGORY_REFERENCES.map((s) => (
                        <div key={s.code} className="bg-white px-2.5 py-1.5 rounded-lg border border-[#EFE8D8] flex justify-between gap-2">
                          <span className="text-[#4A3E2D] font-semibold truncate">
                            {s.code} — {s.label}
                          </span>
                          <span className="font-black text-[#111111]">
                            {selectedCustomer.longDressMeasurements?.[s.key] || '—'}
                          </span>
                        </div>
                      ))}
                      {Object.entries(selectedCustomer.longDressMeasurements || {})
                        .filter(([k, v]) => (k.startsWith('garment_height:') || k.startsWith('skirt_length:')) && String(v || '').trim() !== '')
                        .map(([k, v]) => {
                          const prettyLabel = k
                            .replace(/^garment_height:top_/i, '')
                            .replace(/^garment_height:/i, '')
                            .replace(/^skirt_length:bottom_/i, '')
                            .replace(/^skirt_length:/i, '')
                            .replace(/_/g, ' ')
                            .replace(/\b\w/g, (ch) => ch.toUpperCase());
                          return (
                            <div key={k} className="bg-amber-50/60 px-2.5 py-1.5 rounded-lg border border-amber-200 flex justify-between gap-2">
                              <span className="text-[#1A1710] font-semibold truncate">
                                {k.startsWith('skirt_length:') ? `Skirt: ${prettyLabel}` : `${prettyLabel} Height`}
                              </span>
                              <span className="font-black text-[#111111]">{String(v)}</span>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>

                {/* Associated Orders */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-black text-[#1A1710] uppercase flex items-center gap-2">
                      <BookOpen className="w-4 h-4" />
                      <span>Linked Orders ({getCustomerOrders(selectedCustomer.customerId).length})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(null);
                        handleStartNewOrderForCustomer(selectedCustomer);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1A1710] text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Create Order</span>
                    </button>
                  </div>
                  {getCustomerOrders(selectedCustomer.customerId).length === 0 ? (
                    <p className="text-sm text-[#4A3E2D] italic">No orders placed for this customer yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {getCustomerOrders(selectedCustomer.customerId).map((ord) => (
                        <div
                          key={ord.id}
                          className="flex items-center justify-between p-3 rounded-[10px] border border-[#EFE8D8] hover:bg-[#FFFDF7]"
                        >
                          <div>
                            <p className="text-sm font-black text-[#111111]">
                              Bill #{ord.customer.billNumber || ord.id} · S.No {ord.serialNumber}
                            </p>
                            <p className="text-xs text-[#4A3E2D]">
                              Date: {ord.customer.date} · Status: {ord.status} · Total: ₹{ord.billing?.grandTotal || 0}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCustomer(null);
                              setSelectedDetailOrder(ord);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#F5EBD0] hover:bg-[#F5EBD0] text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Registration & Update History */}
                {selectedCustomer.history && selectedCustomer.history.length > 0 && (
                  <div>
                    <h3 className="text-sm font-black text-[#1A1710] uppercase flex items-center gap-2 mb-2">
                      <History className="w-4 h-4" />
                      <span>Registration &amp; Update History</span>
                    </h3>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {[...selectedCustomer.history].reverse().map((h, i) => (
                        <div key={i} className="text-xs text-[#4A3E2D] flex items-center justify-between bg-[#FFFDF7] px-3 py-2 rounded-lg">
                          <span className="font-bold">{h.action}{h.note ? ` — ${h.note}` : ''}</span>
                          <span className="text-[#4A3E2D]">{new Date(h.timestamp).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin Segment Threshold Config Modal */}
      {showThresholdModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[10px] border border-[#EFE8D8] max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
              <h2 className="text-lg font-black text-[#111111]">Customer Segmentation Rules</h2>
              <button type="button" onClick={() => setShowThresholdModal(false)} className="h-8 px-2.5 rounded-[8px] border border-[#EFE8D8] text-xs font-bold cursor-pointer">
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-[#4A3E2D] block mb-1">VIP Min Orders</label>
                <input
                  type="number"
                  min="1"
                  value={thresholdForm.vipMinOrders}
                  onChange={(e) => setThresholdForm({ ...thresholdForm, vipMinOrders: Number(e.target.value) || 1 })}
                  className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-[#4A3E2D] block mb-1">VIP Min CLV (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={thresholdForm.vipMinValue}
                  onChange={(e) => setThresholdForm({ ...thresholdForm, vipMinValue: Number(e.target.value) || 0 })}
                  className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-[#4A3E2D] block mb-1">High-Value Min CLV (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={thresholdForm.highValueThreshold}
                  onChange={(e) => setThresholdForm({ ...thresholdForm, highValueThreshold: Number(e.target.value) || 0 })}
                  className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-[#4A3E2D] block mb-1">Inactive Window (Days)</label>
                <input
                  type="number"
                  min="1"
                  value={thresholdForm.inactiveDays}
                  onChange={(e) => setThresholdForm({ ...thresholdForm, inactiveDays: Number(e.target.value) || 90 })}
                  className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={async () => {
                  const token = localStorage.getItem('giriraj_staff_token');
                  const res = await fetch('/api/erp/analytics/customer-segments/config', {
                    method: 'PUT',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    },
                    credentials: 'include',
                    body: JSON.stringify(thresholdForm),
                  });
                  if (res.ok) {
                    setShowThresholdModal(false);
                    await loadCustomerIntelligence();
                  }
                }}
                className="min-h-[40px] px-5 rounded-[8px] bg-[#111111] hover:bg-[#1A1710] text-white text-xs font-bold cursor-pointer"
              >
                Save Thresholds
              </button>
            </div>
          </div>
        </div>
      )}
      <CustomerBulkImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImportSuccess={() => setReloadTick((t) => t + 1)}
      />
      <ConfirmationDialog
        isOpen={Boolean(confirmDeleteCustomer)}
        onClose={() => !isDeletingCustomer && setConfirmDeleteCustomer(null)}
        onConfirm={executeArchiveOrDelete}
        title={
          confirmDeleteCustomer && getCustomerOrders(confirmDeleteCustomer.customerId).length > 0
            ? 'Archive Customer Profile'
            : 'Delete Customer Profile'
        }
        description={
          confirmDeleteCustomer
            ? getCustomerOrders(confirmDeleteCustomer.customerId).length > 0
              ? `${confirmDeleteCustomer.customerName} (${confirmDeleteCustomer.customerId}) has ${getCustomerOrders(confirmDeleteCustomer.customerId).length} linked order(s). They will be safely archived without deleting any orders.`
              : `Permanently delete customer ${confirmDeleteCustomer.customerName} (${confirmDeleteCustomer.customerId})? This action cannot be undone.`
            : ''
        }
        confirmLabel={
          confirmDeleteCustomer && getCustomerOrders(confirmDeleteCustomer.customerId).length > 0
            ? 'Archive Customer'
            : 'Delete Customer'
        }
        cancelLabel="Cancel"
        destructive={true}
        loading={isDeletingCustomer}
      />
    </div>
  );
};
