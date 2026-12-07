import React, { useState } from 'react';
import { Order, CuttingStatus } from '../types/order';
import { generateStatusWhatsAppMessage, sendWhatsAppNotification } from '../services/whatsappService';
import {
  MessageSquare,
  CheckCircle2,
  X,
  AlertTriangle,
  ArrowRight,
  Send,
  Phone,
  User,
  ShieldCheck,
  Scissors
} from 'lucide-react';

interface StatusChangeConfirmationModalProps {
  isOpen: boolean;
  order: Order;
  currentStatus: string;
  targetStatus: string;
  defaultRemarks?: string;
  onConfirm: (remarks: string, sentWhatsApp: boolean) => void;
  onCancel: () => void;
}

export const StatusChangeConfirmationModal: React.FC<StatusChangeConfirmationModalProps> = ({
  isOpen,
  order,
  currentStatus,
  targetStatus,
  defaultRemarks = '',
  onConfirm,
  onCancel
}) => {
  if (!isOpen) return null;

  const [remarks, setRemarks] = useState(defaultRemarks);
  const [sendWhatsApp, setSendWhatsApp] = useState(true);
  const [showPreview, setShowPreview] = useState(false);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  const customerPhone = order.customer.primaryPhone;
  const hasPhone = Boolean(customerPhone && customerPhone.replace(/\D/g, '').length >= 10);

  const previewMessage = generateStatusWhatsAppMessage(order, targetStatus, remarks);

  const handleSaveAndSend = () => {
    let sent = false;
    if (sendWhatsApp && hasPhone) {
      sent = sendWhatsAppNotification(customerPhone, previewMessage);
    }
    onConfirm(remarks, sent);
  };

  const handleSaveOnly = () => {
    onConfirm(remarks, false);
  };

  return (
    <div className="fixed inset-0 z-70 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white w-full max-w-lg rounded-[8px] shadow-2xl border border-[#D7D1C9] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="bg-[#3B2B25] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[6px] bg-white text-[#3B2B25] flex items-center justify-center font-black">
              <Scissors className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">Confirm Status Change</h3>
              <p className="text-xs text-slate-300">Live order update & customer notification</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 space-y-4 text-[#2B211E]">
          
          {/* Order & Customer Summary Strip */}
          <div className="bg-[#F0EFEB] p-3.5 rounded-[8px] border border-[#D7D1C9] flex items-center justify-between gap-3 text-xs">
            <div>
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Order & Token</span>
              <strong className="text-sm font-black text-[#3B2B25] block">{order.id}</strong>
              <span className="text-[#706862] font-semibold">{order.serialNumber}</span>
            </div>

            <div className="text-right">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Customer</span>
              <strong className="text-sm font-extrabold text-[#2B211E] block">{order.customer.customerName}</strong>
              <span className="text-[#706862] font-semibold flex items-center justify-end gap-1">
                <Phone className="w-3 h-3 text-[#3B2B25]" />
                <span>+91 {order.customer.primaryPhone || 'N/A'}</span>
              </span>
            </div>
          </div>

          {/* Status Change Arrow Banner */}
          <div className="p-3.5 rounded-[8px] bg-[#F0EFEB]/70 border border-[#CC7755]/40 flex items-center justify-center gap-3">
            <div className="text-center">
              <span className="text-[10px] font-bold text-[#706862] uppercase block mb-1">Previous</span>
              <span className="px-2.5 py-1 rounded-md text-xs font-black bg-slate-200 text-[#2B211E] uppercase">
                {currentStatus.replace(/_/g, ' ')}
              </span>
            </div>

            <ArrowRight className="w-5 h-5 text-[#3B2B25]" />

            <div className="text-center">
              <span className="text-[10px] font-bold text-[#706862] uppercase block mb-1">New Status</span>
              <span className={`px-3 py-1 rounded-md text-xs font-black uppercase text-white shadow-xs ${
                targetStatus === 'CUTTING_COMPLETED' ? 'bg-[#16834A]' :
                targetStatus === 'IN_CUTTING' ? 'bg-[#3B2B25]' :
                targetStatus === 'ON_HOLD' ? 'bg-red-600' :
                'bg-[#3B2B25]'
              }`}>
                {targetStatus.replace(/_/g, ' ')}
              </span>
            </div>
          </div>

          {/* Remarks / Master Notes input */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#2B211E] flex items-center justify-between">
              <span>Workshop Remarks / Observations (Optional):</span>
              <span className="text-[11px] text-slate-400 font-normal">Included in customer alert</span>
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Cloth marked and cut on bias. Handed over to stitching master."
              className="w-full p-2.5 rounded-[8px] border border-[#D7D1C9] text-xs focus:outline-none focus:ring-2 focus:ring-[#3B2B25] bg-[#F0EFEB]"
            />
          </div>

          {/* WhatsApp Notification Toggle Option */}
          <div className={`p-3.5 rounded-[8px] border transition-all ${
            sendWhatsApp ? 'bg-[#F0EFEB]/70 border-emerald-300' : 'bg-[#F0EFEB] border-[#D7D1C9]'
          }`}>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={sendWhatsApp}
                onChange={(e) => setSendWhatsApp(e.target.checked)}
                className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500 mt-0.5 cursor-pointer"
              />
              <div className="flex-1">
                <div className="flex items-center gap-1.5 font-black text-sm text-[#2B211E]">
                  <MessageSquare className="w-4 h-4 text-emerald-600" />
                  <span>Send Live WhatsApp Notification to Customer</span>
                </div>
                <p className="text-xs text-[#706862] font-medium mt-0.5">
                  Automatically delivers live status update directly to <strong>+91 {customerPhone}</strong>.
                </p>
                {!hasPhone && (
                  <span className="text-[11px] text-[#3B2B25] font-bold block mt-1">
                    ⚠️ Notice: Customer phone number is incomplete.
                  </span>
                )}
              </div>
            </label>

            {/* Toggle Preview Button */}
            {sendWhatsApp && (
              <div className="mt-2.5 pt-2 border-t border-[#706862] flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowPreview(!showPreview)}
                  className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline cursor-pointer"
                >
                  {showPreview ? 'Hide Message Preview' : '👁️ View WhatsApp Message Preview'}
                </button>
              </div>
            )}
          </div>

          {/* WhatsApp Message Bubble Preview */}
          {sendWhatsApp && showPreview && (
            <div className="bg-[#E5DDD5] p-3 rounded-[8px] border border-[#D7D1C9] shadow-inner">
              <div className="text-[10px] uppercase font-bold text-[#706862] mb-1 flex items-center gap-1">
                <MessageSquare className="w-3 h-3 text-[#3B2B25]" />
                <span>WhatsApp Message Preview</span>
              </div>
              <div className="bg-white p-3 rounded-[8px] rounded-tl-none shadow-sm text-xs font-sans text-[#2B211E] whitespace-pre-line border border-[#D7D1C9] max-h-48 overflow-y-auto">
                {previewMessage}
              </div>
            </div>
          )}

        </div>

        {/* Modal Action Buttons */}
        <div className="bg-[#F0EFEB] px-5 py-3.5 border-t border-[#D7D1C9] flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-[6px] bg-white hover:bg-[#E6E3DD] text-[#2B211E] text-sm font-bold border border-[#D7D1C9] transition-all cursor-pointer"
          >
            Cancel
          </button>

          {sendWhatsApp && hasPhone ? (
            <button
              type="button"
              onClick={handleSaveAndSend}
              className="px-5 py-2.5 rounded-[8px] bg-[#3B2B25] hover:bg-[#3B2B25] text-white text-sm font-black flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Confirm & Send WhatsApp Update</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveOnly}
              className="px-5 py-2.5 rounded-[8px] bg-[#3B2B25] hover:bg-[#1a2d47] text-white text-sm font-black flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm & Save Update</span>
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
