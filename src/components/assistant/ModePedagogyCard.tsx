import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { getSpecialModeGuide } from '../../utils/onda3Defense';
import type { WorkModeId } from '../../types/editor';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface ModePedagogyCardProps {
  modeId: WorkModeId;
  defaultOpen?: boolean;
}

export const ModePedagogyCard: React.FC<ModePedagogyCardProps> = ({
  modeId,
  defaultOpen = false,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen, modeId]);

  const guide = getSpecialModeGuide(modeId);
  const pt = uiLocale !== 'en';

  return (
    <section
      className="rounded-lg border overflow-hidden text-sm"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <BookOpen className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[14px] text-[var(--text-ink)] truncate">
            {pick('Guia do Modo:', 'Mode Guide:')} {pt ? guide.titlePt : guide.titleEn}
          </span>
        </span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          className="px-3 pb-3 pt-2.5 border-t space-y-2"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="text-[13.5px] font-semibold text-[var(--accent-ink)]">
            {pt ? guide.focusLabelPt : guide.focusLabelEn}
          </div>
          <p className="text-[14px] text-[var(--text-ink)] leading-snug">
            {pt ? guide.goalPt : guide.goalEn}
          </p>

          <div
            className="rounded border p-2 space-y-1"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="text-[13px] font-semibold text-[var(--text-subtle)] uppercase tracking-wide">
              {pick('Estrutura recomendada', 'Recommended structure')}
            </div>
            <p className="text-[13.5px] text-[var(--text-ink)] leading-relaxed">
              {(pt ? guide.keySectionsPt : guide.keySectionsEn).join(' · ')}
            </p>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1 text-[13.5px] font-semibold text-[var(--warn-ink)]">
              <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{pick('Armadilhas deste modo', 'Common pitfalls for this mode')}</span>
            </div>
            <ul className="space-y-0.5 text-[13.5px] text-[var(--text-muted)] leading-snug pl-3 list-disc">
              {(pt ? guide.pitfallsPt : guide.pitfallsEn).map((pitfall, idx) => (
                <li key={idx}>{pitfall}</li>
              ))}
            </ul>
          </div>

          <div
            className="rounded border p-2 flex items-start gap-1.5 text-[13.5px] text-[var(--text-ink)] leading-snug"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--ok-ink)] mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">
                {pick('Fecho / Entrega: ', 'Wrap-up / Delivery: ')}
              </strong>
              {pt ? guide.deliveryTipPt : guide.deliveryTipEn}
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
