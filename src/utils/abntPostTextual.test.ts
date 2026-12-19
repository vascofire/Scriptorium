import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import JSZip from 'jszip';

(globalThis as unknown as { DOMParser: typeof DOMParser }).DOMParser ??=
  new JSDOM('').window.DOMParser;
import { BUILT_IN_PROFILES, DEFAULT_ACADEMIC_META } from '../data/academicCatalog';
import {
  buildSubjectIndexEntries,
  extractSymbolsFromHtml,
  formatPostTextualLetterLabel,
  normalizeGlossaryList,
  normalizeIndexTerms,
  normalizePostTextualBlocks,
  normalizeSymbolList,
} from './academicEngine';
import { exportDocxViaAst } from './docxExport';
import { generateLatexDocument } from './latexExport';
import {
  buildPostTextualBlocks,
  buildPreTextualBlocks,
  DEFAULT_PAGED_LABELS_PT,
  paginateBlocksToPages,
} from './pagedPreview';
import { isUnnumberedAcademicHeading } from './sectionBreakPolicy';

test('ABNT unnumbered headings recognize errata, lombada, and list of symbols', () => {
  assert.equal(isUnnumberedAcademicHeading('Errata'), true);
  assert.equal(isUnnumberedAcademicHeading('Lombada'), true);
  assert.equal(isUnnumberedAcademicHeading('Lista de Símbolos'), true);
  assert.equal(isUnnumberedAcademicHeading('Lista de Simbolos'), true);
  assert.equal(isUnnumberedAcademicHeading('List of Symbols'), true);
  assert.equal(isUnnumberedAcademicHeading('Glossário'), true);
  assert.equal(isUnnumberedAcademicHeading('APÊNDICE A — Questionário'), true);
  assert.equal(isUnnumberedAcademicHeading('ANEXO A — Norma Técnica'), true);
  assert.equal(isUnnumberedAcademicHeading('Índice'), true);
  assert.equal(isUnnumberedAcademicHeading('Metodologia'), false);
});

test('Symbol, glossary, post-textual label, and subject index helpers work accurately', () => {
  const html = `
    <h1>Introdução</h1>
    <p>A mobilidade urbana depende de <span data-type="equation" data-latex="\\alpha + \\beta \\cdot \\sigma = \\Delta"></span> e de ∑ valores.</p>
    <h2>Discussão</h2>
    <p>A mobilidade urbana influencia a coesão territorial.</p>
  `;

  const symRes = extractSymbolsFromHtml(html, [{ symbol: 'α', description: 'Peso inicial' }]);
  assert.ok(symRes.detected.some((d) => d.symbol === 'α'));
  assert.ok(symRes.detected.some((d) => d.symbol === 'β'));
  assert.ok(symRes.detected.some((d) => d.symbol === 'σ'));
  assert.ok(symRes.detected.some((d) => d.symbol === 'Δ'));
  assert.ok(symRes.detected.some((d) => d.symbol === '∑'));
  // Preserves user-supplied description
  assert.equal(symRes.merged.find((s) => s.symbol === 'α')?.description, 'Peso inicial');

  assert.deepEqual(
    normalizeSymbolList([
      { symbol: 'β', description: 'B' },
      { symbol: 'α', description: 'A' },
      { symbol: ' ', description: 'Ignorar' },
    ]).map((s) => s.symbol),
    ['α', 'β']
  );

  assert.deepEqual(
    normalizeGlossaryList([
      { term: 'Zonas', definition: 'Áreas delimitadas' },
      { term: 'Alavanca', definition: 'Mecanismo' },
    ]).map((g) => g.term),
    ['Alavanca', 'Zonas']
  );

  assert.equal(formatPostTextualLetterLabel(0), 'A');
  assert.equal(formatPostTextualLetterLabel(2), 'C');
  assert.equal(formatPostTextualLetterLabel(26), 'AA');

  const blocks = normalizePostTextualBlocks([
    { id: '1', title: 'Entrevista', content: 'Roteiro' },
    { id: '2', title: '', content: '' },
    { id: '3', title: 'Tabela Auxiliar', content: 'Dados' },
  ]);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].label, 'A');
  assert.equal(blocks[1].label, 'B');

  assert.deepEqual(normalizeIndexTerms(['Zebra', 'abelha', 'Abelha']), ['abelha', 'Zebra']);
  const indexEntries = buildSubjectIndexEntries(html, ['mobilidade urbana', 'coesão territorial']);
  const mob = indexEntries.find((e) => e.term === 'mobilidade urbana');
  assert.equal(mob?.count, 2);
  assert.deepEqual(mob?.sections, ['Introdução', 'Discussão']);
});

test('Paged preview renders spine, errata, symbols, glossary, appendix, annex, and index', () => {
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
    errata: 'Folha 5, linha 3 — onde se lê "teora", leia-se "teoria".',
    symbols: [{ symbol: 'σ', description: 'Desvio-padrão' }],
    glossary: [{ term: 'Resiliência', definition: 'Capacidade de adaptação urbana.' }],
    appendices: [{ id: 'a1', title: 'Questionário', content: 'Pergunta 1 sobre transporte.' }],
    annexes: [{ id: 'x1', title: 'Mapa Oficial', content: 'Extrato do plano diretor.' }],
    indexTerms: ['mobilidade urbana'],
  };

  const preBlocks = buildPreTextualBlocks({
    profile,
    academicMeta: meta,
    indices: { toc: [], figures: [], tables: [], equations: [], footnotes: [] },
    pageMaps: { tocPageMap: {}, figurePageMap: {}, tablePageMap: {}, sourceBlockToBodyPageIdx: {} },
    labels: DEFAULT_PAGED_LABELS_PT,
    contentWidthPx: 600,
    docTitle: 'Mobilidade Contemporânea',
    docAuthor: 'Ana Silva',
    includeFormalFrontMatter: true,
  });

  const ids = preBlocks.map((b) => b.id);
  assert.ok(ids.includes('pre-spine'));
  assert.ok(ids.includes('pre-errata'));
  assert.ok(ids.includes('pre-sym-heading'));
  assert.ok(ids.includes('pre-sym-list'));
  assert.ok(ids.indexOf('pre-spine') < ids.indexOf('pre-title-sheet'));
  assert.ok(ids.indexOf('pre-title-sheet') < ids.indexOf('pre-errata'));
  assert.ok(ids.indexOf('pre-errata') < ids.indexOf('pre-approval-sheet'));

  const postBlocks = buildPostTextualBlocks({
    profile,
    academicMeta: meta,
    labels: DEFAULT_PAGED_LABELS_PT,
    contentWidthPx: 600,
    docHtml: '<h1>Introdução</h1><p>A mobilidade urbana é central.</p>',
    bodyPages: [
      {
        bodyPageIndex: 0,
        usedHeightPx: 100,
        blocks: [
          {
            id: 'b1',
            tagName: 'P',
            html: '<p>A mobilidade urbana é central.</p>',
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

  const postPages = paginateBlocksToPages(postBlocks, 780);
  const allPostHtml = postPages.map((p) => p.blocks.map((b) => b.html).join('')).join('\n');
  assert.match(allPostHtml, /Glossário/i);
  assert.match(allPostHtml, /APÊNDICE A — Questionário/);
  assert.match(allPostHtml, /ANEXO A — Mapa Oficial/);
  assert.match(allPostHtml, /mobilidade urbana/);
  assert.match(allPostHtml, />1</);
});

test('DOCX and LaTeX exports include optional ABNT pre-textual and post-textual elements', async () => {
  const abnt = BUILT_IN_PROFILES.find((p) => p.id === 'abnt-2024') || BUILT_IN_PROFILES[0];
  const profile = {
    ...abnt,
    cover: {
      ...abnt.cover,
      enabled: true,
      includeSpine: true,
      includeListOfSymbols: true,
    },
  };
  const meta = {
    ...DEFAULT_ACADEMIC_META(),
    errata: 'Página 4, linha 2: corrigir data.',
    symbols: [{ symbol: 'Δ', description: 'Variação temporal' }],
    glossary: [{ term: 'Coesão', definition: 'Integração social e territorial.' }],
    appendices: [{ id: 'a1', title: 'Roteiro de Entrevista', content: 'Perguntas aplicadas.' }],
    annexes: [{ id: 'x1', title: 'Decreto Municipal', content: 'Texto legal de referência.' }],
    indexTerms: ['coesão'],
  };
  const docHtml = '<h1>Introdução</h1><p>A coesão territorial guia este estudo.</p>';

  const latexAbnt = generateLatexDocument({
    title: 'Estudo Metropolitano',
    author: 'Ana Silva',
    docHtml,
    profile,
    meta,
    citationStyle: 'abnt-2023',
    citations: [],
  });
  assert.match(latexAbnt.tex, /% Lombada \(ABNT NBR 12225\)/);
  assert.match(latexAbnt.tex, /\\begin\{errata\}/);
  assert.match(latexAbnt.tex, /\\begin\{simbolos\}/);
  assert.match(latexAbnt.tex, /\\postextual/);
  assert.match(latexAbnt.tex, /\\begin\{apendicesenv\}/);
  assert.match(latexAbnt.tex, /\\begin\{anexosenv\}/);
  assert.match(latexAbnt.tex, /Glossário/);
  assert.match(latexAbnt.tex, /Índice/);

  const apaProfile = {
    ...(BUILT_IN_PROFILES.find((p) => p.id === 'apa-7-student') || BUILT_IN_PROFILES[0]),
    cover: { ...abnt.cover, enabled: true, includeSpine: true, includeListOfSymbols: true },
  };
  const latexArticle = generateLatexDocument({
    title: 'Metropolitan Study',
    author: 'Ana Silva',
    docHtml,
    profile: apaProfile,
    meta,
    citationStyle: 'apa-7',
    citations: [],
  });
  assert.match(latexArticle.tex, /\\section\*\{Errata\}/);
  assert.match(latexArticle.tex, /\\section\*\{Lista de Símbolos\}/);
  assert.match(latexArticle.tex, /\\appendix/);
  assert.match(latexArticle.tex, /\\section\*\{Anexos\}/);

  const bytes = await exportDocxViaAst({
    title: 'Estudo Metropolitano',
    author: 'Ana Silva',
    docHtml,
    markdownDocument: '',
    profile,
    meta,
    citationStyle: 'abnt-2023',
    citations: [],
    modeId: 'monografia',
  });
  const zip = await JSZip.loadAsync(bytes);
  const docXml = (await zip.file('word/document.xml')?.async('string')) || '';
  assert.match(docXml, /LOMBADA|Lombada/);
  assert.match(docXml, /ERRATA|Errata/);
  assert.match(docXml, /LISTA DE SÍMBOLOS|Lista de Símbolos/);
  assert.match(docXml, /GLOSSÁRIO|Glossário/);
  assert.match(docXml, /APÊNDICE A — Roteiro de Entrevista/);
  assert.match(docXml, /ANEXO A — Decreto Municipal/);
  assert.match(docXml, /ÍNDICE|Índice/);
});
