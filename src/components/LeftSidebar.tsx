import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  FileArchive,
  FileDown,
  FilePlus2,
  FileText,
  FolderKanban,
  FolderOpen,
  History,
  Image as ImageIcon,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useUiLocale } from '../contexts/UiLocaleContext';
import type {
  ArticleChapterMeta,
  ArticlePublicationStatus,
  OutlineNode,
  ProjectWorkspace,
  StoredFileEntry,
  WorkspaceAssetFolder,
  WorkspaceSectionRole,
} from '../types/editor';
import {
  ARTICLE_PUBLICATION_STATUS_LABELS,
  getWorkspaceWordCount,
  summarizeArticleThesisCompilation,
} from '../utils/projectStorage';

import {
  resolveDocumentOutlinePresentation,
  type OutlinePresentationItem,
} from '../utils/outline';

interface LeftSidebarProps {
  width: number;
  requestedTab?: 'outline' | 'files' | 'projects';
  tabSignal?: number;
  outline: OutlineNode[];
  workMode?: string;
  documentTitle?: string;
  selectedNodeIndex: number | null;
  onSelectRoot: () => void;
  onSelectOutlineNode: (node: OutlineNode) => void;
  onMoveSection: (indexInParent: number, dir: 'up' | 'down') => void;
  onMoveBlock: (indexInParent: number, dir: 'up' | 'down') => void;
  onChangeHeadingLevel: (indexInParent: number, delta: -1 | 1) => void;
  onDeleteOutlineNode: (node: OutlineNode) => void;
  onOpenInsertItem: () => void;
  isolatedHeadingIndex?: number | null;
  onToggleIsolateSection?: (node: OutlineNode) => void;
  numberedSections: boolean;
  isAbntNumbering?: boolean;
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
  onCreateWorkspace?: (opts: {
    name: string;
    templateMode: 'current' | 'academic' | 'tese-artigos';
  }) => void;
  onDeleteWorkspace?: (workspaceId: string) => void;
  onSelectWorkspaceSection?: (sectionId: string) => void;
  onAddWorkspaceSection?: (title: string) => void;
  onAddArticleChapter?: (title: string) => void;
  onImportFileAsArticleChapter?: (file: StoredFileEntry) => void;
  onUpdateWorkspaceSectionMeta?: (
    sectionId: string,
    patch: { sectionRole?: WorkspaceSectionRole; articleMeta?: ArticleChapterMeta }
  ) => void;
  onRenameWorkspaceSection?: (sectionId: string, newTitle: string) => void;
  onMoveWorkspaceSection?: (sectionId: string, dir: 'up' | 'down') => void;
  onDeleteWorkspaceSection?: (sectionId: string) => void;
  onExportProjectZip?: () => void;
  onImportProjectZip?: (file: File) => void;
  onAddWorkspaceAsset?: (folder: WorkspaceAssetFolder, file: File) => void;
  onRemoveWorkspaceAsset?: (assetId: string) => void;
  onOpenExportModal?: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  width,
  requestedTab,
  tabSignal,
  outline,
  workMode,
  documentTitle,
  selectedNodeIndex,
  onSelectRoot,
  onSelectOutlineNode,
  onMoveSection,
  onMoveBlock,
  onChangeHeadingLevel,
  onDeleteOutlineNode,
  onOpenInsertItem,
  isolatedHeadingIndex = null,
  onToggleIsolateSection,
  numberedSections,
  isAbntNumbering = false,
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
  onAddArticleChapter,
  onImportFileAsArticleChapter,
  onUpdateWorkspaceSectionMeta,
  onRenameWorkspaceSection,
  onMoveWorkspaceSection,
  onDeleteWorkspaceSection,
  onExportProjectZip,
  onImportProjectZip,
  onAddWorkspaceAsset,
  onRemoveWorkspaceAsset,
  onOpenExportModal,
}) => {
  const { pick, t, uiLocale } = useUiLocale();
  const dateLocale = uiLocale === 'en' ? 'en-US' : 'pt-PT';
  const [activeTab, setActiveTab] = useState<'outline' | 'files' | 'projects'>('outline');
  const [docExpanded, setDocExpanded] = useState(true);
  const [collapsedHeadings, setCollapsedHeadings] = useState<Record<string, boolean>>({});
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectMode, setNewProjectMode] = useState<'academic' | 'tese-artigos' | 'current'>('academic');
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [newArticleTitle, setNewArticleTitle] = useState('');
  const [importSourceFileId, setImportSourceFileId] = useState('');
  const [editingSecId, setEditingSecId] = useState<string | null>(null);
  const [editingSecTitle, setEditingSecTitle] = useState('');
  const zipInputRef = React.useRef<HTMLInputElement | null>(null);
  const figurasInputRef = React.useRef<HTMLInputElement | null>(null);
  const anexosInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (requestedTab && tabSignal) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab, tabSignal]);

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

  const isArticleThesisWorkspace = useMemo(
    () =>
      Boolean(
        activeWorkspace &&
          (activeWorkspace.projectConfig.mode === 'tese-artigos' ||
            activeWorkspace.sections.some((s) => s.sectionRole === 'article'))
      ),
    [activeWorkspace]
  );

  const thesisSummary = useMemo(
    () =>
      activeWorkspace && isArticleThesisWorkspace
        ? summarizeArticleThesisCompilation(activeWorkspace)
        : null,
    [activeWorkspace, isArticleThesisWorkspace]
  );

  const activeWorkspaceSection = useMemo(
    () =>
      activeWorkspace
        ? orderedSections.find((s) => s.id === activeWorkspace.activeSectionId) ||
          orderedSections[0] ||
          null
        : null,
    [activeWorkspace, orderedSections]
  );

  const outlinePresentation = useMemo(
    () =>
      resolveDocumentOutlinePresentation(outline, {
        workMode,
        metaTitle: documentTitle,
        numberedSections,
        isAbntNumbering,
      }),
    [outline, workMode, documentTitle, numberedSections, isAbntNumbering]
  );

  const effectiveSelectedNodeIndex =
    selectedNodeIndex !== null && selectedNodeIndex === outlinePresentation.documentTitleNodeIndex
      ? null
      : selectedNodeIndex;

  const selectedOutlineNode = useMemo(
    () =>
      effectiveSelectedNodeIndex !== null
        ? outlinePresentation.items.find(
            (item) => item.node.indexInParent === effectiveSelectedNodeIndex
          )?.node || null
        : null,
    [outlinePresentation.items, effectiveSelectedNodeIndex]
  );

  const isBodySelected = selectedOutlineNode?.kind === 'body';

  const rootDocumentLabel = useMemo(() => {
    const base = pick('Documento', 'Document');
    if (!outlinePresentation.isWebArticle && outlinePresentation.documentTitleText) {
      return `${base} · ${outlinePresentation.documentTitleText}`;
    }
    return base;
  }, [pick, outlinePresentation.isWebArticle, outlinePresentation.documentTitleText]);

  const contextHint = useMemo(() => {
    if (!selectedOutlineNode) {
      return outlinePresentation.primaryHeadingLevel === 2
        ? pick(
            'Raiz (Documento): apenas insere Secção principal (H2) no fim.',
            'Root (Document): inserts Primary Section (H2) at the end.'
          )
        : pick(
            'Raiz (Documento): apenas insere Título (H1) no fim.',
            'Root (Document): inserts Heading 1 (H1) at the end.'
          );
    }
    if (selectedOutlineNode.kind === 'body') {
      return pick(
        'Corpo de texto selecionado: não permite subitens.',
        'Body text selected: child items are not allowed.'
      );
    }
    if (selectedOutlineNode.level >= 6) {
      return pick(
        'Subtítulo H6: apenas permite Corpo de texto.',
        'Heading H6: only allows Body text.'
      );
    }
    const isPrimary = selectedOutlineNode.level === outlinePresentation.primaryHeadingLevel;
    return pick(
      `${isPrimary ? (outlinePresentation.primaryHeadingLevel === 2 ? 'Secção H2' : 'Título H1') : `Subtítulo H${selectedOutlineNode.level}`}: insere Subtítulo (H${selectedOutlineNode.level + 1}) ou Corpo no fim.`,
      `${isPrimary ? (outlinePresentation.primaryHeadingLevel === 2 ? 'Section H2' : 'Heading H1') : `Subheading H${selectedOutlineNode.level}`}: inserts H${selectedOutlineNode.level + 1} or Body text at the end.`
    );
  }, [pick, selectedOutlineNode, outlinePresentation.primaryHeadingLevel]);

  // Visibility filter for collapsible heading sections in outline tree
  const visibleOutline = useMemo(() => {
    const result: OutlinePresentationItem[] = [];
    let hiddenBelowLevel: number | null = null;

    for (const item of outlinePresentation.items) {
      const { node } = item;
      if (node.kind === 'heading') {
        if (hiddenBelowLevel !== null && node.level <= hiddenBelowLevel) {
          hiddenBelowLevel = null;
        }
        if (hiddenBelowLevel !== null) continue;
        result.push(item);
        if (collapsedHeadings[node.id]) {
          hiddenBelowLevel = node.level;
        }
      } else {
        if (hiddenBelowLevel !== null) continue;
        result.push(item);
      }
    }
    return result;
  }, [outlinePresentation.items, collapsedHeadings]);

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
      aria-label={pick('Estrutura e Ficheiros', 'Outline and Files')}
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
        aria-label={pick('Painel esquerdo', 'Left sidebar')}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'outline'}
          onClick={() => setActiveTab('outline')}
          className={`flex-1 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'outline'
              ? 'border-[var(--accent-ink)] text-[var(--text-ink)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-ink)]'
          }`}
        >
          {t('leftOutline')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'files'}
          onClick={() => setActiveTab('files')}
          className={`flex-1 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'files'
              ? 'border-[var(--accent-ink)] text-[var(--text-ink)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-ink)]'
          }`}
        >
          {t('leftFiles')} ({files.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'projects'}
          onClick={() => setActiveTab('projects')}
          className={`flex-1 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'projects'
              ? 'border-[var(--accent-ink)] text-[var(--text-ink)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-ink)]'
          }`}
        >
          {t('leftProjects')}{workspaces.length > 0 ? ` (${workspaces.length})` : ''}
        </button>
      </div>

      {/* Outline Tab */}
      {activeTab === 'outline' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div
            className="flex items-center justify-between px-3 py-2 border-b text-sm shrink-0"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <label className="flex items-center gap-1.5 text-[var(--text-muted)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={numberedSections}
                onChange={(e) => onToggleNumbered(e.target.checked)}
                className="accent-[var(--accent-ink)]"
              />
              <span>{pick('Numerar secções', 'Number sections')}</span>
            </label>

            <button
              type="button"
              disabled={isBodySelected}
              onClick={onOpenInsertItem}
              aria-label={pick('Inserir item na estrutura', 'Insert item in outline')}
              title={
                isBodySelected
                  ? pick(
                      'Um corpo de texto não pode conter subitens. Selecione Documento, Título ou Subtítulo.',
                      'Body text cannot contain child items. Select Document, Heading, or Subheading.'
                    )
                  : contextHint
              }
              className="px-2 py-1 rounded border text-sm font-medium flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)] disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-ink)',
              }}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{pick('Inserir', 'Insert')}</span>
            </button>
          </div>

          <div
            className="px-3 py-1.5 border-b text-[13.5px] text-[var(--text-subtle)] truncate shrink-0"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
            title={contextHint}
          >
            {contextHint}
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {/* Root Document node (selectable so user can insert top-level sections from root) */}
            <div
              className={`flex items-center gap-1 px-1.5 py-1 rounded text-sm font-semibold transition-colors ${
                effectiveSelectedNodeIndex === null
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'text-[var(--text-ink)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <button
                type="button"
                onClick={() => setDocExpanded((v) => !v)}
                aria-label={docExpanded ? pick('Recolher árvore do documento', 'Collapse document tree') : pick('Expandir árvore do documento', 'Expand document tree')}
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
                data-testid="outline-root-btn"
                onClick={onSelectRoot}
                aria-current={effectiveSelectedNodeIndex === null ? 'true' : undefined}
                className="flex-1 text-left cursor-pointer py-0.5 truncate"
                title={
                  outlinePresentation.primaryHeadingLevel === 2
                    ? `${rootDocumentLabel} — ${pick('Selecionar raiz do documento para inserir novas Secções (H2)', 'Select document root to insert new Sections (H2)')}`
                    : `${rootDocumentLabel} — ${pick('Selecionar raiz do documento para inserir novos Títulos (H1)', 'Select document root to insert new Headings (H1)')}`
                }
              >
                {rootDocumentLabel}
              </button>
            </div>

            {docExpanded && (
              <div className="mt-1 space-y-0.5">
                {visibleOutline.length === 0 ? (
                  <p className="text-sm text-[var(--text-subtle)] px-3 py-3">
                    {pick('Nenhum título ou bloco no documento. Clique em "+ Inserir" para começar.', 'No headings or blocks yet. Click "+ Insert" to start.')}
                  </p>
                ) : (
                  visibleOutline.map((item) => {
                    const { node, displayLevel } = item;
                    const isSelected = effectiveSelectedNodeIndex === node.indexInParent;
                    const indent =
                      node.kind === 'heading'
                        ? Math.max(0, displayLevel - 1) * 12
                        : Math.max(0, displayLevel) * 12;
                    const docTitleIdx = outlinePresentation.documentTitleNodeIndex;
                    const cannotMoveSectionUp =
                      node.kind === 'heading' &&
                      docTitleIdx !== null &&
                      !outlinePresentation.items.some(
                        (other) =>
                          other.node.kind === 'heading' &&
                          other.node.indexInParent > docTitleIdx &&
                          other.node.indexInParent < node.indexInParent &&
                          other.node.level <= node.level
                      );
                    const cannotMoveBlockUp =
                      node.kind === 'body' &&
                      docTitleIdx !== null &&
                      node.indexInParent <= docTitleIdx + 1;
                    return (
                      <div
                        key={node.id}
                        className={`group flex items-center gap-1 rounded px-1.5 py-1 text-sm transition-colors ${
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
                                ? pick(`Expandir ${node.text}`, `Expand ${node.text}`)
                                : pick(`Recolher ${node.text}`, `Collapse ${node.text}`)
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
                          <span className="w-4 shrink-0 text-center font-code text-[13px] text-[var(--text-subtle)]">
                            {node.kind === 'body' ? '¶' : `H${node.level}`}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectOutlineNode(node)}
                          className={`flex-1 min-w-0 text-left truncate cursor-pointer ${
                            node.kind === 'heading'
                              ? 'font-medium'
                              : 'text-[var(--text-muted)] text-[14px]'
                          }`}
                          title={item.displayText}
                        >
                          {item.displayPrefix ? (
                            <>
                              <span className="text-[var(--text-subtle)] font-normal">
                                {item.displayPrefix}
                              </span>
                              <span>
                                {item.displayText.slice(item.displayPrefix.length)}
                              </span>
                            </>
                          ) : (
                            item.displayText
                          )}
                        </button>

                        {/* Action controls per node */}
                        <div
                          className={`flex items-center gap-0.5 shrink-0 ${
                            node.kind === 'heading' && isolatedHeadingIndex === node.indexInParent
                              ? 'opacity-100'
                              : 'opacity-75 group-hover:opacity-100'
                          }`}
                        >
                          {node.kind === 'heading' ? (
                            <>
                              {onToggleIsolateSection && (() => {
                                const isIsolated = isolatedHeadingIndex === node.indexInParent;
                                return (
                                  <button
                                    type="button"
                                    data-testid={`isolate-section-btn-${node.indexInParent}`}
                                    aria-pressed={isIsolated}
                                    aria-label={
                                      isIsolated
                                        ? pick(
                                            `Sair do isolamento de ${node.text}`,
                                            `Exit isolation of ${node.text}`
                                          )
                                        : pick(
                                            `Isolar apenas ${node.text} no editor`,
                                            `Isolate only ${node.text} in editor`
                                          )
                                    }
                                    title={
                                      isIsolated
                                        ? pick(
                                            'Secção isolada no editor (clique para mostrar o documento inteiro)',
                                            'Section isolated in editor (click to restore full document)'
                                          )
                                        : pick(
                                            'Isolar apenas esta secção no editor (substitui qualquer isolamento ativo)',
                                            'Isolate only this section in editor (replaces any active isolation)'
                                          )
                                    }
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onToggleIsolateSection(node);
                                    }}
                                    className={`p-0.5 rounded cursor-pointer transition-colors ${
                                      isIsolated
                                        ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border border-[var(--accent-ink)]/60 shadow-xs'
                                        : 'text-[var(--text-subtle)] border border-transparent hover:text-[var(--text-ink)] hover:bg-[var(--bg-canvas)]'
                                    }`}
                                  >
                                    <Eye className="w-3 h-3" />
                                  </button>
                                );
                              })()}
                              <button
                                type="button"
                                aria-label={pick(`Mover secção ${node.text} para cima`, `Move section ${node.text} up`)}
                                title={pick('Mover secção para cima', 'Move section up')}
                                disabled={cannotMoveSectionUp}
                                onClick={() => onMoveSection(node.indexInParent, 'up')}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={pick(`Mover secção ${node.text} para baixo`, `Move section ${node.text} down`)}
                                title={pick('Mover secção para baixo', 'Move section down')}
                                onClick={() => onMoveSection(node.indexInParent, 'down')}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={pick(`Promover nível de ${node.text}`, `Promote level of ${node.text}`)}
                                title={pick('Subir nível (ex.: H3 → H2)', 'Promote heading level (e.g. H3 → H2)')}
                                disabled={node.level <= outlinePresentation.primaryHeadingLevel}
                                onClick={() => onChangeHeadingLevel(node.indexInParent, -1)}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={pick(`Rebaixar nível de ${node.text}`, `Demote level of ${node.text}`)}
                                title={pick('Descer nível (ex.: H2 → H3)', 'Demote heading level (e.g. H2 → H3)')}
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
                                aria-label={pick('Mover parágrafo para cima', 'Move paragraph up')}
                                title={pick('Mover bloco para cima', 'Move block up')}
                                disabled={cannotMoveBlockUp}
                                onClick={() => onMoveBlock(node.indexInParent, 'up')}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={pick('Mover parágrafo para baixo', 'Move paragraph down')}
                                title={pick('Mover bloco para baixo', 'Move block down')}
                                onClick={() => onMoveBlock(node.indexInParent, 'down')}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            aria-label={pick(`Eliminar ${node.text}`, `Delete ${node.text}`)}
                            title={pick('Eliminar da estrutura', 'Delete from outline')}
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
              className="w-full px-2.5 py-1.5 rounded text-sm font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{pick('Novo documento…', 'New document…')}</span>
            </button>

            <div className="flex flex-wrap gap-1.5">
              {fsSupported && (
                <button
                  type="button"
                  onClick={onPickFolder}
                  className="flex-1 px-2.5 py-1.5 rounded border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-ink)',
                  }}
                >
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{hasFolderConnected ? pick('Trocar pasta', 'Switch folder') : pick('Pasta central', 'Central folder')}</span>
                </button>
              )}

              <label
                className="flex-1 px-2.5 py-1.5 rounded border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-ink)',
                }}
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{pick('Importar .md', 'Import .md')}</span>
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
                className="flex-1 px-2 py-1 rounded border text-[14px] flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                <span>{pick('Transferir .md', 'Download .md')}</span>
              </button>
              <button
                type="button"
                onClick={onOpenHistory}
                className="flex-1 px-2 py-1 rounded border text-[14px] flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <History className="w-3 h-3" aria-hidden="true" />
                <span>{pick('Versões', 'Versions')}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <label htmlFor="filterCat" className="text-[14px] text-[var(--text-subtle)] shrink-0">
                {pick('Categoria:', 'Category:')}
              </label>
              <select
                id="filterCat"
                value={filterCat}
                onChange={(e) => onFilterCatChange(e.target.value)}
                className="flex-1 px-2 py-1 text-sm rounded border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                {categoriesAvailable.map((c) => (
                  <option key={c} value={c}>
                    {c === 'Todas' ? pick('Todas', 'All') : c === 'Geral' ? pick('Geral', 'General') : c}
                  </option>
                ))}
              </select>
            </div>

            <p className="text-[14px] text-[var(--text-subtle)] truncate">
              {hasFolderConnected && folderName
                ? pick(`Pasta ativa: ${folderName}`, `Active folder: ${folderName}`)
                : pick('Biblioteca local (IndexedDB)', 'Local library (IndexedDB)')}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-3">
            {groupedFiles.length === 0 ? (
              <p className="text-sm text-[var(--text-subtle)] px-2 py-4">
                {pick('Nenhum ficheiro Markdown encontrado nesta categoria.', 'No Markdown files found in this category.')}
              </p>
            ) : (
              groupedFiles.map(([category, items]) => (
                <div key={category}>
                  <div className="px-2 py-1 text-[14px] font-semibold text-[var(--text-subtle)]">
                    {category === 'Geral' ? pick('Geral', 'General') : category} · {items.length}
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
                                <div className="text-sm font-medium text-[var(--text-ink)] truncate">
                                  {file.title || file.name}
                                </div>
                                <div className="font-code text-[13px] text-[var(--text-subtle)] truncate">
                                  {file.name}
                                </div>
                              </div>
                            </button>
                          </div>

                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <span className="font-code text-[13px] text-[var(--text-subtle)] truncate">
                              {pick('Criado:', 'Created:')}{' '}
                              {new Date(file.createdAt ?? file.updatedAt).toLocaleDateString(dateLocale)}
                            </span>
                            <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 shrink-0">
                              <button
                                type="button"
                                aria-label={pick(`Duplicar ${file.name}`, `Duplicate ${file.name}`)}
                                title={pick('Duplicar', 'Duplicate')}
                                onClick={() => onDuplicateFile(file)}
                                className="p-1 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-muted)] cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={pick(`Renomear ${file.name}`, `Rename ${file.name}`)}
                                title={pick('Renomear', 'Rename')}
                                onClick={() => onRenameFile(file)}
                                className="p-1 rounded hover:bg-[var(--bg-canvas)] text-[var(--text-muted)] cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={pick(`Apagar ${file.name}`, `Delete ${file.name}`)}
                                title={pick('Apagar', 'Delete')}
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
            className="p-3 border-b space-y-2.5 shrink-0 text-sm"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--text-ink)]">
                <FolderKanban className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                <span>{pick('Projetos Multi-Ficheiro', 'Multi-File Projects')}</span>
              </div>
              <div className="flex items-center gap-1">
                {onImportProjectZip && (
                  <>
                    <input
                      ref={zipInputRef}
                      type="file"
                      accept=".zip,application/zip"
                      className="hidden"
                      aria-label={pick('Selecionar pacote .ZIP de projeto', 'Select project .ZIP bundle')}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onImportProjectZip(file);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => zipInputRef.current?.click()}
                      className="px-2 py-0.5 rounded border text-[13.5px] font-medium flex items-center gap-1 hover:bg-[var(--bg-elevated)] cursor-pointer"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
                      title={pick('Importar pacote .ZIP de projeto Scriptorium', 'Import Scriptorium project .ZIP bundle')}
                    >
                      <Upload className="w-3 h-3 text-[var(--accent-ink)]" aria-hidden="true" />
                      <span>{pick('Importar .ZIP', 'Import .ZIP')}</span>
                    </button>
                  </>
                )}
                {activeWorkspace && onSelectWorkspace && (
                  <button
                    type="button"
                    onClick={() => onSelectWorkspace(null)}
                    className="px-2 py-0.5 rounded border text-[13.5px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                    title={pick('Voltar ao modo de ficheiro avulso', 'Return to standalone document mode')}
                  >
                    {pick('Sair do projeto', 'Exit project')}
                  </button>
                )}
              </div>
            </div>

            {workspaces.length > 0 && onSelectWorkspace && (
              <div className="space-y-1">
                <label htmlFor="workspaceSelect" className="sr-only">
                  {pick('Selecionar projeto', 'Select project')}
                </label>
                <select
                  id="workspaceSelect"
                  value={activeWorkspaceId || ''}
                  onChange={(e) => onSelectWorkspace(e.target.value || null)}
                  className="w-full px-2 py-1.5 rounded border text-sm cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: activeWorkspace ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  <option value="">{pick('— Documento avulso (sem projeto) —', '— Standalone document (no project) —')}</option>
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name} ({ws.sections.length} {pick('sec.', 'sec.')})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {onCreateWorkspace && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = newProjectName.trim() || pick('Novo Projeto Académico', 'New Academic Project');
                  onCreateWorkspace({ name: clean, templateMode: newProjectMode });
                  setNewProjectName('');
                }}
                className="p-2 rounded border space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="text-[14px] font-semibold text-[var(--text-muted)]">
                  {pick('Criar novo projeto com armazenamento próprio', 'Create new project with isolated storage')}
                </div>
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder={pick('Nome do projeto (ex.: Dissertação 2026)', 'Project name (e.g., Thesis 2026)')}
                  className="w-full px-2 py-1 rounded border text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                />
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13.5px] text-[var(--text-muted)]">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="newProjMode"
                      checked={newProjectMode === 'academic'}
                      onChange={() => setNewProjectMode('academic')}
                    />
                    <span>{pick('Secções do modo', 'Mode sections')}</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="newProjMode"
                      checked={newProjectMode === 'tese-artigos'}
                      onChange={() => setNewProjectMode('tese-artigos')}
                    />
                    <span>{pick('Tese por Artigos', 'Paper Thesis')}</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="newProjMode"
                      checked={newProjectMode === 'current'}
                      onChange={() => setNewProjectMode('current')}
                    />
                    <span>{pick('Texto atual', 'Current text')}</span>
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full px-2.5 py-1.5 rounded text-sm font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent-ink)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{pick('Criar projeto', 'Create project')}</span>
                </button>
              </form>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-3 text-sm">
            {!activeWorkspace ? (
              <div className="p-3 rounded border text-[14px] text-[var(--text-muted)] space-y-1.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <p className="font-semibold text-[var(--text-ink)]">{pick('Modo de documento único', 'Single-document mode')}</p>
                <p>
                  {pick(
                    'Crie ou selecione um projeto acima para dividir teses, dissertações ou livros em vários ficheiros .md, com referências, fichamento e checklist isolados por projeto.',
                    'Create or select a project above to split theses, dissertations, or books into multiple .md sections with project-isolated references, reading notes, and checklist.'
                  )}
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
                      <div className="text-[13.5px] text-[var(--text-subtle)]">
                        {orderedSections.length} {pick('secção(ões)', 'section(s)')} · {activeWorkspaceWords} {t('words')}
                      </div>
                      <div className="text-[13.5px] text-[var(--text-subtle)]">
                        {activeWorkspace.citations.length} ref. ·{' '}
                        {activeWorkspace.readingNotes.length} {pick('fichas', 'notes')}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {onOpenExportModal && (
                      <button
                        type="button"
                        onClick={onOpenExportModal}
                        className="flex-1 px-2 py-1 rounded text-[14px] font-semibold text-white flex items-center justify-center gap-1 cursor-pointer hover:opacity-90"
                        style={{ backgroundColor: 'var(--accent-ink)' }}
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>
                          {isArticleThesisWorkspace
                            ? pick('Compilar / Exportar', 'Compile / Export')
                            : pick('Exportar DOCX/LaTeX', 'Export DOCX/LaTeX')}
                        </span>
                      </button>
                    )}
                    {onExportProjectZip && (
                      <button
                        type="button"
                        onClick={onExportProjectZip}
                        className="px-2 py-1 rounded border text-[14px] font-medium flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
                        style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
                      >
                        <FileArchive className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                        <span>.ZIP</span>
                      </button>
                    )}
                    {onDeleteWorkspace && (
                      <button
                        type="button"
                        onClick={() => onDeleteWorkspace(activeWorkspace.id)}
                        title={pick('Eliminar projeto', 'Delete project')}
                        aria-label={pick(`Eliminar projeto ${activeWorkspace.name}`, `Delete project ${activeWorkspace.name}`)}
                        className="px-2 py-1 rounded border text-[14px] text-[var(--danger-ink)] flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Thesis by Articles Compilation Summary Card */}
                {isArticleThesisWorkspace && thesisSummary && (
                  <div
                    className="p-2.5 rounded border space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-[var(--accent-ink)] flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>{pick('Compilação: Tese por Artigos', 'Compilation: Paper Thesis')}</span>
                      </span>
                      <span className="font-code text-[13px] text-[var(--text-subtle)]">
                        {thesisSummary.articleCount} {pick('art.', 'art.')} · {thesisSummary.frontCount + thesisSummary.synthesisCount} {pick('cap.', 'ch.')}
                      </span>
                    </div>

                    <div className="text-[13.5px] text-[var(--text-muted)] leading-relaxed">
                      {pick('Publicado', 'Published')}: <strong>{thesisSummary.statusCounts.publicado}</strong> ·{' '}
                      {pick('Aceite', 'Accepted')}: <strong>{thesisSummary.statusCounts.aceite}</strong> ·{' '}
                      {pick('Submetido', 'Submitted')}: <strong>{thesisSummary.statusCounts.submetido + thesisSummary.statusCounts.revisao}</strong> ·{' '}
                      {pick('Rascunho', 'Draft')}: <strong>{thesisSummary.statusCounts['em-preparacao']}</strong>
                    </div>

                    {thesisSummary.warnings.length > 0 && (
                      <div
                        className="p-1.5 rounded border text-[13.5px] space-y-0.5"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--warn-ink)',
                        }}
                      >
                        <div className="font-semibold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>{pick('Checklist da compilação', 'Compilation checklist')}</span>
                        </div>
                        {thesisSummary.warnings.slice(0, 2).map((w, i) => (
                          <div key={i} className="text-[13px] text-[var(--text-muted)] leading-snug">
                            • {w}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Quick Add Article (IMRaD) & Import from Library */}
                    {onAddArticleChapter && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const clean = newArticleTitle.trim();
                          onAddArticleChapter(clean);
                          setNewArticleTitle('');
                        }}
                        className="flex items-center gap-1 pt-0.5"
                      >
                        <input
                          type="text"
                          value={newArticleTitle}
                          onChange={(e) => setNewArticleTitle(e.target.value)}
                          placeholder={pick('Novo artigo (título IMRaD)…', 'New article (IMRaD title)…')}
                          className="flex-1 min-w-0 px-2 py-1 rounded border text-[14px]"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-ink)',
                          }}
                        />
                        <button
                          type="submit"
                          aria-label={pick('Adicionar capítulo-artigo IMRaD', 'Add IMRaD article chapter')}
                          className="px-2 py-1 rounded text-[14px] font-semibold text-white flex items-center gap-1 shrink-0 cursor-pointer hover:opacity-90"
                          style={{ backgroundColor: 'var(--accent-ink)' }}
                        >
                          <FilePlus2 className="w-3 h-3" />
                          <span>{pick('+ Artigo', '+ Article')}</span>
                        </button>
                      </form>
                    )}

                    {onImportFileAsArticleChapter && files.length > 0 && (
                      <div className="flex items-center gap-1">
                        <select
                          aria-label={pick('Importar documento da biblioteca como artigo', 'Import library file as article')}
                          value={importSourceFileId}
                          onChange={(e) => setImportSourceFileId(e.target.value)}
                          className="flex-1 min-w-0 px-1.5 py-1 rounded border text-[13.5px]"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-ink)',
                          }}
                        >
                          <option value="">
                            {pick('Importar documento como artigo…', 'Import document as article…')}
                          </option>
                          {files.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.title || f.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!importSourceFileId}
                          onClick={() => {
                            const found = files.find((f) => f.id === importSourceFileId);
                            if (found) {
                              onImportFileAsArticleChapter(found);
                              setImportSourceFileId('');
                            }
                          }}
                          className="px-2 py-1 rounded border text-[13.5px] font-medium disabled:opacity-40 cursor-pointer hover:bg-[var(--bg-elevated)] shrink-0"
                          style={{
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-ink)',
                          }}
                        >
                          {pick('Inserir', 'Insert')}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  <div className="px-1 text-[14px] font-semibold text-[var(--text-subtle)] uppercase tracking-wide">
                    {isArticleThesisWorkspace
                      ? pick('Capítulos & Artigos da Tese', 'Thesis Chapters & Articles')
                      : pick('Secções do Projeto', 'Project Sections')}
                  </div>
                  {orderedSections.map((sec, idx) => {
                    const isActive = sec.id === activeWorkspace.activeSectionId;
                    const secWords = (sec.content || '')
                      .replace(/[#*_`>\[\]()!|-]/g, ' ')
                      .trim()
                      .split(/\s+/)
                      .filter(Boolean).length;
                    const isEditing = editingSecId === sec.id;
                    const statusKey = sec.articleMeta?.publicationStatus;
                    const roleTag =
                      sec.sectionRole === 'article'
                        ? `${pick('Artigo', 'Article')}${
                            statusKey
                              ? ` · ${
                                  ARTICLE_PUBLICATION_STATUS_LABELS[statusKey]?.[uiLocale] ||
                                  statusKey
                                }`
                              : ''
                          }`
                        : sec.sectionRole === 'synthesis-chapter'
                        ? pick('Síntese final', 'Synthesis')
                        : sec.sectionRole === 'front-chapter'
                        ? pick('Enquadramento', 'Intro chapter')
                        : null;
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
                              className="flex-1 px-1.5 py-0.5 rounded border text-sm"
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
                              <div className="font-code text-[13px] text-[var(--text-subtle)] truncate">
                                {sec.filename} · {secWords} {pick('pal.', 'words')}
                              </div>
                              {roleTag && (
                                <div className="text-[13px] font-medium text-[var(--accent-ink)] truncate mt-0.5">
                                  {roleTag}
                                  {sec.articleMeta?.journalTarget
                                    ? ` · ${sec.articleMeta.journalTarget}`
                                    : ''}
                                </div>
                              )}
                            </button>
                            <div className="flex items-center gap-0.5 opacity-75 group-hover:opacity-100 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => onMoveWorkspaceSection?.(sec.id, 'up')}
                                title={pick('Mover secção para cima', 'Move section up')}
                                aria-label={pick(`Mover ${sec.title} para cima`, `Move ${sec.title} up`)}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === orderedSections.length - 1}
                                onClick={() => onMoveWorkspaceSection?.(sec.id, 'down')}
                                title={pick('Mover secção para baixo', 'Move section down')}
                                aria-label={pick(`Mover ${sec.title} para baixo`, `Move ${sec.title} down`)}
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
                                title={pick('Renomear secção', 'Rename section')}
                                aria-label={pick(`Renomear ${sec.title}`, `Rename ${sec.title}`)}
                                className="p-0.5 rounded hover:bg-[var(--bg-canvas)] cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={orderedSections.length <= 1}
                                onClick={() => onDeleteWorkspaceSection?.(sec.id)}
                                title={pick('Remover secção', 'Delete section')}
                                aria-label={pick(`Remover ${sec.title}`, `Delete ${sec.title}`)}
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

                {/* Article Chapter Metadata Editor for Active Section */}
                {isArticleThesisWorkspace &&
                  activeWorkspaceSection &&
                  onUpdateWorkspaceSectionMeta && (
                    <div
                      className="p-2.5 rounded border space-y-2"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="text-[14px] font-semibold text-[var(--text-ink)] truncate">
                        {pick('Ficha do capítulo ativo', 'Active chapter metadata')}
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="secRoleSelect"
                          className="block text-[13px] font-medium text-[var(--text-muted)]"
                        >
                          {pick('Papel na compilação', 'Role in compilation')}
                        </label>
                        <select
                          id="secRoleSelect"
                          value={activeWorkspaceSection.sectionRole || 'front-chapter'}
                          onChange={(e) =>
                            onUpdateWorkspaceSectionMeta(activeWorkspaceSection.id, {
                              sectionRole: e.target.value as WorkspaceSectionRole,
                            })
                          }
                          className="w-full px-2 py-1 rounded border text-[14px]"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-ink)',
                          }}
                        >
                          <option value="front-chapter">
                            {pick('Introdução / Enquadramento', 'Introduction / Framing')}
                          </option>
                          <option value="article">
                            {pick('Capítulo-Artigo (IMRaD)', 'Article Chapter (IMRaD)')}
                          </option>
                          <option value="synthesis-chapter">
                            {pick('Discussão Geral / Conclusão', 'General Discussion / Conclusion')}
                          </option>
                        </select>
                      </div>

                      {activeWorkspaceSection.sectionRole === 'article' && (
                        <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                          <div>
                            <label
                              htmlFor="articleStatusSelect"
                              className="block text-[13px] font-medium text-[var(--text-muted)] mb-0.5"
                            >
                              {pick('Estado editorial', 'Editorial status')}
                            </label>
                            <select
                              id="articleStatusSelect"
                              value={activeWorkspaceSection.articleMeta?.publicationStatus || 'em-preparacao'}
                              onChange={(e) =>
                                onUpdateWorkspaceSectionMeta(activeWorkspaceSection.id, {
                                  articleMeta: {
                                    publicationStatus: e.target.value as ArticlePublicationStatus,
                                  },
                                })
                              }
                              className="w-full px-2 py-1 rounded border text-[14px]"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-ink)',
                              }}
                            >
                              {(
                                Object.keys(ARTICLE_PUBLICATION_STATUS_LABELS) as ArticlePublicationStatus[]
                              ).map((st) => (
                                <option key={st} value={st}>
                                  {ARTICLE_PUBLICATION_STATUS_LABELS[st][uiLocale]}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="articleJournalInput"
                              className="block text-[13px] font-medium text-[var(--text-muted)] mb-0.5"
                            >
                              {pick('Periódico / Conferência', 'Journal / Venue')}
                            </label>
                            <input
                              id="articleJournalInput"
                              type="text"
                              value={activeWorkspaceSection.articleMeta?.journalTarget || ''}
                              onChange={(e) =>
                                onUpdateWorkspaceSectionMeta(activeWorkspaceSection.id, {
                                  articleMeta: { journalTarget: e.target.value },
                                })
                              }
                              placeholder={pick('Ex.: Urban Studies', 'E.g., Urban Studies')}
                              className="w-full px-2 py-1 rounded border text-[14px]"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-ink)',
                              }}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            <div>
                              <label
                                htmlFor="articleDoiInput"
                                className="block text-[13px] font-medium text-[var(--text-muted)] mb-0.5"
                              >
                                DOI
                              </label>
                              <input
                                id="articleDoiInput"
                                type="text"
                                value={activeWorkspaceSection.articleMeta?.doi || ''}
                                onChange={(e) =>
                                  onUpdateWorkspaceSectionMeta(activeWorkspaceSection.id, {
                                    articleMeta: { doi: e.target.value },
                                  })
                                }
                                placeholder="10.xxxx/..."
                                className="w-full px-2 py-1 rounded border text-[14px]"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-ink)',
                                }}
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="articleCoauthorsInput"
                                className="block text-[13px] font-medium text-[var(--text-muted)] mb-0.5"
                              >
                                {pick('Coautoria', 'Co-authors')}
                              </label>
                              <input
                                id="articleCoauthorsInput"
                                type="text"
                                value={activeWorkspaceSection.articleMeta?.coAuthorsNote || ''}
                                onChange={(e) =>
                                  onUpdateWorkspaceSectionMeta(activeWorkspaceSection.id, {
                                    articleMeta: { coAuthorsNote: e.target.value },
                                  })
                                }
                                placeholder={pick('Autor 75%, Orient. 25%', 'Lead 75%, Advisor 25%')}
                                className="w-full px-2 py-1 rounded border text-[14px]"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-ink)',
                                }}
                              />
                            </div>
                          </div>

                          <label className="flex items-center gap-1.5 text-[13.5px] text-[var(--text-muted)] cursor-pointer pt-0.5">
                            <input
                              type="checkbox"
                              checked={activeWorkspaceSection.articleMeta?.includeArticleNotice !== false}
                              onChange={(e) =>
                                onUpdateWorkspaceSectionMeta(activeWorkspaceSection.id, {
                                  articleMeta: { includeArticleNotice: e.target.checked },
                                })
                              }
                              className="accent-[var(--accent-ink)]"
                            />
                            <span>
                              {pick(
                                'Mostrar nota editorial ao compilar tese',
                                'Show editorial notice in compiled thesis'
                              )}
                            </span>
                          </label>
                        </div>
                      )}
                    </div>
                  )}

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
                      placeholder={pick('Nova secção (ex.: Anexos)…', 'New section (e.g., Appendices)…')}
                      className="flex-1 px-2 py-1 rounded border text-sm"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-ink)',
                      }}
                    />
                    <button
                      type="submit"
                      aria-label={pick('Adicionar secção', 'Add section')}
                      className="px-2 py-1 rounded border text-sm font-semibold flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)]"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--accent-ink)',
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}

                {(() => {
                  const allAssets = Array.isArray(activeWorkspace.assets)
                    ? activeWorkspace.assets
                    : [];
                  const figuraAssets = allAssets.filter((a) => a.folder === 'figuras');
                  const anexoAssets = allAssets.filter((a) => a.folder === 'anexos');
                  const structuredAppendicesCount = (
                    activeWorkspace.projectConfig.academicMeta?.appendices || []
                  ).filter((a) => a.title.trim() || a.content.trim()).length;
                  const structuredAnnexesCount = (
                    activeWorkspace.projectConfig.academicMeta?.annexes || []
                  ).filter((a) => a.title.trim() || a.content.trim()).length;
                  const totalStructuredAnexos =
                    structuredAppendicesCount + structuredAnnexesCount;

                  const formatAssetSize = (bytes: number) => {
                    if (!bytes || bytes < 1024) return `${Math.max(1, bytes || 0)} B`;
                    return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
                  };

                  return (
                    <div
                      className="rounded border p-2 space-y-2 mt-2"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[14px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                          {pick('Pastas do pacote .ZIP', 'Bundle .ZIP folders')}
                        </span>
                        <span className="text-[13.5px] font-mono text-[var(--text-muted)]">
                          {allAssets.length} {pick('fich.', 'files')}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 text-[14.5px] font-medium text-[var(--text-ink)]">
                            <ImageIcon className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
                            <span className="font-mono">figuras/</span>
                            <span className="text-[13.5px] text-[var(--text-muted)]">
                              ({figuraAssets.length})
                            </span>
                          </div>
                          {onAddWorkspaceAsset && (
                            <>
                              <input
                                ref={figurasInputRef}
                                type="file"
                                accept="image/*,.svg"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) onAddWorkspaceAsset('figuras', f);
                                  e.target.value = '';
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => figurasInputRef.current?.click()}
                                aria-label={pick('Adicionar figura à pasta figuras/', 'Add figure to figuras/')}
                                title={pick('Adicionar imagem (máx. 2 MB)', 'Add image (max 2 MB)')}
                                className="px-1.5 py-0.5 rounded border text-[13.5px] flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)]"
                                style={{
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--accent-ink)',
                                }}
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>
                        {figuraAssets.length === 0 ? (
                          <div className="text-[13.5px] text-[var(--text-muted)] pl-5">
                            {pick(
                              'Imagens inline são extraídas automaticamente no .ZIP.',
                              'Inline images are auto-extracted into the .ZIP.'
                            )}
                          </div>
                        ) : (
                          <ul className="space-y-1 pl-4">
                            {figuraAssets.map((asset) => (
                              <li
                                key={asset.id}
                                className="flex items-center justify-between gap-1.5 text-[14px] rounded px-1.5 py-1 border"
                                style={{
                                  backgroundColor: 'var(--bg-elevated)',
                                  borderColor: 'var(--border-hairline)',
                                }}
                              >
                                <span
                                  className="truncate font-mono text-[var(--text-ink)]"
                                  title={asset.filename}
                                >
                                  {asset.filename}
                                </span>
                                <span className="flex items-center gap-1 shrink-0 text-[13px] text-[var(--text-muted)]">
                                  <span>{formatAssetSize(asset.sizeBytes)}</span>
                                  {onRemoveWorkspaceAsset && (
                                    <button
                                      type="button"
                                      onClick={() => onRemoveWorkspaceAsset(asset.id)}
                                      aria-label={pick(`Remover ${asset.filename}`, `Remove ${asset.filename}`)}
                                      className="p-0.5 rounded cursor-pointer hover:text-red-500"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div
                        className="border-t pt-2 space-y-1"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 text-[14.5px] font-medium text-[var(--text-ink)]">
                            <Paperclip className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
                            <span className="font-mono">anexos/</span>
                            <span className="text-[13.5px] text-[var(--text-muted)]">
                              ({anexoAssets.length}
                              {totalStructuredAnexos > 0 ? ` + ${totalStructuredAnexos}` : ''})
                            </span>
                          </div>
                          {onAddWorkspaceAsset && (
                            <>
                              <input
                                ref={anexosInputRef}
                                type="file"
                                accept=".pdf,.doc,.docx,.txt,.md,.csv,.json,image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) onAddWorkspaceAsset('anexos', f);
                                  e.target.value = '';
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => anexosInputRef.current?.click()}
                                aria-label={pick('Adicionar ficheiro à pasta anexos/', 'Add file to anexos/')}
                                title={pick('Adicionar anexo (máx. 2 MB)', 'Add annex (max 2 MB)')}
                                className="px-1.5 py-0.5 rounded border text-[13.5px] flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)]"
                                style={{
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--accent-ink)',
                                }}
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>
                        {totalStructuredAnexos > 0 && (
                          <div className="text-[13.5px] text-[var(--text-muted)] pl-5">
                            {pick(
                              `${structuredAppendicesCount} apêndice(s) e ${structuredAnnexesCount} anexo(s) estruturados incluídos no .ZIP.`,
                              `${structuredAppendicesCount} structured appendix(es) and ${structuredAnnexesCount} annex(es) included in .ZIP.`
                            )}
                          </div>
                        )}
                        {anexoAssets.length === 0 ? (
                          <div className="text-[13.5px] text-[var(--text-muted)] pl-5">
                            {pick(
                              'Nenhum ficheiro anexado ainda.',
                              'No attached files yet.'
                            )}
                          </div>
                        ) : (
                          <ul className="space-y-1 pl-4">
                            {anexoAssets.map((asset) => (
                              <li
                                key={asset.id}
                                className="flex items-center justify-between gap-1.5 text-[14px] rounded px-1.5 py-1 border"
                                style={{
                                  backgroundColor: 'var(--bg-elevated)',
                                  borderColor: 'var(--border-hairline)',
                                }}
                              >
                                <span
                                  className="truncate font-mono text-[var(--text-ink)]"
                                  title={asset.filename}
                                >
                                  {asset.filename}
                                </span>
                                <span className="flex items-center gap-1 shrink-0 text-[13px] text-[var(--text-muted)]">
                                  <span>{formatAssetSize(asset.sizeBytes)}</span>
                                  {onRemoveWorkspaceAsset && (
                                    <button
                                      type="button"
                                      onClick={() => onRemoveWorkspaceAsset(asset.id)}
                                      aria-label={pick(`Remover ${asset.filename}`, `Remove ${asset.filename}`)}
                                      className="p-0.5 rounded cursor-pointer hover:text-red-500"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
