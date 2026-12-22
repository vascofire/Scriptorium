import React from 'react';
import { ArrowRight, History, X } from 'lucide-react';
import type { SessionResumeSummary } from '../../utils/sessionContinuity';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface SessionResumeBannerProps {
  summary: SessionResumeSummary;
  onResume: (summary: SessionResumeSummary) => void;
  onDismiss: () => void;
}

export const SessionResumeBanner: React.FC<SessionResumeBannerProps> = ({
  summary,
  onResume,
  onDismiss,
}) => {
  const { pick } = useUiLocale();

  if (!summary.hasMeaningfulHistory) return null;

  const deltaParts: string[] = [];
  if (summary.lastSectionHeading) {
    deltaParts.push(summary.lastSectionHeading);
  }
  deltaParts.push(`${summary.wordsCount} ${pick('pal.', 'w')}`);
  if (summary.sectionsTotalCount > 0) {
    deltaParts.push(
      `${summary.sectionsReadyCount}/${summary.sectionsTotalCount} ${pick('prontas', 'ready')}`
    );
  }
  if (summary.wordsDelta > 0) {
    deltaParts.push(`+${summary.wordsDelta} ${pick('pal.', 'w')}`);
  }
  if (summary.readyDelta > 0) {
    deltaParts.push(`+${summary.readyDelta} ${pick('pronta(s)', 'ready')}`);
  }

  return (
    <section
      aria-label={pick('Retoma da última sessão', 'Last session resume')}
      data-testid="session-resume-banner"
      className="px-3 py-2 border-b shrink-0 space-y-1 text-[13.5px]"
      style={{
        backgroundColor: 'var(--accent-soft)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-1.5">
          <History className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[var(--text-ink)] whitespace-nowrap shrink-0">
            {pick('Retoma', 'Resume')}
          </span>
          {summary.elapsedLabel && (
            <>
              <span className="text-[var(--text-subtle)] shrink-0" aria-hidden="true">·</span>
              <span className="text-[var(--text-muted)] truncate">{summary.elapsedLabel}</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={pick('Fechar resumo de retoma', 'Dismiss resume summary')}
          className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer shrink-0"
        >
          <X className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>

      <p className="text-[13px] text-[var(--text-muted)] truncate tabular-nums">
        {deltaParts.join(' · ')}
      </p>

      {summary.lastActionLabel && summary.lastActionLabel !== summary.focusTitle && (
        <p className="text-[13px] text-[var(--text-ink)] truncate">
          <span className="text-[var(--text-subtle)]">{pick('Última ação:', 'Last step:')} </span>
          {summary.lastActionLabel}
        </p>
      )}

      <div className="pt-0.5 flex items-center justify-between gap-2">
        <span
          className="text-[13px] text-[var(--text-muted)] truncate"
          title={summary.focusReason}
        >
          <span className="font-medium text-[var(--text-ink)]">
            {pick('Porquê:', 'Why:')}{' '}
          </span>
          {summary.focusReason || summary.focusTitle}
        </span>
        <button
          type="button"
          onClick={() => onResume(summary)}
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{summary.ctaLabel}</span>
          <ArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
