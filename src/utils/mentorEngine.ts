import {
  ARGUMENTATION_SCHEMES,
  DEFAULT_JURY_RUBRICS,
  DEFAULT_METHODOLOGIES,
  DEFAULT_WORK_MODES,
  PHASE_WRITING_FLOWS,
  WALTON_ARGUMENT_SCHEMES,
} from '../data/academicCatalog';
import type {
  AssistantExperienceLevel,
  BrainstormCard,
  CslReference,
  MethodologyId,
  ProjectCompass,
  ProjectConfig,
  ReadingNoteCard,
  SchemeId,
  UiLocale,
  WorkModeId,
  WritingAnalysisReport,
} from '../types/editor';
import {
  detectActiveAcademicPhase,
  evaluateArgumentStrength,
  evaluateCompassDrift,
  summarizeJuryRubrics,
  type CompassDriftReport,
} from './academicEngine';
import { getAcademicModeThresholds, isManuscriptSkeleton } from './modeThresholds';
import { mapBrainstormCardsToSchemeFields } from './writingAssistant';

export type MentorAssistantTab = 'planejar' | 'live' | 'citacoes' | 'revisao';
export type MentorPlanningSubTab = 'fases' | 'bussola' | 'ideias' | '20q' | 'esquemas';
export type MentorLiveSubTab = 'coach' | 'argumentar' | 'conectivos';
export type MentorReviewSubTab = 'revisao' | 'guia';
export type MentorJurySubTab = 'normas' | 'equator' | 'amarracao' | 'banca';

export type HypothesisNecessity = 'recommended' | 'proposition' | 'optional';

export interface HypothesisGuidance {
  necessity: HypothesisNecessity;
  fieldLabel: string;
  badgeText: string;
  whenAndWhy: string;
  placeholder: string;
  starterFormula: string;
  skeletonPrefix: string;
}

export interface HypothesisAlignmentReport {
  hasHypothesis: boolean;
  necessity: HypothesisNecessity;
  label: string;
  coveredInIntro: boolean;
  coveredInMethods: boolean;
  coveredInDiscussion: boolean;
  missingSections: ('introducao' | 'metodologia' | 'discussao')[];
  matchedTermsCount: number;
  totalTermsCount: number;
  summaryText: string;
}

export type MentorStageId =
  | 'topic'
  | 'onboarding'
  | 'hypothesis'
  | 'structure'
  | 'drafting'
  | 'argumentation'
  | 'review';

export type CompassFocusField = 'topic' | 'problem' | 'question' | 'hypothesis' | 'objective';

export interface MentorNextStep {
  stage: MentorStageId;
  stageOrder: number;
  totalStages: number;
  stageLabel: string;
  readinessPct: number;
  title: string;
  rationale: string;
  ctaLabel: string;
  secondaryHint?: string;
  target: {
    tab: MentorAssistantTab;
    planningSub?: MentorPlanningSubTab;
    liveSub?: MentorLiveSubTab;
    reviewSub?: MentorReviewSubTab;
    jurySub?: MentorJurySubTab;
    citationsSub?: 'bib' | 'fichamento';
    focusField?: CompassFocusField;
  };
}

export function getHypothesisGuidance(
  methodologyId: MethodologyId,
  locale: UiLocale = 'pt'
): HypothesisGuidance {
  const en = locale === 'en';

  if (
    methodologyId === 'experimental' ||
    methodologyId === 'observacional' ||
    methodologyId === 'survey' ||
    methodologyId === 'mista'
  ) {
    return {
      necessity: 'recommended',
      fieldLabel: en
        ? 'Research Hypotheses (H1 / H0)'
        : 'Hipóteses de Investigação (H1 / H0)',
      badgeText: en ? 'Recommended in this methodology' : 'Recomendada nesta metodologia',
      whenAndWhy: en
        ? 'Formulate right after the Research Question and before Objectives/Methods: states the testable relationship or expected effect across variables.'
        : 'Formule logo após a Pergunta de Partida e antes dos Objetivos/Métodos: explicita a relação ou efeito esperado a testar empiricamente.',
      placeholder: en
        ? 'H1: Exposure to X significantly increases Y compared to the control condition; H0: no statistically significant difference exists.'
        : 'H1: A exposição a X aumenta significativamente Y face ao controlo; H0: não existe diferença estatisticamente significativa.',
      starterFormula: en
        ? 'H1: [Intervention/factor X] is associated with a significant improvement in [outcome Y] compared to [baseline/control].'
        : 'H1: A aplicação de [variável/intervenção X] produz melhoria significativa em [desfecho Y] face a [condição de controlo].',
      skeletonPrefix: en ? 'Hypothesis' : 'Hipótese',
    };
  }

  if (methodologyId === 'design-science') {
    return {
      necessity: 'recommended',
      fieldLabel: en
        ? 'Artifact Validation Hypothesis / Proposition'
        : 'Hipótese / Proposição de Validação do Artefacto',
      badgeText: en ? 'Recommended (DSRM evaluation)' : 'Recomendada (validação DSRM)',
      whenAndWhy: en
        ? 'In Design Science Research, formulate after the Question to anchor how the artifact solves the problem and which evaluation metrics prove it.'
        : 'Em Design Science Research, defina após a Pergunta de Partida para ancorar que ganho mensurável o artefacto deve comprovar na avaliação.',
      placeholder: en
        ? 'The proposed artifact reduces execution time / error rate on task X compared to the baseline workflow.'
        : 'O artefacto proposto reduz o tempo de execução / taxa de erro na tarefa X em comparação com o fluxo atual.',
      starterFormula: en
        ? 'It is hypothesized that the designed artifact improves [efficiency/quality metric] by at least [criterion] under [context].'
        : 'Propõe-se que o artefacto concebido melhora [métrica de utilidade/eficácia] face ao processo de referência em [contexto].',
      skeletonPrefix: en ? 'Validation Proposition' : 'Proposição de Validação',
    };
  }

  if (methodologyId === 'revisao-sistematica') {
    return {
      necessity: 'optional',
      fieldLabel: en
        ? 'Expected Synthesis Hypothesis (optional)'
        : 'Hipótese de Síntese / Efeito Esperado (opcional)',
      badgeText: en ? 'Optional in PRISMA synthesis' : 'Opcional em revisão sistemática',
      whenAndWhy: en
        ? 'For interventional meta-analyses, state the expected direction of effect after the PICO question; leave blank if purely exploratory.'
        : 'Em meta-análises de intervenção, pode enunciar a direção esperada do efeito após a questão PICO; dispense se a síntese for exploratória.',
      placeholder: en
        ? 'Studies applying intervention X tend to report consistent gains in Y despite heterogeneity across contexts.'
        : 'Estudos que aplicam a intervenção X tendem a reportar ganhos consistentes em Y, moderados pelo contexto.',
      starterFormula: en
        ? 'It is expected that primary studies implementing [X] consistently report positive effects on [Y].'
        : 'Espera-se que os estudos primários que aplicam [X] reportem efeito favorável consistente sobre [Y].',
      skeletonPrefix: en ? 'Synthesis Hypothesis' : 'Hipótese de Síntese',
    };
  }

  if (methodologyId === 'estudo-de-caso' || methodologyId === 'pesquisa-acao') {
    return {
      necessity: 'proposition',
      fieldLabel: en
        ? 'Analytical Proposition / Working Hypothesis'
        : 'Proposição Analítica / Hipótese de Trabalho',
      badgeText: en ? 'Analytical proposition (recommended)' : 'Proposição de trabalho (recomendada)',
      whenAndWhy: en
        ? 'Case studies (Yin) and Action Research replace statistical H0/H1 with explanatory propositions tested through source triangulation or action cycles.'
        : 'Estudos de Caso (Yin) e Investigação-Ação substituem a hipótese estatística por uma proposição explicativa confrontada por triangulação ou ciclos de ação.',
      placeholder: en
        ? 'Process X only yields sustained change in case Y when institutional condition Z is present.'
        : 'O mecanismo X só produz mudança sustentada no caso Y quando estão presentes as condições Z.',
      starterFormula: en
        ? 'Working proposition: in context [Y], [factor/cycle X] explains [observed outcome] because [mechanism].'
        : 'Proposição de trabalho: no contexto [Y], [fator/ciclo X] explica [resultado observado] mediante [mecanismo].',
      skeletonPrefix: en ? 'Analytical Proposition' : 'Proposição Analítica',
    };
  }

  if (methodologyId === 'teorica-ensaio') {
    return {
      necessity: 'optional',
      fieldLabel: en
        ? 'Central Thesis / Conceptual Proposition'
        : 'Tese Central / Proposição Conceptual',
      badgeText: en ? 'Conceptual thesis (no H0/H1)' : 'Tese conceptual (sem H0/H1)',
      whenAndWhy: en
        ? 'Theoretical essays do not test empirical hypotheses; state the central thesis you will defend across conceptual axes.'
        : 'Ensaios teóricos não testam hipóteses empíricas; utilize este campo para explicitar a tese central que será defendida no texto.',
      placeholder: en
        ? 'Framework A fails to account for phenomenon B unless reinterpreted through concept C.'
        : 'O modelo A é insuficiente para explicar o fenómeno B sem a mediação conceptual de C.',
      starterFormula: en
        ? 'Central thesis: [concept/framework A] explains [phenomenon B] more coherently when anchored in [premise C].'
        : 'Tese central: [conceito/quadro A] explica [fenómeno B] com maior rigor quando articulado com [premissa C].',
      skeletonPrefix: en ? 'Central Thesis' : 'Tese Central',
    };
  }

  // qualitativa, revisao-escopo, revisao-narrativa
  return {
    necessity: 'optional',
    fieldLabel: en
      ? 'Guiding Assumption (optional — no formal H0/H1)'
      : 'Pressuposto Orientador (opcional — dispensa H0/H1)',
    badgeText: en ? 'Optional in this methodology' : 'Opcional nesta metodologia',
    whenAndWhy: en
      ? 'Qualitative, scoping, and narrative designs avoid rigid confirmatory hypotheses so open themes can emerge; record an initial assumption only if needed.'
      : 'Desenhos qualitativos, revisões de escopo e narrativas evitam hipóteses confirmatórias rígidas para não enviesar categorias emergentes; use apenas como pressuposto inicial, se aplicável.',
    placeholder: en
      ? 'Optional initial assumption or sensitizing concept guiding observation/mapping…'
      : 'Pressuposto inicial ou conceito sensibilizador opcional para orientar a exploração…',
    starterFormula: en
      ? 'Guiding assumption: participants/literature tend to frame [phenomenon] around [initial tension], remaining open to emerging themes.'
      : 'Pressuposto inicial: os discursos/estudos sobre [fenómeno] tendem a tensionar [aspeto], mantendo abertura a categorias emergentes.',
    skeletonPrefix: en ? 'Guiding Assumption' : 'Pressuposto Orientador',
  };
}

export interface EvaluateMentorNextStepInput {
  projectConfig: ProjectConfig;
  headings: string[];
  paragraphs: string[];
  wordCount: number;
  precedingHeading: string;
  activeParagraphText: string;
  docHtml: string;
  citations: CslReference[];
  analysis: WritingAnalysisReport;
  checkedChecklistIds: Record<string, boolean>;
  drift?: CompassDriftReport;
  locale?: UiLocale;
  experienceLevel?: AssistantExperienceLevel;
}

export function resolveVisiblePlanningTabs(isAcademic: boolean): MentorPlanningSubTab[] {
  return isAcademic
    ? ['fases', 'bussola', 'ideias', '20q', 'esquemas']
    : ['ideias', '20q', 'esquemas'];
}

function foldAscii(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const HYPOTHESIS_STOP_WORDS = new Set([
  'hipotese',
  'hipoteses',
  'proposicao',
  'pressuposto',
  'tese',
  'trabalho',
  'central',
  'estatisticamente',
  'significativa',
  'significativamente',
  'significativo',
  'comparacao',
  'comparado',
  'condicao',
  'controlo',
  'controle',
  'intervencao',
  'variavel',
  'variaveis',
  'desfecho',
  'melhora',
  'melhoria',
  'aumenta',
  'reduz',
  'espera',
  'esperado',
  'existe',
  'diferenca',
  'entre',
  'sobre',
  'atraves',
  'mediante',
  'porque',
  'contexto',
  'mecanismo',
  'resultado',
  'observado',
  'frente',
  'diante',
  'grupo',
  'tested',
  'significant',
  'statistically',
  'difference',
  'compared',
  'hypothesis',
  'proposition',
  'exists',
  'using',
  'based',
  'expected',
]);

function extractHypothesisDomainTerms(hypothesis: string): string[] {
  const tokens = foldAscii(hypothesis)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const significant = tokens.filter((w) => w.length >= 5 && !HYPOTHESIS_STOP_WORDS.has(w));
  if (significant.length > 0) return Array.from(new Set(significant));
  return Array.from(new Set(tokens.filter((w) => w.length >= 4 && !HYPOTHESIS_STOP_WORDS.has(w))));
}

function sliceHtmlIntoAcademicSections(
  docHtml: string
): { intro: string; methods: string; discussion: string } {
  const buckets = { intro: '', methods: '', discussion: '' };
  const html = docHtml || '';
  if (!html.trim()) return buckets;

  const headingRegex = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi;
  const matches: { index: number; endIndex: number; text: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = headingRegex.exec(html)) !== null) {
    matches.push({
      index: m.index,
      endIndex: m.index + m[0].length,
      text: m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    });
  }

  if (matches.length === 0) {
    buckets.intro = foldAscii(html.replace(/<[^>]+>/g, ' '));
    return buckets;
  }

  const allHeadings = matches.map((item) => item.text);
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].endIndex;
    const end = i + 1 < matches.length ? matches[i + 1].index : html.length;
    const rawSlice = html.slice(start, end).replace(/<[^>]+>/g, ' ').trim();
    if (!rawSlice) continue;
    const phase = detectActiveAcademicPhase(matches[i].text, allHeadings);
    const norm = `${foldAscii(matches[i].text)} ${foldAscii(rawSlice)}`;
    if (phase === 'introducao') buckets.intro += ` ${norm}`;
    else if (phase === 'metodologia') buckets.methods += ` ${norm}`;
    else if (phase === 'discussao' || phase === 'conclusao') buckets.discussion += ` ${norm}`;
  }

  return buckets;
}

export function evaluateHypothesisAlignment(input: {
  compass: Pick<ProjectConfig['compass'], 'hypothesis'>;
  methodologyId: MethodologyId;
  docHtml: string;
  locale?: UiLocale;
}): HypothesisAlignmentReport {
  const locale: UiLocale = input.locale || 'pt';
  const en = locale === 'en';
  const hypText = (input.compass?.hypothesis || '').trim();
  const guidance = getHypothesisGuidance(input.methodologyId, locale);

  if (!hypText) {
    return {
      hasHypothesis: false,
      necessity: guidance.necessity,
      label: guidance.skeletonPrefix,
      coveredInIntro: false,
      coveredInMethods: false,
      coveredInDiscussion: false,
      missingSections:
        guidance.necessity === 'optional' ? [] : ['introducao', 'metodologia', 'discussao'],
      matchedTermsCount: 0,
      totalTermsCount: 0,
      summaryText:
        guidance.necessity === 'optional'
          ? en
            ? 'Optional in this design — define a guiding assumption only if helpful.'
            : 'Opcional nesta metodologia — defina um pressuposto orientador apenas se útil.'
          : en
          ? 'Hypothesis/proposition not yet formulated in the Compass.'
          : 'Hipótese/proposição ainda por formular na Bússola.',
    };
  }

  const terms = extractHypothesisDomainTerms(hypText);
  const sections = sliceHtmlIntoAcademicSections(input.docHtml);

  const hasEnoughMatches = (corpus: string): boolean => {
    if (!corpus.trim() || terms.length === 0) return false;
    const hits = terms.filter((t) => corpus.includes(t)).length;
    return hits >= Math.min(2, terms.length) || hits / terms.length >= 0.35;
  };

  const coveredInIntro = hasEnoughMatches(sections.intro);
  const coveredInMethods = hasEnoughMatches(sections.methods);
  const coveredInDiscussion = hasEnoughMatches(sections.discussion);

  const missingSections: ('introducao' | 'metodologia' | 'discussao')[] = [];
  if (!coveredInIntro) missingSections.push('introducao');
  if (!coveredInMethods) missingSections.push('metodologia');
  if (!coveredInDiscussion) missingSections.push('discussao');

  const fullCorpus = foldAscii((input.docHtml || '').replace(/<[^>]+>/g, ' '));
  const matchedTermsCount = terms.filter((t) => fullCorpus.includes(t)).length;

  let summaryText: string;
  if (missingSections.length === 0) {
    summaryText = en
      ? `${guidance.skeletonPrefix} anchored across Introduction, Methods, and Discussion.`
      : `${guidance.skeletonPrefix} articulada na Introdução, Metodologia e Discussão.`;
  } else {
    const names = missingSections.map((sec) =>
      sec === 'introducao'
        ? en
          ? 'Introduction'
          : 'Introdução'
        : sec === 'metodologia'
        ? en
          ? 'Methods'
          : 'Metodologia'
        : en
        ? 'Discussion'
        : 'Discussão'
    );
    summaryText = en
      ? `Missing explicit trace in: ${names.join(', ')}.`
      : `Sem rasto explícito em: ${names.join(', ')}.`;
  }

  return {
    hasHypothesis: true,
    necessity: guidance.necessity,
    label: guidance.skeletonPrefix,
    coveredInIntro,
    coveredInMethods,
    coveredInDiscussion,
    missingSections,
    matchedTermsCount,
    totalTermsCount: terms.length,
    summaryText,
  };
}

export function resolveInitialAssistantLocation(input: {
  modeId: WorkModeId;
  projectConfig: ProjectConfig;
  headings: string[];
  wordCount: number;
}): {
  tab: MentorAssistantTab;
  planningSubTab: MentorPlanningSubTab;
  liveSubTab: MentorLiveSubTab;
} {
  const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === input.modeId);
  const isAcademic = Boolean(modeDef?.isAcademic);
  const compass = input.projectConfig?.compass;
  const hasCoreCompass =
    Boolean(compass?.problem?.trim()) &&
    Boolean(compass?.researchQuestion?.trim()) &&
    Boolean(compass?.generalObjective?.trim());
  const hasStructure = input.headings.length >= 2 || input.wordCount >= 120;

  if (!isAcademic) {
    if (!hasStructure) {
      return { tab: 'planejar', planningSubTab: 'ideias', liveSubTab: 'coach' };
    }
    return { tab: 'live', planningSubTab: 'ideias', liveSubTab: 'coach' };
  }

  if (!hasCoreCompass || !hasStructure) {
    return { tab: 'planejar', planningSubTab: 'bussola', liveSubTab: 'coach' };
  }

  return { tab: 'live', planningSubTab: 'bussola', liveSubTab: 'coach' };
}

export function evaluateMentorNextStep(input: EvaluateMentorNextStepInput): MentorNextStep {
  const locale: UiLocale = input.locale || input.projectConfig.uiLocale || 'pt';
  const en = locale === 'en';
  const { projectConfig, headings, paragraphs, wordCount, precedingHeading, activeParagraphText, docHtml, citations, analysis, checkedChecklistIds } = input;
  const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === projectConfig.mode) || DEFAULT_WORK_MODES[0];
  const rawMethodDef = DEFAULT_METHODOLOGIES.find((m) => m.id === projectConfig.methodology) || DEFAULT_METHODOLOGIES[0];
  const methodName = rawMethodDef.name.split('(')[0].trim();

  const errorCount = analysis.issues.filter((i) => i.severity === 'error').length;
  const warnCount = analysis.issues.filter((i) => i.severity === 'warning').length;

  // Non-academic workflows (Web Article / Free Writing)
  if (!modeDef.isAcademic) {
    const hasDraft = wordCount >= 40 || headings.length >= 1;
    if (!hasDraft) {
      return {
        stage: 'onboarding',
        stageOrder: 1,
        totalStages: 3,
        stageLabel: en ? '1 of 3 · Angle & Ideas' : '1 de 3 · Ângulo & Ideias',
        readinessPct: 15,
        title: en
          ? 'Organize key ideas before drafting'
          : 'Organize as ideias-chave antes de redigir',
        rationale: en
          ? 'Capture thesis, facts, and counterpoints on the board—or run 20Q to pick the clearest structure for this piece.'
          : 'Registe tese, factos e contrapontos no mural — ou use o 20Q para escolher a estrutura ideal antes de escrever.',
        ctaLabel: en ? 'Open Idea Board' : 'Abrir Mural de Ideias',
        target: { tab: 'planejar', planningSub: 'ideias' },
      };
    }

    if (errorCount > 0 || warnCount >= 3) {
      return {
        stage: 'review',
        stageOrder: 3,
        totalStages: 3,
        stageLabel: en ? '3 of 3 · Style & Review' : '3 de 3 · Estilo & Revisão',
        readinessPct: 80,
        title: en
          ? `Fix ${errorCount} critical issue(s) and ${warnCount} warning(s)`
          : `Corrija ${errorCount} crítico(s) e ${warnCount} alerta(s)`,
        rationale: en
          ? 'Review grammar, register, and paragraph balance before exporting.'
          : 'Resolva os desvios gramaticais, de registo ou repetições sinalizados no texto.',
        ctaLabel: en ? 'Open Review' : 'Ir para Revisão',
        target: { tab: 'revisao', reviewSub: 'revisao' },
      };
    }

    return {
      stage: 'drafting',
      stageOrder: 2,
      totalStages: 3,
      stageLabel: en ? '2 of 3 · Live Writing' : '2 de 3 · Redação ao Vivo',
      readinessPct: Math.min(95, 45 + Math.round(Math.min(1, wordCount / 400) * 50)),
      title: en
        ? 'Develop the active paragraph with Live Coach'
        : 'Desenvolva o parágrafo ativo no Coach ao Vivo',
      rationale: en
        ? `Current theme cohesion is ${analysis.themeEval.keywordCoveragePct}%. Follow the step checklist and contextual connectors.`
        : `A coesão atual ao tema está em ${analysis.themeEval.keywordCoveragePct}%. Siga os passos do parágrafo e conectivos sugeridos.`,
      ctaLabel: en ? 'Go to Live Coach' : 'Abrir Coach ao Vivo',
      target: { tab: 'live', liveSub: 'coach' },
    };
  }

  // Academic workflow (5 natural stages)
  const { compass } = projectConfig;
  const drift =
    input.drift ||
    evaluateCompassDrift(compass, headings, paragraphs, activeParagraphText, projectConfig.mode);
  const hypGuidance = getHypothesisGuidance(projectConfig.methodology, locale);

  const hasTopic = Boolean(
    (compass?.topicSetup?.delimitedTopic || '').trim() ||
      (compass?.topicSetup?.scopeWhat || '').trim()
  );
  const hasProblem = Boolean(compass?.problem?.trim());
  const hasQuestion = Boolean(compass?.researchQuestion?.trim());
  const hasHypothesis = Boolean(compass?.hypothesis?.trim());
  const needsHypothesisStep =
    hypGuidance.necessity === 'recommended' || hypGuidance.necessity === 'proposition';
  const hasObjectives =
    Boolean(compass?.generalObjective?.trim()) &&
    Array.isArray(compass?.specificObjectives) &&
    compass.specificObjectives.length > 0;
  const hasStructure = headings.length >= 2 || wordCount >= 150;

  const hasInTextCitations = /data-cite-key|\[@|\([A-Z][a-z]+,\s*\d{4}/.test(docHtml);
  const modeTh = getAcademicModeThresholds(projectConfig.mode);
  const isLongSkeleton =
    modeTh.isLongAcademic && isManuscriptSkeleton(wordCount, projectConfig.mode);

  let readinessScore = 0;
  if (modeTh.isLongAcademic) {
    // Planning up to 40%, actual manuscript length, sources & alignment up to 60%
    if (hasTopic) readinessScore += 4;
    if (hasProblem) readinessScore += 6;
    if (hasQuestion) readinessScore += 6;
    if (!needsHypothesisStep || hasHypothesis) readinessScore += 6;
    if (hasObjectives) readinessScore += 9;
    if (hasStructure) readinessScore += 9;

    const lengthRatio = Math.min(1, wordCount / modeTh.minTotalWords);
    readinessScore += Math.round(lengthRatio * 35);

    const refRatio =
      modeTh.recommendedRefsMin > 0
        ? Math.min(1, citations.length / modeTh.recommendedRefsMin)
        : citations.length > 0
          ? 1
          : 0;
    if (hasInTextCitations) {
      readinessScore += Math.round(refRatio * 12);
    }

    if (drift.totalObjectivesCount > 0 && drift.alignedObjectivesCount > 0) {
      readinessScore += Math.round(
        (drift.alignedObjectivesCount / drift.totalObjectivesCount) * 8
      );
    }
    if (errorCount === 0 && !isLongSkeleton) readinessScore += 5;
  } else {
    if (hasTopic) readinessScore += 5;
    if (hasProblem) readinessScore += 10;
    if (hasQuestion) readinessScore += 10;
    if (!needsHypothesisStep || hasHypothesis) readinessScore += 10;
    if (hasObjectives) readinessScore += 15;
    if (hasStructure) readinessScore += 15;
    if (wordCount >= Math.max(250, Math.round(modeTh.minTotalWords * 0.4))) {
      readinessScore += 15;
    } else if (wordCount >= 120) {
      readinessScore += 7;
    }
    if (citations.length > 0 && hasInTextCitations) {
      readinessScore += 10;
    }
    if (drift.totalObjectivesCount > 0 && drift.alignedObjectivesCount === drift.totalObjectivesCount) {
      readinessScore += 10;
    }
    if (errorCount === 0) readinessScore += 5;
  }
  const rawReadinessPct = Math.max(5, Math.min(100, readinessScore));
  const readinessPct = isLongSkeleton ? Math.min(rawReadinessPct, 38) : rawReadinessPct;

  const isBeginner = input.experienceLevel === 'iniciante';
  const totalAcademicStages = isBeginner ? 6 : 5;
  const stagePrefix = (n: number) =>
    en ? `Step ${n} of ${totalAcademicStages}` : `Passo ${n} de ${totalAcademicStages}`;

  // Stage 0 (Beginner Mentor): Choose, Scope & Check Feasibility of the Topic
  if (isBeginner && !hasTopic && !hasProblem) {
    return {
      stage: 'topic',
      stageOrder: 0,
      totalStages: 6,
      stageLabel: `${stagePrefix(0)} · ${en ? 'Topic & Scope' : 'Tema & Viabilidade'}`,
      readinessPct,
      title: en
        ? 'Turn a broad idea into a delimited, viable topic'
        : 'Transforme uma ideia vaga num tema delimitado e viável',
      rationale: en
        ? 'Define what, who, where, and when—and check data access, deadline, and ethics before writing.'
        : 'Defina o quê, quem, onde e quando — e confirme acesso a dados, prazo e ética antes de começar a escrever.',
      ctaLabel: en ? 'Open Step 0 (Topic)' : 'Abrir Passo 0 (Tema)',
      target: { tab: 'planejar', planningSub: 'bussola', focusField: 'topic' },
    };
  }

  // Stage 1A: Problem
  if (!hasProblem) {
    return {
      stage: 'onboarding',
      stageOrder: 1,
      totalStages: totalAcademicStages,
      stageLabel: `${stagePrefix(1)} · ${en ? 'Research North' : 'Definir Norte'}`,
      readinessPct,
      title: en ? 'Start with the Research Problem' : 'Comece pelo Problema de Investigação',
      rationale: en
        ? 'Before drafting sections, state in 1–2 sentences what gap or empirical tension motivates your study.'
        : 'Antes de redigir secções, delimite numa frase a lacuna ou tensão empírica que motiva o trabalho.',
      ctaLabel: en ? 'Define Problem in Compass' : 'Definir Problema na Bússola',
      target: { tab: 'planejar', planningSub: 'bussola', focusField: 'problem' },
    };
  }

  // Stage 1B: Research Question
  if (!hasQuestion) {
    return {
      stage: 'onboarding',
      stageOrder: 1,
      totalStages: totalAcademicStages,
      stageLabel: `${stagePrefix(1)} · ${en ? 'Research North' : 'Definir Norte'}`,
      readinessPct,
      title: en ? 'Formulate the Research Question' : 'Formule a Pergunta de Partida',
      rationale: en
        ? 'Turn your problem into a clear, answerable question—it anchors the introduction, methodology, and conclusions.'
        : 'Transforme o problema numa pergunta clara e respondível que guiará a introdução, métodos e conclusões.',
      ctaLabel: en ? 'Write Question in Compass' : 'Escrever Pergunta na Bússola',
      target: { tab: 'planejar', planningSub: 'bussola', focusField: 'question' },
    };
  }

  // Stage 2: Hypothesis / Working Proposition (framed right after Question, before Objectives/Methods)
  if (needsHypothesisStep && !hasHypothesis) {
    const isProp = hypGuidance.necessity === 'proposition';
    return {
      stage: 'hypothesis',
      stageOrder: 2,
      totalStages: totalAcademicStages,
      stageLabel: `${stagePrefix(2)} · ${
        en
          ? isProp
            ? 'Proposition'
            : 'Hypothesis'
          : isProp
          ? 'Proposição'
          : 'Hipóteses'
      }`,
      readinessPct,
      title: en
        ? isProp
          ? 'Define the Working Proposition from your Question'
          : 'Formulate Hypotheses (H1 / H0) before Objectives'
        : isProp
        ? 'Defina a Proposição de Trabalho a partir da Pergunta'
        : 'Enquadre a(s) Hipótese(s) antes dos Objetivos',
      rationale: en
        ? `For ${methodName}, explicit hypotheses/propositions bridge your research question to measurable variables and discussion.`
        : `Em ${methodName}, derivar a hipótese/proposição logo após a Pergunta orienta os objetivos, o desenho metodológico e a discussão.`,
      ctaLabel: en ? 'Formulate in Compass' : 'Formular na Bússola',
      target: { tab: 'planejar', planningSub: 'bussola', focusField: 'hypothesis' },
    };
  }

  // Stage 2B / 1C: General & Specific Objectives
  if (!hasObjectives) {
    return {
      stage: 'onboarding',
      stageOrder: 2,
      totalStages: totalAcademicStages,
      stageLabel: `${stagePrefix(2)} · ${en ? 'Objectives' : 'Objetivos'}`,
      readinessPct,
      title: en
        ? 'Set General & Specific Objectives'
        : 'Feche o Objetivo Geral e Específicos',
      rationale: en
        ? 'Specific objectives turn your question into verifiable chapters and feed the automatic Alignment Matrix.'
        : 'Os objetivos específicos estruturam os capítulos seguintes e alimentam a Matriz de Amarração automática.',
      ctaLabel: en ? 'Define Objectives' : 'Definir Objetivos',
      target: { tab: 'planejar', planningSub: 'bussola', focusField: 'objective' },
    };
  }

  // Stage 3: Guided Skeleton Structure
  if (!hasStructure) {
    return {
      stage: 'structure',
      stageOrder: 3,
      totalStages: totalAcademicStages,
      stageLabel: `${stagePrefix(3)} · ${en ? 'Structure' : 'Estruturar Esboço'}`,
      readinessPct,
      title: en
        ? `Generate the Guided Skeleton (${methodName})`
        : `Gere o Esqueleto Guiado (${methodName})`,
      rationale: en
        ? 'Your Compass is ready. Create the recommended section outline in the editor so each chapter stays anchored.'
        : 'A sua Bússola já tem norte completo. Crie agora a estrutura de secções no editor com cada ponto ancorado.',
      ctaLabel: en ? 'Open Skeleton Builder' : 'Ir para Gerar Esqueleto',
      target: { tab: 'planejar', planningSub: 'bussola' },
    };
  }

  // Stage 4: Active Drafting & Argumentation
  const activePhase = detectActiveAcademicPhase(precedingHeading, headings);
  const activePhaseObj =
    PHASE_WRITING_FLOWS.find((p) => p.id === activePhase) || PHASE_WRITING_FLOWS[0];
  const activePhaseLabel = activePhaseObj.shortTitle;

  const secondaryHint = drift.activeDriftWarning
    ? drift.activeDriftWarning
    : undefined;

  if (drift.activeDriftWarning) {
    return {
      stage: 'drafting',
      stageOrder: 4,
      totalStages: totalAcademicStages,
      stageLabel: `${stagePrefix(4)} · ${activePhaseLabel}`,
      readinessPct,
      title: en
        ? 'Realign current paragraph with your Compass'
        : 'Realinhe este parágrafo à Bússola',
      rationale: en
        ? 'The active paragraph drifts away from your declared Problem and Objectives. Reconnect it to your central question.'
        : 'O parágrafo atual afastou-se dos termos do Problema e Objetivos. Retome o fio condutor antes de avançar.',
      ctaLabel: en ? 'Check Live Coach' : 'Rever no Coach ao Vivo',
      secondaryHint,
      target: { tab: 'live', liveSub: 'coach' },
    };
  }

  const cleanActive = activeParagraphText.trim();
  if (cleanActive.length > 0) {
    const argStrength = evaluateArgumentStrength(cleanActive);
    const needsEvidenceInPhase =
      activePhase === 'referencial' ||
      activePhase === 'resultados' ||
      activePhase === 'discussao';
    if (
      argStrength.absoluteClaimsFound.length > 0 ||
      (cleanActive.split(/\s+/).length >= 35 &&
        !argStrength.hasEvidenceOrCitation &&
        needsEvidenceInPhase)
    ) {
      return {
        stage: 'argumentation',
        stageOrder: 4,
        totalStages: totalAcademicStages,
        stageLabel: `${stagePrefix(4)} · ${en ? 'Argue' : 'Argumentar'} (${activePhaseLabel})`,
        readinessPct,
        title:
          argStrength.absoluteClaimsFound.length > 0
            ? en
              ? 'Soften absolute claim with epistemic hedging'
              : 'Substitua afirmação absoluta por cautela epistémica'
            : en
            ? 'Back this paragraph with evidence or a citation'
            : 'Reforce este parágrafo com evidência ou citação',
        rationale: en
          ? `Argument X-Ray score is ${argStrength.score}/100 in ${activePhaseLabel}. Use Walton/Toulmin slots or insert a verified source.`
          : `O Raio-X argumentativo está em ${argStrength.score}/100 em ${activePhaseLabel}. Use o construtor Walton/Toulmin ou cite uma fonte.`,
        ctaLabel: en ? 'Strengthen in Argue' : 'Reforçar em Argumentar',
        target: { tab: 'live', liveSub: 'argumentar' },
      };
    }
  }

  // Stage 4B: Active Discussion hypothesis confrontation
  const hypAlign = evaluateHypothesisAlignment({
    compass,
    methodologyId: projectConfig.methodology,
    docHtml,
    locale,
  });
  if (
    activePhase === 'discussao' &&
    hypAlign.hasHypothesis &&
    !hypAlign.coveredInDiscussion &&
    wordCount >= 180
  ) {
    return {
      stage: 'drafting',
      stageOrder: 4,
      totalStages: totalAcademicStages,
      stageLabel: `${stagePrefix(4)} · ${activePhaseLabel}`,
      readinessPct,
      title: en
        ? `Confront findings with your ${hypAlign.label}`
        : `Confronte os resultados com a ${hypAlign.label} na Discussão`,
      rationale: en
        ? 'Your Discussion section does not yet mention your declared hypothesis/proposition. State whether evidence supports or refutes it.'
        : 'A secção de Discussão ainda não retoma a hipótese/proposição declarada na Bússola. Explicite se os dados a corroboram ou refutam.',
      ctaLabel: en ? 'Insert Anchor in Coach' : 'Inserir Âncora no Coach',
      target: { tab: 'live', liveSub: 'coach' },
    };
  }

  // Stage 4C: Ground claims with in-text citations in theoretical/empirical phases before Review gate
  const needsCitationPhase =
    activePhase === 'referencial' ||
    activePhase === 'resultados' ||
    activePhase === 'discussao';
  if (
    wordCount < 350 &&
    !hasInTextCitations &&
    ((wordCount >= 180 && needsCitationPhase) || (citations.length > 0 && wordCount >= 220))
  ) {
    return {
      stage: 'drafting',
      stageOrder: 4,
      totalStages: totalAcademicStages,
      stageLabel: `${stagePrefix(4)} · ${en ? 'Sources' : 'Fontes'} (${activePhaseLabel})`,
      readinessPct,
      title:
        citations.length === 0
          ? en
            ? 'Add and cite at least one academic source'
            : 'Adicione e cite fontes na sua redação'
          : en
          ? `Insert in-text citations from your ${citations.length} saved source(s)`
          : `Insira citações no texto das ${citations.length} fonte(s) guardada(s)`,
      rationale: en
        ? `No in-text citations were detected yet (${activePhaseLabel}). Cite empirical or theoretical sources to support claims.`
        : `Ainda não há citações inseridas no manuscrito (${activePhaseLabel}). Ancore os argumentos nas suas referências bibliográficas.`,
      ctaLabel: en ? 'Open Citations & Bib' : 'Abrir Citações & Bib',
      target: { tab: 'citacoes', citationsSub: 'bib' },
    };
  }

  // Stage 5: Review, EQUATOR Alignment, Citations Audit & Jury Defense (no regression back to Step 4)
  const checkedCount = Object.values(checkedChecklistIds).filter(Boolean).length;
  const hasObjectiveGap =
    drift.totalObjectivesCount > 0 &&
    drift.alignedObjectivesCount < drift.totalObjectivesCount;
  const hasHypDiscussionGap = hypAlign.hasHypothesis && !hypAlign.coveredInDiscussion;
  if (wordCount >= 350) {
    if (errorCount > 0 || hasObjectiveGap || hasHypDiscussionGap || checkedCount === 0) {
      const jurySub: MentorJurySubTab =
        hasObjectiveGap || hasHypDiscussionGap
          ? 'amarracao'
          : checkedCount === 0
          ? 'equator'
          : 'normas';

      return {
        stage: 'review',
        stageOrder: 5,
        totalStages: totalAcademicStages,
        stageLabel: `${stagePrefix(5)} · ${en ? 'Review & Defense' : 'Revisão & Banca'}`,
        readinessPct,
        title: en
          ? jurySub === 'amarracao'
            ? 'Verify Objectives & Hypothesis alignment'
            : jurySub === 'equator'
            ? 'Complete EQUATOR reporting checklist'
            : 'Audit norms & jury readiness'
          : jurySub === 'amarracao'
          ? 'Verifique a amarração dos Objetivos e Hipótese'
          : jurySub === 'equator'
          ? 'Complete a checklist EQUATOR para submissão'
          : 'Audite normas, alertas e defesa da Banca',
        rationale: en
          ? `${drift.alignedObjectivesCount}/${drift.totalObjectivesCount} specific objectives detected in text and ${errorCount} critical style alert(s).`
          : `${drift.alignedObjectivesCount}/${drift.totalObjectivesCount} objetivos específicos cobertos no texto e ${errorCount} alerta(s) crítico(s).`,
        ctaLabel:
          jurySub === 'amarracao'
            ? en
              ? 'Open Alignment Matrix'
              : 'Abrir Matriz de Amarração'
            : jurySub === 'equator'
            ? en
              ? 'Open Checklist'
              : 'Abrir Checklist EQUATOR'
            : en
            ? 'Open Review & Jury'
            : 'Abrir Revisão & Banca',
        target: { tab: 'revisao', reviewSub: 'revisao', jurySub },
      };
    }

    if (!hasInTextCitations) {
      return {
        stage: 'review',
        stageOrder: 5,
        totalStages: totalAcademicStages,
        stageLabel: `${stagePrefix(5)} · ${en ? 'Citations Audit' : 'Auditar Fontes'}`,
        readinessPct,
        title:
          citations.length === 0
            ? en
              ? 'Ground manuscript with bibliographic citations'
              : 'Faltam citações bibliográficas no manuscrito'
            : en
            ? `Cite your ${citations.length} saved source(s) inside the text`
            : `Insira citações das ${citations.length} fonte(s) no texto`,
        rationale: en
          ? 'Objectives and checklist are covered, but zero in-text citations were found before committee submission.'
          : 'Objetivos e checklist estão cobertos, mas nenhuma citação foi detetada no texto antes da entrega.',
        ctaLabel: en ? 'Open Citations & Bib' : 'Abrir Citações & Bib',
        target: { tab: 'citacoes', citationsSub: 'bib' },
      };
    }

    const activeRubrics =
      compass.juryRubrics && compass.juryRubrics.length > 0
        ? compass.juryRubrics
        : DEFAULT_JURY_RUBRICS;
    const rubricSummary = summarizeJuryRubrics(activeRubrics);

    return {
      stage: 'review',
      stageOrder: 5,
      totalStages: totalAcademicStages,
      stageLabel: `${stagePrefix(5)} · ${en ? 'Committee Defense' : 'Defesa da Banca'}`,
      readinessPct,
      title:
        rubricSummary.atendido < rubricSummary.total
          ? en
            ? 'Simulate Committee Defense & complete Jury Rubrics'
            : 'Simule a Arguição e conclua as Rubricas da Banca'
          : en
          ? 'Manuscript aligned · Final Jury Simulation'
          : 'Manuscrito alinhado · Simulação Final da Banca',
      rationale: en
        ? `Objectives aligned, ${checkedCount} checklist item(s) verified, and ${rubricSummary.readinessPct}% rubric readiness (${rubricSummary.atendido}/${rubricSummary.total} met).`
        : `Objetivos amarrados, ${checkedCount} critério(s) EQUATOR validado(s) e ${rubricSummary.readinessPct}% nas Rubricas da Banca (${rubricSummary.atendido}/${rubricSummary.total}).`,
      ctaLabel: en ? 'Open Defense Simulator' : 'Simular Defesa da Banca',
      target: { tab: 'revisao', reviewSub: 'revisao', jurySub: 'banca' },
    };
  }

  return {
    stage: 'drafting',
    stageOrder: 4,
    totalStages: totalAcademicStages,
    stageLabel: `${stagePrefix(4)} · ${activePhaseLabel}`,
    readinessPct,
    title: en
      ? `Draft ${activePhaseLabel} following the phase moves`
      : `Redigir ${activePhaseLabel} seguindo os movimentos da fase`,
    rationale: en
      ? `${drift.alignedObjectivesCount}/${Math.max(1, drift.totalObjectivesCount)} objectives covered. Use Live Coach steps, connectors, or Zettel notes.`
      : `${drift.alignedObjectivesCount}/${Math.max(1, drift.totalObjectivesCount)} objetivos cobertos no manuscrito. Use o Coach ao Vivo e as fichas ao lado.`,
    ctaLabel: en ? 'Draft in Live Coach' : 'Continuar no Coach ao Vivo',
    target: { tab: 'live', liveSub: 'coach' },
  };
}

const CONTEXT_STOP_WORDS = new Set([
  'para',
  'como',
  'entre',
  'sobre',
  'pela',
  'pelo',
  'pelos',
  'pelas',
  'numa',
  'neste',
  'nesta',
  'esse',
  'essa',
  'isso',
  'isto',
  'este',
  'esta',
  'qual',
  'quais',
  'onde',
  'quando',
  'porque',
  'muito',
  'mais',
  'menos',
  'entre',
  'tambem',
  'pode',
  'podem',
  'atraves',
  'with',
  'from',
  'that',
  'this',
  'have',
  'were',
  'been',
  'their',
  'about',
  'which',
  'study',
  'estudo',
  'analise',
  'objetivo',
]);

function extractContextKeywords(text: string): string[] {
  return Array.from(
    new Set(
      foldAscii(text)
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4 && !CONTEXT_STOP_WORDS.has(w))
    )
  );
}

export interface RankedReadingNote {
  note: ReadingNoteCard;
  score: number;
  matchedTerms: string[];
}

export function rankRelevantReadingNotes(
  notes: ReadingNoteCard[],
  context: {
    activeParagraphText: string;
    precedingHeading: string;
    compass?: Partial<ProjectCompass>;
    maxCount?: number;
  }
): RankedReadingNote[] {
  const maxCount = context.maxCount ?? 3;
  if (!notes.length || maxCount <= 0) return [];

  const paragraphTerms = extractContextKeywords(context.activeParagraphText);
  const headingTerms = extractContextKeywords(context.precedingHeading);
  const compassTerms = extractContextKeywords(
    [
      context.compass?.problem || '',
      context.compass?.hypothesis || '',
      context.compass?.generalObjective || '',
    ].join(' ')
  );

  const scored = notes.map((note, idx) => {
    const noteCorpus = foldAscii(
      [
        note.title || '',
        note.quoteText || '',
        note.comment || '',
        note.citeKey || '',
        ...(note.tags || []),
      ].join(' ')
    );

    let score = 0;
    const matched: string[] = [];

    for (const term of paragraphTerms) {
      if (noteCorpus.includes(term)) {
        score += 3;
        matched.push(term);
      }
    }
    for (const term of headingTerms) {
      if (noteCorpus.includes(term)) {
        score += 2;
        if (!matched.includes(term)) matched.push(term);
      }
    }
    for (const term of compassTerms) {
      if (noteCorpus.includes(term)) {
        score += 1;
      }
    }

    if (note.linkedNoteIds && note.linkedNoteIds.length > 0 && score > 0) {
      score += 0.5;
    }

    return {
      note,
      score,
      matchedTerms: matched.slice(0, 4),
      originalIndex: idx,
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.originalIndex - b.originalIndex;
  });

  return scored.slice(0, maxCount).map(({ note, score, matchedTerms }) => ({
    note,
    score,
    matchedTerms,
  }));
}

export function buildBrainstormFromCompass(
  compass: ProjectCompass,
  existingCards: BrainstormCard[] = [],
  locale: UiLocale = 'pt'
): { topic: string; cardsToAdd: BrainstormCard[] } {
  const rawQuestion = (compass.researchQuestion || '').trim();
  const rawProblem = (compass.problem || '').trim();
  const topic = rawQuestion || rawProblem.split(/[.!?]/)[0]?.trim() || '';

  const existingTexts = new Set(
    existingCards.map((c) => c.text.trim().toLowerCase())
  );
  const candidates: Array<{ category: BrainstormCard['category']; text: string }> = [];

  if (compass.hypothesis?.trim()) {
    candidates.push({ category: 'tese', text: compass.hypothesis.trim() });
  } else if (compass.generalObjective?.trim()) {
    candidates.push({ category: 'tese', text: compass.generalObjective.trim() });
  }

  if (rawProblem) {
    candidates.push({ category: 'causa', text: rawProblem });
  }

  (compass.specificObjectives || []).slice(0, 4).forEach((obj) => {
    if (obj.text?.trim()) {
      candidates.push({ category: 'argumento', text: obj.text.trim() });
    }
  });

  if (compass.methodSummary?.trim()) {
    candidates.push({ category: 'evidencia', text: compass.methodSummary.trim() });
  }

  if (compass.scopeBoundary?.trim()) {
    const prefix = locale === 'en' ? 'Scope boundary: ' : 'Delimitação: ';
    candidates.push({
      category: 'contraponto',
      text: `${prefix}${compass.scopeBoundary.trim()}`,
    });
  }

  const baseTs = Date.now();
  const cardsToAdd: BrainstormCard[] = [];
  candidates.forEach((cand, idx) => {
    const norm = cand.text.trim().toLowerCase();
    if (!norm || existingTexts.has(norm)) return;
    existingTexts.add(norm);
    cardsToAdd.push({
      id: `compass-idea-${baseTs}-${idx}`,
      category: cand.category,
      text: cand.text,
      createdAt: baseTs + idx,
    });
  });

  return { topic, cardsToAdd };
}

export function mapCompassToSchemeFields(
  compass: ProjectCompass,
  schemeId: SchemeId,
  fallbackTitle: string = ''
): Record<string, string> {
  const { topic, cardsToAdd } = buildBrainstormFromCompass(compass, []);
  const effectiveTitle = fallbackTitle.trim() || topic;
  const baseMapped = mapBrainstormCardsToSchemeFields(
    effectiveTitle,
    cardsToAdd,
    schemeId
  );

  const problem = (compass.problem || '').trim();
  const question = (compass.researchQuestion || '').trim();
  const hypothesis = (compass.hypothesis || '').trim();
  const generalObj = (compass.generalObjective || '').trim();
  const scope = (compass.scopeBoundary || '').trim();
  const method = (compass.methodSummary || '').trim();
  const obj1 = compass.specificObjectives?.[0]?.text?.trim() || '';

  if (schemeId === 'scqa') {
    if (problem) baseMapped.situacao = problem;
    if (scope || problem) baseMapped.complicacao = scope || problem;
    if (question) baseMapped.questao = question;
    if (hypothesis || generalObj) baseMapped.resposta = hypothesis || generalObj;
  } else if (schemeId === 'toulmin') {
    if (hypothesis || generalObj) baseMapped.alegacao = hypothesis || generalObj;
    if (method || obj1) baseMapped.dados = method || obj1;
    if (problem) baseMapped.garantia = problem;
    if (scope) baseMapped.refutacao = scope;
  } else if (schemeId === 'problema-solucao') {
    if (problem) baseMapped.problema = problem;
    if (question) baseMapped.causa = question;
    if (hypothesis || generalObj) baseMapped.solucao = hypothesis || generalObj;
    if (method || scope) baseMapped.viabilidade = [method, scope].filter(Boolean).join(' · ');
  } else if (schemeId === 'dialetica') {
    if (problem) baseMapped.tema = problem;
    if (hypothesis || generalObj) baseMapped.tese = hypothesis || generalObj;
    if (scope) baseMapped.antitese = scope;
    if (obj1) baseMapped.sintese = obj1;
  }

  return baseMapped;
}

function lowerLeadingClause(raw: string): string {
  const t = raw.trim();
  if (!t) return '';
  if (/^(H[0-9]|O[E0-9]|[A-Z]{2,})/.test(t)) return t;
  return t[0].toLowerCase() + t.slice(1);
}

export function buildPrefillForArgumentScheme(params: {
  schemeType: 'walton' | 'classicos';
  schemeId: string;
  compass?: ProjectCompass;
  topNote?: ReadingNoteCard | null;
  citationRef?: CslReference;
}): { slots: Record<string, string>; leadExpression: string } {
  const { schemeType, schemeId, compass, topNote, citationRef } = params;
  const scheme =
    schemeType === 'walton'
      ? WALTON_ARGUMENT_SCHEMES.find((w) => w.id === schemeId) || WALTON_ARGUMENT_SCHEMES[0]
      : ARGUMENTATION_SCHEMES.find((a) => a.id === schemeId) || ARGUMENTATION_SCHEMES[0];

  const slots: Record<string, string> = {};
  let leadExpression = '';

  const hypOrObj =
    compass?.hypothesis?.trim() ||
    compass?.generalObjective?.trim() ||
    compass?.problem?.trim() ||
    '';
  const scopeOrMethod =
    compass?.scopeBoundary?.trim() || compass?.methodSummary?.trim() || '';

  const authorSummary = citationRef
    ? `${citationRef.authors?.[0]?.family || citationRef.citeKey} (${citationRef.issuedYear || 's.d.'})`
    : topNote
    ? `@${topNote.citeKey}`
    : '';
  const noteClaim = topNote
    ? [topNote.quoteText?.trim(), topNote.comment?.trim()].filter(Boolean).join(' — ')
    : '';

  if (scheme.slots.length > 0) {
    const slot0 = scheme.slots[0].label;
    const slot1 = scheme.slots[1]?.label;
    const slot2 = scheme.slots[2]?.label;
    const slot3 = scheme.slots[3]?.label;

    if (schemeType === 'walton' && (schemeId === 'walton-expert' || schemeId === 'walton-analogy')) {
      if (topNote) {
        slots[slot0] = authorSummary ? `Segundo ${authorSummary},` : `Conforme @${topNote.citeKey},`;
        if (slot1) slots[slot1] = lowerLeadingClause(topNote.quoteText);
        if (slot2 && (topNote.comment.trim() || hypOrObj)) {
          slots[slot2] = topNote.comment.trim() || hypOrObj;
        }
      } else if (compass) {
        slots[slot0] = compass.methodSummary?.trim() || compass.problem?.trim() || '';
        if (slot1) slots[slot1] = hypOrObj;
        if (slot2 && scopeOrMethod) slots[slot2] = scopeOrMethod;
      }
    } else {
      if (topNote && !compass) {
        slots[slot0] = authorSummary
          ? `Conforme ${authorSummary}, ${lowerLeadingClause(noteClaim)}`
          : noteClaim;
        if (slot1 && topNote.comment.trim()) slots[slot1] = topNote.comment.trim();
      } else {
        if (hypOrObj) slots[slot0] = hypOrObj;
        if (slot1) {
          slots[slot1] = noteClaim
            ? authorSummary
              ? `Conforme ${authorSummary}, ${lowerLeadingClause(noteClaim)}`
              : noteClaim
            : compass?.methodSummary?.trim() || compass?.specificObjectives?.[0]?.text?.trim() || '';
        }
        if (slot2) {
          slots[slot2] = compass?.problem?.trim() || scopeOrMethod || '';
        }
        if (slot3 && scopeOrMethod) {
          slots[slot3] = scopeOrMethod;
        }
      }
    }
  }

  const isAttributedTopSlot =
    Boolean(topNote) &&
    schemeType === 'walton' &&
    (schemeId === 'walton-expert' || schemeId === 'walton-analogy');
  const firstSlotVal = scheme.slots.length > 0 ? (slots[scheme.slots[0].label] || '').trim() : '';
  const hasLabeledLead = /^(?:H[0-9]|O[E0-9]|Tese central|Proposição|Pressuposto|Hipótese)/i.test(
    firstSlotVal
  );

  if (!isAttributedTopSlot && !hasLabeledLead && compass?.hypothesis?.trim()) {
    leadExpression = 'Os indícios sugerem que';
  }

  return { slots, leadExpression };
}

export interface SectionCitationStatus {
  phaseLabel: string;
  sectionWordCount: number;
  citationCount: number;
  needsCitation: boolean;
}

export function evaluateSectionCitationStatus(input: {
  docHtml: string;
  precedingHeading: string;
  headings: string[];
  activeParagraphText: string;
}): SectionCitationStatus {
  const phaseId = detectActiveAcademicPhase(input.precedingHeading, input.headings);
  const phaseLabel =
    PHASE_WRITING_FLOWS.find((p) => p.id === phaseId)?.shortTitle || 'Introdução';
  const requiresCitation =
    phaseId === 'referencial' || phaseId === 'resultados' || phaseId === 'discussao';

  const html = input.docHtml || '';
  const citeRegex =
    /(?:data-cite-key|\[@[a-zA-Z0-9_-]+|\([A-ZÀ-Ý][a-zà-ý]+(?:\s+et\s+al\.)?(?:,\s*|\s+)\d{4}|[A-ZÀ-Ý][a-zà-ý]+(?:\s+et\s+al\.)?\s+\(\d{4}\))/g;

  const headingRegex = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi;
  const matches: { index: number; endIndex: number; text: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = headingRegex.exec(html)) !== null) {
    matches.push({
      index: m.index,
      endIndex: m.index + m[0].length,
      text: m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    });
  }

  let sectionSlice = html;
  const targetHeading = foldAscii(input.precedingHeading);
  if (matches.length > 0 && targetHeading) {
    const idx = matches.findIndex((item) => foldAscii(item.text) === targetHeading);
    if (idx !== -1) {
      const start = matches[idx].endIndex;
      const end = idx + 1 < matches.length ? matches[idx + 1].index : html.length;
      sectionSlice = html.slice(start, end);
    }
  }

  const plainSection = sectionSlice.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const sectionWordCount = plainSection ? plainSection.split(/\s+/).length : 0;
  const activeWords = input.activeParagraphText.trim()
    ? input.activeParagraphText.trim().split(/\s+/).length
    : 0;
  const citationMatches = sectionSlice.match(citeRegex);
  const citationCount = citationMatches ? citationMatches.length : 0;

  return {
    phaseLabel,
    sectionWordCount,
    citationCount,
    needsCitation:
      requiresCitation &&
      citationCount === 0 &&
      (sectionWordCount >= 25 || activeWords >= 25),
  };
}

export type ReadinessTone = 'ok' | 'warn' | 'critical';

export interface ReviewReadinessLight {
  id: 'writing' | 'norms' | 'alignment';
  tone: ReadinessTone;
  metric: string;
  detail: string;
}

export function evaluateReviewReadinessSummary(input: {
  errorCount: number;
  warnCount: number;
  cohesionPct: number;
  normIssueCount: number;
  exceededLimitCount: number;
  alignedObjectives: number;
  totalObjectives: number;
  hypothesisMissingCount: number;
  hasHypothesis: boolean;
  checklistReported: number;
  checklistTotal: number;
  rubricReadinessPct: number;
  wordCount?: number;
  minTotalWords?: number;
  isSkeleton?: boolean;
  locale?: UiLocale;
}): ReviewReadinessLight[] {
  const en = input.locale === 'en';
  const skeletonNote =
    input.isSkeleton && typeof input.wordCount === 'number' && input.minTotalWords
      ? en
        ? `Early skeleton (${input.wordCount}/${input.minTotalWords}w)`
        : `Esqueleto inicial (${input.wordCount}/${input.minTotalWords} p.)`
      : input.isSkeleton
        ? en
          ? 'Early skeleton'
          : 'Esqueleto inicial'
        : null;

  const writingTone: ReadinessTone =
    input.errorCount > 0
      ? 'critical'
      : input.warnCount > 0 || input.isSkeleton
        ? 'warn'
        : 'ok';
  const writingDetail =
    input.errorCount > 0
      ? en
        ? `${input.errorCount} critical · ${input.warnCount} warnings`
        : `${input.errorCount} crítico(s) · ${input.warnCount} aviso(s)`
      : skeletonNote
        ? `${skeletonNote} · ${input.cohesionPct}% ${en ? 'cohesion' : 'coesão'}`
        : input.warnCount > 0
          ? en
            ? `${input.warnCount} warning(s) · ${input.cohesionPct}% cohesion`
            : `${input.warnCount} aviso(s) · ${input.cohesionPct}% coesão`
          : en
            ? `Clean · ${input.cohesionPct}% cohesion`
            : `Sem erros · ${input.cohesionPct}% coesão`;

  const normsTone: ReadinessTone =
    input.exceededLimitCount > 0
      ? 'critical'
      : input.normIssueCount > 0
      ? 'warn'
      : 'ok';
  const normsDetail =
    input.exceededLimitCount > 0
      ? en
        ? `${input.exceededLimitCount} quota exceeded`
        : `${input.exceededLimitCount} quota(s) excedida(s)`
      : input.normIssueCount > 0
      ? en
        ? `${input.normIssueCount} norm alert(s)`
        : `${input.normIssueCount} alerta(s) formal(is)`
      : en
      ? 'Compliant'
      : 'Conforme';

  const objGap = input.totalObjectives > 0 && input.alignedObjectives < input.totalObjectives;
  const hypGap = input.hasHypothesis && input.hypothesisMissingCount > 0;
  const checklistDone =
    input.checklistTotal > 0 && input.checklistReported === input.checklistTotal;

  const alignTone: ReadinessTone =
    objGap || (input.totalObjectives === 0 && input.checklistReported === 0)
      ? 'critical'
      : hypGap || !checklistDone || input.rubricReadinessPct < 70
      ? 'warn'
      : 'ok';

  const alignMetric =
    input.totalObjectives > 0
      ? `${input.alignedObjectives}/${input.totalObjectives} OE`
      : `${input.checklistReported}/${input.checklistTotal}`;
  const alignDetail = en
    ? `EQUATOR ${input.checklistReported}/${input.checklistTotal} · Jury ${input.rubricReadinessPct}%`
    : `EQUATOR ${input.checklistReported}/${input.checklistTotal} · Banca ${input.rubricReadinessPct}%`;

  return [
    {
      id: 'writing',
      tone: writingTone,
      metric: input.errorCount > 0 ? `${input.errorCount}` : `${input.cohesionPct}%`,
      detail: writingDetail,
    },
    {
      id: 'norms',
      tone: normsTone,
      metric: `${input.normIssueCount}`,
      detail: normsDetail,
    },
    {
      id: 'alignment',
      tone: alignTone,
      metric: alignMetric,
      detail: alignDetail,
    },
  ];
}
