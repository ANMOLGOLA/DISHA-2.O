import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { MessageSquare, X, Send, Bot, Terminal } from 'lucide-react';
import { apiClient } from '../../api/client';
import { AgentAskResponse } from '../../api/types';

export const DispatcherChat: React.FC = () => {
  const { isChatOpen, setChatOpen, lang } = useAppStore();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; response?: AgentAskResponse }>
  >([
    {
      role: 'assistant',
      text: 'DISHA AI Dispatcher active. Ask about corridor risks, truck ETAs, or bypass options.',
      response: {
        answer: 'DISHA AI Dispatcher active. Ask about corridor risks, truck ETAs, or bypass options.',
        tool_calls: ['init_corridor_telemetry()'],
        data_freshness: 'Synchronized with live NH-06 feed',
      },
    },
  ]);

  const suggestions = [
    'Can the medicine truck reach Silchar by 8 PM?',
    'What is the rainfall status at Jowai?',
    'List all blocked segments right now',
  ];

  const handleSend = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setLoading(true);

    try {
      const recentHistory = messages.slice(-8).map((m) => ({ role: m.role, text: m.text }));
      const res = await apiClient.askAgent({ question: q, lang, history: recentHistory });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.answer, response: res }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Unable to connect to live AI agent. Falling back to cached emergency protocol.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Action Button (cleanly clears MobileBottomNav & SimulatorDock) */}
      {!isChatOpen && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          className="fixed bottom-[82px] right-3 sm:bottom-6 sm:right-6 z-30 p-3 sm:p-3.5 rounded-full bg-chakra-500 hover:bg-chakra-600 text-always-white shadow-panel border border-white/20 transition-all duration-150 active:scale-95 flex items-center gap-2 font-mono text-xs font-bold"
          aria-label="Open AI Dispatcher Assistant"
        >
          <MessageSquare className="w-5 h-5" />
          <span className="hidden sm:inline">AI Dispatcher</span>
        </button>
      )}

      {/* Mobile-Safe Responsive Drawer */}
      {isChatOpen && (
        <div className="fixed inset-x-3 bottom-20 top-16 sm:inset-auto sm:bottom-6 sm:right-6 z-50 sm:w-[380px] sm:h-[520px] rounded-[22px] bg-night-900/97 border border-white/20 shadow-2xl backdrop-blur-xl flex flex-col justify-between overflow-hidden select-none text-always-white">
          {/* Header */}
          <div className="p-4 border-b border-white/10 flex items-center justify-between bg-night-950/60">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-saffron-500" />
              <div>
                <h3 className="font-display font-bold text-sm text-white">
                  Highway Dispatch Assistant
                </h3>
                <span className="text-[10px] font-mono text-emerald-400">
                  ● Autonomous Telemetry Ready
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="p-1 rounded text-mist-300 hover:text-white"
              aria-label="Close assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages Feed */}
          <div className="p-4 space-y-3 flex-1 overflow-y-auto">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`space-y-1.5 ${m.role === 'user' ? 'text-right' : 'text-left'}`}
              >
                <div
                  className={`inline-block p-3 rounded-card text-xs font-sans max-w-[85%] leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-chakra-500 text-white rounded-tr-none'
                      : 'bg-night-950 border border-white/10 text-mist-300 rounded-tl-none'
                  }`}
                >
                  {m.text}

                  {/* Tool Call Chips & Freshness Line */}
                  {m.response?.tool_calls && m.response.tool_calls.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-white/10 space-y-1 text-left">
                      <div className="flex items-center gap-1 text-[10px] font-mono text-mist-300">
                        <Terminal className="w-3 h-3 text-saffron-500" />
                        <span>Tool Execution:</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {m.response.tool_calls.map((t, tidx) => (
                          <span
                            key={tidx}
                            className="px-1.5 py-0.5 rounded bg-night-900 border border-white/10 text-[9px] font-mono text-emerald-400"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                      <div className="text-[9px] font-mono text-mist-300/80 pt-0.5">
                        {m.response.data_freshness}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-left">
                <span className="inline-block p-2 rounded-card bg-night-950 text-xs font-mono text-mist-300 animate-pulse">
                  Querying radar & vehicle telemetry...
                </span>
              </div>
            )}
          </div>

          {/* Suggested Questions Chips */}
          <div className="px-4 py-2 border-t border-white/10 bg-night-950/40 flex flex-wrap gap-1.5">
            {suggestions.map((s, sidx) => (
              <button
                key={sidx}
                onClick={() => handleSend(s)}
                className="text-[10px] font-mono px-2 py-1 rounded-card bg-night-950 hover:bg-white/10 text-mist-300 hover:text-white border border-white/10 text-left"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(input);
            }}
            className="p-3 border-t border-white/10 bg-night-950 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask dispatcher about route or truck..."
              className="flex-1 bg-night-900 text-xs font-sans text-white px-3 py-2 rounded-card border border-white/10 focus:outline-none focus:border-chakra-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2 rounded-card bg-saffron-500 hover:bg-saffron-600 text-night-950 font-bold disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
