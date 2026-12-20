import React, { useEffect, useState } from 'react';
import { Search, Users, Ruler, RefreshCw } from 'lucide-react';
import { shopApi, type ShopCustomerDTO } from '../../services/shopApi';

export const ShopCustomersView: React.FC = () => {
  const [customers, setCustomers] = useState<ShopCustomerDTO[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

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

        <div className="flex items-center gap-2.5">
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
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-sm font-semibold text-[#5A4B32]">
                  Loading shop customers...
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-sm font-semibold text-[#5A4B32]">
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
                      <div>{c.primaryPhone}</div>
                      {c.secondaryPhone && <div className="text-[10px] text-[#5A4B32]">Alt: {c.secondaryPhone}</div>}
                    </td>
                    <td className="py-3 px-3.5 text-[#4A3E2D] max-w-[280px] truncate">
                      {c.fullAddress || '—'}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border ${
                          measCount > 0
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-amber-50 text-amber-800 border-amber-300'
                        }`}
                      >
                        <Ruler className="w-3 h-3" />
                        <span>{measCount > 0 ? `${measCount} Saved` : 'Pending'}</span>
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
