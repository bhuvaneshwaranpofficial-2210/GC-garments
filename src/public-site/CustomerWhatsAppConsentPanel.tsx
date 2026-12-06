import React, { useEffect, useState } from 'react';
import { MessageSquare, CheckCircle2, ShieldAlert } from 'lucide-react';

export const CustomerWhatsAppConsentPanel: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [transactionalOptIn, setTransactionalOptIn] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [optOutTimestamp, setOptOutTimestamp] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/customer/whatsapp-consent', { credentials: 'include' });
        if (res.ok && active) {
          const d = await res.json();
          setTransactionalOptIn(Boolean(d.consent?.transactionalOptIn));
          setMarketingOptIn(Boolean(d.consent?.marketingOptIn));
          setOptOutTimestamp(d.consent?.optOutTimestamp || null);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const savePreferences = async (nextTrans: boolean, nextMkt: boolean) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/customer/whatsapp-consent', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactionalOptIn: nextTrans,
          marketingOptIn: nextMkt,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        setTransactionalOptIn(Boolean(d.consent?.transactionalOptIn));
        setMarketingOptIn(Boolean(d.consent?.marketingOptIn));
        setOptOutTimestamp(d.consent?.optOutTimestamp || null);
        setFeedback('WhatsApp notification preferences saved.');
      } else {
        setFeedback(d.error || 'Could not update preferences.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-[12px] border border-[#E8E4DC] p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 border-b border-[#E8E4DC] pb-3">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="w-5 h-5 text-[#171717]" />
          <div>
            <h3 className="text-base font-bold text-[#242424]">WhatsApp Notifications</h3>
            <p className="text-xs text-[#666666]">
              Optional preferences — never required to place orders. Reply STOP anytime on WhatsApp to opt out.
            </p>
          </div>
        </div>
        {optOutTimestamp && !transactionalOptIn && !marketingOptIn ? (
          <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            Opted Out
          </span>
        ) : transactionalOptIn ? (
          <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Updates Active
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-slate-100 text-[#475569]">
            Not Subscribed
          </span>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-[#777777]">Loading preferences...</p>
      ) : (
        <div className="space-y-3">
          <label className="flex items-start justify-between gap-3 p-3 rounded-[8px] border border-[#E8E4DC] cursor-pointer">
            <div>
              <span className="block text-sm font-semibold text-[#242424]">
                Order, Payment &amp; Tailoring Updates (Transactional)
              </span>
              <span className="block text-xs text-[#666666] mt-0.5">
                Order confirmations, payment receipts, trial readiness, pickup/dispatch &amp; appointment alerts.
              </span>
            </div>
            <input
              type="checkbox"
              disabled={saving}
              checked={transactionalOptIn}
              onChange={(e) => void savePreferences(e.target.checked, marketingOptIn)}
              className="mt-1 h-4 w-4 accent-[#171717]"
            />
          </label>

          <label className="flex items-start justify-between gap-3 p-3 rounded-[8px] border border-[#E8E4DC] cursor-pointer">
            <div>
              <span className="block text-sm font-semibold text-[#242424]">
                Collection Previews &amp; Seasonal Offers (Marketing)
              </span>
              <span className="block text-xs text-[#666666] mt-0.5">
                Separate optional consent for future boutique showcases (kept inactive unless opted in).
              </span>
            </div>
            <input
              type="checkbox"
              disabled={saving}
              checked={marketingOptIn}
              onChange={(e) => void savePreferences(transactionalOptIn, e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#171717]"
            />
          </label>

          {feedback && <p className="text-xs font-semibold text-[#171717]">{feedback}</p>}
        </div>
      )}
    </div>
  );
};
