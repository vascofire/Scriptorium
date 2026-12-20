import type { WorkModeId } from '../types/editor';

export type ModeFamilyId = 'classico' | 'proposta' | 'artigo' | 'tecnico' | 'nao-academico';

export interface ModePedagogyGuide {
  modeId: WorkModeId;
  family: ModeFamilyId;
  titlePt: string;
  titleEn: string;
  focusLabelPt: string;
  focusLabelEn: string;
  goalPt: string;
  goalEn: string;
  keySectionsPt: string[];
  keySectionsEn: string[];
  pitfallsPt: string[];
  pitfallsEn: string[];
  deliveryTipPt: string;
  deliveryTipEn: string;
  hasOralDefense: boolean;
}

export interface DefenseTipItem {
  id: string;
  titlePt: string;
  titleEn: string;
  bodyPt: string;
  bodyEn: string;
}

export interface DefenseChecklistItem {
  id: string;
  labelPt: string;
  labelEn: string;
}

export const SPECIAL_MODE_GUIDES: Record<WorkModeId, ModePedagogyGuide> = {
  monografia: {
    modeId: 'monografia',
    family: 'classico',
    titlePt: 'Monografia / TCC',
    titleEn: 'Undergraduate Thesis',
    focusLabelPt: 'Foco: Percurso completo & defesa pública',
    focusLabelEn: 'Focus: Full workflow & oral defense',
    goalPt: 'Demonstrar domínio de um tema delimitado seguindo problema, revisão, método, evidência e conclusão.',
    goalEn: 'Demonstrate mastery of a focused topic from problem statement through method, evidence, and conclusion.',
    keySectionsPt: ['Capa & Resumo', 'Introdução', 'Referencial Teórico', 'Metodologia', 'Resultados & Discussão', 'Conclusão & Referências'],
    keySectionsEn: ['Cover & Abstract', 'Introduction', 'Literature Review', 'Methodology', 'Results & Discussion', 'Conclusion & References'],
    pitfallsPt: ['Escolher um tema amplo demais para o prazo.', 'Descrever autores em lista sem comparar ideias.'],
    pitfallsEn: ['Picking a scope too broad for your deadline.', 'Listing author summaries without synthesizing them.'],
    deliveryTipPt: 'Na entrega, confira folha de rosto, sumário, citações↔referências e ensaie os slides com cronómetro.',
    deliveryTipEn: 'Before submission, verify cover details, citation↔reference parity, and rehearse slides with a timer.',
    hasOralDefense: true,
  },
  dissertacao: {
    modeId: 'dissertacao',
    family: 'classico',
    titlePt: 'Dissertação de Mestrado',
    titleEn: 'Master’s Dissertation',
    focusLabelPt: 'Foco: Rigor metodológico & contribuição',
    focusLabelEn: 'Focus: Methodological rigor & contribution',
    goalPt: 'Aprofundar uma lacuna científica com método defensável, análise crítica e diálogo consistente com a literatura.',
    goalEn: 'Address a defined research gap with defensible methods, critical analysis, and grounded scholarly dialogue.',
    keySectionsPt: ['Resumo & Abstract', 'Introdução (CARS)', 'Revisão Crítica', 'Metodologia & Ética', 'Resultados & Discussão', 'Conclusões & Limitações'],
    keySectionsEn: ['Abstract', 'Introduction (CARS)', 'Critical Review', 'Methodology & Ethics', 'Results & Discussion', 'Conclusions & Limitations'],
    pitfallsPt: ['Concluir além do que os dados suportam.', 'Omitir limitações metodológicas ou vieses amostrais.'],
    pitfallsEn: ['Overclaiming beyond what your data supports.', 'Omitting methodological limitations or sample bias.'],
    deliveryTipPt: 'Prepare respostas diretas para questões sobre escolha metodológica, limitações e validade externa.',
    deliveryTipEn: 'Prepare crisp answers on method selection, limitations, and generalizability.',
    hasOralDefense: true,
  },
  tese: {
    modeId: 'tese',
    family: 'classico',
    titlePt: 'Tese de Doutoramento',
    titleEn: 'Doctoral Thesis',
    focusLabelPt: 'Foco: Originalidade & tese defensável',
    focusLabelEn: 'Focus: Originality & defensible claim',
    goalPt: 'Apresentar contribuição original ao conhecimento sustentada por evidência robusta e argumentação rigorosa.',
    goalEn: 'Deliver an original contribution to knowledge backed by robust evidence and rigorous argumentation.',
    keySectionsPt: ['Elementos Pré-textuais', 'Introdução & Tese', 'Estado da Arte', 'Desenho Metodológico', 'Análise & Discussão', 'Contributos & Agenda Futura'],
    keySectionsEn: ['Front Matter', 'Introduction & Thesis', 'State of the Art', 'Research Design', 'Analysis & Discussion', 'Contributions & Future Work'],
    pitfallsPt: ['Fragmentar capítulos sem fio condutor claro.', 'Deixar de explicitar o que é inédito no estudo.'],
    pitfallsEn: ['Fragmenting chapters without a unifying thread.', 'Failing to clarify what is genuinely novel.'],
    deliveryTipPt: 'Estruture a defesa destacando o salto original entre o estado da arte e os achados empíricos.',
    deliveryTipEn: 'Anchor your defense on the original bridge between prior scholarship and your empirical findings.',
    hasOralDefense: true,
  },
  'tese-artigos': {
    modeId: 'tese-artigos',
    family: 'classico',
    titlePt: 'Tese por Artigos',
    titleEn: 'Article-Based Thesis',
    focusLabelPt: 'Foco: Coesão entre artigos independentes',
    focusLabelEn: 'Focus: Coherence across articles',
    goalPt: 'Unir estudos publicáveis num arco conceptual único com introdução integradora e discussão geral.',
    goalEn: 'Unite publishable papers inside a cohesive narrative via framing introduction and integrative discussion.',
    keySectionsPt: ['Enquadramento Geral', 'Artigo 1 (IMRaD)', 'Artigo 2 (IMRaD)', 'Discussão Integradora', 'Conclusão Global', 'Referências'],
    keySectionsEn: ['Framing Chapter', 'Article 1 (IMRaD)', 'Article 2 (IMRaD)', 'Integrative Discussion', 'Overall Conclusion', 'References'],
    pitfallsPt: ['Apresentar artigos sem explicar como se complementam.', 'Duplicar longas revisões sem síntese cruzada.'],
    pitfallsEn: ['Presenting papers without linking how they connect.', 'Repeating background text without cross-synthesis.'],
    deliveryTipPt: 'Na defesa, mostre num único slide como cada artigo responde a um objetivo específico do conjunto.',
    deliveryTipEn: 'In defense, show on one slide how each paper answers a specific objective of the thesis.',
    hasOralDefense: true,
  },
  'projeto-pesquisa': {
    modeId: 'projeto-pesquisa',
    family: 'proposta',
    titlePt: 'Projeto de Pesquisa',
    titleEn: 'Research Proposal',
    focusLabelPt: 'Foco: Viabilidade, ética & cronograma',
    focusLabelEn: 'Focus: Feasibility, ethics & timeline',
    goalPt: 'Convencer orientador ou comissão de que o estudo é relevante, viável no prazo e metodologicamente sólido — antes de recolher dados.',
    goalEn: 'Show reviewers the study is relevant, feasible on schedule, and methodologically sound — before data collection.',
    keySectionsPt: ['Tema & Problema', 'Justificativa', 'Objetivos & Hipótese', 'Fundamentação', 'Metodologia & Ética', 'Cronograma & Orçamento'],
    keySectionsEn: ['Topic & Problem', 'Rationale', 'Objectives & Hypothesis', 'Background', 'Methods & Ethics', 'Timeline & Budget'],
    pitfallsPt: ['Escrever no passado como se já tivesse resultados.', 'Esquecer cronograma realista e plano ético.'],
    pitfallsEn: ['Writing in past tense as if results already exist.', 'Leaving out a realistic timeline and ethics plan.'],
    deliveryTipPt: 'Use verbos no futuro/presente planeado e feche com riscos conhecidos + plano alternativo.',
    deliveryTipEn: 'Use planned/future tense and close with key risks plus a fallback plan.',
    hasOralDefense: true,
  },
  'protocolo-revisao': {
    modeId: 'protocolo-revisao',
    family: 'proposta',
    titlePt: 'Protocolo PRISMA-P',
    titleEn: 'PRISMA-P Protocol',
    focusLabelPt: 'Foco: Registo, transparência & reprodutibilidade',
    focusLabelEn: 'Focus: Registration & reproducibility',
    goalPt: 'Fixar antecipadamente pergunta (PICO/PCC), critérios de elegibilidade, estratégia de busca e plano de síntese para evitar viés.',
    goalEn: 'Pre-specify question (PICO/PCC), eligibility criteria, search strategy, and synthesis plan to prevent bias.',
    keySectionsPt: ['Registo & Identificação', 'Racional & Pergunta (PICO/PCC)', 'Critérios de Elegibilidade', 'Bases & String Booleana', 'Extração & Risco de Viés', 'Plano de Síntese'],
    keySectionsEn: ['Registration & ID', 'Rationale & Question (PICO/PCC)', 'Eligibility Criteria', 'Databases & Boolean String', 'Extraction & Risk of Bias', 'Synthesis Plan'],
    pitfallsPt: ['Deixar critérios de inclusão/exclusão vagos.', 'Omitir a string de busca completa para pelo menos uma base.'],
    pitfallsEn: ['Leaving inclusion/exclusion criteria vague.', 'Omitting the full reproducible search string for at least one database.'],
    deliveryTipPt: 'Ao fechar, valide a checklist PRISMA-P antes de submeter para registo (ex.: PROSPERO/OSF).',
    deliveryTipEn: 'Before closing, audit the PRISMA-P checklist prior to registering (e.g., PROSPERO/OSF).',
    hasOralDefense: true,
  },
  'artigo-cientifico': {
    modeId: 'artigo-cientifico',
    family: 'artigo',
    titlePt: 'Artigo Científico (IMRaD)',
    titleEn: 'Scientific Article (IMRaD)',
    focusLabelPt: 'Foco: Concisão & revisão por pares',
    focusLabelEn: 'Focus: Concision & peer review',
    goalPt: 'Comunicar um achado específico com máxima densidade e clareza dentro do limite da revista.',
    goalEn: 'Communicate one focused finding with high clarity and rigor within journal word limits.',
    keySectionsPt: ['Título & Abstract', 'Introdução (lacuna)', 'Métodos', 'Resultados', 'Discussão', 'Conclusão & Referências'],
    keySectionsEn: ['Title & Abstract', 'Introduction (gap)', 'Methods', 'Results', 'Discussion', 'Conclusion & References'],
    pitfallsPt: ['Repetir na Discussão os números inteiros da secção Resultados.', 'Exceder o limite de palavras/referências da revista.'],
    pitfallsEn: ['Repeating every number from Results inside Discussion.', 'Exceeding journal word or reference limits.'],
    deliveryTipPt: 'Revise diretrizes da revista, checklist EQUATOR correspondente e carta de submissão.',
    deliveryTipEn: 'Verify journal instructions, matching EQUATOR checklist, and cover letter.',
    hasOralDefense: true,
  },
  'resumo-expandido': {
    modeId: 'resumo-expandido',
    family: 'artigo',
    titlePt: 'Resumo Expandido',
    titleEn: 'Extended Abstract',
    focusLabelPt: 'Foco: Síntese executiva para congresso',
    focusLabelEn: 'Focus: Conference synthesis',
    goalPt: 'Apresentar problema, método, resultados principais e implicações em 2–5 páginas objetivas.',
    goalEn: 'Present problem, method, key findings, and takeaways in 2–5 crisp pages.',
    keySectionsPt: ['Título & Autores', 'Introdução & Objetivo', 'Procedimentos Metodológicos', 'Resultados & Discussão', 'Considerações Finais', 'Referências Essenciais'],
    keySectionsEn: ['Title & Authors', 'Introduction & Goal', 'Methodology', 'Results & Discussion', 'Final Remarks', 'Core References'],
    pitfallsPt: ['Escrever introdução longa e deixar pouco espaço para resultados.', 'Usar figuras ilegíveis ou sem fonte.'],
    pitfallsEn: ['Writing a long intro that crowds out actual findings.', 'Adding unreadable figures without source notes.'],
    deliveryTipPt: 'Pense no pitch curto (5–10 min): vá direto ao problema, dado mais forte e conclusão.',
    deliveryTipEn: 'Think in a short pitch (5–10 min): jump straight to problem, strongest finding, and takeaway.',
    hasOralDefense: true,
  },
  'relato-caso': {
    modeId: 'relato-caso',
    family: 'artigo',
    titlePt: 'Relato de Caso (CARE)',
    titleEn: 'Case Report (CARE)',
    focusLabelPt: 'Foco: Singularidade clínica & consentimento',
    focusLabelEn: 'Focus: Case uniqueness & consent',
    goalPt: 'Documentar com precisão cronológica um caso incomum ou educativo protegendo totalmente a identidade do paciente.',
    goalEn: 'Document an unusual or instructive case chronologically while fully protecting patient privacy.',
    keySectionsPt: ['Resumo & Palavras-chave', 'Introdução (raridade)', 'Informações do Caso & Linha do Tempo', 'Intervenções & Evolução', 'Discussão & Lição Aprendida', 'Consentimento & Referências'],
    keySectionsEn: ['Abstract & Keywords', 'Introduction (novelty)', 'Case Info & Timeline', 'Interventions & Outcomes', 'Discussion & Lesson', 'Consent & References'],
    pitfallsPt: ['Omitir confirmação de consentimento e anonimização.', 'Apresentar dados sem sequência cronológica clara.'],
    pitfallsEn: ['Omitting informed consent and anonymization notes.', 'Presenting findings without a clear timeline.'],
    deliveryTipPt: 'Antes de submeter, confira os itens da checklist CARE e retire qualquer dado identificável.',
    deliveryTipEn: 'Before submitting, audit the CARE checklist and scrub any identifiable details.',
    hasOralDefense: true,
  },
  'relatorio-tecnico': {
    modeId: 'relatorio-tecnico',
    family: 'tecnico',
    titlePt: 'Relatório Técnico (NBR 10719)',
    titleEn: 'Technical Report (NBR 10719)',
    focusLabelPt: 'Foco: Procedimentos, dados & recomendações práticas',
    focusLabelEn: 'Focus: Procedures, data & actionable recommendations',
    goalPt: 'Documentar uma execução técnica, auditoria ou intervenção com foco em evidência verificável e decisões recomendadas.',
    goalEn: 'Document technical execution, audit, or intervention focusing on verifiable data and actionable decisions.',
    keySectionsPt: ['Capa & Resumo Executivo', 'Objetivo Técnico & Escopo', 'Procedimentos / Métodos', 'Dados & Análise', 'Recomendações Práticas', 'Anexos Técnicos'],
    keySectionsEn: ['Cover & Executive Summary', 'Technical Objective & Scope', 'Procedures / Methods', 'Data & Analysis', 'Actionable Recommendations', 'Technical Appendices'],
    pitfallsPt: ['Encher o relatório de teoria sem recomendar ações concretas.', 'Esquecer responsáveis, prazos ou parâmetros de teste.'],
    pitfallsEn: ['Padding with theory while missing concrete recommendations.', 'Omitting owners, timelines, or test parameters.'],
    deliveryTipPt: 'Na apresentação executiva, destaque impacto mensurável, custo/esforço e próximos passos.',
    deliveryTipEn: 'In executive briefings, spotlight measurable impact, cost/effort, and next steps.',
    hasOralDefense: true,
  },
  web: {
    modeId: 'web',
    family: 'nao-academico',
    titlePt: 'Artigo de Website / Blog',
    titleEn: 'Web / Blog Article',
    focusLabelPt: 'Foco: Clareza digital, leitura rápida & valor ao leitor',
    focusLabelEn: 'Focus: Scannability & reader value',
    goalPt: 'Responder de forma clara e envolvente a uma dúvida real do leitor, com secções curtas e linguagem acessível.',
    goalEn: 'Answer a real reader question clearly with scannable headings and accessible language.',
    keySectionsPt: ['Título / Promessa clara', 'Abertura direta (gancho)', 'Subtópicos curtos (H2/H3)', 'Exemplos ou passos práticos', 'Conclusão & Próximo passo'],
    keySectionsEn: ['Clear headline / promise', 'Direct hook intro', 'Scannable H2/H3 sections', 'Practical examples / steps', 'Wrap-up & Next action'],
    pitfallsPt: ['Parágrafos longos com jargão académico desnecessário.', 'Demorar demasiado para entregar a resposta prometida no título.'],
    pitfallsEn: ['Dense paragraphs filled with unnecessary academic jargon.', 'Burying the answer promised in the headline.'],
    deliveryTipPt: 'Reveja legibilidade em voz alta, títulos informativos e remova palavras de enchimento antes de publicar.',
    deliveryTipEn: 'Read aloud for rhythm, sharpen subheadings, and cut filler words before publishing.',
    hasOralDefense: false,
  },
  livre: {
    modeId: 'livre',
    family: 'nao-academico',
    titlePt: 'Texto Livre',
    titleEn: 'Freeform Writing',
    focusLabelPt: 'Foco: Ideia central, tom & fluidez',
    focusLabelEn: 'Focus: Core idea, tone & flow',
    goalPt: 'Organizar livremente ensaios, cartas, crónicas ou documentos de trabalho sem burocracia científica.',
    goalEn: 'Shape essays, briefs, notes, or drafts freely without heavy academic scaffolding.',
    keySectionsPt: ['Propósito & Público', 'Abertura clara', 'Desenvolvimento em blocos', 'Fecho memorável'],
    keySectionsEn: ['Purpose & Audience', 'Clear opening', 'Logical body blocks', 'Memorable closing'],
    pitfallsPt: ['Começar a escrever sem definir o leitor e o objetivo principal.', 'Misturar dois tons diferentes no mesmo texto.'],
    pitfallsEn: ['Drafting without clarifying who the reader is and why.', 'Mixing two conflicting tones in one piece.'],
    deliveryTipPt: 'Use a Revisão de Estilo para aparar repetições, frases longas e fortalecer transições.',
    deliveryTipEn: 'Use Style Review to trim repetition, tighten long sentences, and smooth transitions.',
    hasOralDefense: false,
  },
};

export const DEFENSE_POSTURE_TIPS: DefenseTipItem[] = [
  {
    id: 'tip-slides-clean',
    titlePt: 'Slides leves, voz forte',
    titleEn: 'Clean slides, strong voice',
    bodyPt: 'Prefira tópicos curtos (até 6 linhas) e gráficos legíveis. O slide apoia a sua fala — nunca é um texto para ler palavra a palavra.',
    bodyEn: 'Use short bullets (up to 6 lines) and legible visuals. Slides support your speech — never read paragraphs aloud.',
  },
  {
    id: 'tip-pacing',
    titlePt: 'Margem de segurança no tempo',
    titleEn: 'Keep a timing buffer',
    bodyPt: 'Ensaie para terminar 1 minuto antes do limite. Falar demasiado rápido cansa o júri e costuma cortar a conclusão.',
    bodyEn: 'Rehearse to finish 1 minute under the limit. Rushing wears listeners down and often clips your conclusion.',
  },
  {
    id: 'tip-hard-questions',
    titlePt: 'Quando não souber a resposta',
    titleEn: 'When you do not know an answer',
    bodyPt: 'Respire, agradeça a pergunta e responda com honestidade: “Esse aspeto está fora do recorte deste estudo; seria um próximo passo muito valioso.”',
    bodyEn: 'Pause, thank the reviewer, and stay honest: “That aspect falls outside this study’s scope; it would be a valuable next step.”',
  },
  {
    id: 'tip-posture',
    titlePt: 'Presença e contacto visual',
    titleEn: 'Presence and eye contact',
    bodyPt: 'Alterne o olhar entre os membros do júri, mantenha ritmo calmo nas transições e anote as perguntas antes de responder.',
    bodyEn: 'Share eye contact across panel members, pause briefly at transitions, and jot down multi-part questions before replying.',
  },
];

export const DEFENSE_CHECKLIST_ITEMS: DefenseChecklistItem[] = [
  {
    id: 'mg_def_slides_ready',
    labelPt: 'Slides revistos (pouco texto, fontes legíveis e números iguais ao texto final)',
    labelEn: 'Slides reviewed (concise text, legible fonts, numbers match final draft)',
  },
  {
    id: 'mg_def_timed_rehearsal',
    labelPt: 'Fez pelo menos 1 ensaio completo cronometrado dentro do tempo limite',
    labelEn: 'Completed at least 1 timed full rehearsal within the limit',
  },
  {
    id: 'mg_def_opening_closing',
    labelPt: 'Memorizou as 2 primeiras frases de abertura e o fecho da conclusão',
    labelEn: 'Prepared crisp opening lines and closing takeaway sentences',
  },
  {
    id: 'mg_def_backup',
    labelPt: 'Guardou cópia dos slides em PDF + pen drive/nuvem offline',
    labelEn: 'Saved PDF backup of slides locally/offline',
  },
  {
    id: 'mg_def_tough_q',
    labelPt: 'Treinou respostas para limitações do método e tamanho da amostra',
    labelEn: 'Practiced answering questions on method limits and sample size',
  },
];

export const DEFENSE_DURATION_OPTIONS = [10, 15, 20, 30] as const;
