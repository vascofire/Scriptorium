export const MIN_ZOOM = 50;
export const MAX_ZOOM = 200;
export const DEFAULT_ZOOM = 100;
export const ZOOM_STEP = 10;
export const ZOOM_PRESETS = [50, 75, 90, 100, 125, 150, 175, 200] as const;

export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_ZOOM;
  const rounded = Math.round(value);
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, rounded));
}

export function stepZoom(current: number, delta: number): number {
  return clampZoom(current + delta);
}

const PT_LOWER_CONNECTORS = new Set([
  'a',
  'as',
  'o',
  'os',
  'de',
  'da',
  'das',
  'do',
  'dos',
  'e',
  'em',
  'na',
  'nas',
  'no',
  'nos',
  'para',
  'por',
  'com',
  'sem',
  'sob',
  'ao',
  'aos',
  'à',
  'às',
]);

export type CaseTransformTarget = 'upper' | 'lower' | 'title';

export function detectNextCaseTarget(input: string): CaseTransformTarget | null {
  if (!input || !/[a-zA-ZÀ-ÿ]/.test(input)) return null;
  const isAllUpper =
    input === input.toLocaleUpperCase('pt-PT') && input !== input.toLocaleLowerCase('pt-PT');
  const isAllLower =
    input === input.toLocaleLowerCase('pt-PT') && input !== input.toLocaleUpperCase('pt-PT');
  if (isAllUpper) return 'lower';
  if (isAllLower) return 'title';
  return 'upper';
}

export function transformTextForCaseTarget(
  input: string,
  target: CaseTransformTarget,
  wordOffset = 0
): { text: string; wordsProcessed: number } {
  if (!input) return { text: input, wordsProcessed: 0 };
  if (target === 'upper') {
    return { text: input.toLocaleUpperCase('pt-PT'), wordsProcessed: 0 };
  }
  if (target === 'lower') {
    return { text: input.toLocaleLowerCase('pt-PT'), wordsProcessed: 0 };
  }
  let count = 0;
  const text = input.replace(/[a-zA-ZÀ-ÿ]+/g, (word) => {
    const lower = word.toLocaleLowerCase('pt-PT');
    const idx = wordOffset + count++;
    if (idx > 0 && PT_LOWER_CONNECTORS.has(lower)) {
      return lower;
    }
    return lower.charAt(0).toLocaleUpperCase('pt-PT') + lower.slice(1);
  });
  return { text, wordsProcessed: count };
}

/**
 * Cycles selected text through:
 * 1) UPPERCASE (if currently mixed/lowercase)
 * 2) lowercase (if currently ALL CAPS)
 * 3) Title Case (if currently all lowercase)
 */
export function cycleCaseTransform(input: string): string {
  const target = detectNextCaseTarget(input);
  if (!target) return input;
  return transformTextForCaseTarget(input, target, 0).text;
}

export function estimatePageCount(words: number, explicitPageBreaks = 0): number {
  const wordPages = Math.max(1, Math.ceil(Math.max(0, words) / 300));
  return Math.max(wordPages, 1 + Math.max(0, explicitPageBreaks));
}
