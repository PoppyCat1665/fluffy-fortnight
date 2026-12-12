import React, { useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  FileUp,
  FolderOpen,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

export function LibraryModal({
  isOpen,
  onClose,
  decks,
  activeDeckId,
  onSelectDeck,
  onUploadPdf,
  onImportJson,
  onExportDeck,
  onDeleteDeck,
  isGenerating,
  progressMessage,
  uploadError,
  hasApiKey,
  onOpenSettings,
}) {
  const pdfInputRef = useRef(null);
  const jsonInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  if (!isOpen) return null;

  const handlePdfFiles = (files) => {
    const file = files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      alert('Please select a PDF file (.pdf).');
      return;
    }
    onUploadPdf(file);
  };

  const handleJsonImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    onImportJson(text);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div
        className="w-full max-w-2xl max-h-[90dvh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Study Library and PDF Upload"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-400">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Offline Study Library</h2>
              <p className="text-xs text-slate-400">
                Upload PDFs once, or export/import .json decks between PC &amp; iPad
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close library"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Native PDF Upload Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handlePdfFiles(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-5 text-center transition-all ${
              isDragging
                ? 'border-indigo-400 bg-indigo-500/10'
                : 'border-slate-700 bg-slate-950/60 hover:border-slate-600'
            }`}
          >
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                handlePdfFiles(e.target.files);
                e.target.value = '';
              }}
            />

            {isGenerating ? (
              <div className="py-4 flex flex-col items-center gap-3">
                <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                <div className="text-sm font-medium text-indigo-200">{progressMessage}</div>
                <p className="text-xs text-slate-400">
                  Using native Gemini PDF vision to preserve Thai script, underlines &amp; markers
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="mx-auto w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                  <FileUp className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Upload PDF Worksheet or Study Notes
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    Converted to Base64 in-browser and analyzed natively by Gemini. No messy text
                    extraction.
                  </p>
                </div>

                {!hasApiKey ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSettings();
                    }}
                    className="min-h-[44px] px-5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 text-sm font-medium hover:bg-amber-500/30 transition-colors"
                  >
                    Add Gemini API Key in Settings First
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                    Choose PDF File
                  </button>
                )}

                {uploadError && (
                  <div className="mt-2 p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-200 text-left">
                    {uploadError}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Import / Sync Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-200">
              Saved Study Decks ({decks.length})
            </h3>
            <div>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleJsonImport}
              />
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium inline-flex items-center gap-2 border border-slate-700 transition-colors"
              >
                <Upload className="w-4 h-4 text-cyan-400" />
                Import Deck (.json)
              </button>
            </div>
          </div>

          {/* Saved Decks List */}
          <div className="space-y-2.5">
            {decks.map((deck) => {
              const isActive = deck.id === activeDeckId;
              return (
                <div
                  key={deck.id}
                  className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isActive
                      ? 'bg-indigo-500/10 border-indigo-500/60'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDeck(deck.id);
                      onClose();
                    }}
                    className="flex-1 text-left min-h-[44px] flex items-start gap-3"
                  >
                    <div
                      className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                        isActive ? 'bg-indigo-500/20 text-indigo-300' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {isActive ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <BookOpen className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-thai text-sm font-semibold text-white truncate">
                        {deck.title}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>{deck.conceptCards?.length || 0} concepts</span>
                        <span>·</span>
                        <span>{deck.questions?.length || 0} questions</span>
                        {deck.modelUsed && (
                          <>
                            <span>·</span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {deck.modelUsed}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportDeck(deck)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 border border-slate-700"
                      title="Export Deck (.json)"
                    >
                      <Download className="w-4 h-4 text-emerald-400" />
                      Export .json
                    </button>
                    {decks.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteDeck(deck.id)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-rose-950/70 text-slate-400 hover:text-rose-300 border border-slate-700"
                        aria-label={`Delete ${deck.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
