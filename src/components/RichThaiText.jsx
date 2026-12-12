import React from 'react';

/**
 * Safely renders Thai & English text containing inline <u>...</u> underline markers
 * without using dangerouslySetInnerHTML.
 */
export function RichThaiText({ text, className = '' }) {
  if (!text) return null;

  const parts = String(text).split(/(<u>.*?<\/u>)/gi);

  return (
    <span className={`thai-rich font-thai ${className}`}>
      {parts.map((part, idx) => {
        const match = part.match(/^<u>(.*?)<\/u>$/i);
        if (match) {
          return <u key={idx}>{match[1]}</u>;
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
}
