import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { KNOWLEDGE_AREAS } from '../../data/mentorGuideData';
import { getPhaseWeakStrongExample } from '../../data/onda2GuideData';
import type { AcademicPhaseId, KnowledgeAreaId } from '../../types/editor';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface PhaseWeakStrongCardProps {
  phaseId: AcademicPhaseId;
  areaId?: KnowledgeAreaId;
  defaultOpen?: boolean;
  onInsertHtml: (html: string) => void;
}

export const PhaseWeakStrongCard: React.FC<PhaseWeakStrongCardProps> = ({
  phaseId,
  areaId = 'educacao',
  defaultOpen = false,
  onInsertHtml,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [open, setOpen] = useState(defaultOpen);
  const [localArea, setLocalArea] = useState<KnowledgeAreaId>(
    areaId && areaId !== 'geral' ? areaId : 'educacao'
  );
  const [inserted, setInserted] = useState(false);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  useEffect(() => {
    if (areaId && areaId !== 'geral') {
      setLocalArea(areaId);
    }
  }, [areaId]);

  useEffect(() => {
    setInserted(false);
  }, [phaseId, localArea]);

  const activeArea: KnowledgeAreaId = localArea && localArea !== 'geral' ? localArea : 'educacao';
  const example = getPhaseWeakStrongExample(phaseId, activeArea, uiLocale);

  const handleInsertTemplate = () => {
    onInsertHtml(`<p>${example.template}</p>`);
    setInserted(true);
    window.setTimeout(() => setInserted(false), 1800);
  };

  return (
    <section
      className="rounded-lg border overflow-hidden"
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
          <Sparkles className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[11px] text-[var(--text-ink)] truncate">
            {pick('Comparador: Fraco vs. Forte', 'Compare: Weak vs. Strong')}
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
          className="px-3 pb-3 pt-2 border-t space-y-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {/* Area Filter Row */}
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label={pick('Filtrar exemplo da fase por área', 'Filter phase example by area')}
          >
            {KNOWLEDGE_AREAS.map((area) => {
              const active = example.areaId === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLocalArea(area.id)}
                  className="px-1.5 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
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
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center gap-1 text-[10px] font-semibold text-[var(--danger-ink)]">
              <XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{pick('Fraco (evitar)', 'Weak (avoid)')}</span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-snug italic">
              “{example.weak}”
            </p>
          </div>

          {/* Strong Example */}
          <div
            className="rounded border p-2 space-y-1"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center gap-1 text-[10px] font-semibold text-[var(--ok-ink)]">
              <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{pick('Forte (exemplo ilustrativo)', 'Strong (illustrative example)')}</span>
            </div>
            <p className="text-[11px] text-[var(--text-ink)] leading-snug">
              “{example.strong}”
            </p>
            <p className="text-[10.5px] text-[var(--text-muted)] leading-snug pt-0.5">
              <strong className="font-semibold text-[var(--text-ink)]">
                {pick('Porquê funciona: ', 'Why it works: ')}
              </strong>
              {example.why}
            </p>
          </div>

          {/* Scaffold Insert Action */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <span className="text-[10px] text-[var(--text-subtle)] leading-tight">
              {pick(
                'Insere molde editável com campos […] no cursor.',
                'Inserts an editable […] scaffold at the cursor.'
              )}
            </span>
            <button
              type="button"
              onClick={handleInsertTemplate}
              className="px-2.5 py-1 rounded border text-[10.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer hover:opacity-95"
              style={{
                backgroundColor: inserted ? 'var(--ok-ink)' : 'var(--bg-surface)',
                borderColor: inserted ? 'var(--ok-ink)' : 'var(--accent-ink)',
                color: inserted ? '#FFFFFF' : 'var(--accent-ink)',
              }}
            >
              {inserted ? (
                <>
                  <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{pick('Inserido', 'Inserted')}</span>
                </>
              ) : (
                <>
                  <Plus className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{pick('Inserir molde', 'Insert template')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
