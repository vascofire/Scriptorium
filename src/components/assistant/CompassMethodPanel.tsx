import React, { useState } from 'react';
import { Compass, Plus, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { DEFAULT_METHODOLOGIES, DEFAULT_WORK_MODES } from '../../data/academicCatalog';
import type {
  InstitutionProfile,
  MethodologyId,
  ProjectConfig,
  WorkModeId,
} from '../../types/editor';
import {
  buildAcademicSkeletonHtml,
  evaluateCompassDrift,
  recommendMethodologyFromAnswers,
  type MethodTwentyQAnswers,
} from '../../utils/academicEngine';
import { SourceTag } from '../SourceTag';

interface CompassMethodPanelProps {
  config: ProjectConfig;
  activeProfile: InstitutionProfile;
  currentTitle: string;
  headings: string[];
  paragraphs: string[];
  onChangeConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onApplySkeletonHtml: (title: string, html: string) => void;
}

export const CompassMethodPanel: React.FC<CompassMethodPanelProps> = ({
  config,
  activeProfile,
  currentTitle,
  headings,
  paragraphs,
  onChangeConfig,
  onApplySkeletonHtml,
}) => {
  const [newObjText, setNewObjText] = useState('');
  const [mAnswers, setMAnswers] = useState<MethodTwentyQAnswers>({});
  const [showMethodRouter, setShowMethodRouter] = useState(false);

  const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === config.mode) || DEFAULT_WORK_MODES[0];
  const methodDef =
    DEFAULT_METHODOLOGIES.find((m) => m.id === config.methodology) || DEFAULT_METHODOLOGIES[0];
  const drift = evaluateCompassDrift(config.compass, headings, paragraphs, '', config.mode);
  const rec = recommendMethodologyFromAnswers(mAnswers);

  const addObjective = () => {
    const txt = newObjText.trim();
    if (!txt) return;
    onChangeConfig((prev) => ({
      ...prev,
      compass: {
        ...prev.compass,
        specificObjectives: [
          ...prev.compass.specificObjectives,
          { id: `obj-${Date.now()}`, text: txt },
        ],
      },
    }));
    setNewObjText('');
  };

  const handleGenerateSkeleton = () => {
    const title = currentTitle || `${modeDef.name}: Investigação`;
    const html = buildAcademicSkeletonHtml({
      title,
      modeId: config.mode,
      methodologyId: config.methodology,
      compass: config.compass,
    });
    onApplySkeletonHtml(title, html);
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Mode & Methodology Selector */}
      <div
        className="p-3 rounded-lg border space-y-2.5"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center justify-between">
          <span className="font-semibold flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
            Modo de Trabalho & Desenho Científico
          </span>
          <span className="text-[11px] font-medium text-[var(--accent-ink)]">
            Alinhamento {drift.overallScore}%
          </span>
        </div>

        <div>
          <label className="block text-[11px] text-[var(--text-subtle)] mb-1">
            Género / Modo do Documento
          </label>
          <select
            value={config.mode}
            onChange={(e) => {
              const nextMode = e.target.value as WorkModeId;
              const def = DEFAULT_WORK_MODES.find((m) => m.id === nextMode);
              onChangeConfig((prev) => ({
                ...prev,
                mode: nextMode,
                profileId: def?.defaultProfileId || prev.profileId,
              }));
            }}
            className="w-full p-1.5 rounded border text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            {DEFAULT_WORK_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-[var(--text-muted)] mt-1">{modeDef.description}</p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] text-[var(--text-subtle)]">
              Metodologia ({methodDef.reportingGuidelineName})
            </label>
            <button
              type="button"
              onClick={() => setShowMethodRouter((v) => !v)}
              className="text-[11px] text-[var(--accent-ink)] hover:underline cursor-pointer"
            >
              {showMethodRouter ? 'Fechar guia' : 'Ajudar a escolher'}
            </button>
          </div>
          <select
            value={config.methodology}
            onChange={(e) =>
              onChangeConfig((prev) => ({
                ...prev,
                methodology: e.target.value as MethodologyId,
              }))
            }
            className="w-full p-1.5 rounded border text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            {DEFAULT_METHODOLOGIES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-[var(--text-muted)] mt-1">
            {methodDef.summary}{' '}
            <span className="text-[10px] text-[var(--text-subtle)]">
              (<SourceTag src={methodDef.sourceRef} />)
            </span>
          </p>
        </div>

        {showMethodRouter && (
          <div
            className="p-2.5 rounded border space-y-2"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
          >
            <div className="font-semibold text-[11px]">Roteador Rápido de Metodologia</div>
            <div className="space-y-1.5">
              <div>
                <div className="text-[11px] mb-1">Finalidade principal:</div>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ['medir', 'Medir / Testar'],
                      ['compreender', 'Compreender'],
                      ['construir', 'Construir artefacto'],
                      ['sintetizar', 'Revisar literatura'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setMAnswers((a) => ({ ...a, goalType: val }))}
                      className="px-2 py-0.5 rounded border text-[11px] cursor-pointer"
                      style={{
                        backgroundColor:
                          mAnswers.goalType === val ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                        color: mAnswers.goalType === val ? '#FFFFFF' : 'var(--text-ink)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mAnswers.hasIntervention === 'sim'}
                    onChange={(e) =>
                      setMAnswers((a) => ({
                        ...a,
                        hasIntervention: e.target.checked ? 'sim' : 'nao',
                      }))
                    }
                  />
                  Há intervenção controlada
                </label>
                <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mAnswers.boundedCase === 'sim'}
                    onChange={(e) =>
                      setMAnswers((a) => ({
                        ...a,
                        boundedCase: e.target.checked ? 'sim' : 'nao',
                      }))
                    }
                  />
                  Caso delimitado único/múltiplo
                </label>
              </div>
              <div className="p-2 rounded bg-[var(--bg-elevated)] text-[11px]">
                <strong>Recomendação:</strong> {rec.rationale}
                <button
                  type="button"
                  onClick={() => {
                    onChangeConfig((prev) => ({ ...prev, methodology: rec.methodologyId }));
                    setShowMethodRouter(false);
                  }}
                  className="ml-2 text-[var(--accent-ink)] font-semibold hover:underline cursor-pointer"
                >
                  Aplicar
                </button>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleGenerateSkeleton}
          className="w-full py-2 px-3 rounded font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
          style={{ backgroundColor: 'var(--accent-ink)' }}
        >
          <Wand2 className="w-3.5 h-3.5" />
          Gerar Esqueleto Guiado ({modeDef.shortName} · {activeProfile.shortName})
        </button>
      </div>

      {/* Bússola de Objetivos (Anti-Drift) */}
      <div
        className="p-3 rounded-lg border space-y-2.5"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="font-semibold flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
          Bússola de Investigação (Anti-Desvio)
        </div>

        <div>
          <label className="block text-[11px] font-medium mb-0.5">Problema de Investigação</label>
          <textarea
            rows={2}
            value={config.compass.problem}
            onChange={(e) =>
              onChangeConfig((p) => ({
                ...p,
                compass: { ...p.compass, problem: e.target.value },
              }))
            }
            placeholder="Qual lacuna ou tensão empírica motiva o trabalho?"
            className="w-full p-1.5 rounded border text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium mb-0.5">Pergunta de Partida</label>
          <input
            type="text"
            value={config.compass.researchQuestion}
            onChange={(e) =>
              onChangeConfig((p) => ({
                ...p,
                compass: { ...p.compass, researchQuestion: e.target.value },
              }))
            }
            placeholder="Em que medida...?"
            className="w-full p-1.5 rounded border text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium mb-0.5">Objetivo Geral</label>
          <input
            type="text"
            value={config.compass.generalObjective}
            onChange={(e) =>
              onChangeConfig((p) => ({
                ...p,
                compass: { ...p.compass, generalObjective: e.target.value },
              }))
            }
            placeholder="Analisar / Avaliar / Propor..."
            className="w-full p-1.5 rounded border text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium mb-1">
            Objetivos Específicos ({drift.alignedObjectivesCount}/{drift.totalObjectivesCount} cobertos no texto)
          </label>
          <div className="space-y-1.5 mb-2">
            {config.compass.specificObjectives.map((obj, idx) => {
              const cov = drift.objectiveCoverage.find((c) => c.id === obj.id);
              return (
                <div
                  key={obj.id}
                  className="p-2 rounded border flex items-start justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: cov?.coveredInBody
                      ? 'var(--ok-ink)'
                      : 'var(--border-hairline)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium">
                      OE{idx + 1}. {obj.text}
                    </div>
                    <div className="text-[10px] text-[var(--text-subtle)]">
                      {cov?.coveredInBody ? 'Coberto no corpo do texto' : 'Ainda sem evidência no texto'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((p) => ({
                        ...p,
                        compass: {
                          ...p.compass,
                          specificObjectives: p.compass.specificObjectives.filter(
                            (o) => o.id !== obj.id
                          ),
                        },
                      }))
                    }
                    className="p-0.5 text-[var(--danger-ink)] cursor-pointer shrink-0"
                    title="Remover objetivo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={newObjText}
              onChange={(e) => setNewObjText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addObjective();
                }
              }}
              placeholder="Adicionar objetivo específico…"
              className="flex-1 p-1.5 rounded border text-xs"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            />
            <button
              type="button"
              onClick={addObjective}
              className="px-2.5 py-1.5 rounded border cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              title="Adicionar"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
