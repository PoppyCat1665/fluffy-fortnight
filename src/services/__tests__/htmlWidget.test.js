import { describe, expect, it } from 'vitest';
import {
  buildRepairPrompt,
  detectTruncatedHtml,
  extractHtmlFromRepairResponse,
  injectErrorListener,
  parseHtmlWidgets,
} from '../htmlWidget.js';

describe('htmlWidget helpers', () => {
  it('parses ```html-widget blocks with title comments and preserves surrounding text', () => {
    const sample = `Here is a quick interactive quiz:

\`\`\`html-widget
<!-- title: Cell Mitosis Quiz -->
<!DOCTYPE html>
<html><head><title>Quiz</title></head><body><h1>Hi</h1></body></html>
\`\`\`

Try tapping each phase above!`;

    const { segments, widgets } = parseHtmlWidgets(sample, 'msg-1');

    expect(widgets).toHaveLength(1);
    expect(widgets[0]).toMatchObject({
      id: 'msg-1-widget-0',
      title: 'Cell Mitosis Quiz',
      previousHtml: null,
      errors: [],
    });
    expect(widgets[0].html).toContain('</html>');
    expect(segments.map((s) => s.type)).toEqual(['text', 'widget', 'text']);
  });

  it('captures unclosed/truncated html-widget blocks and detects missing tags', () => {
    const truncated = `\`\`\`html-widget
<!-- title: Broken Quiz -->
<!DOCTYPE html><html><body><script>console.log(1)`;

    const { widgets } = parseHtmlWidgets(truncated, 'msg-2');
    expect(widgets).toHaveLength(1);
    expect(widgets[0].title).toBe('Broken Quiz');

    const check = detectTruncatedHtml(widgets[0].html);
    expect(check.isTruncated).toBe(true);
    expect(check.reasons).toContain('Missing closing </html> tag');
    expect(check.reasons).toContain('Missing closing </script> tag');
  });

  it('injects WIDGET_ERROR postMessage listener while keeping <!DOCTYPE html> intact', () => {
    const html = '<!DOCTYPE html><html><head><title>Test</title></head><body></body></html>';
    const injected = injectErrorListener(html, 'w-123');

    expect(injected.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(injected).toContain("type: 'WIDGET_ERROR'");
    expect(injected).toContain('"w-123"');
    expect(injected).toContain('unhandledrejection');
    expect(injected).toContain("addEventListener('error'");
  });

  it('builds the exact repair prompt with defaults and formatted errors', () => {
    const promptNoErrors = buildRepairPrompt({ html: '<div>broken</div>' });
    expect(promptNoErrors).toContain(
      'None reported — check for truncated tags, broken layout, or non-working controls.'
    );
    expect(promptNoErrors).toContain('User note: None');
    expect(promptNoErrors).toContain('Return ONLY the complete, fixed HTML document');

    const promptWithErrors = buildRepairPrompt({
      html: '<html></html>',
      errors: [{ message: 'ReferenceError: x is not defined', line: 12 }],
      userNote: "submit button doesn't work",
    });
    expect(promptWithErrors).toContain('ReferenceError: x is not defined (line 12)');
    expect(promptWithErrors).toContain("submit button doesn't work");
  });

  it('strips optional markdown code fences from AI repair responses', () => {
    const fenced = '```html\n<!DOCTYPE html><html><body>OK</body></html>\n```';
    expect(extractHtmlFromRepairResponse(fenced)).toBe(
      '<!DOCTYPE html><html><body>OK</body></html>'
    );
  });
});
