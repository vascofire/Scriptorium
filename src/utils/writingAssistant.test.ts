import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeDissertation, buildSchemeDraftHtml } from './writingAssistant';
import { CONNECTOR_GROUPS } from '../data/editorialData';

test('connector dataset strictly provides 12 groups and 64 connectors', () => {
  assert.equal(CONNECTOR_GROUPS.length, 12);
  const total = CONNECTOR_GROUPS.reduce((acc, g) => acc + g.items.length, 0);
  assert.equal(total, 64);
});

test('analyzeDissertation detects Cap. VII, Cap. XIV and grammar issues accurately', () => {
  const report = analyzeDissertation({
    metaTitle: 'Título: "A crise aumenta no país"',
    headingTitle: 'Título: "A crise aumenta no país"',
    paragraphs: [
      'Eu acredito que todo mundo quer resolver este mal negócio c/ pressa, cada vez mas difícil porque?',
      'Os leitores lêem notícias e enfrentam o porque de tudo isso.',
    ],
  });

  const ruleRefs = report.issues.map((i) => i.ruleRef).join(' | ');
  assert.equal(report.titleEval.hasForbiddenPrefix, true);
  assert.equal(report.titleEval.hasVerbWarning, true);
  assert.equal(report.personVoice.status, 'warning');
  assert.match(ruleRefs, /1ª Pessoa/);
  assert.match(ruleRefs, /Sem Gírias/);
  assert.match(ruleRefs, /Evite Abreviações/);
  assert.match(ruleRefs, /Más \/ Mas \/ Mais/);
  assert.match(ruleRefs, /Porquês/);
  assert.match(ruleRefs, /Mau \/ Mal/);
  assert.match(ruleRefs, /Acentuação/);
});

test('analyzeDissertation recognizes well-structured Causa & Consequência essay', () => {
  const report = analyzeDissertation({
    metaTitle: 'O problema das correntes migratórias',
    headingTitle: 'O problema das correntes migratórias',
    paragraphs: [
      'Observamos que, em nosso país, há grande número de grupos migratórios que se deslocam do campo para as cidades em busca de melhores condições.',
      'Ao examinarmos as causas desse êxodo, verificamos que a zona rural apresenta inúmeros problemas que dificultam a permanência do trabalhador.',
      'Em consequência disso, constatamos a chegada de enorme contingente urbano sem infraestrutura suficiente para absorver essa população.',
      'Por tudo isso, entendemos que medidas de apoio agrário são indispensáveis para equilibrar o campo e a cidade.',
    ],
  });

  assert.equal(report.detectedScheme.id, 'esquema-2');
  assert.equal(report.personVoice.status, 'ok');
  assert.equal(report.structureEval.hasConclusionConnector, true);
  assert.equal(report.issues.filter((i) => i.severity === 'error').length, 0);
});

import {
  DISSERTATION_SCHEMES,
  INITIAL_SAMPLE_HTML,
  TWENTY_Q_TARGETS,
} from '../data/editorialData';
import {
  analyzeParagraphContext,
  buildDraftFromBrainstorm,
  computeIdealCardOrder,
  evaluateTwentyQ,
  findConnectorDetails,
  generateBrainstormPrompts,
  mapBrainstormCardsToSchemeFields,
  pickNextTwentyQQuestion,
  suggestSchemeFromCards,
} from './writingAssistant';

test('DISSERTATION_SCHEMES and TWENTY_Q_TARGETS cover all 14 editorial & rhetorical models', () => {
  assert.equal(DISSERTATION_SCHEMES.length, 14);
  assert.equal(Object.keys(TWENTY_Q_TARGETS).length, 14);
  for (const id of [
    'piramide-invertida',
    'scqa',
    'toulmin',
    'problema-solucao',
    'dialetica',
    'tutorial',
    'recensao',
  ] as const) {
    assert.ok(DISSERTATION_SCHEMES.some((s) => s.id === id), `missing scheme ${id}`);
    const built = buildSchemeDraftHtml(id, { title: `Teste ${id}` });
    assert.match(built.html, /<h1>/);
    assert.ok(built.html.length > 80);
  }
});

test('every connector includes meaning, 1-2 usage examples, and synonyms, and findConnectorDetails resolves terms', () => {
  for (const g of CONNECTOR_GROUPS) {
    for (const item of g.items) {
      assert.ok(item.meaning.length > 4, `${item.term} missing meaning`);
      assert.ok(item.examples.length >= 1 && item.examples.length <= 2, `${item.term} examples count`);
      assert.ok(item.synonyms.length >= 1, `${item.term} missing synonyms`);
    }
  }
  const found = findConnectorDetails('Em virtude dos fatos mencionados,');
  assert.ok(found !== null);
  assert.match(found.term, /Em virtude dos fatos mencionados/);
  assert.ok(found.synonyms.length >= 1);
});

test('INITIAL_SAMPLE_HTML classifies as Esquema 1 with healthy cohesion and zero issues', () => {
  const paragraphs = Array.from(INITIAL_SAMPLE_HTML.matchAll(/<p>([\s\S]*?)<\/p>/g)).map((m) =>
    m[1].replace(/<[^>]+>/g, '')
  );
  const headingMatch = INITIAL_SAMPLE_HTML.match(/<h1>([\s\S]*?)<\/h1>/);
  const report = analyzeDissertation({
    metaTitle: 'Os desafios da vida urbana contemporânea',
    headingTitle: headingMatch ? headingMatch[1] : '',
    paragraphs,
  });

  assert.equal(report.detectedScheme.id, 'esquema-1');
  assert.ok(report.themeEval.keywordCoveragePct >= 50, `Expected >=50%, got ${report.themeEval.keywordCoveragePct}%`);
  assert.equal(report.issues.length, 0);
});

test('analyzeDissertation detects public rhetorical frameworks (SCQA & Toulmin)', () => {
  const scqaReport = analyzeDissertation({
    metaTitle: 'Modernização energética',
    headingTitle: 'Modernização energética',
    paragraphs: [
      'Durante anos, a rede tradicional garantiu estabilidade. Entretanto, novas pressões climáticas impõem uma questão central: como responder com eficácia?',
      'A resposta consiste em acelerar a transição para redes distribuídas e armazenamento limpo.',
      'Dados recentes comprovam redução de perdas em municípios pilotos.',
      'Sendo assim, urge coordenar metas de investimento até 2030.',
    ],
  });
  assert.equal(scqaReport.detectedScheme.id, 'scqa');

  const toulminReport = analyzeDissertation({
    metaTitle: 'Políticas de prevenção urbana',
    headingTitle: 'Políticas de prevenção urbana',
    paragraphs: [
      'Na maioria dos casos verificáveis, políticas preventivas reduzem custos hospitalares de longo prazo.',
      'Evidências comparativas demonstram queda consistente de internamentos em programas contínuos.',
      'Críticos podem alegar custos iniciais elevados; contudo, o retorno em poupança pública supera o investimento em poucos anos.',
      'Dado o exposto, justifica-se priorizar ações preventivas com metas transparentes.',
    ],
  });
  assert.equal(toulminReport.detectedScheme.id, 'toulmin');
});

test('analyzeParagraphContext detects role, suggests contextual connectors across public schemes, and includes exampleSnippets', () => {
  const introCoach = analyzeParagraphContext({
    blockTag: 'P',
    paragraphIndex: 0,
    totalParagraphs: 4,
    precedingHeading: 'Desafios urbanos',
    paragraphText: 'As grandes metrópoles enfrentam problemas de mobilidade',
    textBeforeCursor: 'As grandes metrópoles enfrentam problemas de mobilidade,',
    metaTitle: 'Desafios urbanos',
    styleId: 'esquema-1',
    docIssues: [],
  });

  assert.equal(introCoach.role, 'introducao');
  assert.ok(introCoach.suggestions.some((s) => s.connector.includes('pois')));
  for (const s of introCoach.suggestions) {
    assert.ok(s.exampleSnippet && s.exampleSnippet.length > 10, `${s.id} missing exampleSnippet`);
  }

  const scqaIntroCoach = analyzeParagraphContext({
    blockTag: 'P',
    paragraphIndex: 0,
    totalParagraphs: 4,
    precedingHeading: 'Transição digital',
    paragraphText: 'O setor público digitalizou registos básicos nos últimos anos',
    textBeforeCursor: 'O setor público digitalizou registos básicos nos últimos anos,',
    metaTitle: 'Transição digital',
    styleId: 'scqa',
    docIssues: [],
  });
  assert.equal(scqaIntroCoach.steps.length, 2);
  assert.ok(scqaIntroCoach.suggestions.some((s) => s.connector.includes('Entretanto')));

  const devCoach = analyzeParagraphContext({
    blockTag: 'P',
    paragraphIndex: 1,
    totalParagraphs: 4,
    precedingHeading: 'Desafios urbanos',
    paragraphText: '',
    textBeforeCursor: '',
    metaTitle: 'Desafios urbanos',
    styleId: 'toulmin',
    docIssues: [],
  });
  assert.ok(devCoach.suggestions.some((s) => s.connector.includes('Contudo')));
  for (const s of devCoach.suggestions) {
    assert.ok(s.exampleSnippet && s.exampleSnippet.length > 10, `${s.id} missing exampleSnippet`);
  }

  const conclCoach = analyzeParagraphContext({
    blockTag: 'P',
    paragraphIndex: 3,
    totalParagraphs: 4,
    precedingHeading: 'Conclusão',
    paragraphText: '',
    textBeforeCursor: '',
    metaTitle: 'Desafios urbanos',
    styleId: 'esquema-1',
    docIssues: [],
  });

  assert.equal(conclCoach.role, 'conclusao');
  assert.ok(conclCoach.suggestions.some((s) => s.connector.includes('Em virtude')));
  for (const s of conclCoach.suggestions) {
    assert.ok(s.exampleSnippet && s.exampleSnippet.length > 10, `${s.id} missing exampleSnippet`);
  }
});

test('20Q intelligence engine narrows candidates accurately across 14 targets and prunes irrelevant spatial criteria', () => {
  const firstQ = pickNextTwentyQQuestion({});
  assert.ok(firstQ !== null);

  // Answers indicating pro/con debate
  const debateRes = evaluateTwentyQ({
    'q-debate': 'sim',
    'q-tutorial': 'nao',
    'q-causa-efeito': 'nao',
    'q-dialetica': 'nao',
    'q-refutacao': 'nao',
  });
  assert.equal(debateRes.candidates[0].id, 'esquema-3');

  // Answers indicating SCQA executive diagnostic
  const scqaRes = evaluateTwentyQ({
    'q-scqa': 'sim',
    'q-tutorial': 'nao',
    'q-recensao': 'nao',
    'q-espaco': 'nao',
  });
  assert.equal(scqaRes.candidates[0].id, 'scqa');

  // Answers indicating step-by-step practical guide
  const tutRes = evaluateTwentyQ({
    'q-tutorial': 'sim',
    'q-debate': 'nao',
  });
  assert.equal(tutRes.candidates[0].id, 'tutorial');

  // When q-espaco === 'nao', q-criterio-espaco MUST NOT be asked
  const onlyCriteriaLeft = pickNextTwentyQQuestion({
    'q-debate': 'nao',
    'q-causa-efeito': 'nao',
    'q-tempo': 'nao',
    'q-espaco': 'nao',
    'q-critica': 'nao',
    'q-tutorial': 'nao',
    'q-recensao': 'nao',
    'q-lead-direto': 'nao',
    'q-scqa': 'nao',
    'q-piramide': 'nao',
    'q-refutacao': 'nao',
    'q-solucao': 'nao',
    'q-dialetica': 'nao',
    'q-tres-porques': 'incerto',
    'q-imparcial': 'nao',
  });
  assert.equal(onlyCriteriaLeft, null);

  // If q-espaco is 'sim', q-criterio-espaco CAN be surfaced
  const afterEspacoSim = pickNextTwentyQQuestion({
    'q-espaco': 'sim',
    'q-debate': 'nao',
    'q-tutorial': 'nao',
  });
  assert.equal(afterEspacoSim?.id, 'q-criterio-espaco');
});

test('Brainstorming helpers generate 7 ordered prompts, suggest ideal card sequence, map to scheme fields, and build structured draft', () => {
  const promptsEsquema6 = generateBrainstormPrompts('Mobilidade urbana', 'esquema-6');
  const promptsEsquema2 = generateBrainstormPrompts('Mobilidade urbana', 'esquema-2');
  assert.equal(promptsEsquema6.length, 7);
  assert.equal(promptsEsquema6[0].orderIndex, 1);
  assert.equal(promptsEsquema6[6].orderIndex, 7);
  // In Esquema 6, evidence comes right after thesis; in Esquema 2, cause & effect lead development
  assert.equal(promptsEsquema6[1].category, 'evidencia');
  assert.equal(promptsEsquema2[1].category, 'causa');

  // Cards intentionally added out of rhetorical order (conclusion first, then cause, then thesis)
  const outOfOrderCards = [
    { id: 'c1', category: 'conclusao' as const, text: 'Impõe-se ampliar o transporte ferroviário.', createdAt: 1 },
    { id: 'c2', category: 'consequencia' as const, text: 'Os trabalhadores perdem horas diárias em congestionamentos.', createdAt: 2 },
    { id: 'c3', category: 'causa' as const, text: 'Faltam investimentos em transporte ferroviário.', createdAt: 3 },
    { id: 'c4', category: 'tese' as const, text: 'O trânsito urbano compromete o bem-estar.', createdAt: 4 },
  ];

  const orderedInfo = computeIdealCardOrder(outOfOrderCards, 'esquema-2');
  assert.equal(orderedInfo.changed, true);
  assert.deepEqual(
    orderedInfo.orderedCards.map((c) => c.category),
    ['tese', 'causa', 'consequencia', 'conclusao']
  );

  const cards = [
    { id: '1', category: 'tese' as const, text: 'O trânsito urbano compromete o bem-estar.', createdAt: 1 },
    { id: '2', category: 'causa' as const, text: 'Faltam investimentos em transporte ferroviário.', createdAt: 2 },
    { id: '3', category: 'consequencia' as const, text: 'Os trabalhadores perdem horas diárias em congestionamentos.', createdAt: 3 },
  ];
  const suggestion = suggestSchemeFromCards(cards);
  assert.equal(suggestion.schemeId, 'esquema-2');

  const mappedFields = mapBrainstormCardsToSchemeFields('Mobilidade urbana', cards, 'esquema-2');
  assert.equal(mappedFields.title, 'Mobilidade urbana');
  assert.match(mappedFields.causa, /transporte ferroviário/);

  const draft = buildDraftFromBrainstorm('Mobilidade urbana', outOfOrderCards, 'esquema-2');
  assert.equal(draft.title, 'Mobilidade urbana');
  assert.equal(draft.schemeId, 'esquema-2');
  assert.match(draft.html, /<h1>Mobilidade urbana<\/h1>/);
  assert.match(draft.html, /Em consequência disso,/);
  assert.match(draft.html, /Em virtude dos fatos mencionados,/);
});



