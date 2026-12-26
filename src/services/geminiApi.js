import { buildRepairPrompt, extractHtmlFromRepairResponse } from './htmlWidget.js';
import {
  BONUS_QUESTIONS_RESPONSE_SCHEMA,
  STUDY_DECK_RESPONSE_SCHEMA,
  normalizeQuestion,
  validateAndNormalizeDeck,
} from './studySchema.js';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const GEMINI_FILES_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_FILES_UPLOAD_URL = 'https://generativelanguage.googleapis.com/upload/v1beta/files';
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions';
const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';

// Above 10 MB total, Gemini uses chunked resumable Files API upload (avoids base64 OOM on iPad).
const INLINE_PDF_LIMIT_BYTES = 10 * 1024 * 1024;
const MAX_NON_GEMINI_PDF_BYTES = 15 * 1024 * 1024;
const UPLOAD_CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB (multiple of 256 KB)

function extractThinkBlocks(rawText) {
  const source = String(rawText || '');
  const thoughts = [];
  const cleaned = source.replace(/<think>([\s\S]*?)<\/think>/gi, (_, inner) => {
    const trimmed = String(inner || '').trim();
    if (trimmed) thoughts.push(trimmed);
    return '';
  });
  return {
    text: cleaned.trim(),
    thoughts: thoughts.join('\n\n'),
  };
}

async function callJsonWithRetry({ callFn, onProgress, onThought, maxRetries = 3 }) {
  let lastError = null;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (attempt > 0) {
      onThought?.('');
      onProgress?.(`Invalid JSON received — auto-retrying (${attempt}/${maxRetries})...`);
    }
    const rawResult = await callFn();
    const rawText = typeof rawResult === 'string' ? rawResult : rawResult?.text || '';
    try {
      return parseJsonFromResponse(rawText);
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(
    `AI returned invalid JSON after ${maxRetries} retries. Tap Retry or try switching models. (${lastError?.message || 'parse error'})`
  );
}

function parseJsonFromResponse(text) {
  const trimmed = String(text || '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*\r?\n([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('AI returned malformed JSON. Please try again or switch models.');
  }
}

async function callProvider({
  provider = 'gemini',
  apiKey,
  model,
  systemInstruction = '',
  messages = [],
  pdf = null, // { base64, fileName } (legacy single)
  pdfs = null, // Array<{ base64, fileName }>
  jsonSchema = null,
  temperature = 0.3,
  includeThoughts = false,
  thinkingLevel = 'auto',
  onThought = null,
  onText = null,
}) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error(`Please add your ${provider.toUpperCase()} API key in Settings before using AI features.`);
  }

  const key = apiKey.trim();
  const pdfList = Array.isArray(pdfs) && pdfs.length > 0 ? pdfs : pdf ? [pdf] : [];

  if (provider === 'gemini') {
    const buildPayload = (withThinking) => {
      const contents = messages.map((m, idx) => {
        const parts = [];
        if (pdfList.length > 0 && idx === messages.length - 1 && m.role !== 'assistant') {
          for (const p of pdfList) {
            if (p.fileUri) {
              parts.push({
                fileData: {
                  mimeType: p.mimeType || 'application/pdf',
                  fileUri: p.fileUri,
                },
              });
            } else {
              parts.push({
                inlineData: {
                  mimeType: 'application/pdf',
                  data: p.base64,
                },
              });
            }
          }
        }
        parts.push({ text: m.content });
        return {
          role: m.role === 'assistant' ? 'model' : 'user',
          parts,
        };
      });

      const levelUpper = ['low', 'medium', 'high'].includes(thinkingLevel)
        ? thinkingLevel.toUpperCase()
        : null;
      const thinkingConfig =
        withThinking === 'full'
          ? { includeThoughts: true, ...(levelUpper ? { thinkingLevel: levelUpper } : {}) }
          : withThinking === 'thoughts-only'
          ? { includeThoughts: true }
          : null;

      const payload = {
        contents,
        generationConfig: {
          temperature,
          ...(thinkingConfig ? { thinkingConfig } : {}),
          ...(jsonSchema
            ? {
                responseMimeType: 'application/json',
                responseSchema: jsonSchema,
              }
            : {}),
        },
      };
      if (systemInstruction) {
        payload.systemInstruction = { parts: [{ text: systemInstruction }] };
      }
      return payload;
    };

    const useStream = Boolean(onThought || onText);
    const wantsThinking = includeThoughts || thinkingLevel !== 'auto';
    if (wantsThinking) {
      try {
        return await callGemini({
          apiKey: key,
          model,
          payload: buildPayload('full'),
          includeThoughts: true,
          stream: useStream,
          onThought,
          onText,
        });
      } catch (err) {
        if (/thinking/i.test(err.message || '')) {
          if (thinkingLevel !== 'auto') {
            try {
              return await callGemini({
                apiKey: key,
                model,
                payload: buildPayload('thoughts-only'),
                includeThoughts: true,
                stream: useStream,
                onThought,
                onText,
              });
            } catch (err2) {
              if (!/thinking/i.test(err2.message || '')) throw err2;
            }
          }
          return callGemini({
            apiKey: key,
            model,
            payload: buildPayload(false),
            includeThoughts: false,
            stream: useStream,
            onThought,
            onText,
          });
        }
        throw err;
      }
    }
    return callGemini({
      apiKey: key,
      model,
      payload: buildPayload(false),
      includeThoughts: false,
      stream: useStream,
      onThought,
      onText,
    });
  }

  if (provider === 'anthropic') {
    const anthropicMessages = messages.map((m, idx) => {
      const isLastUser = pdfList.length > 0 && idx === messages.length - 1 && m.role !== 'assistant';
      if (isLastUser) {
        return {
          role: 'user',
          content: [
            ...pdfList.map((p) => ({
              type: 'document',
              source: {
                type: 'base64',
                media_type: 'application/pdf',
                data: p.base64,
              },
            })),
            { type: 'text', text: m.content },
          ],
        };
      }
      return {
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      };
    });

    const effectiveSystem = jsonSchema
      ? `${systemInstruction}\n\nIMPORTANT: Return ONLY a valid JSON object matching this schema:\n${JSON.stringify(jsonSchema)}`.trim()
      : systemInstruction;

    const budgetMap = { low: 1024, medium: 4096, high: 10000 };
    const thinkingBudget = budgetMap[thinkingLevel] || 0;

    const doAnthropic = async (useThinking) => {
      const body = {
        model,
        max_tokens: useThinking ? thinkingBudget + 8192 : 8192,
        messages: anthropicMessages,
        ...(useThinking ? { thinking: { type: 'enabled', budget_tokens: thinkingBudget } } : {}),
      };
      if (effectiveSystem) body.system = effectiveSystem;

      const response = await fetch(ANTHROPIC_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify(body),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const msg = data?.error?.message || `HTTP ${response.status}`;
        throw new Error(`Anthropic API error: ${msg}`);
      }
      const thoughts = (data?.content || [])
        .filter((c) => c.type === 'thinking' && c.thinking)
        .map((c) => c.thinking)
        .join('\n\n')
        .trim();
      const text = (data?.content || [])
        .filter((c) => c.type === 'text')
        .map((c) => c.text)
        .join('');
      if (!text) throw new Error('Anthropic returned an empty response.');
      if (thoughts) onThought?.(thoughts);
      return includeThoughts || thoughts ? { text, thoughts } : text;
    };

    if (thinkingBudget > 0) {
      try {
        return await doAnthropic(true);
      } catch (err) {
        if (/thinking/i.test(err.message || '')) {
          return doAnthropic(false);
        }
        throw err;
      }
    }
    return doAnthropic(false);
  }

  // OpenAI, OpenRouter, and DeepSeek share the Chat Completions format
  const isOpenRouter = provider === 'openrouter';
  const isDeepSeek = provider === 'deepseek';
  const providerLabel = isDeepSeek ? 'DeepSeek' : isOpenRouter ? 'OpenRouter' : 'OpenAI';

  if (pdfList.length > 0 && (isOpenRouter || isDeepSeek)) {
    throw new Error(
      `Native PDF upload is supported directly with Gemini, OpenAI, and Anthropic Claude. Switch providers in Settings to upload PDFs, or use Study Topic with ${providerLabel}.`
    );
  }

  const endpoint = isDeepSeek
    ? DEEPSEEK_API_URL
    : isOpenRouter
    ? OPENROUTER_API_URL
    : OPENAI_API_URL;
  const chatMessages = [];
  const effectiveSystem = jsonSchema
    ? `${systemInstruction}\n\nIMPORTANT: Return ONLY a valid JSON object matching this schema:\n${JSON.stringify(jsonSchema)}`.trim()
    : systemInstruction;
  if (effectiveSystem) {
    chatMessages.push({ role: 'system', content: effectiveSystem });
  }

  for (let idx = 0; idx < messages.length; idx += 1) {
    const m = messages[idx];
    const isLastUser = pdfList.length > 0 && idx === messages.length - 1 && m.role !== 'assistant';
    if (isLastUser) {
      chatMessages.push({
        role: 'user',
        content: [
          ...pdfList.map((p) => ({
            type: 'file',
            file: {
              filename: p.fileName || 'worksheet.pdf',
              file_data: `data:application/pdf;base64,${p.base64}`,
            },
          })),
          { type: 'text', text: m.content },
        ],
      });
    } else {
      chatMessages.push({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      });
    }
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${key}`,
  };
  if (isOpenRouter) {
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = 'StudyForge AI';
  }

  const isDeepSeekReasoner = isDeepSeek && /reasoner/i.test(model);
  const useStream = Boolean((onThought || onText) && (isDeepSeekReasoner || isDeepSeek));
  const canUseReasoningEffort =
    !isDeepSeek && ['low', 'medium', 'high'].includes(thinkingLevel);

  const doChatCompletion = async (withReasoningEffort) => {
    const body = {
      model,
      messages: chatMessages,
      ...(isDeepSeekReasoner ? {} : { temperature }),
      ...(withReasoningEffort ? { reasoning_effort: thinkingLevel } : {}),
      ...(jsonSchema && !isOpenRouter ? { response_format: { type: 'json_object' } } : {}),
      ...(useStream ? { stream: true } : {}),
    };

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      const msg = data?.error?.message || `HTTP ${response.status}`;
      throw new Error(`${providerLabel} API error: ${msg}`);
    }

    if (useStream && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let thoughts = '';
      let text = '';

      const processLine = (line) => {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) return;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr || jsonStr === '[DONE]') return;
        let chunk;
        try {
          chunk = JSON.parse(jsonStr);
        } catch {
          return;
        }
        const delta = chunk?.choices?.[0]?.delta;
        if (!delta) return;
        if (delta.reasoning_content) {
          thoughts += delta.reasoning_content;
          onThought?.(thoughts.trim());
        }
        if (delta.content) {
          text += delta.content;
          onText?.(text);
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';
        for (const line of lines) {
          processLine(line);
        }
      }
      if (buffer) processLine(buffer);

      if (!text) throw new Error(`${providerLabel} returned an empty response.`);
      return includeThoughts || thoughts ? { text, thoughts: thoughts.trim() } : text;
    }

    const data = await response.json().catch(() => null);
    const msgObj = data?.choices?.[0]?.message;
    const text = msgObj?.content || '';
    const thoughts = String(msgObj?.reasoning_content || '').trim();
    if (!text) throw new Error(`${providerLabel} returned an empty response.`);
    if (thoughts) onThought?.(thoughts);
    return includeThoughts || thoughts ? { text, thoughts } : text;
  };

  if (canUseReasoningEffort) {
    try {
      return await doChatCompletion(true);
    } catch (err) {
      if (/reasoning_effort|unsupported/i.test(err.message || '')) {
        return doChatCompletion(false);
      }
      throw err;
    }
  }
  return doChatCompletion(false);
}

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

function buildGeminiHttpError(status, apiMessage, model) {
  if (status === 400 && /API key/i.test(apiMessage)) {
    return new Error('Invalid Gemini API key. Please check your key in Settings.');
  }
  if (status === 403 || status === 401) {
    return new Error('Gemini API key was rejected (unauthorized). Please verify your key.');
  }
  if (status === 404) {
    return new Error(
      `Model "${model}" was not found or is not enabled for your API key. Try switching models in Settings.`
    );
  }
  if (status === 429) {
    return new Error('Gemini API rate limit reached. Please wait a moment and try again.');
  }
  return new Error(`Gemini API error: ${apiMessage}`);
}

async function callGemini({
  apiKey,
  model,
  payload,
  includeThoughts = false,
  stream = false,
  onThought = null,
  onText = null,
}) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('Please add your Gemini API key in Settings before using AI features.');
  }

  const action = stream ? 'streamGenerateContent?alt=sse&' : 'generateContent?';
  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:${action}key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const apiMessage = data?.error?.message || `HTTP ${response.status}`;
    throw buildGeminiHttpError(response.status, apiMessage, model);
  }

  if (stream && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let thoughts = '';
    let text = '';
    let finishReason = '';

    const processLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) return;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') return;
      let chunk;
      try {
        chunk = JSON.parse(jsonStr);
      } catch {
        return;
      }
      const candidate = chunk?.candidates?.[0];
      if (candidate?.finishReason) finishReason = candidate.finishReason;
      const parts = candidate?.content?.parts || [];
      let thoughtChanged = false;
      let textChanged = false;
      for (const p of parts) {
        if (!p.text) continue;
        if (p.thought) {
          thoughts += p.text;
          thoughtChanged = true;
        } else {
          text += p.text;
          textChanged = true;
        }
      }
      if (thoughtChanged) onThought?.(thoughts.trim());
      if (textChanged) onText?.(text);
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        processLine(line);
      }
    }
    if (buffer) processLine(buffer);

    if (!text) {
      throw new Error(`Gemini returned an empty response (finishReason: ${finishReason || 'unknown'}).`);
    }
    return includeThoughts ? { text, thoughts: thoughts.trim() } : text;
  }

  const data = await response.json().catch(() => null);
  const candidate = data?.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  const thoughts = parts
    .filter((p) => p.thought && p.text)
    .map((p) => p.text)
    .join('\n\n')
    .trim();
  const text = parts
    .filter((p) => !p.thought && p.text)
    .map((p) => p.text)
    .join('');
  if (!text) {
    const reason = candidate?.finishReason || 'unknown';
    throw new Error(`Gemini returned an empty response (finishReason: ${reason}).`);
  }

  return includeThoughts ? { text, thoughts } : text;
}

const LATEX_MATH_RULES = `
LaTeX Math Formatting (KaTeX):
- For math, physics, chemistry, or symbolic expressions, use LaTeX: inline \`$...$\` (e.g. \`$\\sin^2\\theta + \\cos^2\\theta = 1$\`, \`$x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$\`) and display \`$$...$$\` on its own line for standalone equations.
- Remember to properly escape backslashes inside JSON strings (e.g. \`\\\\frac\`, \`\\\\sqrt\`, \`\\\\theta\`).`;

const INITIAL_CARD_WIDGET_RULES = `
INTERACTIVE HTML ANIMATIONS ON CONCEPT CARDS & QUIZ QUESTIONS (HIGH PRIORITY FOR VISUAL TOPICS):
- If this worksheet or topic has ANY visual concepts — such as:
  • Astronomy (planetary orbits, moon phases, eclipses, seasons/axial tilt, HR diagrams, parallax, Doppler/redshift, constellations)
  • Physics (waves, standing waves, projectile motion, forces/vectors, optics/refraction, circuits, SHM)
  • Math (function graphs, trig unit circle, transformations, vectors, geometry, calculus derivatives/integrals)
  • Chemistry (molecular shapes, gas laws, titration curves, reaction rates, atomic models)
  • Biology (mitosis/meiosis, cell transport, photosynthesis, DNA replication)
  you MUST attach 1–2 interactive, animated HTML visualizations directly inside \`conceptCards[i].widgets\` on the most visual cards!
- You can ALSO attach an optional \`widgets\` array inside any \`questions[i]\` when a quiz question benefits from an interactive diagram, graph, or simulation!
- Each widget object: \`{ "id": "widget-1", "title": "Short Descriptive Title", "html": "<!DOCTYPE html>..." }\`.
- Each HTML widget MUST:
  • Be a complete, self-contained HTML document starting with \`<!DOCTYPE html>\` and ending with \`</html>\`, with ALL CSS and JS inline (no external files, CDNs, or imports).
  • Use inline \`<canvas>\` or \`<svg>\` with smooth animation (\`requestAnimationFrame\` or CSS keyframes), interactive sliders/toggles/presets so the student can experiment, Play/Pause/Reset buttons, crisp labels, and live numeric readouts.
  • Use a clean, high-contrast dark theme (e.g. background \`#0b101d\`, light text \`#f1f5f9\`), responsive \`width: 100%\`, and large touch-friendly iPad controls.
  • Be compatible with \`sandbox="allow-scripts"\` (NO \`localStorage\`, cookies, or \`alert\`/\`confirm\`/\`prompt\`).
- For purely text/grammar topics with nothing to visualize, leave \`widgets\` as \`[]\`.`;

const PDF_EXTRACTION_PROMPT = `You are an expert Thai & bilingual academic tutor. Analyze the attached PDF worksheet or study notes using native PDF vision.

CRITICAL FIDELITY RULES:
1. Preserve ALL original Thai script, tone marks (วรรณยุกต์), vowels, Thai numerals (๑, ๒, ๓, ๔, ...), and parenthetical markers such as (๑), (๒), (๓), (๔) EXACTLY as they appear in the PDF.
2. BLURRY / LOW-RES TEXT CHECK: Carefully inspect every page for blurry, faint, skewed, or low-resolution text—especially Thai tone marks/vowels, math signs (+, −, ×, ÷), minus signs, fractions, exponents, subscripts, decimals, units, and answer choices. Re-read uncertain characters against surrounding context, equations, and sentence meaning; NEVER silently guess wrong numbers or formulas. If a word or symbol is genuinely unreadable, mark it explicitly (e.g. \`[ไม่ชัด: ...]\` or \`[?]\`) and mention it in the deck \`summary\` or question explanation so the student can double-check the original sheet.
3. Whenever text in the PDF is visually underlined (ขีดเส้นใต้), wrap ONLY that underlined phrase in <u>...</u> tags (e.g., "<u>ไม่น่าเชื่อเลย</u>") so the UI renders the exact visual underline.
4. For multi-part dialogue questions (บทสนทนาที่มีหลายตอน เช่น (๑), (๒), (๓)), place the shared dialogue lines in \`passageLines\` (with speaker, marker, and text) so the learner can read the full context above the question. If a question is standalone, leave \`passageLines\` as an empty array [].
5. Recreate EVERY question from the worksheet in \`questions\` with \`isBonus: false\`. Never skip or merge questions.
6. For every question:
   - Provide \`correctExplanation\` explaining clearly why the correct choice is right.
   - Provide \`distractorExplanations\` for EVERY wrong option (matching its \`optionLabel\`) briefly explaining why it is a distractor/trap.
${LATEX_MATH_RULES}

PHASE 1 TEACHING MODE GENERATION:
Before the test, build a "Learn First" interactive lesson in \`conceptCards\` and \`miniDrills\`:
- \`conceptCards\`: Break down the core rules, categories, or definitions tested in this PDF. Include real examples pulled directly from the PDF and 1–3 \`examTraps\` (จุดหลอกที่พบบ่อย) with \`howToSpot\`.
- \`miniDrills.dialogueClassifications\`: Create 1–2 interactive tap-to-classify dialogue exercises (or sentence-classification exercises) based on the worksheet's concepts where the student taps each marked line \`(๑)\`, \`(๒)\`, \`(๓)\` to tag its category/intention. For EVERY line, include \`categoryExplanations\` with an entry \`{ category, reason }\` for EACH category in \`categories\` explaining what that category actually does/means and why it fits or does not fit this line.
- \`miniDrills.flashcards\`: Create 4–8 crisp flip flashcards for key terms, clues, or markers.
- \`miniDrills.trapPuzzles\`: Create 2–4 short "Spot the Trap" multiple-choice mini-puzzles with a helpful \`hint\`, \`feedback\` (explaining the correct answer), and \`optionExplanations\` (an array matching \`options\` 1:1 explaining what each option actually is / why it is a trap or correct).
${INITIAL_CARD_WIDGET_RULES}

Return ONLY valid JSON matching the requested schema.`;

function formatMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function uploadFileToGemini({ apiKey, file, onProgress, fileIndex = 0, totalFiles = 1 }) {
  const key = apiKey.trim();
  const mimeType = file.type || 'application/pdf';
  const label = totalFiles > 1 ? `[${fileIndex + 1}/${totalFiles}] "${file.name}"` : `"${file.name}"`;

  onProgress?.(`Starting upload for ${label} (${formatMb(file.size)})...`);
  const startRes = await fetch(
    `${GEMINI_FILES_UPLOAD_URL}?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: {
        'X-Goog-Upload-Protocol': 'resumable',
        'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Length': String(file.size),
        'X-Goog-Upload-Header-Content-Type': mimeType,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        file: { display_name: file.name || 'worksheet.pdf' },
      }),
    }
  );

  if (!startRes.ok) {
    const errData = await startRes.json().catch(() => null);
    const apiMessage = errData?.error?.message || `HTTP ${startRes.status}`;
    throw new Error(`Could not start Gemini file upload for ${label}: ${apiMessage}`);
  }

  const uploadUrl = startRes.headers.get('x-goog-upload-url');
  if (!uploadUrl) {
    throw new Error(`Gemini did not return a resumable upload URL for ${label}.`);
  }

  // Upload in 8 MB binary slices so browser/iPad memory stays low even for 200+ MB PDFs.
  let offset = 0;
  let finalData = null;
  while (offset < file.size) {
    const end = Math.min(offset + UPLOAD_CHUNK_SIZE, file.size);
    const isLast = end >= file.size;
    const chunk = file.slice(offset, end);

    const pct = Math.min(100, Math.round((offset / file.size) * 100));
    onProgress?.(
      `Uploading ${label}: ${formatMb(offset)} / ${formatMb(file.size)} (${pct}%)...`
    );

    const chunkRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        'X-Goog-Upload-Offset': String(offset),
        'X-Goog-Upload-Command': isLast ? 'upload, finalize' : 'upload',
      },
      body: chunk,
    });

    if (!chunkRes.ok) {
      const errText = await chunkRes.text().catch(() => '');
      throw new Error(
        `Upload failed for ${label} at ${formatMb(offset)} (HTTP ${chunkRes.status})${
          errText ? `: ${errText.slice(0, 160)}` : ''
        }`
      );
    }

    if (isLast) {
      finalData = await chunkRes.json().catch(() => null);
    }
    offset = end;
  }

  let uploaded = finalData?.file;
  if (!uploaded?.uri || !uploaded?.name) {
    throw new Error(`Gemini file upload finished without a file URI for ${label}.`);
  }

  // Large PDFs may need server-side processing before generateContent can read them.
  let attempts = 0;
  while (uploaded.state === 'PROCESSING' && attempts < 90) {
    attempts += 1;
    onProgress?.(`Gemini is processing ${label}...`);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const pollRes = await fetch(
      `${GEMINI_FILES_BASE}/${uploaded.name}?key=${encodeURIComponent(key)}`
    );
    if (!pollRes.ok) {
      const errData = await pollRes.json().catch(() => null);
      throw new Error(
        `Failed checking file status for ${label}: ${errData?.error?.message || `HTTP ${pollRes.status}`}`
      );
    }
    uploaded = await pollRes.json();
  }

  if (uploaded.state === 'FAILED') {
    throw new Error(`Gemini could not process ${label}. The PDF may be corrupted or too dense.`);
  }
  if (uploaded.state === 'PROCESSING') {
    throw new Error(`Gemini timed out while processing ${label}. Please try again.`);
  }

  return {
    name: uploaded.name,
    uri: uploaded.uri,
    mimeType: uploaded.mimeType || mimeType,
    displayName: file.name,
  };
}

async function deleteGeminiFile({ apiKey, fileName }) {
  if (!apiKey || !fileName) return;
  try {
    await fetch(`${GEMINI_FILES_BASE}/${fileName}?key=${encodeURIComponent(apiKey.trim())}`, {
      method: 'DELETE',
    });
  } catch {
    // Best-effort cleanup only
  }
}

export async function generateStudyDeckFromPdf({
  provider = 'gemini',
  apiKey,
  model,
  file,
  files,
  thinkingLevel = 'auto',
  onProgress,
  onThought,
}) {
  const fileList =
    Array.isArray(files) && files.length > 0 ? files : file ? [file] : [];
  if (fileList.length === 0) {
    throw new Error('Please select at least one PDF file.');
  }

  const totalBytes = fileList.reduce((sum, f) => sum + (f.size || 0), 0);
  const useGeminiFilesApi = provider === 'gemini' && totalBytes > INLINE_PDF_LIMIT_BYTES;

  if (!useGeminiFilesApi && provider !== 'gemini' && totalBytes > MAX_NON_GEMINI_PDF_BYTES) {
    throw new Error(
      `Total PDF size is ${formatMb(totalBytes)}, which is too large for inline upload on ${provider.toUpperCase()} (causes browser Out of Memory). Switch to Google Gemini in Settings to upload large PDFs via chunked Files API, or compress/split the PDF under 15 MB.`
    );
  }

  let pdfs = [];
  const uploadedFileNames = [];

  try {
    if (useGeminiFilesApi) {
      if (!apiKey || !apiKey.trim()) {
        throw new Error('Please add your Gemini API key in Settings before using AI features.');
      }
      for (let i = 0; i < fileList.length; i += 1) {
        const uploaded = await uploadFileToGemini({
          apiKey,
          file: fileList[i],
          onProgress,
          fileIndex: i,
          totalFiles: fileList.length,
        });
        uploadedFileNames.push(uploaded.name);
        pdfs.push({
          fileUri: uploaded.uri,
          mimeType: uploaded.mimeType,
          fileName: uploaded.displayName,
        });
      }
    } else {
      onProgress?.(
        fileList.length === 1
          ? 'Converting PDF to Base64...'
          : `Converting ${fileList.length} PDFs to Base64...`
      );
      pdfs = await Promise.all(
        fileList.map(async (f) => ({
          base64: await fileToBase64(f),
          fileName: f.name,
        }))
      );
    }

    const displayLabel =
      fileList.length === 1
        ? `"${fileList[0].name}"`
        : `${fileList.length} PDFs (${fileList[0].name} + ${fileList.length - 1} more)`;
    const sourceFileName =
      fileList.length === 1
        ? fileList[0].name
        : `${fileList[0].name} (+${fileList.length - 1} more)`;

    const promptText =
      fileList.length > 1
        ? `${PDF_EXTRACTION_PROMPT}\n\nNOTE: ${fileList.length} PDF files are attached (${fileList
            .map((f) => f.name)
            .join(', ')}). Combine all of them into ONE unified study deck, preserving every question from every PDF in order without skipping or duplicating.`
        : PDF_EXTRACTION_PROMPT;

    onProgress?.(`Analyzing ${displayLabel} with ${model}...`);
    const parsed = await callJsonWithRetry({
      onProgress,
      onThought,
      maxRetries: 3,
      callFn: () =>
        callProvider({
          provider,
          apiKey,
          model,
          messages: [{ role: 'user', content: promptText }],
          pdfs,
          jsonSchema: STUDY_DECK_RESPONSE_SCHEMA,
          temperature: 0.2,
          includeThoughts: provider === 'gemini',
          thinkingLevel,
          onThought,
        }),
    });

    onProgress?.('Validating & saving study deck...');

    return validateAndNormalizeDeck(parsed, {
      fileName: sourceFileName,
      model,
    });
  } finally {
    if (uploadedFileNames.length > 0) {
      Promise.allSettled(
        uploadedFileNames.map((fileName) => deleteGeminiFile({ apiKey, fileName }))
      );
    }
  }
}

export async function generateStudyDeckFromTopic({
  provider = 'gemini',
  apiKey,
  model,
  topic,
  level = 'high-school',
  language = 'auto',
  focusNotes = '',
  questionCount = 6,
  thinkingLevel = 'auto',
  onProgress,
  onThought,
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
- \`miniDrills.dialogueClassifications\`: Create 1–2 interactive tap-to-classify exercises (dialogues, scenarios, or statements marked (๑), (๒), (๓), (๔)) where the student taps each line to tag its category, type, or concept. For EVERY line, include \`categoryExplanations\` with an entry \`{ category, reason }\` for EACH category in \`categories\` explaining what that category actually does/means and why it fits or does not fit this line.
- \`miniDrills.flashcards\`: Create 5–8 crisp flip flashcards for key terms, formulas, or clues.
- \`miniDrills.trapPuzzles\`: Create 2–4 short "Spot the Trap" multiple-choice mini-puzzles with a helpful \`hint\`, \`feedback\` (explaining the correct answer), and \`optionExplanations\` (an array matching \`options\` 1:1 explaining what each option actually is / why it is a trap or correct).

PHASE 2 — Practice Test:
- \`questions\`: Create exactly ${questionCount} realistic multiple-choice questions (4 options each) testing understanding and common exam traps. Set \`isBonus: false\`.
- For multi-part passage/dialogue questions, put shared context lines in \`passageLines\`. For standalone questions, use [].
- Include clear \`correctExplanation\` AND \`distractorExplanations\` for EVERY wrong option (matching its \`optionLabel\`).
${INITIAL_CARD_WIDGET_RULES}

Return ONLY valid JSON matching the requested schema.`;

  onProgress?.(`Building study deck for "${cleanTopic}" with ${model}...`);
  const parsed = await callJsonWithRetry({
    onProgress,
    onThought,
    maxRetries: 3,
    callFn: () =>
      callProvider({
        provider,
        apiKey,
        model,
        messages: [{ role: 'user', content: prompt }],
        jsonSchema: STUDY_DECK_RESPONSE_SCHEMA,
        temperature: 0.35,
        includeThoughts: provider === 'gemini' || (provider === 'deepseek' && /reasoner/i.test(model)),
        thinkingLevel,
        onThought,
      }),
  });

  onProgress?.('Validating & saving study deck...');

  return validateAndNormalizeDeck(parsed, {
    fileName: `Topic: ${cleanTopic}`,
    model,
  });
}

export async function generateBonusQuestions({
  provider = 'gemini',
  apiKey,
  model,
  deck,
  count = 3,
  thinkingLevel = 'auto',
  onProgress,
  onThought,
}) {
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
5. You may include an optional \`widgets: [{ id, title, html }]\` array on a question if an interactive HTML diagram, graph, or simulation helps visualize it.
6. Provide \`correctExplanation\` and \`distractorExplanations\` for every wrong option.`;

  const parsed = await callJsonWithRetry({
    onProgress,
    onThought,
    maxRetries: 3,
    callFn: () =>
      callProvider({
        provider,
        apiKey,
        model,
        messages: [{ role: 'user', content: prompt }],
        jsonSchema: BONUS_QUESTIONS_RESPONSE_SCHEMA,
        temperature: 0.5,
        includeThoughts: provider === 'gemini' || (provider === 'deepseek' && /reasoner/i.test(model)),
        thinkingLevel,
        onThought,
      }),
  });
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

const DECK_EDIT_SYSTEM_RULES = `
Study Deck Live Editing Rules:
- You have full access to the current study deck JSON below.
- BOTH \`conceptCards\` AND \`questions\` support an optional \`widgets\` array for embedding interactive HTML animations/simulations directly onto the lesson card or quiz question:
  \`"widgets": [{ "id": "unique-id", "title": "Wave Simulation", "html": "<!DOCTYPE html>..." }]\`
- Whenever the student asks you to edit, add, remove, fix, translate, simplify, expand, rewrite, OR embed an interactive HTML widget/animation into ANY part of the study pages (title, subject, summary, conceptCards [including widgets], examTraps, miniDrills [dialogueClassifications, flashcards, trapPuzzles], or questions), include a fenced code block labeled \`\`\`deck-edit ... \`\`\` containing ONLY valid JSON in this exact shape:
  {
    "summary": "Brief human-readable description of what changed",
    "patch": {
      // Include ONLY the top-level fields you are updating.
      // When updating an array (e.g. conceptCards, questions, miniDrills.flashcards), include the COMPLETE updated array so nothing is accidentally lost (preserve existing widgets on cards too).
    }
  }
- When asked to put an HTML widget or animation onto a lesson card, DO NOT say cards only store text/LaTeX — embed it inside \`conceptCards[i].widgets\` using a \`\`\`deck-edit\`\`\` block!
- Do NOT include a \`\`\`deck-edit\`\`\` block for normal Q&A unless the user actually asks to change/add/remove content in the study deck.
- Properly escape LaTeX backslashes inside JSON strings (e.g. "\\\\frac", "\\\\theta").`;

export async function askTutor({
  provider = 'gemini',
  apiKey,
  model,
  deck,
  activeCard,
  messages,
  thinkingLevel = 'auto',
  onThought,
  onText,
}) {
  const cardContext = activeCard
    ? `Active Lesson Card: "${activeCard.title}" (id: ${activeCard.id}, category: ${activeCard.category})\nKey Rule: ${activeCard.keyRule}\nExplanation: ${activeCard.explanation}`
    : 'No specific lesson card selected.';

  const editableDeckJson = JSON.stringify({
    title: deck.title,
    subject: deck.subject,
    language: deck.language,
    summary: deck.summary,
    conceptCards: deck.conceptCards,
    miniDrills: deck.miniDrills,
    questions: deck.questions,
  });

  const systemInstruction = `You are a friendly, concise, iPad-first study tutor helping a student master "${deck.title}" (${deck.subject}).
Deck Summary: ${deck.summary}
${cardContext}

Respond clearly in the same language the student asks in (Thai or English). Keep explanations practical, highlight common exam traps, and use short bullet points suitable for reading on an iPad.
${LATEX_MATH_RULES}
${HTML_WIDGET_SYSTEM_RULES}
${DECK_EDIT_SYSTEM_RULES}

Current Study Deck JSON (for reference & live edits):
${editableDeckJson}`;

  const result = await callProvider({
    provider,
    apiKey,
    model,
    systemInstruction,
    messages,
    temperature: 0.4,
    includeThoughts: provider === 'gemini' || (provider === 'deepseek' && /reasoner/i.test(model)),
    thinkingLevel,
    onThought,
    onText,
  });

  if (result && typeof result === 'object') {
    const think = extractThinkBlocks(result.text);
    const combinedThoughts = [result.thoughts, think.thoughts].filter(Boolean).join('\n\n');
    return { text: think.text, thoughts: combinedThoughts };
  }

  return extractThinkBlocks(result);
}

export async function repairHtmlWidget({
  provider = 'gemini',
  apiKey,
  model,
  html,
  errors = [],
  userNote = '',
}) {
  const prompt = buildRepairPrompt({ html, errors, userNote });
  const rawResponse = await callProvider({
    provider,
    apiKey,
    model,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.2,
  });

  const fixedHtml = extractHtmlFromRepairResponse(rawResponse);
  if (!fixedHtml) {
    throw new Error('The AI returned an empty HTML fix response.');
  }
  return fixedHtml;
}
