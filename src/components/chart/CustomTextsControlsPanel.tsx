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
  Plus,
  RotateCcw,
  Trash2,
  Type,
} from 'lucide-react';
import type { ChartCustomTextItem } from '../../types/editor';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface CustomTextsControlsPanelProps {
  texts: ChartCustomTextItem[];
  onChangeTexts: (updater: (prev: ChartCustomTextItem[]) => ChartCustomTextItem[]) => void;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  inputStyle: React.CSSProperties;
  surfaceInputStyle: React.CSSProperties;
}

const ANGLE_PRESETS = [-90, -45, 0, 45, 90, 180];

const BG_SWATCHES: { value: string; labelPt: string; labelEn: string }[] = [
  { value: 'none', labelPt: 'Transparente (sem caixa)', labelEn: 'Transparent (no box)' },
  { value: '#FFFFFF', labelPt: 'Etiqueta Branca', labelEn: 'White Label' },
  { value: '#FEF3C7', labelPt: 'Destaque Âmbar', labelEn: 'Amber Highlight' },
  { value: '#DBEAFE', labelPt: 'Destaque Azul', labelEn: 'Blue Highlight' },
  { value: '#DCFCE7', labelPt: 'Destaque Verde', labelEn: 'Green Highlight' },
  { value: '#FCE7F3', labelPt: 'Destaque Rosa', labelEn: 'Pink Highlight' },
  { value: '#0F172A', labelPt: 'Etiqueta Escura', labelEn: 'Dark Label' },
];

export const CustomTextsControlsPanel: React.FC<CustomTextsControlsPanelProps> = ({
  texts,
  onChangeTexts,
  selectedId,
  onSelectId,
  inputStyle,
  surfaceInputStyle,
}) => {
  const { pick } = useUiLocale();
  const items = texts || [];
  const activeItem =
    items.find((t) => t.id === selectedId) || (items.length > 0 ? items[0] : null);

  const addCustomText = () => {
    const idx = items.length;
    const id = `txt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const newItem: ChartCustomTextItem = {
      id,
      text: idx === 0 ? pick('Anotação', 'Annotation') : pick(`Texto ${idx + 1}`, `Text ${idx + 1}`),
      xPct: idx === 0 ? 50 : 30 + ((idx * 17) % 45),
      yPct: idx === 0 ? 22 : 24 + ((idx * 19) % 48),
      rotation: 0,
      fontSize: 13,
      color: '#0F172A',
      bold: true,
      italic: false,
      bgColor: 'none',
      showHalo: true,
    };
    onChangeTexts((prev) => [...prev, newItem]);
    onSelectId(id);
  };

  const updateItem = (id: string, patch: Partial<ChartCustomTextItem>) => {
    onChangeTexts((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const duplicateItem = (item: ChartCustomTextItem) => {
    const id = `txt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const copy: ChartCustomTextItem = {
      ...item,
      id,
      xPct: Math.round((item.xPct + 6) * 10) / 10,
      yPct: Math.round((item.yPct + 6) * 10) / 10,
    };
    onChangeTexts((prev) => [...prev, copy]);
    onSelectId(id);
  };

  const removeItem = (id: string) => {
    const remaining = items.filter((t) => t.id !== id);
    onChangeTexts((prev) => prev.filter((t) => t.id !== id));
    onSelectId(remaining[0]?.id || null);
  };

  const nudge = (item: ChartCustomTextItem, dx: number, dy: number) => {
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
            <Type className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
            <span>{pick('Textos Personalizados no Desenho', 'Custom Texts on Drawing')}</span>
          </div>
          <p className="text-[11px] text-[var(--text-subtle)] leading-snug">
            {pick(
              'Insira quantos textos quiser diretamente dentro da área do desenho gráfico, mova em qualquer direção ou arraste na pré-visualização e ajuste o grau de giro.',
              'Insert as many texts as you want directly inside the drawing area, move in any direction or drag on the preview, and adjust rotation angle.'
            )}
          </p>
        </div>
      </div>

      <button
        type="button"
        data-testid="add-custom-text-btn"
        onClick={addCustomText}
        className="w-full py-2 px-3 rounded border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        style={{
          backgroundColor: 'var(--accent-ink)',
          borderColor: 'var(--accent-ink)',
          color: '#FFFFFF',
        }}
      >
        <Plus className="w-3.5 h-3.5" />
        {pick('Inserir texto no desenho', 'Insert text on drawing')}
      </button>

      {items.length === 0 ? (
        <div
          className="p-4 rounded border border-dashed text-center text-[11px] text-[var(--text-subtle)]"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {pick(
            'Nenhum texto personalizado no desenho ainda. Clique acima para adicionar anotações, rótulos de zonas, assíntotas ou observações com posição e rotação livres.',
            'No custom text on the drawing yet. Click above to add annotations, zone labels, asymptotes, or notes with free position and rotation.'
          )}
        </div>
      ) : (
        <>
          {/* Selector chips for all added texts */}
          <div className="space-y-1">
            <div className="text-[11px] font-medium text-[var(--text-subtle)]">
              {pick(
                `Textos no desenho (${items.length}) — clique para editar:`,
                `Texts on drawing (${items.length}) — click to edit:`
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {items.map((item, idx) => {
                const isSel = activeItem?.id === item.id;
                const fallbackName = pick(`Texto ${idx + 1}`, `Text ${idx + 1}`);
                const previewLabel = (item.text || fallbackName).split('\n')[0].slice(0, 18);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`custom-text-chip-${idx}`}
                    onClick={() => onSelectId(item.id)}
                    className="px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer max-w-[180px]"
                    style={{
                      backgroundColor: isSel ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                      borderColor: isSel ? 'var(--accent-ink)' : 'var(--border-hairline)',
                      color: isSel ? '#FFFFFF' : 'var(--text-ink)',
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0 border border-white/40"
                      style={{ backgroundColor: item.color || '#0F172A' }}
                    />
                    <span className="truncate">{previewLabel || fallbackName}</span>
                    <span className="opacity-75 text-[10px] font-mono shrink-0">
                      {Math.round(item.rotation)}°
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active item detailed controls */}
          {activeItem && (
            <div
              className="p-3 rounded border space-y-3"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[11.5px]">
                  {pick('Editar Texto Selecionado', 'Edit Selected Text')}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => duplicateItem(activeItem)}
                    title={pick('Duplicar texto', 'Duplicate text')}
                    className="p-1 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    data-testid="remove-custom-text-btn"
                    onClick={() => removeItem(activeItem.id)}
                    title={pick('Remover texto', 'Remove text')}
                    className="p-1 rounded border text-red-600 hover:bg-red-50 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Text Content */}
              <div>
                <label className="block mb-1 font-medium">
                  {pick('Conteúdo do texto (Enter para nova linha)', 'Text content (Enter for new line)')}
                </label>
                <textarea
                  rows={2}
                  data-testid="custom-text-input"
                  value={activeItem.text}
                  onChange={(e) => updateItem(activeItem.id, { text: e.target.value })}
                  placeholder={pick(
                    'Escreva o texto a colocar no desenho...',
                    'Write the text to place on the drawing...'
                  )}
                  className="w-full p-1.5 rounded border text-xs resize-y"
                  style={surfaceInputStyle}
                />
              </div>

              {/* 8-Way Movement & Coordinates */}
              <div className="space-y-2 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="flex items-center justify-between">
                  <span className="font-medium">
                    {pick('Posição livre no desenho (todas as direções)', 'Free position on drawing (all directions)')}
                  </span>
                  <span className="text-[10.5px] text-[var(--text-subtle)]">
                    {pick('ou arraste no gráfico', 'or drag on preview')}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {/* 8-way directional pad */}
                  <div className="grid grid-cols-3 gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => nudge(activeItem, -3, -3)}
                      title={pick('Mover para cima-esquerda', 'Move up-left')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowUpLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="custom-text-move-up"
                      onClick={() => nudge(activeItem, 0, -3)}
                      title={pick('Mover para cima', 'Move up')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudge(activeItem, 3, -3)}
                      title={pick('Mover para cima-direita', 'Move up-right')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowUpRight className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      data-testid="custom-text-move-left"
                      onClick={() => nudge(activeItem, -3, 0)}
                      title={pick('Mover para a esquerda', 'Move left')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateItem(activeItem.id, { xPct: 50, yPct: 50 })}
                      title={pick('Centrar no desenho (50%, 50%)', 'Center on drawing (50%, 50%)')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer text-[var(--accent-ink)]"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <Crosshair className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="custom-text-move-right"
                      onClick={() => nudge(activeItem, 3, 0)}
                      title={pick('Mover para a direita', 'Move right')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() => nudge(activeItem, -3, 3)}
                      title={pick('Mover para baixo-esquerda', 'Move down-left')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowDownLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="custom-text-move-down"
                      onClick={() => nudge(activeItem, 0, 3)}
                      title={pick('Mover para baixo', 'Move down')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudge(activeItem, 3, 3)}
                      title={pick('Mover para baixo-direita', 'Move down-right')}
                      className="p-1.5 rounded border hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ArrowDownRight className="w-3 h-3" />
                    </button>
                  </div>

                  {/* X / Y sliders & unrestricted numeric inputs */}
                  <div className="flex-1 space-y-2 min-w-0">
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <label className="text-[11px] font-medium">Horizontal X (%)</label>
                        <input
                          type="number"
                          step={1}
                          data-testid="custom-text-x-input"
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
                        min={-25}
                        max={125}
                        step={1}
                        value={Math.max(-25, Math.min(125, activeItem.xPct))}
                        onChange={(e) => updateItem(activeItem.id, { xPct: Number(e.target.value) })}
                        className="w-full accent-[var(--accent-ink)] cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <label className="text-[11px] font-medium">Vertical Y (%)</label>
                        <input
                          type="number"
                          step={1}
                          data-testid="custom-text-y-input"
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
                        min={-25}
                        max={125}
                        step={1}
                        value={Math.max(-25, Math.min(125, activeItem.yPct))}
                        onChange={(e) => updateItem(activeItem.id, { yPct: Number(e.target.value) })}
                        className="w-full accent-[var(--accent-ink)] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Rotation Control */}
              <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="flex items-center justify-between gap-2">
                  <label className="font-medium">{pick('Grau de giro (°)', 'Rotation angle (°)')}</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step={1}
                      data-testid="custom-text-rotation-input"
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
                        title={pick('Repor rotação para 0°', 'Reset rotation to 0°')}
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
                  min={-180}
                  max={180}
                  step={1}
                  data-testid="custom-text-rotation-slider"
                  value={Math.max(-180, Math.min(180, activeItem.rotation))}
                  onChange={(e) => updateItem(activeItem.id, { rotation: Number(e.target.value) })}
                  className="w-full accent-[var(--accent-ink)] cursor-pointer"
                />
                <div className="flex flex-wrap gap-1">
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

              {/* Typography & Appearance */}
              <div className="space-y-2 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="grid grid-cols-3 gap-2 items-end">
                  <div>
                    <label className="block mb-1 text-[11px] font-medium">
                      {pick('Tamanho (px)', 'Size (px)')}
                    </label>
                    <input
                      type="number"
                      min={8}
                      max={48}
                      step={1}
                      value={activeItem.fontSize ?? 13}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        if (Number.isFinite(v)) {
                          updateItem(activeItem.id, { fontSize: Math.max(8, Math.min(48, v)) });
                        }
                      }}
                      className="w-full p-1 rounded border font-mono tabular-nums text-[11px]"
                      style={surfaceInputStyle}
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[11px] font-medium">
                      {pick('Cor do texto', 'Text color')}
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={activeItem.color || '#0F172A'}
                        onChange={(e) => updateItem(activeItem.id, { color: e.target.value })}
                        className="w-7 h-7 rounded border-0 cursor-pointer shrink-0"
                      />
                      <span className="font-mono text-[10px] truncate">
                        {activeItem.color || '#0F172A'}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => updateItem(activeItem.id, { bold: !activeItem.bold })}
                      className="flex-1 py-1.5 rounded border font-bold cursor-pointer"
                      title={pick('Negrito', 'Bold')}
                      style={{
                        backgroundColor: activeItem.bold ? 'var(--accent-ink)' : 'var(--bg-surface)',
                        borderColor: activeItem.bold ? 'var(--accent-ink)' : 'var(--border-hairline)',
                        color: activeItem.bold ? '#FFFFFF' : 'var(--text-ink)',
                      }}
                    >
                      {pick('N', 'B')}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateItem(activeItem.id, { italic: !activeItem.italic })}
                      className="flex-1 py-1.5 rounded border italic font-serif cursor-pointer"
                      title={pick('Itálico', 'Italic')}
                      style={{
                        backgroundColor: activeItem.italic ? 'var(--accent-ink)' : 'var(--bg-surface)',
                        borderColor: activeItem.italic ? 'var(--accent-ink)' : 'var(--border-hairline)',
                        color: activeItem.italic ? '#FFFFFF' : 'var(--text-ink)',
                      }}
                    >
                      I
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 items-center">
                  <div>
                    <label className="block mb-1 text-[11px] font-medium">
                      {pick('Fundo / Etiqueta', 'Background / Label')}
                    </label>
                    <select
                      value={activeItem.bgColor || 'none'}
                      onChange={(e) => updateItem(activeItem.id, { bgColor: e.target.value })}
                      className="w-full p-1 rounded border text-[11px]"
                      style={inputStyle}
                    >
                      {BG_SWATCHES.map((sw) => (
                        <option key={sw.value} value={sw.value}>
                          {pick(sw.labelPt, sw.labelEn)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-center gap-1.5 mt-4 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={activeItem.showHalo !== false}
                      onChange={(e) => updateItem(activeItem.id, { showHalo: e.target.checked })}
                      disabled={!!activeItem.bgColor && activeItem.bgColor !== 'none'}
                      className="accent-[var(--accent-ink)]"
                    />
                    <span className="text-[11px]">
                      {pick('Contorno de leitura', 'Readability halo')}
                    </span>
                  </label>
                </div>

                <label className="flex items-center gap-1.5 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    data-testid="custom-text-hide-point-checkbox"
                    checked={!!activeItem.hidePoint}
                    onChange={(e) => updateItem(activeItem.id, { hidePoint: e.target.checked })}
                    className="accent-[var(--accent-ink)]"
                  />
                  <span className="text-[11px]">
                    {pick('Ocultar ponto na pré-visualização', 'Hide anchor dot on preview')}
                  </span>
                </label>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
