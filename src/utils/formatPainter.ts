import type { ParagraphPrecisionProps } from '../types/editor';

export const FORMAT_PAINTER_MARK_NAMES = [
  'strong',
  'em',
  'underline',
  'strike',
  'code',
  'superscript',
  'subscript',
  'highlight',
  'fontSize',
  'fontFamily',
] as const;

export type FormatPainterMarkName = (typeof FORMAT_PAINTER_MARK_NAMES)[number];

const FORMAT_PAINTER_MARK_SET = new Set<string>(FORMAT_PAINTER_MARK_NAMES);

export const FORMAT_PAINTER_BLOCK_ATTR_KEYS = [
  'textAlign',
  'lineHeight',
  'spaceBeforePt',
  'spaceAfterPt',
  'firstLineIndentCm',
  'leftIndentCm',
  'rightIndentCm',
  'letterSpacingEm',
] as const;

export type FormatPainterMode = 'off' | 'once' | 'locked';

export interface FormatPainterMarkSnapshot {
  name: FormatPainterMarkName;
  attrs?: Record<string, string | number | null>;
}

export interface FormatPainterSnapshot {
  marks: FormatPainterMarkSnapshot[];
  blockAttrs: Partial<ParagraphPrecisionProps>;
}

export interface RawMarkLike {
  type: { name: string };
  attrs?: Record<string, unknown>;
}

/**
 * Captures style marks from ProseMirror marks, intentionally excluding hyperlinks (`link`)
 * so painting formatting never overwrites target URLs.
 */
export function captureMarkSnapshotsFromRawMarks(
  rawMarks: ReadonlyArray<RawMarkLike>
): FormatPainterMarkSnapshot[] {
  const seen = new Set<string>();
  const out: FormatPainterMarkSnapshot[] = [];

  for (const m of rawMarks) {
    const name = m?.type?.name;
    if (!name || !FORMAT_PAINTER_MARK_SET.has(name) || seen.has(name)) continue;
    seen.add(name);

    if (name === 'fontSize') {
      const pt = Number(m.attrs?.pt);
      if (Number.isFinite(pt) && pt >= 6 && pt <= 96) {
        out.push({ name: 'fontSize', attrs: { pt } });
      }
      continue;
    }

    if (name === 'fontFamily') {
      const family = typeof m.attrs?.family === 'string' ? m.attrs.family.trim() : '';
      if (family) {
        out.push({ name: 'fontFamily', attrs: { family } });
      }
      continue;
    }

    out.push({ name: name as FormatPainterMarkName });
  }

  return out;
}

/**
 * Captures block-level precision attributes (including nulls so pasting can also clear
 * alignment/spacing overrides when copying from a plain default paragraph).
 */
export function captureBlockAttrsSnapshot(
  nodeAttrs: Record<string, unknown> | null | undefined
): Partial<ParagraphPrecisionProps> {
  if (!nodeAttrs || typeof nodeAttrs !== 'object') return {};

  const alignRaw = nodeAttrs.textAlign;
  const textAlign =
    alignRaw === 'left' || alignRaw === 'center' || alignRaw === 'right' || alignRaw === 'justify'
      ? alignRaw
      : null;

  const numOrNull = (val: unknown): number | null =>
    typeof val === 'number' && Number.isFinite(val) ? val : null;

  return {
    textAlign,
    lineHeight: numOrNull(nodeAttrs.lineHeight),
    spaceBeforePt: numOrNull(nodeAttrs.spaceBeforePt),
    spaceAfterPt: numOrNull(nodeAttrs.spaceAfterPt),
    firstLineIndentCm: numOrNull(nodeAttrs.firstLineIndentCm),
    leftIndentCm: numOrNull(nodeAttrs.leftIndentCm),
    rightIndentCm: numOrNull(nodeAttrs.rightIndentCm),
    letterSpacingEm: numOrNull(nodeAttrs.letterSpacingEm),
  };
}

/**
 * Determines whether block-level paragraph formatting should be applied alongside inline marks:
 * - Collapsed cursor click inside a paragraph -> YES (matches Word/Google Docs)
 * - Selection spanning a whole paragraph/heading -> YES
 * - Selection spanning multiple blocks -> YES
 * - Partial phrase selection inside one paragraph -> NO (preserves paragraph alignment/indent)
 */
export function shouldApplyBlockAttrs(params: {
  isCollapsed: boolean;
  selectionCoversFullBlock: boolean;
  crossesMultipleBlocks: boolean;
}): boolean {
  return params.isCollapsed || params.selectionCoversFullBlock || params.crossesMultipleBlocks;
}

const WORD_CHAR_RE = /[\p{L}\p{N}_'-]/u;

/**
 * Finds the start/end character offsets of the word touching `offset` inside a text block.
 * Supports Unicode accented letters (Portuguese/European scripts), apostrophes, and hyphens.
 */
export function findWordBoundsAtOffset(
  text: string,
  offset: number
): { start: number; end: number } | null {
  if (!text) return null;
  const len = text.length;
  const clamped = Math.max(0, Math.min(len, offset));

  let idx = -1;
  if (clamped < len && WORD_CHAR_RE.test(text[clamped])) {
    idx = clamped;
  } else if (clamped > 0 && WORD_CHAR_RE.test(text[clamped - 1])) {
    idx = clamped - 1;
  } else {
    return null;
  }

  let start = idx;
  while (start > 0 && WORD_CHAR_RE.test(text[start - 1])) {
    start--;
  }
  let end = idx + 1;
  while (end < len && WORD_CHAR_RE.test(text[end])) {
    end++;
  }

  // Trim leading/trailing bare hyphens or apostrophes so "--foo--" maps cleanly to "foo"
  while (start < end && (text[start] === '-' || text[start] === "'")) start++;
  while (end > start && (text[end - 1] === '-' || text[end - 1] === "'")) end--;

  return end > start ? { start, end } : null;
}

/**
 * Formats a concise human-readable summary of a copied formatting snapshot.
 */
export function describeFormatSnapshot(
  snapshot: FormatPainterSnapshot,
  locale: 'pt' | 'en'
): string {
  const isEn = locale === 'en';
  const parts: string[] = [];

  for (const m of snapshot.marks) {
    switch (m.name) {
      case 'strong':
        parts.push(isEn ? 'Bold' : 'Negrito');
        break;
      case 'em':
        parts.push(isEn ? 'Italic' : 'Itálico');
        break;
      case 'underline':
        parts.push(isEn ? 'Underline' : 'Sublinhado');
        break;
      case 'strike':
        parts.push(isEn ? 'Strikethrough' : 'Rasurado');
        break;
      case 'code':
        parts.push(isEn ? 'Code' : 'Código');
        break;
      case 'superscript':
        parts.push(isEn ? 'Superscript' : 'Sobrescrito');
        break;
      case 'subscript':
        parts.push(isEn ? 'Subscript' : 'Subscrito');
        break;
      case 'highlight':
        parts.push(isEn ? 'Highlight' : 'Realce');
        break;
      case 'fontSize':
        if (m.attrs?.pt) parts.push(`${m.attrs.pt} pt`);
        break;
      case 'fontFamily':
        if (m.attrs?.family) parts.push(String(m.attrs.family));
        break;
    }
  }

  const ba = snapshot.blockAttrs;
  if (ba.textAlign) {
    const map = isEn
      ? { left: 'Left', center: 'Centered', right: 'Right', justify: 'Justified' }
      : { left: 'Esquerda', center: 'Centrado', right: 'Direita', justify: 'Justificado' };
    parts.push(map[ba.textAlign]);
  }
  if (typeof ba.lineHeight === 'number') {
    parts.push(isEn ? `Spacing ${ba.lineHeight}` : `Entrelinha ${ba.lineHeight}`);
  }
  if (typeof ba.firstLineIndentCm === 'number' && ba.firstLineIndentCm !== 0) {
    parts.push(isEn ? `Indent ${ba.firstLineIndentCm} cm` : `Avanço ${ba.firstLineIndentCm} cm`);
  }

  if (parts.length === 0) {
    return isEn ? 'plain style' : 'estilo normal';
  }
  return parts.slice(0, 4).join(', ');
}
