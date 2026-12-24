import React, { useEffect } from 'react';
import {
  BookMarked,
  BookOpen,
  ClipboardList,
  Database,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { WritingSessionCard } from '../WritingSessionCard';
import { AiSuggestCard } from '../AiSuggestCard';
import { DataToolsBlock } from '../DataToolsBlock';
import { useUiLocale } from '../../../contexts/UiLocaleContext';

interface SupportsDrawerProps {
  open: boolean;
  currentTitle: string;
  modeLabel: string;
  objective: string;
  activeParagraphText: string;
  currentWordCount: number;
  onClose: () => void;
  onOpenConnectorsModal?: () => void;
  onOpenInstrumentStudio?: () => void;
  onOpenCitationModal?: () => void;
  onInsertHtml: (html: string) => void;
}

export const SupportsDrawer: React.FC<SupportsDrawerProps> = ({
  open,
  currentTitle,
  modeLabel,
  objective,
  activeParagraphText,
  currentWordCount,
  onClose,
  onOpenConnectorsModal,
  onOpenInstrumentStudio,
  onOpenCitationModal,
  onInsertHtml,
}) => {
  const { pick } = useUiLocale();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="relative z-40 shrink-0">
      <div
        aria-hidden="true"
        className="fixed inset-0 z-30"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-label={pick('Gaveta de apoios e ferramentas extra', 'Extra supports and tools drawer')}
        data-testid="journey-supports-drawer"
        className="absolute left-2 right-2 top-1 z-40 rounded-lg border shadow-xl max-h-[68vh] overflow-y-auto"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="px-3 py-2 border-b flex items-center justify-between gap-2 sticky top-0 z-10"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <span className="text-[13.5px] font-semibold text-[var(--text-ink)] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
            {pick('Apoios (sempre à mão)', 'Supports (always handy)')}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Fechar apoios', 'Close supports')}
            className="p-1 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-3 space-y-3 text-[13px]">
          {/* Quick launch actions */}
          <div className="grid grid-cols-1 gap-1.5">
            {onOpenConnectorsModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenConnectorsModal();
                }}
                className="w-full px-2.5 py-2 rounded border flex items-center gap-2 text-left hover:bg-[var(--bg-elevated)] cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                <BookOpen className="w-4 h-4 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="font-semibold text-[13px]">
                    {pick('Conectivos por intenção', 'Connectors by intention')}
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)]">
                    {pick('Janela completa com exemplos de uso', 'Full lookup window with examples')}
                  </div>
                </div>
              </button>
            )}

            {onOpenInstrumentStudio && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenInstrumentStudio();
                }}
                className="w-full px-2.5 py-2 rounded border flex items-center gap-2 text-left hover:bg-[var(--bg-elevated)] cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                <ClipboardList className="w-4 h-4 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="font-semibold text-[13px]">
                    {pick('Questionários e guiões de entrevista', 'Questionnaires & interview guides')}
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)]">
                    {pick('Sub-assistente independente para trabalho de campo', 'Standalone builder for field instruments')}
                  </div>
                </div>
              </button>
            )}

            {onOpenCitationModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCitationModal();
                }}
                className="w-full px-2.5 py-2 rounded border flex items-center gap-2 text-left hover:bg-[var(--bg-elevated)] cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                <BookMarked className="w-4 h-4 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="font-semibold text-[13px]">
                    {pick('Guardar nova fonte ou referência', 'Save new source or reference')}
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)]">
                    {pick('Adiciona livros, artigos ou páginas web', 'Add books, papers, or web pages')}
                  </div>
                </div>
              </button>
            )}
          </div>

          {/* Focus Timer */}
          <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="text-[12px] font-semibold text-[var(--text-subtle)] inline-flex items-center gap-1">
              <Timer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{pick('Cronómetro de escrita', 'Writing timer')}</span>
            </div>
            <WritingSessionCard currentWordCount={currentWordCount} />
          </div>

          {/* Charts / Tables / Data Tools */}
          <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="text-[12px] font-semibold text-[var(--text-subtle)] inline-flex items-center gap-1">
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{pick('Tabelas, gráficos e amostra', 'Tables, charts & sample size')}</span>
            </div>
            <DataToolsBlock onInsertHtml={onInsertHtml} />
          </div>

          {/* Optional AI Coach */}
          <div className="pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <AiSuggestCard
              title={currentTitle}
              modeLabel={modeLabel}
              objective={objective}
              excerptText={activeParagraphText}
              fullText={activeParagraphText}
              defaultOpen={false}
              headingLabel={pick('Consultor IA (Opcional)', 'Optional AI Coach')}
              offlineHint={pick(
                'Quando estiveres offline, usa os especialistas de cada estação e os exemplos Fraco vs. Forte.',
                'When offline, use each station specialist and the Weak vs. Strong examples.'
              )}
            />
          </div>
        </div>
      </section>
    </div>
  );
};
