import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendSessionAction,
  buildSessionResumeSummary,
  classifyWritingRhythm,
  formatRelativeSessionTime,
} from './sessionContinuity';
import type { ProjectMemorySnapshot } from './projectMemory';
import type { MentorNextStep } from './mentorEngine';
import type { CrossInsight } from './crossReasoning';

function makeSnapshot(overrides: Partial<ProjectMemorySnapshot> = {}): ProjectMemorySnapshot {
  return {
    scopeKey: 'doc-1',
    generatedAt: 1000,
    updatedAt: 1000,
    planning: {
      hasTopic: true,
      hasProblem: true,
      hasQuestion: true,
      hasHypothesis: false,
      hasGeneralObjective: true,
      specificObjectivesCount: 2,
      compassCompletedCount: 4,
      compassTotalCount: 5,
      brainstormCardsCount: 1,
      twentyQAnsweredCount: 0,
      phaseMovesCompletedCount: 0,
      miniGuideChecksCompletedCount: 0,
    },
    sections: [],
    sectionsReadyCount: 2,
    sectionsTotalCount: 6,
    sources: {
      totalReferences: 4,
      citedReferencesCount: 3,
      orphanReferencesCount: 1,
      readingNotesCount: 2,
    },
    alerts: [],
    activeAlerts: [
      {
        id: 'diagnostic:a1',
        source: 'diagnostic',
        severity: 'warning',
        title: 'Frase longa',
        detail: 'Divida a frase.',
        dismissed: false,
      },
    ],
    dismissedAlerts: [],
    activeErrorCount: 0,
    activeWarningCount: 1,
    activeShieldCount: 0,
    dismissedCount: 0,
    readinessLabel: 'Em curso',
    lastManualDismissed: [],
    ...overrides,
  };
}

const sampleMentorStep: MentorNextStep = {
  stage: 'drafting',
  stageOrder: 4,
  totalStages: 6,
  stageLabel: 'Passo 4 de 6 · Metodologia',
  readinessPct: 68,
  title: 'Desenvolver Metodologia',
  rationale: 'Explique os procedimentos e fontes de dados.',
  ctaLabel: 'Continuar no Coach',
  target: { tab: 'live', liveSub: 'coach' },
};

const sampleHighInsight: CrossInsight = {
  id: 'insight:q-vs-objectives',
  kind: 'desalinhamento',
  priority: 'alta',
  score: 92,
  title: 'Pergunta de Partida desalinhada dos Objetivos',
  detail: 'Apenas 1/8 termos centrais coincidem.',
  isCurrentSection: false,
  ctaLabel: 'Rever Objetivos',
  target: { tab: 'planejar', planningSub: 'bussola', focusField: 'objective' },
};

test('buildSessionResumeSummary hides on brand-new blank project', () => {
  const summary = buildSessionResumeSummary({
    previousCheckpoint: null,
    recentActions: [],
    snapshot: makeSnapshot({ sectionsReadyCount: 0, activeAlerts: [] }),
    currentWordCount: 0,
    topInsight: null,
    mentorNextStep: sampleMentorStep,
    now: 100000,
  });
  assert.equal(summary.hasMeaningfulHistory, false);
});

test('buildSessionResumeSummary computes deltas and picks top high-priority insight', () => {
  const now = 1_000_000;
  const summary = buildSessionResumeSummary({
    previousCheckpoint: {
      wordCount: 200,
      sectionsReadyCount: 1,
      sectionsTotalCount: 6,
      citedCount: 2,
      activeAlertsCount: 3,
      lastSectionHeading: 'Metodologia',
      lastOutlineIndex: 2,
      lastTab: 'live',
      lastUpdatedAt: now - 10 * 60_000,
    },
    recentActions: [
      {
        id: 'a1',
        kind: 'section-maturity',
        label: 'Introdução → Pronta',
        sectionHeading: 'Introdução',
        timestamp: now - 5 * 60_000,
      },
    ],
    snapshot: makeSnapshot(),
    currentWordCount: 245,
    topInsight: sampleHighInsight,
    mentorNextStep: sampleMentorStep,
    locale: 'pt',
    now,
  });

  assert.equal(summary.hasMeaningfulHistory, true);
  assert.equal(summary.wordsDelta, 45);
  assert.equal(summary.readyDelta, 1);
  assert.equal(summary.alertsDelta, -2);
  assert.equal(summary.lastSectionHeading, 'Metodologia');
  assert.equal(summary.lastActionLabel, 'Introdução → Pronta');
  assert.equal(summary.elapsedLabel, 'há 5 min');
  assert.equal(summary.targetKind, 'insight');
  assert.equal(summary.focusTitle, sampleHighInsight.title);
});

test('appendSessionAction deduplicates identical items and caps history length', () => {
  let list = appendSessionAction([], {
    kind: 'mentor-step',
    label: 'Abrir Bússola',
    timestamp: 1,
  });
  list = appendSessionAction(list, {
    kind: 'insight-accepted',
    label: 'Rever Objetivos',
    timestamp: 2,
  });
  list = appendSessionAction(list, {
    kind: 'mentor-step',
    label: 'Abrir Bússola',
    timestamp: 3,
  });
  assert.equal(list.length, 2);
  assert.equal(list[0].label, 'Abrir Bússola');
  assert.equal(list[0].timestamp, 3);

  for (let i = 0; i < 10; i += 1) {
    list = appendSessionAction(list, {
      kind: 'alert-dismissed',
      label: `Aviso ${i}`,
      timestamp: 10 + i,
    });
  }
  assert.equal(list.length, 6);
});

test('classifyWritingRhythm detects flow, empty section, revision loop, and idle pause', () => {
  const now = 200_000_000;

  const flow = classifyWritingRhythm({
    now,
    lastDocChangeAt: now - 15_000,
    wordsAddedRecently: 18,
    paragraphEditCount: 3,
    activeParagraphWordCount: 60,
    precedingHeading: 'Introdução',
    currentSectionWordCount: 120,
    isAcademicMode: true,
    locale: 'pt',
  });
  assert.equal(flow.mode, 'flow');
  assert.equal(flow.label, 'Em fluxo');

  const empty = classifyWritingRhythm({
    now,
    lastDocChangeAt: 0,
    wordsAddedRecently: 0,
    paragraphEditCount: 0,
    activeParagraphWordCount: 0,
    precedingHeading: 'Metodologia',
    currentSectionWordCount: 0,
    isAcademicMode: true,
    locale: 'pt',
  });
  assert.equal(empty.mode, 'empty-section');
  assert.equal(empty.target?.coachSection, 'tsac');

  const emptyRefs = classifyWritingRhythm({
    now,
    lastDocChangeAt: 0,
    wordsAddedRecently: 0,
    paragraphEditCount: 0,
    activeParagraphWordCount: 0,
    precedingHeading: 'Referências',
    currentSectionWordCount: 0,
    isAcademicMode: true,
    isReferencesSection: true,
    locale: 'pt',
  });
  assert.equal(emptyRefs.mode, 'empty-section');
  assert.equal(emptyRefs.target?.tab, 'citacoes');

  const revising = classifyWritingRhythm({
    now,
    lastDocChangeAt: now - 10_000,
    wordsAddedRecently: 2,
    paragraphEditCount: 5,
    activeParagraphWordCount: 70,
    precedingHeading: 'Introdução',
    currentSectionWordCount: 95,
    isAcademicMode: true,
    locale: 'pt',
  });
  assert.equal(revising.mode, 'revising-loop');
  assert.equal(revising.target?.liveSub, 'argumentar');

  const idle = classifyWritingRhythm({
    now,
    lastDocChangeAt: now - 60_000,
    wordsAddedRecently: 3,
    paragraphEditCount: 1,
    activeParagraphWordCount: 22,
    precedingHeading: 'Conclusão',
    currentSectionWordCount: 40,
    isAcademicMode: true,
    locale: 'pt',
  });
  assert.equal(idle.mode, 'idle-stuck');
  assert.equal(idle.target?.coachSection, 'unstuck');

  assert.equal(formatRelativeSessionTime(now - 2 * 3_600_000, now, 'pt'), 'há 2 h');
  assert.equal(formatRelativeSessionTime(now - 26 * 3_600_000, now, 'en'), 'yesterday');
});
