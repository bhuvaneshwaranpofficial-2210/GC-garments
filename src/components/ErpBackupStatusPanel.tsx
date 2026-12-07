import React, { useState, useEffect, useCallback } from 'react';
import { HardDrive, ShieldCheck, RefreshCw, Play, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { getAuthHeaders } from '../services/api';

export const ErpBackupStatusPanel: React.FC = () => {
  const [statusData, setStatusData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/erp/backups/status', {
        credentials: 'include',
        headers: getAuthHeaders(),
        cache: 'no-store',
      });
      if (res.ok) setStatusData(await res.json());
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleRunBackup = async () => {
    setRunning(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/erp/backups/run', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok) {
        setFeedback({
          type: 'ok',
          text: `Backup ${d.run.backupId} completed and passed SHA-256 + JSON integrity verification (${d.run.mediaFileCount} media files).`,
        });
        await loadStatus();
      } else {
        setFeedback({ type: 'err', text: d.error || 'Backup run failed.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error triggering automated backup.' });
    } finally {
      setRunning(false);
    }
  };

  const handleVerify = async (backupId: string) => {
    setVerifyingId(backupId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/erp/backups/${encodeURIComponent(backupId)}/verify`, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok) {
        setFeedback({
          type: 'ok',
          text: `Verified ${d.backupId}: ${d.checkedFiles} file checksum(s) & snapshot schema valid.`,
        });
        await loadStatus();
      } else {
        setFeedback({ type: 'err', text: d.error || 'Integrity check failed.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error verifying backup.' });
    } finally {
      setVerifyingId(null);
    }
  };

  const history: any[] = Array.isArray(statusData?.history) ? statusData.history : [];
  const lastRun = statusData?.lastRun;

  return (
    <div className="bg-white rounded-[10px] border border-[#D7D1C9] p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D7D1C9] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[8px] bg-[#2B211E] text-white flex items-center justify-center">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-[#2B211E]">
              Automated Backups &amp; Recovery Verification
            </h3>
            <p className="text-xs text-[#706862]">
              Daily scheduled MariaDB snapshot + private media archive stored in private non-public storage
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadStatus()}
            className="h-9 px-3 rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB] hover:bg-[#E6E3DD] text-xs font-bold text-[#2B211E] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunBackup()}
            className="h-9 px-4 rounded-[8px] bg-[#2B211E] hover:bg-[#3B2B25] disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>Run Verified Backup Now</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-[8px] border px-4 py-2.5 text-xs font-bold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {lastRun ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F0EFEB] border border-[#D7D1C9] rounded-[8px] p-3.5 text-xs">
          <div>
            <span className="text-[#706862] block">Last Backup ID</span>
            <strong className="font-mono text-[#2B211E]">{lastRun.backupId}</strong>
          </div>
          <div>
            <span className="text-[#706862] block">Integrity Status</span>
            <strong className={lastRun.verified ? 'text-emerald-700' : 'text-red-700'}>
              {lastRun.verified ? 'VERIFIED' : 'FAILED'}
            </strong>
          </div>
          <div>
            <span className="text-[#706862] block">Size / Media</span>
            <strong className="text-[#2B211E]">
              {Math.round(Number(lastRun.totalBytes || 0) / 1024)} KB · {lastRun.mediaFileCount} files
            </strong>
          </div>
          <div>
            <span className="text-[#706862] block">Completed</span>
            <strong className="text-[#2B211E]">{new Date(lastRun.createdAt).toLocaleString()}</strong>
          </div>
        </div>
      ) : (
        <p className="text-xs text-[#706862]">No verified backup run recorded yet. Click "Run Verified Backup Now" to create the first snapshot.</p>
      )}

      {history.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-black uppercase text-[#706862]">Recent Backup Snapshots</h4>
          <div className="divide-y divide-[#D7D1C9] border border-[#D7D1C9] rounded-[8px] max-h-48 overflow-y-auto text-xs">
            {history.slice(0, 8).map((item: any) => (
              <div key={item.backupId} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-[#2B211E]">{item.backupId}</span>
                  <span className="ml-2 text-[#706862]">
                    {item.source} · {Math.round(Number(item.totalBytes || 0) / 1024)} KB · {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-[6px] text-[10px] font-black ${
                      item.verified ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {item.verified ? 'VERIFIED' : 'FAILED'}
                  </span>
                  <button
                    type="button"
                    disabled={verifyingId === item.backupId}
                    onClick={() => void handleVerify(item.backupId)}
                    className="px-2.5 py-1 rounded-[6px] border border-[#D7D1C9] bg-[#F0EFEB] hover:bg-[#E6E3DD] text-[11px] font-bold text-[#2B211E] flex items-center gap-1 cursor-pointer"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>{verifyingId === item.backupId ? 'Checking...' : 'Verify'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
