import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { JSDOM } from 'jsdom';
import {
  BUILT_IN_PROFILES,
  DEFAULT_ACADEMIC_META,
  INITIAL_SAMPLE_CITATIONS,
} from '../data/academicCatalog';
import { INITIAL_SAMPLE_HTML } from '../data/editorialData';
import { extractDocumentIndices } from './academicEngine';
import { analyzeDocumentSectionStructure } from './sectionBreakPolicy';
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
  const rawBlocks = extractTopLevelHtmlBlocks(INITIAL_SAMPLE_HTML);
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
  const docIndices = extractDocumentIndices(INITIAL_SAMPLE_HTML);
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
  assert.match(apaLatex.tex, /\\clearpage\s+\\bibliographystyle\{plain\}/);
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

