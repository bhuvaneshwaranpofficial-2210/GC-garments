import React, { useEffect, useState } from 'react';
import { Search, Users, Ruler, RefreshCw, Pencil, X, Save, Loader2, Plus, Trash2 } from 'lucide-react';
import { shopApi, type ShopCustomerDTO } from '../../services/shopApi';
import { useOrder } from '../../context/OrderContext';

const CORE_MEAS_FIELDS = [
  { key: 'shoulder', legacyKey: '01', label: 'Shoulder' },
  { key: 'upperChest', legacyKey: '02', label: 'Upper Chest' },
  { key: 'lowerChest', legacyKey: '03', label: 'Lower Chest' },
  { key: 'upperHip', legacyKey: '04', label: 'Upper Hip' },
  { key: 'lowerHip', legacyKey: '05', label: 'Lower Hip' },
  { key: 'waist', legacyKey: '06', label: 'Waist' },
  { key: 'seating', legacyKey: '07', label: 'Seating' },
  { key: 'blouseHeight', legacyKey: 'BH', label: 'Blouse Height' },
  { key: 'shLowerChest', legacyKey: 'SLC', label: 'Sh to Lower Chest' },
  { key: 'shUpperHip', legacyKey: 'SC', label: 'Sh to Upper Hip' },
  { key: 'bodyHeight', legacyKey: 'HT', label: 'Body / Top Height' },
  { key: 'bottomHeight', legacyKey: '19', label: 'Bottom Height' },
  { key: 'armhole', legacyKey: '20', label: 'Armhole' },
  { key: 'frontNeckHeight', legacyKey: '22', label: 'Front Neck' },
  { key: 'backNeckHeight', legacyKey: '23', label: 'Back Neck' },
] as const;

const TOP_LENGTH_FIELDS = [
  { key: 'T1', label: 'T1' },
  { key: 'T2', label: 'T2' },
  { key: 'T3', label: 'T3' },
  { key: 'T4', label: 'T4' },
  { key: 'T5', label: 'T5' },
  { key: 'T6', label: 'T6' },
  { key: 'T7', label: 'T7' },
] as const;

const SLEEVE_MEAS_FIELDS = [
  { key: 'S1', label: 'S1 (Sleeve 1)' },
  { key: 'S2', label: 'S2 (Sleeve 2)' },
  { key: 'S3', label: 'S3 (Sleeve 3)' },
  { key: 'S4', label: 'S4 (Sleeve 4)' },
  { key: 'S5', label: 'S5 (Sleeve 5)' },
] as const;

const LEGACY_TO_CANONICAL: Record<string, string> = Object.fromEntries(
  CORE_MEAS_FIELDS.map((f) => [f.legacyKey, f.key])
);

export const ShopCustomersView: React.FC = () => {
  const { showToast } = useOrder();
  const [customers, setCustomers] = useState<ShopCustomerDTO[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ShopCustomerDTO | null>(null);
  const [editTab, setEditTab] = useState<'DETAILS' | 'MEASUREMENTS'>('DETAILS');
  const [saving, setSaving] = useState(false);

  // Editable Customer Details state
  const [customerName, setCustomerName] = useState('');
  const [identification, setIdentification] = useState('');
  const [oldRNo, setOldRNo] = useState('');
  const [relationshipType, setRelationshipType] = useState('D/O');
  const [relationName, setRelationName] = useState('');
  const [phones, setPhones] = useState<string[]>(['']);
  const [doorNo, setDoorNo] = useState('');
  const [street, setStreet] = useState('');
  const [areaLocation, setAreaLocation] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [pinCode, setPinCode] = useState('');

  // Editable Measurements state
  const [measValues, setMeasValues] = useState<Record<string, string>>({});

  const loadCustomers = async (q = '') => {
    setLoading(true);
    try {
      const res = await shopApi.searchCustomers(q, 100);
      if (res.ok && Array.isArray(res.customers)) setCustomers(res.customers);
    } catch {
      // Ignore transient errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCustomers(searchQuery.trim());
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const openAddModal = () => {
    setEditTarget(null);
    setEditTab('DETAILS');
    setCustomerName('');
    setIdentification('');
    setOldRNo('');
    setRelationshipType('D/O');
    setRelationName('');
    setPhones(['']);
    setDoorNo('');
    setStreet('');
    setAreaLocation('');
    setCity('');
    setDistrict('');
    setPinCode('');
    setMeasValues({});
    setModalOpen(true);
  };

  const openEditModal = (c: ShopCustomerDTO, initialTab: 'DETAILS' | 'MEASUREMENTS' = 'DETAILS') => {
    setEditTarget(c);
    setEditTab(initialTab);
    setModalOpen(true);
    setCustomerName(c.customerName || '');
    setIdentification(c.identification || '');
    setOldRNo(c.oldRNo || '');
    setRelationshipType(c.relationshipType || 'D/O');
    setRelationName(c.relationName || '');
    const loadedPhones: string[] = [];
    const pushPh = (val?: string | null) => {
      const s = String(val || '').trim();
      if (s && !loadedPhones.includes(s) && loadedPhones.length < 5) loadedPhones.push(s);
    };
    if (Array.isArray(c.allPhones) && c.allPhones.length > 0) {
      c.allPhones.forEach(pushPh);
    } else {
      pushPh(c.primaryPhone);
      pushPh(c.secondaryPhone);
      if (Array.isArray(c.additionalPhones)) c.additionalPhones.forEach(pushPh);
      if (Array.isArray(c.additionalPhonesJson)) c.additionalPhonesJson.forEach(pushPh);
    }
    setPhones(loadedPhones.length > 0 ? loadedPhones : ['']);
    setDoorNo(c.doorNo || '');
    setStreet(c.street || '');
    setAreaLocation(c.areaLocation || '');
    setCity(c.city || '');
    setDistrict(c.district || '');
    setPinCode(c.pinCode || '');

    const existingMeas: Record<string, string> = {};
    const rawMeas = c.measurements?.measurementsJson;
    if (rawMeas && typeof rawMeas === 'object') {
      for (const [k, v] of Object.entries(rawMeas)) {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          const canonicalKey = LEGACY_TO_CANONICAL[k] || k;
          if (!existingMeas[canonicalKey]) {
            existingMeas[canonicalKey] = String(v).trim();
          }
        }
      }
    }
    setMeasValues(existingMeas);
  };

  const handleSaveAll = async () => {
    const cleanedPhones = phones
      .map((p) => String(p || '').trim())
      .filter(Boolean)
      .slice(0, 5);
    if (!customerName.trim() || cleanedPhones.length === 0) {
      showToast('Customer Name and at least 1 Primary Phone are required.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const assembledAddress = [
        doorNo.trim() ? `No. ${doorNo.trim()}` : '',
        street.trim(),
        areaLocation.trim(),
        city.trim(),
        district.trim(),
        pinCode.trim() ? `PIN: ${pinCode.trim()}` : '',
      ]
        .filter(Boolean)
        .join(', ');

      const custRes = await shopApi.saveCustomer({
        shopCustomerId: editTarget?.shopCustomerId || undefined,
        oldRNo: oldRNo.trim(),
        customerName: customerName.trim(),
        identification: identification.trim(),
        relationshipType,
        relationName: relationName.trim(),
        primaryPhone: cleanedPhones[0] || '',
        secondaryPhone: cleanedPhones[1] || '',
        additionalPhones: cleanedPhones.slice(2, 5),
        allPhones: cleanedPhones,
        doorNo: doorNo.trim(),
        street: street.trim(),
        areaLocation: areaLocation.trim(),
        city: city.trim(),
        district: district.trim(),
        pinCode: pinCode.trim(),
        fullAddress: assembledAddress || editTarget?.fullAddress || '',
      });

      if (!custRes.ok || !custRes.customer) {
        showToast(custRes.error || 'Could not save customer details.', 'warning');
        return;
      }

      const cleanedMeas: Record<string, string> = {};
      for (const [k, v] of Object.entries(measValues)) {
        const trimmed = String(v || '').trim();
        if (trimmed) cleanedMeas[k] = trimmed;
      }

      const measCount = Object.keys(cleanedMeas).length;
      if (measCount > 0 || editTarget) {
        const measRes = await shopApi.saveCustomerMeasurements(
          custRes.customer.shopCustomerId,
          cleanedMeas,
          'in'
        );
        if (!measRes.ok) {
          showToast(measRes.error || 'Customer saved, but measurements failed to save.', 'warning');
        } else {
          showToast(
            editTarget
              ? `Updated ${customerName.trim()} & saved ${measCount} measurements.`
              : `Added new customer ${customerName.trim()} (R.NO: ${custRes.customer.shopCustomerId})!`,
            'success'
          );
        }
      } else {
        showToast(
          `Added new customer ${customerName.trim()} (R.NO: ${custRes.customer.shopCustomerId})!`,
          'success'
        );
      }

      setModalOpen(false);
      setEditTarget(null);
      await loadCustomers(searchQuery.trim());
    } catch (err: any) {
      showToast(err?.message || 'Failed to save customer.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
      <div className="bg-white rounded-[12px] border border-[#EFE8D8] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#080808] text-[#D6B66B] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#080808]">Shop Customers</h1>
            <p className="text-xs font-semibold text-[#5A4B32]">
              Shop Customer Directory &amp; Saved Measurements ({customers.length} shown)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-72">
            <Search className="w-4 h-4 text-[#8F702E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Name, Phone, R.NO, Old R.No..."
              className="w-full h-10 !pl-9 pr-3 rounded-[8px] border border-[#D6B66B]/60 bg-[#FFFDF7] text-xs font-bold"
            />
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="h-10 px-4 rounded-[8px] bg-[#080808] hover:bg-[#1f1c16] text-[#D6B66B] border border-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Customer</span>
          </button>
          <button
            type="button"
            onClick={() => void loadCustomers(searchQuery.trim())}
            className="h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[12px] border border-[#EFE8D8] overflow-x-auto shadow-xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#080808] text-[#D6B66B] uppercase text-[11px] font-extrabold">
              <th className="py-3 px-3.5">R.NO / Old R.No</th>
              <th className="py-3 px-3.5">Customer Name</th>
              <th className="py-3 px-3.5">Phone</th>
              <th className="py-3 px-3.5">Address</th>
              <th className="py-3 px-3.5">Measurements</th>
              <th className="py-3 px-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-sm font-semibold text-[#5A4B32]">
                  Loading shop customers...
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-sm font-semibold text-[#5A4B32]">
                  No matching shop customers found.
                </td>
              </tr>
            ) : (
              customers.map((c) => {
                const measCount =
                  c.measurements?.measurementsJson && typeof c.measurements.measurementsJson === 'object'
                    ? Object.keys(c.measurements.measurementsJson).length
                    : 0;
                return (
                  <tr key={c.shopCustomerId} className="hover:bg-[#FFFDF7]">
                    <td className="py-3 px-3.5 font-extrabold text-[#080808] whitespace-nowrap">
                      <div>{c.shopCustomerId}</div>
                      {c.oldRNo && <div className="text-[10px] text-[#8F702E]">Old: {c.oldRNo}</div>}
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-extrabold text-[#080808]">
                        {c.customerName}
                        {c.identification ? (
                          <span className="text-[#8F702E] ml-1">({c.identification})</span>
                        ) : null}
                      </div>
                      {c.relationName && (
                        <div className="text-[11px] text-[#5A4B32]">
                          {c.relationshipType} {c.relationName}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3.5 font-bold text-[#080808] whitespace-nowrap">
                      {(() => {
                        const list =
                          Array.isArray(c.allPhones) && c.allPhones.length > 0
                            ? c.allPhones.slice(0, 5)
                            : [c.primaryPhone, c.secondaryPhone, ...(c.additionalPhones || [])].filter(Boolean).slice(0, 5);
                        return (
                          <div className="space-y-0.5">
                            <div>{list[0] || '—'}</div>
                            {list.slice(1).map((ph, idx) => (
                              <div key={`${c.shopCustomerId}-ph-${idx}`} className="text-[10px] text-[#5A4B32]">
                                #{idx + 2}: {ph}
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-3.5 text-[#4A3E2D] max-w-[260px] truncate">
                      {c.fullAddress || '—'}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(c, 'MEASUREMENTS')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border cursor-pointer transition-colors ${
                          measCount > 0
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                        }`}
                        title="Click to view or edit measurements"
                      >
                        <Ruler className="w-3 h-3" />
                        <span>{measCount > 0 ? `${measCount} Saved` : 'Pending'}</span>
                      </button>
                    </td>
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(c, 'DETAILS')}
                        className="h-8 px-3 rounded-[7px] bg-[#080808] hover:bg-[#1f1c16] text-[#D6B66B] border border-[#D6B66B]/60 text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Customer Details & Measurements Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] border-2 border-[#D6B66B] w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#080808] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D6B66B]">
                  {editTarget
                    ? `Edit Shop Customer — ${editTarget.shopCustomerId}${editTarget.oldRNo ? ` (Old: ${editTarget.oldRNo})` : ''}`
                    : 'Add New Shop Customer (Auto R.NO)'}
                </p>
                <h2 className="text-base font-black">
                  {customerName || editTarget?.customerName || 'New Customer'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditTarget(null);
                }}
                className="w-8 h-8 rounded-[8px] bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="px-5 pt-3 bg-[#FAF4EB] border-b border-[#EFE8D8] flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditTab('DETAILS')}
                className={`px-4 py-2 rounded-t-[8px] text-xs font-extrabold cursor-pointer border-b-2 ${
                  editTab === 'DETAILS'
                    ? 'bg-white text-[#080808] border-[#080808]'
                    : 'text-[#5A4B32] border-transparent hover:text-[#080808]'
                }`}
              >
                1. Customer Details
              </button>
              <button
                type="button"
                onClick={() => setEditTab('MEASUREMENTS')}
                className={`px-4 py-2 rounded-t-[8px] text-xs font-extrabold cursor-pointer border-b-2 inline-flex items-center gap-1.5 ${
                  editTab === 'MEASUREMENTS'
                    ? 'bg-white text-[#080808] border-[#080808]'
                    : 'text-[#5A4B32] border-transparent hover:text-[#080808]'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>2. Measurements ({Object.values(measValues).filter((v) => v.trim()).length} saved)</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto flex-1">
              {editTab === 'DETAILS' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div>
                    <label className="block font-extrabold uppercase text-[#4A3E2D] mb-1">Customer Name *</label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full h-10 px-3 rounded-[8px] border border-[#D6B66B]/70 bg-[#FFFDF7] font-bold text-[#080808]"
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold uppercase text-[#4A3E2D] mb-1">Identification (Optional)</label>
                    <input
                      type="text"
                      value={identification}
                      onChange={(e) => setIdentification(e.target.value)}
                      className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] font-bold text-[#080808]"
                    />
                  </div>
                  <div className="sm:col-span-2 bg-[#FFFDF7] border border-[#D6B66B]/60 rounded-[10px] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block font-extrabold uppercase text-[#4A3E2D]">
                        Mobile / Phone Numbers ({phones.length}/5 Max) *
                      </label>
                      {phones.length < 5 && (
                        <button
                          type="button"
                          onClick={() => setPhones((prev) => (prev.length < 5 ? [...prev, ''] : prev))}
                          className="h-7 px-2.5 rounded-[6px] bg-[#080808] text-[#D6B66B] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Number</span>
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {phones.map((ph, idx) => (
                        <div key={`edit-phone-${idx}`} className="flex items-center gap-1.5">
                          <span className="w-16 shrink-0 text-[10px] font-extrabold uppercase text-[#5A4B32]">
                            {idx === 0 ? 'Primary *' : `Phone ${idx + 1}`}
                          </span>
                          <input
                            type="tel"
                            value={ph}
                            onChange={(e) =>
                              setPhones((prev) => prev.map((item, i) => (i === idx ? e.target.value : item)))
                            }
                            placeholder={idx === 0 ? 'Primary mobile' : `Mobile / Landline ${idx + 1}`}
                            className="flex-1 h-9 px-2.5 rounded-[7px] border border-[#D6B66B]/70 bg-white font-bold text-[#080808]"
                          />
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => setPhones((prev) => prev.filter((_, i) => i !== idx))}
                              className="w-8 h-9 rounded-[7px] border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
                              title="Remove phone number"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block font-extrabold uppercase text-[#4A3E2D] mb-1">Old R.No</label>
                    <input
                      type="text"
                      value={oldRNo}
                      onChange={(e) => setOldRNo(e.target.value)}
                      className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] font-bold text-[#080808]"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-extrabold uppercase text-[#4A3E2D] mb-1">Rel</label>
                      <select
                        value={relationshipType}
                        onChange={(e) => setRelationshipType(e.target.value)}
                        className="w-full h-10 px-2 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] font-bold text-[#080808]"
                      >
                        <option value="D/O">D/O</option>
                        <option value="W/O">W/O</option>
                        <option value="C/O">C/O</option>
                        <option value="S/O">S/O</option>
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block font-extrabold uppercase text-[#4A3E2D] mb-1">Relation Name</label>
                      <input
                        type="text"
                        value={relationName}
                        onChange={(e) => setRelationName(e.target.value)}
                        className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] font-bold text-[#080808]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-extrabold uppercase text-[#4A3E2D] mb-1">Door No</label>
                    <input
                      type="text"
                      value={doorNo}
                      onChange={(e) => setDoorNo(e.target.value)}
                      className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] font-bold text-[#080808]"
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold uppercase text-[#4A3E2D] mb-1">Street</label>
                    <input
                      type="text"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] font-bold text-[#080808]"
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold uppercase text-[#4A3E2D] mb-1">Area / Location</label>
                    <input
                      type="text"
                      value={areaLocation}
                      onChange={(e) => setAreaLocation(e.target.value)}
                      className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] font-bold text-[#080808]"
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold uppercase text-[#4A3E2D] mb-1">City</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] font-bold text-[#080808]"
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold uppercase text-[#4A3E2D] mb-1">District</label>
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] font-bold text-[#080808]"
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold uppercase text-[#4A3E2D] mb-1">PIN Code</label>
                    <input
                      type="text"
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] bg-[#FFFDF7] font-bold text-[#080808]"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#8F702E] mb-2">
                      Core Body &amp; Blouse Measurements (MariaDB)
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {CORE_MEAS_FIELDS.map((f) => (
                        <div key={f.key}>
                          <label className="block font-extrabold text-[#4A3E2D] mb-1">
                            {f.label} <span className="text-[10px] text-[#8F702E]">({f.legacyKey})</span>
                          </label>
                          <input
                            type="text"
                            value={measValues[f.key] || ''}
                            onChange={(e) => setMeasValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                            placeholder="inches"
                            className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] focus:border-[#080808] bg-[#FFFDF7] font-bold text-[#080808]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#EFE8D8]">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#8F702E] mb-2">
                      Top / Kurthi Lengths (T1 – T7)
                    </p>
                    <div className="grid grid-cols-3 sm:grid-cols-7 gap-2.5">
                      {TOP_LENGTH_FIELDS.map((f) => (
                        <div key={f.key}>
                          <label className="block font-extrabold text-[#4A3E2D] mb-1">{f.label}</label>
                          <input
                            type="text"
                            value={measValues[f.key] || ''}
                            onChange={(e) => setMeasValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                            placeholder="in"
                            className="w-full h-10 px-2.5 rounded-[8px] border border-[#EFE8D8] focus:border-[#080808] bg-[#FFFDF7] font-bold text-[#080808]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#EFE8D8]">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#8F702E] mb-2">
                      Sleeve Lengths / Rounds (S1 – S5)
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {SLEEVE_MEAS_FIELDS.map((f) => (
                        <div key={f.key}>
                          <label className="block font-extrabold text-[#4A3E2D] mb-1">{f.label}</label>
                          <input
                            type="text"
                            value={measValues[f.key] || ''}
                            onChange={(e) => setMeasValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                            placeholder="e.g. 4/13"
                            className="w-full h-10 px-2.5 rounded-[8px] border border-[#EFE8D8] focus:border-[#080808] bg-[#FFFDF7] font-bold text-[#080808]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-[#FAF4EB] border-t border-[#EFE8D8] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditTarget(null);
                }}
                className="h-10 px-4 rounded-[8px] border border-[#D6B66B] bg-white text-xs font-extrabold text-[#080808] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveAll()}
                className="h-10 px-5 rounded-[8px] bg-[#080808] text-[#D6B66B] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>
                  {saving
                    ? 'Saving...'
                    : editTarget
                      ? 'Save Details & Measurements'
                      : 'Create Customer'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
