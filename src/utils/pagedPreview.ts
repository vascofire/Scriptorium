import type {
  AcademicMeta,
  InstitutionProfile,
  PageNumberPosition,
  RunningHeadMode,
} from '../types/editor';
import type { DocumentIndices } from './academicEngine';
import {
  buildSubjectIndexEntries,
  normalizeAcronymList,
  normalizeGlossaryList,
  normalizeIndexTerms,
  normalizePostTextualBlocks,
  normalizeSymbolList,
} from './academicEngine';
import {
  analyzeDocumentSectionStructure,
  getHeadingLevelFromTag,
  isUnnumberedAcademicHeading,
  resolveEffectiveHeadingLevel,
  shouldOmitDocumentTitleInBody,
} from './sectionBreakPolicy';
import {
  buildTitlePageNoteText,
  resolveIncludeTitlePage,
  resolveTitlePageNoteLayout,
  resolveTocLabel,
} from './ondaAHelpers';

export const CM_TO_PX = 96 / 2.54; // ~37.7953 px/cm at 96 DPI

export interface PaperDimensionsPx {
  paperWidthPx: number;
  paperHeightPx: number;
  marginTopPx: number;
  marginBottomPx: number;
  marginLeftPx: number;
  marginRightPx: number;
  contentWidthPx: number;
  contentHeightPx: number;
}

export interface PageFootnoteItem {
  index: number;
  note: string;
}

export interface PagedBlock {
  id: string;
  html: string;
  tagName: string;
  isPageBreak: boolean;
  forceNewPageBefore: boolean;
  keepWithNext: boolean;
  estimatedHeightPx: number;
  sourceBlockIndex?: number;
  headingIndex?: number;
  figureId?: string;
  tableId?: string;
  footnotes?: PageFootnoteItem[];
}

export interface PaginatedBodyPage {
  bodyPageIndex: number; // 0-based within body/pre-textual pages
  blocks: PagedBlock[];
  usedHeightPx: number;
  footnotes: PageFootnoteItem[];
  isBlankVerso?: boolean;
}

export interface PaginateOptions {
  widowOrphanControl?: boolean;
  allowIntraBlockSplit?: boolean;
  lineHeightPx?: number;
}

export type OuterPageNumberPosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'bottom-center';

export interface PageSheetNumbering {
  sheetIndex: number;
  kind: 'cover' | 'pre-textual' | 'body';
  pageNumberLabel: string;
  runningHeadLabel: string;
  numberPosition: PageNumberPosition;
  outerNumberPosition?: OuterPageNumberPosition;
  side?: 'odd' | 'even';
  physicalPageNumber?: number;
  isBlankVerso?: boolean;
}

export interface PagedDocumentLabels {
  references: string;
  abstract: string;
  keywords: string;
  toc: string;
  listOfFigures: string;
  listOfTables: string;
  listOfAcronyms?: string;
  listOfSymbols?: string;
  spine?: string;
  errata?: string;
  glossary?: string;
  appendixPrefix?: string;
  annexPrefix?: string;
  index?: string;
  dedication?: string;
  acknowledgments?: string;
  epigraph?: string;
  figurePrefix: string;
  tablePrefix: string;
}

export const DEFAULT_PAGED_LABELS_PT: PagedDocumentLabels = {
  references: 'Referências',
  abstract: 'Resumo',
  keywords: 'Palavras-chave',
  toc: 'Sumário Automático',
  listOfFigures: 'Lista de Figuras',
  listOfTables: 'Lista de Tabelas',
  listOfAcronyms: 'Lista de Abreviaturas e Siglas',
  listOfSymbols: 'Lista de Símbolos',
  spine: 'Lombada (ABNT NBR 12225)',
  errata: 'Errata',
  glossary: 'Glossário',
  appendixPrefix: 'APÊNDICE',
  annexPrefix: 'ANEXO',
  index: 'Índice',
  dedication: 'Dedicatória',
  acknowledgments: 'Agradecimentos',
  epigraph: 'Epígrafe',
  figurePrefix: 'Figura',
  tablePrefix: 'Tabela',
};

export const DEFAULT_PAGED_LABELS_EN: PagedDocumentLabels = {
  references: 'References',
  abstract: 'Abstract',
  keywords: 'Keywords',
  toc: 'Table of Contents',
  listOfFigures: 'List of Figures',
  listOfTables: 'List of Tables',
  listOfAcronyms: 'List of Abbreviations and Acronyms',
  listOfSymbols: 'List of Symbols',
  spine: 'Spine (ABNT NBR 12225)',
  errata: 'Errata',
  glossary: 'Glossary',
  appendixPrefix: 'APPENDIX',
  annexPrefix: 'ANNEX',
  index: 'Index',
  dedication: 'Dedication',
  acknowledgments: 'Acknowledgments',
  epigraph: 'Epigraph',
  figurePrefix: 'Figure',
  tablePrefix: 'Table',
};

export function getPaperDimensionsPx(profile: InstitutionProfile): PaperDimensionsPx {
  const isLetter = profile.page.size === 'Letter';
  const widthCm = isLetter ? 21.59 : 21.0;
  const heightCm = isLetter ? 27.94 : 29.7;

  const paperWidthPx = Math.round(widthCm * CM_TO_PX);
  const paperHeightPx = Math.round(heightCm * CM_TO_PX);

  const marginTopPx = Math.round(Math.max(1.2, profile.page.marginTopCm) * CM_TO_PX);
  const marginBottomPx = Math.round(Math.max(1.2, profile.page.marginBottomCm) * CM_TO_PX);
  const marginLeftPx = Math.round(Math.max(1.2, profile.page.marginLeftCm) * CM_TO_PX);
  const marginRightPx = Math.round(Math.max(1.2, profile.page.marginRightCm) * CM_TO_PX);

  const headerFooterAllowancePx = 40;
  const contentWidthPx = Math.max(320, paperWidthPx - marginLeftPx - marginRightPx);
  const contentHeightPx = Math.max(
    360,
    paperHeightPx - marginTopPx - marginBottomPx - headerFooterAllowancePx
  );

  return {
    paperWidthPx,
    paperHeightPx,
    marginTopPx,
    marginBottomPx,
    marginLeftPx,
    marginRightPx,
    contentWidthPx,
    contentHeightPx,
  };
}

export interface PrintSheetConfig {
  pageSizeCss: 'A4' | 'letter';
  widthMm: number;
  heightMm: number;
  cssPageRule: string;
}

export function getPrintSheetConfig(
  pageSize: 'A4' | 'Letter',
  doubleSided = false
): PrintSheetConfig {
  const isLetter = pageSize === 'Letter';
  const widthMm = isLetter ? 215.9 : 210;
  const heightMm = isLetter ? 279.4 : 297;
  const pageSizeCss = isLetter ? 'letter' : 'A4';
  const cssPageRule = doubleSided
    ? `@page { size: ${pageSizeCss} portrait; margin: 0; }\n@page :left { margin: 0; }\n@page :right { margin: 0; }`
    : `@page { size: ${pageSizeCss} portrait; margin: 0; }`;
  return {
    pageSizeCss,
    widthMm,
    heightMm,
    cssPageRule,
  };
}

export function getSheetMarginsPx(
  paperDims: PaperDimensionsPx,
  side: 'odd' | 'even',
  doubleSided: boolean
): { left: number; right: number } {
  if (doubleSided && side === 'even') {
    return { left: paperDims.marginRightPx, right: paperDims.marginLeftPx };
  }
  return { left: paperDims.marginLeftPx, right: paperDims.marginRightPx };
}

export function getOuterNumberPosition(
  position: PageNumberPosition,
  side: 'odd' | 'even',
  doubleSided: boolean
): OuterPageNumberPosition {
  if (!doubleSided || side === 'odd') {
    return position;
  }
  if (position === 'top-right') return 'top-left';
  if (position === 'bottom-right') return 'bottom-left';
  return 'bottom-center';
}

export function insertBlankVersoPagesForDuplex(
  pages: PaginatedBodyPage[],
  startPhysicalSheet: number,
  doubleSided: boolean,
  options: { ensureStartOdd?: boolean; breakOddOnForceNewPage?: boolean } = {}
): PaginatedBodyPage[] {
  if (!doubleSided || pages.length === 0) return pages;
  const ensureStartOdd = options.ensureStartOdd ?? true;
  const breakOddOnForceNewPage = options.breakOddOnForceNewPage ?? true;

  const out: PaginatedBodyPage[] = [];
  let phys = Math.max(1, startPhysicalSheet);

  pages.forEach((page, idx) => {
    const startsForcedSection =
      idx > 0 && Boolean(page.blocks[0]?.forceNewPageBefore);
    const shouldStartOdd =
      (idx === 0 && ensureStartOdd) ||
      (startsForcedSection && breakOddOnForceNewPage);

    if (shouldStartOdd && phys % 2 === 0) {
      out.push({
        bodyPageIndex: out.length,
        blocks: [],
        usedHeightPx: 0,
        footnotes: [],
        isBlankVerso: true,
      });
      phys += 1;
    }

    out.push({
      ...page,
      bodyPageIndex: out.length,
    });
    phys += 1;
  });

  return out;
}

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

function decodeHtmlAttr(val: string): string {
  return val
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function escapeHtml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function extractFootnotesFromHtml(html: string): PageFootnoteItem[] {
  const out: PageFootnoteItem[] = [];
  if (!html) return out;
  const rx = /<sup\b([^>]*)data-type=["']footnote["']([^>]*)>([\s\S]*?)<\/sup>/gi;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(html)) !== null) {
    const attrs = `${m[1]} ${m[2]}`;
    const noteMatch = /\bdata-note=["']([^"']*)["']/i.exec(attrs);
    const idxMatch = /\bdata-index=["']([^"']*)["']/i.exec(attrs);
    const idxNum = idxMatch ? Number(idxMatch[1]) : out.length + 1;
    const noteText = noteMatch ? decodeHtmlAttr(noteMatch[1]).trim() : stripTags(m[3]);
    if (noteText) {
      out.push({
        index: Number.isFinite(idxNum) && idxNum > 0 ? idxNum : out.length + 1,
        note: noteText,
      });
    }
  }
  return out;
}

export function estimateFootnoteFooterHeightPx(footnotes: PageFootnoteItem[]): number {
  if (!footnotes || footnotes.length === 0) return 0;
  let h = 16; // top separator border + padding
  for (const fn of footnotes) {
    const lines = Math.max(1, Math.ceil((fn.note.length + 6) / 78));
    h += lines * 16 + 4;
  }
  return h;
}

/**
 * Splits top-level HTML elements cleanly without requiring a browser DOM,
 * keeping nested structures (tables, lists, blockquotes, figures) intact.
 */
export function extractTopLevelHtmlBlocks(html: string): { tagName: string; html: string }[] {
  const src = (html || '').trim();
  if (!src) return [];

  const blocks: { tagName: string; html: string }[] = [];
  let i = 0;
  const len = src.length;

  while (i < len) {
    while (i < len && /\s/.test(src[i])) i += 1;
    if (i >= len) break;

    if (src[i] !== '<') {
      const nextTag = src.indexOf('<', i);
      const textChunk = (nextTag === -1 ? src.slice(i) : src.slice(i, nextTag)).trim();
      if (textChunk) {
        blocks.push({ tagName: 'P', html: `<p>${textChunk}</p>` });
      }
      i = nextTag === -1 ? len : nextTag;
      continue;
    }

    if (src.startsWith('<!--', i)) {
      const endComment = src.indexOf('-->', i + 4);
      i = endComment === -1 ? len : endComment + 3;
      continue;
    }

    const openMatch = /^<([a-zA-Z0-9-]+)([^>]*)>/i.exec(src.slice(i));
    if (!openMatch) {
      i += 1;
      continue;
    }

    const tagLower = openMatch[1].toLowerCase();
    const tagUpper = tagLower.toUpperCase();
    const openTagEnd = i + openMatch[0].length;
    const isSelfClosing = openMatch[0].endsWith('/>') || VOID_TAGS.has(tagLower);

    if (isSelfClosing) {
      blocks.push({ tagName: tagUpper, html: src.slice(i, openTagEnd) });
      i = openTagEnd;
      continue;
    }

    let depth = 1;
    const tagScanRx = new RegExp(`<(\\/)?${tagLower}(?:\\s[^>]*)?>`, 'gi');
    tagScanRx.lastIndex = openTagEnd;

    let closeEnd = len;
    let m: RegExpExecArray | null;
    while ((m = tagScanRx.exec(src)) !== null) {
      if (m[1]) {
        depth -= 1;
        if (depth === 0) {
          closeEnd = m.index + m[0].length;
          break;
        }
      } else if (!m[0].endsWith('/>')) {
        depth += 1;
      }
    }

    blocks.push({ tagName: tagUpper, html: src.slice(i, closeEnd) });
    i = closeEnd;
  }

  return blocks;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function estimateBlockHeightPx(
  tagName: string,
  html: string,
  contentWidthPx: number,
  fontSizePt = 12,
  lineHeight = 1.5
): number {
  const fontPx = fontSizePt * (96 / 72);
  const linePx = fontPx * Math.max(1.15, lineHeight);
  const charsPerLine = Math.max(32, Math.floor(contentWidthPx / (fontPx * 0.52)));
  const plainLen = stripTags(html).length;

  if (tagName === 'HR') return 24;
  if (/^H1$/.test(tagName)) {
    const lines = Math.max(1, Math.ceil(plainLen / Math.max(24, charsPerLine * 0.78)));
    return Math.round(lines * linePx * 1.15 + 32);
  }
  if (/^H[2-6]$/.test(tagName)) {
    const lines = Math.max(1, Math.ceil(plainLen / Math.max(28, charsPerLine * 0.85)));
    return Math.round(lines * linePx + 22);
  }
  if (tagName === 'TABLE') {
    const rowMatches = html.match(/<tr\b/gi);
    const rows = rowMatches ? rowMatches.length : 3;
    return Math.round(rows * 34 + 44);
  }
  if (tagName === 'PRE') {
    const lines = Math.max(2, html.split('\n').length);
    return Math.round(lines * 21 + 36);
  }
  if (tagName === 'FIGURE' || /pm-chart-figure|pm-equation-block|<img\b/i.test(html)) {
    if (/pm-equation-annotated/i.test(html)) return 240;
    if (/pm-equation-block/i.test(html)) return 100;
    if (/pm-chart-figure/i.test(html)) return 320;
    return 240;
  }
  if (tagName === 'UL' || tagName === 'OL') {
    const liMatches = html.match(/<li\b/gi);
    const items = liMatches ? liMatches.length : 2;
    const avgChars = Math.max(1, plainLen / items);
    const linesPerItem = Math.max(1, Math.ceil(avgChars / (charsPerLine * 0.9)));
    return Math.round(items * linesPerItem * linePx + 18);
  }

  const textLines = Math.max(1, Math.ceil(Math.max(1, plainLen) / charsPerLine));
  return Math.round(textLines * linePx + 16);
}

function getAttrFromTag(openTagHtml: string, attrName: string): string | undefined {
  const rx = new RegExp(`\\b${attrName}=(["'])([\\s\\S]*?)\\1`, 'i');
  const m = rx.exec(openTagHtml);
  return m ? decodeHtmlAttr(m[2]) : undefined;
}

export interface BuildPagedBlocksOptions {
  bodyHtml: string;
  bibliographyEntriesHtml?: string[];
  referencesHeading?: string;
  contentWidthPx: number;
  profile: InstitutionProfile;
  shouldAutoNumberSections?: boolean;
  omitDocumentTitle?: boolean;
}

function formatNormalizedHeadingHtml(
  rawHtml: string,
  rawLvl: number,
  effLvl: number,
  numPrefix: string,
  stripManualPrefix: boolean,
  isUnnumbered: boolean
): string {
  const rx = new RegExp(`^<h${rawLvl}([^>]*)>([\\s\\S]*)<\\/h${rawLvl}>$`, 'i');
  const m = rx.exec(rawHtml.trim());
  if (!m) return rawHtml;
  let attrs = m[1] || '';
  let inner = m[2] || '';

  if (stripManualPrefix) {
    inner = inner.replace(
      /^((?:\s*<[^>]+>)*)\s*(?:\d+(?:\.\d+)+[.)]?|\d+[.)]|\d+\s+[-–—])\s*/,
      '$1'
    );
  }
  if (isUnnumbered && !/\bdata-unnumbered=/i.test(attrs)) {
    attrs = `${attrs} data-unnumbered="true"`;
  }
  const prefixHtml = numPrefix ? `<span class="paged-sec-num">${escapeHtml(numPrefix)}</span>` : '';
  return `<h${effLvl}${attrs}>${prefixHtml}${inner}</h${effLvl}>`;
}

export function buildPagedBlocks(options: BuildPagedBlocksOptions): PagedBlock[] {
  const {
    bodyHtml,
    bibliographyEntriesHtml = [],
    referencesHeading = 'Referências',
    contentWidthPx,
    profile,
  } = options;

  const autoNumber =
    options.shouldAutoNumberSections ?? Boolean(profile.headings.numberedSections);
  const isAbnt =
    profile.standardFamily === 'abnt2024' || profile.standardFamily === 'abnt2011';

  const fontSizePt = profile.typography.fontSizePt || 12;
  const lineSpacing = profile.typography.lineSpacing || 1.5;
  const rawBlocks = extractTopLevelHtmlBlocks(bodyHtml);
  const blockDescriptors = rawBlocks.map((blk) => {
    const isBreak =
      (blk.tagName === 'HR' || blk.tagName === 'DIV') &&
      (/data-type=["']page-break["']/i.test(blk.html) ||
        /class=["'][^"']*page-break-marker[^"']*["']/i.test(blk.html));
    return {
      tagName: blk.tagName,
      text: stripTags(blk.html),
      isPageBreak: isBreak,
    };
  });
  const sectionPlan = analyzeDocumentSectionStructure(blockDescriptors);
  const omitTitle =
    options.omitDocumentTitle === false
      ? false
      : shouldOmitDocumentTitleInBody(sectionPlan, profile);
  const hasGeneratedBibliography = bibliographyEntriesHtml.length > 0;
  const hasExistingReferencesSection = Array.from(sectionPlan.referencesHeadingIndices).some(
    (idx) => !sectionPlan.trailingPlaceholderRefIndices.has(idx)
  );

  const counters = [0, 0, 0, 0, 0, 0];
  let tocHeadingIdx = 0;
  let pendingRefHeadingIdx: number | undefined;
  let figCounter = 0;
  let tblCounter = 0;

  const blocks: PagedBlock[] = [];
  rawBlocks.forEach((blk, index) => {
    if (omitTitle && index === sectionPlan.documentTitleBlockIndex) {
      return;
    }

    const rawLvl = getHeadingLevelFromTag(blk.tagName);
    if (hasGeneratedBibliography && sectionPlan.trailingPlaceholderRefIndices.has(index)) {
      if (
        rawLvl !== null &&
        resolveEffectiveHeadingLevel(rawLvl, sectionPlan.primaryHeadingLevel) <= 3 &&
        stripTags(blk.html) &&
        pendingRefHeadingIdx === undefined
      ) {
        pendingRefHeadingIdx = tocHeadingIdx;
        tocHeadingIdx += 1;
      }
      return;
    }

    const isBreak = Boolean(blockDescriptors[index].isPageBreak);
    const isHeading = rawLvl !== null;
    const forceNewPageBefore =
      (Boolean(profile.headings.primarySectionNewPage) &&
        sectionPlan.breakHeadingIndices.has(index)) ||
      (sectionPlan.referencesHeadingIndices.has(index) && blocks.length > 0);

    let effectiveTagName = blk.tagName;
    let effectiveHtml = blk.html;
    let headingIndex: number | undefined;

    if (rawLvl !== null) {
      const isDocTitle = index === sectionPlan.documentTitleBlockIndex;
      const effLvl = resolveEffectiveHeadingLevel(rawLvl, sectionPlan.primaryHeadingLevel);
      effectiveTagName = `H${effLvl}`;
      const plainTxt = stripTags(blk.html);
      const isUnnumbered =
        isDocTitle ||
        sectionPlan.referencesHeadingIndices.has(index) ||
        isUnnumberedAcademicHeading(plainTxt);

      let numPrefix = '';
      if (autoNumber && !isUnnumbered) {
        const cIdx = Math.max(0, Math.min(5, effLvl - 1));
        counters[cIdx] += 1;
        for (let k = cIdx + 1; k < 6; k += 1) counters[k] = 0;
        const numStr = counters.slice(0, cIdx + 1).join('.');
        numPrefix = isAbnt || effLvl > 1 ? `${numStr} ` : `${numStr}. `;
      }

      effectiveHtml = formatNormalizedHeadingHtml(
        blk.html,
        rawLvl,
        effLvl,
        numPrefix,
        true,
        isUnnumbered
      );
      if (isDocTitle) {
        effectiveHtml = effectiveHtml.replace(
          /^<h1([^>]*)>/i,
          '<h1$1 data-doc-title="true" style="text-align: center; font-weight: 700;">'
        );
      }

      if (!isDocTitle && effLvl <= 3 && plainTxt) {
        headingIndex = tocHeadingIdx;
        tocHeadingIdx += 1;
      }
    }

    let figureId: string | undefined;
    if (blk.tagName === 'FIGURE' || /data-type=["']chart-figure["']/i.test(blk.html)) {
      figCounter += 1;
      figureId = getAttrFromTag(blk.html, 'data-figure-id');
      if (!figureId) {
        const specRaw = getAttrFromTag(blk.html, 'data-spec');
        if (specRaw) {
          try {
            const parsed = JSON.parse(specRaw) as { figureId?: string };
            if (parsed.figureId) figureId = parsed.figureId;
          } catch {
            // ignore
          }
        }
      }
      if (!figureId) figureId = `fig-${figCounter}`;
    }

    let tableId: string | undefined;
    if (blk.tagName === 'TABLE') {
      tblCounter += 1;
      tableId = getAttrFromTag(blk.html, 'data-table-id') || `tbl-${tblCounter}`;
    }

    blocks.push({
      id: `blk-${index}`,
      html: effectiveHtml,
      tagName: effectiveTagName,
      isPageBreak: isBreak,
      forceNewPageBefore,
      keepWithNext: Boolean(profile.pagination.keepHeadingsWithNext) && isHeading,
      estimatedHeightPx: estimateBlockHeightPx(
        effectiveTagName,
        effectiveHtml,
        contentWidthPx,
        fontSizePt,
        lineSpacing
      ),
      sourceBlockIndex: index,
      headingIndex,
      figureId,
      tableId,
      footnotes: extractFootnotesFromHtml(effectiveHtml),
    });
  });

  if (bibliographyEntriesHtml.length > 0) {
    if (!hasExistingReferencesSection) {
      const refHeadingHtml = `<h1 class="font-bold mb-3" data-unnumbered="true">${escapeHtml(referencesHeading)}</h1>`;
      blocks.push({
        id: 'ref-heading',
        html: refHeadingHtml,
        tagName: 'H1',
        isPageBreak: false,
        forceNewPageBefore: blocks.length > 0,
        keepWithNext: true,
        headingIndex: pendingRefHeadingIdx,
        estimatedHeightPx: 62,
        footnotes: [],
      });
    }

    bibliographyEntriesHtml.forEach((entryHtml, idx) => {
      const wrapped = `<p style="padding-left: 1.27cm; text-indent: -1.27cm;">${entryHtml}</p>`;
      blocks.push({
        id: `ref-${idx}`,
        html: wrapped,
        tagName: 'P',
        isPageBreak: false,
        forceNewPageBefore: false,
        keepWithNext: false,
        estimatedHeightPx: estimateBlockHeightPx(
          'P',
          wrapped,
          contentWidthPx - 48,
          fontSizePt,
          lineSpacing
        ),
        footnotes: [],
      });
    });
  }

  return blocks;
}

/**
 * Tokenizes inline HTML so splitting never slices mid-tag or breaks inline atoms
 * like citations, equations, or footnote superscripts.
 */
function tokenizeInlineHtml(innerHtml: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  const len = innerHtml.length;

  while (i < len) {
    if (innerHtml[i] === '<') {
      const openM = /^<([a-zA-Z0-9-]+)([^>]*)>/i.exec(innerHtml.slice(i));
      if (!openM) {
        tokens.push(innerHtml[i]);
        i += 1;
        continue;
      }
      const tag = openM[1].toLowerCase();
      const openEnd = i + openM[0].length;
      if (openM[0].endsWith('/>') || VOID_TAGS.has(tag)) {
        tokens.push(innerHtml.slice(i, openEnd));
        i = openEnd;
        continue;
      }
      let depth = 1;
      const rx = new RegExp(`<(\\/)?${tag}(?:\\s[^>]*)?>`, 'gi');
      rx.lastIndex = openEnd;
      let closeEnd = len;
      let m: RegExpExecArray | null;
      while ((m = rx.exec(innerHtml)) !== null) {
        if (m[1]) {
          depth -= 1;
          if (depth === 0) {
            closeEnd = m.index + m[0].length;
            break;
          }
        } else if (!m[0].endsWith('/>')) {
          depth += 1;
        }
      }
      tokens.push(innerHtml.slice(i, closeEnd));
      i = closeEnd;
      continue;
    }

    // Read text until next '<' and split into word+whitespace tokens
    const nextLt = innerHtml.indexOf('<', i);
    const textSlice = nextLt === -1 ? innerHtml.slice(i) : innerHtml.slice(i, nextLt);
    const wordMatches = textSlice.match(/\S+\s*|\s+/g);
    if (wordMatches) {
      for (const w of wordMatches) tokens.push(w);
    }
    i = nextLt === -1 ? len : nextLt;
  }

  return tokens;
}

function splitParagraphBlock(
  block: PagedBlock,
  totalHeightPx: number,
  availableHeightPx: number,
  widowOrphanControl: boolean,
  lineHeightPx: number
): [PagedBlock, PagedBlock] | null {
  if (block.tagName !== 'P') return null;
  if (/data-spec=|<img\b|<svg\b/i.test(block.html)) return null;

  const wrapMatch = /^<p([^>]*)>([\s\S]*)<\/p>$/i.exec(block.html.trim());
  if (!wrapMatch) return null;

  const rawAttrs = wrapMatch[1] || '';
  const inner = wrapMatch[2] || '';
  const plainLen = stripTags(inner).length;
  if (plainLen < 90) return null;

  const estimatedLines = Math.max(1, Math.round(Math.max(totalHeightPx - 14, lineHeightPx) / lineHeightPx));
  const minLines = widowOrphanControl ? 2 : 1;
  if (estimatedLines < minLines * 2) return null;

  const usableH = Math.max(0, availableHeightPx - 14);
  const fitLines = Math.floor(usableH / lineHeightPx);
  if (fitLines < minLines || estimatedLines - fitLines < minLines) return null;

  const tokens = tokenizeInlineHtml(inner);
  if (tokens.length < 8) return null;

  const tokenTextLens = tokens.map((t) => Math.max(1, stripTags(t).length || 1));
  const totalTextLen = tokenTextLens.reduce((s, n) => s + n, 0);
  const targetRatio = Math.min(0.85, Math.max(0.15, fitLines / estimatedLines));
  const targetChars = totalTextLen * targetRatio;

  let acc = 0;
  let splitIdx = 0;
  for (let idx = 0; idx < tokens.length; idx += 1) {
    acc += tokenTextLens[idx];
    if (acc >= targetChars) {
      splitIdx = idx + 1;
      break;
    }
  }

  // Clamp so neither half is tiny
  splitIdx = Math.max(3, Math.min(tokens.length - 3, splitIdx));

  // Prefer sentence ending near splitIdx (within +-18% window)
  const windowRadius = Math.max(2, Math.floor(tokens.length * 0.14));
  let bestSentenceIdx = -1;
  let bestDist = Infinity;
  for (
    let idx = Math.max(3, splitIdx - windowRadius);
    idx <= Math.min(tokens.length - 3, splitIdx + windowRadius);
    idx += 1
  ) {
    const plain = stripTags(tokens[idx - 1]);
    if (/[.!?]$/.test(plain)) {
      const d = Math.abs(idx - splitIdx);
      if (d < bestDist) {
        bestDist = d;
        bestSentenceIdx = idx;
      }
    }
  }
  if (bestSentenceIdx !== -1) splitIdx = bestSentenceIdx;

  const firstInner = tokens.slice(0, splitIdx).join('').trimEnd();
  const restInner = tokens.slice(splitIdx).join('').trimStart();
  if (!stripTags(firstInner) || !stripTags(restInner)) return null;

  const firstRatio = splitIdx / tokens.length;
  const firstHeight = Math.max(minLines * lineHeightPx + 10, Math.round(totalHeightPx * firstRatio));
  const restHeight = Math.max(minLines * lineHeightPx + 10, totalHeightPx - firstHeight);

  const contAttrs = /data-split-cont=/i.test(rawAttrs)
    ? rawAttrs
    : `${rawAttrs} data-split-cont="true" data-first-indent="0" style="text-indent: 0;"`;

  const firstHtml = `<p${rawAttrs}>${firstInner}</p>`;
  const restHtml = `<p${contAttrs}>${restInner}</p>`;

  const firstBlock: PagedBlock = {
    ...block,
    id: `${block.id}__p1`,
    html: firstHtml,
    estimatedHeightPx: firstHeight,
    footnotes: extractFootnotesFromHtml(firstHtml),
  };

  const restBlock: PagedBlock = {
    ...block,
    id: `${block.id}__p2`,
    html: restHtml,
    estimatedHeightPx: restHeight,
    forceNewPageBefore: false,
    keepWithNext: false,
    footnotes: extractFootnotesFromHtml(restHtml),
  };

  return [firstBlock, restBlock];
}

function splitBlockquoteBlock(
  block: PagedBlock,
  totalHeightPx: number,
  availableHeightPx: number,
  widowOrphanControl: boolean,
  lineHeightPx: number
): [PagedBlock, PagedBlock] | null {
  if (block.tagName !== 'BLOCKQUOTE') return null;
  const wrapMatch = /^<blockquote([^>]*)>([\s\S]*)<\/blockquote>$/i.exec(block.html.trim());
  if (!wrapMatch) return null;
  const attrs = wrapMatch[1] || '';
  const inner = wrapMatch[2] || '';

  const innerBlocks = extractTopLevelHtmlBlocks(inner);
  if (innerBlocks.length === 1 && innerBlocks[0].tagName === 'P') {
    const fakePara: PagedBlock = {
      ...block,
      tagName: 'P',
      html: innerBlocks[0].html,
    };
    const split = splitParagraphBlock(
      fakePara,
      totalHeightPx,
      availableHeightPx,
      widowOrphanControl,
      lineHeightPx
    );
    if (!split) return null;
    const [a, b] = split;
    return [
      {
        ...a,
        tagName: 'BLOCKQUOTE',
        html: `<blockquote${attrs}>${a.html}</blockquote>`,
      },
      {
        ...b,
        tagName: 'BLOCKQUOTE',
        html: `<blockquote${attrs}>${b.html}</blockquote>`,
      },
    ];
  }

  if (innerBlocks.length >= 2) {
    const itemWeights = innerBlocks.map((b) => Math.max(1, stripTags(b.html).length));
    const totalW = itemWeights.reduce((s, w) => s + w, 0);
    let accH = 16;
    let cut = 0;
    for (let i = 0; i < innerBlocks.length; i += 1) {
      const estH = (itemWeights[i] / totalW) * Math.max(32, totalHeightPx - 16);
      if (accH + estH <= availableHeightPx) {
        accH += estH;
        cut = i + 1;
      } else {
        break;
      }
    }
    if (cut < 1 || cut >= innerBlocks.length) return null;
    const firstHtml = `<blockquote${attrs}>${innerBlocks
      .slice(0, cut)
      .map((b) => b.html)
      .join('')}</blockquote>`;
    const restHtml = `<blockquote${attrs}>${innerBlocks
      .slice(cut)
      .map((b) => b.html)
      .join('')}</blockquote>`;
    return [
      {
        ...block,
        id: `${block.id}__q1`,
        html: firstHtml,
        estimatedHeightPx: Math.round(accH),
        footnotes: extractFootnotesFromHtml(firstHtml),
      },
      {
        ...block,
        id: `${block.id}__q2`,
        html: restHtml,
        estimatedHeightPx: Math.max(36, totalHeightPx - Math.round(accH)),
        forceNewPageBefore: false,
        footnotes: extractFootnotesFromHtml(restHtml),
      },
    ];
  }

  return null;
}

function splitListBlock(
  block: PagedBlock,
  totalHeightPx: number,
  availableHeightPx: number,
  widowOrphanControl: boolean
): [PagedBlock, PagedBlock] | null {
  if (block.tagName !== 'UL' && block.tagName !== 'OL') return null;
  const tagLower = block.tagName.toLowerCase();
  const listRx = new RegExp(`^<${tagLower}([^>]*)>([\\s\\S]*)<\\/${tagLower}>$`, 'i');
  const m = listRx.exec(block.html.trim());
  if (!m) return null;

  const rawAttrs = m[1] || '';
  const inner = m[2] || '';
  const items = extractTopLevelHtmlBlocks(inner).filter((b) => b.tagName === 'LI');
  const minItems = widowOrphanControl && items.length >= 4 ? 2 : 1;
  if (items.length < minItems * 2) return null;

  const weights = items.map((it) => Math.max(20, stripTags(it.html).length));
  const totalW = weights.reduce((s, w) => s + w, 0);
  const bodyH = Math.max(24, totalHeightPx - 14);

  let accH = 14;
  let splitCount = 0;
  for (let i = 0; i < items.length; i += 1) {
    const itemH = (weights[i] / totalW) * bodyH;
    if (accH + itemH <= availableHeightPx) {
      accH += itemH;
      splitCount = i + 1;
    } else {
      break;
    }
  }

  if (splitCount > items.length - minItems && totalHeightPx > availableHeightPx && items.length >= minItems * 2) {
    splitCount = items.length - minItems;
  }

  if (splitCount < minItems || items.length - splitCount < minItems) return null;

  const existingStartStr = getAttrFromTag(`<${tagLower}${rawAttrs}>`, 'start');
  const existingStart = existingStartStr ? Number(existingStartStr) : 1;
  const baseStart = Number.isFinite(existingStart) && existingStart > 0 ? existingStart : 1;

  let restAttrs = rawAttrs.replace(/\s*\bstart=(["'])[^"']*\1/gi, '');
  if (tagLower === 'ol') {
    restAttrs = `${restAttrs} start="${baseStart + splitCount}"`;
  }

  const firstHtml = `<${tagLower}${rawAttrs}>${items
    .slice(0, splitCount)
    .map((x) => x.html)
    .join('')}</${tagLower}>`;
  const restHtml = `<${tagLower}${restAttrs}>${items
    .slice(splitCount)
    .map((x) => x.html)
    .join('')}</${tagLower}>`;

  return [
    {
      ...block,
      id: `${block.id}__l1`,
      html: firstHtml,
      estimatedHeightPx: Math.round(accH),
      footnotes: extractFootnotesFromHtml(firstHtml),
    },
    {
      ...block,
      id: `${block.id}__l2`,
      html: restHtml,
      estimatedHeightPx: Math.max(36, totalHeightPx - Math.round(accH)),
      forceNewPageBefore: false,
      keepWithNext: false,
      footnotes: extractFootnotesFromHtml(restHtml),
    },
  ];
}

function splitTableBlock(
  block: PagedBlock,
  totalHeightPx: number,
  availableHeightPx: number,
  widowOrphanControl: boolean
): [PagedBlock, PagedBlock] | null {
  if (block.tagName !== 'TABLE') return null;
  const tableMatch = /^<table([^>]*)>([\s\S]*)<\/table>$/i.exec(block.html.trim());
  if (!tableMatch) return null;

  const rawAttrs = tableMatch[1] || '';
  const inner = tableMatch[2] || '';
  const children = extractTopLevelHtmlBlocks(inner);

  const captionBlk = children.find((c) => c.tagName === 'CAPTION');
  const theadBlk = children.find((c) => c.tagName === 'THEAD');
  const tbodyBlks = children.filter((c) => c.tagName === 'TBODY');
  const directRows = children.filter((c) => c.tagName === 'TR');

  let headerHtml = '';
  let bodyRows: { tagName: string; html: string }[] = [];

  if (theadBlk) {
    headerHtml = theadBlk.html;
    if (tbodyBlks.length > 0) {
      bodyRows = tbodyBlks.flatMap((tb) => {
        const tbInner = /^<tbody[^>]*>([\s\S]*)<\/tbody>$/i.exec(tb.html.trim())?.[1] || '';
        return extractTopLevelHtmlBlocks(tbInner).filter((r) => r.tagName === 'TR');
      });
    } else {
      bodyRows = directRows;
    }
  } else if (tbodyBlks.length > 0) {
    const allRows = tbodyBlks.flatMap((tb) => {
      const tbInner = /^<tbody[^>]*>([\s\S]*)<\/tbody>$/i.exec(tb.html.trim())?.[1] || '';
      return extractTopLevelHtmlBlocks(tbInner).filter((r) => r.tagName === 'TR');
    });
    if (allRows.length > 0 && /<th\b/i.test(allRows[0].html)) {
      headerHtml = `<thead>${allRows[0].html}</thead>`;
      bodyRows = allRows.slice(1);
    } else {
      bodyRows = allRows;
    }
  } else if (directRows.length > 0) {
    if (/<th\b/i.test(directRows[0].html)) {
      headerHtml = `<thead>${directRows[0].html}</thead>`;
      bodyRows = directRows.slice(1);
    } else {
      bodyRows = directRows;
    }
  }

  const minRows = widowOrphanControl && bodyRows.length >= 4 ? 2 : 1;
  if (bodyRows.length < minRows * 2) return null;

  const headerRowsCount = headerHtml ? (headerHtml.match(/<tr\b/gi)?.length || 1) : 0;
  const totalRowsCount = Math.max(1, headerRowsCount + bodyRows.length);
  const captionPad = captionBlk || /data-caption=/i.test(rawAttrs) ? 24 : 8;
  const rowsAreaPx = Math.max(24, totalHeightPx - captionPad);
  const rowUnitPx = rowsAreaPx / totalRowsCount;
  const headerOverheadPx = captionPad + headerRowsCount * rowUnitPx;
  const bodyAreaPx = Math.max(20, rowsAreaPx - headerRowsCount * rowUnitPx);

  const rowWeights = bodyRows.map((r) => Math.max(24, stripTags(r.html).length + 12));
  const totalRowWeight = rowWeights.reduce((s, w) => s + w, 0);

  let accH = headerOverheadPx;
  let fitRows = 0;
  for (let i = 0; i < bodyRows.length; i += 1) {
    const estRowH = (rowWeights[i] / totalRowWeight) * bodyAreaPx;
    if (accH + estRowH <= availableHeightPx) {
      accH += estRowH;
      fitRows = i + 1;
    } else {
      break;
    }
  }

  if (fitRows > bodyRows.length - minRows && totalHeightPx > availableHeightPx && bodyRows.length >= minRows * 2) {
    fitRows = bodyRows.length - minRows;
    accH =
      headerOverheadPx +
      bodyRows
        .slice(0, fitRows)
        .reduce((s, _, idx) => s + (rowWeights[idx] / totalRowWeight) * bodyAreaPx, 0);
  }

  if (fitRows < minRows || bodyRows.length - fitRows < minRows) return null;

  // On continuation slice: strip data-caption & add paged-table-cont so CSS counter-increment: tblc isn't duplicated
  let contAttrs = rawAttrs
    .replace(/\s*\bdata-caption=(["'])[^"']*\1/gi, '')
    .replace(/\s*\bdata-table-id=(["'])[^"']*\1/gi, '');
  if (/\bclass=(["'])([^"']*)\1/i.test(contAttrs)) {
    contAttrs = contAttrs.replace(/\bclass=(["'])([^"']*)\1/i, 'class="$2 paged-table-cont"');
  } else {
    contAttrs = `${contAttrs} class="paged-table-cont"`;
  }

  const firstHtml = `<table${rawAttrs}>${captionBlk ? captionBlk.html : ''}${headerHtml}<tbody>${bodyRows
    .slice(0, fitRows)
    .map((r) => r.html)
    .join('')}</tbody></table>`;
  const restHtml = `<table${contAttrs}>${headerHtml}<tbody>${bodyRows
    .slice(fitRows)
    .map((r) => r.html)
    .join('')}</tbody></table>`;

  return [
    {
      ...block,
      id: `${block.id}__t1`,
      html: firstHtml,
      estimatedHeightPx: Math.round(accH),
      footnotes: extractFootnotesFromHtml(firstHtml),
    },
    {
      ...block,
      id: `${block.id}__t2`,
      html: restHtml,
      estimatedHeightPx: Math.max(48, Math.round(totalHeightPx - accH + headerRowsCount * rowUnitPx)),
      forceNewPageBefore: false,
      keepWithNext: false,
      tableId: undefined,
      footnotes: extractFootnotesFromHtml(restHtml),
    },
  ];
}

export function splitOversizedBlock(
  block: PagedBlock,
  totalHeightPx: number,
  availableHeightPx: number,
  options: PaginateOptions = {}
): [PagedBlock, PagedBlock] | null {
  if (options.allowIntraBlockSplit === false) return null;
  const widowOrphan = options.widowOrphanControl ?? true;
  const linePx = Math.max(14, options.lineHeightPx ?? 24);

  if (block.tagName === 'P') {
    return splitParagraphBlock(block, totalHeightPx, availableHeightPx, widowOrphan, linePx);
  }
  if (block.tagName === 'BLOCKQUOTE') {
    return splitBlockquoteBlock(block, totalHeightPx, availableHeightPx, widowOrphan, linePx);
  }
  if (block.tagName === 'UL' || block.tagName === 'OL') {
    return splitListBlock(block, totalHeightPx, availableHeightPx, widowOrphan);
  }
  if (block.tagName === 'TABLE') {
    return splitTableBlock(block, totalHeightPx, availableHeightPx, widowOrphan);
  }
  return null;
}

function mergePageFootnotes(
  existing: PageFootnoteItem[],
  incoming: PageFootnoteItem[]
): PageFootnoteItem[] {
  if (incoming.length === 0) return existing;
  const seen = new Set(existing.map((f) => `${f.index}:${f.note}`));
  const next = [...existing];
  for (const fn of incoming) {
    const key = `${fn.index}:${fn.note}`;
    if (!seen.has(key)) {
      seen.add(key);
      next.push(fn);
    }
  }
  return next;
}

export function paginateBlocksToPages(
  blocks: PagedBlock[],
  maxContentHeightPx: number,
  measuredHeights?: Record<string, number>,
  options: PaginateOptions = {}
): PaginatedBodyPage[] {
  const safeMaxH = Math.max(240, maxContentHeightPx);
  const pages: PaginatedBodyPage[] = [];
  let currentBlocks: PagedBlock[] = [];
  let currentHeight = 0;
  let currentFootnotes: PageFootnoteItem[] = [];

  const getH = (block: PagedBlock) => {
    const measured = measuredHeights?.[block.id];
    if (typeof measured === 'number' && Number.isFinite(measured) && measured > 0) {
      return measured;
    }
    return block.estimatedHeightPx;
  };

  const pushPage = () => {
    pages.push({
      bodyPageIndex: pages.length,
      blocks: currentBlocks,
      usedHeightPx: currentHeight,
      footnotes: currentFootnotes,
    });
    currentBlocks = [];
    currentHeight = 0;
    currentFootnotes = [];
  };

  const queue: PagedBlock[] = [...blocks];
  let safetyCounter = 0;
  const maxIterations = Math.max(100, blocks.length * 16);

  while (queue.length > 0 && safetyCounter < maxIterations) {
    safetyCounter += 1;
    const block = queue.shift()!;

    if (block.isPageBreak) {
      pushPage();
      continue;
    }

    const blockH = getH(block);
    const blockFootnotes = block.footnotes ?? extractFootnotesFromHtml(block.html);

    if (block.forceNewPageBefore && currentBlocks.length > 0) {
      pushPage();
    }

    let effectiveRequiredH = blockH;
    if (block.keepWithNext && queue.length > 0) {
      const nextBlock = queue[0];
      if (!nextBlock.isPageBreak) {
        const nextPreviewH = Math.min(getH(nextBlock), 72);
        effectiveRequiredH = blockH + nextPreviewH;
      }
    }

    const combinedFootnotes = mergePageFootnotes(currentFootnotes, blockFootnotes);
    const footerReserveH = estimateFootnoteFooterHeightPx(combinedFootnotes);
    const availableWithFooter = safeMaxH - currentHeight - footerReserveH;

    // Case 1: Block doesn't fit on current page (with blocks already on it)
    if (currentBlocks.length > 0 && effectiveRequiredH > availableWithFooter) {
      // Try intra-block split when keepWithNext is false and there is meaningful space left
      if (!block.keepWithNext && availableWithFooter >= 56) {
        const split = splitOversizedBlock(block, blockH, availableWithFooter, options);
        if (split) {
          const [firstPart, restPart] = split;
          currentBlocks.push(firstPart);
          currentHeight += firstPart.estimatedHeightPx;
          currentFootnotes = mergePageFootnotes(
            currentFootnotes,
            firstPart.footnotes ?? extractFootnotesFromHtml(firstPart.html)
          );
          pushPage();
          queue.unshift(restPart);
          continue;
        }
      }
      pushPage();
      queue.unshift(block);
      continue;
    }

    // Case 2: Block is taller than an ENTIRE empty page — must split it so content isn't clipped!
    const emptyPageAvail = safeMaxH - estimateFootnoteFooterHeightPx(blockFootnotes);
    if (currentBlocks.length === 0 && blockH > emptyPageAvail && !block.keepWithNext) {
      const split = splitOversizedBlock(block, blockH, emptyPageAvail, options);
      if (split) {
        const [firstPart, restPart] = split;
        currentBlocks.push(firstPart);
        currentHeight += firstPart.estimatedHeightPx;
        currentFootnotes = mergePageFootnotes(
          currentFootnotes,
          firstPart.footnotes ?? extractFootnotesFromHtml(firstPart.html)
        );
        pushPage();
        queue.unshift(restPart);
        continue;
      }
    }

    currentBlocks.push(block);
    currentHeight += blockH;
    currentFootnotes = combinedFootnotes;
  }

  if (currentBlocks.length > 0 || pages.length === 0) {
    pushPage();
  }

  return pages;
}

export interface DocumentPageMaps {
  tocPageMap: Record<number, string>;
  figurePageMap: Record<string, string>;
  tablePageMap: Record<string, string>;
  sourceBlockToBodyPageIdx: Record<number, number>;
}

export function computeDocumentPageMaps(params: {
  bodyPages: PaginatedBodyPage[];
  bodySheetNumberings: PageSheetNumbering[];
}): DocumentPageMaps {
  const { bodyPages, bodySheetNumberings } = params;
  const tocPageMap: Record<number, string> = {};
  const figurePageMap: Record<string, string> = {};
  const tablePageMap: Record<string, string> = {};
  const sourceBlockToBodyPageIdx: Record<number, number> = {};

  bodyPages.forEach((page, pIdx) => {
    const pageLabel = bodySheetNumberings[pIdx]?.pageNumberLabel || String(pIdx + 1);
    page.blocks.forEach((blk) => {
      if (typeof blk.headingIndex === 'number' && tocPageMap[blk.headingIndex] === undefined) {
        tocPageMap[blk.headingIndex] = pageLabel;
      }
      if (blk.figureId && figurePageMap[blk.figureId] === undefined) {
        figurePageMap[blk.figureId] = pageLabel;
      }
      if (blk.tableId && tablePageMap[blk.tableId] === undefined) {
        tablePageMap[blk.tableId] = pageLabel;
      }
      if (
        typeof blk.sourceBlockIndex === 'number' &&
        sourceBlockToBodyPageIdx[blk.sourceBlockIndex] === undefined
      ) {
        sourceBlockToBodyPageIdx[blk.sourceBlockIndex] = pIdx;
      }
    });
  });

  return { tocPageMap, figurePageMap, tablePageMap, sourceBlockToBodyPageIdx };
}

export function buildPreTextualBlocks(params: {
  profile: InstitutionProfile;
  academicMeta: AcademicMeta;
  indices: DocumentIndices;
  pageMaps: DocumentPageMaps;
  labels: PagedDocumentLabels;
  contentWidthPx: number;
  docTitle?: string;
  docAuthor?: string;
  includeFormalFrontMatter?: boolean;
}): PagedBlock[] {
  const {
    profile,
    academicMeta,
    indices,
    pageMaps,
    labels,
    contentWidthPx,
    docTitle = '',
    docAuthor = '',
    includeFormalFrontMatter = Boolean(profile.cover.enabled),
  } = params;
  const fontSizePt = profile.typography.fontSizePt || 12;
  const lineSpacing = profile.typography.lineSpacing || 1.5;
  const blocks: PagedBlock[] = [];
  const safeTitle = (docTitle || '').trim() || 'Título do Trabalho Académico';
  const safeAuthor = (docAuthor || '').trim() || 'Autor(a) do Trabalho';

  if (includeFormalFrontMatter && profile.cover.includeSpine) {
    const spineTitle = labels.spine || 'Lombada (ABNT NBR 12225)';
    const spineText = [safeAuthor, safeTitle, academicMeta.year || ''].filter(Boolean).join('  ·  ');
    const html = [
      '<div class="flex flex-col items-center justify-between" style="min-height: 700px; padding: 24px 0;">',
      `<div class="text-xs uppercase tracking-wider text-slate-500 font-semibold">${escapeHtml(spineTitle)}</div>`,
      '<div style="border: 1px dashed #94a3b8; width: 46px; min-height: 520px; display: flex; align-items: center; justify-content: center; padding: 14px 4px; background: rgba(248,250,252,0.7);">',
      `<span style="writing-mode: vertical-rl; transform: rotate(180deg); font-size: 0.78em; font-weight: 600; letter-spacing: 0.04em; white-space: nowrap;">${escapeHtml(spineText)}</span>`,
      '</div>',
      `<div class="text-[11px] text-slate-500 text-center max-w-[380px]">${escapeHtml(academicMeta.institution || '')}${academicMeta.year ? ` — ${escapeHtml(academicMeta.year)}` : ''}</div>`,
      '</div>',
    ].join('');
    blocks.push({
      id: 'pre-spine',
      tagName: 'DIV',
      html,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: false,
      estimatedHeightPx: 720,
      footnotes: [],
    });
  }

  if (
    includeFormalFrontMatter &&
    resolveIncludeTitlePage(profile.cover)
  ) {
    const locationStr = [academicMeta.city, academicMeta.country, academicMeta.year]
      .filter(Boolean)
      .join(' · ');
    const noteLayout = resolveTitlePageNoteLayout(profile);
    const natureNote = buildTitlePageNoteText(academicMeta);
    const noteStyle =
      noteLayout.align === 'center'
        ? `width: ${noteLayout.widthPct}%; margin: 0 auto; font-size: ${noteLayout.fontSizePt}pt; line-height: ${noteLayout.lineSpacing}; text-align: center;`
        : noteLayout.align === 'left'
        ? `margin-left: ${noteLayout.indentCm}cm; width: ${noteLayout.widthPct}%; font-size: ${noteLayout.fontSizePt}pt; line-height: ${noteLayout.lineSpacing}; text-align: left;`
        : `margin-left: ${noteLayout.indentCm}cm; font-size: ${noteLayout.fontSizePt}pt; line-height: ${noteLayout.lineSpacing}; text-align: justify;`;
    const cipHtml = profile.cover.includeCatalogCardSpace
      ? [
          '<div style="border: 1px solid #64748b; padding: 10px 14px; font-size: 0.78em; line-height: 1.35; text-align: left; max-width: 440px; margin: 0 auto;">',
          '<div class="font-bold text-center mb-1">FICHA CATALOGRÁFICA (CIP)</div>',
          `<div>${escapeHtml(safeAuthor)}. ${escapeHtml(safeTitle)} / ${escapeHtml(safeAuthor)}. — ${escapeHtml([academicMeta.city, academicMeta.year].filter(Boolean).join(', '))}. ${escapeHtml(academicMeta.institution || '')}.</div>`,
          '</div>',
        ].join('')
      : '';
    const html = [
      '<div class="flex flex-col justify-between" style="min-height: 760px;">',
      `<div class="text-center font-medium pt-4">${escapeHtml(safeAuthor)}</div>`,
      `<div class="text-center my-10"><h2 class="font-bold uppercase">${escapeHtml(safeTitle)}</h2></div>`,
      `<div style="${noteStyle}">${escapeHtml(natureNote)}</div>`,
      '<div class="space-y-4 pt-12">',
      `<div class="text-center text-sm">${escapeHtml(locationStr)}</div>`,
      cipHtml,
      '</div>',
      '</div>',
    ].join('');
    blocks.push({
      id: 'pre-title-sheet',
      tagName: 'DIV',
      html,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: false,
      estimatedHeightPx: 760,
      footnotes: [],
    });
  }

  const errataText = (academicMeta.errata || '').trim();
  if (includeFormalFrontMatter && errataText) {
    const errataTitle = labels.errata || 'Errata';
    const refLine = `${safeAuthor}. ${safeTitle}. ${[academicMeta.city, academicMeta.year].filter(Boolean).join(', ')}.`;
    const errataParas = errataText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `<p style="text-indent: 0; margin: 0 0 6pt 0;">${escapeHtml(l)}</p>`)
      .join('');
    const html = [
      '<div class="space-y-4 pt-6">',
      `<h2 class="font-bold text-center${profile.headings.h1Uppercase ? ' uppercase' : ''}">${escapeHtml(errataTitle)}</h2>`,
      `<p class="text-xs text-slate-600" style="text-indent: 0; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px;">${escapeHtml(refLine)}</p>`,
      `<div class="text-sm pt-2">${errataParas}</div>`,
      '</div>',
    ].join('');
    blocks.push({
      id: 'pre-errata',
      tagName: 'DIV',
      html,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: false,
      estimatedHeightPx: estimateBlockHeightPx('P', html, contentWidthPx, fontSizePt, lineSpacing) + 40,
      footnotes: [],
    });
  }

  if (includeFormalFrontMatter && profile.cover.includeApprovalSheet) {
    const html = [
      '<div class="space-y-8 pt-6">',
      '<h2 class="font-bold text-center uppercase">FOLHA DE APROVAÇÃO</h2>',
      `<p class="text-justify" style="text-indent: 0;">${escapeHtml(safeAuthor)} — "${escapeHtml(safeTitle)}". Trabalho submetido à ${escapeHtml(academicMeta.institution || 'Instituição')} como requisito parcial no âmbito de ${escapeHtml(academicMeta.course || 'Programa Académico')}.</p>`,
      '<div class="pt-14 text-center space-y-1">',
      '<div style="border-top: 1px solid #334155; width: 65%; margin: 0 auto 6px auto;"></div>',
      '<div class="text-sm">Júri / Orientador(a)</div>',
      '</div>',
      '</div>',
    ].join('');
    blocks.push({
      id: 'pre-approval-sheet',
      tagName: 'DIV',
      html,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: false,
      estimatedHeightPx: 420,
      footnotes: [],
    });
  }

  const dedicationText = (academicMeta.dedication || '').trim();
  if (includeFormalFrontMatter && dedicationText) {
    const dedParas = dedicationText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `<p style="text-indent: 0; margin: 0 0 6pt 0;">${escapeHtml(l)}</p>`)
      .join('');
    const html = `<div style="min-height: 700px; display: flex; flex-direction: column; justify-content: flex-end; padding-bottom: 32px;"><div style="margin-left: 42%; text-align: right; font-style: italic;">${dedParas}</div></div>`;
    blocks.push({
      id: 'pre-dedication',
      tagName: 'DIV',
      html,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: false,
      estimatedHeightPx: 700,
      footnotes: [],
    });
  }

  const acknowledgmentsText = (academicMeta.acknowledgments || '').trim();
  if (includeFormalFrontMatter && acknowledgmentsText) {
    const ackTitle = labels.acknowledgments || 'Agradecimentos';
    const ackParas = acknowledgmentsText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `<p class="text-justify">${escapeHtml(l)}</p>`)
      .join('');
    const html = `<div><h2 class="font-bold text-center mb-3${profile.headings.h1Uppercase ? ' uppercase' : ''}">${escapeHtml(ackTitle)}</h2>${ackParas}</div>`;
    blocks.push({
      id: 'pre-acknowledgments',
      tagName: 'DIV',
      html,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: false,
      estimatedHeightPx: estimateBlockHeightPx('P', html, contentWidthPx, fontSizePt, lineSpacing) + 32,
      footnotes: [],
    });
  }

  const epigraphText = (academicMeta.epigraph || '').trim();
  if (includeFormalFrontMatter && epigraphText) {
    const epiParas = epigraphText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `<p style="text-indent: 0; margin: 0 0 6pt 0;">${escapeHtml(l)}</p>`)
      .join('');
    const html = `<div style="min-height: 700px; display: flex; flex-direction: column; justify-content: flex-end; padding-bottom: 32px;"><div style="margin-left: 42%; text-align: right; font-style: italic;">${epiParas}</div></div>`;
    blocks.push({
      id: 'pre-epigraph',
      tagName: 'DIV',
      html,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: false,
      estimatedHeightPx: 700,
      footnotes: [],
    });
  }

  if (profile.cover.includeAbstract && academicMeta.abstractPt) {
    const kwHtml =
      academicMeta.keywords.length > 0
        ? `<p style="margin-top: 8pt; text-indent: 0;"><strong>${escapeHtml(labels.keywords)}:</strong> ${escapeHtml(academicMeta.keywords.join('; '))}.</p>`
        : '';
    const html = `<div><h2 class="font-bold text-center mb-2">${escapeHtml(labels.abstract)}</h2><p class="text-justify" style="text-indent: 0;">${escapeHtml(academicMeta.abstractPt)}</p>${kwHtml}</div>`;
    blocks.push({
      id: 'pre-abstract',
      tagName: 'DIV',
      html,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: false,
      estimatedHeightPx: estimateBlockHeightPx('P', html, contentWidthPx, fontSizePt, lineSpacing) + 28,
      footnotes: [],
    });
  }

  if (profile.cover.includeAbstract && academicMeta.abstractEn) {
    const html = `<div><h2 class="font-bold text-center mb-2">Abstract</h2><p class="text-justify" style="text-indent: 0;">${escapeHtml(academicMeta.abstractEn)}</p></div>`;
    blocks.push({
      id: 'pre-abstract-en',
      tagName: 'DIV',
      html,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: false,
      estimatedHeightPx: estimateBlockHeightPx('P', html, contentWidthPx, fontSizePt, lineSpacing) + 28,
      footnotes: [],
    });
  }

  if (profile.cover.includeListOfFigures && indices.figures.length > 0) {
    blocks.push({
      id: 'pre-fig-heading',
      tagName: 'H3',
      html: `<h3 class="font-bold text-center text-sm mt-3 mb-2">${escapeHtml(labels.listOfFigures)}</h3>`,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: true,
      estimatedHeightPx: 34,
      footnotes: [],
    });

    const figItems = indices.figures
      .map((f) => {
        const pg = pageMaps.figurePageMap[f.id] || '';
        return `<li data-toc-figure-id="${escapeHtml(f.id)}"><div class="paged-toc-row"><span class="paged-toc-title">${escapeHtml(labels.figurePrefix)} ${f.index} — ${escapeHtml(f.caption)}</span><span class="paged-toc-dots" aria-hidden="true"></span>${pg ? `<span class="paged-toc-page font-code">${escapeHtml(pg)}</span>` : ''}</div></li>`;
      })
      .join('');
    blocks.push({
      id: 'pre-fig-list',
      tagName: 'UL',
      html: `<ul class="paged-toc-list text-xs space-y-1">${figItems}</ul>`,
      isPageBreak: false,
      forceNewPageBefore: false,
      keepWithNext: false,
      estimatedHeightPx: Math.max(32, indices.figures.length * 22 + 14),
      footnotes: [],
    });
  }

  if (profile.cover.includeListOfTables && indices.tables.length > 0) {
    blocks.push({
      id: 'pre-tbl-heading',
      tagName: 'H3',
      html: `<h3 class="font-bold text-center text-sm mt-3 mb-2">${escapeHtml(labels.listOfTables)}</h3>`,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: true,
      estimatedHeightPx: 34,
      footnotes: [],
    });

    const tblItems = indices.tables
      .map((t) => {
        const pg = pageMaps.tablePageMap[t.id] || '';
        return `<li data-toc-table-id="${escapeHtml(t.id)}"><div class="paged-toc-row"><span class="paged-toc-title">${escapeHtml(labels.tablePrefix)} ${t.index} — ${escapeHtml(t.caption)}</span><span class="paged-toc-dots" aria-hidden="true"></span>${pg ? `<span class="paged-toc-page font-code">${escapeHtml(pg)}</span>` : ''}</div></li>`;
      })
      .join('');
    blocks.push({
      id: 'pre-tbl-list',
      tagName: 'UL',
      html: `<ul class="paged-toc-list text-xs space-y-1">${tblItems}</ul>`,
      isPageBreak: false,
      forceNewPageBefore: false,
      keepWithNext: false,
      estimatedHeightPx: Math.max(32, indices.tables.length * 22 + 14),
      footnotes: [],
    });
  }

  const sortedAcronyms = normalizeAcronymList(academicMeta.acronyms);
  if (profile.cover.includeListOfAcronyms && sortedAcronyms.length > 0) {
    const acrTitle = labels.listOfAcronyms || 'Lista de Abreviaturas e Siglas';
    blocks.push({
      id: 'pre-acr-heading',
      tagName: 'H3',
      html: `<h3 class="font-bold text-center text-sm mt-3 mb-2${profile.headings.h1Uppercase ? ' uppercase' : ''}">${escapeHtml(acrTitle)}</h3>`,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: true,
      estimatedHeightPx: 34,
      footnotes: [],
    });

    const acrItems = sortedAcronyms
      .map(
        (item) =>
          `<li class="flex items-baseline gap-3"><span class="font-semibold inline-block min-w-[76px] shrink-0">${escapeHtml(item.acronym)}</span><span>${escapeHtml(item.expansion || '—')}</span></li>`
      )
      .join('');
    blocks.push({
      id: 'pre-acr-list',
      tagName: 'UL',
      html: `<ul class="text-xs space-y-1.5" style="list-style: none; padding-left: 0; margin: 0;">${acrItems}</ul>`,
      isPageBreak: false,
      forceNewPageBefore: false,
      keepWithNext: false,
      estimatedHeightPx: Math.max(32, sortedAcronyms.length * 22 + 14),
      footnotes: [],
    });
  }

  const sortedSymbols = normalizeSymbolList(academicMeta.symbols);
  if (profile.cover.includeListOfSymbols && sortedSymbols.length > 0) {
    const symTitle = labels.listOfSymbols || 'Lista de Símbolos';
    blocks.push({
      id: 'pre-sym-heading',
      tagName: 'H3',
      html: `<h3 class="font-bold text-center text-sm mt-3 mb-2${profile.headings.h1Uppercase ? ' uppercase' : ''}">${escapeHtml(symTitle)}</h3>`,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: true,
      estimatedHeightPx: 34,
      footnotes: [],
    });

    const symItems = sortedSymbols
      .map(
        (item) =>
          `<li class="flex items-baseline gap-3"><span class="font-semibold inline-block min-w-[60px] shrink-0">${escapeHtml(item.symbol)}</span><span>${escapeHtml(item.description || '—')}</span></li>`
      )
      .join('');
    blocks.push({
      id: 'pre-sym-list',
      tagName: 'UL',
      html: `<ul class="text-xs space-y-1.5" style="list-style: none; padding-left: 0; margin: 0;">${symItems}</ul>`,
      isPageBreak: false,
      forceNewPageBefore: false,
      keepWithNext: false,
      estimatedHeightPx: Math.max(32, sortedSymbols.length * 22 + 14),
      footnotes: [],
    });
  }

  if (profile.cover.includeToc && indices.toc.length > 0) {
    const resolvedTocHeading = profile.cover.tocLabel
      ? resolveTocLabel(profile)
      : labels.toc;
    blocks.push({
      id: 'pre-toc-heading',
      tagName: 'H2',
      html: `<h2 class="font-bold text-center mb-2">${escapeHtml(resolvedTocHeading)}</h2>`,
      isPageBreak: false,
      forceNewPageBefore: blocks.length > 0,
      keepWithNext: true,
      estimatedHeightPx: 42,
      footnotes: [],
    });

    const listItems = indices.toc
      .map((item, i) => {
        const pg = pageMaps.tocPageMap[i] || '';
        const pad = Math.max(0, (item.level - 1) * 16);
        const numSpan = item.numberLabel
          ? `<span class="font-semibold mr-2">${escapeHtml(item.numberLabel)}</span>`
          : '';
        return `<li style="padding-left: ${pad}px;" data-toc-heading-index="${i}"><div class="paged-toc-row"><span class="paged-toc-title">${numSpan}<span>${escapeHtml(item.title)}</span></span><span class="paged-toc-dots" aria-hidden="true"></span>${pg ? `<span class="paged-toc-page font-code">${escapeHtml(pg)}</span>` : ''}</div></li>`;
      })
      .join('');
    const listHtml = `<ul class="paged-toc-list space-y-1 text-sm">${listItems}</ul>`;
    blocks.push({
      id: 'pre-toc-list',
      tagName: 'UL',
      html: listHtml,
      isPageBreak: false,
      forceNewPageBefore: false,
      keepWithNext: false,
      estimatedHeightPx: Math.max(40, indices.toc.length * 24 + 16),
      footnotes: [],
    });
  }

  return blocks;
}

export function buildPostTextualBlocks(params: {
  profile: InstitutionProfile;
  academicMeta: AcademicMeta;
  labels: PagedDocumentLabels;
  contentWidthPx: number;
  docHtml: string;
  bodyPages?: PaginatedBodyPage[];
  bodySheetNumberings?: PageSheetNumbering[];
}): PagedBlock[] {
  const {
    profile,
    academicMeta,
    labels,
    contentWidthPx,
    docHtml,
    bodyPages = [],
    bodySheetNumberings = [],
  } = params;
  const fontSizePt = profile.typography.fontSizePt || 12;
  const lineSpacing = profile.typography.lineSpacing || 1.5;
  const upperCls = profile.headings.h1Uppercase ? ' uppercase' : '';
  const blocks: PagedBlock[] = [];

  const glossary = normalizeGlossaryList(academicMeta.glossary);
  if (glossary.length > 0) {
    const gTitle = labels.glossary || 'Glossário';
    blocks.push({
      id: 'post-glossary-heading',
      tagName: 'H2',
      html: `<h2 class="font-bold text-center mb-3${upperCls}">${escapeHtml(gTitle)}</h2>`,
      isPageBreak: false,
      forceNewPageBefore: true,
      keepWithNext: true,
      estimatedHeightPx: 42,
      footnotes: [],
    });
    const gItems = glossary
      .map(
        (entry) =>
          `<p style="text-indent: 0; margin: 0 0 8pt 0;"><strong>${escapeHtml(entry.term)}:</strong> ${escapeHtml(entry.definition || '—')}</p>`
      )
      .join('');
    blocks.push({
      id: 'post-glossary-list',
      tagName: 'DIV',
      html: `<div class="text-sm">${gItems}</div>`,
      isPageBreak: false,
      forceNewPageBefore: false,
      keepWithNext: false,
      estimatedHeightPx: estimateBlockHeightPx('P', gItems, contentWidthPx, fontSizePt, lineSpacing) + 20,
      footnotes: [],
    });
  }

  const appendices = normalizePostTextualBlocks(academicMeta.appendices);
  const appendixPrefix = labels.appendixPrefix || 'APÊNDICE';
  appendices.forEach((app, idx) => {
    const fullTitle = `${appendixPrefix} ${app.label}${app.title ? ` — ${app.title}` : ''}`;
    const paras = app.content
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `<p class="text-justify">${escapeHtml(l)}</p>`)
      .join('');
    blocks.push({
      id: `post-appendix-${idx}-heading`,
      tagName: 'H2',
      html: `<h2 class="font-bold text-center mb-3${upperCls}">${escapeHtml(fullTitle)}</h2>`,
      isPageBreak: false,
      forceNewPageBefore: true,
      keepWithNext: true,
      estimatedHeightPx: 44,
      footnotes: [],
    });
    if (paras) {
      blocks.push({
        id: `post-appendix-${idx}-body`,
        tagName: 'DIV',
        html: `<div>${paras}</div>`,
        isPageBreak: false,
        forceNewPageBefore: false,
        keepWithNext: false,
        estimatedHeightPx: estimateBlockHeightPx('P', paras, contentWidthPx, fontSizePt, lineSpacing) + 16,
        footnotes: [],
      });
    }
  });

  const annexes = normalizePostTextualBlocks(academicMeta.annexes);
  const annexPrefix = labels.annexPrefix || 'ANEXO';
  annexes.forEach((anx, idx) => {
    const fullTitle = `${annexPrefix} ${anx.label}${anx.title ? ` — ${anx.title}` : ''}`;
    const paras = anx.content
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `<p class="text-justify">${escapeHtml(l)}</p>`)
      .join('');
    blocks.push({
      id: `post-annex-${idx}-heading`,
      tagName: 'H2',
      html: `<h2 class="font-bold text-center mb-3${upperCls}">${escapeHtml(fullTitle)}</h2>`,
      isPageBreak: false,
      forceNewPageBefore: true,
      keepWithNext: true,
      estimatedHeightPx: 44,
      footnotes: [],
    });
    if (paras) {
      blocks.push({
        id: `post-annex-${idx}-body`,
        tagName: 'DIV',
        html: `<div>${paras}</div>`,
        isPageBreak: false,
        forceNewPageBefore: false,
        keepWithNext: false,
        estimatedHeightPx: estimateBlockHeightPx('P', paras, contentWidthPx, fontSizePt, lineSpacing) + 16,
        footnotes: [],
      });
    }
  });

  const indexTerms = normalizeIndexTerms(academicMeta.indexTerms);
  if (indexTerms.length > 0) {
    const idxTitle = labels.index || 'Índice';
    const entries = buildSubjectIndexEntries(docHtml, indexTerms);
    const pageByTerm = new Map<string, string[]>();
    if (bodyPages.length > 0) {
      entries.forEach((entry) => {
        const escaped = entry.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const rx = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu');
        const foundPages: string[] = [];
        bodyPages.forEach((pg, pIdx) => {
          const textBlob = pg.blocks
            .map((b) => b.html.replace(/<[^>]+>/g, ' '))
            .join(' ');
          if (rx.test(textBlob)) {
            const label = bodySheetNumberings[pIdx]?.pageNumberLabel || String(pIdx + 1);
            if (!foundPages.includes(label)) foundPages.push(label);
          }
        });
        pageByTerm.set(entry.term, foundPages);
      });
    }

    blocks.push({
      id: 'post-index-heading',
      tagName: 'H2',
      html: `<h2 class="font-bold text-center mb-3${upperCls}">${escapeHtml(idxTitle)}</h2>`,
      isPageBreak: false,
      forceNewPageBefore: true,
      keepWithNext: true,
      estimatedHeightPx: 42,
      footnotes: [],
    });

    const idxItems = entries
      .map((entry) => {
        const pages = pageByTerm.get(entry.term) || [];
        const rightMeta =
          pages.length > 0
            ? pages.join(', ')
            : entry.count > 0
            ? `${entry.count}×`
            : '—';
        return `<li><div class="paged-toc-row"><span class="paged-toc-title">${escapeHtml(entry.term)}</span><span class="paged-toc-dots" aria-hidden="true"></span><span class="paged-toc-page font-code">${escapeHtml(rightMeta)}</span></div></li>`;
      })
      .join('');
    blocks.push({
      id: 'post-index-list',
      tagName: 'UL',
      html: `<ul class="paged-toc-list text-sm space-y-1" style="list-style: none; padding-left: 0; margin: 0;">${idxItems}</ul>`,
      isPageBreak: false,
      forceNewPageBefore: false,
      keepWithNext: false,
      estimatedHeightPx: Math.max(36, entries.length * 22 + 16),
      footnotes: [],
    });
  }

  return blocks;
}

export function toRomanLower(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return '';
  const pairs: [number, string][] = [
    [1000, 'm'],
    [900, 'cm'],
    [500, 'd'],
    [400, 'cd'],
    [100, 'c'],
    [90, 'xc'],
    [50, 'l'],
    [40, 'xl'],
    [10, 'x'],
    [9, 'ix'],
    [5, 'v'],
    [4, 'iv'],
    [1, 'i'],
  ];
  let rem = Math.floor(num);
  let out = '';
  for (const [val, sym] of pairs) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

export function resolveRunningHeadText(
  mode: RunningHeadMode,
  shortTitle: string,
  docTitle: string,
  isFirstDocumentSheet: boolean
): string {
  const short = (shortTitle || docTitle || '').trim().toUpperCase().slice(0, 50);
  if (mode === 'apa6-prefix') {
    if (!short) return '';
    return isFirstDocumentSheet ? `Running head: ${short}` : short;
  }
  if (mode === 'apa7-professional') {
    return short;
  }
  if (mode === 'section-title') {
    return (docTitle || shortTitle || '').trim();
  }
  return '';
}

export function buildSheetNumbering(params: {
  hasCover: boolean;
  hasPreTextual: boolean;
  preTextualPageCount?: number;
  bodyPageCount: number;
  profile: InstitutionProfile;
  shortTitle: string;
  docTitle: string;
  doubleSided?: boolean;
  hasLeadingCoverVerso?: boolean;
  blankPreTextualIndices?: Set<number>;
  blankBodyPageIndices?: Set<number>;
}): PageSheetNumbering[] {
  const {
    hasCover,
    hasPreTextual,
    preTextualPageCount,
    bodyPageCount,
    profile,
    shortTitle,
    docTitle,
    doubleSided = Boolean(profile.pagination.doubleSided),
    hasLeadingCoverVerso = false,
    blankPreTextualIndices,
    blankBodyPageIndices,
  } = params;
  const {
    coverNumbered,
    preTextualNumbering,
    bodyStartNumberAtOne,
    numberPosition,
    runningHeadMode,
  } = profile.pagination;

  const coverCountsTowardNumbering =
    coverNumbered || preTextualNumbering !== 'none';

  const sheets: PageSheetNumbering[] = [];
  let runningArabic = 1;
  let sheetIdx = 0;

  if (hasCover) {
    const physicalPageNumber = sheetIdx + 1;
    const side: 'odd' | 'even' = physicalPageNumber % 2 === 1 ? 'odd' : 'even';
    const label = coverNumbered ? String(runningArabic) : '';
    if (coverCountsTowardNumbering) {
      runningArabic += 1;
    }
    sheets.push({
      sheetIndex: sheetIdx,
      kind: 'cover',
      pageNumberLabel: label,
      runningHeadLabel: resolveRunningHeadText(
        runningHeadMode,
        shortTitle,
        docTitle,
        sheetIdx === 0
      ),
      numberPosition,
      outerNumberPosition: getOuterNumberPosition(numberPosition, side, doubleSided),
      side,
      physicalPageNumber,
      isBlankVerso: false,
    });
    sheetIdx += 1;

    if (doubleSided && hasLeadingCoverVerso) {
      const versoPhysical = sheetIdx + 1;
      const versoSide: 'odd' | 'even' = versoPhysical % 2 === 1 ? 'odd' : 'even';
      if (coverCountsTowardNumbering) {
        runningArabic += 1;
      }
      sheets.push({
        sheetIndex: sheetIdx,
        kind: 'pre-textual',
        pageNumberLabel: '',
        runningHeadLabel: '',
        numberPosition,
        outerNumberPosition: getOuterNumberPosition(numberPosition, versoSide, doubleSided),
        side: versoSide,
        physicalPageNumber: versoPhysical,
        isBlankVerso: true,
      });
      sheetIdx += 1;
    }
  }

  const effectivePreCount =
    typeof preTextualPageCount === 'number'
      ? Math.max(0, preTextualPageCount)
      : hasPreTextual
      ? 1
      : 0;

  for (let p = 0; p < effectivePreCount; p += 1) {
    const physicalPageNumber = sheetIdx + 1;
    const side: 'odd' | 'even' = physicalPageNumber % 2 === 1 ? 'odd' : 'even';
    const isBlank = Boolean(blankPreTextualIndices?.has(p));
    let label = '';
    if (!isBlank) {
      if (preTextualNumbering === 'roman-lower') {
        label = toRomanLower(runningArabic);
      } else if (preTextualNumbering === 'arabic-continuous') {
        label = String(runningArabic);
      }
    }
    runningArabic += 1;
    sheets.push({
      sheetIndex: sheetIdx,
      kind: 'pre-textual',
      pageNumberLabel: label,
      runningHeadLabel: isBlank
        ? ''
        : resolveRunningHeadText(
            runningHeadMode,
            shortTitle,
            docTitle,
            sheetIdx === 0
          ),
      numberPosition,
      outerNumberPosition: getOuterNumberPosition(numberPosition, side, doubleSided),
      side,
      physicalPageNumber,
      isBlankVerso: isBlank,
    });
    sheetIdx += 1;
  }

  let bodyLogicalCounter = 1;
  for (let b = 0; b < Math.max(1, bodyPageCount); b += 1) {
    const physicalPageNumber = sheetIdx + 1;
    const side: 'odd' | 'even' = physicalPageNumber % 2 === 1 ? 'odd' : 'even';
    const isBlank = Boolean(blankBodyPageIndices?.has(b));
    const num = bodyStartNumberAtOne ? bodyLogicalCounter : runningArabic;
    bodyLogicalCounter += 1;
    runningArabic += 1;
    sheets.push({
      sheetIndex: sheetIdx,
      kind: 'body',
      pageNumberLabel: isBlank ? '' : String(num),
      runningHeadLabel: isBlank
        ? ''
        : resolveRunningHeadText(
            runningHeadMode,
            shortTitle,
            docTitle,
            sheetIdx === 0
          ),
      numberPosition,
      outerNumberPosition: getOuterNumberPosition(numberPosition, side, doubleSided),
      side,
      physicalPageNumber,
      isBlankVerso: isBlank,
    });
    sheetIdx += 1;
  }

  return sheets;
}
