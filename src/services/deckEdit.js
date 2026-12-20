import { parseHtmlWidgets } from './htmlWidget.js';
import { validateAndNormalizeDeck } from './studySchema.js';

const DECK_EDIT_BLOCK_REGEX = /```deck-edit[ \t]*\r?\n([\s\S]*?)```/gi;

/**
 * Parses an AI message for both ```deck-edit ... ``` and ```html-widget ... ``` blocks.
 * Returns ordered segments plus extracted widgets and deckEdits arrays.
 */
export function parseAssistantMessage(text, messageId = `msg-${Date.now()}`) {
  const source = String(text ?? '');
  const segments = [];
  const widgets = [];
  const deckEdits = [];

  let lastIndex = 0;
  let editIdx = 0;
  DECK_EDIT_BLOCK_REGEX.lastIndex = 0;

  const pushTextAndWidgets = (chunk, subKey) => {
    const trimmed = chunk.trim();
    if (!trimmed) return;
    const parsed = parseHtmlWidgets(chunk, `${messageId}-${subKey}`);
    segments.push(...parsed.segments);
    widgets.push(...parsed.widgets);
  };

  let match;
  while ((match = DECK_EDIT_BLOCK_REGEX.exec(source)) !== null) {
    if (match.index > lastIndex) {
      pushTextAndWidgets(source.slice(lastIndex, match.index), `seg-${editIdx}`);
    }

    const rawJson = (match[1] || '').trim();
    const editId = `${messageId}-edit-${editIdx}`;
    let parsedPayload = null;
    let parseError = '';

    try {
      parsedPayload = JSON.parse(rawJson);
      if (!parsedPayload || typeof parsedPayload !== 'object' || !parsedPayload.patch) {
        parseError = 'Missing "patch" object in AI edit block.';
        parsedPayload = null;
      }
    } catch {
      parseError = 'AI returned malformed JSON for this deck edit.';
    }

    const patch = parsedPayload?.patch && typeof parsedPayload.patch === 'object' ? parsedPayload.patch : null;
    const affectedSections = getAffectedSections(patch);

    deckEdits.push({
      id: editId,
      summary: String(parsedPayload?.summary || 'Update study deck pages'),
      patch,
      affectedSections,
      status: parseError ? 'error' : 'pending', // 'pending' | 'applied' | 'discarded' | 'undone' | 'error'
      error: parseError,
      previousSnapshot: null,
    });

    segments.push({ type: 'deck-edit', editId });
    editIdx += 1;
    lastIndex = DECK_EDIT_BLOCK_REGEX.lastIndex;
  }

  if (lastIndex < source.length) {
    pushTextAndWidgets(source.slice(lastIndex), `seg-end`);
  }

  if (segments.length === 0 && source.trim()) {
    return {
      segments: [{ type: 'text', content: source }],
      widgets: [],
      deckEdits: [],
    };
  }

  return { segments, widgets, deckEdits };
}

export function getAffectedSections(patch) {
  if (!patch || typeof patch !== 'object') return [];
  const sections = [];
  if (patch.title !== undefined || patch.subject !== undefined || patch.summary !== undefined) {
    sections.push('Overview');
  }
  if (Array.isArray(patch.conceptCards)) {
    sections.push(`Concept Cards (${patch.conceptCards.length})`);
  }
  if (patch.miniDrills && typeof patch.miniDrills === 'object') {
    if (Array.isArray(patch.miniDrills.dialogueClassifications)) {
      sections.push(`Dialogue Drills (${patch.miniDrills.dialogueClassifications.length})`);
    }
    if (Array.isArray(patch.miniDrills.flashcards)) {
      sections.push(`Flashcards (${patch.miniDrills.flashcards.length})`);
    }
    if (Array.isArray(patch.miniDrills.trapPuzzles)) {
      sections.push(`Trap Puzzles (${patch.miniDrills.trapPuzzles.length})`);
    }
  }
  if (Array.isArray(patch.questions)) {
    sections.push(`Questions (${patch.questions.length})`);
  }
  return sections;
}

/**
 * Safely merges a partial deck patch onto the current deck and re-normalizes it.
 * Preserves deck id, sourceFileName, modelUsed, createdAt, and tutorMessages.
 */
export function applyDeckPatch(currentDeck, patch) {
  if (!currentDeck || typeof currentDeck !== 'object') {
    throw new Error('No active deck to update.');
  }
  if (!patch || typeof patch !== 'object') {
    throw new Error('Invalid edit patch.');
  }

  const mergedMiniDrills = {
    dialogueClassifications:
      patch.miniDrills?.dialogueClassifications ??
      currentDeck.miniDrills?.dialogueClassifications ??
      [],
    flashcards:
      patch.miniDrills?.flashcards ??
      currentDeck.miniDrills?.flashcards ??
      [],
    trapPuzzles:
      patch.miniDrills?.trapPuzzles ??
      currentDeck.miniDrills?.trapPuzzles ??
      [],
  };

  const mergedRaw = {
    ...currentDeck,
    title: patch.title !== undefined ? patch.title : currentDeck.title,
    subject: patch.subject !== undefined ? patch.subject : currentDeck.subject,
    language: patch.language !== undefined ? patch.language : currentDeck.language,
    summary: patch.summary !== undefined ? patch.summary : currentDeck.summary,
    conceptCards: Array.isArray(patch.conceptCards)
      ? patch.conceptCards
      : currentDeck.conceptCards,
    miniDrills: mergedMiniDrills,
    questions: Array.isArray(patch.questions)
      ? patch.questions
      : currentDeck.questions,
  };

  const normalized = validateAndNormalizeDeck(mergedRaw, {
    id: currentDeck.id,
    fileName: currentDeck.sourceFileName,
    model: currentDeck.modelUsed,
  });

  return {
    ...normalized,
    id: currentDeck.id,
    createdAt: currentDeck.createdAt,
    tutorMessages: currentDeck.tutorMessages || [],
  };
}

/**
 * Captures the editable portion of a deck for 1-click Undo.
 */
export function snapshotDeck(deck) {
  return JSON.parse(
    JSON.stringify({
      title: deck.title,
      subject: deck.subject,
      language: deck.language,
      summary: deck.summary,
      conceptCards: deck.conceptCards,
      miniDrills: deck.miniDrills,
      questions: deck.questions,
    })
  );
}
