import type {
  BrainstormCategory,
  ConnectorGroup,
  DocumentMeta,
  SchemeDefinition,
  SchemeId,
  TemplateDefinition,
  TwentyQQuestion,
  TwentyQTargetId,
  WritingStyleId,
} from '../types/editor';

export const FIXED_TAGS: string[] = [
  'Tecnologia',
  'Educação',
  'Sociedade',
  'Cultura',
  'Economia',
  'Política',
  'Meio Ambiente',
  'Saúde',
  'Ciência',
  'Design',
  'História',
  'Filosofia',
  'Literatura',
  'Comunicação',
  'Trabalho',
  'Direitos Humanos',
  'Urbanismo',
  'Ética',
  'Inovação',
  'Arte',
  'Geopolítica',
  'Opinião',
];

export const CATEGORIES: string[] = [
  'Dissertação',
  'Tecnologia',
  'Sociedade',
  'Educação',
  'Cultura',
  'Opinião',
  'Tutorial',
  'Geral',
];

export const DEFAULT_META = (): DocumentMeta => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return {
    layout: 'post',
    title: 'Mobilidade e coesão nas metrópoles',
    subtitle: 'Monografia sobre planeamento urbano, transporte coletivo e desigualdade socioespacial',
    date: dateStr,
    image: '',
    caption: '',
    tags: ['Urbanismo', 'Mobilidade Urbana', 'Políticas Públicas'],
    comments: true,
    author: '',
    author_bio: '',
    category: 'Monografia',
    output: 'free',
    mode: 'monografia',
  };
};

export const INITIAL_SAMPLE_HTML = `<h1>Mobilidade e coesão nas metrópoles</h1>
<h2>1. Introdução</h2>
<p>É evidente que as grandes metrópoles oferecem oportunidades profissionais ímpares, porém enfrentam entraves na mobilidade e na coesão territorial, pois os deslocamentos tornaram-se lentos, a desigualdade socioespacial acentua o contraste entre o centro e a periferia e, além do mais, o ritmo acelerado dificulta vínculos humanos duradouros <span data-type="citation" data-cite-key="ascher2010" data-mode="parenthetical" data-locator="">(Ascher, 2010)</span>.</p>
<h2>2. Enquadramento Teórico</h2>
<p>Em primeiro lugar, constatamos que o congestionamento contínuo das vias públicas compromete a qualidade da vida urbana. Segundo <span data-type="citation" data-cite-key="gehl2013" data-mode="narrative" data-locator="p. 21">Gehl (2013, p. 21)</span>, "a cidade viva exige prioridade efetiva para os deslocamentos ativos e para os espaços públicos de encontro", reforçando a necessidade de planeamento centrado nas pessoas.</p>
<h2>3. Metodologia</h2>
<p>Além disso, esta monografia adota uma revisão bibliográfica comparativa sobre infraestruturas de transporte coletivo e equipamentos urbanos em áreas centrais e periféricas, analisando indicadores de acessibilidade e segregação territorial descritos na literatura contemporânea <span data-type="citation" data-cite-key="harvey2014" data-mode="parenthetical" data-locator="">(Harvey et al., 2022)</span>.</p>
<h2>4. Apresentação e Discussão dos Resultados</h2>
<p>Outro fator relevante reside no nítido contraste entre regiões centrais equipadas e bairros periféricos com carência de saneamento, transporte e convívio comunitário <span data-type="citation" data-cite-key="harvey2014" data-mode="parenthetical" data-locator="p. 54">(Harvey et al., 2022, p. 54)</span>. Essa assimetria demonstra que o crescimento desordenado das cidades agrava o isolamento social mesmo em meio às multidões.</p>
<h2>5. Conclusão</h2>
<p>Em virtude dos fatos mencionados, verificamos que tornar as cidades mais humanas exige planeamento integrado de mobilidade e políticas públicas consistentes. Conclui-se que investimentos contínuos em transporte coletivo, habitação e espaços de convivência reduzem a desigualdade urbana e promovem metrópoles mais justas para as próximas gerações.</p>
<h2>Referências</h2>`;

export const ARTICLE_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'blank',
    name: 'Em branco',
    nameEn: 'Blank Document',
    description: 'Folha limpa para começar do zero.',
    descriptionEn: 'Clean sheet to start writing from scratch.',
    category: 'Geral',
    categoryEn: 'General',
    workMode: 'livre',
    html: '<h1>Título do artigo</h1><p>Comece aqui a sua composição...</p>',
  },
  {
    id: 'ensaio',
    name: 'Ensaio Dissertativo (3 Argumentos)',
    nameEn: 'Argumentative Essay (3 Arguments)',
    description: 'Esquema clássico com Introdução (Tema + 3 argumentos), Desenvolvimento e Conclusão.',
    descriptionEn: 'Classic essay layout with Introduction (Thesis + 3 arguments), Body, and Conclusion.',
    category: 'Dissertação',
    categoryEn: 'Essay',
    workMode: 'web',
    html: `<h1>Título curto sem verbo</h1>
<p>[Apresentação do TEMA como oração completa], pois [argumento 1], [argumento 2] e, além do mais, [argumento 3].</p>
<h2>Desenvolvimento do primeiro argumento</h2>
<p>Em primeiro lugar, analisamos como [desenvolver argumento 1 com exemplos de domínio público].</p>
<h2>Desenvolvimento do segundo argumento</h2>
<p>Além disso, verificamos que [desenvolver argumento 2 mantendo linguagem formal e impessoal].</p>
<h2>Desenvolvimento do terceiro argumento</h2>
<p>Outra preocupação constante refere-se a [desenvolver argumento 3 com clareza e coesão].</p>
<h2>Conclusão</h2>
<p>Em virtude dos fatos mencionados, reafirmamos que [retomada do tema]. É necessário, portanto, que [observação final e perspetiva construtiva].</p>`,
  },
  {
    id: 'tutorial',
    name: 'Tutorial Prático',
    nameEn: 'Hands-on Tutorial',
    description: 'Guia passo a passo com pré-requisitos, etapas numeradas e verificação final.',
    descriptionEn: 'Step-by-step guide with prerequisites, numbered stages, and final check.',
    category: 'Tutorial',
    categoryEn: 'Tutorial',
    workMode: 'web',
    html: `<h1>Como executar [objetivo do tutorial]</h1>
<p>Neste guia prático, apresentamos o percurso completo para configurar e validar cada etapa com segurança.</p>
<h2>Pré-requisitos</h2>
<ul><li>Requisito técnico ou conceitual 1</li><li>Requisito técnico ou conceitual 2</li></ul>
<h2>Passo 1 — Preparação</h2>
<p>Descreva a primeira ação concreta e o resultado esperado.</p>
<h2>Passo 2 — Execução</h2>
<p>Detalhe os comandos, escolhas ou ajustes principais.</p>
<h2>Verificação final</h2>
<p>Por fim, confirme os critérios de sucesso e os próximos passos recomendados.</p>`,
  },
  {
    id: 'recensao',
    name: 'Recensão Crítica',
    nameEn: 'Critical Book / Study Review',
    description: 'Análise equilibrada de obra, livro ou estudo com contextualização e apreciação.',
    descriptionEn: 'Balanced review of a book, work, or study with context, strengths, and critique.',
    category: 'Cultura',
    categoryEn: 'Review',
    workMode: 'web',
    html: `<h1>Análise crítica de [Nome da Obra]</h1>
<p>Publicada originalmente por [Autor], a obra examina com profundidade questões centrais sobre [assunto].</p>
<h2>Síntese dos argumentos centrais</h2>
<p>Ao longo dos capítulos iniciais, destacam-se as seguintes teses e evidências apresentadas.</p>
<h2>Pontos fortes e limitações</h2>
<p>Por um lado, a clareza expositiva fortalece a leitura; por outro, certas premissas merecem ponderação adicional.</p>
<h2>Conclusão</h2>
<p>Em síntese, trata-se de uma leitura recomendada para quem procura compreender o tema sob múltiplos ângulos.</p>`,
  },
  {
    id: 'informativo',
    name: 'Artigo Informativo (Pirâmide Invertida)',
    nameEn: 'Informative Article (Inverted Pyramid)',
    description: 'Lead jornalístico no topo com factos essenciais em ordem decrescente de relevância.',
    descriptionEn: 'Journalistic lead at the top with essential facts ordered by decreasing significance.',
    category: 'Sociedade',
    categoryEn: 'Journalism',
    workMode: 'web',
    html: `<h1>Panorama atual sobre [Assunto]</h1>
<p>Em [local/contexto], [facto principal: o quê, quem e por quê] passou a redefinir o debate público em torno deste tema.</p>
<h2>Dados essenciais e impacto imediato</h2>
<p>De acordo com registos recentes, os efeitos mais urgentes concentram-se nos indicadores de acesso, custo e qualidade.</p>
<h2>Contexto e antecedentes</h2>
<p>Para compreender o cenário atual, convém observar os marcos históricos e institucionais que antecederam esta mudança.</p>
<h2>Perspetivas e próximos passos</h2>
<p>Dessa forma, o acompanhamento contínuo das medidas adotadas determinará os resultados nos próximos anos.</p>`,
  },
  {
    id: 'scqa',
    name: 'Análise Executiva (SCQA — Barbara Minto)',
    nameEn: 'Executive Analysis (SCQA — Barbara Minto)',
    description: 'Situação consensual, Complicação, Questão central e Resposta estruturada.',
    descriptionEn: 'Situation, Complication, Central Question, and Structured Answer.',
    category: 'Economia',
    categoryEn: 'Strategy',
    workMode: 'web',
    html: `<h1>Respostas estratégicas para [Tema]</h1>
<p>Atualmente, [Situação consensual reconhecida pelo leitor]. Entretanto, [Complicação que rompe o equilíbrio], o que levanta uma questão central: [Questão]?</p>
<h2>Resposta principal (Tese)</h2>
<p>Para responder a esse desafio, entendemos que [Resposta/Tese direta com critério claro].</p>
<h2>Pilares de sustentação</h2>
<p>Em primeiro lugar, essa diretriz apoia-se em [evidência ou razão 1]. Além disso, verifica-se que [evidência ou razão 2].</p>
<h2>Encaminhamento prático</h2>
<p>Sendo assim, a execução coordenada destas medidas permite converter a complicação inicial em ganho sustentável.</p>`,
  },
  {
    id: 'toulmin',
    name: 'Argumentação Toulmin (Com Refutação)',
    nameEn: 'Toulmin Argument (With Rebuttal)',
    description: 'Alegação, Evidências, Garantia lógica e Refutação antecipada de objeções.',
    descriptionEn: 'Claim, Evidence, Warrant, and Preemptive Rebuttal of counterarguments.',
    category: 'Dissertação',
    categoryEn: 'Argumentation',
    workMode: 'web',
    html: `<h1>Fundamentos sobre [Tema em debate]</h1>
<p>Defendemos que [Alegação principal], na maioria dos contextos verificáveis, desde que asseguradas condições institucionais adequadas.</p>
<h2>Evidências e dados de apoio</h2>
<p>Como se observa em levantamentos públicos recentes, [Dados e factos concretos que sustentam a alegação].</p>
<h2>Princípio lógico (Garantia)</h2>
<p>Tal relação justifica-se porque [Princípio ou regra geral que liga os dados à conclusão].</p>
<h2>Antecipação de objeções e refutação</h2>
<p>Críticos podem alegar que [Objeção previsível]. Contudo, essa ressalva não invalida a tese, uma vez que [Refutação ponderada].</p>
<h2>Conclusão qualificada</h2>
<p>Dado o exposto, conclui-se que a proposta mantém validade sólida perante as evidências atuais.</p>`,
  },
  {
    id: 'problema-solucao',
    name: 'Problema → Causa → Solução (Monroe)',
    nameEn: 'Problem → Cause → Solution (Monroe)',
    description: 'Diagnóstico do problema, raízes estruturais, proposta viável e projeção futura.',
    descriptionEn: 'Problem diagnosis, structural root causes, actionable proposal, and outlook.',
    category: 'Sociedade',
    categoryEn: 'Policy / Essay',
    workMode: 'web',
    html: `<h1>Caminhos para enfrentar [Problema]</h1>
<p>Torna-se inadiável enfrentar o agravamento de [Problema], cujos reflexos atingem diretamente a coesão social.</p>
<h2>Raízes estruturais do impasse</h2>
<p>Ao examinarmos as causas desse quadro, identificamos que a persistência do problema decorre de lacunas administrativas e financeiras acumuladas.</p>
<h2>Proposta de intervenção e viabilidade</h2>
<p>Para reverter esse cenário, impõe-se que [Agente] execute [Meio concreto], a fim de garantir [Finalidade mensurável].</p>
<h2>Projeção e conclusão</h2>
<p>Dessa forma, enquanto a inércia perpetua custos elevados, a implementação gradual destas medidas assegura resultados duradouros.</p>`,
  },
];

export const DISSERTATION_SCHEMES: SchemeDefinition[] = [
  {
    id: 'esquema-1',
    number: 'Esquema nº 1',
    chapter: 'Cap. VIII — Estrutura Clássica',
    title: 'Três Argumentos ("Por quê?")',
    whenToUse: 'O modelo mais versátil: adequado para qualquer tema onde possa formular uma tese e justificá-la com 2 ou 3 respostas à pergunta "POR QUÊ?".',
    structure: [
      'Título: expressão curta, vaga referência ao assunto, sem verbo nem aspas',
      '1º parágrafo (Introdução): TEMA + pois + Arg. 1 + Arg. 2 + além do mais + Arg. 3',
      '2º parágrafo (Desenvolvimento): Desenvolvimento do Argumento 1 com exemplo público',
      '3º parágrafo (Desenvolvimento): Além disso + Desenvolvimento do Argumento 2',
      '4º parágrafo (Desenvolvimento): Outra questão relevante + Desenvolvimento do Argumento 3',
      '5º parágrafo (Conclusão): Expressão inicial + Reafirmação do TEMA + Observação final',
    ],
    fields: [
      { key: 'title', label: 'Título (curto, sem verbo)', placeholder: 'Ex.: Os desafios da educação contemporânea' },
      { key: 'tema', label: 'TEMA (oração afirmativa com verbo)', placeholder: 'Ex.: O sistema de ensino enfrenta dificuldades estruturais que comprometem a formação dos jovens.' },
      { key: 'arg1', label: 'Argumento 1 (Por quê? #1)', placeholder: 'Ex.: faltam investimentos contínuos na valorização docente' },
      { key: 'arg2', label: 'Argumento 2 (Por quê? #2)', placeholder: 'Ex.: a infraestrutura escolar apresenta desigualdades regionais acentuadas' },
      { key: 'arg3', label: 'Argumento 3 (Por quê? #3)', placeholder: 'Ex.: o currículo muitas vezes distancia-se da realidade prática dos estudantes' },
      { key: 'obsFinal', label: 'Observação final (expectativa)', placeholder: 'Ex.: Esperamos que políticas consistentes assegurem ensino de qualidade a toda a população.' },
    ],
  },
  {
    id: 'esquema-2',
    number: 'Esquema nº 2',
    chapter: 'Cap. IX — Causa e Consequência',
    title: 'Relações de Causa e Consequência',
    whenToUse: 'Ideal quando o tema descreve um fenómeno ou problema claro do qual se identificam facilmente a origem ("Por quê?") e o desdobramento ("O que acontece em razão disso?").',
    structure: [
      'Título: referência concisa ao fenómeno',
      '1º parágrafo (Introdução): Apresentação do TEMA com ligeira ampliação',
      '2º parágrafo (Desenvolvimento): Causa principal com explicações adicionais',
      '3º parágrafo (Desenvolvimento): Em consequência disso + Consequência com explicações adicionais',
      '4º parágrafo (Conclusão): Expressão inicial + Reafirmação do TEMA + Observação final',
    ],
    fields: [
      { key: 'title', label: 'Título', placeholder: 'Ex.: O problema das correntes migratórias' },
      { key: 'tema', label: 'TEMA (situação central)', placeholder: 'Ex.: Observa-se um grande deslocamento populacional do campo em direção aos centros urbanos.' },
      { key: 'causa', label: 'Causa (Por quê?)', placeholder: 'Ex.: A zona rural enfrenta carência de infraestrutura, secas prolongadas e falta de incentivo agrário.' },
      { key: 'consequencia', label: 'Consequência (O que acontece em razão disso?)', placeholder: 'Ex.: As metrópoles tornam-se incapazes de absorver esse contingente com moradia e emprego dignos.' },
      { key: 'obsFinal', label: 'Observação final', placeholder: 'Ex.: Fazem-se necessárias medidas que fixem o trabalhador no campo e equilibrem o desenvolvimento regional.' },
    ],
  },
  {
    id: 'esquema-3',
    number: 'Esquema nº 3',
    chapter: 'Cap. X — Temas Polêmicos',
    title: 'Aspectos Favoráveis e Contrários',
    whenToUse: 'Para temas controversos que dividem opiniões. Analisa ambos os lados com imparcialidade antes de apresentar um posicionamento ponderado na conclusão.',
    structure: [
      'Título: neutro e sintético',
      '1º parágrafo (Introdução): Apresentação do TEMA polêmico (pode ser em forma de pergunta)',
      '2º parágrafo (Desenvolvimento): Análise dos aspectos favoráveis',
      '3º parágrafo (Desenvolvimento): Outros, porém... (Análise dos aspectos contrários)',
      '4º parágrafo (Conclusão): Expressão inicial + Posicionamento pessoal ponderado + Observação final',
    ],
    fields: [
      { key: 'title', label: 'Título', placeholder: 'Ex.: A mecanização no campo' },
      { key: 'tema', label: 'TEMA polêmico', placeholder: 'Ex.: Muito se debate sobre o avanço acelerado da automação e mecanização nos processos produtivos.' },
      { key: 'favoraveis', label: 'Aspectos favoráveis', placeholder: 'Ex.: Os defensores argumentam que a tecnologia eleva a produtividade, reduz desperdícios e fortalece a competitividade.' },
      { key: 'contrarios', label: 'Aspectos contrários', placeholder: 'Ex.: Outros, porém, alertam para a substituição acelerada da mão de obra e o aumento do desemprego estrutural.' },
      { key: 'posicao', label: 'Posicionamento na Conclusão', placeholder: 'Ex.: Entendemos que a modernização é inevitável, desde que acompanhada de programas de requalificação profissional.' },
    ],
  },
  {
    id: 'esquema-4',
    number: 'Esquema nº 4',
    chapter: 'Cap. XI — Perspetiva Temporal',
    title: 'Retrospectiva Histórica',
    whenToUse: 'Quando o assunto permite acompanhar a sua evolução ao longo do tempo — comparando uma época mais distante com a época próxima e os dias atuais.',
    structure: [
      'Título: expressivo quanto à evolução temporal',
      '1º parágrafo (Introdução): Estabelecimento do TEMA no contexto atual',
      '2º parágrafo (Desenvolvimento): Retrospectiva histórica (época mais distante)',
      '3º parágrafo (Desenvolvimento): Retrospectiva histórica (época mais próxima e atual)',
      '4º parágrafo (Conclusão): Expressão inicial + Retomada do TEMA sob perspetiva histórica',
    ],
    fields: [
      { key: 'title', label: 'Título', placeholder: 'Ex.: Num piscar de olhos' },
      { key: 'tema', label: 'TEMA', placeholder: 'Ex.: É indiscutível o avanço alcançado pelos meios de comunicação ao longo dos últimos séculos.' },
      { key: 'distante', label: 'Época mais distante', placeholder: 'Ex.: Em tempos passados, as mensagens dependiam de longas viagens marítimas ou terrestres e levavam meses.' },
      { key: 'proxima', label: 'Época mais próxima e atual', placeholder: 'Ex.: Nos séculos XX e XXI, o telégrafo, o rádio, a televisão e as redes digitais interligaram o planeta instantaneamente.' },
      { key: 'obsFinal', label: 'Retomada histórica final', placeholder: 'Ex.: Dessa forma, compreendemos que a evolução comunicacional transformou a própria noção de cidadania global.' },
    ],
  },
  {
    id: 'esquema-5-v1',
    number: 'Esquema nº 5 (Variação 1)',
    chapter: 'Cap. XII — Localização Espacial',
    title: 'Regiões em Parágrafos Separados',
    whenToUse: 'Para temas com contraste geográfico entre duas áreas (ex.: Norte/Sul, Centro/Periferia, Ocidente/Oriente), dedicando um parágrafo a cada região.',
    structure: [
      'Título: referência aos polos geográficos',
      '1º parágrafo (Introdução): Estabelecimento do TEMA espacial',
      '2º parágrafo (Desenvolvimento): Análise da Região / Área Geográfica 1',
      '3º parágrafo (Desenvolvimento): Por outro lado + Análise da Região / Área Geográfica 2',
      '4º parágrafo (Conclusão): Expressão inicial + Retomada comparativa + Observação final',
    ],
    fields: [
      { key: 'title', label: 'Título', placeholder: 'Ex.: Contrastes regionais no território nacional' },
      { key: 'tema', label: 'TEMA espacial', placeholder: 'Ex.: Comenta-se com frequência o acentuado contraste socioeconómico entre distintas regiões geográficas do país.' },
      { key: 'area1', label: 'Área Geográfica 1', placeholder: 'Ex.: Uma das regiões enfrenta instabilidade climática, menor industrialização e dependência de setores primários.' },
      { key: 'area2', label: 'Área Geográfica 2', placeholder: 'Ex.: Por outro lado, outra área concentra polos industriais, infraestrutura consolidada e maior oferta de serviços.' },
      { key: 'obsFinal', label: 'Conclusão comparativa', placeholder: 'Ex.: Pela observação desses aspetos, torna-se urgente promover investimentos descentralizados para reduzir desigualdades.' },
    ],
  },
  {
    id: 'esquema-5-v2',
    number: 'Esquema nº 5 (Variação 2)',
    chapter: 'Cap. XII — Localização Espacial',
    title: 'Análise Comparativa por Aspetos',
    whenToUse: 'Alternativa do Esquema nº 5: em vez de separar por região, compara as duas áreas em cada parágrafo segundo um critério (ex.: clima num parágrafo, economia no seguinte).',
    structure: [
      'Título: referência aos polos comparados',
      '1º parágrafo (Introdução): Estabelecimento do TEMA',
      '2º parágrafo (Desenvolvimento): Comparação Região 1 vs. Região 2 quanto ao Aspeto A',
      '3º parágrafo (Desenvolvimento): Comparação Região 1 vs. Região 2 quanto ao Aspeto B',
      '4º parágrafo (Conclusão): Expressão inicial + Retomada do TEMA espacial',
    ],
    fields: [
      { key: 'title', label: 'Título', placeholder: 'Ex.: Duas realidades sob o mesmo mapa' },
      { key: 'tema', label: 'TEMA espacial', placeholder: 'Ex.: Nota-se um contraste persistente entre duas regiões que evoluíram em ritmos históricos distintos.' },
      { key: 'aspetoA', label: 'Aspeto A (Comparação entre Área 1 e Área 2)', placeholder: 'Ex.: Quanto às condições físicas e de infraestrutura, enquanto a primeira área enfrenta escassez hídrica...' },
      { key: 'aspetoB', label: 'Aspeto B (Comparação socioeconómica)', placeholder: 'Ex.: Na esfera socioeconómica, em contrapartida, a segunda região concentra centros financeiros e industriais...' },
      { key: 'obsFinal', label: 'Conclusão', placeholder: 'Ex.: Em vista do que foi observado, políticas integradoras são essenciais para assegurar condições dignas em todo o território.' },
    ],
  },
  {
    id: 'esquema-6',
    number: 'Esquema nº 6',
    chapter: 'Cap. XIII — Predominância Crítica',
    title: 'Dissertação Crítica com Eufemismo',
    whenToUse: 'Para temas que exigem crítica social, política ou ética profunda. Substitui a revolta grosseira por factos de domínio público, eufemismo e análise incisiva.',
    structure: [
      'Título: sugestivo e incisivo',
      '1º parágrafo (Introdução): Estabelecimento do TEMA (perplexidade comedida diante da situação)',
      '2º parágrafo (Desenvolvimento): Referência a factos históricos ou de domínio público',
      '3º parágrafo (Desenvolvimento): Comentários críticos com rigor lógico e eufemismo',
      '4º parágrafo (Conclusão): Considerações finais (observação crítica + expectativa)',
    ],
    fields: [
      { key: 'title', label: 'Título sugestivo', placeholder: 'Ex.: A distância entre a riqueza e a dignidade' },
      { key: 'tema', label: 'TEMA (perplexidade diante da situação)', placeholder: 'Ex.: Torna-se difícil compreender como um país dotado de vastas riquezas ainda convive com bolsões de extrema carência.' },
      { key: 'fatos', label: 'Factos de conhecimento público', placeholder: 'Ex.: Relatórios oficiais e noticiários registam recorrentemente lacunas no acesso à saúde, saneamento e renda básica.' },
      { key: 'critica', label: 'Comentários críticos (com comedimento)', placeholder: 'Ex.: Tal contraste revela escolhas administrativas que, por vezes, priorizam interesses imediatos em detrimento do bem comum.' },
      { key: 'obsFinal', label: 'Expectativa crítica final', placeholder: 'Ex.: Resta saber por quanto tempo a sociedade adiará reformas que garantam justiça efetiva a todos os cidadãos.' },
    ],
  },
  {
    id: 'piramide-invertida',
    number: 'Esquema Público nº 7',
    chapter: 'Jornalismo & Síntese — Pirâmide Invertida',
    title: 'Pirâmide Invertida (Conclusão Primeiro)',
    whenToUse: 'Padrão clássico do jornalismo e textos informativos: entrega a conclusão e os factos principais (O quê, Quem, Onde, Por quê) logo no topo, descendo para detalhes e contexto.',
    structure: [
      'Título: informativo, claro e objetivo',
      '1º parágrafo (Lead): Facto central ou conclusão principal respondendo ao essencial',
      '2º parágrafo (Corpo): Dados, evidências e citações de maior relevância',
      '3º parágrafo (Contexto): Antecedentes históricos ou explicações complementares',
      '4º parágrafo (Fecho): Implicações práticas e acompanhamento futuro',
    ],
    fields: [
      { key: 'title', label: 'Título informativo', placeholder: 'Ex.: Nova rede ferroviária reduz tempo de viagem entre regiões' },
      { key: 'lead', label: 'Lead (facto principal / quem / o quê / impacto)', placeholder: 'Ex.: A ampliação do transporte ferroviário metropolitano reduziu em 35% o tempo médio de deslocamento diário no último trimestre.' },
      { key: 'detalhes', label: 'Dados e detalhes essenciais', placeholder: 'Ex.: Levantamentos operacionais indicam aumento na procura diária e queda mensurável nas emissões poluentes nas vias principais.' },
      { key: 'contexto', label: 'Contexto e antecedentes', placeholder: 'Ex.: O projeto retoma planos adiados há duas décadas devido à priorização histórica do transporte rodoviário individual.' },
      { key: 'fecho', label: 'Projeção prática', placeholder: 'Ex.: A expansão para novos ramais dependerá agora da manutenção orçamental nos próximos exercícios.' },
    ],
  },
  {
    id: 'scqa',
    number: 'Esquema Público nº 8',
    chapter: 'Análise Estratégica — Barbara Minto (SCQA)',
    title: 'Método SCQA (Situação · Complicação · Questão · Resposta)',
    whenToUse: 'Consagrado na escrita analítica e executiva (Princípio da Pirâmide de Minto). Cria tensão narrativa imediata a partir de uma realidade conhecida antes de apresentar a resposta.',
    structure: [
      'Título: orientação estratégica ou analítica',
      '1º parágrafo (S + C + Q): Situação consensual + Complicação que muda o cenário + Questão central',
      '2º parágrafo (R — Resposta): Tese ou recomendação direta que responde à questão',
      '3º parágrafo (Sustentação): Evidências e pilares lógicos que comprovam a resposta',
      '4º parágrafo (Fecho): Próximos passos e critério de sucesso',
    ],
    fields: [
      { key: 'title', label: 'Título analítico', placeholder: 'Ex.: Reorganização do ensino técnico diante da automação' },
      { key: 'situacao', label: 'Situação (facto consensual inicial)', placeholder: 'Ex.: Durante décadas, a formação académica tradicional garantiu inserção estável no mercado de trabalho.' },
      { key: 'complicacao', label: 'Complicação (rutura ou problema novo)', placeholder: 'Ex.: Contudo, a rápida automação de tarefas tornou muitos currículos obsoletos em poucos anos.' },
      { key: 'questao', label: 'Questão central (pergunta implícita ou explícita)', placeholder: 'Ex.: Como alinhar a escola às competências digitais sem abandonar a formação humanística?' },
      { key: 'resposta', label: 'Resposta / Tese com evidências', placeholder: 'Ex.: A solução passa pela integração entre currículo básico sólido, laboratórios práticos e atualização docente contínua.' },
    ],
  },
  {
    id: 'toulmin',
    number: 'Esquema Público nº 9',
    chapter: 'Retórica & Lógica — Modelo de Stephen Toulmin',
    title: 'Argumentação Toulmin (Com Garantia & Refutação)',
    whenToUse: 'Referência académica e jurídica para argumentos blindados contra críticas: explicita tese, dados, princípio lógico (garantia) e refuta objeções previsíveis.',
    structure: [
      'Título: recorte argumentativo claro',
      '1º parágrafo (Alegação + Qualificador): Tese com escopo realista (sem absolutismos)',
      '2º parágrafo (Dados + Garantia): Evidências concretas ligadas ao princípio lógico geral',
      '3º parágrafo (Objeção & Refutação): Antecipação do melhor contra-argumento e resposta fundamentada',
      '4º parágrafo (Conclusão): Síntese qualificada da validade da tese',
    ],
    fields: [
      { key: 'title', label: 'Título', placeholder: 'Ex.: O impacto da jornada laboral flexível na produtividade' },
      { key: 'alegacao', label: 'Alegação qualificada (tese com escopo)', placeholder: 'Ex.: Na maioria dos setores baseados em conhecimento, modelos híbridos bem geridos elevam a retenção de talentos sem perda produtiva.' },
      { key: 'dados', label: 'Dados / Evidências públicas', placeholder: 'Ex.: Pesquisas setoriais recentes registam menor rotatividade e redução de custos operacionais em empresas com metas claras.' },
      { key: 'garantia', label: 'Garantia lógica (por que os dados provam a tese)', placeholder: 'Ex.: Isso ocorre porque a autonomia orientada por resultados reduz o desgaste com deslocamentos e favorece o foco.' },
      { key: 'refutacao', label: 'Objeção previsível e refutação', placeholder: 'Ex.: Embora críticos temam perda de coesão de equipa, encontros presenciais periódicos preservam a cultura colaborativa.' },
    ],
  },
  {
    id: 'problema-solucao',
    number: 'Esquema Público nº 10',
    chapter: 'Oratória & Proposição — Sequência de Monroe',
    title: 'Problema → Causa → Solução → Viabilidade',
    whenToUse: 'Derivado da Sequência Motivada de Alan Monroe e de ensaios propositivos: conduz o leitor da urgência do problema às suas raízes e a uma proposta concreta com agente e efeito.',
    structure: [
      'Título: foco no desafio e na saída',
      '1º parágrafo (Atenção & Problema): Diagnóstico claro da gravidade do problema',
      '2º parágrafo (Necessidade & Causa): Origens que mantêm o impasse ativo',
      '3º parágrafo (Satisfação — Solução): Agente + Ação/Meio + Finalidade prática',
      '4º parágrafo (Visualização & Ação): Contraste entre agir vs. não agir e encaminhamento final',
    ],
    fields: [
      { key: 'title', label: 'Título propositivo', placeholder: 'Ex.: Superação do analfabetismo funcional na rede básica' },
      { key: 'problema', label: 'Diagnóstico do problema e urgência', placeholder: 'Ex.: Milhares de jovens concluem o ensino básico com dificuldades graves de interpretação textual.' },
      { key: 'causa', label: 'Raízes do problema', placeholder: 'Ex.: Essa lacuna reflete turmas superlotadas, carência de bibliotecas ativas e formação continuada insuficiente.' },
      { key: 'solucao', label: 'Proposta (Quem deve fazer o quê e para quê)', placeholder: 'Ex.: Cabe às secretarias municipais instituir tutorias de leitura e equipar bibliotecas escolares com mediadores dedicados.' },
      { key: 'viabilidade', label: 'Visualização de resultado e mitigação', placeholder: 'Ex.: Assim, ao contrário da repetição do fracasso escolar, assegura-se autonomia leitora e cidadania plena.' },
    ],
  },
  {
    id: 'dialetica',
    number: 'Esquema Público nº 11',
    chapter: 'Ensaio Filosófico — Estrutura Dialética',
    title: 'Dialética (Tese → Antítese → Síntese)',
    whenToUse: 'Modelo clássico da filosofia e ensaística: parte de uma visão inicial (Tese), confronta-a com a sua negação ou limite real (Antítese) e alcança uma integração superior (Síntese).',
    structure: [
      'Título: tensão conceitual sintética',
      '1º parágrafo (Contextualização): Apresentação do tema e da tensão conceitual',
      '2º parágrafo (Tese): Formulação forte da primeira perspetiva ou modelo vigente',
      '3º parágrafo (Antítese): Confronto com contradições, evidências opostas ou limites',
      '4º parágrafo (Síntese): Superação integradora que retém o válido de ambos os polos',
    ],
    fields: [
      { key: 'title', label: 'Título', placeholder: 'Ex.: Entre a eficiência técnica e a autonomia humana' },
      { key: 'tema', label: 'Tensão inicial do ensaio', placeholder: 'Ex.: O avanço dos sistemas algorítmicos reacende o debate entre otimização técnica e decisão humana.' },
      { key: 'tese', label: 'Tese (primeira perspetiva)', placeholder: 'Ex.: Numa primeira leitura, sistemas automatizados reduzem falhas operacionais e ampliam a escala de análise.' },
      { key: 'antitese', label: 'Antítese (limite ou contradição)', placeholder: 'Ex.: Por outro lado, delegar decisões sensíveis a modelos opacos reproduz vieses históricos e dilui responsabilidades.' },
      { key: 'sintese', label: 'Síntese superadora', placeholder: 'Ex.: Portanto, o caminho fecundo não opõe técnica e ética, mas submete a automação à auditoria humana transparente.' },
    ],
  },
  {
    id: 'tutorial',
    number: 'Esquema Público nº 12',
    chapter: 'Documentação Técnica — Guia Prático',
    title: 'Tutorial Passo a Passo',
    whenToUse: 'Para ensinar o leitor a executar uma tarefa, método ou processo técnico com pré-requisitos claros, passos ordenados e critério de verificação.',
    structure: [
      'Título: orientado ao resultado ("Como...")',
      '1º parágrafo (Objetivo): O que o leitor alcançará e pré-requisitos iniciais',
      '2º parágrafo (Passo 1 — Preparação): Configuração inicial ou base necessária',
      '3º parágrafo (Passo 2 — Execução): Procedimento principal com detalhes concretos',
      '4º parágrafo (Verificação final): Como validar que o objetivo foi atingido',
    ],
    fields: [
      { key: 'title', label: 'Título (ex.: Como organizar...)', placeholder: 'Ex.: Como estruturar uma revisão bibliográfica rigorosa' },
      { key: 'objetivo', label: 'Objetivo e pré-requisitos', placeholder: 'Ex.: Neste guia prático, organizamos o fluxo completo para selecionar, fichar e sintetizar fontes fiáveis.' },
      { key: 'passo1', label: 'Passo 1 — Preparação', placeholder: 'Ex.: Comece delimitando a pergunta de pesquisa e os descritores de busca em bases reconhecidas.' },
      { key: 'passo2', label: 'Passo 2 — Execução', placeholder: 'Ex.: Registe cada fonte por tese, metodologia e limitações antes de redigir os blocos temáticos.' },
      { key: 'verificacao', label: 'Verificação final', placeholder: 'Ex.: Por fim, confirme se cada argumento do texto está amparado por referência verificável.' },
    ],
  },
  {
    id: 'recensao',
    number: 'Esquema Público nº 13',
    chapter: 'Crítica Cultural & Académica — Recensão',
    title: 'Recensão Crítica de Obra ou Estudo',
    whenToUse: 'Ideal para analisar um livro, filme, relatório ou artigo de autor: contextualiza a obra, sintetiza o núcleo sem distorcer, avalia méritos e limites e emite juízo fundamentado.',
    structure: [
      'Título: referência clara à obra ou à questão analisada',
      '1º parágrafo (Apresentação): Autor, contexto da obra e problema central tratado',
      '2º parágrafo (Síntese fiel): Principais teses, método e evidências apresentadas pelo autor',
      '3º parágrafo (Apreciação crítica): Pontos fortes, originalidade e eventuais lacunas',
      '4º parágrafo (Conclusão): Balanço final e indicação de público leitor',
    ],
    fields: [
      { key: 'title', label: 'Título da recensão', placeholder: 'Ex.: Leitura crítica de "A Sociedade do Cansaço"' },
      { key: 'apresentacao', label: 'Apresentação da obra e contexto', placeholder: 'Ex.: Publicado por [Autor], o ensaio examina as transformações da subjetividade contemporânea sob pressão produtiva.' },
      { key: 'sintese', label: 'Síntese das teses centrais', placeholder: 'Ex.: Ao longo da obra, o autor argumenta que a autoexploração substituiu antigas formas externas de coerção.' },
      { key: 'critica', label: 'Pontos fortes e limitações', placeholder: 'Ex.: Por um lado, a clareza conceitual ilumina fenómenos atuais; por outro, faltam dados empíricos comparativos.' },
      { key: 'fecho', label: 'Apreciação final', placeholder: 'Ex.: Em síntese, trata-se de leitura indispensável para compreender os impasses do trabalho moderno.' },
    ],
  },
];

// 12 grupos, exatamente 64 conectivos (partículas de ligação)
export const CONNECTOR_GROUPS: ConnectorGroup[] = [
  {
    id: 'causa-intro',
    name: '1. Causa e Explicação na Introdução',
    chapterHint: 'Cap. VIII',
    items: [
      {
        term: 'pois',
        meaning: 'Liga o tema aos argumentos na introdução, introduzindo justificativa.',
        examples: [
          'A mobilidade urbana piora a cada ano, pois faltam investimentos contínuos no transporte coletivo.',
          'O debate exige cautela, pois a medida impacta diretamente o emprego rural.',
        ],
        synonyms: ['porque', 'uma vez que', 'visto que'],
      },
      {
        term: 'porque',
        meaning: 'Introduz razão ou causa direta da afirmação principal.',
        examples: [
          'A evasão escolar persiste porque muitas famílias dependem do trabalho precoce dos jovens.',
        ],
        synonyms: ['pois', 'já que', 'dado que'],
      },
      {
        term: 'visto que',
        meaning: 'Apresenta justificativa conhecida ou evidente.',
        examples: [
          'Torna-se urgente ampliar o saneamento, visto que doenças evitáveis ainda sobrecarregam os hospitais.',
          'O planeamento de longo prazo é indispensável, visto que o crescimento urbano acelerou sem ordenamento.',
        ],
        synonyms: ['uma vez que', 'já que', 'posto que'],
      },
      {
        term: 'uma vez que',
        meaning: 'Estabelece condição causal formal entre tema e argumento.',
        examples: [
          'A prevenção reduz custos públicos, uma vez que evita internamentos tardios.',
        ],
        synonyms: ['visto que', 'já que', 'porquanto'],
      },
      {
        term: 'já que',
        meaning: 'Introduz motivo assumido como partilhado pelo leitor.',
        examples: [
          'A educação digital tornou-se prioritária, já que o mercado de trabalho exige literacia tecnológica.',
        ],
        synonyms: ['uma vez que', 'como', 'pois'],
      },
    ],
  },
  {
    id: 'adicao-paragrafo',
    name: '2. Adição e Continuidade entre Parágrafos',
    chapterHint: 'Cap. VIII',
    items: [
      {
        term: 'Além disso,',
        meaning: 'Conecta um novo argumento ao parágrafo anterior mantendo a mesma linha.',
        examples: [
          'Além disso, a desigualdade de acesso à internet agrava o fosso entre regiões.',
          'Além disso, o ritmo acelerado das metrópoles reduz o convívio comunitário.',
        ],
        synonyms: ['Ademais,', 'Outrossim,', 'Soma-se a isso'],
      },
      {
        term: 'Além do mais,',
        meaning: 'Reforça a soma de um argumento adicional relevante.',
        examples: [
          'Além do mais, o modelo atual desestimula a permanência de professores nas periferias.',
        ],
        synonyms: ['Além disso,', 'Ademais,', 'Ainda mais'],
      },
      {
        term: 'Ademais,',
        meaning: 'Conector formal de acréscimo muito apreciado em textos dissertativos.',
        examples: [
          'Ademais, a ausência de fiscalização contínua compromete a eficácia das normas vigentes.',
        ],
        synonyms: ['Além disso,', 'Outrossim,', 'Ainda'],
      },
      {
        term: 'Outrossim,',
        meaning: 'Indica igualmente ou do mesmo modo em registo culto.',
        examples: [
          'Outrossim, cumpre observar que a transparência orçamental fortalece a confiança cívica.',
        ],
        synonyms: ['Igualmente,', 'Também,', 'Ademais,'],
      },
      {
        term: 'Convém ainda lembrar que',
        meaning: 'Introduz um terceiro aspeto ou argumento complementar.',
        examples: [
          'Convém ainda lembrar que a formação prática dos alunos continua distante das exigências reais.',
        ],
        synonyms: ['Cabe ressaltar que', 'Importa salientar que'],
      },
      {
        term: 'Outra preocupação constante é',
        meaning: 'Fórmula direta do Cap. VIII para encadear o terceiro argumento.',
        examples: [
          'Outra preocupação constante é o aumento do isolamento emocional nos grandes centros urbanos.',
        ],
        synonyms: ['Outro fator relevante é', 'Outro aspeto decisivo é'],
      },
    ],
  },
  {
    id: 'causa-conseq',
    name: '3. Consequência e Desdobramento',
    chapterHint: 'Cap. IX',
    items: [
      {
        term: 'Em consequência disso,',
        meaning: 'Marca a passagem da causa para o efeito no Esquema nº 2.',
        examples: [
          'Em consequência disso, milhões de trabalhadores enfrentam deslocamentos exaustivos.',
          'Em consequência disso, as periferias crescem sem infraestrutura básica.',
        ],
        synonyms: ['Por conseguinte,', 'Consequentemente,', 'Desse modo,'],
      },
      {
        term: 'Consequentemente,',
        meaning: 'Indica resultado lógico ou factual direto do que foi exposto.',
        examples: [
          'Consequentemente, a produtividade laboral diminui e elevam-se os gastos com saúde.',
        ],
        synonyms: ['Por conseguinte,', 'Logo,', 'Portanto,'],
      },
      {
        term: 'Por conseguinte,',
        meaning: 'Assinala dedução formal entre factos.',
        examples: [
          'Falta incentivo agrário no interior; por conseguinte, intensifica-se o êxodo para as capitais.',
        ],
        synonyms: ['Portanto,', 'Logo,', 'Assim sendo,'],
      },
      {
        term: 'De tal forma que',
        meaning: 'Indica intensidade que gera um resultado inevitável.',
        examples: [
          'O tráfego cresceu de tal forma que o transporte individual deixou de ser funcional.',
        ],
        synonyms: ['De modo que', 'Tanto que'],
      },
      {
        term: 'O que acarreta',
        meaning: 'Verbo conector que introduz impacto direto.',
        examples: [
          'As vias carecem de corredores exclusivos, o que acarreta atrasos diários generalizados.',
        ],
        synonyms: ['O que provoca', 'O que ocasiona', 'Resultando em'],
      },
    ],
  },
  {
    id: 'contraste',
    name: '4. Oposição e Contraponto (Temas Polêmicos)',
    chapterHint: 'Cap. X & XII',
    items: [
      {
        term: 'Por outro lado,',
        meaning: 'Introduz o polo oposto numa análise equilibrada.',
        examples: [
          'Por outro lado, críticos alertam para o risco de substituição acelerada do emprego humano.',
          'Por outro lado, as regiões metropolitanas concentram serviços especializados.',
        ],
        synonyms: ['Em contrapartida,', 'No entanto,', 'Contudo,'],
      },
      {
        term: 'Em contrapartida,',
        meaning: 'Realça o contraste direto entre regiões ou posições.',
        examples: [
          'Em contrapartida, os bairros periféricos ainda carecem de saneamento e áreas verdes.',
        ],
        synonyms: ['Por outro lado,', 'Ao passo que', 'Todavia,'],
      },
      {
        term: 'Entretanto,',
        meaning: 'Marca ressalva ou contraste sem romper a coesão.',
        examples: [
          'O avanço técnico trouxe comodidade; entretanto, ampliou a exigência de disponibilidade contínua.',
        ],
        synonyms: ['Todavia,', 'Contudo,', 'Porém,'],
      },
      {
        term: 'Contudo,',
        meaning: 'Oposição formal equivalente a "mas" em início de período.',
        examples: [
          'Contudo, investir apenas em novas estradas não soluciona o congestionamento crónico.',
        ],
        synonyms: ['Entretanto,', 'Todavia,', 'Não obstante,'],
      },
      {
        term: 'Todavia,',
        meaning: 'Apresenta restrição ou contrariedade argumentativa.',
        examples: [
          'A legislação protege o consumidor; todavia, a sua aplicação prática ainda é morosa.',
        ],
        synonyms: ['Contudo,', 'Entretanto,', 'Porém,'],
      },
      {
        term: 'Embora',
        meaning: 'Conjunção concessiva que reconhece um facto antes da tese.',
        examples: [
          'Embora o ensino superior tenha expandido o acesso, a qualidade básica permanece desigual.',
        ],
        synonyms: ['Ainda que', 'Apesar de que', 'Conquanto'],
      },
    ],
  },
  {
    id: 'tempo-historico',
    name: '5. Retrospectiva Histórica e Temporalidade',
    chapterHint: 'Cap. XI',
    items: [
      {
        term: 'Em tempos passados,',
        meaning: 'Situa o parágrafo numa época distante no Esquema nº 4.',
        examples: [
          'Em tempos passados, o acesso à informação restringia-se a bibliotecas e publicações raras.',
        ],
        synonyms: ['No passado,', 'Outrora,', 'Em épocas remotas,'],
      },
      {
        term: 'Há alguns séculos,',
        meaning: 'Delimita recuo histórico amplo para contextualização.',
        examples: [
          'Há alguns séculos, as travessias oceânicas exigiam meses de viagem e elevado risco.',
        ],
        synonyms: ['Historicamente,', 'Nos séculos anteriores,'],
      },
      {
        term: 'Posteriormente,',
        meaning: 'Avança na linha temporal para a fase seguinte.',
        examples: [
          'Posteriormente, a industrialização reorganizou o trabalho e acelerou a urbanização.',
        ],
        synonyms: ['Mais tarde,', 'Em seguida,', 'Depois disso,'],
      },
      {
        term: 'Atualmente,',
        meaning: 'Traz a análise histórica para o cenário contemporâneo.',
        examples: [
          'Atualmente, as plataformas digitais interligam continentes em frações de segundo.',
        ],
        synonyms: ['Hoje em dia,', 'Nos dias atuais,', 'Na contemporaneidade,'],
      },
      {
        term: 'Ao longo dos tempos,',
        meaning: 'Sintetiza continuidade ou transformação histórica.',
        examples: [
          'Ao longo dos tempos, a noção de cidadania alargou-se para incluir novos direitos sociais.',
        ],
        synonyms: ['Com o passar do tempo,', 'No decorrer da História,'],
      },
    ],
  },
  {
    id: 'espaco',
    name: '6. Localização e Comparação Espacial',
    chapterHint: 'Cap. XII',
    items: [
      {
        term: 'Por um lado,',
        meaning: 'Abre a primeira frente geográfica ou perspetiva comparada.',
        examples: [
          'Por um lado, as áreas costeiras beneficiam de infraestrutura logística consolidada.',
        ],
        synonyms: ['Num extremo,', 'De uma parte,'],
      },
      {
        term: 'Ao passo que',
        meaning: 'Compara simultaneamente duas regiões ou realidades.',
        examples: [
          'Os centros urbanos concentram hospitais, ao passo que o interior sofre escassez de especialistas.',
        ],
        synonyms: ['Enquanto que', 'Em contraste com'],
      },
      {
        term: 'Já na região',
        meaning: 'Transição ágil para a segunda área geográfica em contraste.',
        examples: [
          'Já na região interiorana, a economia depende fortemente da regularidade climática.',
        ],
        synonyms: ['Quanto à área', 'No tocante ao território'],
      },
      {
        term: 'Nesse contexto geográfico,',
        meaning: 'Amarra o argumento às condições locais examinadas.',
        examples: [
          'Nesse contexto geográfico, políticas de transporte fluvial tornam-se estratégicas.',
        ],
        synonyms: ['Nessa localidade,', 'Nesse território,'],
      },
    ],
  },
  {
    id: 'exemplificacao',
    name: '7. Exemplificação de Domínio Público',
    chapterHint: 'Cap. VIII & XIV',
    items: [
      {
        term: 'Por exemplo,',
        meaning: 'Introduz facto público conhecido para comprovar um argumento.',
        examples: [
          'Cidades europeias, por exemplo, reduziram congestionamentos ao integrar comboios e bicicletas.',
        ],
        synonyms: ['A título de exemplo,', 'Como ilustração,'],
      },
      {
        term: 'Como se observa em',
        meaning: 'Cita fenómeno notório divulgado pelos meios de comunicação.',
        examples: [
          'Como se observa em grandes metrópoles, a especulação imobiliária afasta trabalhadores do centro.',
        ],
        synonyms: ['Conforme evidencia', 'A exemplo de'],
      },
      {
        term: 'Isto é,',
        meaning: 'Esclarece ou reformula uma ideia complexa com precisão.',
        examples: [
          'Falta planeamento intermodal, isto é, integração real entre autocarros, metro e ferrovias.',
        ],
        synonyms: ['Ou seja,', 'Quer dizer,', 'Em outras palavras,'],
      },
      {
        term: 'Em outras palavras,',
        meaning: 'Reexplica o conceito para reforçar a clareza.',
        examples: [
          'Em outras palavras, crescer economicamente sem distribuir serviços não gera bem-estar coletivo.',
        ],
        synonyms: ['Isto é,', 'Ou seja,', 'Dito de outro modo,'],
      },
      {
        term: 'Sobretudo',
        meaning: 'Destaca o caso principal dentro de um conjunto.',
        examples: [
          'A crise habitacional atinge sobretudo jovens profissionais e famílias de baixa renda.',
        ],
        synonyms: ['Principalmente,', 'Especialmente,', 'Em especial'],
      },
    ],
  },
  {
    id: 'hierarquia',
    name: '8. Ordenação e Ênfase Argumentativa',
    items: [
      {
        term: 'Em primeiro lugar,',
        meaning: 'Inicia a sequência ordenada do desenvolvimento.',
        examples: [
          'Em primeiro lugar, constatamos que a falta de manutenção compromete a segurança viária.',
        ],
        synonyms: ['Primeiramente,', 'Antes de tudo,', 'Inicialmente,'],
      },
      {
        term: 'Em seguida,',
        meaning: 'Conduz o leitor ao passo argumentativo seguinte.',
        examples: [
          'Em seguida, importa avaliar o impacto orçamental da transição energética.',
        ],
        synonyms: ['Posteriormente,', 'Na sequência,'],
      },
      {
        term: 'É indiscutível que',
        meaning: 'Marca posição firme logo na abertura do argumento.',
        examples: [
          'É indiscutível que a educação básica sólida constitui o alicerce da mobilidade social.',
        ],
        synonyms: ['É inegável que', 'Torna-se evidente que'],
      },
      {
        term: 'Convém salientar que',
        meaning: 'Chama atenção para ponto crucial sem tom emocional exagerado.',
        examples: [
          'Convém salientar que medidas pontuais não substituem reformas estruturais.',
        ],
        synonyms: ['Importa destacar que', 'Cabe observar que'],
      },
      {
        term: 'De modo análogo,',
        meaning: 'Aproxima dois fenómenos semelhantes na análise.',
        examples: [
          'De modo análogo, o setor da saúde enfrenta escassez de profissionais fora das capitais.',
        ],
        synonyms: ['Semelhantemente,', 'Da mesma forma,'],
      },
    ],
  },
  {
    id: 'modalizacao',
    name: '9. Ponderação, Impessoalidade e Eufemismo',
    chapterHint: 'Cap. XIII & XIV',
    items: [
      {
        term: 'De modo geral,',
        meaning: 'Mantém análise objetiva evitando generalizações absolutas.',
        examples: [
          'De modo geral, os indicadores apontam melhora gradual quando há continuidade administrativa.',
        ],
        synonyms: ['Em linhas gerais,', 'Habitualmente,'],
      },
      {
        term: 'Em certa medida,',
        meaning: 'Modera afirmações categóricas para preservar equilíbrio.',
        examples: [
          'O trabalho remoto reduz deslocamentos, mas, em certa medida, atenua os laços de equipa.',
        ],
        synonyms: ['Até certo ponto,', 'Parcialmente,'],
      },
      {
        term: 'Sob essa ótica,',
        meaning: 'Delimita o ângulo da análise sem ignorar outros.',
        examples: [
          'Sob essa ótica, investir em prevenção revela-se mais económico do que remediar crises.',
        ],
        synonyms: ['Sob esse prisma,', 'Desse ponto de vista,'],
      },
      {
        term: 'Torna-se difícil compreender como',
        meaning: 'Expressa perplexidade crítica comedida (Esquema nº 6).',
        examples: [
          'Torna-se difícil compreender como um setor estratégico opera ainda sem metas públicas claras.',
        ],
        synonyms: ['Causa estranheza observar que', 'É lamentável constatar que'],
      },
      {
        term: 'Não raro',
        meaning: 'Indica frequência relevante de modo elegante e formal.',
        examples: [
          'Não raro, projetos bem desenhados perdem eficácia na etapa de execução local.',
        ],
        synonyms: ['Frequentemente,', 'Com frequência,'],
      },
    ],
  },
  {
    id: 'condicao',
    name: '10. Condição e Hipótese',
    items: [
      {
        term: 'Caso',
        meaning: 'Estabelece cenário condicional (requer verbo no subjuntivo).',
        examples: [
          'Caso não haja planeamento integrado, o crescimento urbano continuará a gerar exclusão.',
        ],
        synonyms: ['Se', 'Na hipótese de', 'Desde que'],
      },
      {
        term: 'Desde que',
        meaning: 'Define requisito indispensável para que algo ocorra.',
        examples: [
          'A automação favorece o bem-estar, desde que acompanhada de requalificação profissional.',
        ],
        synonyms: ['Contanto que', 'Uma vez que'],
      },
      {
        term: 'A menos que',
        meaning: 'Indica exceção capaz de alterar o desfecho.',
        examples: [
          'O quadro tende a agravar-se, a menos que se priorize o saneamento nas periferias.',
        ],
        synonyms: ['Salvo se', 'Exceto se'],
      },
      {
        term: 'Na medida em que',
        meaning: 'Relação proporcional ou causal progressiva.',
        examples: [
          'A confiança institucional fortalece-se na medida em que os resultados se tornam transparentes.',
        ],
        synonyms: ['À medida que', 'Conforme'],
      },
    ],
  },
  {
    id: 'finalidade',
    name: '11. Finalidade e Propósito',
    items: [
      {
        term: 'A fim de que',
        meaning: 'Expressa objetivo ou meta de uma ação proposta.',
        examples: [
          'Impõem-se reformas curriculares a fim de que o ensino acompanhe as mudanças científicas.',
        ],
        synonyms: ['Para que', 'Com o intuito de que'],
      },
      {
        term: 'Com o objetivo de',
        meaning: 'Apresenta finalidade institucional ou social clara.',
        examples: [
          'Criaram-se corredores verdes com o objetivo de reduzir a temperatura e melhorar a circulação.',
        ],
        synonyms: ['Visando a', 'Com o propósito de'],
      },
      {
        term: 'No sentido de',
        meaning: 'Indica direção ou esforço voltado a uma solução.',
        examples: [
          'Urge atuar no sentido de ampliar a cobertura escolar no período integral.',
        ],
        synonyms: ['A fim de', 'Para'],
      },
      {
        term: 'Para tanto,',
        meaning: 'Retoma o objetivo anterior para introduzir os meios necessários.',
        examples: [
          'É preciso humanizar as cidades; para tanto, requer-se investimento contínuo em habitação.',
        ],
        synonyms: ['Para isso,', 'Com esse fim,'],
      },
    ],
  },
  {
    id: 'conclusao',
    name: '12. Expressões Iniciais de Conclusão',
    chapterHint: 'Cap. VIII',
    items: [
      {
        term: 'Em virtude dos fatos mencionados,',
        meaning: 'Expressão clássica do Cap. VIII para abrir o parágrafo conclusivo.',
        examples: [
          'Em virtude dos fatos mencionados, verificamos que tornar as cidades humanas exige planeamento.',
        ],
        synonyms: ['Em vista do que foi observado,', 'Dado o exposto,'],
      },
      {
        term: 'Dessa forma,',
        meaning: 'Fecha a argumentação ligando-a diretamente à reafirmação do tema.',
        examples: [
          'Dessa forma, o equilíbrio entre progresso técnico e proteção social mostra-se indispensável.',
        ],
        synonyms: ['Desse modo,', 'Assim,', 'Sendo assim,'],
      },
      {
        term: 'Sendo assim,',
        meaning: 'Conclui de forma fluida a partir das premissas apresentadas.',
        examples: [
          'Sendo assim, esperamos que novas políticas públicas reduzam as assimetrias regionais.',
        ],
        synonyms: ['Portanto,', 'Dessa maneira,', 'Logo,'],
      },
      {
        term: 'Em vista dos argumentos apresentados,',
        meaning: 'Remete explicitamente aos argumentos do desenvolvimento.',
        examples: [
          'Em vista dos argumentos apresentados, confirma-se a necessidade de valorizar a docência.',
        ],
        synonyms: ['Por todas estas ideias apresentadas,', 'Tendo em vista os aspetos observados,'],
      },
      {
        term: 'Assim,',
        meaning: 'Síntese direta para iniciar a reafirmação final do tema.',
        examples: [
          'Assim, a cooperação entre Estado e sociedade civil desenha horizontes mais justos.',
        ],
        synonyms: ['Logo,', 'Portanto,', 'Dessa forma,'],
      },
      {
        term: 'Levando-se em conta o que foi observado,',
        meaning: 'Fórmula impessoal elegante recomendada para conclusões.',
        examples: [
          'Levando-se em conta o que foi observado, cabe priorizar a prevenção em saúde pública.',
        ],
        synonyms: ['Considerando os aspetos analisados,', 'Diante do exposto,'],
      },
      {
        term: 'Por todas estas ideias apresentadas,',
        meaning: 'Recapitula o percurso dissertativo antes da observação final.',
        examples: [
          'Por todas estas ideias apresentadas, urge repensar o modelo de mobilidade metropolitana.',
        ],
        synonyms: ['Em virtude do que foi mencionado,', 'Por tudo isso,'],
      },
      {
        term: 'Tendo em vista os aspetos observados,',
        meaning: 'Indicada especialmente para esquemas comparativos e espaciais.',
        examples: [
          'Tendo em vista os aspetos observados, medidas descentralizadas tornam-se urgentes.',
        ],
        synonyms: ['Diante desses aspetos,', 'Observados tais fatores,'],
      },
      {
        term: 'Por tudo isso,',
        meaning: 'Abertura concisa e incisiva para o parágrafo de encerramento.',
        examples: [
          'Por tudo isso, admitimos que a educação contínua é a resposta mais sólida ao desemprego.',
        ],
        synonyms: ['Diante disso,', 'Em razão disso,'],
      },
      {
        term: 'Dado o exposto,',
        meaning: 'Fecho formal tradicional em textos dissertativos e pareceres.',
        examples: [
          'Dado o exposto, conclui-se que a transparência administrativa fortalece toda a coletividade.',
        ],
        synonyms: ['Posto isto,', 'Em face do exposto,'],
      },
    ],
  },
];

export const BEST_PRACTICES: { id: string; title: string; chapter: string; detail: string }[] = [
  {
    id: 'bp-1',
    title: 'Distinga Título de Tema',
    chapter: 'Cap. VII',
    detail: 'O título é curto, vago e geralmente sem verbo (sem aspas nem a palavra "Título:"). O tema é uma oração completa com verbo e tomada de posição.',
  },
  {
    id: 'bp-2',
    title: 'Pergunte "POR QUÊ?" ao Tema',
    chapter: 'Cap. VIII',
    detail: 'Antes de redigir, extraia 2 ou 3 respostas diretas à pergunta "Por quê?". Elas formam os seus argumentos e estruturam a Introdução.',
  },
  {
    id: 'bp-3',
    title: 'Um argumento por parágrafo',
    chapter: 'Cap. VIII',
    detail: 'Mencione os argumentos na Introdução e desenvolva cada um separadamente num parágrafo próprio, ligando-os com conectivos adequados.',
  },
  {
    id: 'bp-4',
    title: 'Use 1ª pessoa do plural',
    chapter: 'Cap. XIV',
    detail: 'Prefira "entendemos", "verificamos" e "acreditamos" em vez de "eu acho", "verifico" ou "espero", mantendo impessoalidade dissertativa.',
  },
  {
    id: 'bp-5',
    title: 'Evite gírias, provérbios e abreviações',
    chapter: 'Cap. XIV',
    detail: 'Linguagem coloquial, ditados populares e abreviações ("c/", "p/", "tb") empobrecem o registo formal e reduzem a originalidade.',
  },
  {
    id: 'bp-6',
    title: 'Exemplos só de domínio público',
    chapter: 'Cap. XIV',
    detail: 'Nunca cite casos privados de familiares ou vizinhos; fundamente afirmações com factos noticiados, dados públicos ou marcos históricos.',
  },
  {
    id: 'bp-7',
    title: 'Dose a emoção e use eufemismo',
    chapter: 'Cap. XIII & XIV',
    detail: 'Mesmo em dissertações críticas, evite termos grosseiros ou radicais. A lógica convence mais do que adjetivos exaltados.',
  },
  {
    id: 'bp-8',
    title: 'Substitua palavras repetidas',
    chapter: 'Cap. XIV',
    detail: 'Repetir o mesmo substantivo ou verbo no parágrafo transmite pobreza vocabular; recorra a sinónimos e pronomes referenciais.',
  },
  {
    id: 'bp-9',
    title: 'Analise múltiplos ângulos',
    chapter: 'Cap. X & XIV',
    detail: 'Evite absolutismos ("sempre", "nunca", "única solução"). Ponderar aspetos favoráveis e contrários demonstra maturidade crítica.',
  },
  {
    id: 'bp-10',
    title: 'Não fuja ao tema central',
    chapter: 'Cap. XIV',
    detail: 'Garanta que os termos-chave do tema proposto reapareçam no Desenvolvimento e na Conclusão em vez de derivar para assuntos paralelos.',
  },
  {
    id: 'bp-11',
    title: 'Feche com Expressão + Reafirmação + Observação',
    chapter: 'Cap. VIII',
    detail: 'Inicie a Conclusão com uma expressão de síntese, reafirme o tema à luz dos argumentos e termine com uma observação ou expectativa construtiva.',
  },
  {
    id: 'bp-12',
    title: 'Revise mas/mais/más, porquês e mau/mal',
    chapter: 'Cap. VIII–XIII',
    detail: '"Mas" = porém; "Mais" = quantidade/intensidade; "Mau" = adjetivo (oposto de bom); "Mal" = substantivo/advérbio/conjunção; "Leem/Veem/Deem/Creem" sem acento.',
  },
];

export const GRAMMAR_CARDS: { title: string; chapter: string; summary: string; examples: string[] }[] = [
  {
    title: 'Más / Mas / Mais',
    chapter: 'Cap. VIII',
    summary: '"Más" é plural de má (ruim). "Mas" equivale a "porém". "Mais" indica acréscimo ou intensidade.',
    examples: [
      'As condições da pista eram más.',
      'Tentou avançar, mas não conseguiu.',
      'Estudava cada vez mais para o exame.',
    ],
  },
  {
    title: 'Por que / Por quê / Porque / Porquê',
    chapter: 'Cap. IX',
    summary: '"Por que" em perguntas iniciais ou equivalendo a "pelo qual"; "Por quê" no fim da frase; "Porque" em respostas/causas; "O porquê" quando substantivo.',
    examples: [
      'Por que razão houve atraso? / A situação por que passamos.',
      'O projeto foi adiado. Por quê?',
      'Não avançou porque faltou verba. / Ninguém entendeu o porquê.',
    ],
  },
  {
    title: 'Mau / Mal',
    chapter: 'Cap. X & XI',
    summary: '"Mau" é adjetivo (oposto de bom, acompanha substantivo). "Mal" é substantivo ("o mal"), advérbio ("fala mal") ou conjunção ("mal entrou = quando entrou").',
    examples: [
      'Fez um mau negócio (bom negócio).',
      'O mal deve ser combatido (substantivo).',
      'Mal chegou ao auditório, iniciou a palestra (quando).',
    ],
  },
  {
    title: 'Vírgulas e Enumeração',
    chapter: 'Cap. XII',
    summary: 'Separe itens enumerados por vírgulas sem colocar vírgula antes do "e" final. Separe adjuntos de tempo/lugar deslocados, vocativos e apostos explicativos.',
    examples: [
      'Certo: Comprei lápis, borracha, canetas e cadernos.',
      'No próximo ano, os debates atrairão especialistas.',
      'A psicologia, estudo do comportamento, evoluiu bastante.',
    ],
  },
  {
    title: 'Acentuação e Ortografia',
    chapter: 'Cap. XIII',
    summary: 'Pós-Acordo Ortográfico: "leem", "veem", "deem" e "creem" não levam acento circunflexo. Palavras como "caju", "item" e "flor" também não têm acento.',
    examples: [
      'Os leitores leem e veem os factos com atenção.',
      'Espera-se que deem prioridade ao item principal.',
      'Grafias atentas: exceção, ascensão, pretensioso, prescindir, analisar.',
    ],
  },
];

export const WORD_SYNONYMS: Record<string, string[]> = {
  problema: ['entrave', 'dificuldade', 'obstáculo', 'impasse', 'desafio', 'questão'],
  problemas: ['entraves', 'dificuldades', 'obstáculos', 'impasses', 'desafios', 'questões'],
  pessoa: ['indivíduo', 'cidadão', 'sujeito', 'habitante', 'ser humano'],
  pessoas: ['indivíduos', 'cidadãos', 'moradores', 'habitantes', 'população'],
  coisa: ['aspeto', 'fator', 'elemento', 'questão', 'circunstância'],
  coisas: ['aspetos', 'fatores', 'elementos', 'circunstâncias', 'questões'],
  muito: ['bastante', 'amplamente', 'sobremaneira', 'profundamente', 'em larga escala'],
  grande: ['expressivo', 'vasto', 'considerável', 'acentuado', 'significativo'],
  grandes: ['expressivos', 'vastos', 'consideráveis', 'acentuados', 'significativos'],
  importante: ['fundamental', 'essencial', 'indispensável', 'decisivo', 'relevante'],
  importantes: ['fundamentais', 'essenciais', 'indispensáveis', 'decisivos', 'relevantes'],
  sociedade: ['coletividade', 'população', 'comunidade', 'tecido social', 'nação'],
  governo: ['Estado', 'poder público', 'administração', 'autoridades'],
  mundo: ['planeta', 'cenário global', 'comunidade internacional', 'humanidade'],
  hoje: ['atualmente', 'na contemporaneidade', 'nos dias atuais', 'no presente'],
  sempre: ['recorrentemente', 'com frequência', 'constantemente', 'habitualmente'],
  fazer: ['realizar', 'promover', 'executar', 'empreender', 'desenvolver'],
  mostrar: ['evidenciar', 'demonstrar', 'revelar', 'salientar', 'expor'],
  mudar: ['transformar', 'alterar', 'reformular', 'renovar'],
  melhorar: ['aprimorar', 'elevar', 'otimizar', 'qualificar'],
  piorar: ['agravar', 'acentuar', 'deteriorar', 'intensificar'],
  cidade: ['metrópole', 'meio urbano', 'centro urbano', 'município'],
  cidades: ['metrópoles', 'centros urbanos', 'municípios', 'zonas urbanas'],
  trabalho: ['ofício', 'atividade laboral', 'ocupação', 'emprego'],
};

export const WRITING_STYLES: { id: WritingStyleId; label: string; summary: string }[] = [
  {
    id: 'esquema-1',
    label: 'Clássico — 3 Argumentos ("Por quê?")',
    summary: 'Introdução com tese + pois + 3 motivos; desenvolvimento em 3 parágrafos e conclusão de síntese.',
  },
  {
    id: 'esquema-2',
    label: 'Causa e Consequência',
    summary: 'Origem do fenómeno num parágrafo seguida dos seus efeitos e encaminhamento final.',
  },
  {
    id: 'esquema-3',
    label: 'Debate Equilibrado (Prós e Contras)',
    summary: 'Expõe argumentos favoráveis e contrários com imparcialidade antes do posicionamento final.',
  },
  {
    id: 'esquema-4',
    label: 'Retrospectiva Histórica',
    summary: 'Compara época distante, evolução recente e cenário contemporâneo.',
  },
  {
    id: 'esquema-5-v1',
    label: 'Comparação Espacial (Por Regiões)',
    summary: 'Examina uma área geográfica de cada vez destacando contrastes estruturais.',
  },
  {
    id: 'esquema-5-v2',
    label: 'Comparação Espacial (Por Aspetos)',
    summary: 'Confronta duas realidades lado a lado em cada parágrafo temático.',
  },
  {
    id: 'esquema-6',
    label: 'Crítica Fundamentada com Eufemismo',
    summary: 'Denúncia comedida apoiada em factos públicos e reflexão ética final.',
  },
  {
    id: 'piramide-invertida',
    label: 'Pirâmide Invertida (Jornalismo / Lead)',
    summary: 'Conclusão e factos centrais logo na abertura, seguidos por dados e contexto em relevância decrescente.',
  },
  {
    id: 'scqa',
    label: 'Método SCQA (Barbara Minto)',
    summary: 'Situação consensual + Complicação + Questão central + Resposta fundamentada.',
  },
  {
    id: 'toulmin',
    label: 'Argumentação Toulmin (Com Refutação)',
    summary: 'Alegação qualificada, evidências, garantia lógica e refutação antecipada de objeções.',
  },
  {
    id: 'problema-solucao',
    label: 'Problema → Causa → Solução (Monroe)',
    summary: 'Diagnóstico urgente, raízes estruturais, proposta com agente/meio e projeção futura.',
  },
  {
    id: 'dialetica',
    label: 'Dialética (Tese → Antítese → Síntese)',
    summary: 'Confronta perspetiva inicial com antítese crítica para alcançar síntese integradora.',
  },
  {
    id: 'tutorial',
    label: 'Guia / Tutorial Prático',
    summary: 'Objetivo claro, pré-requisitos, passos executáveis e verificação final.',
  },
  {
    id: 'recensao',
    label: 'Recensão Crítica de Obra',
    summary: 'Contextualização da obra, síntese fiel, méritos/limitações e juízo fundamentado.',
  },
  {
    id: 'informativo',
    label: 'Artigo Informativo / Editorial',
    summary: 'Contexto factual, dados de impacto e perspetivas práticas para leitores.',
  },
];

export const TWENTY_Q_TARGETS: Record<
  TwentyQTargetId,
  { title: string; subtitle: string; why: string }
> = {
  'esquema-1': {
    title: 'Esquema nº 1 — Três Argumentos ("Por quê?")',
    subtitle: 'Estrutura clássica e versátil (Cap. VIII)',
    why: 'Tem uma tese clara que se justifica naturalmente com 2 ou 3 respostas à pergunta "Por quê?".',
  },
  'esquema-2': {
    title: 'Esquema nº 2 — Causa e Consequência',
    subtitle: 'Encadeamento origem → efeito (Cap. IX)',
    why: 'O seu tema destaca nitidamente o que origina o problema e quais as suas repercussões práticas.',
  },
  'esquema-3': {
    title: 'Esquema nº 3 — Temas Polêmicos (Prós e Contras)',
    subtitle: 'Equilíbrio argumentativo (Cap. X)',
    why: 'O assunto divide opiniões fortes e ganha força ao ponderar lados favoráveis e contrários antes de concluir.',
  },
  'esquema-4': {
    title: 'Esquema nº 4 — Retrospectiva Histórica',
    subtitle: 'Evolução através do tempo (Cap. XI)',
    why: 'O percurso entre passado distante e cenário atual explica melhor a transformação em análise.',
  },
  'esquema-5-v1': {
    title: 'Esquema nº 5 (V1) — Localização Espacial por Regiões',
    subtitle: 'Um parágrafo por território (Cap. XII)',
    why: 'O contraste entre dois polos geográficos fica mais nítido dedicando um bloco exclusivo a cada área.',
  },
  'esquema-5-v2': {
    title: 'Esquema nº 5 (V2) — Comparação Espacial por Aspetos',
    subtitle: 'Confronto paralelo por critério (Cap. XII)',
    why: 'Comparar duas realidades lado a lado por aspetos (ex.: infraestrutura, renda) evita repetições.',
  },
  'esquema-6': {
    title: 'Esquema nº 6 — Predominância Crítica',
    subtitle: 'Crítica pública com eufemismo (Cap. XIII)',
    why: 'Exige tomada de posição crítica firme, fundamentada em factos notórios e livre de exageros passionais.',
  },
  'piramide-invertida': {
    title: 'Pirâmide Invertida (Jornalismo & Síntese)',
    subtitle: 'Lead factual no topo → contexto na base',
    why: 'Ideal quando o leitor precisa da conclusão e dos factos essenciais logo no primeiro parágrafo.',
  },
  scqa: {
    title: 'Método SCQA (Barbara Minto)',
    subtitle: 'Situação · Complicação · Questão · Resposta',
    why: 'Perfeito para relatórios, análises estratégicas e ensaios que partem de um consenso rompido por uma mudança.',
  },
  toulmin: {
    title: 'Modelo Toulmin (Argumentação com Refutação)',
    subtitle: 'Alegação · Evidências · Garantia · Refutação',
    why: 'Ideal quando precisa convencer um público cético, ligando dados à lógica e antecipando objeções.',
  },
  'problema-solucao': {
    title: 'Problema → Causa → Solução (Monroe)',
    subtitle: 'Diagnóstico, raízes e proposta executável',
    why: 'Indicado quando o foco não é apenas analisar o problema, mas propor uma intervenção realista com agente e efeito.',
  },
  dialetica: {
    title: 'Estrutura Dialética (Tese → Antítese → Síntese)',
    subtitle: 'Confronto de ideias rumo à síntese',
    why: 'Excelente para ensaios conceituais ou filosóficos onde duas visões parciais são superadas por uma síntese.',
  },
  tutorial: {
    title: 'Tutorial Prático Passo a Passo',
    subtitle: 'Estrutura instrutiva orientada à execução',
    why: 'O foco é ensinar o leitor a executar uma tarefa ou método com passos ordenados e verificação.',
  },
  recensao: {
    title: 'Recensão Crítica de Obra ou Estudo',
    subtitle: 'Síntese, mérito e apreciação equilibrada',
    why: 'O texto avalia um livro, filme ou pesquisa combinando exposição fiel e análise crítica.',
  },
};

export const TWENTY_Q_QUESTIONS: TwentyQQuestion[] = [
  {
    id: 'q-tutorial',
    text: 'O leitor procura aprender um procedimento prático passo a passo para executar algo?',
    hint: 'Responda "Sim" para manuais técnicos, guias operacionais ou fluxos executáveis.',
    weights: {
      tutorial: 4.2,
      recensao: -1.0,
      'esquema-1': -1.4,
      'esquema-2': -1.2,
      scqa: -0.6,
    },
  },
  {
    id: 'q-recensao',
    text: 'O artigo analisa especificamente um livro, filme, relatório ou obra de autor?',
    hint: 'Envolve resumir a obra examinada antes de destacar méritos e limitações.',
    weights: { recensao: 4.2, tutorial: -1.2, 'esquema-1': -0.8 },
  },
  {
    id: 'q-lead-direto',
    text: 'Precisa entregar o facto central ou a resposta executiva logo na primeira frase (estilo jornalístico)?',
    hint: 'Ex.: notícias analíticas, comunicados ou sínteses para leitores sem tempo.',
    weights: {
      'piramide-invertida': 3.6,
      scqa: 1.0,
      'esquema-3': -0.9,
      dialetica: -0.8,
    },
  },
  {
    id: 'q-scqa',
    text: 'Quer partir de uma situação que o leitor já aceita, mostrar uma complicação nova e responder à pergunta que surge?',
    hint: 'Base do método SCQA (Situação → Complicação → Questão → Resposta) de Barbara Minto.',
    weights: { scqa: 3.8, 'problema-solucao': 0.9, 'piramide-invertida': 0.4 },
  },
  {
    id: 'q-solucao',
    text: 'O foco principal do texto é propor uma solução prática (quem faz, como e com que efeito)?',
    hint: 'Ex.: propostas de políticas públicas, planos de intervenção ou correção de falhas.',
    weights: { 'problema-solucao': 3.7, scqa: 1.1, 'esquema-2': 0.8, 'esquema-3': -0.7 },
  },
  {
    id: 'q-debate',
    text: 'O seu tema divide opiniões fortes entre defensores e críticos?',
    hint: 'Ex.: automação no emprego, regulação tecnológica, trabalho remoto obrigatório.',
    weights: {
      'esquema-3': 3.2,
      toulmin: 1.5,
      dialetica: 1.6,
      'esquema-6': 0.7,
      tutorial: -2.0,
    },
  },
  {
    id: 'q-refutacao',
    text: 'Precisa convencer um leitor cético antecipando objeções e refutando-as com dados e lógica explícita?',
    hint: 'Estrutura rigorosa de Toulmin: Alegação + Evidências + Garantia + Refutação.',
    weights: { toulmin: 3.6, 'esquema-3': 0.8, dialetica: 0.6 },
  },
  {
    id: 'q-dialetica',
    text: 'Pretende confrontar uma visão dominante (tese) com o seu oposto (antítese) para chegar a uma síntese integradora?',
    hint: 'Comum em ensaios filosóficos, culturais ou críticos que superam falsas dicotomias.',
    weights: { dialetica: 3.8, 'esquema-3': 1.1, 'piramide-invertida': -1.0 },
  },
  {
    id: 'q-causa-efeito',
    text: 'Vê claramente uma raiz/causa principal e consequências diretas fáceis de encadear?',
    hint: 'Ex.: êxodo rural causando inchaço urbano; falta de saneamento gerando doenças.',
    weights: { 'esquema-2': 3.4, 'problema-solucao': 1.2, 'esquema-1': 0.6, tutorial: -1.2 },
  },
  {
    id: 'q-tempo',
    text: 'O foco principal passa por comparar como era no passado e como está hoje?',
    hint: 'Ex.: evolução dos meios de comunicação, transformações do trabalho nos últimos séculos.',
    weights: { 'esquema-4': 3.6, 'esquema-5-v1': -0.8, tutorial: -1.5 },
  },
  {
    id: 'q-espaco',
    text: 'Existe um contraste geográfico evidente entre duas regiões, países ou zonas?',
    hint: 'Ex.: centro vs. periferia, Norte vs. Sul, litoral vs. interior.',
    weights: { 'esquema-5-v1': 3.2, 'esquema-5-v2': 3.2, 'esquema-4': -0.6, tutorial: -1.5 },
  },
  {
    id: 'q-criterio-espaco',
    text: 'Prefere comparar esses territórios por critérios separados (ex.: clima num bloco, economia noutro)?',
    hint: 'Responda "Sim" se quiser comparar ambos os locais dentro de cada parágrafo.',
    weights: { 'esquema-5-v2': 3.6, 'esquema-5-v1': -1.8 },
  },
  {
    id: 'q-critica',
    text: 'O objetivo central é questionar uma contradição social ou ética com factos públicos e eufemismo?',
    hint: 'Ex.: desperdício ao lado da carência, promessas institucionais não cumpridas.',
    weights: { 'esquema-6': 3.5, 'esquema-3': 0.5, tutorial: -1.8 },
  },
  {
    id: 'q-tres-porques',
    text: 'Consegue responder à pergunta "Por quê?" sobre a sua tese com 2 ou 3 razões distintas?',
    hint: 'Base clássica do texto dissertativo (um argumento desenvolvido por parágrafo).',
    weights: { 'esquema-1': 3.2, toulmin: 0.9, 'esquema-6': 0.7, tutorial: -0.8 },
  },
  {
    id: 'q-imparcial',
    text: 'Pretende adiar a sua conclusão pessoal para depois de expor os dois lados com equilíbrio?',
    hint: 'Recomendado em temas controversos para ganhar credibilidade antes de concluir.',
    weights: { 'esquema-3': 2.8, dialetica: 1.5, 'esquema-5-v2': 0.8, 'piramide-invertida': -1.5 },
  },
];

export const SCHEME_IDEAL_CARD_ORDER: Record<
  SchemeId,
  {
    order: BrainstormCategory[];
    rationale: string;
    stepReasons: Partial<Record<BrainstormCategory, string>>;
  }
> = {
  'esquema-1': {
    order: ['tese', 'argumento', 'evidencia', 'contraponto', 'causa', 'consequencia', 'conclusao'],
    rationale:
      'Ordem clássica do Esquema nº 1: declara a Tese logo no início, encadeia os Argumentos ("Por quê?"), ancora com Factos públicos e fecha com Síntese.',
    stepReasons: {
      tese: '1º na abertura: afirma a posição central com verbo antes de enumerar motivos.',
      argumento: 'No Desenvolvimento: cada razão ganha um parágrafo próprio ligado por adição.',
      evidencia: 'Dentro ou após os argumentos: dá lastro público sem exemplos privados.',
      contraponto: 'Antes do fecho: demonstra ponderação caso existam ressalvas relevantes.',
      conclusao: 'Último passo: retoma o tema e propõe expectativa construtiva.',
    },
  },
  'esquema-2': {
    order: ['tese', 'causa', 'evidencia', 'consequencia', 'argumento', 'contraponto', 'conclusao'],
    rationale:
      'Ordem causal do Esquema nº 2: apresenta o fenómeno (Tese), investiga as Causas na raiz, detalha as Consequências ("Em consequência disso,") e conclui.',
    stepReasons: {
      tese: '1º na abertura: situa o fenómeno antes de explicar origens e efeitos.',
      causa: 'Logo após a abertura: estabelece a origem do problema ("Por quê?").',
      evidencia: 'Apoia o nexo entre causa e impacto com dados de domínio público.',
      consequencia: 'Depois da causa: mostra os desdobramentos práticos ("Em consequência disso,").',
      conclusao: 'Último passo: sugere medidas que atuem sobre a raiz identificada.',
    },
  },
  'esquema-3': {
    order: ['tese', 'argumento', 'evidencia', 'contraponto', 'causa', 'consequencia', 'conclusao'],
    rationale:
      'Ordem equilibrada do Esquema nº 3: contextualiza a controvérsia sem radicalismo, expõe argumentos favoráveis + factos, apresenta o contraponto e conclui com posição ponderada.',
    stepReasons: {
      tese: '1º na abertura: enuncia o debate polêmico de modo imparcial.',
      argumento: 'Primeiro bloco do corpo: desenvolve os aspetos favoráveis.',
      evidencia: 'Reforça os pontos analisados com factos notórios.',
      contraponto: 'Segundo bloco do corpo: contrapõe objeções ("Outros, porém,").',
      conclusao: 'Último passo: assume posicionamento equilibrado após pesar ambos os lados.',
    },
  },
  'esquema-4': {
    order: ['tese', 'causa', 'evidencia', 'consequencia', 'argumento', 'contraponto', 'conclusao'],
    rationale:
      'Ordem temporal do Esquema nº 4: fixa o tema no presente, recua às raízes históricas, evidencia a transição até à atualidade e sintetiza a evolução.',
    stepReasons: {
      tese: '1º na abertura: apresenta o processo evolutivo no contexto atual.',
      causa: 'Representa a origem histórica ou época mais distante.',
      evidencia: 'Ilustra marcos históricos públicos da transição temporal.',
      consequencia: 'Mostra o resultado na época mais próxima e atualidade.',
      conclusao: 'Último passo: extrai lição histórica do percurso.',
    },
  },
  'esquema-5-v1': {
    order: ['tese', 'argumento', 'evidencia', 'contraponto', 'causa', 'consequencia', 'conclusao'],
    rationale:
      'Ordem espacial por regiões (Esquema nº 5 V1): situa o contraste geográfico, analisa a primeira área, contrapõe a segunda área e fecha com integração.',
    stepReasons: {
      tese: '1º na abertura: enuncia a assimetria territorial em análise.',
      argumento: 'Descreve as características da primeira área geográfica.',
      evidencia: 'Ancora os contrastes regionais com dados públicos.',
      contraponto: 'Introduz a segunda região em contraste ("Por outro lado,").',
      conclusao: 'Último passo: propõe equilíbrio entre as regiões comparadas.',
    },
  },
  'esquema-5-v2': {
    order: ['tese', 'argumento', 'contraponto', 'evidencia', 'causa', 'consequencia', 'conclusao'],
    rationale:
      'Ordem comparativa por aspetos (Esquema nº 5 V2): coloca cada critério lado a lado confrontando as duas realidades antes da síntese.',
    stepReasons: {
      tese: '1º na abertura: define os dois polos comparados.',
      argumento: 'Apresenta o primeiro aspeto comparativo.',
      contraponto: 'Confronta diretamente a realidade oposta no mesmo eixo.',
      evidencia: 'Comprova a discrepância entre critérios com indicadores públicos.',
      conclusao: 'Último passo: sintetiza os critérios rumo à integração.',
    },
  },
  'esquema-6': {
    order: ['tese', 'evidencia', 'causa', 'argumento', 'consequencia', 'contraponto', 'conclusao'],
    rationale:
      'Ordem crítica do Esquema nº 6: abre com perplexidade comedida, antecipa Factos de conhecimento público antes do juízo crítico para ganhar credibilidade, e fecha com reflexão ética.',
    stepReasons: {
      tese: '1º na abertura: formula a contradição com sobriedade e sem explosões emocionais.',
      evidencia: 'Vem cedo no corpo: factos notórios legitimam a crítica que se segue.',
      causa: 'Explica escolhas estruturais que geram a contradição.',
      argumento: 'Aprofunda a análise crítica com eufemismo e rigor.',
      conclusao: 'Último passo: observação crítica incisiva e expectativa social.',
    },
  },
  'piramide-invertida': {
    order: ['tese', 'evidencia', 'consequencia', 'causa', 'argumento', 'contraponto', 'conclusao'],
    rationale:
      'Ordem da Pirâmide Invertida: entrega o facto/conclusão central logo no topo (Lead), seguido imediatamente pelas Evidências mais fortes e impactos, deixando antecedentes por último.',
    stepReasons: {
      tese: '1º absoluto (Lead): responde logo ao essencial sem suspense.',
      evidencia: '2º lugar: dados e provas principais sustentam o Lead de imediato.',
      consequencia: '3º lugar: impactos práticos e quem é afetado agora.',
      causa: 'Base do texto: antecedentes e raízes para quem lê até ao fim.',
      conclusao: 'Fecho breve com perspetiva ou desdobramento futuro.',
    },
  },
  scqa: {
    order: ['tese', 'causa', 'argumento', 'evidencia', 'contraponto', 'consequencia', 'conclusao'],
    rationale:
      'Ordem SCQA (Barbara Minto): situa o consenso + complicação (Causa da rutura), formula a Resposta/Tese, sustenta com pilares lógicos e evidências, e encaminha a execução.',
    stepReasons: {
      tese: 'Enquadra a Situação consensual e a Resposta governante do texto.',
      causa: 'Explica a Complicação que rompeu o equilíbrio e gerou a Questão.',
      argumento: 'Pilares estruturais que comprovam a Resposta recomendada.',
      evidencia: 'Dados objetivos que validam cada pilar da resposta.',
      conclusao: 'Plano prático de ação e critério de sucesso.',
    },
  },
  toulmin: {
    order: ['tese', 'evidencia', 'argumento', 'contraponto', 'causa', 'consequencia', 'conclusao'],
    rationale:
      'Ordem Toulmin: afirma a Alegação qualificada, apresenta logo os Dados (Grounds), explica a Garantia lógica (Argumento), antecipa e refuta o Contraponto e conclui.',
    stepReasons: {
      tese: '1º lugar (Claim): alegação clara com qualificador de escopo.',
      evidencia: '2º lugar (Grounds): dados concretos em que a alegação se apoia.',
      argumento: '3º lugar (Warrant): princípio lógico que liga os dados à alegação.',
      contraponto: '4º lugar (Rebuttal): antecipa a objeção mais forte e mostra por que não invalida a tese.',
      conclusao: 'Fecho qualificado reafirmando a validade dentro das condições dadas.',
    },
  },
  'problema-solucao': {
    order: ['tese', 'causa', 'consequencia', 'argumento', 'evidencia', 'contraponto', 'conclusao'],
    rationale:
      'Ordem Problema → Causa → Solução (Monroe): diagnostica a urgência do problema, expõe causas e consequências da inércia, detalha a proposta executável e fecha com visualização.',
    stepReasons: {
      tese: '1º lugar: capta atenção e delimita o problema urgente.',
      causa: '2º lugar: identifica as raízes que precisam ser atacadas.',
      consequencia: '3º lugar: prova o custo da inércia antes de apresentar a solução.',
      evidencia: 'Comprova a viabilidade com casos ou dados públicos.',
      contraponto: 'Antecipação de obstáculos à implementação da proposta.',
      conclusao: 'Proposta completa (Agente + Meio + Finalidade) e visão de futuro.',
    },
  },
  dialetica: {
    order: ['tese', 'argumento', 'evidencia', 'contraponto', 'causa', 'consequencia', 'conclusao'],
    rationale:
      'Ordem Dialética: expõe a Tese e os seus fundamentos iniciais, confronta-os com a Antítese (Contraponto) e resolve a tensão numa Síntese integradora.',
    stepReasons: {
      tese: '1º lugar: formula a proposição inicial com força e clareza.',
      argumento: 'Desenvolve a consistência interna da Tese antes da crítica.',
      contraponto: 'Antítese: introduz contradições e limites reais do ponto de partida.',
      evidencia: 'Factos que demonstram a tensão entre tese e antítese.',
      conclusao: 'Síntese: integra os elementos válidos num patamar superior.',
    },
  },
  tutorial: {
    order: ['tese', 'causa', 'argumento', 'evidencia', 'consequencia', 'contraponto', 'conclusao'],
    rationale:
      'Ordem instrucional: define objetivo e pré-requisitos primeiro, encadeia passos sequenciais, ilustra com exemplo prático e fecha com verificação.',
    stepReasons: {
      tese: '1º lugar: define o objetivo final do guia prático.',
      causa: 'Pré-requisitos ou preparação inicial antes de executar.',
      argumento: 'Etapas principais ordenadas em sequência lógica.',
      evidencia: 'Exemplo concreto do comando ou resultado esperado.',
      conclusao: 'Critério de verificação final e próximos passos.',
    },
  },
  recensao: {
    order: ['tese', 'argumento', 'evidencia', 'contraponto', 'causa', 'consequencia', 'conclusao'],
    rationale:
      'Ordem da Recensão Crítica: contextualiza a obra, sintetiza as suas teses, cita evidências do texto, pondera méritos e limitações (Contraponto) e conclui com juízo.',
    stepReasons: {
      tese: '1º lugar: identifica autor, obra e problema central examinado.',
      argumento: 'Síntese fiel das ideias principais defendidas na obra.',
      evidencia: 'Excertos, capítulos ou métodos que ilustram a abordagem do autor.',
      contraponto: 'Avaliação equilibrada entre pontos fortes e limitações.',
      conclusao: 'Balanço crítico final e recomendação ao leitor.',
    },
  },
};


