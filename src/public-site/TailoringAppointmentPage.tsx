import React, { useState } from 'react';
import { Calendar, CheckCircle2, ArrowLeft, AlertCircle } from 'lucide-react';
import { CustomerRecord } from '../types/order';

interface TailoringAppointmentPageProps {
  loggedInCustomer: CustomerRecord | null;
  onBack: () => void;
}

export const TailoringAppointmentPage: React.FC<TailoringAppointmentPageProps> = ({
  loggedInCustomer,
  onBack,
}) => {
  const [customerName, setCustomerName] = useState(loggedInCustomer?.customerName || '');
  const [phone, setPhone] = useState(loggedInCustomer?.primaryPhone || '');
  const [garmentType, setGarmentType] = useState('Blouse');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTimeRange, setPreferredTimeRange] = useState('Morning (10 AM - 1 PM)');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedAppt, setSubmittedAppt] = useState<any>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!customerName.trim() || phone.replace(/\D/g, '').length < 10 || !preferredDate) {
      setError('Please enter your name, a valid 10-digit mobile number, and your preferred date.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/tailoring/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          phone: phone.trim(),
          garmentType,
          preferredDate,
          preferredTimeRange,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not submit appointment request.');
        return;
      }
      setSubmittedAppt(data.appointment);
    } catch (err: any) {
      setError(err?.message || 'Network error while requesting appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedAppt) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="panel-luxury rounded-[14px] border border-[#D7D1C9] p-8 text-center space-y-4">
          <CheckCircle2 className="w-11 h-11 text-[#2B211E] mx-auto" />
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#2B211E] font-semibold">
            Status: {submittedAppt.status}
          </p>
          <h1 className="font-luxury-serif text-3xl text-[#282321]">Appointment Request Submitted</h1>
          <p className="text-sm text-[#706862]">
            Reference <strong>{submittedAppt.appointmentId}</strong> — Our atelier team will review your preferred date ({submittedAppt.preferredDate}, {submittedAppt.preferredTimeRange}) and confirm your in-store measurement slot.
          </p>
          <button type="button" onClick={onBack} className="btn-luxury-primary cursor-pointer">
            Return to Custom Tailoring
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-7 sm:py-9">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2B211E] mb-4 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Custom Tailoring</span>
      </button>

      <form onSubmit={handleSubmit} className="panel-luxury rounded-[14px] border border-[#D7D1C9] p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#2B211E] font-semibold flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#C69B45]" />
            <span>In-Store Measurement Request</span>
          </p>
          <h1 className="font-luxury-serif text-3xl text-[#282321]">Request Measurement Appointment</h1>
          <p className="text-xs text-[#706862]">
            Submit your preferred date and time range. GCG staff will confirm your appointment directly.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-[8px] bg-[#F0EFEB] border border-[#2B211E] text-red-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">Full Name *</label>
            <input
              required
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#D7D1C9] text-sm focus:outline-none focus:border-[#C69B45]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">Mobile Number *</label>
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile"
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#D7D1C9] text-sm focus:outline-none focus:border-[#C69B45]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">Garment Type *</label>
            <select
              value={garmentType}
              onChange={(e) => setGarmentType(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#D7D1C9] text-sm bg-white focus:outline-none focus:border-[#C69B45]"
            >
              {['Blouse', 'Long Dress', 'Kurthi / Tops', 'Anarkali / Frock', 'Bottom / Salwar', 'Saree Falls & Pico'].map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">Preferred Date *</label>
            <input
              required
              type="date"
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#D7D1C9] text-sm focus:outline-none focus:border-[#C69B45]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">Preferred Time Window</label>
            <select
              value={preferredTimeRange}
              onChange={(e) => setPreferredTimeRange(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-[#D7D1C9] text-sm bg-white"
            >
              <option value="Morning (10 AM - 1 PM)">Morning (10 AM - 1 PM)</option>
              <option value="Afternoon (1 PM - 4 PM)">Afternoon (1 PM - 4 PM)</option>
              <option value="Evening (4 PM - 7 PM)">Evening (4 PM - 7 PM)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1">Additional Instructions (Optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bringing own fabric, bridal fitting, etc."
              className="w-full px-3.5 py-2.5 border border-[#D7D1C9] text-sm"
            />
          </div>
        </div>

        <button type="submit" disabled={submitting} className="w-full btn-luxury-primary py-3.5 cursor-pointer disabled:opacity-50">
          {submitting ? 'Submitting Request...' : 'Request Measurement Appointment'}
        </button>
      </form>
    </div>
  );
};
