import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Columns2,
  FileCode2,
  FileEdit,
  PenLine,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PreviewKind, ViewMode } from '../types/editor';
import { DEFAULT_ZOOM, MAX_ZOOM, MIN_ZOOM, stepZoom, ZOOM_STEP } from '../utils/editorZoom';

interface StatusBarProps {
  assistantWindowOpen?: boolean;
  onToggleAssistantWindow?: () => void;
  words: number;
  selectedWords?: number;
  chars: number;
  readingMinutes: number;
  pageCount?: number;
  paragraphIndex?: number;
  totalParagraphs?: number;
  saveStatus: 'unsaved' | 'saved' | 'draft';
  filename: string;
  dirty: boolean;
  view: ViewMode;
  previewKind: PreviewKind;
  onSelectDisplayMode: (nextView: ViewMode, nextPreviewKind?: PreviewKind) => void;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  showStatusMetrics?: boolean;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  assistantWindowOpen = false,
  onToggleAssistantWindow,
  words,
  selectedWords = 0,
  chars,
  readingMinutes,
  pageCount = 1,
  paragraphIndex = 0,
  totalParagraphs = 1,
  saveStatus,
  filename,
  dirty,
  view,
  previewKind,
  onSelectDisplayMode,
  zoom,
  onZoomChange,
  showStatusMetrics = true,
}) => {
  const statusLabel =
    saveStatus === 'saved'
      ? 'Guardado'
      : saveStatus === 'draft'
      ? 'Rascunho automático'
      : 'Não guardado';

  return (
    <footer
      className="zen-hide flex flex-wrap items-center justify-between gap-2.5 px-4 py-1.5 border-t text-[11px] shrink-0"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
        color: 'var(--text-muted)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2 font-code">
        {showStatusMetrics ? (
          <>
            <span>
              {selectedWords > 0 ? `${selectedWords} sel. / ` : ''}
              {words} palavras
            </span>
            <span aria-hidden="true">·</span>
            <span>{chars} caracteres</span>
            <span aria-hidden="true">·</span>
            <span>~{pageCount} pág.</span>
            <span aria-hidden="true">·</span>
            <span>{readingMinutes} min</span>
            <span aria-hidden="true" className="hidden lg:inline">
              ·
            </span>
            <span className="hidden lg:inline">
              Par. {paragraphIndex + 1}/{totalParagraphs}
            </span>
          </>
        ) : (
          <span>{filename}</span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <span className="font-code text-[var(--text-subtle)] truncate max-w-[150px] hidden 2xl:inline">
          {filename}
        </span>
        <span aria-hidden="true" className="hidden 2xl:inline">
          ·
        </span>
        <span className="flex items-center gap-1.5 font-medium">
          {saveStatus === 'saved' && !dirty ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--ok-ink)]" aria-hidden="true" />
          ) : saveStatus === 'draft' ? (
            <Clock className="w-3.5 h-3.5 text-[var(--warn-ink)]" aria-hidden="true" />
          ) : (
            <FileEdit className="w-3.5 h-3.5 text-[var(--warn-ink)]" aria-hidden="true" />
          )}
          <span className="hidden md:inline">
            {dirty && saveStatus === 'saved' ? 'Alterações pendentes' : statusLabel}
          </span>
        </span>

        <span aria-hidden="true" className="hidden sm:inline">
          ·
        </span>

        {/* Quick Assistant Window toggle */}
        {onToggleAssistantWindow && (
          <button
            type="button"
            onClick={onToggleAssistantWindow}
            aria-label="Abrir assistente em janela própria independente (Alt+A)"
            title={
              assistantWindowOpen
                ? 'Assistente aberto em janela própria independente (Alt+A)'
                : 'Abrir Assistente em janela própria independente para planear e redigir (Alt+A)'
            }
            className={`min-h-[22px] px-2 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors ${
              assistantWindowOpen
                ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold border border-[var(--accent-ink)]'
                : 'hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Sparkles className="w-3 h-3 text-[var(--accent-ink)]" aria-hidden="true" />
            <span className="hidden lg:inline">Assistente (Janela)</span>
          </button>
        )}

        {/* MS Word-style Document View Switcher */}
        <div
          role="group"
          aria-label="Alternar vista do documento"
          className="flex items-center p-0.5 rounded border"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            data-view="editor"
            aria-pressed={view === 'editor'}
            aria-label="Folha de Edição"
            title="Folha de Edição (Escrita contínua)"
            onClick={() => onSelectDisplayMode('editor')}
            className={`min-h-[22px] px-1.5 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors ${
              view === 'editor'
                ? 'bg-[var(--bg-elevated)] text-[var(--accent-ink)] shadow-xs font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <PenLine className="w-3 h-3" aria-hidden="true" />
            <span className="hidden xl:inline">Edição</span>
          </button>
          <button
            type="button"
            data-view="split"
            aria-pressed={view === 'split'}
            aria-label="Vista Dividida"
            title="Vista Dividida (Folha + Pré-visualização)"
            onClick={() => onSelectDisplayMode('split')}
            className={`hidden sm:flex min-h-[22px] px-1.5 py-0.5 rounded items-center gap-1 cursor-pointer transition-colors ${
              view === 'split'
                ? 'bg-[var(--bg-elevated)] text-[var(--accent-ink)] shadow-xs font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Columns2 className="w-3 h-3" aria-hidden="true" />
            <span className="hidden xl:inline">Dividida</span>
          </button>
          <button
            type="button"
            data-view="paged"
            aria-pressed={view === 'preview' && previewKind === 'paged'}
            aria-label="Vista Paginada"
            title="Vista Paginada (Capa, margens e páginas)"
            onClick={() => onSelectDisplayMode('preview', 'paged')}
            className={`min-h-[22px] px-1.5 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors ${
              view === 'preview' && previewKind === 'paged'
                ? 'bg-[var(--bg-elevated)] text-[var(--accent-ink)] shadow-xs font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <BookOpen className="w-3 h-3" aria-hidden="true" />
            <span className="hidden xl:inline">Paginada</span>
          </button>
          <button
            type="button"
            data-view="markdown"
            aria-pressed={view === 'preview' && previewKind === 'markdown'}
            aria-label="Markdown e YAML"
            title="Código Markdown & YAML"
            onClick={() => onSelectDisplayMode('preview', 'markdown')}
            className={`min-h-[22px] px-1.5 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors ${
              view === 'preview' && previewKind === 'markdown'
                ? 'bg-[var(--bg-elevated)] text-[var(--accent-ink)] shadow-xs font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <FileCode2 className="w-3 h-3" aria-hidden="true" />
            <span className="hidden xl:inline">Markdown</span>
          </button>
        </div>

        <span aria-hidden="true">·</span>

        {/* MS Word-style Zoom Controls */}
        <div className="flex items-center gap-1.5" aria-label="Controlo de zoom">
          <button
            type="button"
            onClick={() => onZoomChange(stepZoom(zoom, -ZOOM_STEP))}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Reduzir zoom"
            title="Reduzir zoom (Ctrl+-)"
            className="p-0.5 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={5}
            value={zoom}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            aria-label="Slider de zoom"
            title={`Zoom: ${zoom}%`}
            className="w-20 sm:w-24 accent-[var(--accent-ink)] cursor-pointer h-1"
          />
          <button
            type="button"
            onClick={() => onZoomChange(stepZoom(zoom, ZOOM_STEP))}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Ampliar zoom"
            title="Ampliar zoom (Ctrl+=)"
            className="p-0.5 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(DEFAULT_ZOOM)}
            aria-label={`Zoom atual ${zoom}%. Clique para repor 100%`}
            title="Repor zoom para 100% (Ctrl+0)"
            className="font-code px-1.5 py-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-ink)] font-medium min-w-[42px] text-center cursor-pointer"
          >
            {zoom}%
          </button>
        </div>
      </div>
    </footer>
  );
};
