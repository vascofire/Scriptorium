import React from 'react';
import type {
  AssistantExperienceLevel,
  BrainstormCard,
  BrainstormCategory,
  ChecklistSectionLinkMap,
  CitationStylePreset,
  CslReference,
  InstitutionProfile,
  OutlineNode,
  ProjectConfig,
  ReadingNoteCard,
  TwentyQTargetId,
  WritingAnalysisReport,
  WritingStyleId,
} from '../../../types/editor';
import type { DismissedAlertReason } from '../../../utils/assistantStorage';
import type { CrossInsight } from '../../../utils/crossReasoning';
import type { PreDeliveryAuditReport } from '../../../utils/onda1Audit';
import type { JourneyStateSnapshot, JourneyStationId } from '../../../utils/journeyEngine';
import type { CitationsSubTab } from '../CitationsNotesPanel';
import { Station0Start, type StartChoiceId } from './Station0Start';
import { Station1Discovery } from './Station1Discovery';
import { Station2Direction } from './Station2Direction';
import { Station3PlanStructure } from './Station3PlanStructure';
import { Station4Drafting } from './Station4Drafting';
import { Station5Quality } from './Station5Quality';
import { Station6Defense } from './Station6Defense';
import { ParallelSourcesRail } from './ParallelSourcesRail';

export interface BrainstormJumpRequest {
  category: BrainstormCategory;
  starter: string;
  signal: number;
}

export interface JourneyStationViewportProps {
  scopeKey: string;
  activeStationId: JourneyStationId;
  lastNonParallelStation: JourneyStationId;
  experienceLevel: AssistantExperienceLevel;
  startChoice: StartChoiceId | null;
  onSelectStartChoice: (choice: StartChoiceId | null) => void;
  reviewReason?: string;
  journeySnapshot: JourneyStateSnapshot;
  crossInsights: CrossInsight[];
  preDeliveryAudit: PreDeliveryAuditReport;
  predatoryChecks: Record<string, boolean>;
  dismissedIds: Record<string, boolean>;
  preselectedSchemeId: string | null;
  onSchemePreselected: (id: string | null) => void;
  brainstormJumpRequest: BrainstormJumpRequest | null;
  onJumpToBrainstormCategory: (category: BrainstormCategory, starter: string) => void;
  onBrainstormChange: (cards: BrainstormCard[]) => void;
  onTwentyQChange: (count: number) => void;
  localCitationsSub: CitationsSubTab;
  onCitationsSubTabChange: (sub: CitationsSubTab) => void;
  currentTitle: string;
  docHtml: string;
  headings: string[];
  paragraphs: string[];
  precedingHeading: string;
  activeParagraphText: string;
  outline: OutlineNode[];
  projectConfig: ProjectConfig;
  activeProfile: InstitutionProfile;
  citations: CslReference[];
  readingNotes: ReadingNoteCard[];
  checkedChecklistIds: Record<string, boolean>;
  checklistSectionLinks: ChecklistSectionLinkMap;
  report: WritingAnalysisReport;
  activeStyleId: WritingStyleId;
  currentWordCount: number;
  allCitationStyles?: CitationStylePreset[];
  citationRulesRevision?: number;
  hasEvolutionBackup?: boolean;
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
  onInsertCitation: (params: {
    ref: CslReference;
    mode: 'parenthetical' | 'narrative';
    locator?: string;
  }) => void;
  onUpdateCitation?: (ref: CslReference) => void;
  onEditCitation?: (ref: CslReference) => void;
  onDeleteCitation?: (id: string) => void;
  onDeduplicateCitations?: () => void;
  onAddReadingNote: (note: ReadingNoteCard) => void;
  onUpdateReadingNote?: (note: ReadingNoteCard) => void;
  onLinkReadingNotes?: (sourceId: string, targetId: string) => void;
  onUnlinkReadingNotes?: (sourceId: string, targetId: string) => void;
  onDeleteReadingNote: (id: string) => void;
  onToggleChecklistItem: (id: string) => void;
  onSetChecklistSectionLink: (itemId: string, headingText: string) => void;
  onBulkSetChecklistLinks: (nextMap: ChecklistSectionLinkMap) => void;
  onInsertPrismaDiagram: (caption: string, svgDataUrl: string) => void;
  onOpenEvolveModal?: () => void;
  onRestoreOriginalProposal?: () => void;
  onTogglePredatoryCheck: (id: string) => void;
  onDismissAlert: (id: string, reason?: DismissedAlertReason, title?: string) => void;
  onRestoreAllAlerts: () => void;
  onUpstreamChange: (changed: 'topic' | 'question' | 'objectives' | 'method') => void;
  onSelectStation: (id: JourneyStationId) => void;
  onDismissStationReview: (id: JourneyStationId) => void;
}

export const JourneyStationViewport: React.FC<JourneyStationViewportProps> = ({
  scopeKey,
  activeStationId,
  lastNonParallelStation,
  experienceLevel,
  startChoice,
  onSelectStartChoice,
  reviewReason,
  journeySnapshot,
  crossInsights,
  preDeliveryAudit,
  predatoryChecks,
  dismissedIds,
  preselectedSchemeId,
  onSchemePreselected,
  brainstormJumpRequest,
  onJumpToBrainstormCategory,
  onBrainstormChange,
  onTwentyQChange,
  localCitationsSub,
  onCitationsSubTabChange,
  currentTitle,
  docHtml,
  headings,
  paragraphs,
  precedingHeading,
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
  currentWordCount,
  allCitationStyles,
  citationRulesRevision,
  hasEvolutionBackup,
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
  onInsertCitation,
  onUpdateCitation,
  onEditCitation,
  onDeleteCitation,
  onDeduplicateCitations,
  onAddReadingNote,
  onUpdateReadingNote,
  onLinkReadingNotes,
  onUnlinkReadingNotes,
  onDeleteReadingNote,
  onToggleChecklistItem,
  onSetChecklistSectionLink,
  onBulkSetChecklistLinks,
  onInsertPrismaDiagram,
  onOpenEvolveModal,
  onRestoreOriginalProposal,
  onTogglePredatoryCheck,
  onDismissAlert,
  onRestoreAllAlerts,
  onUpstreamChange,
  onSelectStation,
  onDismissStationReview,
}) => {
  if (activeStationId === 'estacao-0') {
    return (
      <Station0Start
        config={projectConfig}
        experienceLevel={experienceLevel}
        startChoice={startChoice}
        onSelectStartChoice={onSelectStartChoice}
        onChangeConfig={onChangeProjectConfig}
        onNavigate={onSelectStation}
        onOpenEvolveModal={onOpenEvolveModal}
        hasEvolutionBackup={hasEvolutionBackup}
        onRestoreOriginalProposal={onRestoreOriginalProposal}
      />
    );
  }

  if (activeStationId === 'estacao-1') {
    return (
      <Station1Discovery
        scopeKey={scopeKey}
        config={projectConfig}
        experienceLevel={experienceLevel}
        currentTitle={currentTitle}
        activeStyleId={activeStyleId}
        report={report}
        reviewReason={reviewReason}
        onChangeConfig={onChangeProjectConfig}
        onUpdateDocumentTitle={onUpdateDocumentTitle}
        onInsertHtml={onInsertHtml}
        onApplySchemeHtml={onApplySchemeHtml}
        onApplyTwentyQTarget={onApplyTwentyQTarget}
        onUpstreamChange={onUpstreamChange}
        onNavigate={onSelectStation}
        onDismissReview={() => onDismissStationReview('estacao-1')}
        onBrainstormChange={onBrainstormChange}
        onTwentyQChange={onTwentyQChange}
        onSchemePreselected={onSchemePreselected}
        brainstormJumpRequest={brainstormJumpRequest}
      />
    );
  }

  if (activeStationId === 'estacao-2') {
    return (
      <Station2Direction
        config={projectConfig}
        experienceLevel={experienceLevel}
        reviewReason={reviewReason}
        onChangeConfig={onChangeProjectConfig}
        onUpstreamChange={onUpstreamChange}
        onNavigate={onSelectStation}
        onDismissReview={() => onDismissStationReview('estacao-2')}
      />
    );
  }

  if (activeStationId === 'estacao-3') {
    return (
      <Station3PlanStructure
        scopeKey={scopeKey}
        preselectedSchemeId={preselectedSchemeId}
        config={projectConfig}
        experienceLevel={experienceLevel}
        reviewReason={reviewReason}
        onChangeConfig={onChangeProjectConfig}
        onApplySchemeHtml={onApplySchemeHtml}
        onInsertHtml={onInsertHtml}
        onOpenInstrumentStudio={() => onOpenInstrumentStudio?.()}
        onUpstreamChange={onUpstreamChange}
        onNavigate={onSelectStation}
        onDismissReview={() => onDismissStationReview('estacao-3')}
      />
    );
  }

  if (activeStationId === 'estacao-4') {
    return (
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
        reviewReason={reviewReason}
        onInsertHtml={onInsertHtml}
        onInsertConnector={onInsertConnector}
        onOpenConnectorsModal={() => onOpenConnectorsModal?.()}
        onOpenSourcesTrail={() => onSelectStation('leituras')}
        onNavigate={onSelectStation}
        onDismissReview={() => onDismissStationReview('estacao-4')}
      />
    );
  }

  if (activeStationId === 'estacao-5') {
    return (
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
        crossInsights={crossInsights}
        preDeliveryAudit={preDeliveryAudit}
        predatoryChecks={predatoryChecks}
        dismissedIds={dismissedIds}
        reviewReason={reviewReason}
        onStyleChange={onStyleChange}
        onTogglePredatoryCheck={onTogglePredatoryCheck}
        onDismissAlert={onDismissAlert}
        onRestoreDismissed={onRestoreAllAlerts}
        onJumpToBrainstormCategory={onJumpToBrainstormCategory}
        onChangeConfig={onChangeProjectConfig}
        onJumpToParagraph={onJumpToParagraph}
        onJumpToOutlineIndex={onJumpToOutlineIndex}
        onApplyQuickFix={onApplyQuickFix}
        onInsertHtml={onInsertHtml}
        onInsertPrismaDiagram={onInsertPrismaDiagram}
        onToggleChecklistItem={onToggleChecklistItem}
        onSetChecklistSectionLink={onSetChecklistSectionLink}
        onBulkSetChecklistLinks={onBulkSetChecklistLinks}
        onNavigate={onSelectStation}
        onDismissReview={() => onDismissStationReview('estacao-5')}
      />
    );
  }

  if (activeStationId === 'estacao-6') {
    return (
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
        reviewReason={reviewReason}
        onChangeConfig={onChangeProjectConfig}
        onToggleChecklistItem={onToggleChecklistItem}
        onSetChecklistSectionLink={onSetChecklistSectionLink}
        onBulkSetChecklistLinks={onBulkSetChecklistLinks}
        onJumpToParagraph={onJumpToParagraph}
        onJumpToOutlineIndex={onJumpToOutlineIndex}
        onInsertPrismaDiagram={onInsertPrismaDiagram}
        onInsertHtml={onInsertHtml}
        onNavigate={onSelectStation}
        onDismissReview={() => onDismissStationReview('estacao-6')}
      />
    );
  }

  return (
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
      onCitationsSubTabChange={onCitationsSubTabChange}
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
      onNavigate={onSelectStation}
    />
  );
};
