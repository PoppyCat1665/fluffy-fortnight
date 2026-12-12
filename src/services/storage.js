import { validateAndNormalizeDeck } from './studySchema.js';

export const STORAGE_KEYS = {
  API_KEY: 'studyforge_gemini_api_key',
  MODEL: 'studyforge_gemini_model',
  DECKS: 'studyforge_decks_v1',
  ACTIVE_DECK_ID: 'studyforge_active_deck_id',
  PROGRESS: 'studyforge_progress_v1',
};

export const MODEL_OPTIONS = [
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    description: 'Default · Best balance of PDF vision accuracy and speed',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    description: 'Ultra-fast & lowest token cost for quick worksheets',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    description: 'Deep reasoning for complex multi-part exam traps',
  },
];

export const DEFAULT_MODEL = 'gemini-3.8-flash';

export function loadApiKey() {
  try {
    return localStorage.getItem(STORAGE_KEYS.API_KEY) || '';
  } catch {
    return '';
  }
}

export function saveApiKey(key) {
  try {
    const trimmed = (key || '').trim();
    if (trimmed) {
      localStorage.setItem(STORAGE_KEYS.API_KEY, trimmed);
    } else {
      localStorage.removeItem(STORAGE_KEYS.API_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadModel() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.MODEL);
    if (saved && MODEL_OPTIONS.some((m) => m.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore
  }
  return DEFAULT_MODEL;
}

export function saveModel(modelId) {
  try {
    localStorage.setItem(STORAGE_KEYS.MODEL, modelId);
  } catch {
    // Ignore
  }
}

export function loadDecks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DECKS);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveDecks(decks) {
  try {
    localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(decks));
  } catch (err) {
    console.error('Failed to save decks to localStorage:', err);
  }
}

export function loadActiveDeckId() {
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_DECK_ID) || '';
  } catch {
    return '';
  }
}

export function saveActiveDeckId(deckId) {
  try {
    if (deckId) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_DECK_ID, deckId);
    } else {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_DECK_ID);
    }
  } catch {
    // Ignore
  }
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROGRESS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(progress));
  } catch {
    // Ignore
  }
}

export function exportDeckAsJson(deck) {
  const safeSlug = (deck.title || 'study-deck')
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  const fileName = `${safeSlug || 'study-deck'}.studydeck.json`;
  const blob = new Blob([JSON.stringify(deck, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedDeckJson(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  const normalized = validateAndNormalizeDeck(parsed);
  // Assign a fresh ID if colliding or missing so imports don't silently overwrite unless desired
  return {
    ...normalized,
    id: parsed.id || `imported-${Date.now()}`,
  };
}
