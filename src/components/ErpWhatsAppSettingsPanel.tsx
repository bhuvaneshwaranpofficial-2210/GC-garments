import React, { useCallback, useEffect, useState } from 'react';
import {
  MessageSquare,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Wifi,
  Eye,
  RotateCcw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { getAuthHeaders } from '../services/api';

interface TemplateInfo {
  eventType: string;
  templateName: string;
  category: string;
  language: string;
  approved: boolean;
  statusLabel: string;
  parameters: string[];
  bodyPreview: string;
}

export const ErpWhatsAppSettingsPanel: React.FC = () => {
  const [statusData, setStatusData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [connResult, setConnResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [previewEvent, setPreviewEvent] = useState<TemplateInfo | null>(null);
  const [manualForm, setManualForm] = useState({
    eventType: 'ORDER_CONFIRMATION',
    orderId: '',
    recipientPhone: '',
    customerName: 'Guest',
  });

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/erp/whatsapp/status', {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const d = await res.json();
        setStatusData(d);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const updateConfigPatch = async (patch: Record<string, any>, label: string) => {
    setSaving(true);
    setToastMsg(null);
    try {
      const res = await fetch('/api/erp/whatsapp/config', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(patch),
      });
      const d = await res.json();
      if (res.ok) {
        setToastMsg(label);
        await loadStatus();
      } else {
        setToastMsg(d.error || 'Failed to update configuration');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async (targetProvider?: 'meta' | 'wati') => {
    setConnResult(null);
    const res = await fetch('/api/erp/whatsapp/test-connection', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(targetProvider ? { provider: targetProvider } : {}),
    });
    const d = await res.json();
    setConnResult({ ok: Boolean(d.ok), message: `[${String(d.provider || '').toUpperCase()}] ${String(d.message || d.error || 'Checked')}` });
  };

  const handleSwitchProvider = async (nextProvider: 'meta' | 'wati') => {
    if (nextProvider === statusData?.activeProvider) return;
    const confirmed = window.confirm(
      `Switch active WhatsApp provider to ${nextProvider.toUpperCase()}?\n\n` +
        `• Requires SUPER_ADMIN permission.\n` +
        `• Existing NotificationLog & consent history will be preserved.\n` +
        `• Previously accepted notifications will NEVER be replayed.\n` +
        `• Webhook endpoints differ (/api/webhooks/meta vs /api/webhooks/wati/:token).`,
    );
    if (!confirmed) return;
    await updateConfigPatch(
      { activeProvider: nextProvider, confirmProviderSwitch: true },
      `Active WhatsApp provider switched to ${nextProvider.toUpperCase()}.`,
    );
  };

  const handleRetryLog = async (notificationId: string) => {
    setToastMsg(null);
    const res = await fetch(`/api/erp/whatsapp/retry/${encodeURIComponent(notificationId)}`, {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders(),
    });
    const d = await res.json();
    setToastMsg(d.reason || (d.ok ? 'Retry dispatched' : d.error || 'Retry attempted'));
    await loadStatus();
  };

  const handleStatusLookup = async (notificationId: string) => {
    const res = await fetch(`/api/erp/whatsapp/status-lookup/${encodeURIComponent(notificationId)}`, {
      credentials: 'include',
      headers: getAuthHeaders(),
    });
    const d = await res.json();
    setToastMsg(
      d.remote?.status
        ? `Remote status for ${notificationId}: ${d.remote.status}`
        : d.message || d.error || 'Status checked',
    );
    await loadStatus();
  };

  const handleManualResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setToastMsg(null);
    const res = await fetch('/api/erp/whatsapp/resend', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({
        eventType: manualForm.eventType,
        orderId: manualForm.orderId.trim(),
        recipientPhone: manualForm.recipientPhone.trim(),
        parameters: [
          { name: 'customer_name', value: manualForm.customerName.trim() || 'Guest' },
          { name: 'order_number', value: manualForm.orderId.trim() },
          { name: 'garment_summary', value: 'Garment Order' },
          { name: 'tracking_url', value: 'https://girirajcitygarments.com/track-order' },
        ],
      }),
    });
    const d = await res.json();
    setToastMsg(
      d.deduplicated
        ? 'Duplicate resend suppressed cleanly.'
        : d.suppressed
          ? d.log?.lastError || 'Suppressed by safety policy'
          : d.ok
            ? 'Manual resend processed.'
            : d.error || 'Resend failed',
    );
    await loadStatus();
  };

  const counts = statusData?.countsByStatus || {};
  const templates: TemplateInfo[] = Array.isArray(statusData?.templates) ? statusData.templates : [];
  const logs: any[] = Array.isArray(statusData?.logs) ? statusData.logs : [];
  const eventsMap: Record<string, boolean> = statusData?.events || {};
  const costSummary = statusData?.costSummary || null;
  const costCounts = costSummary?.counts || {};
  const costCharges = costSummary?.charges || {};

  return (
    <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-6 shadow-2xs flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D7D1C9] pb-4">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="w-5 h-5 text-[#2B211E]" />
          <div>
            <h2 className="text-lg font-bold text-[#2B211E]">
              Meta Direct &amp; WhatsApp Business Automation Controls
            </h2>
            <p className="text-xs text-[#706862]">
              Single-provider server outbox (Meta Cloud API {statusData?.metaGraphApiVersion || 'v27.0'} Direct primary, WATI secondary) with consent, inbox &amp; cost tracking
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/erp/whatsapp-inbox"
            onClick={(e) => {
              e.preventDefault();
              window.history.pushState({}, '', '/erp/whatsapp-inbox');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
            className="px-3 py-2 rounded-[8px] bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Open Support Inbox ({statusData?.inboxStats?.openConversations ?? 0})</span>
          </a>
          <button
            type="button"
            onClick={() => handleTestConnection('meta')}
            className="px-3 py-2 rounded-[8px] border border-[#CBD5E1] bg-white hover:bg-[#F0EFEB] text-xs font-semibold text-[#2B211E] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>Test Meta</span>
          </button>
          <button
            type="button"
            onClick={() => handleTestConnection('wati')}
            className="px-3 py-2 rounded-[8px] border border-[#CBD5E1] bg-white hover:bg-[#F0EFEB] text-xs font-semibold text-[#2B211E] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>Test WATI</span>
          </button>
          <button
            type="button"
            onClick={loadStatus}
            disabled={loading}
            className="px-3 py-2 rounded-[8px] bg-[#2B211E] hover:bg-[#3B2B25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="px-3.5 py-2.5 rounded-[8px] bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E3A8A] font-medium">
          {toastMsg}
        </div>
      )}

      {connResult && (
        <div
          className={`px-3.5 py-2.5 rounded-[8px] border text-xs flex items-center gap-2 ${
            connResult.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {connResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{connResult.message}</span>
        </div>
      )}

      {/* Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9]">
          <span className="text-[11px] uppercase font-bold text-[#706862] block">Active Provider</span>
          <strong className="text-sm text-[#2B211E] uppercase">
            {statusData?.activeProvider || 'meta'} ({statusData?.metaGraphApiVersion || 'v27.0'})
          </strong>
          <div className="mt-1.5 flex gap-1">
            <button
              type="button"
              disabled={saving || statusData?.activeProvider === 'meta'}
              onClick={() => handleSwitchProvider('meta')}
              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                statusData?.activeProvider === 'meta'
                  ? 'bg-[#2B211E] text-white'
                  : 'border border-[#CBD5E1] bg-white text-[#334155]'
              }`}
            >
              Meta Direct
            </button>
            <button
              type="button"
              disabled={saving || statusData?.activeProvider === 'wati'}
              onClick={() => handleSwitchProvider('wati')}
              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                statusData?.activeProvider === 'wati'
                  ? 'bg-[#2B211E] text-white'
                  : 'border border-[#CBD5E1] bg-white text-[#334155]'
              }`}
            >
              WATI
            </button>
          </div>
        </div>
        <div className="p-3 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9]">
          <span className="text-[11px] uppercase font-bold text-[#706862] block">Channel &amp; Webhook</span>
          <strong className="text-sm text-[#2B211E] truncate block">{statusData?.sendingChannel || 'Unconfigured'}</strong>
          <span className="block text-[11px] text-[#706862] mt-0.5">
            {statusData?.webhookAuthMechanism === 'X_HUB_SIGNATURE_256' ? 'Meta HMAC Ready: ' : 'WATI Token Ready: '}
            {statusData?.webhookSecretConfigured ? 'YES' : 'NO'}
          </span>
        </div>
        <div className="p-3 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9]">
          <span className="text-[11px] uppercase font-bold text-[#706862] block">Consent Registry</span>
          <strong className="text-sm text-[#2B211E]">{statusData?.consentStats?.totalRecords ?? 0} Records</strong>
          <span className="block text-[11px] text-rose-700 mt-0.5">
            {statusData?.consentStats?.optedOutCount ?? 0} Opted Out
          </span>
        </div>
        <div className="p-3 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9]">
          <span className="text-[11px] uppercase font-bold text-[#706862] block">Sent / Delivered</span>
          <strong className="text-sm text-emerald-700">
            {(counts.SENT || 0) + (counts.ACCEPTED || 0)} / {(counts.DELIVERED || 0) + (counts.READ || 0)}
          </strong>
          <span className="block text-[11px] text-[#706862] mt-0.5">Read: {counts.READ || 0}</span>
        </div>
        <div className="p-3 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9]">
          <span className="text-[11px] uppercase font-bold text-[#706862] block">Failed / Suppressed</span>
          <strong className="text-sm text-amber-700">
            {counts.FAILED || 0} / {counts.SUPPRESSED || 0}
          </strong>
          <span className="block text-[11px] text-[#706862] mt-0.5">Pending: {counts.QUEUED || 0}</span>
        </div>
        <div className="p-3 rounded-[8px] bg-[#F0EFEB] border border-[#D7D1C9] flex flex-col justify-between">
          <span className="text-[11px] uppercase font-bold text-[#706862] block">Safety Mode</span>
          <button
            type="button"
            disabled={saving}
            onClick={() => updateConfigPatch({ dryRun: !statusData?.dryRun }, 'Dry-run mode updated.')}
            className={`mt-1 px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
              statusData?.dryRun
                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
            }`}
          >
            {statusData?.dryRun ? 'DRY RUN ON' : 'LIVE SEND ARMED'}
          </button>
        </div>
      </div>

      {/* WhatsApp Monthly Usage & Cost Dashboard (Versioned Meta Rate Card) */}
      <div className="border border-[#D7D1C9] rounded-[8px] p-4 bg-[#F0EFEB]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-bold text-[#2B211E]">
              WhatsApp Usage &amp; Estimated Cost ({costSummary?.month || 'Current Month'})
            </h3>
            <p className="text-[11px] text-[#706862]">
              Rate Card: {costSummary?.rateCard?.rateCardId || 'META-IN-2026-V1'} • Effective{' '}
              {costSummary?.rateCard?.effectiveFrom
                ? new Date(costSummary.rateCard.effectiveFrom).toLocaleDateString()
                : '2026-01-01'}{' '}
              • Marketing Automation Disabled by Default
            </p>
          </div>
          <span className="px-2.5 py-1 rounded bg-white border border-[#D7D1C9] text-xs font-bold text-[#2B211E]">
            Est. Total: Rs. {Number(costCharges.estimatedTotalInr || 0).toFixed(2)}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
          <div className="p-2.5 rounded bg-white border border-[#D7D1C9]">
            <span className="text-[10px] uppercase font-bold text-[#706862] block">Delivered</span>
            <strong className="text-sm text-[#2B211E]">{costCounts.totalDelivered ?? 0}</strong>
          </div>
          <div className="p-2.5 rounded bg-white border border-[#D7D1C9]">
            <span className="text-[10px] uppercase font-bold text-[#706862] block">Utility</span>
            <strong className="text-sm text-[#2B211E]">{costCounts.utilityDelivered ?? 0}</strong>
            <span className="block text-[10px] text-[#706862]">Rs. {Number(costCharges.utilityChargeInr || 0).toFixed(2)}</span>
          </div>
          <div className="p-2.5 rounded bg-white border border-[#D7D1C9]">
            <span className="text-[10px] uppercase font-bold text-[#706862] block">Service (1k Free)</span>
            <strong className="text-sm text-[#2B211E]">{costCounts.serviceDelivered ?? 0}</strong>
            <span className="block text-[10px] text-[#706862]">Rs. {Number(costCharges.serviceChargeInr || 0).toFixed(2)}</span>
          </div>
          <div className="p-2.5 rounded bg-white border border-[#D7D1C9]">
            <span className="text-[10px] uppercase font-bold text-[#706862] block">Marketing (Off)</span>
            <strong className="text-sm text-[#2B211E]">{costCounts.marketingDelivered ?? 0}</strong>
            <span className="block text-[10px] text-[#706862]">Rs. {Number(costCharges.marketingChargeInr || 0).toFixed(2)}</span>
          </div>
          <div className="p-2.5 rounded bg-white border border-[#D7D1C9]">
            <span className="text-[10px] uppercase font-bold text-[#706862] block">Auth</span>
            <strong className="text-sm text-[#2B211E]">{costCounts.authenticationDelivered ?? 0}</strong>
            <span className="block text-[10px] text-[#706862]">Rs. {Number(costCharges.authenticationChargeInr || 0).toFixed(2)}</span>
          </div>
          <div className="p-2.5 rounded bg-white border border-[#D7D1C9]">
            <span className="text-[10px] uppercase font-bold text-[#706862] block">Meta + GST (18%)</span>
            <strong className="text-sm text-emerald-700">
              Rs. {(Number(costCharges.metaChargesInr || 0) + Number(costCharges.gstTaxInr || 0)).toFixed(2)}
            </strong>
            <span className="block text-[10px] text-[#706862]">
              Meta Rs. {Number(costCharges.metaChargesInr || 0).toFixed(2)}
            </span>
          </div>
          <div className="p-2.5 rounded bg-white border border-[#D7D1C9]">
            <span className="text-[10px] uppercase font-bold text-[#706862] block">BSP / Platform</span>
            <strong className="text-sm text-[#2B211E]">Rs. {Number(costCharges.bspPlatformChargesInr || 0).toFixed(2)}</strong>
            <span className="block text-[10px] text-[#706862]">
              {statusData?.activeProvider === 'meta' ? 'Meta Direct = Rs. 0' : 'Optional BSP fee'}
            </span>
          </div>
        </div>
      </div>

      {/* Event-Level Switches */}
      <div className="border border-[#D7D1C9] rounded-[8px] p-4 bg-[#F0EFEB]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#2B211E] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#B84F35]" />
            <span>Transactional Event Triggers (Opt-In &amp; Approved Template Gated)</span>
          </h3>
          <span className="text-xs font-semibold text-[#706862]">
            Global Switch: {statusData?.automationEnabled ? 'ENABLED' : 'PAUSED BY ENV'}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {Object.keys(eventsMap).map((evKey) => {
            const enabled = Boolean(eventsMap[evKey]);
            return (
              <label
                key={evKey}
                className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-[#D7D1C9] rounded-[6px] text-xs font-semibold text-[#3B2B25] cursor-pointer"
              >
                <span className="truncate">{evKey.replace(/_/g, ' ')}</span>
                <input
                  type="checkbox"
                  checked={enabled}
                  disabled={saving}
                  onChange={() =>
                    updateConfigPatch(
                      { events: { ...eventsMap, [evKey]: !enabled } },
                      `${evKey} trigger ${!enabled ? 'enabled' : 'disabled'}.`,
                    )
                  }
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Template Registry & Preview */}
      <div className="overflow-x-auto border border-[#D7D1C9] rounded-[8px]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#2B211E] text-white uppercase">
            <tr>
              <th className="p-2.5">Event</th>
              <th className="p-2.5">Template Name</th>
              <th className="p-2.5">Category / Lang</th>
              <th className="p-2.5">Meta Status</th>
              <th className="p-2.5 text-right">Preview</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D7D1C9]">
            {templates.map((tpl) => (
              <tr key={tpl.eventType} className="hover:bg-[#F0EFEB]">
                <td className="p-2.5 font-semibold text-[#2B211E]">{tpl.eventType}</td>
                <td className="p-2.5 font-mono text-[#334155]">{tpl.templateName}</td>
                <td className="p-2.5 text-[#706862]">
                  {tpl.category} ({tpl.language})
                </td>
                <td className="p-2.5">
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                      tpl.approved ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {tpl.approved ? 'APPROVED' : tpl.statusLabel}
                  </span>
                </td>
                <td className="p-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => setPreviewEvent(tpl)}
                    className="px-2 py-1 rounded border border-[#CBD5E1] text-[#2B211E] hover:bg-[#E6E3DD] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Preview</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {previewEvent && (
        <div className="p-4 rounded-[8px] border border-[#93C5FD] bg-[#EFF6FF] text-xs text-[#2B211E] flex flex-col gap-1.5">
          <div className="flex items-center justify-between font-bold">
            <span>Template Preview: {previewEvent.templateName}</span>
            <button
              type="button"
              onClick={() => setPreviewEvent(null)}
              className="text-[#9E3F28] underline cursor-pointer"
            >
              Close
            </button>
          </div>
          <p className="bg-white p-3 rounded border border-[#DBEAFE] whitespace-pre-line">
            {previewEvent.bodyPreview}
          </p>
          <span className="text-[#706862]">
            Variables: {previewEvent.parameters.map((p) => `{{${p}}}`).join(', ')}
          </span>
        </div>
      )}

      {/* Manual Protected Resend */}
      <form
        onSubmit={handleManualResend}
        className="p-4 rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB] grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
      >
        <div>
          <label className="text-[11px] font-bold text-[#706862] block mb-1">Event</label>
          <select
            value={manualForm.eventType}
            onChange={(e) => setManualForm({ ...manualForm, eventType: e.target.value })}
            className="w-full px-2.5 py-2 border border-[#CBD5E1] rounded bg-white text-xs"
          >
            {templates.map((t) => (
              <option key={t.eventType} value={t.eventType}>
                {t.eventType}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[11px] font-bold text-[#706862] block mb-1">Order / Ref ID</label>
          <input
            type="text"
            required
            placeholder="061226001"
            value={manualForm.orderId}
            onChange={(e) => setManualForm({ ...manualForm, orderId: e.target.value })}
            className="w-full px-2.5 py-2 border border-[#CBD5E1] rounded bg-white text-xs"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-[#706862] block mb-1">Recipient Phone</label>
          <input
            type="text"
            required
            placeholder="9198XXXXXXXX"
            value={manualForm.recipientPhone}
            onChange={(e) => setManualForm({ ...manualForm, recipientPhone: e.target.value })}
            className="w-full px-2.5 py-2 border border-[#CBD5E1] rounded bg-white text-xs"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-[#706862] block mb-1">Customer Name</label>
          <input
            type="text"
            value={manualForm.customerName}
            onChange={(e) => setManualForm({ ...manualForm, customerName: e.target.value })}
            className="w-full px-2.5 py-2 border border-[#CBD5E1] rounded bg-white text-xs"
          />
        </div>
        <button
          type="submit"
          className="px-3 py-2 rounded-[6px] bg-[#B84F35] hover:bg-[#9E3F28] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Safe Resend</span>
        </button>
      </form>

      {/* Outbox Delivery History */}
      <div className="overflow-x-auto border border-[#D7D1C9] rounded-[8px]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#E6E3DD] text-[#334155] uppercase">
            <tr>
              <th className="p-2.5">Notification ID</th>
              <th className="p-2.5">Event / Order</th>
              <th className="p-2.5">Provider / Recipient</th>
              <th className="p-2.5">Status</th>
              <th className="p-2.5">Reason / Error</th>
              <th className="p-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D7D1C9]">
            {logs.slice(0, 15).map((log) => (
              <tr key={log.notificationId}>
                <td className="p-2.5 font-mono">{log.notificationId}</td>
                <td className="p-2.5">
                  <strong className="block text-[#2B211E]">{log.eventType}</strong>
                  <span className="text-[#706862]">#{log.orderId}</span>
                </td>
                <td className="p-2.5">
                  <span>{log.provider}</span> • <span className="font-mono">{log.recipient}</span>
                </td>
                <td className="p-2.5">
                  <span className="px-2 py-0.5 rounded bg-[#E6E3DD] text-[#2B211E] font-bold text-[11px]">
                    {log.status} ({log.attempts}x)
                  </span>
                </td>
                <td className="p-2.5 text-[#706862] max-w-xs truncate">{log.lastError || '—'}</td>
                <td className="p-2.5 text-right space-x-1.5">
                  {log.status === 'FAILED' && (
                    <button
                      type="button"
                      onClick={() => handleRetryLog(log.notificationId)}
                      className="px-2 py-1 rounded border border-[#CBD5E1] hover:bg-[#E6E3DD] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Retry</span>
                    </button>
                  )}
                  {log.providerMessageId && (
                    <button
                      type="button"
                      onClick={() => handleStatusLookup(log.notificationId)}
                      className="px-2 py-1 rounded border border-[#CBD5E1] hover:bg-[#E6E3DD] cursor-pointer"
                    >
                      Check Status
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={6} className="p-4 text-center text-[#706862]">
                  No WhatsApp outbox notifications recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
