import type {
  AcademicPhaseId,
  BrainstormCard,
  CslReference,
  OutlineNode,
  ProjectConfig,
  ReadingNoteCard,
  UiLocale,
  WorkModeId,
  WritingAnalysisReport,
} from '../types/editor';
import { detectActiveAcademicPhase } from './academicEngine';
import { extractCitedKeysFromHtml } from './citations';
import { getAcademicModeThresholds, isManuscriptSkeleton } from './modeThresholds';
import type { CalibratedStyleAlert, PreDeliveryAuditReport } from './onda1Audit';
import type {
  DismissedAlertReason,
  DismissedAlertRecord,
  ScopedProjectMemoryState,
  SectionMaturityLevel,
} from './assistantStorage';

export const SECTION_MATURITY_ORDER: SectionMaturityLevel[] = [
  'vazia',
  'rascunho',
  'com-fontes',
  'em-revisao',
  'pronta',
];

export function getSectionMaturityLabel(
  level: SectionMaturityLevel,
  locale: UiLocale = 'pt'
): string {
  const en = locale === 'en';
  switch (level) {
    case 'vazia':
      return en ? 'Empty' : 'Vazia';
    case 'rascunho':
      return en ? 'Draft' : 'Rascunho';
    case 'com-fontes':
      return en ? 'With sources' : 'Com fontes';
    case 'em-revisao':
      return en ? 'In review' : 'Em revisão';
    case 'pronta':
      return en ? 'Ready' : 'Pronta';
  }
}

export function getDismissReasonLabel(
  reason: DismissedAlertReason,
  locale: UiLocale = 'pt'
): string {
  const en = locale === 'en';
  return reason === 'resolvido'
    ? en
      ? 'Resolved'
      : 'Resolvido'
    : en
      ? 'Intentional'
      : 'Intencional';
}

/**
 * Normalizes a heading string into a stable scope-safe key so minor
 * numbering, punctuation, or casing edits do not orphan maturity overrides.
 */
export function normalizeSectionMemoryKey(headingText: string): string {
  const cleaned = (headingText || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^\s*\d+(?:\.\d+)*\s*[.)\-–—:]*\s*/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'sec-sem-titulo';
}

export type MemoryAlertSource = 'diagnostic' | 'calibrated' | 'shield' | 'insight';

export interface UnifiedMemoryAlert {
  id: string;
  source: MemoryAlertSource;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
  paragraphIndex?: number;
  dismissed: boolean;
  dismissReason?: DismissedAlertReason;
  dismissedAt?: number;
}

export interface SectionMemoryEntry {
  key: string;
  heading: string;
  level: number;
  outlineIndex: number | null;
  phaseId: AcademicPhaseId;
  wordCount: number;
  citationCount: number;
  alertCount: number;
  autoMaturity: SectionMaturityLevel;
  maturity: SectionMaturityLevel;
  isManualOverride: boolean;
}

export interface PlanningMemorySummary {
  hasTopic: boolean;
  hasProblem: boolean;
  hasQuestion: boolean;
  hasHypothesis: boolean;
  hasGeneralObjective: boolean;
  specificObjectivesCount: number;
  compassCompletedCount: number;
  compassTotalCount: number;
  brainstormCardsCount: number;
  twentyQAnsweredCount: number;
  phaseMovesCompletedCount: number;
  miniGuideChecksCompletedCount: number;
}

export interface SourcesMemorySummary {
  totalReferences: number;
  citedReferencesCount: number;
  orphanReferencesCount: number;
  readingNotesCount: number;
}

export interface ProjectMemorySnapshot {
  scopeKey: string;
  generatedAt: number;
  updatedAt: number;
  planning: PlanningMemorySummary;
  sections: SectionMemoryEntry[];
  sectionsReadyCount: number;
  sectionsTotalCount: number;
  sources: SourcesMemorySummary;
  alerts: UnifiedMemoryAlert[];
  activeAlerts: UnifiedMemoryAlert[];
  dismissedAlerts: UnifiedMemoryAlert[];
  activeErrorCount: number;
  activeWarningCount: number;
  activeShieldCount: number;
  dismissedCount: number;
  readinessLabel: string;
  lastManualDismissed: DismissedAlertRecord[];
}

export function buildMemoryAlertId(source: MemoryAlertSource, rawId: string): string {
  if (
    rawId.startsWith('diagnostic:') ||
    rawId.startsWith('calibrated:') ||
    rawId.startsWith('shield:') ||
    rawId.startsWith('insight:')
  ) {
    return rawId;
  }
  return `${source}:${rawId}`;
}

export function resolveDismissedRecord(
  id: string,
  dismissedFlags: Record<string, boolean>,
  dismissedMeta: Record<string, DismissedAlertRecord>,
  fallbackTitle: string
): DismissedAlertRecord | null {
  if (!dismissedFlags[id] && !dismissedMeta[id]) return null;
  if (dismissedMeta[id]) return dismissedMeta[id];
  return {
    id,
    reason: 'intencional',
    title: fallbackTitle,
    dismissedAt: 0,
  };
}

function stripTags(html: string): string {
  return (html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function countCitationsInSlice(sliceHtml: string): number {
  const citeTagHits = (sliceHtml.match(/data-cite-key=/gi) || []).length;
  const pandocHits = (sliceHtml.match(/\[@[A-Za-z0-9_:-]+/g) || []).length;
  const textHits = (stripTags(sliceHtml).match(/\([A-ZÀ-Ý][a-zà-ÿ]+(?:\s+et\s+al\.)?,\s*\d{4}[a-z]?\)/g) || []).length;
  return Math.max(citeTagHits + pandocHits, textHits);
}

function isReferencesHeading(heading: string): boolean {
  const folded = heading
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return /\b(referencias|bibliografia|references|works cited)\b/.test(folded);
}

export function classifySectionMaturity(params: {
  wordCount: number;
  citationCount: number;
  alertCount: number;
  isReferencesSection?: boolean;
  totalReferences?: number;
  modeId?: WorkModeId;
  phaseId?: AcademicPhaseId | null;
}): SectionMaturityLevel {
  if (params.isReferencesSection) {
    if ((params.totalReferences || 0) === 0 && params.wordCount < 5) return 'vazia';
    // With a mode specified, require rendered bibliography lines in the document body
    if (params.modeId && params.wordCount < 5) return 'rascunho';
    return params.alertCount > 0 ? 'em-revisao' : 'pronta';
  }
  const th = params.modeId ? getAcademicModeThresholds(params.modeId) : null;
  const minReadyWords = th
    ? params.phaseId
      ? th.minWordsByPhase[params.phaseId]
      : th.minChapterWordsDefault
    : 80;
  const minReadyCites = th
    ? params.phaseId
      ? th.minCitationsByPhase[params.phaseId]
      : th.minCitationsForReadyChapter
    : 1;
  if (params.wordCount < 15) return 'vazia';
  if (params.alertCount > 0 && params.wordCount >= 40) return 'em-revisao';
  if (
    params.wordCount >= minReadyWords &&
    params.citationCount >= minReadyCites &&
    params.alertCount === 0
  ) {
    return 'pronta';
  }
  if (params.citationCount > 0) return 'com-fontes';
  return 'rascunho';
}

interface SlicedHeadingSection {
  heading: string;
  level: number;
  explicitRole: string | null;
  bodyHtml: string;
  startParagraphIndex: number;
  endParagraphIndex: number;
}

function mapExplicitRoleToPhaseId(role: string | null): AcademicPhaseId | null {
  if (!role) return null;
  switch (role) {
    case 'introducao':
    case 'sec-problema':
    case 'sec-objetivos':
    case 'sec-hipotese':
    case 'sec-justificativa':
      return 'introducao';
    case 'referencial':
      return 'referencial';
    case 'metodologia':
    case 'cronograma':
    case 'orcamento':
      return 'metodologia';
    case 'resultados':
    case 'resultados-discussao':
      return 'resultados';
    case 'discussao':
      return 'discussao';
    case 'conclusao':
    case 'consideracoes-finais':
      return 'conclusao';
    default:
      return null;
  }
}

function sliceDocumentSections(docHtml: string): SlicedHeadingSection[] {
  const html = docHtml || '';
  if (!html.trim()) return [];

  const headingRegex = /<h([1-6])([^>]*)>([\s\S]*?)<\/h\1>/gi;
  const matches: { index: number; endIndex: number; level: number; text: string; explicitRole: string | null }[] = [];
  let match: RegExpExecArray | null;
  while ((match = headingRegex.exec(html)) !== null) {
    const text = stripTags(match[3]);
    if (!text) continue;
    const roleMatch = /data-semantic-role\s*=\s*["']([^"']+)["']/i.exec(match[2] || '');
    matches.push({
      index: match.index,
      endIndex: match.index + match[0].length,
      level: Number(match[1]) || 1,
      text,
      explicitRole: roleMatch ? roleMatch[1].trim().toLowerCase() : null,
    });
  }

  if (matches.length === 0) return [];

  // Map paragraph tags across the whole HTML so paragraph-scoped alerts can roll up into sections
  let cumulativeParagraphs = 0;
  const sections: SlicedHeadingSection[] = [];
  for (let i = 0; i < matches.length; i += 1) {
    const start = matches[i].endIndex;
    const end = i + 1 < matches.length ? matches[i + 1].index : html.length;
    const bodyHtml = html.slice(start, end);
    const pCount = (bodyHtml.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || []).length;
    const startParagraphIndex = cumulativeParagraphs;
    const endParagraphIndex = cumulativeParagraphs + Math.max(0, pCount - 1);
    cumulativeParagraphs += pCount;

    sections.push({
      heading: matches[i].text,
      level: matches[i].level,
      explicitRole: matches[i].explicitRole,
      bodyHtml,
      startParagraphIndex,
      endParagraphIndex: pCount === 0 ? -1 : endParagraphIndex,
    });
  }
  return sections;
}

export interface BuildProjectMemoryInput {
  scopeKey: string;
  projectConfig: ProjectConfig;
  docHtml: string;
  outline?: OutlineNode[];
  citations?: CslReference[];
  readingNotes?: ReadingNoteCard[];
  brainstormCards?: BrainstormCard[];
  twentyQAnsweredCount?: number;
  phaseMoves?: Record<string, boolean>;
  miniGuideChecks?: Record<string, boolean>;
  report?: WritingAnalysisReport;
  calibratedAlerts?: CalibratedStyleAlert[];
  preDeliveryReport?: PreDeliveryAuditReport;
  dismissedFlags?: Record<string, boolean>;
  memoryState?: ScopedProjectMemoryState;
  locale?: UiLocale;
  now?: number;
}

export function buildProjectMemorySnapshot(
  input: BuildProjectMemoryInput
): ProjectMemorySnapshot {
  const locale: UiLocale = input.locale || input.projectConfig.uiLocale || 'pt';
  const en = locale === 'en';
  const now = input.now ?? Date.now();
  const compass = input.projectConfig.compass;
  const citations = input.citations || [];
  const readingNotes = input.readingNotes || [];
  const brainstormCards = input.brainstormCards || [];
  const phaseMoves = input.phaseMoves || {};
  const miniGuideChecks = input.miniGuideChecks || {};
  const dismissedFlags = input.dismissedFlags || {};
  const memoryState: ScopedProjectMemoryState = input.memoryState || {
    dismissedMeta: {},
    sectionMaturityOverrides: {},
    updatedAt: 0,
  };

  // 1. Collect unified alerts from diagnostics, calibrated style checks, and pre-delivery shield
  const alerts: UnifiedMemoryAlert[] = [];
  const seenIds = new Set<string>();

  const pushAlert = (entry: Omit<UnifiedMemoryAlert, 'dismissed' | 'dismissReason' | 'dismissedAt'>) => {
    if (seenIds.has(entry.id)) return;
    seenIds.add(entry.id);
    // Support both raw id (legacy calibrated alerts) and prefixed id
    const rawWithoutPrefix = entry.id.replace(/^(diagnostic|calibrated|shield|insight):/, '');
    const record =
      resolveDismissedRecord(entry.id, dismissedFlags, memoryState.dismissedMeta, entry.title) ||
      resolveDismissedRecord(rawWithoutPrefix, dismissedFlags, memoryState.dismissedMeta, entry.title);
    alerts.push({
      ...entry,
      dismissed: Boolean(record),
      dismissReason: record?.reason,
      dismissedAt: record?.dismissedAt,
    });
  };

  if (input.report?.issues) {
    for (const issue of input.report.issues) {
      if (issue.severity === 'ok') continue;
      pushAlert({
        id: buildMemoryAlertId('diagnostic', issue.id),
        source: 'diagnostic',
        severity: issue.severity,
        title: issue.title,
        detail: issue.detail,
        paragraphIndex: issue.paragraphIndex,
      });
    }
  }

  if (input.calibratedAlerts) {
    for (const cal of input.calibratedAlerts) {
      pushAlert({
        id: buildMemoryAlertId('calibrated', cal.id),
        source: 'calibrated',
        severity: cal.severity === 'warning' ? 'warning' : 'info',
        title: cal.title,
        detail: cal.detail,
        paragraphIndex: cal.paragraphIndex,
      });
    }
  }

  if (input.preDeliveryReport?.issues) {
    for (const sh of input.preDeliveryReport.issues) {
      pushAlert({
        id: buildMemoryAlertId('shield', sh.id),
        source: 'shield',
        severity: sh.severity,
        title: sh.title,
        detail: sh.detail,
        paragraphIndex: sh.paragraphIndex,
      });
    }
  }

  // Also include previously dismissed alerts that are no longer emitted right now
  for (const rec of Object.values(memoryState.dismissedMeta)) {
    if (seenIds.has(rec.id)) continue;
    const rawWithoutPrefix = rec.id.replace(/^(diagnostic|calibrated|shield|insight):/, '');
    if (
      seenIds.has(`calibrated:${rawWithoutPrefix}`) ||
      seenIds.has(`diagnostic:${rawWithoutPrefix}`) ||
      seenIds.has(`shield:${rawWithoutPrefix}`) ||
      seenIds.has(`insight:${rawWithoutPrefix}`)
    ) {
      continue;
    }
    const source: MemoryAlertSource = rec.id.startsWith('shield:')
      ? 'shield'
      : rec.id.startsWith('diagnostic:')
        ? 'diagnostic'
        : rec.id.startsWith('insight:')
          ? 'insight'
          : 'calibrated';
    alerts.push({
      id: rec.id,
      source,
      severity: 'info',
      title: rec.title,
      detail: '',
      dismissed: true,
      dismissReason: rec.reason,
      dismissedAt: rec.dismissedAt,
    });
  }

  const activeAlerts = alerts.filter((a) => !a.dismissed);
  const dismissedAlertsList = alerts.filter((a) => a.dismissed);

  // 2. Build section maturity map from actual document structure
  const slicedSections = sliceDocumentSections(input.docHtml);
  const allHeadingTexts = slicedSections.map((s) => s.heading);
  const outlineHeadings = (input.outline || []).filter((n) => n.kind === 'heading');
  const seenKeys = new Map<string, number>();

  const sections: SectionMemoryEntry[] = slicedSections.map((sec, idx) => {
    const baseKey = normalizeSectionMemoryKey(sec.heading);
    const count = (seenKeys.get(baseKey) || 0) + 1;
    seenKeys.set(baseKey, count);
    const key = count === 1 ? baseKey : `${baseKey}-${count}`;

    const wordCount = countWords(stripTags(sec.bodyHtml));
    const citationCount = countCitationsInSlice(sec.bodyHtml);
    const alertCount =
      sec.endParagraphIndex >= sec.startParagraphIndex
        ? activeAlerts.filter(
            (a) =>
              typeof a.paragraphIndex === 'number' &&
              a.paragraphIndex >= sec.startParagraphIndex &&
              a.paragraphIndex <= sec.endParagraphIndex
          ).length
        : 0;

    const explicitPhase = mapExplicitRoleToPhaseId(sec.explicitRole);
    const phaseId = explicitPhase || detectActiveAcademicPhase(sec.heading, allHeadingTexts);
    const autoMaturity = classifySectionMaturity({
      wordCount,
      citationCount,
      alertCount,
      isReferencesSection:
        sec.explicitRole === 'referencias' || isReferencesHeading(sec.heading),
      totalReferences: citations.length,
      modeId: input.projectConfig.mode,
      phaseId,
    });

    const override = memoryState.sectionMaturityOverrides[key];
    const outlineMatch =
      outlineHeadings[idx] ||
      outlineHeadings.find((n) => normalizeSectionMemoryKey(n.text) === baseKey);

    return {
      key,
      heading: sec.heading,
      level: sec.level,
      outlineIndex: outlineMatch ? outlineMatch.indexInParent : null,
      phaseId,
      wordCount,
      citationCount,
      alertCount,
      autoMaturity,
      maturity: override || autoMaturity,
      isManualOverride: Boolean(override),
    };
  });

  // 3. Planning summary
  const hasTopic = Boolean(
    (compass?.topicSetup?.delimitedTopic || '').trim() ||
      (compass?.topicSetup?.scopeWhat || '').trim()
  );
  const hasProblem = Boolean(compass?.problem?.trim());
  const hasQuestion = Boolean(compass?.researchQuestion?.trim());
  const hasHypothesis = Boolean(compass?.hypothesis?.trim());
  const hasGeneralObjective = Boolean(compass?.generalObjective?.trim());
  const specificObjectivesCount = Array.isArray(compass?.specificObjectives)
    ? compass.specificObjectives.length
    : 0;
  const compassCompletedCount = [
    hasTopic,
    hasProblem,
    hasQuestion,
    hasHypothesis,
    hasGeneralObjective && specificObjectivesCount > 0,
  ].filter(Boolean).length;

  // 4. Sources summary
  const citedKeysSet = new Set(extractCitedKeysFromHtml(input.docHtml || ''));
  const citedReferencesCount = citations.filter((ref) => citedKeysSet.has(ref.citeKey)).length;
  const orphanReferencesCount = Math.max(0, citations.length - citedReferencesCount);

  const sectionsReadyCount = sections.filter((s) => s.maturity === 'pronta').length;
  const activeErrorCount = activeAlerts.filter((a) => a.severity === 'error').length;
  const activeWarningCount = activeAlerts.filter((a) => a.severity === 'warning').length;
  const activeShieldCount = activeAlerts.filter((a) => a.source === 'shield').length;

  const totalBodyWords = sections
    .filter((s) => !isReferencesHeading(s.heading))
    .reduce((acc, s) => acc + s.wordCount, 0);
  const modeThresholds = getAcademicModeThresholds(input.projectConfig.mode);
  const skeletonStage =
    modeThresholds.isLongAcademic &&
    sections.length > 0 &&
    isManuscriptSkeleton(totalBodyWords, input.projectConfig.mode);
  const readinessLabel =
    sections.length === 0
      ? en
        ? 'Planning'
        : 'Planeamento'
      : skeletonStage
        ? en
          ? 'Early skeleton'
          : 'Esqueleto inicial'
        : sectionsReadyCount === sections.length && activeErrorCount === 0
          ? en
            ? 'Ready to polish'
            : 'Pronto para fecho'
          : activeErrorCount > 0
            ? en
              ? 'Needs attention'
              : 'Com pendências'
            : en
              ? 'In progress'
              : 'Em curso';

  const lastManualDismissed = Object.values(memoryState.dismissedMeta).sort(
    (a, b) => (b.dismissedAt || 0) - (a.dismissedAt || 0)
  );

  return {
    scopeKey: input.scopeKey,
    generatedAt: now,
    updatedAt: memoryState.updatedAt || now,
    planning: {
      hasTopic,
      hasProblem,
      hasQuestion,
      hasHypothesis,
      hasGeneralObjective,
      specificObjectivesCount,
      compassCompletedCount,
      compassTotalCount: 5,
      brainstormCardsCount: brainstormCards.length,
      twentyQAnsweredCount: input.twentyQAnsweredCount || 0,
      phaseMovesCompletedCount: Object.values(phaseMoves).filter(Boolean).length,
      miniGuideChecksCompletedCount: Object.values(miniGuideChecks).filter(Boolean).length,
    },
    sections,
    sectionsReadyCount,
    sectionsTotalCount: sections.length,
    sources: {
      totalReferences: citations.length,
      citedReferencesCount,
      orphanReferencesCount,
      readingNotesCount: readingNotes.length,
    },
    alerts,
    activeAlerts,
    dismissedAlerts: dismissedAlertsList,
    activeErrorCount,
    activeWarningCount,
    activeShieldCount,
    dismissedCount: dismissedAlertsList.length,
    readinessLabel,
    lastManualDismissed,
  };
}
