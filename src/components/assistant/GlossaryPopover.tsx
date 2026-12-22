import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';
import { MENTOR_GLOSSARY, type GlossaryTermId } from '../../data/mentorGuideData';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface GlossaryPopoverProps {
  termId: GlossaryTermId;
  emphasize?: boolean;
  className?: string;
}

const POPOVER_WIDTH = 264;

export const GlossaryPopover: React.FC<GlossaryPopoverProps> = ({
  termId,
  emphasize = false,
  className = '',
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 12,
    width: POPOVER_WIDTH,
  });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const panelId = useId();
  const entry = MENTOR_GLOSSARY[termId];

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(POPOVER_WIDTH, vw - 24);
    let left = rect.left + rect.width / 2 - width / 2;
    left = Math.max(12, Math.min(vw - width - 12, left));

    const panelHeight = panelRef.current?.offsetHeight || 190;
    const spaceBelow = vh - rect.bottom - 12;
    const top =
      spaceBelow >= panelHeight || rect.top < panelHeight + 12
        ? Math.min(vh - panelHeight - 12, rect.bottom + 6)
        : Math.max(12, rect.top - panelHeight - 6);

    setCoords({ top: Math.max(12, top), left, width });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        panelRef.current &&
        !panelRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open, updatePosition]);

  if (!entry) return null;

  const en = uiLocale === 'en';
  const term = en ? entry.termEn : entry.termPt;
  const definition = en ? entry.definitionEn : entry.definitionPt;
  const whyNow = en ? entry.whyNowEn : entry.whyNowPt;
  const example = en ? entry.exampleEn : entry.examplePt;

  return (
    <span className={`inline-flex items-center ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={pick(`Explicar: ${term}`, `Explain: ${term}`)}
        title={pick(`O que é «${term}»?`, `What is "${term}"?`)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`inline-flex items-center justify-center rounded-full p-0.5 cursor-pointer transition-colors ${
          emphasize || open
            ? 'text-[var(--accent-ink)] hover:bg-[var(--accent-soft)]'
            : 'text-[var(--text-subtle)] hover:text-[var(--accent-ink)] hover:bg-[var(--bg-canvas)]'
        }`}
      >
        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={term}
            className="fixed z-[120] rounded-lg border p-2.5 shadow-xl space-y-1.5 text-left font-normal"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[14px] font-semibold text-[var(--accent-ink)] leading-snug">
                {term}
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                aria-label={pick('Fechar explicação', 'Close explanation')}
                className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>

            <p className="text-[13.5px] text-[var(--text-ink)] leading-snug">
              {definition}
            </p>

            <p className="text-[13px] text-[var(--text-muted)] leading-snug">
              <strong className="font-semibold text-[var(--text-ink)]">
                {pick('Porque importa agora: ', 'Why it matters now: ')}
              </strong>
              {whyNow}
            </p>

            <div
              className="rounded border px-2 py-1.5 text-[13px] text-[var(--text-muted)] leading-snug"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <strong className="font-semibold text-[var(--text-ink)]">
                {pick('Exemplo: ', 'Example: ')}
              </strong>
              {example}
            </div>
          </div>,
          document.body
        )}
    </span>
  );
};
