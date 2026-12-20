import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Code2,
  Download,
  Loader2,
  Maximize2,
  Minimize2,
  Pin,
  Sparkles,
  Trash2,
  Undo2,
  Wrench,
  X,
} from 'lucide-react';
import {
  detectTruncatedHtml,
  downloadWidgetHtml,
  injectErrorListener,
} from '../services/htmlWidget.js';

export function HtmlWidgetCard({
  widget,
  onFixWidget,
  onUndoWidget,
  onPinToCard,
  onRemove,
  isFixing = false,
  fixError = '',
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [showFixForm, setShowFixForm] = useState(false);
  const [userNote, setUserNote] = useState('');

  const { isTruncated, reasons: truncationReasons } = useMemo(
    () => detectTruncatedHtml(widget.html),
    [widget.html]
  );

  const injectedHtml = useMemo(
    () => injectErrorListener(widget.html, widget.id),
    [widget.html, widget.id]
  );

  const hasErrors = Array.isArray(widget.errors) && widget.errors.length > 0;
  const needsAttention = hasErrors || isTruncated;

  const handleSubmitFix = async (e) => {
    e.preventDefault();
    const ok = await onFixWidget(widget.id, userNote);
    if (ok) {
      setUserNote('');
      setShowFixForm(false);
    }
  };

  return (
    <>
      <div
        className={`w-full rounded-2xl border overflow-hidden shadow-lg transition-colors ${
          needsAttention
            ? 'bg-slate-950 border-amber-500/50'
            : 'bg-slate-950 border-indigo-500/35'
        }`}
      >
        {/* Header */}
        <div className="px-3.5 py-2.5 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`p-1.5 rounded-lg shrink-0 ${
                needsAttention
                  ? 'bg-amber-500/15 text-amber-400'
                  : 'bg-indigo-500/15 text-indigo-400'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-semibold text-white truncate font-thai">
                {widget.title}
              </div>
              <div className="text-[11px] text-slate-400">Interactive HTML Widget</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {widget.previousHtml !== null && (
              <button
                type="button"
                onClick={() => onUndoWidget(widget.id)}
                className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1 transition-colors"
                title="Revert to previous HTML version"
              >
                <Undo2 className="w-3.5 h-3.5 text-cyan-400" />
                Undo
              </button>
            )}

            <button
              type="button"
              disabled={isFixing}
              onClick={() => setShowFixForm((s) => !s)}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border transition-colors ${
                needsAttention
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/70 text-amber-200 ring-1 ring-amber-400/30'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
            >
              {isFixing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wrench className="w-3.5 h-3.5" />
              )}
              {isFixing ? 'Fixing...' : 'Fix HTML'}
            </button>

            <button
              type="button"
              onClick={() => setShowCode((s) => !s)}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 border transition-colors ${
                showCode
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
              title="Toggle source code"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View Code</span>
            </button>

            <button
              type="button"
              onClick={() => downloadWidgetHtml(widget)}
              className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1 transition-colors"
              title="Download .html"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">.html</span>
            </button>

            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1 transition-colors"
              title="Expand / Fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            {onPinToCard && (
              <button
                type="button"
                onClick={() => onPinToCard(widget)}
                className="min-h-[36px] px-2.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                title="Pin this widget directly onto the active lesson card"
              >
                <Pin className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Pin to Card</span>
              </button>
            )}

            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(widget.id)}
                className="min-h-[36px] px-2 rounded-lg bg-slate-800 hover:bg-rose-950/70 border border-slate-700 text-slate-400 hover:text-rose-300 text-xs inline-flex items-center justify-center transition-colors"
                title="Remove widget from card"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Truncation Warning Banner */}
        {isTruncated && (
          <div className="px-3.5 py-2 bg-amber-950/50 border-b border-amber-500/30 flex items-start gap-2 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong>Incomplete HTML detected:</strong> {truncationReasons.join(' · ')}. Click{' '}
              <strong>Fix HTML</strong> to repair it.
            </span>
          </div>
        )}

        {/* Runtime Error Banner */}
        {hasErrors && (
          <div className="px-3.5 py-2 bg-rose-950/50 border-b border-rose-500/30 space-y-1 text-xs text-rose-200">
            <div className="flex items-center gap-1.5 font-semibold text-rose-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              Runtime error{widget.errors.length > 1 ? 's' : ''} detected ({widget.errors.length})
            </div>
            <ul className="list-disc pl-5 space-y-0.5 font-mono text-[11px] text-rose-100/90 break-words">
              {widget.errors.map((err, idx) => (
                <li key={idx}>
                  {err.message}
                  {err.line ? ` (line ${err.line})` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Optional Fix HTML Note Form */}
        {showFixForm && (
          <form
            onSubmit={handleSubmitFix}
            className="px-3.5 py-3 bg-slate-900 border-b border-slate-800 space-y-2.5"
          >
            <label className="block text-xs font-medium text-slate-300">
              Optional note — what&apos;s broken?
            </label>
            <input
              type="text"
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
              placeholder='e.g. "submit button doesn&apos;t work" or "layout overflows on iPad"'
              className="w-full min-h-[40px] px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {fixError && <p className="text-xs text-rose-300">{fixError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isFixing}
                className="min-h-[40px] px-4 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {isFixing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wrench className="w-3.5 h-3.5" />
                )}
                {isFixing ? 'Repairing...' : 'Send Repair Request'}
              </button>
              <button
                type="button"
                onClick={() => setShowFixForm(false)}
                className="min-h-[40px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Sandboxed Iframe Preview */}
        <div className="p-2 bg-slate-950">
          <iframe
            sandbox="allow-scripts"
            srcDoc={injectedHtml}
            title={widget.title}
            className="w-full h-[360px] sm:h-[400px] rounded-xl bg-white border border-slate-800"
          />
        </div>

        {/* Collapsible Source Code View */}
        {showCode && (
          <div className="border-t border-slate-800 bg-slate-950 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Source HTML ({widget.html.length.toLocaleString()} chars)
              </span>
              <button
                type="button"
                onClick={() => setShowCode(false)}
                className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                Hide
              </button>
            </div>
            <pre className="max-h-64 overflow-auto p-3 rounded-xl bg-slate-900 border border-slate-800 text-[11px] leading-relaxed text-slate-200 font-mono whitespace-pre-wrap break-words">
              <code>{widget.html}</code>
            </pre>
          </div>
        )}
      </div>

      {/* Fullscreen Modal */}
      {isExpanded && (
        <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm p-3 sm:p-6 flex flex-col anim-backdrop">
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-t-2xl bg-slate-900 border border-b-0 border-slate-800">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-white truncate font-thai">
                {widget.title}
              </h3>
              <p className="text-xs text-slate-400">Sandboxed Interactive View</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => downloadWidgetHtml(widget)}
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                Download .html
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="min-h-[44px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Minimize2 className="w-4 h-4" />
                Close
              </button>
            </div>
          </div>
          <div className="flex-1 bg-slate-950 border border-slate-800 rounded-b-2xl p-2 overflow-hidden">
            <iframe
              sandbox="allow-scripts"
              srcDoc={injectedHtml}
              title={`${widget.title} (Fullscreen)`}
              className="w-full h-full rounded-xl bg-white"
            />
          </div>
        </div>
      )}
    </>
  );
}
