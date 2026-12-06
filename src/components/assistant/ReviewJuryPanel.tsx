import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  GitBranch,
  GraduationCap,
  ListChecks,
  ShieldAlert,
} from 'lucide-react';
import { DEFAULT_METHODOLOGIES } from '../../data/academicCatalog';
import type {
  CslReference,
  InstitutionProfile,
  OutlineNode,
  ProjectConfig,
  WritingAnalysisReport,
} from '../../types/editor';
import {
  auditNormCompliance,
  buildContextualJuryQuestions,
  buildPrismaSvg,
  evaluateAlignmentMatrix,
  generateReverseOutline,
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
  onToggleCheck: (id: string) => void;
  onJumpToParagraph: (paragraphIndex: number) => void;
  onInsertPrismaDiagram: (caption: string, svgDataUrl: string) => void;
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
  onToggleCheck,
  onJumpToParagraph,
  onInsertPrismaDiagram,
}) => {
  const [sub, setSub] = useState<'normas' | 'equator' | 'amarracao' | 'banca'>('normas');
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

  const handleInsertPrisma = () => {
    const svg = buildPrismaSvg(prismaCounts);
    onInsertPrismaDiagram(
      'Figura 1 — Fluxograma de seleção de estudos (PRISMA 2020)',
      svgToDataUrl(svg)
    );
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap gap-1 border-b pb-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
        {(
          [
            ['normas', `Normas (${normAudit.length})`],
            ['equator', `${methodDef.reportingGuidelineName.split(' ')[0]}`],
            ['amarracao', 'Amarração & Esboço'],
            ['banca', `Banca (${juryQuestions.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSub(id)}
            className="px-2 py-1 rounded font-medium cursor-pointer"
            style={{
              backgroundColor: sub === id ? 'var(--accent-soft)' : 'transparent',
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
          <div className="p-2.5 rounded-lg border space-y-2" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}>
            <div className="font-semibold flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              Checklist {methodDef.reportingGuidelineName}
            </div>
            <div className="space-y-1.5">
              {methodDef.checklistItems.map((item) => (
                <label key={item.id} className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!checkedIds[item.id]}
                    onChange={() => onToggleCheck(item.id)}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="text-[var(--accent-ink)]">[{item.sectionHint}]</strong>{' '}
                    {item.label}
                  </span>
                </label>
              ))}
            </div>
            <div className="text-[10px] text-[var(--text-subtle)]"><SourceTag src={methodDef.sourceRef} /></div>
          </div>

          {/* PRISMA 2020 Flow Diagram Builder */}
          <div className="p-2.5 rounded-lg border space-y-2" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}>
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
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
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
          <div className="p-2.5 rounded-lg border space-y-2" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}>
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
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>OE{idx + 1}: {row.linkedSection}</span>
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
                    <div className="text-[10px] text-[var(--text-subtle)] mt-0.5">{row.evidenceHint}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-2.5 rounded-lg border space-y-1.5" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}>
            <div className="font-semibold">Esboço Reverso (Mapa Parágrafo a Parágrafo)</div>
            <div className="space-y-1 max-h-56 overflow-y-auto">
              {reverseOutline.map((row) => (
                <button
                  key={row.paragraphIndex}
                  type="button"
                  onClick={() => onJumpToParagraph(row.paragraphIndex - 1)}
                  className="w-full text-left p-2 rounded border hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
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
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="font-semibold text-[var(--accent-ink)]">“{q.question}”</div>
              <div className="text-[11px] text-[var(--text-muted)]">
                <strong>Por que o júri pergunta:</strong> {q.whyAsked}
              </div>
              <div className="text-[11px]">
                <strong>Como defender:</strong> {q.howToDefend}
              </div>
              <div className="text-[10px] text-[var(--text-subtle)]"><SourceTag src={q.sourceRef} /></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
