import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  auditInstrument,
  buildInstrumentCodebookCsv,
  buildInstrumentHtml,
  buildInstrumentMarkdown,
  createInstrumentFromTemplate,
  createQuestion,
  estimateInstrumentMinutes,
  getQuestionBank,
  renumberInstrumentCodes,
} from './instrumentBuilder.ts';

describe('instrumentBuilder — templates & numbering', () => {
  it('creates quantitative questionnaire with sequential Q codes and valid options', () => {
    const inst = createInstrumentFromTemplate('q-quantitative', {
      locale: 'pt',
      documentTitle: 'Mobilidade Urbana',
    });
    assert.equal(inst.kind, 'questionnaire');
    assert.ok(inst.subtitle.includes('Mobilidade Urbana'));
    const codes = inst.sections.flatMap((s) => s.questions.map((q) => q.code));
    assert.deepEqual(codes, ['Q01', 'Q02', 'Q03', 'Q04', 'Q05']);
    const likertQ = inst.sections[1].questions[0];
    assert.equal(likertQ.type, 'likert-5');
    assert.equal(likertQ.options.length, 5);
  });

  it('creates semi-structured interview guide with sequential E codes and probes', () => {
    const inst = createInstrumentFromTemplate('i-semistructured', { locale: 'pt' });
    assert.equal(inst.kind, 'interview-guide');
    const codes = inst.sections.flatMap((s) => s.questions.map((q) => q.code));
    assert.deepEqual(codes, ['E01', 'E02', 'E03', 'E04']);
    assert.ok(inst.sections[0].questions[0].probes.length >= 1);
  });

  it('renumbers cleanly after switching kind or reordering', () => {
    const inst = createInstrumentFromTemplate('q-mixed', { locale: 'en' });
    const asInterview = renumberInstrumentCodes({ ...inst, kind: 'interview-guide' });
    assert.equal(asInterview.sections[0].questions[0].code, 'E01');
    assert.equal(asInterview.sections[1].questions[0].code, 'E03');
  });

  it('estimates duration sensibly for questionnaires vs interviews', () => {
    const q = createInstrumentFromTemplate('q-quantitative', { locale: 'pt' });
    const i = createInstrumentFromTemplate('i-semistructured', { locale: 'pt' });
    assert.ok(estimateInstrumentMinutes(q) >= 2 && estimateInstrumentMinutes(q) <= 10);
    assert.ok(estimateInstrumentMinutes(i) >= 20);
  });

  it('provides localized question bank items for both kinds', () => {
    const bankPt = getQuestionBank('pt');
    const bankEn = getQuestionBank('en');
    assert.ok(bankPt.some((b) => b.kind === 'questionnaire'));
    assert.ok(bankPt.some((b) => b.kind === 'interview-guide'));
    assert.equal(bankPt.length, bankEn.length);
  });
});

describe('instrumentBuilder — methodological audit', () => {
  it('flags clean template with zero critical warnings', () => {
    const inst = createInstrumentFromTemplate('q-quantitative', { locale: 'pt' });
    const report = auditInstrument(inst, 'pt');
    assert.equal(report.warnCount, 0);
    assert.equal(report.hasConsent, true);
    assert.equal(report.hasDemographics, true);
    assert.equal(report.objectiveCoverage.every((r) => r.covered), true);
  });

  it('detects leading wording and provides neutral PT rewrite suggestion', () => {
    const inst = createInstrumentFromTemplate('blank', { locale: 'pt' });
    inst.sections[0].questions = [
      createQuestion(
        {
          code: 'Q01',
          type: 'likert-5',
          prompt: 'Não concorda que o serviço é eficiente?',
        },
        'pt'
      ),
    ];
    const report = auditInstrument(inst, 'pt');
    const lead = report.issues.find((i) => i.code === 'leading-wording');
    assert.ok(lead);
    assert.ok(lead?.suggestedRewrite?.includes('Em que medida considera que'));
  });

  it('detects double-barreled questions, empty prompts, missing consent, and uncovered objectives', () => {
    const inst = createInstrumentFromTemplate('blank', { locale: 'pt' });
    inst.consentNote = '';
    inst.objectives = ['Medir satisfação', 'Avaliar acessibilidade'];
    inst.sections[0].questions = [
      createQuestion(
        {
          code: 'Q01',
          type: 'likert-5',
          prompt: 'O atendimento foi rápido e acessível?',
          objectiveTag: 'Medir satisfação',
        },
        'pt'
      ),
      createQuestion(
        {
          code: 'Q02',
          type: 'single-choice',
          prompt: '',
          options: ['Só uma'],
        },
        'pt'
      ),
    ];
    const report = auditInstrument(inst, 'pt');
    assert.ok(report.issues.some((i) => i.code === 'missing-consent'));
    assert.ok(report.issues.some((i) => i.code === 'double-barreled'));
    assert.ok(report.issues.some((i) => i.code === 'empty-prompt'));
    assert.ok(report.issues.some((i) => i.code === 'uncovered-objective' && i.detail === 'Avaliar acessibilidade'));
    assert.ok(report.issues.some((i) => i.code === 'missing-demographics'));
  });

  it('flags interview question lacking probes', () => {
    const inst = createInstrumentFromTemplate('i-semistructured', { locale: 'pt' });
    inst.sections[0].questions[0].probes = [];
    const report = auditInstrument(inst, 'pt');
    assert.ok(report.issues.some((i) => i.code === 'interview-no-probes' && i.questionCode === 'E01'));
  });
});

describe('instrumentBuilder — HTML / Markdown / CSV exporters', () => {
  it('escapes HTML safely and includes appendix label, consent, and Likert table', () => {
    const inst = createInstrumentFromTemplate('q-quantitative', { locale: 'pt' });
    inst.title = 'Questionário <Teste> & Validação';
    const html = buildInstrumentHtml(inst, 'pt', 'Apêndice A');
    assert.ok(html.includes('<h1>Apêndice A — Questionário &lt;Teste&gt; &amp; Validação</h1>'));
    assert.ok(html.includes('<table>'));
    assert.ok(html.includes('Consentimento Informado:'));
  });

  it('exports Markdown and CSV codebook with expected columns and rows', () => {
    const inst = createInstrumentFromTemplate('q-mixed', { locale: 'pt' });
    const md = buildInstrumentMarkdown(inst, 'pt');
    assert.ok(md.includes('# Questionário Misto'));
    assert.ok(md.includes('**Q01.**'));

    const csv = buildInstrumentCodebookCsv(inst, 'pt');
    const lines = csv.split('\n');
    assert.equal(lines.length, 4); // header + 3 questions
    assert.ok(lines[0].includes('"codigo"'));
    assert.ok(lines[1].includes('"Q01"'));
  });
});
