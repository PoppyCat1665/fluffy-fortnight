import React from 'react';
import { History, Sparkles, X } from 'lucide-react';
import { CHANGELOG_ENTRIES } from '../data/changelog.js';

const TYPE_STYLES = {
  Added: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Improved: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  Changed: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Fixed: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
};

export function ChangelogModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm anim-backdrop">
      <div
        className="w-full max-w-2xl max-h-[88dvh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden anim-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Changelog"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-400">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Changelog</h2>
              <p className="text-xs text-slate-400">What&apos;s new in StudyForge AI</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Close changelog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {CHANGELOG_ENTRIES.map((entry) => (
            <article
              key={entry.version}
              className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-200 text-xs font-bold font-mono">
                    {entry.version}
                  </span>
                  {entry.tag && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      {entry.tag}
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400">{entry.date}</span>
              </div>

              <h3 className="text-sm sm:text-base font-bold text-white">{entry.title}</h3>

              <ul className="space-y-2">
                {entry.changes.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold uppercase tracking-wide shrink-0 mt-0.5 ${
                        TYPE_STYLES[item.type] || TYPE_STYLES.Added
                      }`}
                    >
                      {item.type}
                    </span>
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
