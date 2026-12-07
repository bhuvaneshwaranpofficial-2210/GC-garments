import { getAuthHeaders } from './api';

export async function fetchCampaignDashboard() {
  const res = await fetch('/api/whatsapp/campaigns/dashboard', {
    headers: getAuthHeaders(),
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to load dashboard');
  return data;
}

export async function previewCampaignCustomers(criteria: Record<string, any>) {
  const res = await fetch('/api/whatsapp/campaigns/customers/preview', {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(criteria),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to preview customers');
  return data;
}

export async function previewCsvContacts(csvText: string, category: 'UTILITY' | 'MARKETING') {
  const res = await fetch('/api/whatsapp/campaigns/csv/preview', {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ csvText, category }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to parse CSV');
  return data;
}

export async function syncProviderTemplates(provider = 'MSG91') {
  const res = await fetch('/api/whatsapp/campaigns/templates/sync', {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ provider }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to sync templates');
  return data;
}

export async function validateCampaignTemplate(payload: Record<string, any>) {
  const res = await fetch('/api/whatsapp/campaigns/templates/validate', {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function estimateCampaignCostApi(payload: {
  provider: string;
  category: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
  recipientCount: number;
}) {
  const res = await fetch('/api/whatsapp/campaigns/estimate', {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to estimate cost');
  return data;
}

export async function createCampaignApi(payload: Record<string, any>) {
  const res = await fetch('/api/whatsapp/campaigns', {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to create campaign');
  return data;
}

export async function fetchCampaignDetail(campaignId: string) {
  const res = await fetch(`/api/whatsapp/campaigns/${encodeURIComponent(campaignId)}`, {
    headers: getAuthHeaders(),
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to load campaign detail');
  return data;
}

export async function runCampaignAction(
  campaignId: string,
  action: 'approve' | 'send' | 'pause' | 'resume' | 'cancel' | 'retry-failed',
  body?: Record<string, any>
) {
  const res = await fetch(`/api/whatsapp/campaigns/${encodeURIComponent(campaignId)}/${action}`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(body || {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `Failed to ${action} campaign`);
  return data;
}

export async function fetchCostReportApi() {
  const res = await fetch('/api/whatsapp/campaigns/cost-report', {
    headers: getAuthHeaders(),
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to load cost report');
  return data;
}

export async function fetchProviderSettingsApi() {
  const res = await fetch('/api/whatsapp/campaigns/provider-settings', {
    headers: getAuthHeaders(),
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to load provider settings');
  return data;
}

export async function testMsg91ConnectionApi() {
  const res = await fetch('/api/whatsapp/campaigns/provider-settings/test', {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
  });
  return res.json();
}
