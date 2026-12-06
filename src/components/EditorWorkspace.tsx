import React, { useState } from 'react';
import { Copy, Check, Replace, Search, X } from 'lucide-react';
import type { DocumentMeta, ViewMode } from '../types/editor';

interface EditorWorkspaceProps {
  editorRef: React.RefObject<HTMLDivElement | null>;
  view: ViewMode;
  numberedSections: boolean;
  focusMode: boolean;
  meta: DocumentMeta;
  markdownOutput: string;
  onEditorInput: () => void;
  onDropFiles: (files: FileList) => void;
  srOpen: boolean;
  onCloseSr: () => void;
  onCountMatches: (query: string) => number;
  onReplaceAll: (query: string, replacement: string) => number;
  onOpenMetadata: () => void;
  onEditorContextMenu: (e: React.MouseEvent<HTMLDivElement>) => void;
}

export const EditorWorkspace: React.FC<EditorWorkspaceProps> = ({
  editorRef,
  view,
  numberedSections,
  focusMode,
  meta,
  markdownOutput,
  onEditorInput,
  onDropFiles,
  srOpen,
  onCloseSr,
  onCountMatches,
  onReplaceAll,
  onOpenMetadata,
  onEditorContextMenu,
}) => {
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [replaceFeedback, setReplaceFeedback] = useState<string>('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  const handleCount = (q: string) => {
    setFindQuery(q);
    setReplaceFeedback('');
    setMatchCount(q ? onCountMatches(q) : null);
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const count = onReplaceAll(findQuery, replaceText);
    setMatchCount(0);
    setReplaceFeedback(`${count} ocorrência(s) substituída(s)`);
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdownOutput);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <main
      className="flex-1 min-w-0 flex flex-col overflow-hidden relative"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setIsDragOver(true);
        }
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Search & Replace Bar (srBar) */}
      {srOpen && (
        <div
          id="srBar"
          className="flex flex-wrap items-center gap-2 px-4 py-2 border-b text-xs shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
            <label htmlFor="srFindInput" className="sr-only">
              Procurar texto
            </label>
            <input
              id="srFindInput"
              type="text"
              value={findQuery}
              onChange={(e) => handleCount(e.target.value)}
              placeholder="Procurar no texto…"
              autoFocus
              className="px-2 py-1 rounded border text-xs w-44"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Replace className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
            <label htmlFor="srReplaceInput" className="sr-only">
              Substituir por
            </label>
            <input
              id="srReplaceInput"
              type="text"
              value={replaceText}
              onChange={(e) => setReplaceText(e.target.value)}
              placeholder="Substituir por…"
              className="px-2 py-1 rounded border text-xs w-44"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
          </div>

          <button
            type="button"
            onClick={handleReplaceAll}
            disabled={!findQuery}
            className="px-2.5 py-1 rounded font-medium border text-xs cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent-ink)',
              borderColor: 'var(--accent-ink)',
              color: '#FFFFFF',
            }}
          >
            Substituir tudo
          </button>

          {matchCount !== null && (
            <span className="font-code text-[11px] text-[var(--text-muted)]">
              {matchCount} ocorrência(s)
            </span>
          )}
          {replaceFeedback && (
            <span className="font-code text-[11px] text-[var(--ok-ink)]">{replaceFeedback}</span>
          )}

          <button
            type="button"
            onClick={onCloseSr}
            aria-label="Fechar barra de procura"
            className="ml-auto p-1 rounded hover:bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Drag & drop overlay */}
      {isDragOver && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[var(--bg-canvas)]/90 border-2 border-dashed border-[var(--accent-ink)] m-3 rounded-lg pointer-events-none">
          <div className="text-center">
            <p className="font-editorial-display text-lg font-semibold text-[var(--accent-ink)]">
              Largue o ficheiro Markdown (.md) para importar
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              O front matter YAML e o corpo serão carregados no editor.
            </p>
          </div>
        </div>
      )}

      {/* Split / Editor / Preview Container */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* WYSIWYG A4 Page Area */}
        <div
          className={`flex-1 min-w-0 overflow-y-auto ${
            view === 'split' ? 'px-3 sm:px-5 py-4 h-1/2 md:h-auto' : 'px-4 sm:px-8 py-6'
          } ${view === 'preview' ? 'hidden' : 'block'}`}
        >
          {/* Quiet unboxed metadata summary strip above paper */}
          <div className="max-w-[794px] mx-auto mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-subtle)]">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span>{meta.category || 'Geral'}</span>
              <span aria-hidden="true">·</span>
              <span>{meta.output === 'jekyll' ? 'Saída Jekyll' : 'Markdown Livre'}</span>
              {meta.tags.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[260px]">{meta.tags.join(', ')}</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenMetadata}
              className="text-xs font-medium text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
            >
              Editar metadados
            </button>
          </div>

          <div
            ref={editorRef}
            id="editorCanvas"
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label="Área de edição do artigo"
            onInput={onEditorInput}
            onContextMenu={onEditorContextMenu}
            className={`editor-page ${numberedSections ? 'numbered' : ''} ${
              focusMode ? 'focus-mode' : ''
            } ${view === 'split' ? 'split-view' : ''}`}
          />
        </div>

        {/* Markdown Preview Area */}
        {(view === 'preview' || view === 'split') && (
          <section
            aria-label="Pré-visualização Markdown"
            className={`flex flex-col overflow-hidden ${
              view === 'split'
                ? 'w-full md:w-1/2 h-1/2 md:h-auto border-t md:border-t-0 md:border-l'
                : 'w-full flex-1 md:border-l'
            }`}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div
              className="flex items-center justify-between px-4 py-2 border-b text-xs shrink-0"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <span className="font-medium text-[var(--text-muted)]">
                Markdown GFM & Front Matter YAML
              </span>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                {copiedMd ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--ok-ink)]" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar Markdown</span>
                  </>
                )}
              </button>
            </div>
            <pre
              className="flex-1 overflow-auto p-5 font-code text-[12.5px] leading-relaxed whitespace-pre-wrap"
              style={{ color: 'var(--text-ink)' }}
            >
              {markdownOutput}
            </pre>
          </section>
        )}
      </div>
    </main>
  );
};
