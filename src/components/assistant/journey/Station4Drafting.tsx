import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Plus,
  Scale,
  Sparkles,
} from 'lucide-react';
import type {
  AcademicPhaseId,
  AssistantExperienceLevel,
  CslReference,
  ProjectConfig,
  ReadingNoteCard,
} from '../../../types/editor';
import { SECTION_RECIPES } from '../../../data/journeyCatalog';
import type {
  AbstractAuditReport,
  ActiveSpecialistKind,
  JourneyStationId,
} from '../../../utils/journeyEngine';
import { TsacParagraphCard } from '../TsacParagraphCard';
import { ArgumentationPanel } from '../ArgumentationPanel';
import { WritingSessionCard } from '../WritingSessionCard';
import { AiSuggestCard } from '../AiSuggestCard';
import { TitleAbstractGuideCard } from '../MiniGuidesHub';
import { useUiLocale } from '../../../contexts/UiLocaleContext';
import { AbstractSpecialistCard } from './AbstractSpecialistCard';
import { StationShell } from './StationShell';

interface Station4DraftingProps {
  scopeKey: string;
  config: ProjectConfig;
  experienceLevel: AssistantExperienceLevel;
  currentTitle: string;
  docHtml: string;
  activeSectionKind: ActiveSpecialistKind;
  activeSectionLabel: string;
  precedingHeading: string;
  headings: string[];
  activeParagraphText: string;
  abstractAudit: AbstractAuditReport;
  citations: CslReference[];
  readingNotes: ReadingNoteCard[];
  currentWordCount: number;
  reviewReason?: string;
  onInsertHtml: (html: string) => void;
  onInsertConnector: (term: string) => void;
  onOpenConnectorsModal: () => void;
  onOpenSourcesTrail: () => void;
  onNavigate: (id: JourneyStationId) => void;
  onDismissReview?: () => void;
}

export const Station4Drafting: React.FC<Station4DraftingProps> = ({
  scopeKey,
  config,
  experienceLevel,
  currentTitle,
  docHtml,
  activeSectionKind,
  activeSectionLabel,
  precedingHeading,
  headings,
  activeParagraphText,
  abstractAudit,
  citations,
  readingNotes,
  currentWordCount,
  reviewReason,
  onInsertHtml,
  onInsertConnector,
  onOpenConnectorsModal,
  onOpenSourcesTrail,
  onNavigate,
  onDismissReview,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const en = uiLocale === 'en';
  const recipe = SECTION_RECIPES[activeSectionKind];
  const isAbstract = activeSectionKind === 'resumo';
  const phaseId: AcademicPhaseId = isAbstract ? 'introducao' : activeSectionKind;

  const [showBlocked, setShowBlocked] = useState(false);
  const [showArgSpecialist, setShowArgSpecialist] = useState(false);
  const [showExtras, setShowExtras] = useState(false);

  const starters = en ? recipe.startersEn : recipe.startersPt;
  const moves = en ? recipe.movesEn : recipe.movesPt;

  return (
    <StationShell
      stationId="estacao-4"
      orderBadge="4"
      title={pick('Escrita Guiada', 'Guided Writing')}
      experienceLevel={experienceLevel}
      reviewReason={reviewReason}
      prevStationId="estacao-3"
      prevLabel={pick('Estrutura', 'Plan')}
      nextStationId="estacao-5"
      nextLabel={pick('Rever nas 4 voltas', 'Quality passes')}
      onNavigate={onNavigate}
      onDismissReview={onDismissReview}
    >
      {/* Active section banner (calm, single line) */}
      <div
        className="px-3 py-2 rounded-md border flex items-center justify-between gap-2 text-[13px]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="min-w-0">
          <span className="text-[var(--text-subtle)]">{pick('Cursor em: ', 'Cursor in: ')}</span>
          <strong className="text-[var(--text-ink)]">{activeSectionLabel}</strong>
        </div>
        <button
          type="button"
          onClick={onOpenSourcesTrail}
          className="text-[12.5px] font-medium hover:underline cursor-pointer shrink-0"
          style={{ color: 'var(--accent-ink)' }}
        >
          {pick('Abrir Leituras', 'Open Sources')}
        </button>
      </div>

      {/* Specialized card strictly triggered by active cursor section */}
      {isAbstract ? (
        <div className="space-y-2.5">
          <AbstractSpecialistCard audit={abstractAudit} onInsertHtml={onInsertHtml} />
          <TitleAbstractGuideCard
            scopeKey={scopeKey}
            currentTitle={currentTitle}
            docHtml={docHtml}
            defaultOpen={false}
            onInsertHtml={onInsertHtml}
          />
        </div>
      ) : (
        <section
          className="rounded-lg border p-3 space-y-2.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <h3 className="text-[14.5px] font-semibold text-[var(--text-ink)]">
            {en ? recipe.titleEn : recipe.titlePt}
          </h3>
          <p className="text-[13px] text-[var(--text-muted)] leading-snug">
            {en ? recipe.goalEn : recipe.goalPt}
          </p>
          <ul className="space-y-1 text-[13px] text-[var(--text-ink)] list-decimal pl-4">
            {moves.map((m, i) => (
              <li key={i} className="leading-snug">
                {m}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Anchor reminder for Introduction / Conclusion / Results */}
      {!isAbstract && config.compass.researchQuestion.trim() && (
        <div
          className="px-3 py-2 rounded-md border text-[12.5px] space-y-0.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--text-subtle)]">
              {pick('Âncora — Pergunta de Partida', 'Anchor — Research Question')}
            </span>
            <button
              type="button"
              onClick={() => onInsertHtml(`<p>${config.compass.researchQuestion}</p>`)}
              className="text-[12px] font-medium hover:underline cursor-pointer"
              style={{ color: 'var(--accent-ink)' }}
            >
              {pick('Inserir', 'Insert')}
            </button>
          </div>
          <p className="text-[var(--text-ink)] italic leading-snug">
            “{config.compass.researchQuestion}”
          </p>
        </div>
      )}

      {/* "Estou bloqueado" helper with starters + link to full ConnectorsModal */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          onClick={() => setShowBlocked((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-left text-[13.5px] font-semibold cursor-pointer hover:bg-[var(--bg-surface)]"
          style={{ color: 'var(--accent-ink)' }}
        >
          <span className="inline-flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            {pick('Estou bloqueado — dá-me um arranque', 'I am stuck — give me a starter')}
          </span>
          {showBlocked ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {showBlocked && (
          <div
            className="p-3 border-t space-y-2.5 text-[13px]"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="space-y-1.5">
              <div className="text-[12px] font-semibold text-[var(--text-subtle)] uppercase tracking-wide">
                {pick('Frases para começar nesta secção', 'Section starter phrases')}
              </div>
              {starters.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onInsertHtml(`<p>${s}</p>`)}
                  className="w-full text-left px-2.5 py-1.5 rounded border flex items-center justify-between gap-2 hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  <span className="font-editorial-prose italic text-[13.5px]">“{s}”</span>
                  <Plus className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
                </button>
              ))}
            </div>

            {!isAbstract && (
              <div
                className="p-2 rounded border space-y-1 text-[12.5px]"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                <div>
                  <strong style={{ color: 'var(--danger-ink)' }}>{pick('Fraco: ', 'Weak: ')}</strong>
                  <span className="text-[var(--text-muted)]">{en ? recipe.weakEn : recipe.weakPt}</span>
                </div>
                <div>
                  <strong style={{ color: 'var(--ok-ink)' }}>{pick('Forte: ', 'Strong: ')}</strong>
                  <span className="text-[var(--text-ink)]">{en ? recipe.strongEn : recipe.strongPt}</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenConnectorsModal}
              className="w-full px-2.5 py-1.5 rounded border text-[13px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[var(--bg-surface)] cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-ink)',
              }}
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              <span>
                {pick(
                  'Escolher conectivo por intenção (janela completa)…',
                  'Browse connectors by intention (full window)…'
                )}
              </span>
            </button>
            <p className="text-[12px] text-[var(--text-subtle)] text-center">
              {pick(
                'Atalho rápido: clique direito dentro do editor → Inserir conectivo.',
                'Shortcut: right-click inside the editor → Insert connector.'
              )}
            </p>
          </div>
        )}
      </div>

      {/* Paragraph Specialist (only in body sections) */}
      {!isAbstract && (
        <TsacParagraphCard
          activeParagraphText={activeParagraphText}
          phaseId={phaseId}
          phaseLabel={activeSectionLabel}
          onInsertHtml={onInsertHtml}
        />
      )}

      {/* Argument Specialist (strictly on-demand, collapsed by default) */}
      {!isAbstract &&
        (activeSectionKind === 'referencial' ||
          activeSectionKind === 'discussao' ||
          activeSectionKind === 'introducao') && (
          <div
            className="rounded-lg border overflow-hidden"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <button
              type="button"
              onClick={() => setShowArgSpecialist((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between text-left text-[13.5px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                {pick('Quero reforçar este argumento', 'Strengthen this argument')}
              </span>
              {showArgSpecialist ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {showArgSpecialist && (
              <div className="p-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <ArgumentationPanel
                  scopeKey={scopeKey}
                  activeParagraphText={activeParagraphText}
                  precedingHeading={precedingHeading}
                  headings={headings}
                  compass={config.compass}
                  readingNotes={readingNotes}
                  citations={citations}
                  onOpenCitations={onOpenSourcesTrail}
                  onInsertHtml={onInsertHtml}
                  onInsertConnector={onInsertConnector}
                />
              </div>
            )}
          </div>
        )}

      {/* Optional extras tucked away cleanly */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          onClick={() => setShowExtras((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-left text-[13px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-surface)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            {pick('Apoios opcionais (Temporizador & IA)', 'Optional aids (Timer & AI)')}
          </span>
          {showExtras ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {showExtras && (
          <div className="p-2.5 border-t space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
            <WritingSessionCard currentWordCount={currentWordCount} />
            <AiSuggestCard
              title={currentTitle}
              modeLabel={config.mode}
              objective={config.compass.generalObjective}
              excerptText={activeParagraphText}
              fullText={activeParagraphText}
              defaultOpen={false}
              headingLabel={pick('Consultor IA (Opcional)', 'Optional AI Coach')}
              offlineHint={pick(
                'Quando estiveres offline, usa os especialistas de secção e o botão “Estou bloqueado”.',
                'When offline, rely on the section specialist and “I am stuck” starters.'
              )}
            />
          </div>
        )}
      </div>
    </StationShell>
  );
};
