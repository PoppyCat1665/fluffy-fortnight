import React, { useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  FileUp,
  FolderOpen,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ElapsedTimer } from './ElapsedTimer.jsx';
import { LiveThoughtBox } from './LiveThoughtBox.jsx';

const TOPIC_EXAMPLES = [
  'ตรีโกณมิติ ม.5 พร้อมสูตรและจุดหลอก',
  'Cell Mitosis vs Meiosis',
  'คำราชาศัพท์ที่ออกสอบบ่อย',
  'Newton’s Laws of Motion',
];

export function LibraryModal({
  isOpen,
  onClose,
  initialTab = 'topic',
  decks,
  activeDeckId,
  onSelectDeck,
  onUploadPdf,
  onGenerateTopic,
  onImportJson,
  onExportDeck,
  onDeleteDeck,
  isGenerating,
  progressMessage,
  liveThoughts = '',
  uploadError,
  hasApiKey,
  onOpenSettings,
}) {
  const pdfInputRef = useRef(null);
  const jsonInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [createTab, setCreateTab] = useState(initialTab);
  const [lastPdfFiles, setLastPdfFiles] = useState([]);

  // Custom topic form state
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState('High School (ม.ปลาย)');
  const [language, setLanguage] = useState('auto');
  const [questionCount, setQuestionCount] = useState(6);
  const [focusNotes, setFocusNotes] = useState('');

  if (!isOpen) return null;

  const handleTopicSubmit = (e) => {
    e.preventDefault();
    if (!topic.trim() || isGenerating) return;
    onGenerateTopic({
      topic: topic.trim(),
      level,
      language,
      questionCount: Number(questionCount) || 6,
      focusNotes: focusNotes.trim(),
    });
  };

  const handlePdfFiles = (files) => {
    const allFiles = Array.from(files || []);
    if (allFiles.length === 0) return;
    const pdfFiles = allFiles.filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdfFiles.length === 0) {
      alert('Please select PDF file(s) (.pdf).');
      return;
    }
    setLastPdfFiles(pdfFiles);
    onUploadPdf(pdfFiles);
  };

  const handleJsonImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    onImportJson(text);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm anim-backdrop">
      <div
        className="w-full max-w-2xl max-h-[90dvh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden anim-modal"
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
          {/* Create Mode Switcher: Tell AI Topic vs Upload PDF */}
          <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-950/80 border border-slate-800">
            <button
              type="button"
              onClick={() => setCreateTab('topic')}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all ${
                createTab === 'topic'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              Tell AI What to Study
            </button>
            <button
              type="button"
              onClick={() => setCreateTab('pdf')}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all ${
                createTab === 'pdf'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileUp className="w-4 h-4" />
              Upload PDF
            </button>
          </div>

          {createTab === 'topic' ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-5">
              {isGenerating ? (
                <div className="py-4 flex flex-col items-center gap-3 text-center">
                  <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                  <div className="text-sm font-medium text-indigo-200 flex items-center gap-2">
                    <span>{progressMessage}</span>
                    <ElapsedTimer isRunning={isGenerating} />
                  </div>
                  <p className="text-xs text-slate-400">
                    Creating concept cards, exam traps, mini-drills &amp; practice questions
                  </p>
                  <LiveThoughtBox thoughts={liveThoughts} />
                </div>
              ) : (
                <form onSubmit={handleTopicSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="study-topic-input"
                      className="block text-sm font-semibold text-white"
                    >
                      What do you want to study today?
                    </label>
                    <textarea
                      id="study-topic-input"
                      rows={2}
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="e.g. สรุปเรื่องเจตนาของผู้ส่งสาร, Cell mitosis vs meiosis, or Quadratic formula exam traps..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder:text-slate-500 font-thai focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {TOPIC_EXAMPLES.map((ex) => (
                        <button
                          key={ex}
                          type="button"
                          onClick={() => setTopic(ex)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-[11px] sm:text-xs text-slate-300 font-thai transition-colors"
                        >
                          {ex}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="study-level"
                        className="block text-xs font-medium text-slate-400"
                      >
                        Level
                      </label>
                      <select
                        id="study-level"
                        value={level}
                        onChange={(e) => setLevel(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="Beginner / Middle School (ม.ต้น)">Middle School (ม.ต้น)</option>
                        <option value="High School (ม.ปลาย)">High School (ม.ปลาย)</option>
                        <option value="Exam Prep (A-Level / TGAT / SAT)">Exam Prep</option>
                        <option value="University">University</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="study-language"
                        className="block text-xs font-medium text-slate-400"
                      >
                        Language
                      </label>
                      <select
                        id="study-language"
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="auto">Auto (match topic)</option>
                        <option value="th">ไทย (Thai)</option>
                        <option value="en">English</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="study-qcount"
                        className="block text-xs font-medium text-slate-400"
                      >
                        Questions
                      </label>
                      <select
                        id="study-qcount"
                        value={questionCount}
                        onChange={(e) => setQuestionCount(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value={4}>4 questions</option>
                        <option value={6}>6 questions</option>
                        <option value={8}>8 questions</option>
                        <option value={10}>10 questions</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="study-focus-notes"
                      className="block text-xs font-medium text-slate-400"
                    >
                      Optional instructions / focus
                    </label>
                    <input
                      id="study-focus-notes"
                      type="text"
                      value={focusNotes}
                      onChange={(e) => setFocusNotes(e.target.value)}
                      placeholder="e.g. emphasize common exam traps, include step-by-step worked examples"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-500 font-thai focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  {!hasApiKey ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSettings();
                      }}
                      className="w-full min-h-[48px] px-5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 text-sm font-medium hover:bg-amber-500/30 transition-colors"
                    >
                      Add Gemini API Key in Settings First
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!topic.trim()}
                      className="w-full min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg transition-all"
                    >
                      <Sparkles className="w-4 h-4" />
                      Generate Interactive Study Deck
                    </button>
                  )}

                  {uploadError && (
                    <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-200 text-left flex flex-wrap items-center justify-between gap-2">
                      <span className="flex-1">{uploadError}</span>
                      {topic.trim() && (
                        <button
                          type="submit"
                          className="min-h-[34px] px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-100 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Retry
                        </button>
                      )}
                    </div>
                  )}
                </form>
              )}
            </div>
          ) : (
            /* Native PDF Upload Zone */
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
                multiple
                className="hidden"
                onChange={(e) => {
                  handlePdfFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              {isGenerating ? (
                <div className="py-4 flex flex-col items-center gap-3">
                  <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                  <div className="text-sm font-medium text-indigo-200 flex items-center gap-2">
                    <span>{progressMessage}</span>
                    <ElapsedTimer isRunning={isGenerating} />
                  </div>
                  <p className="text-xs text-slate-400">
                    Using native Gemini PDF vision to preserve Thai script, underlines &amp; markers
                  </p>
                  <LiveThoughtBox thoughts={liveThoughts} />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="mx-auto w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                    <FileUp className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Upload PDF Worksheet(s) or Study Notes
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                      Select or drop one or multiple PDFs — large files (over 10 MB, including
                      200 MB+) automatically upload in 8 MB chunks via the Gemini Files API so
                      your browser never runs out of memory.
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
                      Choose PDF File(s)
                    </button>
                  )}

                  {uploadError && (
                    <div className="mt-2 p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-200 text-left flex flex-wrap items-center justify-between gap-2">
                      <span className="flex-1">{uploadError}</span>
                      {lastPdfFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onUploadPdf(lastPdfFiles)}
                          className="min-h-[34px] px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-100 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Retry
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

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
                  className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 overflow-hidden ${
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
                    className="flex-1 min-w-0 text-left min-h-[44px] flex items-start gap-3"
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
                    <div className="min-w-0 flex-1">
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
