/**
 * Tokenizes mixed Thai/English text containing:
 * - Display LaTeX math: $$...$$ or \[...\]
 * - Inline LaTeX math: $...$ or \(...\)
 * - Underline tags: <u>...</u>
 */

const TOKEN_REGEX =
  /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<!\\)\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)|<u>([\s\S]*?)<\/u>/gi;

export function splitRichTokens(text) {
  const source = String(text ?? '');
  if (!source) return [];

  const tokens = [];
  let lastIndex = 0;
  TOKEN_REGEX.lastIndex = 0;

  let match;
  while ((match = TOKEN_REGEX.exec(source)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: 'text',
        content: source.slice(lastIndex, match.index).replace(/\\\$/g, '$'),
      });
    }

    if (match[1] !== undefined) {
      tokens.push({ type: 'display-math', content: match[1].trim() });
    } else if (match[2] !== undefined) {
      tokens.push({ type: 'display-math', content: match[2].trim() });
    } else if (match[3] !== undefined) {
      tokens.push({ type: 'inline-math', content: match[3].trim() });
    } else if (match[4] !== undefined) {
      tokens.push({ type: 'inline-math', content: match[4].trim() });
    } else if (match[5] !== undefined) {
      tokens.push({ type: 'underline', content: match[5] });
    }

    lastIndex = TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < source.length) {
    tokens.push({
      type: 'text',
      content: source.slice(lastIndex).replace(/\\\$/g, '$'),
    });
  }

  return tokens;
}
