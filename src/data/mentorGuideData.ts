import type {
  FeasibilityCheckKey,
  KnowledgeAreaId,
  MethodologyId,
  UiLocale,
} from '../types/editor';

export interface KnowledgeAreaMeta {
  id: KnowledgeAreaId;
  labelPt: string;
  labelEn: string;
  shortPt: string;
  shortEn: string;
}

export const KNOWLEDGE_AREAS: KnowledgeAreaMeta[] = [
  { id: 'saude', labelPt: 'Saúde', labelEn: 'Health', shortPt: 'Saúde', shortEn: 'Health' },
  { id: 'educacao', labelPt: 'Educação', labelEn: 'Education', shortPt: 'Educação', shortEn: 'Education' },
  { id: 'tecnologia', labelPt: 'Tecnologia & Eng.', labelEn: 'Tech & Eng.', shortPt: 'Tecnologia', shortEn: 'Tech' },
  { id: 'gestao', labelPt: 'Gestão & Economia', labelEn: 'Business & Econ.', shortPt: 'Gestão', shortEn: 'Business' },
  { id: 'direito-sociais', labelPt: 'Direito & Sociais', labelEn: 'Law & Social Sci.', shortPt: 'Direito/Sociais', shortEn: 'Law/Social' },
];

export type GlossaryTermId =
  | 'tema-delimitado'
  | 'problema'
  | 'pergunta-de-partida'
  | 'hipotese'
  | 'objetivo-geral'
  | 'objetivo-especifico'
  | 'cars'
  | 'prisma'
  | 'pico'
  | 'pcc'
  | 'dsrm'
  | 'equator'
  | 'toulmin'
  | 'walton'
  | 'zettelkasten'
  | 'saturacao'
  | 'cautela-epistemica'
  | 'parafrase'
  | 'amostra'
  | 'amarracao';

export interface GlossaryEntry {
  id: GlossaryTermId;
  termPt: string;
  termEn: string;
  definitionPt: string;
  definitionEn: string;
  whyNowPt: string;
  whyNowEn: string;
  examplePt: string;
  exampleEn: string;
}

export const MENTOR_GLOSSARY: Record<GlossaryTermId, GlossaryEntry> = {
  'tema-delimitado': {
    id: 'tema-delimitado',
    termPt: 'Tema delimitado',
    termEn: 'Delimited topic',
    definitionPt: 'É a versão concreta do seu interesse, dizendo o quê, quem, onde e quando vai estudar.',
    definitionEn: 'A focused version of your broad interest specifying what, who, where, and when.',
    whyNowPt: 'Evita tentar resolver um assunto gigante e torna possível concluir o trabalho no prazo.',
    whyNowEn: 'Prevents an impossibly broad scope so you can finish within your deadline.',
    examplePt: 'Em vez de "Educação digital", use "Uso de tablets na alfabetização em escolas públicas de Luanda (2024–2025)".',
    exampleEn: 'Instead of "Digital education", use "Tablet use in early literacy at public schools in Lisbon (2024–2025)".',
  },
  problema: {
    id: 'problema',
    termPt: 'Problema de investigação',
    termEn: 'Research problem',
    definitionPt: 'É a lacuna, dificuldade prática ou dúvida real que o seu trabalho tenta compreender ou resolver.',
    definitionEn: 'The real-world gap, tension, or unanswered issue that motivates your study.',
    whyNowPt: 'Sem um problema claro, o leitor não entende por que o estudo precisa de existir.',
    whyNowEn: 'Without a clear problem, readers cannot see why the study matters.',
    examplePt: 'Pequenas clínicas perdem consultas por ausência de confirmação digital acessível a utentes idosos.',
    exampleEn: 'Small clinics miss appointments because digital reminders are inaccessible to older patients.',
  },
  'pergunta-de-partida': {
    id: 'pergunta-de-partida',
    termPt: 'Pergunta de partida',
    termEn: 'Research question',
    definitionPt: 'Uma única pergunta aberta e clara que todo o trabalho existe para responder.',
    definitionEn: 'A single clear, answerable question that your entire study aims to answer.',
    whyNowPt: 'Guia a escolha dos métodos, das leituras e evita que o texto perca o foco.',
    whyNowEn: 'Steers your methods and literature review so the text stays focused.',
    examplePt: 'Como a confirmação por SMS influencia a taxa de faltas em consultas de clínica geral?',
    exampleEn: 'How do SMS reminders affect missed-appointment rates in primary care clinics?',
  },
  hipotese: {
    id: 'hipotese',
    termPt: 'Hipótese / Proposição',
    termEn: 'Hypothesis / Proposition',
    definitionPt: 'É uma resposta provisória que os seus dados ou análises vão confirmar, ajustar ou rejeitar.',
    definitionEn: 'A tentative answer that your data or analysis will confirm, refine, or refute.',
    whyNowPt: 'Ajuda a definir o que precisa de medir ou observar; em estudos exploratórios é opcional.',
    whyNowEn: 'Clarifies what you must measure or observe; optional in purely exploratory designs.',
    examplePt: 'H1: Lembretes por SMS reduzem em pelo menos 15% as faltas em consultas agendadas.',
    exampleEn: 'H1: SMS reminders reduce missed scheduled appointments by at least 15%.',
  },
  'objetivo-geral': {
    id: 'objetivo-geral',
    termPt: 'Objetivo geral',
    termEn: 'General objective',
    definitionPt: 'É a meta principal do estudo numa frase começada por verbo no infinitivo (ex.: analisar, avaliar).',
    definitionEn: 'The main goal stated in one sentence starting with an action verb (e.g., analyze, evaluate).',
    whyNowPt: 'Traduz a pergunta de partida em ação verificável.',
    whyNowEn: 'Turns your research question into a concrete, verifiable goal.',
    examplePt: 'Avaliar o efeito dos lembretes por SMS na assiduidade de pacientes em consultas externas.',
    exampleEn: 'Evaluate the effect of SMS reminders on attendance at outpatient appointments.',
  },
  'objetivo-especifico': {
    id: 'objetivo-especifico',
    termPt: 'Objetivos específicos',
    termEn: 'Specific objectives',
    definitionPt: 'São 3 a 4 etapas menores que, somadas, cumprem o objetivo geral.',
    definitionEn: 'Three to four smaller steps that together achieve your general objective.',
    whyNowPt: 'Cada objetivo costuma virar uma secção ou resultado concreto na discussão e conclusão.',
    whyNowEn: 'Each objective typically maps to a section, result, and takeaway in your conclusion.',
    examplePt: 'Identificar causas de faltas; aplicar lembretes por SMS; comparar taxas antes e depois.',
    exampleEn: 'Identify no-show causes; deploy SMS reminders; compare rates before and after.',
  },
  cars: {
    id: 'cars',
    termPt: 'Modelo CARS',
    termEn: 'CARS Model',
    definitionPt: 'Estrutura de introdução em 3 movimentos (Swales): contexto, lacuna e resposta do estudo.',
    definitionEn: 'A 3-move introduction pattern (Swales): territory, niche/gap, and occupying the niche.',
    whyNowPt: 'Facilita escrever uma introdução convincente sem rodeios.',
    whyNowEn: 'Makes introductions persuasive and structured without rambling.',
    examplePt: '1) O tema importa; 2) Ainda falta saber X; 3) Este estudo responde a X.',
    exampleEn: '1) Topic matters; 2) X remains unknown; 3) This study addresses X.',
  },
  prisma: {
    id: 'prisma',
    termPt: 'PRISMA 2020',
    termEn: 'PRISMA 2020',
    definitionPt: 'Guia internacional para relatar revisões sistemáticas de forma transparente e reproduzível.',
    definitionEn: 'International guideline for transparent, reproducible reporting of systematic reviews.',
    whyNowPt: 'Mostra exatamente quantos artigos encontrou, excluiu e incluiu no final.',
    whyNowEn: 'Documents exactly how many studies were found, excluded, and finally included.',
    examplePt: 'Fluxograma: 420 encontrados → 335 triados → 22 incluídos.',
    exampleEn: 'Flow diagram: 420 identified → 335 screened → 22 included.',
  },
  pico: {
    id: 'pico',
    termPt: 'PICO',
    termEn: 'PICO',
    definitionPt: 'Sigla para População, Intervenção, Comparação e Desfecho (Outcome) em perguntas de revisão.',
    definitionEn: 'Framework standing for Population, Intervention, Comparison, and Outcome.',
    whyNowPt: 'Ajuda a criar strings de busca precisas e critérios claros de seleção de artigos.',
    whyNowEn: 'Sharpens search strings and study inclusion criteria.',
    examplePt: 'P: idosos · I: SMS · C: sem SMS · O: taxa de comparência.',
    exampleEn: 'P: older adults · I: SMS · C: no SMS · O: attendance rate.',
  },
  pcc: {
    id: 'pcc',
    termPt: 'PCC',
    termEn: 'PCC',
    definitionPt: 'População, Conceito e Contexto — alternativa ao PICO para revisões de escopo.',
    definitionEn: 'Population, Concept, and Context — an alternative to PICO for scoping reviews.',
    whyNowPt: 'Ideal quando quer mapear o que já foi escrito sem comparar uma única intervenção.',
    whyNowEn: 'Ideal when mapping existing literature without testing one specific comparator.',
    examplePt: 'P: docentes · C: inteligência artificial · C: ensino secundário.',
    exampleEn: 'P: teachers · C: artificial intelligence · C: secondary schools.',
  },
  dsrm: {
    id: 'dsrm',
    termPt: 'DSRM',
    termEn: 'DSRM',
    definitionPt: 'Metodologia para criar e avaliar um artefacto prático (app, modelo, processo ou protocolo).',
    definitionEn: 'Design Science Research Methodology for building and evaluating a practical artifact.',
    whyNowPt: 'Perfeito para trabalhos de tecnologia, engenharia e gestão que propõem uma solução.',
    whyNowEn: 'Ideal for tech, engineering, or management projects that build a solution.',
    examplePt: 'Problema → Requisitos → Protótipo → Avaliação com utilizadores reais.',
    exampleEn: 'Problem → Requirements → Prototype → Evaluation with real users.',
  },
  equator: {
    id: 'equator',
    termPt: 'Checklists EQUATOR',
    termEn: 'EQUATOR Checklists',
    definitionPt: 'Listas internacionais de itens mínimos que um estudo deve incluir conforme o seu método.',
    definitionEn: 'International minimum reporting checklists tailored to each study design.',
    whyNowPt: 'Evita esquecer detalhes essenciais exigidos por revisores e bancas.',
    whyNowEn: 'Prevents missing key details expected by reviewers and committees.',
    examplePt: 'CONSORT (experimentos), STROBE (observacionais), COREQ (entrevistas).',
    exampleEn: 'CONSORT (trials), STROBE (observational), COREQ (interviews).',
  },
  toulmin: {
    id: 'toulmin',
    termPt: 'Esquema de Toulmin',
    termEn: 'Toulmin Model',
    definitionPt: 'Forma de estruturar um argumento ligando afirmação, evidência, justificativa e limite.',
    definitionEn: 'Argument pattern connecting claim, evidence/data, warrant, and rebuttal/limit.',
    whyNowPt: 'Transforma opiniões soltas em parágrafos académicos defensáveis.',
    whyNowEn: 'Turns loose opinions into defensible academic paragraphs.',
    examplePt: 'A política funcionou (afirmação) pois reduziu erros em 20% (dados), salvo em zonas sem rede (limite).',
    exampleEn: 'The policy worked (claim) by cutting errors 20% (data), except in offline areas (limit).',
  },
  walton: {
    id: 'walton',
    termPt: 'Esquemas de Walton',
    termEn: 'Walton Schemes',
    definitionPt: 'Modelos de raciocínio acompanhados de perguntas críticas que fortalecem o seu texto.',
    definitionEn: 'Reasoning patterns paired with critical questions to stress-test your argument.',
    whyNowPt: 'Ajuda a antecipar objeções da banca antes da entrega.',
    whyNowEn: 'Helps anticipate committee objections before submission.',
    examplePt: 'Ao citar um especialista, verifique se é realmente perito naquela área e se há consenso.',
    exampleEn: 'When citing an expert, check they are qualified on that exact topic and note dissent.',
  },
  zettelkasten: {
    id: 'zettelkasten',
    termPt: 'Zettelkasten',
    termEn: 'Zettelkasten',
    definitionPt: 'Sistema de fichas ligadas entre si, cada uma com uma ideia atómica nas suas próprias palavras.',
    definitionEn: 'A network of linked note cards, each capturing one atomic idea in your own words.',
    whyNowPt: 'Acelera a redação e reduz o risco de copiar texto diretamente dos artigos.',
    whyNowEn: 'Speeds up drafting and lowers the risk of accidental copy-paste plagiarism.',
    examplePt: 'Ficha Z1 ligada à ficha Z1a quando a segunda exemplifica ou contradiz a primeira.',
    exampleEn: 'Card Z1 linked to Z1a when the second illustrates or contrasts the first.',
  },
  saturacao: {
    id: 'saturacao',
    termPt: 'Saturação teórica',
    termEn: 'Data saturation',
    definitionPt: 'Momento em pesquisas qualitativas em que novas entrevistas deixam de trazer ideias inéditas.',
    definitionEn: 'Point in qualitative research when new interviews stop revealing novel themes.',
    whyNowPt: 'Justifica por que encerrou a recolha com determinado número de participantes.',
    whyNowEn: 'Justifies why you stopped collecting data at a given sample size.',
    examplePt: 'Após a 12.ª entrevista, nenhum novo tema emergiu na codificação.',
    exampleEn: 'After the 12th interview, no new themes emerged during coding.',
  },
  'cautela-epistemica': {
    id: 'cautela-epistemica',
    termPt: 'Cautela epistémica (hedging)',
    termEn: 'Epistemic hedging',
    definitionPt: 'Usar expressões prudentes como "os dados sugerem" em vez de certezas absolutas como "prova definitivamente".',
    definitionEn: 'Using measured wording like "findings suggest" instead of absolutes like "proves definitively".',
    whyNowPt: 'A ciência reconhece limites; afirmações absolutas são alvo fácil em revisões e defesas.',
    whyNowEn: 'Science acknowledges limits; absolute claims are easy targets for reviewers.',
    examplePt: 'Em vez de "Isso resolve tudo", escreva "Os resultados indicam redução parcial no contexto analisado".',
    exampleEn: 'Instead of "This solves everything", write "Results suggest a partial reduction in this context".',
  },
  parafrase: {
    id: 'parafrase',
    termPt: 'Paráfrase',
    termEn: 'Paraphrase',
    definitionPt: 'Reescrever a ideia de um autor com as suas próprias palavras e estrutura de frase, mantendo a citação.',
    definitionEn: 'Restating an author’s idea in your own words and sentence structure while still citing them.',
    whyNowPt: 'Trocar apenas sinónimos continua a ser plágio; parafrasear exige compreender e sintetizar.',
    whyNowEn: 'Swapping synonyms alone is still plagiarism; paraphrasing requires real synthesis.',
    examplePt: 'Original citado como ideia integrada no seu parágrafo, sempre com (Autor, ano).',
    exampleEn: 'Source idea woven into your own sentence structure, always with (Author, year).',
  },
  amostra: {
    id: 'amostra',
    termPt: 'População e amostra',
    termEn: 'Population & sample',
    definitionPt: 'População é o grupo total que lhe interessa; amostra é a parte real que conseguiu estudar.',
    definitionEn: 'Population is the whole group of interest; sample is the subset you actually study.',
    whyNowPt: 'Permite explicar quem participou e até onde os resultados se podem generalizar.',
    whyNowEn: 'Clarifies who participated and how far your findings can generalize.',
    examplePt: 'População: 400 alunos do 10.º ano; amostra: 120 alunos que responderam ao questionário.',
    exampleEn: 'Population: 400 10th-grade students; sample: 120 who completed the survey.',
  },
  amarracao: {
    id: 'amarracao',
    termPt: 'Matriz de amarração',
    termEn: 'Alignment matrix',
    definitionPt: 'Quadro que verifica se Problema, Pergunta, Objetivos, Método, Resultados e Conclusão falam da mesma coisa.',
    definitionEn: 'A table checking that Problem, Question, Objectives, Methods, Results, and Conclusion align.',
    whyNowPt: 'Um dos motivos mais comuns de reprovação é prometer um objetivo e nunca lhe responder no fim.',
    whyNowEn: 'A top reason for committee criticism is promising an objective and failing to answer it.',
    examplePt: 'Objetivo 2 → Entrevista → Secção 4.2 → Conclusão ponto 2.',
    exampleEn: 'Objective 2 → Interview → Section 4.2 → Conclusion item 2.',
  },
};

export type WeakStrongField = 'topic' | 'problem' | 'question' | 'hypothesis' | 'objective';

export interface WeakStrongExample {
  areaId: Exclude<KnowledgeAreaId, 'geral'>;
  field: WeakStrongField;
  weakPt: string;
  weakEn: string;
  strongPt: string;
  strongEn: string;
  whyPt: string;
  whyEn: string;
  templatePt: string;
  templateEn: string;
}

export const WEAK_STRONG_EXAMPLES: WeakStrongExample[] = [
  // SAÚDE
  {
    areaId: 'saude',
    field: 'topic',
    weakPt: 'Saúde mental dos profissionais de saúde',
    weakEn: 'Mental health of healthcare workers',
    strongPt: 'Fatores associados ao esgotamento profissional em enfermeiros de urgência no hospital X (2024–2025)',
    strongEn: 'Factors associated with burnout among emergency nurses at Hospital X (2024–2025)',
    whyPt: 'Define fenómeno (esgotamento), grupo (enfermeiros de urgência), local e período.',
    whyEn: 'Specifies phenomenon (burnout), group (ER nurses), setting, and timeframe.',
    templatePt: 'Fatores associados a [condição/desfecho] em [grupo clínico] em [unidade/cidade] ([período])',
    templateEn: 'Factors associated with [condition/outcome] among [clinical group] at [setting/city] ([timeframe])',
  },
  {
    areaId: 'saude',
    field: 'problem',
    weakPt: 'Muitos doentes não tomam os medicamentos corretamente.',
    weakEn: 'Many patients do not take medication properly.',
    strongPt: 'Apesar da distribuição gratuita de anti-hipertensivos, a unidade Y regista elevada taxa de abandono terapêutico entre idosos acompanhados em ambulatório.',
    strongEn: 'Despite free antihypertensive supply, Clinic Y reports high treatment dropout among older outpatients.',
    whyPt: 'Mostra o contraste entre o que já existe e a falha concreta observada.',
    whyEn: 'Contrasts existing provision against the specific observed gap.',
    templatePt: 'Apesar de [ação/recurso existente], [grupo/unidade] continua a apresentar [problema observável] com impacto em [consequência].',
    templateEn: 'Despite [existing resource/policy], [group/setting] continues to experience [observable issue], affecting [consequence].',
  },
  {
    areaId: 'saude',
    field: 'question',
    weakPt: 'Os lembretes por telemóvel ajudam os pacientes?',
    weakEn: 'Do mobile reminders help patients?',
    strongPt: 'Em que medida os lembretes semanais por SMS estão associados à adesão terapêutica de pacientes hipertensos acima de 60 anos?',
    strongEn: 'To what extent are weekly SMS reminders associated with medication adherence among hypertensive patients over 60?',
    whyPt: 'Troca pergunta binária ("sim/não") por pergunta mensurável e com população definida.',
    whyEn: 'Replaces a yes/no question with a measurable question and clear population.',
    templatePt: 'Em que medida [intervenção/fator] está associado(a) a [desfecho] em [população] durante [período]?',
    templateEn: 'To what extent is [intervention/factor] associated with [outcome] in [population] during [timeframe]?',
  },
  {
    areaId: 'saude',
    field: 'hypothesis',
    weakPt: 'A comunicação vai melhorar tudo na clínica.',
    weakEn: 'Communication will improve everything at the clinic.',
    strongPt: 'H1: Pacientes que recebem lembretes semanais por SMS apresentam maior adesão terapêutica do que os que recebem apenas orientação presencial.',
    strongEn: 'H1: Patients receiving weekly SMS reminders show higher adherence than those receiving standard in-person advice alone.',
    whyPt: 'É comparável, específica e pode ser confirmada ou refutada pelos dados.',
    whyEn: 'Testable, specific, and capable of being supported or refuted.',
    templatePt: 'H1: [Grupo/intervenção A] apresenta [melhoria/diferença esperada] em [desfecho] face a [condição de comparação B].',
    templateEn: 'H1: [Group/intervention A] shows [expected difference] in [outcome] compared with [comparator B].',
  },
  {
    areaId: 'saude',
    field: 'objective',
    weakPt: 'Falar sobre hipertensão e saber o que os pacientes pensam.',
    weakEn: 'Talk about hypertension and see what patients think.',
    strongPt: 'Avaliar a associação entre o envio de lembretes por SMS e a adesão medicamentosa em pacientes hipertensos acompanhados na clínica Y.',
    strongEn: 'Evaluate the association between SMS reminders and medication adherence among hypertensive patients at Clinic Y.',
    whyPt: 'Usa verbo preciso no infinitivo ("Avaliar") e define o que será medido.',
    whyEn: 'Starts with a measurable infinitive verb ("Evaluate") and states the scope.',
    templatePt: '[Avaliar/Analisar/Comparar] [variável ou prática] em [grupo/contexto] com foco em [desfecho].',
    templateEn: '[Evaluate/Analyze/Compare] [variable or practice] among [group/context] focusing on [outcome].',
  },

  // EDUCAÇÃO
  {
    areaId: 'educacao',
    field: 'topic',
    weakPt: 'Tecnologia nas escolas',
    weakEn: 'Technology in schools',
    strongPt: 'Perceções de docentes sobre o uso de plataformas gamificadas no ensino de matemática do 7.º ano em escolas públicas (2024–2025)',
    strongEn: 'Teachers’ perceptions of gamified platforms in 7th-grade math at public schools (2024–2025)',
    whyPt: 'Substitui tema genérico por disciplina, ano escolar, participantes e recorte temporal.',
    whyEn: 'Narrows a broad label to subject, grade level, participants, and timeframe.',
    templatePt: 'Perceções/Efeitos de [recurso pedagógico] no ensino de [disciplina] no [nível] em [tipo de escola] ([período])',
    templateEn: 'Perceptions/Effects of [pedagogical tool] in [subject] at [grade level] in [school context] ([timeframe])',
  },
  {
    areaId: 'educacao',
    field: 'problem',
    weakPt: 'Os alunos não gostam de matemática.',
    weakEn: 'Students dislike math.',
    strongPt: 'Professores do 7.º ano reportam baixa participação nas aulas de matemática e dificuldade em manter o envolvimento em tarefas práticas apesar do acesso a computadores.',
    strongEn: 'Seventh-grade teachers report low math engagement despite classroom access to computers.',
    whyPt: 'Descreve um problema observável e contextualizado em vez de uma opinião vaga.',
    whyEn: 'Describes an observable, contextual gap rather than a vague stereotype.',
    templatePt: 'Docentes/alunos de [nível/disciplina] enfrentam [dificuldade observável] mesmo dispondo de [condição atual].',
    templateEn: 'Teachers/students in [grade/subject] face [observable challenge] despite having [current condition].',
  },
  {
    areaId: 'educacao',
    field: 'question',
    weakPt: 'Os jogos educativos funcionam?',
    weakEn: 'Do educational games work?',
    strongPt: 'Como os professores do 7.º ano percebem o impacto de plataformas gamificadas na motivação dos alunos em matemática?',
    strongEn: 'How do 7th-grade teachers perceive the impact of gamified platforms on student motivation in math?',
    whyPt: 'Explica o foco exato (motivação), o olhar (professores) e evita resposta "sim/não".',
    whyEn: 'Clarifies focus (motivation), viewpoint (teachers), and avoids yes/no framing.',
    templatePt: 'Como [grupo escolar] percebe ou responde a [estratégia didática] no desenvolvimento de [competência/motivação]?',
    templateEn: 'How do [school group] perceive or respond to [teaching strategy] in fostering [skill/motivation]?',
  },
  {
    areaId: 'educacao',
    field: 'hypothesis',
    weakPt: 'A gamificação é sempre melhor.',
    weakEn: 'Gamification is always better.',
    strongPt: 'Proposição: A gamificação favorece a motivação intrínseca apenas quando alinhada a feedback formativo imediato pelo docente.',
    strongEn: 'Proposition: Gamification boosts intrinsic motivation only when paired with timely formative teacher feedback.',
    whyPt: 'Admite condições reais de sala de aula em vez de generalizar sem limites.',
    whyEn: 'Includes realistic classroom conditions instead of sweeping claims.',
    templatePt: 'Proposição: [Estratégia X] favorece [aprendizagem/motivação] sobretudo quando acompanhada de [condição mediadora].',
    templateEn: 'Proposition: [Strategy X] supports [learning/motivation] particularly when paired with [mediating condition].',
  },
  {
    areaId: 'educacao',
    field: 'objective',
    weakPt: 'Estudar plataformas de ensino.',
    weakEn: 'Study learning platforms.',
    strongPt: 'Identificar benefícios e obstáculos apontados por professores na integração de plataformas gamificadas nas aulas de matemática.',
    strongEn: 'Identify benefits and barriers reported by teachers when integrating gamified platforms into math lessons.',
    whyPt: 'Verbo claro e escopo realista para entrevistas ou questionário.',
    whyEn: 'Clear action verb and realistic scope for interviews or surveys.',
    templatePt: '[Identificar/Compreender/Descrever] [benefícios, práticas ou barreiras] de [recurso] junto de [participantes].',
    templateEn: '[Identify/Understand/Describe] [benefits, practices, or barriers] of [tool] among [participants].',
  },

  // TECNOLOGIA
  {
    areaId: 'tecnologia',
    field: 'topic',
    weakPt: 'Inteligência artificial na saúde',
    weakEn: 'Artificial intelligence in healthcare',
    strongPt: 'Desenvolvimento e avaliação de um protótipo de triagem digital offline para postos de saúde comunitários (2025)',
    strongEn: 'Design and evaluation of an offline digital triage prototype for community clinics (2025)',
    whyPt: 'Aponta o artefacto concreto, restrição técnica (offline) e contexto de uso.',
    whyEn: 'Names the concrete artifact, constraint (offline), and target setting.',
    templatePt: 'Desenvolvimento e avaliação de [artefacto/sistema] para [problema/restrição] em [contexto] ([ano])',
    templateEn: 'Design and evaluation of [artifact/system] for [problem/constraint] in [context] ([year])',
  },
  {
    areaId: 'tecnologia',
    field: 'problem',
    weakPt: 'Os sistemas atuais são muito maus e lentos.',
    weakEn: 'Current systems are bad and slow.',
    strongPt: 'Postos comunitários com ligação intermitente à internet dependem de registos em papel, gerando atrasos na priorização de casos urgentes.',
    strongEn: 'Community clinics with intermittent connectivity rely on paper logs, delaying prioritization of urgent cases.',
    whyPt: 'Liga limitação técnica verificável a uma consequência operacional clara.',
    whyEn: 'Connects a verifiable technical constraint to a clear operational impact.',
    templatePt: 'Em [contexto técnico], a ausência de [requisito] provoca [falha mensurável: atraso/erro/custo].',
    templateEn: 'In [technical context], the lack of [requirement] causes [measurable failure: delay/error/cost].',
  },
  {
    areaId: 'tecnologia',
    field: 'question',
    weakPt: 'É possível criar uma app de triagem?',
    weakEn: 'Is it possible to build a triage app?',
    strongPt: 'Como estruturar uma aplicação offline-first que reduza o tempo médio de triagem inicial sem aumentar erros de registo?',
    strongEn: 'How can an offline-first app be designed to cut average triage time without increasing entry errors?',
    whyPt: 'Substitui "é possível" por uma pergunta de projeto avaliável com métricas.',
    whyEn: 'Replaces "is it possible" with a design question tied to concrete metrics.',
    templatePt: 'Como conceber [solução/artefacto] que melhore [métrica A] mantendo [restrição/critério B] em [contexto]?',
    templateEn: 'How can [solution/artifact] be designed to improve [metric A] while preserving [criterion B] in [context]?',
  },
  {
    areaId: 'tecnologia',
    field: 'hypothesis',
    weakPt: 'A nova app será muito mais rápida.',
    weakEn: 'The new app will be much faster.',
    strongPt: 'Propõe-se que o protótipo offline-first reduza em ≥ 25% o tempo de preenchimento face ao formulário em papel em testes simulados.',
    strongEn: 'The offline-first prototype is expected to reduce form completion time by ≥ 25% versus paper logs in simulated trials.',
    whyPt: 'Inclui métrica, referência de comparação (papel) e cenário de validação.',
    whyEn: 'Includes a metric, baseline (paper), and evaluation setting.',
    templatePt: 'Propõe-se que [artefacto] melhore [métrica] em [meta/direção] face a [linha de base atual] em [cenário].',
    templateEn: 'The [artifact] is proposed to improve [metric] by [target/direction] versus [baseline] in [scenario].',
  },
  {
    areaId: 'tecnologia',
    field: 'objective',
    weakPt: 'Fazer um sistema e programar tudo.',
    weakEn: 'Build a system and code everything.',
    strongPt: 'Projetar, implementar e avaliar um protótipo offline-first de triagem quanto ao tempo de uso e usabilidade percebida.',
    strongEn: 'Design, implement, and evaluate an offline-first triage prototype regarding task time and perceived usability.',
    whyPt: 'Mostra claramente as fases DSRM e os critérios de avaliação.',
    whyEn: 'States the DSRM stages and concrete evaluation criteria.',
    templatePt: 'Projetar, implementar e avaliar [artefacto] segundo critérios de [métrica 1] e [métrica 2].',
    templateEn: 'Design, implement, and evaluate [artifact] using [metric 1] and [metric 2].',
  },

  // GESTÃO & ECONOMIA
  {
    areaId: 'gestao',
    field: 'topic',
    weakPt: 'Marketing digital em empresas',
    weakEn: 'Digital marketing in businesses',
    strongPt: 'Estratégias de fidelização via WhatsApp Business em microempresas do comércio retalhista em Luanda (2024–2025)',
    strongEn: 'Customer retention strategies via WhatsApp Business in small retail firms (2024–2025)',
    whyPt: 'Especifica canal, tipo/porte de empresa, sector e janela temporal.',
    whyEn: 'Specifies channel, business size, sector, and time window.',
    templatePt: 'Estratégias/Impacto de [prática de gestão] em [porte/sector] em [cidade/mercado] ([período])',
    templateEn: 'Strategies/Impact of [management practice] in [size/sector] in [city/market] ([timeframe])',
  },
  {
    areaId: 'gestao',
    field: 'problem',
    weakPt: 'As pequenas empresas vendem pouco.',
    weakEn: 'Small businesses sell little.',
    strongPt: 'Microempresas retalhistas investem na captação de clientes nas redes sociais, mas não monitorizam retenção nem recompra após a primeira venda.',
    strongEn: 'Small retailers spend on social media acquisition but fail to track repeat purchases after the first sale.',
    whyPt: 'Delimita a falha de processo concreta em vez de constatar algo genérico.',
    whyEn: 'Targets a specific process gap instead of a generic complaint.',
    templatePt: '[Tipo de organização] adota [prática atual], porém enfrenta [lacuna operacional/financeira] que limita [indicador].',
    templateEn: '[Organization type] adopts [current practice], yet faces [operational/financial gap] limiting [KPI].',
  },
  {
    areaId: 'gestao',
    field: 'question',
    weakPt: 'O WhatsApp aumenta as vendas?',
    weakEn: 'Does WhatsApp increase sales?',
    strongPt: 'Que práticas de pós-venda via WhatsApp Business contribuem para a recompra em microempresas retalhistas?',
    strongEn: 'Which post-sale WhatsApp Business practices support repeat purchases in small retail firms?',
    whyPt: 'Pergunta aberta, útil para estudo de caso ou levantamento comparativo.',
    whyEn: 'Open-ended and well suited to case studies or comparative surveys.',
    templatePt: 'Que práticas/fatores de [área] contribuem para [resultado organizacional] em [perfil de empresa]?',
    templateEn: 'Which [area] practices/factors contribute to [business outcome] in [company profile]?',
  },
  {
    areaId: 'gestao',
    field: 'hypothesis',
    weakPt: 'Quem usa redes sociais lucra sempre mais.',
    weakEn: 'Anyone using social media profits more.',
    strongPt: 'H1: Microempresas que registam histórico de pedidos e fazem seguimento em 7 dias apresentam maior taxa de recompra do que as que apenas divulgam promoções.',
    strongEn: 'H1: Small retailers tracking order history with 7-day follow-up achieve higher repeat rates than promo-only sellers.',
    whyPt: 'Separa claramente duas práticas distintas para comparação objetiva.',
    whyEn: 'Distinguishes two testable practices for objective comparison.',
    templatePt: 'H1: Organizações que praticam [rotina estruturada] registam maior [indicador] do que as que mantêm [prática básica].',
    templateEn: 'H1: Firms applying [structured routine] achieve higher [KPI] than those using [baseline practice].',
  },
  {
    areaId: 'gestao',
    field: 'objective',
    weakPt: 'Analisar tudo sobre o comércio digital.',
    weakEn: 'Analyze everything about e-commerce.',
    strongPt: 'Analisar a relação entre rotinas de atendimento pós-venda em canais digitais e a retenção de clientes em microempresas.',
    strongEn: 'Analyze the relationship between digital post-sale service routines and customer retention in small firms.',
    whyPt: 'Equilibrado, verificável e compatível com um TCC ou dissertação.',
    whyEn: 'Balanced, measurable, and realistic for a thesis or article.',
    templatePt: 'Analisar a relação entre [processo interno] e [desempenho/indicador] em [sector/amostra].',
    templateEn: 'Analyze the relationship between [internal process] and [performance/KPI] in [sector/sample].',
  },

  // DIREITO & CIÊNCIAS SOCIAIS
  {
    areaId: 'direito-sociais',
    field: 'topic',
    weakPt: 'Proteção de dados pessoais',
    weakEn: 'Personal data protection',
    strongPt: 'Adequação de portais municipais de serviços públicos aos princípios de minimização de dados (2023–2025)',
    strongEn: 'Compliance of municipal e-government portals with data minimization principles (2023–2025)',
    whyPt: 'Converte um ramo inteiro do Direito num objeto documental observável.',
    whyEn: 'Turns an entire legal field into an observable documentary object.',
    templatePt: 'Adequação/Aplicação de [norma/princípio] em [instituição/decisões/portais] ([período])',
    templateEn: 'Compliance/Application of [norm/principle] across [institution/rulings/portals] ([timeframe])',
  },
  {
    areaId: 'direito-sociais',
    field: 'problem',
    weakPt: 'As leis de privacidade não são respeitadas.',
    weakEn: 'Privacy laws are not respected.',
    strongPt: 'Embora a legislação exija recolha mínima de dados, formulários digitais públicos continuam a solicitar campos pessoais sem justificação explícita.',
    strongEn: 'Although law mandates data minimization, public digital forms still request personal fields without explicit justification.',
    whyPt: 'Apresenta a tensão entre a norma escrita e a prática administrativa.',
    whyEn: 'Highlights the tension between written law and administrative practice.',
    templatePt: 'Embora [norma/marco] preveja [dever], observa-se em [fonte/prática] uma lacuna quanto a [aspeto concreto].',
    templateEn: 'Although [norm/framework] mandates [duty], [source/practice] reveals a gap regarding [specific issue].',
  },
  {
    areaId: 'direito-sociais',
    field: 'question',
    weakPt: 'Os municípios cumprem a lei de dados?',
    weakEn: 'Do municipalities obey data law?',
    strongPt: 'De que forma os portais municipais analisados aplicam o princípio da minimização de dados nos formulários de pedido ao cidadão?',
    strongEn: 'How do analyzed municipal portals implement the data minimization principle in citizen request forms?',
    whyPt: 'Convida à análise qualitativa e documental em vez de resposta binária.',
    whyEn: 'Invites analytical documentary inquiry instead of a yes/no verdict.',
    templatePt: 'De que forma [instituições/acórdãos/políticas] aplicam [princípio/norma] diante de [situação concreta]?',
    templateEn: 'How do [institutions/rulings/policies] apply [principle/norm] when addressing [specific issue]?',
  },
  {
    areaId: 'direito-sociais',
    field: 'hypothesis',
    weakPt: 'A lei é ótima mas ninguém lê.',
    weakEn: 'The law is great but nobody reads it.',
    strongPt: 'Proposição: A conformidade nos formulários depende mais de modelos técnicos padronizados e aviso de finalidade claro do que da mera existência da lei.',
    strongEn: 'Proposition: Form compliance depends more on standardized templates and clear purpose notices than on the law’s existence alone.',
    whyPt: 'Formulação neutra e demonstrável mediante análise documental.',
    whyEn: 'Neutral wording testable through documentary analysis.',
    templatePt: 'Proposição: A efetividade de [norma/política] é condicionada por [fator institucional/procedimental] observável em [corpus].',
    templateEn: 'Proposition: Effectiveness of [norm/policy] is conditioned by [institutional factor] observable in [corpus].',
  },
  {
    areaId: 'direito-sociais',
    field: 'objective',
    weakPt: 'Discutir a lei de proteção de dados.',
    weakEn: 'Discuss data protection law.',
    strongPt: 'Examinar o grau de conformidade de dez formulários digitais municipais frente ao princípio da minimização de dados.',
    strongEn: 'Examine the compliance level of ten municipal digital forms against the data minimization principle.',
    whyPt: 'Delimita corpus ("dez formulários") e critério jurídico de avaliação.',
    whyEn: 'Defines the corpus ("ten forms") and explicit legal criterion.',
    templatePt: '[Examinar/Analisar/Comparar] a conformidade de [corpus/documentos] face a [critério/norma].',
    templateEn: '[Examine/Analyze/Compare] compliance of [corpus/documents] against [criterion/norm].',
  },
];

export interface ViabilityAlternative {
  key: FeasibilityCheckKey;
  suggestedMethodology: MethodologyId;
  titlePt: string;
  titleEn: string;
  reasonPt: string;
  reasonEn: string;
  tradeoffPt: string;
  tradeoffEn: string;
}

export const VIABILITY_ALTERNATIVES: ViabilityAlternative[] = [
  {
    key: 'accessData',
    suggestedMethodology: 'revisao-escopo',
    titlePt: 'Mudar para Revisão de Escopo ou Revisão Sistemática',
    titleEn: 'Switch to a Scoping or Systematic Review',
    reasonPt: 'Sem acesso direto a participantes ou empresas, pode responder à mesma temática usando artigos científicos públicos.',
    reasonEn: 'Without direct access to participants or organizations, answer the topic using published peer-reviewed studies.',
    tradeoffPt: 'Esforço concentrado em leitura e triagem; não exige aprovação ética com humanos.',
    tradeoffEn: 'Effort focuses on structured reading and screening; no human-subject ethics needed.',
  },
  {
    key: 'fitsDeadline',
    suggestedMethodology: 'estudo-de-caso',
    titlePt: 'Reduzir para Estudo de Caso Único ou Revisão Narrativa',
    titleEn: 'Narrow to a Single Case Study or Narrative Review',
    reasonPt: 'Um recorte menor permite entregar um trabalho profundo e honesto dentro do prazo disponível.',
    reasonEn: 'A smaller scope lets you deliver a rigorous, complete study inside your deadline.',
    tradeoffPt: 'Menor generalização estatística, mas muito mais viável e fácil de defender.',
    tradeoffEn: 'Less statistical generalization, far more feasible and easier to defend.',
  },
  {
    key: 'enoughLiterature',
    suggestedMethodology: 'qualitativa',
    titlePt: 'Adotar Pesquisa Exploratória ou Estudo de Campo',
    titleEn: 'Adopt an Exploratory or Qualitative Design',
    reasonPt: 'Quando há poucos artigos sobre o tema local, use conceitos próximos e explore o fenómeno com entrevistas ou documentos.',
    reasonEn: 'When local literature is scarce, draw on adjacent concepts and explore via interviews or documents.',
    tradeoffPt: 'Requer cuidado ao explicar a lacuna bibliográfica na Introdução.',
    tradeoffEn: 'Requires clearly documenting the literature gap in the Introduction.',
  },
  {
    key: 'isEthical',
    suggestedMethodology: 'teorica-ensaio',
    titlePt: 'Reformular para Análise Documental ou Dados Públicos Anonimizados',
    titleEn: 'Reframe to Documentary Analysis or Public Anonymized Data',
    reasonPt: 'Evita recolher dados sensíveis sem comissão de ética, usando relatórios oficiais, leis ou bases abertas.',
    reasonEn: 'Avoids collecting sensitive human data without ethics clearance by using official reports or open data.',
    tradeoffPt: 'Foco em interpretação crítica em vez de perceções individuais.',
    tradeoffEn: 'Focuses on critical interpretation instead of individual self-reports.',
  },
];

export function getExamplesForFieldAndArea(
  field: WeakStrongField,
  areaId: KnowledgeAreaId = 'geral',
  locale: UiLocale = 'pt'
): {
  areaId: Exclude<KnowledgeAreaId, 'geral'>;
  weak: string;
  strong: string;
  why: string;
  template: string;
} {
  const effectiveArea: Exclude<KnowledgeAreaId, 'geral'> =
    areaId === 'geral' ? 'educacao' : areaId;
  const match =
    WEAK_STRONG_EXAMPLES.find((e) => e.field === field && e.areaId === effectiveArea) ||
    WEAK_STRONG_EXAMPLES.find((e) => e.field === field)!;
  const en = locale === 'en';
  return {
    areaId: match.areaId,
    weak: en ? match.weakEn : match.weakPt,
    strong: en ? match.strongEn : match.strongPt,
    why: en ? match.whyEn : match.whyPt,
    template: en ? match.templateEn : match.templatePt,
  };
}
