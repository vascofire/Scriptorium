import React from 'react';
import { Info, Plus, Search } from 'lucide-react';
import type { ConnectorGroup, ConnectorItem } from '../../types/editor';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface ConnectorsReferencePanelProps {
  query: string;
  onQueryChange: (q: string) => void;
  filteredGroups: ConnectorGroup[];
  activeInfo: ConnectorItem | null;
  onSelectInfo: (item: ConnectorItem | null) => void;
  onInsertConnector: (term: string) => void;
}

export const ConnectorsReferencePanel: React.FC<ConnectorsReferencePanelProps> = ({
  query,
  onQueryChange,
  filteredGroups,
  activeInfo,
  onSelectInfo,
  onInsertConnector,
}) => {
  const { pick } = useUiLocale();

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div
        className="p-3 border-b space-y-2 shrink-0"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
            aria-hidden="true"
          />
          <label htmlFor="connectorSearch" className="sr-only">
            {pick('Filtrar partículas de ligação', 'Filter linking words')}
          </label>
          <input
            id="connectorSearch"
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={pick(
              'Filtrar 64 conectivos por palavra ou uso…',
              'Filter 64 connectors by word or use…'
            )}
            className="w-full pl-8 pr-2.5 py-1.5 rounded border text-sm"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          />
        </div>

        {activeInfo && (
          <div
            id="connectorInfoPanel"
            className="p-2.5 rounded border text-[14.5px] space-y-1.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--accent-ink)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <strong className="text-[var(--accent-ink)] text-sm">{activeInfo.term}</strong>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onInsertConnector(activeInfo.term)}
                  className="text-[13.5px] font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer"
                >
                  {pick('Inserir', 'Insert')}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectInfo(null)}
                  className="text-[13.5px] text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                >
                  {pick('Fechar', 'Close')}
                </button>
              </div>
            </div>

            <div>
              <span className="font-semibold text-[var(--text-ink)]">
                {pick('Significado:', 'Meaning:')}{' '}
              </span>
              <span className="text-[var(--text-muted)]">{activeInfo.meaning}</span>
            </div>

            <div>
              <span className="font-semibold text-[var(--text-ink)] block">
                {pick('Exemplos de uso:', 'Usage examples:')}
              </span>
              <ul className="mt-0.5 space-y-1 pl-2 text-[var(--text-ink)] font-editorial-prose italic">
                {activeInfo.examples.map((ex, i) => (
                  <li key={i}>“{ex}”</li>
                ))}
              </ul>
            </div>

            <div>
              <span className="font-semibold text-[var(--text-ink)]">
                {pick('Sinónimos:', 'Synonyms:')}{' '}
              </span>
              <span className="text-[var(--text-muted)]">
                {activeInfo.synonyms.join(' · ')}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {filteredGroups.map((group, idx) => (
          <details
            key={group.id}
            open={idx < 2 || query.trim().length > 0}
            className="rounded border"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <summary className="px-2.5 py-2 text-sm font-semibold text-[var(--text-ink)] cursor-pointer select-none flex items-center justify-between">
              <span>{group.name}</span>
              <span className="font-code text-[13px] text-[var(--text-subtle)]">
                {group.items.length}
              </span>
            </summary>
            <div
              className="px-2 pb-2 pt-1 space-y-1 border-t"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {group.items.map((item) => (
                <div
                  key={item.term}
                  className="flex items-center justify-between gap-1 rounded px-1.5 py-1 hover:bg-[var(--bg-surface)]"
                >
                  <button
                    type="button"
                    onClick={() => onInsertConnector(item.term)}
                    className="text-left text-sm text-[var(--text-ink)] hover:text-[var(--accent-ink)] flex-1 min-w-0 truncate cursor-pointer"
                    title={pick(
                      `Inserir "${item.term}" no cursor`,
                      `Insert "${item.term}" at cursor`
                    )}
                  >
                    {item.term}
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={pick(
                        `Significado, exemplos e sinónimos de ${item.term}`,
                        `Meaning, examples, and synonyms for ${item.term}`
                      )}
                      title={pick(
                        'Significado, exemplos e sinónimos',
                        'Meaning, examples, and synonyms'
                      )}
                      onClick={() => onSelectInfo(item)}
                      className="p-1 rounded text-[var(--text-subtle)] hover:text-[var(--accent-ink)] cursor-pointer"
                    >
                      <Info className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`${pick('Inserir', 'Insert')} ${item.term}`}
                      title={pick('Inserir no cursor', 'Insert at cursor')}
                      onClick={() => onInsertConnector(item.term)}
                      className="p-1 rounded text-[var(--text-subtle)] hover:text-[var(--accent-ink)] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
};
