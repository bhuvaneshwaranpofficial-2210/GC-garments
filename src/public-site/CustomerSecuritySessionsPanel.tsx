import React, { useEffect, useState, useCallback } from 'react';
import { Monitor, Shield, Trash2 } from 'lucide-react';

export const CustomerSecuritySessionsPanel: React.FC<{ onSignedOutAll?: () => void }> = ({
  onSignedOutAll,
}) => {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/customer/sessions', { credentials: 'include' });
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d.sessions)) setSessions(d.sessions);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleRevoke = async (sessionId: string) => {
    const res = await fetch(`/api/customer/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setMsg('Session signed out.');
      loadSessions();
    }
  };

  const handleRevokeOthers = async (keepCurrent: boolean) => {
    const res = await fetch('/api/customer/sessions/revoke-all', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keepCurrent }),
    });
    if (res.ok) {
      if (!keepCurrent && onSignedOutAll) onSignedOutAll();
      else {
        setMsg('Signed out all other devices.');
        loadSessions();
      }
    }
  };

  return (
    <div className="bg-white rounded-[8px] border border-[#D7D1C9] p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#2B211E]" />
          <div>
            <h2 className="font-luxury-serif text-xl font-bold text-[#282321]">Active Sessions &amp; Trusted Devices</h2>
            <p className="text-xs text-[#706862]">Your login remains saved securely so you do not need to re-enter passwords each visit.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => handleRevokeOthers(true)}
          className="px-4 py-2 rounded-[6px] border border-[#D7D1C9] hover:border-[#2B211E] text-xs font-semibold text-[#282321] cursor-pointer"
        >
          Sign Out Other Devices
        </button>
      </div>

      {msg && <p className="text-xs font-semibold text-[#2B211E]">{msg}</p>}

      {loading ? (
        <p className="text-xs text-[#706862]">Loading active sessions...</p>
      ) : sessions.length === 0 ? (
        <p className="text-xs text-[#706862]">No active saved device sessions found.</p>
      ) : (
        <div className="space-y-2.5">
          {sessions.map((s) => (
            <div
              key={s.sessionId}
              className="p-4 rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB]/60 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-start gap-2.5">
                <Monitor className="w-4 h-4 text-[#2B211E] mt-0.5 shrink-0" />
                <div>
                  <p className="font-bold text-[#282321]">
                    {s.deviceLabel || 'Web Browser'}
                    {s.isCurrent && (
                      <span className="ml-2 px-2 py-0.5 rounded-[5px] bg-[#2B211E] text-white text-[10px] font-semibold">
                        Current Device
                      </span>
                    )}
                  </p>
                  <p className="text-[#706862] mt-0.5">
                    IP: {s.lastIp || s.firstIp || '—'} · Signed in: {new Date(s.createdAt).toLocaleDateString('en-IN')} · Last active: {new Date(s.lastActiveAt).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
              {!s.isCurrent && (
                <button
                  type="button"
                  onClick={() => handleRevoke(s.sessionId)}
                  className="px-3 py-1.5 rounded-[6px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Revoke</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
