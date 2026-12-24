import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSchemeOutlineHintsHtml,
  detectActiveSectionKind,
  evaluateAbstractAudit,
  evaluateJourneyState,
  extractAbstractSectionText,
  findWeakObjectiveVerb,
  getConnectorIntentionGroups,
  resolveAffectedStationsForChange,
  shouldShowFieldInstrument,
} from './journeyEngine';
import { STATION_PEDAGOGY, VERB_LADDER_LEVELS } from '../data/journeyCatalog';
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

  it('honors explicit data-semantic-role on creative headings for section detection and abstract extraction', () => {
    assert.equal(detectActiveSectionKind('Síntese Inicial', [], 'resumo'), 'resumo');
    assert.equal(detectActiveSectionKind('A cidade em foco', [], 'resultados-discussao'), 'resultados');
    assert.equal(detectActiveSectionKind('Fecho', [], 'consideracoes-finais'), 'conclusao');
    assert.equal(findWeakObjectiveVerb('Compreender o impacto das redes sociais'), 'compreender');

    const html = `
      <h1 data-semantic-role="resumo">Síntese Executiva do Trabalho</h1>
      <p>Este estudo analisa a mobilidade urbana com método qualitativo e conclui melhorias. Palavras-chave: mobilidade, cidade.</p>
      <h1>Introdução</h1>
      <p>Outro conteúdo.</p>
    `;
    const extracted = extractAbstractSectionText(html);
    assert.equal(extracted.hasSection, true);
    assert.ok(extracted.text.includes('mobilidade urbana'));
    assert.ok(!extracted.text.includes('Outro conteúdo'));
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

describe('pedagogical refinements and helpers', () => {
  it('detects weak verbs in both PT and EN objectives and ignores strong measurable verbs', () => {
    assert.equal(findWeakObjectiveVerb('Entender o uso de apps na escola'), 'entender');
    assert.equal(findWeakObjectiveVerb('1. Saber mais sobre atrasos'), 'saber');
    assert.equal(findWeakObjectiveVerb('Conhecer a satisfação dos utentes'), 'conhecer');
    assert.equal(findWeakObjectiveVerb('Understand student habits'), 'understand');
    assert.equal(findWeakObjectiveVerb('Avaliar o impacto de políticas locais'), null);
    assert.equal(findWeakObjectiveVerb('Comparar duas turmas'), null);
  });

  it('shows field instrument card only for empirical field methodologies', () => {
    assert.equal(shouldShowFieldInstrument('survey'), true);
    assert.equal(shouldShowFieldInstrument('qualitativa'), true);
    assert.equal(shouldShowFieldInstrument('mista'), true);
    assert.equal(shouldShowFieldInstrument('estudo-de-caso'), true);
    assert.equal(shouldShowFieldInstrument('revisao-sistematica'), false);
    assert.equal(shouldShowFieldInstrument('revisao-escopo'), false);
    assert.equal(shouldShowFieldInstrument('revisao-narrativa'), false);
    assert.equal(shouldShowFieldInstrument('teorica-ensaio'), false);
  });

  it('generates chapter outline with 1-line hints instead of full prose', () => {
    const out = buildSchemeOutlineHintsHtml({
      title: 'Mobilidade urbana',
      schemeTitle: 'Três Argumentos',
      structure: [
        'Título: curto',
        'Introdução: contextualizar o problema e a pergunta',
        'Conclusão: retomar a resposta final',
      ],
      locale: 'pt',
    });
    assert.equal(out.title, 'Mobilidade urbana');
    assert.ok(out.html.includes('<h1>Mobilidade urbana</h1>'));
    assert.ok(out.html.includes('<h2>Introdução</h2>'));
    assert.ok(out.html.includes('O que entra aqui: contextualizar o problema e a pergunta'));
    assert.ok(!out.html.includes('<h2>Título</h2>'));
  });

  it('provides weak/strong examples and templates across all 7 stations + leituras and 3 verb ladder levels', () => {
    const ids = ['estacao-0', 'estacao-1', 'estacao-2', 'estacao-3', 'estacao-4', 'estacao-5', 'estacao-6', 'leituras'];
    for (const id of ids) {
      const item = STATION_PEDAGOGY[id];
      assert.ok(item, `Missing pedagogy for ${id}`);
      assert.ok(item.weakExamplePt && item.weakExampleEn, `Missing weak example for ${id}`);
      assert.ok(item.strongExamplePt && item.strongExampleEn, `Missing strong example for ${id}`);
      assert.ok(item.templatePt && item.templateEn, `Missing template for ${id}`);
    }
    assert.equal(VERB_LADDER_LEVELS.length, 3);
  });
});
