import {
  FootnoteReferenceRun,
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  NumberFormat,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  SectionType,
  Table,
  TableCell,
  TableOfContents,
  TableRow,
  TextRun,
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
  WorkModeId,
} from '../types/editor';
import {
  extractCitedKeysFromHtml,
  formatBibliographyEntryText,
  formatInlineCitation,
  sortBibliography,
} from './citations';
import { extractDocumentIndices } from './academicEngine';
import { svgStringToPngBytes } from './mathSvg';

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
  const showNumberInThisSection =
    sectionKind === 'body' ||
    (sectionKind === 'cover' && pagination.coverNumbered) ||
    (sectionKind === 'pre' && pagination.preTextualNumbering !== 'none');

  const buildHeaderParagraph = (firstPage = false) => {
    const runs: TextRun[] = [];
    if (pagination.runningHeadMode === 'apa6-prefix' && shortTitle) {
      runs.push(
        new TextRun({
          text: firstPage ? `Running head: ${shortTitle}\t` : `${shortTitle}\t`,
          font: profile.typography.fontFamily,
          size: ptToHalfPt(Math.max(10, profile.typography.fontSizePt - 1)),
        })
      );
    } else if (pagination.runningHeadMode === 'apa7-professional' && shortTitle) {
      runs.push(
        new TextRun({
          text: `${shortTitle}\t`,
          font: profile.typography.fontFamily,
          size: ptToHalfPt(Math.max(10, profile.typography.fontSizePt - 1)),
        })
      );
    } else if (pagination.runningHeadMode === 'section-title' && sectionKind === 'body') {
      runs.push(
        new TextRun({
          text: `${title.slice(0, 60)}\t`,
          font: profile.typography.fontFamily,
          size: ptToHalfPt(10),
          italics: true,
        })
      );
    }
    if (isTopNumber && showNumberInThisSection) {
      runs.push(pageNumRun());
    }
    if (runs.length === 0) return new Paragraph({ children: [] });
    return new Paragraph({
      alignment: runs.length === 1 && isTopNumber ? AlignmentType.RIGHT : AlignmentType.RIGHT,
      children: runs,
    });
  };

  const buildFooterParagraph = () => {
    if (isTopNumber || !showNumberInThisSection) return new Paragraph({ children: [] });
    return new Paragraph({
      alignment:
        pagination.numberPosition === 'bottom-center'
          ? AlignmentType.CENTER
          : AlignmentType.RIGHT,
      children: [pageNumRun()],
    });
  };

  return {
    titlePage: sectionKind === 'cover' && (!pagination.coverNumbered || pagination.runningHeadMode === 'apa6-prefix'),
    headers: {
      default: new Header({ children: [buildHeaderParagraph(false)] }),
      ...(sectionKind === 'cover'
        ? {
            first: new Header({
              children: [
                pagination.coverNumbered ? buildHeaderParagraph(true) : new Paragraph({ children: [] }),
              ],
            }),
          }
        : {}),
    },
    footers: {
      default: new Footer({ children: [buildFooterParagraph()] }),
      ...(sectionKind === 'cover' && !pagination.coverNumbered
        ? { first: new Footer({ children: [new Paragraph({ children: [] })] }) }
        : {}),
    },
  };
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
  } = {}
): TextRun[] {
  const runs: TextRun[] = [];
  const baseFont = styleFlags.code ? 'Courier New' : profile.typography.fontFamily;
  const baseSize = ptToHalfPt(styleFlags.sizePt ?? profile.typography.fontSizePt);

  if (node.nodeType === 3) {
    const txt = node.textContent || '';
    if (txt) {
      runs.push(
        new TextRun({
          text: txt,
          font: baseFont,
          size: baseSize,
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

  const libMap = new Map(citations.map((c) => [c.citeKey, c]));
  const citedKeysOrder = extractCitedKeysFromHtml(docHtml);
  const numericOrderMap = new Map<string, number>();
  let numSeq = 1;
  citedKeysOrder.forEach((k) => {
    if (!numericOrderMap.has(k)) numericOrderMap.set(k, numSeq++);
  });

  const sections: ISectionOptions[] = [];

  // -------------------------------------------------------------------------
  // Section 1: Cover & Insignias (when cover.enabled)
  // -------------------------------------------------------------------------
  if (profile.cover.enabled && isAcademic) {
    const coverChildren: (Paragraph | Table)[] = [];
    const insigniaPx = cmToPx(profile.cover.insigniaHeightCm || 1.8);
    const countryImg = await dataUrlToPngBytes(profile.cover.countryInsigniaDataUrl, insigniaPx);
    const instImg = await dataUrlToPngBytes(profile.cover.institutionInsigniaDataUrl, insigniaPx);

    if (countryImg || instImg) {
      if (profile.cover.insigniaLayout === 'split-top' && countryImg && instImg) {
        coverChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.NONE },
              bottom: { style: BorderStyle.NONE },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE },
              insideHorizontal: { style: BorderStyle.NONE },
              insideVertical: { style: BorderStyle.NONE },
            },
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
            borders: {
              top: { style: BorderStyle.NONE },
              bottom: { style: BorderStyle.NONE },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE },
              insideHorizontal: { style: BorderStyle.NONE },
              insideVertical: { style: BorderStyle.NONE },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 22, type: WidthType.PERCENTAGE },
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
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.LEFT,
                        children: [
                          new TextRun({
                            text: (meta.institution || '').toUpperCase(),
                            bold: true,
                            font: profile.typography.fontFamily,
                            size: ptToHalfPt(12),
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.LEFT,
                        children: [
                          new TextRun({
                            text: [meta.faculty, meta.department].filter(Boolean).join(' · '),
                            font: profile.typography.fontFamily,
                            size: ptToHalfPt(11),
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
      } else {
        // stacked-center
        if (countryImg) {
          coverChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 120 },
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
              spacing: { after: 180 },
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

    if (profile.cover.insigniaLayout !== 'left-header' && meta.institution) {
      coverChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: cmToTwips(profile.cover.upperGapCm || 0.4), after: 120 },
          children: [
            new TextRun({
              text: meta.institution.toUpperCase(),
              bold: true,
              font: profile.typography.fontFamily,
              size: ptToHalfPt(profile.typography.fontSizePt),
            }),
          ],
        })
      );
      if (meta.faculty || meta.department || meta.course) {
        coverChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [
              new TextRun({
                text: [meta.faculty, meta.department, meta.course].filter(Boolean).join('\n'),
                font: profile.typography.fontFamily,
                size: ptToHalfPt(profile.typography.fontSizePt),
              }),
            ],
          })
        );
      }
    }

    // Title block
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
            size: ptToHalfPt(profile.typography.fontSizePt + 2),
          }),
        ],
      })
    );

    // Author, Advisor & Course Info
    const infoLines = [
      author || 'Autor do Trabalho',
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

    coverChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: cmToTwips(2.2) },
        children: [
          new TextRun({
            text: [meta.city, meta.country, meta.year].filter(Boolean).join(' · '),
            font: profile.typography.fontFamily,
            size: ptToHalfPt(profile.typography.fontSizePt),
          }),
        ],
      })
    );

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
      children: coverChildren,
    });
  }

  // -------------------------------------------------------------------------
  // Section 2: Pre-textual pages (Abstract, Keywords, TOC, Lists)
  // -------------------------------------------------------------------------
  if (
    isAcademic &&
    (profile.cover.includeAbstract || profile.cover.includeToc || profile.cover.includeApprovalSheet)
  ) {
    const preChildren: (Paragraph | TableOfContents)[] = [];

    if (profile.cover.includeApprovalSheet) {
      preChildren.push(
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
        new Paragraph({ children: [new PageBreak()] })
      );
    }

    if (profile.cover.includeAbstract && meta.abstractPt) {
      preChildren.push(
        new Paragraph({
          alignment: profile.headings.h1Centered ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: 'Resumo',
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
        })
      );
      if (meta.keywords.length > 0) {
        preChildren.push(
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
      if (meta.abstractEn) {
        preChildren.push(
          new Paragraph({
            alignment: profile.headings.h1Centered ? AlignmentType.CENTER : AlignmentType.LEFT,
            spacing: { before: 240, after: 180 },
            children: [
              new TextRun({
                text: 'Abstract',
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
          })
        );
      }
      preChildren.push(new Paragraph({ children: [new PageBreak()] }));
    }

    if (profile.cover.includeToc) {
      preChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: 'Sumário / Índice Geral',
              bold: true,
              font: profile.typography.headingFontFamily,
                color: '000000',
              size: ptToHalfPt(profile.typography.fontSizePt + 1),
            }),
          ],
        }),
        new TableOfContents('Sumário', {
          hyperlink: true,
          headingStyleRange: '1-3',
        })
      );
    }

    if (preChildren.length > 0) {
      const preHF = makeRunningHeaderFooter(profile, meta, title, 'pre');
      sections.push({
        properties: {
          type: SectionType.NEXT_PAGE,
          page: {
            size: pageSizeTwips,
            margin: pageMargins,
            pageNumbers: {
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

  if (root) {
    const childNodes = Array.from(root.children);
    for (const el of childNodes) {
      const tag = el.tagName.toLowerCase();

      if (/^h([1-6])$/.test(tag)) {
        const lvl = Number(tag[1]);
        counters[lvl - 1]++;
        for (let k = lvl; k < 6; k++) counters[k] = 0;
        const numPrefix = profile.headings.numberedSections
          ? `${counters.slice(0, lvl).join('.')} `
          : '';
        const txt = `${numPrefix}${(el.textContent || '').trim()}`;
        const explicitAlign = (el as HTMLElement).style?.textAlign;
        const headingAlign =
          explicitAlign === 'center'
            ? AlignmentType.CENTER
            : explicitAlign === 'right'
            ? AlignmentType.RIGHT
            : explicitAlign === 'justify'
            ? AlignmentType.JUSTIFIED
            : explicitAlign === 'left'
            ? AlignmentType.LEFT
            : lvl === 1 && profile.headings.h1Centered
            ? AlignmentType.CENTER
            : AlignmentType.LEFT;

        bodyChildren.push(
          new Paragraph({
            heading: headingMap[lvl],
            keepNext: profile.pagination.keepHeadingsWithNext,
            pageBreakBefore: lvl === 1 && profile.headings.primarySectionNewPage && bodyChildren.length > 0,
            alignment: headingAlign,
            spacing: {
              before: 240,
              after: 120,
              line: Math.round(profile.typography.lineSpacing * 240),
            },
            children: [
              new TextRun({
                text: txt,
                bold: profile.headings.h1Bold,
                italics: lvl === 3 && profile.standardFamily.startsWith('apa'),
                font: profile.typography.headingFontFamily,
                color: '000000',
                size: ptToHalfPt(
                  lvl === 1 ? profile.typography.fontSizePt + 2 : profile.typography.fontSizePt
                ),
              }),
            ],
          })
        );
        continue;
      }

      if (tag === 'div' && el.getAttribute('data-type') === 'page-break') {
        bodyChildren.push(new Paragraph({ children: [new PageBreak()] }));
        continue;
      }

      if (tag === 'div' && el.getAttribute('data-type') === 'equation') {
        const svgDataUrl = el.getAttribute('data-svg') || el.querySelector('img')?.getAttribute('src') || '';
        const eqLabel = el.getAttribute('data-label') || '';
        const latex = el.getAttribute('data-latex') || '';
        const png = await dataUrlToPngBytes(svgDataUrl, 340);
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

      if (tag === 'div' && el.getAttribute('data-type') === 'chart-figure') {
        const svgDataUrl = el.getAttribute('data-svg') || el.querySelector('img')?.getAttribute('src') || '';
        const caption = el.getAttribute('data-caption') || 'Figura';
        const sourceNote = el.getAttribute('data-source') || '';
        const png = await dataUrlToPngBytes(svgDataUrl, 520);

        bodyChildren.push(
          new Paragraph({
            keepNext: true,
            spacing: { before: 180, after: 80 },
            children: [
              new TextRun({
                text: caption,
                bold: true,
                italics: profile.standardFamily.startsWith('apa'),
                font: profile.typography.fontFamily,
                size: ptToHalfPt(profile.typography.fontSizePt),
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
          bodyChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 180 },
              children: [
                new TextRun({
                  text: `Fonte: ${sourceNote}`,
                  italics: true,
                  font: profile.typography.fontFamily,
                  size: ptToHalfPt(Math.max(9, profile.typography.fontSizePt - 2)),
                }),
              ],
            })
          );
        }
        continue;
      }

      if (tag === 'blockquote') {
        const runs = collectInlineRunsFromHtmlNode(el, profile, citationStyle, libMap, numericOrderMap, {
          sizePt: profile.typography.longQuoteSizePt,
        });
        bodyChildren.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            indent: { left: cmToTwips(profile.typography.longQuoteIndentCm) },
            spacing: {
              before: 120,
              after: 120,
              line: Math.round(profile.typography.longQuoteLineSpacing * 240),
            },
            children: runs,
          })
        );
        continue;
      }

      if (tag === 'ul' || tag === 'ol') {
        const isOrdered = tag === 'ol';
        const items = Array.from(el.children).filter((c) => c.tagName.toLowerCase() === 'li');
        items.forEach((li, liIdx) => {
          const runs = collectInlineRunsFromHtmlNode(li, profile, citationStyle, libMap, numericOrderMap);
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
        const trs = Array.from(el.querySelectorAll('tr'));
        if (trs.length > 0) {
          bodyChildren.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: trs.map(
                (tr, rIdx) =>
                  new TableRow({
                    tableHeader: rIdx === 0,
                    children: Array.from(tr.children).map(
                      (cell) =>
                        new TableCell({
                          children: [
                            new Paragraph({
                              children: collectInlineRunsFromHtmlNode(
                                cell,
                                profile,
                                citationStyle,
                                libMap,
                                numericOrderMap,
                                { bold: rIdx === 0, sizePt: Math.max(10, profile.typography.fontSizePt - 1) }
                              ),
                            }),
                          ],
                        })
                    ),
                  })
              ),
            })
          );
        }
        continue;
      }

      if (tag === 'pre') {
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

      // Default paragraph
      const runs = collectInlineRunsFromHtmlNode(el, profile, citationStyle, libMap, numericOrderMap);
      if (runs.length > 0) {
        const explicitAlign = (el as HTMLElement).style?.textAlign;
        const paraAlign =
          explicitAlign === 'center'
            ? AlignmentType.CENTER
            : explicitAlign === 'right'
            ? AlignmentType.RIGHT
            : explicitAlign === 'justify'
            ? AlignmentType.JUSTIFIED
            : explicitAlign === 'left'
            ? AlignmentType.LEFT
            : profile.standardFamily.startsWith('apa')
            ? AlignmentType.LEFT
            : AlignmentType.JUSTIFIED;
        bodyChildren.push(
          new Paragraph({
            alignment: paraAlign,
            widowControl: profile.pagination.widowOrphanControl,
            indent:
              profile.typography.firstLineIndentCm > 0
                ? { firstLine: cmToTwips(profile.typography.firstLineIndentCm) }
                : undefined,
            spacing: {
              after: ptToHalfPt(profile.typography.paragraphSpaceAfterPt) / 2 * 20,
              line: Math.round(profile.typography.lineSpacing * 240),
            },
            children: runs,
          })
        );
      }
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

  // Append formatted References section if citations exist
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

  if (refsToInclude.length > 0) {
    bodyChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        pageBreakBefore: true,
        alignment: profile.headings.h1Centered ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 200 },
        children: [
          new TextRun({
            text: 'Referências',
            bold: true,
            font: profile.typography.headingFontFamily,
                color: '000000',
            size: ptToHalfPt(profile.typography.fontSizePt + 1),
          }),
        ],
      })
    );
    refsToInclude.forEach((ref, idx) => {
      const text = formatBibliographyEntryText(ref, citationStyle, idx + 1);
      bodyChildren.push(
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
  }

  // Footnotes section if document contains footnotes
  const docIndices = extractDocumentIndices(docHtml);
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
              size: ptToHalfPt(Math.max(9, profile.typography.fontSizePt - 2)),
            }),
          ],
        })
      );
    });
  }

  const bodyHF = makeRunningHeaderFooter(profile, meta, title, 'body');
  sections.push({
    properties: {
      type: sections.length > 0 ? SectionType.NEXT_PAGE : undefined,
      page: {
        size: pageSizeTwips,
        margin: pageMargins,
        pageNumbers: {
          ...(profile.pagination.bodyStartNumberAtOne ? { start: 1 } : {}),
          formatType: NumberFormat.DECIMAL,
        },
      },
    },
    headers: bodyHF.headers,
    footers: bodyHF.footers,
    children: bodyChildren.length > 0 ? bodyChildren : [new Paragraph({ children: [] })],
  });

  const doc = new Document({
    creator: author || 'Scriptorium',
    title: title || 'Documento Académico',
    description: meta.abstractPt || '',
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
                  size: ptToHalfPt(Math.max(9, profile.typography.fontSizePt - 2)),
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
  return new Uint8Array(ab);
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
