import assert from 'node:assert/strict';
import test from 'node:test';
import JSZip from 'jszip';
import { JSDOM } from 'jsdom';
import {
  BUILT_IN_PROFILES,
  DEFAULT_PROJECT_CONFIG,
  INITIAL_SAMPLE_CITATIONS,
} from '../data/academicCatalog';
import { ARTICLE_TEMPLATES, INITIAL_SAMPLE_HTML } from '../data/editorialData';
import { buildAcademicSkeletonHtml, extractDocumentIndices } from './academicEngine';
import { exportDocxViaAst } from './docxExport';
import {
  computeHierarchicalHeadingNumbers,
  isEmptyTrailingReferencesPlaceholder,
  isPostTextualHeading,
  profileUsesAbntNoTrailingDot,
} from './headingNumbering';
import { generateLatexDocument } from './latexExport';
import { buildPagedBlocks } from './pagedPreview';

const dom = new JSDOM('');
(globalThis as any).DOMParser ??= dom.window.DOMParser;

test('hierarchical heading numbering respects ABNT no-dot H1, non-ABNT H1 dot, and post-textual exclusion', () => {
  const headings = [
    { level: 1, text: 'Introdução' },
    { level: 2, text: 'Contextualização' },
    { level: 1, text: 'Metodologia' },
    { level: 1, text: 'Referências' },
    { level: 1, text: 'Apêndice A — Questionário' },
    { level: 1, text: 'Anexos' },
  ];

  const abntNums = computeHierarchicalHeadingNumbers(headings, {
    enabled: true,
    trailingDotOnH1: false,
  });
  assert.deepEqual(abntNums, ['1', '1.1', '2', '', '', '']);

  const nonAbntNums = computeHierarchicalHeadingNumbers(headings, {
    enabled: true,
    trailingDotOnH1: true,
  });
  assert.deepEqual(nonAbntNums, ['1.', '1.1', '2.', '', '', '']);

  const disabledNums = computeHierarchicalHeadingNumbers(headings, {
    enabled: false,
    trailingDotOnH1: true,
  });
  assert.deepEqual(disabledNums, ['', '', '', '', '', '']);

  assert.equal(isPostTextualHeading('Referências Bibliográficas'), true);
  assert.equal(isPostTextualHeading('Análise dos Resultados'), false);
  assert.equal(
    isEmptyTrailingReferencesPlaceholder('Referências', [
      {
        tagName: 'P',
        text: '[As referências citadas no texto serão compiladas e formatadas aqui segundo a norma escolhida.]',
      },
    ]),
    true
  );
  assert.equal(
    isEmptyTrailingReferencesPlaceholder('Referências', [
      { tagName: 'P', text: 'SILVA, J. Manual de metodologia. Lisboa: Edições, 2024.' },
    ]),
    false
  );
});

test('extractDocumentIndices, buildPagedBlocks, DOCX and LaTeX stay synced with numberedSections & ABNT dot rules', async () => {
  const abntProfile =
    BUILT_IN_PROFILES.find((p) => p.standardFamily === 'abnt2024') ||
    BUILT_IN_PROFILES.find((p) => p.standardFamily === 'abnt2011') ||
    BUILT_IN_PROFILES[1];
  const apaProfile =
    BUILT_IN_PROFILES.find((p) => p.standardFamily === 'apa7') || BUILT_IN_PROFILES[0];

  assert.equal(profileUsesAbntNoTrailingDot(abntProfile), true);
  assert.equal(profileUsesAbntNoTrailingDot(apaProfile), false);

  const sampleHtml = [
    '<h1>Introdução</h1>',
    '<p>Estudo sobre mobilidade <span data-type="citation" data-cite-key="ascher2010">(Ascher, 2010)</span>.</p>',
    '<h2>Objetivos</h2>',
    '<p>Delimitação analítica.</p>',
    '<h1>Referências</h1>',
    '<p>[As referências citadas no texto serão compiladas e formatadas aqui segundo a norma escolhida.]</p>',
  ].join('');

  const abntIndices = extractDocumentIndices(sampleHtml, {
    numberedSections: true,
    trailingDotOnH1: false,
  });
  assert.deepEqual(
    abntIndices.toc.map((t) => `${t.numberLabel}|${t.title}`),
    ['1|Introdução', '1.1|Objetivos', '|Referências']
  );

  // Paged Preview marks post-textual headings & deduplicates empty trailing References placeholder
  const paged = buildPagedBlocks({
    bodyHtml: sampleHtml,
    bibliographyEntriesHtml: ['ASCHER, F. <em>Novos princípios do urbanismo</em>. 2010.'],
    referencesHeading: 'Referências',
    contentWidthPx: 560,
    profile: abntProfile,
    docTitle: 'Mobilidade Integrada',
    isAcademic: true,
  });
  const refBlocks = paged.filter((b) => /Referências/i.test(b.html));
  assert.equal(refBlocks.length, 1, 'Paged preview must not duplicate empty Referências placeholder');
  assert.ok(refBlocks[0].html.includes('data-post-textual="true"'));

  // Web mode Paged Preview prepends unnumbered document title banner outside H1..H6 counters
  const webPaged = buildPagedBlocks({
    bodyHtml: '<h1>Secção Um</h1><p>Conteúdo web.</p>',
    contentWidthPx: 560,
    profile: apaProfile,
    docTitle: 'Artigo Web Sustentável',
    isAcademic: false,
  });
  assert.equal(webPaged[0].id, 'doc-title-banner');
  assert.ok(webPaged[0].html.includes('Artigo Web Sustentável'));
  assert.ok(!webPaged[0].html.includes('<h1'));

  // DOCX export: ABNT ON -> "1 INTRODUÇÃO", "1.1 Objetivos", unnumbered "REFERÊNCIAS" once
  const cfg = DEFAULT_PROJECT_CONFIG();
  const abntDocxBytes = await exportDocxViaAst({
    title: 'Mobilidade Integrada',
    author: 'Autor Teste',
    docHtml: sampleHtml,
    markdownDocument: '',
    profile: abntProfile,
    meta: cfg.academicMeta,
    modeId: 'monografia',
    citationStyle: 'abnt-2023',
    citations: INITIAL_SAMPLE_CITATIONS,
    numberedSections: true,
  });
  const abntZip = await JSZip.loadAsync(abntDocxBytes);
  const abntXml = (await abntZip.file('word/document.xml')?.async('string')) || '';
  assert.ok(abntXml.includes('1 INTRODUÇÃO') || abntXml.includes('1 Introdução'));
  assert.equal(abntXml.includes('1. INTRODUÇÃO'), false);
  assert.ok(abntXml.includes('1.1 Objetivos') || abntXml.includes('1.1 OBJETIVOS'));
  assert.equal(abntXml.includes('2 REFERÊNCIAS'), false);
  assert.equal(abntXml.includes('As referências citadas no texto'), false);

  // DOCX export: override numberedSections=false on ABNT profile -> no numeric prefixes
  const unnumberedDocxBytes = await exportDocxViaAst({
    title: 'Mobilidade Integrada',
    author: 'Autor Teste',
    docHtml: sampleHtml,
    markdownDocument: '',
    profile: abntProfile,
    meta: cfg.academicMeta,
    modeId: 'monografia',
    citationStyle: 'abnt-2023',
    citations: INITIAL_SAMPLE_CITATIONS,
    numberedSections: false,
  });
  const unnumberedZip = await JSZip.loadAsync(unnumberedDocxBytes);
  const unnumberedXml = (await unnumberedZip.file('word/document.xml')?.async('string')) || '';
  assert.equal(unnumberedXml.includes('1 INTRODUÇÃO'), false);
  assert.equal(unnumberedXml.includes('1.1 Objetivos'), false);

  // DOCX export: Web mode includes unnumbered document title at body start
  const webDocxBytes = await exportDocxViaAst({
    title: 'Artigo Web Sustentável',
    author: 'Autor Web',
    docHtml: '<h1>Primeiro Ponto</h1><p>Texto inicial.</p>',
    markdownDocument: '',
    profile: apaProfile,
    meta: cfg.academicMeta,
    modeId: 'web',
    citationStyle: 'apa-7',
    citations: [],
    numberedSections: true,
  });
  const webZip = await JSZip.loadAsync(webDocxBytes);
  const webXml = (await webZip.file('word/document.xml')?.async('string')) || '';
  assert.ok(webXml.includes('Artigo Web Sustentável'));
  assert.ok(webXml.includes('1. Primeiro Ponto'));
  assert.equal(webXml.includes('1. Artigo Web Sustentável'), false);

  // LaTeX export: numberedSections=false emits secnumdepth=0 and post-textual Referências uses starred chapter/section
  const abntTexOut = generateLatexDocument({
    title: 'Mobilidade Integrada',
    author: 'Autor Teste',
    docHtml: sampleHtml,
    profile: abntProfile,
    meta: cfg.academicMeta,
    citationStyle: 'abnt-2023',
    citations: INITIAL_SAMPLE_CITATIONS,
    numberedSections: false,
  });
  assert.ok(abntTexOut.tex.includes('\\setcounter{secnumdepth}{0}'));
  assert.ok(abntTexOut.tex.includes('\\chapter*{Referências}'));
  assert.equal(abntTexOut.tex.includes('\\chapter{Referências}'), false);
});

test('uniform document creation keeps title out of body H1 across sample, skeletons, and templates', () => {
  assert.equal(INITIAL_SAMPLE_HTML.includes('Mobilidade e coesão nas metrópoles'), false);

  const cfg = DEFAULT_PROJECT_CONFIG();
  for (const modeId of ['monografia', 'dissertacao', 'tese-artigos', 'web'] as const) {
    const skel = buildAcademicSkeletonHtml({
      title: 'Título Exclusivo de Metadados',
      modeId,
      methodologyId: cfg.methodology,
      compass: cfg.compass,
    });
    assert.equal(
      skel.includes('Título Exclusivo de Metadados'),
      false,
      `${modeId} skeleton must not duplicate title inside body`
    );
    assert.match(skel, /<h1>/);
  }

  for (const tpl of ARTICLE_TEMPLATES) {
    if (tpl.id === 'blank') {
      assert.equal(/<h1>/i.test(tpl.html), false);
    }
  }
});
