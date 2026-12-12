import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BarChart3,
  CircleDot,
  FileSpreadsheet,
  GitCommitHorizontal,
  Grid2x2,
  LineChart,
  PieChart,
  Plus,
  RotateCcw,
  ScatterChart,
  Trash2,
  TrendingUp,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ChartBuilderSpec,
  ChartColorPaletteId,
  ChartKind,
  IntervalNotationStandard,
  NumberLineIntervalSpec,
  NumberLineSetOp,
} from '../types/editor';
import {
  CHART_COLOR_PALETTES,
  createDefaultChartSpec,
  extractCustomArrowOverlayPositions,
  extractCustomTextOverlayPositions,
  formatIntervalNotation,
  parseTabularCsvToChartData,
  renderChartSpecToSvg,
} from '../utils/chartSvg';
import {
  resolveCustomArrowOverlayAppearance,
  resolveCustomTextOverlayAppearance,
} from '../utils/customAnnotations';
import { exportSvgToPngDownload } from '../utils/mathSvg';
import { svgToDataUrl } from '../utils/svgUtil';
import { ExportActionButtons } from './chart/ExportActionButtons';
import { FractionControlsPanel } from './chart/FractionControlsPanel';
import { SetsControlsPanel } from './chart/SetsControlsPanel';
import { TextsAndArrowsSection } from './chart/TextsAndArrowsSection';
import { useUiLocale } from '../contexts/UiLocaleContext';

interface ChartBuilderModalProps {
  open: boolean;
  initialSpec: ChartBuilderSpec | null;
  onClose: () => void;
  onInsert: (spec: ChartBuilderSpec, svgDataUrl: string) => void;
}

const DEFAULT_CHART_TITLES = new Set([
  'Gráfico da Função Quadrática e Linear',
  'Intervalo na Reta Numérica',
  'Intervalo na Reta Real',
  'Evolução Longitudinal dos Indicadores',
  'Comparação por Categoria / Grupo',
  'Dispersão entre Variáveis X e Y',
  'Distribuição Percentual por Categoria',
  'Representação Gráfica de Fração',
  'Diagrama de Venn e Operações de Conjuntos',
  'Quadratic and Linear Function Plot',
  'Interval on the Real Line',
  'Longitudinal Indicator Trend',
  'Comparison by Category / Group',
  'Scatter Plot (X vs. Y)',
  'Percentage Breakdown by Category',
  'Graphical Fraction Representation',
  'Venn Diagram & Set Operations',
]);

const CHART_KINDS: {
  id: ChartKind;
  labelPt: string;
  labelEn: string;
  shortLabelPt: string;
  shortLabelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'cartesian', labelPt: 'Plano Cartesiano', labelEn: 'Cartesian Plane', shortLabelPt: 'Cartesiano', shortLabelEn: 'Cartesian', icon: LineChart },
  { id: 'number-line', labelPt: 'Reta Numérica & Intervalos', labelEn: 'Number Line & Intervals', shortLabelPt: 'Reta / Interv.', shortLabelEn: 'Number Line', icon: GitCommitHorizontal },
  { id: 'fractions', labelPt: 'Representação de Frações', labelEn: 'Fraction Representation', shortLabelPt: 'Frações', shortLabelEn: 'Fractions', icon: Grid2x2 },
  { id: 'sets', labelPt: 'Conjuntos & Operações (Venn)', labelEn: 'Sets & Operations (Venn)', shortLabelPt: 'Conjuntos', shortLabelEn: 'Sets', icon: CircleDot },
  { id: 'line', labelPt: 'Gráfico de Linhas', labelEn: 'Line Chart', shortLabelPt: 'Linhas', shortLabelEn: 'Line', icon: TrendingUp },
  { id: 'bar', labelPt: 'Gráfico de Barras', labelEn: 'Bar Chart', shortLabelPt: 'Barras', shortLabelEn: 'Bar', icon: BarChart3 },
  { id: 'scatter', labelPt: 'Dispersão (X, Y)', labelEn: 'Scatter Plot (X, Y)', shortLabelPt: 'Dispersão', shortLabelEn: 'Scatter', icon: ScatterChart },
  { id: 'pie', labelPt: 'Gráfico de Pizza / Anel', labelEn: 'Pie / Donut Chart', shortLabelPt: 'Pizza / Anel', shortLabelEn: 'Pie / Donut', icon: PieChart },
];

const SAMPLE_CSV_TABULAR = `Período;Experimental;Controlo
2021;42,5;40,1
2022;51,2;44,0
2023;63,8;48,3
2024;74,1;52,4`;

const SAMPLE_CSV_TABULAR_EN = `Period;Experimental;Control
2021;42.5;40.1
2022;51.2;44.0
2023;63.8;48.3
2024;74.1;52.4`;

const SAMPLE_CSV_SCATTER = `Horas de Estudo;Pontuação (%)
1.5;58
2.2;64
3.0;71
3.8;77
4.5;84
5.2;91`;

const SAMPLE_CSV_SCATTER_EN = `Study Hours;Score (%)
1.5;58
2.2;64
3.0;71
3.8;77
4.5;84
5.2;91`;

const SAMPLE_CSV_PIE = `Categoria;Valor
Ensino Superior;42
Investigação Aplicada;28
Formação Contínua;18
Extensão Comunitária;12`;

const SAMPLE_CSV_PIE_EN = `Category;Value
Higher Education;42
Applied Research;28
Continuing Education;18
Community Outreach;12`;

export const ChartBuilderModal: React.FC<ChartBuilderModalProps> = ({
  open,
  initialSpec,
  onClose,
  onInsert,
}) => {
  const { pick, isEn, uiLocale } = useUiLocale();
  const [spec, setSpec] = useState<ChartBuilderSpec>(() =>
    initialSpec ? initialSpec : createDefaultChartSpec('cartesian', uiLocale)
  );
  const [activeTab, setActiveTab] = useState<'dados' | 'eixos' | 'textos' | 'legenda'>('dados');
  const [textsSubMode, setTextsSubMode] = useState<'texts' | 'arrows'>('texts');
  const [selectedCustomTextId, setSelectedCustomTextId] = useState<string | null>(
    () => initialSpec?.customTexts?.[0]?.id || null
  );
  const [selectedCustomArrowId, setSelectedCustomArrowId] = useState<string | null>(
    () => initialSpec?.customArrows?.[0]?.id || null
  );
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvFeedback, setCsvFeedback] = useState<string | null>(null);
  const [legendNudgeStep, setLegendNudgeStep] = useState<2 | 6 | 14>(6);
  const [isPanningPreview, setIsPanningPreview] = useState(false);
  const previewBoxRef = useRef<HTMLDivElement | null>(null);
  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const dragTextRef = useRef<{
    kind: 'text' | 'arrow';
    id: string;
    mode: 'move' | 'rotate';
    startClientX: number;
    startClientY: number;
    startXPct: number;
    startYPct: number;
    rectW: number;
    rectH: number;
    bw: number;
    bh: number;
    centerClientX: number;
    centerClientY: number;
  } | null>(null);

  React.useEffect(() => {
    if (open) {
      setSpec(initialSpec ? initialSpec : createDefaultChartSpec('cartesian', uiLocale));
      setActiveTab('dados');
      setSelectedCustomTextId(initialSpec?.customTexts?.[0]?.id || null);
      setSelectedCustomArrowId(initialSpec?.customArrows?.[0]?.id || null);
      setCsvOpen(false);
      setCsvText('');
      setCsvFeedback(null);
    }
  }, [open, initialSpec, uiLocale]);

  const rendered = useMemo(() => renderChartSpecToSvg(spec), [spec]);
  const svgDataUrl = useMemo(() => svgToDataUrl(rendered.svg), [rendered.svg]);
  const overlayMetrics = useMemo(
    () => extractCustomTextOverlayPositions(rendered.svg),
    [rendered.svg]
  );
  const arrowOverlayMetrics = useMemo(
    () => extractCustomArrowOverlayPositions(rendered.svg),
    [rendered.svg]
  );

  if (!open) return null;

  const isDataChart =
    spec.kind === 'line' || spec.kind === 'bar' || spec.kind === 'scatter' || spec.kind === 'pie';
  const categories = spec.categories && spec.categories.length > 0 ? spec.categories : ['C1', 'C2', 'C3'];
  const dataSeries = spec.dataSeries || [];
  const pieSlices = spec.pieSlices || [];
  const currentPalette =
    CHART_COLOR_PALETTES[spec.colorPaletteId || 'editorial']?.colors ||
    CHART_COLOR_PALETTES.editorial.colors;

  const switchKind = (kind: ChartKind) => {
    setCsvFeedback(null);
    setActiveTab('dados');
    setSpec((prev) => {
      const fresh = createDefaultChartSpec(kind, uiLocale);
      const keepCustomTitle = prev.title && !DEFAULT_CHART_TITLES.has(prev.title);
      const preserveDataSeries =
        (kind === 'line' || kind === 'bar') &&
        (prev.kind === 'line' || prev.kind === 'bar') &&
        prev.dataSeries &&
        prev.dataSeries.length > 0;
      const preserveCategoriesAsPie =
        kind === 'pie' &&
        (prev.kind === 'line' || prev.kind === 'bar') &&
        prev.categories &&
        prev.categories.length > 0 &&
        prev.dataSeries &&
        prev.dataSeries[0] &&
        prev.dataSeries[0].values.some((v) => v > 0);

      const convertedSlices = preserveCategoriesAsPie
        ? prev.categories!.map((cat, idx) => ({
            id: `sl-${idx + 1}`,
            label: cat,
            value: Math.max(0, prev.dataSeries![0].values[idx] ?? 0),
            color: currentPalette[idx % currentPalette.length],
          })).filter((s) => s.value > 0)
        : undefined;

      return {
        ...fresh,
        figureId: prev.figureId || fresh.figureId,
        title: keepCustomTitle ? prev.title : fresh.title,
        caption: keepCustomTitle ? prev.caption : fresh.caption,
        sourceNote: prev.sourceNote,
        themeStyle: prev.themeStyle,
        colorPaletteId: prev.colorPaletteId,
        fontFamily: prev.fontFamily,
        fontScale: prev.fontScale,
        legendScale: prev.legendScale,
        textColorMode: prev.textColorMode,
        textColor: prev.textColor,
        backgroundColor: prev.backgroundColor,
        plotBackgroundColor: prev.plotBackgroundColor,
        titleAlign: prev.titleAlign,
        gridStyle: prev.gridStyle,
        gridOpacity: prev.gridOpacity,
        showGrid: prev.showGrid,
        valueSuffix: prev.valueSuffix,
        decimalPlaces: prev.decimalPlaces,
        customTexts: prev.customTexts || [],
        customArrows: prev.customArrows || [],
        ...(preserveDataSeries
          ? { categories: prev.categories, dataSeries: prev.dataSeries }
          : {}),
        ...(convertedSlices && convertedSlices.length > 0
          ? { pieSlices: convertedSlices }
          : {}),
      };
    });
  };

  const handleApplyPalette = (paletteId: ChartColorPaletteId) => {
    const colors = CHART_COLOR_PALETTES[paletteId].colors;
    setSpec((prev) => ({
      ...prev,
      colorPaletteId: paletteId,
      themeStyle: paletteId === 'grayscale' ? 'grayscale-print' : 'editorial-color',
      functions: prev.functions.map((fn, idx) => ({
        ...fn,
        color: colors[idx % colors.length],
      })),
      dataSeries: (prev.dataSeries || []).map((ser, idx) => ({
        ...ser,
        color: colors[idx % colors.length],
      })),
      pieSlices: (prev.pieSlices || []).map((sl, idx) => ({
        ...sl,
        color: colors[idx % colors.length],
      })),
      numberLineIntervals: prev.numberLineIntervals.map((iv, idx) => ({
        ...iv,
        color: colors[idx % colors.length],
      })),
      fractionFillColor: colors[0],
      fractionFillColor2: colors[1],
      setsColorA: colors[0],
      setsColorB: colors[1],
      setsColorC: colors[2],
      setsHighlightColor: colors[0],
    }));
  };

  const handleApplyCsv = () => {
    if (
      spec.kind !== 'line' &&
      spec.kind !== 'bar' &&
      spec.kind !== 'scatter' &&
      spec.kind !== 'pie'
    ) {
      return;
    }
    const parsed = parseTabularCsvToChartData(csvText, spec.kind);
    if (spec.kind === 'pie') {
      if (!parsed.pieSlices || parsed.pieSlices.length === 0) {
        setCsvFeedback(
          pick(
            'Cole pelo menos 2 linhas (cabeçalho + Categoria;Valor positivo).',
            'Paste at least 2 lines (header + Category;positive Value).'
          )
        );
        return;
      }
      setSpec((prev) => ({ ...prev, pieSlices: parsed.pieSlices }));
      setCsvFeedback(
        pick(
          `Importadas ${parsed.pieSlices.length} fatias válidas.`,
          `Imported ${parsed.pieSlices.length} valid slices.`
        )
      );
      return;
    }
    if (parsed.dataSeries.length === 0) {
      setCsvFeedback(
        pick(
          'Cole pelo menos 2 linhas (cabeçalho + dados separados por ; , ou Tab).',
          'Paste at least 2 lines (header + data separated by ; , or Tab).'
        )
      );
      return;
    }
    if (spec.kind === 'scatter' && (parsed.dataSeries[0]?.xyPoints?.length || 0) === 0) {
      setCsvFeedback(
        pick(
          'Nenhum par numérico (X, Y) válido encontrado nas linhas.',
          'No valid numeric (X, Y) pair found in rows.'
        )
      );
      return;
    }
    setSpec((prev) => ({
      ...prev,
      ...(spec.kind !== 'scatter' ? { categories: parsed.categories } : {}),
      dataSeries: parsed.dataSeries,
    }));
    setCsvFeedback(
      spec.kind === 'scatter'
        ? pick(
            `Importados ${parsed.dataSeries[0].xyPoints?.length || 0} pontos (X, Y).`,
            `Imported ${parsed.dataSeries[0].xyPoints?.length || 0} (X, Y) points.`
          )
        : pick(
            `Importadas ${parsed.categories.length} categorias e ${parsed.dataSeries.length} série(s).`,
            `Imported ${parsed.categories.length} categories and ${parsed.dataSeries.length} series.`
          )
    );
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([rendered.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (spec.title || pick('grafico', 'chart'))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    a.download = `${slug || pick('grafico', 'chart')}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = async () => {
    return exportSvgToPngDownload(rendered.svg, spec.title || pick('grafico', 'chart'), {
      targetWidthPx: Math.max(960, (spec.widthPx || 640) * 2),
      scale: 2,
      backgroundColor: spec.backgroundColor || '#FFFFFF',
    });
  };

  const dataTabLabel =
    spec.kind === 'cartesian'
      ? pick('Curvas & Pontos', 'Curves & Points')
      : spec.kind === 'number-line'
      ? pick('Intervalos & Marcas', 'Intervals & Markers')
      : spec.kind === 'fractions'
      ? pick('Fração & Forma', 'Fraction & Shape')
      : spec.kind === 'sets'
      ? pick('Conjuntos & Operações', 'Sets & Operations')
      : spec.kind === 'scatter'
      ? pick('Pontos (X, Y)', 'Points (X, Y)')
      : spec.kind === 'pie'
      ? pick('Fatias & Valores', 'Slices & Values')
      : pick('Tabela & Séries', 'Table & Series');

  const middleTabLabel =
    spec.kind === 'pie'
      ? pick('Anel & Rótulos', 'Donut & Labels')
      : spec.kind === 'fractions'
      ? pick('Cores & Comparação', 'Colors & Comparison')
      : spec.kind === 'sets'
      ? pick('Aparência & Nomes', 'Appearance & Names')
      : pick('Eixos & Opções', 'Axes & Options');

  const inputStyle = {
    backgroundColor: 'var(--bg-elevated)',
    borderColor: 'var(--border-hairline)',
    color: 'var(--text-ink)',
  };

  const surfaceInputStyle = {
    backgroundColor: 'var(--bg-surface)',
    borderColor: 'var(--border-hairline)',
    color: 'var(--text-ink)',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={pick(
        'Construtor de Gráficos Científicos e Reta Numérica',
        'Scientific Charts & Number Line Builder'
      )}
    >
      <div
        className="w-full max-w-6xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[93vh]"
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
              {pick(
                'Construtor de Gráficos Personalizáveis & Reta Numérica',
                'Custom Scientific Charts & Number Line Builder'
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Fechar construtor de gráficos', 'Close chart builder')}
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
            {/* 8-Mode Kind Switch */}
            <div>
              <div className="text-[11px] font-medium text-[var(--text-subtle)] mb-1.5">
                {pick('Tipo de Gráfico / Representação', 'Chart / Diagram Type')}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {CHART_KINDS.map((item) => {
                  const Icon = item.icon;
                  const active = spec.kind === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-chart-kind={item.id}
                      onClick={() => switchKind(item.id)}
                      title={pick(item.labelPt, item.labelEn)}
                      className="py-1.5 px-1.5 rounded border text-[11px] font-medium flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                        borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                        color: active ? '#FFFFFF' : 'var(--text-ink)',
                      }}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{pick(item.shortLabelPt, item.shortLabelEn)}</span>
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
                  ['eixos', middleTabLabel],
                  [
                    'textos',
                    (() => {
                      const totalAnn =
                        (spec.customTexts?.length || 0) + (spec.customArrows?.length || 0);
                      const base = pick('Textos e Setas', 'Texts & Arrows');
                      return totalAnn > 0 ? `${base} (${totalAnn})` : base;
                    })(),
                  ],
                  ['legenda', pick('Estilo & Legenda', 'Style & Legend')],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  data-chart-tab={id}
                  onClick={() => setActiveTab(id)}
                  className="px-2.5 py-1.5 text-xs font-medium border-b-2 whitespace-nowrap cursor-pointer"
                  style={{
                    borderColor: activeTab === id ? 'var(--accent-ink)' : 'transparent',
                    color: activeTab === id ? 'var(--accent-ink)' : 'var(--text-muted)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* TAB DADOS: PIE / DONUT */}
            {activeTab === 'dados' && spec.kind === 'pie' && (
              <div className="space-y-3">
                {/* Quick Pie <-> Donut Mode Switch */}
                <div
                  className="p-2.5 rounded border space-y-2"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{pick('Formato Circular', 'Circular Shape')}</span>
                    <div
                      role="group"
                      aria-label={pick('Alternar entre Pizza e Anel', 'Switch between Pie and Donut')}
                      className="inline-flex rounded border p-0.5 gap-0.5"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <button
                        type="button"
                        data-pie-shape="pie"
                        onClick={() => setSpec((s) => ({ ...s, donutInnerRatio: 0 }))}
                        className="px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                        style={{
                          backgroundColor:
                            (spec.donutInnerRatio ?? 0) <= 0.01 ? 'var(--accent-ink)' : 'transparent',
                          color: (spec.donutInnerRatio ?? 0) <= 0.01 ? '#FFFFFF' : 'var(--text-ink)',
                        }}
                      >
                        {pick('Pizza completa', 'Full Pie')}
                      </button>
                      <button
                        type="button"
                        data-pie-shape="donut"
                        onClick={() =>
                          setSpec((s) => ({
                            ...s,
                            donutInnerRatio: (s.donutInnerRatio ?? 0) > 0.05 ? s.donutInnerRatio : 0.54,
                          }))
                        }
                        className="px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                        style={{
                          backgroundColor:
                            (spec.donutInnerRatio ?? 0) > 0.01 ? 'var(--accent-ink)' : 'transparent',
                          color: (spec.donutInnerRatio ?? 0) > 0.01 ? '#FFFFFF' : 'var(--text-ink)',
                        }}
                      >
                        {pick('Gráfico em Anel', 'Donut Chart')}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-subtle)] mb-1">
                      <label htmlFor="pie-donut-ratio">
                        {pick('Abertura do Anel (0% = Pizza cheia)', 'Donut cutout (0% = Full pie)')}
                      </label>
                      <span className="font-mono font-semibold text-[var(--text-ink)]">
                        {Math.round((spec.donutInnerRatio ?? 0) * 100)}%
                      </span>
                    </div>
                    <input
                      id="pie-donut-ratio"
                      type="range"
                      min={0}
                      max={75}
                      step={1}
                      value={Math.round((spec.donutInnerRatio ?? 0) * 100)}
                      onChange={(e) =>
                        setSpec({ ...spec, donutInnerRatio: Number(e.target.value) / 100 })
                      }
                      className="w-full accent-[var(--accent-ink)] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Declared Total Validation */}
                {(() => {
                  const sliceSum = pieSlices.reduce(
                    (acc, sl) => acc + (Number.isFinite(sl.value) ? sl.value : 0),
                    0
                  );
                  const declared =
                    typeof spec.pieDeclaredTotal === 'number' && Number.isFinite(spec.pieDeclaredTotal)
                      ? spec.pieDeclaredTotal
                      : null;
                  const exceedsTotal = declared !== null && declared > 0 && sliceSum > declared + 1e-6;
                  const missingToTotal = declared !== null && declared > 0 && sliceSum < declared - 1e-6;
                  return (
                    <div
                      className="p-2.5 rounded border space-y-1.5"
                      style={{
                        backgroundColor: exceedsTotal ? 'rgba(220, 38, 38, 0.08)' : 'var(--bg-elevated)',
                        borderColor: exceedsTotal ? '#EF4444' : 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="pie-declared-total" className="font-semibold">
                          {pick('Total da amostra declarado', 'Declared sample total')}
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            id="pie-declared-total"
                            type="number"
                            min="0"
                            step="any"
                            placeholder={pick('Livre', 'Auto')}
                            value={declared ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              if (!raw) {
                                setSpec({ ...spec, pieDeclaredTotal: null });
                                return;
                              }
                              const num = Number(raw);
                              setSpec({
                                ...spec,
                                pieDeclaredTotal: Number.isFinite(num) && num >= 0 ? num : null,
                              });
                            }}
                            className="w-20 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
                            style={surfaceInputStyle}
                          />
                          {declared !== null && (
                            <button
                              type="button"
                              onClick={() => setSpec({ ...spec, pieDeclaredTotal: null })}
                              className="text-[10.5px] text-[var(--text-subtle)] hover:underline cursor-pointer"
                            >
                              {pick('Livre', 'Auto')}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                        <span>{pick('Soma atual das fatias:', 'Current slice sum:')}</span>
                        <span
                          className="font-mono font-semibold"
                          style={{ color: exceedsTotal ? '#DC2626' : 'var(--text-ink)' }}
                        >
                          {Number(sliceSum.toFixed(2))}
                          {declared !== null && declared > 0 ? ` / ${Number(declared.toFixed(2))}` : ''}
                        </span>
                      </div>
                      {exceedsTotal && (
                        <div
                          role="alert"
                          data-testid="pie-total-warning"
                          className="text-[11px] text-red-700 dark:text-red-300 space-y-1 pt-0.5"
                        >
                          <div>
                            {pick(
                              'Aviso: a soma das fatias supera o total declarado em',
                              'Warning: slice sum exceeds declared total by'
                            )}{' '}
                            <strong>+{(sliceSum - declared!).toFixed(2).replace(/\.00$/, '')}</strong>.
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSpec({ ...spec, pieDeclaredTotal: Number(sliceSum.toFixed(2)) })
                            }
                            className="px-2 py-0.5 rounded border border-red-400 bg-white/80 text-red-700 text-[10.5px] font-medium cursor-pointer hover:bg-red-50"
                          >
                            {pick('Ajustar total para', 'Adjust total to')} {Number(sliceSum.toFixed(2))}
                          </button>
                        </div>
                      )}
                      {missingToTotal && (
                        <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-subtle)] pt-0.5">
                          <span>
                            {pick(
                              `Faltam ${(declared! - sliceSum).toFixed(2).replace(/\.00$/, '')} para completar ${Number(declared!.toFixed(2))}.`,
                              `Missing ${(declared! - sliceSum).toFixed(2).replace(/\.00$/, '')} to reach ${Number(declared!.toFixed(2))}.`
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSpec((s) => ({
                                ...s,
                                pieSlices: [
                                  ...(s.pieSlices || []),
                                  {
                                    id: `sl-${Date.now()}`,
                                    label: pick('Restante', 'Remaining'),
                                    value: Number((declared! - sliceSum).toFixed(2)),
                                    color: currentPalette[(s.pieSlices?.length || 0) % currentPalette.length],
                                  },
                                ],
                              }))
                            }
                            className="text-[var(--accent-ink)] font-medium hover:underline cursor-pointer whitespace-nowrap"
                          >
                            {pick('+ Completar restante', '+ Fill remaining')}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Slices List */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">{pick('Fatias & Proporções', 'Slices & Proportions')}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpec((s) => {
                          const cur = s.pieSlices || [];
                          const idx = cur.length;
                          return {
                            ...s,
                            pieSlices: [
                              ...cur,
                              {
                                id: `sl-${Date.now()}`,
                                label: pick(`Categoria ${idx + 1}`, `Category ${idx + 1}`),
                                value: 15,
                                color: currentPalette[idx % currentPalette.length],
                              },
                            ],
                          };
                        })
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" /> {pick('Nova Fatia', 'New Slice')}
                    </button>
                  </div>

                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                    {pieSlices.map((sl, idx) => (
                      <div
                        key={sl.id}
                        className="flex items-center gap-1.5 p-1.5 rounded border"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <input
                          type="color"
                          value={sl.color}
                          onChange={(e) => {
                            const next = [...pieSlices];
                            next[idx] = { ...sl, color: e.target.value };
                            setSpec({ ...spec, pieSlices: next });
                          }}
                          className="w-6 h-6 rounded border-0 cursor-pointer shrink-0"
                          title={pick('Cor da fatia', 'Slice color')}
                        />
                        <input
                          type="text"
                          value={sl.label}
                          onChange={(e) => {
                            const next = [...pieSlices];
                            next[idx] = { ...sl, label: e.target.value };
                            setSpec({ ...spec, pieSlices: next });
                          }}
                          placeholder={pick('Categoria', 'Category')}
                          className="flex-1 min-w-0 px-2 py-1 rounded border text-xs"
                          style={surfaceInputStyle}
                        />
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={sl.value}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            const next = [...pieSlices];
                            next[idx] = { ...sl, value: Number.isFinite(val) && val >= 0 ? val : 0 };
                            setSpec({ ...spec, pieSlices: next });
                          }}
                          aria-label={pick(`Valor de ${sl.label}`, `Value of ${sl.label}`)}
                          className="w-16 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
                          style={surfaceInputStyle}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...pieSlices];
                            next[idx] = { ...sl, exploded: !sl.exploded };
                            setSpec({ ...spec, pieSlices: next });
                          }}
                          title={pick('Destacar / Separar fatia (Explode)', 'Explode / Highlight slice')}
                          aria-pressed={!!sl.exploded}
                          className="px-1.5 py-1 rounded border text-[10.5px] font-medium cursor-pointer whitespace-nowrap shrink-0"
                          style={{
                            backgroundColor: sl.exploded ? 'var(--accent-soft)' : 'var(--bg-surface)',
                            borderColor: sl.exploded ? 'var(--accent-ink)' : 'var(--border-hairline)',
                            color: sl.exploded ? 'var(--accent-ink)' : 'var(--text-muted)',
                          }}
                        >
                          {pick('Destacar', 'Explode')}
                        </button>
                        {pieSlices.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSpec({
                                ...spec,
                                pieSlices: pieSlices.filter((_, i) => i !== idx),
                              })
                            }
                            className="p-1 text-[var(--danger-ink)] cursor-pointer shrink-0"
                            title={pick('Remover fatia', 'Remove slice')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB DADOS: CARTESIAN */}
            {activeTab === 'dados' && spec.kind === 'cartesian' && (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">
                      {spec.cartesianFunctionNotation === 'y'
                        ? pick('Funções (y = ...)', 'Functions (y = ...)')
                        : pick('Funções y = f(x)', 'Functions y = f(x)')}
                    </span>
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
                              label:
                                s.cartesianFunctionNotation === 'y'
                                  ? 'y = sin(x)'
                                  : 'h(x) = sin(x)',
                              color: currentPalette[s.functions.length % currentPalette.length],
                              strokeWidth: 2.2,
                            },
                          ],
                        }))
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline"
                    >
                      <Plus className="w-3 h-3" /> {pick('Adicionar curva', 'Add curve')}
                    </button>
                  </div>
                  <div className="space-y-2">
                    {spec.functions.map((fn, idx) => (
                      <div
                        key={fn.id}
                        className="p-2 rounded border space-y-1.5"
                        style={inputStyle}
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
                            title={pick('Cor da curva', 'Curve color')}
                          />
                          <input
                            type="text"
                            value={fn.expression}
                            onChange={(e) => {
                              const next = [...spec.functions];
                              next[idx] = { ...fn, expression: e.target.value };
                              setSpec({ ...spec, functions: next });
                            }}
                            placeholder={pick('ex: 0.5*x^2 - 1', 'e.g. 0.5*x^2 - 1')}
                            className="flex-1 px-2 py-1 rounded border font-code text-xs"
                            style={surfaceInputStyle}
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
                            title={pick('Remover função', 'Remove function')}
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
                            placeholder={pick('Etiqueta na legenda', 'Legend label')}
                            className="flex-1 px-2 py-1 rounded border text-[11px]"
                            style={surfaceInputStyle}
                          />
                          <input
                            type="number"
                            min={1}
                            max={6}
                            step={0.5}
                            value={fn.strokeWidth || 2.2}
                            onChange={(e) => {
                              const next = [...spec.functions];
                              next[idx] = { ...fn, strokeWidth: Number(e.target.value) || 2 };
                              setSpec({ ...spec, functions: next });
                            }}
                            title={pick('Espessura (px)', 'Width (px)')}
                            className="w-12 px-1 py-1 rounded border font-mono text-[11px]"
                            style={surfaceInputStyle}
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
                            {pick('Tracejada', 'Dashed')}
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">
                      {pick('Pontos Marcados (Designação e Posição do Rótulo)', 'Marked Points (Label & Position)')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpec((s) => {
                          const nextChar = String.fromCharCode(65 + (s.points.length % 26));
                          return {
                            ...s,
                            points: [
                              ...s.points,
                              {
                                id: `pt-${Date.now()}`,
                                x: 0,
                                y: 0,
                                label: nextChar,
                                showCoords: true,
                                labelDx: 8,
                                labelDy: -8,
                                filled: true,
                                color: '#0F172A',
                              },
                            ],
                          };
                        })
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline"
                    >
                      <Plus className="w-3 h-3" /> {pick('Adicionar ponto', 'Add point')}
                    </button>
                  </div>
                  <div className="space-y-2">
                    {spec.points.map((pt, idx) => {
                      const dx = typeof pt.labelDx === 'number' ? pt.labelDx : 8;
                      const dy = typeof pt.labelDy === 'number' ? pt.labelDy : -8;
                      const showCoords = pt.showCoords !== false;
                      const desig = (pt.label || '').trim();
                      const previewTag = showCoords
                        ? desig
                          ? /\([^)]*\)/.test(desig)
                            ? desig
                            : `${desig}(${pt.x}, ${pt.y})`
                          : `(${pt.x}, ${pt.y})`
                        : desig || '—';
                      const nudge = (ddx: number, ddy: number) => {
                        const next = [...spec.points];
                        next[idx] = { ...pt, labelDx: dx + ddx, labelDy: dy + ddy };
                        setSpec({ ...spec, points: next });
                      };
                      return (
                        <div
                          key={pt.id}
                          className="p-2 rounded border space-y-1.5"
                          style={inputStyle}
                        >
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={pt.color}
                              onChange={(e) => {
                                const next = [...spec.points];
                                next[idx] = { ...pt, color: e.target.value };
                                setSpec({ ...spec, points: next });
                              }}
                              className="w-5 h-5 rounded border-0 cursor-pointer shrink-0"
                              title={pick('Cor do ponto', 'Point color')}
                            />
                            <input
                              type="text"
                              value={pt.label}
                              onChange={(e) => {
                                const next = [...spec.points];
                                next[idx] = { ...pt, label: e.target.value };
                                setSpec({ ...spec, points: next });
                              }}
                              placeholder="A"
                              aria-label={pick(`Designação do ponto ${idx + 1}`, `Label of point ${idx + 1}`)}
                              title={pick(
                                'Designação do ponto (ex.: A, P, V). As coordenadas (x, y) são anexadas automaticamente.',
                                'Point label (e.g., A, P, V). Coordinates (x, y) are appended automatically.'
                              )}
                              className="w-12 px-1.5 py-1 rounded border text-xs font-semibold text-center"
                              style={surfaceInputStyle}
                            />
                            <input
                              type="number"
                              step="0.5"
                              value={pt.x}
                              aria-label={pick(`Coordenada X do ponto ${idx + 1}`, `X coordinate of point ${idx + 1}`)}
                              onChange={(e) => {
                                const next = [...spec.points];
                                next[idx] = { ...pt, x: Number(e.target.value) };
                                setSpec({ ...spec, points: next });
                              }}
                              className="w-14 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
                              style={surfaceInputStyle}
                            />
                            <input
                              type="number"
                              step="0.5"
                              value={pt.y}
                              aria-label={pick(`Coordenada Y do ponto ${idx + 1}`, `Y coordinate of point ${idx + 1}`)}
                              onChange={(e) => {
                                const next = [...spec.points];
                                next[idx] = { ...pt, y: Number(e.target.value) };
                                setSpec({ ...spec, points: next });
                              }}
                              className="w-14 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
                              style={surfaceInputStyle}
                            />
                            <span
                              className="flex-1 text-[11px] font-mono text-[var(--text-subtle)] truncate px-1"
                              title={pick('Texto exibido no gráfico', 'Text shown on chart')}
                            >
                              {previewTag}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setSpec({
                                  ...spec,
                                  points: spec.points.filter((_, i) => i !== idx),
                                })
                              }
                              className="p-1 text-[var(--danger-ink)] cursor-pointer shrink-0"
                              title={pick('Remover ponto', 'Remove point')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={showCoords}
                                onChange={(e) => {
                                  const next = [...spec.points];
                                  next[idx] = { ...pt, showCoords: e.target.checked };
                                  setSpec({ ...spec, points: next });
                                }}
                              />
                              {pick('Mostrar', 'Show')} ({pt.x}, {pt.y})
                            </label>
                            <div
                              className="flex items-center gap-0.5"
                              title={pick(
                                'Ajustar posição do texto para evitar cortes pelas linhas',
                                'Nudge label position to avoid line overlap'
                              )}
                            >
                              <span className="text-[10px] text-[var(--text-subtle)] mr-1">
                                {pick('Posição:', 'Offset:')}
                              </span>
                              <button
                                type="button"
                                onClick={() => nudge(-5, 0)}
                                aria-label={pick(
                                  `Mover texto do ponto ${pt.label || idx + 1} para esquerda`,
                                  `Move point ${pt.label || idx + 1} label left`
                                )}
                                className="p-1 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                                style={surfaceInputStyle}
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => nudge(0, -5)}
                                aria-label={pick(
                                  `Mover texto do ponto ${pt.label || idx + 1} para cima`,
                                  `Move point ${pt.label || idx + 1} label up`
                                )}
                                className="p-1 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                                style={surfaceInputStyle}
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => nudge(0, 5)}
                                aria-label={pick(
                                  `Mover texto do ponto ${pt.label || idx + 1} para baixo`,
                                  `Move point ${pt.label || idx + 1} label down`
                                )}
                                className="p-1 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                                style={surfaceInputStyle}
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => nudge(5, 0)}
                                aria-label={pick(
                                  `Mover texto do ponto ${pt.label || idx + 1} para direita`,
                                  `Move point ${pt.label || idx + 1} label right`
                                )}
                                className="p-1 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                                style={surfaceInputStyle}
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...spec.points];
                                  next[idx] = { ...pt, labelDx: 8, labelDy: -8 };
                                  setSpec({ ...spec, points: next });
                                }}
                                title={pick('Repor deslocamento do rótulo', 'Reset label offset')}
                                className="p-1 rounded border hover:bg-[var(--bg-surface)] cursor-pointer ml-0.5"
                                style={surfaceInputStyle}
                              >
                                <RotateCcw className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB DADOS: FRACTIONS */}
            {activeTab === 'dados' && spec.kind === 'fractions' && (
              <FractionControlsPanel
                spec={spec}
                tab="dados"
                onChange={setSpec}
                inputStyle={inputStyle}
                surfaceInputStyle={surfaceInputStyle}
              />
            )}

            {/* TAB DADOS: SETS */}
            {activeTab === 'dados' && spec.kind === 'sets' && (
              <SetsControlsPanel
                spec={spec}
                tab="dados"
                onChange={setSpec}
                inputStyle={inputStyle}
                surfaceInputStyle={surfaceInputStyle}
              />
            )}

            {/* TAB DADOS: NUMBER LINE */}
            {activeTab === 'dados' && spec.kind === 'number-line' && (
              <div className="space-y-3">
                {/* Interval Notation Standard Selector (PT vs BR) */}
                <div className="p-2.5 rounded border space-y-1.5" style={inputStyle}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {pick('Notação dos Intervalos', 'Interval Notation')}
                    </span>
                    <div
                      role="group"
                      aria-label={pick(
                        'Notação de intervalos Portuguesa ou Brasileira',
                        'Portuguese or Brazilian interval notation'
                      )}
                      id="interval-notation-toggle"
                      className="inline-flex rounded border p-0.5 gap-0.5"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {(
                        [
                          ['pt', pick('Portuguesa [a, b[', 'Portuguese [a, b[')],
                          ['br', pick('Brasileira [a, b)', 'Brazilian / Intl [a, b)')],
                        ] as const
                      ).map(([code, label]) => {
                        const active = (spec.intervalNotation || 'pt') === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            data-interval-notation={code}
                            onClick={() =>
                              setSpec((s) => ({
                                ...s,
                                intervalNotation: code as IntervalNotationStandard,
                                numberLineIntervals: s.numberLineIntervals.map((item) =>
                                  item.autoLabel !== false
                                    ? {
                                        ...item,
                                        label: formatIntervalNotation(
                                          item,
                                          code,
                                          s.decimalPlaces
                                        ),
                                      }
                                    : item
                                ),
                              }))
                            }
                            className="px-2 py-1 rounded text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors"
                            style={{
                              backgroundColor: active ? 'var(--accent-ink)' : 'transparent',
                              color: active ? '#FFFFFF' : 'var(--text-ink)',
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">
                    {(spec.intervalNotation || 'pt') === 'pt'
                      ? pick(
                          'Padrão de Portugal: colchetes invertidos para aberto (]a, b[, [a, +∞[).',
                          'Portuguese standard: inverted brackets for open ends (]a, b[, [a, +∞[).'
                        )
                      : pick(
                          'Padrão do Brasil: parênteses curvos para aberto ((a, b), [a, +∞)).',
                          'Brazilian / International standard: parentheses for open ends ((a, b), [a, +∞)).'
                        )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">
                      {pick('Intervalos (Finitos ou Infinitos)', 'Intervals (Finite or Infinite)')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpec((s) => {
                          const notation = s.intervalNotation || 'pt';
                          const newIv: NumberLineIntervalSpec = {
                            id: `iv-${Date.now()}`,
                            from: 0,
                            to: 4,
                            leftInclusive: true,
                            rightInclusive: false,
                            leftRay: false,
                            rightRay: false,
                            autoLabel: true,
                            color: currentPalette[s.numberLineIntervals.length % currentPalette.length],
                            label: '',
                          };
                          newIv.label = formatIntervalNotation(newIv, notation, s.decimalPlaces);
                          return {
                            ...s,
                            numberLineIntervals: [...s.numberLineIntervals, newIv],
                          };
                        })
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline"
                    >
                      <Plus className="w-3 h-3" /> {pick('Intervalo', 'Interval')}
                    </button>
                  </div>
                  {spec.numberLineIntervals.map((iv, idx) => {
                    const notation = spec.intervalNotation || 'pt';
                    const updateIv = (patch: Partial<NumberLineIntervalSpec>, keepManualLabel = false) => {
                      const next = [...spec.numberLineIntervals];
                      const updated: NumberLineIntervalSpec = { ...iv, ...patch };
                      if (!keepManualLabel && updated.autoLabel !== false) {
                        updated.label = formatIntervalNotation(updated, notation, spec.decimalPlaces);
                      }
                      next[idx] = updated;
                      setSpec({ ...spec, numberLineIntervals: next });
                    };

                    const openLeftSym = notation === 'pt' ? ']' : '(';
                    const openRightSym = notation === 'pt' ? '[' : ')';
                    const displayLabel =
                      iv.autoLabel !== false
                        ? formatIntervalNotation(iv, notation, spec.decimalPlaces)
                        : iv.label;

                    return (
                      <div
                        key={iv.id}
                        className="p-2 rounded border space-y-2 mb-2"
                        style={inputStyle}
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={iv.color}
                            onChange={(e) => updateIv({ color: e.target.value }, true)}
                            className="w-6 h-6 rounded border-0 cursor-pointer shrink-0"
                            title={pick('Cor do intervalo', 'Interval color')}
                          />
                          <input
                            type="number"
                            value={iv.from}
                            disabled={!!iv.leftRay}
                            onChange={(e) => updateIv({ from: Number(e.target.value) })}
                            aria-label={pick(`Extremo esquerdo do intervalo ${idx + 1}`, `Left endpoint of interval ${idx + 1}`)}
                            title={
                              iv.leftRay
                                ? pick('Extremo esquerdo em -∞', 'Left endpoint at -∞')
                                : pick('Valor inicial', 'Start value')
                            }
                            className="w-14 px-1.5 py-1 rounded border font-mono tabular-nums text-xs disabled:opacity-45"
                            style={surfaceInputStyle}
                          />
                          <span className="text-[11px] text-[var(--text-subtle)]">{pick('até', 'to')}</span>
                          <input
                            type="number"
                            value={iv.to}
                            disabled={!!iv.rightRay}
                            onChange={(e) => updateIv({ to: Number(e.target.value) })}
                            aria-label={pick(`Extremo direito do intervalo ${idx + 1}`, `Right endpoint of interval ${idx + 1}`)}
                            title={
                              iv.rightRay
                                ? pick('Extremo direito em +∞', 'Right endpoint at +∞')
                                : pick('Valor final', 'End value')
                            }
                            className="w-14 px-1.5 py-1 rounded border font-mono tabular-nums text-xs disabled:opacity-45"
                            style={surfaceInputStyle}
                          />
                          <input
                            type="text"
                            value={displayLabel}
                            onChange={(e) =>
                              updateIv({ label: e.target.value, autoLabel: false }, true)
                            }
                            aria-label={pick(`Rótulo do intervalo ${idx + 1}`, `Label of interval ${idx + 1}`)}
                            className="flex-1 min-w-0 px-1.5 py-1 rounded border font-mono text-xs"
                            style={surfaceInputStyle}
                          />
                          {iv.autoLabel === false && (
                            <button
                              type="button"
                              onClick={() => updateIv({ autoLabel: true })}
                              title={pick('Sincronizar etiqueta automática com a notação', 'Sync auto label with notation')}
                              className="px-1.5 py-1 rounded border text-[10px] cursor-pointer whitespace-nowrap"
                              style={surfaceInputStyle}
                            >
                              Auto
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setSpec({
                                ...spec,
                                numberLineIntervals: spec.numberLineIntervals.filter(
                                  (_, i) => i !== idx
                                ),
                              })
                            }
                            className="p-1 text-[var(--danger-ink)] cursor-pointer shrink-0"
                            title={pick('Remover intervalo', 'Remove interval')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!iv.leftRay}
                              onChange={(e) => updateIv({ leftRay: e.target.checked })}
                            />
                            {pick('Infinito à esquerda (-∞)', 'Infinite left (-∞)')}
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!iv.rightRay}
                              onChange={(e) => updateIv({ rightRay: e.target.checked })}
                            />
                            {pick('Infinito à direita (+∞)', 'Infinite right (+∞)')}
                          </label>
                          <label
                            className={`flex items-center gap-1.5 ${
                              iv.leftRay ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={!!iv.leftRay}
                              checked={iv.leftInclusive}
                              onChange={(e) => updateIv({ leftInclusive: e.target.checked })}
                            />
                            {pick('Esq. fechado', 'Left closed')} ● ({iv.leftInclusive ? '[' : openLeftSym})
                          </label>
                          <label
                            className={`flex items-center gap-1.5 ${
                              iv.rightRay ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={!!iv.rightRay}
                              checked={iv.rightInclusive}
                              onChange={(e) => updateIv({ rightInclusive: e.target.checked })}
                            />
                            {pick('Dir. fechado', 'Right closed')} ● ({iv.rightInclusive ? ']' : openRightSym})
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Interval Set Operation (Hatching) */}
                <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
                  <div>
                    <label htmlFor="nl-set-op" className="block font-semibold mb-1">
                      {pick('Operação entre Intervalos (Hachura)', 'Interval Set Operation (Hatching)')}
                    </label>
                    <select
                      id="nl-set-op"
                      value={spec.numberLineSetOp || 'none'}
                      onChange={(e) =>
                        setSpec({
                          ...spec,
                          numberLineSetOp: e.target.value as NumberLineSetOp,
                        })
                      }
                      className="w-full p-1.5 rounded border text-xs"
                      style={surfaceInputStyle}
                    >
                      <option value="none">{pick('Nenhuma (mostrar apenas intervalos)', 'None (intervals only)')}</option>
                      <option value="intersection">{pick('Interseção (A ∩ B)', 'Intersection (A ∩ B)')}</option>
                      <option value="union">{pick('Reunião (A ∪ B)', 'Union (A ∪ B)')}</option>
                      <option value="diff-ab">{pick('Diferença (A \\ B)', 'Difference (A \\ B)')}</option>
                      <option value="diff-ba">{pick('Diferença (B \\ A)', 'Difference (B \\ A)')}</option>
                      <option value="sym-diff">{pick('Diferença Simétrica (A △ B)', 'Symmetric Difference (A △ B)')}</option>
                    </select>
                  </div>
                  {(spec.numberLineSetOp || 'none') !== 'none' && (
                    <div>
                      <label htmlFor="nl-hatch-height" className="block font-medium mb-1">
                        {pick('Altura da hachura', 'Hatching height')}
                      </label>
                      <select
                        id="nl-hatch-height"
                        value={spec.numberLineHatchHeightMode || 'low'}
                        onChange={(e) =>
                          setSpec({
                            ...spec,
                            numberLineHatchHeightMode: e.target.value as 'low' | 'highest-bar',
                          })
                        }
                        className="w-full p-1.5 rounded border text-xs"
                        style={surfaceInputStyle}
                      >
                        <option value="low">{pick('Base junto à reta', 'Base along the line')}</option>
                        <option value="highest-bar">
                          {pick('Até às barras mais altas (sem ultrapassar)', 'Up to tallest bars (without exceeding)')}
                        </option>
                      </select>
                    </div>
                  )}
                  {(spec.numberLineSetOp || 'none') !== 'none' &&
                    spec.numberLineIntervals.length < 2 && (
                      <div className="text-[10.5px] text-amber-700 dark:text-amber-300">
                        {pick(
                          'Adicione pelo menos 2 intervalos acima (A e B) para hachurar o resultado na reta.',
                          'Add at least 2 intervals above (A and B) to hatch the result on the line.'
                        )}
                      </div>
                    )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">
                      {pick('Marcadores Pontuais (Frações & Decimais)', 'Point Markers (Fractions & Decimals)')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpec((s) => ({
                          ...s,
                          numberLineMarkers: [
                            ...s.numberLineMarkers,
                            {
                              id: `mk-${Date.now()}`,
                              value: 0.75,
                              label: '3/4',
                              kind: 'closed-dot',
                              color: '#B45309',
                              displayMode: 'fraction',
                              fractionNum: 3,
                              fractionDen: 4,
                              position: 'below',
                            },
                          ],
                        }))
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline"
                    >
                      <Plus className="w-3 h-3" /> {pick('Marcador', 'Marker')}
                    </button>
                  </div>
                  {spec.numberLineMarkers.map((mk, idx) => {
                    const dMode = mk.displayMode || 'text';
                    const pos = mk.position === 'above' ? 'above' : 'below';
                    return (
                      <div
                        key={mk.id}
                        className="p-2 rounded border space-y-1.5 mb-1.5"
                        style={inputStyle}
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={mk.color}
                            onChange={(e) => {
                              const next = [...spec.numberLineMarkers];
                              next[idx] = { ...mk, color: e.target.value };
                              setSpec({ ...spec, numberLineMarkers: next });
                            }}
                            className="w-6 h-6 rounded border-0 cursor-pointer shrink-0"
                            title={pick('Cor do marcador', 'Marker color')}
                          />
                          <select
                            value={dMode}
                            aria-label={pick(`Formato do marcador ${idx + 1}`, `Marker ${idx + 1} format`)}
                            onChange={(e) => {
                              const mode = e.target.value as 'text' | 'fraction' | 'decimal';
                              const next = [...spec.numberLineMarkers];
                              const fNum = mk.fractionNum ?? Math.round(mk.value * 4);
                              const fDen = mk.fractionDen && mk.fractionDen !== 0 ? mk.fractionDen : 4;
                              next[idx] = {
                                ...mk,
                                displayMode: mode,
                                fractionNum: fNum,
                                fractionDen: fDen,
                                value: mode === 'fraction' ? fNum / fDen : mk.value,
                              };
                              setSpec({ ...spec, numberLineMarkers: next });
                            }}
                            className="px-1.5 py-1 rounded border text-xs"
                            style={surfaceInputStyle}
                          >
                            <option value="text">{pick('Etiqueta livre', 'Free label')}</option>
                            <option value="fraction">{pick('Fração (a/b)', 'Fraction (a/b)')}</option>
                            <option value="decimal">Decimal</option>
                          </select>

                          {dMode === 'fraction' ? (
                            <div className="flex items-center gap-1 flex-1 min-w-0">
                              <input
                                type="number"
                                step="1"
                                value={mk.fractionNum ?? 3}
                                aria-label={pick(`Numerador do marcador ${idx + 1}`, `Marker ${idx + 1} numerator`)}
                                onChange={(e) => {
                                  const num = Number(e.target.value);
                                  const den = mk.fractionDen && mk.fractionDen !== 0 ? mk.fractionDen : 4;
                                  const next = [...spec.numberLineMarkers];
                                  next[idx] = {
                                    ...mk,
                                    fractionNum: num,
                                    value: Number.isFinite(num / den) ? num / den : mk.value,
                                  };
                                  setSpec({ ...spec, numberLineMarkers: next });
                                }}
                                className="w-12 px-1.5 py-1 rounded border font-mono tabular-nums text-xs text-center"
                                style={surfaceInputStyle}
                              />
                              <span className="font-bold text-xs">/</span>
                              <input
                                type="number"
                                min="1"
                                step="1"
                                value={mk.fractionDen ?? 4}
                                aria-label={pick(`Denominador do marcador ${idx + 1}`, `Marker ${idx + 1} denominator`)}
                                onChange={(e) => {
                                  const den = Math.max(1, Math.round(Number(e.target.value) || 1));
                                  const num = mk.fractionNum ?? 3;
                                  const next = [...spec.numberLineMarkers];
                                  next[idx] = {
                                    ...mk,
                                    fractionDen: den,
                                    value: num / den,
                                  };
                                  setSpec({ ...spec, numberLineMarkers: next });
                                }}
                                className="w-12 px-1.5 py-1 rounded border font-mono tabular-nums text-xs text-center"
                                style={surfaceInputStyle}
                              />
                            </div>
                          ) : (
                            <input
                              type="number"
                              step="any"
                              value={mk.value}
                              aria-label={pick(`Valor do marcador ${idx + 1}`, `Marker ${idx + 1} value`)}
                              onChange={(e) => {
                                const next = [...spec.numberLineMarkers];
                                next[idx] = { ...mk, value: Number(e.target.value) };
                                setSpec({ ...spec, numberLineMarkers: next });
                              }}
                              className="w-20 px-1.5 py-1 rounded border font-mono tabular-nums text-xs"
                              style={surfaceInputStyle}
                            />
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setSpec({
                                ...spec,
                                numberLineMarkers: spec.numberLineMarkers.filter((_, i) => i !== idx),
                              })
                            }
                            className="p-1 text-[var(--danger-ink)] cursor-pointer ml-auto shrink-0"
                            title={pick('Remover marcador', 'Remove marker')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <select
                            value={mk.kind}
                            onChange={(e) => {
                              const next = [...spec.numberLineMarkers];
                              next[idx] = {
                                ...mk,
                                kind: e.target.value as 'closed-dot' | 'open-dot' | 'tick-label',
                              };
                              setSpec({ ...spec, numberLineMarkers: next });
                            }}
                            className="px-1.5 py-1 rounded border text-[11px]"
                            style={surfaceInputStyle}
                          >
                            <option value="closed-dot">{pick('Bola ●', 'Closed ●')}</option>
                            <option value="open-dot">{pick('Aberta ○', 'Open ○')}</option>
                          </select>
                          <select
                            value={pos}
                            aria-label={pick(`Posição do marcador ${idx + 1}`, `Marker ${idx + 1} position`)}
                            onChange={(e) => {
                              const next = [...spec.numberLineMarkers];
                              next[idx] = { ...mk, position: e.target.value as 'below' | 'above' };
                              setSpec({ ...spec, numberLineMarkers: next });
                            }}
                            className="px-1.5 py-1 rounded border text-[11px]"
                            style={surfaceInputStyle}
                          >
                            <option value="below">{pick('Abaixo da reta', 'Below line')}</option>
                            <option value="above">{pick('Acima da reta', 'Above line')}</option>
                          </select>
                          {dMode !== 'fraction' && (
                            <input
                              type="text"
                              value={mk.label}
                              placeholder={
                                dMode === 'decimal'
                                  ? pick('Prefixo (opc.)', 'Prefix (opt.)')
                                  : pick('Rótulo', 'Label')
                              }
                              onChange={(e) => {
                                const next = [...spec.numberLineMarkers];
                                next[idx] = { ...mk, label: e.target.value };
                                setSpec({ ...spec, numberLineMarkers: next });
                              }}
                              className="flex-1 min-w-0 px-1.5 py-1 rounded border text-xs"
                              style={surfaceInputStyle}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB DADOS: LINE & BAR */}
            {activeTab === 'dados' && (spec.kind === 'line' || spec.kind === 'bar') && (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">{pick('Séries Numéricas', 'Data Series')}</span>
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
                                label: pick(`Série ${nextIdx + 1}`, `Series ${nextIdx + 1}`),
                                color: currentPalette[nextIdx % currentPalette.length],
                                values: cats.map((_, i) => 20 + i * 10),
                              },
                            ],
                          };
                        })
                      }
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" /> {pick('Nova Série', 'New Series')}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {dataSeries.map((ser, sIdx) => (
                      <div
                        key={ser.id}
                        className="flex items-center gap-1.5 p-1.5 rounded border"
                        style={inputStyle}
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
                          title={pick('Cor da série', 'Series color')}
                        />
                        <input
                          type="text"
                          value={ser.label}
                          onChange={(e) => {
                            const next = [...dataSeries];
                            next[sIdx] = { ...ser, label: e.target.value };
                            setSpec({ ...spec, dataSeries: next });
                          }}
                          placeholder={pick(`Série ${sIdx + 1}`, `Series ${sIdx + 1}`)}
                          className="flex-1 min-w-0 px-2 py-1 rounded border text-xs"
                          style={surfaceInputStyle}
                        />
                        {spec.kind === 'line' && (
                          <div className="flex items-center gap-2 shrink-0">
                            <input
                              type="number"
                              min={0.5}
                              max={8}
                              step={0.5}
                              value={ser.strokeWidth ?? spec.lineStrokeWidth ?? 2.3}
                              aria-label={pick(`Espessura da linha ${ser.label}`, `Line width for ${ser.label}`)}
                              title={pick('Espessura desta linha (px)', 'Width of this line (px)')}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const w = Number(raw);
                                const next = [...dataSeries];
                                next[sIdx] = {
                                  ...ser,
                                  strokeWidth:
                                    raw === ''
                                      ? undefined
                                      : Number.isFinite(w) && w >= 0.5
                                      ? w
                                      : ser.strokeWidth,
                                };
                                setSpec({ ...spec, dataSeries: next });
                              }}
                              className="w-12 px-1 py-0.5 rounded border font-mono tabular-nums text-[11px] text-center"
                              style={surfaceInputStyle}
                            />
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
                              {pick('Tracejada', 'Dashed')}
                            </label>
                          </div>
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
                            title={pick('Remover série', 'Remove series')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold">{pick('Tabela de Valores', 'Data Table')}</span>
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
                      <Plus className="w-3 h-3" /> {pick('Adicionar Linha', 'Add Row')}
                    </button>
                  </div>

                  <div
                    className="rounded border overflow-x-auto"
                    style={inputStyle}
                  >
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="border-b" style={{ borderColor: 'var(--border-hairline)' }}>
                          <th className="text-left px-2 py-1.5 font-semibold text-[var(--text-subtle)]">
                            {pick('Categoria', 'Category')}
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
                                aria-label={pick(`Categoria ${rIdx + 1}`, `Category ${rIdx + 1}`)}
                                className="w-24 px-1.5 py-1 rounded border text-xs"
                                style={surfaceInputStyle}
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
                                  style={surfaceInputStyle}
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
                                  title={pick('Remover linha', 'Remove row')}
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
                  <span className="font-semibold">
                    {pick('Séries de Dispersão (X, Y)', 'Scatter Series (X, Y)')}
                  </span>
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
                              label: pick(`Amostra ${idx + 1}`, `Sample ${idx + 1}`),
                              color: currentPalette[idx % currentPalette.length],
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
                    <Plus className="w-3 h-3" /> {pick('Nova Série', 'New Series')}
                  </button>
                </div>

                {dataSeries.map((ser, sIdx) => {
                  const pts = ser.xyPoints || [];
                  return (
                    <div
                      key={ser.id}
                      className="p-2.5 rounded border space-y-2"
                      style={inputStyle}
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
                          placeholder={pick('Nome da amostra', 'Sample name')}
                          className="flex-1 min-w-0 px-2 py-1 rounded border text-xs"
                          style={surfaceInputStyle}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...dataSeries];
                            const last = pts[pts.length - 1] || { x: 0, y: 0 };
                            next[sIdx] = {
                              ...ser,
                              xyPoints: [
                                ...pts,
                                { x: Number((last.x + 1).toFixed(1)), y: Number((last.y + 1).toFixed(1)) },
                              ],
                            };
                            setSpec({ ...spec, dataSeries: next });
                          }}
                          className="px-2 py-1 rounded border text-[11px] text-[var(--accent-ink)] cursor-pointer whitespace-nowrap"
                          style={surfaceInputStyle}
                        >
                          {pick('+ Ponto', '+ Point')}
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
                            title={pick('Remover série', 'Remove series')}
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
                              style={surfaceInputStyle}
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
                              style={surfaceInputStyle}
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
                                title={pick('Remover ponto', 'Remove point')}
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

            {/* CSV / TSV Importer for Data Charts (line, bar, scatter, pie) */}
            {activeTab === 'dados' && isDataChart && (
              <div className="rounded border p-2.5 space-y-2" style={inputStyle}>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setCsvOpen((v) => !v)}
                    className="flex items-center gap-1.5 font-semibold text-xs cursor-pointer text-[var(--accent-ink)]"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>
                      {csvOpen
                        ? pick('Ocultar importador CSV/TSV', 'Hide CSV/TSV importer')
                        : pick('Importar dados CSV / Excel', 'Import CSV / Excel data')}
                    </span>
                  </button>
                  {csvOpen && (
                    <button
                      type="button"
                      onClick={() => {
                        setCsvText(
                          spec.kind === 'scatter'
                            ? isEn
                              ? SAMPLE_CSV_SCATTER_EN
                              : SAMPLE_CSV_SCATTER
                            : spec.kind === 'pie'
                            ? isEn
                              ? SAMPLE_CSV_PIE_EN
                              : SAMPLE_CSV_PIE
                            : isEn
                            ? SAMPLE_CSV_TABULAR_EN
                            : SAMPLE_CSV_TABULAR
                        );
                        setCsvFeedback(null);
                      }}
                      className="text-[11px] text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {pick('Exemplo', 'Example')}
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
                          ? pick(
                              'Cole duas colunas (X;Y ou X,Y) com cabeçalho na 1.ª linha...',
                              'Paste two columns (X;Y or X,Y) with header on row 1...'
                            )
                          : spec.kind === 'pie'
                          ? pick(
                              'Cole duas colunas (Categoria;Valor) com cabeçalho na 1.ª linha...',
                              'Paste two columns (Category;Value) with header on row 1...'
                            )
                          : pick(
                              'Cole tabela (Categoria;Série 1;Série 2) com cabeçalho na 1.ª linha...',
                              'Paste table (Category;Series 1;Series 2) with header on row 1...'
                            )
                      }
                      className="w-full p-2 rounded border font-mono text-[11px]"
                      style={surfaceInputStyle}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleApplyCsv}
                        className="px-2.5 py-1 rounded text-[11px] font-medium text-white cursor-pointer whitespace-nowrap"
                        style={{ backgroundColor: 'var(--accent-ink)' }}
                      >
                        {pick('Aplicar dados colados', 'Apply pasted data')}
                      </button>
                      {csvFeedback && (
                        <span className="text-[11px] text-[var(--text-muted)]">{csvFeedback}</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB EIXOS & OPÇÕES ESPECÍFICAS */}
            {activeTab === 'eixos' && (
              <div className="space-y-3">
                {spec.kind === 'fractions' ? (
                  <FractionControlsPanel
                    spec={spec}
                    tab="eixos"
                    onChange={setSpec}
                    inputStyle={inputStyle}
                    surfaceInputStyle={surfaceInputStyle}
                  />
                ) : spec.kind === 'sets' ? (
                  <SetsControlsPanel
                    spec={spec}
                    tab="eixos"
                    onChange={setSpec}
                    inputStyle={inputStyle}
                    surfaceInputStyle={surfaceInputStyle}
                  />
                ) : spec.kind === 'pie' ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block mb-1 font-medium" htmlFor="pie-label-mode">
                          {pick('Conteúdo dos rótulos', 'Label content')}
                        </label>
                        <select
                          id="pie-label-mode"
                          value={spec.pieLabelMode || 'label-percent'}
                          onChange={(e) =>
                            setSpec({
                              ...spec,
                              pieLabelMode: e.target.value as ChartBuilderSpec['pieLabelMode'],
                            })
                          }
                          className="w-full p-1.5 rounded border"
                          style={inputStyle}
                        >
                          <option value="label-percent">{pick('Categoria + %', 'Category + %')}</option>
                          <option value="percent">{pick('Apenas %', '% only')}</option>
                          <option value="value">{pick('Apenas Valor', 'Value only')}</option>
                          <option value="label-value">{pick('Categoria + Valor', 'Category + Value')}</option>
                          <option value="all">{pick('Categoria + Valor + %', 'Category + Value + %')}</option>
                          <option value="none">{pick('Sem rótulos', 'No labels')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block mb-1 font-medium" htmlFor="pie-label-pos">
                          {pick('Posição dos rótulos', 'Label position')}
                        </label>
                        <select
                          id="pie-label-pos"
                          value={spec.pieLabelPosition || 'outside'}
                          onChange={(e) =>
                            setSpec({
                              ...spec,
                              pieLabelPosition: e.target.value as 'outside' | 'inside',
                            })
                          }
                          className="w-full p-1.5 rounded border"
                          style={inputStyle}
                        >
                          <option value="outside">{pick('Externo (com linhas guia)', 'Outside (with leader lines)')}</option>
                          <option value="inside">{pick('Interno (dentro da fatia)', 'Inside (within slice)')}</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block mb-1 font-medium" htmlFor="pie-sort">
                          {pick('Ordenação das fatias', 'Slice sorting')}
                        </label>
                        <select
                          id="pie-sort"
                          value={spec.pieSortMode || 'none'}
                          onChange={(e) =>
                            setSpec({
                              ...spec,
                              pieSortMode: e.target.value as 'none' | 'desc' | 'asc',
                            })
                          }
                          className="w-full p-1.5 rounded border"
                          style={inputStyle}
                        >
                          <option value="none">{pick('Ordem da tabela', 'Table order')}</option>
                          <option value="desc">{pick('Maior → Menor', 'Largest → Smallest')}</option>
                          <option value="asc">{pick('Menor → Maior', 'Smallest → Largest')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block mb-1 font-medium" htmlFor="pie-stroke-w">
                          {pick('Borda entre fatias (px)', 'Slice border (px)')}
                        </label>
                        <input
                          id="pie-stroke-w"
                          type="number"
                          min={0}
                          max={5}
                          step={0.5}
                          value={spec.pieStrokeWidth ?? 2}
                          onChange={(e) =>
                            setSpec({ ...spec, pieStrokeWidth: Number(e.target.value) })
                          }
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={inputStyle}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex justify-between mb-1">
                          <label htmlFor="pie-start-angle">{pick('Ângulo inicial', 'Start angle')}</label>
                          <span className="font-mono">{spec.pieStartAngleDeg ?? -90}°</span>
                        </div>
                        <input
                          id="pie-start-angle"
                          type="range"
                          min={-180}
                          max={180}
                          step={15}
                          value={spec.pieStartAngleDeg ?? -90}
                          onChange={(e) =>
                            setSpec({ ...spec, pieStartAngleDeg: Number(e.target.value) })
                          }
                          className="w-full accent-[var(--accent-ink)] cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between mb-1">
                          <label htmlFor="pie-pad-angle">{pick('Folga entre fatias', 'Slice gap')}</label>
                          <span className="font-mono">{spec.piePadAngleDeg ?? 0}°</span>
                        </div>
                        <input
                          id="pie-pad-angle"
                          type="range"
                          min={0}
                          max={8}
                          step={0.5}
                          value={spec.piePadAngleDeg ?? 0}
                          onChange={(e) =>
                            setSpec({ ...spec, piePadAngleDeg: Number(e.target.value) })
                          }
                          className="w-full accent-[var(--accent-ink)] cursor-pointer"
                        />
                      </div>
                    </div>

                    {(spec.donutInnerRatio ?? 0) > 0.15 && (
                      <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
                        <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
                          {pick('Texto no Centro do Anel', 'Donut Center Text')}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block mb-1" htmlFor="donut-center-title">
                              {pick('Valor / Destaque central', 'Center value / highlight')}
                            </label>
                            <input
                              id="donut-center-title"
                              type="text"
                              value={spec.donutCenterTitle ?? ''}
                              onChange={(e) =>
                                setSpec({ ...spec, donutCenterTitle: e.target.value })
                              }
                              placeholder={pick('Ex.: 100% ou n=240', 'E.g., 100% or n=240')}
                              className="w-full p-1.5 rounded border text-xs"
                              style={surfaceInputStyle}
                            />
                          </div>
                          <div>
                            <label className="block mb-1" htmlFor="donut-center-sub">
                              {pick('Subtítulo central', 'Center subtitle')}
                            </label>
                            <input
                              id="donut-center-sub"
                              type="text"
                              value={spec.donutCenterSubtitle ?? ''}
                              onChange={(e) =>
                                setSpec({ ...spec, donutCenterSubtitle: e.target.value })
                              }
                              placeholder={pick('Ex.: Total', 'E.g., Total')}
                              className="w-full p-1.5 rounded border text-xs"
                              style={surfaceInputStyle}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : spec.kind === 'cartesian' ? (
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block mb-1">{pick('X Mín', 'X Min')}</label>
                        <input
                          type="number"
                          value={spec.xMin}
                          onChange={(e) => setSpec({ ...spec, xMin: Number(e.target.value) })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">{pick('X Máx', 'X Max')}</label>
                        <input
                          type="number"
                          value={spec.xMax}
                          onChange={(e) => setSpec({ ...spec, xMax: Number(e.target.value) })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">{pick('Passo X', 'X Step')}</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0.1"
                          value={spec.xStep}
                          onChange={(e) => setSpec({ ...spec, xStep: Number(e.target.value) || 1 })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={inputStyle}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block mb-1">{pick('Y Mín', 'Y Min')}</label>
                        <input
                          type="number"
                          value={spec.yMin}
                          onChange={(e) => setSpec({ ...spec, yMin: Number(e.target.value) })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">{pick('Y Máx', 'Y Max')}</label>
                        <input
                          type="number"
                          value={spec.yMax}
                          onChange={(e) => setSpec({ ...spec, yMax: Number(e.target.value) })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">{pick('Passo Y', 'Y Step')}</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0.1"
                          value={spec.yStep}
                          onChange={(e) => setSpec({ ...spec, yStep: Number(e.target.value) || 1 })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={inputStyle}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block mb-1">{pick('Rótulo Eixo X', 'X Axis Label')}</label>
                        <input
                          type="text"
                          value={spec.xLabel}
                          onChange={(e) => setSpec({ ...spec, xLabel: e.target.value })}
                          className="w-full p-1.5 rounded border"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">{pick('Rótulo Eixo Y', 'Y Axis Label')}</label>
                        <input
                          type="text"
                          value={spec.yLabel}
                          onChange={(e) => setSpec({ ...spec, yLabel: e.target.value })}
                          className="w-full p-1.5 rounded border"
                          style={inputStyle}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block mb-1">{pick('Notação vertical', 'Vertical notation')}</label>
                        <div
                          role="group"
                          aria-label={pick('Notação do eixo vertical f(x) ou y', 'Vertical axis notation f(x) or y')}
                          className="grid grid-cols-2 rounded border p-0.5 gap-0.5"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          {(
                            [
                              ['fx', 'f(x)'],
                              ['y', 'y'],
                            ] as const
                          ).map(([val, lbl]) => {
                            const active = (spec.cartesianFunctionNotation || 'fx') === val;
                            return (
                              <button
                                key={val}
                                type="button"
                                data-cartesian-notation={val}
                                onClick={() =>
                                  setSpec((s) => {
                                    const nextYLabel =
                                      s.yLabel === 'f(x)' || s.yLabel === 'y' || !s.yLabel.trim()
                                        ? val === 'y'
                                          ? 'y'
                                          : 'f(x)'
                                        : s.yLabel;
                                    const nextFns = s.functions.map((fn) => {
                                      if (val === 'y' && /^[a-z]\(x\)\s*=/.test(fn.label)) {
                                        return { ...fn, label: fn.label.replace(/^[a-z]\(x\)\s*=/, 'y =') };
                                      }
                                      if (val === 'fx' && /^y\s*=/.test(fn.label)) {
                                        return { ...fn, label: fn.label.replace(/^y\s*=/, 'f(x) =') };
                                      }
                                      return fn;
                                    });
                                    return {
                                      ...s,
                                      cartesianFunctionNotation: val,
                                      yLabel: nextYLabel,
                                      functions: nextFns,
                                    };
                                  })
                                }
                                className="py-1 px-2 rounded text-[11px] font-serif font-semibold cursor-pointer transition-colors"
                                style={{
                                  backgroundColor: active ? 'var(--accent-ink)' : 'transparent',
                                  color: active ? '#FFFFFF' : 'var(--text-ink)',
                                }}
                              >
                                {lbl}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <label className="block mb-1" htmlFor="cartesian-point-size">
                          {pick('Tamanho dos pontos', 'Point size')}
                        </label>
                        <select
                          id="cartesian-point-size"
                          value={spec.cartesianPointSize || 'large'}
                          onChange={(e) =>
                            setSpec({
                              ...spec,
                              cartesianPointSize: e.target.value as 'small' | 'medium' | 'large',
                            })
                          }
                          className="w-full p-1.5 rounded border text-xs"
                          style={inputStyle}
                        >
                          <option value="small">{pick('Pequeno', 'Small')}</option>
                          <option value="medium">{pick('Médio', 'Medium')}</option>
                          <option value="large">{pick('Grande (atual)', 'Large (current)')}</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={spec.showGrid}
                          onChange={(e) => setSpec({ ...spec, showGrid: e.target.checked })}
                        />
                        {pick('Mostrar grelha', 'Show grid')}
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={spec.showAxisArrows}
                          onChange={(e) => setSpec({ ...spec, showAxisArrows: e.target.checked })}
                        />
                        {pick('Setas nos eixos', 'Axis arrows')}
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={spec.cartesianShowFrame !== false}
                          onChange={(e) => setSpec({ ...spec, cartesianShowFrame: e.target.checked })}
                        />
                        {pick('Moldura externa', 'Outer frame')}
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!spec.cartesianShowOriginZero}
                          onChange={(e) => setSpec({ ...spec, cartesianShowOriginZero: e.target.checked })}
                        />
                        {pick('Mostrar “0” na origem', 'Show “0” at origin')}
                      </label>
                    </div>

                    {/* Tick label positioning */}
                    <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
                      <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
                        {pick('Posição da Legenda dos Traços', 'Tick Label Positioning')}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block mb-1" htmlFor="cartesian-x-tick-pos">
                            {pick('Números no eixo X', 'X-axis numbers')}
                          </label>
                          <select
                            id="cartesian-x-tick-pos"
                            value={spec.cartesianXTickPosition || 'below'}
                            onChange={(e) =>
                              setSpec({
                                ...spec,
                                cartesianXTickPosition: e.target.value as 'below' | 'above' | 'none',
                              })
                            }
                            className="w-full p-1.5 rounded border text-xs"
                            style={surfaceInputStyle}
                          >
                            <option value="below">{pick('Abaixo do eixo', 'Below axis')}</option>
                            <option value="above">{pick('Acima do eixo', 'Above axis')}</option>
                            <option value="none">{pick('Ocultar', 'Hide')}</option>
                          </select>
                        </div>
                        <div>
                          <label className="block mb-1" htmlFor="cartesian-y-tick-pos">
                            {pick('Números no eixo Y', 'Y-axis numbers')}
                          </label>
                          <select
                            id="cartesian-y-tick-pos"
                            value={spec.cartesianYTickPosition || 'left'}
                            onChange={(e) =>
                              setSpec({
                                ...spec,
                                cartesianYTickPosition: e.target.value as 'left' | 'right' | 'none',
                              })
                            }
                            className="w-full p-1.5 rounded border text-xs"
                            style={surfaceInputStyle}
                          >
                            <option value="left">{pick('À esquerda do eixo', 'Left of axis')}</option>
                            <option value="right">{pick('À direita do eixo', 'Right of axis')}</option>
                            <option value="none">{pick('Ocultar', 'Hide')}</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] mb-0.5">
                          <label htmlFor="cartesian-tick-offset">{pick('Afastamento dos números ao eixo', 'Tick label offset from axis')}</label>
                          <span className="font-mono">{spec.cartesianTickOffset ?? 0}px</span>
                        </div>
                        <input
                          id="cartesian-tick-offset"
                          type="range"
                          min={-6}
                          max={16}
                          step={1}
                          value={spec.cartesianTickOffset ?? 0}
                          onChange={(e) =>
                            setSpec({ ...spec, cartesianTickOffset: Number(e.target.value) })
                          }
                          className="w-full accent-[var(--accent-ink)] cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Aspect ratio 1:1 & Ruler Graduations */}
                    <div className="p-2.5 rounded border space-y-2.5" style={inputStyle}>
                      <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
                        {pick('Proporção & Régua Graduada dos Eixos', 'Aspect Ratio & Graduated Axis Ruler')}
                      </div>
                      <div className="flex items-center gap-2">
                        <label htmlFor="cartesian-aspect-mode" className="text-[11px] shrink-0">
                          {pick('Proporção visual (X : Y)', 'Visual aspect (X : Y)')}
                        </label>
                        <select
                          id="cartesian-aspect-mode"
                          value={spec.cartesianAspectMode || 'auto'}
                          onChange={(e) =>
                            setSpec({
                              ...spec,
                              cartesianAspectMode: e.target.value as ChartBuilderSpec['cartesianAspectMode'],
                            })
                          }
                          className="flex-1 p-1.5 rounded border text-xs"
                          style={surfaceInputStyle}
                        >
                          <option value="auto">{pick('Automática (preencher área)', 'Auto (fill area)')}</option>
                          <option value="1:1">{pick('1:1 (Unidades idênticas)', '1:1 (Equal units)')}</option>
                          <option value="2:1">{pick('2:1 (X mais largo)', '2:1 (Wider X)')}</option>
                          <option value="1:2">{pick('1:2 (Y mais alto)', '1:2 (Taller Y)')}</option>
                          <option value="custom">{pick('Personalizada…', 'Custom…')}</option>
                        </select>
                        {spec.cartesianAspectMode === 'custom' && (
                          <input
                            type="number"
                            min={0.2}
                            max={5}
                            step={0.1}
                            value={spec.cartesianAspectRatio ?? 1}
                            onChange={(e) =>
                              setSpec({
                                ...spec,
                                cartesianAspectRatio: Number(e.target.value) || 1,
                              })
                            }
                            aria-label={pick('Razão personalizada X:Y', 'Custom X:Y ratio')}
                            className="w-16 p-1 rounded border font-mono text-xs"
                            style={surfaceInputStyle}
                          />
                        )}
                      </div>

                      <div>
                        <div className="text-[11px] font-medium mb-1">
                          {pick('Marcas da régua graduada', 'Graduated ruler ticks')}
                        </div>
                        <div className="flex flex-wrap gap-3 text-[11px]">
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={spec.rulerShowUnits !== false}
                              onChange={(e) =>
                                setSpec({ ...spec, rulerShowUnits: e.target.checked })
                              }
                            />
                            {pick('Unidades (maiores)', 'Units (major)')}
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!spec.rulerShowHalves}
                              onChange={(e) =>
                                setSpec({ ...spec, rulerShowHalves: e.target.checked })
                              }
                            />
                            {pick('Meios 0,5 (médios)', 'Halves 0.5 (medium)')}
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!spec.rulerShowTenths}
                              onChange={(e) =>
                                setSpec({ ...spec, rulerShowTenths: e.target.checked })
                              }
                            />
                            {pick('Décimas 0,1 (menores)', 'Tenths 0.1 (minor)')}
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[11px] mb-0.5">
                            <label>{pick('Espessura dos eixos', 'Axis thickness')}</label>
                            <span className="font-mono">{(spec.axisThickness ?? 1.6).toFixed(1)}px</span>
                          </div>
                          <input
                            type="range"
                            min={0.8}
                            max={4.5}
                            step={0.2}
                            value={spec.axisThickness ?? 1.6}
                            onChange={(e) =>
                              setSpec({ ...spec, axisThickness: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--accent-ink)] cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-0.5">
                            <label>{pick('Espessura dos traços', 'Tick thickness')}</label>
                            <span className="font-mono">{(spec.tickThickness ?? 1.1).toFixed(1)}px</span>
                          </div>
                          <input
                            type="range"
                            min={0.5}
                            max={3.5}
                            step={0.2}
                            value={spec.tickThickness ?? 1.1}
                            onChange={(e) =>
                              setSpec({ ...spec, tickThickness: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--accent-ink)] cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                ) : spec.kind === 'number-line' ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block mb-1">{pick('Mínimo', 'Minimum')}</label>
                        <input
                          type="number"
                          value={spec.numberLineMin}
                          onChange={(e) => setSpec({ ...spec, numberLineMin: Number(e.target.value) })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">{pick('Máximo', 'Maximum')}</label>
                        <input
                          type="number"
                          value={spec.numberLineMax}
                          onChange={(e) => setSpec({ ...spec, numberLineMax: Number(e.target.value) })}
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">{pick('Passo', 'Step')}</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0.1"
                          value={spec.numberLineStep}
                          onChange={(e) =>
                            setSpec({ ...spec, numberLineStep: Number(e.target.value) || 1 })
                          }
                          className="w-full p-1.5 rounded border font-mono tabular-nums"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">{pick('Conjunto / Unidade', 'Set / Unit')}</label>
                        <input
                          type="text"
                          value={spec.numberLineUnitLabel}
                          onChange={(e) => setSpec({ ...spec, numberLineUnitLabel: e.target.value })}
                          className="w-full p-1.5 rounded border"
                          style={inputStyle}
                        />
                      </div>
                    </div>

                    <div className="p-2.5 rounded border space-y-2.5" style={inputStyle}>
                      <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
                        {pick('Régua Graduada & Espessuras da Reta', 'Graduated Ruler & Line Thickness')}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <label>{pick('Espessura do eixo', 'Axis thickness')}</label>
                            <span className="font-mono">{(spec.numberLineThickness ?? 2).toFixed(1)}px</span>
                          </div>
                          <input
                            type="range"
                            min={1.2}
                            max={4.5}
                            step={0.2}
                            value={spec.numberLineThickness ?? 2}
                            onChange={(e) =>
                              setSpec({ ...spec, numberLineThickness: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--accent-ink)] cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <label>{pick('Espessura dos traços', 'Tick thickness')}</label>
                            <span className="font-mono">{(spec.tickThickness ?? 1.2).toFixed(1)}px</span>
                          </div>
                          <input
                            type="range"
                            min={0.6}
                            max={3.5}
                            step={0.2}
                            value={spec.tickThickness ?? 1.2}
                            onChange={(e) =>
                              setSpec({ ...spec, tickThickness: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--accent-ink)] cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3 text-[11px]">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={spec.rulerShowUnits !== false}
                            onChange={(e) =>
                              setSpec({ ...spec, rulerShowUnits: e.target.checked })
                            }
                          />
                          {pick('Unidades', 'Units')}
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!spec.rulerShowHalves}
                            onChange={(e) =>
                              setSpec({ ...spec, rulerShowHalves: e.target.checked })
                            }
                          />
                          {pick('Meios (0,5)', 'Halves (0.5)')}
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!spec.rulerShowTenths}
                            onChange={(e) =>
                              setSpec({ ...spec, rulerShowTenths: e.target.checked })
                            }
                          />
                          {pick('Décimas (0,1)', 'Tenths (0.1)')}
                        </label>
                      </div>

                      {!spec.rulerShowTenths && (
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                            <input
                              type="checkbox"
                              checked={!!spec.numberLineShowSubticks}
                              onChange={(e) =>
                                setSpec({ ...spec, numberLineShowSubticks: e.target.checked })
                              }
                            />
                            {pick('Sub-divisões personalizadas', 'Custom subdivisions')}
                          </label>
                          {spec.numberLineShowSubticks && (
                            <select
                              value={spec.numberLineSubdivisions || 4}
                              onChange={(e) =>
                                setSpec({ ...spec, numberLineSubdivisions: Number(e.target.value) })
                              }
                              className="px-2 py-1 rounded border text-xs"
                              style={surfaceInputStyle}
                            >
                              <option value={2}>÷ 2</option>
                              <option value={4}>÷ 4</option>
                              <option value={5}>÷ 5</option>
                              <option value={10}>÷ 10</option>
                            </select>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="p-2.5 rounded border space-y-2.5" style={inputStyle}>
                      <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
                        {pick('Barras dos Intervalos & Delimitadores', 'Interval Bars & Delimiters')}
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <label htmlFor="nl-iv-elevation">{pick('Altura da barra superior', 'Upper bar elevation')}</label>
                          <span className="font-mono">{spec.numberLineIntervalElevation ?? 24}px</span>
                        </div>
                        <input
                          id="nl-iv-elevation"
                          type="range"
                          min={14}
                          max={60}
                          step={2}
                          value={spec.numberLineIntervalElevation ?? 24}
                          onChange={(e) =>
                            setSpec({
                              ...spec,
                              numberLineIntervalElevation: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[var(--accent-ink)] cursor-pointer"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <label>{pick('Espessura da barra', 'Bar thickness')}</label>
                            <span className="font-mono">
                              {(spec.numberLineIntervalStrokeWidth ?? 3.6).toFixed(1)}px
                            </span>
                          </div>
                          <input
                            type="range"
                            min={1.5}
                            max={8}
                            step={0.5}
                            value={spec.numberLineIntervalStrokeWidth ?? 3.6}
                            onChange={(e) =>
                              setSpec({
                                ...spec,
                                numberLineIntervalStrokeWidth: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[var(--accent-ink)] cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <label>{pick('Traços delimitadores', 'Delimiter lines')}</label>
                            <span className="font-mono">
                              {(spec.numberLineDropStrokeWidth ?? 1.2).toFixed(1)}px
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.5}
                            max={4.5}
                            step={0.2}
                            value={spec.numberLineDropStrokeWidth ?? 1.2}
                            onChange={(e) =>
                              setSpec({
                                ...spec,
                                numberLineDropStrokeWidth: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[var(--accent-ink)] cursor-pointer"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="nl-drop-style" className="text-[11px]">
                          {pick('Estilo dos traços delimitadores', 'Delimiter line style')}
                        </label>
                        <select
                          id="nl-drop-style"
                          value={spec.numberLineDropStyle || 'dashed'}
                          onChange={(e) =>
                            setSpec({
                              ...spec,
                              numberLineDropStyle: e.target.value as 'dashed' | 'solid',
                            })
                          }
                          className="px-2 py-1 rounded border text-xs"
                          style={surfaceInputStyle}
                        >
                          <option value="dashed">{pick('Tracejado', 'Dashed')}</option>
                          <option value="solid">{pick('Linha contínua', 'Solid line')}</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block mb-1">{pick('Rótulo Eixo X', 'X Axis Label')}</label>
                        <input
                          type="text"
                          value={spec.xLabel}
                          onChange={(e) => setSpec({ ...spec, xLabel: e.target.value })}
                          className="w-full p-1.5 rounded border"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="block mb-1">{pick('Rótulo Eixo Y', 'Y Axis Label')}</label>
                        <input
                          type="text"
                          value={spec.yLabel}
                          onChange={(e) => setSpec({ ...spec, yLabel: e.target.value })}
                          className="w-full p-1.5 rounded border"
                          style={inputStyle}
                        />
                      </div>
                    </div>

                    {/* Mode-Specific Rich Customizations */}
                    {spec.kind === 'line' && (
                      <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
                        <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
                          {pick('Personalização de Linhas', 'Line Customization')}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!spec.lineSmooth}
                              onChange={(e) => setSpec({ ...spec, lineSmooth: e.target.checked })}
                            />
                            {pick('Curvas suaves (Bezier)', 'Smooth curves (Bezier)')}
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!spec.lineAreaFill}
                              onChange={(e) => setSpec({ ...spec, lineAreaFill: e.target.checked })}
                            />
                            {pick('Preenchimento de área', 'Area fill')}
                          </label>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block mb-1">{pick('Marcador dos pontos', 'Point marker')}</label>
                            <select
                              value={spec.linePointShape || 'circle'}
                              onChange={(e) =>
                                setSpec({
                                  ...spec,
                                  linePointShape: e.target.value as ChartBuilderSpec['linePointShape'],
                                })
                              }
                              className="w-full p-1.5 rounded border"
                              style={surfaceInputStyle}
                            >
                              <option value="circle">{pick('Círculo', 'Circle')}</option>
                              <option value="square">{pick('Quadrado', 'Square')}</option>
                              <option value="diamond">{pick('Losango', 'Diamond')}</option>
                              <option value="none">{pick('Sem marcador', 'No marker')}</option>
                            </select>
                          </div>
                          <div>
                            <div className="flex justify-between mb-1">
                              <label htmlFor="line-global-stroke">{pick('Espessura da linha', 'Line thickness')}</label>
                              <span className="font-mono">{(spec.lineStrokeWidth ?? 2.3).toFixed(1)}px</span>
                            </div>
                            <input
                              id="line-global-stroke"
                              type="range"
                              min={0.5}
                              max={8}
                              step={0.5}
                              value={spec.lineStrokeWidth ?? 2.3}
                              onChange={(e) => {
                                const nextW = Number(e.target.value);
                                setSpec((s) => ({
                                  ...s,
                                  lineStrokeWidth: nextW,
                                  dataSeries: (s.dataSeries || []).map((ser) => ({
                                    ...ser,
                                    strokeWidth: nextW,
                                  })),
                                }));
                              }}
                              className="w-full accent-[var(--accent-ink)] cursor-pointer mt-1"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {spec.kind === 'bar' && (
                      <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
                        <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
                          {pick('Personalização de Barras', 'Bar Customization')}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block mb-1">{pick('Orientação', 'Orientation')}</label>
                            <select
                              value={spec.barOrientation || 'vertical'}
                              onChange={(e) =>
                                setSpec({
                                  ...spec,
                                  barOrientation: e.target.value as 'vertical' | 'horizontal',
                                })
                              }
                              className="w-full p-1.5 rounded border"
                              style={surfaceInputStyle}
                            >
                              <option value="vertical">{pick('Colunas Verticais', 'Vertical Columns')}</option>
                              <option value="horizontal">{pick('Barras Horizontais', 'Horizontal Bars')}</option>
                            </select>
                          </div>
                          <div className="flex items-end pb-1.5">
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={!!spec.barStacked}
                                onChange={(e) => setSpec({ ...spec, barStacked: e.target.checked })}
                              />
                              {pick('Empilhar séries', 'Stack series')}
                            </label>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <div className="flex justify-between mb-1">
                              <label>{pick('Raio dos cantos', 'Corner radius')}</label>
                              <span className="font-mono">{spec.barRadius ?? 2}px</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={10}
                              step={1}
                              value={spec.barRadius ?? 2}
                              onChange={(e) =>
                                setSpec({ ...spec, barRadius: Number(e.target.value) })
                              }
                              className="w-full accent-[var(--accent-ink)] cursor-pointer"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between mb-1">
                              <label>{pick('Largura relativa', 'Relative width')}</label>
                              <span className="font-mono">
                                {Math.round((spec.barWidthRatio ?? 0.72) * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={35}
                              max={90}
                              step={5}
                              value={Math.round((spec.barWidthRatio ?? 0.72) * 100)}
                              onChange={(e) =>
                                setSpec({ ...spec, barWidthRatio: Number(e.target.value) / 100 })
                              }
                              className="w-full accent-[var(--accent-ink)] cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {spec.kind === 'scatter' && (
                      <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
                        <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
                          {pick('Personalização da Dispersão', 'Scatter Customization')}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block mb-1">{pick('Forma dos pontos', 'Point shape')}</label>
                            <select
                              value={spec.scatterPointShape || 'circle'}
                              onChange={(e) =>
                                setSpec({
                                  ...spec,
                                  scatterPointShape: e.target.value as ChartBuilderSpec['scatterPointShape'],
                                })
                              }
                              className="w-full p-1.5 rounded border"
                              style={surfaceInputStyle}
                            >
                              <option value="circle">{pick('Círculo', 'Circle')}</option>
                              <option value="square">{pick('Quadrado', 'Square')}</option>
                              <option value="diamond">{pick('Losango', 'Diamond')}</option>
                              <option value="triangle">{pick('Triângulo', 'Triangle')}</option>
                            </select>
                          </div>
                          <div>
                            <div className="flex justify-between mb-1">
                              <label>{pick('Tamanho do ponto', 'Point size')}</label>
                              <span className="font-mono">{spec.scatterPointRadius ?? 4.8}px</span>
                            </div>
                            <input
                              type="range"
                              min={2.5}
                              max={9}
                              step={0.5}
                              value={spec.scatterPointRadius ?? 4.8}
                              onChange={(e) =>
                                setSpec({ ...spec, scatterPointRadius: Number(e.target.value) })
                              }
                              className="w-full accent-[var(--accent-ink)] cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col gap-2 pt-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={spec.showGrid}
                          onChange={(e) => setSpec({ ...spec, showGrid: e.target.checked })}
                        />
                        {pick('Mostrar grelha', 'Show grid')}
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
                        {pick('Escala automática dos eixos', 'Auto axis scale')}
                      </label>
                      {(spec.kind === 'line' || spec.kind === 'bar') && (
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={spec.kind === 'bar' ? spec.showDataValues !== false : !!spec.showDataValues}
                            onChange={(e) => setSpec({ ...spec, showDataValues: e.target.checked })}
                          />
                          {pick('Mostrar rótulos numéricos sobre os valores', 'Show value labels')}
                        </label>
                      )}
                      {spec.kind === 'scatter' && (
                        <>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={spec.showTrendline !== false}
                              onChange={(e) => setSpec({ ...spec, showTrendline: e.target.checked })}
                            />
                            {pick('Traçar reta de tendência linear (OLS, ≥ 3 pontos)', 'Draw linear trendline (OLS, ≥ 3 points)')}
                          </label>
                          {spec.showTrendline !== false && (
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={spec.scatterShowRegressionEq !== false}
                                onChange={(e) =>
                                  setSpec({ ...spec, scatterShowRegressionEq: e.target.checked })
                                }
                              />
                              {pick('Mostrar equação da reta e R² no gráfico', 'Show regression equation and R² on chart')}
                            </label>
                          )}
                        </>
                      )}
                    </div>

                    {spec.autoBounds === false && (
                      <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block mb-1">{pick('Y Mínimo', 'Y Minimum')}</label>
                            <input
                              type="number"
                              value={spec.yMin}
                              onChange={(e) => setSpec({ ...spec, yMin: Number(e.target.value) })}
                              className="w-full p-1.5 rounded border font-mono tabular-nums"
                              style={surfaceInputStyle}
                            />
                          </div>
                          <div>
                            <label className="block mb-1">{pick('Y Máximo', 'Y Maximum')}</label>
                            <input
                              type="number"
                              value={spec.yMax}
                              onChange={(e) => setSpec({ ...spec, yMax: Number(e.target.value) })}
                              className="w-full p-1.5 rounded border font-mono tabular-nums"
                              style={surfaceInputStyle}
                            />
                          </div>
                        </div>
                        {spec.kind === 'scatter' && (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block mb-1">{pick('X Mínimo', 'X Minimum')}</label>
                              <input
                                type="number"
                                value={spec.xMin}
                                onChange={(e) => setSpec({ ...spec, xMin: Number(e.target.value) })}
                                className="w-full p-1.5 rounded border font-mono tabular-nums"
                                style={surfaceInputStyle}
                              />
                            </div>
                            <div>
                              <label className="block mb-1">{pick('X Máximo', 'X Maximum')}</label>
                              <input
                                type="number"
                                value={spec.xMax}
                                onChange={(e) => setSpec({ ...spec, xMax: Number(e.target.value) })}
                                className="w-full p-1.5 rounded border font-mono tabular-nums"
                                style={surfaceInputStyle}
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

            {/* TAB TEXTOS E SETAS PERSONALIZADAS + EXPORTAR PNG */}
            {activeTab === 'textos' && (
              <TextsAndArrowsSection
                texts={spec.customTexts || []}
                onChangeTexts={(updater) =>
                  setSpec((prev) => ({
                    ...prev,
                    customTexts: updater(prev.customTexts || []),
                  }))
                }
                selectedTextId={selectedCustomTextId}
                onSelectTextId={setSelectedCustomTextId}
                arrows={spec.customArrows || []}
                onChangeArrows={(updater) =>
                  setSpec((prev) => ({
                    ...prev,
                    customArrows: updater(prev.customArrows || []),
                  }))
                }
                selectedArrowId={selectedCustomArrowId}
                onSelectArrowId={setSelectedCustomArrowId}
                activeSubMode={textsSubMode}
                onChangeSubMode={setTextsSubMode}
                inputStyle={inputStyle}
                surfaceInputStyle={surfaceInputStyle}
              />
            )}

            {/* TAB PERSONALIZAÇÃO & LEGENDA */}
            {activeTab === 'legenda' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <label className="block mb-1 font-medium">{pick('Título interno da figura', 'Figure internal title')}</label>
                    <input
                      type="text"
                      value={spec.title}
                      onChange={(e) => setSpec({ ...spec, title: e.target.value })}
                      className="w-full p-1.5 rounded border"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="block mb-1 font-medium">{pick('Alinhamento', 'Alignment')}</label>
                    <select
                      value={spec.titleAlign || 'center'}
                      onChange={(e) =>
                        setSpec({ ...spec, titleAlign: e.target.value as 'center' | 'left' })
                      }
                      className="w-full p-1.5 rounded border"
                      style={inputStyle}
                    >
                      <option value="center">{pick('Centrado', 'Centered')}</option>
                      <option value="left">{pick('Esquerda', 'Left')}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block mb-1 font-medium">{pick('Legenda normativa (APA/ABNT)', 'Caption (APA/ABNT)')}</label>
                  <input
                    type="text"
                    value={spec.caption}
                    onChange={(e) => setSpec({ ...spec, caption: e.target.value })}
                    className="w-full p-1.5 rounded border"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="block mb-1 font-medium">
                    {pick('Fonte (ex.: Elaboração própria / Dados INSEE)', 'Source (e.g., Own elaboration / Data INSEE)')}
                  </label>
                  <input
                    type="text"
                    value={spec.sourceNote}
                    onChange={(e) => setSpec({ ...spec, sourceNote: e.target.value })}
                    className="w-full p-1.5 rounded border"
                    style={inputStyle}
                  />
                </div>

                {(() => {
                  const showLegendPos =
                    spec.kind === 'cartesian' ||
                    spec.kind === 'line' ||
                    spec.kind === 'bar' ||
                    spec.kind === 'scatter' ||
                    spec.kind === 'pie';
                  const showGridStyle =
                    spec.kind === 'cartesian' ||
                    spec.kind === 'line' ||
                    spec.kind === 'bar' ||
                    spec.kind === 'scatter';
                  const showValueSuffix =
                    spec.kind === 'line' ||
                    spec.kind === 'bar' ||
                    spec.kind === 'scatter' ||
                    spec.kind === 'pie';
                  const showDecimalPlaces =
                    spec.kind !== 'fractions' && spec.kind !== 'sets';

                  return (
                    <>
                      <div className={`grid ${showLegendPos ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                        <div>
                          <label className="block mb-1 font-medium" htmlFor="chart-palette-select">
                            {pick('Paleta de Cores', 'Color Palette')}
                          </label>
                          <select
                            id="chart-palette-select"
                            value={spec.colorPaletteId || 'editorial'}
                            onChange={(e) =>
                              handleApplyPalette(e.target.value as ChartColorPaletteId)
                            }
                            className="w-full p-1.5 rounded border"
                            style={inputStyle}
                          >
                            {Object.entries(CHART_COLOR_PALETTES).map(([id, meta]) => (
                              <option key={id} value={id}>
                                {pick(meta.label, meta.labelEn)}
                              </option>
                            ))}
                          </select>
                        </div>
                        {showLegendPos && (
                          <div>
                            <label className="block mb-1 font-medium" htmlFor="chart-legend-pos">
                              {pick('Posição da legenda', 'Legend position')}
                            </label>
                            <select
                              id="chart-legend-pos"
                              value={spec.legendPosition || (spec.kind === 'pie' ? 'bottom' : 'top')}
                              onChange={(e) =>
                                setSpec({
                                  ...spec,
                                  legendPosition: e.target.value as ChartBuilderSpec['legendPosition'],
                                  legendOffsetX: 0,
                                  legendOffsetY: 0,
                                })
                              }
                              className="w-full p-1.5 rounded border"
                              style={inputStyle}
                            >
                              <option value="top">{pick('Topo', 'Top')}</option>
                              <option value="bottom">{pick('Base', 'Bottom')}</option>
                              <option value="right">{pick('Direita', 'Right')}</option>
                              <option value="none">{pick('Ocultar legenda', 'Hide legend')}</option>
                            </select>
                          </div>
                        )}
                      </div>

                      {showLegendPos && spec.legendPosition !== 'none' && (
                        <div className="p-2 rounded border space-y-2.5" style={{ borderColor: 'var(--border-color)' }}>
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="font-medium" htmlFor="chart-legend-scale-slider">
                                {pick('Tamanho da legenda (independente)', 'Legend scale (independent)')}
                              </label>
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[11px]">
                                  {Math.round((spec.legendScale ?? 1) * 100)}%
                                </span>
                                {Math.abs((spec.legendScale ?? 1) - 1) > 0.01 && (
                                  <button
                                    type="button"
                                    data-testid="chart-legend-scale-reset"
                                    onClick={() => setSpec({ ...spec, legendScale: 1 })}
                                    className="px-1.5 py-0.5 rounded border text-[10px] hover:bg-black/5 cursor-pointer"
                                    style={{ borderColor: 'var(--border-color)' }}
                                  >
                                    100%
                                  </button>
                                )}
                              </div>
                            </div>
                            <input
                              id="chart-legend-scale-slider"
                              data-testid="chart-legend-scale-slider"
                              type="range"
                              min={60}
                              max={200}
                              step={5}
                              value={Math.round((spec.legendScale ?? 1) * 100)}
                              onChange={(e) =>
                                setSpec({ ...spec, legendScale: Number(e.target.value) / 100 })
                              }
                              className="w-full accent-[var(--accent-ink)] cursor-pointer"
                            />
                          </div>

                          <div className="pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
                            {(() => {
                              const dx = spec.legendOffsetX ?? 0;
                              const dy = spec.legendOffsetY ?? 0;
                              const nudgeLegend = (ddx: number, ddy: number) =>
                                setSpec((prev) => ({
                                  ...prev,
                                  legendOffsetX: Math.max(-420, Math.min(420, (prev.legendOffsetX ?? 0) + ddx)),
                                  legendOffsetY: Math.max(-320, Math.min(320, (prev.legendOffsetY ?? 0) + ddy)),
                                }));

                              return (
                                <>
                                  <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <span className="font-medium text-[11px]">
                                      {pick('Movimentação fina da legenda', 'Fine legend positioning')}
                                    </span>
                                    <span
                                      data-testid="legend-offset-readout"
                                      className="font-mono text-[10.5px] opacity-80"
                                    >
                                      X: {dx > 0 ? `+${dx}` : dx}px · Y: {dy > 0 ? `+${dy}` : dy}px
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-1" title={pick('Ajustar posição da legenda para não cobrir elementos do gráfico', 'Adjust legend position so it does not cover chart elements')}>
                                      <button
                                        type="button"
                                        data-testid="legend-nudge-left"
                                        aria-label={pick('Mover legenda para a esquerda', 'Move legend left')}
                                        onClick={() => nudgeLegend(-legendNudgeStep, 0)}
                                        className="p-1.5 rounded border hover:bg-black/5 cursor-pointer"
                                        style={inputStyle}
                                      >
                                        <ArrowLeft className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        data-testid="legend-nudge-up"
                                        aria-label={pick('Mover legenda para cima', 'Move legend up')}
                                        onClick={() => nudgeLegend(0, -legendNudgeStep)}
                                        className="p-1.5 rounded border hover:bg-black/5 cursor-pointer"
                                        style={inputStyle}
                                      >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        data-testid="legend-nudge-down"
                                        aria-label={pick('Mover legenda para baixo', 'Move legend down')}
                                        onClick={() => nudgeLegend(0, legendNudgeStep)}
                                        className="p-1.5 rounded border hover:bg-black/5 cursor-pointer"
                                        style={inputStyle}
                                      >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        data-testid="legend-nudge-right"
                                        aria-label={pick('Mover legenda para a direita', 'Move legend right')}
                                        onClick={() => nudgeLegend(legendNudgeStep, 0)}
                                        className="p-1.5 rounded border hover:bg-black/5 cursor-pointer"
                                        style={inputStyle}
                                      >
                                        <ArrowRight className="w-3.5 h-3.5" />
                                      </button>
                                      {(dx !== 0 || dy !== 0) && (
                                        <button
                                          type="button"
                                          data-testid="legend-offset-reset"
                                          aria-label={pick('Repor posição da legenda', 'Reset legend position')}
                                          title={pick('Repor posição padrão da legenda', 'Reset default legend position')}
                                          onClick={() =>
                                            setSpec((prev) => ({
                                              ...prev,
                                              legendOffsetX: 0,
                                              legendOffsetY: 0,
                                            }))
                                          }
                                          className="px-2 py-1 rounded border text-[10.5px] flex items-center gap-1 hover:bg-black/5 cursor-pointer ml-1"
                                          style={inputStyle}
                                        >
                                          <RotateCcw className="w-3 h-3" />
                                          {pick('Repor', 'Reset')}
                                        </button>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1" title={pick('Passo de deslocamento por clique', 'Step size per click')}>
                                      <span className="text-[10px] opacity-75">{pick('Passo:', 'Step:')}</span>
                                      {([2, 6, 14] as const).map((stepVal) => (
                                        <button
                                          key={stepVal}
                                          type="button"
                                          data-testid={`legend-step-${stepVal}`}
                                          onClick={() => setLegendNudgeStep(stepVal)}
                                          className={`px-1.5 py-0.5 rounded border text-[10px] cursor-pointer ${
                                            legendNudgeStep === stepVal
                                              ? 'font-semibold bg-[var(--accent-soft)] border-[var(--accent-ink)]'
                                              : 'hover:bg-black/5'
                                          }`}
                                          style={{ borderColor: legendNudgeStep === stepVal ? 'var(--accent-ink)' : 'var(--border-color)' }}
                                        >
                                          {stepVal}px
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block mb-1 font-medium">{pick('Tipo de letra do gráfico', 'Chart font family')}</label>
                          <select
                            value={spec.fontFamily || 'serif'}
                            onChange={(e) =>
                              setSpec({
                                ...spec,
                                fontFamily: e.target.value as ChartBuilderSpec['fontFamily'],
                              })
                            }
                            className="w-full p-1.5 rounded border"
                            style={inputStyle}
                          >
                            <option value="serif">{pick('Serifada (Editorial)', 'Serif (Editorial)')}</option>
                            <option value="sans">{pick('Sans-Serif (Moderna)', 'Sans-Serif (Modern)')}</option>
                            <option value="mono">{pick('Monoespaçada (Técnica)', 'Monospace (Technical)')}</option>
                          </select>
                        </div>
                        <div>
                          <div className="flex justify-between mb-1 font-medium">
                            <label>{pick('Escala de texto', 'Text scale')}</label>
                            <span className="font-mono">{Math.round((spec.fontScale ?? 1) * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={80}
                            max={130}
                            step={5}
                            value={Math.round((spec.fontScale ?? 1) * 100)}
                            onChange={(e) =>
                              setSpec({ ...spec, fontScale: Number(e.target.value) / 100 })
                            }
                            className="w-full accent-[var(--accent-ink)] cursor-pointer"
                          />
                        </div>
                      </div>

                      <div
                        className="p-2 rounded border space-y-2"
                        style={{ borderColor: 'var(--border-color)' }}
                        data-testid="chart-text-color-mode"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="font-medium">{pick('Cor de todos os textos', 'Color of all texts')}</label>
                          <div className="inline-flex rounded border overflow-hidden text-[11px]" style={{ borderColor: 'var(--border-color)' }}>
                            <button
                              type="button"
                              data-testid="chart-text-color-default-btn"
                              onClick={() => setSpec({ ...spec, textColorMode: 'default' })}
                              className="px-2 py-1 font-medium transition-colors"
                              style={{
                                backgroundColor:
                                  (spec.textColorMode || 'default') === 'default'
                                    ? 'var(--accent-ink)'
                                    : 'transparent',
                                color:
                                  (spec.textColorMode || 'default') === 'default'
                                    ? '#FFFFFF'
                                    : 'var(--text-primary)',
                              }}
                            >
                              {pick('Cores padrão', 'Default colors')}
                            </button>
                            <button
                              type="button"
                              data-testid="chart-text-color-custom-btn"
                              onClick={() =>
                                setSpec({
                                  ...spec,
                                  textColorMode: 'custom',
                                  textColor: spec.textColor || '#0F172A',
                                })
                              }
                              className="px-2 py-1 font-medium transition-colors border-l"
                              style={{
                                borderColor: 'var(--border-color)',
                                backgroundColor:
                                  spec.textColorMode === 'custom'
                                    ? 'var(--accent-ink)'
                                    : 'transparent',
                                color:
                                  spec.textColorMode === 'custom'
                                    ? '#FFFFFF'
                                    : 'var(--text-primary)',
                              }}
                            >
                              {pick('Cor específica', 'Custom color')}
                            </button>
                          </div>
                        </div>
                        {spec.textColorMode === 'custom' ? (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <input
                              type="color"
                              data-testid="chart-text-color-input"
                              value={spec.textColor || '#0F172A'}
                              onChange={(e) =>
                                setSpec({
                                  ...spec,
                                  textColorMode: 'custom',
                                  textColor: e.target.value,
                                })
                              }
                              className="w-7 h-7 rounded border-0 cursor-pointer shrink-0"
                            />
                            <span className="font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                              {spec.textColor || '#0F172A'}
                            </span>
                            <div className="flex items-center gap-1 ml-auto">
                              {['#0F172A', '#1E3A8A', '#B91C1C', '#065F46', '#7C2D12', '#FFFFFF'].map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  title={c}
                                  onClick={() =>
                                    setSpec({ ...spec, textColorMode: 'custom', textColor: c })
                                  }
                                  className="w-4 h-4 rounded-sm border cursor-pointer"
                                  style={{
                                    backgroundColor: c,
                                    borderColor:
                                      (spec.textColor || '').toUpperCase() === c
                                        ? 'var(--accent-ink)'
                                        : 'var(--border-color)',
                                    boxShadow:
                                      (spec.textColor || '').toUpperCase() === c
                                        ? '0 0 0 1px var(--accent-ink)'
                                        : undefined,
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                        ) : (
                          <p className="text-[10.5px]" style={{ color: 'var(--text-secondary)' }}>
                            {pick(
                              'Mantém as cores padrão de títulos, eixos, legendas, séries e anotações.',
                              'Keeps default colors for titles, axes, legends, series, and annotations.'
                            )}
                          </p>
                        )}
                      </div>

                      <div className={`grid ${showGridStyle ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                        <div>
                          <label className="block mb-1 font-medium">{pick('Cor de fundo', 'Background color')}</label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={spec.backgroundColor || '#FFFFFF'}
                              onChange={(e) => setSpec({ ...spec, backgroundColor: e.target.value })}
                              className="w-7 h-7 rounded border-0 cursor-pointer shrink-0"
                            />
                            <select
                              value={spec.backgroundColor || '#FFFFFF'}
                              onChange={(e) => setSpec({ ...spec, backgroundColor: e.target.value })}
                              className="flex-1 p-1.5 rounded border text-xs"
                              style={inputStyle}
                            >
                              <option value="#FFFFFF">{pick('Branco puro', 'Pure white')}</option>
                              <option value="#FAF9F6">{pick('Papel quente', 'Warm paper')}</option>
                              <option value="#F8FAFC">{pick('Cinza claro', 'Light gray')}</option>
                              <option value="#0F172A">{pick('Noturno escuro', 'Dark night')}</option>
                            </select>
                          </div>
                        </div>
                        {showGridStyle && (
                          <div>
                            <label className="block mb-1 font-medium">{pick('Estilo da grelha', 'Grid style')}</label>
                            <select
                              value={spec.gridStyle || 'solid'}
                              onChange={(e) =>
                                setSpec({
                                  ...spec,
                                  gridStyle: e.target.value as 'solid' | 'dashed' | 'dotted',
                                })
                              }
                              className="w-full p-1.5 rounded border"
                              style={inputStyle}
                            >
                              <option value="solid">{pick('Linha contínua', 'Solid line')}</option>
                              <option value="dashed">{pick('Tracejada', 'Dashed')}</option>
                              <option value="dotted">{pick('Pontilhada', 'Dotted')}</option>
                            </select>
                          </div>
                        )}
                      </div>

                      {(showValueSuffix || showDecimalPlaces) && (
                        <div
                          className={`grid ${
                            showValueSuffix && showDecimalPlaces ? 'grid-cols-2' : 'grid-cols-1'
                          } gap-2`}
                        >
                          {showValueSuffix && (
                            <div>
                              <label className="block mb-1 font-medium">{pick('Sufixo dos valores', 'Value suffix')}</label>
                              <input
                                type="text"
                                value={spec.valueSuffix || ''}
                                onChange={(e) => setSpec({ ...spec, valueSuffix: e.target.value })}
                                placeholder={pick('Ex.: %, €, pts', 'E.g., %, €, pts')}
                                className="w-full p-1.5 rounded border"
                                style={inputStyle}
                              />
                            </div>
                          )}
                          {showDecimalPlaces && (
                            <div>
                              <label className="block mb-1 font-medium">{pick('Casas decimais', 'Decimal places')}</label>
                              <select
                                value={
                                  typeof spec.decimalPlaces === 'number'
                                    ? String(spec.decimalPlaces)
                                    : 'auto'
                                }
                                onChange={(e) =>
                                  setSpec({
                                    ...spec,
                                    decimalPlaces:
                                      e.target.value === 'auto' ? undefined : Number(e.target.value),
                                  })
                                }
                                className="w-full p-1.5 rounded border"
                                style={inputStyle}
                              >
                                <option value="auto">{pick('Automático', 'Auto')}</option>
                                <option value="0">{pick('0 decimais (inteiro)', '0 decimals (integer)')}</option>
                                <option value="1">{pick('1 decimal (0.0)', '1 decimal (0.0)')}</option>
                                <option value="2">{pick('2 decimais (0.00)', '2 decimals (0.00)')}</option>
                              </select>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between mb-1 font-medium">
                      <label>{pick('Largura SVG', 'SVG Width')}</label>
                      <span className="font-mono">{spec.widthPx || 640}px</span>
                    </div>
                    <input
                      type="range"
                      min={440}
                      max={880}
                      step={20}
                      value={spec.widthPx || 640}
                      onChange={(e) => setSpec({ ...spec, widthPx: Number(e.target.value) })}
                      className="w-full accent-[var(--accent-ink)] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1 font-medium">
                      <label>{pick('Altura SVG', 'SVG Height')}</label>
                      <span className="font-mono">{spec.heightPx || 390}px</span>
                    </div>
                    <input
                      type="range"
                      min={spec.kind === 'number-line' ? 150 : 280}
                      max={spec.kind === 'number-line' ? 320 : 540}
                      step={10}
                      value={spec.heightPx || (spec.kind === 'number-line' ? 180 : 390)}
                      onChange={(e) => setSpec({ ...spec, heightPx: Number(e.target.value) })}
                      className="w-full accent-[var(--accent-ink)] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Live Canvas Preview with Interactive Viewport Zoom/Crop */}
          <div className="lg:col-span-7 p-4 sm:p-5 overflow-y-auto flex flex-col justify-center bg-slate-50 dark:bg-slate-900/40">
            <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm text-center">
              <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                <div className="text-xs font-semibold text-slate-800 text-left truncate min-w-0 flex-1">
                  {spec.caption || spec.title}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <div
                    className="inline-flex items-center rounded border border-slate-200 bg-slate-50 p-0.5 gap-0.5 text-[11px] text-slate-700"
                    title={pick(
                      'Zoom interno delimitado (títulos, legendas e moldura permanecem fixos e visíveis)',
                      'Bounded internal zoom (titles, legends, and frame stay fixed and visible)'
                    )}
                  >
                    <button
                      type="button"
                      data-testid="chart-zoom-out"
                      onClick={() =>
                        setSpec((s) => ({
                          ...s,
                          chartZoom: Math.max(0.5, Number(((s.chartZoom ?? 1) - 0.15).toFixed(2))),
                        }))
                      }
                      aria-label={pick('Reduzir zoom do recorte', 'Zoom out viewport')}
                      className="p-1 rounded hover:bg-white cursor-pointer"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span
                      data-testid="chart-zoom-label"
                      className="px-1.5 font-mono tabular-nums min-w-[42px] text-center"
                    >
                      {Math.round((spec.chartZoom ?? 1) * 100)}%
                    </span>
                    <button
                      type="button"
                      data-testid="chart-zoom-in"
                      onClick={() =>
                        setSpec((s) => ({
                          ...s,
                          chartZoom: Math.min(3, Number(((s.chartZoom ?? 1) + 0.15).toFixed(2))),
                        }))
                      }
                      aria-label={pick('Aumentar zoom do recorte', 'Zoom in viewport')}
                      className="p-1 rounded hover:bg-white cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    {((spec.chartZoom ?? 1) !== 1 ||
                      (spec.chartPanX ?? 0) !== 0 ||
                      (spec.chartPanY ?? 0) !== 0) && (
                      <button
                        type="button"
                        data-testid="chart-zoom-reset"
                        onClick={() =>
                          setSpec((s) => ({ ...s, chartZoom: 1, chartPanX: 0, chartPanY: 0 }))
                        }
                        title={pick('Repor enquadramento 100%', 'Reset framing 100%')}
                        aria-label={pick('Repor zoom e enquadramento', 'Reset zoom and framing')}
                        className="p-1 rounded hover:bg-white cursor-pointer text-slate-500"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div
                ref={previewBoxRef}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  setIsPanningPreview(true);
                  panStartRef.current = {
                    clientX: e.clientX,
                    clientY: e.clientY,
                    panX: spec.chartPanX ?? 0,
                    panY: spec.chartPanY ?? 0,
                  };
                }}
                onPointerMove={(e) => {
                  if (!panStartRef.current) return;
                  const zoom = spec.chartZoom ?? 1;
                  const dx = (e.clientX - panStartRef.current.clientX) / Math.max(0.5, zoom);
                  const dy = (e.clientY - panStartRef.current.clientY) / Math.max(0.5, zoom);
                  setSpec((s) => ({
                    ...s,
                    chartPanX: Math.round(panStartRef.current!.panX - dx),
                    chartPanY: Math.round(panStartRef.current!.panY - dy),
                  }));
                }}
                onPointerUp={() => {
                  panStartRef.current = null;
                  setIsPanningPreview(false);
                }}
                onPointerCancel={() => {
                  panStartRef.current = null;
                  setIsPanningPreview(false);
                }}
                title={pick(
                  'Arraste sobre o gráfico para ajustar a vista interna sem ocultar título nem legenda (ou arraste um texto inserido)',
                  'Drag on the chart to pan the internal view without hiding title or legend (or drag an inserted text)'
                )}
                className={`relative rounded overflow-hidden border border-slate-100 select-none ${
                  isPanningPreview ? 'cursor-grabbing' : 'cursor-grab'
                }`}
              >
                <img
                  src={svgDataUrl}
                  alt={spec.caption}
                  data-testid="chart-preview-image"
                  draggable={false}
                  className="w-full h-auto mx-auto pointer-events-none block"
                />
                {(overlayMetrics.items.length > 0 || arrowOverlayMetrics.items.length > 0) && (
                  <div className="absolute inset-0 pointer-events-none">
                    {arrowOverlayMetrics.items.map((metric) => {
                      const item = (spec.customArrows || []).find((a) => a.id === metric.id);
                      if (!item) return null;
                      const leftPct = (metric.sx / arrowOverlayMetrics.viewBoxW) * 100;
                      const topPct = (metric.sy / arrowOverlayMetrics.viewBoxH) * 100;
                      const isSel =
                        selectedCustomArrowId === item.id &&
                        activeTab === 'textos' &&
                        textsSubMode === 'arrows';
                      const arrowAppearance = resolveCustomArrowOverlayAppearance(item, isSel);
                      const estW = Math.max(44, Math.min(280, metric.len));
                      const estH = Math.max(26, Math.min(120, Math.abs(item.curvature) + 28));

                      return (
                        <div
                          key={item.id}
                          data-testid={`custom-arrow-handle-${item.id}`}
                          onPointerDown={(e) => {
                            if (e.button !== 0) return;
                            e.stopPropagation();
                            const boxEl = previewBoxRef.current;
                            if (!boxEl) return;
                            const rect = boxEl.getBoundingClientRect();
                            e.currentTarget.setPointerCapture?.(e.pointerId);
                            setSelectedCustomArrowId(item.id);
                            setTextsSubMode('arrows');
                            setActiveTab('textos');
                            dragTextRef.current = {
                              kind: 'arrow',
                              id: item.id,
                              mode: 'move',
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              startXPct: item.xPct,
                              startYPct: item.yPct,
                              rectW: Math.max(100, rect.width),
                              rectH: Math.max(100, rect.height),
                              bw: metric.bw,
                              bh: metric.bh,
                              centerClientX: rect.left + (leftPct / 100) * rect.width,
                              centerClientY: rect.top + (topPct / 100) * rect.height,
                            };
                          }}
                          onPointerMove={(e) => {
                            const d = dragTextRef.current;
                            if (!d || d.kind !== 'arrow' || d.id !== item.id || d.mode !== 'move')
                              return;
                            e.stopPropagation();
                            const zoom = Math.max(0.5, spec.chartZoom ?? 1);
                            const dxPx = e.clientX - d.startClientX;
                            const dyPx = e.clientY - d.startClientY;
                            const svgDx =
                              (dxPx * (arrowOverlayMetrics.viewBoxW / d.rectW)) / zoom;
                            const svgDy =
                              (dyPx * (arrowOverlayMetrics.viewBoxH / d.rectH)) / zoom;
                            const newXPct = Math.round((d.startXPct + (svgDx / d.bw) * 100) * 10) / 10;
                            const newYPct = Math.round((d.startYPct + (svgDy / d.bh) * 100) * 10) / 10;
                            setSpec((prev) => ({
                              ...prev,
                              customArrows: (prev.customArrows || []).map((a) =>
                                a.id === d.id ? { ...a, xPct: newXPct, yPct: newYPct } : a
                              ),
                            }));
                          }}
                          onPointerUp={(e) => {
                            if (dragTextRef.current?.id === item.id) {
                              e.stopPropagation();
                              dragTextRef.current = null;
                            }
                          }}
                          onPointerCancel={() => {
                            dragTextRef.current = null;
                          }}
                          title={pick('Clique e arraste para mover a seta no desenho', 'Click and drag to move arrow in drawing')}
                          style={{
                            left: `${leftPct}%`,
                            top: `${topPct}%`,
                            width: `${estW}px`,
                            height: `${estH}px`,
                            transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                            ...arrowAppearance.boxInlineStyle,
                          }}
                          className={`absolute pointer-events-auto cursor-move rounded transition-colors ${
                            arrowAppearance.allowHoverOutline
                              ? 'hover:border hover:border-dashed hover:border-emerald-400/70'
                              : ''
                          }`}
                        >
                          {isSel && arrowAppearance.showPoint && (
                            <div
                              data-testid="canvas-arrow-rotate-handle"
                              title={pick('Arraste para rodar a seta (grau de giro)', 'Drag to rotate arrow (angle)')}
                              onPointerDown={(e) => {
                                if (e.button !== 0) return;
                                e.stopPropagation();
                                const boxEl = previewBoxRef.current;
                                if (!boxEl) return;
                                const rect = boxEl.getBoundingClientRect();
                                e.currentTarget.setPointerCapture?.(e.pointerId);
                                dragTextRef.current = {
                                  kind: 'arrow',
                                  id: item.id,
                                  mode: 'rotate',
                                  startClientX: e.clientX,
                                  startClientY: e.clientY,
                                  startXPct: item.xPct,
                                  startYPct: item.yPct,
                                  rectW: rect.width,
                                  rectH: rect.height,
                                  bw: metric.bw,
                                  bh: metric.bh,
                                  centerClientX: rect.left + (leftPct / 100) * rect.width,
                                  centerClientY: rect.top + (topPct / 100) * rect.height,
                                };
                              }}
                              onPointerMove={(e) => {
                                const d = dragTextRef.current;
                                if (
                                  !d ||
                                  d.kind !== 'arrow' ||
                                  d.id !== item.id ||
                                  d.mode !== 'rotate'
                                )
                                  return;
                                e.stopPropagation();
                                let deg = Math.round(
                                  (Math.atan2(
                                    e.clientY - d.centerClientY,
                                    e.clientX - d.centerClientX
                                  ) *
                                    180) /
                                    Math.PI +
                                    90
                                );
                                while (deg > 180) deg -= 360;
                                while (deg < -180) deg += 360;
                                setSpec((prev) => ({
                                  ...prev,
                                  customArrows: (prev.customArrows || []).map((a) =>
                                    a.id === d.id ? { ...a, rotation: deg } : a
                                  ),
                                }));
                              }}
                              onPointerUp={(e) => {
                                if (dragTextRef.current?.id === item.id) {
                                  e.stopPropagation();
                                  dragTextRef.current = null;
                                }
                              }}
                              onPointerCancel={() => {
                                dragTextRef.current = null;
                              }}
                              className="absolute -top-5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-emerald-600 border-2 border-white shadow cursor-grab active:cursor-grabbing"
                            />
                          )}
                        </div>
                      );
                    })}
                    {overlayMetrics.items.map((metric) => {
                      const item = (spec.customTexts || []).find((t) => t.id === metric.id);
                      if (!item) return null;
                      const leftPct = (metric.sx / overlayMetrics.viewBoxW) * 100;
                      const topPct = (metric.sy / overlayMetrics.viewBoxH) * 100;
                      const isSel =
                        selectedCustomTextId === item.id &&
                        activeTab === 'textos' &&
                        textsSubMode === 'texts';
                      const textAppearance = resolveCustomTextOverlayAppearance(item);
                      const lines = item.text.split(/\r?\n/);
                      const maxChars = Math.max(...lines.map((l) => l.length), 3);
                      const fSize = Math.max(10, item.fontSize ?? 13);
                      const estW = Math.max(48, Math.min(240, maxChars * fSize * 0.62 + 16));
                      const estH = Math.max(24, lines.length * fSize * 1.25 + 10);

                      return (
                        <div
                          key={item.id}
                          data-testid={`custom-text-handle-${item.id}`}
                          onPointerDown={(e) => {
                            if (e.button !== 0) return;
                            e.stopPropagation();
                            const boxEl = previewBoxRef.current;
                            if (!boxEl) return;
                            const rect = boxEl.getBoundingClientRect();
                            e.currentTarget.setPointerCapture?.(e.pointerId);
                            setSelectedCustomTextId(item.id);
                            setTextsSubMode('texts');
                            setActiveTab('textos');
                            dragTextRef.current = {
                              kind: 'text',
                              id: item.id,
                              mode: 'move',
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              startXPct: item.xPct,
                              startYPct: item.yPct,
                              rectW: Math.max(100, rect.width),
                              rectH: Math.max(100, rect.height),
                              bw: metric.bw,
                              bh: metric.bh,
                              centerClientX: rect.left + (leftPct / 100) * rect.width,
                              centerClientY: rect.top + (topPct / 100) * rect.height,
                            };
                          }}
                          onPointerMove={(e) => {
                            const d = dragTextRef.current;
                            if (!d || d.kind !== 'text' || d.id !== item.id || d.mode !== 'move')
                              return;
                            e.stopPropagation();
                            const zoom = Math.max(0.5, spec.chartZoom ?? 1);
                            const dxPx = e.clientX - d.startClientX;
                            const dyPx = e.clientY - d.startClientY;
                            const svgDx = (dxPx * (overlayMetrics.viewBoxW / d.rectW)) / zoom;
                            const svgDy = (dyPx * (overlayMetrics.viewBoxH / d.rectH)) / zoom;
                            const newXPct = Math.round((d.startXPct + (svgDx / d.bw) * 100) * 10) / 10;
                            const newYPct = Math.round((d.startYPct + (svgDy / d.bh) * 100) * 10) / 10;
                            setSpec((prev) => ({
                              ...prev,
                              customTexts: (prev.customTexts || []).map((t) =>
                                t.id === d.id ? { ...t, xPct: newXPct, yPct: newYPct } : t
                              ),
                            }));
                          }}
                          onPointerUp={(e) => {
                            if (dragTextRef.current?.id === item.id) {
                              e.stopPropagation();
                              dragTextRef.current = null;
                            }
                          }}
                          onPointerCancel={() => {
                            dragTextRef.current = null;
                          }}
                          title={pick('Clique e arraste para mover o texto no desenho', 'Click and drag to move text in drawing')}
                          style={{
                            left: `${leftPct}%`,
                            top: `${topPct}%`,
                            width: `${estW}px`,
                            height: `${estH}px`,
                            transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                          }}
                          className={`absolute pointer-events-auto cursor-move rounded transition-colors ${
                            isSel
                              ? 'border border-dashed border-blue-600 bg-blue-500/5'
                              : 'hover:border hover:border-dashed hover:border-blue-400/70'
                          }`}
                        >
                          {isSel && textAppearance.showPoint && (
                            <div
                              data-testid="canvas-rotate-handle"
                              title={pick('Arraste para rodar o texto (grau de giro)', 'Drag to rotate text (angle)')}
                              onPointerDown={(e) => {
                                if (e.button !== 0) return;
                                e.stopPropagation();
                                const boxEl = previewBoxRef.current;
                                if (!boxEl) return;
                                const rect = boxEl.getBoundingClientRect();
                                e.currentTarget.setPointerCapture?.(e.pointerId);
                                dragTextRef.current = {
                                  kind: 'text',
                                  id: item.id,
                                  mode: 'rotate',
                                  startClientX: e.clientX,
                                  startClientY: e.clientY,
                                  startXPct: item.xPct,
                                  startYPct: item.yPct,
                                  rectW: rect.width,
                                  rectH: rect.height,
                                  bw: metric.bw,
                                  bh: metric.bh,
                                  centerClientX: rect.left + (leftPct / 100) * rect.width,
                                  centerClientY: rect.top + (topPct / 100) * rect.height,
                                };
                              }}
                              onPointerMove={(e) => {
                                const d = dragTextRef.current;
                                if (
                                  !d ||
                                  d.kind !== 'text' ||
                                  d.id !== item.id ||
                                  d.mode !== 'rotate'
                                )
                                  return;
                                e.stopPropagation();
                                let deg = Math.round(
                                  (Math.atan2(e.clientY - d.centerClientY, e.clientX - d.centerClientX) *
                                    180) /
                                    Math.PI +
                                    90
                                );
                                while (deg > 180) deg -= 360;
                                while (deg < -180) deg += 360;
                                setSpec((prev) => ({
                                  ...prev,
                                  customTexts: (prev.customTexts || []).map((t) =>
                                    t.id === d.id ? { ...t, rotation: deg } : t
                                  ),
                                }));
                              }}
                              onPointerUp={(e) => {
                                if (dragTextRef.current?.id === item.id) {
                                  e.stopPropagation();
                                  dragTextRef.current = null;
                                }
                              }}
                              onPointerCancel={() => {
                                dragTextRef.current = null;
                              }}
                              className="absolute -top-5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white shadow cursor-grab active:cursor-grabbing"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              {((spec.chartZoom ?? 1) !== 1 ||
                (spec.chartPanX ?? 0) !== 0 ||
                (spec.chartPanY ?? 0) !== 0) && (
                <div className="text-[10.5px] text-slate-500 mt-1.5">
                  {pick(
                    'Zoom interno ativo dentro da moldura do gráfico (o título, subtítulo e legenda mantêm-se visíveis). Arraste para ajustar.',
                    'Internal zoom active inside chart frame (title, subtitle, and legend remain visible). Drag to pan.'
                  )}
                </div>
              )}
              {spec.sourceNote && (
                <div className="text-[11px] text-slate-500 mt-2">
                  {pick('Fonte:', 'Source:')} {spec.sourceNote}
                </div>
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
          className="px-5 py-3 border-t flex flex-wrap items-center justify-end gap-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <ExportActionButtons
            onExportSvg={handleDownloadSvg}
            onExportPng={handleDownloadPng}
          />
          <span
            aria-hidden="true"
            className="hidden sm:block w-px h-5 mx-1"
            style={{ backgroundColor: 'var(--border-hairline)' }}
          />
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border text-xs cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {pick('Cancelar', 'Cancel')}
          </button>
          <button
            type="button"
            onClick={() => onInsert(spec, svgDataUrl)}
            className="px-4 py-1.5 rounded text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            {initialSpec
              ? pick('Atualizar Gráfico', 'Update Chart')
              : pick('Inserir como Figura Re-editável', 'Insert as Editable Figure')}
          </button>
        </div>
      </div>
    </div>
  );
};
