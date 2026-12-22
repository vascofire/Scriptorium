export type InstrumentKind = 'questionnaire' | 'interview-guide';

export type InstrumentQuestionType =
  | 'single-choice'
  | 'multiple-choice'
  | 'likert-5'
  | 'likert-7'
  | 'dichotomous'
  | 'numeric'
  | 'short-text'
  | 'open-long'
  | 'interview-main';

export type InstrumentTemplateId =
  | 'q-quantitative'
  | 'q-mixed'
  | 'i-semistructured'
  | 'i-focus-group'
  | 'blank';

export interface InstrumentQuestion {
  id: string;
  code: string;
  type: InstrumentQuestionType;
  prompt: string;
  options: string[];
  required: boolean;
  objectiveTag: string;
  probes: string[];
  interviewerNote: string;
}

export interface InstrumentSection {
  id: string;
  title: string;
  description: string;
  estimatedMinutes?: number;
  questions: InstrumentQuestion[];
}

export interface ResearchInstrument {
  id: string;
  kind: InstrumentKind;
  title: string;
  subtitle: string;
  targetAudience: string;
  applicationMode: string;
  consentNote: string;
  closingNote: string;
  objectives: string[];
  sections: InstrumentSection[];
  updatedAt: number;
}

export type InstrumentIssueSeverity = 'warn' | 'info' | 'ok';

export type InstrumentIssueCode =
  | 'double-barreled'
  | 'leading-wording'
  | 'missing-neutral-or-other'
  | 'too-few-options'
  | 'empty-prompt'
  | 'missing-consent'
  | 'missing-objectives-link'
  | 'uncovered-objective'
  | 'missing-demographics'
  | 'interview-no-probes';

export interface InstrumentAuditIssue {
  id: string;
  code: InstrumentIssueCode;
  severity: InstrumentIssueSeverity;
  sectionId?: string;
  questionId?: string;
  questionCode?: string;
  title: string;
  detail: string;
  suggestion?: string;
  suggestedRewrite?: string;
}

export interface ObjectiveCoverageRow {
  objective: string;
  questionCount: number;
  questionCodes: string[];
  covered: boolean;
}

export interface InstrumentAuditReport {
  totalSections: number;
  totalQuestions: number;
  estimatedMinutes: number;
  warnCount: number;
  infoCount: number;
  issues: InstrumentAuditIssue[];
  objectiveCoverage: ObjectiveCoverageRow[];
  hasDemographics: boolean;
  hasConsent: boolean;
}

export interface QuestionBankItem {
  id: string;
  kind: InstrumentKind | 'both';
  category: string;
  label: string;
  type: InstrumentQuestionType;
  prompt: string;
  options?: string[];
  probes?: string[];
  objectiveHint?: string;
}

export const LIKERT_5_PT = [
  'Discordo totalmente',
  'Discordo',
  'Nem concordo nem discordo',
  'Concordo',
  'Concordo totalmente',
];

export const LIKERT_5_EN = [
  'Strongly disagree',
  'Disagree',
  'Neither agree nor disagree',
  'Agree',
  'Strongly agree',
];

export const LIKERT_7_PT = [
  '1 — Discordo totalmente',
  '2 — Discordo',
  '3 — Discordo em parte',
  '4 — Neutro / Indiferente',
  '5 — Concordo em parte',
  '6 — Concordo',
  '7 — Concordo totalmente',
];

export const LIKERT_7_EN = [
  '1 — Strongly disagree',
  '2 — Disagree',
  '3 — Somewhat disagree',
  '4 — Neutral',
  '5 — Somewhat agree',
  '6 — Agree',
  '7 — Strongly agree',
];

export const DICHOTOMOUS_PT = ['Sim', 'Não'];
export const DICHOTOMOUS_EN = ['Yes', 'No'];

export const DEFAULT_CONSENT_PT =
  'Este instrumento destina-se exclusivamente a fins académicos. A participação é voluntária, confidencial e anónima, podendo interromper o preenchimento em qualquer momento sem qualquer prejuízo. Os dados serão tratados de forma agregada. Declaro que compreendi os objetivos e aceito participar.';

export const DEFAULT_CONSENT_EN =
  'This instrument is intended strictly for academic research. Participation is voluntary, confidential, and anonymous, and you may withdraw at any time without penalty. Responses will be analyzed in aggregate. I confirm that I understand the purpose of the study and consent to participate.';

export function getDefaultOptionsForType(
  type: InstrumentQuestionType,
  locale: 'pt' | 'en' = 'pt'
): string[] {
  if (type === 'likert-5') return locale === 'en' ? [...LIKERT_5_EN] : [...LIKERT_5_PT];
  if (type === 'likert-7') return locale === 'en' ? [...LIKERT_7_EN] : [...LIKERT_7_PT];
  if (type === 'dichotomous') return locale === 'en' ? [...DICHOTOMOUS_EN] : [...DICHOTOMOUS_PT];
  if (type === 'single-choice' || type === 'multiple-choice') {
    return locale === 'en'
      ? ['Option 1', 'Option 2', 'Option 3']
      : ['Opção 1', 'Opção 2', 'Opção 3'];
  }
  return [];
}

export function getQuestionTypeLabel(
  type: InstrumentQuestionType,
  locale: 'pt' | 'en' = 'pt'
): string {
  const labels: Record<InstrumentQuestionType, [string, string]> = {
    'single-choice': ['Escolha única', 'Single choice'],
    'multiple-choice': ['Escolha múltipla', 'Multiple choice'],
    'likert-5': ['Escala Likert (5 pts)', 'Likert scale (5-pt)'],
    'likert-7': ['Escala Likert (7 pts)', 'Likert scale (7-pt)'],
    dichotomous: ['Sim / Não', 'Yes / No'],
    numeric: ['Numérica', 'Numeric'],
    'short-text': ['Resposta curta', 'Short text'],
    'open-long': ['Aberta (discursiva)', 'Open-ended'],
    'interview-main': ['Pergunta de entrevista', 'Interview question'],
  };
  return locale === 'en' ? labels[type][1] : labels[type][0];
}

export function renumberInstrumentCodes(instrument: ResearchInstrument): ResearchInstrument {
  const prefix = instrument.kind === 'interview-guide' ? 'E' : 'Q';
  let seq = 1;
  const sections = instrument.sections.map((section) => ({
    ...section,
    questions: section.questions.map((q) => {
      const code = `${prefix}${String(seq).padStart(2, '0')}`;
      seq += 1;
      return { ...q, code };
    }),
  }));
  return { ...instrument, sections };
}

let uidCounter = 1;
export function makeInstrumentId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter.toString(36)}`;
}

export function createQuestion(
  partial: Partial<InstrumentQuestion> & { type?: InstrumentQuestionType },
  locale: 'pt' | 'en' = 'pt'
): InstrumentQuestion {
  const type = partial.type ?? 'likert-5';
  const options =
    partial.options !== undefined
      ? [...partial.options]
      : getDefaultOptionsForType(type, locale);
  return {
    id: partial.id || makeInstrumentId('q'),
    code: partial.code || 'Q01',
    type,
    prompt: partial.prompt ?? '',
    options,
    required: partial.required ?? true,
    objectiveTag: partial.objectiveTag ?? '',
    probes: partial.probes ? [...partial.probes] : [],
    interviewerNote: partial.interviewerNote ?? '',
  };
}

export function estimateQuestionMinutes(q: InstrumentQuestion, kind: InstrumentKind): number {
  if (kind === 'interview-guide' || q.type === 'interview-main') {
    return 4 + Math.min(q.probes.length, 4) * 1.5;
  }
  switch (q.type) {
    case 'dichotomous':
    case 'numeric':
      return 0.25;
    case 'likert-5':
    case 'likert-7':
      return 0.35;
    case 'single-choice':
      return 0.4;
    case 'multiple-choice':
      return 0.6;
    case 'short-text':
      return 0.75;
    case 'open-long':
      return 2.0;
    default:
      return 0.5;
  }
}

export function estimateInstrumentMinutes(instrument: ResearchInstrument): number {
  let total = instrument.kind === 'interview-guide' ? 4 : 1; // intro & consent
  for (const s of instrument.sections) {
    if (s.estimatedMinutes && s.estimatedMinutes > 0 && instrument.kind === 'interview-guide') {
      total += s.estimatedMinutes;
    } else {
      for (const q of s.questions) {
        total += estimateQuestionMinutes(q, instrument.kind);
      }
    }
  }
  return Math.max(1, Math.round(total));
}

export function createInstrumentFromTemplate(
  templateId: InstrumentTemplateId,
  options?: { locale?: 'pt' | 'en'; documentTitle?: string }
): ResearchInstrument {
  const locale = options?.locale ?? 'pt';
  const en = locale === 'en';
  const docTitle = (options?.documentTitle || '').trim();
  const baseSubtitle = docTitle
    ? en
      ? `Study: ${docTitle}`
      : `Estudo: ${docTitle}`
    : en
      ? 'Academic Data Collection Instrument'
      : 'Instrumento Académico de Recolha de Dados';

  const makeBase = (
    kind: InstrumentKind,
    title: string,
    targetAudience: string,
    applicationMode: string,
    objectives: string[],
    sections: InstrumentSection[]
  ): ResearchInstrument =>
    renumberInstrumentCodes({
      id: makeInstrumentId('inst'),
      kind,
      title,
      subtitle: baseSubtitle,
      targetAudience,
      applicationMode,
      consentNote: en ? DEFAULT_CONSENT_EN : DEFAULT_CONSENT_PT,
      closingNote: en
        ? 'Thank you for your valuable participation in this study.'
        : 'Agradecemos a sua valiosa participação neste estudo.',
      objectives,
      sections,
      updatedAt: Date.now(),
    });

  if (templateId === 'q-quantitative') {
    return makeBase(
      'questionnaire',
      en ? 'Structured Questionnaire' : 'Questionário Estruturado',
      en ? 'Study participants' : 'Participantes do estudo',
      en ? 'Online / Printed (Self-administered)' : 'Online / Impresso (Autoadministrado)',
      en
        ? ['Characterize participant profile', 'Assess perceived quality', 'Identify main constraints']
        : [
            'Caracterizar o perfil dos participantes',
            'Avaliar a perceção de qualidade e satisfação',
            'Identificar os principais constrangimentos',
          ],
      [
        {
          id: makeInstrumentId('sec'),
          title: en ? 'Section A — Sociodemographic Profile' : 'Secção A — Caracterização Sociodemográfica',
          description: en
            ? 'Anonymous background information for statistical grouping.'
            : 'Dados gerais anónimos para caracterização estatística da amostra.',
          questions: [
            createQuestion(
              {
                type: 'single-choice',
                prompt: en ? 'Age group' : 'Faixa etária',
                options: en
                  ? ['Under 18', '18–25', '26–35', '36–45', '46–55', 'Over 55']
                  : ['Menos de 18 anos', '18–25 anos', '26–35 anos', '36–45 anos', '46–55 anos', 'Mais de 55 anos'],
                objectiveTag: en ? 'Characterize participant profile' : 'Caracterizar o perfil dos participantes',
              },
              locale
            ),
            createQuestion(
              {
                type: 'single-choice',
                prompt: en ? 'Highest level of education completed' : 'Nível de escolaridade concluído',
                options: en
                  ? ['Secondary school', 'Bachelor’s degree', 'Master’s degree', 'Doctorate', 'Other']
                  : ['Ensino secundário', 'Licenciatura / Graduação', 'Mestrado', 'Doutoramento', 'Outro'],
                objectiveTag: en ? 'Characterize participant profile' : 'Caracterizar o perfil dos participantes',
              },
              locale
            ),
          ],
        },
        {
          id: makeInstrumentId('sec'),
          title: en ? 'Section B — Perception & Evaluation (Likert)' : 'Secção B — Perceção e Avaliação (Likert)',
          description: en
            ? 'Please indicate your level of agreement with each statement.'
            : 'Indique o seu grau de concordância face a cada afirmação.',
          questions: [
            createQuestion(
              {
                type: 'likert-5',
                prompt: en
                  ? 'The available resources adequately meet my practical needs.'
                  : 'Os recursos disponíveis respondem adequadamente às minhas necessidades práticas.',
                objectiveTag: en ? 'Assess perceived quality' : 'Avaliar a perceção de qualidade e satisfação',
              },
              locale
            ),
            createQuestion(
              {
                type: 'likert-5',
                prompt: en
                  ? 'Communication about procedures is clear and timely.'
                  : 'A comunicação sobre os procedimentos é clara e atempada.',
                objectiveTag: en ? 'Assess perceived quality' : 'Avaliar a perceção de qualidade e satisfação',
              },
              locale
            ),
            createQuestion(
              {
                type: 'likert-5',
                prompt: en
                  ? 'Structural limitations hinder regular participation.'
                  : 'As limitações estruturais dificultam a participação regular.',
                objectiveTag: en ? 'Identify main constraints' : 'Identificar os principais constrangimentos',
              },
              locale
            ),
          ],
        },
      ]
    );
  }

  if (templateId === 'q-mixed') {
    return makeBase(
      'questionnaire',
      en ? 'Mixed-Methods Questionnaire' : 'Questionário Misto (Fechado + Aberto)',
      en ? 'Students / Professionals' : 'Estudantes / Profissionais',
      en ? 'Online (Self-administered)' : 'Online (Autoadministrado)',
      en
        ? ['Characterize participant profile', 'Measure frequency of use', 'Gather improvement proposals']
        : [
            'Caracterizar o perfil dos participantes',
            'Medir a frequência de utilização',
            'Recolher propostas de melhoria',
          ],
      [
        {
          id: makeInstrumentId('sec'),
          title: en ? 'Section A — Context & Frequency' : 'Secção A — Contexto e Frequência',
          description: en ? 'Select the option that best reflects your routine.' : 'Selecione a opção que melhor reflete a sua prática.',
          questions: [
            createQuestion(
              {
                type: 'single-choice',
                prompt: en ? 'How long have you been involved in this context?' : 'Há quanto tempo integra este contexto?',
                options: en
                  ? ['Less than 1 year', '1–3 years', '4–6 years', 'More than 6 years']
                  : ['Menos de 1 ano', '1–3 anos', '4–6 anos', 'Mais de 6 anos'],
                objectiveTag: en ? 'Characterize participant profile' : 'Caracterizar o perfil dos participantes',
              },
              locale
            ),
            createQuestion(
              {
                type: 'multiple-choice',
                prompt: en
                  ? 'Which channels do you use most frequently? (Select all that apply)'
                  : 'Que canais utiliza com maior frequência? (Pode assinalar vários)',
                options: en
                  ? ['In-person', 'Email', 'Digital platform', 'Telephone', 'Other']
                  : ['Presencial', 'Correio eletrónico', 'Plataforma digital', 'Telefone', 'Outro'],
                objectiveTag: en ? 'Measure frequency of use' : 'Medir a frequência de utilização',
              },
              locale
            ),
          ],
        },
        {
          id: makeInstrumentId('sec'),
          title: en ? 'Section B — Qualitative Feedback' : 'Secção B — Perceções Abertas',
          description: en ? 'Please respond briefly in your own words.' : 'Responda livremente com base na sua experiência.',
          questions: [
            createQuestion(
              {
                type: 'open-long',
                required: false,
                prompt: en
                  ? 'What single change would most improve your experience?'
                  : 'Que mudança prioritária mais contribuiria para melhorar a sua experiência?',
                objectiveTag: en ? 'Gather improvement proposals' : 'Recolher propostas de melhoria',
              },
              locale
            ),
          ],
        },
      ]
    );
  }

  if (templateId === 'i-semistructured') {
    return makeBase(
      'interview-guide',
      en ? 'Semi-Structured Interview Guide' : 'Guião de Entrevista Semi-Estruturada',
      en ? 'Key informants / Specialists' : 'Informantes-chave / Especialistas',
      en ? 'In-person / Video call (Audio recorded with consent)' : 'Presencial / Videochamada (Gravação com consentimento)',
      en
        ? ['Understand contextual experience', 'Explore barriers and mechanisms', 'Identify recommendations']
        : [
            'Compreender a experiência no contexto estudado',
            'Explorar barreiras e fatores críticos',
            'Recolher recomendações práticas',
          ],
      [
        {
          id: makeInstrumentId('sec'),
          title: en ? 'Block 1 — Warm-up & Trajectory' : 'Bloco 1 — Legitimação e Quebra-gelo',
          description: en
            ? 'Present research purpose, confirm consent, and build rapport.'
            : 'Apresentar os objetivos do estudo, validar o consentimento e criar empatia inicial.',
          estimatedMinutes: 5,
          questions: [
            createQuestion(
              {
                type: 'interview-main',
                prompt: en
                  ? 'Could you briefly describe your current role and how you became involved in this field?'
                  : 'Pode descrever brevemente o seu percurso atual e a forma como se envolveu nesta área?',
                probes: en
                  ? ['How long have you held this role?', 'What daily responsibilities take most of your time?']
                  : ['Há quanto tempo exerce estas funções?', 'Quais são as responsabilidades centrais no seu dia a dia?'],
                interviewerNote: en ? 'Keep conversational tone; note key dates.' : 'Tom conversacional; anotar marcos temporais.',
                objectiveTag: en ? 'Understand contextual experience' : 'Compreender a experiência no contexto estudado',
              },
              locale
            ),
          ],
        },
        {
          id: makeInstrumentId('sec'),
          title: en ? 'Block 2 — Core Thematic Exploration' : 'Bloco 2 — Núcleo Temático',
          description: en
            ? 'Deep dive into practices, tensions, and decision mechanisms.'
            : 'Aprofundamento das práticas, tensões e mecanismos observados pelo entrevistado.',
          estimatedMinutes: 18,
          questions: [
            createQuestion(
              {
                type: 'interview-main',
                prompt: en
                  ? 'From your perspective, what are the main challenges currently faced in this process?'
                  : 'Na sua perspetiva, quais são os principais desafios enfrentados atualmente neste processo?',
                probes: en
                  ? ['Could you share a concrete recent example?', 'How do these challenges affect different groups?']
                  : ['Pode dar um exemplo concreto recente?', 'Como é que estes desafios afetam diferentes grupos?'],
                interviewerNote: en ? 'Allow silence after the question; avoid suggesting answers.' : 'Respeitar pausas; evitar induzir respostas.',
                objectiveTag: en ? 'Explore barriers and mechanisms' : 'Explorar barreiras e fatores críticos',
              },
              locale
            ),
            createQuestion(
              {
                type: 'interview-main',
                prompt: en
                  ? 'What strategies or resources have worked best so far to overcome those barriers?'
                  : 'Que estratégias ou recursos têm funcionado melhor até agora para superar esses obstáculos?',
                probes: en
                  ? ['What made that strategy effective?', 'Which factors still remain unresolved?']
                  : ['O que tornou essa estratégia eficaz?', 'Que fatores continuam por resolver?'],
                objectiveTag: en ? 'Explore barriers and mechanisms' : 'Explorar barreiras e fatores críticos',
              },
              locale
            ),
          ],
        },
        {
          id: makeInstrumentId('sec'),
          title: en ? 'Block 3 — Perspectives & Closing' : 'Bloco 3 — Perspetivas e Encerramento',
          description: en ? 'Synthesize priorities and invite final remarks.' : 'Sintetizar prioridades e abrir espaço para comentários finais.',
          estimatedMinutes: 7,
          questions: [
            createQuestion(
              {
                type: 'interview-main',
                prompt: en
                  ? 'If you could recommend two priority actions for the next years, what would they be?'
                  : 'Se pudesse recomendar duas ações prioritárias para os próximos anos, quais seriam?',
                probes: en
                  ? ['Is there any relevant aspect we have not covered?']
                  : ['Há algum aspeto relevante que não tenha sido abordado?'],
                objectiveTag: en ? 'Identify recommendations' : 'Recolher recomendações práticas',
              },
              locale
            ),
          ],
        },
      ]
    );
  }

  if (templateId === 'i-focus-group') {
    return makeBase(
      'interview-guide',
      en ? 'Focus Group Moderation Guide' : 'Guião de Grupo Focal (Focus Group)',
      en ? '6–8 participants per session' : '6 a 8 participantes por sessão',
      en ? 'Moderated group session (60–75 min)' : 'Sessão moderada em grupo (60–75 min)',
      en
        ? ['Map shared perceptions', 'Contrast differing viewpoints', 'Co-construct priorities']
        : [
            'Mapear perceções partilhadas no grupo',
            'Contrastar pontos de vista divergentes',
            'Co-construir prioridades de melhoria',
          ],
      [
        {
          id: makeInstrumentId('sec'),
          title: en ? 'Block 1 — Ground Rules & Opening' : 'Bloco 1 — Regras e Abertura',
          description: en
            ? 'Explain anonymity, mutual respect, and ask each participant for a 1-minute introduction.'
            : 'Explicar regras de confidencialidade, respeito mútuo e pedir apresentação breve.',
          estimatedMinutes: 10,
          questions: [
            createQuestion(
              {
                type: 'interview-main',
                prompt: en
                  ? 'When you hear the theme of this study, what first image or experience comes to mind?'
                  : 'Quando ouvem falar no tema deste estudo, que primeira imagem ou experiência vos surge?',
                probes: en ? ['Does everyone share a similar view, or do experiences vary?'] : ['Todos partilham essa perceção ou há experiências diferentes?'],
                objectiveTag: en ? 'Map shared perceptions' : 'Mapear perceções partilhadas no grupo',
              },
              locale
            ),
          ],
        },
        {
          id: makeInstrumentId('sec'),
          title: en ? 'Block 2 — Collective Debate' : 'Bloco 2 — Debate Central',
          description: en ? 'Stimulate interaction among participants rather than turning it into individual Q&A.' : 'Estimular interação direta entre participantes.',
          estimatedMinutes: 35,
          questions: [
            createQuestion(
              {
                type: 'interview-main',
                prompt: en
                  ? 'Where do you see the biggest gap between what is planned and what happens in practice?'
                  : 'Onde identificam a maior distância entre o que está previsto e o que acontece na prática?',
                probes: en
                  ? ['Who would like to react to or nuance that point?', 'What examples illustrate a positive exception?']
                  : ['Quem gostaria de reagir ou complementar esse ponto?', 'Alguém conhece uma exceção positiva?'],
                objectiveTag: en ? 'Contrast differing viewpoints' : 'Contrastar pontos de vista divergentes',
              },
              locale
            ),
          ],
        },
        {
          id: makeInstrumentId('sec'),
          title: en ? 'Block 3 — Synthesis & Closure' : 'Bloco 3 — Síntese e Fecho',
          description: en ? 'Recap key points and confirm alignment.' : 'Recapitular os pontos-chave debatidos e encerrar.',
          estimatedMinutes: 10,
          questions: [
            createQuestion(
              {
                type: 'interview-main',
                prompt: en
                  ? 'Looking at everything discussed, what single priority should decision-makers hear first?'
                  : 'Considerando tudo o que foi discutido, que prioridade única deve ser destacada em primeiro lugar?',
                probes: en ? ['Did we leave anything important out?'] : ['Ficou algum aspeto importante por mencionar?'],
                objectiveTag: en ? 'Co-construct priorities' : 'Co-construir prioridades de melhoria',
              },
              locale
            ),
          ],
        },
      ]
    );
  }

  return makeBase(
    'questionnaire',
    en ? 'New Research Instrument' : 'Novo Instrumento de Pesquisa',
    en ? 'Target audience' : 'Público-alvo',
    en ? 'Self-administered / Online' : 'Autoadministrado / Online',
    [],
    [
      {
        id: makeInstrumentId('sec'),
        title: en ? 'Section A — General Questions' : 'Secção A — Questões Gerais',
        description: '',
        questions: [
          createQuestion(
            {
              type: 'single-choice',
              prompt: '',
            },
            locale
          ),
        ],
      },
    ]
  );
}

export function getQuestionBank(locale: 'pt' | 'en' = 'pt'): QuestionBankItem[] {
  const en = locale === 'en';
  return [
    {
      id: 'bk-age',
      kind: 'questionnaire',
      category: en ? 'Demographics' : 'Sociodemográficas',
      label: en ? 'Age group' : 'Faixa etária',
      type: 'single-choice',
      prompt: en ? 'Age group' : 'Faixa etária',
      options: en
        ? ['Under 18', '18–25', '26–35', '36–45', '46–55', 'Over 55']
        : ['Menos de 18 anos', '18–25 anos', '26–35 anos', '36–45 anos', '46–55 anos', 'Mais de 55 anos'],
    },
    {
      id: 'bk-gender',
      kind: 'questionnaire',
      category: en ? 'Demographics' : 'Sociodemográficas',
      label: en ? 'Gender' : 'Género',
      type: 'single-choice',
      prompt: en ? 'Gender' : 'Género',
      options: en
        ? ['Female', 'Male', 'Other', 'Prefer not to say']
        : ['Feminino', 'Masculino', 'Outro', 'Prefiro não responder'],
    },
    {
      id: 'bk-freq',
      kind: 'questionnaire',
      category: en ? 'Frequency' : 'Frequência',
      label: en ? 'Frequency scale (5-pt)' : 'Escala de frequência (5 pts)',
      type: 'single-choice',
      prompt: en ? 'How frequently does this situation occur in your routine?' : 'Com que frequência esta situação ocorre na sua rotina?',
      options: en
        ? ['Never', 'Rarely', 'Sometimes', 'Frequently', 'Always']
        : ['Nunca', 'Raramente', 'Às vezes', 'Frequentemente', 'Sempre'],
    },
    {
      id: 'bk-likert-sat',
      kind: 'questionnaire',
      category: en ? 'Scales' : 'Escalas',
      label: en ? 'Satisfaction (Likert 5)' : 'Satisfação (Likert 5)',
      type: 'single-choice',
      prompt: en ? 'Overall, how satisfied are you with this aspect?' : 'De modo geral, qual é o seu nível de satisfação face a este aspeto?',
      options: en
        ? ['Very dissatisfied', 'Dissatisfied', 'Neutral', 'Satisfied', 'Very satisfied']
        : ['Muito insatisfeito', 'Insatisfeito', 'Neutro', 'Satisfeito', 'Muito satisfeito'],
    },
    {
      id: 'bk-likert-agree',
      kind: 'questionnaire',
      category: en ? 'Scales' : 'Escalas',
      label: en ? 'Agreement statement (Likert 5)' : 'Concordância (Likert 5)',
      type: 'likert-5',
      prompt: en
        ? 'The process provides clear guidance to participants.'
        : 'O processo fornece orientações claras aos participantes.',
    },
    {
      id: 'bk-open-barriers',
      kind: 'questionnaire',
      category: en ? 'Open-ended' : 'Abertas',
      label: en ? 'Main barriers (open)' : 'Principais obstáculos (aberta)',
      type: 'open-long',
      prompt: en
        ? 'Describe the main difficulties you encountered and how you addressed them.'
        : 'Descreva as principais dificuldades que encontrou e como procurou superá-las.',
    },
    {
      id: 'bk-int-warmup',
      kind: 'interview-guide',
      category: en ? 'Warm-up' : 'Abertura',
      label: en ? 'Context & trajectory' : 'Percurso e contexto',
      type: 'interview-main',
      prompt: en
        ? 'Tell me a little about your trajectory and your current connection to this topic.'
        : 'Fale-me um pouco sobre o seu percurso e a sua ligação atual a esta temática.',
      probes: en
        ? ['When did you start?', 'What stood out most at the beginning?']
        : ['Quando começou este envolvimento?', 'O que mais o marcou inicialmente?'],
    },
    {
      id: 'bk-int-critical',
      kind: 'interview-guide',
      category: en ? 'Core' : 'Núcleo',
      label: en ? 'Critical incident' : 'Incidente crítico',
      type: 'interview-main',
      prompt: en
        ? 'Could you recall a specific situation that illustrates both strengths and tensions in practice?'
        : 'Pode recordar uma situação concreta que ilustre tanto pontos fortes como tensões na prática?',
      probes: en
        ? ['What happened first?', 'How did the actors involved respond?', 'What did you conclude from it?']
        : ['O que aconteceu primeiro?', 'Como reagiram os envolvidos?', 'Que lição retirou dessa situação?'],
    },
    {
      id: 'bk-int-close',
      kind: 'interview-guide',
      category: en ? 'Closing' : 'Encerramento',
      label: en ? 'Final open remark' : 'Fecho aberto',
      type: 'interview-main',
      prompt: en
        ? 'Is there any important topic or perspective we have not discussed that you would like to add?'
        : 'Existe algum tema ou perspetiva relevante que não tenhamos abordado e que queira acrescentar?',
      probes: en ? ['Would you suggest any document or reference worth reviewing?'] : ['Sugere algum documento ou contacto complementar para consulta?'],
    },
  ];
}

const LEADING_PATTERNS: { re: RegExp; ptFix: (text: string) => string; enFix: (text: string) => string }[] = [
  {
    re: /\b(não concorda que|nao concorda que|não acha que|nao acha que|não considera que|nao considera que)\b/i,
    ptFix: (t) => t.replace(/\b(não concorda que|nao concorda que|não acha que|nao acha que|não considera que|nao considera que)\s*/i, 'Em que medida considera que '),
    enFix: (t) => t,
  },
  {
    re: /\b(obviamente|evidentemente|sem dúvida|sem duvida|certamente|claramente)\b/i,
    ptFix: (t) => t.replace(/\b(obviamente|evidentemente|sem dúvida|sem duvida|certamente|claramente),?\s*/gi, ''),
    enFix: (t) => t,
  },
  {
    re: /\b(don't you agree|do you agree that .* obviously|clearly|obviously|undoubtedly)\b/i,
    ptFix: (t) => t,
    enFix: (t) =>
      t
        .replace(/\bdon't you agree( that)?\s*/i, 'To what extent do you agree that ')
        .replace(/\b(clearly|obviously|undoubtedly),?\s*/gi, ''),
  },
];

const DEMOGRAPHIC_REGEX =
  /(sociodemogr|demogr|perfil|faixa etária|idade|escolaridade|género|genero|age|gender|education|profile|identificação)/i;

const CONSENT_REGEX =
  /(consent|confidenc|anónim|anonim|voluntár|voluntar|privacy|anonymous|confidential|ethics|ética)/i;

function isDoubleBarreled(prompt: string): boolean {
  const clean = prompt.trim();
  if (!clean) return false;
  const qMarks = (clean.match(/\?/g) || []).length;
  if (qMarks >= 2) return true;
  // Detect two distinct evaluative clauses joined by "e" / "and"
  return (
    /\b(rápid\w*|eficaz\w*|claro\w*|justo\w*|acessível|acessivel|satisfeit\w*|qualidade|custo|preço|preco|tempo)\b.{0,32}\b(e|and)\b.{0,32}\b(acessível|acessivel|económic\w*|economic\w*|barato|eficiente|seguro\w*|justo\w*|útil|util|satisfeit\w*|preço|preco|qualidade|segurança|seguranca|conforto)\b/i.test(
      clean
    )
  );
}

export function auditInstrument(
  instrument: ResearchInstrument,
  locale: 'pt' | 'en' = 'pt'
): InstrumentAuditReport {
  const en = locale === 'en';
  const issues: InstrumentAuditIssue[] = [];
  let totalQuestions = 0;

  const hasConsent = CONSENT_REGEX.test(instrument.consentNote || '');
  if (!hasConsent) {
    issues.push({
      id: 'issue-consent',
      code: 'missing-consent',
      severity: 'warn',
      title: en ? 'Missing consent & anonymity note' : 'Nota de consentimento e anonimato em falta',
      detail: en
        ? 'Academic instruments should state voluntary participation, confidentiality, and academic purpose.'
        : 'Instrumentos académicos devem indicar participação voluntária, confidencialidade e finalidade académica.',
      suggestion: en
        ? 'Add the standard informed-consent paragraph at the top.'
        : 'Adicione o parágrafo padrão de consentimento informado no cabeçalho.',
      suggestedRewrite: en ? DEFAULT_CONSENT_EN : DEFAULT_CONSENT_PT,
    });
  }

  const hasDemographics = instrument.sections.some(
    (s) =>
      DEMOGRAPHIC_REGEX.test(s.title) ||
      s.questions.some((q) => DEMOGRAPHIC_REGEX.test(q.prompt))
  );

  if (instrument.kind === 'questionnaire' && !hasDemographics && instrument.sections.length > 0) {
    issues.push({
      id: 'issue-demo',
      code: 'missing-demographics',
      severity: 'info',
      title: en ? 'No sociodemographic block detected' : 'Sem bloco de caracterização sociodemográfica',
      detail: en
        ? 'Adding 2–4 anonymous profile questions helps segment and contextualize quantitative results.'
        : 'Incluir 2 a 4 questões anónimas de perfil ajuda a segmentar e contextualizar os resultados.',
    });
  }

  let unlinkedCount = 0;
  for (const section of instrument.sections) {
    for (const q of section.questions) {
      totalQuestions += 1;
      const prompt = q.prompt.trim();

      if (!prompt) {
        issues.push({
          id: `issue-empty-${q.id}`,
          code: 'empty-prompt',
          severity: 'warn',
          sectionId: section.id,
          questionId: q.id,
          questionCode: q.code,
          title: en ? `${q.code}: Empty question prompt` : `${q.code}: Enunciado em branco`,
          detail: en
            ? 'Write a clear, single-focus question or remove this item.'
            : 'Redija uma pergunta clara ou remova este item antes de aplicar.',
        });
        continue;
      }

      if (instrument.objectives.length > 0 && !q.objectiveTag.trim()) {
        unlinkedCount += 1;
      }

      // Leading wording check
      for (const pat of LEADING_PATTERNS) {
        if (pat.re.test(prompt)) {
          const rewritten = (en ? pat.enFix(prompt) : pat.ptFix(prompt)).trim();
          issues.push({
            id: `issue-lead-${q.id}`,
            code: 'leading-wording',
            severity: 'warn',
            sectionId: section.id,
            questionId: q.id,
            questionCode: q.code,
            title: en ? `${q.code}: Potentially leading wording` : `${q.code}: Possível pergunta indutora`,
            detail: en
              ? 'This wording may nudge respondents toward a specific answer and introduce bias.'
              : 'Esta formulação pode influenciar a resposta do participante e introduzir viés.',
            suggestion:
              rewritten && rewritten !== prompt
                ? en
                  ? 'Try a neutral formulation:'
                  : 'Sugestão de redação neutra:'
                : undefined,
            suggestedRewrite: rewritten && rewritten !== prompt ? rewritten : undefined,
          });
          break;
        }
      }

      // Double-barreled check
      if (isDoubleBarreled(prompt)) {
        issues.push({
          id: `issue-double-${q.id}`,
          code: 'double-barreled',
          severity: 'warn',
          sectionId: section.id,
          questionId: q.id,
          questionCode: q.code,
          title: en ? `${q.code}: Double-barreled question` : `${q.code}: Pergunta dupla (dois temas numa só)`,
          detail: en
            ? 'Respondents may agree with one aspect and disagree with the other. Split into two separate items.'
            : 'O participante pode concordar com um aspeto e discordar do outro. Divida em duas perguntas distintas.',
        });
      }

      // Option checks for closed items
      if (q.type === 'single-choice' || q.type === 'multiple-choice') {
        const validOpts = q.options.map((o) => o.trim()).filter(Boolean);
        if (validOpts.length < 2) {
          issues.push({
            id: `issue-opts-${q.id}`,
            code: 'too-few-options',
            severity: 'warn',
            sectionId: section.id,
            questionId: q.id,
            questionCode: q.code,
            title: en ? `${q.code}: Fewer than 2 answer options` : `${q.code}: Menos de 2 opções de resposta`,
            detail: en
              ? 'Closed questions require at least two mutually exclusive options.'
              : 'Questões fechadas precisam de pelo menos duas opções claras e distintas.',
          });
        } else if (
          validOpts.length >= 3 &&
          !validOpts.some((o) =>
            /(outro|outra|nenhum|não sei|nao sei|não aplicável|nao aplicavel|prefiro|other|none|not applicable|prefer not|n\/a|neutr)/i.test(
              o
            )
          ) &&
          !DEMOGRAPHIC_REGEX.test(prompt)
        ) {
          issues.push({
            id: `issue-neutral-${q.id}`,
            code: 'missing-neutral-or-other',
            severity: 'info',
            sectionId: section.id,
            questionId: q.id,
            questionCode: q.code,
            title: en ? `${q.code}: Consider "Other" / "N/A" option` : `${q.code}: Considere opção “Outro” ou “N/A”`,
            detail: en
              ? 'Adding an escape option reduces forced inaccurate answers when categories are not exhaustive.'
              : 'Incluir uma opção de saída evita respostas forçadas quando a lista não é exaustiva.',
          });
        }
      }

      // Interview probes check
      if (
        (instrument.kind === 'interview-guide' || q.type === 'interview-main') &&
        q.probes.filter((p) => p.trim()).length === 0
      ) {
        issues.push({
          id: `issue-probe-${q.id}`,
          code: 'interview-no-probes',
          severity: 'info',
          sectionId: section.id,
          questionId: q.id,
          questionCode: q.code,
          title: en ? `${q.code}: No follow-up probes` : `${q.code}: Sem perguntas de sondagem`,
          detail: en
            ? 'Adding 1–2 probes helps deepen answers during the interview without improvising.'
            : 'Prever 1 a 2 sondagens ajuda a aprofundar respostas sem perder o foco.',
        });
      }
    }
  }

  // Objective coverage matrix
  const objectiveCoverage: ObjectiveCoverageRow[] = instrument.objectives
    .map((o) => o.trim())
    .filter(Boolean)
    .map((objective) => {
      const codes: string[] = [];
      for (const s of instrument.sections) {
        for (const q of s.questions) {
          if (q.objectiveTag.trim().toLowerCase() === objective.toLowerCase()) {
            codes.push(q.code);
          }
        }
      }
      return {
        objective,
        questionCount: codes.length,
        questionCodes: codes,
        covered: codes.length > 0,
      };
    });

  for (const row of objectiveCoverage) {
    if (!row.covered) {
      issues.push({
        id: `issue-obj-${row.objective}`,
        code: 'uncovered-objective',
        severity: 'warn',
        title: en ? 'Objective without questions' : 'Objetivo específico sem perguntas associadas',
        detail: row.objective,
        suggestion: en
          ? 'Link at least one question to ensure full alignment with your methodology.'
          : 'Associe pelo menos uma pergunta a este objetivo para garantir alinhamento metodológico.',
      });
    }
  }

  if (instrument.objectives.length > 0 && unlinkedCount > 0) {
    issues.push({
      id: 'issue-unlinked',
      code: 'missing-objectives-link',
      severity: 'info',
      title: en
        ? `${unlinkedCount} question(s) not linked to an objective`
        : `${unlinkedCount} pergunta(s) sem objetivo vinculado`,
      detail: en
        ? 'Linking each item to a specific objective supports validation by thesis reviewers.'
        : 'Vincular cada item a um objetivo facilita a validação pela orientação e banca.',
    });
  }

  const warnCount = issues.filter((i) => i.severity === 'warn').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;

  return {
    totalSections: instrument.sections.length,
    totalQuestions,
    estimatedMinutes: estimateInstrumentMinutes(instrument),
    warnCount,
    infoCount,
    issues,
    objectiveCoverage,
    hasDemographics,
    hasConsent,
  };
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildInstrumentHtml(
  instrument: ResearchInstrument,
  locale: 'pt' | 'en' = 'pt',
  appendixLabel?: string
): string {
  const en = locale === 'en';
  const lines: string[] = [];
  const minutes = estimateInstrumentMinutes(instrument);
  const topTag = appendixLabel ? 'h1' : 'h2';
  const sectionTag = appendixLabel ? 'h2' : 'h3';
  const heading = appendixLabel
    ? `${appendixLabel} — ${instrument.title}`
    : instrument.title;

  lines.push(`<${topTag}>${escapeHtml(heading)}</${topTag}>`);
  if (instrument.subtitle.trim()) {
    lines.push(`<p><em>${escapeHtml(instrument.subtitle.trim())}</em></p>`);
  }

  const metaParts: string[] = [];
  if (instrument.targetAudience.trim()) {
    metaParts.push(
      `<strong>${en ? 'Target audience:' : 'Público-alvo:'}</strong> ${escapeHtml(instrument.targetAudience.trim())}`
    );
  }
  if (instrument.applicationMode.trim()) {
    metaParts.push(
      `<strong>${en ? 'Mode:' : 'Aplicação:'}</strong> ${escapeHtml(instrument.applicationMode.trim())}`
    );
  }
  metaParts.push(
    `<strong>${en ? 'Estimated duration:' : 'Duração estimada:'}</strong> ~${minutes} min`
  );
  lines.push(`<p>${metaParts.join(' · ')}</p>`);

  if (instrument.consentNote.trim()) {
    lines.push(
      `<p><strong>${en ? 'Informed Consent:' : 'Consentimento Informado:'}</strong> ${escapeHtml(instrument.consentNote.trim())}</p>`
    );
  }

  for (const section of instrument.sections) {
    lines.push(`<${sectionTag}>${escapeHtml(section.title)}</${sectionTag}>`);
    if (section.description.trim()) {
      lines.push(`<p><em>${escapeHtml(section.description.trim())}</em></p>`);
    }

    for (const q of section.questions) {
      const reqMark = q.required ? ' *' : '';
      const objSuffix = q.objectiveTag.trim()
        ? ` <em>(${escapeHtml(q.objectiveTag.trim())})</em>`
        : '';
      lines.push(
        `<p><strong>${escapeHtml(q.code)}.</strong> ${escapeHtml(q.prompt || (en ? '[Question prompt]' : '[Enunciado]'))}${reqMark}${instrument.kind === 'interview-guide' ? objSuffix : ''}</p>`
      );

      if (q.type === 'likert-5' || q.type === 'likert-7') {
        const opts = q.options.length > 0 ? q.options : getDefaultOptionsForType(q.type, locale);
        lines.push('<table><thead><tr>');
        for (const o of opts) {
          lines.push(`<th>${escapeHtml(o)}</th>`);
        }
        lines.push('</tr></thead><tbody><tr>');
        for (let i = 0; i < opts.length; i += 1) {
          lines.push('<td>[ ]</td>');
        }
        lines.push('</tr></tbody></table>');
      } else if (q.type === 'single-choice' || q.type === 'multiple-choice' || q.type === 'dichotomous') {
        const opts = q.options.filter((o) => o.trim());
        if (opts.length > 0) {
          lines.push('<ul>');
          for (const o of opts) {
            const box = q.type === 'multiple-choice' ? '[ ]' : '( )';
            lines.push(`<li>${box} ${escapeHtml(o)}</li>`);
          }
          lines.push('</ul>');
        }
      } else if (q.type === 'short-text' || q.type === 'numeric') {
        lines.push(`<p>${en ? 'Answer:' : 'Resposta:'} ____________________________________</p>`);
      } else if (q.type === 'open-long') {
        lines.push(`<p>${en ? 'Answer:' : 'Resposta:'} ________________________________________________________</p>`);
        lines.push('<p>________________________________________________________________________</p>');
      } else if (q.type === 'interview-main') {
        const probes = q.probes.filter((p) => p.trim());
        if (probes.length > 0) {
          lines.push('<ul>');
          for (const p of probes) {
            lines.push(`<li><em>${en ? 'Probe:' : 'Sondagem:'}</em> ${escapeHtml(p)}</li>`);
          }
          lines.push('</ul>');
        }
        if (q.interviewerNote.trim()) {
          lines.push(
            `<p><em>${en ? 'Interviewer note:' : 'Nota ao entrevistador:'} ${escapeHtml(q.interviewerNote.trim())}</em></p>`
          );
        }
      }
    }
  }

  if (instrument.closingNote.trim()) {
    lines.push(`<p>${escapeHtml(instrument.closingNote.trim())}</p>`);
  }

  return lines.join('\n');
}

export function buildInstrumentMarkdown(
  instrument: ResearchInstrument,
  locale: 'pt' | 'en' = 'pt'
): string {
  const en = locale === 'en';
  const out: string[] = [];
  const minutes = estimateInstrumentMinutes(instrument);

  out.push(`# ${instrument.title}`);
  if (instrument.subtitle.trim()) out.push(`*${instrument.subtitle.trim()}*`);
  out.push('');
  out.push(
    `- **${en ? 'Type' : 'Tipo'}:** ${instrument.kind === 'interview-guide' ? (en ? 'Interview Guide' : 'Guião de Entrevista') : en ? 'Questionnaire' : 'Questionário'}`
  );
  if (instrument.targetAudience.trim()) {
    out.push(`- **${en ? 'Target audience' : 'Público-alvo'}:** ${instrument.targetAudience.trim()}`);
  }
  if (instrument.applicationMode.trim()) {
    out.push(`- **${en ? 'Mode' : 'Aplicação'}:** ${instrument.applicationMode.trim()}`);
  }
  out.push(`- **${en ? 'Estimated duration' : 'Duração estimada'}:** ~${minutes} min`);
  out.push('');

  if (instrument.consentNote.trim()) {
    out.push(`> **${en ? 'Informed Consent' : 'Consentimento Informado'}:** ${instrument.consentNote.trim()}`);
    out.push('');
  }

  for (const section of instrument.sections) {
    out.push(`## ${section.title}`);
    if (section.description.trim()) out.push(`*${section.description.trim()}*`);
    out.push('');

    for (const q of section.questions) {
      out.push(`**${q.code}.** ${q.prompt}${q.required ? ' *' : ''}`);
      if (q.objectiveTag.trim()) {
        out.push(`  - *${en ? 'Objective' : 'Objetivo'}:* ${q.objectiveTag.trim()}`);
      }
      if (q.type === 'interview-main') {
        for (const p of q.probes.filter((item) => item.trim())) {
          out.push(`  - *${en ? 'Probe' : 'Sondagem'}:* ${p}`);
        }
        if (q.interviewerNote.trim()) {
          out.push(`  - *${en ? 'Note' : 'Nota'}:* ${q.interviewerNote.trim()}`);
        }
      } else if (
        q.type === 'single-choice' ||
        q.type === 'multiple-choice' ||
        q.type === 'dichotomous' ||
        q.type === 'likert-5' ||
        q.type === 'likert-7'
      ) {
        for (const o of q.options.filter((item) => item.trim())) {
          out.push(`  - ${q.type === 'multiple-choice' ? '[ ]' : '( )'} ${o}`);
        }
      } else {
        out.push(`  - ________________________________________`);
      }
      out.push('');
    }
  }

  if (instrument.closingNote.trim()) {
    out.push('---');
    out.push(instrument.closingNote.trim());
  }

  return out.join('\n');
}

function csvCell(value: string): string {
  const safe = String(value ?? '').replace(/"/g, '""');
  return `"${safe}"`;
}

export function buildInstrumentCodebookCsv(
  instrument: ResearchInstrument,
  locale: 'pt' | 'en' = 'pt'
): string {
  const en = locale === 'en';
  const header = en
    ? ['code', 'section', 'objective', 'type', 'required', 'prompt', 'options_or_probes']
    : ['codigo', 'seccao', 'objetivo', 'tipo', 'obrigatoria', 'enunciado', 'opcoes_ou_sondagens'];
  const rows: string[] = [header.map(csvCell).join(',')];

  for (const s of instrument.sections) {
    for (const q of s.questions) {
      const extras =
        q.type === 'interview-main'
          ? q.probes.filter((p) => p.trim()).join(' | ')
          : q.options.filter((o) => o.trim()).join(' | ');
      rows.push(
        [
          q.code,
          s.title,
          q.objectiveTag,
          getQuestionTypeLabel(q.type, locale),
          q.required ? (en ? 'Yes' : 'Sim') : en ? 'No' : 'Não',
          q.prompt,
          extras,
        ]
          .map(csvCell)
          .join(',')
      );
    }
  }
  return rows.join('\n');
}
