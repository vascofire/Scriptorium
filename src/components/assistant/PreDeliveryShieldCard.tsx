import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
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
  onTogglePredatoryCheck: (id: string) => void;
  onJumpToParagraph: (paragraphIndex: number) => void;
}

export const PreDeliveryShieldCard: React.FC<PreDeliveryShieldCardProps> = ({
  report,
  showPredatoryCheck,
  predatoryChecks,
  onTogglePredatoryCheck,
  onJumpToParagraph,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [open, setOpen] = useState(
    () => report.leakedNoteCount > 0 || report.citationErrorCount > 0
  );
  const [showAllIssues, setShowAllIssues] = useState(false);

  const blockingCount =
    report.leakedNoteCount +
    report.midParagraphCiteCount +
    report.citationErrorCount +
    report.citationWarnCount +
    report.issues.filter((i) => i.kind === 'chart' && i.severity === 'warning').length;

  const visibleIssues = showAllIssues ? report.issues : report.issues.slice(0, 4);
  const hiddenCount = Math.max(0, report.issues.length - visibleIssues.length);

  return (
    <section
      className="rounded-md border overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: report.isClean ? 'var(--border-hairline)' : 'var(--warn-ink)',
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
            style={{ color: report.isClean ? 'var(--ok-ink)' : 'var(--warn-ink)' }}
            aria-hidden="true"
          />
          <span className="text-[11.5px] font-semibold text-[var(--text-ink)] truncate">
            {pick('Blindagem pré-entrega', 'Pre-delivery shield')}
          </span>
        </div>
        <span
          className="font-code text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0"
          style={{
            backgroundColor: report.isClean ? 'var(--bg-canvas)' : 'var(--accent-soft)',
            color: report.isClean ? 'var(--ok-ink)' : 'var(--warn-ink)',
          }}
        >
          {report.isClean
            ? pick('Pronto', 'Ready')
            : `${blockingCount} ${pick('alerta(s)', 'alert(s)')}`}
        </span>
      </button>

      {open && (
        <div
          className="px-3 pb-3 pt-2 border-t space-y-2.5 text-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">
            {pick(
              'Verificação única antes de exportar: recados internos vazados, citações narrativas ambíguas, gráficos e obras retratadas.',
              'Single check before export: leaked draft notes, ambiguous mid-paragraph citations, charts, and retracted works.'
            )}
          </p>

          <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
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

          {report.issues.length === 0 ? (
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--ok-ink)] font-medium pt-0.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {pick(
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
                  className="p-2 rounded border text-[11px] space-y-1"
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
                      <p className="text-[10.5px] text-[var(--text-muted)] leading-snug mt-0.5">
                        {issue.detail}
                      </p>
                    </div>
                  </div>
                  {typeof issue.paragraphIndex === 'number' && (
                    <button
                      type="button"
                      onClick={() => onJumpToParagraph(issue.paragraphIndex!)}
                      className="px-2 py-0.5 rounded border text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {pick(`Ir ao parágrafo ${issue.paragraphIndex + 1}`, `Go to paragraph ${issue.paragraphIndex + 1}`)}
                    </button>
                  )}
                </div>
              ))}
              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllIssues(true)}
                  className="text-[10.5px] font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer"
                >
                  {pick(`Ver mais ${hiddenCount} item(ns)`, `Show ${hiddenCount} more item(s)`)}
                </button>
              )}
              {showAllIssues && report.issues.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllIssues(false)}
                  className="text-[10.5px] font-medium text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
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
                <h5 className="text-[11px] font-semibold text-[var(--text-ink)]">
                  {pick('Revistas predatórias (8 sinais seguros)', 'Predatory journals (8 safety checks)')}
                </h5>
                <span className="font-code text-[10px] text-[var(--text-subtle)]">
                  {report.predatoryCheckedCount}/{report.predatoryTotalCount}
                </span>
              </div>
              <div className="space-y-1">
                {PREDATORY_JOURNAL_SIGNS.map((sign) => {
                  const checked = Boolean(predatoryChecks[sign.id]);
                  return (
                    <label
                      key={sign.id}
                      className="flex items-start gap-2 text-[10.5px] cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-ink)]"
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
