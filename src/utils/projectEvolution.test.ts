import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEvolutionPlan,
  classifySectionRole,
  convertProposalTenseToReport,
  parseProposalSections,
} from './projectEvolution';

const SAMPLE_PROPOSAL_HTML = `
<h1>Tema e Delimitação do Problema</h1>
<p>Este projeto propõe investigar a mobilidade sustentável em cidades médias.</p>
<h1>Justificação e Relevância</h1>
<p>O tema é relevante para o planeamento urbano contemporâneo (Ascher, 2010).</p>
<h1>Objetivos (Geral e Específicos)</h1>
<p>Pretende-se analisar os impactos dos corredores de autocarro na acessibilidade.</p>
<h1>Fundamentação Teórica Preliminar</h1>
<p>Segundo Gehl (2013, p. 21), "a cidade viva será realizada com prioridade para as pessoas".</p>
<h1>Metodologia Proposta</h1>
<p>A revisão será realizada de forma sistemática e os dados serão coletados em campo.</p>
<h1>Cronograma e Viabilidade</h1>
<p>Etapa 1 em janeiro; Etapa 2 em março; orçamento estimado em 500 euros.</p>
<h1>Secção Extra de Campo</h1>
<p>Notas preliminares sobre entrevistas piloto realizadas no município.</p>
<h1>Referências</h1>
<p>ASCHER, F. Os novos princípios do urbanismo. 2010.</p>
`.trim();

test('classifySectionRole categorizes Portuguese proposal sections accurately', () => {
  assert.equal(classifySectionRole('Tema e Delimitação do Problema'), 'introducao');
  assert.equal(classifySectionRole('Justificação e Relevância'), 'introducao');
  assert.equal(classifySectionRole('Fundamentação Teórica Preliminar'), 'referencial');
  assert.equal(classifySectionRole('Metodologia Proposta'), 'metodologia');
  assert.equal(
    classifySectionRole('3. Metodologia (Revisão Narrativa / Estado da Arte Crítico)'),
    'metodologia'
  );
  assert.equal(classifySectionRole('Cronograma e Viabilidade'), 'apendice');
  assert.equal(classifySectionRole('Referências'), 'referencias');
  assert.equal(classifySectionRole('Secção Extra de Campo'), 'extra');
});

test('convertProposalTenseToReport converts safe proposal phrases without touching quotes or HTML attributes', () => {
  const html =
    '<p data-cite-key="será realizado">Este projeto propõe estudar o tema. Pretende-se analisar os casos e os dados serão coletados. Gehl afirma que "a cidade viva será realizada".</p>';
  const result = convertProposalTenseToReport(html);

  assert.equal(result.replacementsCount, 3);
  assert.ok(result.html.includes('data-cite-key="será realizado"'));
  assert.ok(result.html.includes('Este trabalho propõe estudar o tema.'));
  assert.ok(result.html.includes('Procurou-se analisar os casos'));
  assert.ok(result.html.includes('foram coletados.'));
  // Direct quotation stays intact
  assert.ok(result.html.includes('"a cidade viva será realizada"'));
});

test('buildEvolutionPlan migrates proposal to monografia, dissertacao, and tese without losing content', () => {
  const mono = buildEvolutionPlan(SAMPLE_PROPOSAL_HTML, {
    targetMode: 'monografia',
    targetTitle: 'Mobilidade Sustentável em Cidades Médias',
    convertFutureTense: true,
    moveScheduleToAppendix: true,
    locale: 'pt',
  });

  assert.equal(mono.targetMode, 'monografia');
  assert.ok(mono.migratedSectionsCount >= 4);
  assert.ok(mono.newSectionsCount >= 2);
  assert.equal(mono.appendixIncluded, true);
  assert.ok(mono.tenseReplacementsCount >= 3);
  // Preserved citation & subheadings merged under Introdução
  assert.ok(mono.evolvedHtml.includes('(Ascher, 2010)'));
  assert.ok(mono.evolvedHtml.includes('<h2>Tema e Delimitação do Problema</h2>'));
  assert.ok(mono.evolvedHtml.includes('<h2>Justificação e Relevância</h2>'));
  // New chapters generated
  assert.ok(mono.evolvedHtml.includes('<h1>Apresentação e Discussão dos Resultados</h1>'));
  assert.ok(mono.evolvedHtml.includes('<h1>Conclusão</h1>'));
  // Schedule safely moved to Appendix A
  assert.ok(mono.evolvedHtml.includes('Apêndice A'));
  assert.ok(mono.evolvedHtml.includes('500 euros'));
  // Custom extra section preserved under Enquadramento Teórico (never dropped!)
  assert.ok(mono.evolvedHtml.includes('entrevistas piloto'));

  // Without appendix option, schedule is omitted
  const monoNoApp = buildEvolutionPlan(SAMPLE_PROPOSAL_HTML, {
    targetMode: 'monografia',
    targetTitle: 'Mobilidade Sustentável',
    convertFutureTense: false,
    moveScheduleToAppendix: false,
    locale: 'pt',
  });
  assert.equal(monoNoApp.appendixIncluded, false);
  assert.equal(monoNoApp.tenseReplacementsCount, 0);
  assert.equal(monoNoApp.evolvedHtml.includes('500 euros'), false);

  // Dissertação target headings
  const diss = buildEvolutionPlan(SAMPLE_PROPOSAL_HTML, {
    targetMode: 'dissertacao',
    targetTitle: 'Dissertação',
    convertFutureTense: true,
    moveScheduleToAppendix: true,
  });
  assert.ok(diss.evolvedHtml.includes('<h1>Estado da Arte e Fundamentação Teórica</h1>'));
  assert.ok(diss.evolvedHtml.includes('<h1>Análise e Discussão dos Resultados</h1>'));
  assert.ok(diss.evolvedHtml.includes('<h1>Conclusões e Contributos</h1>'));

  // Tese target headings
  const tese = buildEvolutionPlan(SAMPLE_PROPOSAL_HTML, {
    targetMode: 'tese',
    targetTitle: 'Tese',
    convertFutureTense: true,
    moveScheduleToAppendix: true,
  });
  assert.ok(tese.evolvedHtml.includes('<h1>Introdução e Tese Central</h1>'));
  assert.ok(tese.evolvedHtml.includes('<h1>Estudo Empírico e Evidências</h1>'));
  assert.ok(tese.evolvedHtml.includes('<h1>Discussão Crítica e Implicações</h1>'));
  assert.ok(tese.evolvedHtml.includes('<h1>Conclusão Original</h1>'));
});

test('parseProposalSections keeps nested H2 subheadings inside parent Metodologia chapter', () => {
  const nestedHtml = `
    <h1>2. Enquadramento Teórico e Estado da Arte</h1>
    <p>Síntese teórica inicial.</p>
    <h1>3. Metodologia (Revisão Narrativa / Estado da Arte Crítico)</h1>
    <p>Abordagem adotada.</p>
    <h2>Objetivos da Revisão e Critérios de Seleção</h2>
    <p>Descritores utilizados.</p>
    <h2>Eixos Conceptuais e Debates Centrais</h2>
    <p>Debates comparados.</p>
    <h1>Referências</h1>
    <p>Lista final.</p>
  `;
  const plan = buildEvolutionPlan(nestedHtml, {
    targetMode: 'monografia',
    targetTitle: 'Teste H2',
    convertFutureTense: true,
    moveScheduleToAppendix: true,
  });
  const metodo = plan.mappings.find((m) => m.role === 'metodologia');
  assert.ok(metodo);
  assert.equal(metodo.status, 'migrated');
  assert.deepEqual(metodo.sourceHeadings, ['3. Metodologia (Revisão Narrativa / Estado da Arte Crítico)']);
  const metodoSection = plan.evolvedHtml.split('<h1>Metodologia</h1>')[1]?.split('<h1>')[0] || '';
  assert.ok(metodoSection.includes('<h2>Objetivos da Revisão e Critérios de Seleção</h2>'));
  assert.ok(metodoSection.includes('<h2>Eixos Conceptuais e Debates Centrais</h2>'));
});

test('parseProposalSections and buildEvolutionPlan handle empty or headingless proposals gracefully', () => {
  const emptyPlan = buildEvolutionPlan('', {
    targetMode: 'monografia',
    targetTitle: 'Nova Monografia',
    convertFutureTense: true,
    moveScheduleToAppendix: true,
  });
  assert.equal(emptyPlan.migratedSectionsCount, 0);
  assert.ok(emptyPlan.newSectionsCount >= 5);

  const headingless = parseProposalSections('<p>Texto inicial sem título.</p>');
  assert.equal(headingless.length, 1);
  assert.equal(headingless[0].role, 'introducao');
});
