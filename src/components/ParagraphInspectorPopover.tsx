import React, { useEffect, useRef } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AcademicStylePreset,
  ParagraphPrecisionProps,
  TextAlignMode,
} from '../types/editor';
import { useUiLocale } from '../contexts/UiLocaleContext';

interface ParagraphInspectorPopoverProps {
  open: boolean;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  activeBlockTag: string;
  activeStyle?: AcademicStylePreset;
  paragraphProps: ParagraphPrecisionProps;
  metrics: {
    words: number;
    chars: number;
    estimatedLines: number;
    hasCustomOverrides: boolean;
  };
  onClose: () => void;
  onApplyParagraphProps: (props: Partial<ParagraphPrecisionProps> | 'reset') => void;
  onCaptureToStyle: (props: ParagraphPrecisionProps) => void;
}

const ALIGN_CHOICES: { id: TextAlignMode; label: string; icon: React.ReactNode }[] = [
  { id: 'left', label: 'Esquerda', icon: <AlignLeft className="w-3.5 h-3.5" /> },
  { id: 'center', label: 'Centrado', icon: <AlignCenter className="w-3.5 h-3.5" /> },
  { id: 'right', label: 'Direita', icon: <AlignRight className="w-3.5 h-3.5" /> },
  { id: 'justify', label: 'Justificado', icon: <AlignJustify className="w-3.5 h-3.5" /> },
];

export const ParagraphInspectorPopover: React.FC<ParagraphInspectorPopoverProps> = ({
  open,
  anchorRef,
  activeBlockTag,
  activeStyle,
  paragraphProps,
  metrics,
  onClose,
  onApplyParagraphProps,
  onCaptureToStyle,
}) => {
  const { pick } = useUiLocale();
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, anchorRef, onClose]);

  if (!open) return null;

  const rect = anchorRef.current?.getBoundingClientRect();
  const top = rect ? Math.min(window.innerHeight - 440, rect.bottom + 6) : 96;
  const left = rect ? Math.max(12, Math.min(window.innerWidth - 368, rect.left)) : 120;

  const baseLineHeight = activeStyle?.lineSpacing ?? 1.5;
  const baseBeforePt =
    activeBlockTag === 'H1'
      ? activeStyle?.h1SpaceBeforePt ?? 12
      : activeBlockTag === 'H2'
      ? activeStyle?.h2SpaceBeforePt ?? 10
      : activeStyle?.paragraphSpaceBeforePt ?? 0;
  const baseAfterPt =
    activeBlockTag === 'H1'
      ? activeStyle?.h1SpaceAfterPt ?? 6
      : activeBlockTag === 'H2'
      ? activeStyle?.h2SpaceAfterPt ?? 4
      : activeStyle?.paragraphSpaceAfterPt ?? 0;
  const baseFirstIndent = activeStyle?.firstLineIndentCm ?? 0;
  const baseTracking =
    activeBlockTag.startsWith('H')
      ? activeStyle?.headingLetterSpacingEm ?? 0
      : activeStyle?.bodyLetterSpacingEm ?? 0;
  const baseAlign: TextAlignMode = activeStyle?.defaultTextAlign ?? 'justify';

  const effLineHeight = paragraphProps.lineHeight ?? baseLineHeight;
  const effBeforePt = paragraphProps.spaceBeforePt ?? baseBeforePt;
  const effAfterPt = paragraphProps.spaceAfterPt ?? baseAfterPt;
  const effFirstIndent = paragraphProps.firstLineIndentCm ?? baseFirstIndent;
  const effLeftIndent = paragraphProps.leftIndentCm ?? 0;
  const effRightIndent = paragraphProps.rightIndentCm ?? 0;
  const effTracking = paragraphProps.letterSpacingEm ?? baseTracking;
  const effAlign = paragraphProps.textAlign ?? baseAlign;

  const blockLabel =
    activeBlockTag === 'P'
      ? pick('Parágrafo', 'Paragraph')
      : activeBlockTag.startsWith('H')
      ? pick(`Título (${activeBlockTag})`, `Heading (${activeBlockTag})`)
      : activeBlockTag;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={pick('Inspetor de precisão de parágrafo', 'Paragraph precision inspector')}
      className="fixed z-40 w-[356px] max-w-[calc(100vw-24px)] rounded-xl border shadow-2xl overflow-hidden text-xs"
      style={{
        top: Math.max(48, top),
        left,
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-ink)',
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-3.5 py-2.5 border-b"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div>
          <div className="font-semibold text-xs flex items-center gap-1.5">
            <span>{pick('Precisão de Parágrafo', 'Paragraph Precision')}</span>
            <span className="text-[10.5px] font-normal text-[var(--text-subtle)]">
              · {blockLabel}
            </span>
          </div>
          <div className="text-[10.5px] font-code text-[var(--text-muted)] mt-0.5">
            {pick(
              `${metrics.words} palavras · ${metrics.chars} car. · ~${metrics.estimatedLines} ${metrics.estimatedLines === 1 ? 'linha' : 'linhas'}`,
              `${metrics.words} words · ${metrics.chars} chars · ~${metrics.estimatedLines} ${metrics.estimatedLines === 1 ? 'line' : 'lines'}`
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={pick('Fechar inspetor de parágrafo', 'Close paragraph inspector')}
          className="p-1 rounded hover:bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Controls */}
      <div className="p-3.5 space-y-3 max-h-[68vh] overflow-y-auto">
        {/* Alignment */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="font-medium text-[11px]">{pick('Alinhamento do bloco', 'Block alignment')}</span>
            {paragraphProps.textAlign && (
              <button
                type="button"
                onClick={() => onApplyParagraphProps({ textAlign: null })}
                className="text-[10px] text-[var(--accent-ink)] hover:underline cursor-pointer"
              >
                {pick('Usar do estilo', 'Use style default')}
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1">
            {ALIGN_CHOICES.map((c) => {
              const active = effAlign === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onApplyParagraphProps({ textAlign: c.id })}
                  title={c.label}
                  className="py-1.5 px-2 rounded border flex items-center justify-center gap-1 text-[11px] cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: active ? 'var(--accent-ink)' : 'var(--text-ink)',
                  }}
                >
                  {c.icon}
                  <span className="sr-only">{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Decimal Line Height */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="paraLineHeightInput" className="font-medium text-[11px]">
              {pick('Entrelinha decimal', 'Line spacing (decimal)')}
            </label>
            <div className="flex items-center gap-1.5">
              {[1.0, 1.15, 1.35, 1.5, 2.0].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => onApplyParagraphProps({ lineHeight: v })}
                  className="px-1.5 py-0.5 rounded border text-[10px] font-code cursor-pointer"
                  style={{
                    backgroundColor:
                      Math.abs(effLineHeight - v) < 0.01
                        ? 'var(--accent-soft)'
                        : 'var(--bg-elevated)',
                    borderColor:
                      Math.abs(effLineHeight - v) < 0.01
                        ? 'var(--accent-ink)'
                        : 'var(--border-hairline)',
                    color:
                      Math.abs(effLineHeight - v) < 0.01
                        ? 'var(--accent-ink)'
                        : 'var(--text-muted)',
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0.9}
              max={2.5}
              step={0.05}
              aria-label={pick('Controlo deslizante de entrelinha', 'Line spacing slider')}
              value={effLineHeight}
              onChange={(e) => onApplyParagraphProps({ lineHeight: Number(e.target.value) })}
              className="flex-1 accent-[var(--accent-ink)] cursor-pointer"
            />
            <input
              id="paraLineHeightInput"
              type="number"
              min={0.85}
              max={3.5}
              step={0.05}
              value={effLineHeight}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) onApplyParagraphProps({ lineHeight: n });
              }}
              className="w-16 px-1.5 py-1 rounded border text-right font-code text-[11px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor:
                  paragraphProps.lineHeight !== null && paragraphProps.lineHeight !== undefined
                    ? 'var(--accent-ink)'
                    : 'var(--border-hairline)',
              }}
            />
          </div>
        </div>

        {/* Vertical spacing pt */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="paraSpaceBeforeInput" className="block font-medium text-[11px] mb-1">
              {pick('Espaço Antes (pt)', 'Space Before (pt)')}
            </label>
            <input
              id="paraSpaceBeforeInput"
              type="number"
              min={0}
              max={72}
              step={1}
              value={effBeforePt}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) onApplyParagraphProps({ spaceBeforePt: n });
              }}
              className="w-full px-2 py-1 rounded border font-code text-[11px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor:
                  paragraphProps.spaceBeforePt !== null && paragraphProps.spaceBeforePt !== undefined
                    ? 'var(--accent-ink)'
                    : 'var(--border-hairline)',
              }}
            />
          </div>
          <div>
            <label htmlFor="paraSpaceAfterInput" className="block font-medium text-[11px] mb-1">
              {pick('Espaço Depois (pt)', 'Space After (pt)')}
            </label>
            <input
              id="paraSpaceAfterInput"
              type="number"
              min={0}
              max={72}
              step={1}
              value={effAfterPt}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) onApplyParagraphProps({ spaceAfterPt: n });
              }}
              className="w-full px-2 py-1 rounded border font-code text-[11px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor:
                  paragraphProps.spaceAfterPt !== null && paragraphProps.spaceAfterPt !== undefined
                    ? 'var(--accent-ink)'
                    : 'var(--border-hairline)',
              }}
            />
          </div>
        </div>

        {/* Indents in cm */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="font-medium text-[11px]">{pick('Avanços e Recuos (cm)', 'Indentation (cm)')}</span>
            <span className="text-[10px] text-[var(--text-subtle)]">
              {pick('Negativo em 1.ª linha = pendente', 'Negative 1st line = hanging indent')}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="paraFirstIndentInput" className="block text-[10px] text-[var(--text-muted)] mb-0.5">
                {pick('1.ª Linha', '1st Line')}
              </label>
              <input
                id="paraFirstIndentInput"
                type="number"
                min={-4}
                max={5}
                step={0.05}
                value={effFirstIndent}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) onApplyParagraphProps({ firstLineIndentCm: n });
                }}
                className="w-full px-1.5 py-1 rounded border font-code text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor:
                    paragraphProps.firstLineIndentCm !== null &&
                    paragraphProps.firstLineIndentCm !== undefined
                      ? 'var(--accent-ink)'
                      : 'var(--border-hairline)',
                }}
              />
            </div>
            <div>
              <label htmlFor="paraLeftIndentInput" className="block text-[10px] text-[var(--text-muted)] mb-0.5">
                {pick('Esquerdo', 'Left')}
              </label>
              <input
                id="paraLeftIndentInput"
                type="number"
                min={0}
                max={6}
                step={0.1}
                value={effLeftIndent}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) onApplyParagraphProps({ leftIndentCm: n });
                }}
                className="w-full px-1.5 py-1 rounded border font-code text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor:
                    paragraphProps.leftIndentCm !== null && paragraphProps.leftIndentCm !== undefined
                      ? 'var(--accent-ink)'
                      : 'var(--border-hairline)',
                }}
              />
            </div>
            <div>
              <label htmlFor="paraRightIndentInput" className="block text-[10px] text-[var(--text-muted)] mb-0.5">
                {pick('Direito', 'Right')}
              </label>
              <input
                id="paraRightIndentInput"
                type="number"
                min={0}
                max={6}
                step={0.1}
                value={effRightIndent}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) onApplyParagraphProps({ rightIndentCm: n });
                }}
                className="w-full px-1.5 py-1 rounded border font-code text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor:
                    paragraphProps.rightIndentCm !== null &&
                    paragraphProps.rightIndentCm !== undefined
                      ? 'var(--accent-ink)'
                      : 'var(--border-hairline)',
                }}
              />
            </div>
          </div>
        </div>

        {/* Beyond Word: Optical Micro-tracking */}
        <div
          className="p-2.5 rounded-lg border space-y-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="paraTrackingInput" className="font-medium text-[11px] flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[var(--accent-ink)]" />
              <span>{pick('Micro-tracking óptico (em)', 'Optical micro-tracking (em)')}</span>
            </label>
            <input
              id="paraTrackingInput"
              type="number"
              min={-0.06}
              max={0.15}
              step={0.005}
              value={effTracking}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) onApplyParagraphProps({ letterSpacingEm: n });
              }}
              className="w-18 px-1.5 py-0.5 rounded border text-right font-code text-[11px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            />
          </div>
          <input
            type="range"
            min={-0.05}
            max={0.1}
            step={0.005}
            aria-label={pick('Controlo deslizante de micro-tracking óptico', 'Optical micro-tracking slider')}
            value={effTracking}
            onChange={(e) => onApplyParagraphProps({ letterSpacingEm: Number(e.target.value) })}
            className="w-full accent-[var(--accent-ink)] cursor-pointer"
          />
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() =>
                onApplyParagraphProps({
                  letterSpacingEm: Math.max(-0.05, Number((effTracking - 0.015).toFixed(3))),
                })
              }
              title={pick(
                'Comprime ligeiramente os espaços entre caracteres para eliminar uma linha viúva de 1–2 palavras sem alterar o tamanho da fonte',
                'Slightly tightens character spacing to pull back a 1–2 word widow line without changing font size'
              )}
              className="flex-1 px-2 py-1 rounded border text-[10.5px] flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--accent-ink)' }}
            >
              <Wand2 className="w-3 h-3" />
              <span>{pick('Poupar 1 linha (−0.015 em)', 'Save 1 line (−0.015 em)')}</span>
            </button>
            <button
              type="button"
              onClick={() => onApplyParagraphProps({ letterSpacingEm: 0 })}
              className="px-2 py-1 rounded border text-[10.5px] cursor-pointer hover:bg-[var(--bg-surface)]"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
            >
              0 em
            </button>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div
        className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-t"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <button
          type="button"
          onClick={() => onApplyParagraphProps('reset')}
          disabled={!metrics.hasCustomOverrides}
          className="px-2.5 py-1 rounded border text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 hover:bg-[var(--bg-surface)]"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <RotateCcw className="w-3 h-3" />
          <span>{pick('Repor ao estilo', 'Reset to style')}</span>
        </button>
        <button
          type="button"
          onClick={() => onCaptureToStyle(paragraphProps)}
          disabled={!metrics.hasCustomOverrides}
          title={pick(
            'Guarda estes ajustes diretamente no Estilo Académico ativo para aplicar a todo o trabalho',
            'Save these adjustments directly into the active Academic Style preset'
          )}
          className="px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer disabled:opacity-40"
          style={{
            backgroundColor: 'var(--accent-ink)',
            color: '#FFFFFF',
          }}
        >
          {pick('Aplicar ao Estilo ativo', 'Save to Active Style')}
        </button>
      </div>
    </div>
  );
};
