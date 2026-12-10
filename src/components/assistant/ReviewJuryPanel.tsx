import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  GraduationCap,
  Link2,
  ListChecks,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { DEFAULT_METHODOLOGIES, REPORTING_CHECKLISTS } from '../../data/academicCatalog';
import type {
  ChecklistLinkStatus,
  ChecklistSectionLinkMap,
  CslReference,
  InstitutionProfile,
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
  formatChecklistSubmissionCsv,
  formatChecklistSubmissionMarkdown,
  generateReverseOutline,
  resolveDefaultChecklistForMethodology,
} from '../../utils/academicEngine';
import { svgToDataUrl } from '../../utils/svgUtil';
import { SourceTag } from '../SourceTag';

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
}

const STATUS_BADGE: Record<
  ChecklistLinkStatus,
  { label: string; color: string; bg: string }
> = {
  reportado: {
    label: 'Reportado',
    color: '#065F46',
    bg: '#D1FAE5',
  },
  auto_sugerido: {
    label: 'Detetado no texto',
    color: '#1E40AF',
    bg: '#DBEAFE',
  },
  marcado_sem_vinculo: {
    label: 'Confirmado s/ secção',
    color: '#92400E',
    bg: '#FEF3C7',
  },
  pendente: {
    label: 'Pendente',
    color: 'var(--text-subtle)',
    bg: 'var(--bg-canvas)',
  },
};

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
}) => {
  const [sub, setSub] = useState<'normas' | 'equator' | 'amarracao' | 'banca'>('normas');
  const recommendedPreset = useMemo(
    () => resolveDefaultChecklistForMethodology(config.methodology),
    [config.methodology]
  );
  const [selectedChecklistId, setSelectedChecklistId] = useState<string>(recommendedPreset.id);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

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

  const methodDef =
    DEFAULT_METHODOLOGIES.find((m) => m.id === config.methodology) || DEFAULT_METHODOLOGIES[0];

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

  const matrixRows = useMemo(
    () => evaluateAlignmentMatrix(config.compass, outline, docHtml),
    [config.compass, outline, docHtml]
  );

  const reverseOutline = useMemo(() => generateReverseOutline(docHtml), [docHtml]);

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
      'Fluxograma de seleção de estudos (PRISMA 2020)',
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
        aria-label="Ferramentas da Banca"
      >
        {(
          [
            ['normas', `Normas (${normAudit.length})`],
            [
              'equator',
              `${checklistEval.preset.shortName.split(' ')[0]} (${checklistEval.reportedCount}/${checklistEval.totalCount})`,
            ],
            ['amarracao', 'Amarração & Esboço'],
            ['banca', `Banca (${juryQuestions.length})`],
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
        <div className="space-y-2">
          <div className="text-[11px] text-[var(--text-muted)]">
            Auditoria ativa: <strong>{activeProfile.shortName}</strong> ·{' '}
            {config.orthography === 'ao90' ? 'AO90 (ação)' : 'Pré-AO90 (acção)'}
          </div>
          {normAudit.length === 0 ? (
            <div className="p-3 rounded border bg-emerald-50 border-emerald-200 text-emerald-900">
              Sem inconformidades formais detetadas para o perfil {activeProfile.shortName}.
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
                  Fonte: {item.ruleCitation}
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
                  <span>Checklist de Relato Vivo</span>
                </div>
                <span className="font-code text-[10.5px] font-semibold text-[var(--accent-ink)]">
                  {checklistEval.reportedCount}/{checklistEval.totalCount} ligados
                </span>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reportingChecklistSelect"
                  className="text-[10.5px] text-[var(--text-subtle)] block"
                >
                  Diretriz científica (JARS / EQUATOR) · Metodologia: {methodDef.name}
                </label>
                <select
                  id="reportingChecklistSelect"
                  aria-label="Selecionar checklist de relato científico"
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
                      {preset.id === recommendedPreset.id ? ' (Recomendado)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                {activeChecklistPreset.description}
              </p>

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
                    <strong>{checklistEval.checkedCount}</strong> de{' '}
                    <strong>{checklistEval.totalCount}</strong> confirmados ({checklistEval.completionPct}
                    %)
                  </span>
                  <button
                    type="button"
                    onClick={handleAutoLinkSections}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer"
                    title="Associar automaticamente cada critério à respetiva secção detetada no texto"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    <span>Auto-vincular secções</span>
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
                const badge = STATUS_BADGE[item.status];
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
                          <span>Onde é reportado:</span>
                        </label>
                        {item.linkedOutlineIndexInParent !== null && (
                          <button
                            type="button"
                            onClick={() => onJumpToOutlineIndex(item.linkedOutlineIndexInParent!)}
                            className="text-[10.5px] font-semibold text-[var(--accent-ink)] hover:underline inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                            title={`Saltar para a secção "${item.linkedHeadingText}" no documento`}
                          >
                            <span>Ir para secção</span>
                            <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      <select
                        id={`link-${item.itemId}`}
                        aria-label={`Onde é reportado ${item.code}`}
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
                            ? `Auto-detetado: ${item.linkedHeadingText}`
                            : '— Por associar a secção do texto —'}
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
                          Evidência: “{item.evidenceSnippet}”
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
                Exportar para submissão ({activeChecklistPreset.shortName})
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
                      <span>Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copiar Tabela (.MD)</span>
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
                  <span>Transferir .CSV</span>
                </button>
              </div>
            </div>

            <div className="text-[10px] text-[var(--text-subtle)]">
              <SourceTag src={activeChecklistPreset.sourceRef} />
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
              Gerador de Fluxograma PRISMA 2020
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {(
                [
                  ['identified', 'Identificados'],
                  ['duplicatesRemoved', 'Duplicados rem.'],
                  ['screened', 'Triados'],
                  ['excludedScreening', 'Excl. triagem'],
                  ['fullTextAssessed', 'Texto completo'],
                  ['excludedFullText', 'Excl. texto comp.'],
                  ['included', 'Incluídos finais'],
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
              Inserir Diagrama PRISMA SVG no Documento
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
              Matriz de Amarração (Objetivos → Texto)
            </div>
            {matrixRows.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                Defina objetivos específicos no separador Planejar para verificar a amarração automática.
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
            className="p-2.5 rounded-lg border space-y-1.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="font-semibold">Esboço Reverso (Mapa Parágrafo a Parágrafo)</div>
            <div className="space-y-1 max-h-56 overflow-y-auto">
              {reverseOutline.map((row) => (
                <button
                  key={row.paragraphIndex}
                  type="button"
                  onClick={() => onJumpToParagraph(row.paragraphIndex - 1)}
                  className="w-full text-left p-2 rounded border hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center justify-between text-[10.5px] font-semibold text-[var(--accent-ink)]">
                    <span>
                      ¶{row.paragraphIndex} · {row.sectionTitle}
                    </span>
                    <span>
                      {row.roleGuess} · {row.wordCount}p
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                    {row.summarySentence}
                  </div>
                  {row.balanceNote && (
                    <div className="text-[10px] text-amber-700 mt-0.5">{row.balanceNote}</div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {sub === 'banca' && (
        <div className="space-y-2">
          <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-[var(--accent-ink)]" />
            <span>Simulador de Banca de Arguição (baseado no seu desenho e manuscrito)</span>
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
                <strong>Por que o júri pergunta:</strong> {q.whyAsked}
              </div>
              <div className="text-[11px]">
                <strong>Como defender:</strong> {q.howToDefend}
              </div>
              <div className="text-[10px] text-[var(--text-subtle)]">
                <SourceTag src={q.sourceRef} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
