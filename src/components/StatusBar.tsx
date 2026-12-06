import React from 'react';
import { CheckCircle2, Clock, FileEdit } from 'lucide-react';

interface StatusBarProps {
  words: number;
  chars: number;
  readingMinutes: number;
  saveStatus: 'unsaved' | 'saved' | 'draft';
  filename: string;
  dirty: boolean;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  words,
  chars,
  readingMinutes,
  saveStatus,
  filename,
  dirty,
}) => {
  const statusLabel =
    saveStatus === 'saved'
      ? 'Guardado'
      : saveStatus === 'draft'
      ? 'Rascunho automático'
      : 'Não guardado';

  return (
    <footer
      className="zen-hide flex flex-wrap items-center justify-between gap-4 px-4 py-1.5 border-t text-[11px] shrink-0"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
        color: 'var(--text-muted)',
      }}
    >
      <div className="flex items-center gap-3 font-code">
        <span>{words} palavras</span>
        <span aria-hidden="true">·</span>
        <span>{chars} caracteres</span>
        <span aria-hidden="true">·</span>
        <span>{readingMinutes} min de leitura</span>
      </div>

      <div className="flex items-center gap-3">
        <span className="font-code text-[var(--text-subtle)] truncate max-w-[260px]">
          {filename}
        </span>
        <span aria-hidden="true">·</span>
        <span className="flex items-center gap-1.5 font-medium">
          {saveStatus === 'saved' && !dirty ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--ok-ink)]" aria-hidden="true" />
          ) : saveStatus === 'draft' ? (
            <Clock className="w-3.5 h-3.5 text-[var(--warn-ink)]" aria-hidden="true" />
          ) : (
            <FileEdit className="w-3.5 h-3.5 text-[var(--warn-ink)]" aria-hidden="true" />
          )}
          <span>{dirty && saveStatus === 'saved' ? 'Alterações pendentes' : statusLabel}</span>
        </span>
      </div>
    </footer>
  );
};
