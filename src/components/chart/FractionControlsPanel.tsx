import React from 'react';
import type {
  ChartBuilderSpec,
  FractionMode,
  FractionRectLayout,
  FractionShapeKind,
} from '../../types/editor';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface FractionControlsPanelProps {
  spec: ChartBuilderSpec;
  tab: 'dados' | 'eixos';
  onChange: (updater: (prev: ChartBuilderSpec) => ChartBuilderSpec) => void;
  inputStyle: React.CSSProperties;
  surfaceInputStyle: React.CSSProperties;
}

const QUICK_FRACTIONS: {
  label: string;
  num: number;
  den: number;
  notePt: string;
  noteEn: string;
}[] = [
  { label: '1/4', num: 1, den: 4, notePt: 'Própria', noteEn: 'Proper' },
  { label: '3/4', num: 3, den: 4, notePt: 'Própria', noteEn: 'Proper' },
  { label: '7/4', num: 7, den: 4, notePt: 'Imprópria', noteEn: 'Improper' },
  { label: '6/3', num: 6, den: 3, notePt: 'Aparente', noteEn: 'Apparent' },
];

const FRACTION_MODES: { id: FractionMode; labelPt: string; labelEn: string }[] = [
  { id: 'single', labelPt: 'Fração única', labelEn: 'Single fraction' },
  { id: 'compare', labelPt: 'Comparar', labelEn: 'Compare' },
  { id: 'add', labelPt: 'Somar (+)', labelEn: 'Add (+)' },
  { id: 'subtract', labelPt: 'Subtrair (−)', labelEn: 'Subtract (−)' },
  { id: 'multiply', labelPt: 'Multiplicar (×)', labelEn: 'Multiply (×)' },
];

export const FractionControlsPanel: React.FC<FractionControlsPanelProps> = ({
  spec,
  tab,
  onChange,
  inputStyle,
  surfaceInputStyle,
}) => {
  const { pick } = useUiLocale();
  const num1 = spec.fractionNumerator ?? 7;
  const den1 = spec.fractionDenominator ?? 4;
  const num2 = spec.fractionNumerator2 ?? 1;
  const den2 = spec.fractionDenominator2 ?? 4;
  const shape: FractionShapeKind = spec.fractionShape || 'circle';
  const rectLayout: FractionRectLayout =
    spec.fractionRectLayout || (shape === 'rectangle' ? 'vertical' : 'grid');
  const mode: FractionMode =
    spec.fractionMode || (spec.fractionCompareEnabled ? 'compare' : 'single');
  const hasSecondFraction = mode !== 'single';

  const setFractionMode = (nextMode: FractionMode) => {
    onChange((s) => ({
      ...s,
      fractionMode: nextMode,
      fractionCompareEnabled: nextMode === 'compare',
      heightPx: nextMode !== 'single' ? Math.max(s.heightPx || 300, 380) : 300,
    }));
  };

  if (tab === 'eixos') {
    return (
      <div className="space-y-3">
        <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
          <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
            {pick('Opções de Visualização das Frações', 'Fraction Display Options')}
          </div>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={spec.fractionShowMixed !== false}
              onChange={(e) =>
                onChange((s) => ({ ...s, fractionShowMixed: e.target.checked }))
              }
            />
            {pick(
              'Mostrar numeral misto nas impróprias (ex.: 7/4 = 1 + 3/4)',
              'Show mixed number for improper fractions (e.g., 7/4 = 1 + 3/4)'
            )}
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={spec.fractionShowKindBadge !== false}
              onChange={(e) =>
                onChange((s) => ({ ...s, fractionShowKindBadge: e.target.checked }))
              }
            />
            {pick(
              'Classificar tipo (própria, imprópria, aparente)',
              'Classify fraction type (proper, improper, apparent)'
            )}
          </label>
        </div>

        <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
          <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
            {pick('Cores das Partes', 'Part Colors')}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block mb-1" htmlFor="frac-fill-color">
                {pick('1.ª Fração', '1st Fraction')}
              </label>
              <input
                id="frac-fill-color"
                type="color"
                value={spec.fractionFillColor || '#1D4ED8'}
                onChange={(e) =>
                  onChange((s) => ({ ...s, fractionFillColor: e.target.value }))
                }
                className="w-full h-8 rounded border-0 cursor-pointer"
              />
            </div>
            <div>
              <label className="block mb-1" htmlFor="frac-fill2">
                {pick('2.ª Fração', '2nd Fraction')}
              </label>
              <input
                id="frac-fill2"
                type="color"
                value={spec.fractionFillColor2 || '#B45309'}
                onChange={(e) =>
                  onChange((s) => ({ ...s, fractionFillColor2: e.target.value }))
                }
                className="w-full h-8 rounded border-0 cursor-pointer"
              />
            </div>
            <div>
              <label className="block mb-1" htmlFor="frac-result-color">
                {pick('Resultado', 'Result')}
              </label>
              <input
                id="frac-result-color"
                type="color"
                value={spec.fractionResultColor || '#0F766E'}
                onChange={(e) =>
                  onChange((s) => ({ ...s, fractionResultColor: e.target.value }))
                }
                className="w-full h-8 rounded border-0 cursor-pointer"
              />
            </div>
            <div>
              <label className="block mb-1" htmlFor="frac-empty-color">
                {pick('Não pintadas', 'Unshaded')}
              </label>
              <input
                id="frac-empty-color"
                type="color"
                value={spec.fractionEmptyColor || '#F1F5F9'}
                onChange={(e) =>
                  onChange((s) => ({ ...s, fractionEmptyColor: e.target.value }))
                }
                className="w-full h-8 rounded border-0 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Mode / Operation Selector */}
      <div className="p-2.5 rounded border space-y-1.5" style={inputStyle}>
        <div className="font-medium text-[11px] text-[var(--accent-ink)]">
          {pick('Modo / Operação com Frações', 'Fraction Mode / Operation')}
        </div>
        <div className="flex flex-wrap gap-1">
          {FRACTION_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                data-fraction-mode={m.id}
                onClick={() => setFractionMode(m.id)}
                className="px-2 py-1 rounded border text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  color: active ? '#FFFFFF' : 'var(--text-ink)',
                }}
              >
                {pick(m.labelPt, m.labelEn)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Presets for Proper vs Improper */}
      <div>
        <div className="text-[11px] text-[var(--text-subtle)] mb-1">
          {pick('Exemplos rápidos (1.ª fração)', 'Quick examples (1st fraction)')}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {QUICK_FRACTIONS.map((preset) => {
            const active = num1 === preset.num && den1 === preset.den;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  onChange((s) => ({
                    ...s,
                    fractionNumerator: preset.num,
                    fractionDenominator: preset.den,
                  }))
                }
                className="py-1.5 px-1.5 rounded border text-center cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  color: active ? 'var(--accent-ink)' : 'var(--text-ink)',
                }}
              >
                <div className="font-mono font-bold text-xs">{preset.label}</div>
                <div className="text-[10px] opacity-80">{pick(preset.notePt, preset.noteEn)}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Numerator & Denominator */}
      <div className="p-2.5 rounded border space-y-2.5" style={inputStyle}>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block mb-1 font-medium" htmlFor="frac-numerator">
              {hasSecondFraction
                ? pick('Numerador 1', 'Numerator 1')
                : pick('Numerador (partes pintadas)', 'Numerator (shaded parts)')}
            </label>
            <input
              id="frac-numerator"
              type="number"
              min={0}
              max={48}
              value={num1}
              onChange={(e) =>
                onChange((s) => ({
                  ...s,
                  fractionNumerator: Math.max(0, Math.min(48, Number(e.target.value) || 0)),
                }))
              }
              className="w-full p-1.5 rounded border font-mono tabular-nums text-sm font-semibold"
              style={surfaceInputStyle}
            />
          </div>
          <div>
            <label className="block mb-1 font-medium" htmlFor="frac-denominator">
              {hasSecondFraction
                ? pick('Denominador 1', 'Denominator 1')
                : pick('Denominador (partes por unidade)', 'Denominator (parts per whole)')}
            </label>
            <input
              id="frac-denominator"
              type="number"
              min={1}
              max={36}
              value={den1}
              onChange={(e) =>
                onChange((s) => ({
                  ...s,
                  fractionDenominator: Math.max(1, Math.min(36, Number(e.target.value) || 1)),
                }))
              }
              className="w-full p-1.5 rounded border font-mono tabular-nums text-sm font-semibold"
              style={surfaceInputStyle}
            />
          </div>
        </div>

        {hasSecondFraction && (
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <div>
              <label className="block mb-1 font-medium" htmlFor="frac-num2">
                {pick('Numerador 2', 'Numerator 2')}
              </label>
              <input
                id="frac-num2"
                type="number"
                min={0}
                max={48}
                value={num2}
                onChange={(e) =>
                  onChange((s) => ({
                    ...s,
                    fractionNumerator2: Math.max(0, Math.min(48, Number(e.target.value) || 0)),
                  }))
                }
                className="w-full p-1.5 rounded border font-mono tabular-nums text-sm font-semibold"
                style={surfaceInputStyle}
              />
            </div>
            <div>
              <label className="block mb-1 font-medium" htmlFor="frac-den2">
                {pick('Denominador 2', 'Denominator 2')}
              </label>
              <input
                id="frac-den2"
                type="number"
                min={1}
                max={36}
                value={den2}
                onChange={(e) =>
                  onChange((s) => ({
                    ...s,
                    fractionDenominator2: Math.max(1, Math.min(36, Number(e.target.value) || 1)),
                  }))
                }
                className="w-full p-1.5 rounded border font-mono tabular-nums text-sm font-semibold"
                style={surfaceInputStyle}
              />
            </div>
          </div>
        )}

        <div className="text-[11px] text-[var(--text-muted)] flex items-center justify-between">
          <span>
            {pick('Unidades necessárias:', 'Units required:')}{' '}
            <strong className="text-[var(--text-ink)]">
              {Math.max(1, num1 === 0 ? 1 : Math.ceil(num1 / Math.max(1, den1)))}
            </strong>
          </span>
          <span className="font-mono font-semibold text-[var(--accent-ink)]">
            {num1 < den1
              ? pick('Própria (< 1)', 'Proper (< 1)')
              : num1 % den1 === 0
              ? `${pick('Inteiro', 'Whole')} (= ${num1 / den1})`
              : `${pick('Imprópria', 'Improper')} (${Math.floor(num1 / den1)} + ${num1 % den1}/${den1})`}
          </span>
        </div>
      </div>

      {/* Geometric Shape Selector */}
      <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
        <div className="font-medium">{pick('Forma Geométrica', 'Geometric Shape')}</div>
        <div
          role="group"
          aria-label={pick('Forma geométrica da fração', 'Fraction geometric shape')}
          className="grid grid-cols-3 gap-1.5"
        >
          {(
            [
              ['circle', pick('Círculos', 'Circles')],
              ['square', pick('Quadrados', 'Squares')],
              ['rectangle', pick('Retângulos', 'Rectangles')],
            ] as const
          ).map(([id, label]) => {
            const active = shape === id;
            return (
              <button
                key={id}
                type="button"
                data-fraction-shape={id}
                onClick={() =>
                  onChange((s) => ({
                    ...s,
                    fractionShape: id,
                    fractionRectLayout:
                      id === 'rectangle' && (!s.fractionRectLayout || s.fractionRectLayout === 'grid')
                        ? 'vertical'
                        : s.fractionRectLayout,
                  }))
                }
                className="py-1.5 px-2 rounded border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  color: active ? '#FFFFFF' : 'var(--text-ink)',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        {(shape === 'square' || shape === 'rectangle') && (
          <div className="pt-1">
            <label className="block mb-1" htmlFor="frac-rect-layout">
              {pick('Divisão das unidades', 'Unit division')}
            </label>
            <select
              id="frac-rect-layout"
              value={shape === 'rectangle' && rectLayout === 'grid' ? 'vertical' : rectLayout}
              onChange={(e) =>
                onChange((s) => ({
                  ...s,
                  fractionRectLayout: e.target.value as FractionRectLayout,
                }))
              }
              className="w-full p-1.5 rounded border"
              style={surfaceInputStyle}
            >
              {shape === 'square' && (
                <option value="grid">
                  {pick('Grelha equilibrada (automática)', 'Balanced grid (automatic)')}
                </option>
              )}
              <option value="vertical">{pick('Colunas verticais', 'Vertical columns')}</option>
              <option value="horizontal">{pick('Faixas horizontais', 'Horizontal strips')}</option>
            </select>
          </div>
        )}
      </div>
    </div>
  );
};
