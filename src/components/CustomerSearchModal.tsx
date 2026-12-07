import React, { useState } from 'react';
import { useOrder } from '../context/OrderContext';
import { Search, X, User, Phone, MapPin, ArrowRight, UserPlus, FileText } from 'lucide-react';
import { Order } from '../types/order';
import { OrderTypeBadge } from './OrderTypeBadge';

interface CustomerSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CustomerSearchModal: React.FC<CustomerSearchModalProps> = ({ isOpen, onClose }) => {
  const { searchCustomers, selectCustomerFromHistory, createNewOrder, setCurrentStep } = useOrder();
  const [searchTerm, setSearchTerm] = useState('');

  if (!isOpen) return null;

  const results = searchCustomers(searchTerm);

  const handleSelect = (order: Order) => {
    selectCustomerFromHistory(order);
    onClose();
  };

  const handleCreateNew = () => {
    createNewOrder();
    setCurrentStep(1);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white rounded-[12px] shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col border border-[#CBD5E1] overflow-hidden">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#3B2B25] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Search className="w-5 h-5 text-[#99F2E8]" />
            <h2 className="text-[20px] font-bold">Search Existing Customer Records</h2>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-[8px] hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Search Input */}
        <div className="p-5 border-b border-[#D7D1C9] bg-[#F0EFEB]">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#706862]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by Customer Name, Phone Number, or Customer ID..."
              autoFocus
              className="w-full h-13 !pl-12 pr-4 bg-white border-2 border-[#CBD5E1] focus:border-[#3B2B25] rounded-[8px] text-[18px] text-[#2B211E] focus:outline-none shadow-sm placeholder:text-[#94A3B8]"
            />
          </div>
          <p className="mt-2 text-[14px] text-[#706862]">
            Search by Customer ID (e.g. <span className="font-semibold text-[#3B2B25]">A001</span>), Name (e.g. <span className="font-semibold text-[#3B2B25]">Asha</span>), or Phone Number (e.g. <span className="font-semibold text-[#3B2B25]">9585033030</span>)
          </p>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-5 divide-y divide-[#D7D1C9]">
          {results.length > 0 ? (
            results.map((record) => (
              <div
                key={record.id}
                className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between hover:bg-[#F0EFEB] p-3 rounded-lg transition-colors group cursor-pointer"
                onClick={() => handleSelect(record)}
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[18px] font-bold text-[#3B2B25] group-hover:text-[#3B2B25] transition-colors">
                      {record.customer.customerName}
                    </span>
                    <OrderTypeBadge type={record.cuttingOrderType} size="sm" />
                    {(record.customer.fatherName || record.customer.husbandName) && (
                      <span className="text-[13px] font-semibold bg-[#D7D1C9] text-[#334155] px-2 py-0.5 rounded">
                        {record.customer.relationshipType} {record.customer.fatherName || record.customer.husbandName}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[14px] text-[#706862]">
                    {record.customer.primaryPhone && (
                      <span className="flex items-center gap-1 font-semibold text-[#2B211E]">
                        <Phone className="w-3.5 h-3.5 text-[#3B2B25]" />
                        +91 {record.customer.primaryPhone}
                      </span>
                    )}
                    {record.customer.secondaryPhone && (
                      <>
                        <span>•</span>
                        <span className="text-[#706862]">
                          Alt: {record.customer.secondaryPhone}
                        </span>
                      </>
                    )}
                    {record.customer.additionalPhones && record.customer.additionalPhones.length > 0 && (
                      <>
                        <span>•</span>
                        <span className="text-[#706862]">
                          More: {record.customer.additionalPhones.join(', ')}
                        </span>
                      </>
                    )}
                    {(record.customer.areaLocation || record.customer.fullAddress) && (
                      <>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {record.customer.areaLocation || record.customer.fullAddress}
                        </span>
                      </>
                    )}
                    <span>•</span>
                    <span className="font-bold text-[#3B2B25]">
                      ID: {record.customer.customerId}
                    </span>
                    {(record.customer as any).oldRNo && (
                      <span className="text-[12px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded">
                        Old R.No: {(record.customer as any).oldRNo}
                      </span>
                    )}
                  </div>

                  {record.garmentQuantities && record.garmentQuantities.length > 0 && (
                    <div className="text-[13px] text-[#706862] mt-0.5">
                      Order: <span className="font-semibold text-[#334155]">#{record.id}</span> ({record.customer.date}) • {record.garmentQuantities.reduce((s, g) => s + g.quantity, 0)} Items
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="min-h-[42px] px-3.5 rounded-lg bg-[#3B2B25] text-white font-bold text-[15px] flex items-center gap-1.5 opacity-90 group-hover:opacity-100 group-hover:bg-[#3B2B25] transition-all shadow-sm"
                >
                  <span>Select</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ))
          ) : (
            <div className="py-12 text-center flex flex-col items-center justify-center gap-3">
              <User className="w-12 h-12 text-[#94A3B8]" />
              <p className="text-[18px] font-semibold text-[#334155]">
                No customer record found matching "{searchTerm}"
              </p>
              <p className="text-[15px] text-[#706862] max-w-md">
                You can create a brand new customer record and order directly.
              </p>
              <button
                type="button"
                onClick={handleCreateNew}
                className="mt-2 min-h-[48px] px-5 rounded-lg bg-[#3B2B25] hover:bg-[#2B211E] text-white font-bold text-[16px] flex items-center gap-2 shadow-sm"
              >
                <UserPlus className="w-5 h-5" />
                <span>Create New Customer Record</span>
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-[#E6E3DD] border-t border-[#CBD5E1] flex items-center justify-between">
          <span className="text-[14px] text-[#706862]">
            Showing {results.length} record{results.length === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={handleCreateNew}
            className="min-h-[40px] px-4 rounded-lg bg-white border border-[#CBD5E1] hover:bg-[#F0EFEB] text-[#3B2B25] font-bold text-[15px] flex items-center gap-1.5 transition-colors"
          >
            <UserPlus className="w-4 h-4 text-[#3B2B25]" />
            <span>New Customer Walk-in</span>
          </button>
        </div>

      </div>
    </div>
  );
};
