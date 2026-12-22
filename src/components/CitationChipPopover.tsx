import React, { useEffect, useRef, useState } from 'react';
import { BookMarked, Check, Pencil, Trash2, X } from 'lucide-react';
import { useUiLocale } from '../contexts/UiLocaleContext';
import type { CitationStyleId, CslReference } from '../types/editor';
import { formatCitationChipDisplay, normalizeCitationLocator } from '../utils/citations';

export interface ActiveCitationChipTarget {
  pos: number;
  citeKey: string;
  mode: 'parenthetical' | 'narrative';
  locator: string;
  numericIndex: number;
  top: number;
  left: number;
}

interface CitationChipPopoverProps {
  target: ActiveCitationChipTarget;
  citations: CslReference[];
  citationStyle: CitationStyleId;
  onApply: (params: {
    pos: number;
    mode: 'parenthetical' | 'narrative';
    locator: string;
  }) => void;
  onRemove: (pos: number) => void;
  onEditReference?: (ref: CslReference) => void;
  onClose: () => void;
}

export const CitationChipPopover: React.FC<CitationChipPopoverProps> = ({
  target,
  citations,
  citationStyle,
  onApply,
  onRemove,
  onEditReference,
  onClose,
}) => {
  const { pick } = useUiLocale();
  const [mode, setMode] = useState<'parenthetical' | 'narrative'>(target.mode);
  const [locator, setLocator] = useState<string>(target.locator);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const locatorInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMode(target.mode);
    setLocator(target.locator);
    const id = window.requestAnimationFrame(() => {
      locatorInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, [target.pos, target.citeKey, target.mode, target.locator]);

  useEffect(() => {
    const onDocMouseDown = (ev: MouseEvent) => {
      const el = ev.target as HTMLElement | null;
      if (!el) return;
      if (popoverRef.current?.contains(el)) return;
      if (el.closest('[data-type="citation"]')) return;
      onClose();
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const refItem = citations.find((c) => c.citeKey === target.citeKey);
  const previewText = formatCitationChipDisplay({
    citeKey: target.citeKey,
    mode,
    locator,
    citations,
    style: citationStyle,
    numericIndex: target.numericIndex,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply({
      pos: target.pos,
      mode,
      locator: normalizeCitationLocator(locator),
    });
  };

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-modal="false"
      aria-label={pick('Editar citação no texto', 'Edit inline citation')}
      className="fixed z-50 w-80 max-w-[calc(100vw-2rem)] rounded-lg border shadow-xl overflow-hidden text-sm"
      style={{
        top: target.top,
        left: target.left,
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-ink)',
      }}
    >
      <div
        className="px-3 py-2 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <BookMarked className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
          <span className="font-semibold text-[14px] uppercase tracking-wide truncate text-[var(--text-subtle)]">
            {pick('Editar citação', 'Edit citation')} · @{target.citeKey}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={pick('Fechar edição de citação', 'Close citation editor')}
          className="p-0.5 rounded hover:bg-[var(--bg-surface)] cursor-pointer text-[var(--text-muted)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-3 space-y-2.5">
        {refItem ? (
          <div className="text-[14px] leading-snug text-[var(--text-muted)] line-clamp-2">
            <span className="font-medium text-[var(--text-ink)]">
              {refItem.authors[0]?.family || refItem.authors[0]?.literal || pick('Autor', 'Author')} (
              {refItem.issuedYear || 's.d.'})
            </span>{' '}
            — {refItem.title}
          </div>
        ) : (
          <div
            className="px-2 py-1.5 rounded border text-[14px]"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--danger-ink) 8%, transparent)',
              borderColor: 'color-mix(in srgb, var(--danger-ink) 35%, transparent)',
              color: 'var(--danger-ink)',
            }}
          >
            {pick(
              `Chave "@${target.citeKey}" não encontrada na biblioteca atual.`,
              `Cite key "@${target.citeKey}" was not found in the current library.`
            )}
          </div>
        )}

        <div>
          <div className="text-[13.5px] font-medium text-[var(--text-subtle)] mb-1">
            {pick('Formato no texto', 'Inline format')}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['parenthetical', pick('Parentética', 'Parenthetical')],
                ['narrative', pick('Narrativa', 'Narrative')],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className="px-2 py-1 rounded border text-[14px] font-medium cursor-pointer transition-colors"
                style={{
                  borderColor: mode === m ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  backgroundColor: mode === m ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  color: mode === m ? 'var(--accent-ink)' : 'var(--text-ink)',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="citation-chip-locator-input"
            className="block text-[13.5px] font-medium text-[var(--text-subtle)] mb-1"
          >
            {pick('Localizador (página, capítulo, secção)', 'Locator (page, chapter, section)')}
          </label>
          <input
            id="citation-chip-locator-input"
            ref={locatorInputRef}
            type="text"
            value={locator}
            onChange={(e) => setLocator(e.target.value)}
            placeholder={pick('ex.: 42, 42–45, cap. 3', 'e.g. 42, 42–45, ch. 3')}
            className="w-full px-2.5 py-1.5 rounded border text-sm outline-none focus:border-[var(--accent-ink)]"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          />
        </div>

        <div
          className="px-2.5 py-1.5 rounded border flex items-center justify-between gap-2 text-[14px]"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <span className="text-[var(--text-muted)]">{pick('Pré-visualização:', 'Preview:')}</span>
          <span className="pm-citation-chip font-semibold">{previewText}</span>
        </div>

        <div className="flex items-center justify-between gap-1.5 pt-1">
          <div className="flex items-center gap-1">
            {refItem && onEditReference && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditReference(refItem);
                }}
                className="px-2 py-1 rounded border inline-flex items-center gap-1 text-[14px] font-medium cursor-pointer hover:border-[var(--accent-ink)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                <Pencil className="w-3 h-3" />
                <span>{pick('Referência', 'Reference')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onRemove(target.pos)}
              aria-label={pick('Remover citação do texto', 'Remove citation from text')}
              className="px-2 py-1 rounded border inline-flex items-center gap-1 text-[14px] font-medium cursor-pointer hover:border-[var(--danger-ink)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--danger-ink)',
              }}
            >
              <Trash2 className="w-3 h-3" />
              <span>{pick('Remover', 'Remove')}</span>
            </button>
          </div>
          <button
            type="submit"
            className="px-2.5 py-1 rounded font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            <Check className="w-3 h-3" />
            <span>{pick('Aplicar', 'Apply')}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
