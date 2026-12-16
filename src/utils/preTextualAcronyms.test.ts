import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import JSZip from 'jszip';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
if (typeof globalThis.DOMParser === 'undefined') {
  (globalThis as unknown as { DOMParser: typeof dom.window.DOMParser }).DOMParser =
    dom.window.DOMParser;
}
if (typeof globalThis.document === 'undefined') {
  (globalThis as unknown as { document: typeof dom.window.document }).document =
    dom.window.document;
}

import {
  BUILT_IN_PROFILES,
  DEFAULT_ACADEMIC_META,
  INITIAL_SAMPLE_CITATIONS,
} from '../data/academicCatalog';
import {
  auditNormCompliance,
  extractAcronymsFromHtml,
  extractDocumentIndices,
  normalizeAcronymList,
} from './academicEngine';
import { analyzeDissertation } from './writingAssistant';
import {
  buildPreTextualBlocks,
  DEFAULT_PAGED_LABELS_PT,
  paginateBlocksToPages,
} from './pagedPreview';
import { exportDocxViaAst } from './docxExport';
import { generateLatexDocument } from './latexExport';

const abntProfile = BUILT_IN_PROFILES.find((p) => p.id === 'abnt-2024')!;
const apaProfile = BUILT_IN_PROFILES.find((p) => p.id === 'apa-7-student')!;

test('extractAcronymsFromHtml deteta siglas, infere extensões, filtra numerais romanos e preserva edições', () => {
  const html = [
    '<h1>INTRODUÇÃO</h1>',
    '<h2>O papel da OMS no século XXI</h2>',
    '<p>Segundo a Organização Mundial da Saúde (OMS), a resposta ao SARS-CoV-2 exigiu coordenação com o SUS (Sistema Único de Saúde) no capítulo IV e no anexo XII.</p>',
    '<p>A norma ABNT (Associação Brasileira de Normas Técnicas) orienta relatórios técnicos e citações <span data-type="citation" data-cite-key="silva2024">(SILVA, 2024)</span> em IBGE.</p>',
  ].join('');

  const existing = [
    { acronym: 'IBGE', expansion: 'Instituto Brasileiro de Geografia e Estatística' },
    { acronym: 'OMS', expansion: '' },
  ];

  const { detected, merged } = extractAcronymsFromHtml(html, existing);
  const detectedCodes = detected.map((d) => d.acronym);

  assert.ok(detectedCodes.includes('OMS'));
  assert.ok(detectedCodes.includes('SUS'));
  assert.ok(detectedCodes.includes('ABNT'));
  assert.ok(detectedCodes.includes('IBGE'));
  // Roman numerals & uppercase heading words & 2-letter prepositions must be excluded
  assert.ok(!detectedCodes.includes('IV'));
  assert.ok(!detectedCodes.includes('XII'));
  assert.ok(!detectedCodes.includes('XXI'));
  assert.ok(!detectedCodes.includes('INTRODUÇÃO'));
  assert.ok(!detectedCodes.includes('SILVA'));

  const oms = merged.find((m) => m.acronym === 'OMS');
  const sus = merged.find((m) => m.acronym === 'SUS');
  const ibge = merged.find((m) => m.acronym === 'IBGE');

  assert.equal(oms?.expansion, 'Organização Mundial da Saúde');
  assert.equal(sus?.expansion, 'Sistema Único de Saúde');
  assert.equal(ibge?.expansion, 'Instituto Brasileiro de Geografia e Estatística');

  // Sorted alphabetically
  assert.deepEqual(
    merged.map((m) => m.acronym),
    normalizeAcronymList(merged).map((m) => m.acronym)
  );
});

test('buildPreTextualBlocks emite Dedicatória, Agradecimentos, Epígrafe e Lista de Abreviaturas e Siglas na ordem ABNT', () => {
  const meta = {
    ...DEFAULT_ACADEMIC_META(),
    dedication: 'Aos meus pais e professores.',
    acknowledgments: 'Agradeço ao orientador pela orientação rigorosa.\nÀ instituição pelo apoio.',
    epigraph: '«Saber é duvidar do óbvio.» — Autor',
    acronyms: [
      { acronym: 'SUS', expansion: 'Sistema Único de Saúde' },
      { acronym: 'OMS', expansion: 'Organização Mundial da Saúde' },
    ],
    abstractPt: 'Resumo do estudo.',
    abstractEn: 'Study abstract.',
  };

  const preBlocks = buildPreTextualBlocks({
    profile: abntProfile,
    academicMeta: meta,
    indices: {
      toc: [{ level: 1, title: 'Introdução', numberLabel: '1' }],
      figures: [],
      tables: [],
      equations: [],
      footnotes: [],
    },
    pageMaps: {
      tocPageMap: { 0: '9' },
      figurePageMap: {},
      tablePageMap: {},
      sourceBlockToBodyPageIdx: {},
    },
    labels: DEFAULT_PAGED_LABELS_PT,
    contentWidthPx: 540,
    docTitle: 'Monografia Completa',
    docAuthor: 'Joana Ribeiro',
    includeFormalFrontMatter: true,
  });

  const ids = preBlocks.map((b) => b.id);
  assert.ok(ids.includes('pre-dedication'));
  assert.ok(ids.includes('pre-acknowledgments'));
  assert.ok(ids.includes('pre-epigraph'));
  assert.ok(ids.includes('pre-acr-heading'));
  assert.ok(ids.includes('pre-acr-list'));

  assert.ok(ids.indexOf('pre-approval-sheet') < ids.indexOf('pre-dedication'));
  assert.ok(ids.indexOf('pre-dedication') < ids.indexOf('pre-acknowledgments'));
  assert.ok(ids.indexOf('pre-acknowledgments') < ids.indexOf('pre-epigraph'));
  assert.ok(ids.indexOf('pre-epigraph') < ids.indexOf('pre-abstract'));

  const acrListBlock = preBlocks.find((b) => b.id === 'pre-acr-list')!;
  assert.ok(acrListBlock.html.indexOf('OMS') < acrListBlock.html.indexOf('SUS'));

  const pages = paginateBlocksToPages(preBlocks, 780);
  // Folha de rosto + Aprovação + Dedicatória + Agradecimentos + Epígrafe + Resumo + Abstract + Sumário + Lista de Siglas
  assert.equal(pages.length, 9);
});

test('DOCX e LaTeX exportam Dedicatória, Agradecimentos, Epígrafe e Lista de Siglas (abnTeX2 e article)', async () => {
  const meta = {
    ...DEFAULT_ACADEMIC_META(),
    dedication: 'À minha família.',
    acknowledgments: 'Agradeço ao corpo docente.',
    epigraph: '«A dúvida é o princípio da sabedoria.»',
    acronyms: [
      { acronym: 'UNESCO', expansion: 'Organização das Nações Unidas para a Educação' },
      { acronym: 'ABNT', expansion: 'Associação Brasileira de Normas Técnicas' },
    ],
    abstractPt: 'Resumo em português.',
    keywords: ['educação', 'normas'],
  };

  const docHtml = '<h1>Introdução</h1><p>Texto principal com ABNT e UNESCO.</p>';

  // DOCX verification
  const docxBytes = await exportDocxViaAst({
    title: 'Dissertação de Teste',
    author: 'Carlos Almeida',
    docHtml,
    markdownDocument: '',
    profile: abntProfile,
    meta,
    modeId: 'dissertacao',
    citationStyle: 'abnt-2023',
    citations: INITIAL_SAMPLE_CITATIONS,
  });

  const zip = await JSZip.loadAsync(docxBytes);
  const xml = (await zip.file('word/document.xml')?.async('string')) || '';

  assert.match(xml, /À minha família\./);
  assert.match(xml, /AGRADECIMENTOS/);
  assert.match(xml, /Agradeço ao corpo docente\./);
  assert.match(xml, /A dúvida é o princípio da sabedoria/);
  assert.match(xml, /LISTA DE ABREVIATURAS E SIGLAS/);
  assert.match(xml, /Associação Brasileira de Normas Técnicas/);
  assert.ok(xml.indexOf('ABNT') < xml.indexOf('UNESCO'));

  // LaTeX abnTeX2 verification
  const abntLatex = generateLatexDocument({
    title: 'Dissertação de Teste',
    author: 'Carlos Almeida',
    docHtml,
    profile: abntProfile,
    meta,
    citationStyle: 'abnt-2023',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  assert.match(abntLatex.tex, /\\begin\{dedicatoria\}/);
  assert.match(abntLatex.tex, /\\begin\{agradecimentos\}/);
  assert.match(abntLatex.tex, /\\begin\{epigrafe\}/);
  assert.match(abntLatex.tex, /\\begin\{siglas\}/);
  assert.match(abntLatex.tex, /\\item\[ABNT\] Associação Brasileira de Normas Técnicas/);

  // LaTeX article verification with includeListOfAcronyms explicitly enabled
  const apaWithAcronyms = {
    ...apaProfile,
    cover: { ...apaProfile.cover, includeListOfAcronyms: true },
  };
  const articleLatex = generateLatexDocument({
    title: 'Artigo APA',
    author: 'Carlos Almeida',
    docHtml,
    profile: apaWithAcronyms,
    meta,
    citationStyle: 'apa-7',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  assert.match(articleLatex.tex, /\\section\*\{Agradecimentos\}/);
  assert.match(articleLatex.tex, /\\section\*\{Lista de Abreviaturas e Siglas\}/);
  assert.match(articleLatex.tex, /\\item\[UNESCO\]/);
});

test('auditNormCompliance sinaliza siglas por atualizar quando includeListOfAcronyms está ativo', () => {
  const docHtml =
    '<h1>Introdução</h1><p>A Organização Mundial da Saúde (OMS) e a Organização das Nações Unidas (ONU) atuam em conjunto com o IBGE.</p>';
  const analysis = analyzeDissertation({
    metaTitle: 'Estudo de Caso',
    headingTitle: 'Introdução',
    paragraphs: ['A Organização Mundial da Saúde (OMS) e a Organização das Nações Unidas (ONU) atuam em conjunto com o IBGE.'],
  });
  const meta = {
    ...DEFAULT_ACADEMIC_META(),
    acronyms: [],
  };

  const items = auditNormCompliance({
    profile: abntProfile,
    meta,
    title: 'Estudo de Caso',
    docHtml,
    analysis,
    library: INITIAL_SAMPLE_CITATIONS,
    modeId: 'monografia',
  });

  const acrItem = items.find((i) => i.id === 'norm-acronyms-incomplete');
  assert.ok(acrItem, 'Deve avisar sobre siglas detetadas ausentes da Lista de Siglas');
  assert.equal(acrItem.severity, 'info');
  assert.ok(acrItem.ruleSourceRef);
  assert.equal(extractDocumentIndices(docHtml).toc.length, 1);
});
