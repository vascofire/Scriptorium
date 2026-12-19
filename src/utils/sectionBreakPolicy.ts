export interface SectionBlockDescriptor {
  tagName: string;
  text: string;
  isPageBreak?: boolean;
}

export interface DocumentSectionStructure {
  primaryHeadingLevel: 1 | 2;
  documentTitleBlockIndex: number | null;
  hasIntroSection: boolean;
  breakHeadingIndices: Set<number>;
  referencesHeadingIndices: Set<number>;
  trailingPlaceholderRefIndices: Set<number>;
}

const REFERENCES_HEADING_RX =
  /^(?:refer[eê]ncias(?:\s+bibliogr[aá]ficas)?|bibliografia|references|works\s+cited|bibliography)\b/i;

const INTRO_HEADING_RX =
  /^(?:introdu[cç][aã]o(?:\s+geral)?|introduction)\b/i;

const LEADING_NUMBER_RX =
  /^\s*(?:\d+(?:\.\d+)+[.)]?|\d+[.)]|\d+\s+[-–—])\s*/;

const UNNUMBERED_HEADING_RX =
  /^(?:refer[eê]ncias(?:\s+bibliogr[aá]ficas)?|bibliografia|references|works\s+cited|bibliography|ap[eê]ndices?(?:\s+[\w-]+.*)?|anexos?(?:\s+[\w-]+.*)?|appendix(?:\s+[\w-]+.*)?|appendices|annex(?:es)?(?:\s+[\w-]+.*)?|gloss[aá]rio|glossary|agradecimentos|acknowledg(?:e)?ments|dedicat[oó]ria|ep[ií]grafe|errata|lombada|resumo|abstract|sum[aá]rio|[ií]ndice|table\s+of\s+contents|list\s+of\s+symbols|lista\s+de\s+(?:figuras|tabelas|siglas|abreviaturas|quadros|ilustra[cç][oõ]es|s[ií]mbolos))\b/i;

const PLACEHOLDER_REF_BODY_RX =
  /^\[.*(?:refer[eê]ncias|references|bibliografia|norma).*\]$/i;

export function getHeadingLevelFromTag(tagName: string): number | null {
  const m = /^H([1-6])$/i.exec((tagName || '').trim());
  return m ? Number(m[1]) : null;
}

export function stripLeadingSectionNumber(text: string): string {
  const cleaned = (text || '').replace(LEADING_NUMBER_RX, '').trim();
  return cleaned || (text || '').trim();
}

export function hasLeadingSectionNumber(text: string): boolean {
  return LEADING_NUMBER_RX.test(text || '');
}

export function findManualPrefixPunctuationSpan(
  text: string
): { start: number; end: number } | null {
  const m = /^(\s*\d+(?:\.\d+)*)([.)])(?=\s)/.exec(text || '');
  if (!m) return null;
  const start = m[1].length;
  return { start, end: start + 1 };
}

export function getManualSectionPrefixLength(text: string): number {
  const m = LEADING_NUMBER_RX.exec(text || '');
  return m ? m[0].length : 0;
}

export function isReferencesHeadingText(text: string): boolean {
  const stripped = stripLeadingSectionNumber(text);
  return REFERENCES_HEADING_RX.test(stripped);
}

export function isUnnumberedAcademicHeading(text: string): boolean {
  const stripped = stripLeadingSectionNumber(text);
  return UNNUMBERED_HEADING_RX.test(stripped);
}

export function isPlaceholderReferenceBodyText(text: string): boolean {
  return PLACEHOLDER_REF_BODY_RX.test((text || '').trim());
}

export function normalizeReferenceFingerprint(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function isBibliographyEntryDuplicatedInManualRefs(
  formattedEntry: string,
  refMeta: {
    authors?: Array<{ family?: string; literal?: string }>;
    issuedYear?: string;
    title?: string;
  },
  manualRefParagraphs: string[]
): boolean {
  if (manualRefParagraphs.length === 0) return false;
  const normFormatted = normalizeReferenceFingerprint(formattedEntry);
  if (!normFormatted) return false;

  const firstAuthor = normalizeReferenceFingerprint(
    refMeta.authors?.[0]?.family || refMeta.authors?.[0]?.literal || ''
  );
  const year = (refMeta.issuedYear || '').trim();
  const titleWords = normalizeReferenceFingerprint(refMeta.title || '')
    .split(' ')
    .filter((w) => w.length >= 4)
    .slice(0, 4);

  return manualRefParagraphs.some((rawManual) => {
    const normManual = normalizeReferenceFingerprint(rawManual);
    if (!normManual) return false;
    if (normManual === normFormatted) return true;
    if (
      normManual.length >= 24 &&
      (normManual.includes(normFormatted) || normFormatted.includes(normManual))
    ) {
      return true;
    }
    if (firstAuthor && year && normManual.includes(firstAuthor) && normManual.includes(year)) {
      if (titleWords.length === 0) return true;
      const matchedWords = titleWords.filter((w) => normManual.includes(w));
      if (matchedWords.length >= Math.min(2, titleWords.length)) return true;
    }
    return false;
  });
}

export function resolveEffectiveHeadingLevel(
  rawLevel: number,
  primaryHeadingLevel: 1 | 2
): number {
  return primaryHeadingLevel === 2 ? Math.max(1, rawLevel - 1) : rawLevel;
}

export function shouldOmitDocumentTitleInBody(
  plan: Pick<DocumentSectionStructure, 'documentTitleBlockIndex' | 'hasIntroSection'>,
  profile: { cover: { enabled: boolean }; standardFamily?: string }
): boolean {
  if (plan.documentTitleBlockIndex === null || !profile.cover.enabled) {
    return false;
  }
  // APA 7 student/professional papers without a separate "Introduction" heading
  // open page 2 of the body with the centered bold work title replacing "Introduction".
  if ((profile.standardFamily || '').startsWith('apa') && !plan.hasIntroSection) {
    return false;
  }
  return true;
}

export interface EditorHeadingNumberingEntry {
  blockIndex: number;
  rawLevel: number;
  effectiveLevel: number;
  isDocTitle: boolean;
  isUnnumbered: boolean;
  hasManualPrefix: boolean;
  visualPrefix: string;
}

/**
 * Computes non-duplicating visual heading prefixes for the WYSIWYG editor
 * when `.numbered` mode is enabled, respecting Pattern 2 title H1, unnumbered
 * post-textual headings (Referências/Apêndices/Anexos), and headings that
 * already contain a manual numeric prefix (e.g. "1. Introdução").
 */
export function computeEditorHeadingNumbering(
  blocks: SectionBlockDescriptor[],
  options: { enabled: boolean; isAbnt?: boolean }
): Map<number, EditorHeadingNumberingEntry> {
  const plan = analyzeDocumentSectionStructure(blocks);
  const result = new Map<number, EditorHeadingNumberingEntry>();
  const counters = [0, 0, 0, 0, 0, 0];

  blocks.forEach((blk, idx) => {
    const rawLvl = getHeadingLevelFromTag(blk.tagName);
    if (rawLvl === null) return;

    const effLvl = resolveEffectiveHeadingLevel(rawLvl, plan.primaryHeadingLevel);
    const isDocTitle = idx === plan.documentTitleBlockIndex;
    const isUnnumbered =
      isDocTitle ||
      plan.referencesHeadingIndices.has(idx) ||
      isUnnumberedAcademicHeading(blk.text);
    const hasManualPrefix = hasLeadingSectionNumber(blk.text);

    let visualPrefix = '';
    if (!isUnnumbered) {
      const cIdx = Math.max(0, Math.min(5, effLvl - 1));
      counters[cIdx] += 1;
      for (let k = cIdx + 1; k < 6; k += 1) counters[k] = 0;

      if (options.enabled && !hasManualPrefix) {
        const numStr = counters.slice(0, cIdx + 1).join('.');
        visualPrefix = options.isAbnt || effLvl > 1 ? `${numStr} ` : `${numStr}. `;
      }
    }

    result.set(idx, {
      blockIndex: idx,
      rawLevel: rawLvl,
      effectiveLevel: effLvl,
      isDocTitle,
      isUnnumbered,
      hasManualPrefix,
      visualPrefix,
    });
  });

  return result;
}

function isNonEmptyBodyContent(block: SectionBlockDescriptor): boolean {
  if (block.isPageBreak) return false;
  const tag = (block.tagName || '').toUpperCase();
  if (tag === 'HR') return false;
  if (tag === 'DIV' || tag === 'FIGURE' || tag === 'TABLE' || tag === 'PRE') {
    return true;
  }
  return (block.text || '').trim().length > 0;
}

/**
 * Analyzes top-level document blocks to identify which heading level represents
 * primary document sections (H1 for multi-chapter documents, or H2 when a single
 * leading H1 serves as the document title—as in sample & skeleton templates),
 * which headings should start on a new page when `primarySectionNewPage` is enabled,
 * and whether a trailing empty References placeholder exists.
 */
export function analyzeDocumentSectionStructure(
  blocks: SectionBlockDescriptor[]
): DocumentSectionStructure {
  let h1Count = 0;
  let h2Count = 0;
  let firstH1Idx = -1;
  let firstH2Idx = -1;

  blocks.forEach((blk, idx) => {
    const lvl = getHeadingLevelFromTag(blk.tagName);
    if (lvl === 1) {
      h1Count += 1;
      if (firstH1Idx === -1) firstH1Idx = idx;
    } else if (lvl === 2) {
      h2Count += 1;
      if (firstH2Idx === -1) firstH2Idx = idx;
    }
  });

  const isTitlePlusH2Pattern =
    h1Count === 1 && h2Count >= 2 && firstH1Idx !== -1 && firstH1Idx < firstH2Idx;

  const primaryHeadingLevel: 1 | 2 = isTitlePlusH2Pattern ? 2 : 1;
  const documentTitleBlockIndex = isTitlePlusH2Pattern ? firstH1Idx : null;

  const breakHeadingIndices = new Set<number>();
  const referencesHeadingIndices = new Set<number>();
  const trailingPlaceholderRefIndices = new Set<number>();

  let hasSubstantiveContentBefore = false;
  let seenPrimarySection = false;
  let hasIntroSection = false;

  blocks.forEach((blk, idx) => {
    if (blk.isPageBreak) {
      // Next block already starts on a fresh page; avoid double page break
      hasSubstantiveContentBefore = false;
      seenPrimarySection = false;
      return;
    }

    const lvl = getHeadingLevelFromTag(blk.tagName);
    if (lvl !== null) {
      const isPrimary = lvl === primaryHeadingLevel;
      const isRefs = isReferencesHeadingText(blk.text);
      if (idx !== documentTitleBlockIndex && INTRO_HEADING_RX.test(stripLeadingSectionNumber(blk.text))) {
        hasIntroSection = true;
      }

      if (isRefs && (isPrimary || lvl <= 2)) {
        referencesHeadingIndices.add(idx);
      }

      if (isPrimary) {
        if (seenPrimarySection || hasSubstantiveContentBefore) {
          breakHeadingIndices.add(idx);
        }
        seenPrimarySection = true;
      } else if (idx !== documentTitleBlockIndex) {
        if ((blk.text || '').trim().length > 0) {
          hasSubstantiveContentBefore = true;
        }
      }
      return;
    }

    if (isNonEmptyBodyContent(blk)) {
      hasSubstantiveContentBefore = true;
    }
  });

  // Detect trailing empty or placeholder References heading at the end of the document
  // so auto-generated bibliography doesn't create a duplicate empty "Referências" page.
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const blk = blocks[i];
    const lvl = getHeadingLevelFromTag(blk.tagName);
    if (lvl !== null && referencesHeadingIndices.has(i)) {
      const following = blocks.slice(i + 1);
      const onlyEmptyOrPlaceholder = following.every((fb) => {
        const txt = (fb.text || '').trim();
        if (!txt) return getHeadingLevelFromTag(fb.tagName) === null && !/TABLE|FIGURE/i.test(fb.tagName);
        return getHeadingLevelFromTag(fb.tagName) === null && PLACEHOLDER_REF_BODY_RX.test(txt);
      });
      if (onlyEmptyOrPlaceholder) {
        trailingPlaceholderRefIndices.add(i);
        for (let j = i + 1; j < blocks.length; j += 1) {
          trailingPlaceholderRefIndices.add(j);
        }
      }
      break;
    }
    // Stop scanning backwards if we hit real non-empty content not in references
    if (lvl !== null || isNonEmptyBodyContent(blk)) {
      const txt = (blk.text || '').trim();
      if (!PLACEHOLDER_REF_BODY_RX.test(txt)) {
        break;
      }
    }
  }

  return {
    primaryHeadingLevel,
    documentTitleBlockIndex,
    hasIntroSection,
    breakHeadingIndices,
    referencesHeadingIndices,
    trailingPlaceholderRefIndices,
  };
}
