import React from 'react';
import katex from 'katex';
import { splitRichTokens } from '../services/mathText.js';

function renderKatex(expr, displayMode) {
  try {
    return katex.renderToString(expr, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
    });
  } catch {
    return expr;
  }
}

/**
 * Safely renders Thai & English text containing inline <u>...</u> underline markers
 * and LaTeX math ($...$, $$...$$, \(...\), \[...\]) using KaTeX.
 */
export function RichThaiText({ text, className = '' }) {
  if (!text) return null;

  const tokens = splitRichTokens(text);

  return (
    <span className={`thai-rich font-thai ${className}`}>
      {tokens.map((tok, idx) => {
        if (tok.type === 'display-math') {
          return (
            <span
              key={idx}
              className="katex-display-wrap"
              dangerouslySetInnerHTML={{ __html: renderKatex(tok.content, true) }}
            />
          );
        }

        if (tok.type === 'inline-math') {
          return (
            <span
              key={idx}
              className="katex-inline-wrap"
              dangerouslySetInnerHTML={{ __html: renderKatex(tok.content, false) }}
            />
          );
        }

        if (tok.type === 'underline') {
          return (
            <u key={idx}>
              <RichThaiText text={tok.content} className="font-inherit" />
            </u>
          );
        }

        return <React.Fragment key={idx}>{tok.content}</React.Fragment>;
      })}
    </span>
  );
}
