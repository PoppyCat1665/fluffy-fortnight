import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  PenLine,
  RefreshCw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { findDistractorForOption } from '../services/quizFeedback.js';
import { DrawingBoard } from './DrawingBoard.jsx';
import { ElapsedTimer } from './ElapsedTimer.jsx';
import { HtmlWidgetCard } from './HtmlWidgetCard.jsx';
import { LiveThoughtBox } from './LiveThoughtBox.jsx';
import { RichThaiText } from './RichThaiText.jsx';

function hasSavedDrawing(storageKey) {
  try {
    return Boolean(localStorage.getItem(`studyforge_drawing_v1:${storageKey}`));
  } catch {
    return false;
  }
}

export function Phase2Quiz({
  deck,
  progress,
  onRecordAnswer,
  onResetProgress,
  onGenerateBonus,
  isGeneratingBonus,
  bonusThoughts = '',
  bonusError,
  hasApiKey,
  onOpenSettings,
  onFixQuestionWidget,
  onUndoQuestionWidget,
  onRemoveQuestionWidget,
  fixingWidgetId,
  widgetFixErrors,
}) {
  const [mode, setMode] = useState('all'); // 'all' | 'mistakes'
  const [currentIndex, setCurrentIndex] = useState(0);
  // Local answer selection per attempt so user can re-answer in Review Mistakes mode
  const [sessionAnswers, setSessionAnswers] = useState({});
  const [openBoards, setOpenBoards] = useState({});
  const [boardHasContent, setBoardHasContent] = useState({});

  const allQuestions = useMemo(() => deck.questions || [], [deck.questions]);
  const mistakeIds = useMemo(() => progress?.mistakeIds || [], [progress?.mistakeIds]);
  const masteredIds = useMemo(() => progress?.masteredIds || [], [progress?.masteredIds]);

  const visibleQuestions = useMemo(() => {
    if (mode === 'mistakes') {
      return allQuestions.filter((q) => mistakeIds.includes(q.id));
    }
    return allQuestions;
  }, [allQuestions, mode, mistakeIds]);

  const safeIndex = Math.min(currentIndex, Math.max(0, visibleQuestions.length - 1));
  const activeQuestion = visibleQuestions[safeIndex];

  const attemptKey = activeQuestion ? `${mode}:${activeQuestion.id}` : '';
  const selectedOptionIdx = sessionAnswers[attemptKey];
  const isAnswered = typeof selectedOptionIdx === 'number';
  const isCorrect = activeQuestion && selectedOptionIdx === activeQuestion.correctIndex;

  const handleSelectOption = (optIdx) => {
    if (!activeQuestion || isAnswered) return;
    setSessionAnswers((prev) => ({ ...prev, [attemptKey]: optIdx }));
    const correct = optIdx === activeQuestion.correctIndex;
    onRecordAnswer(activeQuestion.id, correct);
  };

  const handleSwitchMode = (nextMode) => {
    setMode(nextMode);
    setCurrentIndex(0);
    if (nextMode === 'mistakes') {
      // Clear previous mistake-mode selections so user gets a fresh retry
      setSessionAnswers((prev) => {
        const cleaned = {};
        for (const [k, v] of Object.entries(prev)) {
          if (!k.startsWith('mistakes:')) cleaned[k] = v;
        }
        return cleaned;
      });
    }
  };

  const handleRetryMistakes = () => {
    setSessionAnswers((prev) => {
      const cleaned = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith('mistakes:')) cleaned[k] = v;
      }
      return cleaned;
    });
    setCurrentIndex(0);
  };

  const masteredCount = allQuestions.filter((q) => masteredIds.includes(q.id)).length;

  return (
    <div className="space-y-6">
      {/* Top Quiz Control Bar */}
      <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSwitchMode('all')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-medium border transition-colors ${
              mode === 'all'
                ? 'bg-indigo-600 border-indigo-500 text-white'
                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            All Questions ({allQuestions.length})
          </button>

          <button
            type="button"
            onClick={() => handleSwitchMode('mistakes')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-medium border transition-colors inline-flex items-center gap-2 ${
              mode === 'mistakes'
                ? 'bg-amber-600 border-amber-500 text-white'
                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            Review Mistakes
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                mistakeIds.length > 0
                  ? 'bg-rose-500/25 text-rose-200'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {mistakeIds.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-emerald-400" />
            Mastered: <strong className="text-white">{masteredCount}</strong>/{allQuestions.length}
          </div>

          <button
            type="button"
            onClick={() => {
              setSessionAnswers({});
              setCurrentIndex(0);
              onResetProgress();
            }}
            className="min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium inline-flex items-center gap-1.5"
            title="Reset quiz progress"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Review Mistakes Empty / Celebration State */}
      {mode === 'mistakes' && visibleQuestions.length === 0 ? (
        <div className="rounded-3xl bg-slate-900/90 border border-emerald-500/30 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <Trophy className="w-7 h-7" />
          </div>
          <h3 className="text-xl font-bold text-white">Zero Mistakes Remaining!</h3>
          <p className="text-sm text-slate-300 max-w-md mx-auto">
            You&apos;ve mastered every missed question in this deck. Try generating bonus practice
            questions to challenge yourself further.
          </p>
          <button
            type="button"
            onClick={() => handleSwitchMode('all')}
            className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
          >
            Back to All Questions
          </button>
        </div>
      ) : activeQuestion ? (
        <div className="space-y-5">
          {/* Question Number Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {visibleQuestions.map((q, idx) => {
              const qAttempt = sessionAnswers[`${mode}:${q.id}`];
              const isCurrent = idx === safeIndex;
              const wasMastered = masteredIds.includes(q.id);
              const inMistakes = mistakeIds.includes(q.id);

              let pillStyle = 'bg-slate-900 border-slate-800 text-slate-400';
              if (isCurrent) {
                pillStyle = 'bg-indigo-600 border-indigo-500 text-white';
              } else if (typeof qAttempt === 'number') {
                pillStyle =
                  qAttempt === q.correctIndex
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/50 text-rose-300';
              } else if (wasMastered) {
                pillStyle = 'bg-emerald-950/50 border-emerald-700/50 text-emerald-300';
              } else if (inMistakes) {
                pillStyle = 'bg-amber-950/50 border-amber-700/50 text-amber-300';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border text-sm font-semibold shrink-0 font-thai transition-colors ${pillStyle}`}
                >
                  {q.questionNumber}
                  {q.isBonus ? '★' : ''}
                </button>
              );
            })}
          </div>

          {/* Active Question Card */}
          <div
            key={`${mode}-${activeQuestion.id}`}
            className="rounded-3xl bg-slate-900/90 border border-slate-800 p-5 sm:p-7 shadow-xl space-y-5 anim-swap"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-bold font-thai">
                  ข้อที่ {activeQuestion.questionNumber}
                </span>
                {activeQuestion.isBonus && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                    AI Bonus
                  </span>
                )}
              </div>

              {(() => {
                const qKey = `${deck.id}:q:${activeQuestion.id}`;
                const isBoardOpen = Boolean(openBoards[activeQuestion.id]);
                const hasInk =
                  boardHasContent[qKey] !== undefined
                    ? boardHasContent[qKey]
                    : hasSavedDrawing(qKey);
                return (
                  <button
                    type="button"
                    onClick={() =>
                      setOpenBoards((prev) => ({
                        ...prev,
                        [activeQuestion.id]: !prev[activeQuestion.id],
                      }))
                    }
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                      isBoardOpen
                        ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    }`}
                    title="Toggle scratchpad for this question"
                  >
                    <PenLine className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isBoardOpen ? 'Hide Board' : 'Scratchpad'}</span>
                    {hasInk && (
                      <span
                        className="w-2 h-2 rounded-full bg-emerald-400"
                        title="Saved drawing"
                      />
                    )}
                  </button>
                );
              })()}
            </div>

            {/* Multi-part Dialogue / Passage Stimulus */}
            {activeQuestion.passageLines?.length > 0 && (
              <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4 sm:p-5 space-y-2.5">
                {activeQuestion.passageTitle && (
                  <div className="text-xs font-semibold uppercase tracking-wider text-cyan-400 font-thai">
                    <RichThaiText text={activeQuestion.passageTitle} />
                  </div>
                )}
                <div className="space-y-2">
                  {activeQuestion.passageLines.map((line, lIdx) => (
                    <div
                      key={lIdx}
                      className="text-sm sm:text-base text-slate-200 font-thai flex items-baseline gap-2"
                    >
                      {line.speaker && (
                        <span className="font-semibold text-indigo-300 shrink-0">
                          {line.speaker}:
                        </span>
                      )}
                      {line.marker && (
                        <span className="font-bold text-cyan-300 shrink-0">{line.marker}</span>
                      )}
                      <span>
                        <RichThaiText text={line.text} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Question Prompt */}
            <h3 className="text-base sm:text-lg font-bold text-white font-thai leading-relaxed">
              <RichThaiText text={activeQuestion.questionText} />
            </h3>

            {/* Embedded Interactive HTML Widgets / Diagrams on Question */}
            {activeQuestion.widgets?.length > 0 && (
              <div className="space-y-3">
                {activeQuestion.widgets.map((widget) => (
                  <HtmlWidgetCard
                    key={widget.id}
                    widget={widget}
                    onFixWidget={(wId, note) =>
                      onFixQuestionWidget?.(activeQuestion.id, wId, note)
                    }
                    onUndoWidget={(wId) => onUndoQuestionWidget?.(activeQuestion.id, wId)}
                    onRemove={(wId) => onRemoveQuestionWidget?.(activeQuestion.id, wId)}
                    isFixing={fixingWidgetId === widget.id}
                    fixError={widgetFixErrors?.[widget.id] || ''}
                  />
                ))}
              </div>
            )}

            {/* Options */}
            <div className="space-y-2.5">
              {activeQuestion.options.map((opt, oIdx) => {
                const isThisSelected = selectedOptionIdx === oIdx;
                const isThisCorrect = oIdx === activeQuestion.correctIndex;

                let optClass =
                  'bg-slate-950/70 border-slate-800 text-slate-200 hover:border-indigo-500/60 hover:bg-slate-900';
                if (isAnswered) {
                  if (isThisCorrect) {
                    optClass = 'bg-emerald-500/15 border-emerald-500 text-emerald-100';
                  } else if (isThisSelected) {
                    optClass = 'bg-rose-500/15 border-rose-500 text-rose-100';
                  } else {
                    optClass = 'bg-slate-950/40 border-slate-800/70 text-slate-400';
                  }
                }

                return (
                  <button
                    key={oIdx}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleSelectOption(oIdx)}
                    className={`w-full min-h-[52px] px-4 py-3.5 rounded-2xl border text-left flex items-start justify-between gap-3 transition-all ${optClass}`}
                  >
                    <div className="flex items-baseline gap-3 text-sm sm:text-base font-thai">
                      <span className="font-bold text-indigo-300 shrink-0">{opt.label}</span>
                      <span>
                        <RichThaiText text={opt.text} />
                      </span>
                    </div>

                    {isAnswered && isThisCorrect && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                    {isAnswered && isThisSelected && !isThisCorrect && (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Deep Answer Explanations */}
            {isAnswered && (() => {
              const selectedOption = activeQuestion.options[selectedOptionIdx];
              const correctOption = activeQuestion.options[activeQuestion.correctIndex];
              const chosenDistractor = !isCorrect
                ? findDistractorForOption(activeQuestion, selectedOptionIdx)
                : null;
              const remainingDistractors = (activeQuestion.distractorExplanations || []).filter(
                (d) => d !== chosenDistractor
              );

              return (
                <div className="space-y-3 pt-2">
                  {/* Chosen wrong option explanation */}
                  {!isCorrect && selectedOption && (
                    <div className="p-4 rounded-2xl border bg-rose-950/35 border-rose-500/40 space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                        <span>
                          ✗ Added to Review Mistakes · ตัวเลือกที่คุณเลือก ({selectedOption.label})
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-rose-100 font-thai">
                        <span className="text-rose-300 mr-1.5">{selectedOption.label}</span>
                        <RichThaiText text={selectedOption.text} />
                      </div>
                      <p className="text-sm text-slate-100 font-thai leading-relaxed">
                        {chosenDistractor?.reason ? (
                          <RichThaiText text={chosenDistractor.reason} />
                        ) : (
                          'ตัวเลือกนี้ไม่ใช่คำตอบที่ถูกต้อง'
                        )}
                      </p>
                    </div>
                  )}

                  {/* Correct answer explanation */}
                  <div className="p-4 rounded-2xl border bg-emerald-950/35 border-emerald-500/40 space-y-1.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                      {isCorrect ? (
                        <span>✓ Correct · เหตุผลที่ข้อนี้ถูกต้อง</span>
                      ) : (
                        <span>
                          ✓ Correct Answer ({correctOption?.label}) · เหตุผลที่ข้อที่ถูกคือ{' '}
                          {correctOption?.label}
                        </span>
                      )}
                    </div>
                    {!isCorrect && correctOption && (
                      <div className="text-sm font-semibold text-emerald-100 font-thai">
                        <span className="text-emerald-300 mr-1.5">{correctOption.label}</span>
                        <RichThaiText text={correctOption.text} />
                      </div>
                    )}
                    <p className="text-sm text-slate-100 font-thai leading-relaxed">
                      <RichThaiText text={activeQuestion.correctExplanation} />
                    </p>
                  </div>

                  {/* Other Distractor Explanations */}
                  {remainingDistractors.length > 0 && (
                    <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Why the other options are distractors · ทำไมตัวเลือกอื่นจึงผิด
                      </div>
                      <div className="space-y-1.5">
                        {remainingDistractors.map((d, idx) => (
                          <div
                            key={idx}
                            className="text-xs sm:text-sm text-slate-300 font-thai flex items-baseline gap-2"
                          >
                            <span className="font-bold text-rose-300 shrink-0">
                              {d.optionLabel}
                            </span>
                            <span>
                              <RichThaiText text={d.reason} />
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Question Navigation */}
            {openBoards[activeQuestion.id] && (
              <div className="pt-1 anim-swap">
                <DrawingBoard
                  storageKey={`${deck.id}:q:${activeQuestion.id}`}
                  title={`${deck.title} Q${activeQuestion.questionNumber}`}
                  heightClass="h-[280px] sm:h-[340px]"
                  onChangeHasContent={(has) =>
                    setBoardHasContent((prev) => ({
                      ...prev,
                      [`${deck.id}:q:${activeQuestion.id}`]: has,
                    }))
                  }
                  onClose={() =>
                    setOpenBoards((prev) => ({ ...prev, [activeQuestion.id]: false }))
                  }
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-sm text-slate-200 inline-flex items-center gap-1.5"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>

              {mode === 'mistakes' && safeIndex === visibleQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={handleRetryMistakes}
                  className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-4 h-4" />
                  Run Next Review Round
                </button>
              ) : (
                <button
                  type="button"
                  disabled={safeIndex >= visibleQuestions.length - 1}
                  onClick={() =>
                    setCurrentIndex((i) => Math.min(visibleQuestions.length - 1, i + 1))
                  }
                  className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-35 text-sm text-white inline-flex items-center gap-1.5"
                >
                  Next Question
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Generate Bonus Practice Questions */}
      <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            Want More Practice?
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Generate 3 new non-duplicate questions matching this worksheet&apos;s style &amp; traps
          </p>
        </div>

        {!hasApiKey ? (
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[44px] px-4 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 text-sm font-medium shrink-0"
          >
            Add API Key to Generate
          </button>
        ) : (
          <button
            type="button"
            disabled={isGeneratingBonus}
            onClick={onGenerateBonus}
            className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2 shrink-0"
          >
            {isGeneratingBonus ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating...</span>
                <ElapsedTimer isRunning={isGeneratingBonus} className="text-indigo-200" />
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Bonus Practice Questions
              </>
            )}
          </button>
        )}
      </div>

      {isGeneratingBonus && bonusThoughts && (
        <LiveThoughtBox thoughts={bonusThoughts} />
      )}

      {bonusError && (
        <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs sm:text-sm text-rose-200 flex flex-wrap items-center justify-between gap-2">
          <span className="flex-1">{bonusError}</span>
          <button
            type="button"
            onClick={onGenerateBonus}
            className="min-h-[34px] px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-100 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
