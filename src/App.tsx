import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type ContextMenuState, EditorContextMenu } from './components/EditorContextMenu';
import { EditorWorkspace } from './components/EditorWorkspace';
import { FormatToolbar } from './components/FormatToolbar';
import { LeftSidebar } from './components/LeftSidebar';
import {
  ConfirmModal,
  HistoryModal,
  InsertItemModal,
  MetadataModal,
  SimplePromptModal,
} from './components/Modals';
import {
  type AssistantTab,
  type PlanningSubTab,
  type ReferenceSubTab,
  RightAssistant,
} from './components/RightAssistant';
import { StatusBar } from './components/StatusBar';
import { type MenuAction, TopBar } from './components/TopBar';
import {
  ARTICLE_TEMPLATES,
  DEFAULT_META,
  INITIAL_SAMPLE_HTML,
  WORD_SYNONYMS,
} from './data/editorialData';
import type {
  DocumentMeta,
  InsertItemKind,
  OutlineNode,
  OutlineTargetKind,
  SchemeId,
  StoredFileEntry,
  ThemeMode,
  TwentyQTargetId,
  VersionSnapshot,
  ViewMode,
  WritingAnalysisReport,
  WritingStyleId,
} from './types/editor';
import {
  buildFilename,
  buildFullMarkdownDocument,
  domToMarkdown,
  markdownToHtml,
  parseDocumentStats,
  parseFrontMatter,
} from './utils/markdown';
import {
  applyFocusModeClasses,
  applyIndentation,
  changeHeadingLevelDOM,
  countOccurrencesInRoot,
  extractOutlineFromRoot,
  getHeadingLevel,
  insertNodeFromPlanDOM,
  moveBlockDOM,
  moveSectionDOM,
  removeNodeFromDOM,
  replaceAllInTextNodes,
} from './utils/outline';
import {
  type AutosaveDraft,
  clearDraftStorage,
  deleteFsFile,
  deleteLocalFile,
  isFsAccessSupported,
  listFsMarkdownRecursive,
  listLocalFiles,
  loadDraftFromStorage,
  loadPreferences,
  loadRootHandle,
  loadVersionHistory,
  pushVersionSnapshot,
  saveDraftToStorage,
  saveLocalFile,
  saveNumberedPreference,
  savePanelWidth,
  saveRootHandle,
  saveThemePreference,
  seedInitialLibraryIfEmpty,
  verifyDirPermission,
  writeFsFile,
} from './utils/storage';
import {
  analyzeDissertation,
  analyzeParagraphContext,
  buildSchemeDraftHtml,
} from './utils/writingAssistant';

export default function App() {
  const initialPrefs = useMemo(() => loadPreferences(), []);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const lastRangeRef = useRef<Range | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);

  const [meta, setMeta] = useState<DocumentMeta>(() => DEFAULT_META());
  const [dirty, setDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'unsaved' | 'saved' | 'draft'>('saved');
  const [currentFile, setCurrentFile] = useState<StoredFileEntry | null>(null);
  const [rootHandle, setRootHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [files, setFiles] = useState<StoredFileEntry[]>([]);
  const [filterCat, setFilterCat] = useState('Todas');

  const [view, setView] = useState<ViewMode>('editor');
  const [theme, setTheme] = useState<ThemeMode>(initialPrefs.theme);
  const [focusMode, setFocusMode] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [numberedSections, setNumberedSections] = useState(initialPrefs.numbered);

  const [leftW, setLeftW] = useState(initialPrefs.leftW);
  const [rightW, setRightW] = useState(initialPrefs.rightW);
  const [leftOpen, setLeftOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [rightOpen, setRightOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1180 : true
  );

  const [outline, setOutline] = useState<OutlineNode[]>([]);
  const [selectedNodeIndex, setSelectedNodeIndex] = useState<number | null>(null);
  const [markdownOutput, setMarkdownOutput] = useState('');
  const [stats, setStats] = useState({ words: 0, chars: 0, readingMinutes: 0 });
  const [analysis, setAnalysis] = useState<WritingAnalysisReport>(() =>
    analyzeDissertation({ metaTitle: '', headingTitle: '', paragraphs: [] })
  );

  const [activeBlockTag, setActiveBlockTag] = useState('P');
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    inlineCode: false,
  });
  const [activeStyleId, setActiveStyleId] = useState<WritingStyleId>('esquema-1');
  const [assistantTab, setAssistantTab] = useState<AssistantTab>('live');
  const [planningSubTab, setPlanningSubTab] = useState<PlanningSubTab>('ideias');
  const [referenceSubTab, setReferenceSubTab] = useState<ReferenceSubTab>('conectivos');
  const [paragraphCtx, setParagraphCtx] = useState({
    blockTag: 'P',
    paragraphIndex: 0,
    totalParagraphs: 1,
    precedingHeading: '',
    paragraphText: '',
    textBeforeCursor: '',
  });

  const [srOpen, setSrOpen] = useState(false);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [metaRequireTitle, setMetaRequireTitle] = useState(false);
  const [insertItemOpen, setInsertItemOpen] = useState(false);
  const [deleteConfirmNode, setDeleteConfirmNode] = useState<OutlineNode | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<VersionSnapshot[]>(() => loadVersionHistory());
  const [promptModal, setPromptModal] = useState<{
    mode: 'table' | 'code' | 'link' | 'image' | 'rename';
    fileTarget?: StoredFileEntry;
  } | null>(null);

  const [pendingDraft, setPendingDraft] = useState<AutosaveDraft | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fsSupported = useMemo(() => isFsAccessSupported(), []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  // Theme application on <html>
  useEffect(() => {
    saveThemePreference(theme);
    const apply = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = theme === 'dark' || (theme === 'auto' && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
    };
    apply();
    if (theme === 'auto' && typeof window !== 'undefined') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [theme]);

  // Zen mode class on <body>
  useEffect(() => {
    document.body.classList.toggle('zen', zenMode);
    return () => document.body.classList.remove('zen');
  }, [zenMode]);

  // Auto-collapse side drawers when viewport narrows below lg breakpoint
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const onNarrow = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) {
        setLeftOpen(false);
        setRightOpen(false);
      }
    };
    onNarrow(mq);
    mq.addEventListener('change', onNarrow);
    return () => mq.removeEventListener('change', onNarrow);
  }, []);

  // Sync outline, Markdown, stats, and local Writing Assistant analysis from editor DOM
  const syncFromEditor = useCallback(
    (activeMeta: DocumentMeta = meta) => {
      const root = editorRef.current;
      if (!root) return;

      applyIndentation(root);
      const nextOutline = extractOutlineFromRoot(root);
      setOutline(nextOutline);

      const bodyMd = domToMarkdown(root);
      setMarkdownOutput(buildFullMarkdownDocument(activeMeta, bodyMd));

      const plainText = root.innerText || root.textContent || '';
      setStats(parseDocumentStats(plainText));

      const h1El = root.querySelector('h1');
      const headingTitle = (h1El?.textContent || '').trim();
      const paragraphs = Array.from(root.querySelectorAll('p, blockquote'))
        .map((el) => (el.textContent || '').trim())
        .filter(Boolean);

      setAnalysis(
        analyzeDissertation({
          metaTitle: activeMeta.title,
          headingTitle,
          paragraphs,
        })
      );

      // Keep paragraph coach synced when document loads or edits occur
      setParagraphCtx((prev) => {
        const sel = window.getSelection();
        const cursorInsideEditor = !!(sel && sel.anchorNode && root.contains(sel.anchorNode));
        if (cursorInsideEditor && prev.paragraphText) {
          return {
            ...prev,
            totalParagraphs: Math.max(1, paragraphs.length),
          };
        }
        return {
          blockTag: paragraphs[0] ? 'P' : headingTitle ? 'H1' : 'P',
          paragraphIndex: 0,
          totalParagraphs: Math.max(1, paragraphs.length),
          precedingHeading: headingTitle,
          paragraphText: paragraphs[0] || headingTitle || '',
          textBeforeCursor: paragraphs[0] || headingTitle || '',
        };
      });
    },
    [meta]
  );

  const loadIntoEditor = useCallback(
    (html: string, activeMeta: DocumentMeta) => {
      const root = editorRef.current;
      if (!root) return;
      root.innerHTML = html || '<p><br></p>';
      applyIndentation(root);
      applyFocusModeClasses(root, focusMode, null);
      syncFromEditor(activeMeta);
    },
    [focusMode, syncFromEditor]
  );

  // Initialize library, FS handle, initial sample, and check autosave draft
  useEffect(() => {
    let active = true;
    (async () => {
      const seeded = await seedInitialLibraryIfEmpty();
      const savedHandle = await loadRootHandle();
      let loadedFiles = seeded;

      if (savedHandle && (await verifyDirPermission(savedHandle, false))) {
        if (active) setRootHandle(savedHandle);
        try {
          const fsFiles = await listFsMarkdownRecursive(savedHandle);
          loadedFiles = fsFiles;
        } catch {
          // fallback to seeded local
        }
      }

      if (!active) return;
      setFiles(loadedFiles);

      const firstMeta = DEFAULT_META();
      setMeta(firstMeta);
      if (loadedFiles[0]) {
        setCurrentFile(loadedFiles[0]);
      }
      loadIntoEditor(INITIAL_SAMPLE_HTML, firstMeta);

      const draft = loadDraftFromStorage();
      if (draft && draft.html && draft.html !== INITIAL_SAMPLE_HTML) {
        setPendingDraft(draft);
      }
    })();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh focus mode when toggled
  useEffect(() => {
    const root = editorRef.current;
    if (!root) return;
    const sel = window.getSelection();
    applyFocusModeClasses(root, focusMode, sel?.anchorNode || null);
  }, [focusMode]);

  const updateCursorContext = useCallback(() => {
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || sel.rangeCount === 0) return;

    const anchor = sel.anchorNode;
    if (anchor && root.contains(anchor)) {
      const range = sel.getRangeAt(0).cloneRange();
      lastRangeRef.current = range;

      // Determine active top-level block inside editor root
      let cur: Node | null = anchor;
      while (cur && cur.parentElement !== root) {
        cur = cur.parentElement;
      }
      let blockTag = 'P';
      let idx = -1;
      if (cur && cur.nodeType === 1) {
        const tag = (cur as HTMLElement).tagName.toUpperCase();
        blockTag = /^H[1-6]$/.test(tag) ? tag : 'P';
        setActiveBlockTag(blockTag);
        idx = Array.from(root.children).indexOf(cur as HTMLElement);
        if (idx >= 0) setSelectedNodeIndex(idx);
      }

      // Check whether cursor is inside inline <code> (not inside <pre>)
      let codeCheck: Node | null = anchor;
      let isInlineCode = false;
      while (codeCheck && codeCheck !== root) {
        if (codeCheck.nodeType === 1) {
          const t = (codeCheck as HTMLElement).tagName.toUpperCase();
          if (t === 'PRE') break;
          if (t === 'CODE') {
            isInlineCode = true;
            break;
          }
        }
        codeCheck = codeCheck.parentNode;
      }

      try {
        setActiveFormats({
          bold: document.queryCommandState('bold'),
          italic: document.queryCommandState('italic'),
          underline: document.queryCommandState('underline'),
          strikeThrough: document.queryCommandState('strikeThrough'),
          inlineCode: isInlineCode,
        });
      } catch {
        // ignore queryCommandState edge cases
      }

      // Update live paragraph coach context
      if (cur && cur.nodeType === 1) {
        const children = Array.from(root.children);
        const curEl = cur as HTMLElement;
        let precedingHeading = '';
        for (let i = idx - 1; i >= 0; i--) {
          if (getHeadingLevel(children[i].tagName) !== null) {
            precedingHeading = (children[i].textContent || '').trim();
            break;
          }
        }

        const nonEmptyParas = Array.from(root.querySelectorAll('p, blockquote')).filter(
          (el) => (el.textContent || '').trim().length > 0
        );
        let pIdx = nonEmptyParas.indexOf(curEl);
        if (pIdx === -1) {
          // Empty paragraph or heading: count how many non-empty paragraphs precede curEl
          let countBefore = 0;
          for (const pEl of nonEmptyParas) {
            if (curEl.compareDocumentPosition(pEl) & Node.DOCUMENT_POSITION_PRECEDING) {
              countBefore++;
            }
          }
          pIdx = countBefore;
        }

        let textBeforeCursor = '';
        try {
          const pre = document.createRange();
          pre.selectNodeContents(curEl);
          pre.setEnd(range.startContainer, range.startOffset);
          textBeforeCursor = pre.toString();
        } catch {
          textBeforeCursor = (curEl.textContent || '').trim();
        }

        setParagraphCtx({
          blockTag,
          paragraphIndex: Math.max(0, pIdx),
          totalParagraphs: Math.max(1, nonEmptyParas.length, pIdx + 1),
          precedingHeading,
          paragraphText: (curEl.textContent || '').trim(),
          textBeforeCursor,
        });
      }

      if (focusMode) {
        applyFocusModeClasses(root, true, anchor);
      }
    }
  }, [focusMode]);

  // Track selectionchange for toolbar state, cursor saving, live coach, and Focus Mode
  useEffect(() => {
    document.addEventListener('selectionchange', updateCursorContext);
    return () => document.removeEventListener('selectionchange', updateCursorContext);
  }, [updateCursorContext]);

  const scheduleAutosave = useCallback(
    (activeMeta: DocumentMeta) => {
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      autosaveTimerRef.current = window.setTimeout(() => {
        const root = editorRef.current;
        if (!root) return;
        saveDraftToStorage({
          meta: activeMeta,
          html: root.innerHTML,
          filename: buildFilename(activeMeta),
          updatedAt: Date.now(),
        });
        setSaveStatus((prev) => (prev === 'saved' ? 'saved' : 'draft'));
      }, 1500);
    },
    []
  );

  const handleEditorInput = useCallback(() => {
    setDirty(true);
    setSaveStatus('draft');
    syncFromEditor(meta);
    scheduleAutosave(meta);
  }, [meta, scheduleAutosave, syncFromEditor]);

  const restoreSavedSelection = () => {
    const root = editorRef.current;
    if (!root) return;
    root.focus();
    const sel = window.getSelection();
    if (sel && lastRangeRef.current && root.contains(lastRangeRef.current.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(lastRangeRef.current);
    }
  };

  const execEditorCmd = useCallback(
    (cmd: string, value?: string) => {
      restoreSavedSelection();
      if (cmd === 'formatBlock' && value) {
        document.execCommand('formatBlock', false, `<${value}>`);
      } else {
        document.execCommand(cmd, false, value);
      }
      handleEditorInput();
    },
    [handleEditorInput]
  );

  const insertHtmlAtCursor = useCallback(
    (html: string) => {
      restoreSavedSelection();
      document.execCommand('insertHTML', false, html);
      handleEditorInput();
    },
    [handleEditorInput]
  );

  const insertTaskList = useCallback(() => {
    insertHtmlAtCursor(
      '<ul class="task-list"><li><input type="checkbox" /><span>Tarefa pendente</span></li><li><input type="checkbox" /><span>Segunda tarefa</span></li></ul><p><br></p>'
    );
  }, [insertHtmlAtCursor]);

  const handleToggleInlineCode = useCallback(() => {
    restoreSavedSelection();
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || sel.rangeCount === 0) return;

    const range = sel.getRangeAt(0);
    let node: Node | null = range.commonAncestorContainer;
    let existingCode: HTMLElement | null = null;
    while (node && node !== root) {
      if (node.nodeType === 1) {
        const tag = (node as HTMLElement).tagName.toUpperCase();
        if (tag === 'PRE') break;
        if (tag === 'CODE') {
          existingCode = node as HTMLElement;
          break;
        }
      }
      node = node.parentNode;
    }

    if (existingCode && existingCode.parentNode) {
      const textNode = document.createTextNode(existingCode.textContent || '');
      existingCode.parentNode.replaceChild(textNode, existingCode);
      const nextRange = document.createRange();
      nextRange.selectNodeContents(textNode);
      nextRange.collapse(false);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    } else if (!range.collapsed) {
      const text = range.toString();
      const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      document.execCommand('insertHTML', false, `<code>${esc}</code>`);
    } else {
      document.execCommand('insertHTML', false, '<code>código</code>&nbsp;');
    }
    handleEditorInput();
  }, [handleEditorInput]);

  const handleIndent = useCallback(() => {
    restoreSavedSelection();
    const root = editorRef.current;
    const sel = window.getSelection();
    if (root && sel && sel.rangeCount > 0) {
      let cur: Node | null = sel.anchorNode;
      let inList = false;
      while (cur && cur.parentElement !== root) {
        if (cur.nodeType === 1 && ['UL', 'OL'].includes((cur as HTMLElement).tagName)) {
          inList = true;
        }
        cur = cur.parentElement;
      }
      if (!inList && cur && cur.nodeType === 1 && getHeadingLevel((cur as HTMLElement).tagName) !== null) {
        const idx = Array.from(root.children).indexOf(cur as HTMLElement);
        if (idx >= 0 && changeHeadingLevelDOM(root, idx, 1)) {
          handleEditorInput();
          return;
        }
      }
    }
    document.execCommand('indent', false);
    handleEditorInput();
  }, [handleEditorInput]);

  const handleOutdent = useCallback(() => {
    restoreSavedSelection();
    const root = editorRef.current;
    const sel = window.getSelection();
    if (root && sel && sel.rangeCount > 0) {
      let cur: Node | null = sel.anchorNode;
      let inList = false;
      while (cur && cur.parentElement !== root) {
        if (cur.nodeType === 1 && ['UL', 'OL'].includes((cur as HTMLElement).tagName)) {
          inList = true;
        }
        cur = cur.parentElement;
      }
      if (!inList && cur && cur.nodeType === 1 && getHeadingLevel((cur as HTMLElement).tagName) !== null) {
        const idx = Array.from(root.children).indexOf(cur as HTMLElement);
        if (idx >= 0 && changeHeadingLevelDOM(root, idx, -1)) {
          handleEditorInput();
          return;
        }
      }
    }
    document.execCommand('outdent', false);
    handleEditorInput();
  }, [handleEditorInput]);

  const refreshFileList = useCallback(
    async (handle: FileSystemDirectoryHandle | null = rootHandle) => {
      if (handle) {
        try {
          const fsFiles = await listFsMarkdownRecursive(handle);
          setFiles(fsFiles);
          return;
        } catch {
          // fallback
        }
      }
      const local = await listLocalFiles();
      setFiles(local);
    },
    [rootHandle]
  );

  const newDoc = useCallback(() => {
    const freshMeta: DocumentMeta = {
      ...DEFAULT_META(),
      title: '',
      subtitle: '',
      tags: [],
    };
    setMeta(freshMeta);
    setCurrentFile(null);
    setDirty(false);
    setSaveStatus('unsaved');
    loadIntoEditor('<h1>Novo artigo</h1><p>Comece aqui a sua redação...</p>', freshMeta);
  }, [loadIntoEditor]);

  const performSave = useCallback(
    async (metaToSave: DocumentMeta) => {
      const root = editorRef.current;
      if (!root) return;

      if (!metaToSave.title.trim()) {
        setMetaRequireTitle(true);
        setMetaModalOpen(true);
        return;
      }

      const bodyMd = domToMarkdown(root);
      const fullMd = buildFullMarkdownDocument(metaToSave, bodyMd);
      const filename = buildFilename(metaToSave);
      const now = Date.now();
      const createdAt = currentFile?.createdAt ?? currentFile?.updatedAt ?? now;

      if (rootHandle && (await verifyDirPermission(rootHandle, true))) {
        const targetPath = currentFile?.source === 'fs' ? currentFile.path : filename;
        await writeFsFile(rootHandle, targetPath, fullMd);
        const entry: StoredFileEntry = {
          id: `fs:${targetPath}`,
          name: filename,
          path: targetPath,
          category: metaToSave.category || 'Geral',
          title: metaToSave.title,
          createdAt,
          updatedAt: now,
          content: fullMd,
          source: 'fs',
        };
        setCurrentFile(entry);
        await refreshFileList(rootHandle);
      } else {
        const id = currentFile?.source === 'local' ? currentFile.id : `local-${now}`;
        const entry: StoredFileEntry = {
          id,
          name: filename,
          path: filename,
          category: metaToSave.category || 'Geral',
          title: metaToSave.title,
          createdAt,
          updatedAt: now,
          content: fullMd,
          source: 'local',
        };
        await saveLocalFile(entry);
        setCurrentFile(entry);
        await refreshFileList(null);
      }

      const updatedHistory = pushVersionSnapshot({
        timestamp: now,
        title: metaToSave.title,
        filename,
        markdown: fullMd,
      });
      setVersions(updatedHistory);
      clearDraftStorage();
      setDirty(false);
      setSaveStatus('saved');
      setMarkdownOutput(fullMd);
      showToast(`Guardado: ${filename}`);
    },
    [currentFile, refreshFileList, rootHandle, showToast]
  );

  const downloadCurrentMarkdown = useCallback(() => {
    const root = editorRef.current;
    if (!root) return;
    const bodyMd = domToMarkdown(root);
    const fullMd = buildFullMarkdownDocument(meta, bodyMd);
    const filename = buildFilename(meta);
    const blob = new Blob([fullMd], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Transferido: ${filename}`);
  }, [meta, showToast]);

  const handlePickCentralFolder = useCallback(async () => {
    if (!fsSupported) {
      showToast('Este navegador utiliza a biblioteca local integrada (IndexedDB).');
      return;
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const handle: FileSystemDirectoryHandle = await (window as any).showDirectoryPicker({
        mode: 'readwrite',
      });
      await saveRootHandle(handle);
      setRootHandle(handle);
      await refreshFileList(handle);
      showToast(`Pasta central ligada: ${handle.name}`);
    } catch {
      // user cancelled or blocked in iframe
    }
  }, [fsSupported, refreshFileList, showToast]);

  const loadMarkdownDocument = useCallback(
    (rawContent: string, fileEntry: StoredFileEntry | null) => {
      const { meta: parsedMeta, body } = parseFrontMatter(rawContent, DEFAULT_META());
      const html = markdownToHtml(body);
      setMeta(parsedMeta);
      setCurrentFile(fileEntry);
      setDirty(false);
      setSaveStatus('saved');
      loadIntoEditor(html, parsedMeta);
    },
    [loadIntoEditor]
  );

  const handleImportFiles = useCallback(
    async (fileList: FileList) => {
      const arr = Array.from(fileList).filter((f) => /\.(md|markdown|txt)$/i.test(f.name));
      if (arr.length === 0) return;

      let lastImported: StoredFileEntry | null = null;
      for (const f of arr) {
        const content = await f.text();
        const { meta: parsedMeta } = parseFrontMatter(content, DEFAULT_META());
        const now = Date.now();
        const entry: StoredFileEntry = {
          id: `local-${now}-${Math.random().toString(36).slice(2, 6)}`,
          name: f.name,
          path: f.name,
          category: parsedMeta.category || 'Geral',
          title: parsedMeta.title || f.name.replace(/\.md$/i, ''),
          createdAt: f.lastModified || now,
          updatedAt: now,
          content,
          source: 'local',
        };
        await saveLocalFile(entry);
        lastImported = entry;
      }

      await refreshFileList();
      if (lastImported) {
        loadMarkdownDocument(lastImported.content, lastImported);
        showToast(`Importado: ${lastImported.name}`);
      }
    },
    [loadMarkdownDocument, refreshFileList, showToast]
  );

  const handleDuplicateFile = async (file: StoredFileEntry) => {
    const copyName = file.name.replace(/\.md$/i, '-copia.md');
    const now = Date.now();
    const copyEntry: StoredFileEntry = {
      ...file,
      id: `local-${now}`,
      name: copyName,
      path: copyName,
      title: `${file.title} (Cópia)`,
      createdAt: now,
      updatedAt: now,
      source: rootHandle ? 'fs' : 'local',
    };
    if (rootHandle && (await verifyDirPermission(rootHandle, true))) {
      await writeFsFile(rootHandle, copyEntry.path, copyEntry.content);
    } else {
      await saveLocalFile(copyEntry);
    }
    await refreshFileList();
    showToast(`Duplicado: ${copyName}`);
  };

  const handleDeleteFile = async (file: StoredFileEntry) => {
    if (file.source === 'fs' && rootHandle) {
      await deleteFsFile(rootHandle, file.path);
    } else {
      await deleteLocalFile(file.id);
    }
    if (currentFile?.id === file.id) {
      setCurrentFile(null);
    }
    await refreshFileList();
    showToast(`Apagado: ${file.name}`);
  };

  const handleRenameSubmit = async (file: StoredFileEntry, rawNewName: string) => {
    const cleanName = rawNewName.trim().endsWith('.md')
      ? rawNewName.trim()
      : `${rawNewName.trim()}.md`;
    if (file.source === 'fs' && rootHandle) {
      await writeFsFile(rootHandle, cleanName, file.content);
      if (file.path !== cleanName) {
        await deleteFsFile(rootHandle, file.path);
      }
    } else {
      await saveLocalFile({
        ...file,
        name: cleanName,
        path: cleanName,
        createdAt: file.createdAt ?? file.updatedAt,
        updatedAt: Date.now(),
      });
    }
    await refreshFileList();
    showToast(`Renomeado para ${cleanName}`);
  };

  // Outline operations
  const handleSelectOutlineNode = (node: OutlineNode) => {
    const root = editorRef.current;
    if (!root) return;
    const target = root.children[node.indexInParent] as HTMLElement | undefined;
    if (!target) return;
    setSelectedNodeIndex(node.indexInParent);
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(true);
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
      lastRangeRef.current = range.cloneRange();
    }
    if (focusMode) {
      applyFocusModeClasses(root, true, target);
    }
  };

  const handleMoveSection = (indexInParent: number, dir: 'up' | 'down') => {
    const root = editorRef.current;
    if (!root) return;
    if (moveSectionDOM(root, indexInParent, dir)) {
      handleEditorInput();
    }
  };

  const handleMoveBlock = (indexInParent: number, dir: 'up' | 'down') => {
    const root = editorRef.current;
    if (!root) return;
    if (moveBlockDOM(root, indexInParent, dir)) {
      handleEditorInput();
    }
  };

  const handleChangeHeadingLevel = (indexInParent: number, delta: -1 | 1) => {
    const root = editorRef.current;
    if (!root) return;
    if (changeHeadingLevelDOM(root, indexInParent, delta)) {
      handleEditorInput();
    }
  };

  const handleInsertOutlineItem = (kind: InsertItemKind, text: string) => {
    const root = editorRef.current;
    if (!root) return;

    const newEl = insertNodeFromPlanDOM(root, selectedNodeIndex, kind, text);
    if (!newEl) {
      setInsertItemOpen(false);
      return;
    }

    const newIdx = Array.from(root.children).indexOf(newEl);
    if (newIdx >= 0) {
      setSelectedNodeIndex(newIdx);
    }

    setInsertItemOpen(false);
    handleEditorInput();
    newEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleConfirmDeleteOutline = (includeSectionChildren: boolean) => {
    const root = editorRef.current;
    if (!root || !deleteConfirmNode) return;
    if (removeNodeFromDOM(root, deleteConfirmNode.indexInParent, includeSectionChildren)) {
      setSelectedNodeIndex(null);
      handleEditorInput();
      showToast(
        includeSectionChildren
          ? `Secção "${deleteConfirmNode.text}" eliminada`
          : 'Elemento eliminado da estrutura'
      );
    }
    setDeleteConfirmNode(null);
  };

  // Assistant operations
  const handleJumpToParagraph = (paragraphIndex: number) => {
    const root = editorRef.current;
    if (!root) return;
    const paras = Array.from(root.querySelectorAll('p, blockquote')).filter(
      (el) => (el.textContent || '').trim().length > 0
    );
    const target = paras[paragraphIndex] as HTMLElement | undefined;
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(false);
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
  };

  const handleApplyQuickFix = (find: string, replace: string) => {
    const root = editorRef.current;
    if (!root) return;
    const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(`\\b${escaped}\\b`, 'i');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node = walker.nextNode();
    let replaced = false;
    while (node) {
      const val = node.nodeValue || '';
      if (rx.test(val)) {
        node.nodeValue = val.replace(rx, (matched) => {
          // Preserve initial uppercase if matched started uppercase
          if (matched[0] === matched[0].toUpperCase() && matched[0] !== matched[0].toLowerCase()) {
            return replace.charAt(0).toUpperCase() + replace.slice(1);
          }
          return replace;
        });
        replaced = true;
        break;
      }
      node = walker.nextNode();
    }
    if (replaced) {
      handleEditorInput();
      showToast(`Corrigido: "${find}" → "${replace}"`);
    }
  };

  const handleApplySchemeHtml = (title: string, html: string) => {
    const updatedMeta: DocumentMeta = {
      ...meta,
      title: title || meta.title,
      category: 'Dissertação',
    };
    setMeta(updatedMeta);
    setDirty(true);
    setSaveStatus('draft');
    loadIntoEditor(html, updatedMeta);
    scheduleAutosave(updatedMeta);
    showToast('Rascunho estruturado inserido no editor');
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = ARTICLE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const updatedMeta: DocumentMeta = {
      ...meta,
      category: tpl.category,
    };
    setMeta(updatedMeta);
    setDirty(true);
    setSaveStatus('draft');
    loadIntoEditor(tpl.html, updatedMeta);
    scheduleAutosave(updatedMeta);
    showToast(`Modelo aplicado: ${tpl.name}`);
  };

  const handleApplyTwentyQTarget = (targetId: TwentyQTargetId, mode: 'style' | 'draft') => {
    const schemeId = targetId as SchemeId;
    setActiveStyleId(schemeId);
    if (mode === 'draft') {
      const { title, html } = buildSchemeDraftHtml(schemeId, { title: meta.title || '' });
      handleApplySchemeHtml(title, html);
    } else {
      setAssistantTab('live');
      showToast('Estilo orientador ativado no guia ao vivo');
    }
  };

  const handleEditorContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const root = editorRef.current;
    if (!root) return;

    const sel = window.getSelection();
    if (sel) {
      if (sel.isCollapsed && typeof document.caretRangeFromPoint === 'function') {
        const caretRange = document.caretRangeFromPoint(e.clientX, e.clientY);
        if (caretRange && root.contains(caretRange.startContainer)) {
          sel.removeAllRanges();
          sel.addRange(caretRange);
          lastRangeRef.current = caretRange.cloneRange();
        }
      } else if (sel.rangeCount > 0 && root.contains(sel.anchorNode)) {
        lastRangeRef.current = sel.getRangeAt(0).cloneRange();
      }
    }
    updateCursorContext();

    // Extract word under cursor or selection for Synonym lookup
    let word = '';
    if (sel && sel.rangeCount > 0) {
      const r = sel.getRangeAt(0);
      if (!r.collapsed) {
        const rawSel = r.toString().trim();
        if (/^[a-zà-úç-]+$/i.test(rawSel)) word = rawSel;
      } else if (r.startContainer.nodeType === 3) {
        const text = r.startContainer.textContent || '';
        const off = r.startOffset;
        const leftPart = text.slice(0, off).match(/[a-zà-úç]+$/i)?.[0] || '';
        const rightPart = text.slice(off).match(/^[a-zà-úç]+/i)?.[0] || '';
        word = `${leftPart}${rightPart}`;
      }
    }

    const normWord = word
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const synonyms =
      WORD_SYNONYMS[word.toLowerCase()] || WORD_SYNONYMS[normWord] || [];

    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      hasSelection: !!(sel && !sel.isCollapsed),
      wordAtCursor: word,
      synonyms,
      activeTag: activeBlockTag,
    });
  };

  const handleReplaceContextWord = (originalWord: string, synonym: string) => {
    restoreSavedSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);

    const matchCase = (src: string, rep: string) =>
      src[0] === src[0].toUpperCase() && src[0] !== src[0].toLowerCase()
        ? rep.charAt(0).toUpperCase() + rep.slice(1)
        : rep;

    if (!range.collapsed) {
      document.execCommand('insertText', false, matchCase(originalWord, synonym));
      handleEditorInput();
      return;
    }

    if (range.startContainer.nodeType === 3) {
      const textNode = range.startContainer as Text;
      const text = textNode.nodeValue || '';
      const off = range.startOffset;
      const start = off - (text.slice(0, off).match(/[a-zà-úç]+$/i)?.[0]?.length || 0);
      const end = off + (text.slice(off).match(/^[a-zà-úç]+/i)?.[0]?.length || 0);
      const found = text.slice(start, end);
      if (found) {
        const rep = matchCase(found, synonym);
        textNode.nodeValue = `${text.slice(0, start)}${rep}${text.slice(end)}`;
        const nextR = document.createRange();
        nextR.setStart(textNode, start + rep.length);
        nextR.collapse(true);
        sel.removeAllRanges();
        sel.addRange(nextR);
        handleEditorInput();
        showToast(`Substituído "${found}" por "${rep}"`);
      }
    }
  };

  // Menu action dispatcher
  const handleMenuAction = (action: MenuAction) => {
    if (action.startsWith('template:')) {
      handleApplyTemplate(action.replace('template:', ''));
      return;
    }

    switch (action) {
      case 'new':
        newDoc();
        break;
      case 'open-folder':
        handlePickCentralFolder();
        break;
      case 'import-md':
        importInputRef.current?.click();
        break;
      case 'save':
        performSave(meta);
        break;
      case 'download-md':
        downloadCurrentMarkdown();
        break;
      case 'metadata':
        setMetaRequireTitle(false);
        setMetaModalOpen(true);
        break;
      case 'history':
        setVersions(loadVersionHistory());
        setHistoryOpen(true);
        break;
      case 'undo':
        execEditorCmd('undo');
        break;
      case 'redo':
        execEditorCmd('redo');
        break;
      case 'find':
        setSrOpen(true);
        break;
      case 'clear-format':
        execEditorCmd('removeFormat');
        break;
      case 'bold':
        execEditorCmd('bold');
        break;
      case 'italic':
        execEditorCmd('italic');
        break;
      case 'underline':
        execEditorCmd('underline');
        break;
      case 'strike':
        execEditorCmd('strikeThrough');
        break;
      case 'inline-code':
        handleToggleInlineCode();
        break;
      case 'h1':
        execEditorCmd('formatBlock', 'H1');
        break;
      case 'h2':
        execEditorCmd('formatBlock', 'H2');
        break;
      case 'h3':
        execEditorCmd('formatBlock', 'H3');
        break;
      case 'paragraph':
        execEditorCmd('formatBlock', 'P');
        break;
      case 'ul':
        execEditorCmd('insertUnorderedList');
        break;
      case 'ol':
        execEditorCmd('insertOrderedList');
        break;
      case 'task':
        insertTaskList();
        break;
      case 'indent':
        handleIndent();
        break;
      case 'outdent':
        handleOutdent();
        break;
      case 'quote':
        execEditorCmd('formatBlock', 'BLOCKQUOTE');
        break;
      case 'table':
        setPromptModal({ mode: 'table' });
        break;
      case 'code':
        setPromptModal({ mode: 'code' });
        break;
      case 'hr':
        execEditorCmd('insertHorizontalRule');
        break;
      case 'link':
        setPromptModal({ mode: 'link' });
        break;
      case 'view-editor':
        setView('editor');
        break;
      case 'view-preview':
        setView('preview');
        break;
      case 'view-split':
        setView('split');
        break;
      case 'toggle-left':
        setLeftOpen((v) => !v);
        break;
      case 'toggle-right':
        setRightOpen((v) => !v);
        break;
      case 'toggle-zen':
        setZenMode((v) => !v);
        break;
      case 'toggle-focus':
        setFocusMode((v) => !v);
        break;
      case 'theme-light':
        setTheme('light');
        break;
      case 'theme-dark':
        setTheme('dark');
        break;
      case 'theme-auto':
        setTheme('auto');
        break;
      case 'assistant-live':
        setRightOpen(true);
        setAssistantTab('live');
        break;
      case 'assistant-brainstorm':
        setRightOpen(true);
        setAssistantTab('planejar');
        setPlanningSubTab('ideias');
        break;
      case 'assistant-20q':
        setRightOpen(true);
        setAssistantTab('planejar');
        setPlanningSubTab('20q');
        break;
      case 'assistant-diag':
        setRightOpen(true);
        setAssistantTab('revisao');
        break;
      case 'assistant-schemes':
        setRightOpen(true);
        setAssistantTab('planejar');
        setPlanningSubTab('esquemas');
        break;
      case 'assistant-connectors':
        setRightOpen(true);
        setAssistantTab('referencia');
        setReferenceSubTab('conectivos');
        break;
      case 'assistant-tips':
        setRightOpen(true);
        setAssistantTab('referencia');
        setReferenceSubTab('guia');
        break;
    }
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === 'Escape') {
        if (srOpen) setSrOpen(false);
        if (zenMode) setZenMode(false);
        setMetaModalOpen(false);
        setInsertItemOpen(false);
        setDeleteConfirmNode(null);
        setContextMenu(null);
        setHistoryOpen(false);
        setPromptModal(null);
        return;
      }
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        performSave(meta);
      } else if (key === 'n') {
        e.preventDefault();
        newDoc();
      } else if (key === 'f') {
        e.preventDefault();
        setSrOpen(true);
      } else if (key === 'k') {
        e.preventDefault();
        setPromptModal({ mode: 'link' });
      } else if (key === 'b' && document.activeElement === editorRef.current) {
        e.preventDefault();
        execEditorCmd('bold');
      } else if (key === 'i' && document.activeElement === editorRef.current) {
        e.preventDefault();
        execEditorCmd('italic');
      } else if (key === 'u' && document.activeElement === editorRef.current) {
        e.preventDefault();
        execEditorCmd('underline');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [execEditorCmd, meta, newDoc, performSave, srOpen, zenMode]);

  // Panel drag resizers
  const startResize = (side: 'left' | 'right', startX: number) => {
    const initialW = side === 'left' ? leftW : rightW;
    let latestW = initialW;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      latestW =
        side === 'left'
          ? Math.min(440, Math.max(210, initialW + dx))
          : Math.min(520, Math.max(270, initialW - dx));
      if (side === 'left') setLeftW(latestW);
      else setRightW(latestW);
    };

    const onUp = () => {
      savePanelWidth(side, latestW);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const selectedOutlineContext = useMemo<{
    targetKind: OutlineTargetKind;
    selectedLevel: number | null;
    selectedLabel: string;
  }>(() => {
    if (selectedNodeIndex === null || !editorRef.current) {
      return { targetKind: 'root', selectedLevel: null, selectedLabel: 'Documento' };
    }
    const el = editorRef.current.children[selectedNodeIndex] as HTMLElement | undefined;
    if (!el) {
      return { targetKind: 'root', selectedLevel: null, selectedLabel: 'Documento' };
    }
    const lvl = getHeadingLevel(el.tagName);
    const label = (el.textContent || '').trim() || el.tagName;
    if (lvl !== null) {
      return { targetKind: 'heading', selectedLevel: lvl, selectedLabel: label };
    }
    return { targetKind: 'body', selectedLevel: null, selectedLabel: label };
  }, [selectedNodeIndex, outline]);

  const paragraphCoach = useMemo(
    () =>
      analyzeParagraphContext({
        ...paragraphCtx,
        metaTitle: meta.title,
        styleId: activeStyleId,
        docIssues: analysis.issues,
      }),
    [activeStyleId, analysis.issues, meta.title, paragraphCtx]
  );

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden">
      {/* Hidden file input for menu import */}
      <input
        ref={importInputRef}
        type="file"
        accept=".md,.markdown,.txt"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleImportFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <TopBar
        view={view}
        onViewChange={setView}
        theme={theme}
        onThemeChange={setTheme}
        focusMode={focusMode}
        onToggleFocus={() => setFocusMode((v) => !v)}
        zenMode={zenMode}
        onToggleZen={() => setZenMode((v) => !v)}
        leftOpen={leftOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        rightOpen={rightOpen}
        onToggleRight={() => setRightOpen((v) => !v)}
        onMenuAction={handleMenuAction}
        dirty={dirty}
      />

      <FormatToolbar
        activeBlockTag={activeBlockTag}
        activeFormats={activeFormats}
        onExecCmd={execEditorCmd}
        onToggleInlineCode={handleToggleInlineCode}
        onIndent={handleIndent}
        onOutdent={handleOutdent}
        onOpenInsertTable={() => setPromptModal({ mode: 'table' })}
        onOpenInsertCode={() => setPromptModal({ mode: 'code' })}
        onInsertTaskList={insertTaskList}
        onOpenInsertLink={() => setPromptModal({ mode: 'link' })}
        onOpenInsertImage={() => setPromptModal({ mode: 'image' })}
        onOpenSearch={() => setSrOpen((v) => !v)}
      />

      {/* Non-intrusive Autosave Draft Recovery Banner */}
      {pendingDraft && (
        <div
          className="zen-hide flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b text-xs shrink-0"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <span className="text-[var(--text-ink)]">
            Foi encontrado um rascunho automático guardado em{' '}
            {new Date(pendingDraft.updatedAt).toLocaleString('pt-PT')} ({pendingDraft.filename}).
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMeta(pendingDraft.meta);
                setDirty(true);
                setSaveStatus('draft');
                loadIntoEditor(pendingDraft.html, pendingDraft.meta);
                setPendingDraft(null);
                showToast('Rascunho recuperado');
              }}
              className="px-2.5 py-1 rounded font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
            >
              Recuperar rascunho
            </button>
            <button
              type="button"
              onClick={() => {
                clearDraftStorage();
                setPendingDraft(null);
              }}
              className="px-2.5 py-1 rounded border cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-ink)',
              }}
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      {/* Main 3-Pane Editorial Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {leftOpen && !zenMode && (
          <>
            <div className="h-full shrink-0 max-lg:fixed max-lg:left-0 max-lg:top-24 max-lg:bottom-8 max-lg:z-40 max-lg:shadow-2xl">
              <LeftSidebar
                width={leftW}
                outline={outline}
                selectedNodeIndex={selectedNodeIndex}
                onSelectRoot={() => setSelectedNodeIndex(null)}
                onSelectOutlineNode={handleSelectOutlineNode}
                onMoveSection={handleMoveSection}
                onMoveBlock={handleMoveBlock}
                onChangeHeadingLevel={handleChangeHeadingLevel}
                onDeleteOutlineNode={(node) => setDeleteConfirmNode(node)}
                onOpenInsertItem={() => setInsertItemOpen(true)}
                numberedSections={numberedSections}
                onToggleNumbered={(val) => {
                  setNumberedSections(val);
                  saveNumberedPreference(val);
                }}
                files={files}
                currentFileId={currentFile?.id || null}
                filterCat={filterCat}
                onFilterCatChange={setFilterCat}
                hasFolderConnected={!!rootHandle}
                folderName={rootHandle?.name || null}
                fsSupported={fsSupported}
                onPickFolder={handlePickCentralFolder}
                onOpenFile={(file) => loadMarkdownDocument(file.content, file)}
                onDuplicateFile={handleDuplicateFile}
                onRenameFile={(file) => setPromptModal({ mode: 'rename', fileTarget: file })}
                onDeleteFile={handleDeleteFile}
                onImportFiles={handleImportFiles}
                onDownloadCurrent={downloadCurrentMarkdown}
                onOpenHistory={() => {
                  setVersions(loadVersionHistory());
                  setHistoryOpen(true);
                }}
              />
            </div>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Redimensionar painel esquerdo"
              onMouseDown={(e) => startResize('left', e.clientX)}
              className="resizer zen-hide hidden lg:block w-1.5 cursor-col-resize hover:bg-[var(--accent-ink)]/30 transition-colors shrink-0"
            />
          </>
        )}

        <EditorWorkspace
          editorRef={editorRef}
          view={view}
          numberedSections={numberedSections}
          focusMode={focusMode}
          meta={meta}
          markdownOutput={markdownOutput}
          onEditorInput={handleEditorInput}
          onDropFiles={handleImportFiles}
          srOpen={srOpen}
          onCloseSr={() => setSrOpen(false)}
          onCountMatches={(q) =>
            editorRef.current ? countOccurrencesInRoot(editorRef.current, q) : 0
          }
          onReplaceAll={(q, rep) => {
            if (!editorRef.current) return 0;
            const n = replaceAllInTextNodes(editorRef.current, q, rep);
            if (n > 0) handleEditorInput();
            return n;
          }}
          onOpenMetadata={() => {
            setMetaRequireTitle(false);
            setMetaModalOpen(true);
          }}
          onEditorContextMenu={handleEditorContextMenu}
        />

        {rightOpen && !zenMode && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Redimensionar painel direito"
              onMouseDown={(e) => startResize('right', e.clientX)}
              className="resizer zen-hide hidden lg:block w-1.5 cursor-col-resize hover:bg-[var(--accent-ink)]/30 transition-colors shrink-0"
            />
            <div className="h-full shrink-0 max-lg:fixed max-lg:right-0 max-lg:top-24 max-lg:bottom-8 max-lg:z-40 max-lg:shadow-2xl">
              <RightAssistant
                width={rightW}
                activeTab={assistantTab}
                onTabChange={setAssistantTab}
                planningSubTab={planningSubTab}
                onPlanningSubTabChange={setPlanningSubTab}
                referenceSubTab={referenceSubTab}
                onReferenceSubTabChange={setReferenceSubTab}
                currentTitle={meta.title || paragraphCtx.precedingHeading || ''}
                report={analysis}
                paragraphCoach={paragraphCoach}
                activeStyleId={activeStyleId}
                onStyleChange={setActiveStyleId}
                onJumpToParagraph={handleJumpToParagraph}
                onApplyQuickFix={handleApplyQuickFix}
                onInsertConnector={(term) => insertHtmlAtCursor(`${term} `)}
                onApplySchemeHtml={handleApplySchemeHtml}
                onApplyTwentyQTarget={handleApplyTwentyQTarget}
              />
            </div>
          </>
        )}
      </div>

      <StatusBar
        words={stats.words}
        chars={stats.chars}
        readingMinutes={stats.readingMinutes}
        saveStatus={saveStatus}
        filename={buildFilename(meta)}
        dirty={dirty}
      />

      {/* Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-10 right-5 z-50 px-3.5 py-2 rounded-md border text-xs font-medium shadow-lg"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-ink)',
          }}
        >
          {toastMsg}
        </div>
      )}

      {/* Modals */}
      {metaModalOpen && (
        <MetadataModal
          initialMeta={meta}
          requireTitleNotice={metaRequireTitle}
          onClose={() => {
            setMetaModalOpen(false);
            setMetaRequireTitle(false);
          }}
          onSave={(nextMeta) => {
            setMeta(nextMeta);
            setMetaModalOpen(false);
            const wasRequired = metaRequireTitle;
            setMetaRequireTitle(false);
            syncFromEditor(nextMeta);
            if (wasRequired) {
              performSave(nextMeta);
            } else {
              setDirty(true);
              showToast('Metadados atualizados');
            }
          }}
        />
      )}

      {insertItemOpen && (
        <InsertItemModal
          targetKind={selectedOutlineContext.targetKind}
          selectedLevel={selectedOutlineContext.selectedLevel}
          selectedLabel={selectedOutlineContext.selectedLabel}
          onInsert={handleInsertOutlineItem}
          onClose={() => setInsertItemOpen(false)}
        />
      )}

      {historyOpen && (
        <HistoryModal
          versions={versions}
          onRestore={(v) => {
            loadMarkdownDocument(v.markdown, currentFile);
            setDirty(true);
            setSaveStatus('draft');
            setHistoryOpen(false);
            showToast(`Versão restaurada (${new Date(v.timestamp).toLocaleTimeString('pt-PT')})`);
          }}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {contextMenu && (
        <EditorContextMenu
          menu={contextMenu}
          onClose={() => setContextMenu(null)}
          onCut={() => execEditorCmd('cut')}
          onCopy={() => execEditorCmd('copy')}
          onPaste={async () => {
            restoreSavedSelection();
            try {
              const txt = await navigator.clipboard.readText();
              if (txt) {
                document.execCommand('insertText', false, txt);
                handleEditorInput();
                return;
              }
            } catch {
              // fallback
            }
            document.execCommand('paste');
          }}
          onExecCmd={execEditorCmd}
          onToggleInlineCode={handleToggleInlineCode}
          onIndent={handleIndent}
          onOutdent={handleOutdent}
          onReplaceWordWithSynonym={handleReplaceContextWord}
          onOpenInsertTable={() => setPromptModal({ mode: 'table' })}
          onOpenInsertCode={() => setPromptModal({ mode: 'code' })}
          onInsertTaskList={insertTaskList}
          onOpenInsertLink={() => setPromptModal({ mode: 'link' })}
          onAnalyzeParagraph={() => {
            setRightOpen(true);
            setAssistantTab('live');
          }}
        />
      )}

      {deleteConfirmNode && (
        <ConfirmModal
          title={
            deleteConfirmNode.kind === 'heading'
              ? 'Eliminar elemento da estrutura'
              : 'Eliminar bloco de texto'
          }
          message={
            deleteConfirmNode.kind === 'heading' && deleteConfirmNode.hasChildren
              ? 'Este título possui conteúdo subordinado. Deseja eliminar apenas o título ou toda a secção?'
              : 'Tem a certeza de que pretende eliminar este elemento do documento?'
          }
          excerpt={deleteConfirmNode.text}
          isHeadingWithChildren={
            deleteConfirmNode.kind === 'heading' && !!deleteConfirmNode.hasChildren
          }
          onConfirmSingle={() => handleConfirmDeleteOutline(false)}
          onConfirmSection={() => handleConfirmDeleteOutline(true)}
          onClose={() => setDeleteConfirmNode(null)}
        />
      )}

      {promptModal && (
        <SimplePromptModal
          mode={promptModal.mode}
          initialValue={promptModal.fileTarget?.name || ''}
          onClose={() => setPromptModal(null)}
          onConfirm={({ f1, f2 }) => {
            if (promptModal.mode === 'table') {
              const rows = Math.max(2, Math.min(20, Number(f1) || 3));
              const cols = Math.max(1, Math.min(10, Number(f2) || 3));
              const head = `<thead><tr>${Array.from({ length: cols }, (_, i) => `<th>Coluna ${i + 1}</th>`).join('')}</tr></thead>`;
              const bodyRows = Array.from(
                { length: rows - 1 },
                () => `<tr>${Array.from({ length: cols }, () => '<td>Célula</td>').join('')}</tr>`
              ).join('');
              insertHtmlAtCursor(`<table>${head}<tbody>${bodyRows}</tbody></table><p><br></p>`);
            } else if (promptModal.mode === 'code') {
              const lang = (f1 || '').trim();
              const esc = (f2 || '// código aqui')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
              insertHtmlAtCursor(
                `<pre${lang ? ` data-lang="${lang}"` : ''}><code>${esc}</code></pre><p><br></p>`
              );
            } else if (promptModal.mode === 'link') {
              const url = (f1 || '').trim();
              if (url) {
                const label = (f2 || '').trim() || url;
                insertHtmlAtCursor(
                  `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
                );
              }
            } else if (promptModal.mode === 'image') {
              const src = (f1 || '').trim();
              if (src) {
                const alt = (f2 || '').trim() || 'Imagem do artigo';
                insertHtmlAtCursor(`<img src="${src}" alt="${alt}" /><p><br></p>`);
              }
            } else if (promptModal.mode === 'rename' && promptModal.fileTarget) {
              handleRenameSubmit(promptModal.fileTarget, f1);
            }
            setPromptModal(null);
          }}
        />
      )}
    </div>
  );
}
