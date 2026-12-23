import React, { useMemo, useState } from 'react';
import { BookOpen, Copy, Check, Plus, Search, X } from 'lucide-react';
import { CONNECTOR_GROUPS } from '../data/editorialData';
import type { ConnectorItem } from '../types/editor';
import { getConnectorIntentionGroups } from '../utils/journeyEngine';
import { useUiLocale } from '../contexts/UiLocaleContext';

interface ConnectorsModalProps {
  open: boolean;
  onClose: () => void;
  onInsertConnector: (term: string) => void;
}

export const ConnectorsModal: React.FC<ConnectorsModalProps> = ({
  open,
  onClose,
  onInsertConnector,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [query, setQuery] = useState('');
  const [selectedIntentionId, setSelectedIntentionId] = useState<string>('all');
  const [activeItem, setActiveItem] = useState<ConnectorItem | null>(null);
  const [copiedTerm, setCopiedTerm] = useState<string | null>(null);

  const intentionGroups = useMemo(
    () => getConnectorIntentionGroups(CONNECTOR_GROUPS, uiLocale),
    [uiLocale]
  );

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return intentionGroups
      .filter((ig) => selectedIntentionId === 'all' || ig.id === selectedIntentionId)
      .map((ig) => {
        if (!q) return ig;
        const matchedItems = ig.group.items.filter(
          (item) =>
            item.term.toLowerCase().includes(q) ||
            item.meaning.toLowerCase().includes(q) ||
            item.examples.some((ex) => ex.toLowerCase().includes(q)) ||
            item.synonyms.some((syn) => syn.toLowerCase().includes(q)) ||
            ig.intentionLabel.toLowerCase().includes(q)
        );
        return {
          ...ig,
          group: { ...ig.group, items: matchedItems },
        };
      })
      .filter((ig) => ig.group.items.length > 0);
  }, [intentionGroups, selectedIntentionId, query]);

  const totalCount = useMemo(
    () => filteredGroups.reduce((acc, g) => acc + g.group.items.length, 0),
    [filteredGroups]
  );

  if (!open) return null;

  const handleCopy = async (term: string) => {
    try {
      await navigator.clipboard?.writeText(term);
      setCopiedTerm(term);
      window.setTimeout(() => setCopiedTerm(null), 1400);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.45)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="connectorsModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-5xl h-[82vh] max-h-[760px] rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        {/* Header */}
        <header
          className="px-5 py-3.5 border-b flex items-center justify-between gap-4 shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="min-w-0">
            <h2
              id="connectorsModalTitle"
              className="text-[16.5px] font-semibold flex items-center gap-2 text-[var(--text-ink)]"
            >
              <BookOpen className="w-4 h-4 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
              <span>{pick('Biblioteca de Conectivos por Intenção', 'Connectors Library by Intention')}</span>
            </h2>
            <p className="text-[13.5px] text-[var(--text-muted)] mt-0.5">
              {pick(
                'Escolhe primeiro o que queres fazer na frase — depois compara os conectivos, significados e exemplos de uso.',
                'Pick what you want the sentence to do first — then compare connectors, meanings, and usage examples.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Fechar janela de conectivos', 'Close connectors window')}
            className="p-2 rounded-md border hover:bg-[var(--bg-surface)] cursor-pointer shrink-0"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Body: left intention rail + right list & detail */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Intentions sidebar */}
          <aside
            className="w-64 shrink-0 border-r overflow-y-auto p-3 space-y-1"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
            aria-label={pick('Filtrar por intenção', 'Filter by intention')}
          >
            <button
              type="button"
              onClick={() => setSelectedIntentionId('all')}
              className="w-full text-left px-2.5 py-2 rounded-md text-[13.5px] flex items-center justify-between gap-2 cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  selectedIntentionId === 'all' ? 'var(--accent-soft)' : 'transparent',
                color:
                  selectedIntentionId === 'all' ? 'var(--accent-ink)' : 'var(--text-ink)',
                fontWeight: selectedIntentionId === 'all' ? 600 : 500,
              }}
            >
              <span>{pick('Todas as intenções', 'All intentions')}</span>
              <span className="font-code text-[12.5px] tabular-nums opacity-75">
                {CONNECTOR_GROUPS.reduce((sum, g) => sum + g.items.length, 0)}
              </span>
            </button>

            <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />

            {intentionGroups.map((ig) => {
              const active = selectedIntentionId === ig.id;
              return (
                <button
                  key={ig.id}
                  type="button"
                  onClick={() => setSelectedIntentionId(ig.id)}
                  className="w-full text-left px-2.5 py-2 rounded-md cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-ink)' : 'var(--text-ink)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] leading-tight" style={{ fontWeight: active ? 600 : 500 }}>
                      {ig.intentionLabel}
                    </span>
                    <span className="font-code text-[12px] tabular-nums text-[var(--text-subtle)] shrink-0">
                      {ig.group.items.length}
                    </span>
                  </div>
                  <div className="text-[12px] text-[var(--text-subtle)] mt-0.5 leading-snug">
                    {ig.shortHint}
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Main content */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Search bar */}
            <div
              className="px-4 py-3 border-b flex items-center gap-3 shrink-0"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={pick(
                    'Pesquisar por conectivo, intenção, significado ou exemplo…',
                    'Search by connector, intention, meaning, or example…'
                  )}
                  className="w-full pl-9 pr-3 py-2 rounded-md border text-[14px]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                />
              </div>
              <span className="text-[13px] font-code tabular-nums text-[var(--text-subtle)] shrink-0">
                {totalCount} {pick('opções', 'items')}
              </span>
            </div>

            {/* Cards list */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {filteredGroups.length === 0 ? (
                <div className="py-12 text-center text-[14px] text-[var(--text-muted)]">
                  {pick(
                    'Nenhum conectivo corresponde à pesquisa atual.',
                    'No connectors match your search.'
                  )}
                </div>
              ) : (
                filteredGroups.map((ig) => (
                  <section key={ig.id} className="space-y-2.5">
                    <div
                      className="pb-1.5 border-b flex items-baseline justify-between gap-2"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <h3 className="text-[15px] font-semibold text-[var(--text-ink)]">
                        {ig.intentionLabel}
                      </h3>
                      <span className="text-[13px] text-[var(--text-subtle)]">{ig.shortHint}</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {ig.group.items.map((item) => {
                        const isSelected = activeItem?.term === item.term;
                        return (
                          <article
                            key={`${ig.id}-${item.term}`}
                            onClick={() => setActiveItem(item)}
                            className="p-3 rounded-lg border flex flex-col justify-between gap-2 cursor-pointer transition-colors"
                            style={{
                              backgroundColor: isSelected
                                ? 'var(--accent-soft)'
                                : 'var(--bg-elevated)',
                              borderColor: isSelected
                                ? 'var(--accent-ink)'
                                : 'var(--border-hairline)',
                            }}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <h4 className="text-[15px] font-semibold text-[var(--text-ink)]">
                                  {item.term}
                                </h4>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleCopy(item.term);
                                    }}
                                    title={pick('Copiar conectivo', 'Copy connector')}
                                    className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                                  >
                                    {copiedTerm === item.term ? (
                                      <Check className="w-3.5 h-3.5 text-[var(--ok-ink)]" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onInsertConnector(item.term);
                                      onClose();
                                    }}
                                    className="px-2.5 py-1 rounded text-[13px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer hover:opacity-95"
                                    style={{ backgroundColor: 'var(--accent-ink)' }}
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>{pick('Inserir', 'Insert')}</span>
                                  </button>
                                </div>
                              </div>

                              <p className="text-[13.5px] text-[var(--text-muted)] leading-snug">
                                {item.meaning}
                              </p>

                              <div className="space-y-1 pt-0.5">
                                {item.examples.map((ex, i) => (
                                  <p
                                    key={i}
                                    className="text-[13.5px] text-[var(--text-ink)] font-editorial-prose italic leading-snug"
                                  >
                                    “{ex}”
                                  </p>
                                ))}
                              </div>
                            </div>

                            {item.synonyms.length > 0 && (
                              <div
                                className="pt-1.5 border-t text-[12.5px] text-[var(--text-subtle)]"
                                style={{ borderColor: 'var(--border-hairline)' }}
                              >
                                <span className="font-medium text-[var(--text-muted)]">
                                  {pick('Alternativas:', 'Alternatives:')}{' '}
                                </span>
                                {item.synonyms.join(' · ')}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer
          className="px-5 py-2.5 border-t flex items-center justify-between gap-2 text-[13px] text-[var(--text-muted)] shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <span>
            {pick(
              'Dica: também podes inserir conectivos rapidamente pelo clique direito no texto.',
              'Tip: you can also insert connectors quickly via right-click inside the editor.'
            )}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md border text-[13.5px] font-medium hover:bg-[var(--bg-surface)] cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-ink)' }}
          >
            {pick('Fechar', 'Close')}
          </button>
        </footer>
      </div>
    </div>
  );
};
