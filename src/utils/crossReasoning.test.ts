import test from 'node:test';
import assert from 'node:assert/strict';
import type { CslReference, ProjectConfig } from '../types/editor';
import { buildProjectMemorySnapshot } from './projectMemory';
import {
  evaluateCrossReasoning,
  getCrossInsightKindLabel,
  getCrossInsightPriorityLabel,
} from './crossReasoning';

function makeConfig(overrides?: Partial<ProjectConfig['compass']>): ProjectConfig {
  return {
    mode: 'monografia',
    methodology: 'qualitativa',
    profileId: 'apa-7-student',
    citationStyle: 'apa-7',
    language: 'pt-PT',
    orthography: 'ao90',
    uiLocale: 'pt',
    academicMeta: {
      institution: 'UCAN',
      faculty: 'FCS',
      department: 'DCS',
      course: 'Sociologia',
      degree: 'Licenciatura',
      advisor: 'Prof. Rui Costa',
      coAdvisor: '',
      city: 'Luanda',
      country: 'Angola',
      year: '2026',
      dueDate: '',
      courseCode: '',
      keywords: [],
      abstractPt: '',
      abstractEn: '',
      dedication: '',
      acknowledgments: '',
      epigraph: '',
      runningHeadShort: '',
      orcid: '',
      authorNote: '',
      apaPaperVariant: 'student',
    },
    compass: {
      problem: 'Baixa adesão ao tratamento de hipertensão em clínicas primárias.',
      researchQuestion: 'Como a telemonitorização domiciliária influencia a adesão terapêutica em idosos hipertensos?',
      hypothesis: '',
      generalObjective: 'Avaliar o impacto do consumo energético urbano em edifícios comerciais.',
      specificObjectives: [{ id: 'oe1', text: 'Medir tarifas elétricas e climatização industrial.' }],
      methodSummary: 'Revisão documental.',
      scopeBoundary: 'Clínicas municipais.',
      ...overrides,
    },
  };
}

function makeRef(citeKey: string, title: string): CslReference {
  return {
    id: `r-${citeKey}`,
    citeKey,
    type: 'article-journal',
    title,
    authors: [{ family: 'Nunes', given: 'Pedro' }],
    issuedYear: '2024',
    addedAt: 1700000000,
  };
}

test('evaluateCrossReasoning detects misaligned research question vs objectives and introduction', () => {
  const docHtml = [
    '<h1>Introdução</h1>',
    '<p>Este capítulo aborda exclusivamente o histórico dos transportes ferroviários durante o século XIX e a expansão das linhas de mercadorias entre portos regionais e mercados agrícolas do interior.</p>',
    '<h1>Metodologia</h1>',
    '<p>Aplicámos entrevistas semiestruturadas com doentes idosos acompanhados em programas de telemonitorização domiciliária para hipertensão arterial durante seis meses de seguimento clínico.</p>',
  ].join('');

  const config = makeConfig();
  const snapshot = buildProjectMemorySnapshot({
    scopeKey: 'proj-x',
    projectConfig: config,
    docHtml,
  });

  const report = evaluateCrossReasoning({
    snapshot,
    projectConfig: config,
    isAcademicMode: true,
    docHtml,
    precedingHeading: 'Introdução',
    locale: 'pt',
  });

  const ids = report.insights.map((i) => i.id);
  assert.equal(ids.includes('insight:q-vs-objectives'), true);
  assert.equal(ids.includes('insight:q-vs-intro'), true);
  // Misalignment should rank highest
  assert.equal(report.insights[0].kind, 'desalinhamento');
  assert.equal(report.insights[0].priority, 'alta');
  assert.equal(report.highPriorityCount >= 2, true);
  assert.equal(getCrossInsightKindLabel('desalinhamento', 'pt'), 'Alinhamento');
  assert.equal(getCrossInsightPriorityLabel('alta', 'en'), 'High');
});

test('evaluateCrossReasoning boosts active section missing sources, links orphan refs, notes, and brainstorm cards', () => {
  const docHtml = [
    '<h1>Introdução</h1>',
    '<p>A telemonitorização domiciliária apoia a adesão terapêutica em idosos hipertensos e reduz reinternamentos hospitalares evitáveis em zonas urbanas densamente povoadas (Ascher, 2020).</p>',
    '<h1>Metodologia</h1>',
    '<p>Desenvolvemos uma abordagem mista com questionários presenciais, diários semanais de pressão arterial e revisão de processos clínicos eletrónicos em três unidades comunitárias selecionadas por conveniência ao longo de dois trimestres consecutivos sem apoio bibliográfico citado.</p>',
    '<h1>Conclusão</h1>',
    '<p>Síntese inicial dos achados preliminares.</p>',
  ].join('');

  const config = makeConfig({
    generalObjective: 'Avaliar a telemonitorização domiciliária na adesão terapêutica de idosos hipertensos.',
    specificObjectives: [{ id: 'oe1', text: 'Descrever a adesão terapêutica em idosos hipertensos.' }],
  });

  const citations = [makeRef('nunes2024', 'Questionários presenciais e processos clínicos em unidades comunitárias')];
  const readingNotes = [
    {
      id: 'note-1',
      citeKey: 'nunes2024',
      kind: 'citacao-direta' as const,
      title: 'Protocolo de diários semanais',
      quoteText: 'Os diários semanais de pressão arterial aumentam a consciencialização dos pacientes.',
      comment: 'Útil para justificar instrumentos.',
      tags: ['metodo'],
      createdAt: 1,
    },
  ];
  const brainstormCards = [
    {
      id: 'card-1',
      category: 'contraponto' as const,
      text: 'Desigualdade digital limita adesão em bairros periféricos',
      createdAt: 2,
    },
  ];

  const snapshot = buildProjectMemorySnapshot({
    scopeKey: 'proj-y',
    projectConfig: config,
    docHtml,
    citations,
    readingNotes,
    brainstormCards,
  });

  const report = evaluateCrossReasoning({
    snapshot,
    projectConfig: config,
    isAcademicMode: true,
    docHtml,
    precedingHeading: 'Metodologia',
    citations,
    readingNotes,
    brainstormCards,
    locale: 'pt',
  });

  const methSources = report.insights.find((i) => i.id === 'insight:sources-low:metodologia');
  assert.ok(methSources);
  assert.equal(methSources.isCurrentSection, true);
  assert.equal(methSources.priority, 'alta'); // 74 base + 12 current-section boost = 86

  const orphan = report.insights.find((i) => i.id === 'insight:orphan-ref:nunes2024');
  assert.ok(orphan);
  assert.equal(orphan.sectionKey, 'metodologia');

  const note = report.insights.find((i) => i.id === 'insight:unused-note:note-1');
  assert.ok(note);
  assert.equal(note.sectionKey, 'metodologia');

  const idea = report.insights.find((i) => i.id === 'insight:unused-idea:card-1');
  assert.ok(idea);

  // Top insights capped at 3
  assert.equal(report.topInsights.length, 3);
});

test('evaluateCrossReasoning respects silenced insight ids and counts them', () => {
  const docHtml = [
    '<h1>Introdução</h1>',
    '<p>Texto exclusivamente focado em temas ferroviários e portos regionais antigos, completamente afastado dos conceitos médicos da pergunta central definida no planeamento.</p>',
  ].join('');
  const config = makeConfig();
  const snapshot = buildProjectMemorySnapshot({
    scopeKey: 'proj-z',
    projectConfig: config,
    docHtml,
  });

  const report = evaluateCrossReasoning({
    snapshot,
    projectConfig: config,
    isAcademicMode: true,
    docHtml,
    dismissedFlags: {
      'insight:q-vs-objectives': true,
    },
    locale: 'pt',
  });

  assert.equal(report.insights.some((i) => i.id === 'insight:q-vs-objectives'), false);
  assert.equal(report.silencedCount, 1);
});

test('evaluateCrossReasoning returns empty list gracefully for empty document and non-academic mode', () => {
  const config = { ...makeConfig(), mode: 'web' as const };
  const snapshot = buildProjectMemorySnapshot({
    scopeKey: 'proj-empty',
    projectConfig: config,
    docHtml: '',
  });
  const report = evaluateCrossReasoning({
    snapshot,
    projectConfig: config,
    isAcademicMode: false,
    docHtml: '',
    locale: 'en',
  });
  assert.equal(report.insights.length, 0);
  assert.equal(report.topInsights.length, 0);
  assert.equal(report.highPriorityCount, 0);
});
