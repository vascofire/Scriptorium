import React from 'react';
import type {
  AssistantExperienceLevel,
  CitationStylePreset,
  CslReference,
  ProjectConfig,
  ReadingNoteCard,
} from '../../../types/editor';
import { CitationsNotesPanel, type CitationsSubTab } from '../CitationsNotesPanel';
import type { JourneyStationId } from '../../../utils/journeyEngine';
import { useUiLocale } from '../../../contexts/UiLocaleContext';
import { StationShell } from './StationShell';

interface ParallelSourcesRailProps {
  scopeKey: string;
  currentTitle?: string;
  docHtml: string;
  config: ProjectConfig;
  experienceLevel: AssistantExperienceLevel;
  citations: CslReference[];
  allCitationStyles?: CitationStylePreset[];
  citationRulesRevision?: number;
  readingNotes: ReadingNoteCard[];
  citationsSubTab: CitationsSubTab;
  onCitationsSubTabChange: (sub: CitationsSubTab) => void;
  onChangeConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onOpenCitationModal: () => void;
  onOpenCitationRulesModal?: () => void;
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
  onInsertHtml: (html: string) => void;
  returnStationId: JourneyStationId;
  onNavigate: (id: JourneyStationId) => void;
}

export const ParallelSourcesRail: React.FC<ParallelSourcesRailProps> = ({
  scopeKey,
  currentTitle = '',
  docHtml,
  config,
  experienceLevel,
  citations,
  allCitationStyles,
  citationRulesRevision,
  readingNotes,
  citationsSubTab,
  onCitationsSubTabChange,
  onChangeConfig,
  onOpenCitationModal,
  onOpenCitationRulesModal,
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
  onInsertHtml,
  returnStationId,
  onNavigate,
}) => {
  const { pick } = useUiLocale();

  return (
    <StationShell
      stationId="leituras"
      title={pick('Trilho Paralelo · Leituras & Fontes', 'Parallel Trail · Readings & Sources')}
      experienceLevel={experienceLevel}
      prevStationId={returnStationId !== 'leituras' ? returnStationId : 'estacao-4'}
      prevLabel={pick('Voltar à estação', 'Back to station')}
      onNavigate={onNavigate}
    >
      <CitationsNotesPanel
        config={config}
        docHtml={docHtml}
        citations={citations}
        readingNotes={readingNotes}
        citationStyle={config.citationStyle}
        allCitationStyles={allCitationStyles}
        citationRulesRevision={citationRulesRevision}
        experienceLevel={experienceLevel}
        initialSubTab={citationsSubTab}
        onChangeSubTab={onCitationsSubTabChange}
        onChangeStyle={(styleId) =>
          onChangeConfig((prev) => ({ ...prev, citationStyle: styleId }))
        }
        onOpenCitationModal={onOpenCitationModal}
        onOpenCitationRulesModal={onOpenCitationRulesModal}
        onInsertCitation={onInsertCitation}
        onUpdateCitation={onUpdateCitation}
        onEditCitation={onEditCitation}
        onDeleteCitation={onDeleteCitation}
        onDeduplicateCitations={onDeduplicateCitations}
        onAddNote={onAddReadingNote}
        onUpdateNote={onUpdateReadingNote}
        onLinkNotes={onLinkReadingNotes}
        onUnlinkNotes={onUnlinkReadingNotes}
        onDeleteNote={onDeleteReadingNote}
        onInsertHtml={onInsertHtml}
        scopeKey={scopeKey}
        currentTitle={currentTitle}
      />
    </StationShell>
  );
};
