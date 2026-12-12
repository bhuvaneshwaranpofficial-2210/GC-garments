import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  Megaphone,
  Pause,
  Play,
  PlusCircle,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Users,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useOrder } from '../../context/OrderContext';
import {
  createCampaignApi,
  estimateCampaignCostApi,
  fetchCampaignDashboard,
  fetchCampaignDetail,
  fetchCostReportApi,
  fetchProviderSettingsApi,
  previewCampaignCustomers,
  previewCsvContacts,
  runCampaignAction,
  syncProviderTemplates,
  testMsg91ConnectionApi,
  validateCampaignTemplate,
} from '../../services/whatsappCampaignApi';

type CommSection =
  | 'DASHBOARD'
  | 'AUTO_NOTIFICATIONS'
  | 'BULK_CAMPAIGNS'
  | 'CREATE_CAMPAIGN'
  | 'SEGMENTS'
  | 'TEMPLATES'
  | 'INVOICE_DELIVERY'
  | 'CAMPAIGN_HISTORY'
  | 'FAILED_MESSAGES'
  | 'COMM_HISTORY'
  | 'COST_REPORTS'
  | 'PROVIDER_SETTINGS';

const SECTIONS: Array<{ id: CommSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'DASHBOARD', label: 'Notification Dashboard', icon: LayoutDashboard },
  { id: 'AUTO_NOTIFICATIONS', label: 'Automatic Order Notifications', icon: Zap },
  { id: 'BULK_CAMPAIGNS', label: 'Bulk WhatsApp Campaigns', icon: Megaphone },
  { id: 'CREATE_CAMPAIGN', label: 'Create Campaign', icon: PlusCircle },
  { id: 'SEGMENTS', label: 'Customer Segments', icon: Users },
  { id: 'TEMPLATES', label: 'WhatsApp Templates', icon: FileText },
  { id: 'INVOICE_DELIVERY', label: 'Invoice & Receipt Delivery', icon: FileSpreadsheet },
  { id: 'CAMPAIGN_HISTORY', label: 'Campaign History', icon: History },
  { id: 'FAILED_MESSAGES', label: 'Failed Messages', icon: AlertTriangle },
  { id: 'COMM_HISTORY', label: 'Customer Communication History', icon: History },
  { id: 'COST_REPORTS', label: 'Cost Reports', icon: CreditCard },
  { id: 'PROVIDER_SETTINGS', label: 'Provider Settings', icon: Settings },
];

const PURPOSE_OPTIONS = [
  ['STORE_ANNOUNCEMENT', 'Store announcement'],
  ['LOCATION_UPDATE', 'Location update'],
  ['BUSINESS_HOURS_UPDATE', 'Business-hours update'],
  ['HOLIDAY_ANNOUNCEMENT', 'Holiday announcement'],
  ['CUSTOMER_SERVICE_NOTICE', 'Customer service notice'],
  ['NEW_COLLECTION', 'New collection'],
  ['FESTIVAL_GREETING', 'Festival greeting'],
  ['PROMOTIONAL_OFFER', 'Promotional offer'],
  ['OTHER', 'Other'],
];

function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const CustomerCommunicationView: React.FC = () => {
  const { showToast } = useOrder();
  const [section, setSection] = useState<CommSection>('DASHBOARD');
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<any>(null);
  const [costReport, setCostReport] = useState<any>(null);
  const [providerSettings, setProviderSettings] = useState<any>(null);
  const [connectionStatus, setConnectionStatus] = useState<any>(null);

  // Campaign Detail Modal
  const [detailModal, setDetailModal] = useState<{ campaign: any; recipients: any[] } | null>(null);

  // 7-Step Create Campaign Wizard State
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [campName, setCampName] = useState('');
  const [campDesc, setCampDesc] = useState('');
  const [campPurpose, setCampPurpose] = useState('STORE_ANNOUNCEMENT');
  const [campCategory, setCampCategory] = useState<'UTILITY' | 'MARKETING' | 'AUTHENTICATION'>('UTILITY');
  const [campLanguage, setCampLanguage] = useState('en');
  const [campProvider, setCampProvider] = useState<'MSG91' | 'META' | 'WATI'>('MSG91');
  const [scheduleMode, setScheduleMode] = useState<'NOW' | 'SCHEDULED'>('NOW');
  const [scheduledAt, setScheduledAt] = useState('');

  const [selectionMode, setSelectionMode] = useState<'ALL_ELIGIBLE' | 'MANUAL' | 'FILTERED'>('ALL_ELIGIBLE');
  const [filterQ, setFilterQ] = useState('');
  const [filterHasPurchase, setFilterHasPurchase] = useState(false);
  const [filterGarment, setFilterGarment] = useState('ALL');
  const [csvText, setCsvText] = useState('');
  const [csvPreview, setCsvPreview] = useState<any>(null);
  const [selectionPreview, setSelectionPreview] = useState<any>(null);

  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [headerMediaUrl, setHeaderMediaUrl] = useState('');
  const [globalVars, setGlobalVars] = useState<Record<string, string>>({
    '2': 'Giriraj City Garments Flagship Store',
    '3': 'https://maps.google.com/?q=Giriraj+City+Garments',
  });
  const [policyValidation, setPolicyValidation] = useState<any>(null);
  const [costEstimate, setCostEstimate] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [providerHealth, setProviderHealth] = useState<any>(null);
  const [waapiQrData, setWaapiQrData] = useState<string | null>(null);
  const [waapiActionMsg, setWaapiActionMsg] = useState<string | null>(null);
  const [waapiTestPhone, setWaapiTestPhone] = useState('');

  const loadProviderHealth = useCallback(async () => {
    try {
      const r = await fetch('/api/communication/providers/health', { credentials: 'include', cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        setProviderHealth(j);
      }
    } catch {}
  }, []);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [dash, cost] = await Promise.all([
        fetchCampaignDashboard(),
        fetchCostReportApi().catch(() => null),
      ]);
      setDashboard(dash);
      setCostReport(cost);
      if (!selectedTemplateId && dash?.templates?.length > 0) {
        const firstApproved = dash.templates.find((t: any) => t.approvalStatus === 'APPROVED') || dash.templates[0];
        if (firstApproved) setSelectedTemplateId(firstApproved.templateId);
      }
      const prov = await fetchProviderSettingsApi().catch(() => null);
      if (prov) setProviderSettings(prov);
      await loadProviderHealth();
    } catch (err: any) {
      showToast(err?.message || 'Failed to load Customer Communication', 'warning');
    } finally {
      setLoading(false);
    }
  }, [selectedTemplateId, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const templates: any[] = dashboard?.templates || [];
  const selectedTemplate = useMemo(
    () => templates.find((t) => t.templateId === selectedTemplateId) || null,
    [templates, selectedTemplateId]
  );

  const handlePreviewRecipients = async () => {
    try {
      const extraCsvRows = (csvPreview?.rows || [])
        .filter((r: any) => r.isValidPhone && !r.isDuplicate)
        .map((r: any) => ({
          customerId: r.matchedCustomerId,
          customerName: r.matchedCustomerName || r.customerName,
          mobileNumber: r.normalizedPhone,
          variables: r.variables,
        }));
      const res = await previewCampaignCustomers({
        mode: selectionMode,
        category: campCategory,
        q: filterQ,
        hasPreviousPurchase: filterHasPurchase,
        garmentCategory: filterGarment,
        extraCsvRows,
      });
      setSelectionPreview(res);
      const est = await estimateCampaignCostApi({
        provider: campProvider,
        category: campCategory,
        recipientCount: res.finalEligibleCount,
      });
      setCostEstimate(est);
      showToast(`Matched ${res.finalEligibleCount} eligible consented recipients.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to preview recipients', 'warning');
    }
  };

  const handleCsvPreview = async () => {
    try {
      const res = await previewCsvContacts(csvText, campCategory === 'MARKETING' ? 'MARKETING' : 'UTILITY');
      setCsvPreview(res);
      showToast(`Parsed ${res.totalRows} CSV rows (${res.validRows} valid, ${res.invalidNumbers} invalid).`, 'info');
    } catch (err: any) {
      showToast(err?.message || 'Failed to parse CSV', 'warning');
    }
  };

  const handleValidatePolicy = async () => {
    if (!selectedTemplate) return;
    const res = await validateCampaignTemplate({
      selectedCategory: campCategory,
      templateCategory: selectedTemplate.category,
      approvalStatus: selectedTemplate.approvalStatus,
      bodyText: selectedTemplate.bodyText,
      purpose: campPurpose,
    });
    setPolicyValidation(res);
  };

  const handleCreateAndSend = async (sendImmediately: boolean) => {
    if (!campName.trim()) {
      showToast('Please enter a campaign name in Step 1.', 'warning');
      return;
    }
    if (!selectedTemplateId) {
      showToast('Please select an approved WhatsApp template.', 'warning');
      return;
    }
    try {
      setSubmitting(true);
      const extraCsvRows = (csvPreview?.rows || [])
        .filter((r: any) => r.isValidPhone && !r.isDuplicate)
        .map((r: any) => ({
          customerId: r.matchedCustomerId,
          customerName: r.matchedCustomerName || r.customerName,
          mobileNumber: r.normalizedPhone,
          variables: r.variables,
        }));
      const created = await createCampaignApi({
        name: campName,
        description: campDesc,
        purpose: campPurpose,
        provider: campProvider,
        category: campCategory,
        language: campLanguage,
        templateId: selectedTemplateId,
        headerMediaUrl,
        globalVariables: globalVars,
        scheduledAt: scheduleMode === 'SCHEDULED' && scheduledAt ? scheduledAt : null,
        selection: {
          mode: selectionMode,
          category: campCategory,
          q: filterQ,
          hasPreviousPurchase: filterHasPurchase,
          garmentCategory: filterGarment,
          extraCsvRows,
        },
      });
      if (sendImmediately && created.campaign?.status === 'APPROVED') {
        await runCampaignAction(created.campaign.campaignId, 'send', { batchSize: 50 });
        showToast(`Campaign "${campName}" created and dispatched via ${campProvider}.`, 'success');
      } else {
        showToast(`Campaign "${campName}" created (${created.campaign?.status}).`, 'success');
      }
      setSection('CAMPAIGN_HISTORY');
      await loadAll();
    } catch (err: any) {
      showToast(err?.message || 'Failed to create campaign', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const openCampaignDetail = async (campaignId: string) => {
    try {
      const detail = await fetchCampaignDetail(campaignId);
      setDetailModal({ campaign: detail.campaign, recipients: detail.recipients || [] });
    } catch (err: any) {
      showToast(err?.message || 'Failed to load campaign detail', 'warning');
    }
  };

  const exportSanitizedCsv = (campaign: any, recipients: any[]) => {
    const header = 'Customer ID,Masked Phone,Status,Sent At,Delivered At,Read At,Failure Reason\n';
    const lines = recipients.map((r) => {
      const masked = r.normalizedPhone ? `******${String(r.normalizedPhone).slice(-4)}` : '';
      return `"${r.customerId}","${masked}","${r.status}","${r.sentAt || ''}","${r.deliveredAt || ''}","${r.readAt || ''}","${String(r.failureReason || '').replace(/"/g, '""')}"`;
    });
    const blob = new Blob([header + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${campaign.campaignId}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const campaigns: any[] = dashboard?.campaigns || [];
  const autoLogs: any[] = dashboard?.automatedLogs || [];

  return (
    <div className="max-w-[1580px] mx-auto px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4 space-y-4 text-[#080808]">
      {/* Header */}
      <div className="bg-white border border-[#EFE8D8] rounded-xl p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#111111] text-[#D6B66B] flex items-center justify-center">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#111111]">
              Customer Communication — WAAPI &amp; WhatsApp
            </h2>
            <p className="text-xs text-[#4A3E2D]">
              Automated order lifecycle notifications &amp; manual bulk WhatsApp announcements with Meta policy &amp; consent enforcement.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSection('CREATE_CAMPAIGN')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-semibold cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Create Bulk Campaign
          </button>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111111] hover:bg-[#1A1710] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* 12-Section Navigation */}
      <div className="bg-white border border-[#EFE8D8] rounded-xl p-1.5 shadow-2xs overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  active ? 'bg-[#D6B66B] text-[#080808] shadow-2xs' : 'text-[#111111] hover:bg-[#FFFDF7]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. NOTIFICATION DASHBOARD */}
      {section === 'DASHBOARD' && !dashboard && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl p-6 text-center text-sm text-[#4A3E2D] shadow-2xs">
          {loading ? 'Loading WAAPI & WhatsApp communication metrics...' : 'No communication metrics available yet. Click Refresh to sync.'}
        </div>
      )}
      {section === 'DASHBOARD' && dashboard && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#EFE8D8] rounded-xl p-4 shadow-2xs">
              <div className="text-xs font-semibold text-[#4A3E2D]">Automated Order Notifications</div>
              <div className="text-2xl font-bold text-[#111111] mt-1">{dashboard.automatedStats?.totalRecent || 0}</div>
              <div className="text-[11px] text-emerald-700 mt-1">
                {dashboard.automatedStats?.sentOrDelivered || 0} Sent/Delivered · {dashboard.automatedStats?.failed || 0} Failed
              </div>
            </div>
            <div className="bg-white border border-[#EFE8D8] rounded-xl p-4 shadow-2xs">
              <div className="text-xs font-semibold text-[#4A3E2D]">Bulk WhatsApp Campaigns</div>
              <div className="text-2xl font-bold text-[#111111] mt-1">{dashboard.bulkStats?.totalCampaigns || 0}</div>
              <div className="text-[11px] text-[#4A3E2D] mt-1">
                {dashboard.bulkStats?.totalDelivered || 0} Delivered · {dashboard.bulkStats?.totalRead || 0} Read
              </div>
            </div>
            <div className="bg-white border border-[#EFE8D8] rounded-xl p-4 shadow-2xs">
              <div className="text-xs font-semibold text-[#4A3E2D]">Synced Templates</div>
              <div className="text-2xl font-bold text-[#111111] mt-1">{templates.length}</div>
              <div className="text-[11px] text-[#4A3E2D] mt-1">
                {templates.filter((t) => t.approvalStatus === 'APPROVED').length} Meta-Approved
              </div>
            </div>
            <div className="bg-white border border-[#EFE8D8] rounded-xl p-4 shadow-2xs">
              <div className="text-xs font-semibold text-[#4A3E2D]">Estimated Campaign Spend</div>
              <div className="text-2xl font-bold text-[#8F702E] mt-1">
                ₹{Number(costReport?.estimatedTotalInr || 0).toFixed(2)}
              </div>
              <div className="text-[10px] font-bold text-amber-800 mt-1">ESTIMATED COST — NOT FINAL INVOICE</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-[#EFE8D8] rounded-xl p-4 shadow-2xs">
              <h3 className="text-sm font-bold text-[#111111] mb-3">Workflow A — Automated Order Lifecycle Notifications</h3>
              <p className="text-xs text-[#4A3E2D] mb-3">
                Triggered automatically on Order Confirmed, Cutting Completed, Stitching Progress, Trial Ready, Ready for Delivery, and Payment Receipts.
              </p>
              <button
                type="button"
                onClick={() => setSection('AUTO_NOTIFICATIONS')}
                className="px-3 py-1.5 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-semibold cursor-pointer"
              >
                View Automated Logs ({autoLogs.length})
              </button>
            </div>
            <div className="bg-white border border-[#EFE8D8] rounded-xl p-4 shadow-2xs">
              <h3 className="text-sm font-bold text-[#111111] mb-3">Workflow B — Manual Bulk WhatsApp Announcements</h3>
              <p className="text-xs text-[#4A3E2D] mb-3">
                Send one announcement (new shop location, business hours, holiday notice, collection launch) to hundreds/thousands of consented customers via MSG91.
              </p>
              <button
                type="button"
                onClick={() => setSection('CREATE_CAMPAIGN')}
                className="px-3 py-1.5 rounded-lg bg-[#D6B66B] text-[#080808] text-xs font-semibold cursor-pointer"
              >
                Launch Campaign Wizard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2 & 7 & 10. AUTOMATIC ORDER NOTIFICATIONS / INVOICE DELIVERY / COMM HISTORY */}
      {(section === 'AUTO_NOTIFICATIONS' || section === 'INVOICE_DELIVERY' || section === 'COMM_HISTORY') && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl overflow-hidden shadow-2xs">
          <div className="px-4 py-3 border-b border-[#F5EBD0] bg-[#FFFDF7]/60 text-xs font-bold text-[#111111]">
            {section === 'INVOICE_DELIVERY'
              ? 'Invoice & Payment Receipt Document Notifications'
              : section === 'COMM_HISTORY'
              ? 'Unified Customer Communication History'
              : 'Automatic Order Lifecycle Notifications (NotificationLog)'}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-left">Event</th>
                  <th className="px-3 py-2.5 text-left">Order / Customer</th>
                  <th className="px-3 py-2.5 text-left">Provider</th>
                  <th className="px-3 py-2.5 text-left">Template</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                  <th className="px-3 py-2.5 text-left">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EBD0]">
                {autoLogs
                  .filter((l) =>
                    section === 'INVOICE_DELIVERY'
                      ? ['PAYMENT_RECEIPT', 'ORDER_CONFIRMATION', 'BALANCE_REMINDER'].includes(l.eventType)
                      : true
                  )
                  .map((l) => (
                    <tr key={l.notificationId} className="hover:bg-[#FFFDF7]/40">
                      <td className="px-3 py-2.5 font-bold">{l.eventType}</td>
                      <td className="px-3 py-2.5">{l.orderId || '—'} · {l.customerId || l.recipient}</td>
                      <td className="px-3 py-2.5">{l.provider}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">{l.templateName}</td>
                      <td className="px-3 py-2.5 font-semibold">{l.status}</td>
                      <td className="px-3 py-2.5">{fmtDate(l.createdAt)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3 & 8. BULK CAMPAIGNS & CAMPAIGN HISTORY */}
      {(section === 'BULK_CAMPAIGNS' || section === 'CAMPAIGN_HISTORY') && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-left">Campaign</th>
                  <th className="px-3 py-2.5 text-left">Provider / Category</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                  <th className="px-3 py-2.5 text-right">Recipients</th>
                  <th className="px-3 py-2.5 text-right">Delivered</th>
                  <th className="px-3 py-2.5 text-right">Read</th>
                  <th className="px-3 py-2.5 text-right">Failed</th>
                  <th className="px-3 py-2.5 text-right">Est. Total</th>
                  <th className="px-3 py-2.5 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EBD0]">
                {campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-[#4A3E2D]">
                      No bulk WhatsApp campaigns created yet. Use "Create Campaign" to start.
                    </td>
                  </tr>
                ) : (
                  campaigns.map((c) => (
                    <tr key={c.campaignId} className="hover:bg-[#FFFDF7]/40">
                      <td className="px-3 py-2.5">
                        <div className="font-bold text-[#111111]">{c.name}</div>
                        <div className="text-[11px] text-[#4A3E2D]">{c.templateName} · {fmtDate(c.createdAt)}</div>
                      </td>
                      <td className="px-3 py-2.5">{c.provider} · {c.category}</td>
                      <td className="px-3 py-2.5 font-semibold">{c.status}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{c.totalRecipients}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 font-semibold">{c.deliveredCount}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{c.readCount}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">{c.failedCount}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">₹{Number(c.estimatedTotalInr || 0).toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openCampaignDetail(c.campaignId)}
                          className="px-2 py-1 rounded border border-[#EFE8D8] text-[11px] font-semibold cursor-pointer"
                        >
                          View
                        </button>
                        {c.status === 'PENDING_APPROVAL' && (
                          <button
                            type="button"
                            onClick={() => runCampaignAction(c.campaignId, 'approve').then(loadAll).catch((e) => showToast(e.message, 'warning'))}
                            className="px-2 py-1 rounded bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {(c.status === 'APPROVED' || c.status === 'SCHEDULED') && (
                          <button
                            type="button"
                            onClick={() => runCampaignAction(c.campaignId, 'send').then(loadAll).catch((e) => showToast(e.message, 'warning'))}
                            className="px-2 py-1 rounded bg-[#D6B66B] text-[#080808] text-[11px] font-semibold cursor-pointer"
                          >
                            Send
                          </button>
                        )}
                        {c.status === 'RUNNING' && (
                          <button
                            type="button"
                            onClick={() => runCampaignAction(c.campaignId, 'pause').then(loadAll).catch((e) => showToast(e.message, 'warning'))}
                            className="px-2 py-1 rounded bg-amber-600 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Pause className="w-3 h-3 inline" /> Pause
                          </button>
                        )}
                        {c.status === 'PAUSED' && (
                          <button
                            type="button"
                            onClick={() => runCampaignAction(c.campaignId, 'resume').then(loadAll).catch((e) => showToast(e.message, 'warning'))}
                            className="px-2 py-1 rounded bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Play className="w-3 h-3 inline" /> Resume
                          </button>
                        )}
                        {['APPROVED', 'SCHEDULED', 'PAUSED', 'QUEUED'].includes(c.status) && (
                          <button
                            type="button"
                            onClick={() => runCampaignAction(c.campaignId, 'cancel').then(loadAll).catch((e) => showToast(e.message, 'warning'))}
                            className="px-2 py-1 rounded bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. CREATE CAMPAIGN (7-STEP WIZARD) */}
      {section === 'CREATE_CAMPAIGN' && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl p-5 shadow-2xs space-y-5">
          {/* Wizard Step Indicator */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#F5EBD0] pb-3">
            {[
              [1, '1. Info'],
              [2, '2. Customers & CSV'],
              [3, '3. Recipient Summary'],
              [4, '4. Composition & Preview'],
              [5, '5. Category Policy'],
              [6, '6. Cost Estimation'],
              [7, '7. Approval & Send'],
            ].map(([num, lbl]) => (
              <button
                key={String(num)}
                type="button"
                onClick={() => setWizardStep(Number(num))}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  wizardStep === num ? 'bg-[#111111] text-white' : 'bg-[#FFFDF7] text-[#4A3E2D]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {wizardStep === 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold mb-1">Campaign Name *</label>
                <input value={campName} onChange={(e) => setCampName(e.target.value)} placeholder="e.g. New Store Location Announcement" className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Campaign Purpose</label>
                <select value={campPurpose} onChange={(e) => setCampPurpose(e.target.value)} className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg">
                  {PURPOSE_OPTIONS.map(([val, lbl]) => (
                    <option key={val} value={val}>{lbl}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Message Category</label>
                <select value={campCategory} onChange={(e) => setCampCategory(e.target.value as any)} className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg">
                  <option value="UTILITY">UTILITY (Service / Account Updates)</option>
                  <option value="MARKETING">MARKETING (Announcements / Promotions / Offers)</option>
                  <option value="AUTHENTICATION">AUTHENTICATION</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Provider</label>
                <select value={campProvider} onChange={(e) => setCampProvider(e.target.value as any)} className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg">
                  <option value="MSG91">MSG91 WhatsApp API</option>
                  <option value="META">Meta Cloud API Direct</option>
                  <option value="WATI">WATI</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Language</label>
                <input value={campLanguage} onChange={(e) => setCampLanguage(e.target.value)} className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Schedule</label>
                <div className="flex gap-2">
                  <select value={scheduleMode} onChange={(e) => setScheduleMode(e.target.value as any)} className="px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg">
                    <option value="NOW">Send Now</option>
                    <option value="SCHEDULED">Schedule Later</option>
                  </select>
                  {scheduleMode === 'SCHEDULED' && (
                    <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className="flex-1 px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg" />
                  )}
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block font-bold mb-1">Description</label>
                <textarea rows={2} value={campDesc} onChange={(e) => setCampDesc(e.target.value)} className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg" />
              </div>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <select value={selectionMode} onChange={(e) => setSelectionMode(e.target.value as any)} className="px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg">
                  <option value="ALL_ELIGIBLE">All Eligible Consented Customers</option>
                  <option value="FILTERED">Filter Customers</option>
                  <option value="MANUAL">Search Customers</option>
                </select>
                <input value={filterQ} onChange={(e) => setFilterQ(e.target.value)} placeholder="Search name, ID, mobile..." className="px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg" />
                <select value={filterGarment} onChange={(e) => setFilterGarment(e.target.value)} className="px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg">
                  <option value="ALL">All Garments</option>
                  <option value="BLOUSE">BLOUSE</option>
                  <option value="KURTHI">KURTHI</option>
                </select>
                <label className="flex items-center gap-2 px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg cursor-pointer">
                  <input type="checkbox" checked={filterHasPurchase} onChange={(e) => setFilterHasPurchase(e.target.checked)} />
                  <span>Previous Purchase Only</span>
                </label>
              </div>

              <div className="border border-[#EFE8D8] rounded-xl p-4 bg-[#FFFDF7]/50 space-y-2">
                <div className="font-bold text-[#111111]">Optional Excel / CSV Contact Upload (Consent Still Enforced)</div>
                <textarea
                  rows={3}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="customer_id,customer_name,mobile_number&#10;B101,Anitha,9876543210"
                  className="w-full px-3 py-2 bg-white border border-[#EFE8D8] rounded-lg font-mono text-[11px]"
                />
                <div className="flex items-center gap-2">
                  <button type="button" onClick={handleCsvPreview} className="px-3 py-1.5 rounded-lg bg-[#111111] text-white font-semibold cursor-pointer">
                    Validate CSV Preview
                  </button>
                  {csvPreview && (
                    <span className="text-[11px] text-[#4A3E2D]">
                      Rows: {csvPreview.totalRows} · Valid: {csvPreview.validRows} · Invalid: {csvPreview.invalidNumbers} · Duplicates: {csvPreview.duplicateNumbers} · Consented: {csvPreview.consentedCount}
                    </span>
                  )}
                </div>
              </div>

              <button type="button" onClick={handlePreviewRecipients} className="px-4 py-2 rounded-lg bg-[#D6B66B] text-[#080808] font-semibold cursor-pointer">
                Calculate Live Eligible Recipients
              </button>
            </div>
          )}

          {wizardStep === 3 && (
            <div className="space-y-4 text-xs">
              {!selectionPreview ? (
                <div className="text-[#4A3E2D]">Click "Calculate Live Eligible Recipients" in Step 2 first.</div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                      ['Matching Selection', selectionPreview.totalMatched],
                      ['Valid Mobiles', selectionPreview.validMobileCount],
                      ['Consent Missing', selectionPreview.consentMissingCount],
                      ['Opted Out', selectionPreview.optedOutCount],
                      ['Duplicates', selectionPreview.duplicateCount],
                      ['Final Eligible', selectionPreview.finalEligibleCount],
                    ].map(([k, v]) => (
                      <div key={String(k)} className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]">
                        <div className="text-[11px] text-[#4A3E2D]">{k}</div>
                        <div className="text-lg font-bold text-[#111111]">{v}</div>
                      </div>
                    ))}
                  </div>
                  {selectionPreview.excludedRecipients?.length > 0 && (
                    <div className="border border-[#EFE8D8] rounded-lg max-h-48 overflow-y-auto">
                      <table className="w-full text-[11px]">
                        <thead className="bg-[#FFFDF7]">
                          <tr>
                            <th className="px-3 py-1.5 text-left">Customer</th>
                            <th className="px-3 py-1.5 text-left">Phone</th>
                            <th className="px-3 py-1.5 text-left">Exclusion Reason</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5EBD0]">
                          {selectionPreview.excludedRecipients.slice(0, 50).map((ex: any, idx: number) => (
                            <tr key={idx}>
                              <td className="px-3 py-1.5">{ex.customerName || ex.customerId || '—'}</td>
                              <td className="px-3 py-1.5">{ex.rawPhone ? `******${String(ex.rawPhone).slice(-4)}` : '—'}</td>
                              <td className="px-3 py-1.5 text-rose-700 font-semibold">{ex.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {wizardStep === 4 && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1">Approved Template *</label>
                <select value={selectedTemplateId} onChange={(e) => setSelectedTemplateId(e.target.value)} className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#EFE8D8] rounded-lg">
                  <option value="">-- Select Template --</option>
                  {templates.map((t) => (
                    <option key={t.templateId} value={t.templateId}>
                      {t.templateName} ({t.category} · {t.approvalStatus} · {t.language})
                    </option>
                  ))}
                </select>
              </div>
              {selectedTemplate && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="font-bold">Template Body</div>
                    <div className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8] whitespace-pre-wrap">
                      {selectedTemplate.bodyText}
                    </div>
                    <label className="block font-bold mt-2">Parameter &#123;&#123;2&#125;&#125; (Order / Store Address)</label>
                    <input value={globalVars['2'] || ''} onChange={(e) => setGlobalVars((g) => ({ ...g, '2': e.target.value }))} className="w-full px-3 py-2 bg-white border border-[#EFE8D8] rounded-lg" />
                    <label className="block font-bold">Parameter &#123;&#123;3&#125;&#125; (Date / Maps Link)</label>
                    <input value={globalVars['3'] || ''} onChange={(e) => setGlobalVars((g) => ({ ...g, '3': e.target.value }))} className="w-full px-3 py-2 bg-white border border-[#EFE8D8] rounded-lg" />
                    {selectedTemplate.headerType !== 'NONE' && (
                      <>
                        <label className="block font-bold">Header Media URL ({selectedTemplate.headerType})</label>
                        <input value={headerMediaUrl} onChange={(e) => setHeaderMediaUrl(e.target.value)} className="w-full px-3 py-2 bg-white border border-[#EFE8D8] rounded-lg" />
                      </>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="font-bold">Live Sample Previews</div>
                    {(selectionPreview?.eligibleRecipients?.slice(0, 3) || [{ customerName: 'Anitha', variables: { '1': 'Anitha' } }]).map((sample: any, i: number) => {
                      let msg = selectedTemplate.bodyText.replaceAll('{{1}}', sample.customerName || 'Customer');
                      for (const [k, v] of Object.entries(globalVars)) msg = msg.replaceAll(`{{${k}}}`, v);
                      return (
                        <div key={i} className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-[#111111]">
                          <div className="text-[10px] font-bold text-emerald-800 mb-1">Preview for {sample.customerName}</div>
                          <div className="whitespace-pre-wrap">{msg}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {wizardStep === 5 && (
            <div className="space-y-3 text-xs">
              <button type="button" onClick={handleValidatePolicy} className="px-4 py-2 rounded-lg bg-[#111111] text-white font-semibold cursor-pointer">
                Run Meta Category &amp; Policy Validation
              </button>
              {policyValidation && (
                <div className={`p-4 rounded-xl border ${policyValidation.valid ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                  <div className="font-bold">
                    {policyValidation.valid ? 'Template Category Validated' : 'Policy Violation Detected'}
                  </div>
                  {policyValidation.blockingError && <p className="mt-1">{policyValidation.blockingError}</p>}
                  {(policyValidation.warnings || []).map((w: string, idx: number) => (
                    <p key={idx} className="mt-1 text-amber-800">{w}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          {wizardStep === 6 && (
            <div className="space-y-4 text-xs">
              {!costEstimate ? (
                <div className="text-[#4A3E2D]">Preview recipients in Step 2 to compute live rate-card cost estimation.</div>
              ) : (
                <>
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 font-bold text-amber-900">
                    {costEstimate.label}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]">
                      <div className="text-[#4A3E2D]">Eligible Recipients</div>
                      <div className="text-lg font-bold">{costEstimate.recipientCount}</div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]">
                      <div className="text-[#4A3E2D]">Message Charges (₹{costEstimate.unitRateInr}/msg)</div>
                      <div className="text-lg font-bold">₹{costEstimate.estimatedMsgCostInr.toFixed(2)}</div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]">
                      <div className="text-[#4A3E2D]">GST ({costEstimate.gstPercent}%)</div>
                      <div className="text-lg font-bold">₹{costEstimate.estimatedGstInr.toFixed(2)}</div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8]">
                      <div className="text-[#4A3E2D]">Estimated Campaign Total</div>
                      <div className="text-lg font-bold text-[#8F702E]">₹{costEstimate.estimatedTotalInr.toFixed(2)}</div>
                    </div>
                  </div>
                  <div className="text-[11px] text-[#4A3E2D]">
                    Monthly Titan/Platform Fee Reference: ₹{costEstimate.platformFeeMonthlyInr}/month · Size Tiers:{' '}
                    {(costEstimate.tiers || []).map((t: any) => `${t.size}: ₹${t.total.toFixed(2)}`).join(' | ')}
                  </div>
                </>
              )}
            </div>
          )}

          {wizardStep === 7 && (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-[#FFFDF7] border border-[#EFE8D8] space-y-1.5">
                <div><strong>Campaign:</strong> {campName || '—'}</div>
                <div><strong>Provider / Category:</strong> {campProvider} · {campCategory}</div>
                <div><strong>Template:</strong> {selectedTemplate?.templateName || '—'} ({selectedTemplate?.approvalStatus || '—'})</div>
                <div><strong>Eligible Recipients:</strong> {selectionPreview?.finalEligibleCount ?? 0}</div>
                <div><strong>Estimated Total:</strong> ₹{costEstimate ? costEstimate.estimatedTotalInr.toFixed(2) : '0.00'} (ESTIMATED COST — NOT FINAL INVOICE)</div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleCreateAndSend(false)}
                  className="px-4 py-2 rounded-lg border border-[#EFE8D8] bg-white font-semibold cursor-pointer"
                >
                  Save / Submit for Approval
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleCreateAndSend(true)}
                  className="px-4 py-2 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  Confirm &amp; Send via {campProvider}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. CUSTOMER SEGMENTS */}
      {section === 'SEGMENTS' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          {[
            ['All Consented Customers', 'Customers with active WhatsApp opt-in matching current DB records'],
            ['Repeat Blouse / Kurthi Buyers', 'Customers with previous tailoring orders in ERP'],
            ['Recent 90-Day Customers', 'Customers with orders placed in the last 90 days'],
          ].map(([title, desc]) => (
            <div key={String(title)} className="bg-white border border-[#EFE8D8] rounded-xl p-4 shadow-2xs space-y-2">
              <div className="font-bold text-[#111111]">{title}</div>
              <div className="text-[#4A3E2D]">{desc}</div>
              <button
                type="button"
                onClick={() => {
                  setSection('CREATE_CAMPAIGN');
                  setWizardStep(2);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8] font-semibold cursor-pointer"
              >
                Use in Campaign Wizard
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 6. WHATSAPP TEMPLATES */}
      {section === 'TEMPLATES' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => syncProviderTemplates('MSG91').then(() => loadAll()).catch((e) => showToast(e.message, 'warning'))}
              className="px-3.5 py-2 rounded-lg bg-[#111111] text-white text-xs font-semibold cursor-pointer"
            >
              Sync Templates from MSG91
            </button>
          </div>
          <div className="bg-white border border-[#EFE8D8] rounded-xl overflow-hidden shadow-2xs">
            <table className="w-full text-xs">
              <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-left">Template Name</th>
                  <th className="px-3 py-2.5 text-left">Provider</th>
                  <th className="px-3 py-2.5 text-left">Category</th>
                  <th className="px-3 py-2.5 text-left">Approval Status</th>
                  <th className="px-3 py-2.5 text-left">Body</th>
                  <th className="px-3 py-2.5 text-left">Last Synced</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EBD0]">
                {templates.map((t) => (
                  <tr key={t.templateId}>
                    <td className="px-3 py-2.5 font-bold">{t.templateName} ({t.language})</td>
                    <td className="px-3 py-2.5">{t.provider}</td>
                    <td className="px-3 py-2.5 font-semibold">{t.category}</td>
                    <td className="px-3 py-2.5">{t.approvalStatus}</td>
                    <td className="px-3 py-2.5 max-w-md truncate">{t.bodyText}</td>
                    <td className="px-3 py-2.5">{fmtDate(t.lastSyncedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 9. FAILED MESSAGES */}
      {section === 'FAILED_MESSAGES' && dashboard && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl overflow-hidden shadow-2xs">
          <table className="w-full text-xs">
            <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
              <tr>
                <th className="px-3 py-2.5 text-left">Campaign / Order</th>
                <th className="px-3 py-2.5 text-left">Recipient</th>
                <th className="px-3 py-2.5 text-left">Status</th>
                <th className="px-3 py-2.5 text-left">Failure Reason</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5EBD0]">
              {(dashboard.failedMessages?.campaignRecipients || []).map((r: any) => (
                <tr key={r.recipientId}>
                  <td className="px-3 py-2.5 font-bold">{r.campaignId}</td>
                  <td className="px-3 py-2.5">******{String(r.normalizedPhone).slice(-4)}</td>
                  <td className="px-3 py-2.5 text-rose-700 font-semibold">{r.status}</td>
                  <td className="px-3 py-2.5">{r.failureReason || '—'}</td>
                  <td className="px-3 py-2.5 text-right">
                    {r.status === 'FAILED' && (
                      <button
                        type="button"
                        onClick={() => runCampaignAction(r.campaignId, 'retry-failed').then(loadAll).catch((e) => showToast(e.message, 'warning'))}
                        className="px-2.5 py-1 rounded bg-[#D6B66B] text-[#080808] text-[11px] font-semibold cursor-pointer"
                      >
                        Safe Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 11. COST REPORTS */}
      {section === 'COST_REPORTS' && costReport && (
        <div className="space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 font-bold text-amber-900">
            {costReport.label} — Rates are read from active WhatsappRateCard records (MSG91 Titan subscription ₹500/mo, Utility ₹0.115, Marketing ₹0.8631, 18% GST).
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#EFE8D8] rounded-xl p-4">
              <div className="text-[#4A3E2D]">Utility Messages Sent</div>
              <div className="text-2xl font-bold mt-1">{costReport.utilityCount}</div>
            </div>
            <div className="bg-white border border-[#EFE8D8] rounded-xl p-4">
              <div className="text-[#4A3E2D]">Marketing Messages Sent</div>
              <div className="text-2xl font-bold mt-1">{costReport.marketingCount}</div>
            </div>
            <div className="bg-white border border-[#EFE8D8] rounded-xl p-4">
              <div className="text-[#4A3E2D]">Total Estimated Campaign Charges</div>
              <div className="text-2xl font-bold text-[#8F702E] mt-1">₹{Number(costReport.estimatedTotalInr || 0).toFixed(2)}</div>
            </div>
          </div>
        </div>
      )}

      {/* 12. PROVIDER SETTINGS */}
      {section === 'PROVIDER_SETTINGS' && (
        <div className="bg-white border border-[#EFE8D8] rounded-xl p-5 shadow-2xs space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#111111]">MSG91 &amp; Provider Configuration</h3>
              <p className="text-[#4A3E2D]">Credentials are kept strictly server-side (`MSG91_AUTH_KEY`, `MSG91_WHATSAPP_INTEGRATION_ID`, `MSG91_WEBHOOK_SECRET`).</p>
            </div>
            <button
              type="button"
              onClick={() => testMsg91ConnectionApi().then(setConnectionStatus).catch(() => {})}
              className="px-4 py-2 rounded-lg bg-[#111111] text-white font-semibold cursor-pointer"
            >
              Test MSG91 Connection
            </button>
          </div>
          {providerSettings && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FFFDF7] p-4 rounded-xl border border-[#EFE8D8]">
              <div><strong>Active Order Automation Provider:</strong> {providerSettings.activeOrderAutomationProvider}</div>
              <div><strong>MSG91 Configured:</strong> {providerSettings.msg91Configured ? 'Yes' : 'No'}</div>
              <div><strong>MSG91 Integrated Number:</strong> {providerSettings.msg91IntegrationIdMasked}</div>
              <div><strong>Webhook Secret Configured:</strong> {providerSettings.webhookSecretConfigured ? 'Yes' : 'No'}</div>
              <div className="sm:col-span-2"><strong>MSG91 Webhook Endpoint:</strong> <code>{providerSettings.webhookPath}</code></div>
            </div>
          )}
          {connectionStatus && (
            <div className={`p-3 rounded-lg border ${connectionStatus.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
              {connectionStatus.message}
            </div>
          )}

          {/* 3-Channel Exclusive Provider Architecture Status & WAAPI QR Controls */}
          <div className="border-t border-[#EFE8D8] pt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-[#111111]">3-Channel Communication Architecture</h4>
                <p className="text-[11px] text-[#4A3E2D]">
                  SMS OTP (MSG91) · WhatsApp (WAAPI QR) · Email OTP (Hostinger SMTP)
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadProviderHealth()}
                className="px-3 py-1.5 rounded-lg border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-semibold cursor-pointer"
              >
                Refresh Provider Health
              </button>
            </div>

            {providerHealth && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl border border-[#EFE8D8] bg-[#FFFDF7] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#111111]">SMS OTP · MSG91</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${providerHealth.sms?.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
                      {providerHealth.sms?.ok ? 'HEALTHY' : 'PENDING'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4A3E2D]">{providerHealth.sms?.message}</p>
                </div>

                <div className="p-3 rounded-xl border border-[#EFE8D8] bg-[#FFFDF7] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#111111]">WhatsApp · WAAPI QR</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${providerHealth.whatsapp?.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
                      {providerHealth.whatsapp?.state || 'DISCONNECTED'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4A3E2D]">{providerHealth.whatsapp?.message}</p>
                  {providerHealth.whatsapp?.connectedPhone && (
                    <p className="text-[11px] text-[#111111] font-semibold">Number: {providerHealth.whatsapp.connectedPhone}</p>
                  )}
                </div>

                <div className="p-3 rounded-xl border border-[#EFE8D8] bg-[#FFFDF7] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#111111]">Email OTP · Hostinger SMTP</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${providerHealth.email?.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
                      {providerHealth.email?.ok ? 'CONFIGURED' : 'PENDING'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4A3E2D]">{providerHealth.email?.message}</p>
                </div>
              </div>
            )}

            <div className="p-4 rounded-xl border border-[#EFE8D8] bg-white space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setWaapiActionMsg(null);
                    const r = await fetch('/api/whatsapp/waapi/qr', { credentials: 'include' });
                    const j = await r.json().catch(() => ({}));
                    if (r.ok && j.qrDataUrl) {
                      setWaapiQrData(j.qrDataUrl);
                      setWaapiActionMsg('Scan the QR code below using WhatsApp Linked Devices.');
                    } else {
                      setWaapiQrData(null);
                      setWaapiActionMsg(j.error || `WAAPI state: ${j.state || 'unavailable'}`);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#D6B66B] text-[#080808] text-xs font-semibold cursor-pointer"
                >
                  Generate / Show WAAPI QR
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setWaapiActionMsg(null);
                    const r = await fetch('/api/whatsapp/waapi/reconnect', { method: 'POST', credentials: 'include' });
                    const j = await r.json().catch(() => ({}));
                    setWaapiActionMsg(j.message || 'Reconnect triggered.');
                    void loadProviderHealth();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-xs font-semibold cursor-pointer"
                >
                  Reconnect WAAPI Session
                </button>
                <input
                  type="tel"
                  placeholder="Internal test mobile (10 digits)"
                  value={waapiTestPhone}
                  onChange={(e) => setWaapiTestPhone(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[#EFE8D8] text-xs w-52"
                />
                <button
                  type="button"
                  onClick={async () => {
                    setWaapiActionMsg(null);
                    const r = await fetch('/api/whatsapp/waapi/test-send', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({ recipientPhone: waapiTestPhone }),
                    });
                    const j = await r.json().catch(() => ({}));
                    setWaapiActionMsg(j.ok ? `Sent via WAAPI (${j.providerMessageId})` : j.errorMessage || 'Test send failed.');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#EFE8D8] bg-[#FFFDF7] text-xs font-semibold cursor-pointer"
                >
                  Send WAAPI Test
                </button>
              </div>
              {waapiActionMsg && <p className="text-xs font-semibold text-[#111111]">{waapiActionMsg}</p>}
              {waapiQrData && (
                <div className="pt-2">
                  <img src={waapiQrData} alt="WAAPI WhatsApp QR Code" className="w-48 h-48 border border-[#EFE8D8] rounded-lg" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Campaign Detail Modal */}
      {detailModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="relative bg-white border border-[#EFE8D8] rounded-xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="relative px-5 py-4 pr-14 bg-[#111111] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">{detailModal.campaign.name}</h3>
                <p className="text-[11px] text-[#F5EBD0]">{detailModal.campaign.campaignId} · {detailModal.campaign.status}</p>
              </div>
              <button
                type="button"
                onClick={() => exportSanitizedCsv(detailModal.campaign, detailModal.recipients)}
                className="px-3 py-1.5 rounded bg-[#D6B66B] text-[#080808] text-xs font-semibold cursor-pointer"
              >
                Export Sanitized Report
              </button>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                aria-label="Close modal"
                className="absolute top-3.5 right-3.5 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              <table className="w-full text-xs">
                <thead className="bg-[#FFFDF7] text-[#4A3E2D] uppercase text-[10px] font-bold">
                  <tr>
                    <th className="px-3 py-2 text-left">Customer</th>
                    <th className="px-3 py-2 text-left">Phone</th>
                    <th className="px-3 py-2 text-left">Status</th>
                    <th className="px-3 py-2 text-left">Batch / Msg ID</th>
                    <th className="px-3 py-2 text-left">Delivered</th>
                    <th className="px-3 py-2 text-left">Read</th>
                    <th className="px-3 py-2 text-left">Failure</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5EBD0]">
                  {detailModal.recipients.map((r) => (
                    <tr key={r.recipientId}>
                      <td className="px-3 py-2 font-semibold">{r.customerName || r.customerId}</td>
                      <td className="px-3 py-2">******{String(r.normalizedPhone).slice(-4)}</td>
                      <td className="px-3 py-2 font-bold">{r.status}</td>
                      <td className="px-3 py-2 font-mono text-[10px]">{r.providerMessageId || r.providerBatchId || '—'}</td>
                      <td className="px-3 py-2">{fmtDate(r.deliveredAt)}</td>
                      <td className="px-3 py-2">{fmtDate(r.readAt)}</td>
                      <td className="px-3 py-2 text-rose-700">{r.failureReason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
