import test from 'node:test';
import assert from 'node:assert/strict';
import type { CslReference, ProjectConfig, WritingAnalysisReport } from '../types/editor';
import {
  buildMemoryAlertId,
  buildProjectMemorySnapshot,
  classifySectionMaturity,
  getDismissReasonLabel,
  getSectionMaturityLabel,
  normalizeSectionMemoryKey,
} from './projectMemory';

function makeBaseConfig(): ProjectConfig {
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
      problem: 'Mobilidade lenta reduz coesão urbana.',
      researchQuestion: 'Como o transporte público afeta a coesão territorial?',
      hypothesis: '',
      generalObjective: 'Analisar a relação entre mobilidade e coesão.',
      specificObjectives: [{ id: 'oe1', text: 'Mapear deslocamentos diários.' }],
      methodSummary: 'Revisão documental.',
      scopeBoundary: 'Área metropolitana.',
      topicSetup: {
        broadInterest: 'Mobilidade urbana',
        delimitedTopic: 'Mobilidade e coesão urbana em Luanda (2020–2025)',
      },
    },
  };
}

function makeCite(citeKey: string): CslReference {
  return {
    id: `ref-${citeKey}`,
    citeKey,
    type: 'article-journal',
    title: `Estudo ${citeKey}`,
    authors: [{ family: 'Silva', given: 'Ana' }],
    issuedYear: '2023',
    addedAt: 1700000000,
  };
}

test('normalizeSectionMemoryKey strips numbering, accents, and punctuation consistently', () => {
  assert.equal(normalizeSectionMemoryKey('1. Introdução'), 'introducao');
  assert.equal(normalizeSectionMemoryKey('2.1. Enquadramento Teórico!'), 'enquadramento-teorico');
  assert.equal(normalizeSectionMemoryKey('  INTRODUCÃO  '), 'introducao');
  assert.equal(normalizeSectionMemoryKey(''), 'sec-sem-titulo');
});

test('classifySectionMaturity distinguishes vazia, rascunho, com-fontes, em-revisao, and pronta', () => {
  assert.equal(classifySectionMaturity({ wordCount: 0, citationCount: 0, alertCount: 0 }), 'vazia');
  assert.equal(classifySectionMaturity({ wordCount: 35, citationCount: 0, alertCount: 0 }), 'rascunho');
  assert.equal(classifySectionMaturity({ wordCount: 45, citationCount: 1, alertCount: 0 }), 'com-fontes');
  assert.equal(classifySectionMaturity({ wordCount: 120, citationCount: 2, alertCount: 1 }), 'em-revisao');
  assert.equal(classifySectionMaturity({ wordCount: 120, citationCount: 2, alertCount: 0 }), 'pronta');
  assert.equal(
    classifySectionMaturity({
      wordCount: 0,
      citationCount: 0,
      alertCount: 0,
      isReferencesSection: true,
      totalReferences: 3,
    }),
    'pronta'
  );
  assert.equal(
    classifySectionMaturity({
      wordCount: 0,
      citationCount: 0,
      alertCount: 0,
      isReferencesSection: true,
      totalReferences: 0,
    }),
    'vazia'
  );
});

test('buildProjectMemorySnapshot unifies planning, sections, sources, manual overrides, and alert silencing', () => {
  const docHtml = [
    '<h1>1. Introdução</h1>',
    '<p>As grandes metrópoles enfrentam desafios crescentes na mobilidade urbana e na acessibilidade quotidiana, afetando a qualidade de vida em múltiplos bairros centrais e periféricos (Ascher, 2010).</p>',
    '<h1>2. Metodologia</h1>',
    '<p>Texto curto de rascunho inicial sem fontes ainda desenvolvidas neste bloco de trabalho.</p>',
    '<h1>3. Resultados</h1>',
    '<h1>Referências</h1>',
  ].join('');

  const report = {
    issues: [
      {
        id: 'iss-1',
        category: 'gramatica',
        severity: 'error',
        ruleRef: 'Cap. XIV',
        title: 'Erro de concordância',
        detail: 'Rever sujeito e verbo.',
        paragraphIndex: 1,
      },
      {
        id: 'iss-2',
        category: 'coesao',
        severity: 'warning',
        ruleRef: 'Cap. XII',
        title: 'Repetição lexical',
        detail: 'Variar termo principal.',
        paragraphIndex: 0,
      },
    ],
  } as unknown as WritingAnalysisReport;

  const snap = buildProjectMemorySnapshot({
    scopeKey: 'proj-tcc-1',
    projectConfig: makeBaseConfig(),
    docHtml,
    citations: [makeCite('ascher2010'), makeCite('gehl2013')],
    brainstormCards: [
      { id: 'b1', category: 'tese', text: 'Ideia 1', createdAt: 1 },
      { id: 'b2', category: 'evidencia', text: 'Ideia 2', createdAt: 2 },
    ],
    twentyQAnsweredCount: 4,
    phaseMoves: { 'introducao:0': true, 'introducao:1': true },
    miniGuideChecks: { 'resumo-obj': true },
    report,
    preDeliveryReport: {
      issues: [
        {
          id: 'sh-1',
          kind: 'leaked-note',
          severity: 'warning',
          title: 'Recado interno detetado',
          detail: 'Remover marcador TODO.',
          paragraphIndex: 0,
        },
      ],
      leakedNoteCount: 1,
      midParagraphCiteCount: 0,
      chartIssueCount: 0,
      citationErrorCount: 0,
      citationWarnCount: 0,
      predatoryCheckedCount: 0,
      predatoryTotalCount: 8,
      isClean: false,
    },
    dismissedFlags: {
      'diagnostic:iss-2': true,
    },
    memoryState: {
      dismissedMeta: {
        'diagnostic:iss-2': {
          id: 'diagnostic:iss-2',
          reason: 'intencional',
          title: 'Repetição lexical',
          dismissedAt: 1700000000,
        },
      },
      sectionMaturityOverrides: {
        metodologia: 'pronta',
      },
      updatedAt: 1700000001,
    },
    locale: 'pt',
    now: 1700000010,
  });

  // Planning checks
  assert.equal(snap.planning.hasTopic, true);
  assert.equal(snap.planning.hasProblem, true);
  assert.equal(snap.planning.compassCompletedCount, 4); // missing hypothesis
  assert.equal(snap.planning.brainstormCardsCount, 2);
  assert.equal(snap.planning.twentyQAnsweredCount, 4);
  assert.equal(snap.planning.phaseMovesCompletedCount, 2);
  assert.equal(snap.planning.miniGuideChecksCompletedCount, 1);

  // Sections checks (manual override wins on Metodologia)
  assert.equal(snap.sections.length, 4);
  const intro = snap.sections[0];
  const meth = snap.sections[1];
  const res = snap.sections[2];
  const refs = snap.sections[3];
  assert.equal(intro.key, 'introducao');
  assert.equal(intro.citationCount >= 1, true);
  assert.equal(intro.alertCount, 1); // iss-2 was dismissed, sh-1 is still active on paragraph 0
  assert.equal(meth.key, 'metodologia');
  assert.equal(meth.isManualOverride, true);
  assert.equal(meth.maturity, 'pronta');
  assert.equal(res.maturity, 'vazia');
  assert.equal(refs.maturity, 'rascunho');

  // Sources checks
  assert.equal(snap.sources.totalReferences, 2);

  // Alert silencing checks
  assert.equal(snap.activeAlerts.length, 2); // iss-1 + sh-1
  assert.equal(snap.dismissedAlerts.length, 1); // iss-2
  assert.equal(snap.activeErrorCount, 1);
  assert.equal(snap.activeWarningCount, 1);
  assert.equal(snap.dismissedAlerts[0].dismissReason, 'intencional');
  assert.equal(buildMemoryAlertId('shield', 'sh-1'), 'shield:sh-1');
  assert.equal(getSectionMaturityLabel('com-fontes', 'pt'), 'Com fontes');
  assert.equal(getDismissReasonLabel('resolvido', 'pt'), 'Resolvido');
});

test('buildProjectMemorySnapshot handles empty document gracefully without throwing', () => {
  const snap = buildProjectMemorySnapshot({
    scopeKey: 'empty',
    projectConfig: makeBaseConfig(),
    docHtml: '',
    locale: 'en',
  });
  assert.equal(snap.sections.length, 0);
  assert.equal(snap.activeAlerts.length, 0);
  assert.equal(snap.dismissedCount, 0);
  assert.equal(snap.readinessLabel, 'Planning');
});
