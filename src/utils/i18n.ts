import type { UiLocale } from '../types/editor';

export function pickLocale<T>(locale: UiLocale, pt: T, en: T): T {
  return locale === 'en' ? en : pt;
}

export const UI_STRINGS: Record<
  UiLocale,
  {
    appTitle: string;
    menuFile: string;
    menuEdit: string;
    menuFormat: string;
    menuView: string;
    menuTools: string;
    menuAssistant: string;
    save: string;
    saving: string;
    unsaved: string;
    saved: string;
    pendingChanges: string;
    exportDocx: string;
    exportDialogTitle: string;
    profilesAndCover: string;
    equationEditor: string;
    chartBuilder: string;
    insertCitation: string;
    insertCrossRef: string;
    tableCaption: string;
    sessionMode: string;
    tabPlan: string;
    tabLive: string;
    tabCitations: string;
    tabReviewJury: string;
    tabReference: string;
    tabArgue: string;
    subPhaseGuide: string;
    subCompass: string;
    subIdeas: string;
    sub20q: string;
    subSchemes: string;
    modeLabel: string;
    orthographyAo90: string;
    orthographyPreAo90: string;
    leftOutline: string;
    leftFiles: string;
    leftProjects: string;
    words: string;
    chars: string;
    readingMin: string;
    pagesEst: string;
    viewEditor: string;
    viewSplit: string;
    viewPaged: string;
    viewMarkdown: string;
    focusMode: string;
    zenMode: string;
    settings: string;
    cancel: string;
    close: string;
    apply: string;
    confirm: string;
    pwa: {
      install: string;
      installTitle: string;
      iosTitle: string;
      iosHint: string;
      offline: string;
      offlineTitle: string;
    };
    session: {
      title: string;
      goalWords: string;
      resumeNote: string;
      resumePlaceholder: string;
      start: string;
      pause: string;
      reset: string;
      completed: string;
    };
    ai: {
      title: string;
      subtitle: string;
      offlineNotice: string;
      clarityBtn: string;
      reverseOutlineBtn: string;
      juryQuestionsBtn: string;
      argumentBtn: string;
      analyzing: string;
    };
  }
> = {
  pt: {
    appTitle: 'Scriptorium',
    menuFile: 'Arquivo',
    menuEdit: 'Editar',
    menuFormat: 'Formatar',
    menuView: 'Ver',
    menuTools: 'Ferramentas',
    menuAssistant: 'Assistente',
    save: 'Guardar',
    saving: 'Rascunho automático',
    unsaved: 'Não guardado',
    saved: 'Guardado',
    pendingChanges: 'Alterações pendentes',
    exportDocx: 'Exportar DOCX / LaTeX / ZIP',
    exportDialogTitle: 'Exportar Documento e Projeto',
    profilesAndCover: 'Norma, Perfil & Capa',
    equationEditor: 'Editor de Equações',
    chartBuilder: 'Gráficos & Eixo Numérico',
    insertCitation: 'Inserir Citação',
    insertCrossRef: 'Referência Cruzada',
    tableCaption: 'Legenda da Tabela',
    sessionMode: 'Sessão de Escrita',
    tabPlan: 'Planejar',
    tabLive: 'Ao Vivo',
    tabCitations: 'Citações',
    tabReviewJury: 'Revisão',
    tabReference: 'Guia',
    tabArgue: 'Argumentar',
    subPhaseGuide: 'Fases',
    subCompass: 'Bússola',
    subIdeas: 'Ideias',
    sub20q: '20Q',
    subSchemes: 'Esquemas',
    modeLabel: 'Modo',
    orthographyAo90: 'pt-PT · AO90 (ação)',
    orthographyPreAo90: 'pt-PT · Pré-AO90 (acção)',
    leftOutline: 'Estrutura',
    leftFiles: 'Ficheiros',
    leftProjects: 'Projeto',
    words: 'palavras',
    chars: 'caracteres',
    readingMin: 'min leitura',
    pagesEst: 'pág.',
    viewEditor: 'Edição',
    viewSplit: 'Dividida',
    viewPaged: 'Paginada',
    viewMarkdown: 'Markdown',
    focusMode: 'Foco',
    zenMode: 'Zen',
    settings: 'Opções',
    cancel: 'Cancelar',
    close: 'Fechar',
    apply: 'Aplicar',
    confirm: 'Confirmar',
    pwa: {
      install: 'Instalar App',
      installTitle: 'Instalar Scriptorium no dispositivo para trabalhar offline',
      iosTitle: 'Instalar no iPhone / iPad',
      iosHint: 'Toque no botão Partilhar do Safari e escolha "Adicionar ao ecrã principal".',
      offline: 'Offline',
      offlineTitle: 'Modo offline ativo: todas as ferramentas locais continuam operacionais',
    },
    session: {
      title: 'Sessão de Escrita',
      goalWords: 'Meta (pal.)',
      resumeNote: 'Próximo passo ao retomar',
      resumePlaceholder: 'Ex.: Fechar o 2.º argumento e ligar à Tabela 1...',
      start: 'Iniciar',
      pause: 'Pausar',
      reset: 'Reiniciar',
      completed: 'Sessão concluída',
    },
    ai: {
      title: 'Consultor IA Opcional',
      subtitle: 'Ativo apenas sob pedido explícito. Nunca inventa citações nem altera o texto automaticamente.',
      offlineNotice: 'Modo local/offline ativo ou chave não configurada: o assistente estrutural local continua 100% operacional.',
      clarityBtn: 'Clareza e Estilo',
      reverseOutlineBtn: 'Reverse Outline',
      juryQuestionsBtn: 'Perguntas de Banca',
      argumentBtn: 'Auditoria Toulmin',
      analyzing: 'A analisar…',
    },
  },
  en: {
    appTitle: 'Scriptorium',
    menuFile: 'File',
    menuEdit: 'Edit',
    menuFormat: 'Format',
    menuView: 'View',
    menuTools: 'Tools',
    menuAssistant: 'Assistant',
    save: 'Save',
    saving: 'Auto-saved draft',
    unsaved: 'Unsaved',
    saved: 'Saved',
    pendingChanges: 'Unsaved changes',
    exportDocx: 'Export DOCX / LaTeX / ZIP',
    exportDialogTitle: 'Export Document & Project',
    profilesAndCover: 'Standard, Profile & Cover',
    equationEditor: 'Equation Editor',
    chartBuilder: 'Charts & Number Line',
    insertCitation: 'Insert Citation',
    insertCrossRef: 'Cross-Reference',
    tableCaption: 'Table Caption',
    sessionMode: 'Writing Session',
    tabPlan: 'Plan',
    tabLive: 'Live',
    tabCitations: 'Citations',
    tabReviewJury: 'Review',
    tabReference: 'Guide',
    tabArgue: 'Argue',
    subPhaseGuide: 'Phases',
    subCompass: 'Compass',
    subIdeas: 'Ideas',
    sub20q: '20Q',
    subSchemes: 'Schemes',
    modeLabel: 'Mode',
    orthographyAo90: 'pt-PT · AO90 (ação)',
    orthographyPreAo90: 'pt-PT · Pre-AO90 (acção)',
    leftOutline: 'Outline',
    leftFiles: 'Files',
    leftProjects: 'Project',
    words: 'words',
    chars: 'characters',
    readingMin: 'min read',
    pagesEst: 'p.',
    viewEditor: 'Editor',
    viewSplit: 'Split',
    viewPaged: 'Paged',
    viewMarkdown: 'Markdown',
    focusMode: 'Focus',
    zenMode: 'Zen',
    settings: 'Settings',
    cancel: 'Cancel',
    close: 'Close',
    apply: 'Apply',
    confirm: 'Confirm',
    pwa: {
      install: 'Install App',
      installTitle: 'Install Scriptorium on your device for full offline use',
      iosTitle: 'Install on iPhone / iPad',
      iosHint: 'Tap Safari Share and select "Add to Home Screen".',
      offline: 'Offline',
      offlineTitle: 'Offline mode active: all local writing and export engines remain available',
    },
    session: {
      title: 'Writing Session',
      goalWords: 'Word Goal',
      resumeNote: 'Next step when resuming',
      resumePlaceholder: 'E.g., Finish discussion argument and cross-reference Table 1...',
      start: 'Start',
      pause: 'Pause',
      reset: 'Reset',
      completed: 'Session complete',
    },
    ai: {
      title: 'Optional AI Advisor',
      subtitle: 'Runs only on explicit click. Never fabricates citations or silently edits your draft.',
      offlineNotice: 'Offline mode active or server key unset: all local academic tools stay 100% functional.',
      clarityBtn: 'Clarity & Flow',
      reverseOutlineBtn: 'Reverse Outline',
      juryQuestionsBtn: 'Defense Questions',
      argumentBtn: 'Toulmin Check',
      analyzing: 'Analyzing…',
    },
  },
};

export type UiStringKey =
  | Exclude<keyof (typeof UI_STRINGS)['pt'], 'pwa' | 'session' | 'ai'>
  | `pwa.${keyof (typeof UI_STRINGS)['pt']['pwa']}`
  | `session.${keyof (typeof UI_STRINGS)['pt']['session']}`
  | `ai.${keyof (typeof UI_STRINGS)['pt']['ai']}`;

export function t(locale: UiLocale, key: UiStringKey): string {
  const dict = UI_STRINGS[locale] || UI_STRINGS.pt;
  if (key.includes('.')) {
    const [group, sub] = key.split('.') as ['pwa' | 'session' | 'ai', string];
    const groupObj = dict[group] as Record<string, string>;
    const fallbackObj = UI_STRINGS.pt[group] as Record<string, string>;
    return groupObj?.[sub] ?? fallbackObj[sub] ?? key;
  }
  return (
    (dict[key as keyof typeof dict] as string) ??
    (UI_STRINGS.pt[key as keyof typeof dict] as string)
  );
}

const WORK_MODE_LABELS_EN: Record<string, { name: string; shortName: string; description: string }> = {
  web: {
    name: 'Website Article',
    shortName: 'Website',
    description: 'Essay, tutorial, or digital article with YAML Front-Matter, SEO, and structured rhetoric.',
  },
  'artigo-cientifico': {
    name: 'Scientific Article (IMRaD)',
    shortName: 'Journal Article',
    description: 'Manuscript structured around international IMRaD conventions (Introduction, Methods, Results, Discussion).',
  },
  monografia: {
    name: 'Undergraduate Thesis / Capstone',
    shortName: 'Capstone',
    description: 'Graduation thesis with institutional cover, literature review, and empirical study.',
  },
  dissertacao: {
    name: 'Master’s Dissertation',
    shortName: 'Dissertation',
    description: 'In-depth master’s research with delimited problem, critical state of the art, and methodological validation.',
  },
  tese: {
    name: 'Doctoral Thesis (PhD)',
    shortName: 'PhD Thesis',
    description: 'Original scientific contribution defending a central thesis with empirical chapters and epistemological rigor.',
  },
  'tese-artigos': {
    name: 'Article-Based Thesis (Compilation)',
    shortName: 'Paper Thesis',
    description: 'Doctoral compilation integrating General Introduction, standalone IMRaD article chapters, Integrated Discussion, and Final Conclusions.',
  },
  'projeto-pesquisa': {
    name: 'Research Proposal',
    shortName: 'Proposal',
    description: 'Pre-study research plan with problem, rationale, objectives, feasible methodology, and timeline.',
  },
  'relatorio-tecnico': {
    name: 'Technical & Scientific Report (NBR 10719)',
    shortName: 'Tech Report',
    description: 'Institutional or laboratory technical report documenting procedures, empirical data, analysis, and recommendations.',
  },
  'protocolo-revisao': {
    name: 'Systematic Review Protocol (PRISMA-P)',
    shortName: 'Review Protocol',
    description: 'Pre-registered synthesis protocol specifying PICO/PCC question, eligibility, boolean search strings, and bias assessment plan.',
  },
  'relato-caso': {
    name: 'Clinical / Field Case Report (CARE)',
    shortName: 'Case Report',
    description: 'Structured case report covering presentation, diagnostic findings, timeline, intervention/follow-up, and participant consent.',
  },
  'resumo-expandido': {
    name: 'Extended Conference Abstract',
    shortName: 'Extended Abstract',
    description: 'Compact multi-section scientific communication (Introduction, Methodology, Results & Discussion, Conclusions, References).',
  },
  livre: {
    name: 'Free Writing',
    shortName: 'Freeform',
    description: 'Flexible writing without rigid structural rules while keeping all drafting, citation, and chart tools.',
  },
};

export function getLocalizedWorkMode(
  locale: UiLocale,
  id: string,
  fallback: { name: string; shortName: string; description?: string }
): { name: string; shortName: string; description: string } {
  if (locale !== 'en') {
    return {
      name: fallback.name,
      shortName: fallback.shortName,
      description: fallback.description || '',
    };
  }
  const match = WORK_MODE_LABELS_EN[id];
  return match || {
    name: fallback.name,
    shortName: fallback.shortName,
    description: fallback.description || '',
  };
}

const METHODOLOGY_LABELS_EN: Record<string, { name: string; summary: string }> = {
  experimental: {
    name: 'Experimental / Randomized Controlled Trial',
    summary: 'Controlled manipulation of independent variables with control/randomized groups to test causality.',
  },
  observacional: {
    name: 'Observational / Cohort / Cross-Sectional',
    summary: 'Systematic observation of phenomena or associations without direct manipulation of exposure.',
  },
  survey: {
    name: 'Survey / Questionnaire Research',
    summary: 'Standardized data collection from representative samples using validated instruments.',
  },
  qualitativa: {
    name: 'Qualitative (Interviews / Ethnography / Phenomenology)',
    summary: 'Deep interpretation of meanings, discourse, and practices in naturalistic contexts.',
  },
  mista: {
    name: 'Mixed Methods (Quantitative + Qualitative)',
    summary: 'Deliberate integration of numerical and qualitative data (convergent, explanatory, or exploratory design).',
  },
  'estudo-de-caso': {
    name: 'Case Study (Single or Multiple)',
    summary: 'In-depth empirical inquiry of a contemporary phenomenon within its real-world context (Yin).',
  },
  'pesquisa-acao': {
    name: 'Action Research',
    summary: 'Iterative cycles of planning, acting, observing, and reflecting in collaboration with participants.',
  },
  'design-science': {
    name: 'Design Science Research (DSRM)',
    summary: 'Design, construction, and rigorous empirical evaluation of artifacts solving practical problems.',
  },
  'revisao-sistematica': {
    name: 'Systematic Review / Meta-Analysis',
    summary: 'Reproducible synthesis of primary studies following explicit protocol and PRISMA 2020 criteria.',
  },
  'revisao-escopo': {
    name: 'Scoping Review',
    summary: 'Comprehensive mapping of literature extent, nature, and gaps across emerging or broad concepts.',
  },
  'revisao-narrativa': {
    name: 'Narrative Review / Critical State of the Art',
    summary: 'Interpretive synthesis of theoretical milestones and scholarly debates without exhaustive meta-analysis.',
  },
  'teorica-ensaio': {
    name: 'Theoretical Essay / Conceptual Analysis',
    summary: 'Argumentative development and conceptual framing backed by rigorous analytical reasoning.',
  },
};

export function getLocalizedMethodology(
  locale: UiLocale,
  id: string,
  fallback: { name: string; summary?: string }
): { name: string; summary: string } {
  if (locale !== 'en') return { name: fallback.name, summary: fallback.summary || '' };
  return (
    METHODOLOGY_LABELS_EN[id] || {
      name: fallback.name,
      summary: fallback.summary || '',
    }
  );
}

const CSL_SHORT_LABELS_EN: Record<string, string> = {
  'article-journal': 'Journal',
  'article-magazine': 'Magazine',
  'article-newspaper': 'Newspaper',
  book: 'Book',
  chapter: 'Chapter',
  'paper-conference': 'Conference',
  thesis: 'Thesis / Diss.',
  report: 'Report',
  webpage: 'Webpage',
  'post-weblog': 'Blog',
  dataset: 'Dataset',
  software: 'Software',
  legislation: 'Legislation',
  'legal_case': 'Case Law',
  patent: 'Patent',
  interview: 'Interview',
  motion_picture: 'Film / Video',
  broadcast: 'Podcast / Audio',
  manuscript: 'Manuscript',
  standard: 'Standard',
};

export function getLocalizedCslShortLabel(
  locale: UiLocale,
  id: string,
  fallback: string
): string {
  if (locale !== 'en') return fallback;
  return CSL_SHORT_LABELS_EN[id] || fallback;
}

export function formatUiDate(timestamp: number, locale: UiLocale): string {
  return new Date(timestamp).toLocaleString(locale === 'en' ? 'en-US' : 'pt-PT');
}

