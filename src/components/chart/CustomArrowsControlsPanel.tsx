import React from 'react';
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  Copy,
  Crosshair,
  MoveUpRight,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  CustomArrowItem,
  DrawingArrowHeadStyle,
  DrawingArrowLineStyle,
  DrawingArrowTailStyle,
} from '../../types/editor';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface CustomArrowsControlsPanelProps {
  arrows: CustomArrowItem[];
  onChangeArrows: (updater: (prev: CustomArrowItem[]) => CustomArrowItem[]) => void;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  inputStyle: React.CSSProperties;
  surfaceInputStyle: React.CSSProperties;
}

const ANGLE_PRESETS = [-90, -45, 0, 45, 90, 180];

const COLOR_SWATCHES = ['#0F172A', '#1D4ED8', '#DC2626', '#047857', '#B45309', '#7C3AED'];

const HEAD_OPTIONS: { value: DrawingArrowHeadStyle; labelPt: string; labelEn: string }[] = [
  { value: 'triangle', labelPt: 'Triângulo clássico', labelEn: 'Classic triangle' },
  { value: 'stealth', labelPt: 'Ponta fina (Stealth)', labelEn: 'Stealth tip' },
  { value: 'open', labelPt: 'Aberta (Chevron V)', labelEn: 'Open (Chevron V)' },
  { value: 'diamond', labelPt: 'Losango', labelEn: 'Diamond' },
  { value: 'dot', labelPt: 'Ponto circular', labelEn: 'Circular dot' },
  { value: 'bar', labelPt: 'Barra perpendicular', labelEn: 'Perpendicular bar' },
  { value: 'none', labelPt: 'Sem ponta', labelEn: 'No tip' },
];

const TAIL_OPTIONS: { value: DrawingArrowTailStyle; labelPt: string; labelEn: string }[] = [
  { value: 'none', labelPt: 'Nenhuma (simples)', labelEn: 'None (single)' },
  { value: 'triangle', labelPt: 'Dupla (Triângulo)', labelEn: 'Double (Triangle)' },
  { value: 'stealth', labelPt: 'Dupla (Stealth)', labelEn: 'Double (Stealth)' },
  { value: 'open', labelPt: 'Dupla (Aberta)', labelEn: 'Double (Open)' },
  { value: 'dot', labelPt: 'Ponto de origem', labelEn: 'Origin dot' },
  { value: 'bar', labelPt: 'Barra de origem', labelEn: 'Origin bar' },
];

const ARROW_PRESETS: {
  id: string;
  labelPt: string;
  labelEn: string;
  patch: Partial<CustomArrowItem>;
}[] = [
  {
    id: 'straight',
    labelPt: 'Reta clássica',
    labelEn: 'Classic straight',
    patch: { curvature: 0, lineStyle: 'solid', headStyle: 'triangle', tailStyle: 'none' },
  },
  {
    id: 'curve-up',
    labelPt: 'Curva ↷',
    labelEn: 'Curve ↷',
    patch: { curvature: -26, lineStyle: 'solid', headStyle: 'stealth', tailStyle: 'none' },
  },
  {
    id: 'curve-down',
    labelPt: 'Curva ↶',
    labelEn: 'Curve ↶',
    patch: { curvature: 26, lineStyle: 'solid', headStyle: 'stealth', tailStyle: 'none' },
  },
  {
    id: 'dashed',
    labelPt: 'Tracejada',
    labelEn: 'Dashed',
    patch: { curvature: 0, lineStyle: 'dashed', headStyle: 'open', tailStyle: 'none' },
  },
  {
    id: 'double',
    labelPt: 'Dupla',
    labelEn: 'Double',
    patch: { curvature: 0, lineStyle: 'solid', headStyle: 'triangle', tailStyle: 'triangle' },
  },
];

export const CustomArrowsControlsPanel: React.FC<CustomArrowsControlsPanelProps> = ({
  arrows,
  onChangeArrows,
  selectedId,
  onSelectId,
  inputStyle,
  surfaceInputStyle,
}) => {
  const { pick } = useUiLocale();
  const items = arrows || [];
  const activeItem =
    items.find((a) => a.id === selectedId) || (items.length > 0 ? items[0] : null);

  const addCustomArrow = () => {
    const idx = items.length;
    const id = `arr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const newItem: CustomArrowItem = {
      id,
      label: pick(`Seta ${idx + 1}`, `Arrow ${idx + 1}`),
      xPct: idx === 0 ? 50 : 32 + ((idx * 15) % 42),
      yPct: idx === 0 ? 30 : 28 + ((idx * 17) % 44),
      lengthPx: 88,
      rotation: idx % 2 === 0 ? 45 : -35,
      curvature: idx % 2 === 0 ? 0 : -22,
      lineStyle: 'solid',
      strokeWidth: 2.2,
      color: '#1D4ED8',
      headStyle: 'triangle',
      tailStyle: 'none',
      headSize: 1,
      opacity: 1,
    };
    onChangeArrows((prev) => [...prev, newItem]);
    onSelectId(id);
  };

  const updateItem = (id: string, patch: Partial<CustomArrowItem>) => {
    onChangeArrows((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const duplicateItem = (item: CustomArrowItem) => {
    const id = `arr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const copy: CustomArrowItem = {
      ...item,
      id,
      label: item.label
        ? `${item.label} ${pick('(cópia)', '(copy)')}`
        : pick(`Seta ${items.length + 1}`, `Arrow ${items.length + 1}`),
      xPct: Math.round((item.xPct + 6) * 10) / 10,
      yPct: Math.round((item.yPct + 6) * 10) / 10,
    };
    onChangeArrows((prev) => [...prev, copy]);
    onSelectId(id);
  };

  const removeItem = (id: string) => {
    const remaining = items.filter((a) => a.id !== id);
    onChangeArrows((prev) => prev.filter((a) => a.id !== id));
    onSelectId(remaining[0]?.id || null);
  };

  const nudge = (item: CustomArrowItem, dx: number, dy: number) => {
    updateItem(item.id, {
      xPct: Math.round((item.xPct + dx) * 10) / 10,
      yPct: Math.round((item.yPct + dy) * 10) / 10,
    });
  };

  return (
    <div className="space-y-3">
      <div
        className="p-2.5 rounded border flex items-start justify-between gap-2"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="space-y-0.5">
          <div className="font-semibold flex items-center gap-1.5">
            <MoveUpRight className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
            <span>{pick('Setas Indicativas Personalizáveis', 'Custom Indicator Arrows')}</span>
          </div>
          <p className="text-[11px] text-[var(--text-subtle)] leading-snug">
            {pick(
              'Adicione setas retas ou curvas para apontar termos, fatores ou tendências. Ajuste posição, giro, comprimento, curvatura, traço, pontas e cor.',
              'Add straight or curved arrows to point out terms, factors, or trends. Adjust position, rotation, length, curvature, stroke, tips, and color.'
            )}
          </p>
        </div>
      </div>

      <button
        type="button"
        data-testid="add-custom-arrow-btn"
        onClick={addCustomArrow}
        className="w-full py-2 px-3 rounded border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        style={{
          backgroundColor: 'var(--accent-ink)',
          borderColor: 'var(--accent-ink)',
          color: '#FFFFFF',
        }}
      >
        <Plus className="w-3.5 h-3.5" />
        {pick('Inserir seta indicativa', 'Insert indicator arrow')}
      </button>

      {items.length === 0 ? (
        <div
          className="p-4 rounded border border-dashed text-center text-[11px] text-[var(--text-subtle)]"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {pick(
            'Nenhuma seta inserida ainda. Clique acima para criar setas retas ou curvas com pontas, tracejado, cor e rotação livres.',
            'No arrow inserted yet. Click above to create straight or curved arrows with customizable tips, dashing, color, and free rotation.'
          )}
        </div>
      ) : (
        <>
          {/* Arrow selector chips */}
          <div className="space-y-1">
            <div className="text-[11px] font-medium text-[var(--text-subtle)]">
              {pick(
                `Setas no desenho (${items.length}) — clique para editar:`,
                `Arrows on drawing (${items.length}) — click to edit:`
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {items.map((item, idx) => {
                const isSel = activeItem?.id === item.id;
                const displayName = (item.label || pick(`Seta ${idx + 1}`, `Arrow ${idx + 1}`)).slice(0, 18);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`custom-arrow-chip-${idx}`}
                    onClick={() => onSelectId(item.id)}
                    className="px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer max-w-[190px]"
                    style={{
                      backgroundColor: isSel ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                      borderColor: isSel ? 'var(--accent-ink)' : 'var(--border-hairline)',
                      color: isSel ? '#FFFFFF' : 'var(--text-ink)',
                    }}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                      style={{ backgroundColor: item.color || '#1D4ED8' }}
                    />
                    <span className="truncate">{displayName}</span>
                    <span className="opacity-75 text-[10px] font-mono shrink-0">
                      {Math.abs(item.curvature) < 1
                        ? pick('Reta', 'Straight')
                        : pick('Curva', 'Curved')}
                      ·{Math.round(item.rotation)}°
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeItem && (
            <div
              className="p-3 rounded border space-y-3"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  aria-label={pick('Nome identificador da seta', 'Arrow label')}
                  value={activeItem.label || ''}
                  onChange={(e) => updateItem(activeItem.id, { label: e.target.value })}
                  placeholder={pick('Nome (ex.: Seta 1)', 'Name (e.g., Arrow 1)')}
                  className="px-2 py-0.5 rounded border text-[11.5px] font-semibold min-w-0 flex-1"
                  style={surfaceInputStyle}
                />
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => duplicateItem(activeItem)}
                    title={pick('Duplicar seta', 'Duplicate arrow')}
                    aria-label={pick('Duplicar seta', 'Duplicate arrow')}
                    className="p-1 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    data-testid="remove-custom-arrow-btn"
                    onClick={() => removeItem(activeItem.id)}
                    title={pick('Remover seta', 'Remove arrow')}
                    aria-label={pick('Remover seta', 'Remove arrow')}
                    className="p-1 rounded border text-red-600 hover:bg-red-50 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Quick Style Presets */}
              <div>
                <div className="text-[10.5px] font-medium text-[var(--text-subtle)] mb-1">
                  {pick('Modelos rápidos de seta', 'Quick arrow presets')}
                </div>
                <div className="flex flex-wrap gap-1">
                  {ARROW_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => updateItem(activeItem.id, p.patch)}
                      className="px-2 py-0.5 rounded border text-[10.5px] font-medium cursor-pointer hover:border-[var(--accent-ink)] whitespace-nowrap"
                      style={surfaceInputStyle}
                    >
                      {pick(p.labelPt, p.labelEn)}
                    </button>
                  ))}
                </div>
              </div>

              {/* 8-Way Position & Coordinates */}
              <div
                className="space-y-2 pt-2 border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">
                    {pick('Posição livre (todas as direções)', 'Free position (all directions)')}
                  </span>
                  <span className="text-[10.5px] text-[var(--text-subtle)]">
                    {pick('ou arraste na pré-visualização', 'or drag on preview')}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="grid grid-cols-3 gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => nudge(activeItem, -3, -3)}
                      title={pick('Mover para cima-esquerda', 'Move up-left')}
                      aria-label={pick('Mover seta para cima-esquerda', 'Move arrow up-left')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowUpLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="custom-arrow-move-up"
                      onClick={() => nudge(activeItem, 0, -3)}
                      title={pick('Mover para cima', 'Move up')}
                      aria-label={pick('Mover seta para cima', 'Move arrow up')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudge(activeItem, 3, -3)}
                      title={pick('Mover para cima-direita', 'Move up-right')}
                      aria-label={pick('Mover seta para cima-direita', 'Move arrow up-right')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowUpRight className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      data-testid="custom-arrow-move-left"
                      onClick={() => nudge(activeItem, -3, 0)}
                      title={pick('Mover para a esquerda', 'Move left')}
                      aria-label={pick('Mover seta para a esquerda', 'Move arrow left')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateItem(activeItem.id, { xPct: 50, yPct: 50 })}
                      title={pick('Centrar no desenho (50%, 50%)', 'Center on drawing (50%, 50%)')}
                      aria-label={pick('Centrar seta no desenho', 'Center arrow on drawing')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer text-[var(--accent-ink)]"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <Crosshair className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="custom-arrow-move-right"
                      onClick={() => nudge(activeItem, 3, 0)}
                      title={pick('Mover para a direita', 'Move right')}
                      aria-label={pick('Mover seta para a direita', 'Move arrow right')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() => nudge(activeItem, -3, 3)}
                      title={pick('Mover para baixo-esquerda', 'Move down-left')}
                      aria-label={pick('Mover seta para baixo-esquerda', 'Move arrow down-left')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowDownLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="custom-arrow-move-down"
                      onClick={() => nudge(activeItem, 0, 3)}
                      title={pick('Mover para baixo', 'Move down')}
                      aria-label={pick('Mover seta para baixo', 'Move arrow down')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudge(activeItem, 3, 3)}
                      title={pick('Mover para baixo-direita', 'Move down-right')}
                      aria-label={pick('Mover seta para baixo-direita', 'Move arrow down-right')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowDownRight className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-2 min-w-0">
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <label className="text-[11px] font-medium" htmlFor="arrow-x-num">
                          Horizontal X (%)
                        </label>
                        <input
                          id="arrow-x-num"
                          type="number"
                          step={1}
                          data-testid="custom-arrow-x-input"
                          value={activeItem.xPct}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (Number.isFinite(v)) updateItem(activeItem.id, { xPct: v });
                          }}
                          className="w-16 px-1.5 py-0.5 rounded border text-right font-mono tabular-nums text-[11px]"
                          style={surfaceInputStyle}
                        />
                      </div>
                      <input
                        type="range"
                        aria-label={pick('Posição horizontal X da seta', 'Arrow horizontal X position')}
                        min={-20}
                        max={120}
                        step={1}
                        value={Math.max(-20, Math.min(120, activeItem.xPct))}
                        onChange={(e) => updateItem(activeItem.id, { xPct: Number(e.target.value) })}
                        className="w-full accent-[var(--accent-ink)] cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <label className="text-[11px] font-medium" htmlFor="arrow-y-num">
                          Vertical Y (%)
                        </label>
                        <input
                          id="arrow-y-num"
                          type="number"
                          step={1}
                          data-testid="custom-arrow-y-input"
                          value={activeItem.yPct}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (Number.isFinite(v)) updateItem(activeItem.id, { yPct: v });
                          }}
                          className="w-16 px-1.5 py-0.5 rounded border text-right font-mono tabular-nums text-[11px]"
                          style={surfaceInputStyle}
                        />
                      </div>
                      <input
                        type="range"
                        aria-label={pick('Posição vertical Y da seta', 'Arrow vertical Y position')}
                        min={-20}
                        max={120}
                        step={1}
                        value={Math.max(-20, Math.min(120, activeItem.yPct))}
                        onChange={(e) => updateItem(activeItem.id, { yPct: Number(e.target.value) })}
                        className="w-full accent-[var(--accent-ink)] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Length, Curvature & Rotation */}
              <div
                className="space-y-2.5 pt-2 border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {/* Length */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <label className="font-medium" htmlFor="arrow-len-num">
                      {pick('Comprimento (px)', 'Length (px)')}
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        id="arrow-len-num"
                        type="number"
                        min={16}
                        max={480}
                        step={2}
                        data-testid="custom-arrow-length-input"
                        value={activeItem.lengthPx}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (Number.isFinite(v)) {
                            updateItem(activeItem.id, { lengthPx: Math.max(16, Math.min(480, v)) });
                          }
                        }}
                        className="w-16 px-1.5 py-0.5 rounded border text-right font-mono tabular-nums text-[11px]"
                        style={surfaceInputStyle}
                      />
                      <span className="font-mono text-[10.5px]">px</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    aria-label={pick('Comprimento da seta', 'Arrow length')}
                    min={20}
                    max={360}
                    step={2}
                    value={Math.max(20, Math.min(360, activeItem.lengthPx))}
                    onChange={(e) =>
                      updateItem(activeItem.id, { lengthPx: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--accent-ink)] cursor-pointer"
                  />
                </div>

                {/* Curvature (Straight <-> Curved) */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <label className="font-medium" htmlFor="arrow-curv-num">
                      {pick('Curvatura (0 = Reta)', 'Curvature (0 = Straight)')}
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        id="arrow-curv-num"
                        type="number"
                        min={-160}
                        max={160}
                        step={2}
                        data-testid="custom-arrow-curvature-input"
                        value={activeItem.curvature}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (Number.isFinite(v)) {
                            updateItem(activeItem.id, {
                              curvature: Math.max(-160, Math.min(160, v)),
                            });
                          }
                        }}
                        className="w-16 px-1.5 py-0.5 rounded border text-right font-mono tabular-nums text-[11px]"
                        style={surfaceInputStyle}
                      />
                      <span className="font-mono text-[10.5px]">px</span>
                      {activeItem.curvature !== 0 && (
                        <button
                          type="button"
                          onClick={() => updateItem(activeItem.id, { curvature: 0 })}
                          title={pick('Tornar reta (curvatura 0)', 'Make straight (curvature 0)')}
                          className="px-1.5 py-0.5 rounded border text-[10px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          {pick('Reta', 'Straight')}
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    aria-label={pick('Curvatura da seta', 'Arrow curvature')}
                    min={-120}
                    max={120}
                    step={2}
                    data-testid="custom-arrow-curvature-slider"
                    value={Math.max(-120, Math.min(120, activeItem.curvature))}
                    onChange={(e) =>
                      updateItem(activeItem.id, { curvature: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--accent-ink)] cursor-pointer"
                  />
                  <div className="flex flex-wrap gap-1 mt-1">
                    {[
                      { label: pick('Curva Sup.', 'Curve Up'), val: -30 },
                      { label: pick('Reta', 'Straight'), val: 0 },
                      { label: pick('Curva Inf.', 'Curve Down'), val: 30 },
                    ].map((cOpt) => {
                      const active =
                        cOpt.val === 0
                          ? Math.abs(activeItem.curvature) < 1
                          : Math.round(activeItem.curvature) === cOpt.val;
                      return (
                        <button
                          key={cOpt.val}
                          type="button"
                          onClick={() => updateItem(activeItem.id, { curvature: cOpt.val })}
                          className="px-2 py-0.5 rounded border text-[10.5px] cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                            color: active ? '#FFFFFF' : 'var(--text-ink)',
                          }}
                        >
                          {cOpt.label}
                        </button>
                      );
                    })}
                    {Math.abs(activeItem.curvature) >= 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(activeItem.id, { curvature: -activeItem.curvature })
                        }
                        className="px-2 py-0.5 rounded border text-[10.5px] cursor-pointer"
                        style={surfaceInputStyle}
                      >
                        {pick('Inverter lado', 'Flip side')}
                      </button>
                    )}
                  </div>
                </div>

                {/* Rotation */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <label className="font-medium" htmlFor="arrow-rot-num">
                      {pick('Giro / Direção (°)', 'Rotation / Direction (°)')}
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        id="arrow-rot-num"
                        type="number"
                        step={1}
                        data-testid="custom-arrow-rotation-input"
                        value={activeItem.rotation}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (Number.isFinite(v)) updateItem(activeItem.id, { rotation: v });
                        }}
                        className="w-16 px-1.5 py-0.5 rounded border text-right font-mono tabular-nums text-[11px]"
                        style={surfaceInputStyle}
                      />
                      <span className="font-mono text-[11px]">°</span>
                      {activeItem.rotation !== 0 && (
                        <button
                          type="button"
                          onClick={() => updateItem(activeItem.id, { rotation: 0 })}
                          title={pick('Repor giro para 0°', 'Reset rotation to 0°')}
                          aria-label={pick('Repor giro para 0°', 'Reset rotation to 0°')}
                          className="p-1 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    aria-label={pick('Giro da seta em graus', 'Arrow rotation in degrees')}
                    min={-180}
                    max={180}
                    step={1}
                    data-testid="custom-arrow-rotation-slider"
                    value={Math.max(-180, Math.min(180, activeItem.rotation))}
                    onChange={(e) =>
                      updateItem(activeItem.id, { rotation: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--accent-ink)] cursor-pointer"
                  />
                  <div className="flex flex-wrap gap-1 mt-1">
                    {ANGLE_PRESETS.map((deg) => {
                      const active = Math.round(activeItem.rotation) === deg;
                      return (
                        <button
                          key={deg}
                          type="button"
                          onClick={() => updateItem(activeItem.id, { rotation: deg })}
                          className="px-1.5 py-0.5 rounded border font-mono text-[10.5px] cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                            color: active ? '#FFFFFF' : 'var(--text-ink)',
                          }}
                        >
                          {deg > 0 ? `+${deg}°` : `${deg}°`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Line Style, Thickness, Color, Head & Tail */}
              <div
                className="space-y-2.5 pt-2 border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-[11px] font-medium mb-1">
                      {pick('Tipo de traço', 'Stroke style')}
                    </div>
                    <div
                      role="group"
                      aria-label={pick('Tipo de traço da seta', 'Arrow stroke style')}
                      className="grid grid-cols-3 rounded border p-0.5 gap-0.5"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {(
                        [
                          ['solid', pick('Contínua', 'Solid')],
                          ['dashed', pick('Tracej.', 'Dashed')],
                          ['dotted', pick('Pontilh.', 'Dotted')],
                        ] as [DrawingArrowLineStyle, string][]
                      ).map(([val, lbl]) => {
                        const active = activeItem.lineStyle === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            data-arrow-line-style={val}
                            onClick={() => updateItem(activeItem.id, { lineStyle: val })}
                            className="px-1 py-1 rounded text-[10.5px] font-medium cursor-pointer whitespace-nowrap"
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
                    <div className="flex items-center justify-between text-[11px] font-medium mb-1">
                      <label htmlFor="arrow-stroke-num">
                        {pick('Espessura (px)', 'Width (px)')}
                      </label>
                      <span className="font-mono">{activeItem.strokeWidth.toFixed(1)}</span>
                    </div>
                    <input
                      id="arrow-stroke-num"
                      type="range"
                      min={1}
                      max={8}
                      step={0.5}
                      data-testid="custom-arrow-width-input"
                      value={activeItem.strokeWidth}
                      onChange={(e) =>
                        updateItem(activeItem.id, { strokeWidth: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--accent-ink)] cursor-pointer mt-1"
                    />
                  </div>
                </div>

                {/* Color */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-medium">
                      {pick('Cor da seta', 'Arrow color')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw}
                          type="button"
                          aria-label={pick(`Cor ${sw}`, `Color ${sw}`)}
                          onClick={() => updateItem(activeItem.id, { color: sw })}
                          className="w-4 h-4 rounded-full border cursor-pointer"
                          style={{
                            backgroundColor: sw,
                            borderColor:
                              activeItem.color?.toLowerCase() === sw.toLowerCase()
                                ? 'var(--text-ink)'
                                : 'rgba(148,163,184,0.6)',
                            outline:
                              activeItem.color?.toLowerCase() === sw.toLowerCase()
                                ? '2px solid var(--accent-ink)'
                                : 'none',
                          }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label={pick('Escolher cor personalizada da seta', 'Pick custom arrow color')}
                        value={activeItem.color || '#1D4ED8'}
                        onChange={(e) => updateItem(activeItem.id, { color: e.target.value })}
                        className="w-6 h-6 rounded border-0 cursor-pointer shrink-0"
                      />
                    </div>
                  </div>
                </div>

                {/* Head & Tail */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="arrow-head-select"
                      className="block mb-1 text-[11px] font-medium"
                    >
                      {pick('Tipo de ponta (destino)', 'Head style (tip)')}
                    </label>
                    <select
                      id="arrow-head-select"
                      data-testid="custom-arrow-head-select"
                      value={activeItem.headStyle}
                      onChange={(e) =>
                        updateItem(activeItem.id, {
                          headStyle: e.target.value as DrawingArrowHeadStyle,
                        })
                      }
                      className="w-full p-1 rounded border text-[11px]"
                      style={inputStyle}
                    >
                      {HEAD_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {pick(opt.labelPt, opt.labelEn)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="arrow-tail-select"
                      className="block mb-1 text-[11px] font-medium"
                    >
                      {pick('Ponta inicial (cauda)', 'Tail style (start)')}
                    </label>
                    <select
                      id="arrow-tail-select"
                      data-testid="custom-arrow-tail-select"
                      value={activeItem.tailStyle}
                      onChange={(e) =>
                        updateItem(activeItem.id, {
                          tailStyle: e.target.value as DrawingArrowTailStyle,
                        })
                      }
                      className="w-full p-1 rounded border text-[11px]"
                      style={inputStyle}
                    >
                      {TAIL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {pick(opt.labelPt, opt.labelEn)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Head Size & Opacity */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-medium mb-0.5">
                      <label htmlFor="arrow-headsize-range">
                        {pick('Tamanho da ponta', 'Tip size')}
                      </label>
                      <span className="font-mono">
                        {Math.round((activeItem.headSize ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      id="arrow-headsize-range"
                      type="range"
                      min={0.6}
                      max={2.2}
                      step={0.1}
                      value={activeItem.headSize ?? 1}
                      onChange={(e) =>
                        updateItem(activeItem.id, { headSize: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--accent-ink)] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-medium mb-0.5">
                      <label htmlFor="arrow-opacity-range">
                        {pick('Opacidade', 'Opacity')}
                      </label>
                      <span className="font-mono">
                        {Math.round((activeItem.opacity ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      id="arrow-opacity-range"
                      type="range"
                      min={0.25}
                      max={1}
                      step={0.05}
                      value={activeItem.opacity ?? 1}
                      onChange={(e) =>
                        updateItem(activeItem.id, { opacity: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--accent-ink)] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Preview Guide Overlay Controls (point + surrounding rectangle & outline) */}
                <div
                  className="space-y-2 pt-2 border-t"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="text-[11px] font-medium text-[var(--text-subtle)]">
                    {pick('Guia visual na pré-visualização', 'Preview visual guide')}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        data-testid="custom-arrow-hide-point-checkbox"
                        checked={!!activeItem.hidePoint}
                        onChange={(e) =>
                          updateItem(activeItem.id, { hidePoint: e.target.checked })
                        }
                        className="accent-[var(--accent-ink)]"
                      />
                      <span className="text-[11px]">{pick('Ocultar ponto', 'Hide point')}</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        data-testid="custom-arrow-hide-box-checkbox"
                        checked={!!activeItem.hideBox || (activeItem.boxOpacity ?? 1) <= 0}
                        onChange={(e) => {
                          const hide = e.target.checked;
                          updateItem(activeItem.id, {
                            hideBox: hide,
                            boxOpacity: hide
                              ? activeItem.boxOpacity ?? 1
                              : (activeItem.boxOpacity ?? 1) > 0
                                ? activeItem.boxOpacity
                                : 1,
                          });
                        }}
                        className="accent-[var(--accent-ink)]"
                      />
                      <span className="text-[11px]">
                        {pick('Ocultar retângulo e contorno', 'Hide box & outline')}
                      </span>
                    </label>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-medium mb-0.5">
                      <label htmlFor="arrow-box-opacity-range">
                        {pick('Opacidade do retângulo e contorno', 'Box & outline opacity')}
                      </label>
                      <span className="font-mono">
                        {activeItem.hideBox
                          ? '0%'
                          : `${Math.round((activeItem.boxOpacity ?? 1) * 100)}%`}
                      </span>
                    </div>
                    <input
                      id="arrow-box-opacity-range"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      data-testid="custom-arrow-box-opacity-range"
                      value={activeItem.hideBox ? 0 : activeItem.boxOpacity ?? 1}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        updateItem(activeItem.id, {
                          boxOpacity: v,
                          hideBox: v <= 0,
                        });
                      }}
                      className="w-full accent-[var(--accent-ink)] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
