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
import { useUiLocale } from '../contexts/UiLocaleContext';
import type { PreviewKind, ViewMode } from '../types/editor';
import { DEFAULT_ZOOM, MAX_ZOOM, MIN_ZOOM, stepZoom, ZOOM_STEP } from '../utils/editorZoom';

interface StatusBarProps {
  assistantWindowOpen?: boolean;
  onToggleAssistantWindow?: () => void;
  words: number;
  isolatedWords?: number | null;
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
  isolatedWords = null,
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
  const { pick, t } = useUiLocale();
  const statusLabel =
    saveStatus === 'saved'
      ? t('saved')
      : saveStatus === 'draft'
      ? t('saving')
      : t('unsaved');

  return (
    <footer
      className="zen-hide flex flex-wrap items-center justify-between gap-2.5 px-4 py-1.5 border-t text-[14px] shrink-0"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
        color: 'var(--text-muted)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2 font-code">
        {showStatusMetrics ? (
          <>
            <span className="flex items-center gap-1.5">
              {selectedWords > 0 ? `${selectedWords} sel. / ` : ''}
              {isolatedWords !== null ? (
                <span data-testid="status-isolated-words" className="text-[var(--accent-ink)] font-semibold">
                  {pick('Secção:', 'Section:')} {isolatedWords} / {words} {t('words')}
                </span>
              ) : (
                <span>
                  {words} {t('words')}
                </span>
              )}
            </span>
            <span aria-hidden="true">·</span>
            <span>{chars} {t('chars')}</span>
            <span aria-hidden="true">·</span>
            <span>~{pageCount} {t('pagesEst')}</span>
            <span aria-hidden="true">·</span>
            <span>{readingMinutes} min</span>
            <span aria-hidden="true" className="hidden lg:inline">
              ·
            </span>
            <span className="hidden lg:inline">
              {pick('Par.', 'Para.')} {paragraphIndex + 1}/{totalParagraphs}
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
            {dirty && saveStatus === 'saved' ? t('pendingChanges') : statusLabel}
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
            aria-label={pick('Abrir assistente em janela própria independente (Alt+A)', 'Open assistant in independent floating window (Alt+A)')}
            title={
              assistantWindowOpen
                ? pick('Assistente aberto em janela própria independente (Alt+A)', 'Assistant open in floating window (Alt+A)')
                : pick('Abrir Assistente em janela própria independente para planear e redigir (Alt+A)', 'Open Assistant in floating window for planning and writing (Alt+A)')
            }
            className={`min-h-[22px] px-2 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors ${
              assistantWindowOpen
                ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold border border-[var(--accent-ink)]'
                : 'hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Sparkles className="w-3 h-3 text-[var(--accent-ink)]" aria-hidden="true" />
            <span className="hidden lg:inline">{pick('Assistente (Janela)', 'Assistant (Window)')}</span>
          </button>
        )}

        {/* MS Word-style Document View Switcher */}
        <div
          role="group"
          aria-label={pick('Alternar vista do documento', 'Switch document view')}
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
            aria-label={pick('Folha de Edição', 'Editing Sheet')}
            title={pick('Folha de Edição (Escrita contínua)', 'Editing Sheet (Continuous writing)')}
            onClick={() => onSelectDisplayMode('editor')}
            className={`min-h-[22px] px-1.5 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors ${
              view === 'editor'
                ? 'bg-[var(--bg-elevated)] text-[var(--accent-ink)] shadow-xs font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <PenLine className="w-3 h-3" aria-hidden="true" />
            <span className="hidden xl:inline">{t('viewEditor')}</span>
          </button>
          <button
            type="button"
            data-view="split"
            aria-pressed={view === 'split'}
            aria-label={pick('Vista Dividida', 'Split View')}
            title={pick('Vista Dividida (Folha + Pré-visualização)', 'Split View (Editor + Preview)')}
            onClick={() => onSelectDisplayMode('split')}
            className={`hidden sm:flex min-h-[22px] px-1.5 py-0.5 rounded items-center gap-1 cursor-pointer transition-colors ${
              view === 'split'
                ? 'bg-[var(--bg-elevated)] text-[var(--accent-ink)] shadow-xs font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Columns2 className="w-3 h-3" aria-hidden="true" />
            <span className="hidden xl:inline">{t('viewSplit')}</span>
          </button>
          <button
            type="button"
            data-view="paged"
            aria-pressed={view === 'preview' && previewKind === 'paged'}
            aria-label={pick('Vista Paginada', 'Paged Preview')}
            title={pick('Vista Paginada (Capa, margens e páginas)', 'Paged Preview (Cover, margins & pages)')}
            onClick={() => onSelectDisplayMode('preview', 'paged')}
            className={`min-h-[22px] px-1.5 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors ${
              view === 'preview' && previewKind === 'paged'
                ? 'bg-[var(--bg-elevated)] text-[var(--accent-ink)] shadow-xs font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <BookOpen className="w-3 h-3" aria-hidden="true" />
            <span className="hidden xl:inline">{t('viewPaged')}</span>
          </button>
          <button
            type="button"
            data-view="markdown"
            aria-pressed={view === 'preview' && previewKind === 'markdown'}
            aria-label={pick('Markdown e YAML', 'Markdown and YAML')}
            title={pick('Código Markdown & YAML', 'Markdown & YAML Code')}
            onClick={() => onSelectDisplayMode('preview', 'markdown')}
            className={`min-h-[22px] px-1.5 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors ${
              view === 'preview' && previewKind === 'markdown'
                ? 'bg-[var(--bg-elevated)] text-[var(--accent-ink)] shadow-xs font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <FileCode2 className="w-3 h-3" aria-hidden="true" />
            <span className="hidden xl:inline">{t('viewMarkdown')}</span>
          </button>
        </div>

        <span aria-hidden="true">·</span>

        {/* MS Word-style Zoom Controls */}
        <div className="flex items-center gap-1.5" aria-label={pick('Controlo de zoom', 'Zoom controls')}>
          <button
            type="button"
            onClick={() => onZoomChange(stepZoom(zoom, -ZOOM_STEP))}
            disabled={zoom <= MIN_ZOOM}
            aria-label={pick('Reduzir zoom', 'Zoom out')}
            title={pick('Reduzir zoom (Ctrl+-)', 'Zoom out (Ctrl+-)')}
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
            aria-label={pick('Slider de zoom', 'Zoom slider')}
            title={`Zoom: ${zoom}%`}
            className="w-20 sm:w-24 accent-[var(--accent-ink)] cursor-pointer h-1"
          />
          <button
            type="button"
            onClick={() => onZoomChange(stepZoom(zoom, ZOOM_STEP))}
            disabled={zoom >= MAX_ZOOM}
            aria-label={pick('Ampliar zoom', 'Zoom in')}
            title={pick('Ampliar zoom (Ctrl+=)', 'Zoom in (Ctrl+=)')}
            className="p-0.5 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(DEFAULT_ZOOM)}
            aria-label={pick(`Zoom atual ${zoom}%. Clique para repor 100%`, `Current zoom ${zoom}%. Click to reset to 100%`)}
            title={pick('Repor zoom para 100% (Ctrl+0)', 'Reset zoom to 100% (Ctrl+0)')}
            className="font-code px-1.5 py-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-ink)] font-medium min-w-[42px] text-center cursor-pointer"
          >
            {zoom}%
          </button>
        </div>
      </div>
    </footer>
  );
};
