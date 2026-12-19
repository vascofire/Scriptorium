import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILT_IN_PROFILES, DEFAULT_ACADEMIC_META } from '../data/academicCatalog';
import {
  buildPagedBlocks,
  buildPreTextualBlocks,
  buildSheetNumbering,
  computeDocumentPageMaps,
  DEFAULT_PAGED_LABELS_EN,
  extractTopLevelHtmlBlocks,
  getOuterNumberPosition,
  getPaperDimensionsPx,
  getPrintSheetConfig,
  getSheetMarginsPx,
  insertBlankVersoPagesForDuplex,
  paginateBlocksToPages,
  toRomanLower,
} from './pagedPreview';

const apaProfile = BUILT_IN_PROFILES.find((p) => p.id === 'apa-7-student') || BUILT_IN_PROFILES[0];
const abntProfile = BUILT_IN_PROFILES.find((p) => p.id === 'abnt-2024') || BUILT_IN_PROFILES[0];

test('extractTopLevelHtmlBlocks splits paragraphs, headings, tables and page breaks intact', () => {
  const html = [
    '<h1>Introdução</h1>',
    '<p>Primeiro parágrafo com <strong>negrito</strong>.</p>',
    '<hr data-type="page-break" class="page-break-marker">',
    '<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>',
  ].join('\n');

  const blocks = extractTopLevelHtmlBlocks(html);
  assert.equal(blocks.length, 4);
  assert.equal(blocks[0].tagName, 'H1');
  assert.equal(blocks[1].tagName, 'P');
  assert.equal(blocks[2].tagName, 'HR');
  assert.equal(blocks[3].tagName, 'TABLE');
});

test('paginateBlocksToPages splits explicit page breaks and height overflow across pages', () => {
  const blocks = buildPagedBlocks({
    bodyHtml: [
      '<p>Parágrafo um</p>',
      '<hr data-type="page-break">',
      '<p>Parágrafo dois</p>',
      '<p>Parágrafo três</p>',
      '<p>Parágrafo quatro</p>',
    ].join(''),
    contentWidthPx: 560,
    profile: apaProfile,
  });

  const measured: Record<string, number> = {
    'blk-0': 120,
    'blk-2': 250,
    'blk-3': 250,
    'blk-4': 250,
  };

  const pages = paginateBlocksToPages(blocks, 550, measured);
  assert.equal(pages.length, 3);
  assert.deepEqual(
    pages[0].blocks.map((b) => b.id),
    ['blk-0']
  );
  assert.deepEqual(
    pages[1].blocks.map((b) => b.id),
    ['blk-2', 'blk-3']
  );
  assert.deepEqual(
    pages[2].blocks.map((b) => b.id),
    ['blk-4']
  );
});

test('keepHeadingsWithNext pushes orphan heading at bottom of page to next page with its paragraph', () => {
  const blocks = buildPagedBlocks({
    bodyHtml: '<p>Bloco inicial longo</p><h2>Secção Seguinte</h2><p>Corpo da secção</p>',
    contentWidthPx: 560,
    profile: {
      ...apaProfile,
      pagination: { ...apaProfile.pagination, keepHeadingsWithNext: true },
    },
  });

  const measured: Record<string, number> = {
    'blk-0': 470,
    'blk-1': 40,
    'blk-2': 140,
  };

  const pages = paginateBlocksToPages(blocks, 540, measured);
  assert.equal(pages.length, 2);
  assert.deepEqual(
    pages[0].blocks.map((b) => b.id),
    ['blk-0']
  );
  assert.deepEqual(
    pages[1].blocks.map((b) => b.id),
    ['blk-1', 'blk-2']
  );
});

test('primarySectionNewPage forces non-first H1 onto a new page', () => {
  const blocks = buildPagedBlocks({
    bodyHtml: '<h1>Capítulo 1</h1><p>Texto 1</p><h1>Capítulo 2</h1><p>Texto 2</p>',
    contentWidthPx: 560,
    profile: {
      ...abntProfile,
      headings: { ...abntProfile.headings, primarySectionNewPage: true },
    },
  });

  const pages = paginateBlocksToPages(blocks, 900, {
    'blk-0': 40,
    'blk-1': 80,
    'blk-2': 40,
    'blk-3': 80,
  });

  assert.equal(pages.length, 2);
  assert.equal(pages[0].blocks[0].tagName, 'H1');
  assert.equal(pages[1].blocks[0].tagName, 'H1');
});

test('intra-block splitting divides long paragraphs with widow/orphan control and continuation no-indent', () => {
  const longText = Array.from({ length: 18 }, (_, i) => `Esta é a frase número ${i + 1} do argumento académico detalhado.`).join(' ');
  const blocks = buildPagedBlocks({
    bodyHtml: `<p>Introdução breve.</p><p>${longText}</p>`,
    contentWidthPx: 520,
    profile: apaProfile,
  });

  const pages = paginateBlocksToPages(
    blocks,
    400,
    {
      'blk-0': 140,
      'blk-1': 440,
    },
    { widowOrphanControl: true, lineHeightPx: 24 }
  );

  assert.equal(pages.length, 2);
  assert.equal(pages[0].blocks.length, 2);
  assert.match(pages[0].blocks[1].id, /blk-1__p1/);
  assert.match(pages[1].blocks[0].id, /blk-1__p2/);
  assert.match(pages[1].blocks[0].html, /data-split-cont="true"/);
});

test('intra-block splitting divides ordered lists preserving start numbering and tables repeating thead', () => {
  const listItems = Array.from({ length: 10 }, (_, i) => `<li>Item de análise ${i + 1} com descrição extensa.</li>`).join('');
  const tableRows = Array.from({ length: 8 }, (_, i) => `<tr><td>Linha ${i + 1}</td><td>Valor ${i + 1}</td></tr>`).join('');
  const html = `<ol>${listItems}</ol><table data-caption="Dados" data-table-id="t1"><thead><tr><th>Col A</th><th>Col B</th></tr></thead><tbody>${tableRows}</tbody></table>`;

  const blocks = buildPagedBlocks({
    bodyHtml: html,
    contentWidthPx: 520,
    profile: apaProfile,
  });

  const pages = paginateBlocksToPages(
    blocks,
    300,
    {
      'blk-0': 340,
      'blk-1': 340,
    },
    { widowOrphanControl: true, lineHeightPx: 22 }
  );

  assert.ok(pages.length >= 2);
  const allHtml = pages.flatMap((p) => p.blocks.map((b) => b.html)).join('\n');
  assert.match(allHtml, /<ol[^>]*start="/);
  assert.match(allHtml, /paged-table-cont/);
  assert.equal((allHtml.match(/<thead><tr><th>Col A<\/th>/g) || []).length, 2);
});

test('footnotes are collected per page and pre-textual pagination plus TOC page numbers update sheet numbering', () => {
  const html = [
    '<h1>Introdução</h1>',
    '<p>Texto com nota.<sup data-type="footnote" data-index="1" data-note="Primeira nota explicativa.">[1]</sup></p>',
    '<h1>Resultados</h1>',
    '<p>Segundo capítulo.<sup data-type="footnote" data-index="2" data-note="Segunda nota técnica.">[2]</sup></p>',
  ].join('');

  const blocks = buildPagedBlocks({
    bodyHtml: html,
    contentWidthPx: 520,
    profile: {
      ...abntProfile,
      headings: { ...abntProfile.headings, primarySectionNewPage: true },
    },
  });

  const bodyPages = paginateBlocksToPages(blocks, 500, {
    'blk-0': 40,
    'blk-1': 60,
    'blk-2': 40,
    'blk-3': 60,
  });

  assert.equal(bodyPages.length, 2);
  assert.equal(bodyPages[0].footnotes.length, 1);
  assert.equal(bodyPages[0].footnotes[0].note, 'Primeira nota explicativa.');
  assert.equal(bodyPages[1].footnotes.length, 1);
  assert.equal(bodyPages[1].footnotes[0].index, 2);

  // Simulate 2 pre-textual pages
  const sheets = buildSheetNumbering({
    hasCover: true,
    hasPreTextual: true,
    preTextualPageCount: 2,
    bodyPageCount: bodyPages.length,
    profile: {
      ...abntProfile,
      pagination: {
        ...abntProfile.pagination,
        coverNumbered: false,
        preTextualNumbering: 'roman-lower',
        bodyStartNumberAtOne: false,
      },
    },
    shortTitle: 'TESE',
    docTitle: 'Título',
  });

  assert.deepEqual(
    sheets.map((s) => s.pageNumberLabel),
    ['', 'ii', 'iii', '4', '5']
  );

  const bodySheetNumberings = sheets.filter((s) => s.kind === 'body');
  const maps = computeDocumentPageMaps({ bodyPages, bodySheetNumberings });
  assert.equal(maps.tocPageMap[0], '4');
  assert.equal(maps.tocPageMap[1], '5');

  const preBlocks = buildPreTextualBlocks({
    profile: {
      ...abntProfile,
      cover: { ...abntProfile.cover, includeAbstract: false, includeToc: true },
    },
    academicMeta: {
      ...DEFAULT_ACADEMIC_META(),
      year: '2026',
      keywords: [],
      runningHeadShort: 'TESE',
    },
    indices: {
      toc: [
        { level: 1, title: 'Introdução', numberLabel: '1' },
        { level: 1, title: 'Resultados', numberLabel: '2' },
      ],
      figures: [],
      tables: [],
      equations: [],
      footnotes: [],
    },
    pageMaps: maps,
    labels: DEFAULT_PAGED_LABELS_EN,
    contentWidthPx: 520,
  });

  const tocHtml = preBlocks.map((b) => b.html).join('');
  assert.match(tocHtml, /Table of Contents/);
  assert.match(tocHtml, />4<\/span>/);
  assert.match(tocHtml, />5<\/span>/);
});

test('buildSheetNumbering formats cover, roman-lower pre-textual, and continuous or reset body numbers', () => {
  assert.equal(toRomanLower(2), 'ii');
  assert.equal(toRomanLower(4), 'iv');

  const abntSheets = buildSheetNumbering({
    hasCover: true,
    hasPreTextual: true,
    bodyPageCount: 2,
    profile: {
      ...abntProfile,
      pagination: {
        ...abntProfile.pagination,
        coverNumbered: false,
        preTextualNumbering: 'roman-lower',
        bodyStartNumberAtOne: false,
      },
    },
    shortTitle: 'TESE',
    docTitle: 'Título',
  });

  assert.deepEqual(
    abntSheets.map((s) => s.pageNumberLabel),
    ['', 'ii', '3', '4']
  );

  // Under NBR 14724 default (coverNumbered: false, preTextualNumbering: 'none', bodyStartNumberAtOne: false):
  // uncounted cover does NOT increment body page numbers (2 pre-textual sheets => body starts at 3)
  const abntUncountedCoverSheets = buildSheetNumbering({
    hasCover: true,
    hasPreTextual: true,
    preTextualPageCount: 2,
    bodyPageCount: 2,
    profile: abntProfile,
    shortTitle: 'TESE',
    docTitle: 'Título',
  });

  assert.deepEqual(
    abntUncountedCoverSheets.map((s) => s.pageNumberLabel),
    ['', '', '', '3', '4']
  );

  const apaSheets = buildSheetNumbering({
    hasCover: true,
    hasPreTextual: false,
    bodyPageCount: 2,
    profile: {
      ...apaProfile,
      pagination: {
        ...apaProfile.pagination,
        coverNumbered: true,
        bodyStartNumberAtOne: true,
        runningHeadMode: 'apa6-prefix',
      },
    },
    shortTitle: 'ARTIGO',
    docTitle: 'Artigo',
  });

  assert.deepEqual(
    apaSheets.map((s) => s.pageNumberLabel),
    ['1', '1', '2']
  );
  assert.equal(apaSheets[0].runningHeadLabel, 'Running head: ARTIGO');
  assert.equal(apaSheets[1].runningHeadLabel, 'ARTIGO');
});

test('getPaperDimensionsPx returns valid A4 vs Letter dimensions', () => {
  const a4 = getPaperDimensionsPx({ ...apaProfile, page: { ...apaProfile.page, size: 'A4' } });
  const letter = getPaperDimensionsPx({ ...apaProfile, page: { ...apaProfile.page, size: 'Letter' } });
  assert.ok(a4.paperHeightPx > letter.paperHeightPx);
  assert.ok(letter.paperWidthPx > a4.paperWidthPx);
  assert.ok(a4.contentWidthPx > 320 && a4.contentHeightPx > 360);
});

test('buildPreTextualBlocks emits Folha de Rosto/CIP, Folha de Aprovação, Resumo, Sumário, and Lists on separate pages', () => {
  const preBlocks = buildPreTextualBlocks({
    profile: abntProfile,
    academicMeta: {
      ...DEFAULT_ACADEMIC_META(),
      abstractPt: 'Resumo do trabalho académico.',
      keywords: ['urbanismo', 'mobilidade'],
    },
    indices: {
      toc: [{ level: 1, title: 'Introdução', numberLabel: '1' }],
      figures: [{ index: 1, id: 'fig-1', caption: 'Mapa', source: 'Autor' }],
      tables: [{ index: 1, id: 'tbl-1', caption: 'Indicadores' }],
      equations: [],
      footnotes: [],
    },
    pageMaps: {
      tocPageMap: { 0: '7' },
      figurePageMap: { 'fig-1': '7' },
      tablePageMap: { 'tbl-1': '7' },
      sourceBlockToBodyPageIdx: {},
    },
    labels: DEFAULT_PAGED_LABELS_EN,
    contentWidthPx: 520,
    docTitle: 'Monografia ABNT',
    docAuthor: 'Ana Silva',
    includeFormalFrontMatter: true,
  });

  const prePages = paginateBlocksToPages(preBlocks, 780);
  assert.equal(prePages.length, 7);
  assert.match(prePages[0].blocks[0].html, /FICHA CATALOGRÁFICA/);
  assert.match(prePages[1].blocks[0].html, /FOLHA DE APROVAÇÃO/);
  assert.match(prePages[2].blocks[0].html, /Resumo do trabalho/);
  assert.match(prePages[3].blocks[0].html, />Abstract</);
  assert.match(prePages[4].blocks.map((b) => b.html).join(''), /List of Figures/);
  assert.match(prePages[5].blocks.map((b) => b.html).join(''), /List of Tables/);
  assert.match(prePages[6].blocks.map((b) => b.html).join(''), /Table of Contents/);
});

test('duplex printing mirrors margins, moves page numbers to outer corners, and emits @page :left/:right', () => {
  const dims = getPaperDimensionsPx(abntProfile);
  const oddMargins = getSheetMarginsPx(dims, 'odd', true);
  const evenMargins = getSheetMarginsPx(dims, 'even', true);
  assert.equal(oddMargins.left, dims.marginLeftPx);
  assert.equal(oddMargins.right, dims.marginRightPx);
  assert.equal(evenMargins.left, dims.marginRightPx);
  assert.equal(evenMargins.right, dims.marginLeftPx);
  assert.ok(dims.marginLeftPx > dims.marginRightPx);

  assert.equal(getOuterNumberPosition('top-right', 'odd', true), 'top-right');
  assert.equal(getOuterNumberPosition('top-right', 'even', true), 'top-left');
  assert.equal(getOuterNumberPosition('bottom-right', 'even', true), 'bottom-left');
  assert.equal(getOuterNumberPosition('bottom-center', 'even', true), 'bottom-center');
  assert.equal(getOuterNumberPosition('top-right', 'even', false), 'top-right');

  const simplexCss = getPrintSheetConfig('A4', false).cssPageRule;
  const duplexCss = getPrintSheetConfig('A4', true).cssPageRule;
  assert.doesNotMatch(simplexCss, /@page :left/);
  assert.match(duplexCss, /@page :left/);
  assert.match(duplexCss, /@page :right/);
});

test('duplex insertBlankVersoPagesForDuplex starts body and major sections on odd physical pages without visible verso numbers', () => {
  const blocks = buildPagedBlocks({
    bodyHtml: '<h1>Introdução</h1><p>Texto 1</p><h1>Metodologia</h1><p>Texto 2</p><h1>Referências</h1><p>REF 2024.</p>',
    contentWidthPx: 520,
    profile: {
      ...abntProfile,
      headings: { ...abntProfile.headings, primarySectionNewPage: true },
      pagination: { ...abntProfile.pagination, doubleSided: true },
    },
  });
  const rawPages = paginateBlocksToPages(blocks, 800, {
    'blk-0': 40,
    'blk-1': 80,
    'blk-2': 40,
    'blk-3': 80,
    'blk-4': 40,
    'blk-5': 80,
  });
  assert.equal(rawPages.length, 3);

  // Start on physical page 2 (even) -> should prepend blank verso so Intro lands on physical 3 (odd),
  // then blank verso on physical 4 so Metodologia lands on physical 5 (odd),
  // then blank verso on physical 6 so Referências lands on physical 7 (odd).
  const duplexPages = insertBlankVersoPagesForDuplex(rawPages, 2, true);
  assert.equal(duplexPages.length, 6);
  assert.equal(duplexPages[0].isBlankVerso, true);
  assert.equal(duplexPages[1].blocks[0].tagName, 'H1');
  assert.equal(duplexPages[2].isBlankVerso, true);
  assert.equal(duplexPages[3].blocks[0].tagName, 'H1');
  assert.equal(duplexPages[4].isBlankVerso, true);
  assert.equal(duplexPages[5].blocks[0].tagName, 'H1');

  const blankIndices = new Set(duplexPages.map((p, i) => (p.isBlankVerso ? i : -1)).filter((i) => i >= 0));
  const numbering = buildSheetNumbering({
    hasCover: true,
    hasPreTextual: false,
    preTextualPageCount: 0,
    bodyPageCount: duplexPages.length,
    profile: {
      ...abntProfile,
      pagination: {
        ...abntProfile.pagination,
        doubleSided: true,
        coverNumbered: false,
        preTextualNumbering: 'none',
        bodyStartNumberAtOne: true,
      },
    },
    shortTitle: '',
    docTitle: 'Tese',
    doubleSided: true,
    hasLeadingCoverVerso: false,
    blankBodyPageIndices: blankIndices,
  });

  // Physical sheets: 1=cover, 2=verso(blank), 3=intro(odd), 4=verso(blank), 5=metodologia(odd), 6=verso(blank), 7=refs(odd)
  assert.equal(numbering[0].side, 'odd');
  assert.equal(numbering[1].isBlankVerso, true);
  assert.equal(numbering[1].pageNumberLabel, '');
  assert.equal(numbering[2].side, 'odd');
  assert.equal(numbering[2].physicalPageNumber, 3);
  assert.equal(numbering[2].pageNumberLabel, '2');
  assert.equal(numbering[3].isBlankVerso, true);
  assert.equal(numbering[3].pageNumberLabel, '');
  assert.equal(numbering[4].side, 'odd');
  assert.equal(numbering[4].physicalPageNumber, 5);
  assert.equal(numbering[6].side, 'odd');
  assert.equal(numbering[6].physicalPageNumber, 7);
});



