import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Info,
  Wand2,
} from 'lucide-react';
import type { BrainstormCategory, SourceRef, WritingAnalysisReport, WritingStyleId } from '../../types/editor';
import { styleIdToSchemeId } from '../../utils/writingAssistant';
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
}

export const ReviewDiagnosticsBlock: React.FC<ReviewDiagnosticsBlockProps> = ({
  report,
  activeStyleId,
  errorCount,
  warnCount,
  expandedWhyIds,
  toggleWhy,
  resolveIssueSourceRef,
  onStyleChange,
  onJumpToParagraph,
  onApplyQuickFix,
  onJumpToBrainstormCategory,
  onJumpToRuleInGuia,
}) => {
  const { pick } = useUiLocale();
  const [severityFilter, setSeverityFilter] = useState<'all' | 'error' | 'warning'>('all');
  const filteredIssues =
    severityFilter === 'all'
      ? report.issues
      : report.issues.filter((i) => i.severity === severityFilter);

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
            <div className="text-[11px] font-medium text-[var(--text-subtle)]">
              {pick('Esquema identificado · Confiança', 'Detected outline · Confidence')} {report.detectedScheme.confidence}
            </div>
            <h3 className="text-xs font-semibold text-[var(--text-ink)] mt-0.5">
              {report.detectedScheme.label}
            </h3>
          </div>
          <Compass className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" aria-hidden="true" />
        </div>
        <p className="text-[11.5px] leading-relaxed text-[var(--text-muted)]">
          {report.detectedScheme.reason}
        </p>
        {report.detectedScheme.id !== styleIdToSchemeId(activeStyleId) && (
          <button
            type="button"
            onClick={() => onStyleChange(report.detectedScheme.id)}
            className="text-[11px] font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer inline-flex items-center gap-1"
          >
            <span>{pick('Ativar este estilo no Ao Vivo e Ideias', 'Activate this style in Live Coach & Ideas')}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
        <div
          className="pt-2 border-t grid grid-cols-2 gap-2 text-[11px]"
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
      </section>

      <section className="space-y-1.5">
        <h4 className="text-[11px] font-semibold text-[var(--text-subtle)]">
          {pick('Título vs. Tema (Cap. VII)', 'Title vs. Theme (Ch. VII)')}
        </h4>
        <div
          className="p-2.5 rounded border text-[11.5px] space-y-1"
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
          <p className="font-code text-[10.5px] text-[var(--text-subtle)]">
            {report.structureEval.summary}
          </p>
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <h4 className="text-[11px] font-semibold text-[var(--text-subtle)] whitespace-nowrap">
            {pick('Revisão de Escrita & Gramática', 'Writing & Grammar Review')}
          </h4>
          <span className="font-code text-[10.5px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
            {errorCount} {pick('crítico(s)', 'critical')} · {warnCount} {pick('alerta(s)', 'warning(s)')}
          </span>
        </div>

        {report.issues.length > 0 && (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={pick('Filtrar alertas por severidade', 'Filter alerts by severity')}>
            {(
              [
                ['all', `${pick('Todos', 'All')} (${report.issues.length})`],
                ['error', `${pick('Críticos', 'Critical')} (${errorCount})`],
                ['warning', `${pick('Avisos', 'Warnings')} (${warnCount})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={severityFilter === val}
                onClick={() => setSeverityFilter(val)}
                className="px-2 py-0.5 rounded border text-[10.5px] font-medium cursor-pointer transition-colors"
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

        {report.issues.length === 0 ? (
          <div
            className="p-3 rounded border text-xs flex items-start gap-2"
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
              <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                {pick(
                  'Sem desvios de registo, 1ª pessoa do singular ou erros gramaticais críticos detetados.',
                  'No register shifts, 1st-person singular, or critical grammar issues detected.'
                )}
              </p>
            </div>
          </div>
        ) : filteredIssues.length === 0 ? (
          <p className="text-[11px] text-[var(--text-muted)] p-2.5 rounded border border-dashed" style={{ borderColor: 'var(--border-hairline)' }}>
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
                  className="p-2.5 rounded border text-xs space-y-1.5"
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
                      <div className="text-[10.5px] text-[var(--text-subtle)]">
                        {issue.ruleRef}
                      </div>
                      <h5 className="font-semibold text-[var(--text-ink)] leading-snug">
                        {issue.title}
                      </h5>
                    </div>
                  </div>

                  <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
                    {issue.detail}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {typeof issue.paragraphIndex === 'number' && (
                      <button
                        type="button"
                        onClick={() => onJumpToParagraph(issue.paragraphIndex!)}
                        className="px-2 py-0.5 rounded border text-[11px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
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
                        className="px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer"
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
                        className="px-2 py-0.5 rounded border text-[11px] font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                        style={{ borderColor: 'var(--accent-ink)' }}
                      >
                        {pick('Gerar contraponto em Ideias →', 'Generate counterpoint in Ideas →')}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleWhy(whyKey)}
                      aria-expanded={showWhy}
                      className="px-1.5 py-0.5 rounded border text-[10.5px] font-medium text-[var(--text-subtle)] hover:text-[var(--accent-ink)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {pick('Porquê?', 'Why?')}
                    </button>

                    {isGrammar && (
                      <button
                        type="button"
                        onClick={() => onJumpToRuleInGuia(issue.ruleRef)}
                        className="text-[10.5px] text-[var(--text-subtle)] hover:text-[var(--accent-ink)] hover:underline cursor-pointer"
                      >
                        {pick('Ver regra no Guia →', 'View rule in Guide →')}
                      </button>
                    )}
                  </div>

                  {showWhy && (
                    <div
                      className="p-2 rounded border text-[10.5px] space-y-1"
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
                      <div className="text-[10px] text-[var(--text-subtle)]">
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
          <h4 className="text-[11px] font-semibold text-[var(--text-subtle)]">
            {pick('Radar de Repetições & Sinónimos (Cap. XIV)', 'Repetition & Synonym Radar (Ch. XIV)')}
          </h4>
          <div
            className="p-2.5 rounded border divide-y text-xs"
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
                  <span className="font-code text-[11px] text-[var(--warn-ink)]">
                    {rep.count}x
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {pick('Sinónimos:', 'Synonyms:')} {rep.synonyms.join(', ')}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
};
