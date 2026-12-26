import React, { useState } from 'react';
import {
  Brain,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { PROVIDERS, THINKING_LEVELS, getProviderMeta } from '../services/storage.js';

export function SettingsDrawer({
  isOpen,
  onClose,
  provider,
  onChangeProvider,
  providerKeys,
  onSaveProviderKey,
  providerModels,
  onSaveProviderModel,
  thinkingLevel = 'auto',
  onChangeThinkingLevel,
}) {
  const activeMeta = getProviderMeta(provider);
  const currentKey = providerKeys?.[provider] || '';
  const currentModel = providerModels?.[provider] || activeMeta.defaultModel;

  const [draftKey, setDraftKey] = useState(currentKey);
  const [draftCustomModel, setDraftCustomModel] = useState(currentModel);
  const [showKey, setShowKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  if (!isOpen) return null;

  const handleSelectProvider = (nextProviderId) => {
    const nextMeta = getProviderMeta(nextProviderId);
    onChangeProvider(nextProviderId);
    setDraftKey(providerKeys?.[nextProviderId] || '');
    setDraftCustomModel(providerModels?.[nextProviderId] || nextMeta.defaultModel);
    setShowKey(false);
    setSavedNotice(false);
  };

  const handleSave = (e) => {
    e.preventDefault();
    onSaveProviderKey(provider, draftKey);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleClear = () => {
    setDraftKey('');
    onSaveProviderKey(provider, '');
  };

  const handleApplyCustomModel = (e) => {
    e.preventDefault();
    const trimmed = draftCustomModel.trim();
    if (!trimmed) return;
    onSaveProviderModel(provider, trimmed);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm anim-backdrop">
      <div
        className="w-full max-w-md bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl anim-drawer-right"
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
              <h2 className="text-base font-semibold text-white">BYOK AI Settings</h2>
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
          {/* Provider Switcher */}
          <div className="space-y-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              AI Provider
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PROVIDERS.map((p) => {
                const isSelected = p.id === provider;
                const hasKey = Boolean(providerKeys?.[p.id]);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProvider(p.id)}
                    className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      isSelected
                        ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                        : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span>{p.shortName}</span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        hasKey ? 'bg-emerald-400' : 'bg-slate-600'
                      }`}
                      title={hasKey ? 'API key saved' : 'No key saved'}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* API Key Form */}
          <form onSubmit={handleSave} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="provider-api-key" className="text-sm font-medium text-slate-200">
                {activeMeta.name} API Key
              </label>
              <a
                href={activeMeta.keyUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
              >
                Get key
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="relative flex items-center">
              <input
                id="provider-api-key"
                type={showKey ? 'text' : 'password'}
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder={activeMeta.placeholder}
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
                  `Save ${activeMeta.shortName} Key`
                )}
              </button>
              {currentKey && (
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
                Each provider&apos;s key is stored separately in{' '}
                <code className="text-emerald-300">localStorage</code> on this device and sent
                directly from your browser to the provider&apos;s API.
              </span>
            </div>
          </form>

          {/* Model Selection */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span className="text-sm font-medium text-slate-200">
                {activeMeta.shortName} Model
              </span>
            </div>
            <div className="space-y-2">
              {activeMeta.models.map((opt) => {
                const selected = currentModel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSaveProviderModel(provider, opt.id);
                      setDraftCustomModel(opt.id);
                    }}
                    className={`w-full min-h-[56px] text-left p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                      selected
                        ? 'bg-indigo-500/15 border-indigo-500 text-white shadow-sm'
                        : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold flex flex-wrap items-center gap-2">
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

            {/* Custom Model ID Override */}
            <form onSubmit={handleApplyCustomModel} className="pt-2 space-y-1.5">
              <label htmlFor="custom-model-id" className="text-xs text-slate-400">
                Or enter any custom model ID
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="custom-model-id"
                  type="text"
                  value={draftCustomModel}
                  onChange={(e) => setDraftCustomModel(e.target.value)}
                  placeholder="e.g. deepseek-reasoner"
                  spellCheck={false}
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200"
                >
                  Use
                </button>
              </div>
            </form>
          </div>

          {/* Thinking Level */}
          <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-2">
              <Brain className="w-4 h-4 text-cyan-400" />
              <span className="text-sm font-medium text-slate-200">Thinking Level</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {THINKING_LEVELS.map((lvl) => {
                const isSelected = thinkingLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => onChangeThinkingLevel?.(lvl.id)}
                    className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-sm'
                        : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                    title={lvl.description}
                  >
                    {lvl.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {THINKING_LEVELS.find((l) => l.id === thinkingLevel)?.description ||
                'Let the model choose'}{' '}
              · Applied when supported (Gemini <code className="text-slate-300">thinkingLevel</code>,
              OpenAI <code className="text-slate-300">reasoning_effort</code>, Claude extended
              thinking; DeepSeek Reasoner streams <code className="text-slate-300">reasoning_content</code>).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
