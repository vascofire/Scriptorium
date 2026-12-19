import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  RotateCcw,
  SearchCheck,
  Table2,
  Wand2,
} from 'lucide-react';
import { SOURCE_REFS } from '../../data/academicCatalog';
import type { PicoFrameworkId, PicoPccSpec, ProjectConfig } from '../../types/editor';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import {
  buildBooleanSearchString,
  buildPicoSummaryTableHtml,
  computePicoCompleteness,
  createEmptyPicoSpec,
  formatPicoQuestion,
  getDefaultPicoFramework,
  getPicoFacetDefinitions,
  shouldAutoExpandPicoBuilder,
} from '../../utils/picoBuilder';
import { SourceTag } from '../SourceTag';

interface PicoPccBuilderCardProps {
  config: ProjectConfig;
  expanded?: boolean;
  onChangeConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onInsertHtml?: (html: string) => void;
  className?: string;
}

const FRAMEWORKS: { id: PicoFrameworkId; label: string }[] = [
  { id: 'PICO', label: 'PICO' },
  { id: 'PICOS', label: 'PICOS' },
  { id: 'PECO', label: 'PECO' },
  { id: 'PCC', label: 'PCC (JBI)' },
];

export const PicoPccBuilderCard: React.FC<PicoPccBuilderCardProps> = ({
  config,
  expanded = false,
  onChangeConfig,
  onInsertHtml,
  className = '',
}) => {
  const { uiLocale, pick } = useUiLocale();
  const autoOpen = shouldAutoExpandPicoBuilder(config.methodology, config.mode);
  const [isExpanded, setIsExpanded] = useState<boolean>(autoOpen);
  useEffect(() => {
    if (autoOpen) setIsExpanded(true);
  }, [autoOpen]);
  const [showCriteria, setShowCriteria] = useState<boolean>(false);
  const [copiedQuery, setCopiedQuery] = useState<boolean>(false);
  const [appliedQuestion, setAppliedQuestion] = useState<boolean>(false);

  const defaultFramework = getDefaultPicoFramework(config.methodology, config.mode);
  const spec: PicoPccSpec = config.compass.picoFramework ?? createEmptyPicoSpec(defaultFramework);

  const facets = useMemo(
    () => getPicoFacetDefinitions(spec.framework, uiLocale),
    [spec.framework, uiLocale]
  );
  const formulatedQuestion = useMemo(
    () => formatPicoQuestion(spec, uiLocale),
    [spec, uiLocale]
  );
  const booleanQuery = useMemo(() => buildBooleanSearchString(spec), [spec]);
  const completeness = useMemo(() => computePicoCompleteness(spec), [spec]);

  const hasAnyContent = Boolean(
    spec.population.trim() ||
      spec.intervention.trim() ||
      spec.comparator?.trim() ||
      spec.outcome.trim() ||
      spec.studyDesign?.trim() ||
      spec.concept?.trim() ||
      spec.context?.trim() ||
      spec.timeframe?.trim() ||
      spec.databases?.trim() ||
      spec.inclusionCriteria?.trim() ||
      spec.exclusionCriteria?.trim()
  );

  const updateSpec = (patch: Partial<PicoPccSpec>) => {
    setAppliedQuestion(false);
    setCopiedQuery(false);
    onChangeConfig((prev) => {
      const current = prev.compass.picoFramework ?? createEmptyPicoSpec(defaultFramework);
      return {
        ...prev,
        compass: {
          ...prev.compass,
          picoFramework: {
            ...current,
            ...patch,
          },
        },
      };
    });
  };

  const handleCopyQuery = async () => {
    if (!booleanQuery) return;
    try {
      await navigator.clipboard.writeText(booleanQuery);
      setCopiedQuery(true);
      window.setTimeout(() => setCopiedQuery(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handleApplyQuestion = () => {
    if (!formulatedQuestion) return;
    onChangeConfig((prev) => ({
      ...prev,
      compass: {
        ...prev.compass,
        researchQuestion: formulatedQuestion,
      },
    }));
    setAppliedQuestion(true);
    window.setTimeout(() => setAppliedQuestion(false), 2000);
  };

  const activeSourceRef =
    spec.framework === 'PCC' ? SOURCE_REFS.JBI_SCOPING_2020 : SOURCE_REFS.COCHRANE_HANDBOOK;

  return (
    <div
      className={`p-3 rounded-lg border space-y-2.5 ${className}`}
      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          className="flex items-center gap-1.5 font-semibold text-left text-[var(--text-ink)] cursor-pointer min-w-0"
          aria-expanded={isExpanded}
        >
          <SearchCheck className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
          <span className="truncate">
            {pick('Construtor PICO / PCC', 'PICO / PCC Builder')}
          </span>
          <span className="text-[var(--text-subtle)] shrink-0">
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10.5px] font-medium text-[var(--accent-ink)]">
            {completeness.filled}/{completeness.total} ({completeness.percent}%)
          </span>
          {hasAnyContent && isExpanded && (
            <button
              type="button"
              onClick={() => updateSpec(createEmptyPicoSpec(spec.framework))}
              className="p-0.5 text-[var(--text-subtle)] hover:text-[var(--danger-ink)] cursor-pointer"
              title={pick('Limpar campos PICO/PCC', 'Clear PICO/PCC fields')}
              aria-label={pick('Limpar campos PICO/PCC', 'Clear PICO/PCC fields')}
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {!isExpanded ? (
        <p className="text-[11px] text-[var(--text-muted)]">
          {pick(
            'Estruture perguntas de revisão sistemática (PICO/PICOS/PECO) ou de escopo (PCC/JBI) e gere strings booleanas reprodutíveis.',
            'Structure systematic review (PICO/PICOS/PECO) or scoping review (PCC/JBI) questions and generate reproducible Boolean search strings.'
          )}
        </p>
      ) : (
        <div className="space-y-2.5">
          {/* Framework Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1" role="group" aria-label={pick('Escolha da mnemónica', 'Framework selection')}>
              {FRAMEWORKS.map((fw) => {
                const active = spec.framework === fw.id;
                return (
                  <button
                    key={fw.id}
                    type="button"
                    onClick={() => updateSpec({ framework: fw.id })}
                    className="px-2 py-0.5 rounded border text-[10.5px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                      color: active ? '#FFFFFF' : 'var(--text-ink)',
                      borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    }}
                  >
                    {fw.label}
                  </button>
                );
              })}
            </div>
            <SourceTag src={activeSourceRef} prefix={pick('Fonte: ', 'Source: ')} />
          </div>

          {/* Facet Inputs */}
          <div className={expanded ? 'grid grid-cols-1 md:grid-cols-2 gap-2' : 'grid grid-cols-1 gap-2'}>
            {facets.map((facet) => (
              <div
                key={`${spec.framework}-${facet.key}`}
                className="p-2 rounded border space-y-1"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                <label className="block text-[11px] font-semibold text-[var(--text-ink)]">
                  <span className="text-[var(--accent-ink)] mr-1">{facet.code}</span>
                  {facet.label}
                </label>
                <input
                  type="text"
                  value={spec[facet.key] || ''}
                  onChange={(e) => updateSpec({ [facet.key]: e.target.value } as Partial<PicoPccSpec>)}
                  placeholder={facet.placeholder}
                  className="w-full p-1.5 rounded border text-[11px]"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
                {facet.synonymKey && (
                  <input
                    type="text"
                    value={spec[facet.synonymKey] || ''}
                    onChange={(e) =>
                      updateSpec({ [facet.synonymKey!]: e.target.value } as Partial<PicoPccSpec>)
                    }
                    placeholder={pick(
                      `Sinónimos p/ busca: ${facet.synonymPlaceholder || ''}`,
                      `Search synonyms: ${facet.synonymPlaceholder || ''}`
                    )}
                    className="w-full px-1.5 py-1 rounded border text-[10px] text-[var(--text-muted)]"
                    style={{ backgroundColor: 'var(--bg-paper)', borderColor: 'var(--border-hairline)' }}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Optional Eligibility & Databases Section */}
          <div>
            <button
              type="button"
              onClick={() => setShowCriteria((v) => !v)}
              className="text-[11px] text-[var(--accent-ink)] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Layers className="w-3 h-3" />
              <span>
                {showCriteria
                  ? pick('Ocultar elegibilidade e bases', 'Hide eligibility & databases')
                  : pick('Adicionar janela temporal, bases e critérios', 'Add timeframe, databases & criteria')}
              </span>
            </button>

            {showCriteria && (
              <div className={expanded ? 'grid grid-cols-1 md:grid-cols-2 gap-2 mt-1.5' : 'grid grid-cols-1 gap-2 mt-1.5'}>
                <div>
                  <label className="block text-[10.5px] font-medium mb-0.5 text-[var(--text-subtle)]">
                    {pick('Janela temporal', 'Timeframe')}
                  </label>
                  <input
                    type="text"
                    value={spec.timeframe || ''}
                    onChange={(e) => updateSpec({ timeframe: e.target.value })}
                    placeholder={pick('ex.: 2018–2026', 'e.g. 2018–2026')}
                    className="w-full p-1.5 rounded border text-[11px]"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-medium mb-0.5 text-[var(--text-subtle)]">
                    {pick('Bases de dados', 'Databases')}
                  </label>
                  <input
                    type="text"
                    value={spec.databases || ''}
                    onChange={(e) => updateSpec({ databases: e.target.value })}
                    placeholder={pick('ex.: Scopus, PubMed, SciELO', 'e.g. Scopus, PubMed, SciELO')}
                    className="w-full p-1.5 rounded border text-[11px]"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-medium mb-0.5 text-[var(--text-subtle)]">
                    {pick('Critérios de inclusão', 'Inclusion criteria')}
                  </label>
                  <textarea
                    rows={2}
                    value={spec.inclusionCriteria || ''}
                    onChange={(e) => updateSpec({ inclusionCriteria: e.target.value })}
                    placeholder={pick('Estudos primários revistos por pares, PT/EN…', 'Peer-reviewed primary studies, EN/PT…')}
                    className="w-full p-1.5 rounded border text-[11px]"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-medium mb-0.5 text-[var(--text-subtle)]">
                    {pick('Critérios de exclusão', 'Exclusion criteria')}
                  </label>
                  <textarea
                    rows={2}
                    value={spec.exclusionCriteria || ''}
                    onChange={(e) => updateSpec({ exclusionCriteria: e.target.value })}
                    placeholder={pick('Editoriais, duplicados, sem texto completo…', 'Editorials, duplicates, no full text…')}
                    className="w-full p-1.5 rounded border text-[11px]"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Live Formulated Output */}
          {(formulatedQuestion || booleanQuery) && (
            <div
              className="p-2.5 rounded border space-y-2"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
            >
              {formulatedQuestion && (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold text-[var(--text-subtle)]">
                      {pick('Pergunta formulada', 'Formulated question')} ({spec.framework})
                    </span>
                    <button
                      type="button"
                      onClick={handleApplyQuestion}
                      className="px-2 py-0.5 rounded border text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--accent-soft)]"
                      style={{ borderColor: 'var(--accent-ink)', color: 'var(--accent-ink)' }}
                    >
                      {appliedQuestion ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>{pick('Aplicada', 'Applied')}</span>
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-3 h-3" />
                          <span>{pick('Aplicar à Pergunta de Partida', 'Apply to Research Question')}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] font-medium text-[var(--text-ink)] leading-snug">
                    {formulatedQuestion}
                  </p>
                </div>
              )}

              {booleanQuery && (
                <div className="space-y-1 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold text-[var(--text-subtle)]">
                      {pick('String de busca booleana', 'Boolean search string')}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyQuery}
                      className="px-2 py-0.5 rounded border text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)]"
                      style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-ink)' }}
                    >
                      {copiedQuery ? (
                        <>
                          <Check className="w-3 h-3 text-[var(--ok-ink)]" />
                          <span>{pick('Copiada', 'Copied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>{pick('Copiar string', 'Copy string')}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <code
                    className="block p-1.5 rounded text-[10.5px] break-words select-all"
                    style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-ink)' }}
                  >
                    {booleanQuery}
                  </code>
                </div>
              )}
            </div>
          )}

          {onInsertHtml && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!hasAnyContent}
                onClick={() => onInsertHtml(buildPicoSummaryTableHtml(spec, uiLocale))}
                className="px-2.5 py-1.5 rounded border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:border-[var(--accent-ink)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent-ink)',
                }}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>
                  {pick(
                    `Inserir Quadro ${spec.framework} na Metodologia`,
                    `Insert ${spec.framework} Table into Methodology`
                  )}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
