import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { CslReference, ProjectConfig } from '../types/editor';
import {
  evaluateDocumentRigorously,
  extractDocumentStructure,
} from './rigorousEvaluation';

function makeBaseConfig(overrides?: Partial<ProjectConfig>): ProjectConfig {
  return {
    mode: 'monografia',
    methodology: 'revisao-narrativa',
    citationStyle: 'apa7',
    compass: {
      topicSetup: {
        broadInterest: 'Cidades humanas',
        delimitedTopic: 'Mobilidade urbana e coesão social em grandes metrópoles',
        relevance: 'Importa para orientar políticas públicas de mobilidade sustentável.',
      },
      problem: 'O crescimento urbano acelerado dificulta a mobilidade e acentua a desigualdade entre centro e periferia em grandes cidades.',
      researchQuestion: 'Como o planeamento integrado de mobilidade pode reduzir a desigualdade socioespacial em metrópoles contemporâneas?',
      generalObjective: 'Analisar como estratégias de mobilidade urbana influenciam a coesão territorial nas grandes cidades.',
      specificObjectives: [
        { id: '1', text: 'Identificar entraves de mobilidade entre áreas centrais e periféricas.' },
        { id: '2', text: 'Comparar evidências da literatura sobre transporte coletivo e convivência.' },
        { id: '3', text: 'Propor diretrizes de planeamento urbano centrado nas pessoas.' },
      ],
      hypothesis: '',
      methodSummary: 'Revisão bibliográfica comparativa sobre mobilidade e coesão territorial.',
    },
    ...(overrides || {}),
  } as unknown as ProjectConfig;
}

const SAMPLE_5_PARA_HTML = `
<h1>Introdução</h1>
<p>É evidente que as grandes metrópoles oferecem oportunidades profissionais ímpares, porém enfrentam entraves na mobilidade e na coesão territorial, pois os deslocamentos tornaram-se lentos, a desigualdade socioespacial acentua o contraste entre o centro e a periferia e, além do mais, o ritmo acelerado dificulta vínculos humanos duradouros <span data-type="citation" data-cite-key="ascher2010">(Ascher, 2010)</span>.</p>
<h1>Enquadramento Teórico</h1>
<p>Em primeiro lugar, constatamos que o congestionamento contínuo das vias públicas compromete a qualidade da vida urbana. Segundo Gehl (2013, p. 21), "a cidade viva exige prioridade efetiva para os deslocamentos ativos e para os espaços públicos de encontro", reforçando a necessidade de planeamento centrado nas pessoas.</p>
<h1>Metodologia</h1>
<p>Além disso, esta monografia adota uma revisão bibliográfica comparativa sobre infraestruturas de transporte coletivo e equipamentos urbanos em áreas centrais e periféricas, analisando indicadores de acessibilidade e segregação territorial descritos na literatura contemporânea <span data-type="citation" data-cite-key="harvey2022">(Harvey et al., 2022)</span>.</p>
<h1>Apresentação e Discussão dos Resultados</h1>
<p>Outro fator relevante reside no nítido contraste entre regiões centrais equipadas e bairros periféricos com carência de saneamento, transporte e convívio comunitário <span data-type="citation" data-cite-key="harvey2022">(Harvey et al., 2022, p. 54)</span>. Essa assimetria demonstra que o crescimento desordenado das cidades agrava o isolamento social mesmo em meio às multidões.</p>
<h1>Conclusão</h1>
<p>Em virtude dos fatos mencionados, verificamos que tornar as cidades mais humanas exige planeamento integrado de mobilidade e políticas públicas consistentes. Conclui-se que investimentos contínuos em transporte coletivo, habitação e espaços de convivência reduzem a desigualdade urbana e promovem metrópoles mais justas para as próximas gerações.</p>
<h1>Referências</h1>
`;

function makeRefs(count: number): CslReference[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `r${idx + 1}`,
    citeKey: `author${idx + 1}2022`,
    type: 'article-journal',
    title: `Urban Study ${idx + 1}`,
    authors: [{ family: `Author${idx + 1}`, given: 'A.' }],
    year: '2022',
  })) as unknown as CslReference[];
}

describe('rigorousEvaluation 3-layer engine', () => {
  it('extracts hierarchical H1 sections encompassing nested H2 subsections', () => {
    const html = `
      <h1>Introdução</h1>
      <p>Primeiro parágrafo sobre mobilidade.</p>
      <h2>Contextualização</h2>
      <p>Segundo parágrafo detalhado dentro da subsecção.</p>
      <h1>Metodologia</h1>
      <p>Descrição do método.</p>
    `;
    const extracted = extractDocumentStructure(html);
    assert.equal(extracted.sections.length, 3);
    assert.equal(extracted.sections[0].heading, 'Introdução');
    assert.equal(extracted.sections[0].subsectionCount, 1);
    assert.ok(extracted.sections[0].bodyText.includes('Segundo parágrafo detalhado'));
  });

  it('respects explicit semantic roles even on creative headings', () => {
    const html = `
      <h1 data-semantic-role="metodologia">2. A cidade vista de perto</h1>
      <p data-semantic-role="hipotese">A ampliação do transporte coletivo reduz significativamente o tempo de deslocamento nas periferias.</p>
    `;
    const result = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: html,
      projectConfig: makeBaseConfig({ methodology: 'survey' }),
      citations: makeRefs(2),
      precedingHeading: '2. A cidade vista de perto',
      precedingHeadingRole: 'metodologia',
    });

    const methodSec = result.sections.find((s) => s.role === 'metodologia');
    assert.ok(methodSec);
    assert.equal(methodSec.origin, 'explicit');
    assert.equal(methodSec.heading, '2. A cidade vista de perto');
    assert.equal(result.activeSection?.role, 'metodologia');
    assert.equal(result.activeSectionOrigin, 'explicit');

    const hypItem = result.allItems.find((i) => i.role === 'hipotese');
    assert.ok(hypItem);
    assert.equal(hypItem.source, 'explicit-text');
    assert.ok(hypItem.score >= 70);
  });

  it('strictly caps the 5-paragraph sample Monografia instead of inflating to 66%', () => {
    const result = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: SAMPLE_5_PARA_HTML,
      projectConfig: makeBaseConfig(),
      citations: makeRefs(3),
      precedingHeading: 'Metodologia',
    });

    // Must never inflate a ~220-word draft to 66% in a 6,000-word Monografia mode
    assert.ok(result.manuscriptScore <= 20, `Expected <= 20, got ${result.manuscriptScore}`);
    assert.ok(result.globalGatesTriggered.length >= 1);
    // Planning score remains transparently separate
    assert.ok(result.planningScore >= 70, `Expected planning >= 70, got ${result.planningScore}`);
    // Missing Resumo must appear explicitly as 0%
    const resumo = result.sections.find((s) => s.role === 'resumo');
    assert.ok(resumo);
    assert.equal(resumo.presentInDoc, false);
    assert.equal(resumo.score, 0);
    // Combined heading "Apresentação e Discussão dos Resultados" maps to both roles
    assert.equal(result.sections.find((s) => s.role === 'resultados')?.presentInDoc, true);
    assert.equal(result.sections.find((s) => s.role === 'discussao')?.presentInDoc, true);
  });

  it('detects weak verbs in objectives and compass-only capping', () => {
    const cfg = makeBaseConfig();
    cfg.compass.generalObjective = 'Entender a mobilidade urbana na cidade.';
    cfg.compass.researchQuestion = 'É verdade que há trânsito?';

    const result = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: '<h1>Introdução</h1><p>Texto inicial sem etiquetas.</p>',
      projectConfig: cfg,
      citations: [],
    });

    const obj = result.allItems.find((i) => i.role === 'objetivo-geral');
    assert.ok(obj);
    assert.equal(obj.source, 'compass-only');
    assert.ok(obj.maxPossibleScore === 55);
    assert.equal(obj.criteria.find((c) => c.id === 'measurable-verb')?.passed, false);

    const q = result.allItems.find((i) => i.role === 'pergunta-partida');
    assert.ok(q);
    assert.equal(q.criteria.find((c) => c.id === 'open-scope')?.passed, false);
  });

  it('rewards a complete, explicitly tagged manuscript across required sections', () => {
    const repeat = (sentence: string, times: number) => Array(times).fill(sentence).join(' ');
    const fullHtml = `
      <h1 data-semantic-role="resumo">Resumo</h1>
      <p>${repeat('Este estudo teve como objetivo analisar o impacto do transporte coletivo na mobilidade urbana. Utilizou-se método qualitativo e revisão bibliográfica comparativa. Os resultados evidenciam redução significativa das desigualdades territoriais. Conclui-se que políticas integradas promovem cidades mais justas.', 6)} Palavras-chave: mobilidade, cidades, desigualdade.</p>
      <h1 data-semantic-role="introducao">Introdução</h1>
      <p data-semantic-role="problema">O crescimento urbano acelerado dificulta a mobilidade e acentua a desigualdade socioespacial entre o centro e a periferia nas metrópoles contemporâneas.</p>
      <p data-semantic-role="pergunta-partida">Como o planeamento integrado de mobilidade pode reduzir a desigualdade socioespacial em metrópoles contemporâneas?</p>
      <p data-semantic-role="objetivo-geral">Analisar como estratégias de mobilidade urbana influenciam a desigualdade socioespacial e a coesão territorial nas metrópoles.</p>
      <p data-semantic-role="objetivo-especifico">Identificar entraves de mobilidade entre áreas centrais e periféricas.</p>
      <p data-semantic-role="objetivo-especifico">Comparar evidências da literatura sobre transporte coletivo e convivência.</p>
      <p data-semantic-role="justificativa">A relevância prática e científica deste estudo reside no impacto social para milhões de cidadãos que dependem de transporte público e políticas urbanas consistentes.</p>
      <p>${repeat('A mobilidade urbana em metrópoles contemporâneas exige planeamento integrado para reduzir desigualdades territoriais e fortalecer vínculos comunitários (Ascher, 2010).', 14)}</p>
      <h1 data-semantic-role="referencial">Enquadramento Teórico</h1>
      <p>${repeat('Segundo Gehl (2013), a cidade viva valoriza deslocamentos ativos e espaços públicos de encontro. Estudos recentes corroboram a necessidade de equidade espacial (Harvey et al., 2022) e planeamento inclusivo (Silva, 2021).', 25)}</p>
      <h1 data-semantic-role="metodologia">Metodologia</h1>
      <p>${repeat('Esta pesquisa adota abordagem qualitativa por meio de revisão bibliográfica comparativa com fontes indexadas e critérios explícitos de seleção e análise de indicadores de mobilidade e desigualdade (Yin, 2018).', 14)}</p>
      <h1 data-semantic-role="resultados">Resultados</h1>
      <p>${repeat('Os resultados evidenciam contraste entre bairros centrais e periféricos, com dados indicando ganhos de acessibilidade onde há investimento contínuo em transporte coletivo (Harvey et al., 2022).', 18)}</p>
      <h1 data-semantic-role="discussao">Discussão</h1>
      <p>${repeat('Em confronto com a literatura citada, os achados corroboram que o transporte coletivo atua como instrumento de coesão social e redução da desigualdade urbana (Gehl, 2013; Ascher, 2010).', 18)}</p>
      <h1 data-semantic-role="conclusao">Conclusão</h1>
      <p>${repeat('Conclui-se que a pergunta inicial foi respondida e os objetivos cumpridos: políticas integradas de mobilidade reduzem a desigualdade socioespacial e fortalecem cidades mais humanas.', 12)}</p>
      <p data-semantic-role="limitacoes">Como limitação, destaca-se o recorte bibliográfico; recomenda-se que estudos futuros ampliem a amostra empírica em diferentes regiões.</p>
      <h1 data-semantic-role="referencias">Referências</h1>
      <p>${repeat('Ascher, F. (2010). Os novos princípios do urbanismo. Gehl, J. (2013). Cidades para pessoas. Harvey, D. (2022). Direito à cidade.', 8)}</p>
    `;

    const result = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: fullHtml,
      projectConfig: makeBaseConfig({ mode: 'artigo-cientifico' }),
      citations: makeRefs(12),
      precedingHeading: 'Introdução',
      precedingHeadingRole: 'introducao',
    });

    assert.ok(result.manuscriptScore >= 75, `Expected >= 75, got ${result.manuscriptScore}`);
    assert.equal(result.taggedSectionsCount, 8);
    assert.ok(result.taggedItemsCount >= 7);
    assert.equal(result.missingRequiredSections.length, 0);
  });

  it('implements real Layer 1 evaluators for ALL 24 ItemSemanticRole values', async () => {
    const { ITEM_SEMANTIC_ROLES } = await import('./rigorousEvaluation');
    const sampleByRole: Record<string, string> = {
      contexto: 'Atualmente, no cenário global de educação pública, as escolas enfrentam novas tendências digitais.',
      problema: 'A falta de acesso à banda larga compromete o rendimento de estudantes em bairros periféricos.',
      lacuna: 'Ainda existe uma lacuna científica e escassez de evidências sobre escolas rurais no pós-pandemia.',
      'pergunta-partida': 'Como o ensino híbrido influencia o desempenho escolar em escolas públicas rurais?',
      tese: 'Este estudo defende que políticas integradas de conectividade demonstram impacto direto na equidade escolar.',
      'objetivo-geral': 'O presente estudo tem como objetivo geral analisar o impacto do ensino híbrido na aprendizagem.',
      'objetivo-especifico': 'Identificar barreiras tecnológicas em três escolas municipais.',
      hipotese: 'O aumento da conectividade reduz significativamente as taxas de reprovação no ensino básico.',
      justificativa: 'A relevância social e científica reside no benefício direto para gestores e alunos da rede pública.',
      delimitacao: 'O recorte espacial limita-se a duas escolas municipais entre 2022 e 2025, excluindo ensino privado.',
      'palavras-chave': 'Mobilidade; Educação; Desigualdade; Políticas públicas.',
      amostra: 'A amostra foi composta por N = 120 participantes selecionados entre estudantes e docentes.',
      instrumento: 'Aplicou-se um questionário estruturado em escala Likert de cinco pontos e guião de entrevista.',
      'procedimento-analise': 'Os dados qualitativos passaram por análise de conteúdo temática e os quantitativos por regressão no R.',
      etica: 'Todos os participantes assinaram termo de consentimento livre com garantia de anonimato e confidencialidade.',
      'criterios-inclusao': 'Foram incluídos artigos revisados por pares publicados em português ou inglês entre 2018 e 2025.',
      'criterios-exclusao': 'Foram excluídos estudos duplicados, resumos incompletos e publicações fora do período definido.',
      'resultado-chave': 'Os resultados evidenciam um aumento de 32% no engajamento dos estudantes após a intervenção.',
      'evidencia-dado': 'Conforme a Tabela 2 e a Figura 1, 68% dos respondentes relataram melhoria mensurável.',
      interpretacao: 'Esses dados corroboram autores anteriores e sugerem que a formação docente explica a diferença.',
      'resposta-pergunta': 'Em resposta à pergunta inicial, conclui-se que o ensino híbrido melhora o desempenho quando há suporte.',
      contribuicao: 'O trabalho oferece contribuição prática e teórica útil para gestores de políticas educacionais.',
      limitacoes: 'Como limitação destaca-se o tamanho da amostra; recomenda-se que estudos futuros ampliem o recorte.',
      recomendacao: 'Recomenda-se implementar planos municipais de formação docente e infraestrutura de rede nas escolas.',
    };

    const html = `
      <h1 data-semantic-role="resumo">Resumo</h1>
      <p data-semantic-role="palavras-chave">${sampleByRole['palavras-chave']}</p>
      <h1 data-semantic-role="introducao">Introdução</h1>
      ${[
        'contexto',
        'problema',
        'lacuna',
        'pergunta-partida',
        'tese',
        'objetivo-geral',
        'objetivo-especifico',
        'justificativa',
        'delimitacao',
      ]
        .map((r) => `<p data-semantic-role="${r}">${sampleByRole[r]}</p>`)
        .join('\n')}
      <p data-semantic-role="objetivo-especifico">Comparar o desempenho de turmas conectadas e não conectadas.</p>
      <h1 data-semantic-role="metodologia">Metodologia</h1>
      ${[
        'hipotese',
        'amostra',
        'instrumento',
        'procedimento-analise',
        'etica',
        'criterios-inclusao',
        'criterios-exclusao',
      ]
        .map((r) => `<p data-semantic-role="${r}">${sampleByRole[r]}</p>`)
        .join('\n')}
      <h1 data-semantic-role="resultados">Resultados</h1>
      <p data-semantic-role="resultado-chave">${sampleByRole['resultado-chave']}</p>
      <p data-semantic-role="evidencia-dado">${sampleByRole['evidencia-dado']}</p>
      <h1 data-semantic-role="discussao">Discussão</h1>
      <p data-semantic-role="interpretacao">${sampleByRole.interpretacao}</p>
      <h1 data-semantic-role="conclusao">Conclusão</h1>
      <p data-semantic-role="resposta-pergunta">${sampleByRole['resposta-pergunta']}</p>
      <p data-semantic-role="contribuicao">${sampleByRole.contribuicao}</p>
      <p data-semantic-role="limitacoes">${sampleByRole.limitacoes}</p>
      <p data-semantic-role="recomendacao">${sampleByRole.recomendacao}</p>
    `;

    const result = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: html,
      projectConfig: makeBaseConfig({ methodology: 'mista' }),
      citations: makeRefs(4),
    });

    for (const role of ITEM_SEMANTIC_ROLES) {
      const ev = result.allItems.find((i) => i.role === role);
      assert.ok(ev, `Missing Layer 1 evaluator for ${role}`);
      assert.equal(ev.source, 'explicit-text', `Expected explicit-text for ${role}`);
      assert.ok(ev.score >= 60, `Expected ${role} score >= 60, got ${ev.score}`);
    }
    assert.equal(result.taggedEntries.length, 6 + ITEM_SEMANTIC_ROLES.length + 1);
  });

  it('credits BOTH resultados and discussao when a heading is tagged resultados-discussao', () => {
    const html = `
      <h1 data-semantic-role="resultados-discussao">Análise Integrada</h1>
      <p>Os resultados evidenciam contrastes territoriais e corroboram a literatura recente (Harvey et al., 2022).</p>
    `;
    const result = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: html,
      projectConfig: makeBaseConfig(),
      citations: makeRefs(2),
      precedingHeading: 'Análise Integrada',
      precedingHeadingRole: 'resultados-discussao',
    });

    const resSec = result.sections.find((s) => s.role === 'resultados');
    const disSec = result.sections.find((s) => s.role === 'discussao');
    assert.equal(resSec?.presentInDoc, true);
    assert.equal(resSec?.origin, 'explicit');
    assert.equal(disSec?.presentInDoc, true);
    assert.equal(disSec?.origin, 'explicit');
  });

  it('parses list items without double-counting inner <p> and supports tagged <li data-semantic-role>', () => {
    const html = `
      <h1>Introdução</h1>
      <ul>
        <li data-semantic-role="objetivo-especifico"><p>Identificar barreiras de acesso em bairros periféricos.</p></li>
        <li><p data-semantic-role="objetivo-especifico">Comparar indicadores de mobilidade entre zonas urbanas.</p></li>
      </ul>
    `;
    const extracted = extractDocumentStructure(html);
    const listBlocks = extracted.blocks.filter((b) => b.kind === 'list_item');
    const pBlocks = extracted.blocks.filter((b) => b.kind === 'paragraph');
    assert.equal(listBlocks.length, 2);
    assert.equal(pBlocks.length, 0);
    assert.equal(extracted.taggedItemsCount, 2);
    assert.equal(extracted.sections[0].wordCount, 14);
  });

  it('counts narrative citations and avoids double-counting data-cite-key spans', async () => {
    const { countCitationsInHtml } = await import('./rigorousEvaluation');
    const html = `
      <p>
        Segundo Gehl (2013, p. 21), o espaço público importa.
        Estudos apontam assimetrias <span data-type="citation" data-cite-key="harvey2022">(Harvey et al., 2022)</span>
        e outros autores confirmam (Ascher, 2010).
      </p>
    `;
    assert.equal(countCitationsInHtml(html), 3);
  });

  it('accepts academic lead-in objective phrasing while flagging compreender as weak', () => {
    const cfg = makeBaseConfig();
    cfg.compass.generalObjective = 'O presente estudo tem como objetivo geral analisar a mobilidade urbana.';
    const okRes = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: '<h1>Introdução</h1><p data-semantic-role="objetivo-geral">O presente estudo tem como objetivo geral analisar a mobilidade urbana.</p>',
      projectConfig: cfg,
      citations: makeRefs(2),
    });
    assert.equal(
      okRes.allItems.find((i) => i.role === 'objetivo-geral')?.criteria.find((c) => c.id === 'measurable-verb')?.passed,
      true
    );

    const weakRes = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: '<h1>Introdução</h1><p data-semantic-role="objetivo-geral">Pretende-se compreender a mobilidade urbana nas cidades.</p>',
      projectConfig: cfg,
      citations: makeRefs(2),
    });
    assert.equal(
      weakRes.allItems.find((i) => i.role === 'objetivo-geral')?.criteria.find((c) => c.id === 'measurable-verb')?.passed,
      false
    );
  });

  it('applies typed RigorGate caps deterministically and responds to calibration presets and disabled gates', async () => {
    const { applyRigorPreset } = await import('./evaluationCalibration');
    const guiado = applyRigorPreset('guiado');
    const rigoroso = applyRigorPreset('rigoroso');
    const noGates = applyRigorPreset('padrao');
    noGates.gates = {
      volumeCap: false,
      missingSectionsCap: false,
      citationsCap: false,
      sectionCaps: false,
    };

    const resGuiado = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: SAMPLE_5_PARA_HTML,
      projectConfig: makeBaseConfig(),
      citations: makeRefs(3),
      calibration: guiado,
    });
    const resRigoroso = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: SAMPLE_5_PARA_HTML,
      projectConfig: makeBaseConfig(),
      citations: makeRefs(3),
      calibration: rigoroso,
    });
    const resNoGates = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: SAMPLE_5_PARA_HTML,
      projectConfig: makeBaseConfig(),
      citations: makeRefs(3),
      calibration: noGates,
    });

    assert.ok(resGuiado.manuscriptScore > resRigoroso.manuscriptScore);
    assert.ok(resNoGates.globalGates.length === 0);
    assert.ok(resNoGates.manuscriptScore >= resRigoroso.manuscriptScore);
    assert.ok(resRigoroso.globalGates.every((g) => typeof g.cap === 'number' && g.cap > 0));
  });

  it('uses dedicated subsection headings (sec-objetivos) as fallback text source', () => {
    const html = `
      <h1 data-semantic-role="introducao">Introdução</h1>
      <p>Contextualização inicial da pesquisa urbana.</p>
      <h2 data-semantic-role="sec-objetivos">Metas da Investigação</h2>
      <p>Analisar como a mobilidade urbana afeta a desigualdade socioespacial.</p>
      <ul><li><p>Identificar entraves de transporte coletivo.</p></li><li><p>Comparar indicadores de acessibilidade.</p></li></ul>
    `;
    const result = evaluateDocumentRigorously({
      locale: 'pt',
      docHtml: html,
      projectConfig: makeBaseConfig(),
      citations: makeRefs(2),
    });
    const genObj = result.allItems.find((i) => i.role === 'objetivo-geral');
    assert.equal(genObj?.source, 'subsection-fallback');
    assert.ok((genObj?.score || 0) >= 60);
  });
});
