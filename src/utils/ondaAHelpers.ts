import type {
  AcademicMeta,
  InstitutionProfile,
  TextAlignMode,
} from '../types/editor';

export type TocLabelOption = 'Sumário' | 'Índice' | 'Índice Geral';

export type TitlePageNoteAlign = 'right' | 'center' | 'left';

export type ProfileImportScope =
  | 'all'
  | 'cover'
  | 'titlePage'
  | 'typography'
  | 'pagination';

export interface ResolvedTitlePageNoteLayout {
  align: TitlePageNoteAlign;
  indentCm: number;
  widthPct: number;
  fontSizePt: number;
  lineSpacing: number;
}

export interface ResolvedLongQuoteStyle {
  sizePt: number;
  indentCm: number;
  rightIndentCm: number;
  lineSpacing: number;
  align: TextAlignMode;
  spaceBeforePt: number;
  spaceAfterPt: number;
}

export interface CachedTocEntry {
  index: number;
  level: number;
  title: string;
  numberLabel?: string;
  pageLabel: string;
  bookmarkName?: string;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function escapeXmlText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function resolveIncludeTitlePage(
  cover: Pick<
    InstitutionProfile['cover'],
    'includeTitlePage' | 'includeCatalogCardSpace' | 'includeApprovalSheet'
  >
): boolean {
  if (typeof cover.includeTitlePage === 'boolean') {
    return cover.includeTitlePage;
  }
  return Boolean(cover.includeCatalogCardSpace || cover.includeApprovalSheet);
}

export function resolveTocLabel(
  profile: Pick<InstitutionProfile, 'cover' | 'headings'>,
  options?: { uiLocale?: 'pt' | 'en'; includeSuffixWhenDefault?: boolean }
): string {
  const configured = profile.cover.tocLabel;
  let base: string;
  if (configured === 'Sumário' || configured === 'Índice' || configured === 'Índice Geral') {
    base = configured;
  } else if (options?.uiLocale === 'en') {
    base = 'Table of Contents';
  } else {
    base = options?.includeSuffixWhenDefault ? 'Sumário' : 'Sumário';
  }
  return profile.headings.h1Uppercase ? base.toUpperCase() : base;
}

export function buildTitlePageNoteText(
  meta: Pick<AcademicMeta, 'course' | 'degree' | 'institution' | 'advisor' | 'coAdvisor' | 'natureNote'>
): string {
  const custom = (meta.natureNote || '').trim();
  if (custom) return custom;
  const program = [meta.degree, meta.course].filter(Boolean).join(' em ');
  const prefix = program ? `${program} — ` : '';
  const inst = meta.institution || 'Instituição';
  const advisorPart = meta.advisor ? `, sob orientação de ${meta.advisor}` : '';
  const coAdvisorPart = meta.coAdvisor ? ` e coorientação de ${meta.coAdvisor}` : '';
  return `${prefix}Trabalho académico apresentado à ${inst}${advisorPart}${coAdvisorPart}.`;
}

export function resolveTitlePageNoteLayout(
  profile: Pick<InstitutionProfile, 'cover' | 'typography'>
): ResolvedTitlePageNoteLayout {
  const align: TitlePageNoteAlign =
    profile.cover.titlePageNoteAlign === 'center' ||
    profile.cover.titlePageNoteAlign === 'left' ||
    profile.cover.titlePageNoteAlign === 'right'
      ? profile.cover.titlePageNoteAlign
      : 'right';

  const defaultIndent = align === 'right' ? 7.5 : 0;
  const indentCm = clamp(
    typeof profile.cover.titlePageNoteIndentCm === 'number'
      ? profile.cover.titlePageNoteIndentCm
      : defaultIndent,
    0,
    12
  );

  const defaultWidthPct = align === 'center' ? 78 : align === 'right' ? 58 : 100;
  const widthPct = clamp(
    typeof profile.cover.titlePageNoteWidthPct === 'number'
      ? profile.cover.titlePageNoteWidthPct
      : defaultWidthPct,
    30,
    100
  );

  const defaultFontPt = Math.max(9, profile.typography.fontSizePt - 1);
  const fontSizePt = clamp(
    typeof profile.cover.titlePageNoteFontSizePt === 'number'
      ? profile.cover.titlePageNoteFontSizePt
      : defaultFontPt,
    7,
    20
  );

  const lineSpacing = clamp(
    typeof profile.cover.titlePageNoteLineSpacing === 'number'
      ? profile.cover.titlePageNoteLineSpacing
      : 1.15,
    0.9,
    2.5
  );

  return {
    align,
    indentCm: Number(indentCm.toFixed(2)),
    widthPct: Math.round(widthPct),
    fontSizePt: Number(fontSizePt.toFixed(1)),
    lineSpacing: Number(lineSpacing.toFixed(2)),
  };
}

export function resolveLongQuoteStyle(
  typography: InstitutionProfile['typography']
): ResolvedLongQuoteStyle {
  const sizePt = clamp(
    typeof typography.longQuoteSizePt === 'number'
      ? typography.longQuoteSizePt
      : Math.max(9, typography.fontSizePt - 2),
    6,
    24
  );
  const indentCm = clamp(
    typeof typography.longQuoteIndentCm === 'number'
      ? typography.longQuoteIndentCm
      : 4,
    0,
    8
  );
  const rightIndentCm = clamp(
    typeof typography.longQuoteRightIndentCm === 'number'
      ? typography.longQuoteRightIndentCm
      : 0,
    0,
    6
  );
  const lineSpacing = clamp(
    typeof typography.longQuoteLineSpacing === 'number'
      ? typography.longQuoteLineSpacing
      : 1.15,
    0.9,
    2.5
  );
  const align: TextAlignMode =
    typography.longQuoteAlign === 'left' ||
    typography.longQuoteAlign === 'center' ||
    typography.longQuoteAlign === 'right' ||
    typography.longQuoteAlign === 'justify'
      ? typography.longQuoteAlign
      : 'justify';
  const spaceBeforePt = clamp(
    typeof typography.longQuoteSpaceBeforePt === 'number'
      ? typography.longQuoteSpaceBeforePt
      : 6,
    0,
    36
  );
  const spaceAfterPt = clamp(
    typeof typography.longQuoteSpaceAfterPt === 'number'
      ? typography.longQuoteSpaceAfterPt
      : 6,
    0,
    36
  );

  return {
    sizePt: Number(sizePt.toFixed(1)),
    indentCm: Number(indentCm.toFixed(2)),
    rightIndentCm: Number(rightIndentCm.toFixed(2)),
    lineSpacing: Number(lineSpacing.toFixed(2)),
    align,
    spaceBeforePt: Number(spaceBeforePt.toFixed(1)),
    spaceAfterPt: Number(spaceAfterPt.toFixed(1)),
  };
}

export function importProfileAdjustments(
  target: InstitutionProfile,
  source: InstitutionProfile,
  scope: ProfileImportScope
): InstitutionProfile {
  if (scope === 'cover') {
    return {
      ...target,
      cover: {
        ...target.cover,
        enabled: source.cover.enabled,
        tocLabel: source.cover.tocLabel,
        includeAbstract: source.cover.includeAbstract,
        includeToc: source.cover.includeToc,
        includeListOfFigures: source.cover.includeListOfFigures,
        includeListOfTables: source.cover.includeListOfTables,
        includeListOfAcronyms: source.cover.includeListOfAcronyms,
        includeListOfSymbols: source.cover.includeListOfSymbols,
        includeSpine: source.cover.includeSpine,
        insigniaLayout: source.cover.insigniaLayout,
        insigniaHeightCm: source.cover.insigniaHeightCm,
        countryInsigniaHeightCm: source.cover.countryInsigniaHeightCm,
        institutionInsigniaHeightCm: source.cover.institutionInsigniaHeightCm,
        insigniaGapCm: source.cover.insigniaGapCm,
        headerTopOffsetCm: source.cover.headerTopOffsetCm,
        headerAlign: source.cover.headerAlign,
        headerFontSizePt: source.cover.headerFontSizePt,
        headerLineSpacing: source.cover.headerLineSpacing,
        headerUppercase: source.cover.headerUppercase,
        headerCustomLines: source.cover.headerCustomLines,
        headerMaxLines: source.cover.headerMaxLines,
        showAuthorOnCover: source.cover.showAuthorOnCover,
        authorFontSizePt: source.cover.authorFontSizePt,
        countryInsigniaDataUrl: source.cover.countryInsigniaDataUrl,
        countryInsigniaLabel: source.cover.countryInsigniaLabel,
        institutionInsigniaDataUrl: source.cover.institutionInsigniaDataUrl,
        institutionInsigniaLabel: source.cover.institutionInsigniaLabel,
        upperGapCm: source.cover.upperGapCm,
        titleGapCm: source.cover.titleGapCm,
      },
    };
  }

  if (scope === 'titlePage') {
    return {
      ...target,
      cover: {
        ...target.cover,
        includeTitlePage: resolveIncludeTitlePage(source.cover),
        includeApprovalSheet: source.cover.includeApprovalSheet,
        includeCatalogCardSpace: source.cover.includeCatalogCardSpace,
        titlePageNoteAlign: source.cover.titlePageNoteAlign,
        titlePageNoteIndentCm: source.cover.titlePageNoteIndentCm,
        titlePageNoteWidthPct: source.cover.titlePageNoteWidthPct,
        titlePageNoteFontSizePt: source.cover.titlePageNoteFontSizePt,
        titlePageNoteLineSpacing: source.cover.titlePageNoteLineSpacing,
      },
    };
  }

  if (scope === 'typography') {
    return {
      ...target,
      typography: { ...source.typography },
      headings: { ...source.headings },
    };
  }

  if (scope === 'pagination') {
    return {
      ...target,
      page: { ...source.page },
      pagination: { ...source.pagination },
    };
  }

  // 'all' — keep target identity
  return {
    ...target,
    standardFamily: source.standardFamily,
    defaultCitationStyle: source.defaultCitationStyle,
    page: { ...source.page },
    typography: { ...source.typography },
    headings: { ...source.headings },
    pagination: { ...source.pagination },
    cover: { ...source.cover },
    limits: source.limits ? { ...source.limits } : target.limits,
  };
}

/**
 * Estimates body page numbers for TOC entries when the caller does not pass
 * exact layout numbers from the paged preview.
 */
export function estimateTocPageNumbers(
  entries: Array<{ index: number; level: number; title: string; numberLabel?: string; approxCharsBefore?: number }>,
  options?: {
    bodyStartPage: number;
    charsPerPage?: number;
    primarySectionNewPage?: boolean;
  }
): Record<number, string> {
  const startPage = Math.max(1, options?.bodyStartPage ?? 1);
  const charsPerPage = Math.max(800, options?.charsPerPage ?? 2200);
  const breakOnH1 = Boolean(options?.primarySectionNewPage);

  const map: Record<number, string> = {};
  let currentPage = startPage;
  let lastChars = 0;

  entries.forEach((entry, idx) => {
    const chars = Math.max(0, entry.approxCharsBefore ?? idx * 950);
    const delta = Math.max(0, chars - lastChars);
    const pagesAdvanced = Math.floor(delta / charsPerPage);
    if (idx > 0) {
      if (breakOnH1 && entry.level === 1) {
        currentPage += Math.max(1, pagesAdvanced);
      } else {
        currentPage += pagesAdvanced;
      }
    }
    lastChars = chars;
    map[entry.index] = String(currentPage);
  });

  return map;
}

/**
 * Builds cached OOXML paragraphs representing TOC entries with right-aligned
 * dot leaders and PAGEREF fields carrying cached page numbers so Word,
 * LibreOffice, and Google Docs display page numbers immediately upon opening.
 */
export function buildOoxmlCachedTocEntriesXml(
  entries: CachedTocEntry[],
  options: {
    fontFamily: string;
    fontSizePt: number;
    contentWidthTwips: number;
  }
): string {
  const fontEsc = escapeXmlText(options.fontFamily || 'Times New Roman');
  const szHalfPt = Math.max(16, Math.round(options.fontSizePt * 2));
  const rightPos = Math.max(4000, Math.round(options.contentWidthTwips));

  return entries
    .map((entry) => {
      const level = Math.max(1, Math.min(3, entry.level));
      const leftIndentTwips = (level - 1) * 340;
      const isTopLevel = level === 1;
      const labelText = [entry.numberLabel, entry.title]
        .filter((s) => Boolean(s && s.trim()))
        .join(' ');
      const safeLabel = escapeXmlText(labelText);
      const safePage = escapeXmlText(entry.pageLabel || '1');
      const bookmark = entry.bookmarkName || `_Toc_S_${entry.index}`;
      const rPr = `<w:rPr><w:rFonts w:ascii="${fontEsc}" w:hAnsi="${fontEsc}" w:cs="${fontEsc}"/>${isTopLevel ? '<w:b/>' : ''}<w:color w:val="000000"/><w:sz w:val="${szHalfPt}"/><w:szCs w:val="${szHalfPt}"/></w:rPr>`;
      const dotRPr = `<w:rPr><w:rFonts w:ascii="${fontEsc}" w:hAnsi="${fontEsc}" w:cs="${fontEsc}"/><w:color w:val="000000"/><w:sz w:val="${szHalfPt}"/><w:szCs w:val="${szHalfPt}"/></w:rPr>`;

      return (
        `<w:p>` +
        `<w:pPr>` +
        `<w:spacing w:before="0" w:after="${isTopLevel ? '80' : '40'}" w:line="276" w:lineRule="auto"/>` +
        `<w:ind w:left="${leftIndentTwips}"/>` +
        `<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${rightPos}"/></w:tabs>` +
        `</w:pPr>` +
        `<w:hyperlink w:anchor="${escapeXmlText(bookmark)}" w:history="1">` +
        `<w:r>${rPr}<w:t xml:space="preserve">${safeLabel}</w:t></w:r>` +
        `<w:r>${dotRPr}<w:tab/></w:r>` +
        `<w:r>${dotRPr}<w:fldChar w:fldCharType="begin"/></w:r>` +
        `<w:r>${dotRPr}<w:instrText xml:space="preserve"> PAGEREF ${escapeXmlText(bookmark)} \\h </w:instrText></w:r>` +
        `<w:r>${dotRPr}<w:fldChar w:fldCharType="separate"/></w:r>` +
        `<w:r>${dotRPr}<w:t>${safePage}</w:t></w:r>` +
        `<w:r>${dotRPr}<w:fldChar w:fldCharType="end"/></w:r>` +
        `</w:hyperlink>` +
        `</w:p>`
      );
    })
    .join('');
}

/**
 * Replaces the bare TableOfContents field paragraph emitted by the `docx`
 * library in `word/document.xml` with a dynamic Word TOC field pre-populated
 * with cached entries, dot leaders, bookmarks, and page numbers.
 */
export function injectCachedTocIntoDocumentXml(
  docXml: string,
  entries: CachedTocEntry[],
  options: {
    fontFamily: string;
    fontSizePt: number;
    contentWidthTwips: number;
    headingRange?: string;
    placeholderMarker?: string;
  }
): string {
  if (!entries.length) return docXml;
  const headingRange = options.headingRange || '1-3';
  const fontEsc = escapeXmlText(options.fontFamily || 'Times New Roman');
  const szHalfPt = Math.max(16, Math.round(options.fontSizePt * 2));
  const rPr = `<w:rPr><w:rFonts w:ascii="${fontEsc}" w:hAnsi="${fontEsc}" w:cs="${fontEsc}"/><w:sz w:val="${szHalfPt}"/><w:szCs w:val="${szHalfPt}"/></w:rPr>`;
  const cachedParagraphs = buildOoxmlCachedTocEntriesXml(entries, options);

  const buildFieldXml = (preservedSectPr = '') =>
    `<w:p><w:r>${rPr}<w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r>` +
    `<w:r>${rPr}<w:instrText xml:space="preserve"> TOC \\o "${escapeXmlText(headingRange)}" \\h \\z \\u </w:instrText></w:r>` +
    `<w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r></w:p>` +
    cachedParagraphs +
    `<w:p>${preservedSectPr ? `<w:pPr>${preservedSectPr}</w:pPr>` : ''}<w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r></w:p>`;

  const marker = options.placeholderMarker;
  if (marker && docXml.includes(marker)) {
    const markerParagraphRegex = new RegExp(
      `<w:p\\b[^>]*>(?:(?!<\\/w:p>)[\\s\\S])*?${marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:(?!<\\/w:p>)[\\s\\S])*?<\\/w:p>`
    );
    const match = docXml.match(markerParagraphRegex);
    if (match) {
      const sectPrMatch = match[0].match(/<w:sectPr\b[\s\S]*?<\/w:sectPr>/);
      return docXml.replace(markerParagraphRegex, buildFieldXml(sectPrMatch?.[0] || ''));
    }
  }

  // Fallback: match docx library's <w:sdt>...<w:instrText> TOC ...</w:instrText>...</w:sdt>
  const sdtTocRegex = /<w:sdt\b[\s\S]*?<w:instrText[^>]*>\s*TOC\b[\s\S]*?<\/w:sdt>/i;
  if (sdtTocRegex.test(docXml)) {
    return docXml.replace(sdtTocRegex, buildFieldXml());
  }

  return docXml;
}
