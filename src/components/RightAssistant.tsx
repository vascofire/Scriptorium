import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AssistantExperienceLevel,
  BrainstormCard,
  BrainstormCategory,
  ChecklistSectionLinkMap,
  CitationStylePreset,
  CslReference,
  InstitutionProfile,
  OutlineNode,
  ParagraphCoachReport,
  ProjectConfig,
  ReadingNoteCard,
  TwentyQTargetId,
  WritingAnalysisReport,
  WritingStyleId,
} from '../types/editor';
import {
  loadAssistantExperienceLevel,
  loadScopedBrainstorm,
  loadScopedDismissedAlerts,
  loadScopedPredatoryChecks,
  loadScopedProjectMemory,
  loadScopedSessionContinuity,
  loadScopedTwentyQ,
  saveAssistantExperienceLevel,
  saveScopedDismissedAlerts,
  saveScopedPredatoryChecks,
  saveScopedProjectMemory,
  saveScopedSessionContinuity,
  type DismissedAlertReason,
  type ScopedProjectMemoryState,
  type ScopedSessionContinuityState,
  type SectionMaturityLevel,
  type SessionActionEntry,
  type SessionCheckpoint,
} from '../utils/assistantStorage';
import { buildProjectMemorySnapshot } from '../utils/projectMemory';
import { evaluateCrossReasoning, type CrossInsight } from '../utils/crossReasoning';
import { evaluateMentorNextStep } from '../utils/mentorEngine';
import {
  appendSessionAction,
  buildSessionResumeSummary,
  type SessionResumeSummary,
} from '../utils/sessionContinuity';
import { runPreDeliveryAudit } from '../utils/onda1Audit';
import {
  evaluateJourneyState,
  resolveAffectedStationsForChange,
  type JourneyStationId,
} from '../utils/journeyEngine';
import { useUiLocale } from '../contexts/UiLocaleContext';
import type { CitationsSubTab } from './assistant/CitationsNotesPanel';
import { ProjectMemoryCard } from './assistant/ProjectMemoryCard';
import { SessionResumeBanner } from './assistant/SessionResumeBanner';
import { JourneyHeaderMap } from './assistant/journey/JourneyHeaderMap';
import { Station0Start, type StartChoiceId } from './assistant/journey/Station0Start';
import { Station1Discovery } from './assistant/journey/Station1Discovery';
import { Station2Direction } from './assistant/journey/Station2Direction';
import { Station3PlanStructure } from './assistant/journey/Station3PlanStructure';
import { Station4Drafting } from './assistant/journey/Station4Drafting';
import { Station5Quality } from './assistant/journey/Station5Quality';
import { Station6Defense } from './assistant/journey/Station6Defense';
import { ParallelSourcesRail } from './assistant/journey/ParallelSourcesRail';

export type AssistantTab = 'planejar' | 'live' | 'citacoes' | 'revisao';
export type PlanningSubTab = 'fases' | 'bussola' | 'ideias' | '20q' | 'esquemas';
export type LiveSubTab = 'coach' | 'argumentar' | 'conectivos';
export type ReviewSubTab = 'revisao' | 'guia';

const FLOAT_WIN_STORAGE_KEY = 'scriptorium-assistant-float-v1';

interface FloatingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function getDefaultFloatingRect(): FloatingRect {
  if (typeof window === 'undefined') {
    return { x: 260, y: 84, width: 760, height: 560 };
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.max(440, Math.min(820, Math.round(vw * 0.56)));
  const height = Math.max(380, Math.min(680, Math.round(vh - 140)));
  const x = Math.max(16, vw - width - 24);
  const y = Math.max(56, Math.round((vh - height) / 2));
  return { x, y, width, height };
}

function clampFloatingRect(rect: FloatingRect): FloatingRect {
  if (typeof window === 'undefined') return rect;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.max(380, Math.min(vw - 24, rect.width));
  const height = Math.max(320, Math.min(vh - 64, rect.height));
  const x = Math.max(12, Math.min(vw - width - 12, rect.x));
  const y = Math.max(44, Math.min(vh - 56, rect.y));
  return { x, y, width, height };
}

export interface RightAssistantProps {
  scopeKey?: string;
  width: number;
  expanded?: boolean;
  onToggleExpanded?: () => void;
  onCloseFloating?: () => void;
  activeTab: AssistantTab;
  onTabChange: (t: AssistantTab) => void;
  planningSubTab: PlanningSubTab;
  onPlanningSubTabChange: (s: PlanningSubTab) => void;
  liveSubTab: LiveSubTab;
  onLiveSubTabChange: (s: LiveSubTab) => void;
  reviewSubTab: ReviewSubTab;
  onReviewSubTabChange: (s: ReviewSubTab) => void;
  citationsSubTab?: CitationsSubTab;
  onCitationsSubTabChange?: (s: CitationsSubTab) => void;
  currentTitle: string;
  docHtml: string;
  headings: string[];
  paragraphs: string[];
  precedingHeading?: string;
  activeParagraphText: string;
  outline: OutlineNode[];
  projectConfig: ProjectConfig;
  activeProfile: InstitutionProfile;
  citations: CslReference[];
  readingNotes: ReadingNoteCard[];
  checkedChecklistIds: Record<string, boolean>;
  checklistSectionLinks: ChecklistSectionLinkMap;
  report: WritingAnalysisReport;
  paragraphCoach: ParagraphCoachReport;
  activeStyleId: WritingStyleId;
  onStyleChange: (styleId: WritingStyleId) => void;
  onChangeProjectConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onUpdateDocumentTitle?: (title: string) => void;
  onJumpToParagraph: (paragraphIndex: number) => void;
  onJumpToOutlineIndex: (indexInParent: number) => void;
  onApplyQuickFix: (find: string, replace: string) => void;
  onInsertConnector: (term: string) => void;
  onInsertHtml: (html: string) => void;
  onApplySchemeHtml: (title: string, html: string) => void;
  onApplyTwentyQTarget: (targetId: TwentyQTargetId, mode: 'style' | 'draft') => void;
  onOpenCitationModal: () => void;
  onOpenCitationRulesModal?: () => void;
  onOpenInstrumentStudio?: () => void;
  onOpenConnectorsModal?: () => void;
  allCitationStyles?: CitationStylePreset[];
  citationRulesRevision?: number;
  onInsertCitation: (params: {
    ref: CslReference;
    mode: 'parenthetical' | 'narrative';
    locator?: string;
  }) => void;
  onUpdateCitation?: (ref: CslReference) => void;
  onEditCitation?: (ref: CslReference) => void;
  onDeleteCitation?: (id: string) => void;
  onDeduplicateCitations?: () => void;
  currentWordCount?: number;
  onAddReadingNote: (note: ReadingNoteCard) => void;
  onUpdateReadingNote?: (note: ReadingNoteCard) => void;
  onLinkReadingNotes?: (sourceId: string, targetId: string) => void;
  onUnlinkReadingNotes?: (sourceId: string, targetId: string) => void;
  onDeleteReadingNote: (id: string) => void;
  onToggleChecklistItem: (id: string) => void;
  onSetChecklistSectionLink: (itemId: string, headingText: string) => void;
  onBulkSetChecklistLinks: (nextMap: ChecklistSectionLinkMap) => void;
  onInsertPrismaDiagram: (caption: string, svgDataUrl: string) => void;
  hasEvolutionBackup?: boolean;
  onOpenEvolveModal?: () => void;
  onRestoreOriginalProposal?: () => void;
}

function mapLegacyTabToStation(
  activeTab: AssistantTab,
  planningSubTab: PlanningSubTab,
  reviewSubTab: ReviewSubTab
): JourneyStationId {
  if (activeTab === 'citacoes') return 'leituras';
  if (activeTab === 'live') return 'estacao-4';
  if (activeTab === 'revisao') {
    return reviewSubTab === 'guia' ? 'estacao-6' : 'estacao-5';
  }
  // planejar
  if (planningSubTab === 'bussola') return 'estacao-2';
  if (planningSubTab === 'esquemas') return 'estacao-3';
  if (planningSubTab === 'ideias' || planningSubTab === '20q') return 'estacao-1';
  return 'estacao-0';
}

function mapInsightToStation(insight: CrossInsight): JourneyStationId {
  const { target } = insight;
  if (target.tab === 'citacoes') return 'leituras';
  if (target.tab === 'live') return 'estacao-4';
  if (target.tab === 'revisao') {
    return target.reviewSub === 'guia' || target.jurySub === 'banca'
      ? 'estacao-6'
      : 'estacao-5';
  }
  if (target.planningSub === 'bussola') {
    return target.focusField === 'objective' || target.focusField === 'hypothesis'
      ? 'estacao-2'
      : 'estacao-1';
  }
  if (target.planningSub === 'esquemas') return 'estacao-3';
  if (target.planningSub === 'ideias' || target.planningSub === '20q') return 'estacao-1';
  return 'estacao-0';
}

function mapMentorStageToStation(stage: string): JourneyStationId {
  switch (stage) {
    case 'descoberta':
    case 'tema':
    case 'pergunta':
      return 'estacao-1';
    case 'objetivos':
    case 'hipotese':
      return 'estacao-2';
    case 'metodo':
    case 'esqueleto':
    case 'estrutura':
      return 'estacao-3';
    case 'redacao':
      return 'estacao-4';
    case 'revisao':
      return 'estacao-5';
    case 'defesa':
    case 'entrega':
      return 'estacao-6';
    default:
      return 'estacao-4';
  }
}

export const RightAssistant: React.FC<RightAssistantProps> = ({
  scopeKey = 'standalone',
  width,
  expanded = false,
  onToggleExpanded,
  onCloseFloating,
  activeTab,
  planningSubTab,
  reviewSubTab,
  citationsSubTab = 'bib',
  onCitationsSubTabChange,
  currentTitle,
  docHtml,
  headings,
  paragraphs,
  precedingHeading = '',
  activeParagraphText,
  outline,
  projectConfig,
  activeProfile,
  citations,
  readingNotes,
  checkedChecklistIds,
  checklistSectionLinks,
  report,
  activeStyleId,
  onStyleChange,
  onChangeProjectConfig,
  onUpdateDocumentTitle,
  onJumpToParagraph,
  onJumpToOutlineIndex,
  onApplyQuickFix,
  onInsertConnector,
  onInsertHtml,
  onApplySchemeHtml,
  onApplyTwentyQTarget,
  onOpenCitationModal,
  onOpenCitationRulesModal,
  onOpenInstrumentStudio,
  onOpenConnectorsModal,
  allCitationStyles,
  citationRulesRevision,
  onInsertCitation,
  onUpdateCitation,
  onEditCitation,
  onDeleteCitation,
  onDeduplicateCitations,
  currentWordCount = 0,
  onAddReadingNote,
  onUpdateReadingNote,
  onLinkReadingNotes,
  onUnlinkReadingNotes,
  onDeleteReadingNote,
  onToggleChecklistItem,
  onSetChecklistSectionLink,
  onBulkSetChecklistLinks,
  onInsertPrismaDiagram,
  hasEvolutionBackup,
  onOpenEvolveModal,
  onRestoreOriginalProposal,
}) => {
  const { uiLocale, pick } = useUiLocale();

  const [experienceLevel, setExperienceLevel] = useState<AssistantExperienceLevel>(
    () => loadAssistantExperienceLevel() || 'iniciante'
  );
  const [activeStationId, setActiveStationId] = useState<JourneyStationId>(() =>
    mapLegacyTabToStation(activeTab, planningSubTab, reviewSubTab)
  );
  const [lastNonParallelStation, setLastNonParallelStation] = useState<JourneyStationId>('estacao-0');
  const [startChoice, setStartChoice] = useState<StartChoiceId | null>(null);
  const [reviewNotices, setReviewNotices] = useState<JourneyStationId[]>([]);
  const [localCitationsSub, setLocalCitationsSub] = useState<CitationsSubTab>(citationsSubTab);
  const [preselectedSchemeId, setPreselectedSchemeId] = useState<string | null>(null);
  const [brainstormJumpRequest, setBrainstormJumpRequest] = useState<{
    category: BrainstormCategory;
    starter: string;
    signal: number;
  } | null>(null);

  // Scoped unified assistant memory & quality checks
  const [predatoryChecks, setPredatoryChecks] = useState<Record<string, boolean>>(() =>
    loadScopedPredatoryChecks(scopeKey)
  );
  const [dismissedAlerts, setDismissedAlerts] = useState<Record<string, boolean>>(() =>
    loadScopedDismissedAlerts(scopeKey)
  );
  const [memoryState, setMemoryState] = useState<ScopedProjectMemoryState>(() =>
    loadScopedProjectMemory(scopeKey)
  );
  const [brainstormCards, setBrainstormCards] = useState<BrainstormCard[]>(() =>
    loadScopedBrainstorm(scopeKey).cards
  );
  const [twentyQAnsweredCount, setTwentyQAnsweredCount] = useState<number>(() =>
    Object.keys(loadScopedTwentyQ(scopeKey).answers).length
  );
  const [sessionState, setSessionState] = useState<ScopedSessionContinuityState>(() =>
    loadScopedSessionContinuity(scopeKey)
  );
  const previousCheckpointRef = useRef<SessionCheckpoint | null>(
    sessionState.lastCheckpoint
  );
  const [resumeDismissed, setResumeDismissed] = useState(false);

  // Reload all scoped stores when switching documents
  const prevScopeRef = useRef(scopeKey);
  useEffect(() => {
    if (prevScopeRef.current === scopeKey) return;
    prevScopeRef.current = scopeKey;
    setPredatoryChecks(loadScopedPredatoryChecks(scopeKey));
    setDismissedAlerts(loadScopedDismissedAlerts(scopeKey));
    setMemoryState(loadScopedProjectMemory(scopeKey));
    setBrainstormCards(loadScopedBrainstorm(scopeKey).cards);
    setTwentyQAnsweredCount(Object.keys(loadScopedTwentyQ(scopeKey).answers).length);
    const loadedSession = loadScopedSessionContinuity(scopeKey);
    previousCheckpointRef.current = loadedSession.lastCheckpoint;
    setSessionState(loadedSession);
    setResumeDismissed(false);
    setPreselectedSchemeId(null);
    setBrainstormJumpRequest(null);
  }, [scopeKey]);

  // Floating window rect & drag
  const [floatRect, setFloatRect] = useState<FloatingRect>(() => {
    try {
      const raw = localStorage.getItem(FLOAT_WIN_STORAGE_KEY);
      if (raw) return clampFloatingRect(JSON.parse(raw) as FloatingRect);
    } catch {
      // ignore storage errors
    }
    return getDefaultFloatingRect();
  });
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    if (!expanded) return;
    try {
      localStorage.setItem(FLOAT_WIN_STORAGE_KEY, JSON.stringify(floatRect));
    } catch {
      // ignore storage errors
    }
  }, [expanded, floatRect]);

  // Keep station synced when TopBar/context menu triggers a legacy tab change
  const prevLegacySigRef = useRef(`${activeTab}:${planningSubTab}:${reviewSubTab}`);
  useEffect(() => {
    const sig = `${activeTab}:${planningSubTab}:${reviewSubTab}`;
    if (prevLegacySigRef.current !== sig) {
      prevLegacySigRef.current = sig;
      const mapped = mapLegacyTabToStation(activeTab, planningSubTab, reviewSubTab);
      setActiveStationId(mapped);
      if (mapped !== 'leituras') setLastNonParallelStation(mapped);
    }
  }, [activeTab, planningSubTab, reviewSubTab]);

  useEffect(() => {
    setLocalCitationsSub(citationsSubTab);
  }, [citationsSubTab]);

  const handleSelectStation = (id: JourneyStationId) => {
    if (activeStationId !== 'leituras' && id === 'leituras') {
      setLastNonParallelStation(activeStationId);
    } else if (id !== 'leituras') {
      setLastNonParallelStation(id);
    }
    setActiveStationId(id);
  };

  const handleExperienceChange = (level: AssistantExperienceLevel) => {
    setExperienceLevel(level);
    saveAssistantExperienceLevel(level);
  };

  const handleUpstreamChange = (changed: 'topic' | 'question' | 'objectives' | 'method') => {
    const affected = resolveAffectedStationsForChange(changed);
    setReviewNotices((prev) => Array.from(new Set([...prev, ...affected])));
  };

  const dismissStationReview = (id: JourneyStationId) => {
    setReviewNotices((prev) => prev.filter((item) => item !== id));
  };

  const recordSessionAction = (
    entry: Omit<SessionActionEntry, 'id' | 'timestamp'>
  ) => {
    setSessionState((prev) => {
      const next: ScopedSessionContinuityState = {
        ...prev,
        recentActions: appendSessionAction(prev.recentActions, entry),
      };
      saveScopedSessionContinuity(scopeKey, next);
      return next;
    });
  };

  const handleTogglePredatoryCheck = (id: string) => {
    setPredatoryChecks((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      saveScopedPredatoryChecks(scopeKey, next);
      return next;
    });
  };

  const handleDismissAlert = (
    id: string,
    reason: DismissedAlertReason = 'intencional',
    title?: string
  ) => {
    setDismissedAlerts((prev) => {
      const next = { ...prev, [id]: true };
      saveScopedDismissedAlerts(scopeKey, next);
      return next;
    });
    const label = title || id;
    setMemoryState((prev) => {
      const next: ScopedProjectMemoryState = {
        ...prev,
        dismissedMeta: {
          ...prev.dismissedMeta,
          [id]: { id, reason, title: label, dismissedAt: Date.now() },
        },
        updatedAt: Date.now(),
      };
      saveScopedProjectMemory(scopeKey, next);
      return next;
    });
    recordSessionAction({
      kind: 'alert-dismissed',
      label,
      sectionHeading: precedingHeading || undefined,
    });
  };

  const handleRestoreAlert = (alertId: string) => {
    const label = memoryState.dismissedMeta[alertId]?.title || alertId;
    setDismissedAlerts((prev) => {
      const next = { ...prev };
      delete next[alertId];
      saveScopedDismissedAlerts(scopeKey, next);
      return next;
    });
    setMemoryState((prev) => {
      const nextMeta = { ...prev.dismissedMeta };
      delete nextMeta[alertId];
      const next: ScopedProjectMemoryState = {
        ...prev,
        dismissedMeta: nextMeta,
        updatedAt: Date.now(),
      };
      saveScopedProjectMemory(scopeKey, next);
      return next;
    });
    recordSessionAction({
      kind: 'alert-restored',
      label,
      sectionHeading: precedingHeading || undefined,
    });
  };

  const handleRestoreAllAlerts = () => {
    setDismissedAlerts({});
    saveScopedDismissedAlerts(scopeKey, {});
    setMemoryState((prev) => {
      const next: ScopedProjectMemoryState = {
        ...prev,
        dismissedMeta: {},
        updatedAt: Date.now(),
      };
      saveScopedProjectMemory(scopeKey, next);
      return next;
    });
  };

  const handleSetSectionMaturity = (
    sectionKey: string,
    level: SectionMaturityLevel | null
  ) => {
    setMemoryState((prev) => {
      const nextOverrides = { ...prev.sectionMaturityOverrides };
      if (level === null) {
        delete nextOverrides[sectionKey];
      } else {
        nextOverrides[sectionKey] = level;
      }
      const next: ScopedProjectMemoryState = {
        ...prev,
        sectionMaturityOverrides: nextOverrides,
        updatedAt: Date.now(),
      };
      saveScopedProjectMemory(scopeKey, next);
      return next;
    });
    recordSessionAction({
      kind: 'section-maturity',
      label: level
        ? pick(`Secção marcada: ${level}`, `Section marked: ${level}`)
        : pick('Estado automático restaurado', 'Auto status restored'),
      sectionHeading: sectionKey,
    });
  };

  const handleExecuteInsight = (insight: CrossInsight) => {
    const station = mapInsightToStation(insight);
    if (insight.target.citationsSub) {
      setLocalCitationsSub(insight.target.citationsSub);
      onCitationsSubTabChange?.(insight.target.citationsSub);
    }
    handleSelectStation(station);
    if (typeof insight.target.outlineIndex === 'number') {
      onJumpToOutlineIndex(insight.target.outlineIndex);
    }
    recordSessionAction({
      kind: 'insight-accepted',
      label: insight.title,
      sectionHeading: insight.sectionHeading,
    });
  };

  // Shared awareness core (reuses existing tested pure engines!)
  const preDeliveryAudit = useMemo(
    () =>
      runPreDeliveryAudit({
        docHtml,
        library: citations,
        modeId: projectConfig.mode,
        predatoryChecks,
        locale: uiLocale,
      }),
    [docHtml, citations, projectConfig.mode, predatoryChecks, uiLocale]
  );

  const memorySnapshot = useMemo(
    () =>
      buildProjectMemorySnapshot({
        scopeKey,
        projectConfig,
        docHtml,
        outline,
        citations,
        readingNotes,
        brainstormCards,
        twentyQAnsweredCount,
        report,
        preDeliveryReport: preDeliveryAudit,
        dismissedFlags: dismissedAlerts,
        memoryState,
        locale: uiLocale,
      }),
    [
      scopeKey,
      projectConfig,
      docHtml,
      outline,
      citations,
      readingNotes,
      brainstormCards,
      twentyQAnsweredCount,
      report,
      preDeliveryAudit,
      dismissedAlerts,
      memoryState,
      uiLocale,
    ]
  );

  const crossReport = useMemo(
    () =>
      evaluateCrossReasoning({
        snapshot: memorySnapshot,
        projectConfig,
        isAcademicMode: true,
        docHtml,
        precedingHeading,
        citations,
        readingNotes,
        brainstormCards,
        dismissedFlags: dismissedAlerts,
        locale: uiLocale,
      }),
    [
      memorySnapshot,
      projectConfig,
      docHtml,
      precedingHeading,
      citations,
      readingNotes,
      brainstormCards,
      dismissedAlerts,
      uiLocale,
    ]
  );

  const mentorNextStep = useMemo(
    () =>
      evaluateMentorNextStep({
        projectConfig,
        headings,
        paragraphs,
        wordCount: currentWordCount,
        precedingHeading,
        activeParagraphText,
        docHtml,
        citations,
        analysis: report,
        checkedChecklistIds,
        locale: uiLocale,
        experienceLevel,
      }),
    [
      projectConfig,
      headings,
      paragraphs,
      currentWordCount,
      precedingHeading,
      activeParagraphText,
      docHtml,
      citations,
      report,
      checkedChecklistIds,
      uiLocale,
      experienceLevel,
    ]
  );

  const resumeSummary = useMemo(
    () =>
      buildSessionResumeSummary({
        previousCheckpoint: previousCheckpointRef.current,
        recentActions: sessionState.recentActions,
        snapshot: memorySnapshot,
        currentWordCount,
        topInsight: crossReport.topInsights[0] || null,
        mentorNextStep,
        locale: uiLocale,
      }),
    [
      sessionState.recentActions,
      memorySnapshot,
      currentWordCount,
      crossReport.topInsights,
      mentorNextStep,
      uiLocale,
    ]
  );

  // Persist current checkpoint cleanly (debounced) without overwriting the snapshot used for resume delta
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const checkpoint: SessionCheckpoint = {
        wordCount: currentWordCount,
        sectionsReadyCount: memorySnapshot.sectionsReadyCount,
        sectionsTotalCount: memorySnapshot.sectionsTotalCount,
        citedCount: citations.length,
        activeAlertsCount: memorySnapshot.activeAlerts.length,
        lastSectionHeading: precedingHeading || headings[0] || '',
        lastOutlineIndex: null,
        lastTab: activeStationId,
        lastUpdatedAt: Date.now(),
      };
      setSessionState((prev) => {
        const next: ScopedSessionContinuityState = {
          ...prev,
          lastCheckpoint: checkpoint,
        };
        saveScopedSessionContinuity(scopeKey, next);
        return next;
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    scopeKey,
    currentWordCount,
    memorySnapshot.sectionsReadyCount,
    memorySnapshot.sectionsTotalCount,
    memorySnapshot.activeAlerts.length,
    citations.length,
    precedingHeading,
    headings,
    activeStationId,
  ]);

  const handleResumeSession = (summary: SessionResumeSummary) => {
    const topInsight = crossReport.topInsights[0] || null;
    if (summary.targetKind === 'insight' && topInsight) {
      handleExecuteInsight(topInsight);
    } else if (summary.lastOutlineIndex !== null) {
      onJumpToOutlineIndex(summary.lastOutlineIndex);
      handleSelectStation('estacao-4');
    } else {
      handleSelectStation(mapMentorStageToStation(mentorNextStep.stage));
    }
    setResumeDismissed(true);
  };

  const checkedCount = useMemo(
    () => Object.values(checkedChecklistIds).filter(Boolean).length,
    [checkedChecklistIds]
  );
  const totalChecklistCount = useMemo(
    () => Object.keys(checkedChecklistIds).length,
    [checkedChecklistIds]
  );

  const journeySnapshot = useMemo(
    () =>
      evaluateJourneyState({
        locale: uiLocale,
        currentTitle,
        docHtml,
        headings,
        paragraphs,
        precedingHeading,
        activeParagraphText,
        projectConfig,
        citations,
        readingNotes,
        report,
        memorySnapshot,
        crossInsights: crossReport.insights,
        preDeliveryAudit,
        checkedChecklistCount: checkedCount,
        totalChecklistCount,
        wordCount: currentWordCount,
        hasTopicStartChoice: startChoice !== null,
        reviewNoticeStations: reviewNotices,
      }),
    [
      uiLocale,
      currentTitle,
      docHtml,
      headings,
      paragraphs,
      precedingHeading,
      activeParagraphText,
      projectConfig,
      citations,
      readingNotes,
      report,
      memorySnapshot,
      crossReport.insights,
      preDeliveryAudit,
      checkedCount,
      totalChecklistCount,
      currentWordCount,
      startChoice,
      reviewNotices,
    ]
  );

  const currentStationSummary =
    activeStationId === 'leituras'
      ? journeySnapshot.parallelSources
      : journeySnapshot.stations.find((s) => s.id === activeStationId) ||
        journeySnapshot.stations[0];

  const handleStartHeaderDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!expanded) return;
    e.preventDefault();
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: floatRect.x,
      origY: floatRect.y,
    };
    const onMove = (ev: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;
      setFloatRect((prev) =>
        clampFloatingRect({
          ...prev,
          x: ds.origX + (ev.clientX - ds.startX),
          y: ds.origY + (ev.clientY - ds.startY),
        })
      );
    };
    const onUp = () => {
      dragStateRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const containerStyle: React.CSSProperties = expanded
    ? {
        position: 'fixed',
        left: `${floatRect.x}px`,
        top: `${floatRect.y}px`,
        width: `${floatRect.width}px`,
        height: `${floatRect.height}px`,
        zIndex: 45,
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-strong)',
      }
    : {
        width: `${width}px`,
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-hairline)',
      };

  return (
    <aside
      aria-label={pick('Assistente de Jornada Académica', 'Academic Journey Assistant')}
      className={`flex flex-col min-h-0 overflow-hidden ${
        expanded ? 'rounded-xl border shadow-2xl' : 'relative border-l shrink-0 h-full'
      }`}
      style={containerStyle}
    >
      <JourneyHeaderMap
        snapshot={journeySnapshot}
        activeStationId={activeStationId}
        onSelectStation={handleSelectStation}
        experienceLevel={experienceLevel}
        onChangeExperienceLevel={handleExperienceChange}
        expanded={expanded}
        onToggleExpanded={onToggleExpanded}
        onCloseFloating={onCloseFloating}
        onStartHeaderDrag={handleStartHeaderDrag}
      />

      {!resumeDismissed && resumeSummary.hasMeaningfulHistory && (
        <SessionResumeBanner
          summary={resumeSummary}
          onResume={handleResumeSession}
          onDismiss={() => setResumeDismissed(true)}
        />
      )}

      <ProjectMemoryCard
        snapshot={memorySnapshot}
        crossReasoning={crossReport}
        recentActions={sessionState.recentActions}
        isAcademicMode={true}
        onJumpToOutlineIndex={onJumpToOutlineIndex}
        onSetSectionMaturity={handleSetSectionMaturity}
        onRestoreAlert={handleRestoreAlert}
        onRestoreAllAlerts={handleRestoreAllAlerts}
        onExecuteInsight={handleExecuteInsight}
        onDismissInsight={(id, reason, title) => handleDismissAlert(id, reason, title)}
        canEvolveProposal={projectConfig.mode === 'projeto-pesquisa' && Boolean(onOpenEvolveModal)}
        hasEvolutionBackup={hasEvolutionBackup}
        onOpenEvolveModal={onOpenEvolveModal}
        onRestoreOriginalProposal={onRestoreOriginalProposal}
      />

      {activeStationId === 'estacao-0' && (
        <Station0Start
          config={projectConfig}
          experienceLevel={experienceLevel}
          startChoice={startChoice}
          onSelectStartChoice={setStartChoice}
          onChangeConfig={onChangeProjectConfig}
          onNavigate={handleSelectStation}
          onOpenEvolveModal={onOpenEvolveModal}
          hasEvolutionBackup={hasEvolutionBackup}
          onRestoreOriginalProposal={onRestoreOriginalProposal}
        />
      )}

      {activeStationId === 'estacao-1' && (
        <Station1Discovery
          scopeKey={scopeKey}
          config={projectConfig}
          experienceLevel={experienceLevel}
          currentTitle={currentTitle}
          activeStyleId={activeStyleId}
          report={report}
          reviewReason={currentStationSummary.reviewReason}
          onChangeConfig={onChangeProjectConfig}
          onUpdateDocumentTitle={onUpdateDocumentTitle}
          onInsertHtml={onInsertHtml}
          onApplySchemeHtml={onApplySchemeHtml}
          onApplyTwentyQTarget={onApplyTwentyQTarget}
          onUpstreamChange={handleUpstreamChange}
          onNavigate={handleSelectStation}
          onDismissReview={() => dismissStationReview('estacao-1')}
          onBrainstormChange={setBrainstormCards}
          onTwentyQChange={setTwentyQAnsweredCount}
          onSchemePreselected={setPreselectedSchemeId}
          brainstormJumpRequest={brainstormJumpRequest}
        />
      )}

      {activeStationId === 'estacao-2' && (
        <Station2Direction
          config={projectConfig}
          experienceLevel={experienceLevel}
          reviewReason={currentStationSummary.reviewReason}
          onChangeConfig={onChangeProjectConfig}
          onUpstreamChange={handleUpstreamChange}
          onNavigate={handleSelectStation}
          onDismissReview={() => dismissStationReview('estacao-2')}
        />
      )}

      {activeStationId === 'estacao-3' && (
        <Station3PlanStructure
          scopeKey={scopeKey}
          preselectedSchemeId={preselectedSchemeId}
          config={projectConfig}
          experienceLevel={experienceLevel}
          reviewReason={currentStationSummary.reviewReason}
          onChangeConfig={onChangeProjectConfig}
          onApplySchemeHtml={onApplySchemeHtml}
          onInsertHtml={onInsertHtml}
          onOpenInstrumentStudio={() => onOpenInstrumentStudio?.()}
          onUpstreamChange={handleUpstreamChange}
          onNavigate={handleSelectStation}
          onDismissReview={() => dismissStationReview('estacao-3')}
        />
      )}

      {activeStationId === 'estacao-4' && (
        <Station4Drafting
          scopeKey={scopeKey}
          config={projectConfig}
          experienceLevel={experienceLevel}
          currentTitle={currentTitle}
          docHtml={docHtml}
          activeSectionKind={journeySnapshot.activeSectionKind}
          activeSectionLabel={journeySnapshot.activeSectionLabel}
          precedingHeading={precedingHeading}
          headings={headings}
          activeParagraphText={activeParagraphText}
          abstractAudit={journeySnapshot.abstractAudit}
          citations={citations}
          readingNotes={readingNotes}
          currentWordCount={currentWordCount}
          reviewReason={currentStationSummary.reviewReason}
          onInsertHtml={onInsertHtml}
          onInsertConnector={onInsertConnector}
          onOpenConnectorsModal={() => onOpenConnectorsModal?.()}
          onOpenSourcesTrail={() => handleSelectStation('leituras')}
          onNavigate={handleSelectStation}
          onDismissReview={() => dismissStationReview('estacao-4')}
        />
      )}

      {activeStationId === 'estacao-5' && (
        <Station5Quality
          scopeKey={scopeKey}
          config={projectConfig}
          activeProfile={activeProfile}
          experienceLevel={experienceLevel}
          currentTitle={currentTitle}
          docHtml={docHtml}
          headings={headings}
          paragraphs={paragraphs}
          outline={outline}
          citations={citations}
          checkedChecklistIds={checkedChecklistIds}
          checklistSectionLinks={checklistSectionLinks}
          report={report}
          activeStyleId={activeStyleId}
          crossInsights={crossReport.insights}
          preDeliveryAudit={preDeliveryAudit}
          predatoryChecks={predatoryChecks}
          dismissedIds={dismissedAlerts}
          reviewReason={currentStationSummary.reviewReason}
          onStyleChange={onStyleChange}
          onTogglePredatoryCheck={handleTogglePredatoryCheck}
          onDismissAlert={handleDismissAlert}
          onRestoreDismissed={handleRestoreAllAlerts}
          onJumpToBrainstormCategory={(category, starter) => {
            setBrainstormJumpRequest({ category, starter, signal: Date.now() });
            handleSelectStation('estacao-1');
          }}
          onChangeConfig={onChangeProjectConfig}
          onJumpToParagraph={onJumpToParagraph}
          onJumpToOutlineIndex={onJumpToOutlineIndex}
          onApplyQuickFix={onApplyQuickFix}
          onInsertHtml={onInsertHtml}
          onInsertPrismaDiagram={onInsertPrismaDiagram}
          onToggleChecklistItem={onToggleChecklistItem}
          onSetChecklistSectionLink={onSetChecklistSectionLink}
          onBulkSetChecklistLinks={onBulkSetChecklistLinks}
          onNavigate={handleSelectStation}
          onDismissReview={() => dismissStationReview('estacao-5')}
        />
      )}

      {activeStationId === 'estacao-6' && (
        <Station6Defense
          scopeKey={scopeKey}
          config={projectConfig}
          activeProfile={activeProfile}
          experienceLevel={experienceLevel}
          currentTitle={currentTitle}
          docHtml={docHtml}
          headings={headings}
          paragraphs={paragraphs}
          outline={outline}
          citations={citations}
          checkedChecklistIds={checkedChecklistIds}
          checklistSectionLinks={checklistSectionLinks}
          report={report}
          studyCards={journeySnapshot.studyCards}
          fragilePoints={journeySnapshot.fragilePoints}
          reviewReason={currentStationSummary.reviewReason}
          onChangeConfig={onChangeProjectConfig}
          onToggleChecklistItem={onToggleChecklistItem}
          onSetChecklistSectionLink={onSetChecklistSectionLink}
          onBulkSetChecklistLinks={onBulkSetChecklistLinks}
          onJumpToParagraph={onJumpToParagraph}
          onJumpToOutlineIndex={onJumpToOutlineIndex}
          onInsertPrismaDiagram={onInsertPrismaDiagram}
          onInsertHtml={onInsertHtml}
          onNavigate={handleSelectStation}
          onDismissReview={() => dismissStationReview('estacao-6')}
        />
      )}

      {activeStationId === 'leituras' && (
        <ParallelSourcesRail
          scopeKey={scopeKey}
          currentTitle={currentTitle}
          docHtml={docHtml}
          config={projectConfig}
          experienceLevel={experienceLevel}
          citations={citations}
          allCitationStyles={allCitationStyles}
          citationRulesRevision={citationRulesRevision}
          readingNotes={readingNotes}
          citationsSubTab={localCitationsSub}
          onCitationsSubTabChange={(sub) => {
            setLocalCitationsSub(sub);
            onCitationsSubTabChange?.(sub);
          }}
          onChangeConfig={onChangeProjectConfig}
          onOpenCitationModal={onOpenCitationModal}
          onOpenCitationRulesModal={onOpenCitationRulesModal}
          onInsertCitation={onInsertCitation}
          onUpdateCitation={onUpdateCitation}
          onEditCitation={onEditCitation}
          onDeleteCitation={onDeleteCitation}
          onDeduplicateCitations={onDeduplicateCitations}
          onAddReadingNote={onAddReadingNote}
          onUpdateReadingNote={onUpdateReadingNote}
          onLinkReadingNotes={onLinkReadingNotes}
          onUnlinkReadingNotes={onUnlinkReadingNotes}
          onDeleteReadingNote={onDeleteReadingNote}
          onInsertHtml={onInsertHtml}
          returnStationId={lastNonParallelStation}
          onNavigate={handleSelectStation}
        />
      )}
    </aside>
  );
};
