import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_SAMPLE_HTML, DEFAULT_META } from '../data/editorialData';
import { DEFAULT_PROJECT_CONFIG, INITIAL_SAMPLE_CITATIONS } from '../data/academicCatalog';
import { getAcademicModeThresholds, isManuscriptSkeleton } from './modeThresholds';
import { classifySectionMaturity, buildProjectMemorySnapshot } from './projectMemory';
import { evaluateCompassDrift } from './academicEngine';
import { evaluateMentorNextStep, evaluateReviewReadinessSummary } from './mentorEngine';
import { runPreDeliveryAudit } from './onda1Audit';
import { analyzeDissertation, analyzeParagraphContext } from './writingAssistant';
import { scriptoriumSchema } from './prosemirrorSchema';

test('getAcademicModeThresholds scales realistic minimums across academic modes', () => {
  const mono = getAcademicModeThresholds('monografia');
  const diss = getAcademicModeThresholds('dissertacao');
  const tese = getAcademicModeThresholds('tese');
  assert.ok(mono.minTotalWords >= 5000);
  assert.ok(diss.minTotalWords > mono.minTotalWords);
  assert.ok(tese.minTotalWords > diss.minTotalWords);
  assert.equal(isManuscriptSkeleton(240, 'monografia'), true);
  assert.equal(isManuscriptSkeleton(6500, 'monografia'), false);
});

test('classifySectionMaturity enforces academic minimums when modeId is provided', () => {
  // 120 words + 1 cite is NOT ready for a Monografia literature review
  assert.equal(
    classifySectionMaturity({
      wordCount: 120,
      citationCount: 1,
      alertCount: 0,
      modeId: 'monografia',
      phaseId: 'referencial',
    }),
    'com-fontes'
  );
  // Empty Referências heading with library entries stays rascunho, NOT pronta
  assert.equal(
    classifySectionMaturity({
      wordCount: 0,
      citationCount: 0,
      alertCount: 0,
      isReferencesSection: true,
      totalReferences: 3,
      modeId: 'monografia',
    }),
    'rascunho'
  );
  // Populated Referências heading with library entries becomes pronta
  assert.equal(
    classifySectionMaturity({
      wordCount: 40,
      citationCount: 0,
      alertCount: 0,
      isReferencesSection: true,
      totalReferences: 3,
      modeId: 'monografia',
    }),
    'pronta'
  );
});

test('evaluateCompassDrift returns 0 when academic Compass is completely empty', () => {
  const cfg = DEFAULT_PROJECT_CONFIG();
  cfg.compass.problem = '';
  cfg.compass.researchQuestion = '';
  cfg.compass.generalObjective = '';
  cfg.compass.specificObjectives = [];
  const drift = evaluateCompassDrift(cfg.compass, ['Introdução'], ['Texto breve.'], '', 'monografia');
  assert.equal(drift.overallScore, 0);
  assert.equal(drift.missingCoreElements.length, 3);
});

test('citation leafText preserves rendered label during plain-text serialization', () => {
  const node = scriptoriumSchema.nodes.citation.create({
    citeKey: 'gehl2013',
    mode: 'narrative',
    locator: 'p. 21',
    displayText: 'Gehl (2013, p. 21)',
  });
  const doc = scriptoriumSchema.nodes.doc.create({}, [
    scriptoriumSchema.nodes.paragraph.create({}, [
      scriptoriumSchema.text('Segundo '),
      node,
      scriptoriumSchema.text(', a cidade viva.'),
    ]),
  ]);
  assert.equal(doc.textContent, 'Segundo Gehl (2013, p. 21), a cidade viva.');
});

test('Case A bare skeleton text triggers broken attribution, stray punctuation space, empty refs, and academic coach warnings', () => {
  const bareHtml = `
    <h1>Introdução</h1>
    <p>É evidente que as grandes metrópoles enfrentam entraves na mobilidade, pois o ritmo dificulta vínculos duradouros .</p>
    <h1>Enquadramento Teórico</h1>
    <p>Segundo , "a cidade viva exige prioridade efetiva para os deslocamentos ativos e para os espaços públicos de encontro".</p>
    <h1>Referências</h1>
  `;
  const audit = runPreDeliveryAudit({
    docHtml: bareHtml,
    library: [],
    modeId: 'monografia',
    locale: 'pt',
  });
  assert.equal(audit.isClean, false);
  assert.ok(audit.issues.some((i) => i.kind === 'broken-citation'));
  assert.ok(audit.issues.some((i) => i.kind === 'punctuation-spacing'));
  assert.ok(audit.issues.some((i) => i.kind === 'empty-references'));
  assert.ok(audit.issues.some((i) => i.kind === 'skeleton-depth'));

  const coachIntro = analyzeParagraphContext({
    blockTag: 'P',
    paragraphIndex: 0,
    totalParagraphs: 2,
    precedingHeading: 'Introdução',
    paragraphText: 'É evidente que as grandes metrópoles enfrentam entraves na mobilidade, pois o ritmo dificulta vínculos duradouros .',
    textBeforeCursor: '',
    metaTitle: 'As Grandes Metrópoles',
    styleId: 'esquema-1',
    docIssues: [],
    isAcademicMode: true,
  });
  assert.ok(coachIntro.steps.some((s) => s.id === 'i-acad-obj' && !s.done));
  assert.ok(coachIntro.warnings.some((w) => w.id.startsWith('coach-stray-space-')));

  const coachTeoria = analyzeParagraphContext({
    blockTag: 'P',
    paragraphIndex: 1,
    totalParagraphs: 2,
    precedingHeading: 'Enquadramento Teórico',
    paragraphText: 'Segundo , "a cidade viva exige prioridade efetiva para os deslocamentos ativos".',
    textBeforeCursor: '',
    metaTitle: 'As Grandes Metrópoles',
    styleId: 'esquema-1',
    docIssues: [],
    isAcademicMode: true,
  });
  assert.ok(coachTeoria.warnings.some((w) => w.id.startsWith('coach-broken-cite-')));
});

test('Case B default INITIAL_SAMPLE_HTML Monografia is honestly calibrated as early skeleton', () => {
  const cfg = DEFAULT_PROJECT_CONFIG();
  const headings = [
    'Introdução',
    'Enquadramento Teórico',
    'Metodologia',
    'Apresentação e Discussão dos Resultados',
    'Conclusão',
    'Referências',
  ];
  const paragraphs = [...INITIAL_SAMPLE_HTML.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) =>
    m[1].replace(/<[^>]+>/g, '').trim()
  );
  const wordCount = paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
  const analysis = analyzeDissertation({
    metaTitle: DEFAULT_META().title,
    headingTitle: DEFAULT_META().title,
    paragraphs,
  });
  const preDelivery = runPreDeliveryAudit({
    docHtml: INITIAL_SAMPLE_HTML,
    library: INITIAL_SAMPLE_CITATIONS,
    modeId: 'monografia',
    locale: 'pt',
  });
  // Clean citation tags should NOT trigger false-positive stray punctuation spaces
  assert.equal(preDelivery.issues.some((i) => i.kind === 'punctuation-spacing'), false);
  // Skeleton depth, low references, and empty Referências MUST be flagged
  assert.equal(preDelivery.isClean, false);
  assert.ok(preDelivery.issues.some((i) => i.kind === 'skeleton-depth'));
  assert.ok(preDelivery.issues.some((i) => i.kind === 'empty-references'));

  const memory = buildProjectMemorySnapshot({
    scopeKey: 'test-case-b',
    projectConfig: cfg,
    docHtml: INITIAL_SAMPLE_HTML,
    citations: INITIAL_SAMPLE_CITATIONS,
    report: analysis,
    preDeliveryReport: preDelivery,
    locale: 'pt',
  });
  assert.equal(memory.readinessLabel, 'Esqueleto inicial');
  const refs = memory.sections.find((s) => /refer/i.test(s.heading));
  assert.ok(refs);
  assert.notEqual(refs.maturity, 'pronta');

  const mentor = evaluateMentorNextStep({
    projectConfig: cfg,
    headings,
    paragraphs,
    wordCount,
    precedingHeading: 'Introdução',
    activeParagraphText: paragraphs[0],
    docHtml: INITIAL_SAMPLE_HTML,
    citations: INITIAL_SAMPLE_CITATIONS,
    analysis,
    checkedChecklistIds: {},
    locale: 'pt',
    experienceLevel: 'iniciante',
  });
  assert.ok(mentor.readinessPct <= 38, `Expected <=38%, got ${mentor.readinessPct}%`);

  const lights = evaluateReviewReadinessSummary({
    errorCount: 0,
    warnCount: 0,
    cohesionPct: analysis.themeEval.keywordCoveragePct,
    normIssueCount: 1,
    exceededLimitCount: 0,
    alignedObjectives: 1,
    totalObjectives: 3,
    hypothesisMissingCount: 0,
    hasHypothesis: true,
    checklistReported: 0,
    checklistTotal: 0,
    rubricReadinessPct: 0,
    wordCount,
    minTotalWords: 6000,
    isSkeleton: true,
    locale: 'pt',
  });
  const writing = lights.find((l) => l.id === 'writing');
  assert.equal(writing?.tone, 'warn');
  assert.match(writing?.detail || '', /Esqueleto inicial/);
});
