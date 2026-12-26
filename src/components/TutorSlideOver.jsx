import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Brain,
  Check,
  ChevronDown,
  FilePenLine,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { parseAssistantMessage, snapshotDeck } from '../services/deckEdit.js';
import { askTutor, repairHtmlWidget } from '../services/geminiApi.js';
import { ElapsedTimer } from './ElapsedTimer.jsx';
import { HtmlWidgetCard } from './HtmlWidgetCard.jsx';
import { LiveThoughtBox } from './LiveThoughtBox.jsx';
import { MarkdownThaiText } from './MarkdownThaiText.jsx';
import { RichThaiText } from './RichThaiText.jsx';

function ThoughtDropdown({ thoughts, durationLabel }) {
  const [isOpen, setIsOpen] = useState(false); // Auto-collapsed when real answer outputs
  if (!thoughts) return null;

  return (
    <div className="w-full max-w-[92%] rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        className="w-full min-h-[36px] px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 transition-colors"
      >
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Brain className="w-3.5 h-3.5 text-indigo-400" />
          <span>Thought process{durationLabel ? ` · ${durationLabel}` : ''}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      <div className="collapse-grid" data-open={isOpen ? 'true' : 'false'}>
        <div className="collapse-inner">
          <div className="px-3 pb-3 pt-1.5 border-t border-slate-800/80 text-xs text-slate-400 font-thai whitespace-pre-wrap leading-relaxed">
            {thoughts}
          </div>
        </div>
      </div>
    </div>
  );
}

const STARTER_PROMPTS = [
  'สรุปจุดหลอกของเรื่องนี้แบบสั้นๆ',
  'Add 1 more harder practice question with exam traps',
  'Simplify the explanations on the concept cards',
];

function DeckEditCard({ edit, onApply, onDiscard, onUndo }) {
  return (
    <div
      className={`w-full rounded-2xl border p-3.5 space-y-3 ${
        edit.status === 'applied'
          ? 'bg-emerald-950/25 border-emerald-500/40'
          : edit.status === 'error'
          ? 'bg-rose-950/30 border-rose-500/40'
          : edit.status === 'discarded' || edit.status === 'undone'
          ? 'bg-slate-950/60 border-slate-800 opacity-75'
          : 'bg-indigo-950/30 border-indigo-500/45'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <div
            className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
              edit.status === 'applied'
                ? 'bg-emerald-500/15 text-emerald-400'
                : edit.status === 'error'
                ? 'bg-rose-500/15 text-rose-400'
                : 'bg-indigo-500/15 text-indigo-300'
            }`}
          >
            <FilePenLine className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              {edit.status === 'applied'
                ? 'Page Edit Applied'
                : edit.status === 'discarded'
                ? 'Edit Discarded'
                : edit.status === 'undone'
                ? 'Edit Undone'
                : edit.status === 'error'
                ? 'Invalid Edit Block'
                : 'Proposed Page Edit'}
            </div>
            <p className="text-xs sm:text-sm text-white font-thai mt-0.5">
              <RichThaiText text={edit.error || edit.summary} />
            </p>
          </div>
        </div>

        {edit.status === 'applied' && (
          <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1">
            <Check className="w-3 h-3" />
            Applied
          </span>
        )}
      </div>

      {edit.affectedSections?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {edit.affectedSections.map((sec) => (
            <span
              key={sec}
              className="px-2 py-0.5 rounded-md bg-slate-900/90 border border-slate-700/80 text-[11px] text-cyan-300"
            >
              {sec}
            </span>
          ))}
        </div>
      )}

      {edit.status === 'pending' && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onApply(edit.id)}
            className="min-h-[40px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            Apply Edit
          </button>
          <button
            type="button"
            onClick={() => onDiscard(edit.id)}
            className="min-h-[40px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors"
          >
            Discard
          </button>
        </div>
      )}

      {edit.status === 'applied' && edit.previousSnapshot && (
        <button
          type="button"
          onClick={() => onUndo(edit.id)}
          className="min-h-[38px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
        >
          <Undo2 className="w-3.5 h-3.5 text-cyan-400" />
          Undo Edit
        </button>
      )}

      {edit.status === 'error' && (
        <div className="flex items-center gap-1.5 text-[11px] text-rose-300">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Ask the AI to retry the edit with valid JSON.
        </div>
      )}
    </div>
  );
}

export function TutorSlideOver({
  isOpen,
  onClose,
  deck,
  activeCard,
  messages,
  onUpdateMessages,
  onClearMessages,
  onApplyDeckPatch,
  onRestoreDeckSnapshot,
  onPinWidgetToCard,
  provider = 'gemini',
  apiKey,
  model,
  thinkingLevel = 'auto',
  onOpenSettings,
}) {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [streamingThoughts, setStreamingThoughts] = useState('');
  const [error, setError] = useState('');
  const [fixingWidgetId, setFixingWidgetId] = useState(null);
  const [widgetFixErrors, setWidgetFixErrors] = useState({});
  const bottomRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  // Listen for runtime errors reported by sandboxed HTML widget iframes
  useEffect(() => {
    const handleWidgetMessage = (event) => {
      const data = event?.data;
      if (!data || data.type !== 'WIDGET_ERROR' || !data.widgetId) return;

      const newErr = {
        message: String(data.message || 'Unknown widget error'),
        line: data.line ?? null,
      };

      onUpdateMessages((prev) =>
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
  }, [onUpdateMessages]);

  if (!isOpen) return null;

  const findWidgetById = (widgetId) => {
    for (const msg of messages) {
      const found = msg.widgets?.find((w) => w.id === widgetId);
      if (found) return found;
    }
    return null;
  };

  const findEditById = (editId) => {
    for (const msg of messages) {
      const found = msg.deckEdits?.find((e) => e.id === editId);
      if (found) return found;
    }
    return null;
  };

  const handleApplyEdit = (editId) => {
    const edit = findEditById(editId);
    if (!edit || !edit.patch) return;

    const previousSnapshot = snapshotDeck(deck);
    try {
      onApplyDeckPatch(edit.patch);
      onUpdateMessages((prev) =>
        prev.map((msg) => {
          if (!msg.deckEdits?.some((e) => e.id === editId)) return msg;
          return {
            ...msg,
            deckEdits: msg.deckEdits.map((e) =>
              e.id === editId ? { ...e, status: 'applied', previousSnapshot } : e
            ),
          };
        })
      );
    } catch (err) {
      onUpdateMessages((prev) =>
        prev.map((msg) => {
          if (!msg.deckEdits?.some((e) => e.id === editId)) return msg;
          return {
            ...msg,
            deckEdits: msg.deckEdits.map((e) =>
              e.id === editId
                ? { ...e, status: 'error', error: err.message || 'Could not apply patch.' }
                : e
            ),
          };
        })
      );
    }
  };

  const handleDiscardEdit = (editId) => {
    onUpdateMessages((prev) =>
      prev.map((msg) => {
        if (!msg.deckEdits?.some((e) => e.id === editId)) return msg;
        return {
          ...msg,
          deckEdits: msg.deckEdits.map((e) =>
            e.id === editId ? { ...e, status: 'discarded' } : e
          ),
        };
      })
    );
  };

  const handleUndoEdit = (editId) => {
    const edit = findEditById(editId);
    if (!edit?.previousSnapshot) return;
    onRestoreDeckSnapshot(edit.previousSnapshot);
    onUpdateMessages((prev) =>
      prev.map((msg) => {
        if (!msg.deckEdits?.some((e) => e.id === editId)) return msg;
        return {
          ...msg,
          deckEdits: msg.deckEdits.map((e) =>
            e.id === editId ? { ...e, status: 'undone', previousSnapshot: null } : e
          ),
        };
      })
    );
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
        provider,
        apiKey,
        model,
        html: widget.html,
        errors: widget.errors,
        userNote,
      });

      onUpdateMessages((prev) =>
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
    onUpdateMessages((prev) =>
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
    setStreamingThoughts('');
    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: trimmed };
    const nextMessages = [...messages, userMsg];
    onUpdateMessages(() => nextMessages);
    setInput('');
    setIsLoading(true);

    const startedAt = Date.now();
    try {
      const replyResult = await askTutor({
        provider,
        apiKey,
        model,
        deck,
        activeCard,
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        thinkingLevel,
        onThought: setStreamingThoughts,
      });
      const elapsedSec = `${((Date.now() - startedAt) / 1000).toFixed(1)}s`;
      const replyText =
        typeof replyResult === 'string' ? replyResult : replyResult?.text || '';
      const replyThoughts =
        typeof replyResult === 'object' ? replyResult?.thoughts || '' : '';

      const assistantId = `a-${Date.now()}`;
      const { segments, widgets, deckEdits } = parseAssistantMessage(replyText, assistantId);
      onUpdateMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: 'assistant',
          content: replyText,
          thoughts: replyThoughts,
          durationLabel: elapsedSec,
          segments,
          widgets,
          deckEdits,
        },
      ]);
    } catch (err) {
      setError(err.message || 'ไม่สามารถติดต่อติวเตอร์ได้');
    } finally {
      setIsLoading(false);
      setStreamingThoughts('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm anim-backdrop">
      <div
        className="w-full max-w-xl bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl anim-drawer-right"
        role="dialog"
        aria-modal="true"
        aria-label="Ask AI"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-400 shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white">Ask AI</h2>
              <p className="text-xs text-slate-400 truncate font-thai">
                Saved for: {deck.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearMessages}
                className="min-h-[40px] px-3 rounded-xl bg-slate-800 hover:bg-rose-950/60 hover:text-rose-300 text-slate-300 text-xs font-medium inline-flex items-center gap-1.5 border border-slate-700 transition-colors"
                title="Clear saved chat for this deck"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Close Ask AI"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <div className="space-y-4 py-4">
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 text-sm text-slate-300 font-thai leading-relaxed">
                Ask questions about{' '}
                <span className="text-indigo-300 font-medium">{deck.title}</span>, request{' '}
                <span className="text-cyan-300 font-medium">interactive animations/widgets</span>,
                or tell me to{' '}
                <span className="text-emerald-300 font-medium">edit your study pages</span> (add
                questions, simplify cards, translate, etc.). Chats auto-save per deck!
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  Try asking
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
                <div key={m.id || idx} className="flex justify-end anim-swap">
                  <div className="max-w-[88%] rounded-2xl px-4 py-3 text-sm font-thai whitespace-pre-wrap leading-relaxed bg-indigo-600 text-white rounded-br-sm">
                    {m.content}
                  </div>
                </div>
              );
            }

            const segments = m.segments || [{ type: 'text', content: m.content }];
            const widgetsById = Object.fromEntries((m.widgets || []).map((w) => [w.id, w]));
            const editsById = Object.fromEntries((m.deckEdits || []).map((e) => [e.id, e]));

            return (
              <div key={m.id || idx} className="flex flex-col items-start gap-2.5 anim-swap">
                {m.thoughts && (
                  <ThoughtDropdown thoughts={m.thoughts} durationLabel={m.durationLabel} />
                )}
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
                          onPinToCard={onPinWidgetToCard}
                          isFixing={fixingWidgetId === widget.id}
                          fixError={widgetFixErrors[widget.id] || ''}
                        />
                      </div>
                    );
                  }

                  if (seg.type === 'deck-edit') {
                    const edit = editsById[seg.editId];
                    if (!edit) return null;
                    return (
                      <DeckEditCard
                        key={seg.editId}
                        edit={edit}
                        onApply={handleApplyEdit}
                        onDiscard={handleDiscardEdit}
                        onUndo={handleUndoEdit}
                      />
                    );
                  }

                  return (
                    <div
                      key={sIdx}
                      className="max-w-[92%] rounded-2xl px-4 py-3 text-sm bg-slate-950 border border-slate-800 text-slate-200 rounded-bl-sm"
                    >
                      <MarkdownThaiText text={seg.content} />
                    </div>
                  );
                })}
              </div>
            );
          })}

          {isLoading && (
            <div className="flex flex-col items-start gap-2 max-w-[92%]">
              <div className="rounded-2xl px-4 py-3 bg-slate-950 border border-slate-800 text-slate-400 text-sm flex items-center gap-2.5">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                <span>Thinking...</span>
                <ElapsedTimer isRunning={isLoading} />
              </div>
              {streamingThoughts && <LiveThoughtBox thoughts={streamingThoughts} />}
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
            placeholder="Ask a question or say e.g. 'add 2 more questions'..."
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
