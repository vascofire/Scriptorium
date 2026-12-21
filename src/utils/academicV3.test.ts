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
  assembleArgumentParagraph,
  auditNormCompliance,
  buildAcademicSkeletonHtml,
  buildAutoSectionLinksForChecklist,
  buildContextualJuryQuestions,
  buildPrismaSvg,
  buildUnstuckSteps,
  detectActiveAcademicPhase,
  evaluateArgumentStrength,
  evaluateCompassDrift,
  evaluatePhaseReadiness,
  evaluateReportingChecklist,
  extractDocumentIndices,
  formatChecklistSubmissionCsv,
  formatChecklistSubmissionMarkdown,
  recommendMethodologyFromAnswers,
  resolveCrossRefLabel,
  resolveDefaultChecklistForMethodology,
  syncCrossReferenceLabels,
} from './academicEngine';
import {
  addSectionToWorkspace,
  buildProjectBundleZipBytes,
  compileWorkspaceHtml,
  compileWorkspaceMarkdown,
  createAcademicProjectWorkspace,
  deleteSectionFromWorkspace,
  moveSectionInWorkspace,
  renameSectionInWorkspace,
} from './projectStorage';
import {
  compileMathExpression,
  createDefaultChartSpec,
  parseTabularCsvToChartData,
  renderChartSpecToSvg,
} from './chartSvg';
import {
  composeVisualBlockLatex,
  createDefaultVisualBlock,
  insertSnippetAtCursor,
  parseLatexToVisualBlock,
  resizeMatrixRows,
} from './equationVisual';
import {
  exportBibTeX,
  formatBibliographyEntryText,
  formatInlineCitation,
  parseBibTeX,
  parseRIS,
  validateCitations,
} from './citations';
import { exportDocxViaAst, exportDocxViaTemplatePatcher } from './docxExport';
import { buildDocxMathFromLatex, checkLatexOmmlSupport } from './mathOmml';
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
  assert.ok(abntInline.includes('Gehl, 2013'));
  const abntLegacyInline = formatInlineCitation(sampleRef, { style: 'abnt-2002', mode: 'parenthetical' });
  assert.ok(abntLegacyInline.includes('GEHL, 2013'));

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

test('citation formatting: ABNT Atual lowercase & Anterior uppercase in parentheses, no double periods, no HTML entities', () => {
  const mk = (n: number) =>
    ({
      id: 'x', citeKey: 'k', type: 'article-journal', title: 'Um estudo', addedAt: 0,
      authors: Array.from({ length: n }, (_, i) => ({ family: `Silva${i}`, given: 'Ana' })),
      issuedYear: '2020', containerTitle: 'Revista X', volume: '3', issue: '2', pages: '1-10', doi: '10.1000/abc',
    }) as any;
  assert.equal(formatInlineCitation(mk(2), { style: 'abnt-2023', mode: 'parenthetical' }), '(Silva0; Silva1, 2020)');
  assert.equal(formatInlineCitation(mk(2), { style: 'abnt-2002', mode: 'parenthetical' }), '(SILVA0; SILVA1, 2020)');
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

test('academic style presets apply per-part pt sizes cleanly to DOCX export and inline spans', async () => {
  const { applyAcademicStyleToProfile } = await import('./projectStorage');
  const { htmlStringToMarkdown, markdownToHtml } = await import('./markdown');
  const dom = new JSDOM('');
  (globalThis as any).document ??= dom.window.document;

  const customStyle = {
    id: 'acad-custom-test',
    name: 'Universidade Teste (18/15/13/11/9 pt)',
    isBuiltIn: false,
    fontFamily: 'Arial',
    lineSpacing: 1.5 as const,
    bodyPt: 11,
    h1Pt: 15,
    h2Pt: 13,
    h3Pt: 12,
    h4Pt: 11,
    coverTitlePt: 18,
    longQuotePt: 9,
    footnotePt: 8,
    h1Bold: true,
    h1Uppercase: true,
  };

  const mergedProfile = applyAcademicStyleToProfile(BUILT_IN_PROFILES[0], customStyle);
  assert.equal(mergedProfile.typography.fontSizePt, 11);
  assert.equal(mergedProfile.typography.h1SizePt, 15);
  assert.equal(mergedProfile.typography.h2SizePt, 13);
  assert.equal(mergedProfile.typography.coverTitleSizePt, 18);
  assert.equal(mergedProfile.typography.longQuoteSizePt, 9);
  assert.equal(mergedProfile.typography.footnoteSizePt, 8);
  assert.equal(mergedProfile.headings.h1Uppercase, true);

  const rawHtml =
    '<h1>Introdução</h1><h2>Subsecção</h2><p>Texto com <span data-font-size="14" style="font-size: 14pt;">destaque 14pt</span>.</p>';
  const md = htmlStringToMarkdown(rawHtml);
  assert.ok(md.includes('data-font-size="14"'), md);
  const roundTripHtml = markdownToHtml(md);
  assert.ok(roundTripHtml.includes('style="font-size: 14pt;"'), roundTripHtml);

  const cfg = DEFAULT_PROJECT_CONFIG();
  cfg.academicMeta.institution = 'Universidade Teste';
  const docxBytes = await exportDocxViaAst({
    title: 'Dissertação de Teste',
    author: 'Autor Teste',
    docHtml: roundTripHtml,
    markdownDocument: md,
    profile: mergedProfile,
    meta: cfg.academicMeta,
    modeId: 'dissertacao',
    citationStyle: 'apa-7',
    citations: INITIAL_SAMPLE_CITATIONS,
  });

  const zip = await JSZip.loadAsync(docxBytes);
  const docXml = (await zip.file('word/document.xml')?.async('string')) || '';
  // Cover title 18pt = 36 half-points, H1 15pt = 30 half-points, inline 14pt = 28 half-points, H1 uppercase
  assert.ok(docXml.includes('w:sz w:val="36"'), 'capa deve usar 18pt (36 half-pt)');
  assert.ok(docXml.includes('w:sz w:val="30"'), 'H1 deve usar 15pt (30 half-pt)');
  assert.ok(docXml.includes('w:sz w:val="28"'), 'span inline deve usar 14pt (28 half-pt)');
  assert.ok(docXml.includes('INTRODUÇÃO'), 'H1 deve respeitar h1Uppercase');
});

test('academic precision styles and per-paragraph overrides export to OpenXML DOCX cleanly', async () => {
  const { applyAcademicStyleToProfile, normalizeAcademicStylePreset } = await import('./projectStorage');
  const dom = new JSDOM('');
  (globalThis as any).document ??= dom.window.document;

  const normalized = normalizeAcademicStylePreset({
    id: 'acad-precision-test',
    name: 'Estilo Editorial Preciso',
    isBuiltIn: false,
    fontFamily: 'Georgia',
    lineSpacing: 1.35,
    bodyPt: 11.5,
    h1Pt: 15,
    h2Pt: 13,
    h3Pt: 12,
    h4Pt: 11.5,
    coverTitlePt: 18,
    longQuotePt: 10,
    footnotePt: 9,
    h1Bold: true,
    h1BorderBottom: true,
    h1SpaceBeforePt: 18,
    h1SpaceAfterPt: 8,
    defaultTextAlign: 'justify',
    firstLineIndentCm: 1.5,
    firstParaNoIndentAfterHeading: true,
    paragraphSpaceBeforePt: 2,
    paragraphSpaceAfterPt: 4,
    bodyLetterSpacingEm: -0.015,
    headingLetterSpacingEm: 0.03,
    hyphensAuto: true,
    textWrapPretty: true,
    numeralStyle: 'oldstyle',
    dropCapFirstParagraph: true,
    measureMaxCh: 65,
  });

  const profile = applyAcademicStyleToProfile(BUILT_IN_PROFILES[2], normalized);
  assert.equal(profile.typography.lineSpacing, 1.35);
  assert.equal(profile.typography.firstParaNoIndentAfterHeading, true);
  assert.equal(profile.typography.bodyLetterSpacingEm, -0.015);
  assert.equal(profile.headings.h1BorderBottom, true);

  const html = [
    '<h1>Enquadramento</h1>',
    '<p>Primeiro parágrafo logo após o título não deve ter avanço.</p>',
    '<p data-line-height="1.2" data-first-indent="-1.27" data-left-indent="1.27" data-letter-spacing="-0.02" style="line-height: 1.2; text-indent: -1.27cm; padding-left: 1.27cm; letter-spacing: -0.02em;">Parágrafo com recuo pendente e tracking próprio.</p>',
  ].join('');

  const cfg = DEFAULT_PROJECT_CONFIG();
  const docxBytes = await exportDocxViaAst({
    title: 'Teste Editorial',
    author: 'Autora',
    docHtml: html,
    markdownDocument: '# Enquadramento',
    profile,
    meta: cfg.academicMeta,
    modeId: 'dissertacao',
    citationStyle: 'abnt-2023',
    citations: INITIAL_SAMPLE_CITATIONS,
  });

  const zip = await JSZip.loadAsync(docxBytes);
  const docXml = (await zip.file('word/document.xml')?.async('string')) || '';
  // H1 bottom border present in OpenXML
  assert.ok(docXml.includes('<w:pBdr>'), 'H1 deve exportar borda inferior em OpenXML');
  // Custom line-height 1.2 => 288 (240 * 1.2)
  assert.ok(docXml.includes('w:line="288"'), 'Parágrafo com entrelinha 1.2 deve exportar w:line="288"');
  // Hanging indent 1.27cm => ~720 twips
  assert.ok(docXml.includes('w:hanging="720"'), 'Avanço pendente negativo deve exportar w:hanging="720"');
  // Character spacing (negative tracking) exported in w:spacing w:val="-..."
  assert.ok(/<w:spacing w:val="-[0-9]+"/.test(docXml), 'Tracking negativo deve exportar characterSpacing em twips');
});

test('expanded academic font catalog includes common fonts and exports inline font-family runs to DOCX', async () => {
  const { ACADEMIC_FONT_FAMILIES, resolveAcademicFontCss } = CATALOG;
  const ids = ACADEMIC_FONT_FAMILIES.map((f) => f.id);
  for (const required of [
    'Times New Roman',
    'Arial',
    'Calibri',
    'Georgia',
    'Garamond',
    'Cambria',
    'Palatino Linotype',
    'Verdana',
    'Latin Modern Roman',
    'Courier New',
  ]) {
    assert.ok(ids.includes(required), `Catálogo deve incluir ${required}`);
    assert.ok(resolveAcademicFontCss(required).includes(required), `CSS stack deve conter ${required}`);
  }

  const dom = new JSDOM('');
  (globalThis as any).document ??= dom.window.document;
  const cfg = DEFAULT_PROJECT_CONFIG();
  const docxBytes = await exportDocxViaAst({
    title: 'Teste Fontes Académicas',
    author: 'Autora',
    docHtml:
      '<p>Corpo padrão e <span data-font-family="Calibri" style="font-family: Calibri;">trecho em Calibri</span> e <span data-font-family="Garamond" style="font-family: Garamond;">Garamond</span>.</p>',
    markdownDocument: 'Corpo',
    profile: BUILT_IN_PROFILES[0],
    meta: cfg.academicMeta,
    modeId: 'dissertacao',
    citationStyle: 'apa-7',
    citations: INITIAL_SAMPLE_CITATIONS,
  });

  const zip = await JSZip.loadAsync(docxBytes);
  const docXml = (await zip.file('word/document.xml')?.async('string')) || '';
  assert.ok(docXml.includes('Calibri'), 'Run inline em Calibri deve exportar para DOCX');
  assert.ok(docXml.includes('Garamond'), 'Run inline em Garamond deve exportar para DOCX');
});

test('numbered figure/table indices and cross-reference label syncing work cleanly', () => {
  const html = [
    '<p>Veja a <span data-type="cross-ref" data-target-type="figure" data-target-id="fig-b">Figura 99</span> e a <span data-type="cross-ref" data-target-type="table" data-target-id="tbl-1">Tabela ?</span>.</p>',
    '<div data-type="chart-figure" data-figure-id="fig-a" data-caption="Figura 1 — Curva A"></div>',
    '<div data-type="chart-figure" data-figure-id="fig-b" data-caption="Curva B"></div>',
    '<table data-table-id="tbl-1" data-caption="Tabela 1 — Resumo da Amostra"><tbody><tr><td>1</td></tr></tbody></table>',
  ].join('');

  const indices = extractDocumentIndices(html);
  assert.equal(indices.figures.length, 2);
  assert.equal(indices.figures[0].caption, 'Curva A');
  assert.equal(indices.figures[1].index, 2);
  assert.equal(indices.tables.length, 1);
  assert.equal(indices.tables[0].caption, 'Resumo da Amostra');

  assert.equal(resolveCrossRefLabel(html, 'figure', 'fig-b'), 'Figura 2');
  assert.equal(resolveCrossRefLabel(html, 'table', 'tbl-1'), 'Tabela 1');

  const synced = syncCrossReferenceLabels(html);
  assert.ok(synced.includes('>Figura 2</span>'));
  assert.ok(synced.includes('>Tabela 1</span>'));
});

test('multi-file ProjectWorkspace supports section lifecycle, compilation and ZIP bundle export', async () => {
  const cfg = DEFAULT_PROJECT_CONFIG();
  cfg.mode = 'dissertacao';
  let ws = createAcademicProjectWorkspace({
    name: 'Tese de Teste',
    projectConfig: cfg,
    citations: INITIAL_SAMPLE_CITATIONS,
    readingNotes: [],
  });
  assert.ok(ws.sections.length >= 3);
  assert.ok(ws.sections[0].filename.startsWith('01-'));

  const added = addSectionToWorkspace(ws, 'Anexos Metodológicos', '# Anexos\n\nTexto extra.');
  ws = added.workspace;
  assert.ok(added.newSection.filename.endsWith('anexos-metodologicos.md'));

  ws = renameSectionInWorkspace(ws, added.newSection.id, 'Apêndices Finais');
  assert.ok(ws.sections.some((s) => s.title === 'Apêndices Finais'));

  const lastId = ws.sections[ws.sections.length - 1].id;
  ws = moveSectionInWorkspace(ws, lastId, 'up');
  assert.equal(ws.sections[ws.sections.length - 2].id, lastId);

  const countBeforeDelete = ws.sections.length;
  ws = deleteSectionFromWorkspace(ws, lastId);
  assert.equal(ws.sections.length, countBeforeDelete - 1);

  const compiledMd = compileWorkspaceMarkdown(ws);
  const compiledHtml = compileWorkspaceHtml(ws);
  assert.ok(compiledMd.includes('# '));
  assert.ok(compiledHtml.includes('<h1>'));

  const bundle = await buildProjectBundleZipBytes(ws);
  assert.ok(bundle.filename.endsWith('.zip'));
  const zip = await JSZip.loadAsync(bundle.bytes);
  assert.ok(zip.file('scriptorium.project.json'));
  assert.ok(zip.file('referencias.json'));
  assert.ok(zip.file('referencias.bib'));
  assert.ok(zip.file('fichamento-notas.json'));
  assert.ok(Object.keys(zip.files).some((k) => k.startsWith('secoes/') && k.endsWith('.md')));
});

test('applyApaPaperSizeOverride switches APA profiles between A4 and Letter without altering non-APA profiles', async () => {
  const { applyApaPaperSizeOverride } = await import('./projectStorage');
  const dom = new JSDOM('');
  (globalThis as any).document ??= dom.window.document;

  const apa7 = BUILT_IN_PROFILES.find((p) => p.id === 'apa-7-student')!;
  const abnt = BUILT_IN_PROFILES.find((p) => p.id === 'abnt-2024')!;

  const apaA4 = applyApaPaperSizeOverride(apa7, 'A4');
  const apaLetter = applyApaPaperSizeOverride(apa7, 'Letter');
  const abntIgnored = applyApaPaperSizeOverride(abnt, 'Letter');

  assert.equal(apaA4.page.size, 'A4');
  assert.equal(apaLetter.page.size, 'Letter');
  assert.equal(abntIgnored.page.size, 'A4');

  const cfg = DEFAULT_PROJECT_CONFIG();
  const a4Bytes = await exportDocxViaAst({
    title: 'APA A4',
    author: 'Autora',
    docHtml: '<p>Parágrafo de teste.</p>',
    markdownDocument: 'Parágrafo de teste.',
    profile: apaA4,
    meta: cfg.academicMeta,
    modeId: 'artigo-cientifico',
    citationStyle: 'apa-7',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  const a4Zip = await JSZip.loadAsync(a4Bytes);
  const a4Xml = (await a4Zip.file('word/document.xml')?.async('string')) || '';
  assert.ok(a4Xml.includes('w:w="11906"') && a4Xml.includes('w:h="16838"'));
});

test('Fase 4: all 6 phase guides and Walton argumentation schemes have full metadata and pure evaluators work accurately', () => {
  const { PHASE_WRITING_FLOWS, WALTON_ARGUMENT_SCHEMES } = CATALOG;
  assert.equal(PHASE_WRITING_FLOWS.length, 6);
  assert.deepEqual(
    PHASE_WRITING_FLOWS.map((p) => p.id),
    ['introducao', 'referencial', 'metodologia', 'resultados', 'discussao', 'conclusao']
  );

  assert.equal(WALTON_ARGUMENT_SCHEMES.length, 6);
  WALTON_ARGUMENT_SCHEMES.forEach((w) => {
    assert.ok(w.slots.length >= 2, `${w.id} precisa de slots`);
    assert.ok(w.criticalQuestions.length >= 3, `${w.id} precisa de questões críticas`);
    assert.ok(w.sourceRef?.citation, `${w.id} precisa de sourceRef`);
  });

  // Active phase detection across all 6 phases (including regression check: title ignores trailing headings)
  assert.equal(detectActiveAcademicPhase('', ['Título', 'Considerações finais']), 'introducao');
  assert.equal(
    detectActiveAcademicPhase('Os desafios da vida urbana contemporânea', ['Os desafios da vida urbana contemporânea', 'Considerações finais']),
    'introducao'
  );
  assert.equal(detectActiveAcademicPhase('1. Introdução'), 'introducao');
  assert.equal(detectActiveAcademicPhase('2. Enquadramento Teórico e Estado da Arte'), 'referencial');
  assert.equal(detectActiveAcademicPhase('3. Metodologia e Participantes'), 'metodologia');
  assert.equal(detectActiveAcademicPhase('4. Resultados Empíricos'), 'resultados');
  assert.equal(detectActiveAcademicPhase('5. Discussão Crítica e Limitações'), 'discussao');
  assert.equal(detectActiveAcademicPhase('6. Considerações Finais'), 'conclusao');

  // Phase readiness + compass anchor
  const cfg = DEFAULT_PROJECT_CONFIG();
  cfg.compass.researchQuestion = 'Como a leitura estruturada melhora a coesão académica?';
  cfg.compass.specificObjectives = [{ id: 'o1', text: 'Comparar notas pré e pós-intervenção.' }];
  const readiness = evaluatePhaseReadiness(
    'resultados',
    ['1. Introdução', '4. Resultados'],
    ['Texto introdutório.', 'Segundo Tabela 1, houve ganho positivo.'],
    cfg.compass
  );
  assert.equal(readiness.hasSectionInDoc, true);
  assert.ok(readiness.compassAnchorText.includes('1 objetivo(s) específico(s)'));

  // Argument strength X-ray
  const weakAbsolute = evaluateArgumentStrength(
    'Este modelo prova definitivamente que todos os alunos melhoram 100% garantido.'
  );
  assert.ok(weakAbsolute.absoluteClaimsFound.length >= 1);

  const balanced = evaluateArgumentStrength(
    'Segundo Silva (2023), a leitura estruturada tende a elevar a coesão textual (n = 48), uma vez que explicita relações lógicas, embora exija mediação docente na amostra observada.'
  );
  assert.equal(balanced.hasClaim, true);
  assert.equal(balanced.hasEvidenceOrCitation, true);
  assert.equal(balanced.hasConnectorOrWarrant, true);
  assert.equal(balanced.hasHedgingOrQualifier, true);
  assert.ok(balanced.score >= 90);

  // Argument assembly
  const assembled = assembleArgumentParagraph(
    ['a revisão dupla reduz erros', 'conforme observado nos dados'],
    'Os resultados sugerem que'
  );
  assert.equal(assembled, 'Os resultados sugerem que a revisão dupla reduz erros conforme observado nos dados.');
});

test('Fase 5: JARS/CONSORT/STROBE/COREQ/PRISMA reporting checklists link dynamically to document sections and export for submission', () => {
  const { REPORTING_CHECKLISTS } = CATALOG;
  const presetIds = REPORTING_CHECKLISTS.map((p) => p.id);
  for (const req of ['jars', 'consort', 'strobe', 'coreq', 'prisma', 'gramms', 'sanra']) {
    assert.ok(presetIds.includes(req), `Checklist em falta: ${req}`);
  }

  assert.equal(resolveDefaultChecklistForMethodology('experimental').id, 'consort');
  assert.equal(resolveDefaultChecklistForMethodology('observacional').id, 'strobe');
  assert.equal(resolveDefaultChecklistForMethodology('qualitativa').id, 'coreq');
  assert.equal(resolveDefaultChecklistForMethodology('revisao-sistematica').id, 'prisma');
  assert.equal(resolveDefaultChecklistForMethodology('survey').id, 'jars');

  const consort = REPORTING_CHECKLISTS.find((p) => p.id === 'consort')!;
  const sampleHtml = [
    '<h1>Ensaio Controlado de Leitura</h1>',
    '<h2>1. Introdução</h2>',
    '<p>O objetivo e as hipóteses experimentais visam testar o impacto na compreensão textual.</p>',
    '<h2>2. Metodologia e Aleatorização</h2>',
    '<p>A amostra foi alocada por aleatorização simples (ocultação dos avaliadores) com cálculo do tamanho amostral.</p>',
    '<h2>3. Resultados</h2>',
    '<p>O fluxo de participantes revelou efeito positivo com IC 95% significativo.</p>',
  ].join('\n');

  const outline: any[] = [
    { id: 'n0', kind: 'heading', level: 1, tagName: 'H1', text: 'Ensaio Controlado de Leitura', indexInParent: 0 },
    { id: 'n1', kind: 'heading', level: 2, tagName: 'H2', text: '1. Introdução', indexInParent: 2 },
    { id: 'n2', kind: 'heading', level: 2, tagName: 'H2', text: '2. Metodologia e Aleatorização', indexInParent: 4 },
    { id: 'n3', kind: 'heading', level: 2, tagName: 'H2', text: '3. Resultados', indexInParent: 6 },
  ];

  // Auto-detection + manual link override + checked flag
  const eval1 = evaluateReportingChecklist({
    preset: consort,
    outline,
    docHtml: sampleHtml,
    checkedIds: { 'consort-1': true, 'consort-5': true },
    sectionLinks: { 'consort-7': '3. Resultados' },
  });

  assert.equal(eval1.totalCount, consort.items.length);
  assert.equal(eval1.checkedCount, 2);
  assert.equal(eval1.reportedCount, 2);

  const item1 = eval1.items.find((i) => i.itemId === 'consort-1')!;
  assert.equal(item1.status, 'reportado');
  assert.equal(item1.linkedHeadingText, '1. Introdução');
  assert.equal(item1.linkedOutlineIndexInParent, 2);
  assert.ok(item1.evidenceSnippet?.includes('hipóteses experimentais'));

  const item5 = eval1.items.find((i) => i.itemId === 'consort-5')!;
  assert.equal(item5.status, 'reportado');
  assert.equal(item5.linkedHeadingText, '2. Metodologia e Aleatorização');

  const item7 = eval1.items.find((i) => i.itemId === 'consort-7')!;
  assert.equal(item7.isManualLink, true);
  assert.equal(item7.linkedHeadingText, '3. Resultados');
  assert.equal(item7.status, 'auto_sugerido'); // linked manually, not yet checked

  // Auto-bulk link populates unlinked detected headings cleanly
  const autoMap = buildAutoSectionLinksForChecklist({
    preset: consort,
    outline,
    docHtml: sampleHtml,
    existingLinks: { 'consort-7': '3. Resultados' },
  });
  assert.equal(autoMap['consort-1'], '1. Introdução');
  assert.equal(autoMap['consort-7'], '3. Resultados');

  // Export formats contain "Onde é reportado" column and criteria
  const mdExport = formatChecklistSubmissionMarkdown(eval1, 'Ensaio Controlado de Leitura');
  assert.ok(mdExport.includes('| Código | Secção Esperada | Critério | Onde é reportado | Estado |'));
  assert.ok(mdExport.includes('2. Metodologia e Aleatorização'));

  const csvExport = formatChecklistSubmissionCsv(eval1, 'Ensaio Controlado de Leitura');
  assert.ok(csvExport.includes('"Onde é reportado"'));
  assert.ok(csvExport.includes('"Reportado e verificado"'));
});

test('Fase 6: line, bar, and scatter charts render SVGs from data and import CSV/TSV with Portuguese comma decimals', () => {
  const lineSpec = createDefaultChartSpec('line');
  const lineRes = renderChartSpecToSvg({ ...lineSpec, showDataValues: true });
  assert.equal(lineRes.errors.length, 0);
  assert.ok(lineRes.svg.includes('<path d="M '));
  assert.ok(lineRes.svg.includes('Grupo Experimental'));
  assert.ok(lineRes.svg.includes('42'));

  const barSpec = createDefaultChartSpec('bar');
  const barRes = renderChartSpecToSvg(barSpec);
  assert.equal(barRes.errors.length, 0);
  assert.ok(barRes.svg.includes('<rect '));
  assert.ok(barRes.svg.includes('Grupo Controlo'));

  const scatterSpec = createDefaultChartSpec('scatter');
  const scatterRes = renderChartSpecToSvg(scatterSpec);
  assert.equal(scatterRes.errors.length, 0);
  assert.ok(scatterRes.svg.includes('<circle '));
  assert.ok(scatterRes.svg.includes('stroke-dasharray="5 4"')); // OLS trendline
  assert.ok(scatterRes.svg.includes('Amostra observada')); // scatter legend

  // Manual bounds work
  const boundedBar = renderChartSpecToSvg({
    ...barSpec,
    autoBounds: false,
    yMin: 20,
    yMax: 120,
  });
  assert.equal(boundedBar.errors.length, 0);
  assert.ok(boundedBar.svg.includes('>120</text>'));

  // Semicolon CSV with Portuguese comma decimals
  const ptCsv = 'Ano;Grupo A;Grupo B\n2022;12,5;10,2\n2023;18,4;14,7';
  const parsedBar = parseTabularCsvToChartData(ptCsv, 'bar');
  assert.deepEqual(parsedBar.categories, ['2022', '2023']);
  assert.equal(parsedBar.dataSeries.length, 2);
  assert.deepEqual(parsedBar.dataSeries[0].values, [12.5, 18.4]);

  const scatterCsv = 'X;Y\n1,5;2,5\n3,0;5,0\n4,5;7,5';
  const parsedScatter = parseTabularCsvToChartData(scatterCsv, 'scatter');
  assert.equal(parsedScatter.dataSeries[0].xyPoints?.length, 3);
  assert.equal(parsedScatter.dataSeries[0].xyPoints?.[0].x, 1.5);
  assert.equal(parsedScatter.dataSeries[0].xyPoints?.[2].y, 7.5);
});

test('Fase 6: visual equation composer round-trips blocks and exports native Word OMML in DOCX', async () => {
  // Compose fraction, radical, limit, matrix, cases
  const fracTex = composeVisualBlockLatex({ kind: 'fraction', numerator: 'x+1', denominator: 'n-1' });
  assert.equal(fracTex, '\\frac{x+1}{n-1}');
  assert.deepEqual(parseLatexToVisualBlock(fracTex), {
    kind: 'fraction',
    numerator: 'x+1',
    denominator: 'n-1',
  });

  const radTex = composeVisualBlockLatex({ kind: 'radical', index: '3', radicand: '27' });
  assert.equal(radTex, '\\sqrt[3]{27}');
  assert.deepEqual(parseLatexToVisualBlock(radTex), { kind: 'radical', index: '3', radicand: '27' });

  const matBlock = createDefaultVisualBlock('matrix');
  assert.equal(matBlock.kind, 'matrix');
  const resized = resizeMatrixRows(matBlock.rows, 3, 3);
  assert.equal(resized.length, 3);
  assert.equal(resized[0].length, 3);
  const matTex = composeVisualBlockLatex({ kind: 'matrix', env: 'bmatrix', rows: resized });
  assert.ok(matTex.includes('\\begin{bmatrix}'));
  const reparsedMat = parseLatexToVisualBlock(matTex);
  assert.equal(reparsedMat?.kind, 'matrix');
  if (reparsedMat?.kind === 'matrix') {
    assert.equal(reparsedMat.env, 'bmatrix');
    assert.equal(reparsedMat.rows.length, 3);
    assert.equal(reparsedMat.rows[0].length, 3);
  }

  const cursorRes = insertSnippetAtCursor('y = + 1', 4, 4, '\\frac{a}{b}');
  assert.equal(cursorRes.nextLatex, 'y = \\frac{a}{b}+ 1');

  // Native OMML support check (including matrices & cases!)
  for (const expr of [
    '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}',
    '\\begin{cases} x + y = 1 \\\\ x - y = 0 \\end{cases}',
    '\\int_{a}^{b} f(x)\\,dx',
  ]) {
    const check = checkLatexOmmlSupport(expr);
    assert.equal(check.supported, true, `OMML should support: ${expr}`);
    assert.ok(buildDocxMathFromLatex(expr) !== null);
  }

  // Verify generated DOCX XML embeds native OMML (<m:oMath>, <m:m>, <m:f>)
  const profile = BUILT_IN_PROFILES.find((p) => p.id === 'apa-7-student')!;
  const htmlWithEquations = `
    <h1>Modelo Formal</h1>
    <p>Considere a expressão em linha <span data-type="equation" data-display="false" data-latex="\\alpha + \\beta"></span> no texto.</p>
    <div data-type="equation" data-display="true" data-label="(1)" data-latex="\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}"></div>
    <div data-type="equation" data-display="true" data-label="(2)" data-latex="\\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\end{pmatrix}"></div>
  `;
  const bytes = await exportDocxViaAst({
    title: 'Teste Equações OMML',
    author: 'Investigador',
    docHtml: htmlWithEquations,
    markdownDocument: '# Modelo Formal',
    profile,
    meta: DEFAULT_PROJECT_CONFIG().academicMeta,
    modeId: 'artigo-cientifico',
    citationStyle: 'apa-7',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file('word/document.xml')!.async('string');
  const omathCount = (xml.match(/<m:oMath>/g) || []).length;
  assert.ok(omathCount >= 3, `Expected >= 3 native <m:oMath> blocks, got ${omathCount}`);
  assert.ok(xml.includes('<m:f>'), 'Expected OMML fraction <m:f>');
  assert.ok(xml.includes('<m:m>'), 'Expected OMML matrix <m:m>');
});


