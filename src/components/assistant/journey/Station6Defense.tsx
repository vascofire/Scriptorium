import React, { useState } from 'react';
import { ChevronDown, ChevronUp, GraduationCap } from 'lucide-react';
import type {
  AssistantExperienceLevel,
  ChecklistSectionLinkMap,
  CslReference,
  InstitutionProfile,
  OutlineNode,
  ProjectConfig,
  WritingAnalysisReport,
} from '../../../types/editor';
import type { JourneyStationId, StudyCardItem } from '../../../utils/journeyEngine';
import { DefenseSlidesCard } from '../DefenseSlidesCard';
import { ReviewJuryPanel } from '../ReviewJuryPanel';
import { useUiLocale } from '../../../contexts/UiLocaleContext';
import { StudyWorkGuideCard } from './StudyWorkGuideCard';
import { StationShell } from './StationShell';

interface Station6DefenseProps {
  scopeKey: string;
  config: ProjectConfig;
  activeProfile: InstitutionProfile;
  experienceLevel: AssistantExperienceLevel;
  currentTitle: string;
  docHtml: string;
  headings: string[];
  paragraphs: string[];
  outline: OutlineNode[];
  citations: CslReference[];
  checkedChecklistIds: Record<string, boolean>;
  checklistSectionLinks: ChecklistSectionLinkMap;
  report: WritingAnalysisReport;
  studyCards: StudyCardItem[];
  fragilePoints: string[];
  reviewReason?: string;
  onChangeConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onToggleChecklistItem: (id: string) => void;
  onSetChecklistSectionLink: (itemId: string, headingText: string) => void;
  onBulkSetChecklistLinks: (nextMap: ChecklistSectionLinkMap) => void;
  onJumpToParagraph: (idx: number) => void;
  onJumpToOutlineIndex: (idx: number) => void;
  onInsertPrismaDiagram: (caption: string, svgDataUrl: string) => void;
  onInsertHtml: (html: string) => void;
  onNavigate: (id: JourneyStationId) => void;
  onDismissReview?: () => void;
}

export const Station6Defense: React.FC<Station6DefenseProps> = ({
  scopeKey,
  config,
  activeProfile,
  experienceLevel,
  currentTitle,
  docHtml,
  headings,
  paragraphs,
  outline,
  citations,
  checkedChecklistIds,
  checklistSectionLinks,
  report,
  studyCards,
  fragilePoints,
  reviewReason,
  onChangeConfig,
  onToggleChecklistItem,
  onSetChecklistSectionLink,
  onBulkSetChecklistLinks,
  onJumpToParagraph,
  onJumpToOutlineIndex,
  onInsertPrismaDiagram,
  onInsertHtml,
  onNavigate,
  onDismissReview,
}) => {
  const { pick } = useUiLocale();
  const [showJurySim, setShowJurySim] = useState(false);

  return (
    <StationShell
      stationId="estacao-6"
      orderBadge="6"
      title={pick('Entrega & Defesa', 'Delivery & Defense')}
      experienceLevel={experienceLevel}
      reviewReason={reviewReason}
      prevStationId="estacao-5"
      prevLabel={pick('Qualidade', 'Quality')}
      onNavigate={onNavigate}
      onDismissReview={onDismissReview}
    >
      {/* Step 1: How to study your work (directly addresses beginner anxiety) */}
      <StudyWorkGuideCard studyCards={studyCards} fragilePoints={fragilePoints} />

      {/* Step 2: Slides script + live rehearsal timer */}
      <DefenseSlidesCard
        scopeKey={scopeKey}
        config={config}
        currentTitle={currentTitle}
        docHtml={docHtml}
        defaultOpen={false}
        onInsertHtml={onInsertHtml}
      />

      {/* Step 3: Simulate jury questions */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          onClick={() => setShowJurySim((v) => !v)}
          className="w-full px-3 py-2.5 flex items-center justify-between text-left text-[14px] font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-[var(--accent-ink)]" aria-hidden="true" />
            {pick('Simular olhar e perguntas da banca', 'Simulate jury questions')}
          </span>
          {showJurySim ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {showJurySim && (
          <div className="p-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <ReviewJuryPanel
              scopeKey={scopeKey}
              config={config}
              activeProfile={activeProfile}
              currentTitle={currentTitle}
              docHtml={docHtml}
              outline={outline}
              analysis={report}
              citations={citations}
              checkedIds={checkedChecklistIds}
              checklistSectionLinks={checklistSectionLinks}
              requestedJurySub={{ sub: 'banca', signal: 1 }}
              experienceLevel={experienceLevel}
              onChangeConfig={onChangeConfig}
              onToggleCheck={onToggleChecklistItem}
              onSetSectionLink={onSetChecklistSectionLink}
              onBulkSetSectionLinks={onBulkSetChecklistLinks}
              onJumpToParagraph={onJumpToParagraph}
              onJumpToOutlineIndex={onJumpToOutlineIndex}
              onInsertPrismaDiagram={onInsertPrismaDiagram}
              onInsertHtml={onInsertHtml}
            />
          </div>
        )}
      </div>
    </StationShell>
  );
};
