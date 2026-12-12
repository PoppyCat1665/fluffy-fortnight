import { describe, expect, it } from 'vitest';
import { SAMPLE_DECK } from '../../data/sampleDeck.js';
import { parseImportedDeckJson } from '../storage.js';
import {
  BONUS_QUESTIONS_RESPONSE_SCHEMA,
  STUDY_DECK_RESPONSE_SCHEMA,
  normalizeQuestion,
  validateAndNormalizeDeck,
} from '../studySchema.js';

function assertValidGeminiSchema(node, path = 'root') {
  if (node.type === 'OBJECT') {
    expect(node.properties, `${path} missing properties`).toBeDefined();
    expect(Array.isArray(node.required), `${path} missing required array`).toBe(true);
    for (const reqKey of node.required) {
      expect(node.properties[reqKey], `${path}.${reqKey} missing in properties`).toBeDefined();
    }
    for (const [k, v] of Object.entries(node.properties)) {
      assertValidGeminiSchema(v, `${path}.${k}`);
    }
  } else if (node.type === 'ARRAY') {
    expect(node.items, `${path} missing items`).toBeDefined();
    assertValidGeminiSchema(node.items, `${path}[]`);
  }
}

describe('Gemini Study Deck JSON Schema & Thai Multi-part Dialogue Parsing', () => {
  it('defines a valid Gemini OpenAPI-style responseSchema for decks and bonus questions', () => {
    assertValidGeminiSchema(STUDY_DECK_RESPONSE_SCHEMA, 'STUDY_DECK_RESPONSE_SCHEMA');
    assertValidGeminiSchema(BONUS_QUESTIONS_RESPONSE_SCHEMA, 'BONUS_QUESTIONS_RESPONSE_SCHEMA');
  });

  it('preserves Thai script, tone marks, Thai numerals, markers, and underlines in SAMPLE_DECK', () => {
    const normalized = validateAndNormalizeDeck(SAMPLE_DECK, {
      fileName: 'เจตนาของผู้ส่งสาร_แบบฝึกหัด.pdf',
      model: 'gemini-3.8-flash',
    });

    expect(normalized.language).toBe('th');
    expect(normalized.conceptCards.length).toBeGreaterThanOrEqual(4);
    expect(normalized.miniDrills.dialogueClassifications[0].lines[0].marker).toBe('(๑)');
    expect(normalized.miniDrills.dialogueClassifications[0].lines[0].text).toContain('<u>');

    // Multi-part dialogue question check
    const q1 = normalized.questions[0];
    expect(q1.questionNumber).toBe('๑');
    expect(q1.passageLines).toHaveLength(3);
    expect(q1.passageLines[0].marker).toBe('(๑)');
    expect(q1.passageLines[0].text).toContain('<u>เก็บของเล่นเข้ากล่องให้เรียบร้อย</u>');
    expect(q1.options[0].label).toBe('๑.');
    expect(q1.distractorExplanations).toHaveLength(3);
  });

  it('supports JSON export/import round-trip cleanly', () => {
    const json = JSON.stringify(SAMPLE_DECK);
    const imported = parseImportedDeckJson(json);
    expect(imported.title).toBe(SAMPLE_DECK.title);
    expect(imported.questions).toHaveLength(SAMPLE_DECK.questions.length);

    expect(() => parseImportedDeckJson('{not valid json')).toThrow();
  });

  it('normalizes bonus questions with isBonus=true', () => {
    const bonus = normalizeQuestion(
      {
        questionNumber: '๔',
        questionText: 'ข้อใดเป็นคำถามเชิงวาทศิลป์',
        options: [
          { label: '๑.', text: 'ใครจะไปรู้ล่ะ' },
          { label: '๒.', text: 'กี่โมงแล้ว' },
        ],
        correctIndex: 0,
        correctExplanation: 'ไม่ได้ต้องการคำตอบ',
        distractorExplanations: [{ optionLabel: '๒.', reason: 'ต้องการคำตอบจริง' }],
      },
      3,
      true
    );
    expect(bonus.isBonus).toBe(true);
    expect(bonus.questionNumber).toBe('๔');
  });
});
