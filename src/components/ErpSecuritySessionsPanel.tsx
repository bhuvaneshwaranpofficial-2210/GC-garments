import React, { useEffect, useState, useCallback } from 'react';
import { Shield, RefreshCw, Trash2, Monitor, Wifi, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { getAuthHeaders } from '../services/api';

export const ErpSecuritySessionsPanel: React.FC = () => {
  const [sessions, setSessions] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [trustedIpsText, setTrustedIpsText] = useState('');
  const [policy, setPolicy] = useState<any>(null);
  const [actorFilter, setActorFilter] = useState<'ALL' | 'CUSTOMER' | 'ERP_STAFF' | 'COMMERCE_ADMIN'>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingIps, setSavingIps] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (actorFilter !== 'ALL') qs.set('actorType', actorFilter);
      if (search.trim()) qs.set('search', search.trim());
      const [sesRes, ipRes, evtRes] = await Promise.all([
        fetch(`/api/erp/sessions?${qs.toString()}`, { credentials: 'include', headers: getAuthHeaders() }),
        fetch('/api/erp/security/trusted-ips', { credentials: 'include', headers: getAuthHeaders() }),
        fetch('/api/erp/security/events', { credentials: 'include', headers: getAuthHeaders() }),
      ]);
      if (sesRes.ok) {
        const d = await sesRes.json();
        setSessions(Array.isArray(d.sessions) ? d.sessions : []);
        if (d.policy) setPolicy(d.policy);
      }
      if (ipRes.ok) {
        const d = await ipRes.json();
        setTrustedIpsText(Array.isArray(d.ips) ? d.ips.join(', ') : '');
        if (d.policy) setPolicy(d.policy);
      }
      if (evtRes.ok) {
        const d = await evtRes.json();
        setEvents(Array.isArray(d.events) ? d.events : []);
      }
    } finally {
      setLoading(false);
    }
  }, [actorFilter, search]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRevokeOne = async (sessionId: string) => {
    const res = await fetch(`/api/erp/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      setStatusMsg(`Revoked session ${sessionId}.`);
      loadAll();
    }
  };

  const handleRevokeActorAll = async (actorType: string, actorId: string) => {
    const res = await fetch('/api/erp/sessions/revoke-actor', {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ actorType, actorId }),
    });
    if (res.ok) {
      const d = await res.json();
      setStatusMsg(`Revoked ${d.revokedCount || 0} active session(s) for ${actorId}.`);
      loadAll();
    }
  };

  const handleSaveTrustedIps = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingIps(true);
    setStatusMsg(null);
    const res = await fetch('/api/erp/security/trusted-ips', {
      method: 'PUT',
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ ipsText: trustedIpsText }),
    });
    setSavingIps(false);
    if (res.ok) {
      setStatusMsg('Trusted shop counter IP ranges saved cleanly.');
      loadAll();
    }
  };

  return (
    <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#D7D1C9]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-[8px] bg-[#2B211E] text-white flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-black text-[#2B211E]">Security, Persistent Sessions &amp; Trusted Counter IPs</h2>
            <p className="text-xs text-[#706862]">
              {policy
                ? `Access: ${policy.accessMinutes}m · Customers: ${policy.customerDays}d · Shop Counter: ${policy.trustedCounterDays}d · Remote Staff: ${policy.remoteStaffDays}d`
                : 'Manage active logins across Customers, ERP Staff, and Commerce Admins'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="h-9 px-3.5 rounded-[8px] bg-[#F0EFEB] hover:bg-[#D7D1C9] border border-[#D7D1C9] text-xs font-bold text-[#2B211E] flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-[8px] bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Trusted Counter IP Configuration */}
      <form onSubmit={handleSaveTrustedIps} className="bg-[#F0EFEB] border border-[#D7D1C9] rounded-[10px] p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-black uppercase text-[#2B211E]">
          <Wifi className="w-4 h-4 text-[#3B2B25]" />
          <span>Trusted Shop Counter IP / Prefixes (Comma-separated; supports prefix like 192.168.1.*)</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={trustedIpsText}
            onChange={(e) => setTrustedIpsText(e.target.value)}
            placeholder="e.g. 127.0.0.1, ::1, 192.168.1.*"
            className="flex-1 h-10 px-3 rounded-[8px] border border-[#D7D1C9] bg-white text-xs font-semibold text-[#2B211E]"
          />
          <button
            type="submit"
            disabled={savingIps}
            className="h-10 px-4 rounded-[8px] bg-[#2B211E] hover:bg-[#3B2B25] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {savingIps ? 'Saving...' : 'Save Counter IPs'}
          </button>
        </div>
      </form>

      {/* Active Sessions Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'ERP_STAFF', 'COMMERCE_ADMIN', 'CUSTOMER'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActorFilter(t)}
              className={`h-8 px-3 rounded-[8px] text-xs font-bold cursor-pointer ${
                actorFilter === t ? 'bg-[#2B211E] text-white' : 'bg-[#F0EFEB] border border-[#D7D1C9] text-[#2B211E]'
              }`}
            >
              {t === 'ALL' ? 'All Domains' : t.replace('_', ' ')}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search actor ID, device, IP..."
          className="h-9 px-3 rounded-[8px] border border-[#D7D1C9] text-xs w-full sm:w-64"
        />
      </div>

      {/* Sessions Table */}
      <div className="overflow-x-auto border border-[#D7D1C9] rounded-[10px]">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F0EFEB] text-[#706862] uppercase border-b border-[#D7D1C9]">
            <tr>
              <th className="py-2.5 px-3">Domain / Actor</th>
              <th className="py-2.5 px-3">Device &amp; Browser</th>
              <th className="py-2.5 px-3">IP History</th>
              <th className="py-2.5 px-3">Last Active / Expiry</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D7D1C9]">
            {sessions.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-[#706862]">No active persistent sessions found.</td>
              </tr>
            ) : (
              sessions.map((s) => (
                <tr key={s.sessionId} className="hover:bg-[#F0EFEB]/70">
                  <td className="py-2.5 px-3">
                    <span className="inline-block px-2 py-0.5 rounded-[6px] bg-[#E6E3DD] text-[#2B211E] font-bold text-[10px] mr-1.5">
                      {s.actorType}
                    </span>
                    <strong className="text-[#2B211E]">{s.actorId}</strong>
                    {s.isCurrent && (
                      <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded-[6px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                        Current
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-1.5 font-semibold text-[#2B211E]">
                      <Monitor className="w-3.5 h-3.5 text-[#706862]" />
                      <span>{s.deviceLabel}</span>
                    </div>
                    {s.isTrustedCounter && (
                      <span className="text-[10px] font-bold text-emerald-700">Trusted Shop Counter</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-[#706862] tabular-nums">
                    <div>Last: {s.lastIp || '—'}</div>
                    <div className="text-[10px]">First: {s.firstIp || '—'}</div>
                  </td>
                  <td className="py-2.5 px-3 text-[#706862] tabular-nums">
                    <div>Active: {new Date(s.lastActiveAt).toLocaleString('en-IN')}</div>
                    <div className="text-[10px]">Expires: {new Date(s.expiresAt).toLocaleDateString('en-IN')}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleRevokeOne(s.sessionId)}
                      className="px-2.5 py-1 rounded-[8px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Revoke</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRevokeActorAll(s.actorType, s.actorId)}
                      className="px-2.5 py-1 rounded-[8px] border border-[#D7D1C9] bg-white hover:bg-[#F0EFEB] text-[#2B211E] font-bold cursor-pointer"
                    >
                      Revoke All
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Security Event Feed */}
      {events.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[#D7D1C9]">
          <h3 className="text-xs font-black uppercase text-[#706862] flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>Recent Security Events ({events.length})</span>
          </h3>
          <div className="max-h-48 overflow-y-auto divide-y divide-[#D7D1C9] border border-[#D7D1C9] rounded-[10px]">
            {events.slice(0, 15).map((ev) => (
              <div key={String(ev.id)} className="px-3 py-2 text-xs flex items-center justify-between gap-2 bg-white">
                <div>
                  <span className="font-bold text-[#2B211E] mr-2">{ev.action}</span>
                  <span className="text-[#706862]">{ev.actorName} ({ev.actorRole})</span>
                </div>
                <span className="text-[11px] text-[#706862] tabular-nums">
                  {new Date(ev.createdAt).toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
