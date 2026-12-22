import { describe, expect, it } from 'vitest';
import { findDistractorForOption } from '../quizFeedback.js';

describe('findDistractorForOption', () => {
  const baseQuestion = {
    correctIndex: 1,
    options: [
      { label: '๑.', text: 'Option 1' },
      { label: '๒.', text: 'Option 2 (Correct)' },
      { label: '๓.', text: 'Option 3' },
      { label: '๔.', text: 'Option 4' },
    ],
    distractorExplanations: [
      { optionLabel: '๑.', reason: 'Reason for 1' },
      { optionLabel: '๓.', reason: 'Reason for 3' },
      { optionLabel: '๔.', reason: 'Reason for 4' },
    ],
  };

  it('matches exact optionLabel', () => {
    expect(findDistractorForOption(baseQuestion, 0)).toEqual({
      optionLabel: '๑.',
      reason: 'Reason for 1',
    });
    expect(findDistractorForOption(baseQuestion, 2)).toEqual({
      optionLabel: '๓.',
      reason: 'Reason for 3',
    });
  });

  it('matches normalized Thai/Arabic numerals and punctuation', () => {
    const q = {
      ...baseQuestion,
      distractorExplanations: [
        { optionLabel: '1', reason: 'Arabic 1' },
        { optionLabel: '3)', reason: 'Arabic 3' },
        { optionLabel: '๔', reason: 'Thai 4 no dot' },
      ],
    };
    expect(findDistractorForOption(q, 0)?.reason).toBe('Arabic 1');
    expect(findDistractorForOption(q, 2)?.reason).toBe('Arabic 3');
    expect(findDistractorForOption(q, 3)?.reason).toBe('Thai 4 no dot');
  });

  it('falls back to positional wrong-option order when labels differ', () => {
    const q = {
      ...baseQuestion,
      distractorExplanations: [
        { optionLabel: 'A', reason: 'First wrong' },
        { optionLabel: 'C', reason: 'Second wrong' },
        { optionLabel: 'D', reason: 'Third wrong' },
      ],
    };
    expect(findDistractorForOption(q, 0)?.reason).toBe('First wrong');
    expect(findDistractorForOption(q, 2)?.reason).toBe('Second wrong');
    expect(findDistractorForOption(q, 3)?.reason).toBe('Third wrong');
  });

  it('returns null for invalid inputs', () => {
    expect(findDistractorForOption(null, 0)).toBeNull();
    expect(findDistractorForOption(baseQuestion, undefined)).toBeNull();
    expect(findDistractorForOption(baseQuestion, 99)).toBeNull();
  });
});
