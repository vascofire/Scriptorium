import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  GitCommitHorizontal,
  LineChart,
  Plus,
  ScatterChart,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { ChartBuilderSpec, ChartKind } from '../types/editor';
import {
  createDefaultChartSpec,
  parseTabularCsvToChartData,
  renderChartSpecToSvg,
} from '../utils/chartSvg';
import { svgToDataUrl } from '../utils/svgUtil';

interface ChartBuilderModalProps {
  open: boolean;
  initialSpec: ChartBuilderSpec | null;
  onClose: () => void;
  onInsert: (spec: ChartBuilderSpec, svgDataUrl: string) => void;
}

const CHART_SERIES_COLORS = ['#1D4ED8', '#B45309', '#0F766E', '#7C3AED', '#BE123C'];

const DEFAULT_CHART_TITLES = new Set([
  'Gráfico da Função Quadrática e Linear',
  'Intervalo na Reta Numérica',
  'Evolução Longitudinal dos Indicadores',
  'Comparação por Categoria / Grupo',
  'Dispersão entre Variáveis X e Y',
]);

const CHART_KINDS: {
  id: ChartKind;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'cartesian', label: 'Plano Cartesiano', shortLabel: 'Cartesiano', icon: LineChart },
  { id: 'number-line', label: 'Reta Numérica', shortLabel: 'Reta', icon: GitCommitHorizontal },
  { id: 'line', label: 'Gráfico de Linhas', shortLabel: 'Linhas', icon: TrendingUp },
  { id: 'bar', label: 'Gráfico de Barras', shortLabel: 'Barras', icon: BarChart3 },
  { id: 'scatter', label: 'Dispersão (X, Y)', shortLabel: 'Dispersão', icon: ScatterChart },
];

const SAMPLE_CSV_TABULAR = `Período;Experimental;Controlo
2021;42,5;40,1
2022;51,2;44,0
2023;63,8;48,3
2024;74,1;52,4`;

const SAMPLE_CSV_SCATTER = `Horas de Estudo;Pontuação (%)
1.5;58
2.2;64
3.0;71
3.8;77
4.5;84
5.2;91`;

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
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvFeedback, setCsvFeedback] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setSpec(initialSpec ? initialSpec : createDefaultChartSpec('cartesian'));
      setActiveTab('dados');
      setCsvOpen(false);
      setCsvText('');
      setCsvFeedback(null);
    }
  }, [open, initialSpec]);

  const rendered = useMemo(() => renderChartSpecToSvg(spec), [spec]);
  const svgDataUrl = useMemo(() => svgToDataUrl(rendered.svg), [rendered.svg]);

  if (!open) return null;

  const isDataChart = spec.kind === 'line' || spec.kind === 'bar' || spec.kind === 'scatter';
  const categories = spec.categories && spec.categories.length > 0 ? spec.categories : ['C1', 'C2', 'C3'];
  const dataSeries = spec.dataSeries || [];

  const switchKind = (kind: ChartKind) => {
    setCsvFeedback(null);
    setSpec((prev) => {
      const fresh = createDefaultChartSpec(kind);
      const keepCustomTitle = prev.title && !DEFAULT_CHART_TITLES.has(prev.title);
      const preserveDataSeries =
        (kind === 'line' || kind === 'bar') &&
        (prev.kind === 'line' || prev.kind === 'bar') &&
        prev.dataSeries &&
        prev.dataSeries.length > 0;
      return {
        ...fresh,
        figureId: prev.figureId || fresh.figureId,
        title: keepCustomTitle ? prev.title : fresh.title,
        caption: keepCustomTitle ? prev.caption : fresh.caption,
        sourceNote: prev.sourceNote,
        themeStyle: prev.themeStyle,
        showGrid: prev.showGrid,
        ...(preserveDataSeries
          ? { categories: prev.categories, dataSeries: prev.dataSeries }
          : {}),
      };
    });
  };

  const handleApplyCsv = () => {
    if (spec.kind !== 'line' && spec.kind !== 'bar' && spec.kind !== 'scatter') return;
    const parsed = parseTabularCsvToChartData(csvText, spec.kind);
    if (parsed.dataSeries.length === 0) {
      setCsvFeedback('Cole pelo menos 2 linhas (cabeçalho + dados separados por ; , ou Tab).');
      return;
    }
    if (spec.kind === 'scatter' && (parsed.dataSeries[0]?.xyPoints?.length || 0) === 0) {
      setCsvFeedback('Nenhum par numérico (X, Y) válido encontrado nas linhas.');
      return;
    }
    setSpec((prev) => ({
      ...prev,
      ...(spec.kind !== 'scatter' ? { categories: parsed.categories } : {}),
      dataSeries: parsed.dataSeries,
    }));
    setCsvFeedback(
      spec.kind === 'scatter'
        ? `Importados ${parsed.dataSeries[0].xyPoints?.length || 0} pontos (X, Y).`
        : `Importadas ${parsed.categories.length} categorias e ${parsed.dataSeries.length} série(s).`
    );
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([rendered.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (spec.title || 'grafico')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    a.download = `${slug || 'grafico'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const dataTabLabel =
    spec.kind === 'cartesian'
      ? 'Curvas & Pontos'
      : spec.kind === 'number-line'
      ? 'Intervalos & Marcas'
      : spec.kind === 'scatter'
      ? 'Pontos (X, Y)'
      : 'Tabela & Séries';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Construtor de Gráficos Científicos e Reta Numérica"
    >
      <div
        className="w-full max-w-5xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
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
          <div className="flex items-center gap-2 min-w-0">
            <LineChart className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
            <h2 className="font-editorial-display text-base font-semibold truncate">
              Construtor de Gráficos Científicos &amp; Reta Numérica
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar construtor de gráficos"
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer shrink-0"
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
            {/* 5-Mode Kind Switch */}
            <div>
              <div className="text-[11px] font-medium text-[var(--text-subtle)] mb-1.5">
                Tipo de Gráfico
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {CHART_KINDS.map((item) => {
                  const Icon = item.icon;
                  const active = spec.kind === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => switchKind(item.id)}
                      title={item.label}
                      className="py-1.5 px-2 rounded border font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                        borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                        color: active ? '#FFFFFF' : 'var(--text-ink)',
                      }}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sub-tabs */}
            <div className="flex border-b overflow-x-auto" style={{ borderColor: 'var(--border-hairline)' }}>
              {(
                [
                  ['dados', dataTabLabel],
                  ['eixos', 'Eixos & Grelha'],
                  ['legenda', 'Legenda & Estilo'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className="px-3 py-1.5 text-xs font-medium border-b-2 whitespace-nowrap cursor-pointer"
                  style={{
                    borderColor: activeTab === id ? 'var(--accent-ink)' : 'transparent',
                    color: activeTab === id ? 'var(--accent-ink)' : 'var(--text-muted)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* TAB DADOS: CARTESIAN */}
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
                          className="w-14 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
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
                          className="w-14 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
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

            {/* TAB DADOS: NUMBER LINE */}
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
                          className="w-14 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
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
                          className="w-14 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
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
                        className="w-16 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
                        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                      />
                      <select
                        value={mk.kind}
                        onChange={(e) => {
                          const next = [...spec.numberLineMarkers];
                          next[idx] = { ...mk, kind: e.target.value as 'closed-dot' | 'open-dot' | 'tick-label' };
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

            {/* TAB DADOS: LINE & BAR (TABULAR CATEGORIES + SERIES) */}
            {activeTab === 'dados' && (spec.kind === 'line' || spec.kind === 'bar') && (
              <div className="space-y-3">
                {/* Series Metadata */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">Séries Numéricas</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpec((s) => {
                          const curSeries = s.dataSeries || [];
                          const nextIdx = curSeries.length;
                          const cats = s.categories && s.categories.length > 0 ? s.categories : ['C1', 'C2', 'C3'];
                          return {
                            ...s,
                            categories: cats,
                            dataSeries: [
                              ...curSeries,
                              {
                                id: `ser-${Date.now()}`,
                                label: `Série ${nextIdx + 1}`,
                                color: CHART_SERIES_COLORS[nextIdx % CHART_SERIES_COLORS.length],
                                values: cats.map((_, i) => 20 + i * 10),
                              },
                            ],
                          };
                        })
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" /> Nova Série
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {dataSeries.map((ser, sIdx) => (
                      <div
                        key={ser.id}
                        className="flex items-center gap-1.5 p-1.5 rounded border"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <input
                          type="color"
                          value={ser.color}
                          onChange={(e) => {
                            const next = [...dataSeries];
                            next[sIdx] = { ...ser, color: e.target.value };
                            setSpec({ ...spec, dataSeries: next });
                          }}
                          className="w-6 h-6 rounded border-0 cursor-pointer shrink-0"
                          title="Cor da série"
                        />
                        <input
                          type="text"
                          value={ser.label}
                          onChange={(e) => {
                            const next = [...dataSeries];
                            next[sIdx] = { ...ser, label: e.target.value };
                            setSpec({ ...spec, dataSeries: next });
                          }}
                          placeholder={`Série ${sIdx + 1}`}
                          className="flex-1 min-w-0 px-2 py-1 rounded border text-xs"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        />
                        {spec.kind === 'line' && (
                          <label className="flex items-center gap-1 text-[11px] cursor-pointer whitespace-nowrap">
                            <input
                              type="checkbox"
                              checked={!!ser.dashed}
                              onChange={(e) => {
                                const next = [...dataSeries];
                                next[sIdx] = { ...ser, dashed: e.target.checked };
                                setSpec({ ...spec, dataSeries: next });
                              }}
                            />
                            Tracejada
                          </label>
                        )}
                        {dataSeries.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSpec({
                                ...spec,
                                dataSeries: dataSeries.filter((_, i) => i !== sIdx),
                              })
                            }
                            className="p-1 text-[var(--danger-ink)] cursor-pointer shrink-0"
                            title="Remover série"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Editable Categories x Values Table */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">Tabela de Valores</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpec((s) => {
                          const curCats = s.categories || [];
                          const nextCat = `Cat. ${curCats.length + 1}`;
                          return {
                            ...s,
                            categories: [...curCats, nextCat],
                            dataSeries: (s.dataSeries || []).map((ser) => ({
                              ...ser,
                              values: [...ser.values, ser.values[ser.values.length - 1] ?? 10],
                            })),
                          };
                        })
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" /> Adicionar Linha
                    </button>
                  </div>

                  <div
                    className="rounded border overflow-x-auto"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="border-b" style={{ borderColor: 'var(--border-hairline)' }}>
                          <th className="text-left px-2 py-1.5 font-semibold text-[var(--text-subtle)]">
                            Categoria
                          </th>
                          {dataSeries.map((ser) => (
                            <th
                              key={ser.id}
                              className="text-left px-1.5 py-1.5 font-semibold text-[var(--text-subtle)] truncate max-w-[90px]"
                              title={ser.label}
                            >
                              {ser.label}
                            </th>
                          ))}
                          <th className="w-7" />
                        </tr>
                      </thead>
                      <tbody>
                        {categories.map((cat, rIdx) => (
                          <tr
                            key={rIdx}
                            className="border-b last:border-b-0"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <td className="p-1">
                              <input
                                type="text"
                                value={cat}
                                onChange={(e) => {
                                  const nextCats = [...categories];
                                  nextCats[rIdx] = e.target.value;
                                  setSpec({ ...spec, categories: nextCats });
                                }}
                                aria-label={`Categoria ${rIdx + 1}`}
                                className="w-24 px-1.5 py-1 rounded border text-xs"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                }}
                              />
                            </td>
                            {dataSeries.map((ser, sIdx) => (
                              <td key={ser.id} className="p-1">
                                <input
                                  type="number"
                                  step="any"
                                  value={ser.values[rIdx] ?? 0}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    const val = raw === '' ? 0 : Number(raw);
                                    const nextSeries = [...dataSeries];
                                    const nextVals = [...ser.values];
                                    nextVals[rIdx] = Number.isFinite(val) ? val : 0;
                                    nextSeries[sIdx] = { ...ser, values: nextVals };
                                    setSpec({ ...spec, dataSeries: nextSeries });
                                  }}
                                  aria-label={`${ser.label} — ${cat}`}
                                  className="w-16 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
                                  style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-hairline)',
                                  }}
                                />
                              </td>
                            ))}
                            <td className="p-1 text-center">
                              {categories.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSpec({
                                      ...spec,
                                      categories: categories.filter((_, i) => i !== rIdx),
                                      dataSeries: dataSeries.map((ser) => ({
                                        ...ser,
                                        values: ser.values.filter((_, i) => i !== rIdx),
                                      })),
                                    })
                                  }
                                  className="p-1 text-[var(--danger-ink)] cursor-pointer"
                                  title="Remover linha"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB DADOS: SCATTER */}
            {activeTab === 'dados' && spec.kind === 'scatter' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Séries de Dispersão (X, Y)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSpec((s) => {
                        const cur = s.dataSeries || [];
                        const idx = cur.length;
                        return {
                          ...s,
                          dataSeries: [
                            ...cur,
                            {
                              id: `sc-${Date.now()}`,
                              label: `Amostra ${idx + 1}`,
                              color: CHART_SERIES_COLORS[idx % CHART_SERIES_COLORS.length],
                              values: [],
                              xyPoints: [
                                { x: 1, y: 2 },
                                { x: 2.5, y: 3.8 },
                                { x: 4, y: 5.1 },
                              ],
                            },
                          ],
                        };
                      })
                    }
                    className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" /> Nova Série
                  </button>
                </div>

                {dataSeries.map((ser, sIdx) => {
                  const pts = ser.xyPoints || [];
                  return (
                    <div
                      key={ser.id}
                      className="p-2.5 rounded border space-y-2"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={ser.color}
                          onChange={(e) => {
                            const next = [...dataSeries];
                            next[sIdx] = { ...ser, color: e.target.value };
                            setSpec({ ...spec, dataSeries: next });
                          }}
                          className="w-6 h-6 rounded border-0 cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={ser.label}
                          onChange={(e) => {
                            const next = [...dataSeries];
                            next[sIdx] = { ...ser, label: e.target.value };
                            setSpec({ ...spec, dataSeries: next });
                          }}
                          placeholder="Nome da amostra"
                          className="flex-1 min-w-0 px-2 py-1 rounded border text-xs"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...dataSeries];
                            const last = pts[pts.length - 1] || { x: 0, y: 0 };
                            next[sIdx] = {
                              ...ser,
                              xyPoints: [...pts, { x: Number((last.x + 1).toFixed(1)), y: Number((last.y + 1).toFixed(1)) }],
                            };
                            setSpec({ ...spec, dataSeries: next });
                          }}
                          className="px-2 py-1 rounded border text-[11px] text-[var(--accent-ink)] cursor-pointer whitespace-nowrap"
                          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                        >
                          + Ponto
                        </button>
                        {dataSeries.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSpec({
                                ...spec,
                                dataSeries: dataSeries.filter((_, i) => i !== sIdx),
                              })
                            }
                            className="p-1 text-[var(--danger-ink)] cursor-pointer"
                            title="Remover série"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-1 max-h-44 overflow-y-auto pr-0.5">
                        {pts.map((pt, pIdx) => (
                          <div key={pIdx} className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono text-[var(--text-subtle)] w-5">
                              #{pIdx + 1}
                            </span>
                            <label className="text-[10px] text-[var(--text-subtle)]">X</label>
                            <input
                              type="number"
                              step="any"
                              value={pt.x}
                              onChange={(e) => {
                                const next = [...dataSeries];
                                const nextPts = [...pts];
                                nextPts[pIdx] = { ...pt, x: Number(e.target.value) };
                                next[sIdx] = { ...ser, xyPoints: nextPts };
                                setSpec({ ...spec, dataSeries: next });
                              }}
                              className="w-20 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-hairline)',
                              }}
                            />
                            <label className="text-[10px] text-[var(--text-subtle)]">Y</label>
                            <input
                              type="number"
                              step="any"
                              value={pt.y}
                              onChange={(e) => {
                                const next = [...dataSeries];
                                const nextPts = [...pts];
                                nextPts[pIdx] = { ...pt, y: Number(e.target.value) };
                                next[sIdx] = { ...ser, xyPoints: nextPts };
                                setSpec({ ...spec, dataSeries: next });
                              }}
                              className="w-20 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-hairline)',
                              }}
                            />
                            {pts.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...dataSeries];
                                  next[sIdx] = { ...ser, xyPoints: pts.filter((_, i) => i !== pIdx) };
                                  setSpec({ ...spec, dataSeries: next });
                                }}
                                className="p-1 text-[var(--danger-ink)] cursor-pointer ml-auto"
                                title="Remover ponto"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* CSV / TSV Importer for Data Charts (line, bar, scatter) */}
            {activeTab === 'dados' && isDataChart && (
              <div
                className="rounded border p-2.5 space-y-2"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setCsvOpen((v) => !v)}
                    className="flex items-center gap-1.5 font-semibold text-xs cursor-pointer text-[var(--accent-ink)]"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{csvOpen ? 'Ocultar importador CSV/TSV' : 'Importar dados CSV / Excel'}</span>
                  </button>
                  {csvOpen && (
                    <button
                      type="button"
                      onClick={() => {
                        setCsvText(spec.kind === 'scatter' ? SAMPLE_CSV_SCATTER : SAMPLE_CSV_TABULAR);
                        setCsvFeedback(null);
                      }}
                      className="text-[11px] text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Exemplo
                    </button>
                  )}
                </div>

                {csvOpen && (
                  <div className="space-y-1.5">
                    <textarea
                      rows={4}
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                      placeholder={
                        spec.kind === 'scatter'
                          ? 'Cole duas colunas (X;Y ou X,Y) com cabeçalho na 1.ª linha...'
                          : 'Cole tabela (Categoria;Série 1;Série 2) com cabeçalho na 1.ª linha...'
                      }
                      className="w-full p-2 rounded border font-mono text-[11px]"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-ink)',
                      }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleApplyCsv}
                        className="px-2.5 py-1 rounded text-[11px] font-medium text-white cursor-pointer whitespace-nowrap"
                        style={{ backgroundColor: 'var(--accent-ink)' }}
                      >
                        Aplicar dados colados
                      </button>
                      {csvFeedback && (
                        <span className="text-[11px] text-[var(--text-muted)]">{csvFeedback}</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB EIXOS & GRELHA */}
            {activeTab === 'eixos' && (
              <div className="space-y-2.5">
                {spec.kind === 'cartesian' ? (
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block mb-1">X Mín</label>
                        <input
                          type="number"
                          value={spec.xMin}
                          onChange={(e) => setSpec({ ...spec, xMin: Number(e.target.value) })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">X Máx</label>
                        <input
                          type="number"
                          value={spec.xMax}
                          onChange={(e) => setSpec({ ...spec, xMax: Number(e.target.value) })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">Passo X</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0.1"
                          value={spec.xStep}
                          onChange={(e) => setSpec({ ...spec, xStep: Number(e.target.value) || 1 })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block mb-1">Y Mín</label>
                        <input
                          type="number"
                          value={spec.yMin}
                          onChange={(e) => setSpec({ ...spec, yMin: Number(e.target.value) })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">Y Máx</label>
                        <input
                          type="number"
                          value={spec.yMax}
                          onChange={(e) => setSpec({ ...spec, yMax: Number(e.target.value) })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">Passo Y</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0.1"
                          value={spec.yStep}
                          onChange={(e) => setSpec({ ...spec, yStep: Number(e.target.value) || 1 })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block mb-1">Rótulo Eixo X</label>
                        <input
                          type="text"
                          value={spec.xLabel}
                          onChange={(e) => setSpec({ ...spec, xLabel: e.target.value })}
                          className="w-full p-1.5 rounded border"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">Rótulo Eixo Y</label>
                        <input
                          type="text"
                          value={spec.yLabel}
                          onChange={(e) => setSpec({ ...spec, yLabel: e.target.value })}
                          className="w-full p-1.5 rounded border"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                    </div>
                    <div className="flex gap-4 pt-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={spec.showGrid}
                          onChange={(e) => setSpec({ ...spec, showGrid: e.target.checked })}
                        />
                        Mostrar grelha
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={spec.showAxisArrows}
                          onChange={(e) => setSpec({ ...spec, showAxisArrows: e.target.checked })}
                        />
                        Setas nos eixos
                      </label>
                    </div>
                  </>
                ) : spec.kind === 'number-line' ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block mb-1">Mínimo</label>
                      <input
                        type="number"
                        value={spec.numberLineMin}
                        onChange={(e) => setSpec({ ...spec, numberLineMin: Number(e.target.value) })}
                        className="w-full p-1.5 rounded border font-mono tabular-nums"
                        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                    <div>
                      <label className="block mb-1">Máximo</label>
                      <input
                        type="number"
                        value={spec.numberLineMax}
                        onChange={(e) => setSpec({ ...spec, numberLineMax: Number(e.target.value) })}
                        className="w-full p-1.5 rounded border font-mono tabular-nums"
                        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                    <div>
                      <label className="block mb-1">Passo</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.1"
                        value={spec.numberLineStep}
                        onChange={(e) => setSpec({ ...spec, numberLineStep: Number(e.target.value) || 1 })}
                        className="w-full p-1.5 rounded border font-mono tabular-nums"
                        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                    <div>
                      <label className="block mb-1">Conjunto / Unidade</label>
                      <input
                        type="text"
                        value={spec.numberLineUnitLabel}
                        onChange={(e) => setSpec({ ...spec, numberLineUnitLabel: e.target.value })}
                        className="w-full p-1.5 rounded border"
                        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block mb-1">Rótulo Eixo X</label>
                        <input
                          type="text"
                          value={spec.xLabel}
                          onChange={(e) => setSpec({ ...spec, xLabel: e.target.value })}
                          className="w-full p-1.5 rounded border"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">Rótulo Eixo Y</label>
                        <input
                          type="text"
                          value={spec.yLabel}
                          onChange={(e) => setSpec({ ...spec, yLabel: e.target.value })}
                          className="w-full p-1.5 rounded border"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 pt-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={spec.showGrid}
                          onChange={(e) => setSpec({ ...spec, showGrid: e.target.checked })}
                        />
                        Mostrar grelha horizontal
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={spec.autoBounds !== false}
                          onChange={(e) =>
                            setSpec({
                              ...spec,
                              autoBounds: e.target.checked,
                              ...(e.target.checked ? {} : { yMin: 0, yMax: 100, xMin: 0, xMax: 10 }),
                            })
                          }
                        />
                        Escala automática dos eixos
                      </label>
                      {(spec.kind === 'line' || spec.kind === 'bar') && (
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={spec.kind === 'bar' ? spec.showDataValues !== false : !!spec.showDataValues}
                            onChange={(e) => setSpec({ ...spec, showDataValues: e.target.checked })}
                          />
                          Mostrar rótulos numéricos sobre os valores
                        </label>
                      )}
                      {spec.kind === 'scatter' && (
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={spec.showTrendline !== false}
                            onChange={(e) => setSpec({ ...spec, showTrendline: e.target.checked })}
                          />
                          Traçar reta de tendência linear (OLS, ≥ 3 pontos)
                        </label>
                      )}
                    </div>

                    {spec.autoBounds === false && (
                      <div
                        className="p-2.5 rounded border space-y-2"
                        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block mb-1">Y Mínimo</label>
                            <input
                              type="number"
                              value={spec.yMin}
                              onChange={(e) => setSpec({ ...spec, yMin: Number(e.target.value) })}
                              className="w-full p-1.5 rounded border font-mono tabular-nums"
                              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                            />
                          </div>
                          <div>
                            <label className="block mb-1">Y Máximo</label>
                            <input
                              type="number"
                              value={spec.yMax}
                              onChange={(e) => setSpec({ ...spec, yMax: Number(e.target.value) })}
                              className="w-full p-1.5 rounded border font-mono tabular-nums"
                              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                            />
                          </div>
                        </div>
                        {spec.kind === 'scatter' && (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block mb-1">X Mínimo</label>
                              <input
                                type="number"
                                value={spec.xMin}
                                onChange={(e) => setSpec({ ...spec, xMin: Number(e.target.value) })}
                                className="w-full p-1.5 rounded border font-mono tabular-nums"
                                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                              />
                            </div>
                            <div>
                              <label className="block mb-1">X Máximo</label>
                              <input
                                type="number"
                                value={spec.xMax}
                                onChange={(e) => setSpec({ ...spec, xMax: Number(e.target.value) })}
                                className="w-full p-1.5 rounded border font-mono tabular-nums"
                                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* TAB LEGENDA */}
            {activeTab === 'legenda' && (
              <div className="space-y-2.5">
                <div>
                  <label className="block mb-1 font-medium">Título interno da figura</label>
                  <input
                    type="text"
                    value={spec.title}
                    onChange={(e) => setSpec({ ...spec, title: e.target.value })}
                    className="w-full p-1.5 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label className="block mb-1 font-medium">Legenda normativa (APA/ABNT)</label>
                  <input
                    type="text"
                    value={spec.caption}
                    onChange={(e) => setSpec({ ...spec, caption: e.target.value })}
                    className="w-full p-1.5 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label className="block mb-1 font-medium">
                    Fonte (ex.: Elaboração própria / Dados INSEE)
                  </label>
                  <input
                    type="text"
                    value={spec.sourceNote}
                    onChange={(e) => setSpec({ ...spec, sourceNote: e.target.value })}
                    className="w-full p-1.5 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label className="block mb-1 font-medium">Paleta de Impressão</label>
                  <select
                    value={spec.themeStyle}
                    onChange={(e) =>
                      setSpec({
                        ...spec,
                        themeStyle: e.target.value as 'editorial-color' | 'grayscale-print',
                      })
                    }
                    className="w-full p-1.5 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="editorial-color">Cores Editoriais (Ecrã e Impressão a Cores)</option>
                    <option value="grayscale-print">Preto &amp; Branco Académico (Tracejados P&amp;B)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Live Canvas Preview */}
          <div className="lg:col-span-7 p-4 sm:p-5 overflow-y-auto flex flex-col justify-center bg-slate-50 dark:bg-slate-900/40">
            <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm text-center">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="text-xs font-semibold text-slate-800 text-left truncate">
                  {spec.caption || spec.title}
                </div>
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-[11px] text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0 whitespace-nowrap"
                  title="Descarregar gráfico vetorial SVG"
                >
                  <Download className="w-3 h-3" />
                  SVG
                </button>
              </div>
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
            className="px-4 py-1.5 rounded text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            {initialSpec ? 'Atualizar Gráfico' : 'Inserir como Figura Re-editável'}
          </button>
        </div>
      </div>
    </div>
  );
};
