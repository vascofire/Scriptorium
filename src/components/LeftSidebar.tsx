import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileArchive,
  FileText,
  FolderKanban,
  FolderOpen,
  History,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type { OutlineNode, ProjectWorkspace, StoredFileEntry } from '../types/editor';
import { getWorkspaceWordCount } from '../utils/projectStorage';

interface LeftSidebarProps {
  width: number;
  outline: OutlineNode[];
  selectedNodeIndex: number | null;
  onSelectRoot: () => void;
  onSelectOutlineNode: (node: OutlineNode) => void;
  onMoveSection: (indexInParent: number, dir: 'up' | 'down') => void;
  onMoveBlock: (indexInParent: number, dir: 'up' | 'down') => void;
  onChangeHeadingLevel: (indexInParent: number, delta: -1 | 1) => void;
  onDeleteOutlineNode: (node: OutlineNode) => void;
  onOpenInsertItem: () => void;
  numberedSections: boolean;
  onToggleNumbered: (val: boolean) => void;
  files: StoredFileEntry[];
  currentFileId: string | null;
  filterCat: string;
  onFilterCatChange: (cat: string) => void;
  hasFolderConnected: boolean;
  folderName: string | null;
  fsSupported: boolean;
  onPickFolder: () => void;
  onNewDocument: () => void;
  onOpenFile: (file: StoredFileEntry) => void;
  onDuplicateFile: (file: StoredFileEntry) => void;
  onRenameFile: (file: StoredFileEntry) => void;
  onDeleteFile: (file: StoredFileEntry) => void;
  onImportFiles: (files: FileList) => void;
  onDownloadCurrent: () => void;
  onOpenHistory: () => void;
  workspaces?: ProjectWorkspace[];
  activeWorkspaceId?: string | null;
  onSelectWorkspace?: (workspaceId: string | null) => void;
  onCreateWorkspace?: (opts: { name: string; templateMode: 'current' | 'academic' }) => void;
  onDeleteWorkspace?: (workspaceId: string) => void;
  onSelectWorkspaceSection?: (sectionId: string) => void;
  onAddWorkspaceSection?: (title: string) => void;
  onRenameWorkspaceSection?: (sectionId: string, newTitle: string) => void;
  onMoveWorkspaceSection?: (sectionId: string, dir: 'up' | 'down') => void;
  onDeleteWorkspaceSection?: (sectionId: string) => void;
  onExportProjectZip?: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  width,
  outline,
  selectedNodeIndex,
  onSelectRoot,
  onSelectOutlineNode,
  onMoveSection,
  onMoveBlock,
  onChangeHeadingLevel,
  onDeleteOutlineNode,
  onOpenInsertItem,
  numberedSections,
  onToggleNumbered,
  files,
  currentFileId,
  filterCat,
  onFilterCatChange,
  hasFolderConnected,
  folderName,
  fsSupported,
  onPickFolder,
  onNewDocument,
  onOpenFile,
  onDuplicateFile,
  onRenameFile,
  onDeleteFile,
  onImportFiles,
  onDownloadCurrent,
  onOpenHistory,
  workspaces = [],
  activeWorkspaceId = null,
  onSelectWorkspace,
  onCreateWorkspace,
  onDeleteWorkspace,
  onSelectWorkspaceSection,
  onAddWorkspaceSection,
  onRenameWorkspaceSection,
  onMoveWorkspaceSection,
  onDeleteWorkspaceSection,
  onExportProjectZip,
}) => {
  const [activeTab, setActiveTab] = useState<'outline' | 'files' | 'projects'>('outline');
  const [docExpanded, setDocExpanded] = useState(true);
  const [collapsedHeadings, setCollapsedHeadings] = useState<Record<string, boolean>>({});
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectMode, setNewProjectMode] = useState<'academic' | 'current'>('academic');
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [editingSecId, setEditingSecId] = useState<string | null>(null);
  const [editingSecTitle, setEditingSecTitle] = useState('');

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) || null,
    [workspaces, activeWorkspaceId]
  );

  const orderedSections = useMemo(
    () =>
      activeWorkspace
        ? [...activeWorkspace.sections].sort((a, b) => a.order - b.order)
        : [],
    [activeWorkspace]
  );

  const activeWorkspaceWords = useMemo(
    () => (activeWorkspace ? getWorkspaceWordCount(activeWorkspace) : 0),
    [activeWorkspace]
  );

  const selectedOutlineNode = useMemo(
    () =>
      selectedNodeIndex !== null
        ? outline.find((n) => n.indexInParent === selectedNodeIndex) || null
        : null,
    [outline, selectedNodeIndex]
  );

  const isBodySelected = selectedOutlineNode?.kind === 'body';

  const contextHint = useMemo(() => {
    if (!selectedOutlineNode) {
      return 'Raiz (Documento): apenas insere Título (H1) no fim.';
    }
    if (selectedOutlineNode.kind === 'body') {
      return 'Corpo de texto selecionado: não permite subitens.';
    }
    if (selectedOutlineNode.level >= 6) {
      return 'Subtítulo H6: apenas permite Corpo de texto.';
    }
    return `${selectedOutlineNode.level === 1 ? 'Título H1' : `Subtítulo H${selectedOutlineNode.level}`}: insere Subtítulo (H${selectedOutlineNode.level + 1}) ou Corpo no fim.`;
  }, [selectedOutlineNode]);

  // Visibility filter for collapsible heading sections in outline tree
  const visibleOutline = useMemo(() => {
    const result: OutlineNode[] = [];
    let hiddenBelowLevel: number | null = null;

    for (const node of outline) {
      if (node.kind === 'heading') {
        if (hiddenBelowLevel !== null && node.level <= hiddenBelowLevel) {
          hiddenBelowLevel = null;
        }
        if (hiddenBelowLevel !== null) continue;
        result.push(node);
        if (collapsedHeadings[node.id]) {
          hiddenBelowLevel = node.level;
        }
      } else {
        if (hiddenBelowLevel !== null) continue;
        result.push(node);
      }
    }
    return result;
  }, [outline, collapsedHeadings]);

  const categoriesAvailable = useMemo(() => {
    const set = new Set<string>(['Todas']);
    files.forEach((f) => set.add(f.category || 'Geral'));
    return Array.from(set);
  }, [files]);

  const groupedFiles = useMemo(() => {
    const filtered =
      filterCat === 'Todas'
        ? files
        : files.filter((f) => (f.category || 'Geral') === filterCat);

    const groups = new Map<string, StoredFileEntry[]>();
    for (const f of filtered) {
      const cat = f.category || 'Geral';
      const arr = groups.get(cat) || [];
      arr.push(f);
      groups.set(cat, arr);
    }
    return Array.from(groups.entries());
  }, [files, filterCat]);

  return (
    <aside
      aria-label="Estrutura e Ficheiros"
      className="zen-hide flex flex-col border-r shrink-0 overflow-hidden h-full"
      style={{
        width: `${width}px`,
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Top Switch Tabs */}
      <div
        className="flex border-b shrink-0"
        style={{ borderColor: 'var(--border-hairline)' }}
        role="tablist"
        aria-label="Painel esquerdo"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'outline'}
          onClick={() => setActiveTab('outline')}
          className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'outline'
              ? 'border-[var(--accent-ink)] text-[var(--text-ink)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-ink)]'
          }`}
        >
          Estrutura
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'files'}
          onClick={() => setActiveTab('files')}
          className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'files'
              ? 'border-[var(--accent-ink)] text-[var(--text-ink)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-ink)]'
          }`}
        >
          Ficheiros ({files.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'projects'}
          onClick={() => setActiveTab('projects')}
          className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'projects'
              ? 'border-[var(--accent-ink)] text-[var(--text-ink)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-ink)]'
          }`}
        >
          Projeto{workspaces.length > 0 ? ` (${workspaces.length})` : ''}
        </button>
      </div>

      {/* Outline Tab */}
      {activeTab === 'outline' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div
            className="flex items-center justify-between px-3 py-2 border-b text-xs shrink-0"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <label className="flex items-center gap-1.5 text-[var(--text-muted)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={numberedSections}
                onChange={(e) => onToggleNumbered(e.target.checked)}
                className="accent-[var(--accent-ink)]"
              />
              <span>Numerar secções</span>
            </label>

            <button
              type="button"
              disabled={isBodySelected}
              onClick={onOpenInsertItem}
              aria-label="Inserir item na estrutura"
              title={
                isBodySelected
                  ? 'Um corpo de texto não pode conter subitens. Selecione Documento, Título ou Subtítulo.'
                  : contextHint
              }
              className="px-2 py-1 rounded border text-xs font-medium flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)] disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-ink)',
              }}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Inserir</span>
            </button>
          </div>

          <div
            className="px-3 py-1.5 border-b text-[10.5px] text-[var(--text-subtle)] truncate shrink-0"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
            title={contextHint}
          >
            {contextHint}
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {/* Root Document node (selectable so user can insert H1 titles from root) */}
            <div
              className={`flex items-center gap-1 px-1.5 py-1 rounded text-xs font-semibold transition-colors ${
                selectedNodeIndex === null
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'text-[var(--text-ink)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <button
                type="button"
                onClick={() => setDocExpanded((v) => !v)}
                aria-label={docExpanded ? 'Recolher árvore do documento' : 'Expandir árvore do documento'}
                className="p-0.5 text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer shrink-0"
              >
                {docExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={onSelectRoot}
                aria-current={selectedNodeIndex === null ? 'true' : undefined}
                className="flex-1 text-left cursor-pointer py-0.5 truncate"
                title="Selecionar raiz do documento para inserir novos Títulos (H1)"
              >
                Documento
              </button>
            </div>

            {docExpanded && (
              <div className="mt-1 space-y-0.5">
                {visibleOutline.length === 0 ? (
                  <p className="text-xs text-[var(--text-subtle)] px-3 py-3">
                    Nenhum título ou bloco no documento. Clique em "+ Inserir" para começar.
                  </p>
                ) : (
                  visibleOutline.map((node) => {
                    const isSelected = selectedNodeIndex === node.indexInParent;
                    const indent = node.kind === 'heading' ? (node.level - 1) * 12 : node.level * 12;
                    return (
                      <div
                        key={node.id}
                        className={`group flex items-center gap-1 rounded px-1.5 py-1 text-xs transition-colors ${
                          isSelected
                            ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                            : 'hover:bg-[var(--bg-elevated)] text-[var(--text-ink)]'
                        }`}
                        style={{ paddingLeft: `${8 + Math.min(indent, 64)}px` }}
                      >
                        {node.kind === 'heading' && node.hasChildren ? (
                          <button
                            type="button"
                            aria-label={
                              collapsedHeadings[node.id]
                                ? `Expandir ${node.text}`
                                : `Recolher ${node.text}`
                            }
                            onClick={() =>
                              setCollapsedHeadings((prev) => ({
                                ...prev,
                                [node.id]: !prev[node.id],
                              }))
                            }
                            className="p-0.5 text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer shrink-0"
                          >
                            {collapsedHeadings[node.id] ? (
                              <ChevronRight className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                        ) : (
                          <span className="w-4 shrink-0 text-center font-code text-[10px] text-[var(--text-subtle)]">
                            {node.kind === 'body' ? '¶' : `H${node.level}`}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectOutlineNode(node)}
                          className={`flex-1 min-w-0 text-left truncate cursor-pointer ${
                            node.kind === 'heading'
                              ? 'font-medium'
                              : 'text-[var(--text-muted)] text-[11px]'
                          }`}
                          title={node.text}
                        >
                          {node.text}
                        </button>

                        {/* Action controls per node */}
                        <div className="flex items-center gap-0.5 opacity-75 group-hover:opacity-100 shrink-0">
                          {node.kind === 'heading' ? (
                            <>
                              <button
                                type="button"
                                aria-label={`Mover secção ${node.text} para cima`}
                                title="Mover secção para cima"
                                onClick={() => onMoveSection(node.indexInParent, 'up')}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Mover secção ${node.text} para baixo`}
                                title="Mover secção para baixo"
                                onClick={() => onMoveSection(node.indexInParent, 'down')}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Promover nível de ${node.text}`}
                                title="Subir nível (ex.: H3 → H2)"
                                disabled={node.level <= 1}
                                onClick={() => onChangeHeadingLevel(node.indexInParent, -1)}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Rebaixar nível de ${node.text}`}
                                title="Descer nível (ex.: H2 → H3)"
                                disabled={node.level >= 6}
                                onClick={() => onChangeHeadingLevel(node.indexInParent, 1)}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                aria-label={`Mover parágrafo para cima`}
                                title="Mover bloco para cima"
                                onClick={() => onMoveBlock(node.indexInParent, 'up')}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Mover parágrafo para baixo`}
                                title="Mover bloco para baixo"
                                onClick={() => onMoveBlock(node.indexInParent, 'down')}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            aria-label={`Eliminar ${node.text}`}
                            title="Eliminar da estrutura"
                            onClick={() => onDeleteOutlineNode(node)}
                            className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--danger-ink)] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Files Tab */}
      {activeTab === 'files' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div
            className="p-3 border-b space-y-2 shrink-0"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <button
              type="button"
              onClick={onNewDocument}
              className="w-full px-2.5 py-1.5 rounded text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Novo documento…</span>
            </button>

            <div className="flex flex-wrap gap-1.5">
              {fsSupported && (
                <button
                  type="button"
                  onClick={onPickFolder}
                  className="flex-1 px-2.5 py-1.5 rounded border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-ink)',
                  }}
                >
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{hasFolderConnected ? 'Trocar pasta' : 'Pasta central'}</span>
                </button>
              )}

              <label
                className="flex-1 px-2.5 py-1.5 rounded border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-ink)',
                }}
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Importar .md</span>
                <input
                  type="file"
                  accept=".md,.markdown,.txt"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onImportFiles(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onDownloadCurrent}
                className="flex-1 px-2 py-1 rounded border text-[11px] flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                <span>Transferir .md</span>
              </button>
              <button
                type="button"
                onClick={onOpenHistory}
                className="flex-1 px-2 py-1 rounded border text-[11px] flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <History className="w-3 h-3" aria-hidden="true" />
                <span>Versões</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <label htmlFor="filterCat" className="text-[11px] text-[var(--text-subtle)] shrink-0">
                Categoria:
              </label>
              <select
                id="filterCat"
                value={filterCat}
                onChange={(e) => onFilterCatChange(e.target.value)}
                className="flex-1 px-2 py-1 text-xs rounded border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                {categoriesAvailable.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <p className="text-[11px] text-[var(--text-subtle)] truncate">
              {hasFolderConnected && folderName
                ? `Pasta ativa: ${folderName}`
                : 'Biblioteca local (IndexedDB)'}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-3">
            {groupedFiles.length === 0 ? (
              <p className="text-xs text-[var(--text-subtle)] px-2 py-4">
                Nenhum ficheiro Markdown encontrado nesta categoria.
              </p>
            ) : (
              groupedFiles.map(([category, items]) => (
                <div key={category}>
                  <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-subtle)]">
                    {category} · {items.length}
                  </div>
                  <div className="space-y-1">
                    {items.map((file) => {
                      const active = file.id === currentFileId;
                      return (
                        <div
                          key={file.id}
                          className={`group rounded border p-2 transition-colors ${
                            active
                              ? 'bg-[var(--accent-soft)] border-[var(--accent-ink)]'
                              : 'border-transparent hover:border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenFile(file)}
                              className="flex items-start gap-1.5 text-left min-w-0 flex-1 cursor-pointer"
                            >
                              <FileText
                                className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--text-subtle)]"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-[var(--text-ink)] truncate">
                                  {file.title || file.name}
                                </div>
                                <div className="font-code text-[10px] text-[var(--text-subtle)] truncate">
                                  {file.name}
                                </div>
                              </div>
                            </button>
                          </div>

                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <span className="font-code text-[10px] text-[var(--text-subtle)] truncate">
                              Criado:{' '}
                              {new Date(file.createdAt ?? file.updatedAt).toLocaleDateString('pt-PT')}
                            </span>
                            <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 shrink-0">
                              <button
                                type="button"
                                aria-label={`Duplicar ${file.name}`}
                                title="Duplicar"
                                onClick={() => onDuplicateFile(file)}
                                className="p-1 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-muted)] cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Renomear ${file.name}`}
                                title="Renomear"
                                onClick={() => onRenameFile(file)}
                                className="p-1 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-muted)] cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Apagar ${file.name}`}
                                title="Apagar"
                                onClick={() => onDeleteFile(file)}
                                className="p-1 rounded hover:bg-[var(--bg-canvas)] text-[var(--danger-ink)] cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Projects Tab (Multi-file Workspaces & Isolated Storage) */}
      {activeTab === 'projects' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div
            className="p-3 border-b space-y-2.5 shrink-0 text-xs"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--text-ink)]">
                <FolderKanban className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                <span>Projetos Multi-Ficheiro</span>
              </div>
              {activeWorkspace && onSelectWorkspace && (
                <button
                  type="button"
                  onClick={() => onSelectWorkspace(null)}
                  className="px-2 py-0.5 rounded border text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)' }}
                  title="Voltar ao modo de ficheiro avulso"
                >
                  Sair do projeto
                </button>
              )}
            </div>

            {workspaces.length > 0 && onSelectWorkspace && (
              <div className="space-y-1">
                <label htmlFor="workspaceSelect" className="sr-only">
                  Selecionar projeto
                </label>
                <select
                  id="workspaceSelect"
                  value={activeWorkspaceId || ''}
                  onChange={(e) => onSelectWorkspace(e.target.value || null)}
                  className="w-full px-2 py-1.5 rounded border text-xs cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: activeWorkspace ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  <option value="">— Documento avulso (sem projeto) —</option>
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name} ({ws.sections.length} sec.)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {onCreateWorkspace && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = newProjectName.trim() || 'Novo Projeto Académico';
                  onCreateWorkspace({ name: clean, templateMode: newProjectMode });
                  setNewProjectName('');
                }}
                className="p-2 rounded border space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Criar novo projeto com armazenamento próprio
                </div>
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="Nome do projeto (ex.: Dissertação 2026)"
                  className="w-full px-2 py-1 rounded border text-xs"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                />
                <div className="flex items-center gap-2 text-[10.5px] text-[var(--text-muted)]">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="newProjMode"
                      checked={newProjectMode === 'academic'}
                      onChange={() => setNewProjectMode('academic')}
                    />
                    <span>Secções do modo</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="newProjMode"
                      checked={newProjectMode === 'current'}
                      onChange={() => setNewProjectMode('current')}
                    />
                    <span>Texto atual</span>
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full px-2.5 py-1.5 rounded text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent-ink)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Criar projeto</span>
                </button>
              </form>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-3 text-xs">
            {!activeWorkspace ? (
              <div className="p-3 rounded border text-[11px] text-[var(--text-muted)] space-y-1.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <p className="font-semibold text-[var(--text-ink)]">Modo de documento único</p>
                <p>
                  Crie ou selecione um projeto acima para dividir teses, dissertações ou livros em
                  vários ficheiros <span className="font-code">.md</span>, com referências,
                  fichamento e checklist isolados por projeto.
                </p>
              </div>
            ) : (
              <>
                <div
                  className="p-2.5 rounded border space-y-2"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--text-ink)] truncate">
                        {activeWorkspace.name}
                      </div>
                      <div className="text-[10.5px] text-[var(--text-subtle)]">
                        {orderedSections.length} secção(ões) · {activeWorkspaceWords} palavras
                      </div>
                      <div className="text-[10.5px] text-[var(--text-subtle)]">
                        {activeWorkspace.citations.length} ref. ·{' '}
                        {activeWorkspace.readingNotes.length} fichas
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {onExportProjectZip && (
                      <button
                        type="button"
                        onClick={onExportProjectZip}
                        className="flex-1 px-2 py-1 rounded border text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
                        style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
                      >
                        <FileArchive className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                        <span>Exportar .ZIP</span>
                      </button>
                    )}
                    {onDeleteWorkspace && (
                      <button
                        type="button"
                        onClick={() => onDeleteWorkspace(activeWorkspace.id)}
                        title="Eliminar projeto"
                        aria-label={`Eliminar projeto ${activeWorkspace.name}`}
                        className="px-2 py-1 rounded border text-[11px] text-[var(--danger-ink)] flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="px-1 text-[11px] font-semibold text-[var(--text-subtle)] uppercase tracking-wide">
                    Secções do Projeto
                  </div>
                  {orderedSections.map((sec, idx) => {
                    const isActive = sec.id === activeWorkspace.activeSectionId;
                    const secWords = (sec.content || '')
                      .replace(/[#*_`>\[\]()!|-]/g, ' ')
                      .trim()
                      .split(/\s+/)
                      .filter(Boolean).length;
                    const isEditing = editingSecId === sec.id;
                    return (
                      <div
                        key={sec.id}
                        className={`group rounded border p-2 transition-colors ${
                          isActive
                            ? 'bg-[var(--accent-soft)] border-[var(--accent-ink)]'
                            : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (editingSecTitle.trim() && onRenameWorkspaceSection) {
                                onRenameWorkspaceSection(sec.id, editingSecTitle);
                              }
                              setEditingSecId(null);
                            }}
                            className="flex items-center gap-1"
                          >
                            <input
                              type="text"
                              value={editingSecTitle}
                              onChange={(e) => setEditingSecTitle(e.target.value)}
                              className="flex-1 px-1.5 py-0.5 rounded border text-xs"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor: 'var(--border-strong)',
                                color: 'var(--text-ink)',
                              }}
                              autoFocus
                              onBlur={() => setEditingSecId(null)}
                            />
                          </form>
                        ) : (
                          <div className="flex items-start justify-between gap-1">
                            <button
                              type="button"
                              onClick={() => onSelectWorkspaceSection?.(sec.id)}
                              className="flex-1 min-w-0 text-left cursor-pointer"
                            >
                              <div className="font-medium text-[var(--text-ink)] truncate">
                                {sec.title}
                              </div>
                              <div className="font-code text-[10px] text-[var(--text-subtle)] truncate">
                                {sec.filename} · {secWords} pal.
                              </div>
                            </button>
                            <div className="flex items-center gap-0.5 opacity-75 group-hover:opacity-100 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => onMoveWorkspaceSection?.(sec.id, 'up')}
                                title="Mover secção para cima"
                                aria-label={`Mover ${sec.title} para cima`}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === orderedSections.length - 1}
                                onClick={() => onMoveWorkspaceSection?.(sec.id, 'down')}
                                title="Mover secção para baixo"
                                aria-label={`Mover ${sec.title} para baixo`}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSecId(sec.id);
                                  setEditingSecTitle(sec.title);
                                }}
                                title="Renomear secção"
                                aria-label={`Renomear ${sec.title}`}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={orderedSections.length <= 1}
                                onClick={() => onDeleteWorkspaceSection?.(sec.id)}
                                title="Remover secção"
                                aria-label={`Remover ${sec.title}`}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--danger-ink)] disabled:opacity-30 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {onAddWorkspaceSection && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = newSectionTitle.trim();
                      if (!clean) return;
                      onAddWorkspaceSection(clean);
                      setNewSectionTitle('');
                    }}
                    className="flex items-center gap-1 pt-1"
                  >
                    <input
                      type="text"
                      value={newSectionTitle}
                      onChange={(e) => setNewSectionTitle(e.target.value)}
                      placeholder="Nova secção (ex.: Anexos)…"
                      className="flex-1 px-2 py-1 rounded border text-xs"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-ink)',
                      }}
                    />
                    <button
                      type="submit"
                      className="px-2 py-1 rounded border text-xs font-semibold flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)]"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--accent-ink)',
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
