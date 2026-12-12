import React, { useEffect, useRef } from 'react';
import {
  Bold,
  Captions,
  CheckSquare,
  Clipboard,
  Code,
  Code2,
  Copy,
  Eraser,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link as LinkIcon,
  Link2,
  Quote,
  Scissors,
  Sparkles,
  Table,
  Underline,
} from 'lucide-react';
import { useUiLocale } from '../contexts/UiLocaleContext';

export interface ContextMenuState {
  x: number;
  y: number;
  hasSelection: boolean;
  wordAtCursor: string;
  synonyms: string[];
  activeTag: string;
}

interface EditorContextMenuProps {
  menu: ContextMenuState;
  onClose: () => void;
  onCut: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onExecCmd: (cmd: string, value?: string) => void;
  onToggleInlineCode: () => void;
  onIndent: () => void;
  onOutdent: () => void;
  onReplaceWordWithSynonym: (originalWord: string, synonym: string) => void;
  onOpenInsertTable: () => void;
  onOpenTableCaption?: () => void;
  onOpenCrossRef?: () => void;
  onOpenInsertCode: () => void;
  onInsertTaskList: () => void;
  onOpenInsertLink: () => void;
  onAnalyzeParagraph: () => void;
}

export const EditorContextMenu: React.FC<EditorContextMenuProps> = ({
  menu,
  onClose,
  onCut,
  onCopy,
  onPaste,
  onExecCmd,
  onToggleInlineCode,
  onIndent,
  onOutdent,
  onReplaceWordWithSynonym,
  onOpenInsertTable,
  onOpenTableCaption,
  onOpenCrossRef,
  onOpenInsertCode,
  onInsertTaskList,
  onOpenInsertLink,
  onAnalyzeParagraph,
}) => {
  const { pick } = useUiLocale();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [onClose]);

  const menuWidth = 252;
  const estHeight = menu.synonyms.length > 0 ? 445 : 375;
  const left =
    typeof window !== 'undefined'
      ? Math.max(8, Math.min(menu.x, window.innerWidth - menuWidth - 8))
      : menu.x;
  const top =
    typeof window !== 'undefined'
      ? Math.max(8, Math.min(menu.y, window.innerHeight - estHeight - 8))
      : menu.y;

  const itemBtn =
    'w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer transition-colors';

  const runAndClose = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div
      ref={ref}
      id="editorContextMenu"
      role="menu"
      aria-label={pick('Menu contextual do editor', 'Editor context menu')}
      className="fixed z-50 rounded-md border py-1.5 shadow-xl select-none"
      style={{
        left: `${left}px`,
        top: `${top}px`,
        width: `${menuWidth}px`,
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-strong)',
      }}
    >
      {/* Clipboard */}
      <button type="button" role="menuitem" onClick={() => runAndClose(onCut)} className={itemBtn}>
        <span className="flex items-center gap-2">
          <Scissors className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Cortar', 'Cut')}</span>
        </span>
        <span className="font-code text-[10px] text-[var(--text-subtle)]">Ctrl+X</span>
      </button>
      <button type="button" role="menuitem" onClick={() => runAndClose(onCopy)} className={itemBtn}>
        <span className="flex items-center gap-2">
          <Copy className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Copiar', 'Copy')}</span>
        </span>
        <span className="font-code text-[10px] text-[var(--text-subtle)]">Ctrl+C</span>
      </button>
      <button type="button" role="menuitem" onClick={() => runAndClose(onPaste)} className={itemBtn}>
        <span className="flex items-center gap-2">
          <Clipboard className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Colar', 'Paste')}</span>
        </span>
        <span className="font-code text-[10px] text-[var(--text-subtle)]">Ctrl+V</span>
      </button>

      {/* Synonyms section if cursor/selection matches editorial dictionary */}
      {menu.synonyms.length > 0 && menu.wordAtCursor && (
        <>
          <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />
          <div className="px-3 py-1">
            <div className="text-[10.5px] font-semibold text-[var(--text-subtle)] mb-1">
              {pick(`Sinónimos para “${menu.wordAtCursor}”`, `Synonyms for “${menu.wordAtCursor}”`)}
            </div>
            <div className="flex flex-wrap gap-1">
              {menu.synonyms.slice(0, 5).map((syn) => (
                <button
                  key={syn}
                  type="button"
                  onClick={() =>
                    runAndClose(() => onReplaceWordWithSynonym(menu.wordAtCursor, syn))
                  }
                  className="px-2 py-0.5 rounded border text-[11px] font-medium hover:bg-[var(--accent-soft)] hover:text-[var(--accent-ink)] cursor-pointer"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  {syn}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />

      {/* Inline styles row */}
      <div className="px-2.5 py-1 flex items-center justify-between gap-1">
        <button
          type="button"
          title={pick('Negrito', 'Bold')}
          aria-label={pick('Negrito', 'Bold')}
          onClick={() => runAndClose(() => onExecCmd('bold'))}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={pick('Itálico', 'Italic')}
          aria-label={pick('Itálico', 'Italic')}
          onClick={() => runAndClose(() => onExecCmd('italic'))}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={pick('Sublinhado', 'Underline')}
          aria-label={pick('Sublinhado', 'Underline')}
          onClick={() => runAndClose(() => onExecCmd('underline'))}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={pick('Código em linha', 'Inline code')}
          aria-label={pick('Código em linha', 'Inline code')}
          onClick={() => runAndClose(onToggleInlineCode)}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={pick('Citação', 'Blockquote')}
          aria-label={pick('Citação', 'Blockquote')}
          onClick={() => runAndClose(() => onExecCmd('formatBlock', 'BLOCKQUOTE'))}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Quote className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={pick('Limpar formatação', 'Clear formatting')}
          aria-label={pick('Limpar formatação', 'Clear formatting')}
          onClick={() => runAndClose(() => onExecCmd('removeFormat'))}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Eraser className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Block quick-convert */}
      <div className="px-2.5 py-1 flex items-center gap-1">
        {(['P', 'H1', 'H2', 'H3'] as const).map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => runAndClose(() => onExecCmd('formatBlock', tag))}
            className={`flex-1 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
              menu.activeTag === tag
                ? 'bg-[var(--accent-soft)] border-[var(--accent-ink)] text-[var(--accent-ink)]'
                : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            {tag === 'P' ? pick('Texto', 'Text') : tag}
          </button>
        ))}
      </div>

      <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />

      {/* Indent / Outdent */}
      <button type="button" role="menuitem" onClick={() => runAndClose(onIndent)} className={itemBtn}>
        <span className="flex items-center gap-2">
          <IndentIncrease className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Aumentar indentação', 'Increase indent')}</span>
        </span>
      </button>
      <button type="button" role="menuitem" onClick={() => runAndClose(onOutdent)} className={itemBtn}>
        <span className="flex items-center gap-2">
          <IndentDecrease className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Diminuir indentação', 'Decrease indent')}</span>
        </span>
      </button>

      <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />

      {/* Insertions */}
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onOpenInsertLink)}
        className={itemBtn}
      >
        <span className="flex items-center gap-2">
          <LinkIcon className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Inserir ligação…', 'Insert link…')}</span>
        </span>
        <span className="font-code text-[10px] text-[var(--text-subtle)]">Ctrl+K</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onInsertTaskList)}
        className={itemBtn}
      >
        <span className="flex items-center gap-2">
          <CheckSquare className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Inserir lista de tarefas', 'Insert task checklist')}</span>
        </span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onOpenInsertTable)}
        className={itemBtn}
      >
        <span className="flex items-center gap-2">
          <Table className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Inserir tabela…', 'Insert table…')}</span>
        </span>
      </button>
      {onOpenTableCaption && (
        <button
          type="button"
          role="menuitem"
          onClick={() => runAndClose(onOpenTableCaption)}
          className={itemBtn}
        >
          <span className="flex items-center gap-2">
            <Captions className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
            <span>{pick('Legenda da tabela atual…', 'Current table caption…')}</span>
          </span>
        </button>
      )}
      {onOpenCrossRef && (
        <button
          type="button"
          role="menuitem"
          onClick={() => runAndClose(onOpenCrossRef)}
          className={itemBtn}
        >
          <span className="flex items-center gap-2">
            <Link2 className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
            <span>{pick('Inserir referência cruzada…', 'Insert cross-reference…')}</span>
          </span>
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onOpenInsertCode)}
        className={itemBtn}
      >
        <span className="flex items-center gap-2">
          <Code className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Inserir bloco de código…', 'Insert code block…')}</span>
        </span>
      </button>

      <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />

      {/* Assistant Trigger */}
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onAnalyzeParagraph)}
        className={`${itemBtn} font-medium`}
      >
        <span className="flex items-center gap-2 text-[var(--accent-ink)]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{pick('Analisar parágrafo ao vivo', 'Analyze paragraph live')}</span>
        </span>
      </button>
    </div>
  );
};
