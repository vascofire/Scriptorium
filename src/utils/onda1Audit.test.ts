import test from 'node:test';
import assert from 'node:assert/strict';
import type { CslReference } from '../types/editor';
import {
  capPriorityAlerts,
  isIssueSuppressedByVoice,
  PREDATORY_JOURNAL_SIGNS,
  resolveAcademicProfileDefaults,
  runCalibratedStyleChecks,
  runPreDeliveryAudit,
  stripQuotedSegments,
} from './onda1Audit';

const SAMPLE_REF: CslReference = {
  id: 'r1',
  citeKey: 'silva2024',
  type: 'article-journal',
  title: 'Estudo de caso em escrita científica',
  authors: [{ family: 'Silva', given: 'Ana' }],
  issuedYear: '2024',
  containerTitle: 'Revista Exemplo',
  addedAt: 1,
};

test('resolveAcademicProfileDefaults configures sensible defaults and respects manual voice override', () => {
  const article = resolveAcademicProfileDefaults('artigo-cientifico');
  assert.equal(article.voicePolicy, 'first-person-ok');
  assert.equal(article.locationInTitlePolicy, 'warn-generalizable');
  assert.equal(article.showPredatoryCheck, true);

  const articleImpersonal = resolveAcademicProfileDefaults('artigo-cientifico', 'impersonal');
  assert.equal(articleImpersonal.voicePolicy, 'impersonal');
  assert.equal(articleImpersonal.voiceIsOverridden, true);

  const tcc = resolveAcademicProfileDefaults('dissertacao');
  assert.equal(tcc.voicePolicy, 'impersonal');
  assert.equal(tcc.locationInTitlePolicy, 'allowed');
  assert.equal(tcc.showPredatoryCheck, false);
});

test('stripQuotedSegments removes blockquotes and quoted strings so quoted authors are not flagged', () => {
  const html =
    '<p>Segundo o autor, "recentemente quase todos os estudos prova que isso ocorre". O nosso texto é objetivo.</p><blockquote>É importante destacar que isso causou aumento enorme.</blockquote>';
  const stripped = stripQuotedSegments(html);
  assert.ok(!stripped.includes('recentemente'));
  assert.ok(!stripped.includes('causou aumento'));
  assert.ok(stripped.includes('O nosso texto é objetivo.'));
});

test('runPreDeliveryAudit detects leaked notes, mid-paragraph narrative citations, and discrete line charts', () => {
  const chartSpec = JSON.stringify({
    kind: 'line',
    title: 'Vendas por setor',
    caption: '',
    sourceNote: '',
    categories: ['Saúde', 'Educação', 'Energia', 'Agricultura'],
  }).replace(/"/g, '&quot;');

  const docHtml = [
    '<p>Introdução do estudo com citação válida <span data-cite-key="silva2024">(Silva, 2024)</span> e um lembrete TODO confirmar número final.</p>',
    '<p>A literatura discute este fenómeno há décadas. Silva (2024) aponta ganhos de clareza na escrita. Por conseguinte, o método parece viável em cursos de pós-graduação.</p>',
    `<figure data-spec="${chartSpec}"></figure>`,
  ].join('');

  const report = runPreDeliveryAudit({
    docHtml,
    library: [SAMPLE_REF],
    modeId: 'artigo-cientifico',
    predatoryChecks: { [PREDATORY_JOURNAL_SIGNS[0].id]: true },
    locale: 'pt',
  });

  assert.equal(report.leakedNoteCount, 1);
  assert.equal(report.midParagraphCiteCount, 1);
  assert.ok(report.chartIssueCount >= 2);
  assert.equal(report.predatoryCheckedCount, 1);
  assert.equal(report.predatoryTotalCount, 8);
  assert.equal(report.isClean, false);
});

test('runPreDeliveryAudit does not flag chronological line charts as discrete-category error', () => {
  const chartSpec = JSON.stringify({
    kind: 'line',
    title: 'Evolução anual',
    caption: 'Figura 1 — Evolução anual.',
    sourceNote: 'Fonte: autor.',
    categories: ['2020', '2021', '2022', '2023'],
  }).replace(/"/g, '&quot;');

  const report = runPreDeliveryAudit({
    docHtml: `<p>Texto limpo com <span data-cite-key="silva2024">(Silva, 2024)</span>.</p><figure data-spec="${chartSpec}"></figure>`,
    library: [SAMPLE_REF],
    modeId: 'dissertacao',
    locale: 'pt',
  });

  assert.equal(report.leakedNoteCount, 0);
  assert.equal(report.midParagraphCiteCount, 0);
  assert.equal(report.chartIssueCount, 0);
  assert.equal(report.isClean, true);
});

test('runCalibratedStyleChecks catches Volpato/Gil rules, skips quotes, handles city test & double hedging', () => {
  const alerts = runCalibratedStyleChecks({
    title: 'Impacto do ensino híbrido na cidade de Luanda',
    paragraphs: [
      'A intervenção causou aumento expressivo e prova que o método funciona. Isso demonstra a nossa hipótese.',
      'Estudos mostram que o modelo reduz drasticamente o abandono escolar no ensino superior.',
      'Entre os dados da Tabela 1, 82% melhoraram (p < 0,01). Talvez os resultados aparentemente indiquem avanço.',
      'Segundo o autor, "recentemente quase todos os estudos mencionam este enorme problema metodológico".',
    ],
    headings: ['Introdução', 'Resultados', 'Conclusão'],
    modeId: 'artigo-cientifico',
    locale: 'pt',
  });

  const rules = new Set(alerts.map((a) => a.rule));
  assert.ok(rules.has('volpato-city-test'));
  assert.ok(rules.has('volpato-wordiness'));
  assert.ok(rules.has('volpato-precision'));
  assert.ok(rules.has('volpato-demonstrative'));
  assert.ok(rules.has('hedging-missing'));
  assert.ok(rules.has('hedging-excessive'));
  // Quoted vague terms must NOT trigger gil-vagueness
  assert.ok(!rules.has('gil-vagueness'));

  // Dismissed IDs disappear cleanly
  const firstId = alerts[0].id;
  const afterDismiss = runCalibratedStyleChecks({
    title: 'Impacto do ensino híbrido na cidade de Luanda',
    paragraphs: ['A intervenção causou aumento expressivo.'],
    modeId: 'artigo-cientifico',
    dismissedIds: { [firstId]: true },
    locale: 'pt',
  });
  assert.ok(!afterDismiss.some((a) => a.id === firstId));
});

test('runCalibratedStyleChecks skips city test in thesis/monograph mode and respects voice suppression', () => {
  const alerts = runCalibratedStyleChecks({
    title: 'Impacto do ensino híbrido na cidade de Luanda',
    paragraphs: ['Texto descritivo simples e objetivo.'],
    modeId: 'dissertacao',
    locale: 'pt',
  });
  assert.ok(!alerts.some((a) => a.rule === 'volpato-city-test'));

  assert.equal(isIssueSuppressedByVoice('Uso de 1ª pessoa do singular ("eu")', 'first-person-ok'), true);
  assert.equal(isIssueSuppressedByVoice('Uso de 1ª pessoa do singular ("eu")', 'impersonal'), false);
  assert.equal(isIssueSuppressedByVoice('Outro alerta', 'first-person-ok'), false);
});

test('capPriorityAlerts limits visible items to 3 by default', () => {
  const capped = capPriorityAlerts([1, 2, 3, 4, 5], 3);
  assert.deepEqual(capped.visible, [1, 2, 3]);
  assert.equal(capped.hiddenCount, 2);
});
