import type {
  AcademicPhaseId,
  ConnectorGroup,
  ProjectCompass,
  ProjectConfig,
  ReadingNoteCard,
  UiLocale,
  WritingAnalysisReport,
  CslReference,
} from '../types/editor';
import { detectActiveAcademicPhase } from './academicEngine';
import { validateTopicSetup } from './mentorValidators';
import type { CrossInsight } from './crossReasoning';
import type { ProjectMemorySnapshot } from './projectMemory';
import type { PreDeliveryAuditReport } from './onda1Audit';

export type JourneyStationId =
  | 'estacao-0'
  | 'estacao-1'
  | 'estacao-2'
  | 'estacao-3'
  | 'estacao-4'
  | 'estacao-5'
  | 'estacao-6'
  | 'leituras';

export type JourneyStationStatus = 'todo' | 'active' | 'review' | 'done';

export type ActiveSpecialistKind =
  | 'resumo'
  | 'introducao'
  | 'referencial'
  | 'metodologia'
  | 'resultados'
  | 'discussao'
  | 'conclusao';

export type QualityPassId = 'coerencia' | 'fontes' | 'clareza' | 'normas';

export interface JourneyStationSummary {
  id: JourneyStationId;
  orderLabel: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  status: JourneyStationStatus;
  completionPct: number;
  doneItems: number;
  totalItems: number;
  isParallel?: boolean;
  reviewReason?: string;
  nextActionLabel: string;
}

export interface ConnectorIntentionGroup {
  id: string;
  intentionLabel: string;
  shortHint: string;
  group: ConnectorGroup;
}

export interface AbstractAuditReport {
  hasSection: boolean;
  sectionText: string;
  wordCount: number;
  targetMin: number;
  targetMax: number;
  hasKeywords: boolean;
  moves: {
    id: 'contexto' | 'metodo' | 'resultados' | 'conclusao';
    label: string;
    detected: boolean;
    hint: string;
  }[];
  readinessPct: number;
}

export interface StudyCardItem {
  id: string;
  title: string;
  prompt: string;
  yourAnchor: string;
  tip: string;
}

export interface JourneyStateSnapshot {
  stations: JourneyStationSummary[];
  parallelSources: JourneyStationSummary;
  overallPct: number;
  recommendedStationId: JourneyStationId;
  singlePriority: {
    stationId: JourneyStationId;
    headline: string;
    reason: string;
    ctaLabel: string;
  };
  activeSectionKind: ActiveSpecialistKind;
  activeSectionLabel: string;
  reviewNeededCount: number;
  abstractAudit: AbstractAuditReport;
  studyCards: StudyCardItem[];
  fragilePoints: string[];
}

import type { RigorousDocumentEvaluation } from './rigorousEvaluation';

export interface EvaluateJourneyInput {
  locale: UiLocale;
  currentTitle: string;
  docHtml: string;
  headings: string[];
  paragraphs: string[];
  precedingHeading?: string;
  precedingHeadingRole?: string | null;
  activeParagraphText?: string;
  projectConfig: ProjectConfig;
  citations: CslReference[];
  readingNotes: ReadingNoteCard[];
  report: WritingAnalysisReport;
  memorySnapshot: ProjectMemorySnapshot;
  crossInsights: CrossInsight[];
  preDeliveryAudit: PreDeliveryAuditReport;
  checkedChecklistCount: number;
  totalChecklistCount: number;
  wordCount: number;
  hasTopicStartChoice?: boolean;
  reviewNoticeStations?: JourneyStationId[];
  rigorousEval?: RigorousDocumentEvaluation | null;
}

function fold(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function stripTags(html: string): string {
  return (html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

/**
 * Detects the active writing specialist at the cursor, including "Resumo / Abstract"
 * and honoring explicit `data-semantic-role` tags before heading-text heuristics.
 */
export function detectActiveSectionKind(
  precedingHeading: string,
  allHeadings: string[] = [],
  explicitRole?: string | null
): ActiveSpecialistKind {
  if (explicitRole) {
    const r = explicitRole.trim().toLowerCase();
    if (r === 'resumo') return 'resumo';
    if (
      r === 'introducao' ||
      r === 'sec-problema' ||
      r === 'sec-objetivos' ||
      r === 'sec-hipotese' ||
      r === 'sec-justificativa'
    ) {
      return 'introducao';
    }
    if (r === 'referencial') return 'referencial';
    if (r === 'metodologia' || r === 'cronograma' || r === 'orcamento') return 'metodologia';
    if (r === 'resultados' || r === 'resultados-discussao') return 'resultados';
    if (r === 'discussao') return 'discussao';
    if (r === 'conclusao' || r === 'consideracoes-finais') return 'conclusao';
  }
  const h = fold(precedingHeading);
  if (h && /(^|\b)(resumo|abstract|sumario executivo|executive summary)(\b|$)/.test(h)) {
    return 'resumo';
  }
  const phase: AcademicPhaseId = detectActiveAcademicPhase(precedingHeading, allHeadings);
  return phase;
}

export function getActiveSectionLabel(
  kind: ActiveSpecialistKind,
  locale: UiLocale = 'pt'
): string {
  const en = locale === 'en';
  const labels: Record<ActiveSpecialistKind, string> = {
    resumo: en ? 'Abstract / Summary' : 'Resumo',
    introducao: en ? 'Introduction' : 'Introdução',
    referencial: en ? 'Literature Review' : 'Enquadramento Teórico',
    metodologia: en ? 'Methodology' : 'Metodologia',
    resultados: en ? 'Results' : 'Resultados',
    discussao: en ? 'Discussion' : 'Discussão',
    conclusao: en ? 'Conclusion' : 'Conclusão',
  };
  return labels[kind];
}

/**
 * Extracts text belonging specifically to the Resumo / Abstract section (if present).
 * Honors `<h1-6 data-semantic-role="resumo">` first before falling back to title matching.
 */
export function extractAbstractSectionText(docHtml: string): {
  hasSection: boolean;
  text: string;
} {
  const headingRegex = /<h([1-6])([^>]*)>([\s\S]*?)<\/h\1>/gi;
  const matches: Array<{ index: number; endIndex: number; title: string; role: string | null }> = [];
  let m: RegExpExecArray | null;
  while ((m = headingRegex.exec(docHtml || '')) !== null) {
    const attrs = m[2] || '';
    const roleMatch = /data-semantic-role\s*=\s*["']([^"']+)["']/i.exec(attrs);
    matches.push({
      index: m.index,
      endIndex: m.index + m[0].length,
      title: stripTags(m[3]),
      role: roleMatch ? roleMatch[1].trim().toLowerCase() : null,
    });
  }
  let abstractIdx = matches.findIndex((item) => item.role === 'resumo');
  if (abstractIdx < 0) {
    abstractIdx = matches.findIndex((item) =>
      /(^|\b)(resumo|abstract|sumario executivo|executive summary)(\b|$)/.test(fold(item.title))
    );
  }
  if (abstractIdx < 0) {
    return { hasSection: false, text: '' };
  }
  const start = matches[abstractIdx].endIndex;
  const end = abstractIdx + 1 < matches.length ? matches[abstractIdx + 1].index : docHtml.length;
  return {
    hasSection: true,
    text: stripTags(docHtml.slice(start, end)),
  };
}

/**
 * Offline audit for the Abstract / Resumo specialist in Station 4.
 */
export function evaluateAbstractAudit(
  docHtml: string,
  locale: UiLocale = 'pt'
): AbstractAuditReport {
  const en = locale === 'en';
  const extracted = extractAbstractSectionText(docHtml);
  const folded = fold(extracted.text);
  const words = countWords(extracted.text);
  const targetMin = 150;
  const targetMax = 250;

  const hasKeywords = /(palavras[-\s]?chave|keywords)\s*:/.test(folded);
  const hasContextOrObj =
    /(objetiv|propoe|pretend|visou|analis|estud|purpose|aim|investigat|context|proble)/.test(
      folded
    );
  const hasMethod =
    /(metod|pesquis|abordag|questionari|entrevist|revisa|amostra|qualitativ|quantitativ|method|survey|interview|sample|design|review)/.test(
      folded
    );
  const hasResults =
    /(resultad|evidenc|verific|observ|indic|apont|revel|achad|finding|show|reveal|significant|percent|%)/.test(
      folded
    );
  const hasConclusion =
    /(conclu|considerac|recomenda|contribu|implicac|suger|conclud|implication|recommend|therefore|assim)/.test(
      folded
    );

  const moves: AbstractAuditReport['moves'] = [
    {
      id: 'contexto',
      label: en ? 'Context & Objective' : 'Contexto e objetivo',
      detected: hasContextOrObj,
      hint: en
        ? '1–2 sentences stating the topic and main goal.'
        : '1–2 frases dizendo o problema e o que o trabalho procurou fazer.',
    },
    {
      id: 'metodo',
      label: en ? 'How it was done (Method)' : 'Como foi feito (Método)',
      detected: hasMethod,
      hint: en
        ? 'Name the approach, sample, or sources used.'
        : 'Indica o tipo de estudo, participantes ou fontes analisadas.',
    },
    {
      id: 'resultados',
      label: en ? 'Main Findings' : 'Principais resultados',
      detected: hasResults,
      hint: en
        ? 'Summarize the clearest discoveries without citing tables.'
        : 'Resume o que descobriste de mais concreto (sem citar tabelas).',
    },
    {
      id: 'conclusao',
      label: en ? 'Conclusion / Contribution' : 'Conclusão ou contributo',
      detected: hasConclusion,
      hint: en
        ? 'Close with the answer to the study and practical value.'
        : 'Fecha com a resposta principal e o valor prático do estudo.',
    },
  ];

  const moveHits = moves.filter((mv) => mv.detected).length;
  const wordOk = words >= targetMin && words <= targetMax;
  const totalChecks = 6; // 4 moves + length + keywords
  const doneChecks = moveHits + (wordOk ? 1 : 0) + (hasKeywords ? 1 : 0);

  return {
    hasSection: extracted.hasSection,
    sectionText: extracted.text,
    wordCount: words,
    targetMin,
    targetMax,
    hasKeywords,
    moves,
    readinessPct: Math.round((doneChecks / totalChecks) * 100),
  };
}

/**
 * Translates legacy academic connector group names into intuitive intention labels
 * so the right-click context menu asks "What do you want to do?" first.
 */
export function getConnectorIntentionGroups(
  groups: ConnectorGroup[],
  locale: UiLocale = 'pt'
): ConnectorIntentionGroup[] {
  const en = locale === 'en';
  const map: Record<string, { pt: string; en: string; hintPt: string; hintEn: string }> = {
    'causa-intro': {
      pt: 'Explicar motivo ou causa',
      en: 'Explain reason or cause',
      hintPt: 'Justificar uma afirmação',
      hintEn: 'Justify a claim',
    },
    'adicao-paragrafo': {
      pt: 'Acrescentar uma ideia',
      en: 'Add another idea',
      hintPt: 'Somar argumento ou continuar parágrafo',
      hintEn: 'Continue or add an argument',
    },
    'causa-conseq': {
      pt: 'Mostrar consequência',
      en: 'Show consequence',
      hintPt: 'Passar da causa para o efeito',
      hintEn: 'Move from cause to effect',
    },
    contraste: {
      pt: 'Contrastar ou opor',
      en: 'Contrast or oppose',
      hintPt: 'Apresentar ressalva ou outro lado',
      hintEn: 'Introduce a counterpoint',
    },
    'tempo-historico': {
      pt: 'Situar no tempo',
      en: 'Place in time',
      hintPt: 'Passado, evolução e atualidade',
      hintEn: 'Past, evolution, and present',
    },
    espaco: {
      pt: 'Comparar lugares ou lados',
      en: 'Compare places or sides',
      hintPt: 'Alternar perspetivas ou regiões',
      hintEn: 'Switch perspectives or areas',
    },
    exemplificacao: {
      pt: 'Dar exemplo ou esclarecer',
      en: 'Give an example or clarify',
      hintPt: 'Concretizar ou reformular uma ideia',
      hintEn: 'Illustrate or rephrase',
    },
    hierarquia: {
      pt: 'Ordenar ou dar ênfase',
      en: 'Order or emphasize',
      hintPt: 'Primeiro, segundo e destaque',
      hintEn: 'Sequence and highlight',
    },
    modalizacao: {
      pt: 'Atenuar e ponderar (cautela)',
      en: 'Hedge and soften claim',
      hintPt: 'Tom académico respeitoso e impessoal',
      hintEn: 'Measured academic tone',
    },
    condicao: {
      pt: 'Indicar condição ou hipótese',
      en: 'State a condition',
      hintPt: 'Depender de um requisito ou cenário',
      hintEn: 'Express a condition or scenario',
    },
    finalidade: {
      pt: 'Indicar objetivo ou finalidade',
      en: 'State purpose or goal',
      hintPt: 'Dizer para que serve uma ação',
      hintEn: 'Explain what something aims to do',
    },
    conclusao: {
      pt: 'Concluir e fechar raciocínio',
      en: 'Conclude and wrap up',
      hintPt: 'Síntese final ou fecho de secção',
      hintEn: 'Final synthesis or closing',
    },
  };

  return groups.map((group) => {
    const meta = map[group.id];
    return {
      id: group.id,
      intentionLabel: meta ? (en ? meta.en : meta.pt) : group.name.replace(/^\d+\.\s*/, ''),
      shortHint: meta ? (en ? meta.hintEn : meta.hintPt) : group.chapterHint || '',
      group,
    };
  });
}

/**
 * Computes which downstream stations deserve a gentle non-blocking "Rever" mark
 * when an upstream decision changes (e.g., Research Question or Objectives).
 */
export function resolveAffectedStationsForChange(
  changed: 'topic' | 'question' | 'objectives' | 'method'
): JourneyStationId[] {
  switch (changed) {
    case 'topic':
      return ['estacao-2', 'estacao-4'];
    case 'question':
      return ['estacao-2', 'estacao-4', 'estacao-5'];
    case 'objectives':
      return ['estacao-3', 'estacao-4', 'estacao-5'];
    case 'method':
      return ['estacao-4', 'estacao-5', 'estacao-6'];
  }
}

export const WEAK_OBJECTIVE_VERBS = [
  'compreender',
  'entender',
  'saber',
  'conhecer',
  'ver',
  'falar',
  'estudar sobre',
  'abordar sobre',
  'understand',
  'know',
  'learn about',
  'talk about',
  'see',
] as const;

export function findWeakObjectiveVerb(text: string): string | null {
  const normalized = fold(text).replace(/^[-•\d.)\s]+/, '');
  if (!normalized) return null;
  for (const verb of WEAK_OBJECTIVE_VERBS) {
    if (normalized === verb || normalized.startsWith(`${verb} `) || normalized.startsWith(`${verb},`)) {
      return verb;
    }
  }
  return null;
}

export function shouldShowFieldInstrument(methodology: string): boolean {
  return (
    methodology === 'survey' ||
    methodology === 'mista' ||
    methodology === 'estudo-de-caso' ||
    methodology === 'qualitativa'
  );
}

function escapeHtmlBasic(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildSchemeOutlineHintsHtml(params: {
  title: string;
  schemeTitle: string;
  structure: string[];
  locale: UiLocale;
}): { title: string; html: string } {
  const en = params.locale === 'en';
  const safeTitle = params.title.trim() || params.schemeTitle.trim() || (en ? 'Draft Outline' : 'Esqueleto do Trabalho');
  const labelPrefix = en ? 'What goes here:' : 'O que entra aqui:';

  const sections = (params.structure || [])
    .filter((line) => !/^\s*(t[ií]tulo|title)\s*:/i.test(line))
    .map((line, idx) => {
      const colonIdx = line.indexOf(':');
      const heading =
        colonIdx > 0
          ? line.slice(0, colonIdx).trim()
          : `${en ? 'Section' : 'Secção'} ${idx + 1}`;
      const hint = colonIdx > 0 ? line.slice(colonIdx + 1).trim() : line.trim();
      return `<h2>${escapeHtmlBasic(heading)}</h2>\n<p><em>${labelPrefix} ${escapeHtmlBasic(hint)}</em></p>`;
    });

  return {
    title: safeTitle,
    html: `<h1>${escapeHtmlBasic(safeTitle)}</h1>\n${sections.join('\n')}`,
  };
}

export function buildStudyGuideFromDoc(
  locale: UiLocale,
  compass: ProjectCompass,
  currentTitle: string,
  crossInsights: CrossInsight[],
  abstractAudit: AbstractAuditReport
): { studyCards: StudyCardItem[]; fragilePoints: string[] } {
  const en = locale === 'en';
  const studyCards: StudyCardItem[] = [
    {
      id: 'problema',
      title: en ? '1. Problem & Question' : '1. Problema e Pergunta',
      prompt: en
        ? 'Can you explain in 2 sentences what problem you studied and why it matters?'
        : 'Consegues explicar em 2 frases que problema estudaste e porque importa?',
      yourAnchor:
        compass.researchQuestion.trim() ||
        compass.problem.trim() ||
        (en ? 'Not yet filled in Station 1.' : 'Ainda por preencher na Estação 1.'),
      tip: en
        ? 'Start with the real-world pain point before naming your title.'
        : 'Começa pelo problema real do dia a dia antes de dizeres o título técnico.',
    },
    {
      id: 'objetivos',
      title: en ? '2. Objectives' : '2. Objetivos e Promessa',
      prompt: en
        ? 'Do you remember your main goal and how each specific goal leads to the next?'
        : 'Lembraste do objetivo geral e da ligação entre cada objetivo específico?',
      yourAnchor:
        compass.generalObjective.trim() ||
        (en ? 'Not yet filled in Station 2.' : 'Ainda por preencher na Estação 2.'),
      tip: en
        ? 'The jury almost always checks whether your conclusion fulfilled each objective.'
        : 'A banca quase sempre confirma se a conclusão cumpriu cada objetivo declarado.',
    },
    {
      id: 'metodo',
      title: en ? '3. Method Choices' : '3. Porque escolheste este Método',
      prompt: en
        ? 'Why was this approach better than another for answering your question?'
        : 'Porque escolheste este caminho (e não outro) para responder à pergunta?',
      yourAnchor:
        compass.methodSummary.trim() ||
        (en
          ? 'Summarize your sources, sample, and instrument in Station 3.'
          : 'Resume fontes, amostra e instrumento na Estação 3.'),
      tip: en
        ? 'Own your constraints calmly: state what was feasible within your deadline.'
        : 'Assume as limitações com calma: explica o que era realista no teu prazo.',
    },
    {
      id: 'resultados',
      title: en ? '4. Key Findings' : '4. Principais Descobertas',
      prompt: en
        ? 'Which 2 or 3 findings best answer your research question?'
        : 'Quais são as 2 ou 3 descobertas mais fortes que respondem à tua pergunta?',
      yourAnchor:
        abstractAudit.hasSection && abstractAudit.sectionText
          ? abstractAudit.sectionText.slice(0, 180) + (abstractAudit.sectionText.length > 180 ? '…' : '')
          : en
          ? `Main work: ${currentTitle || 'Untitled'}. Summarize your strongest evidence.`
          : `Trabalho: ${currentTitle || 'Sem título'}. Escreve o Resumo para fixares os achados.`,
      tip: en
        ? 'Pair every number or claim with its direct meaning for the topic.'
        : 'Sempre que citares um dado ou tendência, explica o que isso significa na prática.',
    },
    {
      id: 'limitacoes',
      title: en ? '5. Limits & Next Steps' : '5. Limitações e Conclusão',
      prompt: en
        ? 'If you had 6 more months, what would you improve or study next?'
        : 'Se tivesses mais 6 meses, o que melhorarias ou estudarias a seguir?',
      yourAnchor:
        compass.hypothesis.trim()
          ? (en ? `Check back against hypothesis: ${compass.hypothesis.trim()}` : `Retoma a hipótese: ${compass.hypothesis.trim()}`)
          : en
          ? 'Prepare 1 honest limitation and 1 concrete suggestion for future studies.'
          : 'Prepara 1 limitação honesta e 1 sugestão concreta para trabalhos futuros.',
      tip: en
        ? 'Admitting limitations proactively turns a jury attack into a sign of maturity.'
        : 'Reconhecer limitações por iniciativa própria transforma uma crítica numa demonstração de maturidade.',
    },
  ];

  const fragilePoints: string[] = [];
  for (const insight of crossInsights) {
    if (insight.priority === 'alta' || insight.priority === 'media') {
      fragilePoints.push(insight.title);
    }
    if (fragilePoints.length >= 4) break;
  }
  if (!compass.researchQuestion.trim()) {
    fragilePoints.push(
      en
        ? 'Research question is not clearly written down yet.'
        : 'A pergunta de partida ainda não está registada com clareza.'
    );
  }
  if (!compass.methodSummary.trim()) {
    fragilePoints.push(
      en
        ? 'Be ready to justify how you collected and analyzed your data.'
        : 'Prepara uma justificação clara de como recolheste e analisaste os dados.'
    );
  }

  return { studyCards, fragilePoints: fragilePoints.slice(0, 5) };
}

/**
 * Single orchestrator evaluating the full 7-Station Journey + Parallel Sources Trail
 * without blocking or duplicating any existing academic engine logic.
 */
export function evaluateJourneyState(input: EvaluateJourneyInput): JourneyStateSnapshot {
  const {
    locale,
    currentTitle,
    docHtml,
    headings,
    paragraphs,
    precedingHeading = '',
    precedingHeadingRole = null,
    projectConfig,
    citations,
    readingNotes,
    report,
    memorySnapshot,
    crossInsights,
    preDeliveryAudit,
    checkedChecklistCount,
    totalChecklistCount,
    wordCount,
    hasTopicStartChoice = false,
    reviewNoticeStations = [],
    rigorousEval = null,
  } = input;

  const en = locale === 'en';
  const compass = projectConfig.compass;
  const noticeSet = new Set<JourneyStationId>(reviewNoticeStations);

  const topicValidation = validateTopicSetup(compass.topicSetup || {}, projectConfig.mode, locale);
  const abstractAudit = evaluateAbstractAudit(docHtml, locale);
  const activeSectionKind = detectActiveSectionKind(precedingHeading, headings, precedingHeadingRole);
  const activeSectionLabel = getActiveSectionLabel(activeSectionKind, locale);

  // Check Station 0: Ponto de partida
  const s0Done =
    (Boolean(projectConfig.mode) ? 1 : 0) +
    (hasTopicStartChoice || Boolean(compass.topicSetup?.broadInterest?.trim() || currentTitle.trim()) ? 1 : 0);
  const s0Status: JourneyStationStatus = s0Done >= 2 ? 'done' : s0Done > 0 ? 'active' : 'todo';

  // Check Station 1: Tema, Título & Problema
  const hasTopic = Boolean(
    (compass.topicSetup?.delimitedTopic || '').trim() ||
      (compass.topicSetup?.broadInterest || '').trim() ||
      topicValidation.isReady
  );
  const hasProblem = Boolean(compass.problem.trim());
  const hasQuestion = Boolean(compass.researchQuestion.trim());
  const s1Done = (hasTopic ? 1 : 0) + (hasProblem ? 1 : 0) + (hasQuestion ? 1 : 0);
  const s1NeedsReview = noticeSet.has('estacao-1');
  const s1Status: JourneyStationStatus = s1NeedsReview
    ? 'review'
    : s1Done >= 3
    ? 'done'
    : s1Done > 0
    ? 'active'
    : 'todo';

  // Check Station 2: Objetivos & Hipótese
  const hasGeneralObj = Boolean(compass.generalObjective.trim());
  const hasSpecificObjs =
    compass.specificObjectives.filter((o) => (o.text || '').trim().length > 0).length >= 2;
  const hasMethodOrHyp =
    Boolean(compass.hypothesis.trim()) ||
    projectConfig.methodology === 'revisao-sistematica' ||
    projectConfig.methodology === 'revisao-escopo' ||
    projectConfig.methodology === 'revisao-narrativa' ||
    projectConfig.methodology === 'estudo-de-caso' ||
    projectConfig.methodology === 'teorica-ensaio';
  const s2Done = (hasGeneralObj ? 1 : 0) + (hasSpecificObjs ? 1 : 0) + (hasMethodOrHyp ? 1 : 0);
  const s2CrossAlert = crossInsights.some(
    (i) => i.priority === 'alta' && (i.id.includes('objective') || i.id.includes('question'))
  );
  const s2NeedsReview = noticeSet.has('estacao-2') || (s2Done > 0 && s2CrossAlert);
  const s2RigorousObjOk = rigorousEval
    ? (() => {
        const gObj = rigorousEval.allItems.find((i) => i.role === 'objetivo-geral');
        return !gObj || gObj.source === 'explicit-text' || gObj.score >= 50;
      })()
    : true;
  const s2Status: JourneyStationStatus = s2NeedsReview
    ? 'review'
    : s2Done >= 3 && s2RigorousObjOk
    ? 'done'
    : s2Done > 0
    ? 'active'
    : 'todo';

  // Check Station 3: Método & Esqueleto
  const hasMethod = Boolean(projectConfig.methodology);
  const hasMethodSummary = Boolean(compass.methodSummary.trim());
  const hasStructure = rigorousEval
    ? headings.length >= 3 && rigorousEval.missingRequiredSections.length === 0
    : headings.length >= 3;
  const s3Done = (hasMethod ? 1 : 0) + (hasMethodSummary ? 1 : 0) + (hasStructure ? 1 : 0);
  const s3NeedsReview = noticeSet.has('estacao-3');
  const s3Status: JourneyStationStatus = s3NeedsReview
    ? 'review'
    : s3Done >= 3
    ? 'done'
    : s3Done > 0
    ? 'active'
    : 'todo';

  // Parallel Trail: Leituras & Fontes
  const hasCitations = citations.length > 0;
  const hasNotes = readingNotes.length > 0;
  const pDone = (hasCitations ? 1 : 0) + (hasNotes ? 1 : 0);
  const parallelSources: JourneyStationSummary = {
    id: 'leituras',
    orderLabel: en ? 'Trail' : 'Trilho',
    shortTitle: en ? 'Sources' : 'Leituras',
    title: en ? 'Readings & Sources' : 'Leituras & Fontes',
    subtitle: en
      ? 'Open alongside any station to save authors, notes, and citations.'
      : 'Aberto em paralelo para guardar autores, notas e citações.',
    status: pDone >= 2 ? 'done' : pDone > 0 ? 'active' : 'todo',
    completionPct: Math.round((pDone / 2) * 100),
    doneItems: pDone,
    totalItems: 2,
    isParallel: true,
    nextActionLabel: en ? 'Add source or note' : 'Guardar fonte ou nota',
  };

  // Check Station 4: Escrita Guiada
  const sectionsTotal = Math.max(1, memorySnapshot.sections.length);
  const sectionsReady = memorySnapshot.sections.filter((s) => s.maturity === 'pronta').length;
  const hasRealDraft = wordCount >= 120 && paragraphs.length >= 2;
  const s4Pct = rigorousEval
    ? rigorousEval.manuscriptScore
    : hasRealDraft
    ? Math.max(20, Math.min(100, Math.round((sectionsReady / sectionsTotal) * 100)))
    : Math.min(15, Math.round((wordCount / 120) * 15));
  const s4NeedsReview = noticeSet.has('estacao-4');
  const s4Status: JourneyStationStatus = s4NeedsReview
    ? 'review'
    : s4Pct >= 75
    ? 'done'
    : wordCount > 25
    ? 'active'
    : 'todo';

  // Check Station 5: Costura & Qualidade (4 passes)
  const highCrossCount = crossInsights.filter((i) => i.priority === 'alta').length;
  const preBlockCount = preDeliveryAudit.leakedNoteCount + preDeliveryAudit.citationErrorCount;
  const coherenceOk = rigorousEval
    ? rigorousEval.coherenceScore >= 60 && highCrossCount === 0
    : wordCount >= 120 && highCrossCount === 0;
  const sourcesOk = citations.length > 0 && preBlockCount === 0;
  const clarityOk = wordCount >= 120 && report.issues.filter((i) => i.severity === 'error').length === 0;
  const normsOk =
    totalChecklistCount > 0 ? checkedChecklistCount / totalChecklistCount >= 0.7 : preBlockCount === 0;
  const s5Done =
    (coherenceOk ? 1 : 0) + (sourcesOk ? 1 : 0) + (clarityOk ? 1 : 0) + (normsOk ? 1 : 0);
  const s5NeedsReview = noticeSet.has('estacao-5') || (wordCount >= 120 && highCrossCount > 0);
  const s5Status: JourneyStationStatus = s5NeedsReview
    ? 'review'
    : s5Done >= 4
    ? 'done'
    : s5Done > 0
    ? 'active'
    : 'todo';

  // Check Station 6: Entrega & Defesa
  const hasAbstractReady = abstractAudit.hasSection && abstractAudit.readinessPct >= 60;
  const manuscriptReadyForDefense = rigorousEval ? rigorousEval.manuscriptScore >= 70 : true;
  const s6Done = (preDeliveryAudit.isClean ? 1 : 0) + (hasAbstractReady && manuscriptReadyForDefense ? 1 : 0);
  const s6NeedsReview = noticeSet.has('estacao-6');
  const s6Status: JourneyStationStatus = s6NeedsReview
    ? 'review'
    : s6Done >= 2
    ? 'done'
    : s6Done > 0
    ? 'active'
    : 'todo';

  const stations: JourneyStationSummary[] = [
    {
      id: 'estacao-0',
      orderLabel: '0',
      shortTitle: en ? 'Start' : 'Início',
      title: en ? 'Starting Point' : 'Ponto de Partida',
      subtitle: en
        ? 'Define what work you will submit and where you are starting from.'
        : 'Define o que vais entregar e de onde estás a partir.',
      status: s0Status,
      completionPct: Math.round((s0Done / 2) * 100),
      doneItems: s0Done,
      totalItems: 2,
      nextActionLabel: en ? 'Confirm work type' : 'Confirmar tipo de trabalho',
    },
    {
      id: 'estacao-1',
      orderLabel: '1',
      shortTitle: en ? 'Topic' : 'Tema',
      title: en ? 'Topic, Title & Problem' : 'Tema, Título & Problema',
      subtitle: en
        ? 'Turn a broad interest into a concrete, answerable question.'
        : 'Transforma uma ideia vaga numa pergunta clara e viável.',
      status: s1Status,
      completionPct: Math.round((s1Done / 3) * 100),
      doneItems: s1Done,
      totalItems: 3,
      reviewReason: s1NeedsReview
        ? en
          ? 'Review after your recent structural update.'
          : 'Rever após alteração recente no trabalho.'
        : undefined,
      nextActionLabel: en ? 'Narrow topic & question' : 'Definir tema e pergunta',
    },
    {
      id: 'estacao-2',
      orderLabel: '2',
      shortTitle: en ? 'Goals' : 'Objetivos',
      title: en ? 'Objectives & Hypothesis' : 'Objetivos & Hipótese',
      subtitle: en
        ? 'Clarify what you intend to achieve or test.'
        : 'Traduz a pergunta em passos concretos e alcançáveis.',
      status: s2Status,
      completionPct: Math.round((s2Done / 3) * 100),
      doneItems: s2Done,
      totalItems: 3,
      reviewReason: s2NeedsReview
        ? en
          ? 'Question changed — check if objectives still align.'
          : 'A pergunta mudou ou há alerta — confirma se os objetivos acompanham.'
        : undefined,
      nextActionLabel: en ? 'Set objectives' : 'Definir objetivos',
    },
    {
      id: 'estacao-3',
      orderLabel: '3',
      shortTitle: en ? 'Plan' : 'Estrutura',
      title: en ? 'Method & Chapter Plan' : 'Método & Esqueleto',
      subtitle: en
        ? 'Choose how to investigate and generate your chapters.'
        : 'Escolhe como investigar e gera os capítulos no editor.',
      status: s3Status,
      completionPct: Math.round((s3Done / 3) * 100),
      doneItems: s3Done,
      totalItems: 3,
      reviewReason: s3NeedsReview
        ? en
          ? 'Objectives changed — verify chapter plan.'
          : 'Objetivos alterados — verifica se o esqueleto cobre tudo.'
        : undefined,
      nextActionLabel: en ? 'Choose method & outline' : 'Escolher método e esqueleto',
    },
    {
      id: 'estacao-4',
      orderLabel: '4',
      shortTitle: en ? 'Write' : 'Escrita',
      title: en ? 'Guided Writing' : 'Escrita Guiada',
      subtitle: en
        ? 'Write section by section with specialists triggered by your cursor.'
        : 'Escreve capítulo a capítulo com apoios ativados pelo cursor.',
      status: s4Status,
      completionPct: s4Pct,
      doneItems: sectionsReady,
      totalItems: sectionsTotal,
      reviewReason: s4NeedsReview
        ? en
          ? 'Plan updated — revisit affected chapters.'
          : 'Plano atualizado — revê os capítulos afetados.'
        : undefined,
      nextActionLabel: en ? `Write ${activeSectionLabel}` : `Escrever ${activeSectionLabel}`,
    },
    {
      id: 'estacao-5',
      orderLabel: '5',
      shortTitle: en ? 'Quality' : 'Qualidade',
      title: en ? 'Cohesion & Quality' : 'Costura & Qualidade',
      subtitle: en
        ? 'Four short passes: coherence, sources, clarity, and standards.'
        : 'Quatro voltas curtas: coerência, fontes, clareza e normas.',
      status: s5Status,
      completionPct: Math.round((s5Done / 4) * 100),
      doneItems: s5Done,
      totalItems: 4,
      reviewReason: s5NeedsReview
        ? en
          ? `${highCrossCount || 1} consistency item(s) to check.`
          : `${highCrossCount || 1} ponto(s) de coerência por rever.`
        : undefined,
      nextActionLabel: en ? 'Run quality passes' : 'Rever nas 4 voltas',
    },
    {
      id: 'estacao-6',
      orderLabel: '6',
      shortTitle: en ? 'Defense' : 'Defesa',
      title: en ? 'Delivery & Defense' : 'Entrega & Defesa',
      subtitle: en
        ? 'Study your work, rehearse slides, and anticipate jury questions.'
        : 'Estuda o trabalho, ensaia slides e antecipa a banca.',
      status: s6Status,
      completionPct: Math.round((s6Done / 2) * 100),
      doneItems: s6Done,
      totalItems: 2,
      reviewReason: s6NeedsReview
        ? en
          ? 'Text changed — update your rehearsal notes.'
          : 'Texto alterado — atualiza o roteiro de apresentação.'
        : undefined,
      nextActionLabel: en ? 'Study & prepare defense' : 'Estudar e preparar defesa',
    },
  ];

  const overallPct = Math.round(
    stations.reduce((sum, st) => sum + st.completionPct, 0) / stations.length
  );

  // Pick single calm recommendation without shouting
  const firstReview = stations.find((st) => st.status === 'review');
  const firstIncomplete = stations.find((st) => st.status !== 'done') || stations[6];
  const recommendedStation = firstReview || firstIncomplete;

  const reviewNeededCount = stations.filter((st) => st.status === 'review').length;

  const { studyCards, fragilePoints } = buildStudyGuideFromDoc(
    locale,
    compass,
    currentTitle,
    crossInsights,
    abstractAudit
  );

  return {
    stations,
    parallelSources,
    overallPct,
    recommendedStationId: recommendedStation.id,
    singlePriority: {
      stationId: recommendedStation.id,
      headline: recommendedStation.reviewReason
        ? en
          ? `Worth reviewing: ${recommendedStation.title}`
          : `Vale rever: ${recommendedStation.title}`
        : recommendedStation.title,
      reason: recommendedStation.reviewReason || recommendedStation.subtitle,
      ctaLabel: recommendedStation.nextActionLabel,
    },
    activeSectionKind,
    activeSectionLabel,
    reviewNeededCount,
    abstractAudit,
    studyCards,
    fragilePoints,
  };
}
