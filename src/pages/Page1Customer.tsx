import React, { useState, useEffect, useRef } from 'react';
import { BottomWearSelector, BottomWearRecord } from '../components/BottomWearSelector';
import { useOrder } from '../context/OrderContext';
import { 
  User, 
  Phone, 
  MapPin, 
  Search, 
  Plus, 
  Minus, 
  PlusCircle, 
  Hash, 
  CheckCircle, 
  ShoppingBag, 
  Info, 
  RotateCcw,
  Sparkles,
  Building,
  Check,
  Printer,
  Trash2,
  Edit3,
  Save,
  X,
  AlertCircle
} from 'lucide-react';
import { searchIndianAddress, AddressSuggestion } from '../services/addressService';
import { printCustomerBookingForm, printBlankBookingForm } from '../components/CustomerBookingFormPrint';
import { CustomDueDateCalendar } from '../components/CustomDueDateCalendar';
import { OrderReferenceImageSection } from '../components/OrderReferenceImageSection';
import { api, getAuthHeaders } from '../services/api';
import { CustomerRecord, CuttingOrderType } from '../types/order';
import { OrderTypeBadge } from '../components/OrderTypeBadge';

interface Page1CustomerProps {
  onOpenSearch: () => void;
}

export const Page1Customer: React.FC<Page1CustomerProps> = ({ onOpenSearch }) => {
  const { 
    order, 
    updateCuttingOrderType,
    updateCustomer, 
    updateCustomerRecord,
    updateBillingMeta,
    updateGarmentQuantity, 
    addCustomGarmentCategory, 
    updateGarmentSpec,
    updateOrderReferenceImages,
    syncGarmentSpecsFromQuantities,
    clearOrder,
    customers,
    selectRegisteredCustomerForOrder,
    registerCustomer,
    setActiveModule
  } = useOrder();

  const [showQuickRegisterModal, setShowQuickRegisterModal] = useState(false);
  const [quickRegName, setQuickRegName] = useState('');
  const [quickRegPhone, setQuickRegPhone] = useState('');
  const [quickRegCity, setQuickRegCity] = useState('');
  const [quickRegAddress, setQuickRegAddress] = useState('');
  const [quickRegWaConsent, setQuickRegWaConsent] = useState(false);
  const [quickRegError, setQuickRegError] = useState<string | null>(null);
  const [quickRegDuplicate, setQuickRegDuplicate] = useState<CustomerRecord | null>(null);
  const [isQuickRegistering, setIsQuickRegistering] = useState(false);
  const [selectedWaConsentState, setSelectedWaConsentState] = useState<{
    loadedPhone: string;
    consented: boolean;
    optedOut: boolean;
    loading: boolean;
  }>({ loadedPhone: '', consented: false, optedOut: false, loading: false });

  useEffect(() => {
    const phone = String(order.customer.primaryPhone || '').trim();
    if (!phone || phone.replace(/\D/g, '').length < 10) {
      setSelectedWaConsentState({ loadedPhone: '', consented: false, optedOut: false, loading: false });
      return;
    }
    let active = true;
    setSelectedWaConsentState((prev) => ({ ...prev, loading: true }));
    fetch(`/api/erp/whatsapp/consent/${encodeURIComponent(phone)}`, {
      credentials: 'include',
      headers: getAuthHeaders(),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setSelectedWaConsentState({
          loadedPhone: phone,
          consented: Boolean(d.consented),
          optedOut: Boolean(d.consent?.optOutTimestamp && !d.consented),
          loading: false,
        });
      })
      .catch(() => {
        if (active) setSelectedWaConsentState((prev) => ({ ...prev, loading: false }));
      });
    return () => {
      active = false;
    };
  }, [order.customer.primaryPhone]);

  const handleToggleSelectedCustomerWaConsent = async () => {
    const phone = String(order.customer.primaryPhone || '').trim();
    if (!phone) return;
    const nextVal = !selectedWaConsentState.consented;
    const res = await fetch('/api/erp/whatsapp/consent', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({
        phone,
        customerId: order.customer.customerId,
        transactionalOptIn: nextVal,
        source: 'FRONT_DESK',
      }),
    });
    if (res.ok) {
      setSelectedWaConsentState({
        loadedPhone: phone,
        consented: nextVal,
        optedOut: !nextVal,
        loading: false,
      });
    }
  };

  const handleQuickRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickRegError(null);
    setQuickRegDuplicate(null);
    const trimmedName = quickRegName.trim();
    const trimmedPhone = quickRegPhone.trim();
    if (!trimmedName || trimmedPhone.replace(/\D/g, '').length < 6) {
      setQuickRegError('Customer Name and valid Mobile Number (min 6 digits) are required.');
      return;
    }

    setIsQuickRegistering(true);
    try {
      const res = await registerCustomer({
        customerName: trimmedName,
        primaryPhone: trimmedPhone,
        city: quickRegCity.trim(),
        fullAddress: quickRegAddress.trim(),
      });
      if (!res.ok || !res.customer) {
        if (res.existingCustomer) {
          setQuickRegDuplicate(res.existingCustomer);
        }
        setQuickRegError(res.error || 'Could not register customer.');
        return;
      }
      selectRegisteredCustomerForOrder(res.customer);
      if (quickRegWaConsent) {
        void fetch('/api/erp/whatsapp/consent', {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
          body: JSON.stringify({
            phone: trimmedPhone,
            customerId: res.customer.customerId,
            transactionalOptIn: true,
            marketingOptIn: false,
            source: 'FRONT_DESK_REGISTER',
          }),
        }).catch(() => {});
      }
      setShowQuickRegisterModal(false);
      setQuickRegName('');
      setQuickRegPhone('');
      setQuickRegCity('');
      setQuickRegAddress('');
      setQuickRegWaConsent(false);
      setCustomerSelectQuery('');
    } finally {
      setIsQuickRegistering(false);
    }
  };

  const [newCategoryName, setNewCategoryName] = useState('');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [customerSelectQuery, setCustomerSelectQuery] = useState('');
  const [serverMatches, setServerMatches] = useState<CustomerRecord[] | null>(null);
  const [isSearchingServerCustomers, setIsSearchingServerCustomers] = useState(false);

  useEffect(() => {
    const q = customerSelectQuery.trim();
    if (!q) {
      setServerMatches(null);
      setIsSearchingServerCustomers(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsSearchingServerCustomers(true);
      const res = await api.getCustomersPaginated({ q, page: 1, limit: 25 });
      if (cancelled) return;
      setServerMatches(res ? res.data : null);
      setIsSearchingServerCustomers(false);
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [customerSelectQuery]);

  // Inline Customer Edit State (for Front Desk editing selected customer directly without creating duplicates)
  const [isEditingCustomer, setIsEditingCustomer] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    customerName: '',
    relationshipType: 'None' as 'W/O' | 'D/O' | 'S/O' | 'None',
    fatherName: '',
    husbandName: '',
    primaryPhone: '',
    secondaryPhone: '',
    additionalPhone1: '',
    additionalPhone2: '',
    additionalPhone3: '',
    doorNo: '',
    street: '',
    areaLocation: '',
    city: '',
    state: '',
    pinCode: '',
    fullAddress: '',
  });

  const startEditingCustomer = () => {
    const linked = customers.find(c => c.customerId === order.customer.customerId);
    const addPhones = Array.isArray(order.customer.additionalPhones)
      ? order.customer.additionalPhones
      : linked?.additionalPhones || [];
    setEditForm({
      customerName: order.customer.customerName || linked?.customerName || '',
      relationshipType: (linked?.relationshipType || order.customer.relationshipType || 'None') as any,
      fatherName: order.customer.fatherName || linked?.fatherName || '',
      husbandName: order.customer.husbandName || linked?.husbandName || '',
      primaryPhone: order.customer.primaryPhone || linked?.primaryPhone || '',
      secondaryPhone: order.customer.secondaryPhone || linked?.secondaryPhone || '',
      additionalPhone1: addPhones[0] || '',
      additionalPhone2: addPhones[1] || '',
      additionalPhone3: addPhones[2] || '',
      doorNo: order.customer.doorNo || linked?.doorNo || '',
      street: order.customer.street || linked?.street || '',
      areaLocation: order.customer.areaLocation || linked?.areaLocation || '',
      city: order.customer.city || linked?.city || '',
      state: order.customer.state || linked?.state || '',
      pinCode: order.customer.pinCode || linked?.pinCode || '',
      fullAddress: order.customer.fullAddress || linked?.fullAddress || '',
    });
    setEditError(null);
    setIsEditingCustomer(true);
  };

  const handleSaveCustomerEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);
    const trimmedName = editForm.customerName.trim();
    const trimmedPrimary = editForm.primaryPhone.trim();
    if (!trimmedName) {
      setEditError('Customer Name is required.');
      return;
    }
    if (!trimmedPrimary || trimmedPrimary.replace(/\D/g, '').length < 6) {
      setEditError('Please enter a valid Primary Mobile Number.');
      return;
    }

    const additionalPhones = [
      editForm.additionalPhone1.trim(),
      editForm.additionalPhone2.trim(),
      editForm.additionalPhone3.trim(),
    ].filter(Boolean);

    const assembledAddress =
      editForm.fullAddress.trim() ||
      [
        editForm.doorNo ? `No. ${editForm.doorNo}` : '',
        editForm.street,
        editForm.areaLocation,
        editForm.city,
        editForm.state,
        editForm.pinCode ? `PIN: ${editForm.pinCode}` : '',
      ]
        .filter(Boolean)
        .join(', ');

    setIsSavingEdit(true);
    try {
      const res = await updateCustomerRecord(order.customer.customerId, {
        customerName: trimmedName,
        relationshipType: editForm.relationshipType,
        fatherName: editForm.fatherName.trim(),
        husbandName: editForm.husbandName.trim(),
        primaryPhone: trimmedPrimary,
        secondaryPhone: editForm.secondaryPhone.trim(),
        additionalPhones,
        doorNo: editForm.doorNo.trim(),
        street: editForm.street.trim(),
        areaLocation: editForm.areaLocation.trim(),
        city: editForm.city.trim(),
        state: editForm.state.trim(),
        pinCode: editForm.pinCode.trim(),
        fullAddress: assembledAddress,
      });

      if (!res.ok) {
        setEditError(res.error || 'Failed to update customer details.');
        return;
      }

      setIsEditingCustomer(false);
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Address autocomplete state
  const [addressSearchQuery, setAddressSearchQuery] = useState('');
  const [addressSuggestions, setAddressSuggestions] = useState<AddressSuggestion[]>([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const [showSuggestionsDropdown, setShowSuggestionsDropdown] = useState(false);
  const autocompleteRef = useRef<HTMLDivElement>(null);

  const totalQuantity = order.garmentQuantities.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  useEffect(() => {
    if (totalQuantity > 0 && order.garmentSpecs.length !== totalQuantity) {
      syncGarmentSpecsFromQuantities();
    }
  }, [totalQuantity, order.garmentSpecs.length]);

  const handleResetQuantities = () => {
    order.garmentQuantities.forEach(item => {
      if (item.quantity > 0) {
        updateGarmentQuantity(item.id, 0);
      }
    });
  };

  const handleAddCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newCategoryName.trim()) {
      addCustomGarmentCategory(newCategoryName.trim());
      setNewCategoryName('');
      setShowAddCategory(false);
    }
  };

  // Debounced search for Indian address suggestions
  useEffect(() => {
    if (!addressSearchQuery || addressSearchQuery.length < 2) {
      setAddressSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingAddress(true);
      try {
        const results = await searchIndianAddress(addressSearchQuery);
        setAddressSuggestions(results);
        setShowSuggestionsDropdown(results.length > 0);
      } catch {
        setAddressSuggestions([]);
      } finally {
        setIsSearchingAddress(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [addressSearchQuery]);

  // Click outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (autocompleteRef.current && !autocompleteRef.current.contains(e.target as Node)) {
        setShowSuggestionsDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // When a location suggestion is clicked: Auto-populate address fields
  const handleSelectSuggestion = (sug: AddressSuggestion) => {
    const doorNo = order.customer.doorNo || sug.doorNo || '';
    const street = order.customer.street || sug.street || '';
    const areaLocation = sug.areaLocation;
    const city = sug.city;
    const district = sug.district;
    const state = sug.state;
    const pinCode = sug.pinCode;

    // Assemble comprehensive full address
    const parts = [
      doorNo ? `No. ${doorNo}` : '',
      street,
      areaLocation,
      city,
      district !== city ? `${district} Dt` : '',
      state,
      pinCode ? `PIN: ${pinCode}` : ''
    ].filter(Boolean);

    const assembled = parts.join(', ');

    updateCustomer({
      doorNo,
      street,
      areaLocation,
      city,
      district,
      state,
      pinCode,
      fullAddress: assembled
    });

    setAddressSearchQuery('');
    setShowSuggestionsDropdown(false);
  };

  // Synchronize full address whenever component fields update
  const syncFullAddress = (newFields: Partial<typeof order.customer>) => {
    const updated = { ...order.customer, ...newFields };
    const parts = [
      updated.doorNo ? `No. ${updated.doorNo}` : '',
      updated.street,
      updated.areaLocation,
      updated.city,
      updated.district && updated.district !== updated.city ? `${updated.district} Dt` : '',
      updated.state,
      updated.pinCode ? `PIN: ${updated.pinCode}` : ''
    ].filter(Boolean);

    updateCustomer({
      ...newFields,
      fullAddress: parts.join(', ')
    });
  };

  return (
    <div className="w-full flex flex-col gap-4 py-1">
      
      {/* Top Meta Strip: Order Identification & Quick Search */}
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] shadow-xs p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#3B2B25]/10 flex items-center justify-center text-[#3B2B25]">
              <Hash className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider leading-none">
                Bill / Job Order
              </span>
              <span className="text-base sm:text-lg font-black text-[#3B2B25] leading-tight mt-0.5">
                #{order.customer.billNumber || order.id}
              </span>
            </div>
          </div>

          <div className="h-6 w-px bg-slate-200 hidden sm:block" />

          <div className="flex flex-col">
            <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider leading-none">
              Order Date
            </span>
            <span className="text-sm font-bold text-[#2B211E] mt-0.5">
              {order.customer.date}
            </span>
          </div>

          <div className="h-6 w-px bg-slate-200 hidden md:block" />

          <div className="flex flex-col">
            <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider leading-none">
              Customer ID
            </span>
            <span className="text-sm font-black text-[#3B2B25] mt-0.5">
              {order.customer.customerId}
            </span>
          </div>

          <div className="h-6 w-px bg-slate-200 hidden md:block" />

          <div className="flex flex-col">
            <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider leading-none">
              Order Workspace
            </span>
            <div className="mt-1">
              <OrderTypeBadge type={order.cuttingOrderType} showUnclassified size="sm" />
            </div>
          </div>

        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 ml-auto flex-wrap">
          <button
            type="button"
            onClick={clearOrder}
            className="h-8 px-3 rounded-lg bg-[#E6E3DD] hover:bg-slate-200 text-[#2B211E] text-xs font-bold flex items-center gap-1.5 border border-[#D7D1C9] transition-all cursor-pointer"
            title="Clear all fields to blank"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#706862]" />
            <span>Clear / New</span>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="h-8 px-3 rounded-lg bg-[#D3E4FE] hover:bg-[#B7C8E1] text-[#2B211E] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-[#2B211E]" />
            <span>Search Existing Customer</span>
          </button>
        </div>
      </div>

      {/* Mandatory Cutting Workspace Order Type Selection */}
      <section
        aria-label="Order Type Selection"
        className={`bg-white rounded-[10px] border shadow-xs p-4 sm:p-5 transition-colors ${
          order.cuttingOrderType
            ? 'border-[#D7D1C9]'
            : 'border-amber-300 bg-amber-50/30'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-black text-[#3B2B25]">
                Order Type (Cutting Workspace Classification)
              </h2>
              <span className="px-2 py-0.5 rounded-[5px] bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold uppercase tracking-wider">
                Required *
              </span>
            </div>
            <p className="text-xs text-[#706862] mt-0.5">
              Select once at Front Desk. Automatically routes the Cutting / Admin Panel directly to the matching Blouse or Kurthi workspace.
            </p>
          </div>
          {!order.cuttingOrderType && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[6px] bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold self-start sm:self-auto">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Select BLOUSE or KURTHI before saving</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Order Workspace Type">
          {(
            [
              {
                value: 'BLOUSE' as CuttingOrderType,
                title: 'BLOUSE',
                subtitle: 'Dedicated Blouse cutting workspace, Blouse conversion (FC–BH, SH/AH, S1–S5), Blouse A4 & Red A6 slip.',
                activeBorder: 'border-red-600 bg-rose-50/70 ring-2 ring-red-600/20',
                dotClass: 'bg-red-600',
                checkClass: 'bg-red-600 text-white',
              },
              {
                value: 'KURTHI' as CuttingOrderType,
                title: 'KURTHI',
                subtitle: 'Dedicated Kurthi & Other Dresses workspace, Tops (+2) & Sleeves (+2) conversion, Kurthi A4 & Blue A6 slip.',
                activeBorder: 'border-[#B84F35] bg-[#F6E9E4]/70 ring-2 ring-[#B84F35]/20',
                dotClass: 'bg-[#B84F35]',
                checkClass: 'bg-[#B84F35] text-white',
              },
            ] as const
          ).map((option) => {
            const isSelected = order.cuttingOrderType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-order-type-option={option.value}
                onClick={() => updateCuttingOrderType(option.value)}
                className={`text-left p-4 rounded-[10px] border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                  isSelected
                    ? option.activeBorder
                    : 'border-[#D7D1C9] bg-[#F0EFEB] hover:bg-white hover:border-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`erp-dot w-2.5 h-2.5 rounded-full shrink-0 ${option.dotClass}`} />
                    <span className="text-base font-black text-[#2B211E] tracking-wide">
                      {option.title}
                    </span>
                    {isSelected && (
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-[5px] bg-white border border-[#D7D1C9] text-[#2B211E]">
                        Selected
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#706862] mt-1.5 leading-relaxed">
                    {option.subtitle}
                  </p>
                </div>
                <span
                  className={`w-6 h-6 rounded-[6px] border flex items-center justify-center shrink-0 mt-0.5 ${
                    isSelected
                      ? `${option.checkClass} border-transparent`
                      : 'bg-white border-slate-300 text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Container - 2 Columns on Wide Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        
        {/* Left Column: Select Registered Customer (Read-Only) (7 Cols on desktop) */}
        <div className="lg:col-span-7 bg-white rounded-[10px] border border-[#D7D1C9] shadow-xs p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-2.5 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-[#3B2B25]" />
              <h2 className="text-base font-black text-[#3B2B25]">
                Select Registered Customer
              </h2>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setQuickRegError(null);
                  setQuickRegDuplicate(null);
                  setShowQuickRegisterModal(true);
                }}
                className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-[#B84F35] hover:bg-[#9E3F28] text-white cursor-pointer inline-flex items-center gap-1"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Quick Register Customer</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('CUSTOMERS')}
                className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-[#F0EFEB] hover:bg-slate-200 border border-[#D7D1C9] text-[#2B211E] cursor-pointer"
              >
                Full Directory
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={customerSelectQuery}
              onChange={(e) => setCustomerSelectQuery(e.target.value)}
              placeholder="Search registered customer by Name, Mobile, or Customer ID..."
              className="w-full h-9 !pl-10 pr-9 rounded-lg border border-[#D7D1C9] focus:border-[#3B2B25] focus:outline-none text-sm font-medium text-[#2B211E]"
            />
            {customerSelectQuery && (
              <button
                type="button"
                onClick={() => setCustomerSelectQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-[#2B211E] px-1.5 py-0.5 cursor-pointer"
                title="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          {customerSelectQuery.trim().length > 0 && (() => {
            const q = customerSelectQuery.toLowerCase().trim();
            const qDigits = q.replace(/\D/g, '');
            const localMatches = customers.filter((c) => {
              const name = (c.customerName || '').toLowerCase();
              const id = (c.customerId || '').toLowerCase();
              const oldNo = (c.oldRNo || '').toLowerCase();
              const phones = [
                c.primaryPhone || '',
                c.secondaryPhone || '',
                ...(Array.isArray(c.additionalPhones) ? c.additionalPhones : []),
              ];
              const phoneTextMatch = phones.some((p) => p.toLowerCase().includes(q));
              const phoneDigitMatch =
                qDigits.length >= 3 &&
                phones.some((p) => p.replace(/\D/g, '').includes(qDigits));
              return name.includes(q) || id.includes(q) || oldNo.includes(q) || phoneTextMatch || phoneDigitMatch;
            });
            const matches = serverMatches !== null
              ? [
                  ...serverMatches,
                  ...localMatches.filter((lc) => !serverMatches.some((sc) => sc.customerId === lc.customerId)),
                ]
              : localMatches;

            return (
              <div className="max-h-64 overflow-y-auto border border-[#D7D1C9] rounded-[8px] divide-y divide-slate-100 bg-[#F0EFEB]">
                {isSearchingServerCustomers && matches.length === 0 ? (
                  <div className="px-4 py-4 text-center text-sm text-[#706862]">
                    Searching customers on server...
                  </div>
                ) : matches.length > 0 ? (
                  matches.slice(0, 25).map((c) => {
                    const allMobiles = [
                      c.primaryPhone,
                      c.secondaryPhone,
                      ...(Array.isArray(c.additionalPhones) ? c.additionalPhones : []),
                    ]
                      .map((p) => String(p || '').trim())
                      .filter(Boolean);

                    return (
                      <button
                        key={c.customerId}
                        type="button"
                        onClick={() => {
                          selectRegisteredCustomerForOrder(c);
                          setCustomerSelectQuery('');
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-[#D3E4FE]/50 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                      >
                        <div>
                          <span className="text-xs font-black px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 mr-1.5">
                            {c.customerId}
                          </span>
                          {c.oldRNo && (
                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 mr-2">
                              Old R.No: {c.oldRNo}
                            </span>
                          )}
                          <span className="font-black text-[#2B211E]">{c.customerName}</span>
                          {allMobiles.length > 1 && (
                            <p className="text-xs text-[#706862] mt-0.5">
                              All Mobiles: {allMobiles.join(' · ')}
                            </p>
                          )}
                          {c.fullAddress && (
                            <p className="text-xs text-[#706862] mt-0.5">{c.fullAddress}</p>
                          )}
                        </div>
                        <span className="text-sm font-bold text-[#3B2B25] whitespace-nowrap">
                          {c.primaryPhone}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <div className="px-4 py-4 text-center text-sm text-[#706862]">
                    No registered customer found for <span className="font-bold text-[#2B211E]">"{customerSelectQuery.trim()}"</span>.
                  </div>
                )}
              </div>
            );
          })()}

          {order.customer.customerName ? (
            <div className="bg-[#F0EFEB] rounded-[10px] border border-[#D7D1C9] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-3 gap-2 flex-wrap">
                <div>
                  <span className="text-xs font-black uppercase text-slate-400">Linked Customer ID</span>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="text-sm font-black px-2.5 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200">
                      {order.customer.customerId || 'N/A'}
                    </span>
                    {(() => {
                      const resolvedOld =
                        (order.customer as any).oldRNo ||
                        customers.find((c) => c.customerId === order.customer.customerId)?.oldRNo;
                      return resolvedOld ? (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                          Old R.No: {resolvedOld}
                        </span>
                      ) : null;
                    })()}
                    <span className="text-xl font-black text-[#2B211E]">{order.customer.customerName}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!isEditingCustomer ? (
                    <button
                      type="button"
                      onClick={startEditingCustomer}
                      className="h-8 px-3 rounded-lg bg-[#3B2B25] hover:bg-[#2B211E] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Customer</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingCustomer(false);
                        setEditError(null);
                      }}
                      className="h-8 px-3 rounded-lg bg-[#E6E3DD] hover:bg-slate-200 text-[#2B211E] text-xs font-bold flex items-center gap-1.5 border border-[#D7D1C9] transition-all cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cancel Edit</span>
                    </button>
                  )}
                </div>
              </div>

              {isEditingCustomer ? (
                <form onSubmit={handleSaveCustomerEdit} className="bg-white rounded-[10px] border border-[#706862] p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-2">
                    <span className="text-xs font-black text-[#3B2B25] uppercase">
                      Editing Customer Record #{order.customer.customerId} (No Duplicate Created)
                    </span>
                  </div>

                  {editError && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-800 text-xs font-bold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      <span>{editError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="font-bold text-[#706862] uppercase block mb-1">Customer Name *</label>
                      <input
                        type="text"
                        value={editForm.customerName}
                        onChange={(e) => setEditForm({ ...editForm, customerName: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-[#D7D1C9] text-sm font-bold text-[#2B211E] focus:outline-none focus:ring-2 focus:ring-[#3B2B25]"
                        required
                      />
                    </div>
                    <div>
                      <label className="font-bold text-[#706862] uppercase block mb-1">Primary Mobile *</label>
                      <input
                        type="text"
                        value={editForm.primaryPhone}
                        onChange={(e) => setEditForm({ ...editForm, primaryPhone: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-[#D7D1C9] text-sm font-bold text-[#2B211E] focus:outline-none focus:ring-2 focus:ring-[#3B2B25]"
                        required
                      />
                    </div>
                    <div>
                      <label className="font-bold text-[#706862] uppercase block mb-1">Secondary Mobile (Slot 2)</label>
                      <input
                        type="text"
                        value={editForm.secondaryPhone}
                        onChange={(e) => setEditForm({ ...editForm, secondaryPhone: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-[#D7D1C9] text-sm font-semibold text-[#2B211E] focus:outline-none focus:ring-2 focus:ring-[#3B2B25]"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <label className="font-bold text-[#706862] uppercase block mb-1 text-[10px]">Mobile 3</label>
                        <input
                          type="text"
                          value={editForm.additionalPhone1}
                          onChange={(e) => setEditForm({ ...editForm, additionalPhone1: e.target.value })}
                          className="w-full h-9 px-2 rounded-lg border border-[#D7D1C9] text-xs font-semibold text-[#2B211E]"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-[#706862] uppercase block mb-1 text-[10px]">Mobile 4</label>
                        <input
                          type="text"
                          value={editForm.additionalPhone2}
                          onChange={(e) => setEditForm({ ...editForm, additionalPhone2: e.target.value })}
                          className="w-full h-9 px-2 rounded-lg border border-[#D7D1C9] text-xs font-semibold text-[#2B211E]"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-[#706862] uppercase block mb-1 text-[10px]">Mobile 5</label>
                        <input
                          type="text"
                          value={editForm.additionalPhone3}
                          onChange={(e) => setEditForm({ ...editForm, additionalPhone3: e.target.value })}
                          className="w-full h-9 px-2 rounded-lg border border-[#D7D1C9] text-xs font-semibold text-[#2B211E]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="font-bold text-[#706862] uppercase block mb-1">Father Name</label>
                      <input
                        type="text"
                        value={editForm.fatherName}
                        onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-[#D7D1C9] text-sm font-semibold text-[#2B211E]"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-[#706862] uppercase block mb-1">Husband Name</label>
                      <input
                        type="text"
                        value={editForm.husbandName}
                        onChange={(e) => setEditForm({ ...editForm, husbandName: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-[#D7D1C9] text-sm font-semibold text-[#2B211E]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="font-bold text-[#706862] uppercase block mb-1">Complete Address</label>
                      <input
                        type="text"
                        value={editForm.fullAddress}
                        onChange={(e) => setEditForm({ ...editForm, fullAddress: e.target.value })}
                        placeholder="Door No, Street, Area, City, PIN Code"
                        className="w-full h-9 px-3 rounded-lg border border-[#D7D1C9] text-sm font-semibold text-[#2B211E]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D7D1C9]">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingCustomer(false);
                        setEditError(null);
                      }}
                      className="h-8 px-3 rounded-lg bg-[#E6E3DD] hover:bg-slate-200 text-[#2B211E] text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingEdit}
                      className="h-8 px-4 rounded-lg bg-[#16834A] hover:bg-[#126C3C] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingEdit ? 'Saving...' : 'Save Customer Changes'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase">Primary Mobile</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-black text-[#2B211E] text-base">{order.customer.primaryPhone || '—'}</p>
                      {order.customer.primaryPhone && (
                        <button
                          type="button"
                          onClick={handleToggleSelectedCustomerWaConsent}
                          title="Click to toggle customer's WhatsApp transactional updates consent"
                          className={`px-2 py-0.5 rounded text-[11px] font-bold border cursor-pointer ${
                            selectedWaConsentState.consented
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : selectedWaConsentState.optedOut
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {selectedWaConsentState.consented
                            ? 'WhatsApp: Consented'
                            : selectedWaConsentState.optedOut
                              ? 'WhatsApp: Opted Out'
                              : 'WhatsApp: No Consent'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase">Additional Mobiles</span>
                    <p className="font-semibold text-[#2B211E]">
                      {[
                        order.customer.secondaryPhone,
                        ...(Array.isArray(order.customer.additionalPhones) ? order.customer.additionalPhones : []),
                      ]
                        .map((p) => String(p || '').trim())
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase">Father / Husband Name</span>
                    <p className="font-semibold text-[#2B211E]">{[order.customer.fatherName, order.customer.husbandName].filter(Boolean).join(' / ') || '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase">Address</span>
                    <p className="font-semibold text-[#2B211E]">{order.customer.fullAddress || '—'}</p>
                  </div>
                </div>
              )}

              {/* Select Dress Type (Multiple Selection + Quantity) */}
              <div className="pt-3 border-t border-[#D7D1C9] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#3B2B25] uppercase">
                    Select Dress Type (Multiple)
                  </span>
                  <span className="text-[11px] font-bold text-[#3B2B25]">
                    {order.garmentQuantities.filter((g) => (Number(g.quantity) || 0) > 0).length} selected
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { id: 'blouse_saree', label: 'Blouse & Saree' },
                    { id: 'lehanga', label: 'Lehanga' },
                    { id: 'nighty', label: 'Nighty' },
                    { id: 'frock', label: 'Frock' },
                    { id: 'anarkali', label: 'Anarkali' },
                    { id: 'chudidhar', label: 'Chudidhar' },
                  ].map((dress) => {
                    const existing = order.garmentQuantities.find(
                      (g) => g.id === dress.id || g.label.toLowerCase() === dress.label.toLowerCase()
                    );
                    const qty = existing ? Number(existing.quantity) || 0 : 0;
                    const isSelected = qty > 0;

                    const toggleDress = () => {
                      if (isSelected) {
                        if (existing) updateGarmentQuantity(existing.id, 0);
                      } else {
                        if (existing) {
                          updateGarmentQuantity(existing.id, 1);
                        } else {
                          addCustomGarmentCategory(dress.label);
                        }
                      }
                    };

                    return (
                      <div
                        key={dress.id}
                        className={`p-2.5 rounded-[8px] border transition-all flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-white border-[#3B2B25] shadow-xs'
                            : 'bg-white/70 border-[#D7D1C9] hover:border-[#D7D1C9]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={toggleDress}
                          className="flex items-center gap-2 text-left cursor-pointer flex-1"
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border text-[10px] font-black ${
                              isSelected
                                ? 'bg-[#3B2B25] border-[#3B2B25] text-white'
                                : 'bg-white border-[#D7D1C9] text-transparent'
                            }`}
                          >
                            ✓
                          </span>
                          <span className={`text-xs font-bold ${isSelected ? 'text-[#3B2B25]' : 'text-[#706862]'}`}>
                            {dress.label}
                          </span>
                        </button>

                        {isSelected && existing && (
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] font-bold text-slate-400 mr-0.5">Qty:</span>
                            <button
                              type="button"
                              onClick={() => updateGarmentQuantity(existing.id, Math.max(0, qty - 1))}
                              className="w-6 h-7 flex items-center justify-center rounded-md border border-[#D7D1C9] bg-[#E6E3DD] hover:bg-slate-200 text-xs font-black text-[#3B2B25]"
                              aria-label="Decrease quantity"
                            >
                              -
                            </button>
                            <span className="w-8 h-7 flex items-center justify-center rounded-md border border-[#D7D1C9] text-xs font-black text-[#3B2B25] bg-[#F0EFEB]">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateGarmentQuantity(existing.id, qty + 1)}
                              className="w-6 h-7 flex items-center justify-center rounded-md border border-[#D7D1C9] bg-[#E6E3DD] hover:bg-slate-200 text-xs font-black text-[#3B2B25]"
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* BOTTOM WEAR DETAILS */}
                <div className="mt-4">
                  <BottomWearSelector
                    records={((order as any).bottomWearRecords as BottomWearRecord[]) || []}
                    onChange={(next) => {
                      (order as any).bottomWearRecords = next;
                      if (typeof (useOrder as any) === 'function') {
                        updateGarmentQuantity('__sync__', 0);
                      }
                    }}
                  />
                </div>

                {/* GARMENT STYLING & CUTTING DETAILS */}
                {totalQuantity > 0 && order.garmentSpecs.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-[#D7D1C9] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-[#3B2B25] uppercase">
                        Garment Styling &amp; Cutting Details
                      </span>
                      <span className="text-[11px] font-bold text-[#706862]">
                        {order.garmentSpecs.length} {order.garmentSpecs.length === 1 ? 'garment' : 'garments'}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {order.garmentSpecs.map((spec, idx) => (
                        <div
                          key={spec.id || idx}
                          className="p-3 rounded-[10px] border border-[#D7D1C9] bg-[#F0EFEB]/60 space-y-2.5"
                        >
                          <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-1.5">
                            <span className="text-xs font-black text-[#3B2B25]">
                              {idx + 1}. {spec.title || `${spec.category} ${String(idx + 1).padStart(2, '0')}`}
                            </span>
                            <span className="text-[10px] font-bold uppercase text-[#706862] bg-white px-2 py-0.5 rounded-[8px] border border-[#D7D1C9]">
                              {spec.category}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-[#706862] mb-1">
                                Sleeve Pattern
                              </label>
                              <select
                                value={spec.sleeveType || 'Custom Sleeve'}
                                onChange={(e) => updateGarmentSpec(idx, { sleeveType: e.target.value })}
                                className="w-full px-2 py-1.5 rounded-lg border border-[#D7D1C9] bg-white text-xs font-bold text-[#2B211E] focus:outline-none focus:border-[#3B2B25]"
                              >
                                <option value="Custom Sleeve">Custom Sleeve</option>
                                <option value="Mega Sleeve">Mega Sleeve</option>
                                <option value="1/4 Sleeve">1/4 Sleeve</option>
                                <option value="Elbow Length (10.5 in)">Elbow Length (10.5 in)</option>
                                <option value="3/4 Sleeve (16.0 in)">3/4 Sleeve (16.0 in)</option>
                                <option value="Full Sleeve">Full Sleeve</option>
                                <option value="Sleeveless">Sleeveless</option>
                                <option value="Standard">Standard</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-[#706862] mb-1">
                                Front Neck
                              </label>
                              <input
                                type="text"
                                list="front-neck-options"
                                value={spec.frontNeckDesign || ''}
                                onChange={(e) => updateGarmentSpec(idx, { frontNeckDesign: e.target.value })}
                                placeholder="Standard"
                                className="w-full px-2 py-1.5 rounded-lg border border-[#D7D1C9] bg-white text-xs font-bold text-[#2B211E] focus:outline-none focus:border-[#3B2B25]"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-[#706862] mb-1">
                                Back Neck
                              </label>
                              <input
                                type="text"
                                list="back-neck-options"
                                value={spec.backNeckDesign || ''}
                                onChange={(e) => updateGarmentSpec(idx, { backNeckDesign: e.target.value })}
                                placeholder="Round U"
                                className="w-full px-2 py-1.5 rounded-lg border border-[#D7D1C9] bg-white text-xs font-bold text-[#2B211E] focus:outline-none focus:border-[#3B2B25]"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-[#706862] mb-1">
                                Hook / Opening
                              </label>
                              <select
                                value={spec.frontHookOrBack || 'Front Hook'}
                                onChange={(e) =>
                                  updateGarmentSpec(idx, {
                                    frontHookOrBack: e.target.value as 'Front Hook' | 'Back Hook' | 'Side Hook' | 'Side Zip' | 'Elastic',
                                  })
                                }
                                className="w-full px-2 py-1.5 rounded-lg border border-[#D7D1C9] bg-white text-xs font-bold text-[#2B211E] focus:outline-none focus:border-[#3B2B25]"
                              >
                                <option value="Front Hook">Front Hook</option>
                                <option value="Back Hook">Back Hook</option>
                                <option value="Side Hook">Side Hook</option>
                                <option value="Side Zip">Side Zip</option>
                                <option value="Elastic">Elastic</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-[#706862] mb-1">
                                Lining
                              </label>
                              <select
                                value={spec.lining || 'No'}
                                onChange={(e) =>
                                  updateGarmentSpec(idx, { lining: e.target.value as 'Yes' | 'No' | 'Double' })
                                }
                                className="w-full px-2 py-1.5 rounded-lg border border-[#D7D1C9] bg-white text-xs font-bold text-[#2B211E] focus:outline-none focus:border-[#3B2B25]"
                              >
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                                <option value="Double">Double</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-[#706862] mb-1">
                                Fitting Type
                              </label>
                              <select
                                value={spec.fitting || 'M+'}
                                onChange={(e) =>
                                  updateGarmentSpec(idx, {
                                    fitting: e.target.value as 'Tight' | 'M+' | 'Medium' | 'Loose Fit',
                                  })
                                }
                                className="w-full px-2 py-1.5 rounded-lg border border-[#D7D1C9] bg-white text-xs font-bold text-[#2B211E] focus:outline-none focus:border-[#3B2B25]"
                              >
                                <option value="Tight">Tight</option>
                                <option value="M+">M+</option>
                                <option value="Medium">Medium</option>
                                <option value="Loose Fit">Loose Fit</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-[#706862] mb-1">
                                Slit / Zip / Bottom
                              </label>
                              <div className="grid grid-cols-2 gap-1">
                                <select
                                  aria-label="Slit"
                                  value={spec.slit || 'No'}
                                  onChange={(e) =>
                                    updateGarmentSpec(idx, { slit: e.target.value as 'Yes' | 'No' | 'N/A' })
                                  }
                                  className="w-full px-1.5 py-1.5 rounded-lg border border-[#D7D1C9] bg-white text-[11px] font-bold text-[#2B211E] focus:outline-none focus:border-[#3B2B25]"
                                >
                                  <option value="No">Slit: No</option>
                                  <option value="Yes">Slit: Yes</option>
                                  <option value="N/A">Slit: N/A</option>
                                </select>
                                <select
                                  aria-label="Zip"
                                  value={spec.zip || 'No'}
                                  onChange={(e) =>
                                    updateGarmentSpec(idx, {
                                      zip: e.target.value as 'Yes' | 'No' | 'Side Zip' | 'Back Zip',
                                    })
                                  }
                                  className="w-full px-1.5 py-1.5 rounded-lg border border-[#D7D1C9] bg-white text-[11px] font-bold text-[#2B211E] focus:outline-none focus:border-[#3B2B25]"
                                >
                                  <option value="No">Zip: No</option>
                                  <option value="Yes">Zip: Yes</option>
                                  <option value="Side Zip">Side Zip</option>
                                  <option value="Back Zip">Back Zip</option>
                                </select>
                              </div>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-[#706862] mb-1">
                                Regional Style
                              </label>
                              <input
                                type="text"
                                list="regional-style-options"
                                value={spec.regionalStyle || ''}
                                onChange={(e) => updateGarmentSpec(idx, { regionalStyle: e.target.value })}
                                placeholder="Traditional Fit"
                                className="w-full px-2 py-1.5 rounded-lg border border-[#D7D1C9] bg-white text-xs font-bold text-[#2B211E] focus:outline-none focus:border-[#3B2B25]"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <datalist id="front-neck-options">
                      <option value="Standard" />
                      <option value="Sweetheart Neck" />
                      <option value="Round Neck" />
                      <option value="Round Neck with Notch" />
                      <option value="V-Neck" />
                      <option value="Boat Neck" />
                      <option value="Square Neck" />
                      <option value="Collar Neck" />
                    </datalist>
                    <datalist id="back-neck-options">
                      <option value="Round U" />
                      <option value="Deep U-Shape with Dori" />
                      <option value="Round Neck" />
                      <option value="Pot Neck" />
                      <option value="Keyhole" />
                      <option value="Closed Back" />
                    </datalist>
                    <datalist id="regional-style-options">
                      <option value="Traditional Fit" />
                      <option value="Tamil Bridal" />
                      <option value="Tamil Nadu Standard" />
                      <option value="Designer / Boutique" />
                    </datalist>
                  </div>
                )}
              </div>

            </div>
          ) : (
            <div className="bg-[#F0EFEB]/60 border-2 border-dashed border-amber-300 rounded-[10px] p-8 text-center">
              <User className="w-10 h-10 text-amber-500 mx-auto mb-2" />
              <p className="text-base font-black text-[#3B2B25]">No Customer Selected</p>
              <p className="text-sm text-[#706862] mt-1">Search above to select a registered customer, or register one in Customer Details.</p>
            </div>
          )}
        </div>

        {/* Right Column: Due Date Calendar (5 Cols on desktop) */}
        <div className="lg:col-span-5 bg-white rounded-[10px] border border-[#D7D1C9] shadow-xs p-4 sm:p-5 flex flex-col gap-3.5">
          <CustomDueDateCalendar
            value={order.billing.dueDate}
            onChange={(dueDate) => updateBillingMeta({ dueDate })}
          />
        </div>

      </div>

      {/* DESIGN / GARMENT REFERENCE IMAGE (Optional, Hostinger Media Vault Storage) */}
      <OrderReferenceImageSection
        order={order}
        onImagesChange={(updater) => updateOrderReferenceImages(order.id, updater)}
      />

      {/* Inline Quick Register Customer Modal (keeps current order draft intact) */}
      {showQuickRegisterModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] max-w-md w-full border border-[#D7D1C9] shadow-2xl overflow-hidden">
            <div className="bg-[#2B211E] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Quick Register Customer</h3>
                <p className="text-xs text-slate-300 mt-0.5">Preserves your active Front Desk order draft</p>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickRegisterModal(false)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close quick register modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleQuickRegisterSubmit} className="p-5 space-y-3.5 text-sm">
              {quickRegError && (
                <div className="p-3 rounded-[8px] bg-red-50 border border-red-200 text-red-800 text-xs space-y-2">
                  <p className="font-semibold">{quickRegError}</p>
                  {quickRegDuplicate && (
                    <button
                      type="button"
                      onClick={() => {
                        selectRegisteredCustomerForOrder(quickRegDuplicate);
                        setShowQuickRegisterModal(false);
                      }}
                      className="px-2.5 py-1 rounded bg-[#2B211E] text-white font-bold text-xs cursor-pointer"
                    >
                      Select Existing: {quickRegDuplicate.customerName} ({quickRegDuplicate.customerId})
                    </button>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#2B211E] mb-1">Customer Full Name *</label>
                <input
                  type="text"
                  value={quickRegName}
                  onChange={(e) => setQuickRegName(e.target.value)}
                  placeholder="e.g. Kavitha Devi"
                  required
                  className="w-full h-10 px-3 rounded-[8px] border border-[#D7D1C9] text-sm font-medium focus:outline-none focus:border-[#B84F35]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2B211E] mb-1">Primary Mobile Number *</label>
                <input
                  type="tel"
                  value={quickRegPhone}
                  onChange={(e) => setQuickRegPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                  required
                  className="w-full h-10 px-3 rounded-[8px] border border-[#D7D1C9] text-sm font-medium focus:outline-none focus:border-[#B84F35]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2B211E] mb-1">City / Area (Optional)</label>
                <input
                  type="text"
                  value={quickRegCity}
                  onChange={(e) => setQuickRegCity(e.target.value)}
                  placeholder="e.g. Anna Nagar, Chennai"
                  className="w-full h-10 px-3 rounded-[8px] border border-[#D7D1C9] text-sm font-medium focus:outline-none focus:border-[#B84F35]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2B211E] mb-1">Full Address (Optional)</label>
                <textarea
                  rows={2}
                  value={quickRegAddress}
                  onChange={(e) => setQuickRegAddress(e.target.value)}
                  placeholder="Door No, Street, Area, PIN..."
                  className="w-full px-3 py-2 rounded-[8px] border border-[#D7D1C9] text-sm font-medium focus:outline-none focus:border-[#B84F35]"
                />
              </div>

              <label className="flex items-start gap-2.5 p-2.5 rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={quickRegWaConsent}
                  onChange={(e) => setQuickRegWaConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#B84F35]"
                />
                <span className="text-xs text-[#334155]">
                  <strong>Optional WhatsApp Updates Consent:</strong> Customer agreed to receive order confirmation, payment receipts, and pickup alerts on WhatsApp.
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D7D1C9]">
                <button
                  type="button"
                  onClick={() => setShowQuickRegisterModal(false)}
                  className="h-9 px-3.5 rounded-[8px] border border-[#D7D1C9] text-xs font-semibold text-[#2B211E] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isQuickRegistering}
                  className="h-9 px-4 rounded-[8px] bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {isQuickRegistering ? 'Saving...' : 'Register & Select Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
