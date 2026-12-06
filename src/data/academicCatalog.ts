import type {
  AcademicMeta,
  CitationStyleId,
  CslReference,
  InstitutionProfile,
  JuryQuestion,
  MethodologyDefinition,
  ProjectCompass,
  ProjectConfig,
  SourceRef,
  WorkModeDefinition,
} from '../types/editor';

// ============================================================================
// Academic & Normative Catalog (Scriptorium v3)
// Every normative/methodological entry includes a verifiable SourceRef.
// ============================================================================

export const SOURCE_REFS: Record<string, SourceRef> = {
  BOOTH_CRAFT: {
    id: 'src-booth-craft',
    type: 'livro',
    citation: 'Booth, W. C., Colomb, G. G., & Williams, J. M. The Craft of Research (tema → pergunta → problema → afirmação).',
    status: 'a_confirmar',
  },
  ELBOW_FREEWRITING: {
    id: 'src-elbow-freewriting',
    type: 'livro',
    citation: 'Elbow, P. (1973). Writing Without Teachers (escrita livre).',
    status: 'a_confirmar',
  },
  BOICE_SESSIONS: {
    id: 'src-boice-sessions',
    type: 'livro',
    citation: 'Boice, R. (1990). Professors as Writers (sessões curtas e regulares de escrita).',
    status: 'a_confirmar',
  },
  APA7: {
    id: 'src-apa7',
    type: 'norma',
    citation: 'American Psychological Association. Publication Manual of the American Psychological Association (7th ed., 2020).',
    edition: '7th ed. (2019/2020)',
    locator: 'Chapters 2, 7, 8, 9, 10',
    status: 'verificado',
    verifiedDate: '2026-12-06',
  },
  APA6: {
    id: 'src-apa6',
    type: 'norma',
    citation: 'American Psychological Association. Publication Manual of the American Psychological Association (6th ed., 2010).',
    edition: '6th ed. (2009/2010)',
    locator: 'Chapters 2, 6, 7, 8',
    status: 'a_confirmar',
  },
  ABNT_14724_2024: {
    id: 'src-abnt-14724-2024',
    type: 'norma',
    citation: 'ABNT NBR 14724:2024 — Informação e documentação: Trabalhos acadêmicos — Apresentação.',
    edition: '2024',
    status: 'verificado',
    verifiedDate: '2026-12-06',
  },
  ABNT_14724_2011: {
    id: 'src-abnt-14724-2011',
    type: 'norma',
    citation: 'ABNT NBR 14724:2011 — Informação e documentação: Trabalhos acadêmicos — Apresentação (versão clássica).',
    edition: '2011',
    status: 'verificado',
    verifiedDate: '2026-12-06',
  },
  ABNT_10520_2023: {
    id: 'src-abnt-10520-2023',
    type: 'norma',
    citation: 'ABNT NBR 10520:2023 — Informação e documentação: Citações em documentos — Apresentação.',
    edition: '2023',
    status: 'verificado',
    verifiedDate: '2026-12-06',
  },
  ABNT_6023_2018: {
    id: 'src-abnt-6023-2018',
    type: 'norma',
    citation: 'ABNT NBR 6023:2018 — Informação e documentação: Referências — Elaboração.',
    edition: '2018',
    status: 'verificado',
    verifiedDate: '2026-12-06',
  },
  NP_ISO_690_2024: {
    id: 'src-np-iso-690-2024',
    type: 'norma',
    citation: 'IPQ — NP ISO 690:2024 / ISO 690:2021 — Informação e documentação: Diretrizes para referências bibliográficas e citações.',
    edition: '2024',
    status: 'verificado',
    verifiedDate: '2026-12-06',
  },
  NP_405: {
    id: 'src-np-405',
    type: 'norma',
    citation: 'IPQ — Norma Portuguesa NP 405-1/4 — Informação e documentação: Referências bibliográficas (série clássica).',
    edition: '1994–2002',
    status: 'verificado',
    verifiedDate: '2026-12-06',
  },
  VANCOUVER_ICMJE: {
    id: 'src-icmje',
    type: 'norma',
    citation: 'ICMJE — Recommendations for the Conduct, Reporting, Editing, and Publication of Scholarly Work in Medical Journals (Citing Medicine / NLM).',
    edition: '2024',
    status: 'a_confirmar',
  },
  IEEE_STYLE: {
    id: 'src-ieee',
    type: 'norma',
    citation: 'IEEE Reference Guide — IEEE Editorial Style Manual.',
    edition: '2023',
    status: 'a_confirmar',
  },
  CHICAGO_17: {
    id: 'src-chicago',
    type: 'norma',
    citation: 'University of Chicago Press. The Chicago Manual of Style (17th/18th ed.).',
    edition: '17th/18th ed.',
    status: 'a_confirmar',
  },
  SWALES_CARS: {
    id: 'src-swales',
    type: 'livro',
    citation: 'Swales, J. M. (1990; 2004). Genre Analysis & Research Genres: Explorations and Applications (CARS Model). Cambridge University Press.',
    edition: '2004',
    status: 'a_confirmar',
  },
  TOULMIN_ARG: {
    id: 'src-toulmin',
    type: 'livro',
    citation: 'Toulmin, S. E. (2003). The Uses of Argument (Updated ed.). Cambridge University Press.',
    edition: '2003',
    status: 'a_confirmar',
  },
  WESTON_ARG: {
    id: 'src-weston',
    type: 'livro',
    citation: 'Weston, A. (2018). A Rulebook for Arguments (5th ed.). Hackett Publishing.',
    edition: '5th ed.',
    status: 'a_confirmar',
  },
  CRESWELL_METHODS: {
    id: 'src-creswell',
    type: 'livro',
    citation: 'Creswell, J. W., & Creswell, J. D. (2023). Research Design: Qualitative, Quantitative, and Mixed Methods Approaches (6th ed.). SAGE.',
    edition: '6th ed.',
    status: 'a_confirmar',
  },
  ECO_TESE: {
    id: 'src-eco',
    type: 'livro',
    citation: 'Eco, U. (2015). How to Write a Thesis (Como se faz uma tese). MIT Press / Presença.',
    edition: '2015',
    status: 'a_confirmar',
  },
  PRISMA_2020: {
    id: 'src-prisma-2020',
    type: 'consenso',
    citation: 'Page, M. J., et al. (2021). The PRISMA 2020 statement: an updated guideline for reporting systematic reviews. BMJ, 372, n71.',
    edition: '2020/2021',
    status: 'a_confirmar',
  },
  PRISMA_SCR: {
    id: 'src-prisma-scr',
    type: 'consenso',
    citation: 'Tricco, A. C., et al. (2018). PRISMA Extension for Scoping Reviews (PRISMA-ScR). Annals of Internal Medicine, 169(7), 467–473.',
    edition: '2018',
    status: 'a_confirmar',
  },
  CONSORT_2010: {
    id: 'src-consort',
    type: 'consenso',
    citation: 'Schulz, K. F., Altman, D. G., & Moher, D. (2010). CONSORT 2010 Statement: updated guidelines for reporting parallel group randomised trials. BMJ, 340, c332.',
    edition: '2010',
    status: 'a_confirmar',
  },
  STROBE_2007: {
    id: 'src-strobe',
    type: 'consenso',
    citation: 'von Elm, E., et al. (2007). The STROBE statement: guidelines for reporting observational studies. The Lancet, 370(9596), 1453–1457.',
    edition: '2007',
    status: 'a_confirmar',
  },
  COREQ_2007: {
    id: 'src-coreq',
    type: 'consenso',
    citation: 'Tong, A., Sainsbury, P., & Craig, J. (2007). Consolidated criteria for reporting qualitative research (COREQ). International Journal for Quality in Health Care, 19(6), 349–357.',
    edition: '2007',
    status: 'a_confirmar',
  },
  GRAMMS_2008: {
    id: 'src-gramms',
    type: 'consenso',
    citation: "O'Cathain, A., Murphy, E., & Nicholl, J. (2008). The quality of mixed methods studies in health services research (GRAMMS). Journal of Health Services Research & Policy, 13(2), 92–98.",
    edition: '2008',
    status: 'a_confirmar',
  },
  YIN_CASE_STUDY: {
    id: 'src-yin',
    type: 'livro',
    citation: 'Yin, R. K. (2018). Case Study Research and Applications: Design and Methods (6th ed.). SAGE.',
    edition: '6th ed.',
    status: 'a_confirmar',
  },
  PEFFERS_DSRM: {
    id: 'src-dsrm',
    type: 'artigo',
    citation: 'Peffers, K., Tuunanen, T., Rothenberger, M. A., & Chatterjee, S. (2007). A Design Science Research Methodology for Information Systems Research. JMIS, 24(3), 45–77.',
    edition: '2007',
    status: 'a_confirmar',
  },
  SANRA_2019: {
    id: 'src-sanra',
    type: 'artigo',
    citation: 'Baethge, C., Goldbeck-Wood, S., & Mertens, S. (2019). SANRA—a scale for the quality assessment of narrative review articles. Research Integrity and Peer Review, 4, 5.',
    edition: '2019',
    status: 'a_confirmar',
  },
  GIL_METODOS: {
    id: 'src-gil',
    type: 'livro',
    citation: 'Gil, A. C. (2022). Como Elaborar Projetos de Pesquisa (7.ª ed.). Atlas.',
    edition: '7.ª ed.',
    status: 'a_confirmar',
  },
};

export const DEFAULT_WORK_MODES: WorkModeDefinition[] = [
  {
    id: 'web',
    name: 'Artigo de Website',
    shortName: 'Website',
    description: 'Ensaio, tutorial ou artigo digital com Front-Matter YAML, SEO e retórica estruturada.',
    isAcademic: false,
    defaultProfileId: 'apa-7-student',
    defaultStyleId: 'esquema-1',
    requiredSections: ['Introdução com Tese', 'Desenvolvimento', 'Conclusão'],
    optionalSections: ['Pré-requisitos', 'Exemplos Práticos', 'Perguntas Frequentes'],
    sourceRef: SOURCE_REFS.APA7,
  },
  {
    id: 'artigo-cientifico',
    name: 'Artigo Científico (IMRaD)',
    shortName: 'Artigo Científico',
    description: 'Manuscrito estruturado segundo o padrão internacional IMRaD (Introdução, Método, Resultados, Discussão).',
    isAcademic: true,
    defaultProfileId: 'apa-7-professional',
    defaultStyleId: 'toulmin',
    requiredSections: [
      'Introdução',
      'Metodologia',
      'Resultados',
      'Discussão',
      'Considerações Finais',
      'Referências',
    ],
    optionalSections: ['Revisão da Literatura', 'Limitações e Trabalhos Futuros', 'Apêndices'],
    sourceRef: SOURCE_REFS.APA7,
  },
  {
    id: 'monografia',
    name: 'Monografia / TCC',
    shortName: 'Monografia',
    description: 'Trabalho de conclusão de licenciatura/graduação com capa institucional, revisão teórica e estudo empírico.',
    isAcademic: true,
    defaultProfileId: 'apa-7-student',
    defaultStyleId: 'esquema-1',
    requiredSections: [
      'Introdução',
      'Enquadramento Teórico',
      'Metodologia',
      'Apresentação e Discussão dos Resultados',
      'Conclusão',
      'Referências',
    ],
    optionalSections: ['Dedicatória', 'Agradecimentos', 'Lista de Abreviaturas', 'Apêndices'],
    sourceRef: SOURCE_REFS.ABNT_14724_2024,
  },
  {
    id: 'dissertacao',
    name: 'Dissertação de Mestrado',
    shortName: 'Dissertação',
    description: 'Investigação aprofundada de mestrado com problema delimitado, estado da arte crítico e validação metodológica.',
    isAcademic: true,
    defaultProfileId: 'apa-7-student',
    defaultStyleId: 'toulmin',
    requiredSections: [
      'Introdução',
      'Estado da Arte e Fundamentação Teórica',
      'Metodologia de Investigação',
      'Análise e Discussão dos Resultados',
      'Conclusões e Contributos',
      'Referências',
    ],
    optionalSections: ['Resumo e Abstract', 'Lista de Figuras e Tabelas', 'Anexos'],
    sourceRef: SOURCE_REFS.ECO_TESE,
  },
  {
    id: 'tese',
    name: 'Tese de Doutoramento',
    shortName: 'Tese',
    description: 'Contributo científico original ao conhecimento com defesa de tese central, capítulos empíricos e rigor epistemológico.',
    isAcademic: true,
    defaultProfileId: 'apa-7-professional',
    defaultStyleId: 'dialetica',
    requiredSections: [
      'Introdução e Tese Central',
      'Revisão Sistemática e Quadro Teórico',
      'Desenho Metodológico e Epistemologia',
      'Estudo Empírico e Evidências',
      'Discussão Crítica e Implicações',
      'Conclusão Original',
      'Referências',
    ],
    optionalSections: ['Publicações Associadas', 'Protocolo Ético', 'Apêndices'],
    sourceRef: SOURCE_REFS.ECO_TESE,
  },
  {
    id: 'projeto-pesquisa',
    name: 'Projeto de Pesquisa',
    shortName: 'Projeto',
    description: 'Proposta prévia de investigação com problema, justificação, objetivos, metodologia viável e cronograma.',
    isAcademic: true,
    defaultProfileId: 'apa-7-student',
    defaultStyleId: 'problema-solucao',
    requiredSections: [
      'Tema e Delimitação do Problema',
      'Justificação e Relevância',
      'Objetivos (Geral e Específicos)',
      'Fundamentação Teórica Preliminar',
      'Metodologia Proposta',
      'Cronograma e Viabilidade',
      'Referências',
    ],
    optionalSections: ['Hipóteses / Pressupostos', 'Orçamento', 'Considerações Éticas'],
    sourceRef: SOURCE_REFS.GIL_METODOS,
  },
  {
    id: 'livre',
    name: 'Texto Livre',
    shortName: 'Livre',
    description: 'Escrita flexível sem imposição estrutural rígida, mantendo todos os recursos de apoio redacional e gráficos.',
    isAcademic: false,
    defaultProfileId: 'apa-7-student',
    defaultStyleId: 'esquema-1',
    requiredSections: ['Texto Principal'],
    optionalSections: ['Notas', 'Referências'],
    sourceRef: SOURCE_REFS.WESTON_ARG,
  },
];

export const DEFAULT_METHODOLOGIES: MethodologyDefinition[] = [
  {
    id: 'experimental',
    name: 'Experimental / Ensaio Controlado',
    nature: 'aplicada',
    approach: 'quantitativa',
    summary: 'Manipulação controlada de variáveis independentes com grupo de controlo/aleatorização para testar causalidade.',
    reportingGuidelineName: 'CONSORT 2010',
    checklistItems: [
      { id: 'consort-1', sectionHint: 'Introdução', label: 'Justificar o contexto científico e explicitar hipóteses ou objetivos específicos.' },
      { id: 'consort-2', sectionHint: 'Metodologia', label: 'Detalhar critérios de elegibilidade dos participantes e contexto da recolha.' },
      { id: 'consort-3', sectionHint: 'Metodologia', label: 'Descrever intervenções de cada grupo com rigor suficiente para replicação.' },
      { id: 'consort-4', sectionHint: 'Metodologia', label: 'Explicitar cálculo amostral, método de aleatorização e ocultação (blinding).' },
      { id: 'consort-5', sectionHint: 'Resultados', label: 'Apresentar fluxo dos participantes, desvios e tamanhos de efeito (IC 95%).' },
    ],
    recommendedSections: [
      { title: 'Desenho Experimental e Variáveis', prompt: 'Defina variável independente, dependente, de controlo e hipóteses nula/alternativa.' },
      { title: 'Participantes e Aleatorização', prompt: 'Descreva critérios de inclusão/exclusão, dimensão amostral e método de atribuição aos grupos.' },
      { title: 'Protocolo de Intervenção e Instrumentos', prompt: 'Especifique materiais, validação dos instrumentos e procedimentos éticos.' },
      { title: 'Análise Estatística e Resultados', prompt: 'Reporte testes paramétricos/não-paramétricos, p-valores exatos e magnitudes de efeito.' },
    ],
    sourceRef: SOURCE_REFS.CONSORT_2010,
  },
  {
    id: 'observacional',
    name: 'Observacional / Coorte / Transversal',
    nature: 'aplicada',
    approach: 'quantitativa',
    summary: 'Observação sistemática de fenómenos ou associações sem manipulação direta da variável independente.',
    reportingGuidelineName: 'STROBE',
    checklistItems: [
      { id: 'strobe-1', sectionHint: 'Metodologia', label: 'Indicar claramente o desenho (coorte, caso-controlo ou transversal) no título ou método.' },
      { id: 'strobe-2', sectionHint: 'Metodologia', label: 'Definir variáveis de exposição, desfechos, confundidores e modificadores de efeito.' },
      { id: 'strobe-3', sectionHint: 'Metodologia', label: 'Explicitar estratégias para mitigar vieses de seleção e informação.' },
      { id: 'strobe-4', sectionHint: 'Resultados', label: 'Reportar dados em falta (missing data) e análises ajustadas vs. não ajustadas.' },
    ],
    recommendedSections: [
      { title: 'Desenho do Estudo e Contexto', prompt: 'Indique o período, local e tipo de estudo observacional.' },
      { title: 'Variáveis e Controlo de Vieses', prompt: 'Liste desfechos, preditores, confundidores e fontes de dados.' },
      { title: 'Resultados Descritivos e Modelos Ajustados', prompt: 'Apresente características da amostra e estimativas de associação ajustadas.' },
    ],
    sourceRef: SOURCE_REFS.STROBE_2007,
  },
  {
    id: 'survey',
    name: 'Inquérito / Levantamento (Survey)',
    nature: 'aplicada',
    approach: 'quantitativa',
    summary: 'Recolha padronizada junto de amostras representativas através de questionários validados.',
    reportingGuidelineName: 'AAPOR / CHERRIES',
    checklistItems: [
      { id: 'surv-1', sectionHint: 'Metodologia', label: 'Definir população-alvo, moldura amostral e técnica de amostragem.' },
      { id: 'surv-2', sectionHint: 'Metodologia', label: 'Reportar fiabilidade (ex.: Alfa de Cronbach / McDonald Omega) e pré-teste do instrumento.' },
      { id: 'surv-3', sectionHint: 'Resultados', label: 'Informar taxa de resposta, taxa de conclusão e tratamento de não-respostas.' },
    ],
    recommendedSections: [
      { title: 'População e Amostragem', prompt: 'Justifique a dimensão amostral e o método probabilístico ou não-probabilístico.' },
      { title: 'Construção e Validação do Questionário', prompt: 'Descreva escalas usadas (ex.: Likert), estudo-piloto e consistência interna.' },
      { title: 'Análise dos Dados', prompt: 'Reporte estatísticas descritivas, testes inferenciais e taxa de resposta.' },
    ],
    sourceRef: SOURCE_REFS.CRESWELL_METHODS,
  },
  {
    id: 'qualitativa',
    name: 'Qualitativa (Entrevistas / Etnografia / Fenomenologia)',
    nature: 'básica',
    approach: 'qualitativa',
    summary: 'Compreensão profunda de significados, discursos e práticas em contexto naturalista.',
    reportingGuidelineName: 'COREQ / SRQR',
    checklistItems: [
      { id: 'coreq-1', sectionHint: 'Metodologia', label: 'Declarar reflexividade, credenciais e relação prévia dos investigadores com os participantes.' },
      { id: 'coreq-2', sectionHint: 'Metodologia', label: 'Justificar seleção intencional e critério de saturação teórica dos dados.' },
      { id: 'coreq-3', sectionHint: 'Metodologia', label: 'Descrever guião de entrevista, gravação, transcrição e codificação temática.' },
      { id: 'coreq-4', sectionHint: 'Resultados', label: 'Incluir excertos literais anonimizados que sustentem cada categoria emergente.' },
    ],
    recommendedSections: [
      { title: 'Posicionamento Epistemológico e Reflexividade', prompt: 'Explicite a tradição qualitativa (análise temática, teoria fundamentada, fenomenologia).' },
      { title: 'Participantes e Saturação', prompt: 'Descreva amostragem intencional, consentimento informado e critério de encerramento.' },
      { title: 'Procedimentos de Recolha e Codificação', prompt: 'Detalhe o guião, triangulação e auditoria entre codificadores.' },
      { title: 'Categorias Emergentes e Evidências Discursivas', prompt: 'Apresente temas articulados com citações diretas dos participantes.' },
    ],
    sourceRef: SOURCE_REFS.COREQ_2007,
  },
  {
    id: 'mista',
    name: 'Métodos Mistos (Quantitativo + Qualitativo)',
    nature: 'aplicada',
    approach: 'mista',
    summary: 'Integração deliberada de dados numéricos e qualitativos (desenho convergente, sequencial explicativo ou exploratório).',
    reportingGuidelineName: 'GRAMMS',
    checklistItems: [
      { id: 'gramms-1', sectionHint: 'Metodologia', label: 'Justificar explicitamente por que a abordagem mista é superior a um método isolado.' },
      { id: 'gramms-2', sectionHint: 'Metodologia', label: 'Especificar sequência (QUAN->qual, QUAL->quan ou convergente) e prioridade das vertentes.' },
      { id: 'gramms-3', sectionHint: 'Resultados', label: 'Demonstrar onde e como ocorreu a integração (joint displays / meta-inferências).' },
    ],
    recommendedSections: [
      { title: 'Desenho Misto e Justificação da Integração', prompt: 'Indique a notação do desenho (ex.: QUAN -> qual) e o ponto de interface.' },
      { title: 'Fase Quantitativa', prompt: 'Detalhe amostra, variáveis e testes estatísticos.' },
      { title: 'Fase Qualitativa', prompt: 'Detalhe participantes, entrevistas e codificação.' },
      { title: 'Integração e Meta-inferências', prompt: 'Compare convergências, divergências e expansões entre ambas as fontes.' },
    ],
    sourceRef: SOURCE_REFS.GRAMMS_2008,
  },
  {
    id: 'estudo-de-caso',
    name: 'Estudo de Caso (Único ou Múltiplo)',
    nature: 'aplicada',
    approach: 'qualitativa',
    summary: 'Investigação empírica de um fenómeno contemporâneo em profundidade no seu contexto real (Yin).',
    reportingGuidelineName: 'Yin / Stake Case Study Protocol',
    checklistItems: [
      { id: 'yin-1', sectionHint: 'Metodologia', label: 'Definir claramente as fronteiras do caso (unidade de análise e contexto).' },
      { id: 'yin-2', sectionHint: 'Metodologia', label: 'Garantir triangulação de múltiplas fontes (documentos, entrevistas, observação).' },
      { id: 'yin-3', sectionHint: 'Metodologia', label: 'Explicitar protocolo de estudo de caso para assegurar fiabilidade.' },
    ],
    recommendedSections: [
      { title: 'Delimitação do Caso e Proposições', prompt: 'Defina a unidade de análise e justifique caso único vs. casos múltiplos.' },
      { title: 'Protocolo e Triangulação de Fontes', prompt: 'Combine evidências documentais, entrevistas e observação direta.' },
      { title: 'Análise Intra-caso e Inter-casos', prompt: 'Construa correspondência de padrões e explique explicações rivais.' },
    ],
    sourceRef: SOURCE_REFS.YIN_CASE_STUDY,
  },
  {
    id: 'pesquisa-acao',
    name: 'Investigação-Ação / Pesquisa-Ação',
    nature: 'aplicada',
    approach: 'qualitativa',
    summary: 'Ciclos iterativos de planeamento, ação, observação e reflexão em colaboração com os participantes.',
    reportingGuidelineName: 'Ciclo Investigação-Ação',
    checklistItems: [
      { id: 'pa-1', sectionHint: 'Metodologia', label: 'Descrever diagnóstico participativo inicial e papel dos atores locais.' },
      { id: 'pa-2', sectionHint: 'Metodologia', label: 'Documentar cada ciclo iterativo (planear, agir, observar, refletir).' },
      { id: 'pa-3', sectionHint: 'Discussão', label: 'Avaliar mudanças produzidas e aprendizagens transferíveis.' },
    ],
    recommendedSections: [
      { title: 'Diagnóstico Situacional e Coparticipação', prompt: 'Apresente o contexto e o envolvimento ético dos participantes.' },
      { title: 'Ciclos de Intervenção e Reflexão', prompt: 'Registe alterações implementadas entre o Ciclo 1 e os ciclos seguintes.' },
      { title: 'Avaliação da Transformação', prompt: 'Compare indicadores iniciais com resultados pós-intervenção.' },
    ],
    sourceRef: SOURCE_REFS.GIL_METODOS,
  },
  {
    id: 'design-science',
    name: 'Design Science Research (DSRM)',
    nature: 'aplicada',
    approach: 'mista',
    summary: 'Conceção, desenvolvimento e avaliação rigorosa de artefactos (modelos, software, processos) para resolver problemas reais.',
    reportingGuidelineName: 'DSRM (Peffers et al.)',
    checklistItems: [
      { id: 'dsrm-1', sectionHint: 'Introdução', label: 'Demonstrar a relevância prática do problema e requisitos do artefacto.' },
      { id: 'dsrm-2', sectionHint: 'Metodologia', label: 'Descrever arquitetura/conceção do artefacto ancorada em teoria kernel.' },
      { id: 'dsrm-3', sectionHint: 'Resultados', label: 'Avaliar o artefacto empiricamente (utilidade, eficácia, desempenho ou usabilidade).' },
    ],
    recommendedSections: [
      { title: 'Identificação do Problema e Requisitos', prompt: 'Deduza requisitos funcionais e não-funcionais a partir da literatura e contexto.' },
      { title: 'Conceção e Desenvolvimento do Artefacto', prompt: 'Apresente arquitetura, decisões de desenho e protótipo.' },
      { title: 'Demonstração e Avaliação Empírica', prompt: 'Aplique métricas objetivas para validar o artefacto perante os requisitos.' },
    ],
    sourceRef: SOURCE_REFS.PEFFERS_DSRM,
  },
  {
    id: 'revisao-sistematica',
    name: 'Revisão Sistemática / Meta-análise',
    nature: 'básica',
    approach: 'mista',
    summary: 'Síntese rigorosa e reprodutível de estudos primários segundo protocolo explícito e critério PRISMA 2020.',
    reportingGuidelineName: 'PRISMA 2020',
    checklistItems: [
      { id: 'prisma-1', sectionHint: 'Metodologia', label: 'Formular pergunta estruturada (PICO/PCC) e registo de protocolo (ex.: PROSPERO/OSF).' },
      { id: 'prisma-2', sectionHint: 'Metodologia', label: 'Apresentar estratégia de busca booleana completa para todas as bases de dados.' },
      { id: 'prisma-3', sectionHint: 'Metodologia', label: 'Definir critérios de elegibilidade, triagem por dois revisores e avaliação de risco de viés.' },
      { id: 'prisma-4', sectionHint: 'Resultados', label: 'Incluir diagrama de fluxo PRISMA 2020 com contagens exatas de identificação, triagem e inclusão.' },
    ],
    recommendedSections: [
      { title: 'Protocolo e Critérios de Elegibilidade (PICO)', prompt: 'Defina população, intervenção/exposição, comparador, desfecho e janela temporal.' },
      { title: 'Fontes de Informação e Strings de Busca', prompt: 'Liste bases consultadas (Scopus, Web of Science, PubMed, SciELO) e datas da pesquisa.' },
      { title: 'Seleção, Extração e Risco de Viés', prompt: 'Explique triagem independente e instrumento de qualidade metodológica.' },
      { title: 'Síntese dos Resultados e Fluxo PRISMA', prompt: 'Insira o diagrama PRISMA e síntese tabular dos estudos incluídos.' },
    ],
    sourceRef: SOURCE_REFS.PRISMA_2020,
  },
  {
    id: 'revisao-escopo',
    name: 'Revisão de Escopo (Scoping Review)',
    nature: 'básica',
    approach: 'qualitativa',
    summary: 'Mapeamento abrangente da extensão, natureza e lacunas da literatura sobre conceitos amplos ou emergentes.',
    reportingGuidelineName: 'PRISMA-ScR',
    checklistItems: [
      { id: 'scr-1', sectionHint: 'Metodologia', label: 'Definir questão segundo mnemónica PCC (População, Conceito, Contexto).' },
      { id: 'scr-2', sectionHint: 'Metodologia', label: 'Incluir literatura cinzenta quando pertinente ao mapeamento conceptual.' },
      { id: 'scr-3', sectionHint: 'Resultados', label: 'Apresentar mapa visual/tabular das lacunas e tendências temáticas.' },
    ],
    recommendedSections: [
      { title: 'Enquadramento PCC e Protocolo', prompt: 'Justifique a escolha pela revisão de escopo em vez de revisão sistemática.' },
      { title: 'Estratégia de Mapeamento', prompt: 'Documente bases, literatura cinzenta e processo de extração.' },
      { title: 'Mapeamento Temático e Lacunas', prompt: 'Sintetize conceitos-chave, evolução temporal e agenda de pesquisa futura.' },
    ],
    sourceRef: SOURCE_REFS.PRISMA_SCR,
  },
  {
    id: 'revisao-narrativa',
    name: 'Revisão Narrativa / Estado da Arte Crítico',
    nature: 'teórica',
    approach: 'teórica',
    summary: 'Síntese interpretativa e crítica de marcos teóricos e debates científicos sem protocolo meta-analítico exaustivo.',
    reportingGuidelineName: 'SANRA',
    checklistItems: [
      { id: 'sanra-1', sectionHint: 'Introdução', label: 'Justificar a importância da síntese crítica e formular questões orientadoras claras.' },
      { id: 'sanra-2', sectionHint: 'Metodologia', label: 'Explicar critérios de seleção dos textos seminais e contemporâneos.' },
      { id: 'sanra-3', sectionHint: 'Discussão', label: 'Contrastar escolas de pensamento sem enviesamento seletivo de evidências.' },
    ],
    recommendedSections: [
      { title: 'Objetivos da Revisão e Critérios de Seleção', prompt: 'Explique os descritores e marcos temporais considerados.' },
      { title: 'Eixos Conceptuais e Debates Centrais', prompt: 'Organize por escolas teóricas ou tensões epistemológicas, não por lista de autores.' },
      { title: 'Síntese Crítica e Perspetivas', prompt: 'Identifique convergências e lacunas que justificam estudos futuros.' },
    ],
    sourceRef: SOURCE_REFS.SANRA_2019,
  },
  {
    id: 'teorica-ensaio',
    name: 'Ensaio Teórico / Análise Conceptual',
    nature: 'teórica',
    approach: 'teórica',
    summary: 'Desenvolvimento argumentativo e proposição conceptual sustentada por análise filosófica, jurídica ou teórica rigorosa.',
    reportingGuidelineName: 'Argumentação Académica / Toulmin',
    checklistItems: [
      { id: 'teo-1', sectionHint: 'Introdução', label: 'Formular tese conceptual explícita e delimitar o corpus teórico analisado.' },
      { id: 'teo-2', sectionHint: 'Desenvolvimento', label: 'Demonstrar rigor lógico entre premissas, contra-argumentos e inferências.' },
      { id: 'teo-3', sectionHint: 'Conclusão', label: 'Apresentar contributo teórico original (modelo, taxonomia ou reformulação conceptual).' },
    ],
    recommendedSections: [
      { title: 'Tese Conceptual e Corpus Analítico', prompt: 'Enuncie a proposição central e os autores interlocutores.' },
      { title: 'Desconstrução e Tensão Teórica', prompt: 'Examine limites das abordagens vigentes com contra-exemplos.' },
      { title: 'Proposição de Síntese Conceptual', prompt: 'Formule o quadro conceptual resultante e suas implicações.' },
    ],
    sourceRef: SOURCE_REFS.TOULMIN_ARG,
  },
];

export const BUILT_IN_PROFILES: InstitutionProfile[] = [
  {
    id: 'apa-7-student',
    name: 'APA 7.ª Edição — Estudante (Padrão)',
    shortName: 'APA 7 Estudante',
    standardFamily: 'apa7',
    defaultCitationStyle: 'apa-7',
    isBuiltIn: true,
    sourceRef: SOURCE_REFS.APA7,
    page: {
      size: 'Letter',
      marginTopCm: 2.54,
      marginBottomCm: 2.54,
      marginLeftCm: 2.54,
      marginRightCm: 2.54,
    },
    typography: {
      fontFamily: 'Times New Roman',
      headingFontFamily: 'Times New Roman',
      fontSizePt: 12,
      lineSpacing: 2.0,
      firstLineIndentCm: 1.27,
      longQuoteIndentCm: 1.27,
      longQuoteSizePt: 12,
      longQuoteLineSpacing: 2.0,
      paragraphSpaceAfterPt: 0,
    },
    headings: {
      numberedSections: false,
      primarySectionNewPage: false,
      h1Centered: true,
      h1Bold: true,
      levelLabel: 'secção',
    },
    pagination: {
      coverNumbered: true,
      preTextualNumbering: 'arabic-continuous',
      bodyStartNumberAtOne: false,
      numberPosition: 'top-right',
      runningHeadMode: 'none',
      runningHeadText: '',
      keepHeadingsWithNext: true,
      widowOrphanControl: true,
    },
    cover: {
      enabled: true,
      includeApprovalSheet: false,
      includeCatalogCardSpace: false,
      includeAbstract: true,
      includeToc: false,
      includeListOfFigures: false,
      includeListOfTables: false,
      insigniaLayout: 'stacked-center',
      insigniaHeightCm: 1.8,
      upperGapCm: 0.6,
      titleGapCm: 1.4,
    },
    limits: {
      abstractMaxWords: 250,
      titleMaxWords: 15,
    },
  },
  {
    id: 'apa-7-professional',
    name: 'APA 7.ª Edição — Profissional (Periódico)',
    shortName: 'APA 7 Profissional',
    standardFamily: 'apa7',
    defaultCitationStyle: 'apa-7',
    isBuiltIn: true,
    sourceRef: SOURCE_REFS.APA7,
    page: {
      size: 'Letter',
      marginTopCm: 2.54,
      marginBottomCm: 2.54,
      marginLeftCm: 2.54,
      marginRightCm: 2.54,
    },
    typography: {
      fontFamily: 'Calibri',
      headingFontFamily: 'Calibri',
      fontSizePt: 11,
      lineSpacing: 2.0,
      firstLineIndentCm: 1.27,
      longQuoteIndentCm: 1.27,
      longQuoteSizePt: 11,
      longQuoteLineSpacing: 2.0,
      paragraphSpaceAfterPt: 0,
    },
    headings: {
      numberedSections: false,
      primarySectionNewPage: false,
      h1Centered: true,
      h1Bold: true,
      levelLabel: 'secção',
    },
    pagination: {
      coverNumbered: true,
      preTextualNumbering: 'arabic-continuous',
      bodyStartNumberAtOne: false,
      numberPosition: 'top-right',
      runningHeadMode: 'apa7-professional',
      runningHeadText: 'TÍTULO ABREVIADO DO ESTUDO',
      keepHeadingsWithNext: true,
      widowOrphanControl: true,
    },
    cover: {
      enabled: true,
      includeApprovalSheet: false,
      includeCatalogCardSpace: false,
      includeAbstract: true,
      includeToc: false,
      includeListOfFigures: false,
      includeListOfTables: false,
      insigniaLayout: 'stacked-center',
      insigniaHeightCm: 1.6,
      upperGapCm: 0.5,
      titleGapCm: 1.2,
    },
    limits: {
      abstractMaxWords: 250,
      titleMaxWords: 12,
    },
  },
  {
    id: 'apa-6',
    name: 'APA 6.ª Edição — Clássica (Legado Institucional)',
    shortName: 'APA 6 Clássica',
    standardFamily: 'apa6',
    defaultCitationStyle: 'apa-6',
    isBuiltIn: true,
    sourceRef: SOURCE_REFS.APA6,
    page: {
      size: 'Letter',
      marginTopCm: 2.54,
      marginBottomCm: 2.54,
      marginLeftCm: 2.54,
      marginRightCm: 2.54,
    },
    typography: {
      fontFamily: 'Times New Roman',
      headingFontFamily: 'Times New Roman',
      fontSizePt: 12,
      lineSpacing: 2.0,
      firstLineIndentCm: 1.27,
      longQuoteIndentCm: 1.27,
      longQuoteSizePt: 12,
      longQuoteLineSpacing: 2.0,
      paragraphSpaceAfterPt: 0,
    },
    headings: {
      numberedSections: false,
      primarySectionNewPage: false,
      h1Centered: true,
      h1Bold: true,
      levelLabel: 'secção',
    },
    pagination: {
      coverNumbered: true,
      preTextualNumbering: 'arabic-continuous',
      bodyStartNumberAtOne: false,
      numberPosition: 'top-right',
      runningHeadMode: 'apa6-prefix',
      runningHeadText: 'TÍTULO ABREVIADO',
      keepHeadingsWithNext: true,
      widowOrphanControl: true,
    },
    cover: {
      enabled: true,
      includeApprovalSheet: false,
      includeCatalogCardSpace: false,
      includeAbstract: true,
      includeToc: false,
      includeListOfFigures: false,
      includeListOfTables: false,
      insigniaLayout: 'stacked-center',
      insigniaHeightCm: 1.6,
      upperGapCm: 0.6,
      titleGapCm: 1.4,
    },
    limits: {
      abstractMaxWords: 250,
      titleMaxWords: 12,
    },
  },
  {
    id: 'abnt-2024',
    name: 'ABNT Atual (NBR 14724:2024 · NBR 10520:2023)',
    shortName: 'ABNT 2024',
    standardFamily: 'abnt2024',
    defaultCitationStyle: 'abnt-2023',
    isBuiltIn: true,
    sourceRef: SOURCE_REFS.ABNT_14724_2024,
    page: {
      size: 'A4',
      marginTopCm: 3.0,
      marginBottomCm: 2.0,
      marginLeftCm: 3.0,
      marginRightCm: 2.0,
    },
    typography: {
      fontFamily: 'Arial',
      headingFontFamily: 'Arial',
      fontSizePt: 12,
      lineSpacing: 1.5,
      firstLineIndentCm: 1.25,
      longQuoteIndentCm: 4.0,
      longQuoteSizePt: 10,
      longQuoteLineSpacing: 1.0,
      paragraphSpaceAfterPt: 0,
    },
    headings: {
      numberedSections: true,
      primarySectionNewPage: true,
      h1Centered: false,
      h1Bold: true,
      levelLabel: 'seção',
    },
    pagination: {
      coverNumbered: false,
      preTextualNumbering: 'none',
      bodyStartNumberAtOne: false,
      numberPosition: 'top-right',
      runningHeadMode: 'none',
      runningHeadText: '',
      keepHeadingsWithNext: true,
      widowOrphanControl: true,
    },
    cover: {
      enabled: true,
      includeApprovalSheet: true,
      includeCatalogCardSpace: true,
      includeAbstract: true,
      includeToc: true,
      includeListOfFigures: true,
      includeListOfTables: true,
      insigniaLayout: 'stacked-center',
      insigniaHeightCm: 2.0,
      upperGapCm: 0.5,
      titleGapCm: 1.8,
    },
    limits: {
      abstractMaxWords: 500,
    },
  },
  {
    id: 'abnt-2011',
    name: 'ABNT Clássica (NBR 14724:2011 · NBR 10520:2002)',
    shortName: 'ABNT 2011',
    standardFamily: 'abnt2011',
    defaultCitationStyle: 'abnt-2023',
    isBuiltIn: true,
    sourceRef: SOURCE_REFS.ABNT_14724_2011,
    page: {
      size: 'A4',
      marginTopCm: 3.0,
      marginBottomCm: 2.0,
      marginLeftCm: 3.0,
      marginRightCm: 2.0,
    },
    typography: {
      fontFamily: 'Times New Roman',
      headingFontFamily: 'Times New Roman',
      fontSizePt: 12,
      lineSpacing: 1.5,
      firstLineIndentCm: 1.25,
      longQuoteIndentCm: 4.0,
      longQuoteSizePt: 10,
      longQuoteLineSpacing: 1.0,
      paragraphSpaceAfterPt: 0,
    },
    headings: {
      numberedSections: true,
      primarySectionNewPage: true,
      h1Centered: false,
      h1Bold: true,
      levelLabel: 'seção',
    },
    pagination: {
      coverNumbered: false,
      preTextualNumbering: 'none',
      bodyStartNumberAtOne: false,
      numberPosition: 'top-right',
      runningHeadMode: 'none',
      runningHeadText: '',
      keepHeadingsWithNext: true,
      widowOrphanControl: true,
    },
    cover: {
      enabled: true,
      includeApprovalSheet: true,
      includeCatalogCardSpace: true,
      includeAbstract: true,
      includeToc: true,
      includeListOfFigures: true,
      includeListOfTables: true,
      insigniaLayout: 'stacked-center',
      insigniaHeightCm: 2.0,
      upperGapCm: 0.5,
      titleGapCm: 1.8,
    },
    limits: {
      abstractMaxWords: 500,
    },
  },
  {
    id: 'np-iso-690-2024',
    name: 'Norma Portuguesa (NP ISO 690:2024 · A4)',
    shortName: 'NP ISO 690',
    standardFamily: 'np690',
    defaultCitationStyle: 'np-iso-690-2024',
    isBuiltIn: true,
    sourceRef: SOURCE_REFS.NP_ISO_690_2024,
    page: {
      size: 'A4',
      marginTopCm: 2.5,
      marginBottomCm: 2.5,
      marginLeftCm: 3.0,
      marginRightCm: 2.5,
    },
    typography: {
      fontFamily: 'Times New Roman',
      headingFontFamily: 'Times New Roman',
      fontSizePt: 12,
      lineSpacing: 1.5,
      firstLineIndentCm: 1.25,
      longQuoteIndentCm: 2.5,
      longQuoteSizePt: 10,
      longQuoteLineSpacing: 1.0,
      paragraphSpaceAfterPt: 6,
    },
    headings: {
      numberedSections: true,
      primarySectionNewPage: true,
      h1Centered: false,
      h1Bold: true,
      levelLabel: 'secção',
    },
    pagination: {
      coverNumbered: false,
      preTextualNumbering: 'roman-lower',
      bodyStartNumberAtOne: true,
      numberPosition: 'bottom-right',
      runningHeadMode: 'section-title',
      runningHeadText: '',
      keepHeadingsWithNext: true,
      widowOrphanControl: true,
    },
    cover: {
      enabled: true,
      includeApprovalSheet: true,
      includeCatalogCardSpace: false,
      includeAbstract: true,
      includeToc: true,
      includeListOfFigures: true,
      includeListOfTables: true,
      insigniaLayout: 'split-top',
      insigniaHeightCm: 2.0,
      upperGapCm: 0.5,
      titleGapCm: 1.5,
    },
    limits: {
      abstractMaxWords: 300,
    },
  },
];

export interface CitationStyleMeta {
  id: CitationStyleId;
  name: string;
  shortName: string;
  system: 'autor-data' | 'numerico' | 'nota';
  parentheticalExample: string;
  narrativeExample: string;
  keyRuleSummary: string;
  sourceRef: SourceRef;
}

export const CITATION_STYLES_META: CitationStyleMeta[] = [
  {
    id: 'apa-7',
    name: 'APA 7.ª Edição (2020)',
    shortName: 'APA 7',
    system: 'autor-data',
    parentheticalExample: '(Silva & Costa, 2024, p. 45)',
    narrativeExample: 'Silva e Costa (2024, p. 45)',
    keyRuleSummary: 'Usa "et al." logo a partir de 3 autores na 1.ª citação; até 20 autores na lista final; omite local de publicação e "Disponível em".',
    sourceRef: SOURCE_REFS.APA7,
  },
  {
    id: 'apa-6',
    name: 'APA 6.ª Edição (2010 — Legado)',
    shortName: 'APA 6',
    system: 'autor-data',
    parentheticalExample: '(Silva, Costa, & Dias, 2018, p. 45)',
    narrativeExample: 'Silva, Costa e Dias (2018)',
    keyRuleSummary: 'Lista 3 a 5 autores na 1.ª citação; até 7 autores nas referências; inclui Cidade: Editora e "Retrieved from / Disponível em".',
    sourceRef: SOURCE_REFS.APA6,
  },
  {
    id: 'abnt-2023',
    name: 'ABNT NBR 10520:2023 + NBR 6023:2018',
    shortName: 'ABNT 2023',
    system: 'autor-data',
    parentheticalExample: '(Silva; Costa, 2024, p. 45)',
    narrativeExample: 'Silva e Costa (2024, p. 45)',
    keyRuleSummary: 'NBR 10520:2023 recomenda Caixa Baixa (Inicial Maiúscula) em citações entre parênteses; itálico em "et al."; ponto e vírgula entre autores.',
    sourceRef: SOURCE_REFS.ABNT_10520_2023,
  },
  {
    id: 'np-iso-690-2024',
    name: 'Norma Portuguesa (NP ISO 690:2024)',
    shortName: 'NP ISO 690',
    system: 'autor-data',
    parentheticalExample: '(SILVA; COSTA, 2024, p. 45)',
    narrativeExample: 'Silva e Costa (2024, p. 45)',
    keyRuleSummary: 'Apelido em versalete/maiúsculas na referência bibliográfica, título em itálico, local de edição e data de consulta para recursos eletrónicos.',
    sourceRef: SOURCE_REFS.NP_ISO_690_2024,
  },
  {
    id: 'np-405',
    name: 'Norma Portuguesa Clássica (NP 405)',
    shortName: 'NP 405',
    system: 'autor-data',
    parentheticalExample: '(SILVA & COSTA, 2024: 45)',
    narrativeExample: 'Silva e Costa (2024: 45)',
    keyRuleSummary: 'Formato tradicional português de monografias com dois pontos antes da página e "Disponível na WWW".',
    sourceRef: SOURCE_REFS.NP_405,
  },
  {
    id: 'vancouver',
    name: 'Vancouver / ICMJE (Biomédicas)',
    shortName: 'Vancouver',
    system: 'numerico',
    parentheticalExample: '(1)',
    narrativeExample: 'Silva et al. (1)',
    keyRuleSummary: 'Numeração sequencial por ordem de aparecimento no texto; abreviaturas de periódicos Medline na lista final.',
    sourceRef: SOURCE_REFS.VANCOUVER_ICMJE,
  },
  {
    id: 'ieee',
    name: 'IEEE (Engenharia e Computação)',
    shortName: 'IEEE',
    system: 'numerico',
    parentheticalExample: '[1, p. 45]',
    narrativeExample: 'em [1]',
    keyRuleSummary: 'Numeração entre parênteses retos [1] por ordem de citação; iniciais antes do apelido na lista de referências.',
    sourceRef: SOURCE_REFS.IEEE_STYLE,
  },
  {
    id: 'chicago',
    name: 'Chicago (17.ª/18.ª ed. — Autor-Data)',
    shortName: 'Chicago',
    system: 'autor-data',
    parentheticalExample: '(Silva e Costa 2024, 45)',
    narrativeExample: 'Silva e Costa (2024, 45)',
    keyRuleSummary: 'Sem vírgula entre autor e ano nos parênteses; página após vírgula sem "p.".',
    sourceRef: SOURCE_REFS.CHICAGO_17,
  },
];

export interface CarsMoveGuide {
  id: string;
  moveNumber: 1 | 2 | 3;
  title: string;
  subtitle: string;
  steps: string[];
  starters: string[];
  diagnosticQuestion: string;
  sourceRef: SourceRef;
}

export const CARS_MOVES: CarsMoveGuide[] = [
  {
    id: 'cars-m1',
    moveNumber: 1,
    title: 'Movimento 1: Estabelecer o Território',
    subtitle: 'Contextualizar a relevância científica e sintetizar o que já se sabe.',
    steps: [
      'Passo 1A: Afirmar centralidade do tema (relevância social, clínica, económica ou teórica).',
      'Passo 1B: Generalizar sobre o estado atual do conhecimento.',
      'Passo 1C: Rever estudos anteriores com citações agrupadas por ideias.',
    ],
    starters: [
      'Nas últimas décadas, a investigação sobre [...] tem assumido papel central na compreensão de [...].',
      'Estudos recentes convergem ao demonstrar que [...] (Autor, Ano; Outro, Ano), embora persistam divergências quanto a [...].',
      'O consenso atual aponta que [...], sustentado por evidências empíricas em contextos [...].',
    ],
    diagnosticQuestion: 'O leitor compreende em 2 parágrafos por que este tema merece ser investigado hoje?',
    sourceRef: SOURCE_REFS.SWALES_CARS,
  },
  {
    id: 'cars-m2',
    moveNumber: 2,
    title: 'Movimento 2: Estabelecer o Nicho (A Lacuna)',
    subtitle: 'Apontar a insuficiência, contradição ou necessidade não respondida.',
    steps: [
      'Passo 2A: Contra-argumentar ou apontar limitação dos estudos existentes.',
      'Passo 2B: Indicar uma lacuna empírica, metodológica ou contextual específica.',
      'Passo 2C: Levantar uma questão ou continuar uma tradição teórica.',
    ],
    starters: [
      'Contudo, a maioria dos estudos anteriores concentrou-se em [...], negligenciando o papel de [...].',
      'Apesar desses avanços, permanece por esclarecer em que medida [...] influencia [...] em contextos [...].',
      'Verifica-se, portanto, uma lacuna metodológica quanto à avaliação de [...], o que limita a generalização dos resultados prévios.',
    ],
    diagnosticQuestion: 'Existe um conector adversativo claro ("contudo", "todavia", "apesar de") que separa o já conhecido do que ainda falta descobrir?',
    sourceRef: SOURCE_REFS.SWALES_CARS,
  },
  {
    id: 'cars-m3',
    moveNumber: 3,
    title: 'Movimento 3: Ocupar o Nicho',
    subtitle: 'Apresentar objetivo, questão, metodologia resumida e estrutura do trabalho.',
    steps: [
      'Passo 3A: Delinear o propósito explícito do trabalho ou a questão de investigação.',
      'Passo 3B: Anunciar principais características metodológicas e hipóteses (se aplicável).',
      'Passo 3C: Indicar contributos esperados e estrutura das restantes secções.',
    ],
    starters: [
      'Face a essa lacuna, o presente estudo tem como objetivo geral [...] através de [...].',
      'Especificamente, procura-se responder à seguinte questão de investigação: [...]?',
      'Para além desta introdução, o trabalho estrutura-se em quatro secções: na primeira [...], na segunda [...].',
    ],
    diagnosticQuestion: 'O objetivo geral e o desenho metodológico estão explícitos antes de fechar a Introdução?',
    sourceRef: SOURCE_REFS.SWALES_CARS,
  },
];

export interface ArgumentSchemeGuide {
  id: string;
  name: string;
  bestFor: string;
  slots: { label: string; hint: string; placeholder: string }[];
  templateOutputHint: string;
  sourceRef: SourceRef;
}

export const ARGUMENTATION_SCHEMES: ArgumentSchemeGuide[] = [
  {
    id: 'toulmin',
    name: 'Modelo de Toulmin (Alegação + Evidência + Garantia + Refutação)',
    bestFor: 'Sustentar teses científicas antecipando objeções da banca.',
    slots: [
      { label: 'Alegação (Claim)', hint: 'O que pretende demonstrar neste parágrafo?', placeholder: 'A adoção de revisão por pares aberta reduz vieses de publicação...' },
      { label: 'Evidência (Data)', hint: 'Qual estudo, dado ou citação sustenta a alegação?', placeholder: 'Segundo dados longitudinais de Smith (2023), a taxa de deteção de falhas aumentou 28%...' },
      { label: 'Garantia (Warrant)', hint: 'Por que esta evidência prova a alegação?', placeholder: 'Isto ocorre porque a transparência responsabiliza os pareceristas pela fundamentação técnica...' },
      { label: 'Qualificador & Refutação', hint: 'Em que condições a tese NÃO se aplica ou exige cautela?', placeholder: 'Embora revisores júniores possam autocensurar-se perante autores séniores, mecanismos de anonimato opcional mitigam esse risco.' },
    ],
    templateOutputHint: 'Alegação -> Evidência -> Garantia -> Ressalva/Refutação',
    sourceRef: SOURCE_REFS.TOULMIN_ARG,
  },
  {
    id: 'causal',
    name: 'Cadeia Causal com Fatores Mediadores',
    bestFor: 'Explicar mecanismos de causa e efeito sem cair em falácia de correlação.',
    slots: [
      { label: 'Fator Antecedente', hint: 'Causa ou variável independente.', placeholder: 'A sobrecarga administrativa nos docentes...' },
      { label: 'Mecanismo Mediador', hint: 'Como a causa atua na prática?', placeholder: '...reduz o tempo disponível para planeamento pedagógico e retroalimentação formativa...' },
      { label: 'Consequência Observada', hint: 'Efeito mensurável respaldado em literatura.', placeholder: '...resultando em menor retenção académica no primeiro ano (Silva, 2024).' },
      { label: 'Condição Limite', hint: 'Fator moderador ou exceção.', placeholder: 'Este efeito mostra-se mais agudo em turmas superiores a 45 estudantes.' },
    ],
    templateOutputHint: 'Causa -> Mecanismo -> Efeito -> Condição moderadora',
    sourceRef: SOURCE_REFS.WESTON_ARG,
  },
  {
    id: 'comparativa',
    name: 'Síntese Comparativa de Autores (Estado da Arte)',
    bestFor: 'Evitar o erro de "fichamento colado" (Autor A diz X; Autor B diz Y) e criar diálogo crítico.',
    slots: [
      { label: 'Eixo Temático', hint: 'Qual o conceito em debate?', placeholder: 'Quanto à mensuração da literacia digital,' },
      { label: 'Convergência', hint: 'Em que concordam os autores?', placeholder: 'tanto Ferreira (2021) como Alves (2023) reconhecem a insuficiência de testes puramente instrumentais;' },
      { label: 'Divergência', hint: 'Onde divergem?', placeholder: 'todavia, enquanto o primeiro prioriza dimensões éticas, o segundo enfatiza competências algorítmicas.' },
      { label: 'Posicionamento do Autor', hint: 'Qual posição este trabalho adota e porquê?', placeholder: 'Neste estudo, integra-se ambas as dimensões por permitirem avaliar uso crítico em contexto real.' },
    ],
    templateOutputHint: 'Eixo -> Convergência -> Divergência -> Síntese/Posição',
    sourceRef: SOURCE_REFS.SWALES_CARS,
  },
];

export interface HedgingVerbCategory {
  id: string;
  label: string;
  purpose: string;
  expressions: string[];
  example: string;
  sourceRef: SourceRef;
}

export const EPISTEMIC_HEDGING_VERBS: HedgingVerbCategory[] = [
  {
    id: 'verbos-neutros',
    label: 'Verbos de Relato Neutro',
    purpose: 'Reportar achados ou conceitos sem juízo antecipado.',
    expressions: ['analisa', 'descreve', 'examina', 'investiga', 'observa', 'apresenta', 'reporta', 'identifica'],
    example: 'Costa (2023) analisa o impacto das políticas de habitação na mobilidade periférica.',
    sourceRef: SOURCE_REFS.SWALES_CARS,
  },
  {
    id: 'verbos-apoio',
    label: 'Verbos de Evidência & Corroboração',
    purpose: 'Indicar que os dados sustentam solidamente a conclusão.',
    expressions: ['demonstra', 'evidencia', 'confirma', 'corrobora', 'sustenta', 'comprova', 'documenta'],
    example: 'Os ensaios de campo corroboram a hipótese de redução térmica em coberturas vegetais.',
    sourceRef: SOURCE_REFS.APA7,
  },
  {
    id: 'verbos-critica',
    label: 'Verbos de Questionamento & Contraste',
    purpose: 'Distanciar-se criticamente de um argumento ou apontar controvérsia.',
    expressions: ['sustenta (sem comprovar)', 'pressupõe', 'restringe-se a', 'negligencia', 'contesta', 'problematiza', 'diverge de'],
    example: 'Embora Mendes (2020) pressuponha homogeneidade regional, dados censitários contestam essa premissa.',
    sourceRef: SOURCE_REFS.TOULMIN_ARG,
  },
  {
    id: 'modalizadores-cautela',
    label: 'Modalizadores Epistémicos (Hedging)',
    purpose: 'Evitar afirmações absolutistas ("prova definitivamente", "sempre", "nunca") censuradas por bancas científicas.',
    expressions: [
      'os indícios sugerem que',
      'tende a associar-se a',
      'na amostra analisada, observou-se',
      'em certa medida',
      'parece indicar',
      'é plausível inferir que',
      'sob determinadas condições',
    ],
    example: 'Os resultados sugerem que a intervenção tende a melhorar a adesão terapêutica em coortes urbanas.',
    sourceRef: SOURCE_REFS.WESTON_ARG,
  },
];

export const JURY_QUESTION_BANK: JuryQuestion[] = [
  {
    id: 'jury-1',
    category: 'problema',
    question: 'Qual é exatamente a lacuna científica que este trabalho resolve e que ainda não estava respondida na literatura?',
    whyAsked: 'Avalia se o estudo acrescenta conhecimento novo ou apenas repete sínteses já consolidadas.',
    howToDefend: 'Aponte o Movimento 2 (Nicho) da Introdução: mostre 2 estudos prévios próximos, identifique o que deixaram de testar e ligue diretamente ao seu objetivo geral.',
    sourceRef: SOURCE_REFS.SWALES_CARS,
  },
  {
    id: 'jury-2',
    category: 'amarracao',
    question: 'Como cada objetivo específico se traduz diretamente num procedimento metodológico e num resultado apresentado?',
    whyAsked: 'Deteta objetivos específicos soltos, decorativos ou não cumpridos nas conclusões.',
    howToDefend: 'Consulte a Matriz de Amarração no separador Banca: percorra Objetivo Específico -> Técnica/Instrumento -> Secção de Resultados -> Conclusão correspondente.',
    sourceRef: SOURCE_REFS.GIL_METODOS,
  },
  {
    id: 'jury-3',
    category: 'metodo',
    question: 'Por que escolheu este desenho metodológico em detrimento de alternativas e quais os principais vieses ou limitações?',
    whyAsked: 'Verifica maturidade epistemológica e honestidade científica face às fragilidades do método.',
    howToDefend: 'Explique a adequação do método à pergunta de investigação, cite o protocolo de referência (CONSORT/STROBE/COREQ/PRISMA/Yin) e nomeie 2 limitações reais sem invalidar o contributo.',
    sourceRef: SOURCE_REFS.CRESWELL_METHODS,
  },
  {
    id: 'jury-4',
    category: 'evidencia',
    question: 'Os seus dados permitem afirmar causalidade ou apenas associação/interpretação contextual?',
    whyAsked: 'Punição frequente quando estudos transversais, qualitativos ou amostras pequenas usam linguagem causal absoluta.',
    howToDefend: 'Verifique os seus modalizadores (Hedging): substitua verbos causais absolutos por "associa-se", "sugere", "aponta indícios" caso não haja controlo experimental.',
    sourceRef: SOURCE_REFS.TOULMIN_ARG,
  },
  {
    id: 'jury-5',
    category: 'normas',
    question: 'Todas as obras citadas no corpo do texto constam na lista de referências segundo a mesma edição normativa?',
    whyAsked: 'Erros de referências órfãs ou mistura de normas (ex.: APA 6 com APA 7 ou ABNT 2002 com 2023) sinalizam descuido formal.',
    howToDefend: 'Execute a auditoria do separador Citações para garantir 0 chaves em falta e 0 referências órfãs antes da entrega final.',
    sourceRef: SOURCE_REFS.APA7,
  },
  {
    id: 'jury-6',
    category: 'problema',
    question: 'Se tivesse de resumir o contributo original da sua investigação em duas frases, qual seria?',
    whyAsked: 'Testa clareza de tese e domínio global do trabalho durante a apresentação oral.',
    howToDefend: 'Combine o Problema + Principal Achado + Implicação Prática/Teórica numa síntese direta de até 50 palavras.',
    sourceRef: SOURCE_REFS.ECO_TESE,
  },
];

export const PRESET_INSIGNIA_SVGS = {
  universitySeal: `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="none" stroke="#1E293B" stroke-width="4"/><circle cx="60" cy="60" r="46" fill="none" stroke="#B45309" stroke-width="1.5"/><path d="M35 42h50v26c0 16-25 28-25 28S35 84 35 68V42z" fill="#F8FAFC" stroke="#1E293B" stroke-width="3"/><path d="M46 54h28M46 64h28M60 46v32" stroke="#B45309" stroke-width="2.5" stroke-linecap="round"/><text x="60" y="28" text-anchor="middle" font-family="Georgia,serif" font-size="9" font-weight="bold" fill="#1E293B">ACADEMIA</text></svg>`)}`,
  nationalEmblem: `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="none" stroke="#1E293B" stroke-width="3"/><circle cx="60" cy="60" r="36" fill="none" stroke="#1E293B" stroke-width="1.8"/><ellipse cx="60" cy="60" rx="36" ry="14" fill="none" stroke="#1E293B" stroke-width="1.6" transform="rotate(-24 60 60)"/><ellipse cx="60" cy="60" rx="36" ry="14" fill="none" stroke="#1E293B" stroke-width="1.6" transform="rotate(24 60 60)"/><rect x="46" y="42" width="28" height="36" rx="4" fill="#B45309" opacity="0.16" stroke="#1E293B" stroke-width="2"/><circle cx="60" cy="60" r="5" fill="#B45309"/></svg>`)}`,
};

export const DEFAULT_ACADEMIC_META = (): AcademicMeta => ({
  institution: 'Universidade de Exemplo — Faculdade de Ciências Sociais e Humanas',
  faculty: 'Faculdade de Letras e Ciências Humanas',
  department: 'Departamento de Investigação Interdisciplinar',
  course: 'Mestrado em Estudos Contemporâneos',
  degree: 'Mestre',
  advisor: 'Prof. Doutor António Mendes',
  coAdvisor: '',
  city: 'Lisboa',
  country: 'Portugal',
  year: String(new Date().getFullYear()),
  dueDate: '2026-12-15',
  courseCode: 'EST-804',
  keywords: ['mobilidade urbana', 'coesão territorial', 'políticas públicas'],
  abstractPt:
    'O presente estudo analisa os desafios estruturais da mobilidade e da coesão socioespacial nas áreas metropolitanas contemporâneas, avaliando o impacto de estratégias integradas de planeamento urbano.',
  abstractEn:
    'This study examines the structural challenges of mobility and socio-spatial cohesion in contemporary metropolitan areas, evaluating the impact of integrated urban planning strategies.',
  dedication: '',
  acknowledgments: '',
  epigraph: '',
  runningHeadShort: 'DESAFIOS DA VIDA URBANA CONTEMPORÂNEA',
  orcid: '',
  authorNote: '',
  apaPaperVariant: 'student',
});

export const DEFAULT_PROJECT_COMPASS = (): ProjectCompass => ({
  problem:
    'O crescimento urbano acelerado intensificou o congestionamento viário e a segregação entre centros equipados e periferias carentes de transporte coletivo eficiente.',
  researchQuestion:
    'Em que medida o investimento articulado em corredores de transporte coletivo e equipamentos de proximidade reduz as assimetrias socioespaciais metropolitanas?',
  hypothesis:
    'Áreas metropolitanas que priorizam redes multimodais de transporte público integradas a planos habitacionais apresentam menor tempo médio de deslocação e maior coesão territorial.',
  generalObjective:
    'Analisar os entraves de mobilidade e desigualdade socioespacial nas grandes cidades contemporâneas e identificar eixos prioritários de planeamento integrado.',
  specificObjectives: [
    {
      id: 'obj-1',
      text: 'Diagnosticar o impacto dos congestionamentos viários no tempo útil e bem-estar dos habitantes.',
      linkedSectionTitle: 'A questão da mobilidade e do tempo perdido',
    },
    {
      id: 'obj-2',
      text: 'Comparar o acesso a infraestrutura e serviços públicos entre áreas centrais e periferias urbanas.',
      linkedSectionTitle: 'Desigualdade urbana e acesso aos serviços',
    },
    {
      id: 'obj-3',
      text: 'Examinar efeitos da sobrecarga de deslocações nos vínculos familiares e comunitários.',
      linkedSectionTitle: 'Relações humanas na era da velocidade',
    },
  ],
  methodSummary: 'Análise documental comparativa e revisão crítica da literatura urbana contemporânea.',
  scopeBoundary: 'Foco em áreas metropolitanas com mais de 500 mil habitantes na última década.',
});

export const DEFAULT_PROJECT_CONFIG = (): ProjectConfig => ({
  mode: 'web',
  methodology: 'revisao-narrativa',
  profileId: 'apa-7-student',
  citationStyle: 'apa-7',
  language: 'pt-PT',
  orthography: 'ao90',
  uiLocale: 'pt',
  academicMeta: DEFAULT_ACADEMIC_META(),
  compass: DEFAULT_PROJECT_COMPASS(),
});

export const INITIAL_SAMPLE_CITATIONS: CslReference[] = [
  {
    id: 'ref-gehl-2013',
    citeKey: 'gehl2013',
    type: 'book',
    title: 'Cidades para Pessoas',
    authors: [{ family: 'Gehl', given: 'Jan' }],
    issuedYear: '2013',
    publisher: 'Perspectiva',
    publisherPlace: 'São Paulo',
    edition: '2.ª ed.',
    addedAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'ref-ascher-2010',
    citeKey: 'ascher2010',
    type: 'book',
    title: 'Os Novos Princípios do Urbanismo',
    authors: [{ family: 'Ascher', given: 'François' }],
    issuedYear: '2010',
    publisher: 'Livros Horizonte',
    publisherPlace: 'Lisboa',
    addedAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'ref-harvey-2014',
    citeKey: 'harvey2014',
    type: 'article-journal',
    title: 'Direito à cidade e desigualdade socioespacial contemporânea',
    containerTitle: 'Revista Crítica de Estudos Urbanos',
    authors: [
      { family: 'Harvey', given: 'David' },
      { family: 'Santos', given: 'Mariana' },
      { family: 'Oliveira', given: 'Tiago' },
    ],
    issuedYear: '2022',
    volume: '18',
    issue: '2',
    pages: '45–68',
    doi: '10.1000/urb.2022.018',
    addedAt: Date.now() - 86400000,
  },
];

export function verifyAllCatalogSourceRefs(): { valid: boolean; missing: string[] } {
  const missing: string[] = [];
  DEFAULT_WORK_MODES.forEach((m) => {
    if (!m.sourceRef?.citation) missing.push(`mode:${m.id}`);
  });
  DEFAULT_METHODOLOGIES.forEach((m) => {
    if (!m.sourceRef?.citation) missing.push(`methodology:${m.id}`);
  });
  BUILT_IN_PROFILES.forEach((p) => {
    if (!p.sourceRef?.citation) missing.push(`profile:${p.id}`);
  });
  CITATION_STYLES_META.forEach((s) => {
    if (!s.sourceRef?.citation) missing.push(`citationStyle:${s.id}`);
  });
  CARS_MOVES.forEach((c) => {
    if (!c.sourceRef?.citation) missing.push(`cars:${c.id}`);
  });
  ARGUMENTATION_SCHEMES.forEach((a) => {
    if (!a.sourceRef?.citation) missing.push(`arg:${a.id}`);
  });
  EPISTEMIC_HEDGING_VERBS.forEach((e) => {
    if (!e.sourceRef?.citation) missing.push(`hedging:${e.id}`);
  });
  JURY_QUESTION_BANK.forEach((j) => {
    if (!j.sourceRef?.citation) missing.push(`jury:${j.id}`);
  });
  return { valid: missing.length === 0, missing };
}
