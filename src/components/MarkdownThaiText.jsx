import React from 'react';
import { RichThaiText } from './RichThaiText.jsx';

const INLINE_MD_REGEX =
  /(`[^`]+`|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*(?!\s)[^*\n]+?(?<!\s)\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;

/**
 * Renders inline Markdown (**bold**, *italic*, ***bold+italic***, ~~strike~~,
 * `code`, [links](https://...)) while delegating plain spans to RichThaiText
 * so KaTeX LaTeX math and <u>...</u> underlines work everywhere.
 */
function InlineMarkdown({ text }) {
  const source = String(text ?? '');
  if (!source) return null;

  const parts = source.split(INLINE_MD_REGEX);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md bg-slate-800/90 border border-slate-700/80 text-cyan-200 font-mono text-[0.88em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('***') && part.endsWith('***') && part.length > 6) {
      return (
        <strong key={idx} className="font-bold italic text-white">
          <RichThaiText text={part.slice(3, -3)} />
        </strong>
      );
    }

    if (
      (part.startsWith('**') && part.endsWith('**') && part.length > 4) ||
      (part.startsWith('__') && part.endsWith('__') && part.length > 4)
    ) {
      return (
        <strong key={idx} className="font-bold text-white">
          <RichThaiText text={part.slice(2, -2)} />
        </strong>
      );
    }

    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return (
        <del key={idx} className="text-slate-400 line-through">
          <RichThaiText text={part.slice(2, -2)} />
        </del>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-indigo-100">
          <RichThaiText text={part.slice(1, -1)} />
        </em>
      );
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noreferrer"
          className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2"
        >
          <RichThaiText text={linkMatch[1]} />
        </a>
      );
    }

    return <RichThaiText key={idx} text={part} />;
  });
}

/**
 * Safely renders Markdown blocks (headings, lists, blockquotes, fenced code,
 * horizontal rules, paragraphs) + inline formatting + KaTeX LaTeX math.
 */
export function MarkdownThaiText({ text, className = '' }) {
  const source = String(text ?? '');
  if (!source) return null;

  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fenceMatch = line.match(/^```(\w*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || '';
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // Skip closing fence
      blocks.push({ type: 'code', lang, content: codeLines.join('\n') });
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading (# .. ####)
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        content: headingMatch[2],
      });
      i += 1;
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'quote', content: quoteLines.join('\n') });
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (gather consecutive normal lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i]) &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: 'p', content: paraLines.join('\n') });
  }

  return (
    <div className={`space-y-2.5 font-thai leading-relaxed ${className}`}>
      {blocks.map((block, idx) => {
        if (block.type === 'code') {
          return (
            <pre
              key={idx}
              className="overflow-x-auto p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 leading-relaxed"
            >
              {block.lang && (
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">
                  {block.lang}
                </div>
              )}
              <code>{block.content}</code>
            </pre>
          );
        }

        if (block.type === 'hr') {
          return <hr key={idx} className="border-slate-800 my-2" />;
        }

        if (block.type === 'heading') {
          const sizeClass =
            block.level === 1
              ? 'text-lg sm:text-xl font-bold text-white pt-1'
              : block.level === 2
              ? 'text-base sm:text-lg font-bold text-white pt-0.5'
              : block.level === 3
              ? 'text-sm sm:text-base font-bold text-indigo-200 pt-0.5'
              : 'text-sm font-semibold text-cyan-200';
          return (
            <div key={idx} className={sizeClass}>
              <InlineMarkdown text={block.content} />
            </div>
          );
        }

        if (block.type === 'quote') {
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-indigo-500/70 pl-3 py-0.5 text-slate-300 bg-indigo-950/20 rounded-r-lg whitespace-pre-wrap"
            >
              <InlineMarkdown text={block.content} />
            </blockquote>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul key={idx} className="list-disc pl-5 space-y-1 text-slate-200">
              {block.items.map((item, j) => (
                <li key={j}>
                  <InlineMarkdown text={item} />
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol key={idx} className="list-decimal pl-5 space-y-1 text-slate-200">
              {block.items.map((item, j) => (
                <li key={j}>
                  <InlineMarkdown text={item} />
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={idx} className="whitespace-pre-wrap text-slate-200">
            <InlineMarkdown text={block.content} />
          </p>
        );
      })}
    </div>
  );
}
