import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getExamplesForFieldAndArea,
  KNOWLEDGE_AREAS,
  MENTOR_GLOSSARY,
  WEAK_STRONG_EXAMPLES,
  type WeakStrongField,
} from '../data/mentorGuideData';
import { DEFAULT_PROJECT_CONFIG } from '../data/academicCatalog';
import { evaluateMentorNextStep } from './mentorEngine';
import {
  composeDelimitedTopic,
  getViabilityAlternatives,
  resolveDefaultExperienceLevel,
  validateObjective,
  validateResearchQuestion,
  validateTopicSetup,
} from './mentorValidators';
import type { WritingAnalysisReport } from '../types/editor';

function makeEmptyAnalysis(): WritingAnalysisReport {
  return {
    detectedScheme: {
      id: 'esquema-1',
      label: 'Tese / Dissertação',
      confidence: 'inicial',
      reason: '',
    },
    titleEval: {
      hasTitle: false,
      hasVerbWarning: false,
      hasForbiddenPrefix: false,
      hasQuotes: false,
      wordCount: 0,
      message: '',
    },
    themeEval: {
      hasOpeningProposition: false,
      keywordCoveragePct: 0,
      message: '',
    },
    structureEval: {
      paragraphCount: 0,
      hasIntro: false,
      hasDevelopment: false,
      hasConclusion: false,
      hasConclusionConnector: false,
      transitionCount: 0,
      summary: '',
    },
    issues: [],
    repetitions: [],
    personVoice: {
      firstSingularCount: 0,
      firstPluralCount: 0,
      status: 'ok',
    },
  };
}

test('resolveDefaultExperienceLevel defaults to iniciante when unset', () => {
  assert.equal(resolveDefaultExperienceLevel({ storedPreference: null }), 'iniciante');
  assert.equal(resolveDefaultExperienceLevel({ storedPreference: 'avancado' }), 'avancado');
  assert.equal(resolveDefaultExperienceLevel({ storedPreference: 'iniciante' }), 'iniciante');
});

test('composeDelimitedTopic combines what, who, where, and when fields cleanly', () => {
  const pt = composeDelimitedTopic(
    {
      scopeWhat: 'Uso de lembretes por SMS',
      scopeWho: 'pacientes hipertensos',
      scopeWhere: 'clínicas comunitárias de Luanda',
      scopeWhen: '2024–2025',
    },
    'pt'
  );
  assert.ok(pt.includes('Uso de lembretes por SMS'));
  assert.ok(pt.includes('em pacientes hipertensos'));
  assert.ok(pt.includes('no contexto de clínicas comunitárias de Luanda'));
  assert.ok(pt.includes('(2024–2025)'));

  const en = composeDelimitedTopic(
    {
      scopeWhat: 'SMS reminder adoption',
      scopeWho: 'older outpatients',
      scopeWhere: 'primary care clinics',
      scopeWhen: '2025',
    },
    'en'
  );
  assert.ok(en.includes('among older outpatients'));
  assert.ok(en.includes('at primary care clinics'));
  assert.ok(en.includes('(2025)'));
});

test('validateTopicSetup flags broad topics, questions, and feasibility risks', () => {
  const broad = validateTopicSetup({ delimitedTopic: 'Saúde mental' }, 'monografia', 'pt');
  assert.equal(broad.isReady, false);
  assert.ok(broad.hints.some((h) => h.level === 'warn'));

  const asQuestion = validateTopicSetup(
    {
      scopeWhat: 'Uso de SMS',
      scopeWho: 'idosos',
      delimitedTopic: 'O uso de SMS melhora a adesão?',
    },
    'monografia',
    'pt'
  );
  assert.equal(asQuestion.isReady, false);
  assert.ok(asQuestion.hints.some((h) => h.message.toLowerCase().includes('pergunta')));

  const good = validateTopicSetup(
    {
      scopeWhat: 'Adesão terapêutica com SMS',
      scopeWho: 'pacientes hipertensos',
      scopeWhere: 'hospital público',
      scopeWhen: '2024–2025',
      feasibilityChecks: {
        accessData: true,
        fitsDeadline: true,
        enoughLiterature: true,
        isEthical: true,
      },
    },
    'monografia',
    'pt'
  );
  assert.equal(good.isReady, true);
  assert.equal(good.score, 100);
  assert.equal(good.hints[0].level, 'ok');
});

test('validateTopicSetup handles non-academic modes with audience and angle', () => {
  const empty = validateTopicSetup({}, 'web', 'pt');
  assert.equal(empty.isReady, false);

  const ready = validateTopicSetup(
    {
      broadInterest: 'Organizar rotinas de estudo em casa',
      targetAudience: 'Estudantes universitários',
      tone: 'Direto e prático',
    },
    'web',
    'pt'
  );
  assert.equal(ready.isReady, true);
  assert.equal(ready.score, 100);
});

test('validateResearchQuestion distinguishes binary vs open questions and missing question mark', () => {
  const noMark = validateResearchQuestion('Como os professores percebem o uso de tablets', 'pt');
  assert.equal(noMark.isReady, false);
  assert.ok(noMark.hints.some((h) => h.message.includes('?')));

  const binary = validateResearchQuestion('Os jogos educativos realmente funcionam nas escolas públicas?', 'pt');
  assert.ok(binary.hints.some((h) => h.level === 'warn'));

  const open = validateResearchQuestion(
    'Como os professores do 7.º ano percebem o uso de plataformas gamificadas em matemática?',
    'pt'
  );
  assert.equal(open.isReady, true);
  assert.equal(open.score, 100);
  assert.equal(open.hints[0].level, 'ok');
});

test('validateObjective checks Bloom/infinitive verbs and flags vague wording', () => {
  const vague = validateObjective('Falar sobre hipertensão e saber mais sobre o tema', true, 'pt');
  assert.equal(vague.isReady, false);
  assert.ok(vague.hints.some((h) => h.level === 'warn'));

  const goodPt = validateObjective(
    'Avaliar a associação entre lembretes por SMS e adesão terapêutica em idosos',
    true,
    'pt'
  );
  assert.equal(goodPt.isReady, true);
  assert.equal(goodPt.score, 100);

  const goodEn = validateObjective(
    'Evaluate the impact of weekly SMS reminders on outpatient attendance',
    true,
    'en'
  );
  assert.equal(goodEn.isReady, true);
  assert.equal(goodEn.score, 100);
});

test('getViabilityAlternatives returns alternatives only for failed checks', () => {
  assert.equal(getViabilityAlternatives(undefined).length, 0);
  assert.equal(
    getViabilityAlternatives({ accessData: true, fitsDeadline: true }).length,
    0
  );
  const failed = getViabilityAlternatives({ accessData: false, fitsDeadline: true, isEthical: false });
  assert.equal(failed.length, 2);
  assert.ok(failed.some((a) => a.key === 'accessData'));
  assert.ok(failed.some((a) => a.key === 'isEthical'));
});

test('MENTOR_GLOSSARY contains 20 complete bilingual entries and WEAK_STRONG_EXAMPLES covers 5 areas x 5 fields', () => {
  const glossaryEntries = Object.values(MENTOR_GLOSSARY);
  assert.equal(glossaryEntries.length, 20);
  for (const entry of glossaryEntries) {
    assert.ok(entry.termPt.trim().length > 0);
    assert.ok(entry.termEn.trim().length > 0);
    assert.ok(entry.definitionPt.trim().length > 0);
    assert.ok(entry.definitionEn.trim().length > 0);
    assert.ok(entry.whyNowPt.trim().length > 0);
    assert.ok(entry.whyNowEn.trim().length > 0);
    assert.ok(entry.examplePt.trim().length > 0);
    assert.ok(entry.exampleEn.trim().length > 0);
  }

  assert.equal(KNOWLEDGE_AREAS.length, 5);
  assert.equal(WEAK_STRONG_EXAMPLES.length, 25);

  const fields: WeakStrongField[] = ['topic', 'problem', 'question', 'hypothesis', 'objective'];
  for (const area of KNOWLEDGE_AREAS) {
    for (const field of fields) {
      const exPt = getExamplesForFieldAndArea(field, area.id, 'pt');
      assert.equal(exPt.areaId, area.id);
      assert.ok(exPt.template.includes('['), `Template for ${area.id}/${field} must be an editable [...] scaffold`);
    }
  }
});

test('evaluateMentorNextStep returns Step 0 (totalStages 6) only in iniciante mode when topic and problem are empty', () => {
  const cfg = DEFAULT_PROJECT_CONFIG();
  cfg.mode = 'monografia';
  cfg.compass.problem = '';
  cfg.compass.researchQuestion = '';
  cfg.compass.generalObjective = '';
  cfg.compass.specificObjectives = [];

  const commonInput = {
    projectConfig: cfg,
    headings: [],
    paragraphs: [],
    wordCount: 0,
    precedingHeading: '',
    activeParagraphText: '',
    docHtml: '',
    citations: [],
    analysis: makeEmptyAnalysis(),
    checkedChecklistIds: {},
    locale: 'pt' as const,
  };

  const beginnerStep0 = evaluateMentorNextStep({
    ...commonInput,
    experienceLevel: 'iniciante',
  });
  assert.equal(beginnerStep0.stage, 'topic');
  assert.equal(beginnerStep0.stageOrder, 0);
  assert.equal(beginnerStep0.totalStages, 6);
  assert.equal(beginnerStep0.target.focusField, 'topic');
  assert.ok(beginnerStep0.stageLabel.includes('Passo 0 de 6'));

  // After filling topic setup, beginner moves to Passo 1 de 6 (Problem)
  const cfgWithTopic = structuredClone(cfg);
  cfgWithTopic.compass.topicSetup = {
    scopeWhat: 'Uso de lembretes por SMS',
    delimitedTopic: 'Uso de lembretes por SMS em idosos hipertensos (2025)',
  };
  const beginnerStep1 = evaluateMentorNextStep({
    ...commonInput,
    projectConfig: cfgWithTopic,
    experienceLevel: 'iniciante',
  });
  assert.equal(beginnerStep1.stage, 'onboarding');
  assert.equal(beginnerStep1.stageOrder, 1);
  assert.equal(beginnerStep1.totalStages, 6);
  assert.equal(beginnerStep1.target.focusField, 'problem');
  assert.ok(beginnerStep1.stageLabel.includes('Passo 1 de 6'));

  // Advanced / omitted stays on classic 5-stage workflow
  const advancedStep = evaluateMentorNextStep({
    ...commonInput,
    experienceLevel: 'avancado',
  });
  assert.equal(advancedStep.stage, 'onboarding');
  assert.equal(advancedStep.totalStages, 5);
  assert.equal(advancedStep.target.focusField, 'problem');
});
