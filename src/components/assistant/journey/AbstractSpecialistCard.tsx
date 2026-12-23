import React, { useState } from 'react';
import { CheckCircle2, Circle, FileText, Plus, Sparkles } from 'lucide-react';
import type { AbstractAuditReport } from '../../../utils/journeyEngine';
import { SECTION_RECIPES } from '../../../data/journeyCatalog';
import { useUiLocale } from '../../../contexts/UiLocaleContext';

interface AbstractSpecialistCardProps {
  audit: AbstractAuditReport;
  onInsertHtml: (html: string) => void;
}

export const AbstractSpecialistCard: React.FC<AbstractSpecialistCardProps> = ({
  audit,
  onInsertHtml,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const en = uiLocale === 'en';
  const recipe = SECTION_RECIPES.resumo;
  const [showExamples, setShowExamples] = useState(false);

  const lengthStatus =
    audit.wordCount === 0
      ? 'empty'
      : audit.wordCount < audit.targetMin
      ? 'short'
      : audit.wordCount > audit.targetMax
      ? 'long'
      : 'ok';

  const insertTemplate = () => {
    const html = en
      ? `<p><strong>Objective:</strong> [State the study goal in 1 sentence]. <strong>Method:</strong> [Describe design, sample, or sources]. <strong>Results:</strong> [Summarize the main findings]. <strong>Conclusion:</strong> [State the key answer and practical value].</p><p><strong>Keywords:</strong> [Term 1]; [Term 2]; [Term 3].</p>`
      : `<p><strong>Objetivo:</strong> [Indique o problema e objetivo em 1–2 frases]. <strong>Método:</strong> [Descreva tipo de estudo, amostra ou fontes]. <strong>Resultados:</strong> [Resuma as descobertas mais claras]. <strong>Conclusão:</strong> [Feche com a resposta principal e contributo].</p><p><strong>Palavras-chave:</strong> [Termo 1]; [Termo 2]; [Termo 3].</p>`;
    onInsertHtml(html);
  };

  return (
    <section
      aria-label={pick('Assistente de Resumo', 'Abstract Specialist')}
      className="rounded-lg border p-3 space-y-2.5"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--accent-ink)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <FileText className="w-4 h-4 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <h3 className="text-[14.5px] font-semibold text-[var(--text-ink)]">
            {en ? recipe.titleEn : recipe.titlePt}
          </h3>
        </div>
        <span
          className="font-code text-[12.5px] font-semibold tabular-nums shrink-0"
          style={{
            color: audit.readinessPct >= 80 ? 'var(--ok-ink)' : 'var(--accent-ink)',
          }}
        >
          {audit.readinessPct}%
        </span>
      </div>

      <p className="text-[13px] text-[var(--text-muted)] leading-snug">
        {en ? recipe.goalEn : recipe.goalPt}
      </p>

      {/* Word count gauge */}
      <div
        className="px-2.5 py-1.5 rounded border flex items-center justify-between text-[13px]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <span className="text-[var(--text-muted)]">
          {pick('Extensão recomendada:', 'Recommended length:')}{' '}
          <strong className="font-code text-[var(--text-ink)]">
            {audit.targetMin}–{audit.targetMax}
          </strong>{' '}
          {pick('palavras', 'words')}
        </span>
        <span
          className="font-code font-semibold tabular-nums"
          style={{
            color:
              lengthStatus === 'ok'
                ? 'var(--ok-ink)'
                : lengthStatus === 'empty'
                ? 'var(--text-subtle)'
                : 'var(--warn-ink)',
          }}
        >
          {audit.wordCount} {pick('pal.', 'w.')}
        </span>
      </div>

      {/* 4 essential moves */}
      <ul className="space-y-1.5">
        {audit.moves.map((mv) => (
          <li key={mv.id} className="flex items-start gap-2 text-[13px]">
            {mv.detected ? (
              <CheckCircle2
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--ok-ink)' }}
                aria-hidden="true"
              />
            ) : (
              <Circle
                className="w-4 h-4 shrink-0 mt-0.5 text-[var(--text-subtle)]"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <div
                className="font-medium leading-snug"
                style={{ color: mv.detected ? 'var(--text-ink)' : 'var(--text-muted)' }}
              >
                {mv.label}
              </div>
              {!mv.detected && (
                <div className="text-[12px] text-[var(--text-subtle)] leading-snug">
                  {mv.hint}
                </div>
              )}
            </div>
          </li>
        ))}
        <li className="flex items-start gap-2 text-[13px]">
          {audit.hasKeywords ? (
            <CheckCircle2
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{ color: 'var(--ok-ink)' }}
              aria-hidden="true"
            />
          ) : (
            <Circle
              className="w-4 h-4 shrink-0 mt-0.5 text-[var(--text-subtle)]"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <div
              className="font-medium leading-snug"
              style={{ color: audit.hasKeywords ? 'var(--text-ink)' : 'var(--text-muted)' }}
            >
              {pick('Palavras-chave (3 a 5 termos)', 'Keywords (3 to 5 terms)')}
            </div>
            {!audit.hasKeywords && (
              <div className="text-[12px] text-[var(--text-subtle)] leading-snug">
                {pick(
                  'Acrescenta no fim: “Palavras-chave: Termo 1; Termo 2; Termo 3.”',
                  'Add at the end: “Keywords: Term 1; Term 2; Term 3.”'
                )}
              </div>
            )}
          </div>
        </li>
      </ul>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={insertTemplate}
          className="px-2.5 py-1 rounded text-[12.5px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer hover:opacity-95"
          style={{ backgroundColor: 'var(--accent-ink)' }}
        >
          <Plus className="w-3 h-3" />
          <span>{pick('Inserir molde de resumo', 'Insert abstract template')}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowExamples((v) => !v)}
          className="px-2 py-1 rounded border text-[12.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
          style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
        >
          <Sparkles className="w-3 h-3" />
          <span>{pick('Exemplo', 'Example')}</span>
        </button>
      </div>

      {showExamples && (
        <div
          className="p-2.5 rounded border space-y-1.5 text-[12.5px]"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <strong style={{ color: 'var(--danger-ink)' }}>{pick('Fraco: ', 'Weak: ')}</strong>
            <span className="text-[var(--text-muted)]">{en ? recipe.weakEn : recipe.weakPt}</span>
          </div>
          <div>
            <strong style={{ color: 'var(--ok-ink)' }}>{pick('Forte: ', 'Strong: ')}</strong>
            <span className="text-[var(--text-ink)]">{en ? recipe.strongEn : recipe.strongPt}</span>
          </div>
        </div>
      )}
    </section>
  );
};
