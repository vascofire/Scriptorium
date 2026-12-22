import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, FilePlus2, GitBranch, ShieldCheck, X } from 'lucide-react';
import { DEFAULT_WORK_MODES } from '../data/academicCatalog';
import {
  buildEvolutionPlan,
  EVOLUTION_TARGET_MODES,
  type EvolutionPlan,
  type EvolutionTargetModeId,
} from '../utils/projectEvolution';
import { useUiLocale } from '../contexts/UiLocaleContext';

interface EvolveProjectModalProps {
  open: boolean;
  currentTitle: string;
  sourceHtml: string;
  citationsCount: number;
  readingNotesCount: number;
  onClose: () => void;
  onConfirm: (plan: EvolutionPlan) => void;
}

export const EvolveProjectModal: React.FC<EvolveProjectModalProps> = ({
  open,
  currentTitle,
  sourceHtml,
  citationsCount,
  readingNotesCount,
  onClose,
  onConfirm,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [targetMode, setTargetMode] = useState<EvolutionTargetModeId>('monografia');
  const [targetTitle, setTargetTitle] = useState(currentTitle);
  const [convertFutureTense, setConvertFutureTense] = useState(true);
  const [moveScheduleToAppendix, setMoveScheduleToAppendix] = useState(true);

  useEffect(() => {
    if (open) {
      setTargetTitle(currentTitle);
    }
  }, [open, currentTitle]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const plan = useMemo(
    () =>
      buildEvolutionPlan(sourceHtml, {
        targetMode,
        targetTitle,
        convertFutureTense,
        moveScheduleToAppendix,
        locale: uiLocale,
      }),
    [sourceHtml, targetMode, targetTitle, convertFutureTense, moveScheduleToAppendix, uiLocale]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evolveProjectModalTitle"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-3.5 border-b flex items-start justify-between gap-3 shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
              <h2
                id="evolveProjectModalTitle"
                className="text-sm font-semibold text-[var(--text-ink)]"
              >
                {pick(
                  'Evoluir Projeto de Pesquisa sem reescrever do zero',
                  'Evolve Research Proposal without starting over'
                )}
              </h2>
            </div>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
              {pick(
                'Todo o seu planeamento, fontes, fichas e texto aproveitável seguem consigo. Guardamos uma cópia de segurança local do projeto original.',
                'Your research compass, sources, reading notes, and reusable text carry over. A local safety backup of your original proposal is saved automatically.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Fechar janela de evolução', 'Close evolution dialog')}
            className="p-1 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-3.5 overflow-y-auto space-y-3 text-xs">
          {/* Target Mode Selection */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-[var(--text-subtle)]">
              {pick('Evoluir para', 'Target document type')}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {EVOLUTION_TARGET_MODES.map((modeId) => {
                const def = DEFAULT_WORK_MODES.find((m) => m.id === modeId);
                const selected = targetMode === modeId;
                return (
                  <button
                    key={modeId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setTargetMode(modeId)}
                    className="p-2.5 rounded-lg border text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: selected ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="font-semibold text-[11.5px] text-[var(--text-ink)]">
                      {def?.shortName || modeId}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      {def?.requiredSections.length || 6} {pick('capítulos base', 'core chapters')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Title */}
          <div className="space-y-1">
            <label
              htmlFor="evolveTargetTitleInput"
              className="block text-[11px] font-semibold text-[var(--text-subtle)]"
            >
              {pick('Título do trabalho evoluído', 'Title of evolved document')}
            </label>
            <input
              id="evolveTargetTitleInput"
              type="text"
              value={targetTitle}
              onChange={(e) => setTargetTitle(e.target.value)}
              className="w-full px-3 py-1.5 rounded-md border text-xs text-[var(--text-ink)]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
              placeholder={pick('Ex.: Mobilidade urbana sustentável…', 'E.g., Sustainable urban mobility…')}
            />
          </div>

          {/* Migration Options */}
          <div
            className="px-3 py-2.5 rounded-lg border space-y-1.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={convertFutureTense}
                onChange={(e) => setConvertFutureTense(e.target.checked)}
                className="mt-0.5"
              />
              <span className="min-w-0">
                <span className="block font-medium text-[var(--text-ink)]">
                  {pick(
                    'Ajustar verbos de proposta para relato (futuro → passado)',
                    'Adjust proposal verbs to finished report tense'
                  )}
                </span>
                <span className="block text-[10.5px] text-[var(--text-muted)]">
                  {convertFutureTense
                    ? pick(
                        `${plan.tenseReplacementsCount} ajuste(s) seguro(s) detetado(s) (citações diretas ficam intactas).`,
                        `${plan.tenseReplacementsCount} safe adjustment(s) detected (direct quotes stay intact).`
                      )
                    : pick(
                        'Manter exatamente a redação original dos verbos.',
                        'Keep original verb wording unchanged.'
                      )}
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={moveScheduleToAppendix}
                onChange={(e) => setMoveScheduleToAppendix(e.target.checked)}
                className="mt-0.5"
              />
              <span className="min-w-0">
                <span className="block font-medium text-[var(--text-ink)]">
                  {pick(
                    'Preservar cronograma, orçamento e secções extras em Apêndice A',
                    'Preserve schedule, budget, and extra sections in Appendix A'
                  )}
                </span>
                <span className="block text-[10.5px] text-[var(--text-muted)]">
                  {pick(
                    'Evita apagar notas úteis do projeto original ao reorganizar os capítulos.',
                    'Prevents losing useful proposal notes while reorganizing chapters.'
                  )}
                </span>
              </span>
            </label>
          </div>

          {/* Section Mapping Preview */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[11px] font-semibold text-[var(--text-subtle)]">
                {pick('Mapa de conversão de capítulos', 'Chapter mapping preview')}
              </h3>
              <span className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                {plan.migratedSectionsCount} {pick('migrado(s)', 'migrated')} ·{' '}
                {plan.newSectionsCount} {pick('novo(s)', 'new')}
                {plan.appendixIncluded && ` · ${pick('Apêndice A', 'Appendix A')}`}
              </span>
            </div>

            <div
              className="rounded-lg border divide-y"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {plan.mappings.map((item) => (
                <div
                  key={item.targetHeading}
                  className="px-3 py-1.5 flex items-start justify-between gap-3"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="min-w-0 flex items-start gap-2">
                    {item.status === 'new' ? (
                      <FilePlus2
                        className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-[var(--ok-ink)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-[11px] text-[var(--text-ink)]">
                        {item.targetHeading}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {item.sourceHeadings.length > 0
                          ? `${pick('Vem de:', 'From:')} ${item.sourceHeadings.join(' + ')}`
                          : pick(
                              'Capítulo novo criado pronto a redigir',
                              'New chapter created ready to draft'
                            )}
                      </div>
                    </div>
                  </div>

                  <span
                    className="text-[10px] font-semibold whitespace-nowrap shrink-0 tabular-nums"
                    style={{
                      color:
                        item.status === 'new'
                          ? 'var(--accent-ink)'
                          : item.status === 'appendix'
                            ? 'var(--warn-ink)'
                            : 'var(--ok-ink)',
                    }}
                  >
                    {item.status === 'new'
                      ? pick('Novo', 'New')
                      : item.status === 'appendix'
                        ? pick('Apêndice', 'Appendix')
                        : `${item.wordCount} ${pick('pal.', 'w')}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Preserved Assets Strip */}
          <div className="flex items-start gap-2 text-[10.5px] text-[var(--text-muted)]">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--ok-ink)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong className="text-[var(--text-ink)]">
                {pick('Mantido intacto:', 'Preserved intact:')}{' '}
              </strong>
              {plan.preservedSummary.join(' · ')}
              {` (${citationsCount} ${pick('fonte(s)', 'ref(s)')}, ${readingNotesCount} ${pick('ficha(s)', 'note(s)')}).`}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3 border-t flex items-center justify-end gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md border text-[11.5px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {pick('Cancelar', 'Cancel')}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(plan)}
            className="px-3.5 py-1.5 rounded-md text-[11.5px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            <span>
              {pick(
                `Evoluir para ${DEFAULT_WORK_MODES.find((m) => m.id === targetMode)?.shortName || targetMode}`,
                `Evolve to ${DEFAULT_WORK_MODES.find((m) => m.id === targetMode)?.shortName || targetMode}`
              )}
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
