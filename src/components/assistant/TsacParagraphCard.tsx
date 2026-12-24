import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Layers,
  Plus,
} from 'lucide-react';
import type { AcademicPhaseId, AssistantExperienceLevel } from '../../types/editor';
import type { WritingPhase } from '../../utils/onda1Audit';
import {
  analyzeParagraphTsac,
  checkSectionVerbTense,
} from '../../utils/onda2Toolkit';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface TsacParagraphCardProps {
  activeParagraphText: string;
  phaseId: AcademicPhaseId;
  phaseLabel: string;
  experienceLevel?: AssistantExperienceLevel;
  writingPhase?: WritingPhase;
  openSignal?: number;
  onInsertHtml: (html: string) => void;
}

export const TsacParagraphCard: React.FC<TsacParagraphCardProps> = ({
  activeParagraphText,
  phaseId,
  phaseLabel,
  experienceLevel = 'iniciante',
  writingPhase = 'review',
  openSignal = 0,
  onInsertHtml,
}) => {
  const { pick } = useUiLocale();
  const isGuided = experienceLevel === 'iniciante';
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (openSignal > 0) setOpen(true);
  }, [openSignal]);

  const tsac = useMemo(
    () => analyzeParagraphTsac(activeParagraphText),
    [activeParagraphText]
  );
  const tense = useMemo(
    () => checkSectionVerbTense(phaseId, activeParagraphText),
    [phaseId, activeParagraphText]
  );

  const isDraft = writingPhase === 'draft';
  const showWarning = !isDraft && (Boolean(tsac.mosaicWarning) || tense.status === 'check');

  return (
    <div
      className="rounded-lg border overflow-hidden text-sm"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 font-semibold cursor-pointer text-left"
        style={{ backgroundColor: 'var(--bg-elevated)' }}
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          <Layers className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="truncate">
            {isGuided
              ? pick('Guia do Parágrafo', 'Paragraph Guide')
              : pick('Oficina de Parágrafo (TSAC)', 'Paragraph Studio (TSAC)')}
          </span>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {isDraft ? (
            <span className="text-[13px] font-medium text-[var(--text-muted)]">
              {pick('Pausado', 'Paused')}
            </span>
          ) : (
            <span
              className="text-[13px] font-semibold"
              style={{
                color:
                  showWarning
                    ? 'var(--warn-ink)'
                    : tsac.presentCount >= 4
                    ? 'var(--ok-ink)'
                    : 'var(--text-muted)',
              }}
            >
              {isGuided
                ? `${Math.min(3, [tsac.blocks[0]?.present, Boolean(tsac.blocks[1]?.present || tsac.blocks[2]?.present), tsac.blocks[3]?.present].filter(Boolean).length)}/3`
                : `${tsac.presentCount}/4`}
            </span>
          )}
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
          )}
        </span>
      </button>

      {open && (
        <div
          className="p-3 space-y-2.5 border-t"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {isDraft ? (
            <p className="text-[14px] text-[var(--text-muted)] leading-snug">
              {pick(
                'Modo Rascunho ativo: alertas de estrutura e tempo verbal ficam pausados para manter o fluxo. Mude para Revisão quando quiser auditar o parágrafo.',
                'Draft mode active: structure and verb-tense checks are paused to keep your flow. Switch to Review to audit the paragraph.'
              )}
            </p>
          ) : (
            <>
              {isGuided ? (
                <div className="space-y-1.5">
                  {[
                    {
                      id: 'idea',
                      question: pick('1. Qual é a ideia central deste parágrafo?', '1. What is the main idea of this paragraph?'),
                      hint: pick('Diz numa frase clara o ponto principal logo no início.', 'State your key point in one clear opening sentence.'),
                      done: Boolean(tsac.blocks[0]?.present),
                    },
                    {
                      id: 'proof',
                      question: pick('2. Que prova, dado ou autor apoia isto?', '2. What evidence, data, or author supports it?'),
                      hint: pick('Junta um exemplo, resultado ou referência e explica o que significa.', 'Add an example, result, or citation and explain why it matters.'),
                      done: Boolean(tsac.blocks[1]?.present || tsac.blocks[2]?.present),
                    },
                    {
                      id: 'close',
                      question: pick('3. Como fechas ligando ao teu tema?', '3. How do you tie it back to your topic?'),
                      hint: pick('Fecha retomando o problema ou preparando o próximo parágrafo.', 'Close by linking back to your question or the next paragraph.'),
                      done: Boolean(tsac.blocks[3]?.present),
                    },
                  ].map((q) => (
                    <div
                      key={q.id}
                      className="rounded border px-2.5 py-2 flex items-start gap-2"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: q.done ? 'var(--ok-ink)' : 'var(--border-hairline)',
                      }}
                    >
                      <CheckCircle2
                        className="w-3.5 h-3.5 shrink-0 mt-0.5"
                        style={{ color: q.done ? 'var(--ok-ink)' : 'var(--text-subtle)' }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[var(--text-ink)] leading-snug">
                          {q.question}
                        </div>
                        <div className="text-[12px] text-[var(--text-muted)] leading-snug mt-0.5">
                          {q.done ? pick('Já aparece no parágrafo.', 'Already visible in paragraph.') : q.hint}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {tsac.blocks.map((block) => (
                    <div
                      key={block.id}
                      className="rounded border px-2 py-1.5 flex items-start gap-1.5"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: block.present ? 'var(--ok-ink)' : 'var(--border-hairline)',
                      }}
                    >
                      <span
                        className="text-[13px] font-bold shrink-0 mt-0.5"
                        style={{
                          color: block.present ? 'var(--ok-ink)' : 'var(--text-subtle)',
                        }}
                      >
                        {block.id}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold text-[var(--text-ink)] truncate">
                          {block.label}
                        </div>
                        <div className="text-[13px] text-[var(--text-muted)] leading-snug">
                          {block.present ? pick('Presente', 'Present') : pick('Em falta', 'Missing')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Mosaic plagiarism warning */}
              {tsac.mosaicWarning && (
                <div
                  className="rounded border p-2 flex items-start gap-1.5 text-[13.5px] leading-snug"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--warn-ink)',
                    color: 'var(--text-ink)',
                  }}
                >
                  <AlertTriangle
                    className="w-3.5 h-3.5 shrink-0 mt-0.5"
                    style={{ color: 'var(--warn-ink)' }}
                    aria-hidden="true"
                  />
                  <span>{tsac.mosaicWarning}</span>
                </div>
              )}

              {/* Cliché topic-sentence tip */}
              {tsac.topicClicheWarning && (
                <p className="text-[13.5px] text-[var(--text-muted)] leading-snug">
                  <strong className="text-[var(--text-ink)] font-semibold">
                    {pick('Tópico frasal: ', 'Topic sentence: ')}
                  </strong>
                  {tsac.topicClicheWarning}
                </p>
              )}

              {/* Recommended 1-click starter for first missing block */}
              {tsac.recommendedStarter && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[13.5px] text-[var(--text-muted)] truncate">
                    “{tsac.recommendedStarter.trim()}…”
                  </span>
                  <button
                    type="button"
                    onClick={() => onInsertHtml(tsac.recommendedStarter!)}
                    className="px-2 py-1 rounded border text-[13.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[var(--accent-soft)]"
                    style={{
                      borderColor: 'var(--accent-ink)',
                      color: 'var(--accent-ink)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>{pick('Inserir arranque', 'Insert starter')}</span>
                  </button>
                </div>
              )}

              {tsac.presentCount === 4 && !tsac.mosaicWarning && (
                <div
                  className="flex items-center gap-1.5 text-[13.5px] font-medium"
                  style={{ color: 'var(--ok-ink)' }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isGuided
                      ? pick(
                          'Bom equilíbrio: ideia central, apoio e fecho presentes.',
                          'Solid balance: main idea, support, and closing are present.'
                        )
                      : pick(
                          'Parágrafo estruturado nos 4 blocos TSAC.',
                          'Paragraph covers all 4 TSAC blocks.'
                        )}
                  </span>
                </div>
              )}
            </>
          )}

          {/* Section Verb Tense Guide (AJE) */}
          <div
            className="pt-2 border-t space-y-1"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--text-ink)]">
              <Clock className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
              <span>
                {pick('Tempo verbal em', 'Verb tense in')} {phaseLabel}:
              </span>
            </div>
            <div className="text-[13.5px] text-[var(--accent-ink)] font-medium">
              {tense.recommendedLabel}
            </div>
            {!isDraft && (
              <>
                <p
                  className="text-[13.5px] leading-snug"
                  style={{
                    color: tense.status === 'check' ? 'var(--warn-ink)' : 'var(--text-muted)',
                  }}
                >
                  {tense.tip}
                </p>
                {tense.flaggedExamples.length > 0 && (
                  <p className="text-[13px] text-[var(--text-muted)]">
                    {pick('Ocorrências: ', 'Found: ')}
                    {tense.flaggedExamples.map((ex) => `“${ex}”`).join(', ')}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
