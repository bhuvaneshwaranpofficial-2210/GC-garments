import React, { useEffect, useState } from 'react';
import { User, Phone, MapPin, Ruler, ShoppingBag, IndianRupee, History, Edit3, Archive, RotateCcw } from 'lucide-react';
import { getAuthHeaders } from '../../services/api';
import {
  PageHeader,
  StatusBadge,
  LoadingSkeleton,
  ErrorState,
  PrimaryButton,
  OutlineButton,
  DangerButton,
  ToastNotification,
} from '../../design-system';

interface CustomerDetailPageProps {
  customerId: string;
  onBack: () => void;
  onOpenOrder?: (orderId: string) => void;
}

type TabKey = 'OVERVIEW' | 'PHONES' | 'ADDRESSES' | 'MEASUREMENTS' | 'ORDERS' | 'PAYMENTS' | 'HISTORY';

export const CustomerDetailPage: React.FC<CustomerDetailPageProps> = ({
  customerId,
  onBack,
  onOpenOrder,
}) => {
  const [customer, setCustomer] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('OVERVIEW');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editForm, setEditForm] = useState({ name: '', primaryPhone: '', email: '', address: '', notes: '' });

  const loadCustomer = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/customers/${encodeURIComponent(customerId)}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to load customer record');
      const c = data.customer || data;
      setCustomer(c);
      setEditForm({
        name: c.name || c.customerName || '',
        primaryPhone: c.primaryPhone || '',
        email: c.email || '',
        address: c.address || '',
        notes: c.notes || '',
      });
    } catch (err: any) {
      setError(err?.message || 'Unable to load customer');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomer();
  }, [customerId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch(`/api/customers/${encodeURIComponent(customerId)}`, {
        method: 'PUT',
        credentials: 'include',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(editForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save customer');
      setToast({ type: 'ok', text: 'Customer profile updated.' });
      setEditing(false);
      await loadCustomer();
    } catch (err: any) {
      setToast({ type: 'err', text: err?.message || 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async () => {
    const isArchived = Boolean(customer?.isArchived || customer?.status === 'ARCHIVED');
    const res = await fetch(
      `/api/customers/${encodeURIComponent(customerId)}/${isArchived ? 'restore' : 'archive'}`,
      { method: 'POST', credentials: 'include', headers: getAuthHeaders() },
    );
    if (res.ok) {
      setToast({ type: 'ok', text: isArchived ? 'Customer restored.' : 'Customer archived.' });
      await loadCustomer();
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error || !customer) return <ErrorState message={error || 'Customer not found'} onRetry={loadCustomer} />;

  const orders: any[] = Array.isArray(customer.orders) ? customer.orders : [];
  const payments: any[] = orders.flatMap((o) =>
    (o.payments || []).map((p: any) => ({ ...p, orderNumber: o.orderNumber || o.orderId })),
  );
  const phones: any[] = Array.isArray(customer.phones) ? customer.phones : [];
  const addresses: any[] = Array.isArray(customer.addresses) ? customer.addresses : [];
  const history: any[] = Array.isArray(customer.history) ? customer.history : [];
  const isArchived = Boolean(customer.isArchived || customer.status === 'ARCHIVED');

  return (
    <div className="space-y-4">
      <PageHeader
        title={`${customer.name || customer.customerName} (${customer.customerId})`}
        description={`Walk-in ERP Customer · Primary Phone: ${customer.primaryPhone || '—'}${customer.oldRNo || customer.legacyRNo ? ` · Old R.No: ${customer.oldRNo || customer.legacyRNo}` : ''}`}
        onBack={onBack}
        backLabel="Back to Customers"
        breadcrumbs={[{ label: 'Customers', onClick: onBack }, { label: customer.customerId }]}
        actions={
          <>
            <StatusBadge status={isArchived ? 'ARCHIVED' : 'ACTIVE'} />
            <OutlineButton icon={<Edit3 className="w-3.5 h-3.5" />} onClick={() => setEditing((v) => !v)}>
              {editing ? 'Cancel Edit' : 'Edit'}
            </OutlineButton>
            {isArchived ? (
              <PrimaryButton icon={<RotateCcw className="w-3.5 h-3.5" />} onClick={handleArchiveToggle}>
                Restore
              </PrimaryButton>
            ) : (
              <DangerButton icon={<Archive className="w-3.5 h-3.5" />} onClick={handleArchiveToggle}>
                Archive
              </DangerButton>
            )}
          </>
        }
      />

      {toast && <ToastNotification type={toast.type} text={toast.text} onDismiss={() => setToast(null)} />}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#EFE8D8] pb-3">
        {(
          [
            { id: 'OVERVIEW', label: 'Overview', icon: <User className="w-3.5 h-3.5" /> },
            { id: 'PHONES', label: `Phones (${phones.length})`, icon: <Phone className="w-3.5 h-3.5" /> },
            { id: 'ADDRESSES', label: `Addresses (${addresses.length})`, icon: <MapPin className="w-3.5 h-3.5" /> },
            { id: 'MEASUREMENTS', label: 'Master Measurements', icon: <Ruler className="w-3.5 h-3.5" /> },
            { id: 'ORDERS', label: `Order History (${orders.length})`, icon: <ShoppingBag className="w-3.5 h-3.5" /> },
            { id: 'PAYMENTS', label: `Payments (${payments.length})`, icon: <IndianRupee className="w-3.5 h-3.5" /> },
            { id: 'HISTORY', label: `Audit History (${history.length})`, icon: <History className="w-3.5 h-3.5" /> },
          ] as { id: TabKey; label: string; icon: React.ReactNode }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`h-9 px-3.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === t.id ? 'bg-[#D6B66B] text-[#080808]' : 'bg-white border border-[#EFE8D8] text-[#111111] hover:bg-[#FFFDF7]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'OVERVIEW' && (
        editing ? (
          <form onSubmit={handleSave} className="bg-white border border-[#EFE8D8] rounded-[10px] p-6 space-y-4 max-w-2xl shadow-2xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold uppercase text-[#4A3E2D] mb-1">Customer Name</label>
                <input
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EFE8D8] rounded-[8px]"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold uppercase text-[#4A3E2D] mb-1">Primary Phone</label>
                <input
                  value={editForm.primaryPhone}
                  onChange={(e) => setEditForm({ ...editForm, primaryPhone: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EFE8D8] rounded-[8px]"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold uppercase text-[#4A3E2D] mb-1">Email</label>
                <input
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EFE8D8] rounded-[8px]"
                />
              </div>
              <div>
                <label className="block font-semibold uppercase text-[#4A3E2D] mb-1">Address</label>
                <input
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="w-full h-10 px-3 border border-[#EFE8D8] rounded-[8px]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <OutlineButton onClick={() => setEditing(false)}>Cancel</OutlineButton>
              <PrimaryButton type="submit" loading={saving}>Save Changes</PrimaryButton>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-2 shadow-2xs">
              <h3 className="text-sm font-bold text-[#111111]">Personal Details</h3>
              <p><strong>Customer ID:</strong> {customer.customerId}</p>
              <p><strong>Name:</strong> {customer.name || customer.customerName}</p>
              <p><strong>Primary Phone:</strong> {customer.primaryPhone || '—'}</p>
              <p><strong>Email:</strong> {customer.email || '—'}</p>
              <p><strong>Father / Husband:</strong> {customer.relationName || '—'}</p>
              <p><strong>Address:</strong> {customer.address || '—'}</p>
            </div>
            <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-2 shadow-2xs">
              <h3 className="text-sm font-bold text-[#111111]">Order &amp; Balance Summary</h3>
              <p><strong>Total Orders:</strong> {orders.length}</p>
              <p><strong>Measurement Unit:</strong> {customer.measurementUnit || 'INCHES'}</p>
              <p><strong>Notes:</strong> {customer.notes || '—'}</p>
            </div>
          </div>
        )
      )}

      {activeTab === 'PHONES' && (
        <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-2 text-xs shadow-2xs">
          {phones.length === 0 ? <p className="text-[#4A3E2D]">Only primary phone {customer.primaryPhone} recorded.</p> : phones.map((p: any, i: number) => (
            <div key={i} className="py-2 border-b border-[#EFE8D8] last:border-b-0 flex justify-between">
              <span className="font-semibold text-[#111111]">{p.phone}</span>
              <span className="text-[#4A3E2D]">{p.label || (p.isPrimary ? 'Primary' : 'Secondary')}</span>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'ADDRESSES' && (
        <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-2 text-xs shadow-2xs">
          {addresses.length === 0 ? <p className="text-[#4A3E2D]">{customer.address || 'No additional addresses recorded.'}</p> : addresses.map((a: any, i: number) => (
            <div key={i} className="py-2 border-b border-[#EFE8D8] last:border-b-0">
              <p className="font-semibold text-[#111111]">{a.label || 'Address'}</p>
              <p className="text-[#4A3E2D]">{a.addressLine || a.fullAddress}</p>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'MEASUREMENTS' && (
        <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 text-xs shadow-2xs">
          <pre className="whitespace-pre-wrap text-[#111111] font-sans">
            {JSON.stringify(customer.measurements || customer.masterMeasurements || {}, null, 2)}
          </pre>
        </div>
      )}

      {activeTab === 'ORDERS' && (
        <div className="bg-white border border-[#EFE8D8] rounded-[10px] overflow-hidden shadow-2xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FFFDF7] border-b border-[#EFE8D8] text-[#4A3E2D] uppercase">
              <tr>
                <th className="p-3">Order #</th>
                <th className="p-3">Due Date</th>
                <th className="p-3">Total</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o: any) => (
                <tr key={o.orderId} className="border-b border-[#EFE8D8] last:border-b-0">
                  <td className="p-3 font-bold text-[#111111]">{o.orderNumber || o.orderId}</td>
                  <td className="p-3">{o.dueDate ? new Date(o.dueDate).toLocaleDateString('en-IN') : '—'}</td>
                  <td className="p-3 font-bold text-[#111111]">₹{Number(o.grandTotal || o.totalAmount || 0).toLocaleString('en-IN')}</td>
                  <td className="p-3"><StatusBadge status={o.status || 'NEW'} domain="order" /></td>
                  <td className="p-3">
                    {onOpenOrder && (
                      <button type="button" onClick={() => onOpenOrder(o.orderId)} className="text-[#8F702E] font-bold hover:underline cursor-pointer">
                        Inspect
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {orders.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-[#4A3E2D]">No walk-in orders yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'PAYMENTS' && (
        <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-2 text-xs shadow-2xs">
          {payments.length === 0 ? <p className="text-[#4A3E2D]">No payments recorded.</p> : payments.map((p: any, i: number) => (
            <div key={i} className="py-2 border-b border-[#EFE8D8] last:border-b-0 flex justify-between">
              <span>Order {p.orderNumber} · {p.mode || p.paymentMode}</span>
              <span className="font-bold text-[#111111]">₹{Number(p.amount || 0).toLocaleString('en-IN')}</span>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'HISTORY' && (
        <div className="bg-white border border-[#EFE8D8] rounded-[10px] p-5 space-y-2 text-xs shadow-2xs">
          {history.length === 0 ? <p className="text-[#4A3E2D]">No audit history entries.</p> : history.map((h: any, i: number) => (
            <div key={i} className="py-2 border-b border-[#EFE8D8] last:border-b-0 flex justify-between">
              <span>{h.action || h.note || h.fieldChanged}</span>
              <span className="text-[#4A3E2D]">{h.createdAt ? new Date(h.createdAt).toLocaleString('en-IN') : ''}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
