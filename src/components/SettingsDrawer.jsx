import React, { useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import { MODEL_OPTIONS } from '../services/storage.js';

export function SettingsDrawer({
  isOpen,
  onClose,
  apiKey,
  onSaveApiKey,
  model,
  onSaveModel,
}) {
  const [draftKey, setDraftKey] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    onSaveApiKey(draftKey);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleClear = () => {
    setDraftKey('');
    onSaveApiKey('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div
        className="w-full max-w-md bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="BYOK Settings"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">BYOK API Settings</h2>
              <p className="text-xs text-slate-400">Stored locally in this browser only</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* API Key Form */}
          <form onSubmit={handleSave} className="space-y-3">
            <label htmlFor="gemini-api-key" className="block text-sm font-medium text-slate-200">
              Gemini API Key
            </label>
            <div className="relative flex items-center">
              <input
                id="gemini-api-key"
                type={showKey ? 'text' : 'password'}
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="AIzaSy..."
                autoComplete="off"
                spellCheck={false}
                className="w-full min-h-[48px] pl-4 pr-12 rounded-xl bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute right-1.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-200 rounded-lg"
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="submit"
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors"
              >
                {savedNotice ? (
                  <>
                    <Check className="w-4 h-4" />
                    Saved to localStorage
                  </>
                ) : (
                  'Save API Key'
                )}
              </button>
              {apiKey && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 hover:bg-rose-950/60 hover:text-rose-300 text-slate-300 text-sm flex items-center justify-center gap-1.5 border border-slate-700 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  Clear
                </button>
              )}
            </div>

            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-xs text-emerald-200/90 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Your key is saved strictly in <code className="text-emerald-300">localStorage</code>{' '}
                on this device and sent directly from your browser to Google&apos;s Gemini API. It
                is never stored on any server or committed to GitHub.
              </span>
            </div>
          </form>

          {/* Model Selection */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span className="text-sm font-medium text-slate-200">Gemini Model</span>
            </div>
            <div className="space-y-2.5">
              {MODEL_OPTIONS.map((opt) => {
                const selected = model === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSaveModel(opt.id)}
                    className={`w-full min-h-[56px] text-left p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                      selected
                        ? 'bg-indigo-500/15 border-indigo-500 text-white shadow-sm'
                        : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold flex items-center gap-2">
                        {opt.label}
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                          {opt.id}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{opt.description}</p>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                        selected
                          ? 'bg-indigo-500 border-indigo-400 text-white'
                          : 'border-slate-600'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
