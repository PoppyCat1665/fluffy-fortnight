import { describe, expect, it } from 'vitest';
import { splitRichTokens } from '../mathText.js';

describe('splitRichTokens (LaTeX + Thai underline parser)', () => {
  it('parses inline $...$ and display $$...$$ math with Thai text', () => {
    const tokens = splitRichTokens(
      'สูตรเอกลักษณ์คือ $\\sin^2\\theta + \\cos^2\\theta = 1$ และ $$x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$$'
    );

    expect(tokens.map((t) => t.type)).toEqual([
      'text',
      'inline-math',
      'text',
      'display-math',
    ]);
    expect(tokens[1].content).toBe('\\sin^2\\theta + \\cos^2\\theta = 1');
    expect(tokens[3].content).toBe('x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}');
  });

  it('parses \\(...\\), \\[...\\], and <u>...</u> markers', () => {
    const tokens = splitRichTokens(
      '<u>ระวังจุดหลอก</u>: \\(a^2 + b^2 = c^2\\) \\[E = mc^2\\]'
    );

    expect(tokens).toEqual([
      { type: 'underline', content: 'ระวังจุดหลอก' },
      { type: 'text', content: ': ' },
      { type: 'inline-math', content: 'a^2 + b^2 = c^2' },
      { type: 'text', content: ' ' },
      { type: 'display-math', content: 'E = mc^2' },
    ]);
  });

  it('leaves escaped literal dollars alone', () => {
    const tokens = splitRichTokens('ราคา \\$100 และ \\$200');
    expect(tokens).toEqual([{ type: 'text', content: 'ราคา $100 และ $200' }]);
  });
});
