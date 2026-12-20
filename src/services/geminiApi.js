import { buildRepairPrompt, extractHtmlFromRepairResponse } from './htmlWidget.js';
import {
  BONUS_QUESTIONS_RESPONSE_SCHEMA,
  STUDY_DECK_RESPONSE_SCHEMA,
  normalizeQuestion,
  validateAndNormalizeDeck,
} from './studySchema.js';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Failed to read PDF file.'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected PDF file.'));
    reader.readAsDataURL(file);
  });
}

async function callGemini({ apiKey, model, payload }) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('Please add your Gemini API key in Settings before using AI features.');
  }

  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const apiMessage = data?.error?.message || `HTTP ${response.status}`;
    if (response.status === 400 && /API key/i.test(apiMessage)) {
      throw new Error('Invalid Gemini API key. Please check your key in Settings.');
    }
    if (response.status === 403 || response.status === 401) {
      throw new Error('Gemini API key was rejected (unauthorized). Please verify your key.');
    }
    if (response.status === 404) {
      throw new Error(
        `Model "${model}" was not found or is not enabled for your API key. Try switching models in Settings.`
      );
    }
    if (response.status === 429) {
      throw new Error('Gemini API rate limit reached. Please wait a moment and try again.');
    }
    throw new Error(`Gemini API error: ${apiMessage}`);
  }

  const candidate = data?.candidates?.[0];
  const text = candidate?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!text) {
    const reason = candidate?.finishReason || 'unknown';
    throw new Error(`Gemini returned an empty response (finishReason: ${reason}).`);
  }

  return text;
}

const LATEX_MATH_RULES = `
LaTeX Math Formatting (KaTeX):
- For math, physics, chemistry, or symbolic expressions, use LaTeX: inline \`$...$\` (e.g. \`$\\sin^2\\theta + \\cos^2\\theta = 1$\`, \`$x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$\`) and display \`$$...$$\` on its own line for standalone equations.
- Remember to properly escape backslashes inside JSON strings (e.g. \`\\\\frac\`, \`\\\\sqrt\`, \`\\\\theta\`).`;

const PDF_EXTRACTION_PROMPT = `You are an expert Thai & bilingual academic tutor. Analyze the attached PDF worksheet or study notes using native PDF vision.

CRITICAL FIDELITY RULES:
1. Preserve ALL original Thai script, tone marks (วรรณยุกต์), vowels, Thai numerals (๑, ๒, ๓, ๔, ...), and parenthetical markers such as (๑), (๒), (๓), (๔) EXACTLY as they appear in the PDF.
2. Whenever text in the PDF is visually underlined (ขีดเส้นใต้), wrap ONLY that underlined phrase in <u>...</u> tags (e.g., "<u>ไม่น่าเชื่อเลย</u>") so the UI renders the exact visual underline.
3. For multi-part dialogue questions (บทสนทนาที่มีหลายตอน เช่น (๑), (๒), (๓)), place the shared dialogue lines in \`passageLines\` (with speaker, marker, and text) so the learner can read the full context above the question. If a question is standalone, leave \`passageLines\` as an empty array [].
4. Recreate EVERY question from the worksheet in \`questions\` with \`isBonus: false\`. Never skip or merge questions.
5. For every question:
   - Provide \`correctExplanation\` explaining clearly why the correct choice is right.
   - Provide \`distractorExplanations\` for EVERY wrong option (matching its \`optionLabel\`) briefly explaining why it is a distractor/trap.
${LATEX_MATH_RULES}

PHASE 1 TEACHING MODE GENERATION:
Before the test, build a "Learn First" interactive lesson in \`conceptCards\` and \`miniDrills\`:
- \`conceptCards\`: Break down the core rules, categories, or definitions tested in this PDF. Include real examples pulled directly from the PDF and 1–3 \`examTraps\` (จุดหลอกที่พบบ่อย) with \`howToSpot\`.
- \`miniDrills.dialogueClassifications\`: Create 1–2 interactive tap-to-classify dialogue exercises (or sentence-classification exercises) based on the worksheet's concepts where the student taps each marked line \`(๑)\`, \`(๒)\`, \`(๓)\` to tag its category/intention.
- \`miniDrills.flashcards\`: Create 4–8 crisp flip flashcards for key terms, clues, or markers.
- \`miniDrills.trapPuzzles\`: Create 2–4 short "Spot the Trap" multiple-choice mini-puzzles with a helpful \`hint\` and \`feedback\`.

Return ONLY valid JSON matching the requested schema.`;

export async function generateStudyDeckFromPdf({ apiKey, model, file, onProgress }) {
  onProgress?.('Converting PDF to Base64...');
  const base64Data = await fileToBase64(file);

  onProgress?.(`Analyzing "${file.name}" with ${model}...`);
  const text = await callGemini({
    apiKey,
    model,
    payload: {
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: base64Data,
              },
            },
            {
              text: PDF_EXTRACTION_PROMPT,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: STUDY_DECK_RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    },
  });

  onProgress?.('Validating & saving study deck...');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Gemini returned malformed JSON. Please try again or switch models.');
  }

  return validateAndNormalizeDeck(parsed, {
    fileName: file.name,
    model,
  });
}

export async function generateStudyDeckFromTopic({
  apiKey,
  model,
  topic,
  level = 'high-school',
  language = 'auto',
  focusNotes = '',
  questionCount = 6,
  onProgress,
}) {
  const cleanTopic = String(topic || '').trim();
  if (!cleanTopic) {
    throw new Error('Please enter a topic you want to study.');
  }

  const languageRule =
    language === 'th'
      ? 'Write the ENTIRE deck in Thai (use Thai numerals ๑, ๒, ๓, ๔ for options/numbering where natural).'
      : language === 'en'
      ? 'Write the ENTIRE deck in English.'
      : 'Match the language of the user\'s topic (if Thai, write in Thai using Thai numerals ๑–๔ where natural; if English, write in English; if mixed, blend naturally).';

  const prompt = `You are an expert Thai & bilingual academic tutor. Create a complete, high-yield interactive study deck for the topic the student wants to study.

TOPIC TO STUDY:
"${cleanTopic}"

STUDENT LEVEL: ${level}
EXTRA FOCUS / GOALS: ${String(focusNotes || '').trim() || 'Core concepts, common exam traps, and realistic practice questions.'}
LANGUAGE RULE: ${languageRule}
${LATEX_MATH_RULES}

BUILD BOTH PHASES:
PHASE 1 — "Learn First" Interactive Lesson:
- \`conceptCards\`: Create 4–6 clear, structured cards covering the core rules, definitions, formulas, or categories of this topic. Include concrete examples and 1–2 \`examTraps\` (จุดหลอกที่พบบ่อย) per card with \`howToSpot\`. Wrap key phrases you want visually highlighted/underlined in <u>...</u> tags.
- \`miniDrills.dialogueClassifications\`: Create 1–2 interactive tap-to-classify exercises (dialogues, scenarios, or statements marked (๑), (๒), (๓), (๔)) where the student taps each line to tag its category, type, or concept.
- \`miniDrills.flashcards\`: Create 5–8 crisp flip flashcards for key terms, formulas, or clues.
- \`miniDrills.trapPuzzles\`: Create 2–4 short "Spot the Trap" multiple-choice mini-puzzles with a helpful \`hint\` and \`feedback\`.

PHASE 2 — Practice Test:
- \`questions\`: Create exactly ${questionCount} realistic multiple-choice questions (4 options each) testing understanding and common exam traps. Set \`isBonus: false\`.
- For multi-part passage/dialogue questions, put shared context lines in \`passageLines\`. For standalone questions, use [].
- Include clear \`correctExplanation\` AND \`distractorExplanations\` for EVERY wrong option (matching its \`optionLabel\`).

Return ONLY valid JSON matching the requested schema.`;

  onProgress?.(`Building study deck for "${cleanTopic}" with ${model}...`);
  const text = await callGemini({
    apiKey,
    model,
    payload: {
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: STUDY_DECK_RESPONSE_SCHEMA,
        temperature: 0.35,
      },
    },
  });

  onProgress?.('Validating & saving study deck...');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Gemini returned malformed JSON. Please try again or switch models.');
  }

  return validateAndNormalizeDeck(parsed, {
    fileName: `Topic: ${cleanTopic}`,
    model,
  });
}

export async function generateBonusQuestions({ apiKey, model, deck, count = 3 }) {
  const existingStems = deck.questions
    .slice(0, 12)
    .map((q) => `- (${q.questionNumber}) ${q.questionText}`)
    .join('\n');

  const conceptsSummary = deck.conceptCards
    .map((c) => `- ${c.title}: ${c.keyRule}`)
    .join('\n');

  const prompt = `You are an expert tutor creating ${count} NEW bonus practice questions for the study deck "${deck.title}" (${deck.subject}).

Core Concepts:
${conceptsSummary}

Existing Questions (DO NOT duplicate these):
${existingStems}

Rules:
1. Match the exact style, language (${deck.language}), Thai numerals/markers if Thai (เช่น ๑, ๒, ๓, ๔ และ (๑), (๒)), and difficulty of the original worksheet.
2. Use <u>...</u> if any phrase should be underlined.
3. Use LaTeX math (\`$...$\` inline, \`$$...$$\` display) for equations, fractions, exponents, and formulas (properly JSON-escaped).
4. Set \`isBonus: true\` on every generated question.
5. Provide \`correctExplanation\` and \`distractorExplanations\` for every wrong option.`;

  const text = await callGemini({
    apiKey,
    model,
    payload: {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: BONUS_QUESTIONS_RESPONSE_SCHEMA,
        temperature: 0.5,
      },
    },
  });

  const parsed = JSON.parse(text);
  const rawQuestions = Array.isArray(parsed?.questions) ? parsed.questions : [];
  const startIdx = deck.questions.length;
  return rawQuestions.map((q, idx) => normalizeQuestion(q, startIdx + idx, true));
}

const HTML_WIDGET_SYSTEM_RULES = `
Interactive HTML Widget & Animation Rules:
- Whenever a topic has something visual to understand — such as math graphs, trig unit circles, function transformations, physics motion/forces/waves/optics, chemistry processes, biology diagrams, or timelines — PROACTIVELY attach an interactive HTML animation/visualization inside a fenced code block labeled \`\`\`html-widget ... \`\`\` (with optional title in a comment on line 1, e.g. <!-- title: Sine Wave & Unit Circle Animation -->).
- For math graphs and physics simulations, use inline <canvas> or <svg> with smooth animations (requestAnimationFrame or CSS keyframes), interactive sliders/parameters so the student can experiment, and clear Play/Pause/Reset buttons plus live numeric readouts and labeled axes/vectors.
- Also attach HTML widgets when a topic benefits from flashcards, quizzes, step-by-step solvers, or interactive drills.
- Include all CSS and JS inline. No external files, CDNs, or local imports.
- Make it mobile-friendly, responsive (width: 100%, comfortable padding, large touch-friendly controls for iPad), high-contrast and crisp, and compatible with sandbox="allow-scripts" (no localStorage, cookies, or alert/confirm/prompt popups).
- Output complete, un-truncated HTML ending with </html>.`;

export async function askTutor({ apiKey, model, deck, activeCard, messages }) {
  const cardContext = activeCard
    ? `Active Lesson Card: "${activeCard.title}" (${activeCard.category})\nKey Rule: ${activeCard.keyRule}\nExplanation: ${activeCard.explanation}`
    : 'No specific lesson card selected.';

  const systemInstruction = `You are a friendly, concise, iPad-first study tutor helping a student master "${deck.title}" (${deck.subject}).
Deck Summary: ${deck.summary}
${cardContext}

Respond clearly in the same language the student asks in (Thai or English). Keep explanations practical, highlight common exam traps, and use short bullet points suitable for reading on an iPad.
${LATEX_MATH_RULES}
${HTML_WIDGET_SYSTEM_RULES}`;

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  return callGemini({
    apiKey,
    model,
    payload: {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents,
      generationConfig: {
        temperature: 0.4,
      },
    },
  });
}

export async function repairHtmlWidget({ apiKey, model, html, errors = [], userNote = '' }) {
  const prompt = buildRepairPrompt({ html, errors, userNote });
  const rawResponse = await callGemini({
    apiKey,
    model,
    payload: {
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
      },
    },
  });

  const fixedHtml = extractHtmlFromRepairResponse(rawResponse);
  if (!fixedHtml) {
    throw new Error('The AI returned an empty HTML fix response.');
  }
  return fixedHtml;
}
