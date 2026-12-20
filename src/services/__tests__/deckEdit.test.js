import { describe, expect, it } from 'vitest';
import { SAMPLE_DECK } from '../../data/sampleDeck.js';
import { applyDeckPatch, parseAssistantMessage, snapshotDeck } from '../deckEdit.js';

describe('deckEdit parser & patch applier', () => {
  it('parses ```deck-edit blocks alongside text and ```html-widget blocks', () => {
    const reply = `I updated the deck summary for you!

\`\`\`deck-edit
{
  "summary": "Shortened summary for quick review",
  "patch": {
    "summary": "New concise summary"
  }
}
\`\`\`

\`\`\`html-widget
<!-- title: Quick Review -->
<!DOCTYPE html><html><body>Hi</body></html>
\`\`\``;

    const { segments, deckEdits, widgets } = parseAssistantMessage(reply, 'm-1');
    expect(deckEdits).toHaveLength(1);
    expect(deckEdits[0].summary).toBe('Shortened summary for quick review');
    expect(deckEdits[0].status).toBe('pending');
    expect(deckEdits[0].affectedSections).toEqual(['Overview']);
    expect(widgets).toHaveLength(1);
    expect(segments.map((s) => s.type)).toEqual(['text', 'deck-edit', 'widget']);
  });

  it('handles malformed JSON inside deck-edit gracefully', () => {
    const reply = '```deck-edit\n{broken json\n```';
    const { deckEdits } = parseAssistantMessage(reply, 'm-2');
    expect(deckEdits).toHaveLength(1);
    expect(deckEdits[0].status).toBe('error');
    expect(deckEdits[0].error).toContain('malformed JSON');
  });

  it('applies partial deck patch safely while preserving tutorMessages & undo snapshot', () => {
    const deckWithChat = {
      ...SAMPLE_DECK,
      tutorMessages: [{ id: 'u-1', role: 'user', content: 'Edit the title' }],
    };
    const snap = snapshotDeck(deckWithChat);

    const updated = applyDeckPatch(deckWithChat, {
      title: 'Updated Title',
      miniDrills: {
        flashcards: [{ id: 'f-new', front: 'Q', back: 'A', example: 'Ex' }],
      },
    });

    expect(updated.title).toBe('Updated Title');
    expect(updated.miniDrills.flashcards).toHaveLength(1);
    // Unpatched arrays remain intact
    expect(updated.conceptCards).toHaveLength(SAMPLE_DECK.conceptCards.length);
    expect(updated.questions).toHaveLength(SAMPLE_DECK.questions.length);
    expect(updated.tutorMessages).toHaveLength(1);

    // Undo restores exact original title & flashcards
    const reverted = applyDeckPatch(updated, snap);
    expect(reverted.title).toBe(SAMPLE_DECK.title);
    expect(reverted.miniDrills.flashcards).toHaveLength(
      SAMPLE_DECK.miniDrills.flashcards.length
    );
  });
});
