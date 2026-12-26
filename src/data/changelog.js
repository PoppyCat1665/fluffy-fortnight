export const APP_VERSION = 'v1.14';

export const CHANGELOG_ENTRIES = [
  {
    version: 'v1.14.0',
    date: 'Dec 26, 2026',
    title: 'DeepSeek Provider & Thinking Level Control',
    tag: 'Latest',
    changes: [
      {
        type: 'Added',
        text: 'Added DeepSeek as a BYOK AI provider with DeepSeek Chat (V3) and DeepSeek Reasoner (R1), including live streaming of reasoning_content thoughts.',
      },
      {
        type: 'Added',
        text: 'Added a Thinking Level selector (Auto / Low / Medium / High) in Settings — applied automatically for Gemini (thinkingLevel), OpenAI/OpenRouter (reasoning_effort), and Claude (extended thinking budgets) with graceful fallbacks.',
      },
    ],
  },
  {
    version: 'v1.13.0',
    date: 'Dec 25, 2026',
    title: 'LaTeX Rendering Across All Remaining Fields',
    changes: [
      {
        type: 'Fixed',
        text: 'Rendered LaTeX/KaTeX in deck title & summary banners, Tap-to-Classify Dialogue hints, Spot the Trap hints, dialogue titles/instructions/categories/badges, concept card titles/categories, and quiz passage titles.',
      },
    ],
  },
  {
    version: 'v1.12.0',
    date: 'Dec 24, 2026',
    title: 'Large PDF Upload (Chunked Gemini Files API)',
    changes: [
      {
        type: 'Added',
        text: 'Large PDFs over 10 MB total (including 200 MB+ files) now upload directly in 8 MB binary chunks via the Gemini resumable Files API instead of loading into base64 in memory — preventing browser Out of Memory crashes on iPad.',
      },
      {
        type: 'Added',
        text: 'Shows live upload progress (MB / total MB & %) and automatically cleans up temporary uploaded files after deck generation finishes.',
      },
      {
        type: 'Improved',
        text: 'Added a friendly size guard for non-Gemini providers over 15 MB so they suggest switching to Google Gemini or compressing instead of crashing.',
      },
    ],
  },
  {
    version: 'v1.11.0',
    date: 'Dec 22, 2026',
    title: 'Per-Option Wrong-Answer Explanations in Mini-Drills',
    changes: [
      {
        type: 'Improved',
        text: 'Tap-to-Classify Dialogue and Spot the Trap mini-drills now explain what the option you chose actually is/does first (in red), followed by the correct answer and its explanation (in green).',
      },
    ],
  },
  {
    version: 'v1.10.0',
    date: 'Dec 22, 2026',
    title: 'Multi-PDF Upload, Live AI Thoughts, Drawing Board & Quiz Feedback Fixes',
    changes: [
      {
        type: 'Added',
        text: 'Multi-PDF upload: select or drag-and-drop multiple PDF worksheets or notes at once to combine them into one unified study deck.',
      },
      {
        type: 'Added',
        text: 'Live AI thought streaming: watch the AI’s thought process stream in real time while generating decks from PDF/Topic, creating bonus questions, or chatting in Ask AI.',
      },
      {
        type: 'Improved',
        text: 'Wrong-answer feedback in Practice Test & mini-drills now highlights the option you chose and explains why it is wrong first, followed by the correct answer and its explanation.',
      },
      {
        type: 'Fixed',
        text: 'Fixed per-question scratchpad bugs where strokes could fail to register, reset the canvas/zoom after each stroke, or turn into dots on iPadOS.',
      },
      {
        type: 'Fixed',
        text: 'Fixed a bug where the active topic/deck could unexpectedly revert to the first deck when localStorage quota filled up or after deleting a deck.',
      },
    ],
  },
  {
    version: 'v1.9.0',
    date: 'Dec 20, 2026',
    title: 'Blurry & Low-Res PDF Text Verification',
    changes: [
      {
        type: 'Improved',
        text: 'Updated the PDF extraction prompt so the AI carefully double-checks blurry, faint, or low-res text (Thai tone marks, math signs, subscripts, exponents, decimals, units), cross-checks context, and flags genuinely unreadable characters instead of guessing.',
      },
    ],
  },
  {
    version: 'v1.8.0',
    date: 'Dec 20, 2026',
    title: 'Exact Apple Pencil Alignment & iPad Palm Selection Lock',
    changes: [
      {
        type: 'Fixed',
        text: 'Disabled iPadOS text selection and long-press callout across the page whenever a drawing board is open, plus non-passive touch handling on the canvas so resting your palm never selects text or interrupts your pen.',
      },
      {
        type: 'Fixed',
        text: 'Fixed Apple Pencil drawing offset by sizing the canvas via layout clientWidth/clientHeight with ResizeObserver and mapping pointer coordinates directly into canvas logical space (pixel-accurate at 100%, zoomed, or mid-animation).',
      },
    ],
  },
  {
    version: 'v1.7.0',
    date: 'Dec 20, 2026',
    title: 'Full Markdown Formatting in Ask AI Chat',
    changes: [
      {
        type: 'Added',
        text: 'Full Markdown rendering inside Ask AI replies: #–#### headings, **bold**, *italic*, ***bold italic***, ~~strikethrough~~, `inline code`, fenced code blocks, bullet/numbered lists, blockquotes, horizontal rules, and safe links.',
      },
      {
        type: 'Improved',
        text: 'Markdown formatting composes seamlessly with KaTeX LaTeX math and Thai underline tags.',
      },
    ],
  },
  {
    version: 'v1.6.0',
    date: 'Dec 20, 2026',
    title: 'Silky Smooth Apple Pencil Strokes & Reliable Palm Rejection',
    changes: [
      {
        type: 'Improved',
        text: 'Drawing lines now use high-frequency coalesced pointer events (120–240Hz Apple Pencil) with midpoint quadratic Bézier curve smoothing instead of choppy straight segments.',
      },
      {
        type: 'Fixed',
        text: 'Apple Pencil now always takes priority over any resting palm or stuck touch pointer, and switched from pointerleave to lostpointercapture so strokes register reliably even while resting your palm on the iPad.',
      },
    ],
  },
  {
    version: 'v1.5.0',
    date: 'Dec 20, 2026',
    title: 'Quiz HTML Widgets, Auto-Retry JSON, Timers & AI Thought Dropdown',
    changes: [
      {
        type: 'Added',
        text: 'Quiz questions now support embedded interactive HTML widgets/diagrams (questions[].widgets) with Fix HTML, Undo, View Code, Download .html, Fullscreen, and Remove.',
      },
      {
        type: 'Added',
        text: 'Auto-retry up to 3 times on malformed JSON responses for PDF uploads, Study Topic generation, and bonus questions, plus manual Retry buttons on errors.',
      },
      {
        type: 'Added',
        text: 'Live elapsed timer (0.0s) while generating decks, bonus questions, or Ask AI replies so you always know the AI is working.',
      },
      {
        type: 'Added',
        text: 'Collapsible "Thought process" dropdown in Ask AI (supports Gemini native thoughts & <think> blocks) that auto-collapses when the real answer is ready.',
      },
    ],
  },
  {
    version: 'v1.4.0',
    date: 'Dec 20, 2026',
    title: 'Auto HTML Animations on Creation & Zoomable Drawing Board',
    changes: [
      {
        type: 'Added',
        text: 'Added conceptCards.widgets to the deck JSON schema and updated PDF & Study Topic prompts so the AI automatically generates 1–2 interactive animated <canvas>/<svg> HTML widgets for visual topics (astronomy, physics, math, chemistry, biology) right when creating a deck.',
      },
      {
        type: 'Improved',
        text: 'Replaced the manual palm-rejection toggle with automatic Apple Pencil palm rejection (ignores single-touch/palm once a stylus is detected) plus 2-finger pinch-to-zoom/pan and toolbar zoom controls (50%–400%).',
      },
    ],
  },
  {
    version: 'v1.3.0',
    date: 'Dec 20, 2026',
    title: 'Drawing Boards, Palm Rejection & Smoother Animations',
    changes: [
      {
        type: 'Added',
        text: 'Per-question Scratchpad right inside every quiz question (with saved-drawing indicator dot) and a Global Whiteboard button in the header for each PDF/deck.',
      },
      {
        type: 'Added',
        text: 'Automatic Apple Pencil palm rejection (no toggle needed — ignores palm/single-touch once stylus is detected) plus 2-finger pinch-to-zoom/pan and toolbar zoom controls (50%–400%).',
      },
      {
        type: 'Added',
        text: 'Drawing tools: Pen (pressure-sensitive for Apple Pencil), Highlighter, Eraser, Undo, Clear, Grid/Dots/Blank backgrounds, and Download .png.',
      },
      {
        type: 'Improved',
        text: 'Smoother GPU-accelerated animations across modals, drawers, phase/card/question swaps, exam trap accordions, 3D flashcard flips, and tactile button presses.',
      },
    ],
  },
  {
    version: 'v1.2.0',
    date: 'Dec 20, 2026',
    title: 'Embed HTML Widgets on Concept Cards & Gemini Helium',
    changes: [
      {
        type: 'Added',
        text: 'Concept cards now support embedded interactive HTML simulations/widgets directly on the lesson page (saved in localStorage & .json exports) with Fullscreen, View Code, Download .html, Fix HTML, Undo, and Remove.',
      },
      {
        type: 'Added',
        text: '1-click "Pin to Card" button on any chat HTML widget to attach it straight onto the active lesson card.',
      },
      {
        type: 'Improved',
        text: 'Updated AI live-editing rules so Ask AI embeds animations directly into conceptCards[i].widgets via deck-edit instead of refusing.',
      },
      {
        type: 'Changed',
        text: 'Updated Gemini Hydrogen to Gemini Helium (gemini-helium) with automatic migration from saved gemini-4-hydrogen preferences.',
      },
    ],
  },
  {
    version: 'v1.1.0',
    date: 'Dec 20, 2026',
    title: 'In-App Changelog & Deck List Overflow Fix',
    changes: [
      {
        type: 'Fixed',
        text: 'Long deck titles in the Offline Study Library now truncate cleanly with ellipsis (...) instead of pushing Export .json and Delete buttons off the card.',
      },
      {
        type: 'Added',
        text: 'In-app Changelog modal accessible by tapping the version badge in the header.',
      },
    ],
  },
  {
    version: 'v1.0.0',
    date: 'Dec 20, 2026',
    title: 'Multi-Provider AI, Per-Deck Chat & Live Page Editing',
    changes: [
      {
        type: 'Added',
        text: 'Multi-provider BYOK support: Google Gemini (default gemini-4-neon), OpenAI (gpt-6.2-sol), Anthropic Claude (claude-sonnet-5-5), and OpenRouter, plus a Custom Model ID override.',
      },
      {
        type: 'Added',
        text: 'Separate API key storage per provider with automatic migration of your existing Gemini key.',
      },
      {
        type: 'Added',
        text: 'Chat-driven live page editing in Ask AI: ask the AI to add, simplify, translate, or rewrite cards, traps, mini-drills, or questions, with Preview / Apply / Discard / 1-click Undo.',
      },
      {
        type: 'Added',
        text: 'Per-deck saved Ask AI chat history in localStorage, automatically included in Export/Import .json decks, plus a Clear chat button.',
      },
      {
        type: 'Changed',
        text: 'Moved Ask AI to the top-right header bar (with message count badge) and removed duplicate Ask Tutor buttons from Phase 1 and Phase 2.',
      },
    ],
  },
  {
    version: 'v0.4.0',
    date: 'Dec 20, 2026',
    title: 'KaTeX LaTeX Math & Visual Animations',
    changes: [
      {
        type: 'Added',
        text: 'Full offline-bundled KaTeX LaTeX rendering ($...$, $$...$$, \\(...\\), \\[...\\]) across concept cards, mini-drills, quizzes, explanations, and Ask AI chat.',
      },
      {
        type: 'Improved',
        text: 'Updated AI tutor instructions to proactively create interactive <canvas>/<svg> HTML animations with sliders and Play/Pause/Reset controls for math graphs and physics topics.',
      },
    ],
  },
  {
    version: 'v0.3.0',
    date: 'Dec 20, 2026',
    title: 'Study Any Topic Generator',
    changes: [
      {
        type: 'Added',
        text: 'New "Tell AI What to Study" tab — generate full Phase 1 + Phase 2 interactive study decks from any topic with no PDF required.',
      },
      {
        type: 'Added',
        text: 'Quick topic chips, Level / Language / Question Count selectors, and optional focus notes.',
      },
    ],
  },
  {
    version: 'v0.2.0',
    date: 'Dec 19, 2026',
    title: 'Interactive HTML Study Widgets & Fix HTML',
    changes: [
      {
        type: 'Added',
        text: 'Sandboxed ```html-widget``` rendering with Expand/Fullscreen, View Code, and Download .html controls.',
      },
      {
        type: 'Added',
        text: 'Automatic truncation detection, runtime error capture via postMessage, and a 1-click Fix HTML repair + Undo flow.',
      },
    ],
  },
  {
    version: 'v0.1.0',
    date: 'Dec 12, 2026',
    title: 'Initial Release',
    changes: [
      {
        type: 'Added',
        text: 'Local-first BYOK study & tutor app with native Base64 PDF vision upload, Thai typography (Noto Sans Thai / Sarabun + Inter), and underline fidelity.',
      },
      {
        type: 'Added',
        text: 'Phase 1 Learn First (concept cards, exam traps, tap-to-classify dialogues, flip flashcards, trap puzzles) and Phase 2 Practice Test with Mistake Review Loop.',
      },
      {
        type: 'Added',
        text: 'Offline localStorage library with Export/Import .json sync and zero-config GitHub Pages deployment.',
      },
    ],
  },
];
