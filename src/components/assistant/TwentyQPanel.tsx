import React from 'react';
import { RotateCcw } from 'lucide-react';
import type {
  AssistantExperienceLevel,
  TwentyQAnswer,
  TwentyQCandidate,
  TwentyQQuestion,
  TwentyQTargetId,
} from '../../types/editor';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface TwentyQPanelProps {
  useWideGrid: boolean;
  experienceLevel?: AssistantExperienceLevel;
  answeredCount: number;
  hasHistory: boolean;
  nextQuestion: TwentyQQuestion | null;
  candidates: TwentyQCandidate[];
  onAnswer: (questionId: string, answer: TwentyQAnswer) => void;
  onUndo: () => void;
  onReset: () => void;
  onApplyTarget: (targetId: TwentyQTargetId, mode: 'style' | 'draft') => void;
  onOpenInWorkshop: (targetId: TwentyQTargetId) => void;
}

export const TwentyQPanel: React.FC<TwentyQPanelProps> = ({
  useWideGrid,
  experienceLevel = 'iniciante',
  answeredCount,
  hasHistory,
  nextQuestion,
  candidates,
  onAnswer,
  onUndo,
  onReset,
  onApplyTarget,
  onOpenInWorkshop,
}) => {
  const { pick } = useUiLocale();
  const isGuided = experienceLevel === 'iniciante';

  return (
    <div className={useWideGrid ? 'grid grid-cols-2 gap-5 items-start' : 'space-y-3'}>
      <div
        className="p-3 rounded-md border space-y-2.5"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-code text-[13.5px] font-semibold text-[var(--accent-ink)]">
            {isGuided
              ? pick('PERGUNTA', 'QUESTION')
              : pick('MOTOR 20Q · PERGUNTA', '20Q ENGINE · QUESTION')}{' '}
            {answeredCount + (nextQuestion ? 1 : 0)}
          </span>
          <div className="flex items-center gap-1.5">
            {hasHistory && (
              <button
                type="button"
                onClick={onUndo}
                className="text-[13.5px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
              >
                {pick('Voltar', 'Back')}
              </button>
            )}
            {answeredCount > 0 && (
              <button
                type="button"
                onClick={onReset}
                className="p-1 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                title={isGuided ? pick('Reiniciar perguntas', 'Restart questions') : pick('Reiniciar questionário 20Q', 'Restart 20Q questionnaire')}
                aria-label={isGuided ? pick('Reiniciar perguntas', 'Restart questions') : pick('Reiniciar questionário 20Q', 'Restart 20Q questionnaire')}
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {nextQuestion ? (
          <>
            <h4 className="text-sm font-semibold text-[var(--text-ink)] leading-snug">
              {nextQuestion.text}
            </h4>
            <p className="text-[14px] text-[var(--text-muted)] leading-snug">
              {nextQuestion.hint}
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {(
                [
                  { ans: 'sim', label: pick('Sim', 'Yes') },
                  { ans: 'parcial', label: pick('Parcialmente', 'Partially') },
                  { ans: 'nao', label: pick('Não', 'No') },
                  { ans: 'incerto', label: pick('Não sei', 'Not sure') },
                ] as { ans: TwentyQAnswer; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.ans}
                  type="button"
                  onClick={() => onAnswer(nextQuestion.id, opt.ans)}
                  className="py-1.5 px-2.5 rounded border text-sm font-medium hover:bg-[var(--accent-soft)] hover:border-[var(--accent-ink)] hover:text-[var(--accent-ink)] cursor-pointer transition-colors"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="text-sm space-y-1.5">
            <p className="font-semibold text-[var(--ok-ink)]">
              {isGuided
                ? pick('Recomendação pronta!', 'Recommendation ready!')
                : pick('Diagnóstico 20Q concluído!', '20Q Diagnosis complete!')}
            </p>
            <p className="text-[14px] text-[var(--text-muted)]">
              {pick(
                'A estrutura mais indicada está em 1º lugar abaixo. Ative-a no Ao Vivo, abra na Oficina ou gere a estrutura no editor.',
                'The best-matched structure is ranked #1 below. Activate it in Live Coach, open it in the Workshop, or generate the outline in the editor.'
              )}
            </p>
          </div>
        )}
      </div>

      {/* Ranked Candidates */}
      <div className="space-y-2">
        <h4 className="text-[14px] font-semibold text-[var(--text-subtle)]">
          {pick('Estruturas mais indicadas (14 modelos disponíveis)', 'Best-matched structures (14 models available)')}
        </h4>
        {candidates.slice(0, 3).map((cand, idx) => (
          <div
            key={cand.id}
            className="p-2.5 rounded border space-y-1.5 text-sm"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: idx === 0 ? 'var(--accent-ink)' : 'var(--border-hairline)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-ink)]">
                  {idx + 1}. {cand.title}
                </div>
                <div className="text-[13.5px] text-[var(--text-subtle)]">
                  {cand.subtitle}
                </div>
              </div>
              <span className="font-code text-[14px] font-semibold text-[var(--accent-ink)] shrink-0">
                {cand.probability}%
              </span>
            </div>

            <div
              className="w-full h-1.5 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-canvas)' }}
            >
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(6, cand.probability)}%`,
                  backgroundColor: 'var(--accent-ink)',
                }}
              />
            </div>

            <p className="text-[14px] text-[var(--text-muted)] leading-snug">{cand.why}</p>

            <div className="flex flex-wrap gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => onApplyTarget(cand.id, 'style')}
                className="px-2 py-1 rounded border text-[14px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
              >
                {pick('Ativar guia ao vivo', 'Activate live guide')}
              </button>
              <button
                type="button"
                onClick={() => onOpenInWorkshop(cand.id)}
                className="px-2 py-1 rounded border text-[14px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
              >
                {pick('Editar na Oficina', 'Edit in Workshop')}
              </button>
              <button
                type="button"
                onClick={() => onApplyTarget(cand.id, 'draft')}
                className="px-2.5 py-1 rounded text-[14px] font-semibold cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
                title={pick(
                  'Substitui o documento atual por esta estrutura (pede confirmação se já houver texto)',
                  'Replaces the current document with this outline (asks confirmation if you already have text)'
                )}
              >
                {pick('Substituir esqueleto', 'Replace skeleton')}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
