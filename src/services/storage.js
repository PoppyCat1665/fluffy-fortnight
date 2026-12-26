import { validateAndNormalizeDeck } from './studySchema.js';

export const STORAGE_KEYS = {
  API_KEY: 'studyforge_gemini_api_key',
  MODEL: 'studyforge_gemini_model',
  PROVIDER: 'studyforge_active_provider_v1',
  PROVIDER_KEYS: 'studyforge_provider_keys_v1',
  PROVIDER_MODELS: 'studyforge_provider_models_v1',
  THINKING_LEVEL: 'studyforge_thinking_level_v1',
  DECKS: 'studyforge_decks_v1',
  ACTIVE_DECK_ID: 'studyforge_active_deck_id',
  PROGRESS: 'studyforge_progress_v1',
};

export const THINKING_LEVELS = [
  { id: 'auto', label: 'Auto', description: 'Let the model choose' },
  { id: 'low', label: 'Low', description: 'Faster, lighter reasoning' },
  { id: 'medium', label: 'Medium', description: 'Balanced depth & speed' },
  { id: 'high', label: 'High', description: 'Deepest reasoning' },
];
export const DEFAULT_THINKING_LEVEL = 'auto';

export const PROVIDERS = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    shortName: 'Gemini',
    placeholder: 'AIzaSy...',
    keyUrl: 'https://aistudio.google.com/apikey',
    defaultModel: 'gemini-4-neon',
    supportsNativePdf: true,
    models: [
      {
        id: 'gemini-4-neon',
        label: 'Gemini 4 Neon',
        description: 'Latest default · Best balance of depth, speed & PDF vision',
      },
      {
        id: 'gemini-4-carbon',
        label: 'Gemini 4 Carbon',
        description: 'Flagship reasoning for complex exams & multi-part traps',
      },
      {
        id: 'gemini-helium',
        label: 'Gemini Helium',
        description: 'Successor to Hydrogen · Fast everyday coding, HTML widgets & tutoring',
      },
      {
        id: 'gemini-3.8-flash',
        label: 'Gemini 3.8 Flash',
        description: 'Fast & budget-friendly multimodal worksheets',
      },
      {
        id: 'gemini-3.5-flash-lite',
        label: 'Gemini 3.5 Flash-Lite',
        description: 'Ultra-fast & lowest token cost',
      },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    shortName: 'OpenAI',
    placeholder: 'sk-...',
    keyUrl: 'https://platform.openai.com/api-keys',
    defaultModel: 'gpt-6.2-sol',
    supportsNativePdf: true,
    models: [
      {
        id: 'gpt-6.2-sol',
        label: 'GPT-6.2 Sol',
        description: 'Balanced workhorse · Great for study decks & tutoring',
      },
      {
        id: 'gpt-6.3-astra',
        label: 'GPT-6.3 Astra',
        description: 'Flagship reasoning for hard math & science problems',
      },
      {
        id: 'gpt-6.1-terra',
        label: 'GPT-6.1 Terra',
        description: 'Fast visual reasoning & interactive widgets',
      },
      {
        id: 'gpt-6-luna',
        label: 'GPT-6 Luna',
        description: 'Fast & cost-effective for quick reviews',
      },
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    shortName: 'Claude',
    placeholder: 'sk-ant-...',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    defaultModel: 'claude-sonnet-5-5',
    supportsNativePdf: true,
    models: [
      {
        id: 'claude-sonnet-5-5',
        label: 'Claude Sonnet 5.5',
        description: 'Best balance of speed, clarity & HTML widget quality',
      },
      {
        id: 'claude-opus-5-5',
        label: 'Claude Opus 5.5',
        description: 'Deep reasoning for dense worksheets & tutoring',
      },
      {
        id: 'claude-fable-5-2',
        label: 'Claude Fable 5.2',
        description: 'Premier technical & scientific reasoning',
      },
      {
        id: 'claude-haiku-5-5',
        label: 'Claude Haiku 5.5',
        description: 'Ultra-fast & lightweight Q&A',
      },
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    placeholder: 'sk-or-v1-...',
    keyUrl: 'https://openrouter.ai/keys',
    defaultModel: 'google/gemini-4-neon',
    supportsNativePdf: false,
    models: [
      {
        id: 'google/gemini-4-neon',
        label: 'Gemini 4 Neon (via OR)',
        description: 'Fast multimodal & structured output',
      },
      {
        id: 'openai/gpt-6.2-sol',
        label: 'GPT-6.2 Sol (via OR)',
        description: 'Balanced reasoning & clear explanations',
      },
      {
        id: 'anthropic/claude-sonnet-5.5',
        label: 'Claude Sonnet 5.5 (via OR)',
        description: 'Strong HTML animations & teaching flow',
      },
    ],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    shortName: 'DeepSeek',
    placeholder: 'sk-...',
    keyUrl: 'https://platform.deepseek.com/api_keys',
    defaultModel: 'deepseek-chat',
    supportsNativePdf: false,
    models: [
      {
        id: 'deepseek-chat',
        label: 'DeepSeek Chat (V3)',
        description: 'Fast everyday explanations, study decks & tutoring',
      },
      {
        id: 'deepseek-reasoner',
        label: 'DeepSeek Reasoner (R1)',
        description: 'Deep step-by-step reasoning with visible thought process',
      },
    ],
  },
];

export const DEFAULT_PROVIDER = 'gemini';
export const MODEL_OPTIONS = PROVIDERS[0].models;
export const DEFAULT_MODEL = PROVIDERS[0].defaultModel;

export function getProviderMeta(providerId) {
  return PROVIDERS.find((p) => p.id === providerId) || PROVIDERS[0];
}

export function loadThinkingLevel() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.THINKING_LEVEL);
    if (saved && THINKING_LEVELS.some((t) => t.id === saved)) return saved;
  } catch {
    // Ignore
  }
  return DEFAULT_THINKING_LEVEL;
}

export function saveThinkingLevel(level) {
  try {
    localStorage.setItem(STORAGE_KEYS.THINKING_LEVEL, level);
  } catch {
    // Ignore
  }
}

export function loadProvider() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.PROVIDER);
    if (saved && PROVIDERS.some((p) => p.id === saved)) return saved;
  } catch {
    // Ignore
  }
  return DEFAULT_PROVIDER;
}

export function saveProvider(providerId) {
  try {
    localStorage.setItem(STORAGE_KEYS.PROVIDER, providerId);
  } catch {
    // Ignore
  }
}

export function loadProviderKeys() {
  const keys = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROVIDER_KEYS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') Object.assign(keys, parsed);
    }
    // Migrate legacy single Gemini key seamlessly
    const legacy = localStorage.getItem(STORAGE_KEYS.API_KEY);
    if (legacy && !keys.gemini) keys.gemini = legacy;
  } catch {
    // Ignore
  }
  return keys;
}

export function saveProviderKeys(keys) {
  try {
    localStorage.setItem(STORAGE_KEYS.PROVIDER_KEYS, JSON.stringify(keys));
    if (keys.gemini) {
      localStorage.setItem(STORAGE_KEYS.API_KEY, keys.gemini);
    } else {
      localStorage.removeItem(STORAGE_KEYS.API_KEY);
    }
  } catch {
    // Ignore
  }
}

export function loadProviderModels() {
  const defaults = {};
  for (const p of PROVIDERS) defaults[p.id] = p.defaultModel;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROVIDER_MODELS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') Object.assign(defaults, parsed);
    }
    if (defaults.gemini === 'gemini-4-hydrogen') {
      defaults.gemini = 'gemini-helium';
    }
  } catch {
    // Ignore
  }
  return defaults;
}

export function saveProviderModels(modelsMap) {
  try {
    localStorage.setItem(STORAGE_KEYS.PROVIDER_MODELS, JSON.stringify(modelsMap));
  } catch {
    // Ignore
  }
}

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

function stripBulkyTutorData(decks, { maxMessagesPerDeck = Infinity } = {}) {
  return decks.map((deck) => {
    if (!Array.isArray(deck.tutorMessages) || deck.tutorMessages.length === 0) {
      return deck;
    }
    const msgs =
      deck.tutorMessages.length > maxMessagesPerDeck
        ? deck.tutorMessages.slice(-maxMessagesPerDeck)
        : deck.tutorMessages;
    return {
      ...deck,
      tutorMessages: msgs.map((msg) => ({
        ...msg,
        thoughts: undefined,
        deckEdits: Array.isArray(msg.deckEdits)
          ? msg.deckEdits.map((edit) => ({ ...edit, previousSnapshot: null }))
          : msg.deckEdits,
      })),
    };
  });
}

export function saveDecks(decks) {
  try {
    localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(decks));
    return true;
  } catch (err) {
    // Retry without bulky undo snapshots / thought transcripts if quota is tight
    try {
      const compact = stripBulkyTutorData(decks);
      localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(compact));
      return true;
    } catch {
      try {
        const minimal = stripBulkyTutorData(decks, { maxMessagesPerDeck: 10 });
        localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(minimal));
        return true;
      } catch {
        console.error('Failed to save decks to localStorage:', err);
        return false;
      }
    }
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
