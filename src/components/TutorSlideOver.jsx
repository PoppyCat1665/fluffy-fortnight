import React, { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Send, Sparkles, X } from 'lucide-react';
import { askTutor, repairHtmlWidget } from '../services/geminiApi.js';
import { parseHtmlWidgets } from '../services/htmlWidget.js';
import { HtmlWidgetCard } from './HtmlWidgetCard.jsx';
import { RichThaiText } from './RichThaiText.jsx';

const STARTER_PROMPTS = [
  'สรุปจุดหลอกของเรื่องนี้แบบสั้นๆ',
  'ขอตัวอย่างประโยคที่ชอบออกสอบและหลอกบ่อย',
  'อธิบายหลักการนี้ให้เข้าใจง่ายขึ้นหน่อย',
];

export function TutorSlideOver({
  isOpen,
  onClose,
  deck,
  activeCard,
  apiKey,
  model,
  onOpenSettings,
}) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [fixingWidgetId, setFixingWidgetId] = useState(null);
  const [widgetFixErrors, setWidgetFixErrors] = useState({});
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Listen for runtime errors reported by sandboxed HTML widget iframes
  useEffect(() => {
    const handleWidgetMessage = (event) => {
      const data = event?.data;
      if (!data || data.type !== 'WIDGET_ERROR' || !data.widgetId) return;

      const newErr = {
        message: String(data.message || 'Unknown widget error'),
        line: data.line ?? null,
      };

      setMessages((prev) =>
        prev.map((msg) => {
          if (!msg.widgets || !msg.widgets.some((w) => w.id === data.widgetId)) {
            return msg;
          }
          return {
            ...msg,
            widgets: msg.widgets.map((w) => {
              if (w.id !== data.widgetId) return w;
              const isDuplicate = w.errors.some(
                (e) => e.message === newErr.message && e.line === newErr.line
              );
              if (isDuplicate) return w;
              return { ...w, errors: [...w.errors, newErr] };
            }),
          };
        })
      );
    };

    window.addEventListener('message', handleWidgetMessage);
    return () => window.removeEventListener('message', handleWidgetMessage);
  }, []);

  if (!isOpen) return null;

  const findWidgetById = (widgetId) => {
    for (const msg of messages) {
      const found = msg.widgets?.find((w) => w.id === widgetId);
      if (found) return found;
    }
    return null;
  };

  const handleFixWidget = async (widgetId, userNote) => {
    if (!apiKey) {
      setWidgetFixErrors((prev) => ({
        ...prev,
        [widgetId]: 'Please add your Gemini API key in Settings before using Fix HTML.',
      }));
      return false;
    }

    const widget = findWidgetById(widgetId);
    if (!widget) return false;

    setFixingWidgetId(widgetId);
    setWidgetFixErrors((prev) => ({ ...prev, [widgetId]: '' }));

    try {
      const fixedHtml = await repairHtmlWidget({
        apiKey,
        model,
        html: widget.html,
        errors: widget.errors,
        userNote,
      });

      setMessages((prev) =>
        prev.map((msg) => {
          if (!msg.widgets?.some((w) => w.id === widgetId)) return msg;
          return {
            ...msg,
            widgets: msg.widgets.map((w) =>
              w.id === widgetId
                ? {
                    ...w,
                    previousHtml: w.html,
                    html: fixedHtml,
                    errors: [],
                  }
                : w
            ),
          };
        })
      );
      return true;
    } catch (err) {
      setWidgetFixErrors((prev) => ({
        ...prev,
        [widgetId]: err.message || 'Failed to repair HTML widget.',
      }));
      return false;
    } finally {
      setFixingWidgetId(null);
    }
  };

  const handleUndoWidget = (widgetId) => {
    setMessages((prev) =>
      prev.map((msg) => {
        if (!msg.widgets?.some((w) => w.id === widgetId)) return msg;
        return {
          ...msg,
          widgets: msg.widgets.map((w) =>
            w.id === widgetId && w.previousHtml !== null
              ? {
                  ...w,
                  html: w.previousHtml,
                  previousHtml: null,
                  errors: [],
                }
              : w
          ),
        };
      })
    );
  };

  const sendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    if (!apiKey) {
      setError('กรุณาใส่ Gemini API Key ใน Settings ก่อนใช้งานติวเตอร์');
      return;
    }

    setError('');
    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: trimmed };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);

    try {
      const reply = await askTutor({
        apiKey,
        model,
        deck,
        activeCard,
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
      });
      const assistantId = `a-${Date.now()}`;
      const { segments, widgets } = parseHtmlWidgets(reply, assistantId);
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: 'assistant',
          content: reply,
          segments,
          widgets,
        },
      ]);
    } catch (err) {
      setError(err.message || 'ไม่สามารถติดต่อติวเตอร์ได้');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
      <div
        className="w-full max-w-xl bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Ask the Tutor"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-400 shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white">Ask the Tutor</h2>
              <p className="text-xs text-slate-400 truncate font-thai">
                {activeCard ? `หัวข้อ: ${activeCard.title}` : deck.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close tutor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <div className="space-y-4 py-4">
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 text-sm text-slate-300 font-thai leading-relaxed">
                สวัสดี! ถามข้อสงสัยเกี่ยวกับ{' '}
                <span className="text-indigo-300 font-medium">{deck.title}</span>{' '}
                {activeCard ? (
                  <>
                    หรือการ์ด <span className="text-cyan-300 font-medium">{activeCard.title}</span>{' '}
                  </>
                ) : null}
                ได้เลย
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  คำถามแนะนำ
                </div>
                {STARTER_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => sendMessage(p)}
                    className="w-full min-h-[44px] text-left px-3.5 py-2.5 rounded-xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 text-xs sm:text-sm text-slate-200 font-thai transition-colors"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, idx) => {
            if (m.role === 'user') {
              return (
                <div key={m.id || idx} className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl px-4 py-3 text-sm font-thai whitespace-pre-wrap leading-relaxed bg-indigo-600 text-white rounded-br-sm">
                    {m.content}
                  </div>
                </div>
              );
            }

            const segments = m.segments || [{ type: 'text', content: m.content }];
            const widgetsById = Object.fromEntries((m.widgets || []).map((w) => [w.id, w]));

            return (
              <div key={m.id || idx} className="flex flex-col items-start gap-3">
                {segments.map((seg, sIdx) => {
                  if (seg.type === 'widget') {
                    const widget = widgetsById[seg.widgetId];
                    if (!widget) return null;
                    return (
                      <div key={seg.widgetId} className="w-full">
                        <HtmlWidgetCard
                          widget={widget}
                          onFixWidget={handleFixWidget}
                          onUndoWidget={handleUndoWidget}
                          isFixing={fixingWidgetId === widget.id}
                          fixError={widgetFixErrors[widget.id] || ''}
                        />
                      </div>
                    );
                  }

                  return (
                    <div
                      key={sIdx}
                      className="max-w-[92%] rounded-2xl px-4 py-3 text-sm font-thai whitespace-pre-wrap leading-relaxed bg-slate-950 border border-slate-800 text-slate-200 rounded-bl-sm"
                    >
                      <RichThaiText text={seg.content} />
                    </div>
                  );
                })}
              </div>
            );
          })}

          {isLoading && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-4 py-3 bg-slate-950 border border-slate-800 text-slate-400 text-sm flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                กำลังคิดคำอธิบาย...
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-200 flex items-center justify-between gap-2">
              <span>{error}</span>
              {!apiKey && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="underline text-amber-300 shrink-0"
                >
                  Open Settings
                </button>
              )}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-3 border-t border-slate-800 bg-slate-950/80 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="พิมพ์คำถามที่สงสัย..."
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder:text-slate-500 font-thai focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white flex items-center justify-center transition-colors"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
