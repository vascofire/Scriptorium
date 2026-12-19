import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { JSDOM } from 'jsdom';
import {
  BUILT_IN_PROFILES,
  DEFAULT_ACADEMIC_META,
  DEFAULT_PROJECT_CONFIG,
  INITIAL_SAMPLE_CITATIONS,
} from '../data/academicCatalog';
import { INITIAL_SAMPLE_HTML } from '../data/editorialData';
import { buildAcademicSkeletonHtml, extractDocumentIndices } from './academicEngine';
import {
  analyzeDocumentSectionStructure,
  computeEditorHeadingNumbering,
  shouldOmitDocumentTitleInBody,
} from './sectionBreakPolicy';
import { exportDocxViaAst } from './docxExport';
import { generateLatexDocument } from './latexExport';
import { buildPagedBlocks, extractTopLevelHtmlBlocks } from './pagedPreview';

(globalThis as any).DOMParser ??= new JSDOM('').window.DOMParser;

const apaProfile =
  BUILT_IN_PROFILES.find((p) => p.id === 'apa-7-student') || BUILT_IN_PROFILES[0];
const abntProfile =
  BUILT_IN_PROFILES.find((p) => p.id === 'abnt-2024') || BUILT_IN_PROFILES[0];
const npIsoProfile =
  BUILT_IN_PROFILES.find((p) => p.id === 'np-iso-690-2024') || BUILT_IN_PROFILES[0];

function extractHeadingParagraphsWithBreakFlags(documentXml: string): Array<{
  text: string;
  styleVal: string;
  hasPageBreakBefore: boolean;
}> {
  const paras = Array.from(documentXml.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)).map((m) => m[0]);
  return paras
    .filter((pXml) => /<w:pStyle\b[^>]*w:val="Heading/i.test(pXml))
    .map((pXml) => {
      const styleMatch = /<w:pStyle\b[^>]*w:val="([^"]+)"/i.exec(pXml);
      const hasPageBreakBefore = /<w:pageBreakBefore\b/i.test(pXml);
      const texts = Array.from(pXml.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g)).map(
        (tm) => tm[1]
      );
      return {
        text: texts.join('').replace(/\s+/g, ' ').trim(),
        styleVal: styleMatch?.[1] || '',
        hasPageBreakBefore,
      };
    });
}

test('analyzeDocumentSectionStructure identifies Pattern 2 (Title H1 + H2 sections) and Pattern 1 (multi-H1)', () => {
  const pattern2SampleHtml = `
    <h1>Mobilidade e coesão nas metrópoles</h1>
    <h2>1. Introdução</h2>
    <p>Contextualização inicial.</p>
    <h2>2. Enquadramento Teórico</h2>
    <p>Referencial teórico.</p>
    <h2>3. Metodologia</h2>
    <p>Procedimentos metodológicos.</p>
    <h2>4. Apresentação e Discussão dos Resultados</h2>
    <p>Discussão empírica.</p>
    <h2>5. Conclusão</h2>
    <p>Considerações finais.</p>
    <h2>Referências</h2>
    <p>[As referências citadas no texto serão compiladas e formatadas aqui segundo a norma escolhida.]</p>
  `;
  const rawBlocks = extractTopLevelHtmlBlocks(pattern2SampleHtml);
  const descriptors = rawBlocks.map((b) => ({
    tagName: b.tagName,
    text: b.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    isPageBreak: false,
  }));

  const plan = analyzeDocumentSectionStructure(descriptors);
  assert.equal(plan.primaryHeadingLevel, 2);
  assert.equal(plan.documentTitleBlockIndex, 0);

  const introIdx = descriptors.findIndex((d) => /1\.\s*Introdução/i.test(d.text));
  const theoryIdx = descriptors.findIndex((d) => /2\.\s*Enquadramento/i.test(d.text));
  const methodIdx = descriptors.findIndex((d) => /3\.\s*Metodologia/i.test(d.text));
  const conclIdx = descriptors.findIndex((d) => /5\.\s*Conclusão/i.test(d.text));
  const refIdx = descriptors.findIndex((d) => /^Referências$/i.test(d.text));

  assert.ok(introIdx > 0 && theoryIdx > introIdx && refIdx > conclIdx);
  assert.equal(plan.breakHeadingIndices.has(introIdx), false);
  assert.equal(plan.breakHeadingIndices.has(theoryIdx), true);
  assert.equal(plan.breakHeadingIndices.has(methodIdx), true);
  assert.equal(plan.breakHeadingIndices.has(conclIdx), true);
  assert.equal(plan.referencesHeadingIndices.has(refIdx), true);
  assert.equal(plan.trailingPlaceholderRefIndices.has(refIdx), true);

  // extractDocumentIndices skips Pattern 2 cover title H1, strips manual prefixes, and keeps Referências unnumbered
  const docIndices = extractDocumentIndices(pattern2SampleHtml);
  assert.equal(docIndices.toc[0]?.title, 'Introdução');
  assert.equal(docIndices.toc[0]?.numberLabel, '1');
  assert.equal(docIndices.toc[0]?.level, 1);
  const refToc = docIndices.toc.find((t) => /Referências/i.test(t.title));
  assert.ok(refToc);
  assert.equal(refToc.numberLabel, '');

  // Pattern 2 with substantive lead prose before first H2 should break first H2 too
  const withLeadProse = analyzeDocumentSectionStructure([
    { tagName: 'H1', text: 'Título' },
    { tagName: 'P', text: 'Resumo executivo substantivo antes da primeira secção.' },
    { tagName: 'H2', text: '1. Introdução' },
    { tagName: 'P', text: 'Corpo introdutório.' },
    { tagName: 'H2', text: '2. Metodologia' },
  ]);
  assert.equal(withLeadProse.primaryHeadingLevel, 2);
  assert.equal(withLeadProse.breakHeadingIndices.has(2), true);
  assert.equal(withLeadProse.breakHeadingIndices.has(4), true);

  // Pattern 1 (multi-H1) respects explicit page breaks to avoid double breaks
  const multiH1 = analyzeDocumentSectionStructure([
    { tagName: 'H1', text: '1. Introdução' },
    { tagName: 'P', text: 'Texto' },
    { tagName: 'HR', text: '', isPageBreak: true },
    { tagName: 'H1', text: '2. Desenvolvimento' },
    { tagName: 'H1', text: '3. Conclusão' },
  ]);
  assert.equal(multiH1.primaryHeadingLevel, 1);
  assert.equal(multiH1.documentTitleBlockIndex, null);
  assert.equal(multiH1.breakHeadingIndices.has(0), false);
  assert.equal(multiH1.breakHeadingIndices.has(3), false);
  assert.equal(multiH1.breakHeadingIndices.has(4), true);
});

test('DOCX export normalizes Pattern 2 headings, applies NBR 6024 numbering, omits duplicate title above Introdução, and separates pre-textual pages', async () => {
  const abntBytes = await exportDocxViaAst({
    title: 'Urbanismo e Mobilidade',
    author: 'Investigador Teste',
    docHtml: INITIAL_SAMPLE_HTML,
    markdownDocument: '',
    profile: abntProfile,
    meta: DEFAULT_ACADEMIC_META(),
    modeId: 'monografia',
    citationStyle: 'abnt-2023',
    citations: INITIAL_SAMPLE_CITATIONS,
  });

  const zip = await JSZip.loadAsync(abntBytes);
  const docXml = await zip.file('word/document.xml')?.async('string');
  assert.ok(docXml, 'word/document.xml should exist');

  const paras = extractHeadingParagraphsWithBreakFlags(docXml);
  const findPara = (rx: RegExp) => paras.find((p) => rx.test(p.text));

  // Work title H1 from body must not repeat right above 1 INTRODUÇÃO when cover is enabled
  assert.equal(findPara(/Da Revolução Industrial à Cidade Compacta/i), undefined);

  // Normalized Pattern 2 H2s carry Heading1 style and ABNT NBR 6024 numbering without trailing dot
  const intro = findPara(/^1\s+INTRODUÇÃO$/);
  const theory = findPara(/^2\s+ENQUADRAMENTO TEÓRICO$/);
  const method = findPara(/^3\s+METODOLOGIA$/);
  const results = findPara(/^4\s+APRESENTAÇÃO/);
  const concl = findPara(/^5\s+CONCLUSÃO$/);

  assert.equal(intro?.styleVal, 'Heading1');
  assert.equal(intro?.hasPageBreakBefore, false);
  assert.equal(theory?.styleVal, 'Heading1');
  assert.equal(theory?.hasPageBreakBefore, true);
  assert.equal(method?.hasPageBreakBefore, true);
  assert.equal(results?.hasPageBreakBefore, true);
  assert.equal(concl?.hasPageBreakBefore, true);

  const refParas = paras.filter((p) => /^REFERÊNCIAS$/i.test(p.text));
  assert.equal(refParas.length, 1, 'Trailing empty Referências should not duplicate bibliography heading');
  assert.equal(refParas[0].hasPageBreakBefore, true);
  assert.equal(refParas[0].styleVal, 'Heading1');

  // Under strict APA 7 Student (primarySectionNewPage: false), body sections stay continuous, References break
  const apaBytes = await exportDocxViaAst({
    title: 'Urbanismo e Mobilidade',
    author: 'Investigador Teste',
    docHtml: INITIAL_SAMPLE_HTML,
    markdownDocument: '',
    profile: apaProfile,
    meta: DEFAULT_ACADEMIC_META(),
    modeId: 'monografia',
    citationStyle: 'apa-7',
    citations: INITIAL_SAMPLE_CITATIONS,
  });

  const apaZip = await JSZip.loadAsync(apaBytes);
  const apaXml = await apaZip.file('word/document.xml')?.async('string');
  assert.ok(apaXml);
  const apaParas = extractHeadingParagraphsWithBreakFlags(apaXml);
  const findApa = (rx: RegExp) => apaParas.find((p) => rx.test(p.text));
  assert.equal(findApa(/Introdução/)?.hasPageBreakBefore, false);
  assert.equal(findApa(/Enquadramento Teórico/)?.hasPageBreakBefore, false);
  assert.equal(findApa(/Metodologia/)?.hasPageBreakBefore, false);
  assert.equal(findApa(/Conclusão/)?.hasPageBreakBefore, false);
  assert.equal(findApa(/^Referências$/i)?.hasPageBreakBefore, true);

  // With APA overridden to primarySectionNewPage: true, body sections do break
  const apaOverrideBytes = await exportDocxViaAst({
    title: 'Urbanismo e Mobilidade',
    author: 'Investigador Teste',
    docHtml: INITIAL_SAMPLE_HTML,
    markdownDocument: '',
    profile: {
      ...apaProfile,
      headings: { ...apaProfile.headings, primarySectionNewPage: true },
    },
    meta: DEFAULT_ACADEMIC_META(),
    modeId: 'monografia',
    citationStyle: 'apa-7',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  const apaOvrZip = await JSZip.loadAsync(apaOverrideBytes);
  const apaOvrXml = await apaOvrZip.file('word/document.xml')?.async('string');
  assert.ok(apaOvrXml);
  const apaOvrParas = extractHeadingParagraphsWithBreakFlags(apaOvrXml);
  const findApaOvr = (rx: RegExp) => apaOvrParas.find((p) => rx.test(p.text));
  assert.equal(findApaOvr(/Introdução/)?.hasPageBreakBefore, false);
  assert.equal(findApaOvr(/Enquadramento Teórico/)?.hasPageBreakBefore, true);
  assert.equal(findApaOvr(/Metodologia/)?.hasPageBreakBefore, true);
  assert.equal(findApaOvr(/Conclusão/)?.hasPageBreakBefore, true);
});

test('LaTeX export normalizes Pattern 2 headings, emits abntex2 \\chapter without duplicate title, and keeps APA continuous', () => {
  const npLatex = generateLatexDocument({
    title: 'Urbanismo',
    author: 'Autor',
    docHtml: INITIAL_SAMPLE_HTML,
    profile: npIsoProfile,
    meta: DEFAULT_ACADEMIC_META(),
    citationStyle: 'np-iso-690-2024',
    citations: INITIAL_SAMPLE_CITATIONS,
  });

  assert.doesNotMatch(npLatex.tex, /\\section\{Da Revolução Industrial/);
  assert.match(npLatex.tex, /\\clearpage\s+\\section\{Enquadramento Teórico\}/);
  assert.match(npLatex.tex, /\\clearpage\s+\\section\{Metodologia\}/);
  assert.match(npLatex.tex, /\\clearpage\s+\\section\{Conclusão\}/);
  assert.match(npLatex.tex, /\\clearpage\s+\\bibliographystyle\{plain\}/);
  assert.match(npLatex.tex, /\n\\bibliography\{referencias\}/);
  assert.equal(
    (npLatex.tex.match(/Referências\}/g) || []).length,
    0,
    'Should skip trailing empty Referências placeholder in favor of bibliography block'
  );

  const abntLatex = generateLatexDocument({
    title: 'Urbanismo',
    author: 'Autor',
    docHtml: INITIAL_SAMPLE_HTML,
    profile: abntProfile,
    meta: DEFAULT_ACADEMIC_META(),
    citationStyle: 'abnt-2023',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  assert.match(abntLatex.tex, /\\chapter\{Introdução\}/);
  assert.match(abntLatex.tex, /\\chapter\{Enquadramento Teórico\}/);
  assert.doesNotMatch(abntLatex.tex, /\\chapter\{1\. Introdução\}/);
  assert.match(abntLatex.tex, /\\bibliographystyle\{abntex2-alf\}/);

  const apaLatex = generateLatexDocument({
    title: 'Urbanismo',
    author: 'Autor',
    docHtml: INITIAL_SAMPLE_HTML,
    profile: apaProfile,
    meta: DEFAULT_ACADEMIC_META(),
    citationStyle: 'apa-7',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  assert.doesNotMatch(apaLatex.tex, /\\clearpage\s+\\section\{Enquadramento Teórico\}/);
  assert.match(apaLatex.tex, /\\documentclass\[12pt,letterpaper,titlepage\]\{article\}/);
  assert.match(apaLatex.tex, /\\setcounter\{secnumdepth\}\{0\}/);
  assert.match(apaLatex.tex, /\\clearpage\s+\\bibliographystyle\{apalike\}/);
});

test('Paged preview buildPagedBlocks omits duplicate cover title, avoids double numbering, and deduplicates trailing Referências', () => {
  const blocks = buildPagedBlocks({
    bodyHtml: INITIAL_SAMPLE_HTML,
    bibliographyEntriesHtml: ['<p>ASCHER, F. Os Novos Princípios do Urbanismo. 2010.</p>'],
    referencesHeading: 'Referências',
    contentWidthPx: 560,
    profile: abntProfile,
    omitDocumentTitle: true,
    shouldAutoNumberSections: true,
  });

  const findBlk = (rx: RegExp) => blocks.find((b) => rx.test(b.html));
  assert.equal(findBlk(/Da Revolução Industrial à Cidade Compacta/i), undefined);

  const introBlk = findBlk(/Introdução/);
  assert.ok(introBlk);
  assert.equal(introBlk.forceNewPageBefore, false);
  assert.match(introBlk.html, /<span class="paged-sec-num">1 <\/span>Introdução/);
  assert.doesNotMatch(introBlk.html, /1\s+1\./);

  assert.equal(findBlk(/Enquadramento Teórico/)?.forceNewPageBefore, true);
  assert.equal(findBlk(/Metodologia/)?.forceNewPageBefore, true);
  assert.equal(findBlk(/Conclusão/)?.forceNewPageBefore, true);

  const refHeadings = blocks.filter((b) => /Referências<\/h[12]>/i.test(b.html));
  assert.equal(refHeadings.length, 1);
  assert.equal(refHeadings[0].id, 'ref-heading');
  assert.equal(refHeadings[0].forceNewPageBefore, true);
  assert.doesNotMatch(refHeadings[0].html, /border-t/);
  assert.match(refHeadings[0].html, /data-unnumbered="true"/);
});

test('APA 7 non-Intro essay retains centered bold document title on body page 2 without pulling it into Word TOC, and manual Referências do not duplicate', async () => {
  const apaEssayHtml = [
    '<h1>Empirical Analysis of Urban Transit</h1>',
    '<p>The opening essay body introduces the hypothesis directly under the paper title.</p>',
    '<h2>Method</h2>',
    '<p>Sample description and data collection.</p>',
    '<h2>Results</h2>',
    '<p>Primary quantitative findings.</p>',
    '<h2>References</h2>',
    '<p>Author, A. (2024). Manual entry preserved by the user.</p>',
  ].join('');

  const descriptors = extractTopLevelHtmlBlocks(apaEssayHtml).map((b) => ({
    tagName: b.tagName,
    text: b.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    isPageBreak: false,
  }));
  const plan = analyzeDocumentSectionStructure(descriptors);
  assert.equal(plan.hasIntroSection, false);
  assert.equal(shouldOmitDocumentTitleInBody(plan, apaProfile), false);
  assert.equal(shouldOmitDocumentTitleInBody(plan, abntProfile), true);

  const apaBlocks = buildPagedBlocks({
    bodyHtml: apaEssayHtml,
    bibliographyEntriesHtml: ['<p>DOE, J. (2025). Library entry.</p>'],
    referencesHeading: 'References',
    contentWidthPx: 540,
    profile: apaProfile,
  });
  const titleBlk = apaBlocks.find((b) => /Empirical Analysis of Urban Transit/.test(b.html));
  assert.ok(titleBlk, 'APA non-Intro essay must keep paper title at start of body page 2');
  assert.match(titleBlk.html, /data-doc-title="true"/);
  assert.equal(titleBlk.headingIndex, undefined, 'Kept paper title must never enter TOC');

  // Non-empty manual References heading must not produce a second "References" heading
  const refHeadings = apaBlocks.filter((b) => /References<\/h[12]>/i.test(b.html));
  assert.equal(refHeadings.length, 1);

  const apaDocxBytes = await exportDocxViaAst({
    title: 'Empirical Analysis of Urban Transit',
    author: 'Researcher',
    docHtml: apaEssayHtml,
    markdownDocument: '',
    profile: apaProfile,
    meta: DEFAULT_ACADEMIC_META(),
    modeId: 'artigo-cientifico',
    citationStyle: 'apa-7',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  const zip = await JSZip.loadAsync(apaDocxBytes);
  const docXml = await zip.file('word/document.xml')?.async('string');
  assert.ok(docXml);
  assert.match(docXml, /Empirical Analysis of Urban Transit/);
  const headingParas = extractHeadingParagraphsWithBreakFlags(docXml);
  assert.equal(
    headingParas.find((p) => /Empirical Analysis of Urban Transit/.test(p.text)),
    undefined,
    'DOCX kept paper title must not use Heading1 TOC style'
  );
  assert.equal(
    headingParas.filter((p) => /^References$/i.test(p.text)).length,
    1,
    'Non-empty manual References heading must not be duplicated in DOCX'
  );
});

test('LaTeX export captures schema equations, footnotes, and chart figures accurately', () => {
  const richHtml = [
    '<h1>Título</h1>',
    '<h2>1. Introdução</h2>',
    '<p>Equação inline <span data-type="equation" data-display="false" data-latex="E=mc^2"></span> e nota<sup data-type="footnote" data-index="1" data-note="Nota real.">[1]</sup>.</p>',
    '<div data-type="equation" data-display="true" data-latex="\\sum_{i=1}^n x_i" data-label="(1)"></div>',
    '<div data-type="chart-figure" data-figure-id="fig-1" data-caption="Evolução Anual" data-spec=\'{"caption":"Evolução Anual","figureId":"fig-1"}\'><div class="pm-chart-caption">Evolução Anual</div></div>',
    '<h2>2. Conclusão</h2>',
    '<p>Fim.</p>',
  ].join('');

  const richHtmlWithImg = `${richHtml}<p><img src="diagrama.png" alt="Arquitetura do Sistema" /></p>`;
  const texOut = generateLatexDocument({
    title: 'Teste Rico',
    author: 'Autor',
    docHtml: richHtmlWithImg,
    profile: abntProfile,
    meta: DEFAULT_ACADEMIC_META(),
    citationStyle: 'abnt-2023',
    citations: INITIAL_SAMPLE_CITATIONS,
  });

  assert.match(texOut.tex, /\$E=mc\^2\$/);
  assert.match(texOut.tex, /\\footnote\{Nota real\.\}/);
  assert.match(texOut.tex, /\\begin\{equation\}\s*\\sum_\{i=1\}\^n x_i\s*\\end\{equation\}/);
  assert.match(texOut.tex, /\\caption\{Evolução Anual\}/);
  assert.match(texOut.tex, /\\label\{fig:fig-1\}/);
  assert.match(texOut.tex, /\\imprimirfolhaderosto/);
  assert.match(texOut.tex, /\\begin\{fichacatalografica\}/);
  assert.match(texOut.tex, /\\begin\{folhadeaprovacao\}/);
  assert.match(texOut.tex, /\\includegraphics\[width=0\.8\\textwidth\]\{diagrama\.png\}/);
  assert.match(texOut.tex, /\\caption\{Arquitetura do Sistema\}/);

  const apaNonIntro = generateLatexDocument({
    title: 'Empirical Paper',
    author: 'Autor',
    docHtml: '<h1>Empirical Paper</h1><p>Opening body.</p><h2>Method</h2><p>Details.</p><h2>Results</h2><p>Data.</p>',
    profile: apaProfile,
    meta: DEFAULT_ACADEMIC_META(),
    citationStyle: 'apa-7',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  assert.match(apaNonIntro.tex, /\\documentclass\[12pt,letterpaper,titlepage\]\{article\}/);
  assert.match(apaNonIntro.tex, /\\begin\{center\}\s*\\textbf\{\\large Empirical Paper\}\s*\\end\{center\}/);
  assert.doesNotMatch(apaNonIntro.tex, /\\section\*?\{Empirical Paper\}/);

  const npWithLists = generateLatexDocument({
    title: 'Relatório NP',
    author: 'Autor',
    docHtml: richHtml,
    profile: npIsoProfile,
    meta: DEFAULT_ACADEMIC_META(),
    citationStyle: 'ieee',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  assert.match(npWithLists.tex, /\\listoffigures/);
  assert.match(npWithLists.tex, /\\bibliographystyle\{ieeetr\}/);
});

test('computeEditorHeadingNumbering skips cover H1, avoids double numbering manual prefixes, and formats ABNT vs non-ABNT prefixes', () => {
  const blocks = [
    { tagName: 'H1', text: 'Título da Monografia' },
    { tagName: 'H2', text: '1. Introdução' },
    { tagName: 'H3', text: 'Objetivos' },
    { tagName: 'H2', text: 'Revisão da Literatura' },
    { tagName: 'H2', text: 'Referências' },
  ];

  const abntMap = computeEditorHeadingNumbering(blocks, { enabled: true, isAbnt: true });
  assert.equal(abntMap.get(0)?.isDocTitle, true);
  assert.equal(abntMap.get(0)?.visualPrefix, '');
  assert.equal(abntMap.get(1)?.hasManualPrefix, true);
  assert.equal(abntMap.get(1)?.visualPrefix, '');
  assert.equal(abntMap.get(2)?.visualPrefix, '1.1 ');
  assert.equal(abntMap.get(3)?.visualPrefix, '2 ');
  assert.equal(abntMap.get(4)?.isUnnumbered, true);
  assert.equal(abntMap.get(4)?.visualPrefix, '');

  const nonAbntMap = computeEditorHeadingNumbering(blocks, { enabled: true, isAbnt: false });
  assert.equal(nonAbntMap.get(3)?.visualPrefix, '2. ');
});

test('getPrintSheetConfig outputs zero-margin @page rules matching A4 and Letter paper sizes', async () => {
  const { getPrintSheetConfig } = await import('./pagedPreview');
  const a4 = getPrintSheetConfig('A4');
  assert.equal(a4.pageSizeCss, 'A4');
  assert.equal(a4.widthMm, 210);
  assert.equal(a4.heightMm, 297);
  assert.equal(a4.cssPageRule, '@page { size: A4 portrait; margin: 0; }');

  const letter = getPrintSheetConfig('Letter');
  assert.equal(letter.pageSizeCss, 'letter');
  assert.equal(letter.widthMm, 215.9);
  assert.equal(letter.heightMm, 279.4);
  assert.equal(letter.cssPageRule, '@page { size: letter portrait; margin: 0; }');
});

test('findManualPrefixPunctuationSpan, getManualSectionPrefixLength, and unnumbered Paged Preview work cleanly', async () => {
  const {
    findManualPrefixPunctuationSpan,
    getManualSectionPrefixLength,
  } = await import('./sectionBreakPolicy');

  assert.deepEqual(findManualPrefixPunctuationSpan('1. Introdução'), { start: 1, end: 2 });
  assert.deepEqual(findManualPrefixPunctuationSpan('1.1. Subsecção'), { start: 3, end: 4 });
  assert.equal(findManualPrefixPunctuationSpan('1.1 Subsecção'), null);
  assert.equal(findManualPrefixPunctuationSpan('Introdução'), null);

  assert.equal(getManualSectionPrefixLength('1. Introdução'), 3);
  assert.equal(getManualSectionPrefixLength('2.1. Método'), 5);
  assert.equal(getManualSectionPrefixLength('Capítulo I'), 0);

  const unnumberedBlocks = buildPagedBlocks({
    bodyHtml: INITIAL_SAMPLE_HTML,
    bibliographyEntriesHtml: [],
    referencesHeading: 'Referências',
    contentWidthPx: 560,
    profile: abntProfile,
    omitDocumentTitle: true,
    shouldAutoNumberSections: false,
  });
  const intro = unnumberedBlocks.find((b) => /Introdução/.test(b.html));
  assert.ok(intro);
  assert.doesNotMatch(intro.html, /paged-sec-num/);
  assert.doesNotMatch(intro.html, />1\.\s*Introdução/);
  assert.match(intro.html, />Introdução</);
});

test('built-in academic presets and fallback normalization disable automatic heading bottom borders', async () => {
  const { DEFAULT_ACADEMIC_STYLE_PRESETS } = await import('../data/academicCatalog');
  const { normalizeAcademicStylePreset, applyAcademicStyleToProfile } = await import('./projectStorage');

  const classic = DEFAULT_ACADEMIC_STYLE_PRESETS.find((s) => s.id === 'acad-style-classic-12');
  const europeia = DEFAULT_ACADEMIC_STYLE_PRESETS.find((s) => s.id === 'acad-style-tese-europeia');
  assert.equal(classic?.h1BorderBottom, false);
  assert.equal(europeia?.h1BorderBottom, false);

  const normalized = normalizeAcademicStylePreset({
    id: 'custom-no-border',
    name: 'Sem linha',
    isBuiltIn: false,
    fontFamily: 'Times New Roman',
    lineSpacing: 1.5,
    bodyPt: 12,
    h1Pt: 14,
    h2Pt: 13,
    h3Pt: 12,
    h4Pt: 12,
    coverTitlePt: 16,
    longQuotePt: 10,
    footnotePt: 10,
    h1Bold: true,
  });
  assert.equal(normalized.h1BorderBottom, false);
  const applied = applyAcademicStyleToProfile(abntProfile, normalized);
  assert.equal(applied.headings.h1BorderBottom, false);
});

test('Ponto 4 DOCX & Paged Preview: Folha de Rosto vs CIP, continuous ABNT numbering, PAGEREF lists, and reference deduplication', async () => {
  const { buildPreTextualBlocks } = await import('./pagedPreview');

  const meta = {
    ...DEFAULT_ACADEMIC_META(),
    institution: 'Universidade do Porto',
    course: 'Mestrado em Engenharia',
    advisor: 'Prof. Doutor Silva',
    city: 'Porto',
    year: '2026',
    abstractPt: 'Resumo do estudo académico.',
    keywords: ['Ciência', 'Método'],
  };

  const docHtml = [
    '<h1>Título do Trabalho</h1>',
    '<h2>1. Introdução</h2>',
    '<p>Segundo <span data-type="citation" data-cite-key="creswell2018">(Creswell &amp; Creswell, 2018)</span> e <span data-type="citation" data-cite-key="gil2008">(Gil, 2008)</span>.</p>',
    '<div data-type="chart-figure" data-figure-id="fig-1" data-caption="Distribuição da amostra" data-source="Elaboração própria"></div>',
    '<table data-table-id="tbl-1" data-caption="Indicadores por grupo"><tr><th>Grupo</th><th>Valor</th></tr><tr><td>A</td><td>10</td></tr></table>',
    '<h2>Referências</h2>',
    '<p>CRESWELL, John W.; CRESWELL, J. David. Research Design: Qualitative, Quantitative, and Mixed Methods Approaches. 5. ed. Thousand Oaks: SAGE, 2018.</p>',
  ].join('');

  // 1) NP ISO 690:2024 emits Folha de Rosto without CIP in both Paged Preview & DOCX
  const indices = extractDocumentIndices(docHtml);
  const npPreBlocks = buildPreTextualBlocks({
    profile: npIsoProfile,
    academicMeta: meta,
    indices,
    pageMaps: { tocPageMap: {}, figurePageMap: {}, tablePageMap: {}, sourceBlockToBodyPageIdx: {} },
    labels: {
      abstract: 'Resumo',
      keywords: 'Palavras-chave',
      toc: 'Sumário',
      listOfFigures: 'Lista de Figuras',
      listOfTables: 'Lista de Tabelas',
      references: 'Referências',
      figurePrefix: 'Figura',
      tablePrefix: 'Tabela',
    },
    contentWidthPx: 560,
    docTitle: 'Título do Trabalho',
    docAuthor: 'Ana Ferreira',
  });
  const npTitleSheet = npPreBlocks.find((b) => b.id === 'pre-title-sheet');
  assert.ok(npTitleSheet, 'NP ISO 690 deve gerar Folha de Rosto na Vista Paginada');
  assert.doesNotMatch(npTitleSheet.html, /FICHA CATALOGRÁFICA/);

  const npDocxBytes = await exportDocxViaAst({
    title: 'Título do Trabalho',
    author: 'Ana Ferreira',
    docHtml,
    markdownDocument: '',
    profile: npIsoProfile,
    meta,
    modeId: 'dissertacao',
    citationStyle: 'np-iso-690-2024',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  const npZip = await JSZip.loadAsync(npDocxBytes);
  const npXml = (await npZip.file('word/document.xml')?.async('string')) || '';
  assert.match(npXml, /Trabalho académico apresentado à Universidade do Porto/);
  assert.doesNotMatch(npXml, /FICHA CATALOGRÁFICA/);

  // 2) ABNT 2024: Folha de Rosto + CIP, continuous body pgNumType (no fixed w:start), PAGEREF bookmarks, and deduplicated refs
  const abntDocxBytes = await exportDocxViaAst({
    title: 'Título do Trabalho',
    author: 'Ana Ferreira',
    docHtml,
    markdownDocument: '',
    profile: abntProfile,
    meta,
    modeId: 'dissertacao',
    citationStyle: 'abnt-2023',
    citations: INITIAL_SAMPLE_CITATIONS,
  });
  const abntZip = await JSZip.loadAsync(abntDocxBytes);
  const abntXml = (await abntZip.file('word/document.xml')?.async('string')) || '';
  const abntSettings = (await abntZip.file('word/settings.xml')?.async('string')) || '';

  assert.match(abntXml, /FICHA CATALOGRÁFICA \(CIP\)/);
  assert.match(abntSettings, /<w:updateFields\b/);

  // Body sectPr (last <w:sectPr>) uses continuous decimal numbering without hardcoded w:start
  const sectMatches = Array.from(abntXml.matchAll(/<w:sectPr\b[\s\S]*?<\/w:sectPr>/g)).map((m) => m[0]);
  const bodySectPr = sectMatches[sectMatches.length - 1] || '';
  assert.match(bodySectPr, /<w:pgNumType\b[^>]*w:fmt="decimal"/);
  assert.doesNotMatch(bodySectPr, /w:start="/);

  // Lists of Figures & Tables have dotted right tabs, PAGEREF fields, and matching bookmarks
  assert.match(abntXml, /<w:tab w:val="right"[^>]*w:leader="dot"/);
  assert.match(abntXml, /PAGEREF fig_1/);
  assert.match(abntXml, /PAGEREF tbl_1/);
  assert.match(abntXml, /<w:bookmarkStart[^>]*w:name="fig_1"/);
  assert.match(abntXml, /<w:bookmarkStart[^>]*w:name="tbl_1"/);

  // Manual Creswell entry is NOT duplicated; missing cited Gil entry IS appended once
  const creswellCount = (abntXml.match(/Research Design/gi) || []).length;
  assert.equal(creswellCount, 1, 'Referência manual já escrita não deve ser duplicada no DOCX');
  assert.match(abntXml, /GIL/i, 'Referência citada em falta deve ser acrescentada');

  // 3) APA 7 (numberedSections: false) strips manual "1. " prefixes from body headings
  const apaDocxBytes = await exportDocxViaAst({
    title: 'Estudo APA',
    author: 'Ana Ferreira',
    docHtml: '<h1>1. Introdução</h1><p>Texto.</p><h2>1.1 Método</h2><p>Mais texto.</p>',
    markdownDocument: '',
    profile: apaProfile,
    meta,
    modeId: 'artigo-cientifico',
    citationStyle: 'apa-7',
    citations: [],
  });
  const apaZip = await JSZip.loadAsync(apaDocxBytes);
  const apaXml = (await apaZip.file('word/document.xml')?.async('string')) || '';
  const apaHeadings = extractHeadingParagraphsWithBreakFlags(apaXml);
  assert.deepEqual(
    apaHeadings.map((h) => h.text),
    ['Introdução', 'Método']
  );
  assert.doesNotMatch(apaXml, /<w:pBdr>/);
});

test('buildAcademicSkeletonHtml omits document title H1 across modes and promotes primary sections to H1', () => {
  const baseConfig = DEFAULT_PROJECT_CONFIG();
  const title = 'Título Único Exclusivo da Capa';
  const modes = [
    'web',
    'livre',
    'monografia',
    'dissertacao',
    'artigo-cientifico',
    'tese-artigos',
    'relatorio-tecnico',
    'protocolo-revisao',
    'relato-caso',
    'resumo-expandido',
  ] as const;

  for (const modeId of modes) {
    const html = buildAcademicSkeletonHtml({
      title,
      modeId,
      methodologyId: baseConfig.methodology,
      compass: baseConfig.compass,
    });
    assert.equal(
      html.includes(title),
      false,
      `${modeId} skeleton must not inject the document title into the body HTML`
    );

    const blocks = extractTopLevelHtmlBlocks(html).map((blk) => ({
      tagName: blk.tagName,
      text: blk.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      isPageBreak: false,
    }));
    const plan = analyzeDocumentSectionStructure(blocks);
    assert.equal(
      plan.primaryHeadingLevel,
      1,
      `${modeId} skeleton should place primary sections directly at H1`
    );
    assert.equal(
      plan.documentTitleBlockIndex,
      null,
      `${modeId} skeleton should not reserve any body block as a cover title`
    );

    const firstHeading = blocks.find((b) => /^H[1-6]$/i.test(b.tagName));
    assert.ok(firstHeading, `${modeId} skeleton should contain at least one section heading`);
    assert.equal(firstHeading.tagName.toUpperCase(), 'H1');
  }

  // Verify ABNT heading numbering never double-numbers or inserts the document title
  const monoHtml = buildAcademicSkeletonHtml({
    title,
    modeId: 'monografia',
    methodologyId: baseConfig.methodology,
    compass: baseConfig.compass,
  });
  const monoBlocks = extractTopLevelHtmlBlocks(monoHtml).map((blk) => ({
    tagName: blk.tagName,
    text: blk.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    isPageBreak: false,
  }));
  const numbered = computeEditorHeadingNumbering(monoBlocks, { enabled: true, isAbnt: true });
  const firstEntry = numbered.get(0);
  assert.ok(firstEntry, 'Expected numbering metadata for first H1');
  assert.equal(firstEntry.effectiveLevel, 1);
  assert.equal(firstEntry.isDocTitle, false);
  assert.equal(firstEntry.hasManualPrefix, true);
  assert.equal(firstEntry.visualPrefix, '');

  const webHtml = buildAcademicSkeletonHtml({
    title,
    modeId: 'web',
    methodologyId: baseConfig.methodology,
    compass: baseConfig.compass,
  });
  const webBlocks = extractTopLevelHtmlBlocks(webHtml).map((blk) => ({
    tagName: blk.tagName,
    text: blk.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    isPageBreak: false,
  }));
  const webNumbered = computeEditorHeadingNumbering(webBlocks, { enabled: true, isAbnt: false });
  const firstWebHeadingIdx = webBlocks.findIndex((b) => b.tagName.toUpperCase() === 'H1');
  const firstWebEntry = webNumbered.get(firstWebHeadingIdx);
  assert.ok(firstWebEntry, 'Expected numbering metadata for first Web H1');
  assert.equal(firstWebEntry.effectiveLevel, 1);
  assert.equal(firstWebEntry.visualPrefix, '1. ');
});




