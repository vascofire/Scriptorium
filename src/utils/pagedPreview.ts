import type {
  InstitutionProfile,
  PageNumberPosition,
  PreTextualNumbering,
  RunningHeadMode,
} from '../types/editor';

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

export interface PagedBlock {
  id: string;
  html: string;
  tagName: string;
  isPageBreak: boolean;
  forceNewPageBefore: boolean;
  keepWithNext: boolean;
  estimatedHeightPx: number;
}

export interface PaginatedBodyPage {
  bodyPageIndex: number; // 0-based within body pages
  blocks: PagedBlock[];
  usedHeightPx: number;
}

export interface PageSheetNumbering {
  sheetIndex: number;
  kind: 'cover' | 'pre-textual' | 'body';
  pageNumberLabel: string;
  runningHeadLabel: string;
  numberPosition: PageNumberPosition;
}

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

  // Reserve ~38px inside the printable frame for running header / bottom page number spacing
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
    // Skip leading whitespace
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

    // Handle HTML comments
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

    // Walk nested tags of the same or other names until matching closing tag
    let depth = 1;
    let cursor = openTagEnd;
    const tagScanRx = new RegExp(`<(\\/)?${tagLower}(?:\\s[^>]*)?>`, 'gi');
    tagScanRx.lastIndex = cursor;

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

export interface BuildPagedBlocksOptions {
  bodyHtml: string;
  bibliographyEntriesHtml?: string[];
  referencesHeading?: string;
  contentWidthPx: number;
  profile: InstitutionProfile;
}

export function buildPagedBlocks(options: BuildPagedBlocksOptions): PagedBlock[] {
  const {
    bodyHtml,
    bibliographyEntriesHtml = [],
    referencesHeading = 'Referências',
    contentWidthPx,
    profile,
  } = options;

  const fontSizePt = profile.typography.fontSizePt || 12;
  const lineSpacing = profile.typography.lineSpacing || 1.5;
  const rawBlocks = extractTopLevelHtmlBlocks(bodyHtml);

  const blocks: PagedBlock[] = rawBlocks.map((blk, index) => {
    const isBreak =
      blk.tagName === 'HR' &&
      (/data-type=["']page-break["']/i.test(blk.html) ||
        /class=["'][^"']*page-break-marker[^"']*["']/i.test(blk.html));

    const isHeading = /^H[1-6]$/.test(blk.tagName);
    const forceNewPageBefore =
      Boolean(profile.headings.primarySectionNewPage) && blk.tagName === 'H1' && index > 0;

    return {
      id: `blk-${index}`,
      html: blk.html,
      tagName: blk.tagName,
      isPageBreak: isBreak,
      forceNewPageBefore,
      keepWithNext: Boolean(profile.pagination.keepHeadingsWithNext) && isHeading,
      estimatedHeightPx: estimateBlockHeightPx(
        blk.tagName,
        blk.html,
        contentWidthPx,
        fontSizePt,
        lineSpacing
      ),
    };
  });

  if (bibliographyEntriesHtml.length > 0) {
    const refHeadingHtml = `<h2 class="font-bold mb-3 pt-4 border-t border-slate-300">${referencesHeading}</h2>`;
    blocks.push({
      id: 'ref-heading',
      html: refHeadingHtml,
      tagName: 'H2',
      isPageBreak: false,
      forceNewPageBefore: false,
      keepWithNext: true,
      estimatedHeightPx: 62,
    });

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
      });
    });
  }

  return blocks;
}

export function paginateBlocksToPages(
  blocks: PagedBlock[],
  maxContentHeightPx: number,
  measuredHeights?: Record<string, number>
): PaginatedBodyPage[] {
  const safeMaxH = Math.max(240, maxContentHeightPx);
  const pages: PaginatedBodyPage[] = [];
  let currentBlocks: PagedBlock[] = [];
  let currentHeight = 0;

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
    });
    currentBlocks = [];
    currentHeight = 0;
  };

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];

    if (block.isPageBreak) {
      pushPage();
      continue;
    }

    const blockH = getH(block);

    if (block.forceNewPageBefore && currentBlocks.length > 0) {
      pushPage();
    }

    // Keep heading glued to at least a portion (~72px) of its following block
    let effectiveRequiredH = blockH;
    if (block.keepWithNext && i + 1 < blocks.length) {
      const nextBlock = blocks[i + 1];
      if (!nextBlock.isPageBreak) {
        const nextPreviewH = Math.min(getH(nextBlock), 72);
        effectiveRequiredH = blockH + nextPreviewH;
      }
    }

    if (currentBlocks.length > 0 && currentHeight + effectiveRequiredH > safeMaxH) {
      pushPage();
    }

    currentBlocks.push(block);
    currentHeight += blockH;
  }

  if (currentBlocks.length > 0 || pages.length === 0) {
    pushPage();
  }

  return pages;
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
  bodyPageCount: number;
  profile: InstitutionProfile;
  shortTitle: string;
  docTitle: string;
}): PageSheetNumbering[] {
  const { hasCover, hasPreTextual, bodyPageCount, profile, shortTitle, docTitle } = params;
  const {
    coverNumbered,
    preTextualNumbering,
    bodyStartNumberAtOne,
    numberPosition,
    runningHeadMode,
  } = profile.pagination;

  const sheets: PageSheetNumbering[] = [];
  let runningArabic = 1;
  let sheetIdx = 0;

  if (hasCover) {
    const label = coverNumbered ? String(runningArabic) : '';
    runningArabic += 1;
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
    });
    sheetIdx += 1;
  }

  if (hasPreTextual) {
    let label = '';
    if (preTextualNumbering === 'roman-lower') {
      label = toRomanLower(runningArabic);
    } else if (preTextualNumbering === 'arabic-continuous') {
      label = String(runningArabic);
    }
    runningArabic += 1;
    sheets.push({
      sheetIndex: sheetIdx,
      kind: 'pre-textual',
      pageNumberLabel: label,
      runningHeadLabel: resolveRunningHeadText(
        runningHeadMode,
        shortTitle,
        docTitle,
        sheetIdx === 0
      ),
      numberPosition,
    });
    sheetIdx += 1;
  }

  for (let b = 0; b < Math.max(1, bodyPageCount); b += 1) {
    const num = bodyStartNumberAtOne ? b + 1 : runningArabic;
    runningArabic += 1;
    sheets.push({
      sheetIndex: sheetIdx,
      kind: 'body',
      pageNumberLabel: String(num),
      runningHeadLabel: resolveRunningHeadText(
        runningHeadMode,
        shortTitle,
        docTitle,
        sheetIdx === 0
      ),
      numberPosition,
    });
    sheetIdx += 1;
  }

  return sheets;
}
