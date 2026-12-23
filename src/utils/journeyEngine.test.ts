import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectActiveSectionKind,
  evaluateAbstractAudit,
  evaluateJourneyState,
  extractAbstractSectionText,
  getConnectorIntentionGroups,
  resolveAffectedStationsForChange,
} from './journeyEngine';
import { CONNECTOR_GROUPS } from '../data/editorialData';
import type { ProjectConfig, WritingAnalysisReport } from '../types/editor';
import { buildProjectMemorySnapshot } from './projectMemory';
import { runPreDeliveryAudit } from './onda1Audit';

function makeBaseConfig(): ProjectConfig {
  return {
    mode: 'monografia',
    methodology: 'survey',
    profileId: 'default',
    citationStyle: 'apa7',
    language: 'pt-PT',
    orthography: 'ao90',
    uiLocale: 'pt',
    academicMeta: {
      institution: '',
      faculty: '',
      department: '',
      course: '',
      degree: '',
      advisor: '',
      coAdvisor: '',
      city: '',
      country: '',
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
      problem: '',
      researchQuestion: '',
      hypothesis: '',
      generalObjective: '',
      specificObjectives: [],
      methodSummary: '',
      scopeBoundary: '',
    },
  };
}

const EMPTY_REPORT: WritingAnalysisReport = {
  wordCount: 0,
  sentenceCount: 0,
  paragraphCount: 0,
  avgWordsPerSentence: 0,
  readabilityScore: 0,
  readabilityLabel: '',
  toneLabel: '',
  passiveVoiceCount: 0,
  weakVerbCount: 0,
  cohesionScore: 0,
  issues: [],
  detectedScheme: null,
  connectorCount: 0,
  repetitionWarnings: [],
} as unknown as WritingAnalysisReport;

describe('detectActiveSectionKind & Abstract Specialist', () => {
  it('detects Resumo / Abstract separately from Introduction', () => {
    assert.equal(detectActiveSectionKind('Resumo'), 'resumo');
    assert.equal(detectActiveSectionKind('Abstract'), 'resumo');
    assert.equal(detectActiveSectionKind('Sumário Executivo'), 'resumo');
    assert.equal(detectActiveSectionKind('Introdução'), 'introducao');
    assert.equal(detectActiveSectionKind('Enquadramento Teórico'), 'referencial');
    assert.equal(detectActiveSectionKind('Metodologia'), 'metodologia');
  });

  it('extracts and audits a structured Abstract with moves and keywords', () => {
    const html = `
      <h1>Resumo</h1>
      <p>Este estudo tem como objetivo analisar a mobilidade urbana. Aplicou-se um questionário a 120 utentes. Os resultados indicam atrasos frequentes nos horários de ponta. Conclui-se que corredores exclusivos melhoram o serviço.</p>
      <p><strong>Palavras-chave:</strong> Mobilidade; Transporte; Planeamento.</p>
      <h1>Introdução</h1>
      <p>Texto seguinte.</p>
    `;
    const extracted = extractAbstractSectionText(html);
    assert.equal(extracted.hasSection, true);
    assert.ok(!extracted.text.includes('Texto seguinte'));

    const audit = evaluateAbstractAudit(html, 'pt');
    assert.equal(audit.hasSection, true);
    assert.equal(audit.hasKeywords, true);
    assert.equal(audit.moves.filter((m) => m.detected).length, 4);
  });
});

describe('getConnectorIntentionGroups', () => {
  it('maps all 12 legacy connector groups to human-readable intentions', () => {
    const pt = getConnectorIntentionGroups(CONNECTOR_GROUPS, 'pt');
    assert.equal(pt.length, 12);
    assert.equal(pt[0].intentionLabel, 'Explicar motivo ou causa');
    assert.equal(pt[1].intentionLabel, 'Acrescentar uma ideia');
    assert.equal(pt[3].intentionLabel, 'Contrastar ou opor');
    assert.equal(pt[11].intentionLabel, 'Concluir e fechar raciocínio');
    assert.equal(pt.reduce((s, g) => s + g.group.items.length, 0), 64);
  });
});

describe('evaluateJourneyState non-linear orchestration', () => {
  it('starts beginner cleanly at Estação 0/1 with zero locked stations', () => {
    const cfg = makeBaseConfig();
    const memory = buildProjectMemorySnapshot({
      scopeKey: 'test',
      docHtml: '<h1>Introdução</h1><p>Rascunho curto.</p>',
      projectConfig: cfg,
      citations: [],
      readingNotes: [],
    });
    const preAudit = runPreDeliveryAudit({
      docHtml: '<h1>Introdução</h1><p>Rascunho curto.</p>',
      modeId: cfg.mode,
      locale: 'pt',
      library: [],
    });
    const state = evaluateJourneyState({
      locale: 'pt',
      currentTitle: '',
      docHtml: '<h1>Introdução</h1><p>Rascunho curto.</p>',
      headings: ['Introdução'],
      paragraphs: ['Rascunho curto.'],
      precedingHeading: 'Introdução',
      projectConfig: cfg,
      citations: [],
      readingNotes: [],
      report: EMPTY_REPORT,
      memorySnapshot: memory,
      crossInsights: [],
      preDeliveryAudit: preAudit,
      checkedChecklistCount: 0,
      totalChecklistCount: 4,
      wordCount: 2,
    });

    assert.equal(state.stations.length, 7);
    assert.equal(state.parallelSources.isParallel, true);
    assert.equal(state.recommendedStationId, 'estacao-0');
    assert.ok(state.studyCards.length === 5);
  });

  it('propagates gentle review status when upstream question changes', () => {
    const affected = resolveAffectedStationsForChange('question');
    assert.ok(affected.includes('estacao-2'));
    assert.ok(affected.includes('estacao-4'));
    assert.ok(affected.includes('estacao-5'));

    const cfg = makeBaseConfig();
    cfg.compass.problem = 'Falta de dados locais.';
    cfg.compass.researchQuestion = 'Como melhorar a mobilidade?';
    const memory = buildProjectMemorySnapshot({
      scopeKey: 'test',
      docHtml: '<h1>Introdução</h1><p>Texto.</p>',
      projectConfig: cfg,
      citations: [],
      readingNotes: [],
    });
    const preAudit = runPreDeliveryAudit({
      docHtml: '<h1>Introdução</h1><p>Texto.</p>',
      modeId: cfg.mode,
      locale: 'pt',
      library: [],
    });
    const state = evaluateJourneyState({
      locale: 'pt',
      currentTitle: 'Mobilidade',
      docHtml: '<h1>Introdução</h1><p>Texto.</p>',
      headings: ['Introdução'],
      paragraphs: ['Texto.'],
      precedingHeading: 'Introdução',
      projectConfig: cfg,
      citations: [],
      readingNotes: [],
      report: EMPTY_REPORT,
      memorySnapshot: memory,
      crossInsights: [],
      preDeliveryAudit: preAudit,
      checkedChecklistCount: 0,
      totalChecklistCount: 4,
      wordCount: 10,
      reviewNoticeStations: affected,
    });

    assert.equal(state.stations.find((s) => s.id === 'estacao-2')?.status, 'review');
    assert.equal(state.recommendedStationId, 'estacao-2');
    assert.equal(state.reviewNeededCount, 3);
  });
});
