import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  EyeOff,
  Info,
  RotateCcw,
  Wand2,
} from 'lucide-react';
import type { BrainstormCategory, SourceRef, WritingAnalysisReport, WritingStyleId } from '../../types/editor';
import { styleIdToSchemeId } from '../../utils/writingAssistant';
import {
  capPriorityAlerts,
  isIssueSuppressedByVoice,
  type CalibratedStyleAlert,
  type SmartAcademicProfile,
  type VoiceOverride,
  type WritingPhase,
} from '../../utils/onda1Audit';
import { SourceTag } from '../SourceTag';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface ReviewDiagnosticsBlockProps {
  report: WritingAnalysisReport;
  activeStyleId: WritingStyleId;
  errorCount: number;
  warnCount: number;
  expandedWhyIds: Record<string, boolean>;
  toggleWhy: (key: string) => void;
  resolveIssueSourceRef: (ruleRef: string) => SourceRef;
  onStyleChange: (styleId: WritingStyleId) => void;
  onJumpToParagraph: (paragraphIndex: number) => void;
  onApplyQuickFix: (find: string, replace: string) => void;
  onJumpToBrainstormCategory: (category: BrainstormCategory, starter: string) => void;
  onJumpToRuleInGuia: (ruleRef: string) => void;
  writingPhase?: WritingPhase;
  onChangeWritingPhase?: (phase: WritingPhase) => void;
  academicProfile?: SmartAcademicProfile;
  voiceOverride?: VoiceOverride;
  onChangeVoiceOverride?: (voice: VoiceOverride) => void;
  calibratedAlerts?: CalibratedStyleAlert[];
  dismissedIds?: Record<string, boolean>;
  dismissedCount?: number;
  onDismissAlert?: (id: string, reason?: 'resolvido' | 'intencional', title?: string) => void;
  onRestoreDismissed?: () => void;
}

export const ReviewDiagnosticsBlock: React.FC<ReviewDiagnosticsBlockProps> = ({
  report,
  activeStyleId,
  expandedWhyIds,
  toggleWhy,
  resolveIssueSourceRef,
  onStyleChange,
  onJumpToParagraph,
  onApplyQuickFix,
  onJumpToBrainstormCategory,
  onJumpToRuleInGuia,
  writingPhase = 'review',
  onChangeWritingPhase,
  academicProfile,
  voiceOverride = 'auto',
  onChangeVoiceOverride,
  calibratedAlerts = [],
  dismissedIds = {},
  dismissedCount = 0,
  onDismissAlert,
  onRestoreDismissed,
}) => {
  const { pick } = useUiLocale();
  const [severityFilter, setSeverityFilter] = useState<'all' | 'error' | 'warning'>('all');
  const [showAllCalibrated, setShowAllCalibrated] = useState(false);

  const visibleBaseIssues = report.issues.filter((i) => {
    if (academicProfile && isIssueSuppressedByVoice(i.title, academicProfile.voicePolicy)) {
      return false;
    }
    if (dismissedIds[`diagnostic:${i.id}`] || dismissedIds[i.id]) {
      return false;
    }
    return true;
  });
  const visibleErrorCount = visibleBaseIssues.filter((i) => i.severity === 'error').length;
  const visibleWarnCount = visibleBaseIssues.filter((i) => i.severity === 'warning').length;
  const filteredIssues =
    severityFilter === 'all'
      ? visibleBaseIssues
      : visibleBaseIssues.filter((i) => i.severity === severityFilter);

  const cappedCalibrated = showAllCalibrated
    ? { visible: calibratedAlerts, hiddenCount: 0 }
    : capPriorityAlerts(calibratedAlerts, 3);

  return (
    <>
      <section
        className="p-3 rounded-md border space-y-2"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[14px] font-medium text-[var(--text-subtle)]">
              {pick('Esquema identificado · Confiança', 'Detected outline · Confidence')} {report.detectedScheme.confidence}
            </div>
            <h3 className="text-sm font-semibold text-[var(--text-ink)] mt-0.5">
              {report.detectedScheme.label}
            </h3>
          </div>
          <Compass className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" aria-hidden="true" />
        </div>
        <p className="text-[14.5px] leading-relaxed text-[var(--text-muted)]">
          {report.detectedScheme.reason}
        </p>
        {report.detectedScheme.id !== styleIdToSchemeId(activeStyleId) && (
          <button
            type="button"
            onClick={() => onStyleChange(report.detectedScheme.id)}
            className="text-[14px] font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer inline-flex items-center gap-1"
          >
            <span>{pick('Ativar este estilo no Ao Vivo e Ideias', 'Activate this style in Live Coach & Ideas')}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
        <div
          className="pt-2 border-t grid grid-cols-2 gap-2 text-[14px]"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <span className="text-[var(--text-subtle)] block">{pick('Coesão ao Tema', 'Theme Cohesion')}</span>
            <span className="font-code font-medium text-[var(--text-ink)]">
              {report.themeEval.keywordCoveragePct}%
            </span>
          </div>
          <div>
            <span className="text-[var(--text-subtle)] block">{pick('Pessoa gramatical', 'Grammatical person')}</span>
            <span className="font-code font-medium text-[var(--text-ink)]">
              {report.personVoice.firstPluralCount} plural · {report.personVoice.firstSingularCount} sing.
            </span>
          </div>
        </div>
        {academicProfile && onChangeVoiceOverride && (
          <div
            className="pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-[13.5px]"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <span className="text-[var(--text-muted)]">
              {pick('Voz do texto:', 'Text voice:')}
            </span>
            <div
              className="inline-flex rounded border p-0.5"
              role="group"
              aria-label={pick('Perfil de voz gramatical', 'Grammatical voice profile')}
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {(
                [
                  ['auto', pick('Auto', 'Auto')],
                  ['impersonal', pick('Impessoal', 'Impersonal')],
                  ['first-person-ok', pick('1.ª p. OK', '1st p. OK')],
                ] as const
              ).map(([val, lbl]) => {
                const active = voiceOverride === val;
                return (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeVoiceOverride(val)}
                    className="px-1.5 py-0.5 rounded text-[13px] font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      color: active ? 'var(--accent-ink)' : 'var(--text-muted)',
                    }}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="space-y-1.5">
        <h4 className="text-[14px] font-semibold text-[var(--text-subtle)]">
          {pick('Título vs. Tema (Cap. VII)', 'Title vs. Theme (Ch. VII)')}
        </h4>
        <div
          className="p-2.5 rounded border text-[14.5px] space-y-1"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-1.5 font-medium text-[var(--text-ink)]">
            {report.titleEval.hasVerbWarning || !report.titleEval.hasTitle ? (
              <AlertTriangle className="w-3.5 h-3.5 text-[var(--warn-ink)] shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--ok-ink)] shrink-0" />
            )}
            <span>{report.titleEval.message}</span>
          </div>
          <p className="text-[var(--text-muted)]">{report.themeEval.message}</p>
          <p className="font-code text-[13.5px] text-[var(--text-subtle)]">
            {report.structureEval.summary}
          </p>
        </div>
      </section>

      {writingPhase === 'draft' ? (
        <section
          className="p-3 rounded-md border text-[14.5px] space-y-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-[var(--text-ink)] font-medium">
            {pick(
              'Modo Rascunho ativo — alertas de estilo em pausa para focar na escrita.',
              'Draft mode active — style alerts paused so you can focus on writing.'
            )}
          </p>
          <p className="text-[14px] text-[var(--text-muted)] leading-snug">
            {pick(
              'Escreva primeiro sem interromper o raciocínio (mesmo fora de ordem). Quando terminar a secção, mude para Revisão.',
              'Draft first without breaking your flow (even out of order). Switch to Review when ready to polish.'
            )}
          </p>
          {onChangeWritingPhase && (
            <button
              type="button"
              onClick={() => onChangeWritingPhase('review')}
              className="px-2.5 py-1 rounded text-[14px] font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-ink)',
              }}
            >
              {pick('Ativar modo Revisão', 'Switch to Review mode')}
            </button>
          )}
        </section>
      ) : (
        <>
          {(calibratedAlerts.length > 0 || dismissedCount > 0) && (
            <section className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-[14px] font-semibold text-[var(--text-subtle)]">
                  {pick('Clareza & Rigor (prioritários)', 'Clarity & Rigor (priority)')}
                </h4>
                {dismissedCount > 0 && onRestoreDismissed && (
                  <button
                    type="button"
                    onClick={onRestoreDismissed}
                    className="inline-flex items-center gap-1 text-[13px] text-[var(--text-subtle)] hover:text-[var(--accent-ink)] cursor-pointer"
                  >
                    <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>
                      {pick(`Restaurar (${dismissedCount})`, `Restore (${dismissedCount})`)}
                    </span>
                  </button>
                )}
              </div>

              {cappedCalibrated.visible.length > 0 && (
                <div className="space-y-1.5">
                  {cappedCalibrated.visible.map((alert) => (
                    <article
                      key={alert.id}
                      className="p-2.5 rounded border text-sm space-y-1"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-start gap-1.5">
                        {alert.severity === 'warning' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-[var(--warn-ink)] shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <Info className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] text-[var(--text-subtle)]">
                            {alert.ruleLabel}
                          </div>
                          <h5 className="font-semibold text-[var(--text-ink)] leading-snug">
                            {alert.title}
                          </h5>
                        </div>
                      </div>
                      <p className="text-[14px] text-[var(--text-muted)] leading-snug">
                        {alert.detail}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {typeof alert.paragraphIndex === 'number' && (
                          <button
                            type="button"
                            onClick={() => onJumpToParagraph(alert.paragraphIndex!)}
                            className="px-2 py-0.5 rounded border text-[13.5px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            {pick(`Ir ao parágrafo ${alert.paragraphIndex + 1}`, `Go to paragraph ${alert.paragraphIndex + 1}`)}
                          </button>
                        )}
                        {alert.fixAction && (
                          <button
                            type="button"
                            onClick={() =>
                              onApplyQuickFix(alert.fixAction!.find, alert.fixAction!.replace)
                            }
                            className="px-2 py-0.5 rounded text-[13.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-ink)',
                            }}
                          >
                            <Wand2 className="w-3 h-3" aria-hidden="true" />
                            <span>{alert.fixAction.label}</span>
                          </button>
                        )}
                        {onDismissAlert && (
                          <>
                            <button
                              type="button"
                              onClick={() => onDismissAlert(`calibrated:${alert.id}`, 'resolvido', alert.title)}
                              aria-label={`${pick('Marcar como resolvido', 'Mark as resolved')}: ${alert.title}`}
                              className="px-1.5 py-0.5 rounded border text-[13px] text-[var(--text-subtle)] hover:text-[var(--ok-ink)] cursor-pointer"
                              style={{ borderColor: 'var(--border-hairline)' }}
                            >
                              {pick('Resolvido', 'Resolved')}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDismissAlert(`calibrated:${alert.id}`, 'intencional', alert.title)}
                              aria-label={`${pick('Marcar como intencional', 'Mark as intentional')}: ${alert.title}`}
                              className="px-1.5 py-0.5 rounded border text-[13px] text-[var(--text-subtle)] hover:text-[var(--text-ink)] inline-flex items-center gap-1 cursor-pointer"
                              style={{ borderColor: 'var(--border-hairline)' }}
                            >
                              <EyeOff className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>{pick('Intencional', 'Intentional')}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  ))}
                  {cappedCalibrated.hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllCalibrated(true)}
                      className="text-[13.5px] font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer"
                    >
                      {pick(
                        `Ver mais ${cappedCalibrated.hiddenCount} sugestão(ões)`,
                        `Show ${cappedCalibrated.hiddenCount} more suggestion(s)`
                      )}
                    </button>
                  )}
                  {showAllCalibrated && calibratedAlerts.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllCalibrated(false)}
                      className="text-[13.5px] text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                    >
                      {pick('Mostrar apenas 3 prioritários', 'Show top 3 only')}
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

      <section className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <h4 className="text-[14px] font-semibold text-[var(--text-subtle)] whitespace-nowrap">
            {pick('Revisão de Escrita & Gramática', 'Writing & Grammar Review')}
          </h4>
          <span className="font-code text-[13.5px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
            {visibleErrorCount} {pick('crítico(s)', 'critical')} · {visibleWarnCount} {pick('alerta(s)', 'warning(s)')}
          </span>
        </div>

        {visibleBaseIssues.length > 0 && (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={pick('Filtrar alertas por severidade', 'Filter alerts by severity')}>
            {(
              [
                ['all', `${pick('Todos', 'All')} (${visibleBaseIssues.length})`],
                ['error', `${pick('Críticos', 'Critical')} (${visibleErrorCount})`],
                ['warning', `${pick('Avisos', 'Warnings')} (${visibleWarnCount})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={severityFilter === val}
                onClick={() => setSeverityFilter(val)}
                className="px-2 py-0.5 rounded border text-[13.5px] font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor:
                    severityFilter === val ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor:
                    severityFilter === val ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  color:
                    severityFilter === val ? 'var(--accent-ink)' : 'var(--text-muted)',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {visibleBaseIssues.length === 0 ? (
          <div
            className="p-3 rounded border text-sm flex items-start gap-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <CheckCircle2 className="w-4 h-4 text-[var(--ok-ink)] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[var(--text-ink)]">
                {pick('Texto alinhado às Técnicas de Redação', 'Text aligned with Composition Standards')}
              </p>
              <p className="text-[14.5px] text-[var(--text-muted)] mt-0.5">
                {pick(
                  'Sem desvios de registo, 1ª pessoa do singular ou erros gramaticais críticos detetados.',
                  'No register shifts, 1st-person singular, or critical grammar issues detected.'
                )}
              </p>
            </div>
          </div>
        ) : filteredIssues.length === 0 ? (
          <p className="text-[14px] text-[var(--text-muted)] p-2.5 rounded border border-dashed" style={{ borderColor: 'var(--border-hairline)' }}>
            {pick('Nenhum alerta nesta categoria.', 'No alerts in this category.')}
          </p>
        ) : (
          <div className="space-y-2">
            {filteredIssues.map((issue) => {
              const isUnilateral = /absolutos|contraponto|counterpoint/i.test(issue.title);
              const isGrammar = issue.category === 'gramatica';
              const whyKey = `rev-${issue.id}`;
              const showWhy = Boolean(expandedWhyIds[whyKey]);
              return (
                <article
                  key={issue.id}
                  className="p-2.5 rounded border text-sm space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-start gap-1.5">
                    {issue.severity === 'error' ? (
                      <AlertCircle
                        className="w-3.5 h-3.5 text-[var(--danger-ink)] shrink-0 mt-0.5"
                        aria-label={pick('Crítico', 'Critical')}
                      />
                    ) : issue.severity === 'warning' ? (
                      <AlertTriangle
                        className="w-3.5 h-3.5 text-[var(--warn-ink)] shrink-0 mt-0.5"
                        aria-label={pick('Alerta', 'Warning')}
                      />
                    ) : (
                      <Info
                        className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0 mt-0.5"
                        aria-label={pick('Sugestão', 'Suggestion')}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] text-[var(--text-subtle)]">
                        {issue.ruleRef}
                      </div>
                      <h5 className="font-semibold text-[var(--text-ink)] leading-snug">
                        {issue.title}
                      </h5>
                    </div>
                  </div>

                  <p className="text-[14.5px] text-[var(--text-muted)] leading-relaxed">
                    {issue.detail}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {typeof issue.paragraphIndex === 'number' && (
                      <button
                        type="button"
                        onClick={() => onJumpToParagraph(issue.paragraphIndex!)}
                        className="px-2 py-0.5 rounded border text-[14px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {pick(`Ir ao parágrafo ${issue.paragraphIndex + 1}`, `Go to paragraph ${issue.paragraphIndex + 1}`)}
                      </button>
                    )}

                    {issue.fixAction && (
                      <button
                        type="button"
                        onClick={() =>
                          onApplyQuickFix(issue.fixAction!.find, issue.fixAction!.replace)
                        }
                        className="px-2 py-0.5 rounded text-[14px] font-medium flex items-center gap-1 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-ink)',
                        }}
                      >
                        <Wand2 className="w-3 h-3" aria-hidden="true" />
                        <span>{issue.fixAction.label}</span>
                      </button>
                    )}

                    {isUnilateral && (
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToBrainstormCategory(
                            'contraponto',
                            pick(
                              'Por outro lado, importa ponderar limitações e outros ângulos antes de concluir.',
                              'On the other hand, it is worth weighing limitations and alternative angles before concluding.'
                            )
                          )
                        }
                        className="px-2 py-0.5 rounded border text-[14px] font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                        style={{ borderColor: 'var(--accent-ink)' }}
                      >
                        {pick('Gerar contraponto em Ideias →', 'Generate counterpoint in Ideas →')}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleWhy(whyKey)}
                      aria-expanded={showWhy}
                      className="px-1.5 py-0.5 rounded border text-[13.5px] font-medium text-[var(--text-subtle)] hover:text-[var(--accent-ink)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {pick('Porquê?', 'Why?')}
                    </button>

                    {onDismissAlert && (
                      <>
                        <button
                          type="button"
                          onClick={() => onDismissAlert(`diagnostic:${issue.id}`, 'resolvido', issue.title)}
                          aria-label={`${pick('Marcar como resolvido', 'Mark as resolved')}: ${issue.title}`}
                          className="px-1.5 py-0.5 rounded border text-[13.5px] font-medium text-[var(--text-subtle)] hover:text-[var(--ok-ink)] cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          {pick('Resolvido', 'Resolved')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissAlert(`diagnostic:${issue.id}`, 'intencional', issue.title)}
                          aria-label={`${pick('Marcar como intencional', 'Mark as intentional')}: ${issue.title}`}
                          className="px-1.5 py-0.5 rounded border text-[13.5px] font-medium text-[var(--text-subtle)] hover:text-[var(--text-ink)] inline-flex items-center gap-1 cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <EyeOff className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>{pick('Intencional', 'Intentional')}</span>
                        </button>
                      </>
                    )}

                    {isGrammar && (
                      <button
                        type="button"
                        onClick={() => onJumpToRuleInGuia(issue.ruleRef)}
                        className="text-[13.5px] text-[var(--text-subtle)] hover:text-[var(--accent-ink)] hover:underline cursor-pointer"
                      >
                        {pick('Ver regra no Guia →', 'View rule in Guide →')}
                      </button>
                    )}
                  </div>

                  {showWhy && (
                    <div
                      className="p-2 rounded border text-[13.5px] space-y-1"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="font-semibold text-[var(--text-ink)]">
                        {pick('Critério:', 'Criterion:')} {issue.ruleRef}
                      </div>
                      {issue.excerpt && (
                        <p className="text-[var(--text-muted)] italic">
                          {pick('Trecho sinalizado:', 'Flagged excerpt:')} “{issue.excerpt}”
                        </p>
                      )}
                      <div className="text-[13px] text-[var(--text-subtle)]">
                        <SourceTag
                          src={resolveIssueSourceRef(issue.ruleRef)}
                          prefix={pick('Fonte: ', 'Source: ')}
                        />
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {report.repetitions.length > 0 && (
        <section className="space-y-1.5">
          <h4 className="text-[14px] font-semibold text-[var(--text-subtle)]">
            {pick('Radar de Repetições & Sinónimos (Cap. XIV)', 'Repetition & Synonym Radar (Ch. XIV)')}
          </h4>
          <div
            className="p-2.5 rounded border divide-y text-sm"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {report.repetitions.map((rep) => (
              <div
                key={rep.word}
                className="py-1.5 first:pt-0 last:pb-0"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--text-ink)]">{rep.word}</span>
                  <span className="font-code text-[14px] text-[var(--warn-ink)]">
                    {rep.count}x
                  </span>
                </div>
                <p className="text-[14px] text-[var(--text-muted)] mt-0.5">
                  {pick('Sinónimos:', 'Synonyms:')} {rep.synonyms.join(', ')}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
        </>
      )}
    </>
  );
};
