import type { InstitutionProfile } from '../types/editor';

export function normalizeHeadingForPostTextualCheck(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[:;.\-–—]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const POST_TEXTUAL_REGEX =
  /^(?:referencias(?:\s+bibliograficas)?|references|bibliografia|bibliography|works\s+cited|glossario|glossary|apendices?(?:\s+.*)?|appendi(?:x|ces)(?:\s+.*)?|anexos?(?:\s+.*)?|annex(?:es)?(?:\s+.*)?|indice(?:\s+(?:remissivo|onomastico|analitico|geral))?|index|notas(?:\s+finais)?|endnotes|footnotes|errata)$/;

const REFERENCES_HEADING_REGEX =
  /^(?:referencias(?:\s+bibliograficas)?|references|bibliografia|bibliography|works\s+cited)$/;

/**
 * Post-textual sections (Referências, Glossário, Apêndices, Anexos, Índices, etc.)
 * do not receive hierarchical section numbers (ABNT NBR 6024 / APA / academic norms).
 */
export function isPostTextualHeading(text: string): boolean {
  const norm = normalizeHeadingForPostTextualCheck(text);
  if (!norm) return false;
  return POST_TEXTUAL_REGEX.test(norm);
}

export function isReferencesHeading(text: string): boolean {
  const norm = normalizeHeadingForPostTextualCheck(text);
  if (!norm) return false;
  return REFERENCES_HEADING_REGEX.test(norm);
}

/**
 * Detects if a trailing References heading in the body HTML is just an empty
 * placeholder (or contains only an uncompiled bracket placeholder like
 * "[As referências citadas no texto serão compiladas...]"), so exporters and
 * Paged Preview can replace it cleanly with the compiled bibliography without
 * duplicating the "Referências" heading.
 */
export function isEmptyTrailingReferencesPlaceholder(
  headingText: string,
  followingBlocks: { tagName: string; text: string }[]
): boolean {
  if (!isReferencesHeading(headingText)) return false;
  for (const blk of followingBlocks) {
    const clean = (blk.text || '').replace(/\u00a0/g, ' ').trim();
    if (!clean) continue;
    const isBracketPlaceholder =
      /^\[.*(?:refer[eê]ncias|references|bibliografia|compilad).*\]$/i.test(clean);
    if (!isBracketPlaceholder) {
      return false;
    }
  }
  return true;
}

/**
 * ABNT NBR 6024 does NOT put a trailing dot after primary (H1) section numbers
 * ("1 INTRODUÇÃO", "1.1 Subtítulo"), whereas most non-ABNT standards use a
 * trailing dot on top-level numbers ("1. Introdução", "1.1 Subtítulo").
 */
export function profileUsesAbntNoTrailingDot(
  profile?: Pick<InstitutionProfile, 'standardFamily'> | null
): boolean {
  return profile?.standardFamily === 'abnt2024' || profile?.standardFamily === 'abnt2011';
}

export function computeHierarchicalHeadingNumbers(
  headings: { level: number; text: string }[],
  options: { enabled: boolean; trailingDotOnH1: boolean }
): string[] {
  const counters = [0, 0, 0, 0, 0, 0];
  return headings.map((h) => {
    const clean = (h.text || '').trim();
    if (!clean || isPostTextualHeading(clean)) {
      return '';
    }
    const lvl = Math.max(1, Math.min(6, Math.round(h.level || 1)));
    counters[lvl - 1] += 1;
    for (let i = lvl; i < 6; i += 1) counters[i] = 0;
    if (!options.enabled) {
      return '';
    }
    const base = counters.slice(0, lvl).join('.');
    return lvl === 1 && options.trailingDotOnH1 ? `${base}.` : base;
  });
}
