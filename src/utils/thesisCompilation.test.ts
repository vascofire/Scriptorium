import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { JSDOM } from 'jsdom';
import {
  DEFAULT_ACADEMIC_META,
  DEFAULT_PROJECT_CONFIG,
  DEFAULT_WORK_MODES,
  INITIAL_SAMPLE_CITATIONS,
} from '../data/academicCatalog';
import { DEFAULT_META, INITIAL_SAMPLE_HTML } from '../data/editorialData';
import { auditNormCompliance, buildAcademicSkeletonHtml } from './academicEngine';
import { getLocalizedWorkMode } from './i18n';
import {
  addArticleChapterToWorkspace,
  buildProjectBundleZipBytes,
  compileWorkspaceSections,
  createAcademicProjectWorkspace,
  summarizeArticleThesisCompilation,
  updateSectionArticleMetadata,
} from './projectStorage';
import { analyzeDissertation } from './writingAssistant';

(globalThis as any).DOMParser ??= new JSDOM('').window.DOMParser;

test('Default sample document and project config launch as Monografia with inline citations', () => {
  const docMeta = DEFAULT_META();
  const projCfg = DEFAULT_PROJECT_CONFIG();
  const acadMeta = DEFAULT_ACADEMIC_META();

  assert.equal(docMeta.mode, 'monografia');
  assert.equal(docMeta.category, 'Monografia');
  assert.equal(projCfg.mode, 'monografia');
  assert.match(acadMeta.course, /Licenciatura/i);
  assert.match(INITIAL_SAMPLE_HTML, /<h2>1\. Introdução<\/h2>/);
  assert.match(INITIAL_SAMPLE_HTML, /data-cite-key="ascher2010"/);
  assert.match(INITIAL_SAMPLE_HTML, /data-locator="p\. 21"/);

  const paragraphs = Array.from(INITIAL_SAMPLE_HTML.matchAll(/<p>([\s\S]*?)<\/p>/g)).map((m) =>
    m[1].replace(/<[^>]+>/g, '')
  );
  const headingMatch = INITIAL_SAMPLE_HTML.match(/<h1>([\s\S]*?)<\/h1>/);
  const report = analyzeDissertation({
    metaTitle: docMeta.title,
    headingTitle: headingMatch ? headingMatch[1] : '',
    paragraphs,
  });
  assert.equal(report.detectedScheme.id, 'esquema-1');
  assert.equal(report.issues.length, 0);
});

test('tese-artigos work mode exists in catalog with bilingual metadata and passes norm compliance skeleton check', () => {
  const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === 'tese-artigos');
  assert.ok(modeDef, 'Expected tese-artigos mode in DEFAULT_WORK_MODES');
  assert.equal(modeDef.isAcademic, true);

  const en = getLocalizedWorkMode('en', 'tese-artigos', modeDef);
  assert.equal(en.name, 'Article-Based Thesis (Compilation)');
  assert.equal(en.shortName, 'Paper Thesis');

  const cfg = { ...DEFAULT_PROJECT_CONFIG(), mode: 'tese-artigos' as const };
  const skelHtml = buildAcademicSkeletonHtml({
    title: 'Tese sobre Mobilidade Integrada',
    modeId: 'tese-artigos',
    methodologyId: cfg.methodology,
    compass: cfg.compass,
  });

  assert.match(skelHtml, /Introdução Geral/);
  assert.match(skelHtml, /Artigo 1/);
  assert.match(skelHtml, /Artigo 2/);
  assert.match(skelHtml, /Discussão Geral Integrada/);

  const audit = auditNormCompliance({
    profile: {
      id: 'apa-7-professional',
      name: 'APA 7',
      shortName: 'APA 7',
      standardFamily: 'apa7',
      defaultCitationStyle: 'apa-7',
      isBuiltIn: true,
      sourceRef: modeDef.sourceRef,
      page: { size: 'A4', marginTopCm: 2.54, marginBottomCm: 2.54, marginLeftCm: 2.54, marginRightCm: 2.54 },
      typography: {
        fontFamily: 'Times New Roman',
        headingFontFamily: 'Times New Roman',
        fontSizePt: 12,
        lineSpacing: 2,
        firstLineIndentCm: 1.27,
        longQuoteIndentCm: 1.27,
        longQuoteSizePt: 12,
        longQuoteLineSpacing: 2,
        paragraphSpaceAfterPt: 0,
      },
      headings: {
        numberedSections: false,
        primarySectionNewPage: true,
        h1Centered: true,
        h1Bold: true,
        levelLabel: 'secção',
      },
      pagination: {
        coverNumbered: true,
        preTextualNumbering: 'arabic-continuous',
        bodyStartNumberAtOne: false,
        numberPosition: 'top-right',
        runningHeadMode: 'apa7-professional',
        runningHeadText: 'MOBILIDADE METROPOLITANA',
        keepHeadingsWithNext: true,
        widowOrphanControl: true,
      },
      cover: {
        enabled: true,
        includeApprovalSheet: false,
        includeCatalogCardSpace: false,
        includeAbstract: true,
        includeToc: false,
        includeListOfFigures: false,
        includeListOfTables: false,
        insigniaLayout: 'stacked-center',
        insigniaHeightCm: 2,
        upperGapCm: 1,
        titleGapCm: 1,
      },
    },
    meta: cfg.academicMeta,
    title: 'Tese sobre Mobilidade Integrada',
    docHtml: skelHtml,
    analysis: analyzeDissertation({
      metaTitle: 'Tese sobre Mobilidade Integrada',
      headingTitle: 'Tese sobre Mobilidade Integrada',
      paragraphs: ['Enquadramento empírico completo.'],
    }),
    library: INITIAL_SAMPLE_CITATIONS,
    modeId: 'tese-artigos',
  });

  const missingSectionWarnings = audit.filter((item) => item.id.startsWith('norm-sec-'));
  assert.equal(missingSectionWarnings.length, 0, 'Skeleton should satisfy all tese-artigos required sections');
});

test('tese-artigos multi-file workspace scaffolds 6 chapters, manages article chapters, and compiles full vs standalone IMRaD', async () => {
  const cfg = { ...DEFAULT_PROJECT_CONFIG(), mode: 'tese-artigos' as const };
  const ws = createAcademicProjectWorkspace({
    name: 'Tese de Doutoramento por Artigos',
    projectConfig: cfg,
    citations: INITIAL_SAMPLE_CITATIONS,
    readingNotes: [],
  });

  assert.equal(ws.sections.length, 6);
  assert.equal(ws.sections[0].sectionRole, 'front-chapter');
  assert.equal(ws.sections[1].sectionRole, 'article');
  assert.equal(ws.sections[2].sectionRole, 'article');
  assert.equal(ws.sections[3].sectionRole, 'article');
  assert.equal(ws.sections[4].sectionRole, 'synthesis-chapter');
  assert.equal(ws.sections[5].sectionRole, 'synthesis-chapter');

  // Add a 4th IMRaD article chapter and verify it inserts BEFORE Discussão Geral Integrada
  const added = addArticleChapterToWorkspace(ws, 'Governança Metropolitana Comparada', {
    publicationStatus: 'aceite',
    journalTarget: 'Cities & Mobility',
    doi: '10.1000/cm.2026.04',
    coAuthorsNote: 'Autor (80%), Orientador (20%)',
  });
  assert.equal(added.workspace.sections.length, 7);
  const ordered = [...added.workspace.sections].sort((a, b) => a.order - b.order);
  assert.equal(ordered[4].id, added.newSection.id);
  assert.equal(ordered[5].title, 'Discussão Geral Integrada');
  assert.equal(ordered[4].articleMeta?.publicationStatus, 'aceite');
  assert.match(ordered[4].content, /## 2\. Métodos/);

  // Update metadata on Artigo 3
  const updatedWs = updateSectionArticleMetadata(added.workspace, ordered[3].id, {
    articleMeta: {
      publicationStatus: 'submetido',
      journalTarget: 'Transport Policy',
    },
  });

  const summary = summarizeArticleThesisCompilation(updatedWs);
  assert.equal(summary.articleCount, 4);
  assert.equal(summary.frontCount, 1);
  assert.equal(summary.synthesisCount, 2);
  assert.equal(summary.statusCounts.publicado, 1);
  assert.equal(summary.statusCounts.aceite, 1);
  assert.equal(summary.statusCounts.submetido, 2);

  // Full compilation with page breaks and editorial notices
  const compiledFull = compileWorkspaceSections({
    workspace: updatedWs,
    insertPageBreaks: true,
    includeArticleNotices: true,
  });
  assert.equal(compiledFull.includedCount, 7);
  assert.match(compiledFull.markdown, /<!-- pagebreak -->/);
  assert.match(compiledFull.html, /data-type="page-break"/);
  assert.match(compiledFull.markdown, /Capítulo-Artigo 4 integrado na Tese/);
  assert.match(compiledFull.markdown, /10\.1000\/cm\.2026\.04/);

  // Standalone single-article IMRaD export (no page break, no thesis compilation banner)
  const standalone = compileWorkspaceSections({
    workspace: updatedWs,
    includeSectionIds: [added.newSection.id],
    insertPageBreaks: false,
    includeArticleNotices: false,
  });
  assert.equal(standalone.includedCount, 1);
  assert.ok(!standalone.markdown.includes('<!-- pagebreak -->'));
  assert.ok(!standalone.markdown.includes('integrado na Tese'));
  assert.match(standalone.markdown, /Governança Metropolitana Comparada/);

  // ZIP manifest preserves sectionRole and articleMeta
  const bundle = await buildProjectBundleZipBytes(updatedWs);
  const loadedZip = await JSZip.loadAsync(bundle.bytes);
  const manifest = JSON.parse(await loadedZip.file('scriptorium.project.json')!.async('string'));
  assert.equal(manifest.sections.length, 7);
  assert.equal(manifest.sections[4].sectionRole, 'article');
  assert.equal(manifest.sections[4].articleMeta.doi, '10.1000/cm.2026.04');
});
