import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AssistantExperienceLevel,
  BrainstormCard,
  CslReference,
  OutlineNode,
  ProjectConfig,
  ReadingNoteCard,
  UiLocale,
  WritingAnalysisReport,
} from '../../../types/editor';
import {
  loadScopedBrainstorm,
  loadScopedDismissedAlerts,
  loadScopedPredatoryChecks,
  loadScopedProjectMemory,
  loadScopedSessionContinuity,
  loadScopedTwentyQ,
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
} from '../../../utils/assistantStorage';
import { buildProjectMemorySnapshot } from '../../../utils/projectMemory';
import { evaluateCrossReasoning } from '../../../utils/crossReasoning';
import { evaluateMentorNextStep } from '../../../utils/mentorEngine';
import {
  appendSessionAction,
  buildSessionResumeSummary,
} from '../../../utils/sessionContinuity';
import { runPreDeliveryAudit } from '../../../utils/onda1Audit';
import {
  evaluateJourneyState,
  type JourneyStationId,
} from '../../../utils/journeyEngine';
import {
  evaluateDocumentRigorously,
  type SectionSemanticRole,
  type SemanticBlockRole,
} from '../../../utils/rigorousEvaluation';
import {
  getDefaultCalibrationConfig,
  loadScopedEvaluationCalibration,
  saveScopedEvaluationCalibration,
  type EvaluationCalibrationConfig,
} from '../../../utils/evaluationCalibration';

export interface UseJourneyCoreStateParams {
  scopeKey: string;
  uiLocale: UiLocale;
  pick: <T>(pt: T, en: T) => T;
  experienceLevel: AssistantExperienceLevel;
  activeStationId: JourneyStationId;
  hasTopicStartChoice: boolean;
  reviewNotices: JourneyStationId[];
  currentTitle: string;
  docHtml: string;
  headings: string[];
  paragraphs: string[];
  precedingHeading: string;
  precedingHeadingRole?: SectionSemanticRole | null;
  activeBlockRole?: SemanticBlockRole | null;
  activeParagraphText: string;
  outline: OutlineNode[];
  projectConfig: ProjectConfig;
  citations: CslReference[];
  readingNotes: ReadingNoteCard[];
  checkedChecklistIds: Record<string, boolean>;
  report: WritingAnalysisReport;
  currentWordCount: number;
}

export function useJourneyCoreState({
  scopeKey,
  uiLocale,
  pick,
  experienceLevel,
  activeStationId,
  hasTopicStartChoice,
  reviewNotices,
  currentTitle,
  docHtml,
  headings,
  paragraphs,
  precedingHeading,
  precedingHeadingRole = null,
  activeBlockRole = null,
  activeParagraphText,
  outline,
  projectConfig,
  citations,
  readingNotes,
  checkedChecklistIds,
  report,
  currentWordCount,
}: UseJourneyCoreStateParams) {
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
  const [evaluationCalibration, setEvaluationCalibration] = useState<EvaluationCalibrationConfig>(
    () => loadScopedEvaluationCalibration(scopeKey)
  );

  useEffect(() => {
    setEvaluationCalibration(loadScopedEvaluationCalibration(scopeKey));
  }, [scopeKey]);

  const handleUpdateEvaluationCalibration = (
    updater:
      | EvaluationCalibrationConfig
      | ((prev: EvaluationCalibrationConfig) => EvaluationCalibrationConfig)
  ) => {
    setEvaluationCalibration((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveScopedEvaluationCalibration(scopeKey, next);
      return next;
    });
  };

  const handleResetEvaluationCalibration = () => {
    const fresh = getDefaultCalibrationConfig('padrao');
    saveScopedEvaluationCalibration(scopeKey, fresh);
    setEvaluationCalibration(fresh);
  };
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
  }, [scopeKey]);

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

  // Shared awareness core (reuses existing tested pure engines)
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

  const checkedCount = useMemo(
    () => Object.values(checkedChecklistIds).filter(Boolean).length,
    [checkedChecklistIds]
  );
  const totalChecklistCount = useMemo(
    () => Object.keys(checkedChecklistIds).length,
    [checkedChecklistIds]
  );

  const rigorousEvaluation = useMemo(
    () =>
      evaluateDocumentRigorously({
        locale: uiLocale,
        docHtml,
        projectConfig,
        citations,
        report,
        precedingHeading,
        precedingHeadingRole,
        activeBlockRole,
        calibration: evaluationCalibration,
      }),
    [
      uiLocale,
      docHtml,
      projectConfig,
      citations,
      report,
      precedingHeading,
      precedingHeadingRole,
      activeBlockRole,
      evaluationCalibration,
    ]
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
        precedingHeadingRole,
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
        hasTopicStartChoice,
        reviewNoticeStations: reviewNotices,
        rigorousEval: rigorousEvaluation,
      }),
    [
      uiLocale,
      currentTitle,
      docHtml,
      headings,
      paragraphs,
      precedingHeading,
      precedingHeadingRole,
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
      hasTopicStartChoice,
      reviewNotices,
      rigorousEvaluation,
    ]
  );

  return {
    predatoryChecks,
    dismissedAlerts,
    sessionState,
    resumeDismissed,
    setResumeDismissed,
    setBrainstormCards,
    setTwentyQAnsweredCount,
    preDeliveryAudit,
    memorySnapshot,
    crossReport,
    mentorNextStep,
    resumeSummary,
    journeySnapshot,
    rigorousEvaluation,
    evaluationCalibration,
    handleUpdateEvaluationCalibration,
    handleResetEvaluationCalibration,
    recordSessionAction,
    handleTogglePredatoryCheck,
    handleDismissAlert,
    handleRestoreAlert,
    handleRestoreAllAlerts,
    handleSetSectionMaturity,
  };
}
