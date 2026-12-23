import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import type {
  AssistantExperienceLevel,
  BrainstormCategory,
  ChecklistSectionLinkMap,
  CslReference,
  InstitutionProfile,
  OutlineNode,
  ProjectConfig,
  SourceRef,
  WritingAnalysisReport,
  WritingStyleId,
} from '../../../types/editor';
import { SOURCE_REFS } from '../../../data/academicCatalog';
import { GRAMMAR_CARDS } from '../../../data/editorialData';
import { QUALITY_PASSES } from '../../../data/journeyCatalog';
import type { JourneyStationId, QualityPassId } from '../../../utils/journeyEngine';
import type { CrossInsight } from '../../../utils/crossReasoning';
import {
  resolveAcademicProfileDefaults,
  runCalibratedStyleChecks,
  type PreDeliveryAuditReport,
  type VoiceOverride,
} from '../../../utils/onda1Audit';
import { PreDeliveryShieldCard } from '../PreDeliveryShieldCard';
import { ReviewDiagnosticsBlock } from '../ReviewDiagnosticsBlock';
import { RigourConcisionCard } from '../RigourConcisionCard';
import { ReviewJuryPanel } from '../ReviewJuryPanel';
import { WritingGuidePanel } from '../WritingGuidePanel';
import { useUiLocale } from '../../../contexts/UiLocaleContext';
import { StationShell } from './StationShell';

function resolveIssueSourceRef(ruleRef: string): SourceRef {
  if (/cap\.?\s*(xiii|xii|xi|x|ix|viii)/i.test(ruleRef)) return SOURCE_REFS.ECO_TESE;
  if (/absolut|contraponto|argument/i.test(ruleRef)) return SOURCE_REFS.WESTON_ARG;
  if (/tese|alega|evidênci|evidenci/i.test(ruleRef)) return SOURCE_REFS.TOULMIN_ARG;
  if (/problema|tema|título|titulo/i.test(ruleRef)) return SOURCE_REFS.BOOTH_CRAFT;
  return SOURCE_REFS.APA7;
}

function findMatchingGrammarTitle(ruleRef: string): string | null {
  const norm = ruleRef.toLowerCase();
  const byChapter = GRAMMAR_CARDS.find((card) => {
    const ch = card.chapter.toLowerCase().replace(/\s+/g, '');
    return norm.replace(/\s+/g, '').includes(ch.split('&')[0]);
  });
  if (byChapter) return byChapter.title;
  const byKeyword = GRAMMAR_CARDS.find((card) =>
    card.title
      .toLowerCase()
      .split('/')
      .some((part) => {
        const clean = part.trim();
        return clean.length >= 3 && norm.includes(clean);
      })
  );
  return byKeyword ? byKeyword.title : GRAMMAR_CARDS[0]?.title || null;
}

interface Station5QualityProps {
  scopeKey: string;
  config: ProjectConfig;
  activeProfile: InstitutionProfile;
  experienceLevel: AssistantExperienceLevel;
  currentTitle?: string;
  docHtml: string;
  headings: string[];
  paragraphs: string[];
  outline: OutlineNode[];
  citations: CslReference[];
  checkedChecklistIds: Record<string, boolean>;
  checklistSectionLinks: ChecklistSectionLinkMap;
  report: WritingAnalysisReport;
  activeStyleId: WritingStyleId;
  crossInsights: CrossInsight[];
  preDeliveryAudit: PreDeliveryAuditReport;
  predatoryChecks: Record<string, boolean>;
  dismissedIds: Record<string, boolean>;
  reviewReason?: string;
  onStyleChange: (styleId: WritingStyleId) => void;
  onTogglePredatoryCheck: (id: string) => void;
  onDismissAlert: (id: string, reason?: 'resolvido' | 'intencional', title?: string) => void;
  onRestoreDismissed?: () => void;
  onJumpToBrainstormCategory?: (category: BrainstormCategory, starter: string) => void;
  onChangeConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onJumpToParagraph: (idx: number) => void;
  onJumpToOutlineIndex: (idx: number) => void;
  onApplyQuickFix: (find: string, replace: string) => void;
  onInsertHtml: (html: string) => void;
  onInsertPrismaDiagram: (caption: string, svgDataUrl: string) => void;
  onToggleChecklistItem: (id: string) => void;
  onSetChecklistSectionLink: (itemId: string, headingText: string) => void;
  onBulkSetChecklistLinks: (nextMap: ChecklistSectionLinkMap) => void;
  onNavigate: (id: JourneyStationId) => void;
  onDismissReview?: () => void;
}

export const Station5Quality: React.FC<Station5QualityProps> = ({
  scopeKey,
  config,
  activeProfile,
  experienceLevel,
  currentTitle = '',
  docHtml,
  headings,
  paragraphs,
  outline,
  citations,
  checkedChecklistIds,
  checklistSectionLinks,
  report,
  activeStyleId,
  crossInsights,
  preDeliveryAudit,
  predatoryChecks,
  dismissedIds,
  reviewReason,
  onStyleChange,
  onTogglePredatoryCheck,
  onDismissAlert,
  onRestoreDismissed,
  onJumpToBrainstormCategory,
  onChangeConfig,
  onJumpToParagraph,
  onJumpToOutlineIndex,
  onApplyQuickFix,
  onInsertHtml,
  onInsertPrismaDiagram,
  onToggleChecklistItem,
  onSetChecklistSectionLink,
  onBulkSetChecklistLinks,
  onNavigate,
  onDismissReview,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const en = uiLocale === 'en';
  const [pass, setPass] = useState<QualityPassId>('coerencia');
  const [voiceOverride, setVoiceOverride] = useState<VoiceOverride>('auto');
  const [expandedWhyIds, setExpandedWhyIds] = useState<Record<string, boolean>>({});
  const [showWritingGuide, setShowWritingGuide] = useState(false);
  const [highlightedGrammarTitle, setHighlightedGrammarTitle] = useState<string | null>(null);

  const activePassMeta = QUALITY_PASSES.find((p) => p.id === pass) || QUALITY_PASSES[0];

  const academicProfile = useMemo(
    () => resolveAcademicProfileDefaults(config.mode, voiceOverride),
    [config.mode, voiceOverride]
  );

  const calibratedAlerts = useMemo(
    () =>
      runCalibratedStyleChecks({
        title: currentTitle || headings[0] || '',
        objective: config.compass.generalObjective || '',
        paragraphs,
        headings,
        modeId: config.mode,
        voiceOverride,
        dismissedIds,
        locale: uiLocale,
      }),
    [currentTitle, config.compass.generalObjective, config.mode, paragraphs, headings, voiceOverride, dismissedIds, uiLocale]
  );

  const dismissedCount = useMemo(
    () => Object.keys(dismissedIds).filter((k) => dismissedIds[k]).length,
    [dismissedIds]
  );

  const handleToggleWhy = (key: string) => {
    setExpandedWhyIds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleJumpToRuleInGuia = (ruleRef: string) => {
    setHighlightedGrammarTitle(findMatchingGrammarTitle(ruleRef));
    setShowWritingGuide(true);
  };

  return (
    <StationShell
      stationId="estacao-5"
      orderBadge="5"
      title={pick('Costura & Qualidade', 'Cohesion & Quality')}
      experienceLevel={experienceLevel}
      reviewReason={reviewReason}
      prevStationId="estacao-4"
      prevLabel={pick('Escrita', 'Writing')}
      nextStationId="estacao-6"
      nextLabel={pick('Entrega & Defesa', 'Delivery & Defense')}
      onNavigate={onNavigate}
      onDismissReview={onDismissReview}
    >
      {/* 4 Short Independent Passes */}
      <div
        className="grid grid-cols-2 gap-1.5"
        role="tablist"
        aria-label={pick('Quatro voltas de revisão', 'Four quality review passes')}
      >
        {QUALITY_PASSES.map((qp) => {
          const active = pass === qp.id;
          return (
            <button
              key={qp.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setPass(qp.id)}
              className="px-2.5 py-2 rounded-md border text-left cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                color: active ? 'var(--accent-ink)' : 'var(--text-ink)',
              }}
            >
              <div className="text-[12.5px] font-semibold">
                {qp.order}. {en ? qp.labelEn : qp.labelPt}
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-[13px] text-[var(--text-muted)] leading-snug">
        {en ? activePassMeta.descEn : activePassMeta.descPt}
      </p>

      {/* Pass 1: Coerência */}
      {pass === 'coerencia' && (
        <div className="space-y-2.5">
          {crossInsights.length === 0 ? (
            <div
              className="p-3 rounded-lg border flex items-center gap-2 text-[13.5px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--ok-ink)',
                color: 'var(--text-ink)',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--ok-ink)' }} />
              <span>
                {pick(
                  'Não foram detetadas quebras graves de coerência entre pergunta, objetivos e capítulos.',
                  'No major coherence gaps detected between question, objectives, and chapters.'
                )}
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              {crossInsights.map((insight) => (
                <div
                  key={insight.id}
                  className="p-2.5 rounded-lg border space-y-1 text-[13px]"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor:
                      insight.priority === 'alta' ? 'var(--warn-ink)' : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-start gap-1.5 font-semibold text-[var(--text-ink)]">
                    <AlertTriangle
                      className="w-3.5 h-3.5 shrink-0 mt-0.5"
                      style={{
                        color:
                          insight.priority === 'alta' ? 'var(--warn-ink)' : 'var(--accent-ink)',
                      }}
                    />
                    <span>{insight.title}</span>
                  </div>
                  <p className="text-[var(--text-muted)] leading-snug">{insight.detail}</p>
                </div>
              ))}
            </div>
          )}

          <ReviewJuryPanel
            scopeKey={scopeKey}
            config={config}
            activeProfile={activeProfile}
            currentTitle={headings[0] || ''}
            docHtml={docHtml}
            outline={outline}
            analysis={report}
            citations={citations}
            checkedIds={checkedChecklistIds}
            checklistSectionLinks={checklistSectionLinks}
            requestedJurySub={{ sub: 'amarracao', signal: 1 }}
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

      {/* Pass 2: Fontes & Integridade */}
      {pass === 'fontes' && (
        <div className="space-y-2.5">
          <PreDeliveryShieldCard
            report={preDeliveryAudit}
            showPredatoryCheck={true}
            predatoryChecks={predatoryChecks}
            dismissedIds={dismissedIds}
            onDismissAlert={onDismissAlert}
            onTogglePredatoryCheck={onTogglePredatoryCheck}
            onJumpToParagraph={onJumpToParagraph}
          />
          <button
            type="button"
            onClick={() => onNavigate('leituras')}
            className="w-full px-3 py-2 rounded-md border text-[13px] font-semibold cursor-pointer hover:bg-[var(--bg-surface)]"
            style={{
              borderColor: 'var(--accent-ink)',
              color: 'var(--accent-ink)',
            }}
          >
            {pick('Abrir Trilho de Leituras & Fontes →', 'Open Readings & Sources Trail →')}
          </button>
        </div>
      )}

      {/* Pass 3: Clareza & Tom */}
      {pass === 'clareza' && (
        <div className="space-y-3">
          <RigourConcisionCard
            docHtml={docHtml}
            libraryCount={citations.length}
            onJumpToParagraph={onJumpToParagraph}
            onInsertHtml={onInsertHtml}
          />

          <ReviewDiagnosticsBlock
            report={report}
            activeStyleId={activeStyleId}
            errorCount={report.issues.filter((i) => i.severity === 'error').length}
            warnCount={report.issues.filter((i) => i.severity === 'warning').length}
            expandedWhyIds={expandedWhyIds}
            toggleWhy={handleToggleWhy}
            resolveIssueSourceRef={resolveIssueSourceRef}
            onStyleChange={onStyleChange}
            onJumpToParagraph={onJumpToParagraph}
            onApplyQuickFix={onApplyQuickFix}
            onJumpToBrainstormCategory={(category, starter) => {
              if (onJumpToBrainstormCategory) {
                onJumpToBrainstormCategory(category, starter);
              } else {
                onNavigate('estacao-1');
              }
            }}
            onJumpToRuleInGuia={handleJumpToRuleInGuia}
            academicProfile={academicProfile}
            voiceOverride={voiceOverride}
            onChangeVoiceOverride={setVoiceOverride}
            calibratedAlerts={calibratedAlerts}
            dismissedIds={dismissedIds}
            dismissedCount={dismissedCount}
            onDismissAlert={onDismissAlert}
            onRestoreDismissed={onRestoreDismissed}
          />

          <div
            className="rounded-lg border overflow-hidden"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <button
              type="button"
              data-testid="drawer-writing-guide-toggle"
              aria-expanded={showWritingGuide}
              onClick={() => setShowWritingGuide((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between text-left text-[13.5px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
                <span>{pick('Guia rápido de gramática e boas práticas', 'Quick grammar & best practices guide')}</span>
              </span>
              {showWritingGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {showWritingGuide && (
              <div className="p-2.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <WritingGuidePanel highlightedGrammarTitle={highlightedGrammarTitle} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pass 4: Normas & Entrega */}
      {pass === 'normas' && (
        <ReviewJuryPanel
          scopeKey={scopeKey}
          config={config}
          activeProfile={activeProfile}
          currentTitle={headings[0] || ''}
          docHtml={docHtml}
          outline={outline}
          analysis={report}
          citations={citations}
          checkedIds={checkedChecklistIds}
          checklistSectionLinks={checklistSectionLinks}
          requestedJurySub={{ sub: 'normas', signal: 1 }}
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
      )}
    </StationShell>
  );
};
