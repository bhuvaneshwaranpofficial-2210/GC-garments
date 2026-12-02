import React, { useState, useMemo, useEffect } from 'react';
import { useOrder } from '../../context/OrderContext';
import { OrderStageTickBar } from '../../components/OrderStageTickBar';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import {
  BookOpen,
  Search,
  Trash2,
  ArrowUpRight,
  PlusCircle,
  Calendar,
  IndianRupee,
  Scissors,
  Eye,
  RefreshCw,
  AlertTriangle,
  Database,
} from 'lucide-react';
import { OrderStatus, OrderReferenceImage } from '../../types/order';
import { getAllOrderReferenceImages } from '../../components/OrderReferenceImageSection';
import { ImagePreviewModal } from '../../components/ImagePreviewModal';

export const OrdersManagementView: React.FC = () => {
  const {
    savedOrders,
    order: currentOrder,
    loadOrder,
    deleteOrder,
    createNewOrder,
    setSelectedDetailOrder,
    setActiveModule,
    setCurrentStep,
    refreshOrders,
    fetchOrderById,
    lastSyncedAt,
    unsyncedLocalOrders,
    recoverLocalOrders,
    isSyncing,
  } = useOrder();

  const [filter, setFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewImage, setPreviewImage] = useState<OrderReferenceImage | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    refreshOrders(true);
  }, [refreshOrders]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshOrders(false);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleInspectOrder = async (ord: typeof savedOrders[number]) => {
    setSelectedDetailOrder(ord);
    const fresh = await fetchOrderById(ord.id);
    if (fresh) {
      setSelectedDetailOrder(fresh);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedOrders.filter((o) => {
      if (filter !== 'ALL' && o.status !== filter) return false;
      if (!q) return true;
      return (
        (o.id || '').toLowerCase().includes(q) ||
        (o.serialNumber || '').toLowerCase().includes(q) ||
        (o.customer?.customerName || '').toLowerCase().includes(q) ||
        (o.customer?.primaryPhone || '').includes(q) ||
        (o.customer?.customerId || '').toLowerCase().includes(q)
      );
    });
  }, [savedOrders, filter, searchQuery]);

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'IN_CUTTING':
        return (
          <span className="bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] px-2.5 py-0.5 rounded-full text-xs font-bold uppercase">
            In Cutting
          </span>
        );
      case 'IN_STITCHING':
        return (
          <span className="bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] px-2.5 py-0.5 rounded-full text-xs font-bold uppercase">
            In Stitching
          </span>
        );
      case 'READY_FOR_TRIAL':
        return (
          <span className="bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] px-2.5 py-0.5 rounded-full text-xs font-bold uppercase">
            Ready For Trial
          </span>
        );
      case 'COMPLETED':
      case 'DELIVERED':
        return (
          <span className="bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] px-2.5 py-0.5 rounded-full text-xs font-bold uppercase">
            Completed
          </span>
        );
      case 'NEW':
      default:
        return (
          <span className="bg-[#F1F5F9] border border-[#CBD5E1] text-[#475569] px-2.5 py-0.5 rounded-full text-xs font-bold uppercase">
            New Order
          </span>
        );
    }
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-[#E8DFEA] shadow-sm p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#70416F] text-white flex items-center justify-center shadow-sm">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-[#302936] leading-tight">Orders Master Ledger</h1>
            <p className="text-xs font-semibold text-[#77717D]">
              Showing {filteredOrders.length} of {savedOrders.length} order{savedOrders.length === 1 ? '' : 's'} from MongoDB Atlas
              {lastSyncedAt ? ` · Synced ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#F5F1F7] hover:bg-[#E8DFEA] border border-[#E8DFEA] text-[#302936] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            title="Fetch latest orders from MongoDB Atlas"
          >
            <RefreshCw className={`w-4 h-4 text-[#70416F] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              createNewOrder();
              setCurrentStep(1);
              setActiveModule('FRONT_DESK');
            }}
            className="min-h-[42px] px-4 rounded-xl bg-[#70416F] hover:bg-[#0E605A] text-white font-bold text-sm flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ New Order</span>
          </button>
        </div>
      </div>

      {/* Controlled Local Order Recovery Banner (Non-destructive: shown only when unsynced legacy localStorage orders exist) */}
      {unsyncedLocalOrders.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-black text-amber-900">
                {unsyncedLocalOrders.length} Unsynced Device-Local Order{unsyncedLocalOrders.length === 1 ? '' : 's'} Detected
              </h3>
              <p className="text-xs font-medium text-amber-800 mt-0.5">
                Order ID(s) found in this browser&apos;s local storage but not yet in MongoDB Atlas:{' '}
                <strong className="font-mono">{unsyncedLocalOrders.map((o) => o.id).join(', ')}</strong>.
                Local records are safely preserved until recovered.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => recoverLocalOrders()}
            className="h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Database className="w-4 h-4" />
            <span>{isSyncing ? 'Recovering...' : 'Recover to MongoDB'}</span>
          </button>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="bg-white rounded-2xl border border-[#E8DFEA] shadow-sm p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'NEW', 'IN_CUTTING', 'IN_STITCHING', 'READY_FOR_TRIAL', 'DELIVERED', 'COMPLETED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                filter === tab
                  ? 'bg-[#70416F] text-white shadow-sm'
                  : 'bg-[#F5F1F7] text-[#77717D] border border-[#E8DFEA] hover:bg-slate-100'
              }`}
            >
              {tab === 'ALL' ? 'All Orders' : tab.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Order #, Customer, Mobile..."
            className="w-full pl-10 pr-8 py-2.5 rounded-xl border border-[#E8DFEA] focus:border-[#70416F] focus:outline-none text-sm font-semibold text-[#302936]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-[#302936] cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Dedicated Full-Page Orders List */}
      <div className="bg-white rounded-2xl border border-[#E8DFEA] shadow-sm divide-y divide-slate-200">
        {filteredOrders.length > 0 ? (
          filteredOrders
            .filter((ord) => {
              const gCount = (ord.garmentQuantities || []).reduce((s, g) => s + (Number(g.quantity) || 0), 0);
              const bCount = ((ord as any).bottomWearRecords || []).reduce((s: number, b: any) => s + (Number(b.quantity) || 0), 0);
              const isFakeSeeded =
                ord.status === 'DELIVERED' &&
                (ord.billing?.grandTotal || 0) === 0 &&
                gCount === 0 &&
                bCount === 0;
              return !isFakeSeeded;
            })
            .map((ord) => {
            const garmentCount = (ord.garmentQuantities || []).reduce((sum, g) => sum + (Number(g.quantity) || 0), 0);
            const bottomCount = ((ord as any).bottomWearRecords || []).reduce(
              (sum: number, b: any) => sum + (Number(b.quantity) || 0),
              0
            );
            const totalItems = garmentCount + bottomCount || (ord.garmentSpecs || []).length;
            const isCurrent = ord.id === currentOrder.id;
            const refImages = getAllOrderReferenceImages(ord);

            return (
              <div
                key={ord.id}
                className={`p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                  isCurrent ? 'bg-[#F0FDFA]' : 'hover:bg-[#F5F1F7]'
                }`}
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-lg font-black text-[#70416F]">#{ord.id}</span>
                    {ord.serialNumber && (
                      <span className="text-xs bg-slate-200 text-[#302936] px-2 py-0.5 rounded font-mono font-bold">
                        {ord.serialNumber}
                      </span>
                    )}
                    {getStatusBadge(ord.status)}
                    {isCurrent && (
                      <span className="text-xs bg-[#70416F] text-white px-2.5 py-0.5 rounded-full font-bold uppercase">
                        Currently Active
                      </span>
                    )}
                    {refImages.length > 0 && (
                      <div className="flex items-center gap-1 ml-1">
                        {refImages.slice(0, 3).map((img) => (
                          <button
                            key={img.id || img.url}
                            type="button"
                            onClick={() => setPreviewImage(img)}
                            className="w-8 h-8 rounded-md border border-[#E8DFEA] bg-white overflow-hidden hover:ring-2 hover:ring-[#70416F] cursor-pointer shrink-0"
                            title={`${img.garmentType || 'Design'} Reference — Click to preview`}
                          >
                            <img
                              src={img.url}
                              alt={img.title || 'Ref'}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                        {refImages.length > 3 && (
                          <span className="text-[10px] font-black text-[#70416F] bg-[#F5F1F7] px-1.5 py-0.5 rounded">
                            +{refImages.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-base font-bold text-[#302936]">
                    <span>{ord.customer.customerName || 'Unnamed Customer'}</span>
                    <span className="text-sm text-[#77717D] font-normal">
                      ({ord.customer.primaryPhone || 'No mobile'})
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[#77717D]">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      Due: <strong className="text-[#302936]">{formatDateDDMMYYYY(ord.billing.dueDate)}</strong>
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Scissors className="w-4 h-4 text-[#70416F]" />
                      {totalItems > 0 ? (
                        <>
                          <strong>{totalItems} Items</strong> in manifest
                        </>
                      ) : (
                        <span className="text-[#77717D]">No items recorded</span>
                      )}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1 font-semibold text-[#70416F]">
                      <IndianRupee className="w-3.5 h-3.5" />
                      Total: ₹{(ord.billing.grandTotal || 0).toLocaleString('en-IN')} (Adv: ₹
                      {(ord.billing.advanceAmount || 0).toLocaleString('en-IN')} | Bal: ₹
                      {(ord.billing.balanceAmount || 0).toLocaleString('en-IN')})
                    </span>
                  </div>
                  <OrderStageTickBar
                    orderId={ord.id}
                    customerName={ord.customer.customerName}
                    customerPhone={ord.customer.primaryPhone}
                  />
                </div>

                <div className="flex items-center gap-2 self-end md:self-center">
                  <button
                    type="button"
                    onClick={() => handleInspectOrder(ord)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Inspect full details, timeline & measurements"
                  >
                    <Eye className="w-4 h-4 text-sky-600" />
                    <span>Inspect</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      loadOrder(ord.id);
                      setActiveModule('FRONT_DESK');
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-[#70416F] hover:bg-[#40233F] text-white text-sm font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <span>Load Order</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>

                  {savedOrders.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteOrder(ord.id)}
                      className="w-10 h-10 rounded-xl border border-red-300 text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                      title="Delete order"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="py-16 text-center text-[#77717D] font-medium">
            No orders found matching your search or filter.
          </div>
        )}
      </div>

      <ImagePreviewModal image={previewImage} onClose={() => setPreviewImage(null)} />
    </div>
  );
};
