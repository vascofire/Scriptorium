import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GitBranch,
  Plus,
} from 'lucide-react';
import type { MethodologyId } from '../../types/editor';
import {
  buildJustificationDraft,
  extractHypothesisVariables,
} from '../../utils/onda2Toolkit';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface JustificationAndVarsBlockProps {
  hypothesisText: string;
  methodologyId: MethodologyId;
  onInsertHtml?: (html: string) => void;
}

export const JustificationAndVarsBlock: React.FC<JustificationAndVarsBlockProps> = ({
  hypothesisText,
  methodologyId,
  onInsertHtml,
}) => {
  const { pick } = useUiLocale();
  const [openJustification, setOpenJustification] = useState(false);
  const [whyProblem, setWhyProblem] = useState('');
  const [whatProposal, setWhatProposal] = useState('');
  const [whoBenefits, setWhoBenefits] = useState('');
  const [theoreticalBase, setTheoreticalBase] = useState('');
  const [inserted, setInserted] = useState(false);

  const varsReport = useMemo(
    () => extractHypothesisVariables(hypothesisText, methodologyId),
    [hypothesisText, methodologyId]
  );

  const justification = useMemo(
    () =>
      buildJustificationDraft({
        whyProblem,
        whatProposal,
        whoBenefits,
        theoreticalBase,
      }),
    [whyProblem, whatProposal, whoBenefits, theoreticalBase]
  );

  const handleInsert = () => {
    if (!onInsertHtml || !justification.ready) return;
    onInsertHtml(justification.html);
    setInserted(true);
    window.setTimeout(() => setInserted(false), 1800);
  };

  return (
    <div className="space-y-2 pt-1.5">
      {/* Live VI / VD Variables extraction readout */}
      <div
        className="rounded border px-2 py-1.5 space-y-1 text-[13.5px]"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor:
            varsReport.status === 'check'
              ? 'var(--warn-ink)'
              : varsReport.status === 'ok'
              ? 'var(--ok-ink)'
              : 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center gap-1.5 font-semibold text-[var(--text-ink)]">
          <GitBranch className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span>{pick('Variáveis da hipótese (VI / VD)', 'Hypothesis variables (IV / DV)')}</span>
          {varsReport.status === 'ok' && (
            <CheckCircle2
              className="w-3 h-3 ml-auto shrink-0"
              style={{ color: 'var(--ok-ink)' }}
              aria-hidden="true"
            />
          )}
          {varsReport.status === 'check' && (
            <AlertTriangle
              className="w-3 h-3 ml-auto shrink-0"
              style={{ color: 'var(--warn-ink)' }}
              aria-hidden="true"
            />
          )}
        </div>
        {varsReport.hasRelationPattern &&
        varsReport.independentCandidate &&
        varsReport.dependentCandidate ? (
          <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[13px]">
            <div
              className="rounded border px-1.5 py-1"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <span className="block font-semibold text-[var(--accent-ink)]">
                {pick('Causa (VI)', 'Cause (IV)')}
              </span>
              <span className="text-[var(--text-ink)] leading-snug">
                {varsReport.independentCandidate}
              </span>
            </div>
            <div
              className="rounded border px-1.5 py-1"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <span className="block font-semibold text-[var(--accent-ink)]">
                {pick('Efeito (VD)', 'Effect (DV)')}
              </span>
              <span className="text-[var(--text-ink)] leading-snug">
                {varsReport.dependentCandidate}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-[var(--text-muted)] leading-snug">
            {varsReport.message}
          </p>
        )}
      </div>

      {/* Collapsible 4-part Justification Builder */}
      <div
        className="rounded border overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <button
          type="button"
          aria-expanded={openJustification}
          onClick={() => setOpenJustification((v) => !v)}
          className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left text-[14px] font-semibold text-[var(--text-ink)] cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
        >
          <span>{pick('Construtor de Justificativa (4 peças)', 'Justification Builder (4 parts)')}</span>
          {openJustification ? (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
          )}
        </button>

        {openJustification && (
          <div
            className="p-2.5 border-t space-y-2 text-[14px]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div>
              <label htmlFor="justWhyInput" className="block font-medium text-[var(--text-ink)] mb-0.5 text-[13.5px]">
                {pick('1. Por quê? (dificuldade / problema)', '1. Why? (difficulty / problem)')}
              </label>
              <input
                id="justWhyInput"
                type="text"
                value={whyProblem}
                onChange={(e) => setWhyProblem(e.target.value)}
                placeholder={pick('ex.: reter alunos no 1.º ano do curso', 'e.g., retaining first-year students')}
                className="w-full p-1.5 rounded border text-[14px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </div>

            <div>
              <label htmlFor="justWhatInput" className="block font-medium text-[var(--text-ink)] mb-0.5 text-[13.5px]">
                {pick('2. O quê? (proposta / análise)', '2. What? (proposal / analysis)')}
              </label>
              <input
                id="justWhatInput"
                type="text"
                value={whatProposal}
                onChange={(e) => setWhatProposal(e.target.value)}
                placeholder={pick('ex.: analisar os fatores de evasão escolar', 'e.g., analyzing student dropout factors')}
                className="w-full p-1.5 rounded border text-[14px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </div>

            <div>
              <label htmlFor="justWhoInput" className="block font-medium text-[var(--text-ink)] mb-0.5 text-[13.5px]">
                {pick('3. Para quem? (público-alvo)', '3. For whom? (beneficiaries)')}
              </label>
              <input
                id="justWhoInput"
                type="text"
                value={whoBenefits}
                onChange={(e) => setWhoBenefits(e.target.value)}
                placeholder={pick('ex.: coordenadores pedagógicos e docentes', 'e.g., program coordinators and faculty')}
                className="w-full p-1.5 rounded border text-[14px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </div>

            <div>
              <label htmlFor="justBaseInput" className="block font-medium text-[var(--text-muted)] mb-0.5 text-[13.5px]">
                {pick('4. Base teórica (opcional)', '4. Theoretical base (optional)')}
              </label>
              <input
                id="justBaseInput"
                type="text"
                value={theoreticalBase}
                onChange={(e) => setTheoreticalBase(e.target.value)}
                placeholder={pick('ex.: Tinto (1993) sobre integração académica', 'e.g., Tinto (1993) on student retention')}
                className="w-full p-1.5 rounded border text-[14px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </div>

            {justification.ready && (
              <div
                className="rounded border p-2 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <p className="text-[13.5px] text-[var(--text-ink)] leading-relaxed">
                  {justification.text}
                </p>
                {onInsertHtml && (
                  <button
                    type="button"
                    onClick={handleInsert}
                    className="px-2.5 py-1 rounded border text-[13.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor: inserted ? 'var(--ok-ink)' : 'var(--bg-surface)',
                      borderColor: inserted ? 'var(--ok-ink)' : 'var(--accent-ink)',
                      color: inserted ? '#FFFFFF' : 'var(--accent-ink)',
                    }}
                  >
                    {inserted ? (
                      <>
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>{pick('Inserida', 'Inserted')}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        <span>{pick('Inserir justificativa no cursor', 'Insert justification at cursor')}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
