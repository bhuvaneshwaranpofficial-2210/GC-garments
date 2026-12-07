import React, { useState, useEffect } from 'react';
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle2, Download, X, Loader2, History } from 'lucide-react';

interface CustomerBulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: () => void;
}

interface PreviewRow {
  rowNumber: number;
  status: 'VALID' | 'WARNING' | 'ERROR' | 'DUPLICATE';
  code: string;
  message: string;
  matchedCustomerId?: string;
  data: {
    customerId?: string;
    oldRNo: string;
    customerName: string;
    primaryPhone: string;
    secondaryPhone: string;
    areaLocation: string;
    city: string;
  };
}

interface PreviewResponse {
  ok: boolean;
  summary: {
    totalRows: number;
    validCount: number;
    warningCount: number;
    duplicateCount: number;
    errorCount: number;
    importableCount: number;
  };
  rows: PreviewRow[];
  errorReportCsv: string;
}

export const CustomerBulkImportModal: React.FC<CustomerBulkImportModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
}) => {
  const [fileName, setFileName] = useState('');
  const [fileFormat, setFileFormat] = useState<'csv' | 'xlsx'>('csv');
  const [payloadData, setPayloadData] = useState<{ csvText?: string; base64Data?: string }>({});
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [allowWarnings, setAllowWarnings] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [commitMessage, setCommitMessage] = useState<string | null>(null);

  const getAuthHeaders = (): HeadersInit => {
    const token = localStorage.getItem('giriraj_staff_token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setCommitMessage(null);
    fetch('/api/customers/import/history', {
      headers: getAuthHeaders(),
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.history)) setHistory(d.history);
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setCommitMessage(null);
    setPreview(null);
    setFileName(file.name);

    const isXlsx = file.name.toLowerCase().endsWith('.xlsx');
    setFileFormat(isXlsx ? 'xlsx' : 'csv');

    setIsLoading(true);
    try {
      let bodyPayload: any = { fileName: file.name, format: isXlsx ? 'xlsx' : 'csv' };
      if (isXlsx) {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const base64Data = btoa(binary);
        bodyPayload.base64Data = base64Data;
        setPayloadData({ base64Data });
      } else {
        const csvText = await file.text();
        bodyPayload.csvText = csvText;
        setPayloadData({ csvText });
      }

      const res = await fetch('/api/customers/import/preview', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(bodyPayload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Failed to parse uploaded file.');
      } else {
        setPreview(json);
      }
    } catch {
      setErrorMsg('Failed to read or preview uploaded file.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCommit = async () => {
    if (!preview || preview.summary.importableCount === 0) return;
    setIsCommitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/customers/import/commit', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          fileName,
          format: fileFormat,
          allowWarnings,
          ...payloadData,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Failed to import customer rows.');
      } else {
        setCommitMessage(
          `Successfully imported ${json.importedCount} customer(s). Skipped ${json.entry?.skippedCount ?? 0} conflict/error rows.`
        );
        if (json.entry) {
          setHistory((prev) => [json.entry, ...prev].slice(0, 10));
        }
        onImportSuccess();
      }
    } catch {
      setErrorMsg('Network error during bulk customer commit.');
    } finally {
      setIsCommitting(false);
    }
  };

  const downloadCsvContent = (csv: string, name: string) => {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadSampleTemplate = () => {
    const sample = [
      'Customer Name,Primary Phone,Secondary Phone,Old R.No,Customer ID,Area Location,City,Pin Code,Full Address',
      'Abirami M,9876543210,,BA001,,R.S. Puram,Coimbatore,641002,"12 Cross Cut Road, R.S. Puram, Coimbatore"',
    ].join('\n');
    downloadCsvContent(sample, 'giriraj-customer-import-template.csv');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-[12px] max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#D7D1C9] p-6 space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-[#D7D1C9]">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-6 h-6 text-[#2B211E]" />
            <div>
              <h2 className="text-xl font-black text-[#2B211E]">Bulk Customer Import (Excel / CSV)</h2>
              <p className="text-xs text-[#706862]">
                Supports missing register entries (e.g. BA* Blouse series), Old R.No mapping, and dry-run duplicate protection.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-[8px] hover:bg-[#E6E3DD] text-[#706862] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F0EFEB] border border-[#D7D1C9] rounded-[10px] p-4">
          <div className="flex items-center gap-3 flex-wrap">
            <label className="px-4 py-2.5 rounded-[8px] bg-[#2B211E] hover:bg-[#3B2B25] text-white text-xs font-bold flex items-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{fileName ? `Replace: ${fileName}` : 'Upload .xlsx or .csv'}</span>
              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={handleFilePick}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={downloadSampleTemplate}
              className="px-3.5 py-2.5 rounded-[8px] border border-[#D7D1C9] bg-white hover:bg-[#F0EFEB] text-[#2B211E] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Sample Template CSV</span>
            </button>
          </div>
          {isLoading && (
            <div className="flex items-center gap-2 text-xs font-bold text-[#2B211E]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Analyzing file & checking MariaDB duplicates...</span>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="rounded-[8px] border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {commitMessage && (
          <div className="rounded-[8px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{commitMessage}</span>
          </div>
        )}

        {preview && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB] p-3">
                <span className="text-[11px] font-bold text-[#706862] block">Total Rows</span>
                <strong className="text-lg font-black text-[#2B211E]">{preview.summary.totalRows}</strong>
              </div>
              <div className="rounded-[8px] border border-emerald-200 bg-emerald-50 p-3">
                <span className="text-[11px] font-bold text-emerald-700 block">Valid Ready</span>
                <strong className="text-lg font-black text-emerald-800">{preview.summary.validCount}</strong>
              </div>
              <div className="rounded-[8px] border border-amber-200 bg-amber-50 p-3">
                <span className="text-[11px] font-bold text-amber-800 block">Name Warnings</span>
                <strong className="text-lg font-black text-amber-900">{preview.summary.warningCount}</strong>
              </div>
              <div className="rounded-[8px] border border-orange-200 bg-orange-50 p-3">
                <span className="text-[11px] font-bold text-orange-700 block">Duplicates Skipped</span>
                <strong className="text-lg font-black text-orange-800">{preview.summary.duplicateCount}</strong>
              </div>
              <div className="rounded-[8px] border border-red-200 bg-red-50 p-3">
                <span className="text-[11px] font-bold text-red-700 block">Errors</span>
                <strong className="text-lg font-black text-red-800">{preview.summary.errorCount}</strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs font-bold text-[#2B211E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowWarnings}
                  onChange={(e) => setAllowWarnings(e.target.checked)}
                />
                <span>Include same-name / different-phone warnings in import</span>
              </label>

              <div className="flex items-center gap-2">
                {preview.errorReportCsv && (
                  <button
                    type="button"
                    onClick={() => downloadCsvContent(preview.errorReportCsv, `import-issues-${Date.now()}.csv`)}
                    className="px-3.5 py-2 rounded-[8px] border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Issues CSV</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isCommitting || preview.summary.importableCount === 0 || Boolean(commitMessage)}
                  onClick={handleCommit}
                  className="px-4 py-2 rounded-[8px] bg-[#2B211E] hover:bg-[#3B2B25] disabled:opacity-40 text-white text-xs font-black flex items-center gap-2 cursor-pointer"
                >
                  {isCommitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    Commit {allowWarnings ? preview.summary.validCount + preview.summary.warningCount : preview.summary.validCount} Valid Rows
                  </span>
                </button>
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto border border-[#D7D1C9] rounded-[8px]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F0EFEB] border-b border-[#D7D1C9] text-[#706862] uppercase">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Old R.No</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Phone</th>
                    <th className="px-3 py-2">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D7D1C9]">
                  {preview.rows.slice(0, 120).map((r) => (
                    <tr key={r.rowNumber} className="hover:bg-[#F0EFEB]">
                      <td className="px-3 py-2 font-mono">{r.rowNumber}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`px-2 py-0.5 rounded-[6px] font-bold text-[10px] ${
                            r.status === 'VALID'
                              ? 'bg-emerald-50 text-emerald-700'
                              : r.status === 'WARNING'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-bold">{r.data.oldRNo || '—'}</td>
                      <td className="px-3 py-2 font-semibold text-[#2B211E]">{r.data.customerName}</td>
                      <td className="px-3 py-2">{r.data.primaryPhone}</td>
                      <td className="px-3 py-2 text-[#706862]">{r.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {history.length > 0 && (
          <div className="pt-2 border-t border-[#D7D1C9]">
            <h3 className="text-xs font-black uppercase text-[#706862] flex items-center gap-1.5 mb-2">
              <History className="w-3.5 h-3.5" />
              <span>Recent Import Runs</span>
            </h3>
            <div className="space-y-1.5 max-h-32 overflow-y-auto text-xs">
              {history.slice(0, 5).map((h: any) => (
                <div key={h.id} className="flex items-center justify-between bg-[#F0EFEB] px-3 py-2 rounded-[8px] border border-[#D7D1C9]">
                  <span className="font-bold text-[#2B211E]">{h.fileName}</span>
                  <span className="text-[#706862]">
                    Imported {h.importedCount} · Skipped {h.skippedCount} · {new Date(h.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
