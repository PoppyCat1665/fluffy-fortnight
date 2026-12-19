/**
 * Parser, truncation detector, error-listener injector, and repair-prompt helpers
 * for self-contained ```html-widget ... ``` attachments in AI tutor messages.
 */

const WIDGET_BLOCK_REGEX = /```html-widget[ \t]*\r?\n([\s\S]*?)(?:```|$)/gi;
const TITLE_COMMENT_REGEX = /^\s*<!--\s*title:\s*(.*?)\s*-->/i;

/**
 * Parses an AI message into ordered text/widget segments and widget records.
 * Each widget record has shape: { id, title, html, previousHtml, errors }.
 */
export function parseHtmlWidgets(text, messageId = `msg-${Date.now()}`) {
  const source = String(text ?? '');
  const segments = [];
  const widgets = [];

  let lastIndex = 0;
  let widgetIdx = 0;
  WIDGET_BLOCK_REGEX.lastIndex = 0;

  let match;
  while ((match = WIDGET_BLOCK_REGEX.exec(source)) !== null) {
    const start = match.index;
    const end = WIDGET_BLOCK_REGEX.lastIndex;

    if (start > lastIndex) {
      const before = source.slice(lastIndex, start).trim();
      if (before) {
        segments.push({ type: 'text', content: before });
      }
    }

    const rawHtml = (match[1] || '').trim();
    const titleMatch = rawHtml.match(TITLE_COMMENT_REGEX);
    const title = titleMatch?.[1]?.trim() || `Interactive Widget ${widgetIdx + 1}`;
    const id = `${messageId}-widget-${widgetIdx}`;

    widgets.push({
      id,
      title,
      html: rawHtml,
      previousHtml: null,
      errors: [],
    });

    segments.push({ type: 'widget', widgetId: id });
    widgetIdx += 1;
    lastIndex = end;
  }

  if (lastIndex < source.length) {
    const after = source.slice(lastIndex).trim();
    if (after) {
      segments.push({ type: 'text', content: after });
    }
  }

  // If no widgets were found, preserve the original text as a single segment
  if (widgets.length === 0 && source.trim()) {
    return {
      segments: [{ type: 'text', content: source }],
      widgets: [],
    };
  }

  return { segments, widgets };
}

/**
 * Detects incomplete or truncated HTML documents (missing </html> or unclosed <script>).
 */
export function detectTruncatedHtml(html) {
  const content = String(html || '');
  const reasons = [];

  if (!/<\/html\s*>/i.test(content)) {
    reasons.push('Missing closing </html> tag');
  }

  const openScripts = (content.match(/<script\b[^>]*>/gi) || []).length;
  const closeScripts = (content.match(/<\/script\s*>/gi) || []).length;
  if (openScripts > closeScripts) {
    reasons.push('Missing closing </script> tag');
  }

  return {
    isTruncated: reasons.length > 0,
    reasons,
  };
}

/**
 * Prepends an inline error listener script that forwards runtime errors and
 * unhandled promise rejections to the parent window via postMessage.
 */
export function injectErrorListener(html, widgetId) {
  const safeId = JSON.stringify(String(widgetId || ''));
  const listenerScript = `<script>
(function(){
  var wid = ${safeId};
  function send(msg, line){
    try {
      parent.postMessage({ type: 'WIDGET_ERROR', widgetId: wid, message: String(msg || 'Unknown error'), line: line || null }, '*');
    } catch (e) {}
  }
  window.addEventListener('error', function(e){
    send(e && e.message ? e.message : 'Script error', e && e.lineno ? e.lineno : null);
  });
  window.addEventListener('unhandledrejection', function(e){
    var r = e && e.reason;
    var msg = r && r.message ? r.message : String(r || 'Unhandled promise rejection');
    send(msg, null);
  });
})();
</script>`;

  const raw = String(html || '');

  // Place inside <head> if present so DOCTYPE stays on line 1 (standards mode)
  const headMatch = raw.match(/<head\b[^>]*>/i);
  if (headMatch) {
    const insertAt = headMatch.index + headMatch[0].length;
    return `${raw.slice(0, insertAt)}\n${listenerScript}\n${raw.slice(insertAt)}`;
  }

  const doctypeMatch = raw.match(/^\s*<!doctype\b[^>]*>/i);
  if (doctypeMatch) {
    const insertAt = doctypeMatch[0].length;
    return `${raw.slice(0, insertAt)}\n${listenerScript}\n${raw.slice(insertAt)}`;
  }

  return `${listenerScript}\n${raw}`;
}

/**
 * Builds the exact repair prompt sent to the AI when the user clicks "Fix HTML".
 */
export function buildRepairPrompt({ html, errors = [], userNote = '' }) {
  const formattedErrors =
    errors.length > 0
      ? errors
          .map((err) => {
            if (typeof err === 'string') return err;
            return err.line ? `${err.message} (line ${err.line})` : err.message;
          })
          .join('\n')
      : 'None reported — check for truncated tags, broken layout, or non-working controls.';

  const trimmedNote = String(userNote || '').trim();

  return `Fix this self-contained HTML study widget so it runs cleanly inside a sandboxed iframe (sandbox='allow-scripts', no external dependencies, no localStorage or alert/confirm/prompt).
Detected errors: ${formattedErrors}
User note: ${trimmedNote || 'None'}
Current HTML:
${html}
Return ONLY the complete, fixed HTML document starting with <!DOCTYPE html> and ending with </html>.`;
}

/**
 * Cleans up an AI repair response in case it wrapped the HTML in code fences.
 */
export function extractHtmlFromRepairResponse(responseText) {
  const trimmed = String(responseText || '').trim();
  const fencedMatch = trimmed.match(/```(?:html-widget|html)?\s*\r?\n([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }
  const doctypeIdx = trimmed.search(/<!doctype\s+html/i);
  if (doctypeIdx > 0) {
    return trimmed.slice(doctypeIdx).trim();
  }
  return trimmed;
}

/**
 * Triggers a browser download of a widget's standalone HTML document.
 */
export function downloadWidgetHtml(widget) {
  const safeSlug = String(widget?.title || 'study-widget')
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  const fileName = `${safeSlug || 'study-widget'}.html`;
  const blob = new Blob([widget?.html || ''], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
