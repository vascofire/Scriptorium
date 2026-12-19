import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBooleanSearchString,
  buildPicoSummaryTableHtml,
  computePicoCompleteness,
  createEmptyPicoSpec,
  formatPicoQuestion,
  getDefaultPicoFramework,
  shouldAutoExpandPicoBuilder,
  splitSearchTerms,
} from './picoBuilder';

test('default framework and auto-expand routing respond to review methodologies and modes', () => {
  assert.equal(getDefaultPicoFramework('revisao-escopo'), 'PCC');
  assert.equal(getDefaultPicoFramework('revisao-sistematica'), 'PICO');
  assert.equal(getDefaultPicoFramework('estudo-de-caso'), 'PICO');

  assert.equal(shouldAutoExpandPicoBuilder('revisao-sistematica', 'artigo-cientifico'), true);
  assert.equal(shouldAutoExpandPicoBuilder('revisao-escopo', 'dissertacao'), true);
  assert.equal(shouldAutoExpandPicoBuilder('estudo-de-caso', 'protocolo-revisao'), true);
  assert.equal(shouldAutoExpandPicoBuilder('estudo-de-caso', 'artigo-cientifico'), false);
});

test('splitSearchTerms trims, deduplicates case-insensitively, and handles comma/semicolon separators', () => {
  assert.deepEqual(
    splitSearchTerms('telehealth, TeleHealth; mobile CBT\n digital therapy , '),
    ['telehealth', 'mobile CBT', 'digital therapy']
  );
});

test('PICO, PICOS, PECO, and PCC formulate structured bilingual research questions', () => {
  const pico = {
    ...createEmptyPicoSpec('PICO'),
    population: 'adultos com hipertensão',
    intervention: 'monitorização remota',
    comparator: 'acompanhamento presencial',
    outcome: 'adesão terapêutica',
    timeframe: '2018–2026',
  };
  const qPt = formatPicoQuestion(pico, 'pt');
  assert.ok(qPt.includes('Em adultos com hipertensão,'));
  assert.ok(qPt.includes('monitorização remota'));
  assert.ok(qPt.includes('em comparação com acompanhamento presencial'));
  assert.ok(qPt.includes('sobre adesão terapêutica'));
  assert.ok(qPt.includes('(2018–2026)?'));

  const picos = {
    ...pico,
    framework: 'PICOS' as const,
    studyDesign: 'ensaios clínicos aleatorizados',
  };
  assert.ok(formatPicoQuestion(picos, 'pt').includes('segundo ensaios clínicos aleatorizados'));

  const peco = {
    ...pico,
    framework: 'PECO' as const,
  };
  assert.ok(formatPicoQuestion(peco, 'en').includes('exposure to monitorização remota'));

  const pcc = {
    ...createEmptyPicoSpec('PCC'),
    population: 'university students',
    concept: 'academic integrity policies',
    context: 'Sub-Saharan Africa',
  };
  const qPccEn = formatPicoQuestion(pcc, 'en');
  assert.equal(
    qPccEn,
    'What evidence exists regarding academic integrity policies for university students in Sub-Saharan Africa?'
  );
});

test('buildBooleanSearchString quotes multi-word phrases and joins facets with AND/OR', () => {
  const spec = {
    ...createEmptyPicoSpec('PICO'),
    population: 'hypertension',
    populationSynonyms: 'high blood pressure, Hypertension',
    intervention: 'telehealth',
    interventionSynonyms: 'remote monitoring',
    comparator: '',
    outcome: 'adherence',
    outcomeSynonyms: 'compliance',
  };
  assert.equal(
    buildBooleanSearchString(spec),
    '(hypertension OR "high blood pressure") AND (telehealth OR "remote monitoring") AND (adherence OR compliance)'
  );
});

test('computePicoCompleteness counts required elements accurately and excludes optional comparator', () => {
  const partial = {
    ...createEmptyPicoSpec('PICO'),
    population: 'idosos',
    intervention: 'exercício físico',
  };
  assert.deepEqual(computePicoCompleteness(partial), {
    filled: 2,
    total: 3,
    percent: 67,
    isReady: false,
  });

  const complete = { ...partial, outcome: 'risco de queda' };
  assert.deepEqual(computePicoCompleteness(complete), {
    filled: 3,
    total: 3,
    percent: 100,
    isReady: true,
  });

  const pccPartial = {
    ...createEmptyPicoSpec('PCC'),
    population: 'docentes',
    concept: 'ensino híbrido',
  };
  assert.equal(computePicoCompleteness(pccPartial).isReady, false);
  assert.equal(computePicoCompleteness({ ...pccPartial, context: 'Angola' }).isReady, true);
});

test('buildPicoSummaryTableHtml produces escaped structured academic HTML citing JBI for PCC', () => {
  const pcc = {
    ...createEmptyPicoSpec('PCC'),
    population: 'estudantes <script>alert(1)</script>',
    concept: 'literacia digital',
    context: 'ensino superior',
    conceptSynonyms: 'competências digitais',
    databases: 'Scopus, SciELO',
    inclusionCriteria: 'Artigos revistos por pares',
  };
  const html = buildPicoSummaryTableHtml(pcc, 'pt');
  assert.ok(html.includes('Enquadramento Estruturado (PCC)'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.equal(html.includes('<script>'), false);
  assert.ok(html.includes('Peters et al. (2020), JBI Manual for Evidence Synthesis'));
  assert.ok(html.includes('Scopus, SciELO'));
  assert.ok(html.includes('String de busca booleana'));
});
