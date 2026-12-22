import React, { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Compass, AlertTriangle } from 'lucide-react';
import type { MentorNextStep } from '../../utils/mentorEngine';
import type { CrossInsight } from '../../utils/crossReasoning';
import type { WritingRhythmSignal } from '../../utils/sessionContinuity';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface MentorNextStepCardProps {
  step: MentorNextStep;
  isAlreadyAtTarget?: boolean;
  onExecuteAction: (step: MentorNextStep) => void;
  topInsight?: CrossInsight | null;
  onExecuteInsight?: (insight: CrossInsight) => void;
  rhythm?: WritingRhythmSignal | null;
  onExecuteRhythmShortcut?: (signal: WritingRhythmSignal) => void;
}

export const MentorNextStepCard: React.FC<MentorNextStepCardProps> = ({
  step,
  isAlreadyAtTarget = false,
  onExecuteAction,
  topInsight = null,
  onExecuteInsight,
  rhythm = null,
  onExecuteRhythmShortcut,
}) => {
  const { pick } = useUiLocale();
  const [collapsed, setCollapsed] = useState(false);
  const inFlow = rhythm?.mode === 'flow';
  const showRhythmShortcut = Boolean(
    rhythm &&
      (rhythm.mode === 'empty-section' ||
        rhythm.mode === 'revising-loop' ||
        rhythm.mode === 'idle-stuck') &&
      rhythm.ctaLabel &&
      rhythm.target
  );

  return (
    <section
      aria-label={pick('Orientador do próximo passo', 'Advisor next step')}
      className="px-3 py-2 border-b shrink-0"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-1.5 text-[10.5px]">
          <Compass className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[var(--accent-ink)] whitespace-nowrap shrink-0">
            {pick('Orientador', 'Advisor')}
          </span>
          <span className="text-[var(--text-subtle)]" aria-hidden="true">
            ·
          </span>
          <span className="text-[var(--text-muted)] truncate">{step.stageLabel}</span>
          <span className="text-[var(--text-subtle)]" aria-hidden="true">
            ·
          </span>
          <span className="font-code tabular-nums font-semibold text-[var(--text-ink)] shrink-0">
            {step.readinessPct}%
          </span>
          {inFlow && (
            <>
              <span className="text-[var(--text-subtle)] shrink-0" aria-hidden="true">
                ·
              </span>
              <span
                data-testid="rhythm-flow-indicator"
                className="font-semibold text-[var(--ok-ink)] whitespace-nowrap shrink-0"
                title={rhythm?.shortHint}
              >
                {rhythm?.label}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={
            collapsed
              ? pick('Expandir recomendação do orientador', 'Expand advisor guidance')
              : pick('Recolher recomendação do orientador', 'Collapse advisor guidance')
          }
          className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer shrink-0"
        >
          {collapsed ? (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {!collapsed && (
        <div className="mt-1.5 space-y-1.5">
          <div
            className="w-full h-1 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg-canvas)' }}
            aria-hidden="true"
          >
            <div
              className="h-full transition-all"
              style={{
                width: `${step.readinessPct}%`,
                backgroundColor:
                  step.readinessPct >= 80 ? 'var(--ok-ink)' : 'var(--accent-ink)',
              }}
            />
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[var(--text-ink)] leading-snug">
              {step.title}
            </h3>
            <p className="text-[11px] text-[var(--text-muted)] leading-snug mt-0.5">
              {step.rationale}
            </p>
          </div>

          {!inFlow && step.secondaryHint && (
            <div className="flex items-start gap-1.5 text-[10.5px] text-[var(--warn-ink)] leading-snug">
              <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{step.secondaryHint}</span>
            </div>
          )}

          {!inFlow && !step.secondaryHint && topInsight && topInsight.priority === 'alta' && (
            <div className="flex items-start justify-between gap-2 text-[10.5px] leading-snug pt-0.5">
              <div className="flex items-start gap-1.5 min-w-0 text-[var(--warn-ink)]">
                <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="truncate" title={topInsight.detail}>
                  {topInsight.title}
                </span>
              </div>
              {onExecuteInsight && (
                <button
                  type="button"
                  onClick={() => onExecuteInsight(topInsight)}
                  className="font-semibold text-[var(--accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {pick('Ver', 'View')} →
                </button>
              )}
            </div>
          )}

          {showRhythmShortcut && rhythm && (
            <div
              data-testid={`rhythm-nudge-${rhythm.mode}`}
              className="flex items-start justify-between gap-2 text-[10.5px] leading-snug pt-1 border-t"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <span className="text-[var(--text-muted)] min-w-0">
                <span className="font-semibold text-[var(--text-ink)]">{rhythm.label}: </span>
                {rhythm.shortHint}
              </span>
              {onExecuteRhythmShortcut && (
                <button
                  type="button"
                  onClick={() => onExecuteRhythmShortcut(rhythm)}
                  className="font-semibold text-[var(--accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {rhythm.ctaLabel} →
                </button>
              )}
            </div>
          )}

          <div className="pt-0.5">
            {isAlreadyAtTarget ? (
              <div
                className="w-full py-1 px-2.5 rounded border text-[10.5px] font-medium text-center text-[var(--text-muted)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {pick('Já está no painel recomendado — avance no editor ou abaixo', 'Already on the recommended panel — continue in the editor or below')}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onExecuteAction(step)}
                className="w-full py-1.5 px-3 rounded text-[11px] font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95 whitespace-nowrap"
                style={{ backgroundColor: 'var(--accent-ink)' }}
              >
                <span className="truncate">{step.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {collapsed && (
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--text-ink)] truncate">{step.title}</span>
          {!isAlreadyAtTarget && (
            <button
              type="button"
              onClick={() => onExecuteAction(step)}
              className="text-[10.5px] font-semibold text-[var(--accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {step.ctaLabel} →
            </button>
          )}
        </div>
      )}
    </section>
  );
};
