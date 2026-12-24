import React, { useEffect, useRef, useState } from 'react';
import type {
  AssistantExperienceLevel,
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
  saveAssistantExperienceLevel,
} from '../utils/assistantStorage';
import type { CrossInsight } from '../utils/crossReasoning';
import type { SessionResumeSummary } from '../utils/sessionContinuity';
import {
  resolveAffectedStationsForChange,
  type JourneyStationId,
} from '../utils/journeyEngine';
import {
  mapInsightToStation,
  mapLegacyTabToStation,
  mapMentorStageToStation,
  type AssistantTab,
  type LiveSubTab,
  type PlanningSubTab,
  type ReviewSubTab,
} from '../utils/journeyRouting';
import { useUiLocale } from '../contexts/UiLocaleContext';
import type { CitationsSubTab } from './assistant/CitationsNotesPanel';
import { ProjectMemoryCard } from './assistant/ProjectMemoryCard';
import { SessionResumeBanner } from './assistant/SessionResumeBanner';
import { JourneyHeaderMap } from './assistant/journey/JourneyHeaderMap';
import type { StartChoiceId } from './assistant/journey/Station0Start';
import { SupportsDrawer } from './assistant/journey/SupportsDrawer';
import {
  RigorousEvaluationPanel,
  type RigorousEvalTab,
} from './assistant/journey/RigorousEvaluationPanel';
import { useFloatingAssistantRect } from './assistant/journey/useFloatingAssistantRect';
import { useJourneyCoreState } from './assistant/journey/useJourneyCoreState';
import {
  JourneyStationViewport,
  type BrainstormJumpRequest,
} from './assistant/journey/JourneyStationViewport';
import type { SectionSemanticRole, SemanticBlockRole } from '../utils/rigorousEvaluation';

export type { AssistantTab, PlanningSubTab, LiveSubTab, ReviewSubTab };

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
  precedingHeadingRole?: SectionSemanticRole | null;
  activeBlockTag?: string;
  activeBlockRole?: SemanticBlockRole | null;
  onSetBlockSemanticRole?: (role: SemanticBlockRole | null) => void;
  onJumpToTaggedRole?: (role: SemanticBlockRole, occurrenceIndex?: number) => void;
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
  precedingHeadingRole = null,
  activeBlockTag = 'P',
  activeBlockRole = null,
  onSetBlockSemanticRole,
  onJumpToTaggedRole,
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
  const [brainstormJumpRequest, setBrainstormJumpRequest] =
    useState<BrainstormJumpRequest | null>(null);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [supportsOpen, setSupportsOpen] = useState(false);
  const [evaluationTab, setEvaluationTab] = useState<RigorousEvalTab | null>(null);

  const { floatRect, handleStartHeaderDrag } = useFloatingAssistantRect(expanded);

  const core = useJourneyCoreState({
    scopeKey,
    uiLocale,
    pick,
    experienceLevel,
    activeStationId,
    hasTopicStartChoice: startChoice !== null,
    reviewNotices,
    currentTitle,
    docHtml,
    headings,
    paragraphs,
    precedingHeading,
    precedingHeadingRole,
    activeBlockRole,
    activeParagraphText,
    outline,
    projectConfig,
    citations,
    readingNotes,
    checkedChecklistIds,
    report,
    currentWordCount,
  });

  // Reset transient cross-station jump targets when switching documents
  const prevScopeRef = useRef(scopeKey);
  useEffect(() => {
    if (prevScopeRef.current === scopeKey) return;
    prevScopeRef.current = scopeKey;
    setPreselectedSchemeId(null);
    setBrainstormJumpRequest(null);
  }, [scopeKey]);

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
    setMemoryOpen(false);
    setSupportsOpen(false);
    setEvaluationTab(null);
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

  const handleDismissStationReview = (id: JourneyStationId) => {
    setReviewNotices((prev) => prev.filter((item) => item !== id));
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
    core.recordSessionAction({
      kind: 'insight-accepted',
      label: insight.title,
      sectionHeading: insight.sectionHeading,
    });
  };

  const handleResumeSession = (summary: SessionResumeSummary) => {
    const topInsight = core.crossReport.topInsights[0] || null;
    if (summary.targetKind === 'insight' && topInsight) {
      handleExecuteInsight(topInsight);
    } else if (summary.lastOutlineIndex !== null) {
      onJumpToOutlineIndex(summary.lastOutlineIndex);
      handleSelectStation('estacao-4');
    } else {
      handleSelectStation(mapMentorStageToStation(core.mentorNextStep.stage));
    }
    core.setResumeDismissed(true);
  };

  const currentStationSummary =
    activeStationId === 'leituras'
      ? core.journeySnapshot.parallelSources
      : core.journeySnapshot.stations.find((s) => s.id === activeStationId) ||
        core.journeySnapshot.stations[0];

  const showResumeBanner = !core.resumeDismissed && core.resumeSummary.hasMeaningfulHistory;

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
        snapshot={core.journeySnapshot}
        rigorousEval={core.rigorousEvaluation}
        evaluationOpen={evaluationTab !== null}
        onOpenEvaluation={(nextTab) => {
          setMemoryOpen(false);
          setSupportsOpen(false);
          setEvaluationTab((prev) => (prev === nextTab ? null : nextTab));
        }}
        activeBlockTag={activeBlockTag}
        activeBlockRole={activeBlockRole}
        onSetBlockSemanticRole={onSetBlockSemanticRole}
        activeStationId={activeStationId}
        onSelectStation={handleSelectStation}
        experienceLevel={experienceLevel}
        onChangeExperienceLevel={handleExperienceChange}
        expanded={expanded}
        onToggleExpanded={onToggleExpanded}
        onCloseFloating={onCloseFloating}
        onStartHeaderDrag={handleStartHeaderDrag}
        memoryOpen={memoryOpen}
        memoryAlertCount={core.memorySnapshot.activeAlerts.length}
        onToggleMemory={() => {
          setSupportsOpen(false);
          setEvaluationTab(null);
          setMemoryOpen((v) => !v);
        }}
        supportsOpen={supportsOpen}
        onToggleSupports={() => {
          setMemoryOpen(false);
          setEvaluationTab(null);
          setSupportsOpen((v) => !v);
        }}
        hidePriorityJump={showResumeBanner}
      />

      <RigorousEvaluationPanel
        open={evaluationTab !== null}
        initialTab={evaluationTab || 'section'}
        evaluation={core.rigorousEvaluation}
        calibration={core.evaluationCalibration}
        onChangeCalibration={core.handleUpdateEvaluationCalibration}
        onResetCalibration={core.handleResetEvaluationCalibration}
        onClose={() => setEvaluationTab(null)}
        onJumpToParagraph={(idx) => {
          setEvaluationTab(null);
          onJumpToParagraph(idx);
        }}
        onJumpToTaggedRole={
          onJumpToTaggedRole
            ? (role, occurrenceIndex) => {
                setEvaluationTab(null);
                onJumpToTaggedRole(role, occurrenceIndex);
              }
            : undefined
        }
      />

      {showResumeBanner && (
        <SessionResumeBanner
          summary={core.resumeSummary}
          onResume={handleResumeSession}
          onDismiss={() => core.setResumeDismissed(true)}
        />
      )}

      <ProjectMemoryCard
        snapshot={core.memorySnapshot}
        crossReasoning={core.crossReport}
        recentActions={core.sessionState.recentActions}
        isAcademicMode={true}
        onJumpToOutlineIndex={onJumpToOutlineIndex}
        onSetSectionMaturity={core.handleSetSectionMaturity}
        onRestoreAlert={core.handleRestoreAlert}
        onRestoreAllAlerts={core.handleRestoreAllAlerts}
        onExecuteInsight={handleExecuteInsight}
        onDismissInsight={(id, reason, title) => core.handleDismissAlert(id, reason, title)}
        canEvolveProposal={projectConfig.mode === 'projeto-pesquisa' && Boolean(onOpenEvolveModal)}
        hasEvolutionBackup={hasEvolutionBackup}
        onOpenEvolveModal={onOpenEvolveModal}
        onRestoreOriginalProposal={onRestoreOriginalProposal}
        controlledOpen={memoryOpen}
        onControlledOpenChange={setMemoryOpen}
        hideTriggerBar={true}
      />

      <SupportsDrawer
        open={supportsOpen}
        currentTitle={currentTitle}
        modeLabel={projectConfig.mode}
        objective={projectConfig.compass.generalObjective}
        activeParagraphText={activeParagraphText}
        currentWordCount={currentWordCount}
        onClose={() => setSupportsOpen(false)}
        onOpenConnectorsModal={onOpenConnectorsModal}
        onOpenInstrumentStudio={onOpenInstrumentStudio}
        onOpenCitationModal={onOpenCitationModal}
        onInsertHtml={onInsertHtml}
      />

      <JourneyStationViewport
        scopeKey={scopeKey}
        activeStationId={activeStationId}
        lastNonParallelStation={lastNonParallelStation}
        experienceLevel={experienceLevel}
        startChoice={startChoice}
        onSelectStartChoice={setStartChoice}
        reviewReason={currentStationSummary.reviewReason}
        journeySnapshot={core.journeySnapshot}
        crossInsights={core.crossReport.insights}
        preDeliveryAudit={core.preDeliveryAudit}
        predatoryChecks={core.predatoryChecks}
        dismissedIds={core.dismissedAlerts}
        preselectedSchemeId={preselectedSchemeId}
        onSchemePreselected={setPreselectedSchemeId}
        brainstormJumpRequest={brainstormJumpRequest}
        onJumpToBrainstormCategory={(category, starter) => {
          setBrainstormJumpRequest({ category, starter, signal: Date.now() });
          handleSelectStation('estacao-1');
        }}
        onBrainstormChange={core.setBrainstormCards}
        onTwentyQChange={core.setTwentyQAnsweredCount}
        localCitationsSub={localCitationsSub}
        onCitationsSubTabChange={(sub) => {
          setLocalCitationsSub(sub);
          onCitationsSubTabChange?.(sub);
        }}
        currentTitle={currentTitle}
        docHtml={docHtml}
        headings={headings}
        paragraphs={paragraphs}
        precedingHeading={precedingHeading}
        activeParagraphText={activeParagraphText}
        outline={outline}
        projectConfig={projectConfig}
        activeProfile={activeProfile}
        citations={citations}
        readingNotes={readingNotes}
        checkedChecklistIds={checkedChecklistIds}
        checklistSectionLinks={checklistSectionLinks}
        report={report}
        activeStyleId={activeStyleId}
        currentWordCount={currentWordCount}
        allCitationStyles={allCitationStyles}
        citationRulesRevision={citationRulesRevision}
        hasEvolutionBackup={hasEvolutionBackup}
        onStyleChange={onStyleChange}
        onChangeProjectConfig={onChangeProjectConfig}
        onUpdateDocumentTitle={onUpdateDocumentTitle}
        onJumpToParagraph={onJumpToParagraph}
        onJumpToOutlineIndex={onJumpToOutlineIndex}
        onApplyQuickFix={onApplyQuickFix}
        onInsertConnector={onInsertConnector}
        onInsertHtml={onInsertHtml}
        onApplySchemeHtml={onApplySchemeHtml}
        onApplyTwentyQTarget={onApplyTwentyQTarget}
        onOpenCitationModal={onOpenCitationModal}
        onOpenCitationRulesModal={onOpenCitationRulesModal}
        onOpenInstrumentStudio={onOpenInstrumentStudio}
        onOpenConnectorsModal={onOpenConnectorsModal}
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
        onToggleChecklistItem={onToggleChecklistItem}
        onSetChecklistSectionLink={onSetChecklistSectionLink}
        onBulkSetChecklistLinks={onBulkSetChecklistLinks}
        onInsertPrismaDiagram={onInsertPrismaDiagram}
        onOpenEvolveModal={onOpenEvolveModal}
        onRestoreOriginalProposal={onRestoreOriginalProposal}
        onTogglePredatoryCheck={core.handleTogglePredatoryCheck}
        onDismissAlert={core.handleDismissAlert}
        onRestoreAllAlerts={core.handleRestoreAllAlerts}
        onUpstreamChange={handleUpstreamChange}
        onSelectStation={handleSelectStation}
        onDismissStationReview={handleDismissStationReview}
      />
    </aside>
  );
};
