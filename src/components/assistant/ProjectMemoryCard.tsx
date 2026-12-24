import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, EyeOff, GitBranch, Layers, RotateCcw } from 'lucide-react';
import {
  getDismissReasonLabel,
  getSectionMaturityLabel,
  SECTION_MATURITY_ORDER,
  type ProjectMemorySnapshot,
} from '../../utils/projectMemory';
import {
  getCrossInsightKindLabel,
  getCrossInsightPriorityLabel,
  type CrossInsight,
  type CrossInsightPriority,
  type CrossReasoningReport,
} from '../../utils/crossReasoning';
import {
  formatRelativeSessionTime,
  getSessionActionKindLabel,
} from '../../utils/sessionContinuity';
import type {
  DismissedAlertReason,
  SectionMaturityLevel,
  SessionActionEntry,
} from '../../utils/assistantStorage';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface ProjectMemoryCardProps {
  snapshot: ProjectMemorySnapshot;
  crossReasoning?: CrossReasoningReport;
  recentActions?: SessionActionEntry[];
  isAcademicMode: boolean;
  onJumpToOutlineIndex: (indexInParent: number) => void;
  onSetSectionMaturity: (sectionKey: string, level: SectionMaturityLevel | null) => void;
  onRestoreAlert: (alertId: string) => void;
  onRestoreAllAlerts: () => void;
  onExecuteInsight?: (insight: CrossInsight) => void;
  onDismissInsight?: (id: string, reason: DismissedAlertReason, title: string) => void;
  canEvolveProposal?: boolean;
  hasEvolutionBackup?: boolean;
  onOpenEvolveModal?: () => void;
  onRestoreOriginalProposal?: () => void;
  controlledOpen?: boolean;
  onControlledOpenChange?: (next: boolean) => void;
  hideTriggerBar?: boolean;
}

function insightPriorityColor(priority: CrossInsightPriority): string {
  switch (priority) {
    case 'alta':
      return 'var(--warn-ink)';
    case 'media':
      return 'var(--accent-ink)';
    case 'baixa':
    default:
      return 'var(--text-subtle)';
  }
}

function maturityTextColor(level: SectionMaturityLevel): string {
  switch (level) {
    case 'pronta':
      return 'var(--ok-ink)';
    case 'em-revisao':
      return 'var(--warn-ink)';
    case 'com-fontes':
      return 'var(--accent-ink)';
    case 'rascunho':
      return 'var(--text-ink)';
    case 'vazia':
    default:
      return 'var(--text-subtle)';
  }
}

export const ProjectMemoryCard: React.FC<ProjectMemoryCardProps> = ({
  snapshot,
  crossReasoning,
  recentActions = [],
  isAcademicMode,
  onJumpToOutlineIndex,
  onSetSectionMaturity,
  onRestoreAlert,
  onRestoreAllAlerts,
  onExecuteInsight,
  onDismissInsight,
  canEvolveProposal = false,
  hasEvolutionBackup = false,
  onOpenEvolveModal,
  onRestoreOriginalProposal,
  controlledOpen,
  onControlledOpenChange,
  hideTriggerBar = false,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (updater: boolean | ((prev: boolean) => boolean)) => {
    const next = typeof updater === 'function' ? updater(open) : updater;
    if (controlledOpen !== undefined) {
      onControlledOpenChange?.(next);
    } else {
      setInternalOpen(next);
    }
  };
  const [showAllInsights, setShowAllInsights] = useState(false);

  const activeAlertsTotal = snapshot.activeAlerts.length;
  const allInsights = crossReasoning?.insights || [];
  const visibleInsights = showAllInsights ? allInsights : allInsights.slice(0, 3);
  const extraInsightsCount = Math.max(0, allInsights.length - 3);
  const highPriorityCount = crossReasoning?.highPriorityCount || 0;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleJumpOutlineAndClose = (idx: number) => {
    onJumpToOutlineIndex(idx);
    setOpen(false);
  };

  const handleExecuteAndClose = onExecuteInsight
    ? (insight: CrossInsight) => {
        onExecuteInsight(insight);
        setOpen(false);
      }
    : undefined;

  if (hideTriggerBar && !open) return null;

  return (
    <section
      aria-label={pick('Retrato unificado do trabalho', 'Unified project snapshot')}
      className={hideTriggerBar ? 'relative shrink-0 z-30' : 'relative border-b shrink-0 z-30'}
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {!hideTriggerBar && (
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        data-testid="project-memory-toggle"
        className="w-full px-3 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-elevated)] transition-colors"
      >
        <div className="min-w-0 flex-1 flex items-center gap-1.5 text-[13.5px]">
          <Layers className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[var(--text-ink)] whitespace-nowrap shrink-0">
            {pick('Retrato', 'Snapshot')}
          </span>
          <span className="text-[var(--text-subtle)] shrink-0" aria-hidden="true">·</span>
          <span className="min-w-0 text-[var(--text-muted)] truncate tabular-nums">
            {snapshot.sectionsTotalCount > 0
              ? `${snapshot.sectionsReadyCount}/${snapshot.sectionsTotalCount} ${pick('prontas', 'ready')}`
              : pick('Sem secções', 'No sections')}
            {isAcademicMode && (
              <>
                {' · '}
                {snapshot.sources.citedReferencesCount}/{snapshot.sources.totalReferences} {pick('fontes', 'refs')}
              </>
            )}
            {' · '}
            {activeAlertsTotal} {pick('ativo(s)', 'active')}
            {snapshot.dismissedCount > 0 && highPriorityCount === 0 &&
              ` (${snapshot.dismissedCount} ${pick('sil.', 'muted')})`}
          </span>
          {highPriorityCount > 0 && (
            <>
              <span className="text-[var(--text-subtle)] shrink-0" aria-hidden="true">·</span>
              <span className="font-semibold text-[var(--warn-ink)] whitespace-nowrap shrink-0 tabular-nums">
                {highPriorityCount} {pick('prio.', 'prio.')}
              </span>
            </>
          )}
        </div>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
        )}
      </button>
      )}

      {open && (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 z-20"
            onClick={() => setOpen(false)}
          />
          <div
            data-testid="project-memory-drawer"
            className="absolute left-0 right-0 top-full z-30 px-3 pb-3 pt-2 border-b shadow-xl space-y-3 text-[14px] max-h-[52vh] overflow-y-auto"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
          {/* Cross-Reasoning Priorities (Onda 5) */}
          {crossReasoning && (
            <div
              className="pb-2.5 border-b space-y-1.5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-[13.5px] font-semibold text-[var(--text-subtle)]">
                  {pick('Prioridades agora', 'Top priorities now')} ({allInsights.length})
                </h4>
                {extraInsightsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllInsights((v) => !v)}
                    className="text-[13px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {showAllInsights
                      ? pick('Mostrar menos', 'Show fewer')
                      : pick(`Ver mais (${extraInsightsCount})`, `Show more (${extraInsightsCount})`)}
                  </button>
                )}
              </div>

              {visibleInsights.length === 0 ? (
                <p className="text-[13.5px] text-[var(--text-muted)]">
                  {pick(
                    'Nenhuma pendência cruzada prioritária neste momento.',
                    'No cross-section priority issues right now.'
                  )}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {visibleInsights.map((insight) => (
                    <article
                      key={insight.id}
                      data-testid={`cross-insight-${insight.id}`}
                      className="p-2 rounded border space-y-1"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="truncate">
                          <span
                            className="font-semibold"
                            style={{ color: insightPriorityColor(insight.priority) }}
                          >
                            {getCrossInsightPriorityLabel(insight.priority, uiLocale)}
                          </span>
                          <span className="text-[var(--text-subtle)]" aria-hidden="true"> · </span>
                          <span className="text-[var(--text-subtle)]">
                            {getCrossInsightKindLabel(insight.kind, uiLocale)}
                          </span>
                          {insight.isCurrentSection && (
                            <>
                              <span className="text-[var(--text-subtle)]" aria-hidden="true"> · </span>
                              <span className="text-[var(--accent-ink)] font-medium">
                                {pick('Nesta secção', 'Current section')}
                              </span>
                            </>
                          )}
                        </span>
                      </div>

                      <div className="font-semibold text-[13.5px] text-[var(--text-ink)] leading-snug">
                        {insight.title}
                      </div>
                      <p className="text-[13px] text-[var(--text-muted)] leading-snug">
                        {insight.detail}
                      </p>

                      <div className="pt-0.5 flex items-center justify-between gap-1.5 flex-wrap">
                        {handleExecuteAndClose && (
                          <button
                            type="button"
                            onClick={() => handleExecuteAndClose(insight)}
                            className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                          >
                            <span>{insight.ctaLabel}</span>
                            <ArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
                          </button>
                        )}
                        {onDismissInsight && (
                          <div className="inline-flex items-center gap-1 ml-auto">
                            <button
                              type="button"
                              onClick={() => onDismissInsight(insight.id, 'resolvido', insight.title)}
                              aria-label={`${pick('Marcar prioridade como resolvida', 'Mark priority resolved')}: ${insight.title}`}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[12.5px] font-medium text-[var(--ok-ink)] hover:bg-[var(--bg-canvas)] cursor-pointer whitespace-nowrap"
                              style={{ borderColor: 'var(--border-hairline)' }}
                            >
                              <Check className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>{pick('Resolvido', 'Resolved')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDismissInsight(insight.id, 'intencional', insight.title)}
                              aria-label={`${pick('Marcar prioridade como intencional', 'Mark priority intentional')}: ${insight.title}`}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[12.5px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] cursor-pointer whitespace-nowrap"
                              style={{ borderColor: 'var(--border-hairline)' }}
                            >
                              <EyeOff className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>{pick('Intencional', 'Intentional')}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Cross-panel Planning & Sources Summary */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <h4 className="text-[13.5px] font-semibold text-[var(--text-subtle)]">
                {pick('Estado geral do trabalho', 'Overall project state')}
              </h4>
              <span className="text-[13.5px] font-medium text-[var(--text-ink)]">
                {snapshot.readinessLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[13.5px] text-[var(--text-muted)] tabular-nums">
              {isAcademicMode && (
                <div className="flex items-center justify-between gap-2">
                  <span>{pick('Bússola', 'Compass')}</span>
                  <span className="font-code text-[var(--text-ink)]">
                    {snapshot.planning.compassCompletedCount}/{snapshot.planning.compassTotalCount}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span>{pick('Mural de Ideias', 'Idea Board')}</span>
                <span className="font-code text-[var(--text-ink)]">
                  {snapshot.planning.brainstormCardsCount}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>{pick('Respostas 20Q', '20Q answers')}</span>
                <span className="font-code text-[var(--text-ink)]">
                  {snapshot.planning.twentyQAnsweredCount}
                </span>
              </div>
              {isAcademicMode && (
                <div className="flex items-center justify-between gap-2">
                  <span>{pick('Movimentos / Fases', 'Phase moves')}</span>
                  <span className="font-code text-[var(--text-ink)]">
                    {snapshot.planning.phaseMovesCompletedCount}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span>{pick('Fichas de leitura', 'Reading notes')}</span>
                <span className="font-code text-[var(--text-ink)]">
                  {snapshot.sources.readingNotesCount}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>{pick('Guias práticos', 'Mini-guides')}</span>
                <span className="font-code text-[var(--text-ink)]">
                  {snapshot.planning.miniGuideChecksCompletedCount}
                </span>
              </div>
              {isAcademicMode && snapshot.sources.orphanReferencesCount > 0 && (
                <div className="col-span-2 flex items-center justify-between gap-2 pt-0.5 text-[var(--warn-ink)]">
                  <span>{pick('Fontes na biblioteca ainda sem citação', 'Library refs not yet cited')}</span>
                  <span className="font-code font-semibold">
                    {snapshot.sources.orphanReferencesCount}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Section-by-section Maturity Map */}
          <div
            className="pt-2.5 border-t space-y-1.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <h4 className="text-[13.5px] font-semibold text-[var(--text-subtle)]">
                {pick('Maturidade por secção', 'Maturity by section')}
              </h4>
              <span className="text-[13px] text-[var(--text-subtle)] tabular-nums">
                {snapshot.sectionsReadyCount}/{snapshot.sectionsTotalCount} {pick('prontas', 'ready')}
              </span>
            </div>

            {snapshot.sections.length === 0 ? (
              <p className="text-[13.5px] text-[var(--text-muted)]">
                {pick(
                  'Adicione títulos de secção ou gere o esqueleto para acompanhar cada capítulo aqui.',
                  'Add section headings or generate the outline to track each chapter here.'
                )}
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                {snapshot.sections.map((sec) => (
                  <div
                    key={sec.key}
                    className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="min-w-0 flex-1">
                      {sec.outlineIndex !== null ? (
                        <button
                          type="button"
                          onClick={() => handleJumpOutlineAndClose(sec.outlineIndex!)}
                          className="block w-full text-left font-medium text-[var(--text-ink)] hover:text-[var(--accent-ink)] truncate cursor-pointer"
                          title={sec.heading}
                        >
                          {sec.heading}
                        </button>
                      ) : (
                        <span className="block font-medium text-[var(--text-ink)] truncate" title={sec.heading}>
                          {sec.heading}
                        </span>
                      )}
                      <div className="text-[13px] text-[var(--text-subtle)] tabular-nums truncate">
                        {sec.wordCount} {pick('pal.', 'w')}
                        {sec.citationCount > 0 && ` · ${sec.citationCount} ${pick('cit.', 'cite')}`}
                        {sec.alertCount > 0 && ` · ${sec.alertCount} ${pick('alerta(s)', 'alert(s)')}`}
                        {sec.isManualOverride && ` · ${pick('Manual', 'Manual')}`}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <select
                        aria-label={`${pick('Estado da secção', 'Section status')}: ${sec.heading}`}
                        value={sec.isManualOverride ? sec.maturity : '__auto__'}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__auto__') {
                            onSetSectionMaturity(sec.key, null);
                          } else {
                            onSetSectionMaturity(sec.key, val as SectionMaturityLevel);
                          }
                        }}
                        className="py-0.5 px-1.5 rounded border text-[13px] font-medium cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-hairline)',
                          color: maturityTextColor(sec.maturity),
                        }}
                      >
                        <option value="__auto__">
                          {pick('Auto', 'Auto')} ({getSectionMaturityLabel(sec.autoMaturity, uiLocale)})
                        </option>
                        {SECTION_MATURITY_ORDER.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {getSectionMaturityLabel(lvl, uiLocale)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Silenced Alerts Memory */}
          <div
            className="pt-2.5 border-t space-y-1.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[13.5px] font-semibold text-[var(--text-subtle)]">
                {pick('Alertas silenciados', 'Silenced alerts')} ({snapshot.dismissedCount})
              </h4>
              {snapshot.dismissedCount > 1 && (
                <button
                  type="button"
                  onClick={onRestoreAllAlerts}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                  <span>{pick('Reativar todos', 'Restore all')}</span>
                </button>
              )}
            </div>

            {snapshot.dismissedAlerts.length === 0 ? (
              <p className="text-[13.5px] text-[var(--text-muted)]">
                {pick(
                  'Quando marcar um aviso como Resolvido ou Intencional na aba Revisão, ele fica guardado aqui.',
                  'When you mark an alert as Resolved or Intentional in Review, it is remembered here.'
                )}
              </p>
            ) : (
              <div className="space-y-1.5">
                {snapshot.dismissedAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="p-2 rounded border flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-[13.5px] text-[var(--text-ink)] truncate">
                        {alert.title}
                      </div>
                      <div className="text-[13px] text-[var(--text-subtle)]">
                        {getDismissReasonLabel(alert.dismissReason || 'intencional', uiLocale)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestoreAlert(alert.id)}
                      aria-label={`${pick('Reativar alerta', 'Restore alert')}: ${alert.title}`}
                      className="px-2 py-0.5 rounded border text-[13px] font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer shrink-0 whitespace-nowrap"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {pick('Reativar', 'Restore')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Decisions Memory (Onda 6) */}
          {recentActions.length > 0 && (
            <div
              className="pt-2.5 border-t space-y-1.5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <h4 className="text-[13.5px] font-semibold text-[var(--text-subtle)]">
                {pick('Últimas decisões', 'Recent decisions')} ({recentActions.length})
              </h4>
              <ul className="space-y-1">
                {recentActions.slice(0, 4).map((entry) => (
                  <li
                    key={`${entry.id}-${entry.timestamp}`}
                    className="flex items-baseline justify-between gap-2 text-[13px]"
                  >
                    <span className="min-w-0 truncate text-[var(--text-ink)]" title={entry.label}>
                      <span className="text-[var(--text-subtle)]">
                        {getSessionActionKindLabel(entry.kind, uiLocale)}:{' '}
                      </span>
                      {entry.label}
                    </span>
                    <span className="text-[var(--text-subtle)] whitespace-nowrap shrink-0 tabular-nums">
                      {formatRelativeSessionTime(entry.timestamp, snapshot.generatedAt, uiLocale)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Onda 7: Proposal Evolution CTA or Provenance Rollback */}
          {canEvolveProposal && onOpenEvolveModal && (
            <div
              className="pt-2.5 border-t flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <span className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text-ink)] min-w-0 truncate">
                <GitBranch className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {pick('Projeto pronto? Evolua sem reescrever.', 'Ready? Evolve without rewriting.')}
                </span>
              </span>
              <button
                type="button"
                onClick={onOpenEvolveModal}
                className="text-[13.5px] font-semibold text-[var(--accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {pick('Evoluir', 'Evolve')} →
              </button>
            </div>
          )}

          {!canEvolveProposal && hasEvolutionBackup && onRestoreOriginalProposal && (
            <div
              className="pt-2.5 border-t flex items-center justify-between gap-2 text-[13px]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <span className="text-[var(--text-muted)] truncate">
                {pick('Evoluído de Projeto de Pesquisa', 'Evolved from Research Proposal')}
              </span>
              <button
                type="button"
                onClick={onRestoreOriginalProposal}
                className="font-medium text-[var(--accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {pick('Restaurar original', 'Restore original')}
              </button>
            </div>
          )}
          </div>
        </>
      )}
    </section>
  );
};
