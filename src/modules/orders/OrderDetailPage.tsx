import React, { useEffect, useState } from 'react';
import {
  FileText,
  User,
  Scissors,
  Ruler,
  IndianRupee,
  Image as ImageIcon,
  MessageSquare,
  Clock,
  Printer,
} from 'lucide-react';
import { getAuthHeaders } from '../../services/api';
import {
  PageHeader,
  StatusBadge,
  LoadingSkeleton,
  ErrorState,
  OutlineButton,
} from '../../design-system';

interface OrderDetailPageProps {
  orderId: string;
  onBack: () => void;
  onPrint?: (order: any) => void;
}

type OrderTab = 'OVERVIEW' | 'GARMENTS' | 'MEASUREMENTS' | 'PAYMENTS' | 'MEDIA' | 'NOTES' | 'TIMELINE';

export const OrderDetailPage: React.FC<OrderDetailPageProps> = ({
  orderId,
  onBack,
  onPrint,
}) => {
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<OrderTab>('OVERVIEW');

  const loadOrder = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to load order');
      setOrder(data.order || data);
    } catch (err: any) {
      setError(err?.message || 'Unable to load order');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [orderId]);

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error || !order) return <ErrorState message={error || 'Order not found'} onRetry={loadOrder} />;

  const items: any[] = Array.isArray(order.items) ? order.items : [];
  const payments: any[] = Array.isArray(order.payments) ? order.payments : [];
  const notes: any[] = Array.isArray(order.notes) ? order.notes : [];
  const history: any[] = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  const media: any[] = Array.isArray(order.referenceMedia) ? order.referenceMedia : [];

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Order ${order.orderNumber || order.orderId}`}
        description={`Customer: ${order.customerName || 'Walk-in'} (${order.customerPhone || '—'}) · Due: ${
          order.dueDate ? new Date(order.dueDate).toLocaleDateString('en-IN') : '—'
        }`}
        onBack={onBack}
        backLabel="Back to Orders"
        breadcrumbs={[{ label: 'Walk-in Orders', onClick: onBack }, { label: order.orderNumber || order.orderId }]}
        actions={
          <>
            <StatusBadge status={order.status || 'NEW'} domain="order" />
            <StatusBadge status={order.paymentStatus || 'UNPAID'} domain="payment" />
            <StatusBadge status={order.priority || 'NORMAL'} domain="priority" />
            {onPrint && (
              <OutlineButton icon={<Printer className="w-3.5 h-3.5" />} onClick={() => onPrint(order)}>
                Print
              </OutlineButton>
            )}
          </>
        }
      />

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#EFE8D8] pb-3">
        {(
          [
            { id: 'OVERVIEW', label: 'Overview & Customer', icon: <FileText className="w-3.5 h-3.5" /> },
            { id: 'GARMENTS', label: `Garments & Dept Status (${items.length})`, icon: <Scissors className="w-3.5 h-3.5" /> },
            { id: 'MEASUREMENTS', label: 'Measurements', icon: <Ruler className="w-3.5 h-3.5" /> },
            { id: 'PAYMENTS', label: `Billing & Payments (${payments.length})`, icon: <IndianRupee className="w-3.5 h-3.5" /> },
            { id: 'MEDIA', label: `Reference Images (${media.length})`, icon: <ImageIcon className="w-3.5 h-3.5" /> },
            { id: 'NOTES', label: `Notes (${notes.length})`, icon: <MessageSquare className="w-3.5 h-3.5" /> },
            { id: 'TIMELINE', label: `Workflow Timeline (${history.length})`, icon: <Clock className="w-3.5 h-3.5" /> },
          ] as { id: OrderTab; label: string; icon: React.ReactNode }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`h-9 px-3.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === t.id ? 'bg-[#D6B66B] text-[#080808]' : 'bg-white border border-[#EFE8D8] text-[#111111] hover:bg-[#FFFDF7]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'OVERVIEW' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-2 shadow-2xs">
            <h3 className="text-sm font-bold text-[#111111] flex items-center gap-1.5"><User className="w-4 h-4" /> Customer Details</h3>
            <p><strong>Customer ID:</strong> {order.customerId || '—'}</p>
            <p><strong>Name:</strong> {order.customerName || '—'}</p>
            <p><strong>Phone:</strong> {order.customerPhone || '—'}</p>
            <p><strong>Branch:</strong> {order.branchId || 'BR-001'}</p>
          </div>
          <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-2 shadow-2xs">
            <h3 className="text-sm font-bold text-[#111111]">Billing Summary</h3>
            <p><strong>Grand Total:</strong> ₹{Number(order.grandTotal || order.totalAmount || 0).toLocaleString('en-IN')}</p>
            <p><strong>Advance Paid:</strong> ₹{Number(order.advancePaid || 0).toLocaleString('en-IN')}</p>
            <p><strong>Balance Due:</strong> ₹{Number(order.balanceDue || 0).toLocaleString('en-IN')}</p>
          </div>
        </div>
      )}

      {activeTab === 'GARMENTS' && (
        <div className="space-y-3">
          {items.map((it: any, idx: number) => (
            <div key={it.itemId || idx} className="bg-white border border-[#EFE8D8] rounded-[10px] p-4 space-y-2 text-xs shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-sm text-[#111111]">
                  {it.garmentType || it.name} × {it.quantity || 1}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge status={it.cuttingStatus || order.cuttingStatus || 'PENDING'} domain="garment" />
                  <StatusBadge status={it.stitchingStatus || order.stitchingStatus || 'PENDING'} domain="garment" />
                  <StatusBadge status={it.qcStatus || order.qcStatus || 'PENDING'} domain="garment" />
                </div>
              </div>
              {it.tailorName && <p className="text-[#4A3E2D]">Assigned Tailor: <strong className="text-[#111111]">{it.tailorName}</strong></p>}
              {it.instructions && <p className="text-[#4A3E2D]">Instructions: {it.instructions}</p>}
            </div>
          ))}
          {items.length === 0 && <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-6 text-xs text-[#4A3E2D]">No garments recorded.</div>}
        </div>
      )}

      {activeTab === 'MEASUREMENTS' && (
        <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 text-xs shadow-2xs">
          <pre className="whitespace-pre-wrap font-sans text-[#111111]">
            {JSON.stringify(order.measurements || order.measurementSnapshots || {}, null, 2)}
          </pre>
        </div>
      )}

      {activeTab === 'PAYMENTS' && (
        <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-2 text-xs shadow-2xs">
          {payments.length === 0 ? <p className="text-[#4A3E2D]">No payments recorded yet.</p> : payments.map((p: any, i: number) => (
            <div key={i} className="py-2 border-b border-[#EFE8D8] last:border-b-0 flex justify-between">
              <span>{p.mode || p.paymentMode} · {p.paidAt ? new Date(p.paidAt).toLocaleString('en-IN') : ''}</span>
              <span className="font-bold text-[#111111]">₹{Number(p.amount || 0).toLocaleString('en-IN')}</span>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'MEDIA' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {media.map((m: any, i: number) => (
            <div key={i} className="bg-white border border-[#EFE8D8] rounded-[10px] overflow-hidden">
              <img src={m.url || `/api/media/${m.fileId}`} alt={m.label || 'Reference'} className="w-full aspect-square object-cover" />
            </div>
          ))}
          {media.length === 0 && <p className="text-xs text-[#4A3E2D]">No reference images attached.</p>}
        </div>
      )}

      {activeTab === 'NOTES' && (
        <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-2 text-xs shadow-2xs">
          {notes.length === 0 ? <p className="text-[#4A3E2D]">No order notes.</p> : notes.map((n: any, i: number) => (
            <div key={i} className="py-2 border-b border-[#EFE8D8] last:border-b-0">
              <p className="font-semibold text-[#111111]">{n.author || 'Staff'} · {n.createdAt ? new Date(n.createdAt).toLocaleString('en-IN') : ''}</p>
              <p className="text-[#4A3E2D]">{n.content || n.note}</p>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'TIMELINE' && (
        <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-3 text-xs shadow-2xs">
          {history.length === 0 ? (
            <p className="text-[#4A3E2D]">Order created on {order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN') : '—'}.</p>
          ) : (
            history.map((h: any, i: number) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-[#EFE8D8] last:border-b-0">
                <div>
                  <span className="font-bold text-[#111111]">{h.toState || h.status}</span>
                  {h.actor && <span className="text-[#4A3E2D] ml-2">by {h.actor}</span>}
                  {h.note && <p className="text-[#4A3E2D]">{h.note}</p>}
                </div>
                <span className="text-[#4A3E2D]">{h.changedAt ? new Date(h.changedAt).toLocaleString('en-IN') : ''}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
