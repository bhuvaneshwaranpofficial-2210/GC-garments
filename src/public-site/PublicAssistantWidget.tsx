import React, { useState } from 'react';
import { MessageSquare, X, Send, Sparkles, ArrowRight } from 'lucide-react';
import type { PublicPage } from './PublicHeader';

interface AssistantReply {
  reply: string;
  refused?: boolean;
  recommendedActions?: Array<{ label: string; path: string }>;
  policyLinks?: Array<{ label: string; path: string }>;
}

interface PublicAssistantWidgetProps {
  onNavigatePath: (path: string, fallbackPage?: PublicPage) => void;
}

export const PublicAssistantWidget: React.FC<PublicAssistantWidgetProps> = ({ onNavigatePath }) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<Array<{ role: 'user' | 'assistant'; text: string; meta?: AssistantReply }>>([
    {
      role: 'assistant',
      text: 'Namaste! Ask me about ready-to-wear silk sarees, kurthis, custom tailoring turnaround, or store policies.',
    },
  ]);

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;
    setInput('');
    setHistory((h) => [...h, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const res = await fetch('/api/public/assistant/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json().catch(() => ({}));
      setHistory((h) => [
        ...h,
        {
          role: 'assistant',
          text: data?.reply || data?.error || 'Please reach our atelier desk via the Contact page for personal help.',
          meta: data,
        },
      ]);
    } catch {
      setHistory((h) => [
        ...h,
        { role: 'assistant', text: 'Unable to reach the assistant right now. Please try again shortly.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Atelier Style Assistant"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#2B211E] text-[#F0EFEB] border border-[#C69B45]/60 shadow-lg hover:bg-[#262626] text-xs font-semibold tracking-wide cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-[#C69B45]" />
          <span>Atelier Assistant</span>
        </button>
      ) : (
        <div className="w-[340px] max-w-[calc(100vw-2rem)] bg-white border border-[#E6E0D6] rounded-[12px] shadow-2xl overflow-hidden flex flex-col max-h-[480px]">
          <div className="px-4 py-3 bg-[#2B211E] text-[#F0EFEB] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#C69B45]" />
              <div>
                <p className="text-xs font-semibold tracking-wide">Giriraj Style &amp; Fit Guide</p>
                <p className="text-[10px] text-[#B8B4AC]">Live catalog &amp; policy grounded</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 text-[#B8B4AC] hover:text-white cursor-pointer"
              aria-label="Close Atelier Style Assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 space-y-3 overflow-y-auto flex-1 bg-[#FBF9F5] text-xs">
            {history.map((item, idx) => (
              <div key={idx} className={item.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div
                  className={
                    item.role === 'user'
                      ? 'bg-[#2B211E] text-white px-3 py-2 rounded-[10px] max-w-[85%]'
                      : 'bg-white border border-[#E6E0D6] text-[#2B211E] px-3 py-2 rounded-[10px] max-w-[92%] space-y-2'
                  }
                >
                  <p className="leading-relaxed">{item.text}</p>
                  {item.meta?.recommendedActions && item.meta.recommendedActions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {item.meta.recommendedActions.map((act, aIdx) => (
                        <button
                          key={aIdx}
                          type="button"
                          onClick={() => onNavigatePath(act.path)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#F0EFEB] border border-[#D8CFBE] text-[11px] font-medium text-[#2B211E] hover:bg-[#EDE6D8] cursor-pointer"
                        >
                          <span>{act.label}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && <p className="text-[11px] text-[#7A746C]">Checking live catalog...</p>}
          </div>

          <form onSubmit={ask} className="p-2.5 border-t border-[#E6E0D6] bg-white flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask e.g. Silk sarees under ₹3000"
              className="flex-1 text-xs px-3 py-2 rounded-[8px] border border-[#D8CFBE] focus:outline-none focus:border-[#2B211E]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2 rounded-[8px] bg-[#2B211E] text-white disabled:opacity-50 cursor-pointer"
              aria-label="Send question"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
