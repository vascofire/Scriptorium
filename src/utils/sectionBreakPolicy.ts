export interface SectionBlockDescriptor {
  tagName: string;
  text: string;
  isPageBreak?: boolean;
}

export interface DocumentSectionStructure {
  primaryHeadingLevel: 1 | 2;
  documentTitleBlockIndex: number | null;
  breakHeadingIndices: Set<number>;
  referencesHeadingIndices: Set<number>;
  trailingPlaceholderRefIndices: Set<number>;
}

const REFERENCES_HEADING_RX =
  /^(?:refer[eê]ncias(?:\s+bibliogr[aá]ficas)?|bibliografia|references|works\s+cited|bibliography)\b/i;

const UNNUMBERED_HEADING_RX =
  /^(?:refer[eê]ncias(?:\s+bibliogr[aá]ficas)?|bibliografia|references|works\s+cited|bibliography|ap[eê]ndices?(?:\s+[\w-]+.*)?|anexos?(?:\s+[\w-]+.*)?|appendix(?:\s+[\w-]+.*)?|appendices|annex(?:es)?(?:\s+[\w-]+.*)?|gloss[aá]rio|glossary|agradecimentos|acknowledg(?:e)?ments|dedicat[oó]ria|ep[ií]grafe|resumo|abstract|sum[aá]rio|[ií]ndice|table\s+of\s+contents|lista\s+de\s+(?:figuras|tabelas|siglas|abreviaturas|quadros|ilustra[cç][oõ]es))\b/i;

const PLACEHOLDER_REF_BODY_RX =
  /^\[.*(?:refer[eê]ncias|references|bibliografia|norma).*\]$/i;

export function getHeadingLevelFromTag(tagName: string): number | null {
  const m = /^H([1-6])$/i.exec((tagName || '').trim());
  return m ? Number(m[1]) : null;
}

export function stripLeadingSectionNumber(text: string): string {
  const cleaned = (text || '')
    .replace(/^\s*(?:\d+(?:\.\d+)+[.)]?|\d+[.)]|\d+\s+[-–—])\s*/, '')
    .trim();
  return cleaned || (text || '').trim();
}

export function isReferencesHeadingText(text: string): boolean {
  const stripped = stripLeadingSectionNumber(text);
  return REFERENCES_HEADING_RX.test(stripped);
}

export function isUnnumberedAcademicHeading(text: string): boolean {
  const stripped = stripLeadingSectionNumber(text);
  return UNNUMBERED_HEADING_RX.test(stripped);
}

export function resolveEffectiveHeadingLevel(
  rawLevel: number,
  primaryHeadingLevel: 1 | 2
): number {
  return primaryHeadingLevel === 2 ? Math.max(1, rawLevel - 1) : rawLevel;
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
    breakHeadingIndices,
    referencesHeadingIndices,
    trailingPlaceholderRefIndices,
  };
}
