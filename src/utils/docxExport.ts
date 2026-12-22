import {
  Bookmark,
  FootnoteReferenceRun,
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  HeightRule,
  ImageRun,
  LeaderType,
  Math as DocxMath,
  NumberFormat,
  Packer,
  PageBreak,
  PageNumber,
  PageReference,
  Paragraph,
  SectionType,
  Tab,
  TabStopType,
  Table,
  TableCell,
  TableOfContents,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  type ISectionOptions,
} from 'docx';
import JSZip from 'jszip';
import { DEFAULT_WORK_MODES } from '../data/academicCatalog';
import type {
  AcademicMeta,
  CitationStyleId,
  CslReference,
  InstitutionProfile,
  ParagraphPrecisionProps,
  TextAlignMode,
  WorkModeId,
} from '../types/editor';
import {
  extractCitedKeysFromHtml,
  formatBibliographyEntryText,
  formatInlineCitation,
  sortBibliography,
} from './citations';
import {
  buildSubjectIndexEntries,
  extractDocumentIndices,
  normalizeAcronymList,
  normalizeGlossaryList,
  normalizeIndexTerms,
  normalizePostTextualBlocks,
  normalizeSymbolList,
} from './academicEngine';
import { buildDocxMathFromLatex } from './mathOmml';
import { svgStringToPngBytes } from './mathSvg';
import {
  analyzeDocumentSectionStructure,
  isBibliographyEntryDuplicatedInManualRefs,
  isPlaceholderReferenceBodyText,
  isUnnumberedAcademicHeading,
  resolveEffectiveHeadingLevel,
  shouldOmitDocumentTitleInBody,
  stripLeadingSectionNumber,
} from './sectionBreakPolicy';

import {
  buildTitlePageNoteText,
  estimateTocPageNumbers,
  injectCachedTocIntoDocumentXml,
  resolveIncludeTitlePage,
  resolveLongQuoteStyle,
  resolveTitlePageNoteLayout,
  resolveTocLabel,
  type CachedTocEntry,
} from './ondaAHelpers';
import {
  resolveCoverAuthorDisplay,
  resolveCoverHeaderConfig,
  resolveInsigniaConfig,
} from './ondaBHelpers';

export { buildDocxMathFromLatex };

export type DocxEngineMode = 'auto' | 'ast' | 'template';

export interface DocxExportParams {
  title: string;
  author: string;
  docHtml: string;
  markdownDocument: string;
  profile: InstitutionProfile;
  meta: AcademicMeta;
  modeId: WorkModeId;
  citationStyle: CitationStyleId;
  citations: CslReference[];
  engine?: DocxEngineMode;
  tocPageMap?: Record<number, string>;
}

export interface DocxExportResult {
  bytes: Uint8Array;
  filename: string;
  engineUsed: 'ast' | 'template';
  note?: string;
}

const cmToTwips = (cm: number) => Math.max(0, Math.round(cm * 566.929));
const ptToHalfPt = (pt: number) => Math.max(12, Math.round(pt * 2));
const cmToPx = (cm: number) => Math.max(24, Math.round(cm * 37.795));

/** Notas de rodapé recolhidas durante a conversão (viram notas nativas do Word). */
let footnoteSink: string[] | null = null;

function decodeBase64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes(',') ? b64.split(',')[1] : b64;
  if (typeof atob === 'function') {
    const bin = atob(clean);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }
  return new Uint8Array(Buffer.from(clean, 'base64'));
}

async function dataUrlToPngBytes(
  dataUrl: string | undefined,
  targetWidthPx: number
): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  if (!dataUrl) return null;
  if (dataUrl.startsWith('data:image/svg+xml')) {
    try {
      const encoded = dataUrl.split(',')[1] || '';
      const svgStr = dataUrl.includes(';base64,')
        ? decodeURIComponent(escape(atob(encoded)))
        : decodeURIComponent(encoded);
      return await svgStringToPngBytes(svgStr, targetWidthPx);
    } catch {
      return null;
    }
  }
  if (dataUrl.startsWith('data:image/png')) {
    const bytes = decodeBase64ToBytes(dataUrl);
    return { bytes, width: targetWidthPx, height: Math.round(targetWidthPx * 0.65) };
  }
  if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const ratio = img.naturalWidth > 0 ? img.naturalHeight / img.naturalWidth : 0.75;
          const w = targetWidthPx;
          const h = Math.max(24, Math.round(w * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob((blob) => {
            if (!blob) {
              resolve(null);
              return;
            }
            blob
              .arrayBuffer()
              .then((buf) => resolve({ bytes: new Uint8Array(buf), width: w, height: h }))
              .catch(() => resolve(null));
          }, 'image/png');
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }
  return null;
}

function makeRunningHeaderFooter(
  profile: InstitutionProfile,
  meta: AcademicMeta,
  title: string,
  sectionKind: 'cover' | 'pre' | 'body'
): {
  headers?: ISectionOptions['headers'];
  footers?: ISectionOptions['footers'];
  titlePage?: boolean;
} {
  const { pagination } = profile;
  const shortTitle = (meta.runningHeadShort || pagination.runningHeadText || title || '')
    .toUpperCase()
    .slice(0, 50);

  const pageNumRun = () =>
    new TextRun({
      children: [PageNumber.CURRENT],
      font: profile.typography.fontFamily,
      size: ptToHalfPt(Math.max(10, profile.typography.fontSizePt - 1)),
    });

  const isTopNumber = pagination.numberPosition === 'top-right';
  const doubleSided = Boolean(pagination.doubleSided);
  const showNumberInThisSection =
    sectionKind === 'body' ||
    (sectionKind === 'cover' && pagination.coverNumbered) ||
    (sectionKind === 'pre' && pagination.preTextualNumbering !== 'none');

  const buildHeaderParagraph = (firstPage = false, isEvenPage = false) => {
    const runningRuns: TextRun[] = [];
    if (pagination.runningHeadMode === 'apa6-prefix' && shortTitle) {
      runningRuns.push(
        new TextRun({
          text: firstPage ? `Running head: ${shortTitle}` : shortTitle,
          font: profile.typography.fontFamily,
          size: ptToHalfPt(Math.max(10, profile.typography.fontSizePt - 1)),
        })
      );
    } else if (pagination.runningHeadMode === 'apa7-professional' && shortTitle) {
      runningRuns.push(
        new TextRun({
          text: shortTitle,
          font: profile.typography.fontFamily,
          size: ptToHalfPt(Math.max(10, profile.typography.fontSizePt - 1)),
        })
      );
    } else if (pagination.runningHeadMode === 'section-title' && sectionKind === 'body') {
      runningRuns.push(
        new TextRun({
          text: title.slice(0, 60),
          font: profile.typography.fontFamily,
          size: ptToHalfPt(10),
          italics: true,
        })
      );
    }

    const showNum = isTopNumber && showNumberInThisSection;
    if (runningRuns.length === 0 && !showNum) return new Paragraph({ children: [] });

    if (doubleSided && isEvenPage && showNum) {
      const runs: TextRun[] = [pageNumRun()];
      if (runningRuns.length > 0) {
        runs.push(
          new TextRun({
            text: '\t',
            font: profile.typography.fontFamily,
            size: ptToHalfPt(10),
          })
        );
        runs.push(...runningRuns);
      }
      return new Paragraph({
        alignment: AlignmentType.LEFT,
        children: runs,
      });
    }

    const runs: TextRun[] = [];
    if (runningRuns.length > 0) {
      runs.push(...runningRuns);
      if (showNum) {
        runs.push(
          new TextRun({
            text: '\t',
            font: profile.typography.fontFamily,
            size: ptToHalfPt(10),
          })
        );
      }
    }
    if (showNum) {
      runs.push(pageNumRun());
    }
    return new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: runs,
    });
  };

  const buildFooterParagraph = (isEvenPage = false) => {
    if (isTopNumber || !showNumberInThisSection) return new Paragraph({ children: [] });
    const align =
      pagination.numberPosition === 'bottom-center'
        ? AlignmentType.CENTER
        : doubleSided && isEvenPage
        ? AlignmentType.LEFT
        : AlignmentType.RIGHT;
    return new Paragraph({
      alignment: align,
      children: [pageNumRun()],
    });
  };

  return {
    titlePage:
      sectionKind === 'cover' &&
      (!pagination.coverNumbered || pagination.runningHeadMode === 'apa6-prefix'),
    headers: {
      default: new Header({ children: [buildHeaderParagraph(false, false)] }),
      ...(doubleSided
        ? { even: new Header({ children: [buildHeaderParagraph(false, true)] }) }
        : {}),
      ...(sectionKind === 'cover'
        ? {
            first: new Header({
              children: [
                pagination.coverNumbered
                  ? buildHeaderParagraph(true, false)
                  : new Paragraph({ children: [] }),
              ],
            }),
          }
        : {}),
    },
    footers: {
      default: new Footer({ children: [buildFooterParagraph(false)] }),
      ...(doubleSided
        ? { even: new Footer({ children: [buildFooterParagraph(true)] }) }
        : {}),
      ...(sectionKind === 'cover' && !pagination.coverNumbered
        ? { first: new Footer({ children: [new Paragraph({ children: [] })] }) }
        : {}),
    },
  };
}

function alignmentFromMode(mode?: TextAlignMode | null): (typeof AlignmentType)[keyof typeof AlignmentType] | undefined {
  if (mode === 'center') return AlignmentType.CENTER;
  if (mode === 'right') return AlignmentType.RIGHT;
  if (mode === 'justify') return AlignmentType.JUSTIFIED;
  if (mode === 'left') return AlignmentType.LEFT;
  return undefined;
}

function parseBlockNumAttr(
  el: Element,
  dataName: string,
  styleProp: string,
  unitSuffix: string
): number | null {
  const d = el.getAttribute(dataName);
  if (d !== null && d !== '') {
    const n = Number(d);
    if (Number.isFinite(n)) return n;
  }
  const styleVal =
    ((el as HTMLElement).style as unknown as Record<string, string> | undefined)?.[styleProp] || '';
  const rawStyleAttr = el.getAttribute('style') || '';
  const rx = unitSuffix
    ? new RegExp(`(-?[0-9]+(?:\\.[0-9]+)?)\\s*${unitSuffix}`, 'i')
    : /^(-?[0-9]+(?:\.[0-9]+)?)$/;
  if (styleVal) {
    const m = rx.exec(styleVal.trim());
    if (m && Number.isFinite(Number(m[1]))) return Number(m[1]);
  }
  if (rawStyleAttr) {
    const cssName = styleProp.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    const fullRx = unitSuffix
      ? new RegExp(`${cssName}:\\s*(-?[0-9]+(?:\\.[0-9]+)?)\\s*${unitSuffix}`, 'i')
      : new RegExp(`${cssName}:\\s*(-?[0-9]+(?:\\.[0-9]+)?)`, 'i');
    const m = fullRx.exec(rawStyleAttr);
    if (m && Number.isFinite(Number(m[1]))) return Number(m[1]);
  }
  return null;
}

function readElementPrecision(el: Element): ParagraphPrecisionProps {
  const inlineAlign = ((el as HTMLElement).style?.textAlign || '').trim();
  const attrStyle = el.getAttribute('style') || '';
  const rxAlign = /text-align:\s*(left|center|right|justify)/i.exec(attrStyle)?.[1]?.toLowerCase();
  const rawAlign = inlineAlign || rxAlign || '';
  const textAlign =
    rawAlign === 'left' || rawAlign === 'center' || rawAlign === 'right' || rawAlign === 'justify'
      ? (rawAlign as TextAlignMode)
      : null;

  return {
    textAlign,
    lineHeight: parseBlockNumAttr(el, 'data-line-height', 'lineHeight', ''),
    spaceBeforePt: parseBlockNumAttr(el, 'data-space-before', 'marginTop', 'pt'),
    spaceAfterPt: parseBlockNumAttr(el, 'data-space-after', 'marginBottom', 'pt'),
    firstLineIndentCm: parseBlockNumAttr(el, 'data-first-indent', 'textIndent', 'cm'),
    leftIndentCm: parseBlockNumAttr(el, 'data-left-indent', 'paddingLeft', 'cm'),
    rightIndentCm: parseBlockNumAttr(el, 'data-right-indent', 'paddingRight', 'cm'),
    letterSpacingEm: parseBlockNumAttr(el, 'data-letter-spacing', 'letterSpacing', 'em'),
  };
}

function emToCharSpacingTwips(em: number | null | undefined, fontSizePt: number): number | undefined {
  if (typeof em !== 'number' || !Number.isFinite(em) || Math.abs(em) < 0.0005) return undefined;
  const twips = Math.round(em * fontSizePt * 20);
  return twips !== 0 ? twips : undefined;
}

function collectInlineRunsFromHtmlNode(
  node: Node,
  profile: InstitutionProfile,
  citationStyle: CitationStyleId,
  libMap: Map<string, CslReference>,
  numericOrderMap: Map<string, number>,
  styleFlags: {
    bold?: boolean;
    italics?: boolean;
    underline?: boolean;
    strike?: boolean;
    code?: boolean;
    superScript?: boolean;
    subScript?: boolean;
    highlight?: boolean;
    sizePt?: number;
    fontFamily?: string;
    letterSpacingEm?: number | null;
    crossRefMap?: { fig: Map<string, number>; tbl: Map<string, number> };
  } = {}
): (TextRun | DocxMath)[] {
  const runs: (TextRun | DocxMath)[] = [];
  const baseFont = styleFlags.code
    ? 'Courier New'
    : styleFlags.fontFamily || profile.typography.fontFamily;
  const effectivePt = styleFlags.sizePt ?? profile.typography.fontSizePt;
  const baseSize = ptToHalfPt(effectivePt);
  const charSpacing = styleFlags.code ? undefined : emToCharSpacingTwips(styleFlags.letterSpacingEm, effectivePt);

  if (node.nodeType === 3) {
    const txt = node.textContent || '';
    if (txt) {
      runs.push(
        new TextRun({
          text: txt,
          font: baseFont,
          size: baseSize,
          ...(charSpacing !== undefined ? { characterSpacing: charSpacing } : {}),
          bold: styleFlags.bold,
          italics: styleFlags.italics,
          underline: styleFlags.underline ? {} : undefined,
          strike: styleFlags.strike,
          superScript: styleFlags.superScript,
          subScript: styleFlags.subScript,
          highlight: styleFlags.highlight ? 'yellow' : undefined,
        })
      );
    }
    return runs;
  }

  if (node.nodeType !== 1) return runs;
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (tag === 'br') {
    runs.push(new TextRun({ break: 1 }));
    return runs;
  }

  if (tag === 'span' && el.getAttribute('data-type') === 'cross-ref') {
    const tType = el.getAttribute('data-target-type') === 'table' ? 'table' : 'figure';
    const tId = el.getAttribute('data-target-id') || '';
    const num =
      tType === 'table'
        ? styleFlags.crossRefMap?.tbl.get(tId)
        : styleFlags.crossRefMap?.fig.get(tId);
    const label = num
      ? `${tType === 'table' ? 'Tabela' : 'Figura'} ${num}`
      : el.textContent || `${tType === 'table' ? 'Tabela' : 'Figura'} (${tId})`;
    runs.push(
      new TextRun({
        text: label,
        font: baseFont,
        size: baseSize,
        bold: styleFlags.bold,
        italics: styleFlags.italics,
      })
    );
    return runs;
  }

  if (tag === 'span' && el.getAttribute('data-type') === 'equation') {
    const latex = el.getAttribute('data-latex') || '';
    const omml = buildDocxMathFromLatex(latex);
    if (omml) {
      runs.push(omml);
      return runs;
    }
    runs.push(
      new TextRun({
        text: latex || el.textContent || '',
        font: 'Cambria Math',
        size: baseSize,
      })
    );
    return runs;
  }

  if (tag === 'span' && el.getAttribute('data-type') === 'citation') {
    const key = el.getAttribute('data-cite-key') || '';
    const mode = (el.getAttribute('data-mode') as 'parenthetical' | 'narrative') || 'parenthetical';
    const locator = el.getAttribute('data-locator') || '';
    const ref = libMap.get(key);
    const text = ref
      ? formatInlineCitation(ref, {
          style: citationStyle,
          mode,
          locator,
          numericIndex: numericOrderMap.get(key) || 1,
        })
      : el.textContent || `(@${key})`;
    runs.push(
      new TextRun({
        text,
        font: baseFont,
        size: baseSize,
        bold: styleFlags.bold,
        italics: styleFlags.italics,
      })
    );
    return runs;
  }

  if (tag === 'sup' && el.getAttribute('data-type') === 'footnote' && footnoteSink) {
    const note = (el.getAttribute('data-note') || el.getAttribute('title') || '').trim();
    const id = footnoteSink.push(note || '(sem texto)');
    runs.push(new FootnoteReferenceRun(id));
    return runs;
  }

  if (tag === 'sup' && el.getAttribute('data-type') === 'footnote') {
    const idx = el.getAttribute('data-index') || '*';
    runs.push(
      new TextRun({
        text: `[${idx}]`,
        font: baseFont,
        size: baseSize,
        superScript: true,
      })
    );
    return runs;
  }

  const dfAttr = el.getAttribute('data-font-size');
  const styleFsMatch = /^([0-9]+(?:\.[0-9]+)?)\s*pt$/i.exec((el.style?.fontSize || '').trim());
  const parsedSpanPt = Number(dfAttr || styleFsMatch?.[1]);
  const hasExplicitSpanPt = Number.isFinite(parsedSpanPt) && parsedSpanPt >= 6 && parsedSpanPt <= 96;

  const isCustomChip = !!el.getAttribute('data-type');
  const ffAttr = !isCustomChip ? (el.getAttribute('data-font-family') || '').trim() : '';
  const styleFf = !isCustomChip
    ? (el.style?.fontFamily || '').split(',')[0]?.trim().replace(/^["']|["']$/g, '') || ''
    : '';
  const parsedFontFamily = ffAttr || styleFf || undefined;

  const nextFlags = {
    ...styleFlags,
    bold: styleFlags.bold || tag === 'strong' || tag === 'b',
    italics: styleFlags.italics || tag === 'em' || tag === 'i',
    underline: styleFlags.underline || tag === 'u',
    strike: styleFlags.strike || tag === 'del' || tag === 's' || tag === 'strike',
    code: styleFlags.code || tag === 'code',
    superScript: styleFlags.superScript || (tag === 'sup' && el.getAttribute('data-type') !== 'footnote'),
    subScript: styleFlags.subScript || tag === 'sub',
    highlight: styleFlags.highlight || tag === 'mark',
    sizePt: hasExplicitSpanPt ? parsedSpanPt : styleFlags.sizePt,
    fontFamily: parsedFontFamily || styleFlags.fontFamily,
  };

  el.childNodes.forEach((child) => {
    runs.push(
      ...collectInlineRunsFromHtmlNode(child, profile, citationStyle, libMap, numericOrderMap, nextFlags)
    );
  });
  return runs;
}

export async function exportDocxViaAst(params: DocxExportParams): Promise<Uint8Array> {
  footnoteSink = [];
  try {
    return await buildDocxViaAst(params);
  } finally {
    footnoteSink = null;
  }
}

async function buildDocxViaAst(params: DocxExportParams): Promise<Uint8Array> {
  const { title, author, docHtml, profile, meta, modeId, citationStyle, citations } = params;
  const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === modeId);
  const isAcademic = !!modeDef?.isAcademic;

  const pageSizeTwips =
    profile.page.size === 'A4'
      ? { width: 11906, height: 16838 }
      : { width: 12240, height: 15840 };

  const pageMargins = {
    top: cmToTwips(profile.page.marginTopCm),
    bottom: cmToTwips(profile.page.marginBottomCm),
    left: cmToTwips(profile.page.marginLeftCm),
    right: cmToTwips(profile.page.marginRightCm),
  };
  const pageContentHeightTwips = Math.max(
    6000,
    pageSizeTwips.height - pageMargins.top - pageMargins.bottom - 240
  );
  const pageContentWidthTwips = Math.max(
    4000,
    pageSizeTwips.width - pageMargins.left - pageMargins.right
  );

  const libMap = new Map(citations.map((c) => [c.citeKey, c]));
  const citedKeysOrder = extractCitedKeysFromHtml(docHtml);
  const numericOrderMap = new Map<string, number>();
  let numSeq = 1;
  citedKeysOrder.forEach((k) => {
    if (!numericOrderMap.has(k)) numericOrderMap.set(k, numSeq++);
  });

  const preIndices = extractDocumentIndices(docHtml);
  const tocPlaceholderMarker = '__SCRIPTORIUM_TOC_FIELD__';
  let hasInjectedTocPlaceholder = false;
  const collectedTocEntries: Array<{
    index: number;
    level: number;
    title: string;
    numberLabel?: string;
    approxCharsBefore: number;
    bookmarkName: string;
  }> = [];
  let preTextualEstimatedSheetCount = 0;
  const coverCountsTowardNumbering =
    profile.cover.enabled &&
    isAcademic &&
    (profile.pagination.coverNumbered || profile.pagination.preTextualNumbering !== 'none');

  const doubleSided = Boolean(profile.pagination.doubleSided);
  const bodyOddBreakIndices = new Set<number>();
  const sections: ISectionOptions[] = [];

  // -------------------------------------------------------------------------
  // Section 1: Cover & Insignias (when cover.enabled)
  // -------------------------------------------------------------------------
  if (profile.cover.enabled && isAcademic) {
    const coverChildren: (Paragraph | Table)[] = [];
    const insigCfg = resolveInsigniaConfig(profile.cover);
    const headerCfg = resolveCoverHeaderConfig(profile, meta);
    const countryPx = cmToPx(insigCfg.countryHeightCm);
    const instPx = cmToPx(insigCfg.institutionHeightCm);
    const countryImg = await dataUrlToPngBytes(profile.cover.countryInsigniaDataUrl, countryPx);
    const instImg = await dataUrlToPngBytes(profile.cover.institutionInsigniaDataUrl, instPx);
    const docxHeaderAlign =
      headerCfg.align === 'left'
        ? AlignmentType.LEFT
        : headerCfg.align === 'right'
        ? AlignmentType.RIGHT
        : AlignmentType.CENTER;
    const formatHeaderText = (txt: string) => (headerCfg.uppercase ? txt.toUpperCase() : txt);
    const noneBorderInsig = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const noBordersTable = {
      top: noneBorderInsig,
      bottom: noneBorderInsig,
      left: noneBorderInsig,
      right: noneBorderInsig,
      insideHorizontal: noneBorderInsig,
      insideVertical: noneBorderInsig,
    };

    if (headerCfg.topOffsetCm > 0) {
      coverChildren.push(
        new Paragraph({
          spacing: { before: cmToTwips(headerCfg.topOffsetCm), after: 0 },
          children: [],
        })
      );
    }

    const buildHeaderLineParagraphs = (alignment: (typeof AlignmentType)[keyof typeof AlignmentType]) =>
      headerCfg.lines.map(
        (line, idx) =>
          new Paragraph({
            alignment,
            spacing: {
              before: idx === 0 ? cmToTwips(profile.cover.upperGapCm || 0.2) : 0,
              after: 60,
              line: Math.round(headerCfg.lineSpacing * 240),
            },
            children: [
              new TextRun({
                text: formatHeaderText(line),
                bold: idx === 0,
                font: profile.typography.fontFamily,
                size: ptToHalfPt(headerCfg.fontSizePt),
              }),
            ],
          })
      );

    if (countryImg || instImg) {
      if (profile.cover.insigniaLayout === 'national-center-inst-left') {
        if (countryImg) {
          coverChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: cmToTwips(insigCfg.gapCm) },
              children: [
                new ImageRun({
                  data: countryImg.bytes,
                  transformation: { width: countryImg.width, height: countryImg.height },
                  type: 'png',
                }),
              ],
            })
          );
        }
        coverChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: noBordersTable,
            rows: [
              new TableRow({
                children: [
                  ...(instImg
                    ? [
                        new TableCell({
                          width: { size: 22, type: WidthType.PERCENTAGE },
                          verticalAlign: VerticalAlign.CENTER,
                          children: [
                            new Paragraph({
                              alignment: AlignmentType.LEFT,
                              children: [
                                new ImageRun({
                                  data: instImg.bytes,
                                  transformation: { width: instImg.width, height: instImg.height },
                                  type: 'png',
                                }),
                              ],
                            }),
                          ],
                        }),
                      ]
                    : []),
                  new TableCell({
                    width: { size: instImg ? 78 : 100, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    children:
                      headerCfg.lines.length > 0
                        ? buildHeaderLineParagraphs(docxHeaderAlign)
                        : [new Paragraph({ children: [] })],
                  }),
                ],
              }),
            ],
          })
        );
      } else if (profile.cover.insigniaLayout === 'split-top' && countryImg && instImg) {
        coverChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: noBordersTable,
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.LEFT,
                        children: [
                          new ImageRun({
                            data: countryImg.bytes,
                            transformation: { width: countryImg.width, height: countryImg.height },
                            type: 'png',
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [
                          new ImageRun({
                            data: instImg.bytes,
                            transformation: { width: instImg.width, height: instImg.height },
                            type: 'png',
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
        );
      } else if (profile.cover.insigniaLayout === 'left-header') {
        const chosen = instImg || countryImg!;
        coverChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: noBordersTable,
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 22, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.LEFT,
                        children: [
                          new ImageRun({
                            data: chosen.bytes,
                            transformation: { width: chosen.width, height: chosen.height },
                            type: 'png',
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 78, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    children:
                      headerCfg.lines.length > 0
                        ? buildHeaderLineParagraphs(docxHeaderAlign)
                        : [new Paragraph({ children: [] })],
                  }),
                ],
              }),
            ],
          })
        );
      } else {
        // stacked-center
        if (countryImg) {
          coverChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: cmToTwips(insigCfg.gapCm) },
              children: [
                new ImageRun({
                  data: countryImg.bytes,
                  transformation: { width: countryImg.width, height: countryImg.height },
                  type: 'png',
                }),
              ],
            })
          );
        }
        if (instImg) {
          coverChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: cmToTwips(insigCfg.gapCm) },
              children: [
                new ImageRun({
                  data: instImg.bytes,
                  transformation: { width: instImg.width, height: instImg.height },
                  type: 'png',
                }),
              ],
            })
          );
        }
      }
    }

    if (
      profile.cover.insigniaLayout !== 'left-header' &&
      profile.cover.insigniaLayout !== 'national-center-inst-left' &&
      headerCfg.lines.length > 0
    ) {
      coverChildren.push(...buildHeaderLineParagraphs(docxHeaderAlign));
    }

    // Title block
    const coverTitlePt = profile.typography.coverTitleSizePt ?? profile.typography.fontSizePt + 2;
    coverChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: {
          before: cmToTwips(profile.cover.titleGapCm || 1.6),
          after: 240,
          line: Math.round(profile.typography.lineSpacing * 240),
        },
        children: [
          new TextRun({
            text: title || 'Título do Trabalho Académico',
            bold: true,
            font: profile.typography.headingFontFamily,
            color: '000000',
            size: ptToHalfPt(coverTitlePt),
          }),
        ],
      })
    );

    // Author, Advisor & Course Info
    if (headerCfg.showAuthorOnCover) {
      coverChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 140, line: Math.round(profile.typography.lineSpacing * 240) },
          children: [
            new TextRun({
              text: resolveCoverAuthorDisplay(author, 'Autor do Trabalho'),
              font: profile.typography.fontFamily,
              size: ptToHalfPt(headerCfg.authorFontSizePt),
            }),
          ],
        })
      );
    }

    const infoLines = [
      meta.courseCode && meta.course ? `${meta.courseCode}: ${meta.course}` : meta.course,
      meta.advisor ? `Orientação: ${meta.advisor}` : '',
      meta.coAdvisor ? `Coorientação: ${meta.coAdvisor}` : '',
      meta.dueDate || '',
    ].filter(Boolean);

    infoLines.forEach((line) => {
      coverChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 120, line: Math.round(profile.typography.lineSpacing * 240) },
          children: [
            new TextRun({
              text: line,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        })
      );
    });

    if (profile.standardFamily === 'apa7' && meta.authorNote) {
      coverChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 120 },
          children: [
            new TextRun({
              text: 'Nota do Autor',
              bold: true,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: meta.authorNote,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        })
      );
    }

    const coverBottomParagraph = new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 0 },
      children: [
        new TextRun({
          text: [meta.city, meta.country, meta.year].filter(Boolean).join(' · '),
          font: profile.typography.fontFamily,
          size: ptToHalfPt(profile.typography.fontSizePt),
        }),
      ],
    });

    const noneBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const coverLayoutTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: noneBorder,
        bottom: noneBorder,
        left: noneBorder,
        right: noneBorder,
        insideHorizontal: noneBorder,
        insideVertical: noneBorder,
      },
      rows: [
        new TableRow({
          height: {
            value: Math.max(4000, pageContentHeightTwips - 900),
            rule: HeightRule.ATLEAST,
          },
          children: [
            new TableCell({
              verticalAlign: VerticalAlign.TOP,
              margins: { top: 0, bottom: 0, left: 0, right: 0 },
              children: coverChildren,
            }),
          ],
        }),
        new TableRow({
          height: { value: 700, rule: HeightRule.ATLEAST },
          children: [
            new TableCell({
              verticalAlign: VerticalAlign.BOTTOM,
              margins: { top: 0, bottom: 0, left: 0, right: 0 },
              children: [coverBottomParagraph],
            }),
          ],
        }),
      ],
    });

    const coverHF = makeRunningHeaderFooter(profile, meta, title, 'cover');
    sections.push({
      properties: {
        page: {
          size: pageSizeTwips,
          margin: pageMargins,
          pageNumbers: {
            start: 1,
            formatType: NumberFormat.DECIMAL,
          },
        },
        titlePage: coverHF.titlePage,
      },
      headers: coverHF.headers,
      footers: coverHF.footers,
      children: [coverLayoutTable],
    });
  }

  // -------------------------------------------------------------------------
  // Section 2: Pre-textual pages (Folha de Rosto, Aprovação, Resumo, Abstract, TOC, Lists)
  // -------------------------------------------------------------------------
  const sortedAcronyms = normalizeAcronymList(meta.acronyms);
  const sortedSymbols = normalizeSymbolList(meta.symbols);
  const hasSpine = Boolean(profile.cover.includeSpine);
  const hasErrata = Boolean((meta.errata || '').trim());
  const hasDedication = Boolean((meta.dedication || '').trim());
  const hasAcknowledgments = Boolean((meta.acknowledgments || '').trim());
  const hasEpigraph = Boolean((meta.epigraph || '').trim());
  const hasAcronymsList = Boolean(profile.cover.includeListOfAcronyms && sortedAcronyms.length > 0);
  const hasSymbolsList = Boolean(profile.cover.includeListOfSymbols && sortedSymbols.length > 0);

  const hasTitlePage = resolveIncludeTitlePage(profile.cover);
  if (
    isAcademic &&
    (hasSpine ||
      hasErrata ||
      hasTitlePage ||
      profile.cover.includeApprovalSheet ||
      hasDedication ||
      hasAcknowledgments ||
      hasEpigraph ||
      profile.cover.includeAbstract ||
      profile.cover.includeToc ||
      (profile.cover.includeListOfFigures && preIndices.figures.length > 0) ||
      (profile.cover.includeListOfTables && preIndices.tables.length > 0) ||
      hasAcronymsList ||
      hasSymbolsList)
  ) {
    const preGroups: (Paragraph | Table | TableOfContents)[][] = [];
    const contentWidthTwips = pageContentWidthTwips;

    if (hasSpine) {
      const spineLine = [author || 'Autor(a)', title || 'Título do Trabalho', meta.year || '']
        .filter(Boolean)
        .join('  ·  ');
      preGroups.push([
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 360 },
          children: [
            new TextRun({
              text: profile.headings.h1Uppercase
                ? 'LOMBADA (ABNT NBR 12225)'
                : 'Lombada (ABNT NBR 12225)',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt + 1),
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 240 },
          border: {
            top: { style: BorderStyle.DASHED, size: 6, color: '64748B' },
            bottom: { style: BorderStyle.DASHED, size: 6, color: '64748B' },
            left: { style: BorderStyle.DASHED, size: 6, color: '64748B' },
            right: { style: BorderStyle.DASHED, size: 6, color: '64748B' },
          },
          children: [
            new TextRun({
              text: spineLine,
              bold: true,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: `${meta.institution || ''}${meta.year ? ` — ${meta.year}` : ''}`,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(Math.max(9, profile.typography.fontSizePt - 2)),
              color: '475569',
            }),
          ],
        }),
      ]);
    }

    if (hasTitlePage) {
      const noteLayout = resolveTitlePageNoteLayout(profile);
      const noteText = buildTitlePageNoteText(meta);
      const noteSideMarginTwips =
        noteLayout.align === 'center'
          ? Math.max(0, Math.round((contentWidthTwips * (100 - noteLayout.widthPct)) / 200))
          : 0;
      const noteIndent =
        noteLayout.align === 'right'
          ? { left: cmToTwips(noteLayout.indentCm), right: 0 }
          : noteLayout.align === 'center'
          ? { left: noteSideMarginTwips, right: noteSideMarginTwips }
          : {
              left: cmToTwips(noteLayout.indentCm),
              right: Math.max(0, Math.round((contentWidthTwips * (100 - noteLayout.widthPct)) / 100)),
            };
      const noteAlignment =
        noteLayout.align === 'center'
          ? AlignmentType.CENTER
          : noteLayout.align === 'left'
          ? AlignmentType.LEFT
          : AlignmentType.JUSTIFIED;

      const folhaTopChildren: Paragraph[] = [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 640 },
          children: [
            new TextRun({
              text: author || 'Autor(a) do Trabalho',
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: cmToTwips(2.0), after: 540 },
          children: [
            new TextRun({
              text: title || 'Título do Trabalho Académico',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.coverTitleSizePt ?? profile.typography.fontSizePt + 2),
            }),
          ],
        }),
        new Paragraph({
          alignment: noteAlignment,
          indent: noteIndent,
          spacing: { after: 360, line: Math.round(noteLayout.lineSpacing * 240) },
          children: [
            new TextRun({
              text: noteText,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(noteLayout.fontSizePt),
            }),
          ],
        }),
      ];

      const folhaBottomChildren: Paragraph[] = [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: profile.cover.includeCatalogCardSpace ? 240 : 0 },
          children: [
            new TextRun({
              text: [meta.city, meta.country, meta.year].filter(Boolean).join(' · '),
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        }),
      ];
      if (profile.cover.includeCatalogCardSpace) {
        folhaBottomChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            border: {
              top: { style: BorderStyle.SINGLE, size: 4, color: '888888', space: 6 },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: '888888', space: 6 },
              left: { style: BorderStyle.SINGLE, size: 4, color: '888888', space: 8 },
              right: { style: BorderStyle.SINGLE, size: 4, color: '888888', space: 8 },
            },
            spacing: { before: 120, after: 0 },
            children: [
              new TextRun({
                text: 'FICHA CATALOGRÁFICA (CIP)\n',
                bold: true,
                font: profile.typography.fontFamily,
                size: ptToHalfPt(9),
              }),
              new TextRun({
                text: `${author || 'Autor'}. ${title || 'Título do trabalho'} / ${author || 'Autor'}. — ${[meta.city, meta.year].filter(Boolean).join(', ')}. ${meta.institution || ''}.`,
                font: profile.typography.fontFamily,
                size: ptToHalfPt(9),
              }),
            ],
          })
        );
      }

      const noneBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
      preGroups.push([
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: noneBorder,
            bottom: noneBorder,
            left: noneBorder,
            right: noneBorder,
            insideHorizontal: noneBorder,
            insideVertical: noneBorder,
          },
          rows: [
            new TableRow({
              height: {
                value: Math.max(4000, pageContentHeightTwips - (profile.cover.includeCatalogCardSpace ? 2000 : 900)),
                rule: HeightRule.ATLEAST,
              },
              children: [
                new TableCell({
                  verticalAlign: VerticalAlign.TOP,
                  margins: { top: 0, bottom: 0, left: 0, right: 0 },
                  children: folhaTopChildren,
                }),
              ],
            }),
            new TableRow({
              height: {
                value: profile.cover.includeCatalogCardSpace ? 1700 : 700,
                rule: HeightRule.ATLEAST,
              },
              children: [
                new TableCell({
                  verticalAlign: VerticalAlign.BOTTOM,
                  margins: { top: 0, bottom: 0, left: 0, right: 0 },
                  children: folhaBottomChildren,
                }),
              ],
            }),
          ],
        }),
      ]);
    }

    if (hasErrata) {
      const errataLines = (meta.errata || '')
        .trim()
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean);
      const errataRef = `${author || 'Autor'}. ${title || 'Título do trabalho'}. ${[meta.city, meta.year].filter(Boolean).join(', ')}.`;
      preGroups.push([
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 240 },
          children: [
            new TextRun({
              text: profile.headings.h1Uppercase ? 'ERRATA' : 'Errata',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt + 1),
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 200 },
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
          },
          children: [
            new TextRun({
              text: errataRef,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(Math.max(9, profile.typography.fontSizePt - 1)),
              color: '475569',
            }),
          ],
        }),
        ...errataLines.map(
          (line) =>
            new Paragraph({
              spacing: { after: 120, line: Math.round(profile.typography.lineSpacing * 240) },
              children: [
                new TextRun({
                  text: line,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
              ],
            })
        ),
      ]);
    }

    if (profile.cover.includeApprovalSheet) {
      preGroups.push([
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 360 },
          children: [
            new TextRun({
              text: 'FOLHA DE APROVAÇÃO',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt + 1),
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 480 },
          children: [
            new TextRun({
              text: `${author || 'Autor'} — "${title}". Trabalho submetido à ${meta.institution || 'Instituição'} como requisito parcial no âmbito de ${meta.course || 'Programa Académico'}.`,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 420, after: 480 },
          children: [
            new TextRun({
              text: '____________________________________________________\nJúri / Orientador(a)',
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        }),
      ]);
    }

    if (hasDedication) {
      const dedLines = (meta.dedication || '')
        .trim()
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean);
      preGroups.push(
        dedLines.map(
          (line, idx) =>
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              indent: { left: cmToTwips(7.5) },
              spacing: {
                before: idx === 0 ? cmToTwips(16.0) : 0,
                after: 120,
                line: Math.round(profile.typography.lineSpacing * 240),
              },
              children: [
                new TextRun({
                  text: line,
                  italics: true,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
              ],
            })
        )
      );
    }

    if (hasAcknowledgments) {
      const ackLines = (meta.acknowledgments || '')
        .trim()
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean);
      preGroups.push([
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 240 },
          children: [
            new TextRun({
              text: profile.headings.h1Uppercase ? 'AGRADECIMENTOS' : 'Agradecimentos',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt + 1),
            }),
          ],
        }),
        ...ackLines.map(
          (line) =>
            new Paragraph({
              alignment: AlignmentType.JUSTIFIED,
              indent: { firstLine: cmToTwips(profile.typography.firstLineIndentCm || 1.25) },
              spacing: {
                line: Math.round(profile.typography.lineSpacing * 240),
                after: 120,
              },
              children: [
                new TextRun({
                  text: line,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
              ],
            })
        ),
      ]);
    }

    if (hasEpigraph) {
      const epiLines = (meta.epigraph || '')
        .trim()
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean);
      preGroups.push(
        epiLines.map(
          (line, idx) =>
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              indent: { left: cmToTwips(7.5) },
              spacing: {
                before: idx === 0 ? cmToTwips(16.0) : 0,
                after: 120,
                line: Math.round(profile.typography.lineSpacing * 240),
              },
              children: [
                new TextRun({
                  text: line,
                  italics: true,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
              ],
            })
        )
      );
    }

    if (profile.cover.includeAbstract && meta.abstractPt) {
      const resumoGroup: Paragraph[] = [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: profile.headings.h1Uppercase ? 'RESUMO' : 'Resumo',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: {
            line: Math.round(profile.typography.lineSpacing * 240),
            after: 180,
          },
          children: [
            new TextRun({
              text: meta.abstractPt,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        }),
      ];
      if (meta.keywords.length > 0) {
        resumoGroup.push(
          new Paragraph({
            spacing: { after: 300 },
            children: [
              new TextRun({
                text: 'Palavras-chave: ',
                bold: true,
                italics: profile.standardFamily.startsWith('apa'),
                font: profile.typography.fontFamily,
                size: ptToHalfPt(profile.typography.fontSizePt),
              }),
              new TextRun({
                text: meta.keywords.join('; '),
                font: profile.typography.fontFamily,
                size: ptToHalfPt(profile.typography.fontSizePt),
              }),
            ],
          })
        );
      }
      preGroups.push(resumoGroup);
    }

    if (profile.cover.includeAbstract && meta.abstractEn) {
      preGroups.push([
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: profile.headings.h1Uppercase ? 'ABSTRACT' : 'Abstract',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { line: Math.round(profile.typography.lineSpacing * 240), after: 240 },
          children: [
            new TextRun({
              text: meta.abstractEn,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        }),
      ]);
    }

    if (profile.cover.includeListOfFigures && preIndices.figures.length > 0) {
      preGroups.push([
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: profile.headings.h1Uppercase ? 'LISTA DE FIGURAS' : 'Lista de Figuras',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt + 1),
            }),
          ],
        }),
        ...preIndices.figures.map(
          (fig) =>
            new Paragraph({
              spacing: { after: 80 },
              tabStops: [
                {
                  type: TabStopType.RIGHT,
                  position: contentWidthTwips,
                  leader: LeaderType.DOT,
                },
              ],
              children: [
                new TextRun({
                  text: `Figura ${fig.index} — ${fig.caption}`,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
                new TextRun({
                  children: [new Tab()],
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
                new PageReference(`fig_${fig.index}`),
              ],
            })
        ),
      ]);
    }

    if (profile.cover.includeListOfTables && preIndices.tables.length > 0) {
      preGroups.push([
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: profile.headings.h1Uppercase ? 'LISTA DE TABELAS' : 'Lista de Tabelas',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt + 1),
            }),
          ],
        }),
        ...preIndices.tables.map(
          (tbl) =>
            new Paragraph({
              spacing: { after: 80 },
              tabStops: [
                {
                  type: TabStopType.RIGHT,
                  position: contentWidthTwips,
                  leader: LeaderType.DOT,
                },
              ],
              children: [
                new TextRun({
                  text: `Tabela ${tbl.index} — ${tbl.caption}`,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
                new TextRun({
                  children: [new Tab()],
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
                new PageReference(`tbl_${tbl.index}`),
              ],
            })
        ),
      ]);
    }

    if (hasAcronymsList) {
      preGroups.push([
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: profile.headings.h1Uppercase
                ? 'LISTA DE ABREVIATURAS E SIGLAS'
                : 'Lista de Abreviaturas e Siglas',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt + 1),
            }),
          ],
        }),
        ...sortedAcronyms.map(
          (item) =>
            new Paragraph({
              spacing: { after: 80 },
              tabStops: [
                {
                  type: TabStopType.LEFT,
                  position: cmToTwips(3.2),
                },
              ],
              children: [
                new TextRun({
                  text: item.acronym,
                  bold: true,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
                new TextRun({
                  children: [new Tab()],
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
                new TextRun({
                  text: item.expansion || '—',
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
              ],
            })
        ),
      ]);
    }

    if (hasSymbolsList) {
      preGroups.push([
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 240 },
          children: [
            new TextRun({
              text: profile.headings.h1Uppercase ? 'LISTA DE SÍMBOLOS' : 'Lista de Símbolos',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt + 1),
            }),
          ],
        }),
        ...sortedSymbols.map(
          (item) =>
            new Paragraph({
              spacing: { after: 80 },
              tabStops: [
                {
                  type: TabStopType.LEFT,
                  position: cmToTwips(2.5),
                },
              ],
              children: [
                new TextRun({
                  text: item.symbol,
                  bold: true,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
                new TextRun({
                  children: [new Tab()],
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
                new TextRun({
                  text: item.description || '—',
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
              ],
            })
        ),
      ]);
    }

    if (profile.cover.includeToc) {
      const tocHeadingText = resolveTocLabel(profile);
      hasInjectedTocPlaceholder = true;
      preGroups.push([
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: tocHeadingText,
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt + 1),
            }),
          ],
        }),
        preIndices.toc.length > 0
          ? new Paragraph({
              children: [new TextRun({ text: tocPlaceholderMarker })],
            })
          : new TableOfContents(tocHeadingText, {
              hyperlink: true,
              headingStyleRange: '1-3',
            }),
      ]);
    }

    const preChildren: (Paragraph | Table | TableOfContents)[] = [];
    preGroups.forEach((group, idx) => {
      if (idx > 0) {
        preChildren.push(new Paragraph({ children: [new PageBreak()] }));
      }
      preChildren.push(...group);
    });

    if (preChildren.length > 0) {
      const extraTocSheets = profile.cover.includeToc
        ? Math.max(0, Math.ceil(preIndices.toc.length / 26) - 1)
        : 0;
      const extraFigSheets =
        profile.cover.includeListOfFigures && preIndices.figures.length > 0
          ? Math.max(0, Math.ceil(preIndices.figures.length / 28) - 1)
          : 0;
      const extraTblSheets =
        profile.cover.includeListOfTables && preIndices.tables.length > 0
          ? Math.max(0, Math.ceil(preIndices.tables.length / 28) - 1)
          : 0;
      const extraAcrSheets = hasAcronymsList
        ? Math.max(0, Math.ceil(sortedAcronyms.length / 28) - 1)
        : 0;
      const extraSymSheets = hasSymbolsList
        ? Math.max(0, Math.ceil(sortedSymbols.length / 28) - 1)
        : 0;
      preTextualEstimatedSheetCount =
        preGroups.length +
        extraTocSheets +
        extraFigSheets +
        extraTblSheets +
        extraAcrSheets +
        extraSymSheets;
      const preHF = makeRunningHeaderFooter(profile, meta, title, 'pre');
      sections.push({
        properties: {
          type: doubleSided ? SectionType.ODD_PAGE : SectionType.NEXT_PAGE,
          page: {
            size: pageSizeTwips,
            margin: pageMargins,
            pageNumbers: {
              start: coverCountsTowardNumbering ? 2 : 1,
              formatType:
                profile.pagination.preTextualNumbering === 'roman-lower'
                  ? NumberFormat.LOWER_ROMAN
                  : NumberFormat.DECIMAL,
            },
          },
        },
        headers: preHF.headers,
        footers: preHF.footers,
        children: preChildren,
      });
    }
  }

  // -------------------------------------------------------------------------
  // Section 3: Main Body + Equations + Charts + References
  // -------------------------------------------------------------------------
  const isAbnt =
    profile.standardFamily === 'abnt2024' || profile.standardFamily === 'abnt2011';
  const bodyChildren: (Paragraph | Table)[] = [];
  const docDom =
    typeof DOMParser !== 'undefined'
      ? new DOMParser().parseFromString(`<div>${docHtml}</div>`, 'text/html')
      : null;
  const root = docDom?.body?.firstElementChild;

  const counters = [0, 0, 0, 0, 0, 0];
  const headingMap: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
    1: HeadingLevel.HEADING_1,
    2: HeadingLevel.HEADING_2,
    3: HeadingLevel.HEADING_3,
    4: HeadingLevel.HEADING_4,
    5: HeadingLevel.HEADING_5,
    6: HeadingLevel.HEADING_6,
  };

  const crossRefMap = {
    fig: new Map(preIndices.figures.map((f) => [f.id, f.index])),
    tbl: new Map(preIndices.tables.map((t) => [t.id, t.index])),
  };
  let figCounter = 0;
  let tblCounter = 0;
  let tocBookmarkCounter = 0;
  let accumulatedBodyChars = 0;

  const citedUnique = Array.from(new Set(citedKeysOrder));
  const refsToInclude =
    citedUnique.length > 0
      ? sortBibliography(
          citedUnique.map((k) => libMap.get(k)).filter((x): x is CslReference => !!x),
          citationStyle,
          citedKeysOrder
        )
      : isAcademic
      ? sortBibliography(citations, citationStyle, citedKeysOrder)
      : [];
  const hasGeneratedBibliography = refsToInclude.length > 0;
  let hasExistingReferencesSection = false;
  const manualRefParagraphs: string[] = [];
  let refSectionEndElIdx: number | null = null;
  let bodyRefInsertPos: number | null = null;

  if (root) {
    const childNodes = Array.from(root.children);
    const childDescriptors = childNodes.map((child) => {
      const tagName = child.tagName.toUpperCase();
      const isPageBreak =
        (tagName === 'DIV' || tagName === 'HR') &&
        (child.getAttribute('data-type') === 'page-break' ||
          child.getAttribute('data-page-break') === 'true' ||
          child.classList?.contains('page-break-marker'));
      return {
        tagName,
        text: (child.textContent || '').trim(),
        isPageBreak,
      };
    });
    const sectionPlan = analyzeDocumentSectionStructure(childDescriptors);
    const omitDocTitle = isAcademic && shouldOmitDocumentTitleInBody(sectionPlan, profile);
    hasExistingReferencesSection = Array.from(sectionPlan.referencesHeadingIndices).some(
      (idx) => !sectionPlan.trailingPlaceholderRefIndices.has(idx)
    );

    if (hasExistingReferencesSection) {
      let insideRefSection = false;
      let refHeadingLvl = 1;
      for (let i = 0; i < childNodes.length; i++) {
        if (sectionPlan.trailingPlaceholderRefIndices.has(i)) continue;
        const node = childNodes[i];
        const hMatch = /^h([1-6])$/i.exec(node.tagName);
        if (sectionPlan.referencesHeadingIndices.has(i)) {
          insideRefSection = true;
          refHeadingLvl = hMatch ? Number(hMatch[1]) : 1;
          refSectionEndElIdx = i;
          continue;
        }
        if (insideRefSection) {
          if (hMatch && Number(hMatch[1]) <= refHeadingLvl) {
            insideRefSection = false;
            continue;
          }
          refSectionEndElIdx = i;
          const rawTxt = (node.textContent || '').trim();
          if (rawTxt && !isPlaceholderReferenceBodyText(rawTxt)) {
            manualRefParagraphs.push(rawTxt);
          }
        }
      }
    }

    let prevWasHeading = false;
    for (let elIdx = 0; elIdx < childNodes.length; elIdx++) {
      if (refSectionEndElIdx !== null && elIdx > refSectionEndElIdx && bodyRefInsertPos === null) {
        bodyRefInsertPos = bodyChildren.length;
      }
      const el = childNodes[elIdx];
      const tag = el.tagName.toLowerCase();
      if (!/^h[1-6]$/.test(tag) && tag !== 'blockquote') {
        accumulatedBodyChars += (el.textContent || '').trim().length;
      }

      if (omitDocTitle && elIdx === sectionPlan.documentTitleBlockIndex) {
        if (refSectionEndElIdx === elIdx) bodyRefInsertPos = bodyChildren.length;
        continue;
      }

      if (
        hasGeneratedBibliography &&
        (sectionPlan.trailingPlaceholderRefIndices.has(elIdx) ||
          (hasExistingReferencesSection &&
            refSectionEndElIdx !== null &&
            elIdx <= refSectionEndElIdx &&
            isPlaceholderReferenceBodyText(el.textContent || '')))
      ) {
        if (refSectionEndElIdx === elIdx) bodyRefInsertPos = bodyChildren.length;
        continue;
      }

      if (childDescriptors[elIdx].isPageBreak) {
        prevWasHeading = false;
        bodyChildren.push(new Paragraph({ children: [new PageBreak()] }));
        if (refSectionEndElIdx === elIdx) bodyRefInsertPos = bodyChildren.length;
        continue;
      }

      if (/^h([1-6])$/.test(tag)) {
        const rawLvl = Number(tag[1]);
        const lvl = resolveEffectiveHeadingLevel(rawLvl, sectionPlan.primaryHeadingLevel);
        const pAttrs = readElementPrecision(el);
        const isDocTitleH1 = elIdx === sectionPlan.documentTitleBlockIndex;
        const isRefHeading = sectionPlan.referencesHeadingIndices.has(elIdx);
        const rawElText = (el.textContent || '').trim();
        const isUnnumbered =
          isDocTitleH1 || isRefHeading || isUnnumberedAcademicHeading(rawElText);

        let numPrefix = '';
        let headingBodyText = stripLeadingSectionNumber(rawElText);
        if (profile.headings.numberedSections && !isUnnumbered) {
          const counterIdx = Math.max(0, Math.min(5, lvl - 1));
          counters[counterIdx]++;
          for (let k = counterIdx + 1; k < 6; k++) counters[k] = 0;
          const numStr = counters.slice(0, counterIdx + 1).join('.');
          numPrefix = isAbnt || lvl > 1 ? `${numStr} ` : `${numStr}. `;
        }

        const rawHeadingTxt = `${numPrefix}${headingBodyText}`;
        const txt =
          !isDocTitleH1 && lvl === 1 && profile.headings.h1Uppercase
            ? rawHeadingTxt.toUpperCase()
            : rawHeadingTxt;
        const headingAlign =
          alignmentFromMode(pAttrs.textAlign) ??
          (isDocTitleH1 || (lvl === 1 && profile.headings.h1Centered) || (isAbnt && isUnnumbered)
            ? AlignmentType.CENTER
            : AlignmentType.LEFT);
        const headingSizePt =
          lvl === 1
            ? profile.typography.h1SizePt ?? profile.typography.fontSizePt + 2
            : lvl === 2
            ? profile.typography.h2SizePt ?? profile.typography.fontSizePt
            : lvl === 3
            ? profile.typography.h3SizePt ?? profile.typography.fontSizePt
            : profile.typography.h4SizePt ?? profile.typography.fontSizePt;
        const hBeforePt =
          pAttrs.spaceBeforePt ??
          (lvl === 1
            ? profile.headings.h1SpaceBeforePt ?? 12
            : lvl === 2
            ? profile.headings.h2SpaceBeforePt ?? 10
            : 10);
        const hAfterPt =
          pAttrs.spaceAfterPt ??
          (lvl === 1
            ? profile.headings.h1SpaceAfterPt ?? 6
            : lvl === 2
            ? profile.headings.h2SpaceAfterPt ?? 4
            : 6);
        const hCharSpacing = emToCharSpacingTwips(
          pAttrs.letterSpacingEm ?? profile.typography.headingLetterSpacingEm,
          headingSizePt
        );
        const shouldBreakBeforeHeading =
          bodyChildren.length > 0 &&
          ((profile.headings.primarySectionNewPage &&
            sectionPlan.breakHeadingIndices.has(elIdx)) ||
            isRefHeading);

        if (doubleSided && shouldBreakBeforeHeading) {
          bodyOddBreakIndices.add(bodyChildren.length);
        }

        const isTocHeading = !isDocTitleH1 && lvl >= 1 && lvl <= 3;
        const headingBookmarkName = isTocHeading ? `_Toc_S_${tocBookmarkCounter}` : undefined;
        if (isTocHeading && headingBookmarkName) {
          collectedTocEntries.push({
            index: tocBookmarkCounter,
            level: lvl,
            title: profile.headings.h1Uppercase && lvl === 1 ? headingBodyText.toUpperCase() : headingBodyText,
            numberLabel: numPrefix ? numPrefix.trim() : undefined,
            approxCharsBefore: accumulatedBodyChars,
            bookmarkName: headingBookmarkName,
          });
          tocBookmarkCounter++;
        }

        const headingRun = new TextRun({
          text: txt,
          bold: isDocTitleH1 ? true : profile.headings.h1Bold,
          italics: !isDocTitleH1 && lvl === 3 && profile.standardFamily.startsWith('apa'),
          font: profile.typography.headingFontFamily,
          color: '000000',
          size: ptToHalfPt(headingSizePt),
          ...(hCharSpacing !== undefined ? { characterSpacing: hCharSpacing } : {}),
        });

        bodyChildren.push(
          new Paragraph({
            // Do not assign a Word TOC heading style when rendering a kept document title H1
            ...(!isDocTitleH1 ? { heading: headingMap[lvl] ?? HeadingLevel.HEADING_1 } : {}),
            keepNext: profile.pagination.keepHeadingsWithNext || isDocTitleH1,
            pageBreakBefore: doubleSided ? false : shouldBreakBeforeHeading,
            alignment: headingAlign,
            ...(!isDocTitleH1 && lvl === 1 && profile.headings.h1BorderBottom
              ? {
                  border: {
                    bottom: {
                      style: BorderStyle.SINGLE,
                      size: 6,
                      color: '666666',
                      space: 4,
                    },
                  },
                }
              : {}),
            spacing: {
              before: Math.max(0, Math.round(hBeforePt * 20)),
              after: Math.max(0, Math.round(hAfterPt * 20)),
              line: Math.round((pAttrs.lineHeight ?? profile.typography.lineSpacing) * 240),
            },
            children: headingBookmarkName
              ? [new Bookmark({ id: headingBookmarkName, children: [headingRun] })]
              : [headingRun],
          })
        );
        accumulatedBodyChars += rawElText.length + 120;
        prevWasHeading = true;
        if (refSectionEndElIdx === elIdx) bodyRefInsertPos = bodyChildren.length;
        continue;
      }

      if (tag === 'div' && el.getAttribute('data-type') === 'page-break') {
        prevWasHeading = false;
        bodyChildren.push(new Paragraph({ children: [new PageBreak()] }));
        continue;
      }

      if (tag === 'div' && el.getAttribute('data-type') === 'equation') {
        prevWasHeading = false;
        const svgDataUrl = el.getAttribute('data-svg') || el.querySelector('img')?.getAttribute('src') || '';
        const eqLabel = el.getAttribute('data-label') || '';
        const latex = el.getAttribute('data-latex') || '';
        let hasAnnotations = false;
        const rawAnn = el.getAttribute('data-annotations');
        if (rawAnn) {
          try {
            const parsedAnn = JSON.parse(rawAnn) as {
              customTexts?: unknown[];
              customArrows?: unknown[];
            };
            hasAnnotations = Boolean(
              (Array.isArray(parsedAnn?.customTexts) && parsedAnn.customTexts.length > 0) ||
                (Array.isArray(parsedAnn?.customArrows) && parsedAnn.customArrows.length > 0)
            );
          } catch {
            hasAnnotations = false;
          }
        }
        const ommlMath = hasAnnotations ? null : buildDocxMathFromLatex(latex);
        if (ommlMath) {
          bodyChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 160, after: 160 },
              children: [
                ommlMath,
                ...(eqLabel
                  ? [
                      new TextRun({
                        text: `    ${eqLabel}`,
                        font: profile.typography.fontFamily,
                        size: ptToHalfPt(profile.typography.fontSizePt),
                      }),
                    ]
                  : []),
              ],
            })
          );
          continue;
        }
        const png = await dataUrlToPngBytes(svgDataUrl, hasAnnotations ? 460 : 340);
        if (png) {
          bodyChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 160, after: 160 },
              children: [
                new ImageRun({
                  data: png.bytes,
                  transformation: { width: png.width, height: png.height },
                  type: 'png',
                }),
                ...(eqLabel && !hasAnnotations
                  ? [
                      new TextRun({
                        text: `    ${eqLabel}`,
                        font: profile.typography.fontFamily,
                        size: ptToHalfPt(profile.typography.fontSizePt),
                      }),
                    ]
                  : []),
              ],
            })
          );
        } else {
          bodyChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new TextRun({ text: `${latex} ${eqLabel}`.trim(), font: 'Cambria Math' })],
            })
          );
        }
        continue;
      }

      if (tag === 'figure' || (tag === 'div' && el.getAttribute('data-type') === 'chart-figure')) {
        prevWasHeading = false;
        figCounter++;
        const svgDataUrl = el.getAttribute('data-svg') || el.querySelector('img')?.getAttribute('src') || '';
        const rawCaption = (
          el.getAttribute('data-caption') ||
          el.querySelector('figcaption')?.textContent?.trim() ||
          ''
        ).trim();
        const caption = /^figura\s+\d+/i.test(rawCaption)
          ? rawCaption
          : rawCaption
          ? `Figura ${figCounter} — ${rawCaption}`
          : `Figura ${figCounter}`;
        const sourceNote = el.getAttribute('data-source') || '';
        const png = await dataUrlToPngBytes(svgDataUrl, 520);

        bodyChildren.push(
          new Paragraph({
            keepNext: true,
            spacing: { before: 180, after: 80 },
            children: [
              new Bookmark({
                id: `fig_${figCounter}`,
                children: [
                  new TextRun({
                    text: caption,
                    bold: true,
                    italics: profile.standardFamily.startsWith('apa'),
                    font: profile.typography.fontFamily,
                    size: ptToHalfPt(profile.typography.fontSizePt),
                  }),
                ],
              }),
            ],
          })
        );
        if (png) {
          bodyChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              keepNext: !!sourceNote,
              children: [
                new ImageRun({
                  data: png.bytes,
                  transformation: { width: png.width, height: png.height },
                  type: 'png',
                }),
              ],
            })
          );
        }
        if (sourceNote) {
          const captionNotePt =
            profile.typography.footnoteSizePt ?? Math.max(9, profile.typography.fontSizePt - 2);
          bodyChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 180 },
              children: [
                new TextRun({
                  text: `Fonte: ${sourceNote}`,
                  italics: true,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(captionNotePt),
                }),
              ],
            })
          );
        }
        if (refSectionEndElIdx === elIdx) bodyRefInsertPos = bodyChildren.length;
        continue;
      }

      if (tag === 'blockquote') {
        prevWasHeading = false;
        const quoteStyle = resolveLongQuoteStyle(profile.typography);
        const runs = collectInlineRunsFromHtmlNode(el, profile, citationStyle, libMap, numericOrderMap, {
          sizePt: quoteStyle.sizePt,
          crossRefMap,
        });
        bodyChildren.push(
          new Paragraph({
            alignment: alignmentFromMode(quoteStyle.align) ?? AlignmentType.JUSTIFIED,
            indent: {
              left: cmToTwips(quoteStyle.indentCm),
              ...(quoteStyle.rightIndentCm > 0 ? { right: cmToTwips(quoteStyle.rightIndentCm) } : {}),
            },
            spacing: {
              before: Math.round(quoteStyle.spaceBeforePt * 20),
              after: Math.round(quoteStyle.spaceAfterPt * 20),
              line: Math.round(quoteStyle.lineSpacing * 240),
            },
            children: runs,
          })
        );
        accumulatedBodyChars += (el.textContent || '').trim().length;
        continue;
      }

      if (tag === 'ul' || tag === 'ol') {
        prevWasHeading = false;
        const isOrdered = tag === 'ol';
        const items = Array.from(el.children).filter((c) => c.tagName.toLowerCase() === 'li');
        items.forEach((li, liIdx) => {
          const runs = collectInlineRunsFromHtmlNode(li, profile, citationStyle, libMap, numericOrderMap, {
            crossRefMap,
          });
          const prefix = isOrdered ? `${liIdx + 1}. ` : '• ';
          bodyChildren.push(
            new Paragraph({
              indent: { left: cmToTwips(1.27), hanging: cmToTwips(0.45) },
              spacing: {
                after: 80,
                line: Math.round(profile.typography.lineSpacing * 240),
              },
              children: [
                new TextRun({
                  text: prefix,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
                ...runs,
              ],
            })
          );
        });
        continue;
      }

      if (tag === 'table') {
        prevWasHeading = false;
        tblCounter++;
        const tblBookmarkId = `tbl_${tblCounter}`;
        const rawTblCap = (
          el.getAttribute('data-caption') ||
          el.querySelector('caption')?.textContent?.trim() ||
          ''
        ).trim();
        let placedTblBookmark = false;
        if (rawTblCap) {
          const tblCapText = /^tabela\s+\d+/i.test(rawTblCap)
            ? rawTblCap
            : `Tabela ${tblCounter} — ${rawTblCap}`;
          bodyChildren.push(
            new Paragraph({
              keepNext: true,
              spacing: { before: 160, after: 80 },
              children: [
                new Bookmark({
                  id: tblBookmarkId,
                  children: [
                    new TextRun({
                      text: tblCapText,
                      bold: true,
                      italics: profile.standardFamily.startsWith('apa'),
                      font: profile.typography.fontFamily,
                      size: ptToHalfPt(profile.typography.fontSizePt),
                    }),
                  ],
                }),
              ],
            })
          );
          placedTblBookmark = true;
        }
        const trs = Array.from(el.querySelectorAll('tr'));
        if (trs.length > 0) {
          bodyChildren.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: trs.map(
                (tr, rIdx) =>
                  new TableRow({
                    tableHeader: rIdx === 0,
                    children: Array.from(tr.children).map((cell, cIdx) => {
                      const cellRuns = collectInlineRunsFromHtmlNode(
                        cell,
                        profile,
                        citationStyle,
                        libMap,
                        numericOrderMap,
                        {
                          bold: rIdx === 0,
                          sizePt: Math.max(10, profile.typography.fontSizePt - 1),
                          crossRefMap,
                        }
                      );
                      const useBookmark = !placedTblBookmark && rIdx === 0 && cIdx === 0;
                      if (useBookmark) placedTblBookmark = true;
                      return new TableCell({
                        children: [
                          new Paragraph({
                            children: useBookmark
                              ? [
                                  new Bookmark({
                                    id: tblBookmarkId,
                                    children: cellRuns,
                                  }),
                                ]
                              : cellRuns,
                          }),
                        ],
                      });
                    }),
                  })
              ),
            })
          );
        }
        if (refSectionEndElIdx === elIdx) bodyRefInsertPos = bodyChildren.length;
        continue;
      }

      if (tag === 'pre') {
        prevWasHeading = false;
        bodyChildren.push(
          new Paragraph({
            spacing: { before: 120, after: 120 },
            children: [
              new TextRun({
                text: el.textContent || '',
                font: 'Courier New',
                size: ptToHalfPt(10),
              }),
            ],
          })
        );
        continue;
      }

      const imgsInEl = Array.from(el.querySelectorAll('img[src]'));
      if (imgsInEl.length > 0 && !(el.textContent || '').trim()) {
        prevWasHeading = false;
        for (const imgEl of imgsInEl) {
          const imgSrc = imgEl.getAttribute('src') || '';
          const rawW =
            imgEl.getAttribute('data-width') ||
            imgEl.getAttribute('width') ||
            (imgEl as HTMLElement).style?.width ||
            '';
          const parsedW = parseInt(String(rawW).replace(/[^0-9]/g, ''), 10);
          const targetW = Number.isFinite(parsedW) && parsedW >= 40 ? Math.min(540, parsedW) : 460;
          if (imgSrc.startsWith('data:image/')) {
            const png = await dataUrlToPngBytes(imgSrc, targetW);
            if (png) {
              bodyChildren.push(
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 120, after: 120 },
                  children: [
                    new ImageRun({
                      data: png.bytes,
                      transformation: { width: png.width, height: png.height },
                      type: 'png',
                    }),
                  ],
                })
              );
              continue;
            }
          }
          const altTxt = imgEl.getAttribute('alt') || 'Imagem';
          bodyChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: `[Imagem: ${altTxt}]`,
                  italics: true,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(profile.typography.fontSizePt),
                }),
              ],
            })
          );
        }
        continue;
      }

      // Default paragraph
      const pAttrs = readElementPrecision(el);
      const effTrackingEm = pAttrs.letterSpacingEm ?? profile.typography.bodyLetterSpacingEm ?? 0;
      const runs = collectInlineRunsFromHtmlNode(el, profile, citationStyle, libMap, numericOrderMap, {
        letterSpacingEm: effTrackingEm,
        crossRefMap,
      });
      if (runs.length > 0) {
        const paraAlign =
          alignmentFromMode(pAttrs.textAlign) ??
          alignmentFromMode(profile.typography.defaultTextAlign) ??
          (profile.standardFamily.startsWith('apa')
            ? AlignmentType.LEFT
            : AlignmentType.JUSTIFIED);

        const defaultFirstIndent =
          profile.typography.firstParaNoIndentAfterHeading && prevWasHeading
            ? 0
            : profile.typography.firstLineIndentCm;
        const effFirstIndentCm =
          typeof pAttrs.firstLineIndentCm === 'number' ? pAttrs.firstLineIndentCm : defaultFirstIndent;
        const effLeftCm = pAttrs.leftIndentCm ?? 0;
        const effRightCm = pAttrs.rightIndentCm ?? 0;

        const indentConfig: Record<string, number> = {};
        if (effFirstIndentCm < 0) {
          const hangAbs = Math.abs(effFirstIndentCm);
          indentConfig.left = cmToTwips(effLeftCm + hangAbs);
          indentConfig.hanging = cmToTwips(hangAbs);
        } else {
          if (effLeftCm > 0) indentConfig.left = cmToTwips(effLeftCm);
          if (effFirstIndentCm > 0) indentConfig.firstLine = cmToTwips(effFirstIndentCm);
        }
        if (effRightCm > 0) indentConfig.right = cmToTwips(effRightCm);

        const effBeforePt = pAttrs.spaceBeforePt ?? profile.typography.paragraphSpaceBeforePt ?? 0;
        const effAfterPt = pAttrs.spaceAfterPt ?? profile.typography.paragraphSpaceAfterPt ?? 0;
        const effLine = pAttrs.lineHeight ?? profile.typography.lineSpacing;

        bodyChildren.push(
          new Paragraph({
            alignment: paraAlign,
            widowControl: profile.pagination.widowOrphanControl,
            ...(Object.keys(indentConfig).length > 0 ? { indent: indentConfig } : {}),
            spacing: {
              ...(effBeforePt > 0 ? { before: Math.round(effBeforePt * 20) } : {}),
              after: Math.max(0, Math.round(effAfterPt * 20)),
              line: Math.round(effLine * 240),
            },
            children: runs,
          })
        );
      }
      prevWasHeading = false;
    }
    if (refSectionEndElIdx !== null && bodyRefInsertPos === null) {
      bodyRefInsertPos = bodyChildren.length;
    }
  } else {
    // Headless Node fallback without DOMParser
    const plainParagraphs = docHtml
      .replace(/<[^>]+>/g, '\n')
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    plainParagraphs.forEach((p) => {
      bodyChildren.push(
        new Paragraph({
          spacing: { line: Math.round(profile.typography.lineSpacing * 240) },
          children: [
            new TextRun({
              text: p,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        })
      );
    });
  }

  // Append formatted References section if citations exist (deduplicating against manual entries)
  if (refsToInclude.length > 0) {
    const refParagraphs: Paragraph[] = [];
    refsToInclude.forEach((ref, idx) => {
      const text = formatBibliographyEntryText(ref, citationStyle, idx + 1);
      if (isBibliographyEntryDuplicatedInManualRefs(text, ref, manualRefParagraphs)) {
        return;
      }
      refParagraphs.push(
        new Paragraph({
          indent: { left: cmToTwips(1.27), hanging: cmToTwips(1.27) },
          spacing: {
            after: 120,
            line: Math.round(profile.typography.lineSpacing * 240),
          },
          children: [
            new TextRun({
              text,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        })
      );
    });

    if (refParagraphs.length > 0) {
      if (hasExistingReferencesSection && bodyRefInsertPos !== null) {
        bodyChildren.splice(bodyRefInsertPos, 0, ...refParagraphs);
      } else {
        if (!hasExistingReferencesSection) {
          const refH1Pt = profile.typography.h1SizePt ?? profile.typography.fontSizePt + 1;
          bodyChildren.push(
            new Paragraph({
              heading: HeadingLevel.HEADING_1,
              pageBreakBefore: true,
              alignment: profile.headings.h1Centered ? AlignmentType.CENTER : AlignmentType.LEFT,
              spacing: { after: 200 },
              children: [
                new TextRun({
                  text: profile.headings.h1Uppercase ? 'REFERÊNCIAS' : 'Referências',
                  bold: true,
                  font: profile.typography.headingFontFamily,
                  color: '000000',
                  size: ptToHalfPt(refH1Pt),
                }),
              ],
            })
          );
        }
        bodyChildren.push(...refParagraphs);
      }
    }
  }

  // Footnotes section if document contains footnotes
  const docIndices = extractDocumentIndices(docHtml);
  const fnSizePt =
    profile.typography.footnoteSizePt ?? Math.max(9, profile.typography.fontSizePt - 2);
  if (docIndices.footnotes.length > 0 && (footnoteSink?.length ?? 0) === 0) {
    bodyChildren.push(
      new Paragraph({
        spacing: { before: 240, after: 120 },
        children: [
          new TextRun({
            text: 'Notas',
            bold: true,
            font: profile.typography.headingFontFamily,
            color: '000000',
            size: ptToHalfPt(profile.typography.fontSizePt),
          }),
        ],
      })
    );
    docIndices.footnotes.forEach((fn) => {
      bodyChildren.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: `[${fn.index}] ${fn.text}`,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(fnSizePt),
            }),
          ],
        })
      );
    });
  }

  // Post-textual ABNT sections: Glossário, Apêndices, Anexos, Índice
  if (isAcademic) {
    const postH1Pt = profile.typography.h1SizePt ?? profile.typography.fontSizePt + 1;
    const glossary = normalizeGlossaryList(meta.glossary);
    if (glossary.length > 0) {
      if (doubleSided && bodyChildren.length > 0) {
        bodyOddBreakIndices.add(bodyChildren.length);
      }
      bodyChildren.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          pageBreakBefore: !doubleSided,
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: profile.headings.h1Uppercase ? 'GLOSSÁRIO' : 'Glossário',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(postH1Pt),
            }),
          ],
        })
      );
      glossary.forEach((entry) => {
        bodyChildren.push(
          new Paragraph({
            spacing: { after: 100, line: Math.round(profile.typography.lineSpacing * 240) },
            children: [
              new TextRun({
                text: `${entry.term}: `,
                bold: true,
                font: profile.typography.fontFamily,
                size: ptToHalfPt(profile.typography.fontSizePt),
              }),
              new TextRun({
                text: entry.definition || '—',
                font: profile.typography.fontFamily,
                size: ptToHalfPt(profile.typography.fontSizePt),
              }),
            ],
          })
        );
      });
    }

    const pushPostBlocks = (
      blocks: ReturnType<typeof normalizePostTextualBlocks>,
      prefix: string
    ) => {
      blocks.forEach((blk) => {
        const headingText = `${prefix} ${blk.label}${blk.title ? ` — ${blk.title}` : ''}`;
        if (doubleSided && bodyChildren.length > 0) {
          bodyOddBreakIndices.add(bodyChildren.length);
        }
        bodyChildren.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            pageBreakBefore: !doubleSided,
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: headingText,
                bold: true,
                font: profile.typography.headingFontFamily,
                color: '000000',
                size: ptToHalfPt(postH1Pt),
              }),
            ],
          })
        );
        blk.content
          .split(/\n+/)
          .map((l) => l.trim())
          .filter(Boolean)
          .forEach((line) => {
            bodyChildren.push(
              new Paragraph({
                alignment: AlignmentType.JUSTIFIED,
                spacing: { after: 120, line: Math.round(profile.typography.lineSpacing * 240) },
                children: [
                  new TextRun({
                    text: line,
                    font: profile.typography.fontFamily,
                    size: ptToHalfPt(profile.typography.fontSizePt),
                  }),
                ],
              })
            );
          });
      });
    };

    pushPostBlocks(normalizePostTextualBlocks(meta.appendices), 'APÊNDICE');
    pushPostBlocks(normalizePostTextualBlocks(meta.annexes), 'ANEXO');

    const indexTerms = normalizeIndexTerms(meta.indexTerms);
    if (indexTerms.length > 0) {
      const indexEntries = buildSubjectIndexEntries(docHtml, indexTerms);
      if (doubleSided && bodyChildren.length > 0) {
        bodyOddBreakIndices.add(bodyChildren.length);
      }
      bodyChildren.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          pageBreakBefore: !doubleSided,
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: profile.headings.h1Uppercase ? 'ÍNDICE' : 'Índice',
              bold: true,
              font: profile.typography.headingFontFamily,
              color: '000000',
              size: ptToHalfPt(postH1Pt),
            }),
          ],
        })
      );
      indexEntries.forEach((entry) => {
        const metaText =
          entry.sections.length > 0
            ? `${entry.count}× (${entry.sections.slice(0, 3).join('; ')})`
            : entry.count > 0
            ? `${entry.count}×`
            : '—';
        bodyChildren.push(
          new Paragraph({
            spacing: { after: 80 },
            tabStops: [
              {
                type: TabStopType.RIGHT,
                position: Math.max(4000, pageSizeTwips.width - pageMargins.left - pageMargins.right),
                leader: LeaderType.DOT,
              },
            ],
            children: [
              new TextRun({
                text: entry.term,
                font: profile.typography.fontFamily,
                size: ptToHalfPt(profile.typography.fontSizePt),
              }),
              new TextRun({
                children: [new Tab()],
                font: profile.typography.fontFamily,
                size: ptToHalfPt(profile.typography.fontSizePt),
              }),
              new TextRun({
                text: metaText,
                font: profile.typography.fontFamily,
                size: ptToHalfPt(Math.max(9, profile.typography.fontSizePt - 1)),
                color: '475569',
              }),
            ],
          })
        );
      });
    }
  }

  const bodyStartPage = profile.pagination.bodyStartNumberAtOne
    ? 1
    : (coverCountsTowardNumbering ? 1 : 0) + preTextualEstimatedSheetCount + 1;
  const useContinuousBodyNumbering =
    !profile.pagination.bodyStartNumberAtOne &&
    preTextualEstimatedSheetCount > 0 &&
    profile.pagination.preTextualNumbering !== 'roman-lower';

  const bodyHF = makeRunningHeaderFooter(profile, meta, title, 'body');
  const sortedOddBreaks = doubleSided
    ? Array.from(bodyOddBreakIndices)
        .filter((idx) => idx > 0 && idx < bodyChildren.length)
        .sort((a, b) => a - b)
    : [];

  if (sortedOddBreaks.length === 0) {
    sections.push({
      properties: {
        type:
          sections.length > 0
            ? doubleSided
              ? SectionType.ODD_PAGE
              : SectionType.NEXT_PAGE
            : undefined,
        page: {
          size: pageSizeTwips,
          margin: pageMargins,
          pageNumbers: useContinuousBodyNumbering
            ? {
                formatType: NumberFormat.DECIMAL,
              }
            : {
                start: bodyStartPage,
                formatType: NumberFormat.DECIMAL,
              },
        },
      },
      headers: bodyHF.headers,
      footers: bodyHF.footers,
      children: bodyChildren.length > 0 ? bodyChildren : [new Paragraph({ children: [] })],
    });
  } else {
    let cursor = 0;
    const cuts = [...sortedOddBreaks, bodyChildren.length];
    cuts.forEach((cutEnd, chunkIdx) => {
      const chunk = bodyChildren.slice(cursor, cutEnd);
      cursor = cutEnd;
      if (chunk.length === 0) return;
      const isFirstBodyChunk = chunkIdx === 0;
      sections.push({
        properties: {
          type:
            sections.length > 0
              ? SectionType.ODD_PAGE
              : undefined,
          page: {
            size: pageSizeTwips,
            margin: pageMargins,
            pageNumbers: isFirstBodyChunk
              ? useContinuousBodyNumbering
                ? { formatType: NumberFormat.DECIMAL }
                : { start: bodyStartPage, formatType: NumberFormat.DECIMAL }
              : { formatType: NumberFormat.DECIMAL },
          },
        },
        headers: bodyHF.headers,
        footers: bodyHF.footers,
        children: chunk,
      });
    });
  }

  const doc = new Document({
    creator: author || 'Scriptorium',
    title: title || 'Documento Académico',
    description: meta.abstractPt || '',
    evenAndOddHeaderAndFooters: doubleSided,
    features: {
      updateFields: true,
    },
    footnotes: Object.fromEntries(
      (footnoteSink || []).map((text, i) => [
        String(i + 1),
        {
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(fnSizePt),
                }),
              ],
            }),
          ],
        },
      ])
    ),
    sections,
  });

  const ab = await Packer.toArrayBuffer(doc);
  const rawBytes = new Uint8Array(ab);
  const needsTocPatch = hasInjectedTocPlaceholder && collectedTocEntries.length > 0;
  if (!doubleSided && !needsTocPatch) {
    return rawBytes;
  }
  const zip = await JSZip.loadAsync(rawBytes);
  if (needsTocPatch) {
    const docXmlFile = zip.file('word/document.xml');
    if (docXmlFile) {
      const docXml = await docXmlFile.async('string');
      const fallbackMap = estimateTocPageNumbers(collectedTocEntries, {
        bodyStartPage,
        primarySectionNewPage: profile.headings.primarySectionNewPage,
      });
      const cachedEntries: CachedTocEntry[] = collectedTocEntries.map((item) => ({
        index: item.index,
        level: item.level,
        title: item.title,
        numberLabel: item.numberLabel,
        bookmarkName: item.bookmarkName,
        pageLabel: params.tocPageMap?.[item.index] || fallbackMap[item.index] || String(bodyStartPage),
      }));
      const patchedXml = injectCachedTocIntoDocumentXml(docXml, cachedEntries, {
        fontFamily: profile.typography.fontFamily,
        fontSizePt: profile.typography.fontSizePt,
        contentWidthTwips: pageContentWidthTwips,
        placeholderMarker: tocPlaceholderMarker,
      });
      zip.file('word/document.xml', patchedXml);
    }
  }
  if (doubleSided) {
    const settingsFile = zip.file('word/settings.xml');
    if (settingsFile) {
      let settingsXml = await settingsFile.async('string');
      if (!/<w:mirrorMargins\b/i.test(settingsXml)) {
        settingsXml = settingsXml.replace(
          /<\/w:settings>/i,
          '<w:mirrorMargins/></w:settings>'
        );
        zip.file('word/settings.xml', settingsXml);
      }
    }
  }
  return await zip.generateAsync({ type: 'uint8array' });
}

/**
 * Option 2 Native OpenXML Engine: JSZip OOXML Template Patcher.
 * If user uploaded an institutional reference.docx template, injects document body & metadata placeholders
 * directly inside word/document.xml while preserving institutional headers/styles/insignias.
 * Otherwise builds via AST and stamps custom Scriptorium institutional metadata XML.
 */
export async function exportDocxViaTemplatePatcher(
  params: DocxExportParams
): Promise<Uint8Array> {
  const astBytes = await exportDocxViaAst(params);
  if (!params.profile.templateDocxBase64) {
    const zip = await JSZip.loadAsync(astBytes);
    const propsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="ScriptoriumProfile"><vt:lpwstr>${params.profile.shortName}</vt:lpwstr></property>
  <property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="3" name="CitationStyle"><vt:lpwstr>${params.citationStyle}</vt:lpwstr></property>
</Properties>`;
    zip.file('docProps/custom.xml', propsXml);
    return await zip.generateAsync({ type: 'uint8array' });
  }

  // Merge user's uploaded institutional template.docx with AST-generated body paragraphs
  const templateBytes = decodeBase64ToBytes(params.profile.templateDocxBase64);
  const tplZip = await JSZip.loadAsync(templateBytes);
  const astZip = await JSZip.loadAsync(astBytes);

  const tplDocFile = tplZip.file('word/document.xml');
  const astDocFile = astZip.file('word/document.xml');
  if (!tplDocFile || !astDocFile) {
    return astBytes;
  }

  let tplXml = await tplDocFile.async('string');
  const astXml = await astDocFile.async('string');

  // Replace standard institutional template placeholders if present in template
  const replacements: Record<string, string> = {
    '{{TITLE}}': params.title,
    '{{TITULO}}': params.title,
    '{{AUTHOR}}': params.author,
    '{{AUTOR}}': params.author,
    '{{INSTITUTION}}': params.meta.institution || '',
    '{{INSTITUICAO}}': params.meta.institution || '',
    '{{ADVISOR}}': params.meta.advisor || '',
    '{{ORIENTADOR}}': params.meta.advisor || '',
    '{{CITY}}': params.meta.city || '',
    '{{YEAR}}': params.meta.year || '',
  };
  Object.entries(replacements).forEach(([token, val]) => {
    tplXml = tplXml.split(token).join(val.replace(/[<>&]/g, ''));
  });

  // Extract AST body content (between <w:body> and last <w:sectPr>)
  const bodyMatch = /<w:body>([\s\S]*?)<w:sectPr[\s\S]*<\/w:body>/.exec(astXml);
  if (bodyMatch && tplXml.includes('</w:body>')) {
    const innerAst = bodyMatch[1];
    if (tplXml.includes('{{BODY}}')) {
      tplXml = tplXml.replace('{{BODY}}', innerAst);
    } else {
      const sectIdx = tplXml.lastIndexOf('<w:sectPr');
      if (sectIdx > 0) {
        tplXml = `${tplXml.slice(0, sectIdx)}${innerAst}${tplXml.slice(sectIdx)}`;
      }
    }
    tplZip.file('word/document.xml', tplXml);
  }

  return await tplZip.generateAsync({ type: 'uint8array' });
}

export async function exportDocxHybrid(params: DocxExportParams): Promise<DocxExportResult> {
  const safeName = (params.title || 'documento')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const filename = `${safeName || 'documento'}.docx`;
  const requested = params.engine || 'auto';

  if (requested === 'template' || params.profile.templateDocxBase64) {
    const bytes = await exportDocxViaTemplatePatcher(params);
    return {
      bytes,
      filename,
      engineUsed: 'template',
      note: params.profile.templateDocxBase64
        ? `Template OOXML (${params.profile.templateDocxName || 'personalizado'})`
        : 'OpenXML Patcher (Fallback TypeScript offline)',
    };
  }

  const bytes = await exportDocxViaAst(params);
  return {
    bytes,
    filename,
    engineUsed: 'ast',
    note: 'OpenXML AST Builder (TypeScript offline)',
  };
}

export function downloadDocxBytes(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
