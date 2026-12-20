import React from 'react';
import { Compass, Layers, Lightbulb, Sparkles } from 'lucide-react';
import { DISSERTATION_SCHEMES } from '../../data/editorialData';
import type { SchemeDefinition, SchemeId } from '../../types/editor';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface SchemesWorkshopPanelProps {
  useWideGrid: boolean;
  selectedSchemeId: SchemeId;
  selectedScheme: SchemeDefinition;
  schemeValues: Record<string, string>;
  brainstormCardCount: number;
  hasCompassData?: boolean;
  onSelectScheme: (nextId: SchemeId) => void;
  onChangeFieldValue: (key: string, value: string) => void;
  onImportFromBoard: () => void;
  onImportFromCompass?: () => void;
  onGenerateScheme: (e: React.FormEvent) => void;
}

export const SchemesWorkshopPanel: React.FC<SchemesWorkshopPanelProps> = ({
  useWideGrid,
  selectedSchemeId,
  selectedScheme,
  schemeValues,
  brainstormCardCount,
  hasCompassData = false,
  onSelectScheme,
  onChangeFieldValue,
  onImportFromBoard,
  onImportFromCompass,
  onGenerateScheme,
}) => {
  const { pick } = useUiLocale();

  return (
    <div className={useWideGrid ? 'grid grid-cols-2 gap-5 items-start' : 'space-y-3.5'}>
      <div className="space-y-3">
        <div>
          <label
            htmlFor="schemeSelector"
            className="block text-[11px] font-semibold text-[var(--text-subtle)] mb-1"
          >
            {pick('Escolha o esquema estrutural (14 modelos):', 'Choose structural outline (14 models):')}
          </label>
          <select
            id="schemeSelector"
            value={selectedSchemeId}
            onChange={(e) => onSelectScheme(e.target.value as SchemeId)}
            className="w-full px-2.5 py-1.5 rounded border text-xs cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-ink)',
            }}
          >
            {DISSERTATION_SCHEMES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.number} — {s.title}
              </option>
            ))}
          </select>
        </div>

        <div
          className="p-3 rounded border space-y-2 text-xs"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="text-[11px] font-medium text-[var(--accent-ink)]">
            {selectedScheme.chapter}
          </div>
          <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
            {selectedScheme.whenToUse}
          </p>
          <ul
            className="space-y-1 pt-1 border-t text-[11px] text-[var(--text-ink)]"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {selectedScheme.structure.map((step, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <Layers className="w-3 h-3 mt-0.5 text-[var(--text-subtle)] shrink-0" />
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="space-y-3">
        {(brainstormCardCount > 0 || (hasCompassData && onImportFromCompass)) && (
          <div className="space-y-1.5">
            {hasCompassData && onImportFromCompass && (
              <button
                type="button"
                onClick={onImportFromCompass}
                className="w-full py-1.5 px-2.5 rounded border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent-ink)',
                }}
              >
                <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{pick('Preencher campos com a Bússola', 'Fill fields from Compass')}</span>
              </button>
            )}
            {brainstormCardCount > 0 && (
              <button
                type="button"
                onClick={onImportFromBoard}
                className="w-full py-1.5 px-2.5 rounded border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent-ink)',
                }}
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {pick(
                    `Importar ideias do mural (${brainstormCardCount}) para os campos`,
                    `Import board ideas (${brainstormCardCount}) into fields`
                  )}
                </span>
              </button>
            )}
          </div>
        )}

        <form onSubmit={onGenerateScheme} className="space-y-2.5">
          {selectedScheme.fields.map((field) => (
            <div key={field.key}>
              <label
                htmlFor={`scheme-${field.key}`}
                className="block text-[11px] font-medium text-[var(--text-ink)] mb-1"
              >
                {field.label}
              </label>
              <textarea
                id={`scheme-${field.key}`}
                rows={field.key === 'title' ? 1 : 2}
                value={schemeValues[field.key] || ''}
                onChange={(e) => onChangeFieldValue(field.key, e.target.value)}
                placeholder={field.placeholder}
                className="w-full px-2.5 py-1.5 rounded border text-xs resize-y"
                style={{
                  backgroundColor: 'var(--bg-paper)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              />
            </div>
          ))}

          <button
            type="submit"
            className="w-full py-2 px-3 rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent-ink)',
              color: '#FFFFFF',
            }}
            title={pick(
              'Substitui o documento atual pelo esqueleto estruturado (pede confirmação se já houver texto)',
              'Replaces the current document with the structured outline (asks confirmation if you already have text)'
            )}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{pick('Substituir esqueleto no editor', 'Replace skeleton in editor')}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
