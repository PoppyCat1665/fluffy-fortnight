/**
 * Strict Gemini responseSchema & client-side validator/normalizer for Study Decks.
 * Designed to preserve Thai script, tone marks, Thai numerals (๑–๔),
 * parenthetical markers ((๑), (๒)), multi-part dialogues, and <u>underlines</u>.
 */

export const STUDY_DECK_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'title',
    'subject',
    'language',
    'summary',
    'conceptCards',
    'miniDrills',
    'questions',
  ],
  properties: {
    title: { type: 'STRING' },
    subject: { type: 'STRING' },
    language: { type: 'STRING', enum: ['th', 'en', 'mixed'] },
    summary: { type: 'STRING' },
    conceptCards: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['id', 'title', 'category', 'explanation', 'keyRule', 'examples', 'examTraps'],
        properties: {
          id: { type: 'STRING' },
          title: { type: 'STRING' },
          category: { type: 'STRING' },
          explanation: { type: 'STRING' },
          keyRule: { type: 'STRING' },
          examples: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          examTraps: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['trap', 'howToSpot'],
              properties: {
                trap: { type: 'STRING' },
                howToSpot: { type: 'STRING' },
              },
            },
          },
          widgets: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['id', 'title', 'html'],
              properties: {
                id: { type: 'STRING' },
                title: { type: 'STRING' },
                html: { type: 'STRING' },
              },
            },
          },
        },
      },
    },
    miniDrills: {
      type: 'OBJECT',
      required: ['dialogueClassifications', 'flashcards', 'trapPuzzles'],
      properties: {
        dialogueClassifications: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            required: ['id', 'title', 'instruction', 'categories', 'lines'],
            properties: {
              id: { type: 'STRING' },
              title: { type: 'STRING' },
              instruction: { type: 'STRING' },
              categories: {
                type: 'ARRAY',
                items: { type: 'STRING' },
              },
              lines: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  required: [
                    'marker',
                    'speaker',
                    'text',
                    'correctCategory',
                    'hint',
                    'explanation',
                    'categoryExplanations',
                  ],
                  properties: {
                    marker: { type: 'STRING' },
                    speaker: { type: 'STRING' },
                    text: { type: 'STRING' },
                    correctCategory: { type: 'STRING' },
                    hint: { type: 'STRING' },
                    explanation: { type: 'STRING' },
                    categoryExplanations: {
                      type: 'ARRAY',
                      items: {
                        type: 'OBJECT',
                        required: ['category', 'reason'],
                        properties: {
                          category: { type: 'STRING' },
                          reason: { type: 'STRING' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        flashcards: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            required: ['id', 'front', 'back', 'example'],
            properties: {
              id: { type: 'STRING' },
              front: { type: 'STRING' },
              back: { type: 'STRING' },
              example: { type: 'STRING' },
            },
          },
        },
        trapPuzzles: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            required: [
              'id',
              'prompt',
              'snippet',
              'options',
              'correctIndex',
              'hint',
              'feedback',
              'optionExplanations',
            ],
            properties: {
              id: { type: 'STRING' },
              prompt: { type: 'STRING' },
              snippet: { type: 'STRING' },
              options: {
                type: 'ARRAY',
                items: { type: 'STRING' },
              },
              correctIndex: { type: 'INTEGER' },
              hint: { type: 'STRING' },
              feedback: { type: 'STRING' },
              optionExplanations: {
                type: 'ARRAY',
                items: { type: 'STRING' },
              },
            },
          },
        },
      },
    },
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'id',
          'questionNumber',
          'passageTitle',
          'passageLines',
          'questionText',
          'options',
          'correctIndex',
          'correctExplanation',
          'distractorExplanations',
          'isBonus',
        ],
        properties: {
          id: { type: 'STRING' },
          questionNumber: { type: 'STRING' },
          passageTitle: { type: 'STRING' },
          passageLines: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['speaker', 'marker', 'text'],
              properties: {
                speaker: { type: 'STRING' },
                marker: { type: 'STRING' },
                text: { type: 'STRING' },
              },
            },
          },
          questionText: { type: 'STRING' },
          options: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['label', 'text'],
              properties: {
                label: { type: 'STRING' },
                text: { type: 'STRING' },
              },
            },
          },
          correctIndex: { type: 'INTEGER' },
          correctExplanation: { type: 'STRING' },
          distractorExplanations: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['optionLabel', 'reason'],
              properties: {
                optionLabel: { type: 'STRING' },
                reason: { type: 'STRING' },
              },
            },
          },
          widgets: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['id', 'title', 'html'],
              properties: {
                id: { type: 'STRING' },
                title: { type: 'STRING' },
                html: { type: 'STRING' },
              },
            },
          },
          isBonus: { type: 'BOOLEAN' },
        },
      },
    },
  },
};

export const BONUS_QUESTIONS_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: ['questions'],
  properties: {
    questions: STUDY_DECK_RESPONSE_SCHEMA.properties.questions,
  },
};

export function normalizeQuestion(q, index, forceBonus = false) {
  const options = Array.isArray(q?.options)
    ? q.options.map((opt, idx) => ({
        label: String(opt?.label ?? `${idx + 1}.`),
        text: String(opt?.text ?? ''),
      }))
    : [];

  const safeCorrectIndex =
    typeof q?.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < options.length
      ? q.correctIndex
      : 0;

  return {
    id: String(q?.id || `q-${index + 1}-${Date.now()}`),
    questionNumber: String(q?.questionNumber ?? `${index + 1}`),
    passageTitle: String(q?.passageTitle ?? ''),
    passageLines: Array.isArray(q?.passageLines)
      ? q.passageLines.map((line) => ({
          speaker: String(line?.speaker ?? ''),
          marker: String(line?.marker ?? ''),
          text: String(line?.text ?? ''),
        }))
      : [],
    questionText: String(q?.questionText ?? ''),
    options,
    correctIndex: safeCorrectIndex,
    correctExplanation: String(q?.correctExplanation ?? ''),
    distractorExplanations: Array.isArray(q?.distractorExplanations)
      ? q.distractorExplanations.map((d) => ({
          optionLabel: String(d?.optionLabel ?? ''),
          reason: String(d?.reason ?? ''),
        }))
      : [],
    widgets: Array.isArray(q?.widgets)
      ? q.widgets
          .filter((w) => w && typeof w === 'object' && w.html)
          .map((w, wIdx) => ({
            id: String(w.id || `q-${index + 1}-widget-${wIdx + 1}`),
            title: String(w.title || `Interactive Diagram ${wIdx + 1}`),
            html: String(w.html),
            previousHtml: typeof w.previousHtml === 'string' ? w.previousHtml : null,
            errors: Array.isArray(w.errors) ? w.errors : [],
          }))
      : [],
    isBonus: forceBonus ? true : Boolean(q?.isBonus),
  };
}

export function validateAndNormalizeDeck(raw, meta = {}) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid study deck payload: expected a JSON object.');
  }

  const conceptCards = Array.isArray(raw.conceptCards)
    ? raw.conceptCards.map((c, idx) => ({
        id: String(c?.id || `card-${idx + 1}`),
        title: String(c?.title || `หลักการที่ ${idx + 1}`),
        category: String(c?.category || 'Core Concept'),
        explanation: String(c?.explanation || ''),
        keyRule: String(c?.keyRule || ''),
        examples: Array.isArray(c?.examples) ? c.examples.map(String) : [],
        examTraps: Array.isArray(c?.examTraps)
          ? c.examTraps.map((t) => ({
              trap: String(t?.trap || ''),
              howToSpot: String(t?.howToSpot || ''),
            }))
          : [],
        widgets: Array.isArray(c?.widgets)
          ? c.widgets
              .filter((w) => w && typeof w === 'object' && w.html)
              .map((w, wIdx) => ({
                id: String(w.id || `card-${idx + 1}-widget-${wIdx + 1}`),
                title: String(w.title || `Interactive Widget ${wIdx + 1}`),
                html: String(w.html),
                previousHtml: typeof w.previousHtml === 'string' ? w.previousHtml : null,
                errors: Array.isArray(w.errors) ? w.errors : [],
              }))
          : [],
      }))
    : [];

  const rawDrills = raw.miniDrills || {};
  const miniDrills = {
    dialogueClassifications: Array.isArray(rawDrills.dialogueClassifications)
      ? rawDrills.dialogueClassifications.map((d, idx) => ({
          id: String(d?.id || `drill-dialogue-${idx + 1}`),
          title: String(d?.title || `ฝึกวิเคราะห์บทสนทนา ${idx + 1}`),
          instruction: String(d?.instruction || 'แตะที่แต่ละข้อความเพื่อจำแนกประเภท'),
          categories: Array.isArray(d?.categories) ? d.categories.map(String) : [],
          lines: Array.isArray(d?.lines)
            ? d.lines.map((l) => ({
                marker: String(l?.marker ?? ''),
                speaker: String(l?.speaker ?? ''),
                text: String(l?.text ?? ''),
                correctCategory: String(l?.correctCategory ?? ''),
                hint: String(l?.hint ?? ''),
                explanation: String(l?.explanation ?? ''),
                categoryExplanations: Array.isArray(l?.categoryExplanations)
                  ? l.categoryExplanations.map((c) => ({
                      category: String(c?.category ?? ''),
                      reason: String(c?.reason ?? ''),
                    }))
                  : [],
              }))
            : [],
        }))
      : [],
    flashcards: Array.isArray(rawDrills.flashcards)
      ? rawDrills.flashcards.map((f, idx) => ({
          id: String(f?.id || `flash-${idx + 1}`),
          front: String(f?.front ?? ''),
          back: String(f?.back ?? ''),
          example: String(f?.example ?? ''),
        }))
      : [],
    trapPuzzles: Array.isArray(rawDrills.trapPuzzles)
      ? rawDrills.trapPuzzles.map((p, idx) => {
          const opts = Array.isArray(p?.options) ? p.options.map(String) : [];
          const ci =
            typeof p?.correctIndex === 'number' && p.correctIndex >= 0 && p.correctIndex < opts.length
              ? p.correctIndex
              : 0;
          return {
            id: String(p?.id || `trap-${idx + 1}`),
            prompt: String(p?.prompt ?? ''),
            snippet: String(p?.snippet ?? ''),
            options: opts,
            correctIndex: ci,
            hint: String(p?.hint ?? ''),
            feedback: String(p?.feedback ?? ''),
            optionExplanations: Array.isArray(p?.optionExplanations)
              ? p.optionExplanations.map(String)
              : [],
          };
        })
      : [],
  };

  const questions = Array.isArray(raw.questions)
    ? raw.questions.map((q, idx) => normalizeQuestion(q, idx, false))
    : [];

  if (questions.length === 0 && conceptCards.length === 0) {
    throw new Error('The generated deck has no concept cards or questions.');
  }

  return {
    id: String(raw.id || meta.id || `deck-${Date.now()}`),
    title: String(raw.title || meta.fileName?.replace(/\.pdf$/i, '') || 'Untitled Study Deck'),
    subject: String(raw.subject || 'General Study'),
    language: ['th', 'en', 'mixed'].includes(raw.language) ? raw.language : 'th',
    summary: String(raw.summary || ''),
    sourceFileName: String(raw.sourceFileName || meta.fileName || ''),
    modelUsed: String(raw.modelUsed || meta.model || ''),
    createdAt: String(raw.createdAt || new Date().toISOString()),
    conceptCards,
    miniDrills,
    questions,
    tutorMessages: Array.isArray(raw.tutorMessages) ? raw.tutorMessages : [],
  };
}
