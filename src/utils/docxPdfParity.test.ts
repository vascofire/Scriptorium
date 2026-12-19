import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import JSZip from 'jszip';

(globalThis as unknown as { DOMParser: typeof DOMParser }).DOMParser ??=
  new JSDOM('').window.DOMParser;

import {
  BUILT_IN_PROFILES,
  DEFAULT_ACADEMIC_META,
  DEFAULT_PROJECT_CONFIG,
} from '../data/academicCatalog';
import { exportDocxViaAst } from './docxExport';
import { generateLatexDocument } from './latexExport';
import {
  buildPostTextualBlocks,
  buildPreTextualBlocks,
  DEFAULT_PAGED_LABELS_PT,
  paginateBlocksToPages,
} from './pagedPreview';
import {
  addAssetToWorkspace,
  buildProjectBundleZipBytes,
  createAcademicProjectWorkspace,
  parseProjectBundleZipBytes,
  removeAssetFromWorkspace,
} from './projectStorage';

const CM_TO_TWIPS = 566.929133858;

function getXmlAttr(tag: string, attrName: string): number | null {
  const regex = new RegExp(`w:${attrName}="(\\d+)"`);
  const m = tag.match(regex);
  return m ? Number(m[1]) : null;
}

test('Auditoria de paridade DOCX vs PDF (Paged Preview): estrutura e ordem ABNT 2024', async () => {
  const abnt = BUILT_IN_PROFILES.find((p) => p.id === 'abnt-2024') || BUILT_IN_PROFILES[0];
  const profile = {
    ...abnt,
    cover: {
      ...abnt.cover,
      enabled: true,
      includeSpine: true,
      includeCatalogCardSpace: true,
      includeApprovalSheet: true,
      includeListOfSymbols: true,
    },
  };
  const meta = {
    ...DEFAULT_ACADEMIC_META(),
    abstractPt: 'Este estudo analisa a modernização administrativa municipal.',
    keywordsPt: 'administração; modernização',
    abstractEn: 'This study analyzes municipal administrative modernization.',
    keywordsEn: 'administration; modernization',
    errata: 'Folha 8, linha 4 — onde se lê "analise", leia-se "análise".',
    symbols: [{ symbol: 'σ', description: 'Desvio-padrão' }],
    glossary: [{ term: 'Governança', definition: 'Coordenação institucional transparente.' }],
    appendices: [{ id: 'a1', title: 'Questionário', content: 'Pergunta 1 sobre serviços.' }],
    annexes: [{ id: 'x1', title: 'Lei Orgânica', content: 'Artigo 1.º da norma.' }],
    indexTerms: ['modernização administrativa'],
  };
  const docHtml = [
    '<h1>Introdução</h1>',
    '<p>A modernização administrativa exige rigor metodológico.</p>',
    '<h2>Objetivos</h2>',
    '<p>Avaliar o impacto nos serviços públicos.</p>',
    '<h1>Referências</h1>',
    '<p>SILVA, A. Gestão Pública Contemporânea. 2024.</p>',
  ].join('\n');

  const preBlocks = buildPreTextualBlocks({
    profile,
    academicMeta: meta,
    indices: {
      toc: [
        { level: 1, title: 'Introdução', numberLabel: '1' },
        { level: 2, title: 'Objetivos', numberLabel: '1.1' },
        { level: 1, title: 'Referências', numberLabel: '' },
      ],
      figures: [],
      tables: [],
      equations: [],
      footnotes: [],
    },
    pageMaps: {
      tocPageMap: { 0: '1', 1: '1', 2: '2' },
      figurePageMap: {},
      tablePageMap: {},
      sourceBlockToBodyPageIdx: { 0: 0, 1: 0, 2: 1 },
    },
    labels: DEFAULT_PAGED_LABELS_PT,
    contentWidthPx: 600,
    docTitle: 'Modernização Administrativa Municipal',
    docAuthor: 'Ana Silva',
    includeFormalFrontMatter: true,
  });

  const postBlocks = buildPostTextualBlocks({
    profile,
    academicMeta: meta,
    labels: DEFAULT_PAGED_LABELS_PT,
    contentWidthPx: 600,
    docHtml,
    bodyPages: [
      {
        bodyPageIndex: 0,
        usedHeightPx: 120,
        blocks: [
          {
            id: 'b1',
            tagName: 'H1',
            html: '<h1>Introdução</h1>',
            isPageBreak: false,
            forceNewPageBefore: false,
            keepWithNext: true,
            estimatedHeightPx: 36,
            footnotes: [],
          },
          {
            id: 'b2',
            tagName: 'P',
            html: '<p>A modernização administrativa exige rigor metodológico.</p>',
            isPageBreak: false,
            forceNewPageBefore: false,
            keepWithNext: false,
            estimatedHeightPx: 40,
            footnotes: [],
          },
        ],
        footnotes: [],
      },
    ],
    bodySheetNumberings: [
      {
        sheetIndex: 0,
        kind: 'body',
        pageNumberLabel: '1',
        runningHeadLabel: '',
        numberPosition: 'top-right',
      },
    ],
  });

  const preHtml = preBlocks.map((b) => b.html).join('\n');
  const postPages = paginateBlocksToPages(postBlocks, 780);
  const postHtml = postPages.map((p) => p.blocks.map((b) => b.html).join('')).join('\n');
  const pdfCombined = `${preHtml}\n${docHtml}\n${postHtml}`;

  const docxBytes = await exportDocxViaAst({
    title: 'Modernização Administrativa Municipal',
    author: 'Ana Silva',
    docHtml,
    markdownDocument: '',
    profile,
    meta,
    citationStyle: 'abnt-2023',
    citations: [],
    modeId: 'monografia',
  });
  const zip = await JSZip.loadAsync(docxBytes);
  const docXml = (await zip.file('word/document.xml')?.async('string')) || '';

  const preMarkers: { label: string; pdf: RegExp; docx: RegExp }[] = [
    { label: 'Lombada', pdf: /LOMBADA|Lombada/i, docx: /LOMBADA|Lombada/i },
    { label: 'Errata', pdf: /ERRATA|Errata/i, docx: /ERRATA|Errata/i },
    { label: 'Resumo', pdf: /RESUMO|Resumo/i, docx: /RESUMO|Resumo/i },
    { label: 'Abstract', pdf: /ABSTRACT|Abstract/i, docx: /ABSTRACT|Abstract/i },
    { label: 'Lista de Símbolos', pdf: /LISTA DE SÍMBOLOS|Lista de Símbolos/i, docx: /LISTA DE SÍMBOLOS|Lista de Símbolos/i },
    { label: 'Sumário', pdf: /SUMÁRIO|Sumário/i, docx: /SUMÁRIO|Sumário/i },
  ];

  let prevPdfIdx = -1;
  let prevDocxIdx = -1;
  for (const marker of preMarkers) {
    const pdfMatch = pdfCombined.match(marker.pdf);
    const docxMatch = docXml.match(marker.docx);
    assert.ok(pdfMatch && typeof pdfMatch.index === 'number', `PDF missing: ${marker.label}`);
    assert.ok(docxMatch && typeof docxMatch.index === 'number', `DOCX missing: ${marker.label}`);
    assert.ok(
      pdfMatch.index >= prevPdfIdx,
      `PDF pre-textual out of order at ${marker.label} (${pdfMatch.index} < ${prevPdfIdx})`
    );
    assert.ok(
      docxMatch.index >= prevDocxIdx,
      `DOCX pre-textual out of order at ${marker.label} (${docxMatch.index} < ${prevDocxIdx})`
    );
    prevPdfIdx = pdfMatch.index;
    prevDocxIdx = docxMatch.index;
  }

  // Compare body & post-textual section headings strictly after the Sumário section
  const tocEndPdf = pdfCombined.indexOf('</ul>', prevPdfIdx);
  const pdfBodyPost = pdfCombined.slice(tocEndPdf > prevPdfIdx ? tocEndPdf : prevPdfIdx);
  const docxTocEnd = docXml.indexOf('</w:sectPr>', prevDocxIdx);
  const docxBodyPost = docXml.slice(docxTocEnd > prevDocxIdx ? docxTocEnd : prevDocxIdx);

  const findFrom = (src: string, re: RegExp, fromIdx: number): number => {
    const slice = src.slice(Math.max(0, fromIdx));
    const m = slice.match(re);
    return m && typeof m.index === 'number' ? Math.max(0, fromIdx) + m.index : -1;
  };

  const bodyPostMarkers: { label: string; pdf: RegExp; docx: RegExp }[] = [
    { label: 'H1 Introdução', pdf: /INTRODUÇÃO|Introdução/i, docx: /INTRODUÇÃO|Introdução/i },
    { label: 'H2 Objetivos', pdf: /OBJETIVOS|Objetivos/i, docx: /OBJETIVOS|Objetivos/i },
    { label: 'Referências', pdf: /REFERÊNCIAS|Referências/i, docx: /REFERÊNCIAS|Referências/i },
    { label: 'Glossário', pdf: /GLOSSÁRIO|Glossário/i, docx: /GLOSSÁRIO|Glossário/i },
    { label: 'APÊNDICE A', pdf: /APÊNDICE A — Questionário/, docx: /APÊNDICE A — Questionário/ },
    { label: 'ANEXO A', pdf: /ANEXO A — Lei Orgânica/, docx: /ANEXO A — Lei Orgânica/ },
    { label: 'Índice remissivo', pdf: /ÍNDICE|Índice/i, docx: /ÍNDICE|Índice/i },
  ];

  let cursorPdf = 0;
  let cursorDocx = 0;
  for (const marker of bodyPostMarkers) {
    const pdfIdx = findFrom(pdfBodyPost, marker.pdf, cursorPdf);
    const docxIdx = findFrom(docxBodyPost, marker.docx, cursorDocx);
    assert.ok(pdfIdx >= 0, `PDF body/post missing or out of order: ${marker.label}`);
    assert.ok(docxIdx >= 0, `DOCX body/post missing or out of order: ${marker.label}`);
    cursorPdf = pdfIdx;
    cursorDocx = docxIdx;
  }
});

test('Auditoria de paridade DOCX vs PDF: dimensões A4 e margens UCAN (3/2/3,5/2 cm)', async () => {
  const ucan = BUILT_IN_PROFILES.find((p) => p.id === 'ucan-isup-jp2');
  assert.ok(ucan, 'Perfil ucan-isup-jp2 deve existir');
  assert.equal(ucan.page.size, 'A4');
  assert.equal(ucan.page.marginTopCm, 3);
  assert.equal(ucan.page.marginBottomCm, 2);
  assert.equal(ucan.page.marginLeftCm, 3.5);
  assert.equal(ucan.page.marginRightCm, 2);

  const bytes = await exportDocxViaAst({
    title: 'TFC UCAN ISUP',
    author: 'Estudante',
    docHtml: '<h1>Introdução</h1><p>Texto de verificação de margens.</p>',
    markdownDocument: '',
    profile: ucan,
    meta: DEFAULT_ACADEMIC_META(),
    citationStyle: 'apa-7',
    citations: [],
    modeId: 'monografia',
  });
  const zip = await JSZip.loadAsync(bytes);
  const docXml = (await zip.file('word/document.xml')?.async('string')) || '';

  const pgSzMatch = docXml.match(/<w:pgSz\b[^>]*\/>/);
  assert.ok(pgSzMatch, 'w:pgSz deve existir no DOCX');
  const width = getXmlAttr(pgSzMatch[0], 'w');
  const height = getXmlAttr(pgSzMatch[0], 'h');
  assert.equal(width, 11906, 'Largura A4 em twips');
  assert.equal(height, 16838, 'Altura A4 em twips');

  const pgMarMatches = [...docXml.matchAll(/<w:pgMar\b[^>]*\/>/g)];
  assert.ok(pgMarMatches.length >= 1, 'w:pgMar deve existir no DOCX');
  const lastPgMar = pgMarMatches[pgMarMatches.length - 1][0];
  const expectedTop = Math.round(3 * CM_TO_TWIPS);
  const expectedBottom = Math.round(2 * CM_TO_TWIPS);
  const expectedLeft = Math.round(3.5 * CM_TO_TWIPS);
  const expectedRight = Math.round(2 * CM_TO_TWIPS);

  assert.ok(Math.abs((getXmlAttr(lastPgMar, 'top') ?? -1) - expectedTop) <= 5);
  assert.ok(Math.abs((getXmlAttr(lastPgMar, 'bottom') ?? -1) - expectedBottom) <= 5);
  assert.ok(Math.abs((getXmlAttr(lastPgMar, 'left') ?? -1) - expectedLeft) <= 5);
  assert.ok(Math.abs((getXmlAttr(lastPgMar, 'right') ?? -1) - expectedRight) <= 5);
});

test('Pacote .ZIP multi-ficheiro: round-trip de figuras/, anexos/, imagens inline e pós-textuais', async () => {
  const inlinePngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const inlinePngDataUrl = `data:image/png;base64,${inlinePngBase64}`;
  const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>').toString('base64')}`;
  const txtDataUrl = `data:text/plain;base64,${Buffer.from('Instrumento auxiliar de recolha de dados.').toString('base64')}`;

  let ws = createAcademicProjectWorkspace({
    name: 'Tese Luanda 2026',
    projectConfig: {
      ...DEFAULT_PROJECT_CONFIG(),
      academicMeta: {
        ...DEFAULT_ACADEMIC_META(),
        appendices: [{ id: 'a1', title: 'Roteiro de Entrevista', content: 'Pergunta 1.' }],
        annexes: [{ id: 'x1', title: 'Portaria Oficial', content: 'Extrato legal.' }],
      },
    },
    initialSections: [
      {
        title: 'Introdução',
        content: `# Introdução\n\n![Gráfico inline](${inlinePngDataUrl})\n\nTexto da introdução.`,
      },
    ],
    citations: [],
    readingNotes: [],
  });

  ws = addAssetToWorkspace(ws, {
    folder: 'figuras',
    filename: 'diagrama-arquitetura.svg',
    mimeType: 'image/svg+xml',
    dataUrl: svgDataUrl,
  });
  ws = addAssetToWorkspace(ws, {
    folder: 'anexos',
    filename: 'nota-tecnica.txt',
    mimeType: 'text/plain',
    dataUrl: txtDataUrl,
  });
  assert.equal(ws.assets?.length, 2);

  // Test remove helper as well
  const extra = addAssetToWorkspace(ws, {
    folder: 'anexos',
    filename: 'temporario.txt',
    mimeType: 'text/plain',
    dataUrl: txtDataUrl,
  });
  const tempId = extra.assets!.find((a) => a.filename === 'temporario.txt')!.id;
  const cleaned = removeAssetFromWorkspace(extra, tempId);
  assert.equal(cleaned.assets?.length, 2);

  const { bytes } = await buildProjectBundleZipBytes(ws);
  const zip = await JSZip.loadAsync(bytes);
  const entryNames = Object.keys(zip.files);

  assert.ok(entryNames.includes('figuras/diagrama-arquitetura.svg'));
  assert.ok(entryNames.includes('figuras/figura-inline-01.png'));
  assert.ok(entryNames.includes('anexos/nota-tecnica.txt'));
  assert.ok(
    entryNames.some((n) => n.startsWith('anexos/apendice-a-') && n.endsWith('.md')),
    'Apêndice estruturado deve ser exportado em anexos/'
  );
  assert.ok(
    entryNames.some((n) => n.startsWith('anexos/anexo-a-') && n.endsWith('.md')),
    'Anexo estruturado deve ser exportado em anexos/'
  );

  // Round-trip re-import
  const parsed = await parseProjectBundleZipBytes(bytes, 'Fallback');
  const restoredAssets = parsed.workspace.assets || [];
  assert.equal(
    restoredAssets.length,
    2,
    'Apenas os ficheiros explícitos devem regressar em workspace.assets (sem duplicar inline/apêndices auto-exportados)'
  );
  assert.ok(
    restoredAssets.some((a) => a.folder === 'figuras' && a.filename === 'diagrama-arquitetura.svg')
  );
  assert.ok(
    restoredAssets.some((a) => a.folder === 'anexos' && a.filename === 'nota-tecnica.txt')
  );
  assert.ok(
    !parsed.workspace.sections.some((s) => /apendice-a-|anexo-a-/i.test(s.filename)),
    'Ficheiros de anexos/ não devem entrar como secções do corpo'
  );
});

test('Duplex (frente e verso): DOCX gera mirrorMargins, evenAndOddHeaders e oddPage; LaTeX gera twoside,openright e cleardoublepage', async () => {
  const abnt = BUILT_IN_PROFILES.find((p) => p.id === 'abnt-2024') || BUILT_IN_PROFILES[0];
  const duplexProfile = {
    ...abnt,
    headings: {
      ...abnt.headings,
      primarySectionNewPage: true,
    },
    pagination: {
      ...abnt.pagination,
      doubleSided: true,
    },
  };
  const docHtml = [
    '<h1>Introdução</h1>',
    '<p>Primeiro capítulo do trabalho em impressão frente e verso.</p>',
    '<h1>Metodologia</h1>',
    '<p>Segundo capítulo que deve iniciar em página ímpar.</p>',
  ].join('\n');

  const bytes = await exportDocxViaAst({
    title: 'Dissertação Frente e Verso',
    author: 'Autor Teste',
    docHtml,
    markdownDocument: '',
    profile: duplexProfile,
    meta: {
      ...DEFAULT_ACADEMIC_META(),
      abstractPt: 'Resumo de validação frente e verso.',
    },
    citationStyle: 'abnt-2023',
    citations: [],
    modeId: 'dissertacao',
  });

  const zip = await JSZip.loadAsync(bytes);
  const docXml = (await zip.file('word/document.xml')?.async('string')) || '';
  const settingsXml = (await zip.file('word/settings.xml')?.async('string')) || '';

  assert.match(settingsXml, /<w:mirrorMargins\b/, 'DOCX deve conter w:mirrorMargins em settings.xml');
  assert.match(settingsXml, /<w:evenAndOddHeaders\b/, 'DOCX deve conter w:evenAndOddHeaders em settings.xml');
  const oddPageMatches = docXml.match(/<w:type\s+w:val="oddPage"\/>/g) || [];
  assert.ok(
    oddPageMatches.length >= 2,
    `DOCX duplex deve gerar quebras de secção oddPage para pré-textuais, corpo e capítulos (encontrados: ${oddPageMatches.length})`
  );

  // LaTeX ABNT (abntex2) duplex
  const latexAbnt = generateLatexDocument({
    title: 'Dissertação Frente e Verso',
    author: 'Autor Teste',
    docHtml,
    profile: duplexProfile,
    meta: { ...DEFAULT_ACADEMIC_META(), abstractPt: 'Resumo.' },
    citationStyle: 'abnt-2023',
    citations: [],
  });
  assert.match(latexAbnt.tex, /\\documentclass\[[^\]]*twoside,openright[^\]]*\]\{abntex2\}/);

  // LaTeX article (APA) duplex
  const apa = BUILT_IN_PROFILES.find((p) => p.id === 'apa-7-student') || BUILT_IN_PROFILES[0];
  const latexApa = generateLatexDocument({
    title: 'Artigo Frente e Verso',
    author: 'Autor Teste',
    docHtml: '<h1>Introdução</h1><p>Texto.</p><h1>Referências</h1><p>Ref.</p>',
    profile: {
      ...apa,
      headings: { ...apa.headings, primarySectionNewPage: true },
      pagination: { ...apa.pagination, doubleSided: true },
    },
    meta: DEFAULT_ACADEMIC_META(),
    citationStyle: 'apa-7',
    citations: [],
  });
  assert.match(latexApa.tex, /\\documentclass\[[^\]]*twoside[^\]]*\]\{article\}/);
  assert.match(latexApa.tex, /\\cleardoublepage/);
});

