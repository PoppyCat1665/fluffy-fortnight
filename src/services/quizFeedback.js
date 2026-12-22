const THAI_TO_ARABIC = {
  '๐': '0',
  '๑': '1',
  '๒': '2',
  '๓': '3',
  '๔': '4',
  '๕': '5',
  '๖': '6',
  '๗': '7',
  '๘': '8',
  '๙': '9',
};

function normalizeOptionLabel(label) {
  return String(label ?? '')
    .trim()
    .replace(/[๐-๙]/g, (ch) => THAI_TO_ARABIC[ch] ?? ch)
    .replace(/[.)\]:\s]+$/g, '')
    .toLowerCase();
}

/**
 * Finds the distractor explanation entry matching the user's selected option.
 * Handles exact label matches, punctuation differences ("๑." vs "๑"),
 * Thai/Arabic numeral differences ("๑." vs "1."), and positional fallback
 * among non-correct options.
 */
export function findDistractorForOption(question, selectedIndex) {
  if (!question || typeof selectedIndex !== 'number') return null;
  const options = Array.isArray(question.options) ? question.options : [];
  const distractors = Array.isArray(question.distractorExplanations)
    ? question.distractorExplanations
    : [];

  const selectedOption = options[selectedIndex];
  if (!selectedOption || distractors.length === 0) return null;

  const exact = distractors.find((d) => d.optionLabel === selectedOption.label);
  if (exact) return exact;

  const normSelected = normalizeOptionLabel(selectedOption.label);
  if (normSelected) {
    const normalizedMatch = distractors.find(
      (d) => normalizeOptionLabel(d.optionLabel) === normSelected
    );
    if (normalizedMatch) return normalizedMatch;
  }

  // Fallback by index among incorrect options if distractorExplanations aligns 1:1
  const wrongIndices = options
    .map((_, idx) => idx)
    .filter((idx) => idx !== question.correctIndex);
  const posAmongWrong = wrongIndices.indexOf(selectedIndex);
  if (posAmongWrong !== -1 && distractors.length === wrongIndices.length) {
    return distractors[posAmongWrong] || null;
  }

  return null;
}
