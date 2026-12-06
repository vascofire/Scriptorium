import React, { useMemo, useState } from 'react';
import { LineChart, Plus, Trash2, X } from 'lucide-react';
import type { ChartBuilderSpec } from '../types/editor';
import { createDefaultChartSpec, renderChartSpecToSvg } from '../utils/chartSvg';
import { svgToDataUrl } from '../utils/svgUtil';

interface ChartBuilderModalProps {
  open: boolean;
  initialSpec: ChartBuilderSpec | null;
  onClose: () => void;
  onInsert: (spec: ChartBuilderSpec, svgDataUrl: string) => void;
}

export const ChartBuilderModal: React.FC<ChartBuilderModalProps> = ({
  open,
  initialSpec,
  onClose,
  onInsert,
}) => {
  const [spec, setSpec] = useState<ChartBuilderSpec>(() =>
    initialSpec ? initialSpec : createDefaultChartSpec('cartesian')
  );
  const [activeTab, setActiveTab] = useState<'dados' | 'eixos' | 'legenda'>('dados');

  React.useEffect(() => {
    if (open) {
      setSpec(initialSpec ? initialSpec : createDefaultChartSpec('cartesian'));
      setActiveTab('dados');
    }
  }, [open, initialSpec]);

  const rendered = useMemo(() => renderChartSpecToSvg(spec), [spec]);
  const svgDataUrl = useMemo(() => svgToDataUrl(rendered.svg), [rendered.svg]);

  if (!open) return null;

  const switchKind = (kind: 'cartesian' | 'number-line') => {
    setSpec((prev) => ({
      ...createDefaultChartSpec(kind),
      title: prev.title || (kind === 'cartesian' ? 'Plano Cartesiano' : 'Eixo Numérico'),
      sourceNote: prev.sourceNote,
      themeStyle: prev.themeStyle,
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Construtor de Gráficos e Eixo Numérico"
    >
      <div
        className="w-full max-w-4xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2">
            <LineChart className="w-4 h-4 text-[var(--accent-ink)]" />
            <h2 className="font-editorial-display text-base font-semibold">
              Construtor de Gráficos Cartesianos & Eixo Numérico
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar construtor de gráficos"
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Controls Column */}
          <div
            className="lg:col-span-5 p-4 border-b lg:border-b-0 lg:border-r overflow-y-auto space-y-3 text-xs"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {/* Kind Switch */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => switchKind('cartesian')}
                className="py-1.5 px-2 rounded border font-medium cursor-pointer"
                style={{
                  backgroundColor:
                    spec.kind === 'cartesian' ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                  borderColor:
                    spec.kind === 'cartesian' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  color: spec.kind === 'cartesian' ? '#FFFFFF' : 'var(--text-ink)',
                }}
              >
                Plano Cartesiano (x, y)
              </button>
              <button
                type="button"
                onClick={() => switchKind('number-line')}
                className="py-1.5 px-2 rounded border font-medium cursor-pointer"
                style={{
                  backgroundColor:
                    spec.kind === 'number-line' ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                  borderColor:
                    spec.kind === 'number-line' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  color: spec.kind === 'number-line' ? '#FFFFFF' : 'var(--text-ink)',
                }}
              >
                Eixo / Reta Numérica
              </button>
            </div>

            {/* Sub-tabs */}
            <div className="flex border-b" style={{ borderColor: 'var(--border-hairline)' }}>
              {(
                [
                  ['dados', spec.kind === 'cartesian' ? 'Curvas & Pontos' : 'Intervalos & Marcas'],
                  ['eixos', 'Eixos & Grelha'],
                  ['legenda', 'Legenda & Estilo'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className="px-3 py-1.5 text-xs font-medium border-b-2 cursor-pointer"
                  style={{
                    borderColor: activeTab === id ? 'var(--accent-ink)' : 'transparent',
                    color: activeTab === id ? 'var(--accent-ink)' : 'var(--text-muted)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 'dados' && spec.kind === 'cartesian' && (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">Funções y = f(x)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpec((s) => ({
                          ...s,
                          functions: [
                            ...s.functions,
                            {
                              id: `fn-${Date.now()}`,
                              expression: 'sin(x)',
                              label: 'h(x) = sin(x)',
                              color: '#047857',
                              strokeWidth: 2,
                            },
                          ],
                        }))
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline"
                    >
                      <Plus className="w-3 h-3" /> Adicionar curva
                    </button>
                  </div>
                  <div className="space-y-2">
                    {spec.functions.map((fn, idx) => (
                      <div
                        key={fn.id}
                        className="p-2 rounded border space-y-1.5"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={fn.color}
                            onChange={(e) => {
                              const next = [...spec.functions];
                              next[idx] = { ...fn, color: e.target.value };
                              setSpec({ ...spec, functions: next });
                            }}
                            className="w-6 h-6 rounded border-0 cursor-pointer"
                            title="Cor da curva"
                          />
                          <input
                            type="text"
                            value={fn.expression}
                            onChange={(e) => {
                              const next = [...spec.functions];
                              next[idx] = { ...fn, expression: e.target.value };
                              setSpec({ ...spec, functions: next });
                            }}
                            placeholder="ex: 0.5*x^2 - 1"
                            className="flex-1 px-2 py-1 rounded border font-code text-xs"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setSpec({
                                ...spec,
                                functions: spec.functions.filter((_, i) => i !== idx),
                              })
                            }
                            className="p-1 text-[var(--danger-ink)] cursor-pointer"
                            title="Remover função"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={fn.label}
                            onChange={(e) => {
                              const next = [...spec.functions];
                              next[idx] = { ...fn, label: e.target.value };
                              setSpec({ ...spec, functions: next });
                            }}
                            placeholder="Etiqueta na legenda"
                            className="flex-1 px-2 py-1 rounded border text-[11px]"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                            }}
                          />
                          <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!fn.dashed}
                              onChange={(e) => {
                                const next = [...spec.functions];
                                next[idx] = { ...fn, dashed: e.target.checked };
                                setSpec({ ...spec, functions: next });
                              }}
                            />
                            Tracejada
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">Pontos Marcados (x, y)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpec((s) => ({
                          ...s,
                          points: [
                            ...s.points,
                            {
                              id: `pt-${Date.now()}`,
                              x: 0,
                              y: 0,
                              label: 'O(0,0)',
                              filled: true,
                              color: '#0F172A',
                            },
                          ],
                        }))
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline"
                    >
                      <Plus className="w-3 h-3" /> Adicionar ponto
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {spec.points.map((pt, idx) => (
                      <div
                        key={pt.id}
                        className="flex items-center gap-1.5 p-1.5 rounded border"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <input
                          type="number"
                          step="0.5"
                          value={pt.x}
                          onChange={(e) => {
                            const next = [...spec.points];
                            next[idx] = { ...pt, x: Number(e.target.value) };
                            setSpec({ ...spec, points: next });
                          }}
                          className="w-14 px-1.5 py-1 rounded border text-xs"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <input
                          type="number"
                          step="0.5"
                          value={pt.y}
                          onChange={(e) => {
                            const next = [...spec.points];
                            next[idx] = { ...pt, y: Number(e.target.value) };
                            setSpec({ ...spec, points: next });
                          }}
                          className="w-14 px-1.5 py-1 rounded border text-xs"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <input
                          type="text"
                          value={pt.label}
                          onChange={(e) => {
                            const next = [...spec.points];
                            next[idx] = { ...pt, label: e.target.value };
                            setSpec({ ...spec, points: next });
                          }}
                          placeholder="Rótulo"
                          className="flex-1 px-1.5 py-1 rounded border text-xs"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSpec({
                              ...spec,
                              points: spec.points.filter((_, i) => i !== idx),
                            })
                          }
                          className="p-1 text-[var(--danger-ink)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'dados' && spec.kind === 'number-line' && (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">Intervalos (Aberto/Fechado/Semirreta)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpec((s) => ({
                          ...s,
                          numberLineIntervals: [
                            ...s.numberLineIntervals,
                            {
                              id: `iv-${Date.now()}`,
                              from: 0,
                              to: 4,
                              leftInclusive: true,
                              rightInclusive: false,
                              color: '#047857',
                              label: '[0, 4)',
                            },
                          ],
                        }))
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline"
                    >
                      <Plus className="w-3 h-3" /> Intervalo
                    </button>
                  </div>
                  {spec.numberLineIntervals.map((iv, idx) => (
                    <div
                      key={iv.id}
                      className="p-2 rounded border space-y-1.5 mb-2"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          value={iv.from}
                          onChange={(e) => {
                            const next = [...spec.numberLineIntervals];
                            next[idx] = { ...iv, from: Number(e.target.value) };
                            setSpec({ ...spec, numberLineIntervals: next });
                          }}
                          className="w-14 px-1.5 py-1 rounded border text-xs"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <span>até</span>
                        <input
                          type="number"
                          value={iv.to}
                          onChange={(e) => {
                            const next = [...spec.numberLineIntervals];
                            next[idx] = { ...iv, to: Number(e.target.value) };
                            setSpec({ ...spec, numberLineIntervals: next });
                          }}
                          className="w-14 px-1.5 py-1 rounded border text-xs"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <input
                          type="text"
                          value={iv.label}
                          onChange={(e) => {
                            const next = [...spec.numberLineIntervals];
                            next[idx] = { ...iv, label: e.target.value };
                            setSpec({ ...spec, numberLineIntervals: next });
                          }}
                          className="flex-1 px-1.5 py-1 rounded border text-xs"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSpec({
                              ...spec,
                              numberLineIntervals: spec.numberLineIntervals.filter((_, i) => i !== idx),
                            })
                          }
                          className="p-1 text-[var(--danger-ink)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-3 text-[11px]">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={iv.leftInclusive}
                            onChange={(e) => {
                              const next = [...spec.numberLineIntervals];
                              next[idx] = { ...iv, leftInclusive: e.target.checked };
                              setSpec({ ...spec, numberLineIntervals: next });
                            }}
                          />
                          Esq. fechado ●
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={iv.rightInclusive}
                            onChange={(e) => {
                              const next = [...spec.numberLineIntervals];
                              next[idx] = { ...iv, rightInclusive: e.target.checked };
                              setSpec({ ...spec, numberLineIntervals: next });
                            }}
                          />
                          Dir. fechado ●
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!iv.rightRay}
                            onChange={(e) => {
                              const next = [...spec.numberLineIntervals];
                              next[idx] = { ...iv, rightRay: e.target.checked };
                              setSpec({ ...spec, numberLineIntervals: next });
                            }}
                          />
                          Semirreta +∞
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">Marcadores Pontuais</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpec((s) => ({
                          ...s,
                          numberLineMarkers: [
                            ...s.numberLineMarkers,
                            { id: `mk-${Date.now()}`, value: 1, label: 'x = 1', kind: 'open-dot', color: '#B45309' },
                          ],
                        }))
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline"
                    >
                      <Plus className="w-3 h-3" /> Marcador
                    </button>
                  </div>
                  {spec.numberLineMarkers.map((mk, idx) => (
                    <div key={mk.id} className="flex items-center gap-1.5 mb-1.5">
                      <input
                        type="number"
                        step="0.5"
                        value={mk.value}
                        onChange={(e) => {
                          const next = [...spec.numberLineMarkers];
                          next[idx] = { ...mk, value: Number(e.target.value) };
                          setSpec({ ...spec, numberLineMarkers: next });
                        }}
                        className="w-16 px-1.5 py-1 rounded border text-xs"
                        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                      />
                      <select
                        value={mk.kind}
                        onChange={(e) => {
                          const next = [...spec.numberLineMarkers];
                          next[idx] = { ...mk, kind: e.target.value as any };
                          setSpec({ ...spec, numberLineMarkers: next });
                        }}
                        className="px-1.5 py-1 rounded border text-xs"
                        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                      >
                        <option value="closed-dot">Bola fechada ●</option>
                        <option value="open-dot">Bola aberta ○</option>
                      </select>
                      <input
                        type="text"
                        value={mk.label}
                        onChange={(e) => {
                          const next = [...spec.numberLineMarkers];
                          next[idx] = { ...mk, label: e.target.value };
                          setSpec({ ...spec, numberLineMarkers: next });
                        }}
                        className="flex-1 px-1.5 py-1 rounded border text-xs"
                        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSpec({
                            ...spec,
                            numberLineMarkers: spec.numberLineMarkers.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1 text-[var(--danger-ink)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'eixos' && (
              <div className="space-y-2.5">
                {spec.kind === 'cartesian' ? (
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block mb-1">X Mín</label>
                        <input type="number" value={spec.xMin} onChange={(e) => setSpec({ ...spec, xMin: Number(e.target.value) })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                      </div>
                      <div>
                        <label className="block mb-1">X Máx</label>
                        <input type="number" value={spec.xMax} onChange={(e) => setSpec({ ...spec, xMax: Number(e.target.value) })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                      </div>
                      <div>
                        <label className="block mb-1">Passo X</label>
                        <input type="number" step="0.5" min="0.1" value={spec.xStep} onChange={(e) => setSpec({ ...spec, xStep: Number(e.target.value) || 1 })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block mb-1">Y Mín</label>
                        <input type="number" value={spec.yMin} onChange={(e) => setSpec({ ...spec, yMin: Number(e.target.value) })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                      </div>
                      <div>
                        <label className="block mb-1">Y Máx</label>
                        <input type="number" value={spec.yMax} onChange={(e) => setSpec({ ...spec, yMax: Number(e.target.value) })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                      </div>
                      <div>
                        <label className="block mb-1">Passo Y</label>
                        <input type="number" step="0.5" min="0.1" value={spec.yStep} onChange={(e) => setSpec({ ...spec, yStep: Number(e.target.value) || 1 })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block mb-1">Rótulo Eixo X</label>
                        <input type="text" value={spec.xLabel} onChange={(e) => setSpec({ ...spec, xLabel: e.target.value })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                      </div>
                      <div>
                        <label className="block mb-1">Rótulo Eixo Y</label>
                        <input type="text" value={spec.yLabel} onChange={(e) => setSpec({ ...spec, yLabel: e.target.value })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                      </div>
                    </div>
                    <div className="flex gap-4 pt-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={spec.showGrid} onChange={(e) => setSpec({ ...spec, showGrid: e.target.checked })} />
                        Mostrar grelha
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={spec.showAxisArrows} onChange={(e) => setSpec({ ...spec, showAxisArrows: e.target.checked })} />
                        Setas nos eixos
                      </label>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block mb-1">Mínimo</label>
                      <input type="number" value={spec.numberLineMin} onChange={(e) => setSpec({ ...spec, numberLineMin: Number(e.target.value) })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                    </div>
                    <div>
                      <label className="block mb-1">Máximo</label>
                      <input type="number" value={spec.numberLineMax} onChange={(e) => setSpec({ ...spec, numberLineMax: Number(e.target.value) })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                    </div>
                    <div>
                      <label className="block mb-1">Passo</label>
                      <input type="number" step="0.5" min="0.1" value={spec.numberLineStep} onChange={(e) => setSpec({ ...spec, numberLineStep: Number(e.target.value) || 1 })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                    </div>
                    <div>
                      <label className="block mb-1">Conjunto / Unidade</label>
                      <input type="text" value={spec.numberLineUnitLabel} onChange={(e) => setSpec({ ...spec, numberLineUnitLabel: e.target.value })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'legenda' && (
              <div className="space-y-2.5">
                <div>
                  <label className="block mb-1 font-medium">Título interno da figura</label>
                  <input type="text" value={spec.title} onChange={(e) => setSpec({ ...spec, title: e.target.value })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                </div>
                <div>
                  <label className="block mb-1 font-medium">Legenda normativa (APA/ABNT)</label>
                  <input type="text" value={spec.caption} onChange={(e) => setSpec({ ...spec, caption: e.target.value })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                </div>
                <div>
                  <label className="block mb-1 font-medium">Fonte (ex.: Elaboração própria / Dados INSEE)</label>
                  <input type="text" value={spec.sourceNote} onChange={(e) => setSpec({ ...spec, sourceNote: e.target.value })} className="w-full p-1.5 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                </div>
                <div>
                  <label className="block mb-1 font-medium">Paleta de Impressão</label>
                  <select
                    value={spec.themeStyle}
                    onChange={(e) => setSpec({ ...spec, themeStyle: e.target.value as any })}
                    className="w-full p-1.5 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="editorial-color">Cores Editoriais (Ecrã e Impressão a Cores)</option>
                    <option value="grayscale-print">Preto & Branco Académico (Tracejados P&B)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Live Canvas Preview */}
          <div className="lg:col-span-7 p-5 overflow-y-auto flex flex-col justify-center bg-slate-50 dark:bg-slate-900/40">
            <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm text-center">
              <div className="text-xs font-semibold text-slate-800 mb-2">{spec.caption}</div>
              <img src={svgDataUrl} alt={spec.caption} className="w-full h-auto mx-auto" />
              {spec.sourceNote && (
                <div className="text-[11px] text-slate-500 mt-2">Fonte: {spec.sourceNote}</div>
              )}
            </div>
            {rendered.errors.length > 0 && (
              <div className="mt-2 p-2 rounded border border-red-300 bg-red-50 text-red-800 text-xs">
                {rendered.errors.map((e, i) => (
                  <div key={i}>{e}</div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          className="px-5 py-3 border-t flex justify-end gap-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border text-xs cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onInsert(spec, svgDataUrl)}
            className="px-4 py-1.5 rounded text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            {initialSpec ? 'Atualizar Gráfico' : 'Inserir como Figura Re-editável'}
          </button>
        </div>
      </div>
    </div>
  );
};
