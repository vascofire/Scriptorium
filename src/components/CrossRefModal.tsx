import React, { useMemo } from 'react';
import { BarChart3, Link2, RefreshCw, Table2, X } from 'lucide-react';
import { useUiLocale } from '../contexts/UiLocaleContext';
import { extractDocumentIndices } from '../utils/academicEngine';

interface CrossRefModalProps {
  open: boolean;
  docHtml: string;
  onClose: () => void;
  onInsertCrossRef: (payload: {
    targetType: 'figure' | 'table';
    targetId: string;
    displayText: string;
  }) => void;
  onSyncAllCrossRefs?: () => void;
}

export const CrossRefModal: React.FC<CrossRefModalProps> = ({
  open,
  docHtml,
  onClose,
  onInsertCrossRef,
  onSyncAllCrossRefs,
}) => {
  const { pick } = useUiLocale();
  const indices = useMemo(() => extractDocumentIndices(docHtml), [docHtml]);
  const hasAny = indices.figures.length > 0 || indices.tables.length > 0;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={pick('Inserir Referência Cruzada', 'Insert Cross-Reference')}
    >
      <div
        className="w-full max-w-lg rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b shrink-0"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[var(--accent-ink)]" />
            <h2 className="font-editorial-display text-base font-semibold">
              {pick('Inserir Referência Cruzada', 'Insert Cross-Reference')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Fechar referências cruzadas', 'Close cross-references')}
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <p className="text-[11px] text-[var(--text-muted)]">
            {pick(
              'Selecione uma figura ou tabela do documento para inserir uma remissão dinâmica (ex.:',
              'Select a figure or table in the document to insert a dynamic cross-reference (e.g.,'
            )}{' '}
            <span className="font-semibold text-[var(--ok-ink)]">{pick('Figura 1', 'Figure 1')}</span>{' '}
            {pick('ou', 'or')}{' '}
            <span className="font-semibold text-[var(--ok-ink)]">{pick('Tabela 1', 'Table 1')}</span>
            {pick(
              '). A numeração atualiza-se automaticamente se a ordem mudar.',
              '). Numbering updates automatically if item order changes.'
            )}
          </p>

          {!hasAny ? (
            <div
              className="p-4 rounded-lg border text-center space-y-1.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="font-semibold text-[var(--text-ink)]">
                {pick(
                  'Nenhuma figura ou tabela encontrada no documento',
                  'No figures or tables found in this document'
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {pick(
                  'Insira primeiro uma figura gráfica (menu Ferramentas → Gráficos) ou uma tabela (menu Ferramentas → Inserir tabela) para poder referenciá-la no texto.',
                  'Insert a chart figure (Tools → Charts) or a table (Tools → Insert table) first to cross-reference it here.'
                )}
              </p>
            </div>
          ) : (
            <>
              {indices.figures.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-[11px] text-[var(--text-subtle)] uppercase tracking-wide">
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>{pick(`Figuras (${indices.figures.length})`, `Figures (${indices.figures.length})`)}</span>
                  </div>
                  <div className="space-y-1">
                    {indices.figures.map((fig) => {
                      const label = pick(`Figura ${fig.index}`, `Figure ${fig.index}`);
                      return (
                        <button
                          key={`${fig.id}-${fig.index}`}
                          type="button"
                          onClick={() => {
                            onInsertCrossRef({
                              targetType: 'figure',
                              targetId: fig.id,
                              displayText: label,
                            });
                            onClose();
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between gap-3 hover:border-[var(--accent-ink)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--text-ink)]">
                              {label} — {fig.caption}
                            </div>
                            {fig.source && (
                              <div className="text-[10.5px] text-[var(--text-subtle)] truncate">
                                {pick('Fonte:', 'Source:')} {fig.source}
                              </div>
                            )}
                          </div>
                          <span
                            className="px-2 py-0.5 rounded text-[10.5px] font-semibold shrink-0"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-ink)',
                            }}
                          >
                            {pick('Inserir', 'Insert')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {indices.tables.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-[11px] text-[var(--text-subtle)] uppercase tracking-wide">
                    <Table2 className="w-3.5 h-3.5" />
                    <span>{pick(`Tabelas (${indices.tables.length})`, `Tables (${indices.tables.length})`)}</span>
                  </div>
                  <div className="space-y-1">
                    {indices.tables.map((tbl) => {
                      const label = pick(`Tabela ${tbl.index}`, `Table ${tbl.index}`);
                      return (
                        <button
                          key={`${tbl.id}-${tbl.index}`}
                          type="button"
                          onClick={() => {
                            onInsertCrossRef({
                              targetType: 'table',
                              targetId: tbl.id,
                              displayText: label,
                            });
                            onClose();
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between gap-3 hover:border-[var(--accent-ink)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--text-ink)]">
                              {label} — {tbl.caption}
                            </div>
                          </div>
                          <span
                            className="px-2 py-0.5 rounded text-[10.5px] font-semibold shrink-0"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-ink)',
                            }}
                          >
                            {pick('Inserir', 'Insert')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div
          className="px-5 py-3 border-t flex items-center justify-between gap-2 shrink-0"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
        >
          {onSyncAllCrossRefs ? (
            <button
              type="button"
              onClick={onSyncAllCrossRefs}
              className="px-2.5 py-1.5 rounded border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface)]"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
            >
              <RefreshCw className="w-3 h-3" />
              <span>{pick('Atualizar referências', 'Refresh references')}</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border text-xs cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {pick('Fechar', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
