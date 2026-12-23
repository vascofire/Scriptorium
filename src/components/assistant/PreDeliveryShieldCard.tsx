import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  EyeOff,
  Info,
  ShieldCheck,
} from 'lucide-react';
import {
  PREDATORY_JOURNAL_SIGNS,
  type PreDeliveryAuditReport,
} from '../../utils/onda1Audit';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface PreDeliveryShieldCardProps {
  report: PreDeliveryAuditReport;
  showPredatoryCheck: boolean;
  predatoryChecks: Record<string, boolean>;
  dismissedIds?: Record<string, boolean>;
  onDismissAlert?: (id: string, reason?: 'resolvido' | 'intencional', title?: string) => void;
  onTogglePredatoryCheck: (id: string) => void;
  onJumpToParagraph: (paragraphIndex: number) => void;
}

export const PreDeliveryShieldCard: React.FC<PreDeliveryShieldCardProps> = ({
  report,
  showPredatoryCheck,
  predatoryChecks,
  dismissedIds = {},
  onDismissAlert,
  onTogglePredatoryCheck,
  onJumpToParagraph,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [open, setOpen] = useState(
    () => report.leakedNoteCount > 0 || report.citationErrorCount > 0
  );
  const [showAllIssues, setShowAllIssues] = useState(false);

  const activeIssues = report.issues.filter(
    (issue) => !dismissedIds[`shield:${issue.id}`] && !dismissedIds[issue.id]
  );
  const silencedHereCount = report.issues.length - activeIssues.length;
  const isEffectivelyClean = activeIssues.length === 0;
  const blockingCount = activeIssues.filter(
    (i) => i.severity === 'error' || i.severity === 'warning'
  ).length;

  const visibleIssues = showAllIssues ? activeIssues : activeIssues.slice(0, 4);
  const hiddenCount = Math.max(0, activeIssues.length - visibleIssues.length);

  return (
    <section
      className="rounded-md border overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: isEffectivelyClean ? 'var(--border-hairline)' : 'var(--warn-ink)',
      }}
      aria-label={pick('Blindagem pré-entrega', 'Pre-delivery shield')}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
          )}
          <ShieldCheck
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: isEffectivelyClean ? 'var(--ok-ink)' : 'var(--warn-ink)' }}
            aria-hidden="true"
          />
          <span className="text-[14.5px] font-semibold text-[var(--text-ink)] truncate">
            {pick('Blindagem pré-entrega', 'Pre-delivery shield')}
          </span>
        </div>
        <span
          className="font-code text-[13px] font-semibold shrink-0 tabular-nums"
          style={{
            color: isEffectivelyClean ? 'var(--ok-ink)' : 'var(--warn-ink)',
          }}
        >
          {isEffectivelyClean
            ? silencedHereCount > 0
              ? pick(`Pronto (${silencedHereCount} silenc.)`, `Ready (${silencedHereCount} muted)`)
              : pick('Pronto', 'Ready')
            : `${blockingCount} ${pick('alerta(s)', 'alert(s)')}`}
        </span>
      </button>

      {open && (
        <div
          className="px-3 pb-3 pt-2 border-t space-y-2.5 text-sm"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-[14px] text-[var(--text-muted)] leading-snug">
            {pick(
              'Verificação única antes de exportar: recados internos vazados, citações narrativas ambíguas, gráficos e obras retratadas.',
              'Single check before export: leaked draft notes, ambiguous mid-paragraph citations, charts, and retracted works.'
            )}
          </p>

          <div className="grid grid-cols-2 gap-1.5 text-[13.5px]">
            <div
              className="px-2 py-1.5 rounded border flex items-center justify-between"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
            >
              <span className="text-[var(--text-muted)]">{pick('Recados vazados', 'Draft markers')}</span>
              <span
                className="font-code font-semibold"
                style={{ color: report.leakedNoteCount > 0 ? 'var(--danger-ink)' : 'var(--ok-ink)' }}
              >
                {report.leakedNoteCount}
              </span>
            </div>
            <div
              className="px-2 py-1.5 rounded border flex items-center justify-between"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
            >
              <span className="text-[var(--text-muted)]">{pick('Citação no meio', 'Mid-para cites')}</span>
              <span
                className="font-code font-semibold"
                style={{ color: report.midParagraphCiteCount > 0 ? 'var(--warn-ink)' : 'var(--ok-ink)' }}
              >
                {report.midParagraphCiteCount}
              </span>
            </div>
            <div
              className="px-2 py-1.5 rounded border flex items-center justify-between"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
            >
              <span className="text-[var(--text-muted)]">{pick('Gráficos', 'Charts')}</span>
              <span
                className="font-code font-semibold"
                style={{ color: report.chartIssueCount > 0 ? 'var(--warn-ink)' : 'var(--ok-ink)' }}
              >
                {report.chartIssueCount}
              </span>
            </div>
            <div
              className="px-2 py-1.5 rounded border flex items-center justify-between"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
            >
              <span className="text-[var(--text-muted)]">{pick('Referências', 'References')}</span>
              <span
                className="font-code font-semibold"
                style={{
                  color:
                    report.citationErrorCount > 0
                      ? 'var(--danger-ink)'
                      : report.citationWarnCount > 0
                        ? 'var(--warn-ink)'
                        : 'var(--ok-ink)',
                }}
              >
                {report.citationErrorCount + report.citationWarnCount}
              </span>
            </div>
          </div>

          {activeIssues.length === 0 ? (
            <div className="flex items-center gap-1.5 text-[14px] text-[var(--ok-ink)] font-medium pt-0.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {silencedHereCount > 0
                  ? pick(
                      `Todos os itens restantes foram silenciados (${silencedHereCount}).`,
                      `All remaining items are silenced (${silencedHereCount}).`
                    )
                  : pick(
                      'Nenhum risco de pré-entrega detetado no texto atual.',
                      'No pre-delivery issues detected in the current document.'
                    )}
              </span>
            </div>
          ) : (
            <div className="space-y-1.5">
              {visibleIssues.map((issue) => (
                <div
                  key={issue.id}
                  className="p-2 rounded border text-[14px] space-y-1"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-start gap-1.5">
                    {issue.severity === 'error' ? (
                      <AlertCircle className="w-3.5 h-3.5 text-[var(--danger-ink)] shrink-0 mt-0.5" aria-hidden="true" />
                    ) : issue.severity === 'warning' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-[var(--warn-ink)] shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <Info className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[var(--text-ink)] leading-snug">
                        {issue.title}
                      </div>
                      <p className="text-[13.5px] text-[var(--text-muted)] leading-snug mt-0.5">
                        {issue.detail}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {typeof issue.paragraphIndex === 'number' && (
                      <button
                        type="button"
                        onClick={() => onJumpToParagraph(issue.paragraphIndex!)}
                        className="px-2 py-0.5 rounded border text-[13.5px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {pick(`Ir ao parágrafo ${issue.paragraphIndex + 1}`, `Go to paragraph ${issue.paragraphIndex + 1}`)}
                      </button>
                    )}
                    {onDismissAlert && (
                      <>
                        <button
                          type="button"
                          onClick={() => onDismissAlert(`shield:${issue.id}`, 'resolvido', issue.title)}
                          aria-label={`${pick('Marcar como resolvido', 'Mark as resolved')}: ${issue.title}`}
                          className="px-1.5 py-0.5 rounded border text-[13px] text-[var(--text-subtle)] hover:text-[var(--ok-ink)] cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          {pick('Resolvido', 'Resolved')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissAlert(`shield:${issue.id}`, 'intencional', issue.title)}
                          aria-label={`${pick('Marcar como intencional', 'Mark as intentional')}: ${issue.title}`}
                          className="px-1.5 py-0.5 rounded border text-[13px] text-[var(--text-subtle)] hover:text-[var(--text-ink)] inline-flex items-center gap-1 cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <EyeOff className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>{pick('Intencional', 'Intentional')}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllIssues(true)}
                  className="text-[13.5px] font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer"
                >
                  {pick(`Ver mais ${hiddenCount} item(ns)`, `Show ${hiddenCount} more item(s)`)}
                </button>
              )}
              {showAllIssues && activeIssues.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllIssues(false)}
                  className="text-[13.5px] font-medium text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                >
                  {pick('Mostrar menos', 'Show less')}
                </button>
              )}
            </div>
          )}

          {showPredatoryCheck && (
            <div
              className="pt-2 border-t space-y-1.5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <h5 className="text-[14px] font-semibold text-[var(--text-ink)]">
                  {pick('Revistas predatórias (8 sinais seguros)', 'Predatory journals (8 safety checks)')}
                </h5>
                <span className="font-code text-[13px] text-[var(--text-subtle)] tabular-nums">
                  {PREDATORY_JOURNAL_SIGNS.filter((s) => Boolean(predatoryChecks[s.id])).length}/{PREDATORY_JOURNAL_SIGNS.length}
                </span>
              </div>
              <div className="space-y-1">
                {PREDATORY_JOURNAL_SIGNS.map((sign) => {
                  const checked = Boolean(predatoryChecks[sign.id]);
                  return (
                    <label
                      key={sign.id}
                      className="flex items-start gap-2 text-[13.5px] cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-ink)]"
                      title={uiLocale === 'en' ? sign.hintEn : sign.hintPt}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onTogglePredatoryCheck(sign.id)}
                        className="mt-0.5 accent-[var(--accent-ink)] shrink-0"
                      />
                      <span className={checked ? 'line-through text-[var(--text-subtle)]' : ''}>
                        {uiLocale === 'en' ? sign.labelEn : sign.labelPt}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
