import React from 'react';
import {
  Bold,
  CheckSquare,
  Code,
  Code2,
  Eraser,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  Search,
  Strikethrough,
  Table,
  Underline,
  Undo2,
} from 'lucide-react';

interface FormatToolbarProps {
  activeBlockTag: string;
  activeFormats: {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strikeThrough: boolean;
    inlineCode: boolean;
  };
  onExecCmd: (cmd: string, value?: string) => void;
  onToggleInlineCode: () => void;
  onIndent: () => void;
  onOutdent: () => void;
  onOpenInsertTable: () => void;
  onOpenInsertCode: () => void;
  onInsertTaskList: () => void;
  onOpenInsertLink: () => void;
  onOpenInsertImage: () => void;
  onOpenSearch: () => void;
}

export const FormatToolbar: React.FC<FormatToolbarProps> = ({
  activeBlockTag,
  activeFormats,
  onExecCmd,
  onToggleInlineCode,
  onIndent,
  onOutdent,
  onOpenInsertTable,
  onOpenInsertCode,
  onInsertTaskList,
  onOpenInsertLink,
  onOpenInsertImage,
  onOpenSearch,
}) => {
  const cmdBtnClass = (active = false) =>
    `p-1.5 rounded text-xs transition-colors cursor-pointer ${
      active
        ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-elevated)]'
    }`;

  return (
    <div
      className="zen-hide flex flex-wrap items-center gap-1 px-3 sm:px-4 py-1.5 border-b shrink-0"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
      role="toolbar"
      aria-label="Barra de formatação"
    >
      {/* Undo / Redo */}
      <button
        type="button"
        data-cmd="undo"
        aria-label="Desfazer"
        title="Desfazer (Ctrl+Z)"
        onClick={() => onExecCmd('undo')}
        className={cmdBtnClass()}
      >
        <Undo2 className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="redo"
        aria-label="Refazer"
        title="Refazer (Ctrl+Y)"
        onClick={() => onExecCmd('redo')}
        className={cmdBtnClass()}
      >
        <Redo2 className="w-3.5 h-3.5" />
      </button>

      <div className="h-4 w-px mx-1" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* Block level selector + normal paragraph */}
      <label htmlFor="blockFormatSelect" className="sr-only">
        Estilo de bloco
      </label>
      <select
        id="blockFormatSelect"
        value={activeBlockTag}
        onChange={(e) => onExecCmd('formatBlock', e.target.value)}
        className="px-2 py-1 text-xs rounded border cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-ink)',
        }}
      >
        <option value="P">Parágrafo</option>
        <option value="H1">Título 1 (H1)</option>
        <option value="H2">Subtítulo 2 (H2)</option>
        <option value="H3">Secção 3 (H3)</option>
        <option value="H4">Subsecção 4 (H4)</option>
        <option value="H5">Nível 5 (H5)</option>
        <option value="H6">Nível 6 (H6)</option>
      </select>
      <button
        type="button"
        data-cmd="paragraph"
        aria-label="Converter para parágrafo normal"
        title="Parágrafo normal"
        onClick={() => onExecCmd('formatBlock', 'P')}
        className={cmdBtnClass(activeBlockTag === 'P')}
      >
        <Pilcrow className="w-3.5 h-3.5" />
      </button>

      <div className="h-4 w-px mx-1" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* Inline styles */}
      <button
        type="button"
        data-cmd="bold"
        aria-label="Negrito"
        title="Negrito (Ctrl+B)"
        onClick={() => onExecCmd('bold')}
        className={cmdBtnClass(activeFormats.bold)}
      >
        <Bold className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="italic"
        aria-label="Itálico"
        title="Itálico (Ctrl+I)"
        onClick={() => onExecCmd('italic')}
        className={cmdBtnClass(activeFormats.italic)}
      >
        <Italic className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="underline"
        aria-label="Sublinhado"
        title="Sublinhado (Ctrl+U)"
        onClick={() => onExecCmd('underline')}
        className={cmdBtnClass(activeFormats.underline)}
      >
        <Underline className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="strikeThrough"
        aria-label="Rasurado"
        title="Rasurado"
        onClick={() => onExecCmd('strikeThrough')}
        className={cmdBtnClass(activeFormats.strikeThrough)}
      >
        <Strikethrough className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="inlineCode"
        aria-label="Código em linha"
        title="Código em linha (`código`)"
        onClick={onToggleInlineCode}
        className={cmdBtnClass(activeFormats.inlineCode)}
      >
        <Code2 className="w-3.5 h-3.5" />
      </button>

      <div className="h-4 w-px mx-1" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* Lists, Indentation & Quote */}
      <button
        type="button"
        data-cmd="insertUnorderedList"
        aria-label="Lista de marcadores"
        title="Lista de marcadores"
        onClick={() => onExecCmd('insertUnorderedList')}
        className={cmdBtnClass()}
      >
        <List className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="insertOrderedList"
        aria-label="Lista numerada"
        title="Lista numerada"
        onClick={() => onExecCmd('insertOrderedList')}
        className={cmdBtnClass()}
      >
        <ListOrdered className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label="Lista de tarefas"
        title="Inserir lista de tarefas"
        onClick={onInsertTaskList}
        className={cmdBtnClass()}
      >
        <CheckSquare className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="outdent"
        aria-label="Diminuir indentação"
        title="Diminuir indentação"
        onClick={onOutdent}
        className={cmdBtnClass()}
      >
        <IndentDecrease className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="indent"
        aria-label="Aumentar indentação"
        title="Aumentar indentação"
        onClick={onIndent}
        className={cmdBtnClass()}
      >
        <IndentIncrease className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="formatBlock"
        aria-label="Citação"
        title="Citação"
        onClick={() => onExecCmd('formatBlock', 'BLOCKQUOTE')}
        className={cmdBtnClass()}
      >
        <Quote className="w-3.5 h-3.5" />
      </button>

      <div className="h-4 w-px mx-1" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* Custom Insertions */}
      <button
        type="button"
        aria-label="Inserir tabela"
        title="Inserir tabela"
        onClick={onOpenInsertTable}
        className={cmdBtnClass()}
      >
        <Table className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label="Inserir bloco de código"
        title="Inserir bloco de código"
        onClick={onOpenInsertCode}
        className={cmdBtnClass()}
      >
        <Code className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label="Inserir ligação"
        title="Inserir ligação (Ctrl+K)"
        onClick={onOpenInsertLink}
        className={cmdBtnClass()}
      >
        <LinkIcon className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label="Inserir imagem"
        title="Inserir imagem"
        onClick={onOpenInsertImage}
        className={cmdBtnClass()}
      >
        <ImageIcon className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="insertHorizontalRule"
        aria-label="Separador horizontal"
        title="Separador horizontal"
        onClick={() => onExecCmd('insertHorizontalRule')}
        className={cmdBtnClass()}
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="removeFormat"
        aria-label="Limpar formatação"
        title="Limpar formatação"
        onClick={() => onExecCmd('removeFormat')}
        className={cmdBtnClass()}
      >
        <Eraser className="w-3.5 h-3.5" />
      </button>

      <div className="h-4 w-px mx-1" style={{ backgroundColor: 'var(--border-hairline)' }} />

      <button
        type="button"
        aria-label="Procurar e substituir"
        title="Procurar e substituir (Ctrl+F)"
        onClick={onOpenSearch}
        className={cmdBtnClass()}
      >
        <Search className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
