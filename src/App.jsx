import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  ClipboardCheck,
  Download,
  FolderOpen,
  GraduationCap,
  KeyRound,
  PenLine,
  Plus,
} from 'lucide-react';
import { ChangelogModal } from './components/ChangelogModal.jsx';
import { DrawingBoard } from './components/DrawingBoard.jsx';
import { LibraryModal } from './components/LibraryModal.jsx';
import { Phase1Learn } from './components/Phase1Learn.jsx';
import { Phase2Quiz } from './components/Phase2Quiz.jsx';
import { RichThaiText } from './components/RichThaiText.jsx';
import { SettingsDrawer } from './components/SettingsDrawer.jsx';
import { TutorSlideOver } from './components/TutorSlideOver.jsx';
import { APP_VERSION } from './data/changelog.js';
import { SAMPLE_DECK } from './data/sampleDeck.js';
import { applyDeckPatch } from './services/deckEdit.js';
import {
  generateBonusQuestions,
  generateStudyDeckFromPdf,
  generateStudyDeckFromTopic,
  repairHtmlWidget,
} from './services/geminiApi.js';
import {
  exportDeckAsJson,
  getProviderMeta,
  loadActiveDeckId,
  loadDecks,
  loadProgress,
  loadProvider,
  loadProviderKeys,
  loadProviderModels,
  loadThinkingLevel,
  parseImportedDeckJson,
  saveActiveDeckId,
  saveDecks,
  saveProgress,
  saveProvider,
  saveProviderKeys,
  saveProviderModels,
  saveThinkingLevel,
} from './services/storage.js';

export default function App() {
  const [provider, setProvider] = useState(() => loadProvider());
  const [providerKeys, setProviderKeys] = useState(() => loadProviderKeys());
  const [providerModels, setProviderModels] = useState(() => loadProviderModels());
  const [thinkingLevel, setThinkingLevel] = useState(() => loadThinkingLevel());

  const activeProviderMeta = getProviderMeta(provider);
  const apiKey = providerKeys[provider] || '';
  const model = providerModels[provider] || activeProviderMeta.defaultModel;

  const [decks, setDecks] = useState(() => {
    const stored = loadDecks();
    if (stored && stored.length > 0) return stored;
    return [SAMPLE_DECK];
  });

  const [activeDeckId, setActiveDeckId] = useState(() => {
    const savedId = loadActiveDeckId();
    return savedId || SAMPLE_DECK.id;
  });

  const [progressMap, setProgressMap] = useState(() => loadProgress());

  const [phase, setPhase] = useState('learn'); // 'learn' | 'quiz'
  const [activeCardIndex, setActiveCardIndex] = useState(0);

  // Modals / Drawers
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [libraryTab, setLibraryTab] = useState('topic'); // 'topic' | 'pdf'
  const [isTutorOpen, setIsTutorOpen] = useState(false);
  const [isChangelogOpen, setIsChangelogOpen] = useState(false);
  const [isGlobalBoardOpen, setIsGlobalBoardOpen] = useState(false);

  // PDF generation & bonus states
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfProgressMsg, setPdfProgressMsg] = useState('');
  const [generationThoughts, setGenerationThoughts] = useState('');
  const [pdfError, setPdfError] = useState('');

  const [isGeneratingBonus, setIsGeneratingBonus] = useState(false);
  const [bonusThoughts, setBonusThoughts] = useState('');
  const [bonusError, setBonusError] = useState('');

  const [fixingCardWidgetId, setFixingCardWidgetId] = useState(null);
  const [cardWidgetFixErrors, setCardWidgetFixErrors] = useState({});

  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    const saved = saveDecks(decks);
    if (!saved) {
      setToast('Storage full — delete old decks so new topics are saved.');
    }
  }, [decks]);

  useEffect(() => {
    saveActiveDeckId(activeDeckId);
  }, [activeDeckId]);

  useEffect(() => {
    saveProgress(progressMap);
  }, [progressMap]);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) || decks[0],
    [decks, activeDeckId]
  );

  const cardCount = activeDeck?.conceptCards?.length || 0;
  const safeCardIndex = cardCount > 0 ? Math.min(activeCardIndex, cardCount - 1) : 0;
  const activeCard = activeDeck?.conceptCards?.[safeCardIndex] || null;
  const activeProgress = progressMap[activeDeck?.id] || { masteredIds: [], mistakeIds: [] };
  const activeTutorMessages = activeDeck?.tutorMessages || [];

  const handleUpdateTutorMessages = useCallback(
    (updater) => {
      const targetDeckId = activeDeck?.id;
      if (!targetDeckId) return;
      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== targetDeckId) return d;
          const current = Array.isArray(d.tutorMessages) ? d.tutorMessages : [];
          const next = typeof updater === 'function' ? updater(current) : updater;
          return { ...d, tutorMessages: next };
        })
      );
    },
    [activeDeck?.id]
  );

  const handleClearTutorMessages = useCallback(() => {
    handleUpdateTutorMessages([]);
    showToast('Cleared chat for this deck');
  }, [handleUpdateTutorMessages]);

  const handleApplyDeckPatch = useCallback(
    (patch) => {
      const targetDeckId = activeDeck?.id;
      if (!targetDeckId) return;
      setDecks((prev) =>
        prev.map((d) => (d.id === targetDeckId ? applyDeckPatch(d, patch) : d))
      );
      showToast('Updated study deck pages!');
    },
    [activeDeck?.id]
  );

  const handleRestoreDeckSnapshot = useCallback(
    (snapshot) => {
      const targetDeckId = activeDeck?.id;
      if (!targetDeckId || !snapshot) return;
      setDecks((prev) =>
        prev.map((d) => (d.id === targetDeckId ? applyDeckPatch(d, snapshot) : d))
      );
      showToast('Reverted page edit');
    },
    [activeDeck?.id]
  );

  // Listen for runtime errors reported by widgets pinned on concept cards
  useEffect(() => {
    const handleCardWidgetMessage = (event) => {
      const data = event?.data;
      if (!data || data.type !== 'WIDGET_ERROR' || !data.widgetId) return;
      const newErr = {
        message: String(data.message || 'Unknown widget error'),
        line: data.line ?? null,
      };
      setDecks((prev) =>
        prev.map((d) => {
          const hasCardMatch = d.conceptCards?.some((c) =>
            c.widgets?.some((w) => w.id === data.widgetId)
          );
          const hasQuestionMatch = d.questions?.some((q) =>
            q.widgets?.some((w) => w.id === data.widgetId)
          );
          if (!hasCardMatch && !hasQuestionMatch) return d;
          return {
            ...d,
            conceptCards: hasCardMatch
              ? d.conceptCards.map((c) => ({
                  ...c,
                  widgets: (c.widgets || []).map((w) => {
                    if (w.id !== data.widgetId) return w;
                    const dup = (w.errors || []).some(
                      (e) => e.message === newErr.message && e.line === newErr.line
                    );
                    return dup ? w : { ...w, errors: [...(w.errors || []), newErr] };
                  }),
                }))
              : d.conceptCards,
            questions: hasQuestionMatch
              ? d.questions.map((q) => ({
                  ...q,
                  widgets: (q.widgets || []).map((w) => {
                    if (w.id !== data.widgetId) return w;
                    const dup = (w.errors || []).some(
                      (e) => e.message === newErr.message && e.line === newErr.line
                    );
                    return dup ? w : { ...w, errors: [...(w.errors || []), newErr] };
                  }),
                }))
              : d.questions,
          };
        })
      );
    };
    window.addEventListener('message', handleCardWidgetMessage);
    return () => window.removeEventListener('message', handleCardWidgetMessage);
  }, []);

  const handlePinWidgetToCard = useCallback(
    (widget) => {
      if (!activeDeck || !activeCard || !widget) return;
      const pinnedId = `pinned-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== activeDeck.id) return d;
          return {
            ...d,
            conceptCards: d.conceptCards.map((c) =>
              c.id === activeCard.id
                ? {
                    ...c,
                    widgets: [
                      ...(c.widgets || []),
                      {
                        id: pinnedId,
                        title: widget.title,
                        html: widget.html,
                        previousHtml: null,
                        errors: [],
                      },
                    ],
                  }
                : c
            ),
          };
        })
      );
      showToast(`Pinned "${widget.title}" to card!`);
    },
    [activeDeck, activeCard]
  );

  const handleRemoveCardWidget = useCallback(
    (cardId, widgetId) => {
      if (!activeDeck) return;
      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== activeDeck.id) return d;
          return {
            ...d,
            conceptCards: d.conceptCards.map((c) =>
              c.id === cardId
                ? { ...c, widgets: (c.widgets || []).filter((w) => w.id !== widgetId) }
                : c
            ),
          };
        })
      );
      showToast('Removed widget from card');
    },
    [activeDeck]
  );

  const handleFixCardWidget = useCallback(
    async (cardId, widgetId, userNote) => {
      if (!apiKey) {
        setCardWidgetFixErrors((prev) => ({
          ...prev,
          [widgetId]: 'Please add an API key in Settings before using Fix HTML.',
        }));
        return false;
      }
      const targetCard = activeDeck?.conceptCards?.find((c) => c.id === cardId);
      const widget = targetCard?.widgets?.find((w) => w.id === widgetId);
      if (!widget) return false;

      setFixingCardWidgetId(widgetId);
      setCardWidgetFixErrors((prev) => ({ ...prev, [widgetId]: '' }));
      try {
        const fixedHtml = await repairHtmlWidget({
          provider,
          apiKey,
          model,
          html: widget.html,
          errors: widget.errors || [],
          userNote,
        });
        setDecks((prev) =>
          prev.map((d) => {
            if (d.id !== activeDeck.id) return d;
            return {
              ...d,
              conceptCards: d.conceptCards.map((c) =>
                c.id === cardId
                  ? {
                      ...c,
                      widgets: (c.widgets || []).map((w) =>
                        w.id === widgetId
                          ? { ...w, previousHtml: w.html, html: fixedHtml, errors: [] }
                          : w
                      ),
                    }
                  : c
              ),
            };
          })
        );
        return true;
      } catch (err) {
        setCardWidgetFixErrors((prev) => ({
          ...prev,
          [widgetId]: err.message || 'Failed to repair widget.',
        }));
        return false;
      } finally {
        setFixingCardWidgetId(null);
      }
    },
    [activeDeck, apiKey, model, provider]
  );

  const handleUndoCardWidget = useCallback(
    (cardId, widgetId) => {
      if (!activeDeck) return;
      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== activeDeck.id) return d;
          return {
            ...d,
            conceptCards: d.conceptCards.map((c) =>
              c.id === cardId
                ? {
                    ...c,
                    widgets: (c.widgets || []).map((w) =>
                      w.id === widgetId && w.previousHtml !== null
                        ? { ...w, html: w.previousHtml, previousHtml: null, errors: [] }
                        : w
                    ),
                  }
                : c
            ),
          };
        })
      );
    },
    [activeDeck]
  );

  const handleRemoveQuestionWidget = useCallback(
    (questionId, widgetId) => {
      if (!activeDeck) return;
      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== activeDeck.id) return d;
          return {
            ...d,
            questions: d.questions.map((q) =>
              q.id === questionId
                ? { ...q, widgets: (q.widgets || []).filter((w) => w.id !== widgetId) }
                : q
            ),
          };
        })
      );
      showToast('Removed widget from question');
    },
    [activeDeck]
  );

  const handleFixQuestionWidget = useCallback(
    async (questionId, widgetId, userNote) => {
      if (!apiKey) {
        setCardWidgetFixErrors((prev) => ({
          ...prev,
          [widgetId]: 'Please add an API key in Settings before using Fix HTML.',
        }));
        return false;
      }
      const targetQ = activeDeck?.questions?.find((q) => q.id === questionId);
      const widget = targetQ?.widgets?.find((w) => w.id === widgetId);
      if (!widget) return false;

      setFixingCardWidgetId(widgetId);
      setCardWidgetFixErrors((prev) => ({ ...prev, [widgetId]: '' }));
      try {
        const fixedHtml = await repairHtmlWidget({
          provider,
          apiKey,
          model,
          html: widget.html,
          errors: widget.errors || [],
          userNote,
        });
        setDecks((prev) =>
          prev.map((d) => {
            if (d.id !== activeDeck.id) return d;
            return {
              ...d,
              questions: d.questions.map((q) =>
                q.id === questionId
                  ? {
                      ...q,
                      widgets: (q.widgets || []).map((w) =>
                        w.id === widgetId
                          ? { ...w, previousHtml: w.html, html: fixedHtml, errors: [] }
                          : w
                      ),
                    }
                  : q
              ),
            };
          })
        );
        return true;
      } catch (err) {
        setCardWidgetFixErrors((prev) => ({
          ...prev,
          [widgetId]: err.message || 'Failed to repair widget.',
        }));
        return false;
      } finally {
        setFixingCardWidgetId(null);
      }
    },
    [activeDeck, apiKey, model, provider]
  );

  const handleUndoQuestionWidget = useCallback(
    (questionId, widgetId) => {
      if (!activeDeck) return;
      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== activeDeck.id) return d;
          return {
            ...d,
            questions: d.questions.map((q) =>
              q.id === questionId
                ? {
                    ...q,
                    widgets: (q.widgets || []).map((w) =>
                      w.id === widgetId && w.previousHtml !== null
                        ? { ...w, html: w.previousHtml, previousHtml: null, errors: [] }
                        : w
                    ),
                  }
                : q
            ),
          };
        })
      );
    },
    [activeDeck]
  );

  const handleChangeProvider = (nextProvider) => {
    setProvider(nextProvider);
    saveProvider(nextProvider);
  };

  const handleSaveProviderKey = (targetProvider, newKey) => {
    const trimmed = newKey.trim();
    setProviderKeys((prev) => {
      const next = { ...prev, [targetProvider]: trimmed };
      if (!trimmed) delete next[targetProvider];
      saveProviderKeys(next);
      return next;
    });
  };

  const handleSaveProviderModel = (targetProvider, newModel) => {
    setProviderModels((prev) => {
      const next = { ...prev, [targetProvider]: newModel };
      saveProviderModels(next);
      return next;
    });
  };

  const handleChangeThinkingLevel = (nextLevel) => {
    setThinkingLevel(nextLevel);
    saveThinkingLevel(nextLevel);
  };

  const handleSelectDeck = (deckId) => {
    setActiveDeckId(deckId);
    setActiveCardIndex(0);
    setPhase('learn');
    setBonusError('');
  };

  const handleUploadPdf = async (files) => {
    const fileList = Array.isArray(files) ? files : files ? [files] : [];
    if (fileList.length === 0) return;
    setPdfError('');
    setGenerationThoughts('');
    setIsGeneratingPdf(true);
    setPdfProgressMsg(
      fileList.length === 1 ? 'Preparing PDF...' : `Preparing ${fileList.length} PDFs...`
    );

    try {
      const newDeck = await generateStudyDeckFromPdf({
        provider,
        apiKey,
        model,
        files: fileList,
        thinkingLevel,
        onProgress: setPdfProgressMsg,
        onThought: setGenerationThoughts,
      });
      setDecks((prev) => [newDeck, ...prev]);
      setActiveDeckId(newDeck.id);
      setActiveCardIndex(0);
      setPhase('learn');
      setIsLibraryOpen(false);
      showToast(`Created "${newDeck.title}"`);
    } catch (err) {
      setPdfError(err.message || 'Failed to process PDF.');
    } finally {
      setIsGeneratingPdf(false);
      setPdfProgressMsg('');
      setGenerationThoughts('');
    }
  };

  const handleGenerateTopic = async ({ topic, level, language, questionCount, focusNotes }) => {
    setPdfError('');
    setGenerationThoughts('');
    setIsGeneratingPdf(true);
    setPdfProgressMsg(`Generating deck for "${topic}"...`);

    try {
      const newDeck = await generateStudyDeckFromTopic({
        provider,
        apiKey,
        model,
        topic,
        level,
        language,
        questionCount,
        focusNotes,
        thinkingLevel,
        onProgress: setPdfProgressMsg,
        onThought: setGenerationThoughts,
      });
      setDecks((prev) => [newDeck, ...prev]);
      setActiveDeckId(newDeck.id);
      setActiveCardIndex(0);
      setPhase('learn');
      setIsLibraryOpen(false);
      showToast(`Created "${newDeck.title}"`);
    } catch (err) {
      setPdfError(err.message || 'Failed to generate study deck.');
    } finally {
      setIsGeneratingPdf(false);
      setPdfProgressMsg('');
      setGenerationThoughts('');
    }
  };

  const handleImportJson = (jsonText) => {
    try {
      const imported = parseImportedDeckJson(jsonText);
      setDecks((prev) => [imported, ...prev.filter((d) => d.id !== imported.id)]);
      setActiveDeckId(imported.id);
      setActiveCardIndex(0);
      setPhase('learn');
      setIsLibraryOpen(false);
      showToast(`Imported "${imported.title}"`);
    } catch (err) {
      alert(err.message || 'Could not import deck JSON.');
    }
  };

  const handleDeleteDeck = (deckId) => {
    const remaining = decks.filter((d) => d.id !== deckId);
    const nextDecks = remaining.length === 0 ? [SAMPLE_DECK] : remaining;
    setDecks(nextDecks);
    if (activeDeckId === deckId) {
      setActiveDeckId(nextDecks[0].id);
      setActiveCardIndex(0);
    }
  };

  const handleRecordAnswer = (questionId, isCorrect) => {
    if (!activeDeck) return;
    setProgressMap((prev) => {
      const current = prev[activeDeck.id] || { masteredIds: [], mistakeIds: [] };
      const masteredSet = new Set(current.masteredIds);
      const mistakeSet = new Set(current.mistakeIds);

      if (isCorrect) {
        masteredSet.add(questionId);
        mistakeSet.delete(questionId);
      } else {
        mistakeSet.add(questionId);
        masteredSet.delete(questionId);
      }

      return {
        ...prev,
        [activeDeck.id]: {
          masteredIds: Array.from(masteredSet),
          mistakeIds: Array.from(mistakeSet),
        },
      };
    });
  };

  const handleResetProgress = () => {
    if (!activeDeck) return;
    setProgressMap((prev) => ({
      ...prev,
      [activeDeck.id]: { masteredIds: [], mistakeIds: [] },
    }));
  };

  const handleGenerateBonus = async () => {
    if (!activeDeck) return;
    setBonusError('');
    setBonusThoughts('');
    setIsGeneratingBonus(true);
    try {
      const bonusQuestions = await generateBonusQuestions({
        provider,
        apiKey,
        model,
        deck: activeDeck,
        count: 3,
        thinkingLevel,
        onThought: setBonusThoughts,
      });
      if (bonusQuestions.length === 0) {
        throw new Error('No bonus questions were returned.');
      }
      setDecks((prev) =>
        prev.map((d) =>
          d.id === activeDeck.id
            ? { ...d, questions: [...d.questions, ...bonusQuestions] }
            : d
        )
      );
      showToast(`Added ${bonusQuestions.length} bonus questions!`);
    } catch (err) {
      setBonusError(err.message || 'Failed to generate bonus questions.');
    } finally {
      setIsGeneratingBonus(false);
      setBonusThoughts('');
    }
  };

  return (
    <div className="min-h-dvh bg-[#090d16] text-slate-100 flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-[#090d16]/85 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand + Library Trigger */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-indigo-950/50 shrink-0">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-bold text-white tracking-tight">
                  StudyForge AI
                </span>
                <button
                  type="button"
                  onClick={() => setIsChangelogOpen(true)}
                  className="px-2 py-0.5 rounded-full bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/40 text-indigo-300 text-[10px] font-bold font-mono transition-colors"
                  title="View Changelog"
                >
                  {APP_VERSION}
                </button>
              </div>
              <div className="text-[11px] text-slate-400">BYOK · Local-First Tutor</div>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLibraryTab('pdf');
                setPdfError('');
                setIsLibraryOpen(true);
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <FolderOpen className="w-4 h-4 text-cyan-400" />
              <span className="hidden sm:inline">Library &amp; PDF</span>
              <span className="sm:hidden">Decks</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLibraryTab('topic');
                setPdfError('');
                setIsLibraryOpen(true);
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Study Topic</span>
            </button>

            <button
              type="button"
              onClick={() => setIsGlobalBoardOpen(true)}
              className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
              aria-label="Open Global Whiteboard"
              title="Global drawing board for this PDF / study deck"
            >
              <PenLine className="w-4 h-4 text-cyan-400" />
              <span className="hidden sm:inline">Board</span>
            </button>

            <button
              type="button"
              onClick={() => setIsTutorOpen(true)}
              className="min-h-[44px] px-3.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/40 text-indigo-200 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
              aria-label="Open Ask AI"
            >
              <Bot className="w-4 h-4 text-indigo-400" />
              <span>Ask AI</span>
              {activeTutorMessages.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold leading-none">
                  {activeTutorMessages.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors"
              aria-label="Open BYOK Settings"
            >
              <KeyRound className="w-4 h-4 text-indigo-400" />
              <span className="hidden sm:inline">Settings</span>
              <span
                className={`w-2 h-2 rounded-full ${apiKey ? 'bg-emerald-400' : 'bg-amber-400'}`}
                title={apiKey ? 'API key configured' : 'API key missing'}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Active Deck Banner */}
        {activeDeck && (
          <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 border border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300 font-medium font-thai">
                  <span>{activeDeck.subject}</span>
                  {activeDeck.modelUsed && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-400 font-mono text-[11px]">
                      {activeDeck.modelUsed}
                    </span>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-white font-thai leading-snug">
                  <RichThaiText text={activeDeck.title} />
                </h1>
                {activeDeck.summary && (
                  <p className="text-xs sm:text-sm text-slate-300 font-thai leading-relaxed max-w-3xl">
                    <RichThaiText text={activeDeck.summary} />
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  exportDeckAsJson(activeDeck);
                  showToast('Exported deck .json');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs sm:text-sm font-medium inline-flex items-center gap-2 shrink-0 self-start transition-colors"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                Export .json
              </button>
            </div>

            {/* Phase Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-950/80 border border-slate-800">
              <button
                type="button"
                onClick={() => setPhase('learn')}
                className={`min-h-[46px] rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all ${
                  phase === 'learn'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>Phase 1: Learn First</span>
              </button>

              <button
                type="button"
                onClick={() => setPhase('quiz')}
                className={`min-h-[46px] rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all ${
                  phase === 'quiz'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>
                  Phase 2: Practice Test ({activeDeck.questions?.length || 0})
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Active Phase View */}
        {activeDeck && phase === 'learn' && (
          <div key={`learn-${activeDeck.id}`} className="anim-swap">
            <Phase1Learn
              deck={activeDeck}
              activeCardIndex={safeCardIndex}
              onChangeCardIndex={setActiveCardIndex}
              onFixCardWidget={handleFixCardWidget}
              onUndoCardWidget={handleUndoCardWidget}
              onRemoveCardWidget={handleRemoveCardWidget}
              fixingWidgetId={fixingCardWidgetId}
              cardWidgetFixErrors={cardWidgetFixErrors}
              onGoToQuiz={() => {
                setPhase('quiz');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        )}

        {activeDeck && phase === 'quiz' && (
          <div key={`quiz-${activeDeck.id}`} className="anim-swap">
            <Phase2Quiz
              deck={activeDeck}
              progress={activeProgress}
              onRecordAnswer={handleRecordAnswer}
              onResetProgress={handleResetProgress}
              onGenerateBonus={handleGenerateBonus}
              isGeneratingBonus={isGeneratingBonus}
              bonusThoughts={bonusThoughts}
              bonusError={bonusError}
              hasApiKey={Boolean(apiKey)}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onFixQuestionWidget={handleFixQuestionWidget}
              onUndoQuestionWidget={handleUndoQuestionWidget}
              onRemoveQuestionWidget={handleRemoveQuestionWidget}
              fixingWidgetId={fixingCardWidgetId}
              widgetFixErrors={cardWidgetFixErrors}
            />
          </div>
        )}
      </main>

      {/* Drawers & Modals */}
      <SettingsDrawer
        key={`${isSettingsOpen}-${provider}`}
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        provider={provider}
        onChangeProvider={handleChangeProvider}
        providerKeys={providerKeys}
        onSaveProviderKey={handleSaveProviderKey}
        providerModels={providerModels}
        onSaveProviderModel={handleSaveProviderModel}
        thinkingLevel={thinkingLevel}
        onChangeThinkingLevel={handleChangeThinkingLevel}
      />

      <LibraryModal
        key={`${isLibraryOpen}-${libraryTab}`}
        isOpen={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        initialTab={libraryTab}
        decks={decks}
        activeDeckId={activeDeck?.id}
        onSelectDeck={handleSelectDeck}
        onUploadPdf={handleUploadPdf}
        onGenerateTopic={handleGenerateTopic}
        onImportJson={handleImportJson}
        onExportDeck={(deck) => {
          exportDeckAsJson(deck);
          showToast('Exported deck .json');
        }}
        onDeleteDeck={handleDeleteDeck}
        isGenerating={isGeneratingPdf}
        progressMessage={pdfProgressMsg}
        liveThoughts={generationThoughts}
        uploadError={pdfError}
        hasApiKey={Boolean(apiKey)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {activeDeck && (
        <TutorSlideOver
          isOpen={isTutorOpen}
          onClose={() => setIsTutorOpen(false)}
          deck={activeDeck}
          activeCard={activeCard}
          messages={activeTutorMessages}
          onUpdateMessages={handleUpdateTutorMessages}
          onClearMessages={handleClearTutorMessages}
          onApplyDeckPatch={handleApplyDeckPatch}
          onRestoreDeckSnapshot={handleRestoreDeckSnapshot}
          onPinWidgetToCard={handlePinWidgetToCard}
          apiKey={apiKey}
          provider={provider}
          model={model}
          thinkingLevel={thinkingLevel}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      )}

      <ChangelogModal
        isOpen={isChangelogOpen}
        onClose={() => setIsChangelogOpen(false)}
      />

      {isGlobalBoardOpen && activeDeck && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm anim-backdrop">
          <div
            className="w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-3 sm:p-4 space-y-3 anim-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Global PDF Whiteboard"
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <PenLine className="w-4 h-4 text-cyan-400 shrink-0" />
                  Global Whiteboard
                </h2>
                <p className="text-xs text-slate-400 truncate font-thai">
                  Auto-saved for: {activeDeck.title}
                </p>
              </div>
            </div>
            <DrawingBoard
              storageKey={`${activeDeck.id}:global`}
              title={`${activeDeck.title} Board`}
              heightClass="h-[68dvh] sm:h-[72dvh]"
              onClose={() => setIsGlobalBoardOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-slate-800 border border-slate-700 text-sm text-white shadow-xl anim-toast">
          {toast}
        </div>
      )}
    </div>
  );
}
