import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  HelpCircle,
  Layers,
  Lightbulb,
  RotateCw,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { HtmlWidgetCard } from './HtmlWidgetCard.jsx';
import { RichThaiText } from './RichThaiText.jsx';

export function Phase1Learn({
  deck,
  activeCardIndex,
  onChangeCardIndex,
  onGoToQuiz,
  onFixCardWidget,
  onUndoCardWidget,
  onRemoveCardWidget,
  fixingWidgetId,
  cardWidgetFixErrors,
}) {
  const [expandedTraps, setExpandedTraps] = useState({});
  const [activeDrillTab, setActiveDrillTab] = useState('dialogue'); // 'dialogue' | 'flashcards' | 'traps'

  // Dialogue classification state: { [drillId]: { [lineIdx]: selectedCategory } }
  const [dialogueSelections, setDialogueSelections] = useState({});
  const [selectedLineKey, setSelectedLineKey] = useState(null);
  const [dialogueHints, setDialogueHints] = useState({});

  // Flashcard state
  const [flashIndex, setFlashIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Trap puzzle state
  const [puzzleAnswers, setPuzzleAnswers] = useState({});
  const [puzzleHints, setPuzzleHints] = useState({});

  // Touch swipe tracking for concept cards
  const touchStartX = useRef(null);

  const cards = deck.conceptCards || [];
  const activeCard = cards[activeCardIndex] || cards[0];

  const dialogueDrills = deck.miniDrills?.dialogueClassifications || [];
  const flashcards = deck.miniDrills?.flashcards || [];
  const trapPuzzles = deck.miniDrills?.trapPuzzles || [];

  const toggleTrap = (cardId, trapIdx) => {
    const key = `${cardId}-${trapIdx}`;
    setExpandedTraps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) > 55) {
      if (diff < 0 && activeCardIndex < cards.length - 1) {
        onChangeCardIndex(activeCardIndex + 1);
      } else if (diff > 0 && activeCardIndex > 0) {
        onChangeCardIndex(activeCardIndex - 1);
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Concept Cards & Exam Trap Alerts */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2 font-thai">
              <Sparkles className="w-5 h-5 text-indigo-400 shrink-0" />
              สรุปหลักการและจุดหลอก (Learn First)
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Swipe or tap through core concepts before taking the practice test
            </p>
          </div>
        </div>

        {/* Card Step Pills */}
        {cards.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {cards.map((card, idx) => {
              const isCurrent = idx === activeCardIndex;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onChangeCardIndex(idx)}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium shrink-0 transition-all border font-thai ${
                    isCurrent
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-950/50'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {idx + 1}. <RichThaiText text={card.category || `Concept ${idx + 1}`} />
                </button>
              );
            })}
          </div>
        )}

        {/* Active Concept Card */}
        {activeCard && (
          <div
            key={activeCard.id}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="rounded-3xl bg-slate-900/90 border border-slate-800 p-5 sm:p-7 shadow-xl space-y-5 anim-swap"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-thai">
                <RichThaiText text={activeCard.category} />
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Card {activeCardIndex + 1} / {cards.length}
              </span>
            </div>

            <h3 className="text-xl sm:text-2xl font-bold text-white font-thai leading-snug">
              <RichThaiText text={activeCard.title} />
            </h3>

            <p className="text-sm sm:text-base text-slate-200 font-thai leading-relaxed">
              <RichThaiText text={activeCard.explanation} />
            </p>

            {/* Key Rule */}
            {activeCard.keyRule && (
              <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 flex items-start gap-3">
                <Lightbulb className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-indigo-300 mb-1">
                    Key Rule · หลักสังเกตสำคัญ
                  </div>
                  <p className="text-sm sm:text-base text-indigo-100 font-thai">
                    <RichThaiText text={activeCard.keyRule} />
                  </p>
                </div>
              </div>
            )}

            {/* Examples from Worksheet */}
            {activeCard.examples?.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Examples from Worksheet · ตัวอย่างจากแบบฝึกหัด
                </div>
                <div className="space-y-2">
                  {activeCard.examples.map((ex, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-sm sm:text-base text-slate-200 font-thai"
                    >
                      <RichThaiText text={ex} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Collapsible Exam Trap Alerts */}
            {activeCard.examTraps?.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Common Exam Traps · จุดหลอกที่พบบ่อย
                </div>
                <div className="space-y-2">
                  {activeCard.examTraps.map((trapItem, tIdx) => {
                    const isOpen = !!expandedTraps[`${activeCard.id}-${tIdx}`];
                    return (
                      <div
                        key={tIdx}
                        className="rounded-2xl bg-amber-950/20 border border-amber-500/30 overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => toggleTrap(activeCard.id, tIdx)}
                          className="w-full min-h-[48px] px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-amber-500/10 transition-colors"
                        >
                          <span className="text-sm font-semibold text-amber-200 font-thai">
                            <RichThaiText text={trapItem.trap} />
                          </span>
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-amber-400 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-amber-400 shrink-0" />
                          )}
                        </button>
                        <div className="collapse-grid" data-open={isOpen ? 'true' : 'false'}>
                          <div className="collapse-inner">
                            <div className="px-4 pb-3.5 pt-1 text-sm text-amber-100/90 border-t border-amber-500/20 font-thai">
                              <span className="font-semibold text-amber-300">วิธีจับจุดหลอก: </span>
                              <RichThaiText text={trapItem.howToSpot} />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Embedded Interactive HTML Widgets / Animations */}
            {activeCard.widgets?.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  Interactive Simulations &amp; Widgets ({activeCard.widgets.length})
                </div>
                <div className="space-y-3">
                  {activeCard.widgets.map((widget) => (
                    <HtmlWidgetCard
                      key={widget.id}
                      widget={widget}
                      onFixWidget={(wId, note) => onFixCardWidget(activeCard.id, wId, note)}
                      onUndoWidget={(wId) => onUndoCardWidget(activeCard.id, wId)}
                      onRemove={(wId) => onRemoveCardWidget(activeCard.id, wId)}
                      isFixing={fixingWidgetId === widget.id}
                      fixError={cardWidgetFixErrors?.[widget.id] || ''}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Card Navigation */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
              <button
                type="button"
                disabled={activeCardIndex === 0}
                onClick={() => onChangeCardIndex(activeCardIndex - 1)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-slate-200 text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>

              <button
                type="button"
                disabled={activeCardIndex >= cards.length - 1}
                onClick={() => onChangeCardIndex(activeCardIndex + 1)}
                className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-35 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                Next Card
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Interactive Guided Mini-Drills */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-cyan-400 shrink-0" />
              Interactive Guided Mini-Drills
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Low-stakes warm-up before the full practice test
            </p>
          </div>
        </div>

        {/* Drill Mode Tabs */}
        <div className="flex flex-wrap gap-2">
          {dialogueDrills.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveDrillTab('dialogue')}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-medium border transition-colors ${
                activeDrillTab === 'dialogue'
                  ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Tap-to-Classify Dialogue ({dialogueDrills.length})
            </button>
          )}
          {flashcards.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveDrillTab('flashcards')}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-medium border transition-colors inline-flex items-center gap-1.5 ${
                activeDrillTab === 'flashcards'
                  ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-4 h-4" />
              Flip Flashcards ({flashcards.length})
            </button>
          )}
          {trapPuzzles.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveDrillTab('traps')}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-medium border transition-colors inline-flex items-center gap-1.5 ${
                activeDrillTab === 'traps'
                  ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
              Spot the Trap ({trapPuzzles.length})
            </button>
          )}
        </div>

        {/* Drill 1: Tap-to-Classify Dialogue */}
        {activeDrillTab === 'dialogue' && dialogueDrills.length > 0 && (
          <div className="space-y-5">
            {dialogueDrills.map((drill) => {
              const selections = dialogueSelections[drill.id] || {};
              return (
                <div
                  key={drill.id}
                  className="rounded-3xl bg-slate-900/90 border border-slate-800 p-5 sm:p-6 space-y-5"
                >
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-white font-thai">
                      <RichThaiText text={drill.title} />
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-400 mt-1 font-thai">
                      <RichThaiText text={drill.instruction} />
                    </p>
                  </div>

                  {/* Dialogue Lines */}
                  <div className="space-y-3">
                    {drill.lines.map((line, lIdx) => {
                      const lineKey = `${drill.id}-${lIdx}`;
                      const isSelected = selectedLineKey === lineKey;
                      const chosen = selections[lIdx];
                      const isCorrect = chosen && chosen === line.correctCategory;
                      const showHint = !!dialogueHints[lineKey];

                      return (
                        <div
                          key={lIdx}
                          className={`rounded-2xl border p-4 transition-all ${
                            isSelected
                              ? 'bg-cyan-950/30 border-cyan-500 ring-1 ring-cyan-500/40'
                              : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedLineKey(lineKey)}
                            className="w-full text-left min-h-[44px] flex items-start justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {line.marker && (
                                  <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 text-xs font-bold font-thai">
                                    {line.marker}
                                  </span>
                                )}
                                {line.speaker && (
                                  <span className="text-xs font-semibold text-slate-400 font-thai">
                                    {line.speaker}:
                                  </span>
                                )}
                              </div>
                              <p className="text-sm sm:text-base text-slate-100 font-thai">
                                <RichThaiText text={line.text} />
                              </p>
                            </div>

                            {chosen ? (
                              <span
                                className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 font-thai ${
                                  isCorrect
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                }`}
                              >
                                {isCorrect ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : (
                                  <XCircle className="w-3.5 h-3.5" />
                                )}
                                <RichThaiText text={chosen} />
                              </span>
                            ) : (
                              <span className="shrink-0 text-xs text-cyan-400 font-medium">
                                {isSelected ? 'เลือกประเภทด้านล่าง ↓' : 'แตะเพื่อจำแนก'}
                              </span>
                            )}
                          </button>

                          {/* Category Picker when line is active */}
                          {isSelected && (
                            <div className="mt-3 pt-3 border-t border-slate-800 space-y-2.5">
                              <div className="flex flex-wrap gap-2">
                                {drill.categories.map((cat) => (
                                  <button
                                    key={cat}
                                    type="button"
                                    onClick={() =>
                                      setDialogueSelections((prev) => ({
                                        ...prev,
                                        [drill.id]: {
                                          ...(prev[drill.id] || {}),
                                          [lIdx]: cat,
                                        },
                                      }))
                                    }
                                    className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium border font-thai transition-colors ${
                                      chosen === cat
                                        ? 'bg-indigo-600 border-indigo-500 text-white'
                                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                                    }`}
                                  >
                                    <RichThaiText text={cat} />
                                  </button>
                                ))}
                                {line.hint && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDialogueHints((prev) => ({
                                        ...prev,
                                        [lineKey]: !prev[lineKey],
                                      }))
                                    }
                                    className="min-h-[44px] px-3 rounded-xl text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 inline-flex items-center gap-1"
                                  >
                                    <HelpCircle className="w-3.5 h-3.5" />
                                    Hint
                                  </button>
                                )}
                              </div>

                              {showHint && (
                                <p className="text-xs text-amber-200/90 font-thai">
                                  💡 <RichThaiText text={line.hint} />
                                </p>
                              )}
                            </div>
                          )}

                          {/* Feedback once answered */}
                          {chosen && (() => {
                            const chosenReason = line.categoryExplanations?.find(
                              (c) => c.category?.trim() === chosen.trim()
                            )?.reason;

                            if (isCorrect) {
                              return (
                                <div className="mt-2.5 text-xs sm:text-sm font-thai p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-200">
                                  <span className="font-semibold">
                                    ✓ ถูกต้อง (<RichThaiText text={line.correctCategory} />):{' '}
                                  </span>
                                  <RichThaiText text={line.explanation} />
                                </div>
                              );
                            }

                            return (
                              <div className="mt-2.5 space-y-2">
                                <div className="text-xs sm:text-sm font-thai p-3 rounded-xl bg-rose-950/40 border border-rose-500/35 text-rose-200 space-y-1">
                                  <div className="font-semibold text-rose-300">
                                    ✗ คุณเลือก &ldquo;<RichThaiText text={chosen} />&rdquo;
                                  </div>
                                  <div className="text-slate-200">
                                    <RichThaiText
                                      text={
                                        chosenReason ||
                                        `ตัวเลือก "${chosen}" ยังไม่ตรงกับข้อความนี้`
                                      }
                                    />
                                  </div>
                                </div>
                                <div className="text-xs sm:text-sm font-thai p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-200 space-y-1">
                                  <div className="font-semibold text-emerald-300">
                                    ✓ คำตอบที่ถูกคือ &ldquo;<RichThaiText text={line.correctCategory} />&rdquo;
                                  </div>
                                  <div className="text-slate-100">
                                    <RichThaiText text={line.explanation} />
                                  </div>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Drill 2: Flip Flashcards */}
        {activeDrillTab === 'flashcards' && flashcards.length > 0 && (
          <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Tap card to flip</span>
              <span className="font-mono">
                {flashIndex + 1} / {flashcards.length}
              </span>
            </div>

            <div className="perspective-1000">
              <button
                type="button"
                onClick={() => setIsFlipped((f) => !f)}
                className="w-full min-h-[220px] text-left relative flashcard-flip transform-style-3d cursor-pointer"
                style={{ transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
              >
                {/* Front */}
                <div className="absolute inset-0 backface-hidden rounded-2xl bg-slate-950 border border-slate-700 p-6 flex flex-col justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                    Front · คำถาม / จุดสังเกต
                  </span>
                  <p className="text-lg sm:text-xl font-bold text-white font-thai">
                    <RichThaiText text={flashcards[flashIndex]?.front} />
                  </p>
                  <span className="text-xs text-slate-500 inline-flex items-center gap-1.5">
                    <RotateCw className="w-3.5 h-3.5" />
                    Tap to reveal answer
                  </span>
                </div>

                {/* Back */}
                <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl bg-indigo-950/50 border border-indigo-500/50 p-6 flex flex-col justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                    Answer · คำตอบและตัวอย่าง
                  </span>
                  <div className="space-y-2">
                    <p className="text-base sm:text-lg font-bold text-white font-thai">
                      <RichThaiText text={flashcards[flashIndex]?.back} />
                    </p>
                    {flashcards[flashIndex]?.example && (
                      <p className="text-xs sm:text-sm text-indigo-200 font-thai">
                        <RichThaiText text={flashcards[flashIndex].example} />
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-indigo-300/70 inline-flex items-center gap-1.5">
                    <RotateCw className="w-3.5 h-3.5" />
                    Tap to flip back
                  </span>
                </div>
              </button>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                disabled={flashIndex === 0}
                onClick={() => {
                  setIsFlipped(false);
                  setFlashIndex((i) => Math.max(0, i - 1));
                }}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-sm text-slate-200 inline-flex items-center gap-1.5"
              >
                <ChevronLeft className="w-4 h-4" />
                Prev
              </button>
              <button
                type="button"
                disabled={flashIndex >= flashcards.length - 1}
                onClick={() => {
                  setIsFlipped(false);
                  setFlashIndex((i) => Math.min(flashcards.length - 1, i + 1));
                }}
                className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-35 text-sm text-white inline-flex items-center gap-1.5"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Drill 3: Spot the Trap Mini-Puzzles */}
        {activeDrillTab === 'traps' && trapPuzzles.length > 0 && (
          <div className="space-y-4">
            {trapPuzzles.map((puzzle, pIdx) => {
              const selectedIdx = puzzleAnswers[puzzle.id];
              const answered = typeof selectedIdx === 'number';
              const isCorrect = selectedIdx === puzzle.correctIndex;
              const showHint = !!puzzleHints[puzzle.id];

              return (
                <div
                  key={puzzle.id}
                  className="rounded-3xl bg-slate-900/90 border border-slate-800 p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-amber-400">
                        Spot the Trap #{pIdx + 1}
                      </span>
                      <h3 className="text-base font-bold text-white font-thai">
                        <RichThaiText text={puzzle.prompt} />
                      </h3>
                      {puzzle.snippet && (
                        <p className="text-xs sm:text-sm text-slate-400 font-thai">
                          <RichThaiText text={puzzle.snippet} />
                        </p>
                      )}
                    </div>
                    {puzzle.hint && (
                      <button
                        type="button"
                        onClick={() =>
                          setPuzzleHints((prev) => ({ ...prev, [puzzle.id]: !prev[puzzle.id] }))
                        }
                        className="min-h-[44px] px-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs shrink-0 inline-flex items-center gap-1"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        Hint
                      </button>
                    )}
                  </div>

                  {showHint && (
                    <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/20 text-xs sm:text-sm text-amber-200 font-thai">
                      💡 <RichThaiText text={puzzle.hint} />
                    </div>
                  )}

                  <div className="space-y-2">
                    {puzzle.options.map((opt, oIdx) => {
                      const isThisSelected = selectedIdx === oIdx;
                      const isThisCorrect = oIdx === puzzle.correctIndex;
                      let btnStyle =
                        'bg-slate-950/70 border-slate-800 text-slate-200 hover:border-slate-700';
                      if (answered) {
                        if (isThisCorrect) {
                          btnStyle = 'bg-emerald-500/15 border-emerald-500 text-emerald-200';
                        } else if (isThisSelected) {
                          btnStyle = 'bg-rose-500/15 border-rose-500 text-rose-200';
                        }
                      }

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() =>
                            setPuzzleAnswers((prev) => ({ ...prev, [puzzle.id]: oIdx }))
                          }
                          className={`w-full min-h-[48px] px-4 py-3 rounded-xl border text-left text-sm font-thai transition-colors ${btnStyle}`}
                        >
                          <RichThaiText text={opt} />
                        </button>
                      );
                    })}
                  </div>

                  {answered && (
                    isCorrect ? (
                      <div className="p-3.5 rounded-xl text-xs sm:text-sm font-thai bg-emerald-950/40 border border-emerald-500/30 text-emerald-200">
                        <RichThaiText text={puzzle.feedback} />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="p-3.5 rounded-xl text-xs sm:text-sm font-thai bg-rose-950/40 border border-rose-500/35 text-rose-200 space-y-1">
                          <div className="font-semibold text-rose-300">
                            ✗ คุณเลือก: &ldquo;<RichThaiText text={puzzle.options[selectedIdx]} />&rdquo;
                          </div>
                          <div className="text-slate-200">
                            <RichThaiText
                              text={
                                puzzle.optionExplanations?.[selectedIdx] ||
                                'ตัวเลือกนี้ยังไม่ใช่คำตอบที่ถูกต้อง'
                              }
                            />
                          </div>
                        </div>
                        <div className="p-3.5 rounded-xl text-xs sm:text-sm font-thai bg-emerald-950/40 border border-emerald-500/30 text-emerald-200 space-y-1">
                          <div className="font-semibold text-emerald-300">
                            ✓ คำตอบที่ถูกคือ: &ldquo;<RichThaiText text={puzzle.options[puzzle.correctIndex]} />&rdquo;
                          </div>
                          <div className="text-slate-100">
                            <RichThaiText text={puzzle.feedback} />
                          </div>
                        </div>
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom CTA to Phase 2 */}
      <div className="pt-2">
        <button
          type="button"
          onClick={onGoToQuiz}
          className="w-full min-h-[52px] px-6 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white font-semibold text-base flex items-center justify-center gap-2 shadow-lg shadow-indigo-950/50 transition-all"
        >
          Ready for Phase 2: Practice Test ({deck.questions?.length || 0} Questions)
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
