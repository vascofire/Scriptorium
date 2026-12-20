import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PROJECT_CONFIG } from '../data/academicCatalog';
import type { ProjectConfig, WritingAnalysisReport } from '../types/editor';
import { buildAcademicSkeletonHtml, evaluatePhaseReadiness } from './academicEngine';
import {
  DEFAULT_PRISMA_COUNTS,
  loadScopedArgumentDraft,
  loadScopedBrainstorm,
  loadScopedPhaseMoves,
  loadScopedPrismaCounts,
  loadScopedReverseConfirmed,
  loadScopedSchemeValues,
  loadScopedTwentyQ,
  saveScopedArgumentDraft,
  saveScopedBrainstorm,
  saveScopedPhaseMoves,
  saveScopedPrismaCounts,
  saveScopedReverseConfirmed,
  saveScopedSchemeValues,
  saveScopedTwentyQ,
} from './assistantStorage';
import { analyzeDissertation } from './writingAssistant';
import {
  buildBrainstormFromCompass,
  buildPrefillForArgumentScheme,
  evaluateHypothesisAlignment,
  evaluateReviewReadinessSummary,
  evaluateSectionCitationStatus,
  evaluateMentorNextStep,
  getHypothesisGuidance,
  mapCompassToSchemeFields,
  rankRelevantReadingNotes,
  resolveInitialAssistantLocation,
  resolveVisiblePlanningTabs,
} from './mentorEngine';

function createEmptyReport(overrides?: Partial<WritingAnalysisReport>): WritingAnalysisReport {
  return {
    ...analyzeDissertation({ metaTitle: '', headingTitle: '', paragraphs: [] }),
    ...overrides,
  };
}

function createProjectConfig(overrides?: Partial<ProjectConfig>): ProjectConfig {
  const base = DEFAULT_PROJECT_CONFIG();
  return {
    ...base,
    ...overrides,
    compass: {
      ...base.compass,
      ...(overrides?.compass || {}),
    },
  };
}

test('getHypothesisGuidance tailors hypothesis necessity and terminology by methodology', () => {
  const experimental = getHypothesisGuidance('experimental', 'pt');
  assert.equal(experimental.necessity, 'recommended');
  assert.match(experimental.fieldLabel, /H1 \/ H0/);

  const dsrm = getHypothesisGuidance('design-science', 'pt');
  assert.equal(dsrm.necessity, 'recommended');
  assert.match(dsrm.fieldLabel, /Artefacto/);

  const caseStudy = getHypothesisGuidance('estudo-de-caso', 'pt');
  assert.equal(caseStudy.necessity, 'proposition');
  assert.match(caseStudy.fieldLabel, /Proposição/);

  const qual = getHypothesisGuidance('qualitativa', 'pt');
  assert.equal(qual.necessity, 'optional');
  assert.match(qual.fieldLabel, /Pressuposto Orientador/);

  const essay = getHypothesisGuidance('teorica-ensaio', 'pt');
  assert.equal(essay.necessity, 'optional');
  assert.match(essay.fieldLabel, /Tese Central/);
});

test('evaluateMentorNextStep sequences Problem -> Question -> Hypothesis -> Objectives -> Structure for empirical designs', () => {
  const baseReport = createEmptyReport();

  const stepProblem = evaluateMentorNextStep({
    projectConfig: createProjectConfig({
      mode: 'dissertacao',
      methodology: 'experimental',
      compass: {
        problem: '',
        researchQuestion: '',
        hypothesis: '',
        generalObjective: '',
        specificObjectives: [],
        methodSummary: '',
        scopeBoundary: '',
      },
    }),
    headings: [],
    paragraphs: [],
    wordCount: 0,
    precedingHeading: '',
    activeParagraphText: '',
    docHtml: '',
    citations: [],
    analysis: baseReport,
    checkedChecklistIds: {},
  });
  assert.equal(stepProblem.stage, 'onboarding');
  assert.equal(stepProblem.target.tab, 'planejar');
  assert.equal(stepProblem.target.planningSub, 'bussola');
  assert.equal(stepProblem.target.focusField, 'problem');

  const stepQuestion = evaluateMentorNextStep({
    projectConfig: createProjectConfig({
      mode: 'dissertacao',
      methodology: 'experimental',
      compass: {
        problem: 'Baixa retenção de aprendizagem em laboratórios virtuais.',
        researchQuestion: '',
        hypothesis: '',
        generalObjective: '',
        specificObjectives: [],
        methodSummary: '',
        scopeBoundary: '',
      },
    }),
    headings: [],
    paragraphs: [],
    wordCount: 0,
    precedingHeading: '',
    activeParagraphText: '',
    docHtml: '',
    citations: [],
    analysis: baseReport,
    checkedChecklistIds: {},
  });
  assert.equal(stepQuestion.target.focusField, 'question');

  // After Question and BEFORE Objectives, empirical study frames Hypothesis
  const stepHypothesis = evaluateMentorNextStep({
    projectConfig: createProjectConfig({
      mode: 'dissertacao',
      methodology: 'experimental',
      compass: {
        problem: 'Baixa retenção de aprendizagem em laboratórios virtuais.',
        researchQuestion: 'Qual o efeito de simuladores interativos na retenção académica?',
        hypothesis: '',
        generalObjective: '',
        specificObjectives: [],
        methodSummary: '',
        scopeBoundary: '',
      },
    }),
    headings: [],
    paragraphs: [],
    wordCount: 0,
    precedingHeading: '',
    activeParagraphText: '',
    docHtml: '',
    citations: [],
    analysis: baseReport,
    checkedChecklistIds: {},
  });
  assert.equal(stepHypothesis.stage, 'hypothesis');
  assert.equal(stepHypothesis.target.tab, 'planejar');
  assert.equal(stepHypothesis.target.planningSub, 'bussola');
  assert.equal(stepHypothesis.target.focusField, 'hypothesis');

  // Qualitative design skips formal hypothesis blocker and advances directly to Objectives
  const stepQualObjectives = evaluateMentorNextStep({
    projectConfig: createProjectConfig({
      mode: 'dissertacao',
      methodology: 'qualitativa',
      compass: {
        problem: 'Perceções docentes sobre integração digital nas escolas de Luanda.',
        researchQuestion: 'Como os docentes vivenciam a transição para ambientes híbridos?',
        hypothesis: '',
        generalObjective: '',
        specificObjectives: [],
        methodSummary: '',
        scopeBoundary: '',
      },
    }),
    headings: [],
    paragraphs: [],
    wordCount: 0,
    precedingHeading: '',
    activeParagraphText: '',
    docHtml: '',
    citations: [],
    analysis: baseReport,
    checkedChecklistIds: {},
  });
  assert.equal(stepQualObjectives.target.focusField, 'objective');

  // Case study asks for analytical proposition before objectives
  const stepCaseStudyProp = evaluateMentorNextStep({
    projectConfig: createProjectConfig({
      mode: 'dissertacao',
      methodology: 'estudo-de-caso',
      compass: {
        problem: 'Atraso na adoção de prontuário eletrónico municipal.',
        researchQuestion: 'Por que razão a adoção desacelerou após a fase piloto?',
        hypothesis: '',
        generalObjective: '',
        specificObjectives: [],
        methodSummary: '',
        scopeBoundary: '',
      },
    }),
    headings: [],
    paragraphs: [],
    wordCount: 0,
    precedingHeading: '',
    activeParagraphText: '',
    docHtml: '',
    citations: [],
    analysis: baseReport,
    checkedChecklistIds: {},
  });
  assert.equal(stepCaseStudyProp.stage, 'hypothesis');
  assert.match(stepCaseStudyProp.title, /Proposição/i);

  // Full Compass + missing headings -> Structure step
  const stepStructure = evaluateMentorNextStep({
    projectConfig: createProjectConfig({
      mode: 'dissertacao',
      methodology: 'experimental',
      compass: {
        problem: 'Baixa retenção de aprendizagem em laboratórios virtuais.',
        researchQuestion: 'Qual o efeito de simuladores interativos na retenção académica?',
        hypothesis: 'H1: Simuladores interativos aumentam a retenção face ao método expositivo.',
        generalObjective: 'Avaliar o impacto de simuladores interativos.',
        specificObjectives: [
          { id: 'o1', text: 'Comparar notas pós-teste entre grupos.', bloomLevel: 'Analisar' },
        ],
        methodSummary: 'Ensaio randomizado controlado',
        scopeBoundary: '',
      },
    }),
    headings: [],
    paragraphs: ['Nota breve'],
    wordCount: 15,
    precedingHeading: '',
    activeParagraphText: 'Nota breve',
    docHtml: '<p>Nota breve</p>',
    citations: [],
    analysis: baseReport,
    checkedChecklistIds: {},
  });
  assert.equal(stepStructure.stage, 'structure');
  assert.equal(stepStructure.target.tab, 'planejar');
  assert.equal(stepStructure.target.planningSub, 'bussola');
});

test('evaluateMentorNextStep detects absolute claims during drafting and routes to Argue, plus non-academic 3-stage flow', () => {
  const cfg = createProjectConfig({
    mode: 'artigo-cientifico',
    methodology: 'experimental',
    compass: {
      problem: 'Efeito de feedback imediato no desempenho matemático.',
      researchQuestion: 'O feedback imediato melhora a precisão matemática?',
      hypothesis: 'H1: Feedback imediato aumenta a precisão matemática.',
      generalObjective: 'Medir o efeito do feedback imediato.',
      specificObjectives: [
        { id: 'o1', text: 'Quantificar taxa de acerto em matemática.', bloomLevel: 'Aplicar' },
      ],
      methodSummary: 'Quase-experimental',
      scopeBoundary: '',
    },
  });

  const argueStep = evaluateMentorNextStep({
    projectConfig: cfg,
    headings: ['1. Introdução', '2. Metodologia', '3. Resultados'],
    paragraphs: [
      'A precisão matemática foi medida com feedback imediato para o objetivo de quantificar a taxa de acerto.',
      'Isto prova definitivamente que os alunos melhoram o desempenho matemático com feedback.',
    ],
    wordCount: 220,
    precedingHeading: '3. Resultados',
    activeParagraphText:
      'Isto prova definitivamente que os alunos melhoram o desempenho matemático com feedback.',
    docHtml: '<p>Texto</p>',
    citations: [],
    analysis: createEmptyReport(),
    checkedChecklistIds: {},
  });
  assert.equal(argueStep.stage, 'argumentation');
  assert.equal(argueStep.target.tab, 'live');
  assert.equal(argueStep.target.liveSub, 'argumentar');

  const nonAcademicEmpty = evaluateMentorNextStep({
    projectConfig: createProjectConfig({ mode: 'livre' }),
    headings: [],
    paragraphs: [],
    wordCount: 5,
    precedingHeading: '',
    activeParagraphText: '',
    docHtml: '',
    citations: [],
    analysis: createEmptyReport(),
    checkedChecklistIds: {},
  });
  assert.equal(nonAcademicEmpty.totalStages, 3);
  assert.equal(nonAcademicEmpty.target.tab, 'planejar');
  assert.equal(nonAcademicEmpty.target.planningSub, 'ideias');
});

test('resolveInitialAssistantLocation routes blank docs to Plan and complete structured docs to Live Coach', () => {
  const emptyCompassCfg = createProjectConfig({
    mode: 'dissertacao',
    compass: {
      problem: '',
      researchQuestion: '',
      hypothesis: '',
      generalObjective: '',
      specificObjectives: [],
      methodSummary: '',
      scopeBoundary: '',
    },
  });
  const academicEmpty = resolveInitialAssistantLocation({
    modeId: 'dissertacao',
    projectConfig: emptyCompassCfg,
    headings: [],
    wordCount: 0,
  });
  assert.deepEqual(academicEmpty, {
    tab: 'planejar',
    planningSubTab: 'bussola',
    liveSubTab: 'coach',
  });

  const freeEmpty = resolveInitialAssistantLocation({
    modeId: 'web',
    projectConfig: createProjectConfig({ mode: 'web' }),
    headings: [],
    wordCount: 0,
  });
  assert.deepEqual(freeEmpty, {
    tab: 'planejar',
    planningSubTab: 'ideias',
    liveSubTab: 'coach',
  });

  const structuredAcademic = resolveInitialAssistantLocation({
    modeId: 'artigo-cientifico',
    projectConfig: {
      ...DEFAULT_PROJECT_CONFIG(),
      compass: {
        ...DEFAULT_PROJECT_CONFIG().compass,
        problem: 'Problema de investigação definido',
        researchQuestion: 'Qual o efeito esperado?',
        generalObjective: 'Avaliar o efeito',
      },
    },
    headings: ['1. Introdução', '2. Metodologia'],
    wordCount: 400,
  });
  assert.deepEqual(structuredAcademic, {
    tab: 'live',
    planningSubTab: 'bussola',
    liveSubTab: 'coach',
  });
});

test('buildAcademicSkeletonHtml weaves compass.hypothesis into CARS Move 3, Methodology, and Discussion', () => {
  const compass = {
    problem: 'Desigualdade no acesso a repositórios científicos.',
    researchQuestion: 'Como repositórios abertos aceleram citações regionais?',
    hypothesis: 'H1: Depósitos com metadados bilíngues obtêm maior visibilidade regional.',
    generalObjective: 'Analisar a visibilidade de repositórios científicos.',
    specificObjectives: [
      { id: 'o1', text: 'Mapear metadados bilíngues.', bloomLevel: 'Analisar' },
    ],
    methodSummary: 'Análise bibliométrica comparativa',
    scopeBoundary: 'Periódicos angolanos e lusófonos (2020–2025)',
  };

  const html = buildAcademicSkeletonHtml({
    title: 'Estudo de Caso',
    modeId: 'artigo-cientifico',
    methodologyId: 'experimental',
    compass,
  });

  assert.match(html, /Movimento 3/);
  assert.match(html, /\[Hipótese\(s\)\]/);
  assert.match(html, /Metodologia/);
  assert.match(html, /Operacionalização — Hipótese\(s\)/);
  assert.match(html, /Depósitos com metadados bilíngues/);

  const readinessIntro = evaluatePhaseReadiness(
    'introducao',
    ['1. Introdução'],
    ['Texto introdutório'],
    compass
  );
  assert.match(readinessIntro.compassAnchorText, /H1: Depósitos com metadados bilíngues/);

  const readinessMethod = evaluatePhaseReadiness(
    'metodologia',
    ['2. Metodologia'],
    ['Procedimentos de recolha'],
    compass
  );
  assert.match(readinessMethod.compassAnchorText, /H1: Depósitos com metadados bilíngues/);
});

test('assistantStorage isolates assistant states cleanly per workspace scopeKey', () => {
  const memoryStore = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return memoryStore.size;
    },
    clear() {
      memoryStore.clear();
    },
    getItem(k: string) {
      return memoryStore.has(k) ? memoryStore.get(k)! : null;
    },
    key(index: number) {
      return Array.from(memoryStore.keys())[index] ?? null;
    },
    removeItem(k: string) {
      memoryStore.delete(k);
    },
    setItem(k: string, v: string) {
      memoryStore.set(k, String(v));
    },
  };

  (globalThis as { localStorage?: Storage }).localStorage = mockStorage;

  saveScopedBrainstorm('ws-alpha', {
    topic: 'Energia Solar',
    cards: [{ id: 'c1', category: 'tese', text: 'Reduz custos operacionais', createdAt: 1 }],
  });
  saveScopedBrainstorm('ws-beta', {
    topic: 'Direito Civil',
    cards: [],
  });

  assert.equal(loadScopedBrainstorm('ws-alpha').topic, 'Energia Solar');
  assert.equal(loadScopedBrainstorm('ws-alpha').cards.length, 1);
  assert.equal(loadScopedBrainstorm('ws-beta').topic, 'Direito Civil');
  assert.equal(loadScopedBrainstorm('ws-beta').cards.length, 0);

  saveScopedTwentyQ('ws-alpha', { answers: { q1: 'sim' }, history: ['q1'] });
  assert.equal(loadScopedTwentyQ('ws-beta').history.length, 0);
  assert.deepEqual(loadScopedTwentyQ('ws-alpha').history, ['q1']);

  saveScopedPhaseMoves('ws-alpha', { 'introducao:0': true });
  assert.deepEqual(loadScopedPhaseMoves('ws-beta'), {});

  saveScopedArgumentDraft('ws-alpha', {
    family: 'classicos',
    waltonId: 'w1',
    classicId: 'c-toulmin',
    slots: { Dados: 'Amostra n=120' },
    leadExpression: 'Os dados sugerem que',
    checkedCqs: { 'w1:0': true },
  });
  const betaDraft = loadScopedArgumentDraft('ws-beta', { waltonId: 'w-def', classicId: 'c-def' });
  assert.equal(betaDraft.family, 'walton');
  assert.equal(betaDraft.leadExpression, '');
  assert.equal(
    loadScopedArgumentDraft('ws-alpha', { waltonId: 'w-def', classicId: 'c-def' }).slots.Dados,
    'Amostra n=120'
  );

  saveScopedReverseConfirmed('ws-alpha', { 1: true, 2: false });
  assert.deepEqual(loadScopedReverseConfirmed('ws-beta'), {});

  saveScopedPrismaCounts('ws-alpha', { ...DEFAULT_PRISMA_COUNTS, included: 48 });
  assert.equal(loadScopedPrismaCounts('ws-alpha').included, 48);
  assert.equal(loadScopedPrismaCounts('ws-beta').included, DEFAULT_PRISMA_COUNTS.included);
});

test('resolveVisiblePlanningTabs hides academic tabs on free/web writing modes', () => {
  assert.deepEqual(resolveVisiblePlanningTabs(true), [
    'fases',
    'bussola',
    'ideias',
    '20q',
    'esquemas',
  ]);
  assert.deepEqual(resolveVisiblePlanningTabs(false), ['ideias', '20q', 'esquemas']);
});

test('evaluateHypothesisAlignment tracks coverage across Intro, Methods, and Discussion', () => {
  const compass = {
    hypothesis: 'H1: Simuladores virtuais aumentam a retenção académica em laboratório.',
  };

  const partialHtml = `
    <h1>1. Introdução</h1>
    <p>Estudamos se simuladores virtuais elevam a retenção académica em cursos experimentais.</p>
    <h1>2. Metodologia</h1>
    <p>Aplicámos simuladores virtuais em laboratório com grupo de controlo.</p>
    <h1>3. Discussão</h1>
    <p>Os alunos mostraram interesse nas aulas presenciais tradicionais.</p>
  `;

  const partial = evaluateHypothesisAlignment({
    compass,
    methodologyId: 'experimental',
    docHtml: partialHtml,
    locale: 'pt',
  });
  assert.equal(partial.hasHypothesis, true);
  assert.equal(partial.coveredInIntro, true);
  assert.equal(partial.coveredInMethods, true);
  assert.equal(partial.coveredInDiscussion, false);
  assert.deepEqual(partial.missingSections, ['discussao']);

  const completeHtml = `
    ${partialHtml}
    <p>Estes resultados corroboram H1 ao confirmar maior retenção académica com simuladores virtuais.</p>
  `;
  const complete = evaluateHypothesisAlignment({
    compass,
    methodologyId: 'experimental',
    docHtml: completeHtml,
    locale: 'pt',
  });
  assert.equal(complete.coveredInDiscussion, true);
  assert.deepEqual(complete.missingSections, []);
});

test('evaluateMentorNextStep triggers Discussion hypothesis confrontation and surgical jurySub routing', () => {
  const cfg = createProjectConfig({
    mode: 'dissertacao',
    methodology: 'experimental',
    compass: {
      problem: 'Baixa retenção em aulas práticas.',
      researchQuestion: 'Simuladores virtuais elevam a retenção académica?',
      hypothesis: 'H1: Simuladores virtuais aumentam a retenção académica.',
      generalObjective: 'Avaliar simuladores virtuais.',
      specificObjectives: [
        { id: 'o1', text: 'Comparar simuladores virtuais e retenção académica.', bloomLevel: 'Analisar' },
      ],
      methodSummary: 'Ensaio experimental',
      scopeBoundary: '',
    },
  });

  const htmlMissingInDiscussion = `
    <h1>1. Introdução</h1>
    <p>Analisamos simuladores virtuais e retenção académica no ensino superior.</p>
    <h1>2. Metodologia</h1>
    <p>Testámos simuladores virtuais para medir retenção académica.</p>
    <h1>4. Discussão</h1>
    <p>As sessões decorreram durante doze semanas letivas sem perdas amostrais.</p>
  `;

  const discussionNudge = evaluateMentorNextStep({
    projectConfig: cfg,
    headings: ['1. Introdução', '2. Metodologia', '4. Discussão'],
    paragraphs: [
      'Analisamos simuladores virtuais e retenção académica no ensino superior.',
      'Testámos simuladores virtuais para medir retenção académica.',
      'As sessões decorreram durante doze semanas letivas sem perdas amostrais.',
    ],
    wordCount: 240,
    precedingHeading: '4. Discussão',
    activeParagraphText: 'As sessões decorreram durante doze semanas letivas.',
    docHtml: htmlMissingInDiscussion,
    citations: [],
    analysis: createEmptyReport(),
    checkedChecklistIds: {},
  });
  assert.equal(discussionNudge.stage, 'drafting');
  assert.equal(discussionNudge.target.tab, 'live');
  assert.equal(discussionNudge.target.liveSub, 'coach');
  assert.match(discussionNudge.title, /Discussão/i);

  const reviewAmarracao = evaluateMentorNextStep({
    projectConfig: cfg,
    headings: ['1. Introdução', '2. Metodologia', '4. Discussão'],
    paragraphs: [
      'Analisamos simuladores virtuais e retenção académica.',
      'Testámos simuladores virtuais para medir retenção académica.',
      'As sessões decorreram durante doze semanas letivas.',
    ],
    wordCount: 420,
    precedingHeading: '1. Introdução',
    activeParagraphText: 'Analisamos simuladores virtuais e retenção académica.',
    docHtml: htmlMissingInDiscussion,
    citations: [],
    analysis: createEmptyReport(),
    checkedChecklistIds: { c1: true },
  });
  assert.equal(reviewAmarracao.stage, 'review');
  assert.equal(reviewAmarracao.target.jurySub, 'amarracao');

  const htmlAllAligned = `
    ${htmlMissingInDiscussion}
    <p>A Discussão confirma que simuladores virtuais aumentam a retenção académica.</p>
  `;
  const reviewEquator = evaluateMentorNextStep({
    projectConfig: cfg,
    headings: ['1. Introdução', '2. Metodologia', '4. Discussão'],
    paragraphs: [
      'Analisamos simuladores virtuais e retenção académica.',
      'Testámos simuladores virtuais para medir retenção académica.',
      'A Discussão confirma que simuladores virtuais aumentam a retenção académica.',
    ],
    wordCount: 420,
    precedingHeading: '2. Metodologia',
    activeParagraphText: 'Testámos simuladores virtuais para medir retenção académica.',
    docHtml: htmlAllAligned,
    citations: [],
    analysis: createEmptyReport(),
    checkedChecklistIds: {},
  });
  assert.equal(reviewEquator.stage, 'review');
  assert.equal(reviewEquator.target.jurySub, 'equator');

  // Stage 4 citation nudge when drafting empirical/theoretical sections >= 180 words without citations
  const citationNudge = evaluateMentorNextStep({
    projectConfig: cfg,
    headings: ['1. Introdução', '2. Referencial Teórico'],
    paragraphs: ['Enquadramento sobre simuladores virtuais e retenção académica.'],
    wordCount: 210,
    precedingHeading: '2. Referencial Teórico',
    activeParagraphText: '',
    docHtml: '<h1>2. Referencial Teórico</h1><p>Enquadramento conceptual inicial.</p>',
    citations: [],
    analysis: createEmptyReport(),
    checkedChecklistIds: {},
  });
  assert.equal(citationNudge.stage, 'drafting');
  assert.equal(citationNudge.target.tab, 'citacoes');
  assert.equal(citationNudge.target.citationsSub, 'bib');

  // Stage 5 graduates cleanly to Defesa da Banca (no regression to Step 4) once aligned, checked, and cited
  const bancaGraduation = evaluateMentorNextStep({
    projectConfig: cfg,
    headings: ['1. Introdução', '2. Metodologia', '4. Discussão'],
    paragraphs: [
      'Analisamos simuladores virtuais e retenção académica.',
      'Testámos simuladores virtuais para medir retenção académica.',
      'A Discussão confirma que simuladores virtuais aumentam a retenção académica.',
    ],
    wordCount: 460,
    precedingHeading: '4. Discussão',
    activeParagraphText: 'A Discussão confirma que simuladores virtuais aumentam a retenção académica (Silva, 2024).',
    docHtml: `${htmlAllAligned}<p>Conforme (Silva, 2024), os resultados mantêm-se consistentes.</p>`,
    citations: [
      {
        id: 'cit-1',
        citeKey: 'silva2024',
        type: 'article-journal',
        title: 'Simuladores no ensino superior',
        authors: [{ family: 'Silva', given: 'Ana' }],
        issuedYear: '2024',
        addedAt: 1,
      },
    ],
    analysis: createEmptyReport(),
    checkedChecklistIds: { 'consort-1': true },
  });
  assert.equal(bancaGraduation.stage, 'review');
  assert.equal(bancaGraduation.stageOrder, 5);
  assert.equal(bancaGraduation.target.tab, 'revisao');
  assert.equal(bancaGraduation.target.jurySub, 'banca');
});

test('rankRelevantReadingNotes prioritizes Zettel notes overlapping cursor paragraph and heading', () => {
  const notes = [
    {
      id: 'n1',
      citeKey: 'pereira2021',
      kind: 'resumo' as const,
      title: 'Redes neurais em saúde',
      quoteText: 'Algoritmos de triagem hospitalar reduzem filas em urgências.',
      comment: 'Foco clínico.',
      tags: ['saude'],
      createdAt: 1,
    },
    {
      id: 'n2',
      citeKey: 'almeida2023',
      kind: 'citacao-direta' as const,
      title: 'Simuladores laboratoriais e retenção',
      quoteText: 'Laboratórios virtuais aumentaram a retenção conceptual em 24%.',
      comment: 'Relevante para a discussão experimental.',
      tags: ['simuladores', 'retencao'],
      createdAt: 2,
    },
    {
      id: 'n3',
      citeKey: 'gomes2020',
      kind: 'parafrase' as const,
      title: 'História da imprensa',
      quoteText: 'Jornais locais no século XIX.',
      comment: 'Historiografia.',
      tags: ['historia'],
      createdAt: 3,
    },
  ];

  const ranked = rankRelevantReadingNotes(notes, {
    activeParagraphText: 'Observou-se maior retenção conceptual quando os estudantes utilizaram simuladores em laboratórios virtuais.',
    precedingHeading: '4. Discussão',
    maxCount: 2,
  });

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].note.id, 'n2');
  assert.ok(ranked[0].score > ranked[1].score);
  assert.ok(ranked[0].matchedTerms.length >= 2);
});

test('Compass bridges build Brainstorm cards, Scheme fields, and Argument slot prefills cleanly', () => {
  const compass = {
    problem: 'Baixa adesão dos municípios à transparência orçamental digital.',
    researchQuestion: 'Como portais abertos aumentam o controlo social municipal?',
    hypothesis: 'H1: Portais com dados abertos legíveis por máquina elevam a auditoria cívica.',
    generalObjective: 'Avaliar o efeito de portais abertos na fiscalização cidadã.',
    specificObjectives: [
      { id: 'oe1', text: 'Comparar municípios com e sem dados abertos.', bloomLevel: 'Analisar' },
      { id: 'oe2', text: 'Identificar barreiras técnicas à publicação.', bloomLevel: 'Compreender' },
    ],
    methodSummary: 'Painel longitudinal de 40 municípios (2021–2024)',
    scopeBoundary: 'Restrito a municípios de médio porte',
  };

  const brainstormImport = buildBrainstormFromCompass(compass, [], 'pt');
  assert.equal(brainstormImport.topic, compass.researchQuestion);
  assert.ok(brainstormImport.cardsToAdd.length >= 5);
  assert.equal(brainstormImport.cardsToAdd[0].category, 'tese');
  assert.equal(brainstormImport.cardsToAdd[0].text, compass.hypothesis);

  // Deduplication check
  const secondImport = buildBrainstormFromCompass(compass, brainstormImport.cardsToAdd, 'pt');
  assert.equal(secondImport.cardsToAdd.length, 0);

  const toulminFields = mapCompassToSchemeFields(compass, 'toulmin', '');
  assert.equal(toulminFields.alegacao, compass.hypothesis);
  assert.equal(toulminFields.dados, compass.methodSummary);
  assert.equal(toulminFields.refutacao, compass.scopeBoundary);

  const argPrefill = buildPrefillForArgumentScheme({
    schemeType: 'walton',
    schemeId: 'walton-expert',
    compass,
    topNote: {
      id: 'n10',
      citeKey: 'costa2024',
      kind: 'citacao-direta',
      title: 'Dados abertos municipais',
      quoteText: 'Portais legíveis por máquina duplicam pedidos de auditoria cidadã.',
      comment: 'Corrobora H1.',
      tags: ['transparencia'],
      createdAt: 1,
    },
    citationRef: {
      id: 'c10',
      citeKey: 'costa2024',
      type: 'article-journal',
      title: 'Dados abertos',
      authors: [{ family: 'Costa', given: 'Rui' }],
      issuedYear: '2024',
      addedAt: 1,
    },
  });
  assert.match(argPrefill.slots['Autoridade / Estudo (E)'], /Segundo Costa \(2024\),/);
  assert.match(argPrefill.slots['Proposição Sustentada (A)'], /^portais legíveis.*duplicam pedidos/);
  assert.equal(argPrefill.leadExpression, '');

  // Labeled hypothesis prefix should not receive awkward "Os indícios sugerem que" lead
  const causalPrefill = buildPrefillForArgumentScheme({
    schemeType: 'walton',
    schemeId: 'walton-cause-effect',
    compass,
  });
  assert.equal(causalPrefill.leadExpression, '');
});

test('evaluateSectionCitationStatus flags uncited empirical sections and clears when cited', () => {
  const uncitedHtml = `
    <h1>2. Referencial Teórico</h1>
    <p>A literatura recente evidencia que os sistemas urbanos integrados melhoram significativamente a mobilidade sustentável nas cidades médias quando existem indicadores contínuos de avaliação pública e participação cidadã estruturada.</p>
  `;
  const uncited = evaluateSectionCitationStatus({
    docHtml: uncitedHtml,
    precedingHeading: '2. Referencial Teórico',
    headings: ['2. Referencial Teórico'],
    activeParagraphText: '',
  });
  assert.equal(uncited.needsCitation, true);
  assert.equal(uncited.citationCount, 0);

  const citedHtml = `
    <h1>2. Referencial Teórico</h1>
    <p>A literatura recente evidencia que os sistemas urbanos integrados melhoram significativamente a mobilidade sustentável nas cidades médias segundo (Silva, 2024) e outros estudos contemporâneos.</p>
  `;
  const cited = evaluateSectionCitationStatus({
    docHtml: citedHtml,
    precedingHeading: '2. Referencial Teórico',
    headings: ['2. Referencial Teórico'],
    activeParagraphText: '',
  });
  assert.equal(cited.needsCitation, false);
  assert.equal(cited.citationCount, 1);

  const introUncited = evaluateSectionCitationStatus({
    docHtml: '<h1>1. Introdução</h1><p>Contextualização inicial extensa sobre mobilidade e cidades inteligentes sem ainda citar artigos específicos para testar a regra.</p>',
    precedingHeading: '1. Introdução',
    headings: ['1. Introdução'],
    activeParagraphText: '',
  });
  assert.equal(introUncited.needsCitation, false);
});

test('evaluateReviewReadinessSummary computes traffic-light tones accurately', () => {
  const crit = evaluateReviewReadinessSummary({
    errorCount: 2,
    warnCount: 1,
    cohesionPct: 45,
    normIssueCount: 0,
    exceededLimitCount: 1,
    alignedObjectives: 1,
    totalObjectives: 3,
    hypothesisMissingCount: 1,
    hasHypothesis: true,
    checklistReported: 2,
    checklistTotal: 10,
    rubricReadinessPct: 40,
    locale: 'pt',
  });
  assert.equal(crit[0].tone, 'critical');
  assert.equal(crit[1].tone, 'critical');
  assert.equal(crit[2].tone, 'critical');

  const ready = evaluateReviewReadinessSummary({
    errorCount: 0,
    warnCount: 0,
    cohesionPct: 85,
    normIssueCount: 0,
    exceededLimitCount: 0,
    alignedObjectives: 3,
    totalObjectives: 3,
    hypothesisMissingCount: 0,
    hasHypothesis: true,
    checklistReported: 10,
    checklistTotal: 10,
    rubricReadinessPct: 90,
    locale: 'pt',
  });
  assert.equal(ready[0].tone, 'ok');
  assert.equal(ready[1].tone, 'ok');
  assert.equal(ready[2].tone, 'ok');
});

test('scoped schemeValues isolates workshop drafts across workspaces', () => {
  const store = new Map<string, string>();
  const origLS = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
  try {
    saveScopedSchemeValues('ws-alpha', {
      schemeId: 'scqa',
      values: { title: 'Tese Alfa' },
    });
    saveScopedSchemeValues('ws-beta', {
      schemeId: 'toulmin',
      values: { title: 'Artigo Beta' },
    });
    assert.equal(loadScopedSchemeValues('ws-alpha', 'esquema-1').values.title, 'Tese Alfa');
    assert.equal(loadScopedSchemeValues('ws-beta', 'esquema-1').schemeId, 'toulmin');
    assert.equal(loadScopedSchemeValues('ws-gamma', 'esquema-1').values.title, undefined);
  } finally {
    (globalThis as { localStorage?: Storage }).localStorage = origLS;
  }
});
