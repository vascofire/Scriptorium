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

const HEAD_OPTIONS: { value: DrawingArrowHeadStyle; label: string }[] = [
  { value: 'triangle', label: 'Triângulo clássico' },
  { value: 'stealth', label: 'Ponta fina (Stealth)' },
  { value: 'open', label: 'Aberta (Chevron V)' },
  { value: 'diamond', label: 'Losango' },
  { value: 'dot', label: 'Ponto circular' },
  { value: 'bar', label: 'Barra perpendicular' },
  { value: 'none', label: 'Sem ponta' },
];

const TAIL_OPTIONS: { value: DrawingArrowTailStyle; label: string }[] = [
  { value: 'none', label: 'Nenhuma (simples)' },
  { value: 'triangle', label: 'Dupla (Triângulo)' },
  { value: 'stealth', label: 'Dupla (Stealth)' },
  { value: 'open', label: 'Dupla (Aberta)' },
  { value: 'dot', label: 'Ponto de origem' },
  { value: 'bar', label: 'Barra de origem' },
];

const ARROW_PRESETS: {
  label: string;
  patch: Partial<CustomArrowItem>;
}[] = [
  {
    label: 'Reta clássica',
    patch: { curvature: 0, lineStyle: 'solid', headStyle: 'triangle', tailStyle: 'none' },
  },
  {
    label: 'Curva ↷',
    patch: { curvature: -26, lineStyle: 'solid', headStyle: 'stealth', tailStyle: 'none' },
  },
  {
    label: 'Curva ↶',
    patch: { curvature: 26, lineStyle: 'solid', headStyle: 'stealth', tailStyle: 'none' },
  },
  {
    label: 'Tracejada',
    patch: { curvature: 0, lineStyle: 'dashed', headStyle: 'open', tailStyle: 'none' },
  },
  {
    label: 'Dupla',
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
  const items = arrows || [];
  const activeItem =
    items.find((a) => a.id === selectedId) || (items.length > 0 ? items[0] : null);

  const addCustomArrow = () => {
    const idx = items.length;
    const id = `arr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const newItem: CustomArrowItem = {
      id,
      label: `Seta ${idx + 1}`,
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
      label: item.label ? `${item.label} (cópia)` : `Seta ${items.length + 1}`,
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
            <span>Setas Indicativas Personalizáveis</span>
          </div>
          <p className="text-[11px] text-[var(--text-subtle)] leading-snug">
            Adicione setas retas ou curvas para apontar termos, fatores ou tendências. Ajuste
            posição, giro, comprimento, curvatura, traço, pontas e cor.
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
        Inserir seta indicativa
      </button>

      {items.length === 0 ? (
        <div
          className="p-4 rounded border border-dashed text-center text-[11px] text-[var(--text-subtle)]"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          Nenhuma seta inserida ainda. Clique acima para criar setas retas ou curvas com pontas,
          tracejado, cor e rotação livres.
        </div>
      ) : (
        <>
          {/* Arrow selector chips */}
          <div className="space-y-1">
            <div className="text-[11px] font-medium text-[var(--text-subtle)]">
              Setas no desenho ({items.length}) — clique para editar:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {items.map((item, idx) => {
                const isSel = activeItem?.id === item.id;
                const displayName = (item.label || `Seta ${idx + 1}`).slice(0, 18);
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
                      {Math.abs(item.curvature) < 1 ? 'Reta' : 'Curva'}·{Math.round(item.rotation)}°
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
                  aria-label="Nome identificador da seta"
                  value={activeItem.label || ''}
                  onChange={(e) => updateItem(activeItem.id, { label: e.target.value })}
                  placeholder="Nome (ex.: Seta 1)"
                  className="px-2 py-0.5 rounded border text-[11.5px] font-semibold min-w-0 flex-1"
                  style={surfaceInputStyle}
                />
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => duplicateItem(activeItem)}
                    title="Duplicar seta"
                    aria-label="Duplicar seta"
                    className="p-1 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    data-testid="remove-custom-arrow-btn"
                    onClick={() => removeItem(activeItem.id)}
                    title="Remover seta"
                    aria-label="Remover seta"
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
                  Modelos rápidos de seta
                </div>
                <div className="flex flex-wrap gap-1">
                  {ARROW_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => updateItem(activeItem.id, p.patch)}
                      className="px-2 py-0.5 rounded border text-[10.5px] font-medium cursor-pointer hover:border-[var(--accent-ink)] whitespace-nowrap"
                      style={surfaceInputStyle}
                    >
                      {p.label}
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
                  <span className="font-medium">Posição livre (todas as direções)</span>
                  <span className="text-[10.5px] text-[var(--text-subtle)]">
                    ou arraste na pré-visualização
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="grid grid-cols-3 gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => nudge(activeItem, -3, -3)}
                      title="Mover para cima-esquerda"
                      aria-label="Mover seta para cima-esquerda"
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowUpLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="custom-arrow-move-up"
                      onClick={() => nudge(activeItem, 0, -3)}
                      title="Mover para cima"
                      aria-label="Mover seta para cima"
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudge(activeItem, 3, -3)}
                      title="Mover para cima-direita"
                      aria-label="Mover seta para cima-direita"
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowUpRight className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      data-testid="custom-arrow-move-left"
                      onClick={() => nudge(activeItem, -3, 0)}
                      title="Mover para a esquerda"
                      aria-label="Mover seta para a esquerda"
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateItem(activeItem.id, { xPct: 50, yPct: 50 })}
                      title="Centrar no desenho (50%, 50%)"
                      aria-label="Centrar seta no desenho"
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer text-[var(--accent-ink)]"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <Crosshair className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="custom-arrow-move-right"
                      onClick={() => nudge(activeItem, 3, 0)}
                      title="Mover para a direita"
                      aria-label="Mover seta para a direita"
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() => nudge(activeItem, -3, 3)}
                      title="Mover para baixo-esquerda"
                      aria-label="Mover seta para baixo-esquerda"
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowDownLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="custom-arrow-move-down"
                      onClick={() => nudge(activeItem, 0, 3)}
                      title="Mover para baixo"
                      aria-label="Mover seta para baixo"
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudge(activeItem, 3, 3)}
                      title="Mover para baixo-direita"
                      aria-label="Mover seta para baixo-direita"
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
                        aria-label="Posição horizontal X da seta"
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
                        aria-label="Posição vertical Y da seta"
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
                      Comprimento (px)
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
                    aria-label="Comprimento da seta"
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
                      Curvatura (0 = Reta)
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
                          title="Tornar reta (curvatura 0)"
                          className="px-1.5 py-0.5 rounded border text-[10px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          Reta
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    aria-label="Curvatura da seta"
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
                      { label: 'Curva Sup.', val: -30 },
                      { label: 'Reta', val: 0 },
                      { label: 'Curva Inf.', val: 30 },
                    ].map((cOpt) => {
                      const active =
                        cOpt.val === 0
                          ? Math.abs(activeItem.curvature) < 1
                          : Math.round(activeItem.curvature) === cOpt.val;
                      return (
                        <button
                          key={cOpt.label}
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
                        Inverter lado
                      </button>
                    )}
                  </div>
                </div>

                {/* Rotation */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <label className="font-medium" htmlFor="arrow-rot-num">
                      Giro / Direção (°)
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
                          title="Repor giro para 0°"
                          aria-label="Repor giro para 0°"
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
                    aria-label="Giro da seta em graus"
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
                    <div className="text-[11px] font-medium mb-1">Tipo de traço</div>
                    <div
                      role="group"
                      aria-label="Tipo de traço da seta"
                      className="grid grid-cols-3 rounded border p-0.5 gap-0.5"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {(
                        [
                          ['solid', 'Contínua'],
                          ['dashed', 'Tracej.'],
                          ['dotted', 'Pontilh.'],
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
                      <label htmlFor="arrow-stroke-num">Espessura (px)</label>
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
                    <span className="text-[11px] font-medium">Cor da seta</span>
                    <div className="flex items-center gap-1.5">
                      {COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw}
                          type="button"
                          aria-label={`Cor ${sw}`}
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
                        aria-label="Escolher cor personalizada da seta"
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
                      Tipo de ponta (destino)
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
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="arrow-tail-select"
                      className="block mb-1 text-[11px] font-medium"
                    >
                      Ponta inicial (cauda)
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
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Head Size & Opacity */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-medium mb-0.5">
                      <label htmlFor="arrow-headsize-range">Tamanho da ponta</label>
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
                      <label htmlFor="arrow-opacity-range">Opacidade</label>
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
                    Guia visual na pré-visualização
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
                      <span className="text-[11px]">Ocultar ponto</span>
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
                      <span className="text-[11px]">Ocultar retângulo e contorno</span>
                    </label>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-medium mb-0.5">
                      <label htmlFor="arrow-box-opacity-range">
                        Opacidade do retângulo e contorno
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
