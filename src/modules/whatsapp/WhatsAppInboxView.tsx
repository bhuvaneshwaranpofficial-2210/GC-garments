import React, { useCallback, useEffect, useState } from 'react';
import {
  MessageSquare,
  Search,
  RefreshCw,
  Send,
  Lock,
  AlertTriangle,
  CheckCheck,
  Check,
  UserPlus,
  ShieldAlert,
  StickyNote,
  Paperclip,
  FileText,
  Clock,
} from 'lucide-react';
import { getAuthHeaders } from '../../services/api';

type InboxFilter =
  | 'all'
  | 'unread'
  | 'open'
  | 'assigned_to_me'
  | 'unassigned'
  | 'waiting'
  | 'resolved';

const FILTERS: Array<{ id: InboxFilter; label: string }> = [
  { id: 'all', label: 'All Conversations' },
  { id: 'unread', label: 'Unread' },
  { id: 'open', label: 'Open' },
  { id: 'assigned_to_me', label: 'Assigned to me' },
  { id: 'unassigned', label: 'Unassigned' },
  { id: 'waiting', label: 'Waiting for customer' },
  { id: 'resolved', label: 'Resolved' },
];

export const WhatsAppInboxView: React.FC<{ currentUser?: { userId?: string; fullName?: string; username?: string } }> = ({
  currentUser,
}) => {
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [search, setSearch] = useState('');
  const [conversations, setConversations] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [composerMode, setComposerMode] = useState<'TEXT' | 'TEMPLATE' | 'IMAGE' | 'DOCUMENT' | 'INTERNAL_NOTE'>('TEXT');
  const [replyText, setReplyText] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');

  const loadConversations = useCallback(async () => {
    setLoadingList(true);
    try {
      const qs = new URLSearchParams({ filter, ...(search.trim() ? { search: search.trim() } : {}) });
      const res = await fetch(`/api/erp/whatsapp/inbox/conversations?${qs.toString()}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const d = await res.json();
        const rows = Array.isArray(d.conversations) ? d.conversations : [];
        setConversations(rows);
        if (!selectedId && rows.length > 0) {
          setSelectedId(rows[0].conversationId);
        }
      }
    } finally {
      setLoadingList(false);
    }
  }, [filter, search, selectedId]);

  const loadDetail = useCallback(async (convId: string) => {
    const res = await fetch(`/api/erp/whatsapp/inbox/conversations/${encodeURIComponent(convId)}`, {
      credentials: 'include',
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      const d = await res.json();
      setDetail(d);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, loadDetail]);

  useEffect(() => {
    fetch('/api/erp/whatsapp/status', {
      credentials: 'include',
      headers: getAuthHeaders(),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.templates)) {
          setTemplates(d.templates);
          if (d.templates[0]?.templateName) setSelectedTemplate(d.templates[0].templateName);
        }
      })
      .catch(() => null);
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setErrorBanner(null);
    setSending(true);
    try {
      const res = await fetch(`/api/erp/whatsapp/inbox/conversations/${encodeURIComponent(selectedId)}/reply`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          mode: composerMode,
          text: replyText,
          templateName: composerMode === 'TEMPLATE' ? selectedTemplate : undefined,
          mediaUrl: composerMode === 'IMAGE' || composerMode === 'DOCUMENT' ? mediaUrl : undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setErrorBanner(d.error || 'Failed to dispatch reply');
      } else {
        setReplyText('');
        setMediaUrl('');
        await Promise.all([loadDetail(selectedId), loadConversations()]);
      }
    } finally {
      setSending(false);
    }
  };

  const handlePatchConversation = async (patch: Record<string, any>) => {
    if (!selectedId) return;
    setErrorBanner(null);
    const res = await fetch(`/api/erp/whatsapp/inbox/conversations/${encodeURIComponent(selectedId)}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(patch),
    });
    const d = await res.json();
    if (!res.ok) {
      setErrorBanner(d.error || 'Update blocked by policy');
    } else {
      await Promise.all([loadDetail(selectedId), loadConversations()]);
    }
  };

  const activeConv = detail?.conversation || null;
  const messages: any[] = Array.isArray(detail?.messages) ? detail.messages : [];
  const orders: any[] = Array.isArray(detail?.associatedOrders) ? detail.associatedOrders : [];
  const windowOpen = Boolean(activeConv?.serviceWindowOpen);

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="bg-white rounded-[10px] border border-[#D7D1C9] shadow-2xs overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[720px]">
        {/* LEFT PANEL: Filters */}
        <div className="lg:col-span-2 border-b lg:border-b-0 lg:border-r border-[#D7D1C9] bg-[#F0EFEB] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#2B211E] flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4" />
              <span>Support Inbox</span>
            </h2>
            <button
              type="button"
              onClick={loadConversations}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white hover:bg-[#F0EFEB] cursor-pointer"
              title="Refresh conversations"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <div className="flex flex-col gap-1">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`text-left px-3 py-2 rounded-[6px] text-xs font-semibold cursor-pointer ${
                  filter === f.id
                    ? 'bg-[#2B211E] text-white'
                    : 'text-[#334155] hover:bg-white hover:border-[#D7D1C9]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* MIDDLE PANEL: Conversation List */}
        <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#D7D1C9] flex flex-col">
          <div className="p-3 border-b border-[#D7D1C9]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#706862] absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search customer or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-xs rounded-[6px] border border-[#CBD5E1] bg-[#F0EFEB] focus:bg-white outline-none"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#D7D1C9]">
            {conversations.map((conv) => (
              <button
                key={conv.conversationId}
                type="button"
                onClick={() => setSelectedId(conv.conversationId)}
                className={`w-full text-left p-3.5 hover:bg-[#F0EFEB] flex flex-col gap-1 cursor-pointer ${
                  selectedId === conv.conversationId ? 'bg-[#EFF6FF] border-l-4 border-l-[#2B211E]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs font-bold text-[#2B211E] truncate">
                    {conv.customerName || 'Guest'}
                  </strong>
                  {conv.unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                      {conv.unreadCount}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono text-[#706862]">+{conv.normalizedPhone}</span>
                <p className="text-xs text-[#334155] truncate">{conv.lastMessagePreview || 'No messages yet'}</p>
                <div className="flex items-center justify-between text-[10px] text-[#706862] mt-1">
                  <span className="px-1.5 py-0.5 rounded bg-[#E6E3DD] font-semibold text-[#334155]">
                    {conv.status}
                  </span>
                  <span>{conv.assignedStaffName || conv.assignedTeam || 'Unassigned'}</span>
                </div>
              </button>
            ))}
            {conversations.length === 0 && (
              <div className="p-6 text-center text-xs text-[#706862]">
                No WhatsApp conversations match this filter.
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Thread, Profile Summary & Composer */}
        <div className="lg:col-span-7 flex flex-col bg-white">
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#706862]">
              <MessageSquare className="w-10 h-10 mb-2 opacity-30" />
              <p className="text-sm font-semibold text-[#2B211E]">Select a customer conversation</p>
              <p className="text-xs mt-1 max-w-sm">
                Inbound Meta Cloud API customer messages and delivery receipts appear here with 24-hour customer service window controls.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="p-4 border-b border-[#D7D1C9] flex flex-wrap items-center justify-between gap-3 bg-[#F0EFEB]">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[#2B211E]">{activeConv.customerName}</h3>
                    <span className="text-xs font-mono text-[#706862]">+{activeConv.normalizedPhone}</span>
                    {activeConv.humanHandoffPending && (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px] font-bold">
                        Human Handoff Pending
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold ${
                        windowOpen ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {windowOpen ? '24h Customer Service Window Open' : '24h Window Closed — Use Approved Template'}
                    </span>
                    <span className="text-[#706862]">Team: {activeConv.assignedTeam}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      handlePatchConversation({
                        assignedStaffId: currentUser?.userId || 'STAFF',
                        assignedStaffName: currentUser?.fullName || currentUser?.username || 'Me',
                      })
                    }
                    className="px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white hover:bg-[#F0EFEB] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Assign to Me</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePatchConversation({ escalateToManager: true })}
                    className="px-2.5 py-1.5 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Escalate</span>
                  </button>
                  {activeConv.status !== 'RESOLVED' ? (
                    <button
                      type="button"
                      onClick={() =>
                        handlePatchConversation({
                          status: 'RESOLVED',
                          clearHumanHandoff: !activeConv.humanHandoffPending ? true : false,
                        })
                      }
                      className="px-2.5 py-1.5 rounded bg-[#2B211E] text-white text-xs font-semibold cursor-pointer"
                    >
                      Resolve
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePatchConversation({ status: 'OPEN' })}
                      className="px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-xs font-semibold cursor-pointer"
                    >
                      Reopen
                    </button>
                  )}
                </div>
              </div>

              {errorBanner && (
                <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-xs text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorBanner}</span>
                </div>
              )}

              {/* Thread + Profile Grid */}
              <div className="flex-1 grid grid-cols-1 xl:grid-cols-3 min-h-[380px] overflow-hidden">
                <div className="xl:col-span-2 p-4 overflow-y-auto space-y-3 bg-[#F0EFEB]/50 max-h-[430px]">
                  {messages.map((m) => {
                    if (m.isInternalNote || m.direction === 'INTERNAL_NOTE') {
                      return (
                        <div
                          key={m.messageId}
                          className="mx-auto max-w-md p-2.5 rounded-[8px] bg-amber-50 border border-amber-200 text-xs text-amber-950"
                        >
                          <div className="flex items-center gap-1 font-bold text-[10px] uppercase text-amber-800 mb-0.5">
                            <Lock className="w-3 h-3" />
                            <span>Internal Staff Note ({m.senderStaffName || 'Staff'}) — Not Sent to Customer</span>
                          </div>
                          <p className="whitespace-pre-line">{m.body}</p>
                        </div>
                      );
                    }
                    const isOutbound = m.direction === 'OUTBOUND';
                    return (
                      <div key={m.messageId} className={`flex ${isOutbound ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[82%] rounded-[10px] px-3.5 py-2.5 text-xs shadow-2xs ${
                            isOutbound
                              ? 'bg-[#2B211E] text-white'
                              : 'bg-white border border-[#D7D1C9] text-[#2B211E]'
                          }`}
                        >
                          {m.templateName && (
                            <span className="block text-[10px] uppercase opacity-75 font-mono mb-1">
                              Template: {m.templateName}
                            </span>
                          )}
                          <p className="whitespace-pre-line">{m.body}</p>
                          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-75">
                            <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            {isOutbound &&
                              (m.deliveryStatus === 'READ' ? (
                                <CheckCheck className="w-3 h-3 text-sky-400" />
                              ) : m.deliveryStatus === 'DELIVERED' ? (
                                <CheckCheck className="w-3 h-3" />
                              ) : (
                                <Check className="w-3 h-3" />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Right Mini Summary: Customer Profile & Orders */}
                <div className="border-t xl:border-t-0 xl:border-l border-[#D7D1C9] p-4 bg-white overflow-y-auto max-h-[430px] flex flex-col gap-3">
                  <div>
                    <h4 className="text-xs font-bold uppercase text-[#706862]">Customer Record</h4>
                    <p className="text-xs font-semibold text-[#2B211E] mt-1">
                      {detail?.customerSummary?.customerName || activeConv.customerName}
                    </p>
                    <p className="text-[11px] font-mono text-[#706862]">+{activeConv.normalizedPhone}</p>
                    {detail?.customerSummary?.oldRNo && (
                      <p className="text-[11px] text-[#706862]">Reg #: {detail.customerSummary.oldRNo}</p>
                    )}
                  </div>
                  <div className="border-t border-[#D7D1C9] pt-3">
                    <h4 className="text-xs font-bold uppercase text-[#706862] mb-2">
                      Associated GCG Orders
                    </h4>
                    {!detail?.orderAccessGranted ? (
                      <p className="text-[11px] text-[#706862]">
                        Order &amp; financial records require Front Desk / Manager permissions.
                      </p>
                    ) : orders.length === 0 ? (
                      <p className="text-[11px] text-[#706862]">
                        No verified customer record linked yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {orders.map((ord) => (
                          <div key={ord.id} className="p-2 rounded border border-[#D7D1C9] bg-[#F0EFEB] text-xs">
                            <strong className="block text-[#2B211E]">Bill #{ord.billNumber || ord.id}</strong>
                            <span className="text-[11px] text-[#706862]">
                              {ord.status} • Bal: Rs. {Number(ord.balanceAmount || 0).toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Composer */}
              <form onSubmit={handleSend} className="p-4 border-t border-[#D7D1C9] bg-[#F0EFEB] flex flex-col gap-2.5">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setComposerMode('TEXT')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                      composerMode === 'TEXT' ? 'bg-[#2B211E] text-white' : 'bg-white border border-[#CBD5E1]'
                    }`}
                  >
                    Service Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposerMode('TEMPLATE')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      composerMode === 'TEMPLATE' ? 'bg-[#2B211E] text-white' : 'bg-white border border-[#CBD5E1]'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    <span>Approved Template</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposerMode('IMAGE')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      composerMode === 'IMAGE' ? 'bg-[#2B211E] text-white' : 'bg-white border border-[#CBD5E1]'
                    }`}
                  >
                    <Paperclip className="w-3 h-3" />
                    <span>Image / Doc</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposerMode('INTERNAL_NOTE')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      composerMode === 'INTERNAL_NOTE'
                        ? 'bg-amber-600 text-white'
                        : 'bg-amber-50 text-amber-900 border border-amber-300'
                    }`}
                  >
                    <StickyNote className="w-3 h-3" />
                    <span>Internal Note</span>
                  </button>
                </div>

                {composerMode === 'TEMPLATE' && (
                  <select
                    value={selectedTemplate}
                    onChange={(e) => setSelectedTemplate(e.target.value)}
                    className="px-3 py-2 text-xs rounded border border-[#CBD5E1] bg-white"
                  >
                    {templates.map((t) => (
                      <option key={t.templateName} value={t.templateName}>
                        {t.templateName} — {t.approved ? 'APPROVED' : t.statusLabel}
                      </option>
                    ))}
                  </select>
                )}

                {(composerMode === 'IMAGE' || composerMode === 'DOCUMENT') && (
                  <div className="flex gap-2">
                    <select
                      value={composerMode}
                      onChange={(e) => setComposerMode(e.target.value as any)}
                      className="px-2.5 py-2 text-xs rounded border border-[#CBD5E1] bg-white"
                    >
                      <option value="IMAGE">Image</option>
                      <option value="DOCUMENT">Document</option>
                    </select>
                    <input
                      type="url"
                      placeholder="https://girirajcitygarments.com/..."
                      value={mediaUrl}
                      onChange={(e) => setMediaUrl(e.target.value)}
                      className="flex-1 px-3 py-2 text-xs rounded border border-[#CBD5E1] bg-white"
                    />
                  </div>
                )}

                <div className="flex gap-2">
                  <textarea
                    rows={2}
                    placeholder={
                      composerMode === 'INTERNAL_NOTE'
                        ? 'Write internal staff note (never sent to customer)...'
                        : !windowOpen && composerMode !== 'TEMPLATE'
                          ? '24h service window closed — switch to Approved Template tab.'
                          : 'Write WhatsApp reply...'
                    }
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs rounded border border-[#CBD5E1] bg-white resize-none"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className={`px-4 py-2 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      composerMode === 'INTERNAL_NOTE'
                        ? 'bg-amber-600 hover:bg-amber-700 text-white'
                        : 'bg-[#2B211E] hover:bg-[#3B2B25] text-white'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{composerMode === 'INTERNAL_NOTE' ? 'Save Note' : 'Send'}</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
