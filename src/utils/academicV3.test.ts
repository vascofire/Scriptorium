import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { JSDOM } from 'jsdom';
import * as CATALOG from '../data/academicCatalog';
import {
  BUILT_IN_PROFILES,
  DEFAULT_PROJECT_CONFIG,
  INITIAL_SAMPLE_CITATIONS,
  verifyAllCatalogSourceRefs,
} from '../data/academicCatalog';
import {
  auditNormCompliance,
  buildAcademicSkeletonHtml,
  buildContextualJuryQuestions,
  buildPrismaSvg,
  buildUnstuckSteps,
  evaluateCompassDrift,
  recommendMethodologyFromAnswers,
} from './academicEngine';
import { compileMathExpression, createDefaultChartSpec, renderChartSpecToSvg } from './chartSvg';
import {
  exportBibTeX,
  formatBibliographyEntryText,
  formatInlineCitation,
  parseBibTeX,
  parseRIS,
  validateCitations,
} from './citations';
import { exportDocxViaAst, exportDocxViaTemplatePatcher } from './docxExport';
import { renderLatexToSvg } from './mathSvg';
import { checkOrthographyConsistency } from './orthography';
import { analyzeDissertation } from './writingAssistant';

// O exportador usa DOMParser (existe no navegador); em Node usamos o do jsdom.
(globalThis as any).DOMParser ??= new JSDOM('').window.DOMParser;

test('all academic catalog entries carry valid traceable sourceRef metadata', () => {
  const res = verifyAllCatalogSourceRefs();
  assert.equal(res.valid, true, `Missing sourceRef on: ${res.missing.join(', ')}`);
});

test('orthography engine detects AO90 vs Pre-AO90 inconsistencies accurately', () => {
  const preAo90Text = ['Esta acção tem um objectivo actual muito claro.'];
  const ao90Issues = checkOrthographyConsistency(preAo90Text, 'ao90');
  assert.ok(ao90Issues.length >= 3);
  assert.ok(ao90Issues.some((i) => i.fixAction?.replace === 'ação'));
  assert.ok(ao90Issues.some((i) => i.fixAction?.replace === 'objetivo'));
  assert.ok(ao90Issues.some((i) => i.fixAction?.replace === 'atual'));

  const ao90Text = ['Esta ação tem um objetivo atual, considerando o facto e a secção 2.'];
  const preIssues = checkOrthographyConsistency(ao90Text, 'pre-ao90');
  assert.ok(preIssues.some((i) => i.fixAction?.replace === 'acção'));
  // Ensure pt-PT invariants like "facto" / "secção" do not trigger false swaps
  assert.equal(preIssues.some((i) => i.excerpt?.toLowerCase() === 'facto'), false);
});

test('citation formatting supports APA 7, APA 6, ABNT 2023, NP ISO 690, Vancouver and IEEE', () => {
  const sampleRef = INITIAL_SAMPLE_CITATIONS[0];
  const apa7Inline = formatInlineCitation(sampleRef, { style: 'apa-7', mode: 'parenthetical', locator: 'p. 12' });
  assert.ok(apa7Inline.includes('2013') && apa7Inline.includes('p. 12'));

  const abntInline = formatInlineCitation(sampleRef, { style: 'abnt-2023', mode: 'parenthetical' });
  assert.ok(abntInline.includes('GEHL, 2013'));

  const npInline = formatInlineCitation(sampleRef, { style: 'np-iso-690-2024', mode: 'parenthetical' });
  assert.ok(npInline.includes(sampleRef.authors[0].family.toUpperCase()));

  const apa6Bib = formatBibliographyEntryText(
    {
      ...sampleRef,
      type: 'book',
      publisher: 'Editora Académica',
      publisherPlace: 'Lisboa',
    },
    'apa-6',
    1
  );
  assert.ok(apa6Bib.includes('Lisboa: Editora Académica'));

  const npBib = formatBibliographyEntryText(sampleRef, 'np-iso-690-2024', 1);
  assert.ok(npBib.includes(sampleRef.authors[0].family.toUpperCase()));

  const vancInline = formatInlineCitation(sampleRef, { style: 'vancouver', mode: 'parenthetical', numericIndex: 4 });
  assert.equal(vancInline, '(4)');
  const ieeeInline = formatInlineCitation(sampleRef, { style: 'ieee', mode: 'parenthetical', numericIndex: 4 });
  assert.equal(ieeeInline, '[4]');
});

test('BibTeX and RIS parser/exporter roundtrip and missing citation audit work cleanly', () => {
  const bib = `@article{ferreira2024, author={Ferreira, Ana and Lopes, Rui}, title={Modelos de Coesão}, journal={Revista Lusófona}, year={2024}, doi={10.1234/rl.2024}}`;
  const parsedBib = parseBibTeX(bib);
  assert.equal(parsedBib.length, 1);
  assert.equal(parsedBib[0].authors.length, 2);
  assert.ok(exportBibTeX(parsedBib).includes('Modelos de Coesão'));

  const ris = `TY  - JOUR\nAU  - Costa, Pedro\nTI  - Metodologia Empírica\nJO  - Cadernos Científicos\nPY  - 2023\nER  -`;
  const parsedRis = parseRIS(ris);
  assert.equal(parsedRis.length, 1);
  assert.equal(parsedRis[0].issuedYear, '2023');

  const val = validateCitations(
    '<p>Conforme <span data-type="citation" data-cite-key="fantasma2025">(@fantasma2025)</span>.</p>',
    INITIAL_SAMPLE_CITATIONS
  );
  assert.ok(val.some((i) => i.citeKey === 'fantasma2025' && i.severity === 'error'));
  assert.ok(val.some((i) => i.severity === 'warning' && i.id.startsWith('cite-orphan-')));
});

test('math expression parser and SVG generator support Cartesian and Number Line charts safely', () => {
  const fn = compileMathExpression('0.5*x^2 - 1');
  assert.equal(fn(2), 1);
  assert.throws(() => compileMathExpression('process.exit(1)'));

  const cartSpec = createDefaultChartSpec('cartesian');
  const cartSvg = renderChartSpecToSvg(cartSpec);
  assert.equal(cartSvg.errors.length, 0);
  assert.ok(cartSvg.svg.includes('<svg') && cartSvg.svg.includes('</svg>'));

  const nlSpec = createDefaultChartSpec('number-line');
  const nlSvg = renderChartSpecToSvg(nlSpec);
  assert.equal(nlSvg.errors.length, 0);
  assert.ok(nlSvg.svg.includes('<svg') && nlSvg.svg.includes('<circle'));
});

test('MathJax TeX-to-SVG renders LaTeX formulas offline with valid single-style XML SVG', () => {
  const out = renderLatexToSvg('\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i', true);
  assert.equal(out.error, undefined);
  assert.ok(out.svg.includes('<svg'));
  assert.equal((out.svg.match(/<svg\b[^>]*>/i)?.[0].match(/\bstyle=/gi) || []).length, 1);
  assert.ok(out.dataUrl.startsWith('data:image/svg+xml'));
});

test('academic specialist engine computes compass drift, methodologies, skeletons, PRISMA and jury questions', () => {
  const cfg = DEFAULT_PROJECT_CONFIG();
  cfg.mode = 'dissertacao';
  cfg.compass.researchQuestion = 'Como a leitura crítica afeta o desempenho argumentativo?';
  cfg.compass.generalObjective = 'Avaliar o impacto da leitura crítica no desempenho argumentativo universitário.';
  cfg.compass.specificObjectives = [
    { id: 'o1', text: 'Medir a variação de desempenho argumentativo antes e depois da intervenção.' },
  ];

  const drift = evaluateCompassDrift(
    cfg.compass,
    ['1. Introdução', '2. Revisão de Literatura', '3. Metodologia'],
    ['Este trabalho analisa a leitura crítica no contexto universitário.', 'Medir o desempenho argumentativo antes da intervenção pedagógica.'],
    'Na última secção abordam-se aspetos administrativos gerais.',
    'dissertacao'
  );
  assert.equal(drift.alignedObjectivesCount, 1);

  const recs = recommendMethodologyFromAnswers({
    goalType: 'construir',
    usesNumbersAndTexts: 'ambos',
  });
  assert.equal(recs.methodologyId, 'design-science');

  const skel = buildAcademicSkeletonHtml({
    title: 'Estudo Piloto',
    modeId: 'dissertacao',
    methodologyId: 'mista',
    compass: cfg.compass,
  });
  assert.ok(skel.includes('<h1>') && skel.includes('Metodologia'));

  const prisma = buildPrismaSvg({
    identified: 240,
    duplicatesRemoved: 40,
    screened: 200,
    excludedScreening: 150,
    fullTextAssessed: 50,
    excludedFullText: 32,
    included: 18,
  });
  assert.ok(prisma.includes('<svg') && prisma.includes('PRISMA'));

  const analysis = analyzeDissertation({
    metaTitle: 'Título Teste',
    headingTitle: 'Secção',
    paragraphs: ['Texto curto.'],
  });
  const normItems = auditNormCompliance({
    profile: BUILT_IN_PROFILES[0],
    meta: cfg.academicMeta,
    title: 'Título Teste',
    docHtml: '<p>Texto curto.</p>',
    analysis,
    library: [],
    modeId: 'dissertacao',
  });
  assert.ok(normItems.length >= 1);

  const jury = buildContextualJuryQuestions({
    config: cfg,
    docHtml: '<p>Este estudo observa que o método causa melhoria imediata na amostra.</p>',
    library: [],
    checkedIds: {},
  });
  assert.ok(jury.length >= 3);
});

test('dual TypeScript OpenXML DOCX exporters produce valid PK ZIP packages with cover and references', async () => {
  const cfg = DEFAULT_PROJECT_CONFIG();
  cfg.academicMeta.institution = 'Universidade de Lisboa';
  cfg.academicMeta.course = 'Mestrado em Ciência de Dados';
  cfg.academicMeta.city = 'Lisboa';
  cfg.academicMeta.year = '2026';

  const html = `
    <h1>1. Introdução</h1>
    <p>Este estudo investiga métodos científicos segundo <span data-type="citation" data-cite-key="creswell2018">(Creswell &amp; Creswell, 2018)</span><sup data-type="footnote" data-note="Nota explicativa." data-index="1">[1]</sup>.</p>
    <h2>1.1 Equação de Referência</h2>
    <div data-type="equation" data-display="true" data-latex="E = mc^2" data-label="(1)"></div>
  `;

  const astBytes = await exportDocxViaAst({
    title: 'Análise Experimental em Educação',
    author: 'Joana Almeida',
    docHtml: html,
    markdownDocument: '# 1. Introdução\n\nTexto.',
    profile: BUILT_IN_PROFILES[0], // APA 7
    meta: cfg.academicMeta,
    modeId: 'dissertacao',
    citationStyle: 'apa-7',
    citations: INITIAL_SAMPLE_CITATIONS,
  });

  // Verify PK header and valid OOXML parts via JSZip
  assert.equal(astBytes[0], 0x50);
  assert.equal(astBytes[1], 0x4b);
  const astZip = await JSZip.loadAsync(astBytes);
  assert.ok(astZip.file('[Content_Types].xml'));
  const docXml = await astZip.file('word/document.xml')?.async('string');
  assert.ok(docXml && docXml.toUpperCase().includes('UNIVERSIDADE DE LISBOA') && docXml.includes('Análise Experimental'));

  // Notas de rodapé nativas do Word (não uma lista «Notas» no fim)
  assert.ok(docXml.includes('footnoteReference'), 'document.xml deve ter referência de nota nativa');
  const fnXml = await astZip.file('word/footnotes.xml')?.async('string');
  assert.ok(fnXml && fnXml.includes('Nota explicativa.'), 'footnotes.xml deve conter o texto da nota');
  assert.equal(docXml.includes('[1] Nota explicativa.'), false, 'não deve repetir a nota como lista no fim');
  // Títulos a preto (APA/ABNT): sem a cor azul predefinida do Word
  assert.ok(/<w:color w:val="000000"\/>/.test(docXml), 'títulos devem ter cor preta explícita');

  const tplBytes = await exportDocxViaTemplatePatcher({
    title: 'Análise Experimental em Educação',
    author: 'Joana Almeida',
    docHtml: html,
    markdownDocument: '# 1. Introdução\n\nTexto.',
    profile: BUILT_IN_PROFILES[2], // APA 6
    meta: cfg.academicMeta,
    modeId: 'dissertacao',
    citationStyle: 'apa-6',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  const tplZip = await JSZip.loadAsync(tplBytes);
  const customProps = await tplZip.file('docProps/custom.xml')?.async('string');
  assert.ok(customProps && customProps.includes('APA 6 Clássica'));
});

test('citation formatting: ABNT uppercase in parentheses, no double periods, no HTML entities in plain text', () => {
  const mk = (n: number) =>
    ({
      id: 'x', citeKey: 'k', type: 'article-journal', title: 'Um estudo', addedAt: 0,
      authors: Array.from({ length: n }, (_, i) => ({ family: `Silva${i}`, given: 'Ana' })),
      issuedYear: '2020', containerTitle: 'Revista X', volume: '3', issue: '2', pages: '1-10', doi: '10.1000/abc',
    }) as any;
  assert.equal(formatInlineCitation(mk(2), { style: 'abnt-2023', mode: 'parenthetical' }), '(SILVA0; SILVA1, 2020)');
  assert.equal(formatInlineCitation(mk(2), { style: 'abnt-2023', mode: 'narrative' }), 'Silva0 e Silva1 (2020)');
  const abntMany = formatBibliographyEntryText(mk(5), 'abnt-2023');
  assert.ok(abntMany.includes('et al. Um estudo'), abntMany);
  assert.equal(abntMany.includes('..'), false, abntMany);
  const apa = formatBibliographyEntryText(mk(2), 'apa-7');
  assert.ok(apa.includes('& Silva1'), apa);
  assert.equal(apa.includes('&amp;'), false, apa);
  // APA 7: 21+ autores -> 19 + reticências + último
  const apa22 = formatBibliographyEntryText(mk(22), 'apa-7');
  assert.ok(apa22.includes('... Silva21'), apa22);
  assert.ok(apa22.includes('Silva18'), apa22);
  assert.equal(apa22.includes('Silva19'), false, apa22);
});

test('catalog: only sources actually checked are marked verificado; the rest stay a_confirmar', () => {
  const { SOURCE_REFS } = CATALOG;
  for (const ref of Object.values(SOURCE_REFS) as any[]) {
    if (ref.status === 'verificado') assert.ok(ref.verifiedDate, `${ref.id} sem verifiedDate`);
    else assert.equal(ref.verifiedDate, undefined, `${ref.id} a_confirmar não deve ter verifiedDate`);
  }
});

test('«Estou preso» devolve sempre um caminho, ancorado na bússola e com fonte', () => {
  const empty = DEFAULT_PROJECT_CONFIG();
  empty.compass.problem = ''; empty.compass.researchQuestion = ''; empty.compass.generalObjective = '';
  empty.compass.specificObjectives = [];
  const drift0 = evaluateCompassDrift(empty.compass, [], [], '', 'dissertacao');
  const s0 = buildUnstuckSteps({ compass: empty.compass, drift: drift0, activeParagraphText: '' });
  assert.ok(s0.length >= 5);
  assert.equal(s0[0].kind, 'question');
  assert.ok(/problema/i.test(s0[0].body));
  s0.forEach((s) => assert.ok(s.sourceRef?.citation, `${s.id} sem sourceRef`));

  const cfg = DEFAULT_PROJECT_CONFIG();
  cfg.compass.problem = 'Congestionamento urbano agrava desigualdades de acesso';
  cfg.compass.researchQuestion = 'Como o congestionamento afeta o acesso aos serviços?';
  cfg.compass.generalObjective = 'Analisar o impacto do congestionamento no acesso aos serviços';
  cfg.compass.specificObjectives = [{ id: 'o1', text: 'Mapear tempos de deslocação até hospitais regionais' }];
  const drift1 = evaluateCompassDrift(cfg.compass, ['Introdução'], ['Texto sem relação.'], '', 'dissertacao');
  const s1 = buildUnstuckSteps({ compass: cfg.compass, drift: drift1, activeParagraphText: '' });
  assert.ok(s1[0].body.includes('Mapear tempos'), s1[0].body);
  // o bloqueio declarado reordena a cascata mas não remove nenhuma via
  const s2 = buildUnstuckSteps({ compass: cfg.compass, drift: drift1, activeParagraphText: '', blocker: 'leitura' });
  assert.equal(s2[0].kind, 'review');
  assert.equal(s2.length, s1.length);
});
