import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  GraduationCap,
  Link2,
  ListChecks,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_JURY_RUBRICS,
  UCAN_ISUP_JURY_RUBRICS,
  DEFAULT_METHODOLOGIES,
  DEFAULT_WORK_MODES,
  REPORTING_CHECKLISTS,
} from '../../data/academicCatalog';
import type {
  ChecklistLinkStatus,
  ChecklistSectionLinkMap,
  CslReference,
  InstitutionProfile,
  JuryRubricCriterion,
  JuryRubricStatus,
  OutlineNode,
  ProjectConfig,
  WritingAnalysisReport,
} from '../../types/editor';
import {
  auditNormCompliance,
  buildAutoSectionLinksForChecklist,
  buildContextualJuryQuestions,
  buildPrismaSvg,
  evaluateAlignmentMatrix,
  evaluateReportingChecklist,
  evaluateSubmissionLimits,
  formatChecklistSubmissionCsv,
  formatChecklistSubmissionMarkdown,
  generateReverseOutline,
  resolveDefaultChecklistForMethodology,
  summarizeJuryRubrics,
} from '../../utils/academicEngine';
import { svgToDataUrl } from '../../utils/svgUtil';
import { SourceTag } from '../SourceTag';
import { AiSuggestCard } from './AiSuggestCard';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import { getLocalizedMethodology, getLocalizedWorkMode } from '../../utils/i18n';

interface ReviewJuryPanelProps {
  config: ProjectConfig;
  activeProfile: InstitutionProfile;
  currentTitle: string;
  docHtml: string;
  outline: OutlineNode[];
  analysis: WritingAnalysisReport;
  citations: CslReference[];
  checkedIds: Record<string, boolean>;
  checklistSectionLinks: ChecklistSectionLinkMap;
  onToggleCheck: (id: string) => void;
  onSetSectionLink: (itemId: string, headingText: string) => void;
  onBulkSetSectionLinks: (nextMap: ChecklistSectionLinkMap) => void;
  onJumpToParagraph: (paragraphIndex: number) => void;
  onJumpToOutlineIndex: (indexInParent: number) => void;
  onInsertPrismaDiagram: (caption: string, svgDataUrl: string) => void;
  onChangeConfig?: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
}

const REVERSE_CONFIRM_KEY = 'scriptorium-reverse-outline-confirmed-v1';

function getStatusBadge(
  status: ChecklistLinkStatus,
  pick: (pt: string, en: string) => string
): { label: string; color: string; bg: string } {
  switch (status) {
    case 'reportado':
      return { label: pick('Reportado', 'Reported'), color: '#065F46', bg: '#D1FAE5' };
    case 'auto_sugerido':
      return { label: pick('Detetado no texto', 'Detected in text'), color: '#1E40AF', bg: '#DBEAFE' };
    case 'marcado_sem_vinculo':
      return { label: pick('Confirmado s/ secção', 'Confirmed (no section)'), color: '#92400E', bg: '#FEF3C7' };
    case 'pendente':
    default:
      return { label: pick('Pendente', 'Pending'), color: 'var(--text-subtle)', bg: 'var(--bg-canvas)' };
  }
}

export const ReviewJuryPanel: React.FC<ReviewJuryPanelProps> = ({
  config,
  activeProfile,
  currentTitle,
  docHtml,
  outline,
  analysis,
  citations,
  checkedIds,
  checklistSectionLinks,
  onToggleCheck,
  onSetSectionLink,
  onBulkSetSectionLinks,
  onJumpToParagraph,
  onJumpToOutlineIndex,
  onInsertPrismaDiagram,
  onChangeConfig,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [sub, setSub] = useState<'normas' | 'equator' | 'amarracao' | 'banca'>('normas');
  const recommendedPreset = useMemo(
    () => resolveDefaultChecklistForMethodology(config.methodology, config.mode),
    [config.methodology, config.mode]
  );
  const [selectedChecklistId, setSelectedChecklistId] = useState<string>(recommendedPreset.id);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [onlyAlertsReverse, setOnlyAlertsReverse] = useState(false);
  const [newRubricName, setNewRubricName] = useState('');
  const [confirmedParagraphs, setConfirmedParagraphs] = useState<Record<number, boolean>>(() => {
    try {
      const raw = localStorage.getItem(REVERSE_CONFIRM_KEY);
      return raw ? (JSON.parse(raw) as Record<number, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(REVERSE_CONFIRM_KEY, JSON.stringify(confirmedParagraphs));
    } catch {
      // ignore
    }
  }, [confirmedParagraphs]);

  useEffect(() => {
    setSelectedChecklistId(recommendedPreset.id);
  }, [recommendedPreset.id]);

  const [prismaCounts, setPrismaCounts] = useState({
    identified: 420,
    duplicatesRemoved: 85,
    screened: 335,
    excludedScreening: 270,
    fullTextAssessed: 65,
    excludedFullText: 43,
    included: 22,
  });

  const rawMethodDef =
    DEFAULT_METHODOLOGIES.find((m) => m.id === config.methodology) || DEFAULT_METHODOLOGIES[0];
  const methodDef = {
    ...rawMethodDef,
    ...getLocalizedMethodology(uiLocale, rawMethodDef.id, rawMethodDef),
  };

  const activeChecklistPreset = useMemo(
    () =>
      REPORTING_CHECKLISTS.find((p) => p.id === selectedChecklistId) || recommendedPreset,
    [selectedChecklistId, recommendedPreset]
  );

  const headingNodes = useMemo(
    () => outline.filter((node) => node.kind === 'heading'),
    [outline]
  );

  const checklistEval = useMemo(
    () =>
      evaluateReportingChecklist({
        preset: activeChecklistPreset,
        outline,
        docHtml,
        checkedIds,
        sectionLinks: checklistSectionLinks,
      }),
    [activeChecklistPreset, outline, docHtml, checkedIds, checklistSectionLinks]
  );

  const normAudit = useMemo(
    () =>
      auditNormCompliance({
        profile: activeProfile,
        meta: config.academicMeta,
        title: currentTitle,
        docHtml,
        analysis,
        library: citations,
        modeId: config.mode,
      }),
    [activeProfile, config.academicMeta, config.mode, currentTitle, docHtml, analysis, citations]
  );

  const limitsEval = useMemo(
    () =>
      evaluateSubmissionLimits({
        profile: activeProfile,
        meta: config.academicMeta,
        title: currentTitle,
        docHtml,
      }),
    [activeProfile, config.academicMeta, currentTitle, docHtml]
  );

  const matrixRows = useMemo(
    () => evaluateAlignmentMatrix(config.compass, outline, docHtml),
    [config.compass, outline, docHtml]
  );

  const reverseOutline = useMemo(() => generateReverseOutline(docHtml), [docHtml]);
  const reverseConfirmedCount = useMemo(
    () => reverseOutline.filter((r) => Boolean(confirmedParagraphs[r.paragraphIndex])).length,
    [reverseOutline, confirmedParagraphs]
  );
  const visibleReverseRows = useMemo(
    () =>
      onlyAlertsReverse ? reverseOutline.filter((r) => Boolean(r.balanceNote)) : reverseOutline,
    [reverseOutline, onlyAlertsReverse]
  );

  const [localRubrics, setLocalRubrics] = useState<JuryRubricCriterion[]>(DEFAULT_JURY_RUBRICS);
  const juryRubrics: JuryRubricCriterion[] =
    config.compass.juryRubrics && config.compass.juryRubrics.length > 0
      ? config.compass.juryRubrics
      : localRubrics;
  const rubricSummary = useMemo(() => summarizeJuryRubrics(juryRubrics), [juryRubrics]);

  const updateRubrics = (updater: (list: JuryRubricCriterion[]) => JuryRubricCriterion[]) => {
    if (onChangeConfig) {
      onChangeConfig((prev) => {
        const cur =
          prev.compass.juryRubrics && prev.compass.juryRubrics.length > 0
            ? prev.compass.juryRubrics
            : DEFAULT_JURY_RUBRICS;
        return {
          ...prev,
          compass: {
            ...prev.compass,
            juryRubrics: updater(cur),
          },
        };
      });
    } else {
      setLocalRubrics((prev) => updater(prev));
    }
  };

  const juryQuestions = useMemo(
    () =>
      buildContextualJuryQuestions({
        config,
        docHtml,
        library: citations,
        checkedIds,
      }),
    [config, docHtml, citations, checkedIds]
  );

  const handleAutoLinkSections = () => {
    const nextLinks = buildAutoSectionLinksForChecklist({
      preset: activeChecklistPreset,
      outline,
      docHtml,
      existingLinks: checklistSectionLinks,
    });
    onBulkSetSectionLinks(nextLinks);
  };

  const handleCopyChecklistMarkdown = async () => {
    const md = formatChecklistSubmissionMarkdown(checklistEval, currentTitle);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(md);
      } else {
        const ta = document.createElement('textarea');
        ta.value = md;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedMarkdown(true);
      window.setTimeout(() => setCopiedMarkdown(false), 2200);
    } catch {
      // Fallback ignored cleanly without breaking UI
    }
  };

  const handleDownloadChecklistCsv = () => {
    const csv = formatChecklistSubmissionCsv(checklistEval, currentTitle);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = activeChecklistPreset.id.replace(/[^a-z0-9-]+/gi, '-');
    const a = document.createElement('a');
    a.href = url;
    a.download = `checklist-${slug}-submissao.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleInsertPrisma = () => {
    const svg = buildPrismaSvg(prismaCounts);
    onInsertPrismaDiagram(
      pick('Fluxograma de seleção de estudos (PRISMA 2020)', 'Study selection flow diagram (PRISMA 2020)'),
      svgToDataUrl(svg)
    );
  };

  return (
    <div className="space-y-3 text-xs">
      <div
        className="sticky top-0 z-10 -mx-3.5 px-3.5 pt-2 pb-2 -mt-3.5 grid grid-cols-2 gap-1 border-b"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        role="tablist"
        aria-label={pick('Ferramentas da Banca', 'Jury Review Tools')}
      >
        {(
          [
            ['normas', `${pick('Normas', 'Standards')} (${normAudit.length})`],
            [
              'equator',
              `${checklistEval.preset.shortName.split(' ')[0]} (${checklistEval.reportedCount}/${checklistEval.totalCount})`,
            ],
            ['amarracao', pick('Amarração & Esboço', 'Alignment & Outline')],
            ['banca', `${pick('Banca', 'Jury')} (${juryQuestions.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={sub === id}
            onClick={() => setSub(id)}
            className="px-2 py-1 rounded text-[11px] font-medium cursor-pointer text-center truncate"
            style={{
              backgroundColor: sub === id ? 'var(--accent-soft)' : 'var(--bg-canvas)',
              color: sub === id ? 'var(--accent-ink)' : 'var(--text-muted)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {sub === 'normas' && (
        <div className="space-y-2.5">
          <div className="text-[11px] text-[var(--text-muted)]">
            {pick('Auditoria ativa:', 'Active audit:')} <strong>{activeProfile.shortName}</strong> ·{' '}
            {config.orthography === 'ao90' ? pick('AO90 (ação)', 'AO90 (ação)') : pick('Pré-AO90 (acção)', 'Pre-AO90 (acção)')}
          </div>

          {limitsEval.hasAnyLimit && (
            <div
              className="p-2.5 rounded-lg border space-y-2"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[11px] text-[var(--text-ink)]">
                  {pick('Quotas de Submissão', 'Submission Quotas')}
                </span>
                <span className="text-[10px] text-[var(--text-subtle)]">
                  {activeProfile.cover.enabled
                    ? pick('Com capa formal', 'With formal cover')
                    : pick('Artigo / Sem capa', 'Article / No cover')}
                </span>
              </div>
              <div className="space-y-1.5">
                {limitsEval.metrics.map((m) => {
                  const metricLabel =
                    m.key === 'body'
                      ? pick('Corpo do texto (palavras)', 'Body text (words)')
                      : m.key === 'abstract'
                      ? pick('Resumo (palavras)', 'Abstract (words)')
                      : m.key === 'title'
                      ? pick('Título (palavras)', 'Title (words)')
                      : pick('Referências citadas', 'Cited references');
                  const barColor = m.exceeded
                    ? '#DC2626'
                    : m.ratioPct >= 85
                    ? '#D97706'
                    : 'var(--accent-ink)';
                  return (
                    <div key={m.key} className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-[10.5px]">
                        <span className="text-[var(--text-muted)]">{metricLabel}</span>
                        <span
                          className="font-code font-semibold tabular-nums"
                          style={{ color: m.exceeded ? '#B91C1C' : 'var(--text-ink)' }}
                        >
                          {m.current} / {m.max}
                        </span>
                      </div>
                      <div
                        className="w-full h-1.5 rounded overflow-hidden"
                        style={{ backgroundColor: 'var(--border-hairline)' }}
                      >
                        <div
                          className="h-full transition-all"
                          style={{ width: `${m.ratioPct}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              {limitsEval.structuredAbstractRequired && (
                <div
                  className="pt-1 border-t text-[10.5px]"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <span className="text-[var(--text-muted)]">
                    {pick('Resumo estruturado (IMRaD):', 'Structured abstract (IMRaD):')}{' '}
                  </span>
                  {limitsEval.abstractWords === 0 ? (
                    <span className="font-medium text-amber-700">
                      {pick('por redigir', 'not written yet')}
                    </span>
                  ) : limitsEval.structuredAbstractMissingMarkers.length === 0 ? (
                    <span className="font-medium text-emerald-700">
                      {pick('completo', 'complete')}
                    </span>
                  ) : (
                    <span className="font-medium text-amber-700">
                      {pick('em falta:', 'missing:')} {limitsEval.structuredAbstractMissingMarkers.join(', ')}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {normAudit.length === 0 ? (
            <div className="p-3 rounded border bg-emerald-50 border-emerald-200 text-emerald-900">
              {pick(
                `Sem inconformidades formais detetadas para o perfil ${activeProfile.shortName}.`,
                `No formatting issues detected for the ${activeProfile.shortName} profile.`
              )}
            </div>
          ) : (
            normAudit.map((item) => (
              <div
                key={item.id}
                className="p-2.5 rounded-lg border space-y-1"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor:
                    item.severity === 'error' ? 'var(--danger-ink)' : 'var(--border-hairline)',
                }}
              >
                <div className="font-semibold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>{item.title}</span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">{item.detail}</p>
                <div className="text-[10px] text-[var(--text-subtle)]">
                  {item.ruleSourceRef ? (
                    <SourceTag src={item.ruleSourceRef} prefix={pick('Fonte: ', 'Source: ')} />
                  ) : (
                    <>
                      {pick('Fonte:', 'Source:')} {item.ruleCitation}
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {sub === 'equator' && (
        <div className="space-y-3">
          <div
            className="p-2.5 rounded-lg border space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {/* Header + Guideline Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold flex items-center gap-1.5 text-[var(--text-ink)]">
                  <CheckSquare className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
                  <span>{pick('Checklist de Relato Vivo', 'Live Reporting Checklist')}</span>
                </div>
                <span className="font-code text-[10.5px] font-semibold text-[var(--accent-ink)]">
                  {checklistEval.reportedCount}/{checklistEval.totalCount} {pick('ligados', 'linked')}
                </span>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reportingChecklistSelect"
                  className="text-[10.5px] text-[var(--text-subtle)] block"
                >
                  {pick('Diretriz científica (JARS / EQUATOR) · Metodologia:', 'Scientific guideline (JARS / EQUATOR) · Methodology:')} {methodDef.name}
                </label>
                <select
                  id="reportingChecklistSelect"
                  aria-label={pick('Selecionar checklist de relato científico', 'Select scientific reporting checklist')}
                  value={activeChecklistPreset.id}
                  onChange={(e) => setSelectedChecklistId(e.target.value)}
                  className="w-full px-2 py-1.5 rounded border text-[11px] font-medium cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-paper)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-ink)',
                  }}
                >
                  {REPORTING_CHECKLISTS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name}
                      {preset.id === recommendedPreset.id ? pick(' (Recomendado)', ' (Recommended)') : ''}
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                {activeChecklistPreset.description}
              </p>
              <div className="text-[10px] text-[var(--text-subtle)]">
                <SourceTag src={activeChecklistPreset.sourceRef} prefix={pick('Fonte: ', 'Source: ')} />
              </div>

              {/* Progress + Auto-Link action */}
              <div
                className="p-2 rounded border space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="text-[var(--text-muted)]">
                    <strong>{checklistEval.checkedCount}</strong> {pick('de', 'of')}{' '}
                    <strong>{checklistEval.totalCount}</strong> {pick('confirmados', 'confirmed')} ({checklistEval.completionPct}
                    %)
                  </span>
                  <button
                    type="button"
                    onClick={handleAutoLinkSections}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer"
                    title={pick('Associar automaticamente cada critério à respetiva secção detetada no texto', 'Automatically link each criterion to its matching document section')}
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    <span>{pick('Auto-vincular secções', 'Auto-link sections')}</span>
                  </button>
                </div>
                <div
                  className="w-full h-1.5 rounded overflow-hidden"
                  style={{ backgroundColor: 'var(--border-hairline)' }}
                >
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${checklistEval.completionPct}%`,
                      backgroundColor: 'var(--accent-ink)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Linked Checklist Items */}
            <div className="space-y-2">
              {checklistEval.items.map((item) => {
                const badge = getStatusBadge(item.status, pick);
                return (
                  <div
                    key={item.itemId}
                    className="p-2.5 rounded border space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: item.checked ? 'var(--ok-ink)' : 'var(--border-hairline)',
                    }}
                  >
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={() => onToggleCheck(item.itemId)}
                        className="mt-0.5 cursor-pointer"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-[10.5px] font-semibold text-[var(--accent-ink)]">
                            {item.code} · [{item.sectionHint}]
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold shrink-0"
                            style={{ color: badge.color, backgroundColor: badge.bg }}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[var(--text-ink)] leading-snug">
                          {item.label}
                        </div>
                      </div>
                    </label>

                    {/* Where is it reported + Jump to Section */}
                    <div
                      className="pt-1.5 border-t space-y-1"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <label
                          htmlFor={`link-${item.itemId}`}
                          className="text-[10px] font-semibold text-[var(--text-subtle)] flex items-center gap-1 shrink-0"
                        >
                          <Link2 className="w-3 h-3" aria-hidden="true" />
                          <span>{pick('Onde é reportado:', 'Reported in:')}</span>
                        </label>
                        {item.linkedOutlineIndexInParent !== null && (
                          <button
                            type="button"
                            onClick={() => onJumpToOutlineIndex(item.linkedOutlineIndexInParent!)}
                            className="text-[10.5px] font-semibold text-[var(--accent-ink)] hover:underline inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                            title={pick(`Saltar para a secção "${item.linkedHeadingText}" no documento`, `Jump to section "${item.linkedHeadingText}"`)}
                          >
                            <span>{pick('Ir para secção', 'Go to section')}</span>
                            <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      <select
                        id={`link-${item.itemId}`}
                        aria-label={pick(`Onde é reportado ${item.code}`, `Where ${item.code} is reported`)}
                        value={item.isManualLink && item.linkedHeadingText ? item.linkedHeadingText : ''}
                        onChange={(e) => onSetSectionLink(item.itemId, e.target.value)}
                        className="w-full px-2 py-1 rounded border text-[10.5px] cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-paper)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-ink)',
                        }}
                      >
                        <option value="">
                          {item.linkedHeadingText
                            ? `${pick('Auto-detetado:', 'Auto-detected:')} ${item.linkedHeadingText}`
                            : pick('— Por associar a secção do texto —', '— Link to document section —')}
                        </option>
                        {headingNodes.map((h) => (
                          <option key={h.id} value={h.text}>
                            {'  '.repeat(Math.max(0, h.level - 1))}
                            {h.text}
                          </option>
                        ))}
                      </select>

                      {item.evidenceSnippet && (
                        <div className="text-[10px] text-[var(--text-muted)] italic leading-snug bg-[var(--bg-canvas)] px-2 py-1 rounded">
                          {pick('Evidência:', 'Evidence:')} “{item.evidenceSnippet}”
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Export Actions for Submission */}
            <div
              className="pt-2 border-t space-y-1.5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="text-[10.5px] font-semibold text-[var(--text-subtle)]">
                {pick('Exportar para submissão', 'Export for submission')} ({activeChecklistPreset.shortName})
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyChecklistMarkdown}
                  className="py-1.5 px-2 rounded border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--accent-soft)]"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: copiedMarkdown ? '#065F46' : 'var(--text-ink)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  {copiedMarkdown ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{pick('Copiado!', 'Copied!')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{pick('Copiar Tabela (.MD)', 'Copy Table (.MD)')}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadChecklistCsv}
                  className="py-1.5 px-2 rounded border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--accent-soft)]"
                  style={{
                    borderColor: 'var(--accent-ink)',
                    color: 'var(--accent-ink)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{pick('Transferir .CSV', 'Download .CSV')}</span>
                </button>
              </div>
            </div>

            <div className="text-[10px] text-[var(--text-subtle)]">
              <SourceTag src={activeChecklistPreset.sourceRef} prefix={pick('Fonte: ', 'Source: ')} />
            </div>
          </div>

          {/* PRISMA 2020 Flow Diagram Builder */}
          <div
            className="p-2.5 rounded-lg border space-y-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="font-semibold flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              {pick('Gerador de Fluxograma PRISMA 2020', 'PRISMA 2020 Flow Diagram Builder')}
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {(
                [
                  ['identified', pick('Identificados', 'Identified')],
                  ['duplicatesRemoved', pick('Duplicados rem.', 'Duplicates rem.')],
                  ['screened', pick('Triados', 'Screened')],
                  ['excludedScreening', pick('Excl. triagem', 'Excl. screening')],
                  ['fullTextAssessed', pick('Texto completo', 'Full-text assessed')],
                  ['excludedFullText', pick('Excl. texto comp.', 'Excl. full-text')],
                  ['included', pick('Incluídos finais', 'Final included')],
                ] as const
              ).map(([k, lbl]) => (
                <div key={k} className="flex items-center justify-between gap-1">
                  <span>{lbl}:</span>
                  <input
                    type="number"
                    min="0"
                    value={prismaCounts[k]}
                    onChange={(e) =>
                      setPrismaCounts((c) => ({ ...c, [k]: Number(e.target.value) || 0 }))
                    }
                    className="w-14 p-1 rounded border text-right"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={handleInsertPrisma}
              className="w-full py-1.5 rounded font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              {pick('Inserir Diagrama PRISMA SVG no Documento', 'Insert PRISMA SVG Diagram in Document')}
            </button>
          </div>
        </div>
      )}

      {sub === 'amarracao' && (
        <div className="space-y-3">
          <div
            className="p-2.5 rounded-lg border space-y-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="font-semibold flex items-center gap-1.5">
              <ListChecks className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              {pick('Matriz de Amarração (Objetivos → Texto)', 'Alignment Matrix (Objectives → Text)')}
            </div>
            {matrixRows.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                {pick(
                  'Defina objetivos específicos no separador Planejar para verificar a amarração automática.',
                  'Define specific objectives under Plan → Compass to check automatic alignment.'
                )}
              </p>
            ) : (
              <div className="space-y-1.5">
                {matrixRows.map((row, idx) => (
                  <div
                    key={row.objectiveId}
                    className="p-2 rounded border text-[11px]"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>
                        OE{idx + 1}: {row.linkedSection}
                      </span>
                      <span
                        className={
                          row.detectedCoverage === 'completo'
                            ? 'text-emerald-600'
                            : row.detectedCoverage === 'parcial'
                            ? 'text-amber-600'
                            : 'text-red-600'
                        }
                      >
                        {row.detectedCoverage.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-[var(--text-muted)] mt-0.5">{row.objectiveText}</div>
                    <div className="text-[10px] text-[var(--text-subtle)] mt-0.5">
                      {row.evidenceHint}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div
            className="p-2.5 rounded-lg border space-y-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold">{pick('Esboço Reverso Interativo', 'Interactive Reverse Outline')}</div>
                <div className="text-[10.5px] text-[var(--text-subtle)]">
                  {reverseConfirmedCount}/{reverseOutline.length} {pick('blocos validados na revisão', 'blocks validated in review')}
                </div>
              </div>
              <label className="inline-flex items-center gap-1 text-[10.5px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyAlertsReverse}
                  onChange={(e) => setOnlyAlertsReverse(e.target.checked)}
                />
                <span>{pick('Apenas alertas', 'Alerts only')}</span>
              </label>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {visibleReverseRows.map((row) => {
                const isConfirmed = Boolean(confirmedParagraphs[row.paragraphIndex]);
                return (
                  <div
                    key={row.paragraphIndex}
                    className="p-2 rounded border flex items-start gap-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: isConfirmed ? 'var(--ok-ink)' : 'var(--border-hairline)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onJumpToParagraph(row.paragraphIndex - 1)}
                      className="flex-1 min-w-0 text-left hover:opacity-80 cursor-pointer"
                      title={pick(`Saltar para o parágrafo ${row.paragraphIndex}`, `Jump to paragraph ${row.paragraphIndex}`)}
                    >
                      <div className="flex items-center justify-between text-[10.5px] font-semibold text-[var(--accent-ink)]">
                        <span className="truncate">
                          ¶{row.paragraphIndex} · {row.sectionTitle}
                        </span>
                        <span className="shrink-0 ml-1">
                          {row.roleGuess} · {row.wordCount}{pick('p', 'w')}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                        {row.summarySentence}
                      </div>
                      {row.balanceNote && (
                        <div className="text-[10px] text-amber-700 mt-0.5">{row.balanceNote}</div>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-pressed={isConfirmed}
                      aria-label={pick(`Confirmar parágrafo ${row.paragraphIndex}`, `Confirm paragraph ${row.paragraphIndex}`)}
                      onClick={() =>
                        setConfirmedParagraphs((prev) => ({
                          ...prev,
                          [row.paragraphIndex]: !prev[row.paragraphIndex],
                        }))
                      }
                      className="px-2 py-1 rounded border text-[10px] font-semibold shrink-0 cursor-pointer inline-flex items-center gap-1"
                      style={{
                        backgroundColor: isConfirmed ? '#D1FAE5' : 'var(--bg-elevated)',
                        borderColor: isConfirmed ? '#065F46' : 'var(--border-hairline)',
                        color: isConfirmed ? '#065F46' : 'var(--text-muted)',
                      }}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{isConfirmed ? 'OK' : pick('Validar', 'Verify')}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {sub === 'banca' && (
        <div className="space-y-3">
          {/* Configurable Jury Rubrics */}
          <div
            className="p-2.5 rounded-lg border space-y-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold flex items-center gap-1.5">
                <ClipboardCheck className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                <span>{pick('Rubricas da Banca', 'Jury Rubrics')} ({rubricSummary.readinessPct}%)</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateRubrics(() => UCAN_ISUP_JURY_RUBRICS.map((r) => ({ ...r })))}
                  title={pick(
                    'Carregar rubrica oficial UCAN · ISUP JP II (20 valores)',
                    'Load official UCAN · ISUP JP II rubric (20 points)'
                  )}
                  className="text-[10.5px] text-[var(--accent-ink)] hover:underline cursor-pointer"
                >
                  {pick('UCAN (20 val.)', 'UCAN (20 pts)')}
                </button>
                <button
                  type="button"
                  onClick={() => updateRubrics(() => DEFAULT_JURY_RUBRICS)}
                  title={pick('Repor rubricas padrão', 'Reset default rubrics')}
                  className="text-[10.5px] text-[var(--text-subtle)] hover:text-[var(--accent-ink)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{pick('Repor', 'Reset')}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              {juryRubrics.map((rub, idx) => (
                <div
                  key={rub.id}
                  className="p-2 rounded border space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor:
                      rub.status === 'atendido' ? 'var(--ok-ink)' : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      aria-label={pick(`Critério ${idx + 1} da rubrica`, `Rubric criterion ${idx + 1}`)}
                      value={rub.criterion}
                      onChange={(e) =>
                        updateRubrics((list) =>
                          list.map((r) => (r.id === rub.id ? { ...r, criterion: e.target.value } : r))
                        )
                      }
                      className="flex-1 min-w-0 px-1.5 py-0.5 rounded border text-[11px] font-medium"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                    />
                    <button
                      type="button"
                      aria-label={pick(`Remover critério ${idx + 1}`, `Remove criterion ${idx + 1}`)}
                      onClick={() => updateRubrics((list) => list.filter((r) => r.id !== rub.id))}
                      className="p-0.5 text-[var(--danger-ink)] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      aria-label={pick(`Peso do critério ${idx + 1}`, `Criterion ${idx + 1} weight`)}
                      value={rub.weightLabel || ''}
                      onChange={(e) =>
                        updateRubrics((list) =>
                          list.map((r) =>
                            r.id === rub.id ? { ...r, weightLabel: e.target.value } : r
                          )
                        )
                      }
                      placeholder={pick('Peso (ex: 20%)', 'Weight (e.g. 20%)')}
                      className="w-20 px-1.5 py-0.5 rounded border text-center text-[10.5px] font-code"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                    />
                    <select
                      aria-label={pick(`Estado do critério ${idx + 1}`, `Criterion ${idx + 1} status`)}
                      value={rub.status}
                      onChange={(e) =>
                        updateRubrics((list) =>
                          list.map((r) =>
                            r.id === rub.id
                              ? { ...r, status: e.target.value as JuryRubricStatus }
                              : r
                          )
                        )
                      }
                      className="flex-1 px-1.5 py-0.5 rounded border text-[10.5px]"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value="pendente">{pick('Pendente', 'Pending')}</option>
                      <option value="parcial">{pick('Parcial', 'Partial')}</option>
                      <option value="atendido">{pick('Atendido', 'Met')}</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    aria-label={pick(`Evidência ou nota do critério ${idx + 1}`, `Criterion ${idx + 1} evidence or note`)}
                    value={rub.notes}
                    onChange={(e) =>
                      updateRubrics((list) =>
                        list.map((r) => (r.id === rub.id ? { ...r, notes: e.target.value } : r))
                      )
                    }
                    placeholder={pick('Onde está demonstrado / nota de defesa…', 'Where demonstrated / defense note…')}
                    className="w-full px-1.5 py-0.5 rounded border text-[10.5px]"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={newRubricName}
                onChange={(e) => setNewRubricName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newRubricName.trim()) {
                    e.preventDefault();
                    updateRubrics((list) => [
                      ...list,
                      {
                        id: `rub-${Date.now()}`,
                        criterion: newRubricName.trim(),
                        weightLabel: '10%',
                        status: 'pendente',
                        notes: '',
                      },
                    ]);
                    setNewRubricName('');
                  }
                }}
                placeholder={pick('Novo critério da instituição…', 'New institutional criterion…')}
                className="flex-1 px-2 py-1 rounded border text-[11px]"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              />
              <button
                type="button"
                aria-label={pick('Adicionar critério à rubrica', 'Add rubric criterion')}
                onClick={() => {
                  if (!newRubricName.trim()) return;
                  updateRubrics((list) => [
                    ...list,
                    {
                      id: `rub-${Date.now()}`,
                      criterion: newRubricName.trim(),
                      weightLabel: '10%',
                      status: 'pendente',
                      notes: '',
                    },
                  ]);
                  setNewRubricName('');
                }}
                className="px-2 py-1 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                <Plus className="w-3 h-3" />
                <span>{pick('Critério', 'Criterion')}</span>
              </button>
            </div>
          </div>

          <AiSuggestCard
            title={currentTitle}
            modeLabel={(() => {
              const found = DEFAULT_WORK_MODES.find((m) => m.id === config.mode);
              return found ? getLocalizedWorkMode(uiLocale, found.id, found).name : config.mode;
            })()}
            objective={config.compass.generalObjective}
            excerptText={docHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
            fullText={docHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
            compactActionOnly="jury-questions"
            headingLabel={pick('Arguição IA (Opcional)', 'Optional AI Defense Drill')}
          />

          <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-[var(--accent-ink)]" />
            <span>{pick('Simulador de Banca de Arguição (baseado no seu desenho e manuscrito)', 'Defense Committee Simulator (based on your design and draft)')}</span>
          </div>
          {juryQuestions.map((q) => (
            <div
              key={q.id}
              className="p-3 rounded-lg border space-y-1.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="font-semibold text-[var(--accent-ink)]">“{q.question}”</div>
              <div className="text-[11px] text-[var(--text-muted)]">
                <strong>{pick('Por que o júri pergunta:', 'Why the committee asks:')}</strong> {q.whyAsked}
              </div>
              <div className="text-[11px]">
                <strong>{pick('Como defender:', 'How to defend:')}</strong> {q.howToDefend}
              </div>
              <div className="text-[10px] text-[var(--text-subtle)]">
                <SourceTag src={q.sourceRef} prefix={pick('Fonte: ', 'Source: ')} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
