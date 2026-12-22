import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  getExamplesForFieldAndArea,
  KNOWLEDGE_AREAS,
  type WeakStrongField,
} from '../../data/mentorGuideData';
import type { KnowledgeAreaId } from '../../types/editor';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface WeakStrongExamplesCardProps {
  field: WeakStrongField;
  areaId?: KnowledgeAreaId;
  defaultOpen?: boolean;
  hasExistingValue?: boolean;
  onSelectArea?: (areaId: KnowledgeAreaId) => void;
  onApplyTemplate: (template: string) => void;
  label?: string;
}

export const WeakStrongExamplesCard: React.FC<WeakStrongExamplesCardProps> = ({
  field,
  areaId = 'educacao',
  defaultOpen = false,
  hasExistingValue = false,
  onSelectArea,
  onApplyTemplate,
  label,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [open, setOpen] = useState(defaultOpen);
  const [localArea, setLocalArea] = useState<KnowledgeAreaId>(
    areaId === 'geral' ? 'educacao' : areaId
  );
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  useEffect(() => {
    if (areaId && areaId !== 'geral') {
      setLocalArea(areaId);
    }
  }, [areaId]);

  const activeArea: KnowledgeAreaId =
    areaId && areaId !== 'geral' ? areaId : localArea;
  const ex = getExamplesForFieldAndArea(field, activeArea, uiLocale);

  const handleAreaClick = (next: KnowledgeAreaId) => {
    setLocalArea(next);
    setConfirmOverwrite(false);
    onSelectArea?.(next);
  };

  const handleApply = () => {
    if (hasExistingValue && !confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    setConfirmOverwrite(false);
    onApplyTemplate(ex.template);
  };

  const heading =
    label || pick('Comparar exemplo: Fraco vs. Forte', 'Compare example: Weak vs. Strong');

  return (
    <div
      className="rounded-md border overflow-hidden mt-1.5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setConfirmOverwrite(false);
        }}
        className="w-full px-2 py-1.5 flex items-center justify-between gap-2 text-[13.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          <Sparkles className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="truncate">{heading}</span>
        </span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          className="px-2 pb-2 pt-1.5 border-t space-y-2"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {/* Area Filter Row */}
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label={pick('Filtrar exemplo por área', 'Filter example by field')}
          >
            {KNOWLEDGE_AREAS.map((area) => {
              const active = ex.areaId === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => handleAreaClick(area.id)}
                  aria-pressed={active}
                  className="px-1.5 py-0.5 rounded border text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                    borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: active ? '#FFFFFF' : 'var(--text-muted)',
                  }}
                >
                  {uiLocale === 'en' ? area.shortEn : area.shortPt}
                </button>
              );
            })}
          </div>

          {/* Weak Example */}
          <div
            className="rounded border p-2 space-y-0.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center gap-1 text-[13px] font-semibold text-[var(--danger-ink)]">
              <XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{pick('Fraco (evitar)', 'Weak (avoid)')}</span>
            </div>
            <p className="text-[13.5px] text-[var(--text-muted)] leading-snug italic">
              “{ex.weak}”
            </p>
          </div>

          {/* Strong Example */}
          <div
            className="rounded border p-2 space-y-1"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center gap-1 text-[13px] font-semibold text-[var(--ok-ink)]">
              <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{pick('Forte (exemplo ilustrativo)', 'Strong (illustrative example)')}</span>
            </div>
            <p className="text-[13.5px] text-[var(--text-ink)] leading-snug">
              “{ex.strong}”
            </p>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug">
              <strong className="font-semibold text-[var(--text-ink)]">
                {pick('Porquê funciona: ', 'Why it works: ')}
              </strong>
              {ex.why}
            </p>
          </div>

          {/* Editable Scaffold Action */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <span className="text-[12.5px] text-[var(--text-subtle)] leading-tight">
              {pick(
                'Insere apenas um molde com campos […], nunca texto pronto.',
                'Inserts only an editable […] scaffold, never copy-paste text.'
              )}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {confirmOverwrite && (
                <button
                  type="button"
                  onClick={() => setConfirmOverwrite(false)}
                  className="px-2 py-0.5 rounded border text-[13px] font-medium text-[var(--text-muted)] cursor-pointer whitespace-nowrap"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  {pick('Cancelar', 'Cancel')}
                </button>
              )}
              <button
                type="button"
                onClick={handleApply}
                className="px-2 py-0.5 rounded border text-[13px] font-semibold cursor-pointer whitespace-nowrap hover:opacity-95"
                style={{
                  backgroundColor: confirmOverwrite ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                  borderColor: 'var(--accent-ink)',
                  color: confirmOverwrite ? '#FFFFFF' : 'var(--accent-ink)',
                }}
              >
                {confirmOverwrite
                  ? pick('Substituir com molde', 'Replace with template')
                  : pick('Usar como molde', 'Use as template')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
