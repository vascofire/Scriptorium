import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CitationModal } from './components/CitationModal';
import { ConnectorsModal } from './components/ConnectorsModal';
import { CrossRefModal } from './components/CrossRefModal';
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
import { ProfileCoverModal } from './components/ProfileCoverModal';
import { AcademicStyleModal } from './components/AcademicStyleModal';
import { CitationStyleRulesModal } from './components/CitationStyleRulesModal';
import type {
  ProseMirrorController,
  SelectionContextPayload,
} from './components/ProseMirrorEditor';
import {
  type AssistantTab,
  type LiveSubTab,
  type PlanningSubTab,
  type ReviewSubTab,
  RightAssistant,
} from './components/RightAssistant';
import type { CitationsSubTab } from './components/assistant/CitationsNotesPanel';
import { StatusBar } from './components/StatusBar';
import { type MenuAction, TopBar } from './components/TopBar';
import { SettingsModal } from './components/SettingsModal';
import {
  NewDocumentModal,
  type NewDocumentCreationRequest,
} from './components/NewDocumentModal';
import { EvolveProjectModal } from './components/EvolveProjectModal';
import { InstrumentStudioModal } from './components/InstrumentStudioModal';
import { loadEditorSettings, saveEditorSettings, resolveFontFamilyCss } from './utils/appSettings';
import { UiLocaleProvider } from './contexts/UiLocaleContext';
import { DEFAULT_WORK_MODES } from './data/academicCatalog';
import { buildAcademicSkeletonHtml } from './utils/academicEngine';
import { resolveInitialAssistantLocation } from './utils/mentorEngine';
import {
  ARTICLE_TEMPLATES,
  DEFAULT_META,
  INITIAL_SAMPLE_HTML,
  WORD_SYNONYMS,
} from './data/editorialData';
import type {
  AcademicMeta,
  AcademicStylePreset,
  ChartBuilderSpec,
  ChecklistSectionLinkMap,
  CitationStyleId,
  CitationStylePreset,
  CslReference,
  DocumentMeta,
  EditorSettings,
  EquationSpec,
  InsertItemKind,
  InstitutionProfile,
  OrthographyMode,
  OutlineNode,
  OutlineTargetKind,
  ParagraphPrecisionProps,
  PreviewKind,
  ProjectConfig,
  ProjectWorkspace,
  ReadingNoteCard,
  SchemeId,
  StoredFileEntry,
  TextAlignMode,
  ThemeMode,
  TwentyQTargetId,
  VersionSnapshot,
  ViewMode,
  WritingAnalysisReport,
  WritingStyleId,
} from './types/editor';
import { useProjectWorkspaces } from './hooks/useProjectWorkspaces';
import { useCitationsAndNotes } from './hooks/useCitationsAndNotes';
import { createDefaultChartSpec } from './utils/chartSvg';
import { importDocxArrayBufferToHtml } from './utils/docxImport';
import {
  clampZoom,
  DEFAULT_ZOOM,
  estimatePageCount,
  stepZoom,
  ZOOM_STEP,
} from './utils/editorZoom';
import {
  describeFormatSnapshot,
  type FormatPainterMode,
  type FormatPainterSnapshot,
} from './utils/formatPainter';
import {
  buildFilename,
  buildFullMarkdownDocument,
  domToMarkdown,
  markdownToHtml,
  parseDocumentStats,
  parseFrontMatter,
} from './utils/markdown';
import { mergeOrthographyIssues } from './utils/orthography';
import {
  countOccurrencesInRoot,
  countWordsInBlockRange,
  extractCleanRootText,
  extractOutlineFromRoot,
  getHeadingLevel,
  type IsolatedSectionTarget,
  resolveDocumentOutlinePresentation,
  resolveIsolatedSectionRange,
} from './utils/outline';
import { extractTopLevelHtmlBlocks } from './utils/pagedPreview';
import {
  applyAcademicStyleToProfile,
  applyApaPaperSizeOverride,
  createAcademicProjectWorkspace,
  getAllAcademicStyles,
  getAllCitationStyles,
  getAllProfiles,
  loadActiveProjectId,
  loadChecklistSectionLinks,
  loadChecklistState,
  loadCitationsLibrary,
  loadCustomAcademicStyles,
  loadCustomCitationStyles,
  loadCustomProfiles,
  loadProjectConfig,
  loadProjectWorkspaces,
  loadReadingNotes,
  resolveActiveAcademicStyle,
  resolveActiveProfile,
  resolveDefaultStyleIdForProfile,
  saveActiveProjectId,
  saveChecklistSectionLinks,
  saveChecklistState,
  saveCitationsLibrary,
  saveCustomAcademicStyles,
  saveCustomCitationStyles,
  saveCustomProfiles,
  saveProjectConfig,
  saveProjectWorkspaces,
  saveReadingNotes,
} from './utils/projectStorage';
import {
  clearPreEvolutionBackup,
  loadPreEvolutionBackup,
  savePreEvolutionBackup,
  type EvolutionPlan,
} from './utils/projectEvolution';
import {
  loadScopedSessionContinuity,
  saveScopedSessionContinuity,
} from './utils/assistantStorage';
import { appendSessionAction } from './utils/sessionContinuity';
import {
  type AutosaveDraft,
  clearDraftStorage,
  deleteFsFile,
  deleteLocalFile,
  hasSavedNumberedPreference,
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
  saveZoomPreference,
  seedInitialLibraryIfEmpty,
  verifyDirPermission,
  writeFsFile,
} from './utils/storage';
import {
  analyzeDissertation,
  analyzeParagraphContext,
  buildSchemeDraftHtml,
} from './utils/writingAssistant';

// Carregados sob demanda: MathJax e docx são pesados e só são precisos quando o utilizador os abre.
const ChartBuilderModal = lazy(() =>
  import('./components/ChartBuilderModal').then((m) => ({ default: m.ChartBuilderModal }))
);
const EquationModal = lazy(() =>
  import('./components/EquationModal').then((m) => ({ default: m.EquationModal }))
);
const ExportModal = lazy(() =>
  import('./components/ExportModal').then((m) => ({ default: m.ExportModal }))
);

export default function App() {
  const initialPrefs = useMemo(() => loadPreferences(), []);
  const pmRef = useRef<ProseMirrorController | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const importDocxInputRef = useRef<HTMLInputElement | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const suppressNextDirtyRef = useRef(false);

  const [meta, setMeta] = useState<DocumentMeta>(() => DEFAULT_META());
  const [docHtml, setDocHtml] = useState<string>(INITIAL_SAMPLE_HTML);
  const [dirty, setDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'unsaved' | 'saved' | 'draft'>('saved');
  const [currentFile, setCurrentFile] = useState<StoredFileEntry | null>(null);
  const [rootHandle, setRootHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [files, setFiles] = useState<StoredFileEntry[]>([]);
  const [filterCat, setFilterCat] = useState('Todas');

  const workspaceHydratingRef = useRef(false);
  const [leftSidebarNavRequest, setLeftSidebarNavRequest] = useState<{
    tab: 'outline' | 'files' | 'projects';
    signal: number;
  }>({ tab: 'outline', signal: 0 });

  // Multi-file Project Workspaces (v4)
  const [workspaces, setWorkspaces] = useState<ProjectWorkspace[]>(() => loadProjectWorkspaces());
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(() => {
    const savedId = loadActiveProjectId();
    const list = loadProjectWorkspaces();
    return savedId && list.some((w) => w.id === savedId) ? savedId : null;
  });

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) || null,
    [workspaces, activeWorkspaceId]
  );
  const activeSection = useMemo(() => {
    if (!activeWorkspace) return null;
    return (
      activeWorkspace.sections.find((s) => s.id === activeWorkspace.activeSectionId) ||
      activeWorkspace.sections[0] ||
      null
    );
  }, [activeWorkspace]);

  // Academic & Institutional Project State (v3)
  const [projectConfig, setProjectConfig] = useState<ProjectConfig>(() => {
    const wsId = loadActiveProjectId();
    const ws = wsId ? loadProjectWorkspaces().find((w) => w.id === wsId) : null;
    return ws ? ws.projectConfig : loadProjectConfig();
  });
  const pickUi = useCallback(
    <T,>(pt: T, en: T): T => (projectConfig.uiLocale === 'en' ? en : pt),
    [projectConfig.uiLocale]
  );
  const dateLocale = projectConfig.uiLocale === 'en' ? 'en-US' : 'pt-PT';
  const [customProfiles, setCustomProfiles] = useState<InstitutionProfile[]>(() =>
    loadCustomProfiles()
  );
  const [customAcademicStyles, setCustomAcademicStyles] = useState<AcademicStylePreset[]>(() =>
    loadCustomAcademicStyles()
  );
  const [customCitationStyles, setCustomCitationStyles] = useState<CitationStylePreset[]>(() =>
    loadCustomCitationStyles()
  );
  const [citationRulesRevision, setCitationRulesRevision] = useState(0);
  const [citations, setCitations] = useState<CslReference[]>(() => {
    const wsId = loadActiveProjectId();
    const ws = wsId ? loadProjectWorkspaces().find((w) => w.id === wsId) : null;
    return ws ? ws.citations : loadCitationsLibrary();
  });
  const [readingNotes, setReadingNotes] = useState<ReadingNoteCard[]>(() => {
    const wsId = loadActiveProjectId();
    const ws = wsId ? loadProjectWorkspaces().find((w) => w.id === wsId) : null;
    return ws ? ws.readingNotes : loadReadingNotes();
  });
  const [checkedChecklistIds, setCheckedChecklistIds] = useState<Record<string, boolean>>(() => {
    const wsId = loadActiveProjectId();
    const ws = wsId ? loadProjectWorkspaces().find((w) => w.id === wsId) : null;
    return ws ? ws.checkedChecklistIds : loadChecklistState();
  });
  const [checklistSectionLinks, setChecklistSectionLinks] = useState<ChecklistSectionLinkMap>(() => {
    const wsId = loadActiveProjectId();
    const ws = wsId ? loadProjectWorkspaces().find((w) => w.id === wsId) : null;
    return ws ? ws.checklistSectionLinks || {} : loadChecklistSectionLinks();
  });

  const isAcademicMode = useMemo(
    () => !!DEFAULT_WORK_MODES.find((m) => m.id === projectConfig.mode)?.isAcademic,
    [projectConfig.mode]
  );
  const allAcademicStyles = useMemo(
    () => getAllAcademicStyles(customAcademicStyles),
    [customAcademicStyles]
  );
  const activeAcademicStyle = useMemo(
    () =>
      resolveActiveAcademicStyle(
        projectConfig.academicStyleId,
        customAcademicStyles,
        projectConfig.profileId
      ),
    [projectConfig.academicStyleId, customAcademicStyles, projectConfig.profileId]
  );
  const allProfiles = useMemo(() => getAllProfiles(customProfiles), [customProfiles]);
  const allCitationStyles = useMemo(
    () => getAllCitationStyles(customCitationStyles),
    [customCitationStyles]
  );
  const activeProfile = useMemo(() => {
    const base = applyApaPaperSizeOverride(
      resolveActiveProfile(projectConfig.profileId, customProfiles),
      projectConfig.apaPaperSizeOverride
    );
    const styled = isAcademicMode ? applyAcademicStyleToProfile(base, activeAcademicStyle) : base;
    const withBreaks =
      typeof projectConfig.primarySectionNewPageOverride === 'boolean'
        ? {
            ...styled,
            headings: {
              ...styled.headings,
              primarySectionNewPage: projectConfig.primarySectionNewPageOverride,
            },
          }
        : styled;
    return typeof projectConfig.doubleSidedOverride === 'boolean'
      ? {
          ...withBreaks,
          pagination: {
            ...withBreaks.pagination,
            doubleSided: projectConfig.doubleSidedOverride,
          },
        }
      : withBreaks;
  }, [
    projectConfig.profileId,
    projectConfig.apaPaperSizeOverride,
    projectConfig.primarySectionNewPageOverride,
    projectConfig.doubleSidedOverride,
    customProfiles,
    isAcademicMode,
    activeAcademicStyle,
  ]);

  const [view, setView] = useState<ViewMode>('editor');
  const [previewKind, setPreviewKind] = useState<PreviewKind>('paged');
  const [pagedSheetCount, setPagedSheetCount] = useState<number | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(initialPrefs.theme);
  const [zoom, setZoom] = useState<number>(initialPrefs.zoom);
  const [focusMode, setFocusMode] = useState(false);
  const [isolatedTarget, setIsolatedTarget] = useState<IsolatedSectionTarget | null>(null);
  const prevTopBlockCountRef = useRef<number>(extractTopLevelHtmlBlocks(INITIAL_SAMPLE_HTML).length);
  const [zenMode, setZenMode] = useState(false);
  const [numberedSections, setNumberedSections] = useState<boolean>(() =>
    hasSavedNumberedPreference()
      ? initialPrefs.numbered
      : activeProfile.headings.numberedSections
  );

  const [leftW, setLeftW] = useState(initialPrefs.leftW);
  const [rightW, setRightW] = useState(initialPrefs.rightW);
  const [viewportW, setViewportW] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const [leftOpen, setLeftOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [rightOpen, setRightOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1180 : true
  );

  useEffect(() => {
    const onResize = () => setViewportW(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [outline, setOutline] = useState<OutlineNode[]>([]);
  const [selectedNodeIndex, setSelectedNodeIndex] = useState<number | null>(null);
  const [markdownOutput, setMarkdownOutput] = useState('');
  const [stats, setStats] = useState({ words: 0, chars: 0, readingMinutes: 0 });
  const [selectedWords, setSelectedWords] = useState(0);
  const [headings, setHeadings] = useState<string[]>([]);
  const [paragraphs, setParagraphs] = useState<string[]>([]);
  const [analysis, setAnalysis] = useState<WritingAnalysisReport>(() =>
    analyzeDissertation({ metaTitle: '', headingTitle: '', paragraphs: [] })
  );

  const [activeBlockTag, setActiveBlockTag] = useState('P');
  const [activeBlockIndex, setActiveBlockIndex] = useState<number>(0);
  const [activeTextAlign, setActiveTextAlign] = useState<TextAlignMode>('left');
  const [activeFontSizePt, setActiveFontSizePt] = useState<number | null>(null);
  const [activeFontFamily, setActiveFontFamily] = useState<string | null>(null);
  const [hasSelection, setHasSelection] = useState(false);
  const [activeParagraphProps, setActiveParagraphProps] = useState<ParagraphPrecisionProps>({});
  const [activeParagraphMetrics, setActiveParagraphMetrics] = useState({
    words: 0,
    chars: 0,
    estimatedLines: 1,
    hasCustomOverrides: false,
  });
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    inlineCode: false,
    superscript: false,
    subscript: false,
    highlight: false,
  });
  const [activeStyleId, setActiveStyleId] = useState<WritingStyleId>('esquema-1');
  const [assistantTab, setAssistantTab] = useState<AssistantTab>('live');
  const [planningSubTab, setPlanningSubTab] = useState<PlanningSubTab>('bussola');
  const [liveSubTab, setLiveSubTab] = useState<LiveSubTab>('coach');
  const [reviewSubTab, setReviewSubTab] = useState<ReviewSubTab>('revisao');
  const [citationsSubTab, setCitationsSubTab] = useState<CitationsSubTab>('bib');
  const [paragraphCtx, setParagraphCtx] = useState<{
    blockTag: string;
    paragraphIndex: number;
    totalParagraphs: number;
    precedingHeading: string;
    paragraphText: string;
    textBeforeCursor: string;
    semanticRole: import('./utils/rigorousEvaluation').SemanticBlockRole | null;
    precedingHeadingRole: import('./utils/rigorousEvaluation').SectionSemanticRole | null;
  }>({
    blockTag: 'P',
    paragraphIndex: 0,
    totalParagraphs: 1,
    precedingHeading: '',
    paragraphText: '',
    textBeforeCursor: '',
    semanticRole: null,
    precedingHeadingRole: null,
  });

  const [editorSettings, setEditorSettings] = useState<EditorSettings>(() => loadEditorSettings());
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--editor-font-family', resolveFontFamilyCss(editorSettings.editorFontFamily));
    root.style.setProperty('--editor-font-size', `${editorSettings.editorFontSizePx}px`);
    root.style.setProperty('--editor-line-height', String(editorSettings.editorLineHeight));
    root.style.setProperty('--editor-max-width', `${editorSettings.editorMaxWidthPx}px`);
  }, [editorSettings]);

  // Modals State
  const [srOpen, setSrOpen] = useState(false);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [metaRequireTitle, setMetaRequireTitle] = useState(false);
  const [insertItemOpen, setInsertItemOpen] = useState(false);
  const [deleteConfirmNode, setDeleteConfirmNode] = useState<OutlineNode | null>(null);
  const [pendingSchemeReplace, setPendingSchemeReplace] = useState<{
    title: string;
    html: string;
  } | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<VersionSnapshot[]>(() => loadVersionHistory());
  const [promptModal, setPromptModal] = useState<{
    mode: 'table' | 'table-caption' | 'code' | 'link' | 'image' | 'rename' | 'footnote';
    fileTarget?: StoredFileEntry;
    initialValue?: string;
  } | null>(null);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [academicStyleModalOpen, setAcademicStyleModalOpen] = useState(false);
  const [citationRulesModalOpen, setCitationRulesModalOpen] = useState(false);
  const [citationModalOpen, setCitationModalOpen] = useState(false);
  const [editingCitationId, setEditingCitationId] = useState<string | null>(null);
  const [pendingCitationMention, setPendingCitationMention] = useState<{
    query?: string;
    replaceRange?: { from: number; to: number };
  } | null>(null);
  const [crossRefModalOpen, setCrossRefModalOpen] = useState(false);
  const [connectorsModalOpen, setConnectorsModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [equationModalState, setEquationModalState] = useState<{
    open: boolean;
    spec: EquationSpec | null;
    editPos: number | null;
  }>({ open: false, spec: null, editPos: null });
  const [chartModalState, setChartModalState] = useState<{
    open: boolean;
    spec: ChartBuilderSpec | null;
    editPos: number | null;
  }>({ open: false, spec: null, editPos: null });

  const [pendingDraft, setPendingDraft] = useState<AutosaveDraft | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [newDocModalOpen, setNewDocModalOpen] = useState(false);
  const [newDocPresetKey, setNewDocPresetKey] = useState<string | null>(null);
  const [evolveModalOpen, setEvolveModalOpen] = useState(false);
  const [instrumentModalOpen, setInstrumentModalOpen] = useState(false);
  const [evolutionRevision, setEvolutionRevision] = useState(0);
  const [assistantExpanded, setAssistantExpanded] = useState(false);
  const [formatPainterMode, setFormatPainterMode] = useState<FormatPainterMode>('off');
  const [formatPainterSummary, setFormatPainterSummary] = useState<string | null>(null);
  const formatPainterSnapshotRef = useRef<FormatPainterSnapshot | null>(null);

  // Keep central editor comfortable on compact laptops without mutating saved wide-screen widths
  const { effectiveLeftW, effectiveRightW } = useMemo(() => {
    if (viewportW < 1024) return { effectiveLeftW: leftW, effectiveRightW: rightW };
    const showL = leftOpen && !zenMode;
    const showR = rightOpen && !assistantExpanded && !zenMode;
    let l = showL ? leftW : 0;
    let r = showR ? rightW : 0;
    const resizers = (showL ? 6 : 0) + (showR ? 6 : 0);
    const minCenter = view === 'split' ? 620 : 520;
    const overflow = l + r + resizers + minCenter - viewportW;
    if (overflow > 0) {
      if (showR) {
        const shrinkR = Math.min(overflow, Math.max(0, r - 280));
        r -= shrinkR;
      }
      const rem = l + r + resizers + minCenter - viewportW;
      if (rem > 0 && showL) {
        const shrinkL = Math.min(rem, Math.max(0, l - 210));
        l -= shrinkL;
      }
    }
    return { effectiveLeftW: showL ? l : leftW, effectiveRightW: showR ? r : rightW };
  }, [viewportW, leftW, rightW, leftOpen, rightOpen, assistantExpanded, zenMode, view]);

  const fsSupported = useMemo(() => isFsAccessSupported(), []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3000);
  }, []);

  const handleFormatPainterClick = useCallback(
    (isDoubleClick: boolean) => {
      if (isDoubleClick) {
        let snap = formatPainterSnapshotRef.current;
        if (!snap) {
          snap = pmRef.current?.copyFormatting() ?? null;
          formatPainterSnapshotRef.current = snap;
        }
        if (!snap) return;
        const summary = describeFormatSnapshot(snap, projectConfig.uiLocale === 'en' ? 'en' : 'pt');
        setFormatPainterSummary(summary);
        setFormatPainterMode('locked');
        showToast(
          pickUi(
            `Pincel bloqueado (${summary}) — aplique em vários trechos · Esc para sair`,
            `Format painter locked (${summary}) — apply to multiple spots · Esc to exit`
          )
        );
        return;
      }

      if (formatPainterMode !== 'off') {
        setFormatPainterMode('off');
        showToast(pickUi('Pincel de formatação desativado', 'Format painter turned off'));
        return;
      }

      const snap = pmRef.current?.copyFormatting() ?? null;
      if (!snap) {
        showToast(
          pickUi(
            'Coloque o cursor ou selecione texto para copiar a formatação',
            'Place the cursor or select text to copy formatting'
          )
        );
        return;
      }
      formatPainterSnapshotRef.current = snap;
      const summary = describeFormatSnapshot(snap, projectConfig.uiLocale === 'en' ? 'en' : 'pt');
      setFormatPainterSummary(summary);
      setFormatPainterMode('once');
      showToast(
        pickUi(
          `Formatação copiada: ${summary} (selecione o destino · duplo clique bloqueia)`,
          `Formatting copied: ${summary} (select target · double-click to lock)`
        )
      );
    },
    [formatPainterMode, pickUi, showToast, projectConfig.uiLocale]
  );

  const handleFormatPainterMouseApply = useCallback(() => {
    const snap = formatPainterSnapshotRef.current;
    if (!snap || formatPainterMode === 'off') return;
    const applied = pmRef.current?.applyFormatting(snap) ?? false;
    if (formatPainterMode === 'once') {
      setFormatPainterMode('off');
    }
    if (applied) {
      showToast(pickUi('Formatação aplicada', 'Formatting applied'));
    }
  }, [formatPainterMode, pickUi, showToast]);

  const handleFormatPainterShortcut = useCallback(
    (action: 'copy' | 'apply' | 'cancel'): boolean => {
      if (action === 'cancel') {
        if (formatPainterMode === 'off') return false;
        setFormatPainterMode('off');
        showToast(pickUi('Pincel de formatação desativado', 'Format painter turned off'));
        return true;
      }
      if (action === 'copy') {
        const snap = pmRef.current?.copyFormatting() ?? null;
        if (!snap) return false;
        formatPainterSnapshotRef.current = snap;
        const summary = describeFormatSnapshot(snap, projectConfig.uiLocale === 'en' ? 'en' : 'pt');
        setFormatPainterSummary(summary);
        setFormatPainterMode('once');
        showToast(
          pickUi(
            `Formatação copiada: ${summary} (Ctrl+Shift+V ou clique para aplicar)`,
            `Formatting copied: ${summary} (Ctrl+Shift+V or click to apply)`
          )
        );
        return true;
      }
      // action === 'apply': only intercept Ctrl+Shift+V when a formatting snapshot exists
      const snap = formatPainterSnapshotRef.current;
      if (!snap) return false;
      const applied = pmRef.current?.applyFormatting(snap) ?? false;
      if (formatPainterMode === 'once') {
        setFormatPainterMode('off');
      }
      if (applied) {
        showToast(pickUi('Formatação aplicada', 'Formatting applied'));
      }
      return applied;
    },
    [formatPainterMode, pickUi, showToast, projectConfig.uiLocale]
  );

  useEffect(() => {
    if (formatPainterMode === 'off') return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setFormatPainterMode('off');
        showToast(pickUi('Pincel de formatação desativado', 'Format painter turned off'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [formatPainterMode, pickUi, showToast]);

  // Persist project config & libraries (isolated per project when activeWorkspaceId is set)
  useEffect(() => {
    saveProjectWorkspaces(workspaces);
  }, [workspaces]);

  useEffect(() => {
    saveActiveProjectId(activeWorkspaceId);
  }, [activeWorkspaceId]);

  useEffect(() => {
    if (workspaceHydratingRef.current) return;
    if (activeWorkspaceId) {
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspaceId
            ? { ...w, updatedAt: Date.now(), projectConfig }
            : w
        )
      );
      return;
    }
    saveProjectConfig(projectConfig);
  }, [projectConfig, activeWorkspaceId]);

  useEffect(() => {
    saveCustomProfiles(customProfiles);
  }, [customProfiles]);

  useEffect(() => {
    saveCustomAcademicStyles(customAcademicStyles);
  }, [customAcademicStyles]);

  useEffect(() => {
    saveCustomCitationStyles(customCitationStyles);
  }, [customCitationStyles]);

  useEffect(() => {
    if (workspaceHydratingRef.current) return;
    if (activeWorkspaceId) {
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspaceId ? { ...w, updatedAt: Date.now(), citations } : w
        )
      );
      return;
    }
    saveCitationsLibrary(citations);
  }, [citations, activeWorkspaceId]);

  useEffect(() => {
    if (workspaceHydratingRef.current) return;
    if (activeWorkspaceId) {
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspaceId ? { ...w, updatedAt: Date.now(), readingNotes } : w
        )
      );
      return;
    }
    saveReadingNotes(readingNotes);
  }, [readingNotes, activeWorkspaceId]);

  useEffect(() => {
    if (workspaceHydratingRef.current) return;
    if (activeWorkspaceId) {
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspaceId
            ? { ...w, updatedAt: Date.now(), checkedChecklistIds }
            : w
        )
      );
      return;
    }
    saveChecklistState(checkedChecklistIds);
  }, [checkedChecklistIds, activeWorkspaceId]);

  useEffect(() => {
    if (workspaceHydratingRef.current) return;
    if (activeWorkspaceId) {
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspaceId
            ? { ...w, updatedAt: Date.now(), checklistSectionLinks }
            : w
        )
      );
      return;
    }
    saveChecklistSectionLinks(checklistSectionLinks);
  }, [checklistSectionLinks, activeWorkspaceId]);

  const didSmartRouteRef = useRef(false);
  const lastRoutedWorkspaceRef = useRef<string | null>(activeWorkspaceId);
  useEffect(() => {
    const workspaceChanged = lastRoutedWorkspaceRef.current !== activeWorkspaceId;
    if (didSmartRouteRef.current && !workspaceChanged) return;
    if (!docHtml) return;
    didSmartRouteRef.current = true;
    lastRoutedWorkspaceRef.current = activeWorkspaceId;
    const headingMatches = Array.from(
      docHtml.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi)
    ).map((m) => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    const plain = docHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const wc = plain ? plain.split(/\s+/).length : 0;
    const smartLoc = resolveInitialAssistantLocation({
      modeId: projectConfig.mode,
      projectConfig,
      headings: headingMatches,
      wordCount: wc,
    });
    setAssistantTab(smartLoc.tab);
    setPlanningSubTab(smartLoc.planningSubTab);
    setLiveSubTab(smartLoc.liveSubTab);
  }, [activeWorkspaceId, docHtml, projectConfig]);

  const updateZoom = useCallback((next: number | ((cur: number) => number)) => {
    setZoom((cur) => {
      const clamped = clampZoom(typeof next === 'function' ? next(cur) : next);
      saveZoomPreference(clamped);
      return clamped;
    });
  }, []);

  const handleSelectDisplayMode = useCallback(
    (nextView: ViewMode, nextPreviewKind?: PreviewKind) => {
      setView(nextView);
      if (nextPreviewKind) {
        setPreviewKind(nextPreviewKind);
      }
    },
    []
  );

  // Theme application on <html>
  useEffect(() => {
    saveThemePreference(theme);
    const apply = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = theme === 'dark' || (theme === 'auto' && prefersDark);
      const root = document.documentElement;
      root.classList.toggle('dark', isDark);
      root.classList.toggle('theme-soft-gray', theme === 'soft-gray');
      root.classList.toggle('theme-high-contrast', theme === 'high-contrast');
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

  // Sync <html lang> and reset paged sheet count outside paged preview
  useEffect(() => {
    document.documentElement.lang = projectConfig.uiLocale;
  }, [projectConfig.uiLocale]);

  useEffect(() => {
    if (view === 'editor' || previewKind !== 'paged') {
      setPagedSheetCount(null);
    }
  }, [view, previewKind]);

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

  // Sync outline, Markdown, stats, orthography & Writing Assistant analysis from HTML
  const syncFromHtml = useCallback(
    (
      html: string,
      activeMeta: DocumentMeta = meta,
      orthoMode: OrthographyMode = projectConfig.orthography
    ) => {
      const container = document.createElement('div');
      container.innerHTML = html || '<p><br></p>';

      const rootEl = pmRef.current?.getRootElement();
      setOutline(extractOutlineFromRoot(rootEl || container));

      const bodyMd = domToMarkdown(container);
      setMarkdownOutput(buildFullMarkdownDocument(activeMeta, bodyMd));

      const plainText = extractCleanRootText(rootEl || container);
      setStats(parseDocumentStats(plainText));

      const hList = Array.from(container.querySelectorAll('h1, h2, h3, h4, h5, h6'))
        .map((el) => (el.textContent || '').trim())
        .filter(Boolean);
      setHeadings(hList);

      const h1El = container.querySelector('h1');
      const headingTitle = (h1El?.textContent || '').trim();
      const paras = Array.from(container.querySelectorAll('p, blockquote'))
        .map((el) => (el.textContent || '').trim())
        .filter(Boolean);
      setParagraphs(paras);

      const baseReport = analyzeDissertation({
        metaTitle: activeMeta.title,
        headingTitle,
        paragraphs: paras,
      });
      setAnalysis(mergeOrthographyIssues(baseReport, paras, orthoMode));
    },
    [meta, projectConfig.orthography]
  );

  // Re-run analysis when orthography mode toggles
  useEffect(() => {
    syncFromHtml(docHtml, meta, projectConfig.orthography);
  }, [projectConfig.orthography, docHtml, meta, syncFromHtml]);

  const scheduleAutosave = useCallback((activeMeta: DocumentMeta, html: string) => {
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    autosaveTimerRef.current = window.setTimeout(() => {
      saveDraftToStorage({
        meta: activeMeta,
        html,
        filename: buildFilename(activeMeta),
        updatedAt: Date.now(),
      });
      setSaveStatus((prev) => (prev === 'saved' ? 'saved' : 'draft'));
    }, 1500);
  }, []);

  const loadIntoEditor = useCallback(
    (html: string, activeMeta: DocumentMeta, markDirty = false) => {
      const normalized = html || '<p><br></p>';
      suppressNextDirtyRef.current = !markDirty;
      setIsolatedTarget(null);
      prevTopBlockCountRef.current = extractTopLevelHtmlBlocks(normalized).length;
      setDocHtml(normalized);
      pmRef.current?.setHtml(normalized);
      syncFromHtml(normalized, activeMeta);
      if (markDirty) {
        setDirty(true);
        setSaveStatus('draft');
        scheduleAutosave(activeMeta, normalized);
      }
    },
    [scheduleAutosave, syncFromHtml]
  );

  const handleDocChange = useCallback(
    (nextHtml: string) => {
      const nextTopBlocks = extractTopLevelHtmlBlocks(nextHtml);
      const prevCount = prevTopBlockCountRef.current;
      prevTopBlockCountRef.current = nextTopBlocks.length;

      setDocHtml(nextHtml);
      syncFromHtml(nextHtml, meta);
      if (isolatedTarget) {
        const blocks = nextTopBlocks.map((b) => ({
          tagName: b.tagName,
          text: b.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
        }));
        const resolved = resolveIsolatedSectionRange(blocks, isolatedTarget);
        if (!resolved) {
          const curHeading = blocks[isolatedTarget.headingIndex];
          const sameSpotInPlaceEdit =
            blocks.length === prevCount &&
            activeBlockIndex === isolatedTarget.headingIndex &&
            curHeading &&
            getHeadingLevel(curHeading.tagName) !== null &&
            curHeading.tagName.toUpperCase() === isolatedTarget.tagName.toUpperCase();
          if (sameSpotInPlaceEdit) {
            setIsolatedTarget({
              headingIndex: isolatedTarget.headingIndex,
              tagName: curHeading.tagName,
              text: curHeading.text,
            });
          } else {
            setIsolatedTarget(null);
            showToast(
              pickUi(
                'Secção isolada removida — documento completo restaurado',
                'Isolated section removed — full document restored'
              )
            );
          }
        }
      }
      if (suppressNextDirtyRef.current) {
        suppressNextDirtyRef.current = false;
        return;
      }
      if (activeWorkspaceId && activeSection) {
        const container = document.createElement('div');
        container.innerHTML = nextHtml || '<p><br></p>';
        const sectionMd = domToMarkdown(container);
        const now = Date.now();
        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === activeWorkspaceId
              ? {
                  ...w,
                  updatedAt: now,
                  sections: w.sections.map((s) =>
                    s.id === activeSection.id
                      ? { ...s, content: sectionMd, updatedAt: now }
                      : s
                  ),
                }
              : w
          )
        );
      }
      setDirty(true);
      setSaveStatus('draft');
      scheduleAutosave(meta, nextHtml);
    },
    [activeBlockIndex, activeSection, activeWorkspaceId, isolatedTarget, meta, pickUi, scheduleAutosave, showToast, syncFromHtml]
  );

  const handleSelectionContext = useCallback((ctx: SelectionContextPayload) => {
    setActiveBlockTag(ctx.activeBlockTag);
    setActiveBlockIndex(ctx.activeBlockIndex);
    setActiveTextAlign(ctx.activeTextAlign);
    setActiveFontSizePt(ctx.activeFontSizePt);
    setActiveFontFamily(ctx.activeFontFamily);
    setHasSelection(ctx.hasSelection);
    setActiveParagraphProps(ctx.activeParagraphProps);
    setActiveParagraphMetrics(ctx.activeParagraphMetrics);
    setSelectedWords(ctx.selectedWords);
    setActiveFormats(ctx.activeFormats);
    setParagraphCtx(ctx.paragraphCtx);
  }, []);

  const handleSelectAcademicFontFamily = useCallback(
    (fontFamily: string) => {
      const clean = fontFamily.trim();
      if (!clean) return;
      if (!activeAcademicStyle.isBuiltIn) {
        const nextStyle: AcademicStylePreset = {
          ...activeAcademicStyle,
          fontFamily: clean,
        };
        setCustomAcademicStyles((prev) =>
          prev.map((s) => (s.id === nextStyle.id ? nextStyle : s))
        );
        showToast(pickUi(`Fonte do estilo atualizada para ${clean}`, `Style font updated to ${clean}`));
        return;
      }

      const derivedId = `acad-font-${activeAcademicStyle.id}`;
      const baseTitle = activeAcademicStyle.name.replace(/\s*\([^)]*\)$/, '').trim();
      const nextStyle: AcademicStylePreset = {
        ...activeAcademicStyle,
        id: derivedId,
        name: `${baseTitle} · ${clean}`,
        isBuiltIn: false,
        fontFamily: clean,
      };
      setCustomAcademicStyles((prev) => {
        const exists = prev.some((s) => s.id === derivedId);
        return exists ? prev.map((s) => (s.id === derivedId ? nextStyle : s)) : [...prev, nextStyle];
      });
      setProjectConfig((p) => ({ ...p, academicStyleId: derivedId }));
      showToast(pickUi(`Fonte alterada para ${clean}`, `Font changed to ${clean}`));
    },
    [activeAcademicStyle, pickUi, showToast]
  );

  const handleCaptureParagraphToStyle = useCallback(
    (props: ParagraphPrecisionProps) => {
      const updatedStyle: AcademicStylePreset = {
        ...activeAcademicStyle,
        ...(activeAcademicStyle.isBuiltIn
          ? {
              id: `acad-custom-${Date.now()}`,
              name: `${activeAcademicStyle.name} (${pickUi('Ajustado', 'Tuned')})`,
              isBuiltIn: false,
            }
          : {}),
        ...(typeof props.lineHeight === 'number' ? { lineSpacing: props.lineHeight } : {}),
        ...(typeof props.firstLineIndentCm === 'number' && props.firstLineIndentCm >= 0
          ? { firstLineIndentCm: props.firstLineIndentCm }
          : {}),
        ...(typeof props.spaceBeforePt === 'number'
          ? activeBlockTag === 'H1'
            ? { h1SpaceBeforePt: props.spaceBeforePt }
            : activeBlockTag === 'H2'
            ? { h2SpaceBeforePt: props.spaceBeforePt }
            : { paragraphSpaceBeforePt: props.spaceBeforePt }
          : {}),
        ...(typeof props.spaceAfterPt === 'number'
          ? activeBlockTag === 'H1'
            ? { h1SpaceAfterPt: props.spaceAfterPt }
            : activeBlockTag === 'H2'
            ? { h2SpaceAfterPt: props.spaceAfterPt }
            : { paragraphSpaceAfterPt: props.spaceAfterPt }
          : {}),
        ...(props.textAlign && !activeBlockTag.startsWith('H')
          ? { defaultTextAlign: props.textAlign }
          : {}),
        ...(typeof props.letterSpacingEm === 'number'
          ? activeBlockTag.startsWith('H')
            ? { headingLetterSpacingEm: props.letterSpacingEm }
            : { bodyLetterSpacingEm: props.letterSpacingEm }
          : {}),
      };

      setCustomAcademicStyles((prev) => {
        const exists = prev.some((s) => s.id === updatedStyle.id);
        return exists
          ? prev.map((s) => (s.id === updatedStyle.id ? updatedStyle : s))
          : [...prev, updatedStyle];
      });
      setProjectConfig((p) => ({ ...p, academicStyleId: updatedStyle.id }));
      pmRef.current?.applyParagraphProps('reset');
      showToast(
        pickUi(
          `Ajustes gravados no estilo "${updatedStyle.name}"`,
          `Adjustments saved to style "${updatedStyle.name}"`
        )
      );
    },
    [activeAcademicStyle, activeBlockTag, pickUi, showToast]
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

      if (activeWorkspace && activeSection) {
        const wsMeta: DocumentMeta = {
          ...DEFAULT_META(),
          title: activeSection.title,
          mode: activeWorkspace.projectConfig.mode,
        };
        const wsHtml = markdownToHtml(activeSection.content || `# ${activeSection.title}`);
        setMeta(wsMeta);
        setCurrentFile(null);
        loadIntoEditor(wsHtml, wsMeta, false);
        return;
      }

      const firstMeta = DEFAULT_META();
      setMeta(firstMeta);
      setProjectConfig((prev) => ({
        ...prev,
        mode: firstMeta.mode || prev.mode,
      }));
      if (loadedFiles[0]) {
        setCurrentFile(loadedFiles[0]);
      }
      syncFromHtml(INITIAL_SAMPLE_HTML, firstMeta);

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

  const getCurrentEditorMarkdown = useCallback(() => {
    const container = document.createElement('div');
    container.innerHTML = pmRef.current?.getHtml() || docHtml;
    return domToMarkdown(container);
  }, [docHtml]);

  const {
    flushActiveWorkspaceSection,
    handleSelectWorkspace,
    handleCreateWorkspace,
    handleDeleteWorkspace,
    handleSelectWorkspaceSection,
    handleAddWorkspaceSection,
    handleAddArticleChapter,
    handleImportFileAsArticleChapter,
    handleUpdateWorkspaceSectionMeta,
    handleRenameWorkspaceSection,
    handleMoveWorkspaceSection,
    handleDeleteWorkspaceSection,
    handleAddWorkspaceAsset,
    handleRemoveWorkspaceAsset,
    handleExportProjectZip,
    handleImportProjectZip,
  } = useProjectWorkspaces({
    workspaces,
    setWorkspaces,
    activeWorkspaceId,
    setActiveWorkspaceId,
    activeWorkspace,
    activeSection,
    workspaceHydratingRef,
    projectConfig,
    setProjectConfig,
    citations,
    setCitations,
    readingNotes,
    setReadingNotes,
    checkedChecklistIds,
    setCheckedChecklistIds,
    checklistSectionLinks,
    setChecklistSectionLinks,
    meta,
    setMeta,
    setCurrentFile,
    setActiveStyleId,
    setDirty,
    setSaveStatus,
    getCurrentEditorMarkdown,
    loadIntoEditor,
    showToast,
    pickUi,
  });

  const execEditorCmd = useCallback((cmd: string, value?: string) => {
    pmRef.current?.execCommand(cmd, value);
  }, []);

  const insertHtmlAtCursor = useCallback((html: string) => {
    pmRef.current?.insertHtml(html);
  }, []);

  const insertTaskList = useCallback(() => {
    pmRef.current?.insertHtml(
      `<ul class="task-list"><li data-checked="false"><input type="checkbox" /><div class="task-content"><p>${pickUi('Tarefa pendente', 'Pending task')}</p></div></li><li data-checked="false"><input type="checkbox" /><div class="task-content"><p>${pickUi('Segunda tarefa', 'Second task')}</p></div></li></ul><p><br></p>`
    );
  }, [pickUi]);

  const handleOpenTableCaption = useCallback(() => {
    const cur = pmRef.current?.getCurrentTableCaption();
    if (cur === null || cur === undefined) {
      showToast(
        pickUi(
          'Coloque o cursor dentro de uma tabela para definir a legenda.',
          'Place the cursor inside a table to set its caption.'
        )
      );
      return;
    }
    setPromptModal({ mode: 'table-caption', initialValue: cur });
  }, [pickUi, showToast]);

  const handleToggleInlineCode = useCallback(() => {
    pmRef.current?.execCommand('inlineCode');
  }, []);

  const handleIndent = useCallback(() => {
    pmRef.current?.execCommand('indent');
  }, []);

  const handleOutdent = useCallback(() => {
    pmRef.current?.execCommand('outdent');
  }, []);

  const {
    handleInsertCitation,
    handleAddReferences,
    handleDeduplicateCitations,
    handleUpdateCitation,
    handleDeleteCitation,
    handleEditCitationFromPanel,
    handleAddReadingNote,
    handleUpdateReadingNote,
    handleLinkReadingNotes,
    handleUnlinkReadingNotes,
    handleDeleteReadingNote,
  } = useCitationsAndNotes({
    docHtml,
    citationStyle: projectConfig.citationStyle,
    citations,
    setCitations,
    setReadingNotes,
    pmRef,
    pendingCitationMention,
    setPendingCitationMention,
    setEditingCitationId,
    setCitationModalOpen,
    showToast,
    pickUi,
  });

  const handleInsertPrismaDiagram = useCallback(
    (caption: string, svgDataUrl: string) => {
      const spec: ChartBuilderSpec = {
        ...createDefaultChartSpec('cartesian'),
        title: caption,
        caption,
        sourceNote: pickUi(
          'Diagrama PRISMA 2020 (Page et al., 2021)',
          'PRISMA 2020 flow diagram (Page et al., 2021)'
        ),
      };
      pmRef.current?.upsertChartFigure(spec, svgDataUrl, null);
      showToast(
        pickUi(
          'Diagrama PRISMA 2020 inserido no editor',
          'PRISMA 2020 flow diagram inserted into editor'
        )
      );
    },
    [pickUi, showToast]
  );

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
    setNewDocPresetKey(null);
    setNewDocModalOpen(true);
  }, []);

  const handleCreateNewDocument = useCallback(
    (req: NewDocumentCreationRequest) => {
      const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === req.modeId) || DEFAULT_WORK_MODES[0];
      const defaultProfile = resolveActiveProfile(modeDef.defaultProfileId, customProfiles);

      const freshCompass = {
        problem: '',
        researchQuestion: '',
        hypothesis: '',
        generalObjective: '',
        specificObjectives: [],
        methodSummary: '',
        scopeBoundary: '',
      };

      const freshMeta: DocumentMeta = {
        ...DEFAULT_META(),
        title: req.title,
        author: req.author || '',
        subtitle: '',
        tags: [],
        category: req.category,
        output: editorSettings.defaultOutputFormat,
        mode: req.modeId,
      };

      // Title stays exclusively in meta.title (never injected as <h1> into body),
      // preventing duplicate titles in Cover/Title Page/Outline and section numbering collisions.
      let initialHtml = '';
      if (req.kind === 'template' && req.templateId) {
        const tpl = ARTICLE_TEMPLATES.find((t) => t.id === req.templateId);
        initialHtml =
          tpl?.html ||
          `<p>${pickUi('Comece aqui a sua redação…', 'Start writing here…')}</p>`;
      } else if (req.useGuidedStructure) {
        initialHtml = buildAcademicSkeletonHtml({
          title: req.title || modeDef.name,
          modeId: req.modeId,
          methodologyId: projectConfig.methodology,
          compass: freshCompass,
          selectedTechniqueId: projectConfig.selectedTechniqueId,
        });
      } else {
        initialHtml = `<p>${pickUi('Comece aqui a sua redação…', 'Start writing here…')}</p>`;
      }

      const nextStyleId = req.writingStyleId || modeDef.defaultStyleId;
      const nextConfig: ProjectConfig = {
        ...projectConfig,
        mode: req.modeId,
        profileId: defaultProfile.id,
        academicStyleId:
          projectConfig.academicStyleId || resolveDefaultStyleIdForProfile(defaultProfile.id),
        citationStyle: defaultProfile.defaultCitationStyle,
        primarySectionNewPageOverride: undefined,
        doubleSidedOverride: undefined,
        academicMeta: {
          ...projectConfig.academicMeta,
          institution: req.institution !== undefined ? req.institution : projectConfig.academicMeta.institution,
        },
        compass: freshCompass,
      };

      if (req.createAsMultiFileProject && req.modeId === 'tese-artigos') {
        const flushed = flushActiveWorkspaceSection();
        const thesisName = req.title.trim() || modeDef.name;
        const created = createAcademicProjectWorkspace({
          name: thesisName,
          projectConfig: nextConfig,
          citations,
          readingNotes,
          checkedChecklistIds,
          checklistSectionLinks,
        });
        setWorkspaces([created, ...flushed]);
        workspaceHydratingRef.current = true;
        setActiveWorkspaceId(created.id);
        setProjectConfig(nextConfig);
        setNumberedSections(defaultProfile.headings.numberedSections);
        saveNumberedPreference(defaultProfile.headings.numberedSections);
        setActiveStyleId(nextStyleId);
        const firstSec = created.sections[0];
        const wsMeta: DocumentMeta = {
          ...freshMeta,
          title: firstSec.title,
        };
        setMeta(wsMeta);
        setCurrentFile(null);
        setDirty(false);
        setSaveStatus('saved');
        clearDraftStorage();
        setPendingDraft(null);
        loadIntoEditor(markdownToHtml(firstSec.content), wsMeta, false);
        setNewDocModalOpen(false);
        setLeftOpen(true);
        setLeftSidebarNavRequest((prev) => ({ tab: 'projects', signal: prev.signal + 1 }));
        queueMicrotask(() => {
          workspaceHydratingRef.current = false;
        });

        if (req.launchTarget === 'plan') {
          setRightOpen(true);
          setAssistantTab('planejar');
          setPlanningSubTab('bussola');
          setAssistantExpanded(true);
          setZenMode(false);
          setView('editor');
        } else {
          const smartLoc = resolveInitialAssistantLocation({
            modeId: req.modeId,
            projectConfig: nextConfig,
            headings: created.sections.map((s) => s.title),
            wordCount: 0,
          });
          setAssistantTab(smartLoc.tab);
          setPlanningSubTab(smartLoc.planningSubTab);
          setLiveSubTab(smartLoc.liveSubTab);
          setAssistantExpanded(false);
          setZenMode(false);
          setView('editor');
        }
        showToast(
          pickUi(
            `Tese por Artigos "${created.name}" criada (${created.sections.length} capítulos)`,
            `Article-Based Thesis "${created.name}" created (${created.sections.length} chapters)`
          )
        );
        return;
      }

      if (activeWorkspaceId) {
        setActiveWorkspaceId(null);
      }

      setProjectConfig(nextConfig);
      setNumberedSections(defaultProfile.headings.numberedSections);
      saveNumberedPreference(defaultProfile.headings.numberedSections);
      setActiveStyleId(nextStyleId);
      setMeta(freshMeta);
      setCurrentFile(null);
      setDirty(false);
      setSaveStatus('unsaved');
      clearDraftStorage();
      setPendingDraft(null);
      loadIntoEditor(initialHtml, freshMeta, false);
      setNewDocModalOpen(false);

      if (req.launchTarget === 'plan') {
        setRightOpen(true);
        setAssistantTab('planejar');
        setPlanningSubTab(!modeDef.isAcademic ? 'ideias' : 'bussola');
        setAssistantExpanded(true);
        setZenMode(false);
        setView('editor');
        showToast(
          pickUi(
            `Novo documento (${modeDef.shortName}) aberto no estúdio de planificação`,
            `New document (${modeDef.shortName}) opened in planning studio`
          )
        );
      } else {
        const headingMatches = Array.from(
          initialHtml.matchAll(/<h[1-6][^>]*>(.*?)<\/h[1-6]>/gi)
        ).map((m) => m[1].replace(/<[^>]+>/g, '').trim());
        const plainWords = initialHtml
          .replace(/<[^>]+>/g, ' ')
          .trim()
          .split(/\s+/)
          .filter(Boolean).length;
        const smartLoc = resolveInitialAssistantLocation({
          modeId: req.modeId,
          projectConfig: nextConfig,
          headings: headingMatches,
          wordCount: req.useGuidedStructure || req.kind === 'template' ? Math.max(plainWords, 120) : 0,
        });
        setAssistantTab(smartLoc.tab);
        setPlanningSubTab(smartLoc.planningSubTab);
        setLiveSubTab(smartLoc.liveSubTab);
        setAssistantExpanded(false);
        setZenMode(false);
        setView('editor');
        showToast(
          pickUi(
            `Novo documento criado (${modeDef.shortName})`,
            `New document created (${modeDef.shortName})`
          )
        );
      }
    },
    [
      activeWorkspaceId,
      checkedChecklistIds,
      checklistSectionLinks,
      citations,
      customProfiles,
      editorSettings.defaultOutputFormat,
      flushActiveWorkspaceSection,
      loadIntoEditor,
      pickUi,
      projectConfig,
      readingNotes,
      showToast,
    ]
  );

  const performSave = useCallback(
    async (metaToSave: DocumentMeta): Promise<boolean> => {
      if (!metaToSave.title.trim()) {
        setMetaRequireTitle(true);
        setMetaModalOpen(true);
        return false;
      }

      const container = document.createElement('div');
      container.innerHTML = pmRef.current?.getHtml() || docHtml;
      const bodyMd = domToMarkdown(container);
      const fullMd = buildFullMarkdownDocument(metaToSave, bodyMd);
      const filename = buildFilename(metaToSave);
      const now = Date.now();
      const createdAt = currentFile?.createdAt ?? currentFile?.updatedAt ?? now;

      if (activeWorkspace && activeSection) {
        const updatedList = flushActiveWorkspaceSection();
        setWorkspaces(updatedList);
        saveProjectWorkspaces(updatedList);
        const updatedHistory = pushVersionSnapshot({
          timestamp: now,
          title: `${activeWorkspace.name} · ${activeSection.title}`,
          filename: activeSection.filename,
          markdown: fullMd,
        });
        setVersions(updatedHistory);
        clearDraftStorage();
        setDirty(false);
        setSaveStatus('saved');
        setMarkdownOutput(fullMd);
        showToast(
          pickUi(
            `Guardado no projeto: ${activeSection.filename}`,
            `Saved in project: ${activeSection.filename}`
          )
        );
        return true;
      }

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
      showToast(pickUi(`Guardado: ${filename}`, `Saved: ${filename}`));
      return true;
    },
    [
      activeSection,
      activeWorkspace,
      currentFile,
      docHtml,
      flushActiveWorkspaceSection,
      pickUi,
      refreshFileList,
      rootHandle,
      showToast,
    ]
  );

  const downloadCurrentMarkdown = useCallback(() => {
    const container = document.createElement('div');
    container.innerHTML = pmRef.current?.getHtml() || docHtml;
    const bodyMd = domToMarkdown(container);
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
    showToast(pickUi(`Transferido: ${filename}`, `Downloaded: ${filename}`));
  }, [docHtml, meta, pickUi, showToast]);

  const handlePickCentralFolder = useCallback(async () => {
    if (!fsSupported) {
      showToast(
        pickUi(
          'Este navegador utiliza a biblioteca local integrada (IndexedDB).',
          'This browser uses the built-in local library (IndexedDB).'
        )
      );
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
      showToast(pickUi(`Pasta central ligada: ${handle.name}`, `Central folder connected: ${handle.name}`));
    } catch {
      // user cancelled or blocked in iframe
    }
  }, [fsSupported, pickUi, refreshFileList, showToast]);

  const loadMarkdownDocument = useCallback(
    (rawContent: string, fileEntry: StoredFileEntry | null) => {
      const { meta: parsedMeta, body } = parseFrontMatter(rawContent, DEFAULT_META());
      const html = markdownToHtml(body);
      setMeta(parsedMeta);
      setProjectConfig((prev) => ({
        ...prev,
        mode: parsedMeta.mode || 'web',
      }));
      setCurrentFile(fileEntry);
      setDirty(false);
      setSaveStatus('saved');
      setAssistantExpanded(false);
      loadIntoEditor(html, parsedMeta, false);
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
        showToast(pickUi(`Importado: ${lastImported.name}`, `Imported: ${lastImported.name}`));
      }
    },
    [loadMarkdownDocument, pickUi, refreshFileList, showToast]
  );

  const handleImportDocxFile = useCallback(
    async (file: File) => {
      try {
        const buf = await file.arrayBuffer();
        const { html, title } = await importDocxArrayBufferToHtml(buf);
        const baseMeta: DocumentMeta = {
          ...DEFAULT_META(),
          title: title || file.name.replace(/\.docx$/i, ''),
          mode: projectConfig.mode,
        };
        setCurrentFile(null);
        loadIntoEditor(html, baseMeta, true);
        showToast(pickUi(`Word importado: ${file.name}`, `Word imported: ${file.name}`));
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : pickUi('Não foi possível ler o ficheiro .docx.', 'Could not read the .docx file.');
        showToast(msg);
      }
    },
    [loadIntoEditor, pickUi, projectConfig.mode, showToast]
  );

  const handleDuplicateFile = async (file: StoredFileEntry) => {
    const copyName = file.name.replace(/\.md$/i, '-copia.md');
    const now = Date.now();
    const copyEntry: StoredFileEntry = {
      ...file,
      id: `local-${now}`,
      name: copyName,
      path: copyName,
      title: `${file.title} (${pickUi('Cópia', 'Copy')})`,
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
    showToast(pickUi(`Duplicado: ${copyName}`, `Duplicated: ${copyName}`));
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
    showToast(pickUi(`Apagado: ${file.name}`, `Deleted: ${file.name}`));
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
    showToast(pickUi(`Renomeado para ${cleanName}`, `Renamed to ${cleanName}`));
  };

  const isolatedSectionInfo = useMemo(() => {
    if (!isolatedTarget) return null;
    const rawBlocks = extractTopLevelHtmlBlocks(docHtml).map((b) => ({
      tagName: b.tagName,
      text: b.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    }));
    return resolveIsolatedSectionRange(rawBlocks, isolatedTarget);
  }, [docHtml, isolatedTarget]);

  const isolatedRangeMemo = useMemo(
    () =>
      isolatedSectionInfo
        ? { start: isolatedSectionInfo.start, end: isolatedSectionInfo.end }
        : null,
    [isolatedSectionInfo?.start, isolatedSectionInfo?.end]
  );

  const isolatedWords = useMemo(() => {
    if (!isolatedRangeMemo) return null;
    const blockPlainTexts = extractTopLevelHtmlBlocks(docHtml).map((b) =>
      b.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    );
    return countWordsInBlockRange(blockPlainTexts, isolatedRangeMemo);
  }, [docHtml, isolatedRangeMemo]);

  const handleToggleIsolateSection = useCallback(
    (node: OutlineNode) => {
      if (node.kind !== 'heading') return;
      if (isolatedSectionInfo && isolatedSectionInfo.headingIndex === node.indexInParent) {
        setIsolatedTarget(null);
        showToast(pickUi('Documento completo restaurado no editor', 'Full document restored in editor'));
        return;
      }
      setIsolatedTarget({
        headingIndex: node.indexInParent,
        tagName: node.tagName,
        text: node.text,
      });
      if (view === 'preview') {
        setView('editor');
      }
      setSelectedNodeIndex(node.indexInParent);
      window.requestAnimationFrame(() => {
        pmRef.current?.focusBlockIndex(node.indexInParent);
      });
      showToast(
        pickUi(
          `Secção isolada no editor: "${node.text}"`,
          `Section isolated in editor: "${node.text}"`
        )
      );
    },
    [isolatedSectionInfo, pickUi, showToast, view]
  );

  // Outline operations routed through ProseMirrorController
  const handleSelectOutlineNode = (node: OutlineNode) => {
    setSelectedNodeIndex(node.indexInParent);
    if (
      isolatedSectionInfo &&
      (node.indexInParent < isolatedSectionInfo.start || node.indexInParent >= isolatedSectionInfo.end)
    ) {
      setIsolatedTarget(null);
      window.requestAnimationFrame(() => {
        pmRef.current?.scrollToBlockIndex(node.indexInParent);
      });
      return;
    }
    pmRef.current?.scrollToBlockIndex(node.indexInParent);
  };

  const outlinePresentation = useMemo(
    () =>
      resolveDocumentOutlinePresentation(outline, {
        workMode: projectConfig.mode,
        metaTitle: meta.title,
      }),
    [outline, projectConfig.mode, meta.title]
  );

  const handleMoveSection = (indexInParent: number, dir: 'up' | 'down') => {
    const docTitleIdx = outlinePresentation.documentTitleNodeIndex;
    if (dir === 'up' && docTitleIdx !== null) {
      const target = outlinePresentation.items.find(
        (it) => it.node.indexInParent === indexInParent
      )?.node;
      if (
        target &&
        !outlinePresentation.items.some(
          (other) =>
            other.node.kind === 'heading' &&
            other.node.indexInParent > docTitleIdx &&
            other.node.indexInParent < indexInParent &&
            other.node.level <= target.level
        )
      ) {
        return;
      }
    }
    pmRef.current?.moveOutlineSection(indexInParent, dir);
  };

  const handleMoveBlock = (indexInParent: number, dir: 'up' | 'down') => {
    if (
      dir === 'up' &&
      outlinePresentation.documentTitleNodeIndex !== null &&
      indexInParent <= outlinePresentation.documentTitleNodeIndex + 1
    ) {
      return;
    }
    pmRef.current?.moveOutlineBlock(indexInParent, dir);
  };

  const handleChangeHeadingLevel = (indexInParent: number, delta: -1 | 1) => {
    if (
      delta === -1 &&
      outlinePresentation.documentTitleNodeIndex !== null
    ) {
      const target = outlinePresentation.items.find(
        (it) => it.node.indexInParent === indexInParent
      )?.node;
      if (target && target.level <= outlinePresentation.primaryHeadingLevel) {
        return;
      }
    }
    pmRef.current?.changeOutlineHeadingLevel(indexInParent, delta);
  };

  const handleInsertOutlineItem = (kind: InsertItemKind, text: string) => {
    const targetIdx =
      selectedNodeIndex !== null &&
      selectedNodeIndex === outlinePresentation.documentTitleNodeIndex
        ? null
        : selectedNodeIndex;
    const ok = pmRef.current?.insertOutlineItem(
      targetIdx,
      kind,
      text,
      outlinePresentation.primaryHeadingLevel
    );
    setInsertItemOpen(false);
    if (ok) {
      showToast(pickUi('Item inserido na estrutura', 'Item inserted into outline'));
    }
  };

  const handleConfirmDeleteOutline = (includeSectionChildren: boolean) => {
    if (!deleteConfirmNode) return;
    const deletesIsolatedRoot =
      isolatedSectionInfo &&
      deleteConfirmNode.indexInParent === isolatedSectionInfo.headingIndex;
    const ok = pmRef.current?.removeOutlineNode(
      deleteConfirmNode.indexInParent,
      includeSectionChildren
    );
    if (ok) {
      if (deletesIsolatedRoot) {
        setIsolatedTarget(null);
      }
      setSelectedNodeIndex(null);
      showToast(
        includeSectionChildren
          ? pickUi(
              `Secção "${deleteConfirmNode.text}" eliminada`,
              `Section "${deleteConfirmNode.text}" deleted`
            )
          : pickUi('Elemento eliminado da estrutura', 'Item removed from outline')
      );
    }
    setDeleteConfirmNode(null);
  };

  // Assistant operations
  const handleJumpToParagraph = (paragraphIndex: number) => {
    if (view !== 'editor') setView('editor');
    if (isolatedSectionInfo) setIsolatedTarget(null);
    const rootEl = pmRef.current?.getRootElement();
    if (!rootEl) return;
    const blocks = Array.from(rootEl.querySelectorAll('p, blockquote, li')).filter((el) => {
      if (el.tagName === 'P' && el.closest('li')) return false;
      return (el.textContent || '').trim().length > 0;
    });
    const target = blocks[paragraphIndex] as HTMLElement | undefined;
    if (!target) return;
    window.requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.classList.add('outline-flash');
      window.setTimeout(() => target.classList.remove('outline-flash'), 900);
    });
  };

  const handleJumpToTaggedRole = (
    role: import('./utils/rigorousEvaluation').SemanticBlockRole,
    occurrenceIndex = 0
  ) => {
    if (view !== 'editor') setView('editor');
    if (isolatedSectionInfo) setIsolatedTarget(null);
    window.requestAnimationFrame(() => {
      pmRef.current?.scrollToTaggedRole(role, occurrenceIndex);
    });
  };

  const handleJumpToOutlineIndex = (indexInParent: number) => {
    if (view !== 'editor') setView('editor');
    if (
      isolatedSectionInfo &&
      (indexInParent < isolatedSectionInfo.start || indexInParent >= isolatedSectionInfo.end)
    ) {
      setIsolatedTarget(null);
    }
    setSelectedNodeIndex(indexInParent);
    window.requestAnimationFrame(() => {
      pmRef.current?.scrollToBlockIndex(indexInParent);
    });
  };

  const handleApplyQuickFix = (find: string, replace: string) => {
    const n = pmRef.current?.replaceText(find, replace, false) ?? 0;
    if (n > 0) {
      showToast(pickUi(`Corrigido: "${find}" → "${replace}"`, `Fixed: "${find}" → "${replace}"`));
    }
  };

  const commitApplySchemeHtml = (title: string, html: string) => {
    const updatedMeta: DocumentMeta = {
      ...meta,
      title: title || meta.title,
      category:
        DEFAULT_WORK_MODES.find((m) => m.id === projectConfig.mode)?.isAcademic
          ? 'Académico'
          : 'Dissertação',
    };
    setMeta(updatedMeta);
    loadIntoEditor(html, updatedMeta, true);
    setView('editor');
    setAssistantTab('live');
    setLiveSubTab('coach');
    showToast(
      pickUi(
        'Esqueleto aplicado — a abrir Coach ao Vivo',
        'Skeleton applied — opening Live Coach'
      )
    );
  };

  const handleApplySchemeHtml = (title: string, html: string) => {
    if (stats.words >= 50) {
      setPendingSchemeReplace({ title, html });
      return;
    }
    commitApplySchemeHtml(title, html);
  };

  const handleApplyTemplate = (templateId: string) => {
    if (templateId === 'blank') {
      setNewDocPresetKey('mode:livre');
    } else {
      setNewDocPresetKey(`template:${templateId}`);
    }
    setNewDocModalOpen(true);
  };

  const handleApplyTwentyQTarget = (targetId: TwentyQTargetId, mode: 'style' | 'draft') => {
    const schemeId = targetId as SchemeId;
    setActiveStyleId(schemeId);
    if (mode === 'draft') {
      const { title, html } = buildSchemeDraftHtml(schemeId, { title: meta.title || '' });
      handleApplySchemeHtml(title, html);
    } else {
      setAssistantTab('live');
      setLiveSubTab('coach');
      showToast(pickUi('Estilo orientador ativado no guia ao vivo', 'Guiding style enabled in Live Coach'));
    }
  };

  const handleEditorContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const sel = window.getSelection();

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
    const synonyms = WORD_SYNONYMS[word.toLowerCase()] || WORD_SYNONYMS[normWord] || [];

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
    const matchCase = (src: string, rep: string) =>
      src && src[0] === src[0].toUpperCase() && src[0] !== src[0].toLowerCase()
        ? rep.charAt(0).toUpperCase() + rep.slice(1)
        : rep;

    const rep = matchCase(originalWord, synonym);
    const n = pmRef.current?.replaceText(originalWord, rep, false) ?? 0;
    if (n > 0) {
      showToast(pickUi(`Substituído "${originalWord}" por "${rep}"`, `Replaced "${originalWord}" with "${rep}"`));
    }
  };

  const printRestoreRef = useRef<{ view: ViewMode; previewKind: PreviewKind } | null>(null);
  const viewStateRef = useRef({ view, previewKind });
  viewStateRef.current = { view, previewKind };

  useEffect(() => {
    const onAfterPrint = () => {
      const restore = printRestoreRef.current;
      if (restore) {
        printRestoreRef.current = null;
        setView(restore.view);
        setPreviewKind(restore.previewKind);
      }
    };
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  const handlePrint = useCallback(() => {
    const cur = viewStateRef.current;
    if (cur.view === 'preview' && cur.previewKind === 'paged') {
      window.print();
      return;
    }
    if (!printRestoreRef.current) {
      printRestoreRef.current = { view: cur.view, previewKind: cur.previewKind };
    }
    setView('preview');
    setPreviewKind('paged');
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
      }, 220);
    });
  }, []);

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
      case 'import-docx':
        importDocxInputRef.current?.click();
        break;
      case 'save':
        performSave(meta);
        break;
      case 'export-docx':
        setExportModalOpen(true);
        break;
      case 'profile-cover':
        setProfileModalOpen(true);
        break;
      case 'download-md':
        downloadCurrentMarkdown();
        break;
      case 'print':
        handlePrint();
        break;
      case 'metadata':
        setMetaRequireTitle(false);
        setMetaModalOpen(true);
        break;
      case 'history':
        setVersions(loadVersionHistory());
        setHistoryOpen(true);
        break;
      case 'settings':
        setSettingsModalOpen(true);
        break;
      case 'undo':
        execEditorCmd('undo');
        break;
      case 'redo':
        execEditorCmd('redo');
        break;
      case 'select-all':
        execEditorCmd('selectAll');
        break;
      case 'find':
        setSrOpen(true);
        break;
      case 'transform-case':
        execEditorCmd('transformCase');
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
      case 'superscript':
        execEditorCmd('superscript');
        break;
      case 'subscript':
        execEditorCmd('subscript');
        break;
      case 'highlight':
        execEditorCmd('highlight');
        break;
      case 'inline-code':
        handleToggleInlineCode();
        break;
      case 'align-left':
        execEditorCmd('alignLeft');
        break;
      case 'align-center':
        execEditorCmd('alignCenter');
        break;
      case 'align-right':
        execEditorCmd('alignRight');
        break;
      case 'align-justify':
        execEditorCmd('alignJustify');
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
      case 'table-caption':
        handleOpenTableCaption();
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
      case 'insert-citation':
        setCitationModalOpen(true);
        break;
      case 'insert-footnote':
        setPromptModal({ mode: 'footnote' });
        break;
      case 'insert-equation':
        setEquationModalState({ open: true, spec: null, editPos: null });
        break;
      case 'insert-chart':
        setChartModalState({ open: true, spec: null, editPos: null });
        break;
      case 'open-instrument-studio':
        setInstrumentModalOpen(true);
        break;
      case 'insert-cross-ref':
        setCrossRefModalOpen(true);
        break;
      case 'page-break':
        pmRef.current?.insertPageBreak();
        showToast(pickUi('Quebra de página inserida', 'Page break inserted'));
        break;
      case 'view-editor':
        handleSelectDisplayMode('editor');
        break;
      case 'view-preview':
        handleSelectDisplayMode('preview', 'paged');
        break;
      case 'view-split':
        handleSelectDisplayMode('split');
        break;
      case 'view-markdown':
        handleSelectDisplayMode('preview', 'markdown');
        break;
      case 'zoom-in':
        updateZoom((z) => stepZoom(z, ZOOM_STEP));
        break;
      case 'zoom-out':
        updateZoom((z) => stepZoom(z, -ZOOM_STEP));
        break;
      case 'zoom-reset':
        updateZoom(DEFAULT_ZOOM);
        break;
      case 'zoom-75':
        updateZoom(75);
        break;
      case 'zoom-125':
        updateZoom(125);
        break;
      case 'zoom-150':
        updateZoom(150);
        break;
      case 'toggle-left':
        setLeftOpen((v) => !v);
        break;
      case 'toggle-right':
        if (assistantExpanded) {
          setAssistantExpanded(false);
          setRightOpen(true);
        } else {
          setRightOpen((v) => !v);
        }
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
      case 'theme-soft-gray':
        setTheme('soft-gray');
        break;
      case 'theme-dark':
        setTheme('dark');
        break;
      case 'theme-high-contrast':
        setTheme('high-contrast');
        break;
      case 'theme-auto':
        setTheme('auto');
        break;
      case 'assistant-expanded':
        setZenMode(false);
        setAssistantExpanded((v) => !v);
        break;
      case 'assistant-fases':
        if (!assistantExpanded) setRightOpen(true);
        setAssistantTab('planejar');
        setPlanningSubTab('fases');
        break;
      case 'assistant-bussola':
        if (!assistantExpanded) setRightOpen(true);
        setAssistantTab('planejar');
        setPlanningSubTab('bussola');
        break;
      case 'assistant-live':
        if (!assistantExpanded) setRightOpen(true);
        setAssistantTab('live');
        setLiveSubTab('coach');
        break;
      case 'assistant-argumentar':
        if (!assistantExpanded) setRightOpen(true);
        setAssistantTab('live');
        setLiveSubTab('argumentar');
        break;
      case 'assistant-citacoes':
        if (!assistantExpanded) setRightOpen(true);
        setAssistantTab('citacoes');
        break;
      case 'assistant-brainstorm':
        if (!assistantExpanded) setRightOpen(true);
        setAssistantTab('planejar');
        setPlanningSubTab('ideias');
        break;
      case 'assistant-20q':
        if (!assistantExpanded) setRightOpen(true);
        setAssistantTab('planejar');
        setPlanningSubTab('20q');
        break;
      case 'assistant-diag':
        if (!assistantExpanded) setRightOpen(true);
        setAssistantTab('revisao');
        setReviewSubTab('revisao');
        break;
      case 'assistant-schemes':
        if (!assistantExpanded) setRightOpen(true);
        setAssistantTab('planejar');
        setPlanningSubTab('esquemas');
        break;
      case 'assistant-connectors':
        setConnectorsModalOpen(true);
        break;
      case 'assistant-tips':
        if (!assistantExpanded) setRightOpen(true);
        setAssistantTab('revisao');
        setReviewSubTab('guia');
        break;
    }
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === 'Escape') {
        const hasOverlay =
          srOpen ||
          zenMode ||
          newDocModalOpen ||
          evolveModalOpen ||
          instrumentModalOpen ||
          metaModalOpen ||
          insertItemOpen ||
          Boolean(deleteConfirmNode) ||
          Boolean(pendingSchemeReplace) ||
          Boolean(contextMenu) ||
          historyOpen ||
          Boolean(promptModal) ||
          profileModalOpen ||
          academicStyleModalOpen ||
          citationRulesModalOpen ||
          citationModalOpen ||
          crossRefModalOpen ||
          connectorsModalOpen ||
          exportModalOpen ||
          equationModalState.open ||
          chartModalState.open;
        if (srOpen) setSrOpen(false);
        if (zenMode) setZenMode(false);
        setNewDocModalOpen(false);
        setMetaModalOpen(false);
        setInsertItemOpen(false);
        setDeleteConfirmNode(null);
        setPendingSchemeReplace(null);
        setContextMenu(null);
        setHistoryOpen(false);
        setPromptModal(null);
        setProfileModalOpen(false);
        setAcademicStyleModalOpen(false);
        setCitationRulesModalOpen(false);
        setCitationModalOpen(false);
        setCrossRefModalOpen(false);
        setConnectorsModalOpen(false);
        setExportModalOpen(false);
        setEquationModalState({ open: false, spec: null, editPos: null });
        setChartModalState({ open: false, spec: null, editPos: null });
        if (!hasOverlay && isolatedTarget) {
          setIsolatedTarget(null);
          showToast(pickUi('Documento completo restaurado no editor', 'Full document restored in editor'));
        }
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
      } else if (key === 'p') {
        e.preventDefault();
        handlePrint();
      } else if (key === '=' || key === '+') {
        e.preventDefault();
        updateZoom((z) => stepZoom(z, ZOOM_STEP));
      } else if (key === '-' || key === '_') {
        e.preventDefault();
        updateZoom((z) => stepZoom(z, -ZOOM_STEP));
      } else if (key === '0') {
        e.preventDefault();
        updateZoom(DEFAULT_ZOOM);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    academicStyleModalOpen,
    chartModalState.open,
    citationModalOpen,
    contextMenu,
    crossRefModalOpen,
    deleteConfirmNode,
    equationModalState.open,
    exportModalOpen,
    handlePrint,
    historyOpen,
    insertItemOpen,
    isolatedTarget,
    meta,
    metaModalOpen,
    newDoc,
    newDocModalOpen,
    performSave,
    pickUi,
    profileModalOpen,
    promptModal,
    showToast,
    srOpen,
    updateZoom,
    zenMode,
  ]);

  // Panel drag resizers
  const startResize = (side: 'left' | 'right', startX: number) => {
    const initialW = side === 'left' ? effectiveLeftW : effectiveRightW;
    let latestW = initialW;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      latestW =
        side === 'left'
          ? Math.min(440, Math.max(210, initialW + dx))
          : Math.min(540, Math.max(280, initialW - dx));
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
    const rootName =
      !outlinePresentation.isWebArticle && outlinePresentation.documentTitleText
        ? `${pickUi('Documento', 'Document')} · ${outlinePresentation.documentTitleText}`
        : pickUi('Documento', 'Document');
    if (
      selectedNodeIndex === null ||
      selectedNodeIndex === outlinePresentation.documentTitleNodeIndex
    ) {
      return { targetKind: 'root', selectedLevel: null, selectedLabel: rootName };
    }
    const node = outlinePresentation.items.find(
      (it) => it.node.indexInParent === selectedNodeIndex
    )?.node;
    if (!node) {
      return { targetKind: 'root', selectedLevel: null, selectedLabel: rootName };
    }
    if (node.kind === 'heading') {
      return { targetKind: 'heading', selectedLevel: node.level, selectedLabel: node.text };
    }
    return { targetKind: 'body', selectedLevel: null, selectedLabel: node.text };
  }, [selectedNodeIndex, outlinePresentation, pickUi]);

  const paragraphCoach = useMemo(() => {
    const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === projectConfig.mode);
    return analyzeParagraphContext({
      ...paragraphCtx,
      metaTitle: meta.title,
      styleId: activeStyleId,
      docIssues: analysis.issues,
      isAcademicMode: Boolean(modeDef?.isAcademic),
    });
  }, [activeStyleId, analysis.issues, meta.title, paragraphCtx, projectConfig.mode]);

  const estimatedPages = useMemo(() => {
    const breakMatches = docHtml.match(/data-type="page-break"/g);
    return estimatePageCount(stats.words, breakMatches ? breakMatches.length : 0);
  }, [stats.words, docHtml]);

  return (
    <UiLocaleProvider uiLocale={projectConfig.uiLocale}>
    <div className="h-screen w-screen flex flex-col overflow-hidden app-shell">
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
      <input
        ref={importDocxInputRef}
        type="file"
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleImportDocxFile(file);
            e.target.value = '';
          }
        }}
      />

      <TopBar
        view={view}
        previewKind={previewKind}
        theme={theme}
        onThemeChange={setTheme}
        zoom={zoom}
        uiLocale={projectConfig.uiLocale}
        focusMode={focusMode}
        onToggleFocus={() => setFocusMode((v) => !v)}
        zenMode={zenMode}
        onToggleZen={() => setZenMode((v) => !v)}
        leftOpen={leftOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        rightOpen={rightOpen}
        onToggleRight={() => {
          if (assistantExpanded) {
            setAssistantExpanded(false);
            setRightOpen(true);
            return;
          }
          setRightOpen((v) => !v);
        }}
        assistantExpanded={assistantExpanded}
        onTogglePlanningStudio={() => {
          if (assistantExpanded) {
            setAssistantExpanded(false);
          } else {
            setZenMode(false);
            setAssistantExpanded(true);
          }
        }}
        onMenuAction={handleMenuAction}
        dirty={dirty}
      />

      <FormatToolbar
        activeBlockTag={activeBlockTag}
        activeTextAlign={activeTextAlign}
        activeFontSizePt={activeFontSizePt}
        activeFontFamily={activeFontFamily}
        hasSelection={hasSelection}
        activeFormats={activeFormats}
        workMode={projectConfig.mode}
        activeAcademicStyle={activeAcademicStyle}
        academicStyles={allAcademicStyles}
        onSelectAcademicStyle={(styleId) => {
          const picked = allAcademicStyles.find((s) => s.id === styleId);
          setProjectConfig((p) => ({ ...p, academicStyleId: styleId }));
          if (picked) {
            showToast(pickUi(`Estilo académico: ${picked.name}`, `Academic style: ${picked.name}`));
          }
        }}
        onSelectAcademicFontFamily={handleSelectAcademicFontFamily}
        onOpenAcademicStyleModal={() => setAcademicStyleModalOpen(true)}
        activeParagraphProps={activeParagraphProps}
        activeParagraphMetrics={activeParagraphMetrics}
        onApplyParagraphProps={(props) => pmRef.current?.applyParagraphProps(props)}
        onCaptureParagraphToStyle={handleCaptureParagraphToStyle}
        orthography={projectConfig.orthography}
        onChangeOrthography={(nextOrt: OrthographyMode) => {
          setProjectConfig((p) => ({ ...p, orthography: nextOrt }));
          showToast(
            nextOrt === 'ao90'
              ? pickUi('Variante pt-PT · Acordo Ortográfico 1990 (ação)', 'pt-PT · 1990 Orthographic Agreement (ação)')
              : pickUi('Variante pt-PT · Norma Pré-AO90 (acção)', 'pt-PT · Pre-1990 Orthography (acção)')
          );
        }}
        onExecCmd={execEditorCmd}
        onToggleInlineCode={handleToggleInlineCode}
        onTransformCase={() => execEditorCmd('transformCase')}
        onIndent={handleIndent}
        onOutdent={handleOutdent}
        onOpenInsertTable={() => setPromptModal({ mode: 'table' })}
        onOpenTableCaption={handleOpenTableCaption}
        onOpenInsertCode={() => setPromptModal({ mode: 'code' })}
        onInsertTaskList={insertTaskList}
        onOpenInsertLink={() => setPromptModal({ mode: 'link' })}
        onOpenInsertImage={() => setPromptModal({ mode: 'image' })}
        onOpenCitation={() => setCitationModalOpen(true)}
        onOpenFootnote={() => setPromptModal({ mode: 'footnote' })}
        onOpenEquation={() => setEquationModalState({ open: true, spec: null, editPos: null })}
        onOpenChart={() => setChartModalState({ open: true, spec: null, editPos: null })}
        onOpenCrossRef={() => setCrossRefModalOpen(true)}
        onInsertPageBreak={() => {
          pmRef.current?.insertPageBreak();
          showToast(pickUi('Quebra de página inserida', 'Page break inserted'));
        }}
        onOpenSearch={() => setSrOpen((v) => !v)}
        formatPainterMode={formatPainterMode}
        formatPainterSummary={formatPainterSummary}
        onFormatPainterClick={handleFormatPainterClick}
        onOpenEvolveModal={() => setEvolveModalOpen(true)}
      />

      {/* Non-intrusive Autosave Draft Recovery Banner */}
      {pendingDraft && (
        <div
          className="zen-hide flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b text-sm shrink-0"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <span className="text-[var(--text-ink)]">
            {pickUi('Foi encontrado um rascunho automático guardado em', 'Found an auto-saved draft from')}{' '}
            {new Date(pendingDraft.updatedAt).toLocaleString(dateLocale)} ({pendingDraft.filename}).
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMeta(pendingDraft.meta);
                setProjectConfig((prev) => ({
                  ...prev,
                  mode: pendingDraft.meta.mode || prev.mode,
                }));
                loadIntoEditor(pendingDraft.html, pendingDraft.meta, true);
                setPendingDraft(null);
                setAssistantExpanded(false);
                showToast(pickUi('Rascunho recuperado', 'Draft recovered'));
              }}
              className="px-2.5 py-1 rounded font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
            >
              {pickUi('Recuperar rascunho', 'Recover draft')}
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
              {pickUi('Descartar', 'Discard')}
            </button>
          </div>
        </div>
      )}

      {/* Main 3-Pane Editorial Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative workspace-shell">
        {leftOpen && !zenMode && (
          <>
            <div className="h-full shrink-0 max-lg:fixed max-lg:left-0 max-lg:top-24 max-lg:bottom-8 max-lg:z-40 max-lg:shadow-2xl print:hidden">
              <LeftSidebar
                width={effectiveLeftW}
                requestedTab={leftSidebarNavRequest.tab}
                tabSignal={leftSidebarNavRequest.signal}
                outline={outline}
                workMode={projectConfig.mode}
                documentTitle={meta.title}
                selectedNodeIndex={selectedNodeIndex}
                onSelectRoot={() => setSelectedNodeIndex(null)}
                onSelectOutlineNode={handleSelectOutlineNode}
                onMoveSection={handleMoveSection}
                onMoveBlock={handleMoveBlock}
                onChangeHeadingLevel={handleChangeHeadingLevel}
                onDeleteOutlineNode={(node) => setDeleteConfirmNode(node)}
                onOpenInsertItem={() => setInsertItemOpen(true)}
                isolatedHeadingIndex={isolatedSectionInfo?.headingIndex ?? null}
                onToggleIsolateSection={handleToggleIsolateSection}
                numberedSections={numberedSections}
                isAbntNumbering={
                  isAcademicMode &&
                  (activeProfile.standardFamily === 'abnt2024' ||
                    activeProfile.standardFamily === 'abnt2011')
                }
                onToggleNumbered={(val) => {
                  setNumberedSections(val);
                  saveNumberedPreference(val);
                  pmRef.current?.normalizeHeadingNumbering();
                }}
                files={files}
                currentFileId={currentFile?.id || null}
                filterCat={filterCat}
                onFilterCatChange={setFilterCat}
                hasFolderConnected={!!rootHandle}
                folderName={rootHandle?.name || null}
                fsSupported={fsSupported}
                onPickFolder={handlePickCentralFolder}
                onNewDocument={newDoc}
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
                workspaces={workspaces}
                activeWorkspaceId={activeWorkspaceId}
                onSelectWorkspace={handleSelectWorkspace}
                onCreateWorkspace={handleCreateWorkspace}
                onDeleteWorkspace={handleDeleteWorkspace}
                onSelectWorkspaceSection={handleSelectWorkspaceSection}
                onAddWorkspaceSection={handleAddWorkspaceSection}
                onAddArticleChapter={handleAddArticleChapter}
                onImportFileAsArticleChapter={handleImportFileAsArticleChapter}
                onUpdateWorkspaceSectionMeta={handleUpdateWorkspaceSectionMeta}
                onRenameWorkspaceSection={handleRenameWorkspaceSection}
                onMoveWorkspaceSection={handleMoveWorkspaceSection}
                onDeleteWorkspaceSection={handleDeleteWorkspaceSection}
                onExportProjectZip={handleExportProjectZip}
                onImportProjectZip={handleImportProjectZip}
                onAddWorkspaceAsset={handleAddWorkspaceAsset}
                onRemoveWorkspaceAsset={handleRemoveWorkspaceAsset}
                onOpenExportModal={() => setExportModalOpen(true)}
              />
            </div>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label={pickUi('Redimensionar painel esquerdo', 'Resize left panel')}
              onMouseDown={(e) => startResize('left', e.clientX)}
              className="resizer zen-hide hidden lg:block w-1.5 cursor-col-resize hover:bg-[var(--accent-ink)]/30 transition-colors shrink-0"
            />
          </>
        )}

        <div className="flex-1 min-w-0 flex overflow-hidden print-flow-container">
          <EditorWorkspace
            pmRef={pmRef}
            initialHtml={INITIAL_SAMPLE_HTML}
            docHtml={docHtml}
            view={view}
            previewKind={previewKind}
            onPreviewKindChange={setPreviewKind}
            theme={theme}
            zoom={zoom}
            editorSettings={editorSettings}
            numberedSections={numberedSections}
            focusMode={focusMode}
            isolatedRange={isolatedRangeMemo}
            isolatedSectionTitle={isolatedSectionInfo?.text ?? null}
            onExitIsolation={() => {
              setIsolatedTarget(null);
              showToast(pickUi('Documento completo restaurado no editor', 'Full document restored in editor'));
            }}
            meta={meta}
            onChangeDocTitle={(nextTitle) => {
              if (meta.title === nextTitle) return;
              const updated: DocumentMeta = { ...meta, title: nextTitle };
              setMeta(updated);
              setDirty(true);
              setSaveStatus('draft');
              scheduleAutosave(updated, docHtml);
            }}
            projectConfig={projectConfig}
            activeProfile={activeProfile}
            activeAcademicStyle={activeAcademicStyle}
            citations={citations}
            citationRulesRevision={citationRulesRevision}
            issues={analysis.issues}
            markdownOutput={markdownOutput}
            onDocChange={handleDocChange}
            onSelectionContext={handleSelectionContext}
            onDropFiles={handleImportFiles}
            srOpen={srOpen}
            onCloseSr={() => setSrOpen(false)}
            onCountMatches={(q) => {
              const rootEl = pmRef.current?.getRootElement();
              return rootEl ? countOccurrencesInRoot(rootEl, q) : 0;
            }}
            onReplaceAll={(q, rep) => pmRef.current?.replaceText(q, rep, true) ?? 0}
            onOpenMetadata={() => {
              setMetaRequireTitle(false);
              setMetaModalOpen(true);
            }}
            onOpenProfileModal={() => setProfileModalOpen(true)}
            onOpenAcademicStyleModal={() => setAcademicStyleModalOpen(true)}
            onEditorContextMenu={handleEditorContextMenu}
            onEditEquation={(spec, editPos) =>
              setEquationModalState({ open: true, spec, editPos })
            }
            onEditChart={(spec, editPos) => setChartModalState({ open: true, spec, editPos })}
            onOpenCitationModal={(params) => {
              setPendingCitationMention(params ?? null);
              setEditingCitationId(null);
              setCitationModalOpen(true);
            }}
            onEditCitationRef={(refItem) => {
              setPendingCitationMention(null);
              setEditingCitationId(refItem.id);
              setCitationModalOpen(true);
            }}
            activeBlockIndex={activeBlockIndex}
            onCalculatedPageCount={setPagedSheetCount}
            formatPainterMode={formatPainterMode}
            onFormatPainterMouseApply={handleFormatPainterMouseApply}
            onFormatPainterShortcut={handleFormatPainterShortcut}
          />
        </div>

        {rightOpen && !assistantExpanded && !zenMode && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label={pickUi('Redimensionar painel direito', 'Resize right panel')}
              onMouseDown={(e) => startResize('right', e.clientX)}
              className="resizer zen-hide hidden lg:block w-1.5 cursor-col-resize hover:bg-[var(--accent-ink)]/30 transition-colors shrink-0"
            />
            <div className="h-full shrink-0 max-lg:fixed max-lg:right-0 max-lg:top-24 max-lg:bottom-8 max-lg:z-40 max-lg:shadow-2xl print:hidden">
              <RightAssistant
                scopeKey={activeWorkspaceId || 'standalone'}
                width={effectiveRightW}
                expanded={false}
                onToggleExpanded={() => setAssistantExpanded(true)}
                activeTab={assistantTab}
                onTabChange={setAssistantTab}
                planningSubTab={planningSubTab}
                onPlanningSubTabChange={setPlanningSubTab}
                liveSubTab={liveSubTab}
                onLiveSubTabChange={setLiveSubTab}
                reviewSubTab={reviewSubTab}
                onReviewSubTabChange={setReviewSubTab}
                citationsSubTab={citationsSubTab}
                onCitationsSubTabChange={setCitationsSubTab}
                currentTitle={meta.title || paragraphCtx.precedingHeading || ''}
                docHtml={docHtml}
                headings={headings}
                paragraphs={paragraphs}
                precedingHeading={paragraphCtx.precedingHeading}
                precedingHeadingRole={paragraphCtx.precedingHeadingRole}
                activeBlockTag={paragraphCtx.blockTag}
                activeBlockRole={paragraphCtx.semanticRole}
                onSetBlockSemanticRole={(role) => pmRef.current?.setActiveBlockSemanticRole(role)}
                onJumpToTaggedRole={handleJumpToTaggedRole}
                activeParagraphText={paragraphCtx.paragraphText}
                outline={outline}
                projectConfig={projectConfig}
                activeProfile={activeProfile}
                citations={citations}
                allCitationStyles={allCitationStyles}
                citationRulesRevision={citationRulesRevision}
                readingNotes={readingNotes}
                checkedChecklistIds={checkedChecklistIds}
                checklistSectionLinks={checklistSectionLinks}
                report={analysis}
                paragraphCoach={paragraphCoach}
                activeStyleId={activeStyleId}
                onStyleChange={setActiveStyleId}
                onChangeProjectConfig={(updater) => setProjectConfig((prev) => updater(prev))}
                onUpdateDocumentTitle={(nextTitle) => {
                  if (meta.title === nextTitle) return;
                  const updated: DocumentMeta = { ...meta, title: nextTitle };
                  setMeta(updated);
                  setDirty(true);
                  setSaveStatus('draft');
                  scheduleAutosave(updated, docHtml);
                }}
                onOpenCitationRulesModal={() => setCitationRulesModalOpen(true)}
                onOpenInstrumentStudio={() => setInstrumentModalOpen(true)}
                onOpenConnectorsModal={() => setConnectorsModalOpen(true)}
                onJumpToParagraph={handleJumpToParagraph}
                onJumpToOutlineIndex={handleJumpToOutlineIndex}
                onApplyQuickFix={handleApplyQuickFix}
                onInsertConnector={(term) => insertHtmlAtCursor(`${term} `)}
                onInsertHtml={insertHtmlAtCursor}
                onApplySchemeHtml={handleApplySchemeHtml}
                onApplyTwentyQTarget={handleApplyTwentyQTarget}
                onOpenCitationModal={() => {
                  setEditingCitationId(null);
                  setCitationModalOpen(true);
                }}
                onInsertCitation={handleInsertCitation}
                onUpdateCitation={handleUpdateCitation}
                onEditCitation={handleEditCitationFromPanel}
                onDeleteCitation={handleDeleteCitation}
                onDeduplicateCitations={handleDeduplicateCitations}
                currentWordCount={stats.words}
                onAddReadingNote={handleAddReadingNote}
                onUpdateReadingNote={handleUpdateReadingNote}
                onLinkReadingNotes={handleLinkReadingNotes}
                onUnlinkReadingNotes={handleUnlinkReadingNotes}
                onDeleteReadingNote={handleDeleteReadingNote}
                onToggleChecklistItem={(id) =>
                  setCheckedChecklistIds((prev) => ({ ...prev, [id]: !prev[id] }))
                }
                onSetChecklistSectionLink={(itemId, headingText) =>
                  setChecklistSectionLinks((prev) => {
                    const next = { ...prev };
                    if (!headingText) delete next[itemId];
                    else next[itemId] = headingText;
                    return next;
                  })
                }
                onBulkSetChecklistLinks={(nextMap) => {
                  setChecklistSectionLinks(nextMap);
                  showToast(
                    pickUi(
                      'Secções vinculadas automaticamente à checklist',
                      'Sections automatically linked to checklist'
                    )
                  );
                }}
                onInsertPrismaDiagram={handleInsertPrismaDiagram}
                hasEvolutionBackup={Boolean(
                  evolutionRevision >= 0 &&
                    loadPreEvolutionBackup(activeWorkspaceId || 'standalone')
                )}
                onOpenEvolveModal={() => setEvolveModalOpen(true)}
                onRestoreOriginalProposal={() => {
                  const scopeKey = activeWorkspaceId || 'standalone';
                  const backup = loadPreEvolutionBackup(scopeKey);
                  if (!backup) return;
                  const prevSession = loadScopedSessionContinuity(scopeKey);
                  saveScopedSessionContinuity(scopeKey, {
                    ...prevSession,
                    recentActions: appendSessionAction(prevSession.recentActions, {
                      kind: 'mentor-step',
                      label: pickUi(
                        'Restaurado Projeto de Pesquisa original',
                        'Restored original Research Proposal'
                      ),
                      timestamp: Date.now(),
                    }),
                  });
                  setProjectConfig(backup.projectConfig);
                  setMeta(backup.meta);
                  loadIntoEditor(backup.docHtml, backup.meta, false);
                  clearPreEvolutionBackup(scopeKey);
                  setEvolutionRevision((v) => v + 1);
                  setDirty(true);
                  setSaveStatus('draft');
                  scheduleAutosave(backup.meta, backup.docHtml);
                  showToast(
                    pickUi(
                      'Projeto de Pesquisa original restaurado com segurança',
                      'Original Research Proposal safely restored'
                    )
                  );
                }}
              />
            </div>
          </>
        )}

        {assistantExpanded && !zenMode && (
          <RightAssistant
            scopeKey={activeWorkspaceId || 'standalone'}
            width={rightW}
            expanded={true}
            onToggleExpanded={() => {
              setAssistantExpanded(false);
              setRightOpen(true);
            }}
            onCloseFloating={() => setAssistantExpanded(false)}
            activeTab={assistantTab}
            onTabChange={setAssistantTab}
            planningSubTab={planningSubTab}
            onPlanningSubTabChange={setPlanningSubTab}
            liveSubTab={liveSubTab}
            onLiveSubTabChange={setLiveSubTab}
            reviewSubTab={reviewSubTab}
            onReviewSubTabChange={setReviewSubTab}
            citationsSubTab={citationsSubTab}
            onCitationsSubTabChange={setCitationsSubTab}
            currentTitle={meta.title || paragraphCtx.precedingHeading || ''}
            docHtml={docHtml}
            headings={headings}
            paragraphs={paragraphs}
            precedingHeading={paragraphCtx.precedingHeading}
            precedingHeadingRole={paragraphCtx.precedingHeadingRole}
            activeBlockTag={paragraphCtx.blockTag}
            activeBlockRole={paragraphCtx.semanticRole}
            onSetBlockSemanticRole={(role) => pmRef.current?.setActiveBlockSemanticRole(role)}
            onJumpToTaggedRole={handleJumpToTaggedRole}
            activeParagraphText={paragraphCtx.paragraphText}
            outline={outline}
            projectConfig={projectConfig}
            activeProfile={activeProfile}
            citations={citations}
            allCitationStyles={allCitationStyles}
            citationRulesRevision={citationRulesRevision}
            readingNotes={readingNotes}
            checkedChecklistIds={checkedChecklistIds}
            checklistSectionLinks={checklistSectionLinks}
            report={analysis}
            paragraphCoach={paragraphCoach}
            activeStyleId={activeStyleId}
            onStyleChange={setActiveStyleId}
            onChangeProjectConfig={(updater) => setProjectConfig((prev) => updater(prev))}
            onUpdateDocumentTitle={(nextTitle) => {
              if (meta.title === nextTitle) return;
              const updated: DocumentMeta = { ...meta, title: nextTitle };
              setMeta(updated);
              setDirty(true);
              setSaveStatus('draft');
              scheduleAutosave(updated, docHtml);
            }}
            onOpenCitationRulesModal={() => setCitationRulesModalOpen(true)}
            onOpenInstrumentStudio={() => setInstrumentModalOpen(true)}
            onOpenConnectorsModal={() => setConnectorsModalOpen(true)}
            onJumpToParagraph={handleJumpToParagraph}
            onJumpToOutlineIndex={handleJumpToOutlineIndex}
            onApplyQuickFix={handleApplyQuickFix}
            onInsertConnector={(term) => insertHtmlAtCursor(`${term} `)}
            onInsertHtml={insertHtmlAtCursor}
            onApplySchemeHtml={handleApplySchemeHtml}
            onApplyTwentyQTarget={handleApplyTwentyQTarget}
            onOpenCitationModal={() => {
              setEditingCitationId(null);
              setCitationModalOpen(true);
            }}
            onInsertCitation={handleInsertCitation}
            onUpdateCitation={handleUpdateCitation}
            onEditCitation={handleEditCitationFromPanel}
            onDeleteCitation={handleDeleteCitation}
            onDeduplicateCitations={handleDeduplicateCitations}
            currentWordCount={stats.words}
            onAddReadingNote={handleAddReadingNote}
            onUpdateReadingNote={handleUpdateReadingNote}
            onLinkReadingNotes={handleLinkReadingNotes}
            onUnlinkReadingNotes={handleUnlinkReadingNotes}
            onDeleteReadingNote={handleDeleteReadingNote}
            onToggleChecklistItem={(id) =>
              setCheckedChecklistIds((prev) => ({ ...prev, [id]: !prev[id] }))
            }
            onSetChecklistSectionLink={(itemId, headingText) =>
              setChecklistSectionLinks((prev) => {
                const next = { ...prev };
                if (!headingText) delete next[itemId];
                else next[itemId] = headingText;
                return next;
              })
            }
            onBulkSetChecklistLinks={(nextMap) => {
              setChecklistSectionLinks(nextMap);
              showToast(
                pickUi(
                  'Secções vinculadas automaticamente à checklist',
                  'Sections automatically linked to checklist'
                )
              );
            }}
            onInsertPrismaDiagram={handleInsertPrismaDiagram}
            hasEvolutionBackup={Boolean(
              evolutionRevision >= 0 &&
                loadPreEvolutionBackup(activeWorkspaceId || 'standalone')
            )}
            onOpenEvolveModal={() => setEvolveModalOpen(true)}
            onRestoreOriginalProposal={() => {
              const scopeKey = activeWorkspaceId || 'standalone';
              const backup = loadPreEvolutionBackup(scopeKey);
              if (!backup) return;
              const prevSession = loadScopedSessionContinuity(scopeKey);
              saveScopedSessionContinuity(scopeKey, {
                ...prevSession,
                recentActions: appendSessionAction(prevSession.recentActions, {
                  kind: 'mentor-step',
                  label: pickUi(
                    'Restaurado Projeto de Pesquisa original',
                    'Restored original Research Proposal'
                  ),
                  timestamp: Date.now(),
                }),
              });
              setProjectConfig(backup.projectConfig);
              setMeta(backup.meta);
              loadIntoEditor(backup.docHtml, backup.meta, false);
              clearPreEvolutionBackup(scopeKey);
              setEvolutionRevision((v) => v + 1);
              setDirty(true);
              setSaveStatus('draft');
              scheduleAutosave(backup.meta, backup.docHtml);
              showToast(
                pickUi(
                  'Projeto de Pesquisa original restaurado com segurança',
                  'Original Research Proposal safely restored'
                )
              );
            }}
          />
        )}
      </div>

      <StatusBar
        words={stats.words}
        isolatedWords={isolatedWords}
        selectedWords={selectedWords}
        chars={stats.chars}
        readingMinutes={stats.readingMinutes}
        pageCount={pagedSheetCount ?? estimatedPages}
        paragraphIndex={paragraphCtx.paragraphIndex}
        totalParagraphs={paragraphCtx.totalParagraphs}
        saveStatus={saveStatus}
        filename={
          activeWorkspace && activeSection
            ? `${activeWorkspace.name} / ${activeSection.filename}`
            : buildFilename(meta)
        }
        dirty={dirty}
        view={view}
        previewKind={previewKind}
        onSelectDisplayMode={handleSelectDisplayMode}
        zoom={zoom}
        onZoomChange={updateZoom}
      />

      {/* Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-10 right-5 z-50 px-3.5 py-2 rounded-md border text-sm font-medium shadow-lg"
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
      <NewDocumentModal
        open={newDocModalOpen}
        presetKey={newDocPresetKey}
        currentDocTitle={meta.title}
        currentDirty={dirty}
        onSaveCurrentBeforeNew={() => performSave(meta)}
        onClose={() => setNewDocModalOpen(false)}
        onCreate={handleCreateNewDocument}
      />

      <ConnectorsModal
        open={connectorsModalOpen}
        onClose={() => setConnectorsModalOpen(false)}
        onInsertConnector={(term) => insertHtmlAtCursor(`${term} `)}
      />

      <InstrumentStudioModal
        open={instrumentModalOpen}
        scopeKey={activeWorkspaceId || 'standalone'}
        documentTitle={meta.title}
        onClose={() => setInstrumentModalOpen(false)}
        onInsertHtml={(html, title) => {
          pmRef.current?.appendHtml(html);
          showToast(
            pickUi(
              `Instrumento “${title}” adicionado ao final do documento`,
              `Instrument “${title}” appended to end of document`
            )
          );
        }}
      />

      <EvolveProjectModal
        open={evolveModalOpen}
        currentTitle={meta.title}
        sourceHtml={docHtml}
        citationsCount={citations.length}
        readingNotesCount={readingNotes.length}
        onClose={() => setEvolveModalOpen(false)}
        onConfirm={(plan: EvolutionPlan) => {
          const scopeKey = activeWorkspaceId || 'standalone';
          savePreEvolutionBackup(scopeKey, {
            savedAt: Date.now(),
            sourceMode: projectConfig.mode,
            targetMode: plan.targetMode,
            meta,
            projectConfig,
            docHtml,
            scopeKey,
          });
          const nextMeta: DocumentMeta = {
            ...meta,
            title: plan.targetTitle || meta.title,
            mode: plan.targetMode,
          };
          const nextConfig: ProjectConfig = {
            ...projectConfig,
            mode: plan.targetMode,
          };
          const prevSession = loadScopedSessionContinuity(scopeKey);
          saveScopedSessionContinuity(scopeKey, {
            ...prevSession,
            recentActions: appendSessionAction(prevSession.recentActions, {
              kind: 'mentor-step',
              label: pickUi(
                `Evoluído: Projeto → ${plan.targetModeLabel}`,
                `Evolved: Proposal → ${plan.targetModeLabel}`
              ),
              timestamp: Date.now(),
            }),
          });
          setProjectConfig(nextConfig);
          setMeta(nextMeta);
          loadIntoEditor(plan.evolvedHtml, nextMeta, false);
          setEvolutionRevision((v) => v + 1);
          setEvolveModalOpen(false);
          setDirty(true);
          setSaveStatus('draft');
          scheduleAutosave(nextMeta, plan.evolvedHtml);
          setRightOpen(true);
          setAssistantTab('live');
          setLiveSubTab('coach');
          showToast(
            pickUi(
              `Projeto evoluído para ${plan.targetModeLabel} — ${plan.migratedSectionsCount} secção(ões) migrada(s), ${plan.newSectionsCount} nova(s).`,
              `Proposal evolved to ${plan.targetModeLabel} — ${plan.migratedSectionsCount} section(s) migrated, ${plan.newSectionsCount} new.`
            )
          );
        }}
      />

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
            syncFromHtml(docHtml, nextMeta);
            if (wasRequired) {
              performSave(nextMeta);
            } else {
              setDirty(true);
              showToast(pickUi('Metadados atualizados', 'Metadata updated'));
            }
          }}
        />
      )}

      {insertItemOpen && (
        <InsertItemModal
          targetKind={selectedOutlineContext.targetKind}
          selectedLevel={selectedOutlineContext.selectedLevel}
          selectedLabel={selectedOutlineContext.selectedLabel}
          primaryHeadingLevel={outlinePresentation.primaryHeadingLevel}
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
            showToast(
              pickUi(
                `Versão restaurada (${new Date(v.timestamp).toLocaleTimeString(dateLocale)})`,
                `Version restored (${new Date(v.timestamp).toLocaleTimeString(dateLocale)})`
              )
            );
          }}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {contextMenu && (
        <EditorContextMenu
          menu={contextMenu}
          onClose={() => setContextMenu(null)}
          onCut={async () => {
            const txt = pmRef.current?.getSelectedText() || '';
            if (!txt) return;
            try {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(txt);
                pmRef.current?.deleteSelection();
                return;
              }
            } catch {
              // handled below
            }
            showToast(
              pickUi(
                'O navegador bloqueou o corte direto — prima Ctrl+X.',
                'Browser blocked direct cut — press Ctrl+X.'
              )
            );
          }}
          onCopy={async () => {
            const txt = pmRef.current?.getSelectedText() || '';
            if (!txt) return;
            try {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(txt);
                return;
              }
            } catch {
              // handled below
            }
            showToast(
              pickUi(
                'O navegador bloqueou a cópia direta — prima Ctrl+C.',
                'Browser blocked direct copy — press Ctrl+C.'
              )
            );
          }}
          onPaste={async () => {
            pmRef.current?.focus();
            try {
              if (navigator.clipboard && navigator.clipboard.readText) {
                const txt = await navigator.clipboard.readText();
                if (txt) {
                  pmRef.current?.insertPlainText(txt);
                  return;
                }
                return;
              }
            } catch {
              // handled below
            }
            showToast(
              pickUi(
                'O navegador bloqueou a colagem direta — prima Ctrl+V.',
                'Browser blocked direct paste — press Ctrl+V.'
              )
            );
          }}
          onExecCmd={execEditorCmd}
          onToggleInlineCode={handleToggleInlineCode}
          onIndent={handleIndent}
          onOutdent={handleOutdent}
          onReplaceWordWithSynonym={handleReplaceContextWord}
          onOpenInsertTable={() => setPromptModal({ mode: 'table' })}
          onOpenTableCaption={handleOpenTableCaption}
          onOpenCrossRef={() => setCrossRefModalOpen(true)}
          onOpenInsertCode={() => setPromptModal({ mode: 'code' })}
          onInsertTaskList={insertTaskList}
          onOpenInsertLink={() => setPromptModal({ mode: 'link' })}
          onInsertConnector={(term) => insertHtmlAtCursor(`${term} `)}
          onOpenConnectorsModal={() => setConnectorsModalOpen(true)}
          activeBlockRole={paragraphCtx.semanticRole}
          onSetBlockSemanticRole={(role) => pmRef.current?.setActiveBlockSemanticRole(role)}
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
              ? pickUi('Eliminar elemento da estrutura', 'Delete outline item')
              : pickUi('Eliminar bloco de texto', 'Delete text block')
          }
          message={
            deleteConfirmNode.kind === 'heading' && deleteConfirmNode.hasChildren
              ? pickUi(
                  'Este título possui conteúdo subordinado. Deseja eliminar apenas o título ou toda a secção?',
                  'This heading has subordinate content. Delete only the heading or the entire section?'
                )
              : pickUi(
                  'Tem a certeza de que pretende eliminar este elemento do documento?',
                  'Are you sure you want to remove this element from the document?'
                )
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

      {pendingSchemeReplace && (
        <ConfirmModal
          title={pickUi(
            'Substituir conteúdo atual pelo novo esqueleto?',
            'Replace current content with the new skeleton?'
          )}
          message={pickUi(
            `O documento já contém ${stats.words} palavras. Esta ação substituirá o texto atual no editor pelo novo esqueleto estruturado.`,
            `This document already has ${stats.words} words. This action will replace the current editor content with the new structured skeleton.`
          )}
          excerpt={pendingSchemeReplace.title || undefined}
          confirmLabel={pickUi('Substituir esqueleto', 'Replace skeleton')}
          confirmVariant="accent"
          onConfirmSingle={() => {
            const next = pendingSchemeReplace;
            setPendingSchemeReplace(null);
            commitApplySchemeHtml(next.title, next.html);
          }}
          onClose={() => setPendingSchemeReplace(null)}
        />
      )}

      {promptModal && (
        <SimplePromptModal
          mode={promptModal.mode}
          initialValue={
            promptModal.initialValue ?? promptModal.fileTarget?.name ?? ''
          }
          onClose={() => setPromptModal(null)}
          onConfirm={({ f1, f2, f3 }) => {
            if (promptModal.mode === 'table') {
              const rows = Math.max(2, Math.min(20, Number(f1) || 3));
              const cols = Math.max(1, Math.min(10, Number(f2) || 3));
              const rawCaption = (f3 || '')
                .replace(/^(?:tabela|table)\s+\d+\s*[—–:-]\s*/i, '')
                .trim();
              const escAttr = (s: string) =>
                s
                  .replace(/&/g, '&amp;')
                  .replace(/"/g, '&quot;')
                  .replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;');
              const tableId = `tbl-${Date.now().toString(36)}`;
              const captionAttr = rawCaption ? ` data-caption="${escAttr(rawCaption)}"` : '';
              const colWord = pickUi('Coluna', 'Column');
              const cellWord = pickUi('Célula', 'Cell');
              const head = `<thead><tr>${Array.from({ length: cols }, (_, i) => `<th><p>${colWord} ${i + 1}</p></th>`).join('')}</tr></thead>`;
              const bodyRows = Array.from(
                { length: rows - 1 },
                () => `<tr>${Array.from({ length: cols }, () => `<td><p>${cellWord}</p></td>`).join('')}</tr>`
              ).join('');
              insertHtmlAtCursor(
                `<table data-table-id="${tableId}"${captionAttr}>${head}<tbody>${bodyRows}</tbody></table><p><br></p>`
              );
            } else if (promptModal.mode === 'table-caption') {
              const ok = pmRef.current?.setCurrentTableCaption(f1 || '');
              if (ok) {
                showToast(
                  (f1 || '').trim()
                    ? pickUi('Legenda da tabela atualizada', 'Table caption updated')
                    : pickUi('Legenda da tabela removida', 'Table caption removed')
                );
              } else {
                showToast(
                  pickUi(
                    'Coloque o cursor dentro de uma tabela para definir a legenda.',
                    'Place the cursor inside a table to set its caption.'
                  )
                );
              }
            } else if (promptModal.mode === 'code') {
              const lang = (f1 || '').trim();
              const esc = (f2 || pickUi('// código aqui', '// code here'))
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
                const alt = (f2 || '').trim() || pickUi('Imagem do artigo', 'Document image');
                const parsedW = parseInt((f3 || '').trim(), 10);
                const wAttrs =
                  Number.isFinite(parsedW) && parsedW >= 40
                    ? ` data-width="${parsedW}" style="width: ${parsedW}px; height: auto;"`
                    : '';
                insertHtmlAtCursor(`<p><img src="${src}" alt="${alt}"${wAttrs} /></p>`);
              }
            } else if (promptModal.mode === 'footnote') {
              const note = (f1 || '').trim();
              if (note) {
                pmRef.current?.insertFootnote(note);
                showToast(pickUi('Nota de rodapé inserida', 'Footnote inserted'));
              }
            } else if (promptModal.mode === 'rename' && promptModal.fileTarget) {
              handleRenameSubmit(promptModal.fileTarget, f1);
            }
            setPromptModal(null);
          }}
        />
      )}

      {/* v3 Academic Specialist Modals */}
      <ProfileCoverModal
        open={profileModalOpen}
        activeProfile={activeProfile}
        allProfiles={allProfiles}
        academicMeta={projectConfig.academicMeta}
        apaPaperSizeOverride={projectConfig.apaPaperSizeOverride ?? 'A4'}
        docTitle={meta.title}
        docAuthor={meta.author}
        docHtml={
          activeWorkspace
            ? [
                docHtml,
                ...activeWorkspace.sections
                  .filter((s) => s.id !== activeWorkspace.activeSectionId)
                  .map((s) => markdownToHtml(s.content || '')),
              ].join('\n')
            : docHtml
        }
        onClose={() => setProfileModalOpen(false)}
        onSelectProfile={(profileId, resolvedProfile) => {
          const prof = resolvedProfile ?? resolveActiveProfile(profileId, customProfiles);
          const isSwitchingProfile = projectConfig.profileId !== profileId;
          const nextDefaultStyleId = resolveDefaultStyleIdForProfile(profileId);
          setProjectConfig((p) => ({
            ...p,
            profileId,
            citationStyle: prof.defaultCitationStyle,
            primarySectionNewPageOverride: undefined,
            doubleSidedOverride: undefined,
            ...(isSwitchingProfile && !p.academicStyleId?.startsWith('custom-')
              ? { academicStyleId: nextDefaultStyleId }
              : {}),
          }));
          if (isSwitchingProfile) {
            const prevNumbered = numberedSections;
            setNumberedSections(prof.headings.numberedSections);
            saveNumberedPreference(prof.headings.numberedSections);
            if (prof.headings.numberedSections !== prevNumbered) {
              pmRef.current?.normalizeHeadingNumbering();
            }
          }
          showToast(pickUi(`Perfil ativo: ${prof.shortName}`, `Active profile: ${prof.shortName}`));
        }}
        onChangeApaPaperSize={(size) => {
          setProjectConfig((p) => ({ ...p, apaPaperSizeOverride: size }));
        }}
        onSaveCustomProfile={(profile) => {
          setCustomProfiles((prev) => {
            const exists = prev.some((p) => p.id === profile.id);
            return exists
              ? prev.map((p) => (p.id === profile.id ? profile : p))
              : [...prev, profile];
          });
          setProjectConfig((p) =>
            p.profileId === profile.id
              ? {
                  ...p,
                  primarySectionNewPageOverride: undefined,
                  doubleSidedOverride: undefined,
                }
              : p
          );
        }}
        onDeleteCustomProfile={(profileId) => {
          setCustomProfiles((prev) => prev.filter((p) => p.id !== profileId));
          if (projectConfig.profileId === profileId) {
            setProjectConfig((p) => ({
              ...p,
              profileId: 'apa-7-student',
              primarySectionNewPageOverride: undefined,
              doubleSidedOverride: undefined,
            }));
          }
        }}
        onSaveAcademicMeta={(nextAcademicMeta: AcademicMeta) => {
          setProjectConfig((p) => ({ ...p, academicMeta: nextAcademicMeta }));
          showToast(
            pickUi(
              'Dados institucionais e capa atualizados',
              'Institutional details & cover updated'
            )
          );
        }}
        onSaveDocAuthor={(nextAuthor: string) => {
          setMeta((m) => ({ ...m, author: nextAuthor }));
        }}
        customAcademicStyles={customAcademicStyles}
        customCitationStyles={customCitationStyles}
        juryRubrics={projectConfig.compass.juryRubrics}
        onImportCatalogPack={(pack) => {
          if (pack.profiles.length > 0) {
            setCustomProfiles((prev) => {
              const merged = [...prev];
              for (const p of pack.profiles) {
                const idx = merged.findIndex((item) => item.id === p.id);
                if (idx >= 0) merged[idx] = p;
                else merged.push(p);
              }
              return merged;
            });
          }
          if (pack.academicStyles && pack.academicStyles.length > 0) {
            setCustomAcademicStyles((prev) => {
              const merged = [...prev];
              for (const s of pack.academicStyles!) {
                const idx = merged.findIndex((item) => item.id === s.id);
                if (idx >= 0) merged[idx] = s;
                else merged.push(s);
              }
              return merged;
            });
          }
          if (pack.citationStyles && pack.citationStyles.length > 0) {
            setCustomCitationStyles((prev) => {
              const merged = [...prev];
              for (const cs of pack.citationStyles!) {
                const idx = merged.findIndex((item) => item.id === cs.id);
                if (idx >= 0) merged[idx] = cs;
                else merged.push(cs);
              }
              return merged;
            });
            setCitationRulesRevision((r) => r + 1);
          }
          if (pack.juryRubrics && pack.juryRubrics.length > 0) {
            setProjectConfig((prev) => ({
              ...prev,
              compass: {
                ...prev.compass,
                juryRubrics: pack.juryRubrics,
              },
            }));
          }
          showToast(
            pickUi(
              `Pacote importado (${pack.profiles.length} perfil(is))`,
              `Catalog pack imported (${pack.profiles.length} profile(s))`
            )
          );
        }}
      />

      <AcademicStyleModal
        open={academicStyleModalOpen}
        activeStyle={activeAcademicStyle}
        allStyles={allAcademicStyles}
        onClose={() => setAcademicStyleModalOpen(false)}
        onSelectStyle={(styleId) => {
          const picked = allAcademicStyles.find((s) => s.id === styleId);
          setProjectConfig((p) => ({ ...p, academicStyleId: styleId }));
          if (picked) {
            showToast(pickUi(`Estilo aplicado: ${picked.name}`, `Style applied: ${picked.name}`));
          }
        }}
        onSaveStyle={(style) => {
          setCustomAcademicStyles((prev) => {
            const exists = prev.some((s) => s.id === style.id);
            return exists ? prev.map((s) => (s.id === style.id ? style : s)) : [...prev, style];
          });
        }}
        onDeleteStyle={(styleId) => {
          setCustomAcademicStyles((prev) => prev.filter((s) => s.id !== styleId));
          if (projectConfig.academicStyleId === styleId) {
            setProjectConfig((p) => ({
              ...p,
              academicStyleId: resolveDefaultStyleIdForProfile(p.profileId),
            }));
          }
          showToast(pickUi('Estilo personalizado eliminado', 'Custom style deleted'));
        }}
      />

      <CitationStyleRulesModal
        open={citationRulesModalOpen}
        activeStyleId={projectConfig.citationStyle}
        allStyles={allCitationStyles}
        citations={citations}
        onClose={() => setCitationRulesModalOpen(false)}
        onSelectStyle={(styleId) => {
          const picked = allCitationStyles.find((s) => s.id === styleId);
          setProjectConfig((p) => ({ ...p, citationStyle: styleId }));
          if (picked) {
            showToast(
              pickUi(`Norma de citação aplicada: ${picked.name}`, `Citation style applied: ${picked.name}`)
            );
          }
        }}
        onSaveStyle={(style) => {
          const nextCustom = (() => {
            const exists = customCitationStyles.some((s) => s.id === style.id);
            return exists
              ? customCitationStyles.map((s) => (s.id === style.id ? style : s))
              : [...customCitationStyles, style];
          })();
          saveCustomCitationStyles(nextCustom);
          setCustomCitationStyles(nextCustom);
          setCitationRulesRevision((r) => r + 1);
          showToast(pickUi(`Norma guardada: ${style.name}`, `Citation rule saved: ${style.name}`));
        }}
        onDeleteStyle={(styleId) => {
          const nextCustom = customCitationStyles.filter((s) => s.id !== styleId);
          saveCustomCitationStyles(nextCustom);
          setCustomCitationStyles(nextCustom);
          if (projectConfig.citationStyle === styleId) {
            setProjectConfig((p) => ({
              ...p,
              citationStyle: activeProfile.defaultCitationStyle || 'apa-7',
            }));
          }
          setCitationRulesRevision((r) => r + 1);
          showToast(pickUi('Norma personalizada eliminada', 'Custom citation rule deleted'));
        }}
      />

      <CitationModal
        open={citationModalOpen}
        citations={citations}
        activeStyle={projectConfig.citationStyle}
        allCitationStyles={allCitationStyles}
        initialEditRefId={editingCitationId}
        initialQuery={pendingCitationMention?.query}
        onClearInitialEditRef={() => setEditingCitationId(null)}
        onClose={() => {
          setEditingCitationId(null);
          setPendingCitationMention(null);
          setCitationModalOpen(false);
        }}
        onInsertCitation={handleInsertCitation}
        onAddReferences={handleAddReferences}
        onUpdateReference={handleUpdateCitation}
        onDeleteReference={handleDeleteCitation}
        onDeduplicateReferences={handleDeduplicateCitations}
        onChangeStyle={(style: CitationStyleId) =>
          setProjectConfig((p) => ({ ...p, citationStyle: style }))
        }
        onOpenCitationRulesModal={() => {
          setCitationModalOpen(false);
          setCitationRulesModalOpen(true);
        }}
      />

      <CrossRefModal
        open={crossRefModalOpen}
        docHtml={docHtml}
        onClose={() => setCrossRefModalOpen(false)}
        onInsertCrossRef={(payload) => {
          pmRef.current?.insertCrossRef(payload);
          showToast(
            pickUi(
              `Referência cruzada inserida (${payload.displayText})`,
              `Cross-reference inserted (${payload.displayText})`
            )
          );
        }}
        onSyncAllCrossRefs={() => {
          const n = pmRef.current?.syncCrossRefs() ?? 0;
          showToast(
            n > 0
              ? pickUi(`${n} referência(s) cruzada(s) atualizada(s)`, `${n} cross-reference(s) updated`)
              : pickUi('Todas as referências cruzadas já estão atualizadas', 'All cross-references are up to date')
          );
        }}
      />

      <Suspense fallback={null}>
      {equationModalState.open && (
      <EquationModal
        open={equationModalState.open}
        initialSpec={equationModalState.spec}
        defaultFractionSize={editorSettings.equationFractionSize}
        onClose={() => setEquationModalState({ open: false, spec: null, editPos: null })}
        onInsert={(spec, svgDataUrl) => {
          pmRef.current?.upsertEquation(spec, svgDataUrl, equationModalState.editPos);
          setEquationModalState({ open: false, spec: null, editPos: null });
          showToast(
            equationModalState.editPos !== null
              ? pickUi('Equação atualizada', 'Equation updated')
              : pickUi('Equação inserida no documento', 'Equation inserted into document')
          );
        }}
      />
      )}

      {chartModalState.open && (
      <ChartBuilderModal
        open={chartModalState.open}
        initialSpec={chartModalState.spec}
        onClose={() => setChartModalState({ open: false, spec: null, editPos: null })}
        onInsert={(spec, svgDataUrl) => {
          pmRef.current?.upsertChartFigure(spec, svgDataUrl, chartModalState.editPos);
          setChartModalState({ open: false, spec: null, editPos: null });
          showToast(
            chartModalState.editPos !== null
              ? pickUi('Gráfico atualizado', 'Chart updated')
              : pickUi('Figura gráfica inserida no documento', 'Chart figure inserted into document')
          );
        }}
      />
      )}

      {exportModalOpen && (
      <ExportModal
        open={exportModalOpen}
        title={meta.title || headings[0] || pickUi('Documento Scriptorium', 'Scriptorium Document')}
        author={meta.author || pickUi('Autor(a)', 'Author')}
        docHtml={docHtml}
        markdownDocument={markdownOutput}
        profile={activeProfile}
        config={projectConfig}
        citations={citations}
        activeWorkspace={activeWorkspace}
        onChangePrimarySectionNewPage={(enabled) => {
          setProjectConfig((p) => {
            const baseProf = resolveActiveProfile(p.profileId, customProfiles);
            const nextOverride =
              enabled === baseProf.headings.primarySectionNewPage ? undefined : enabled;
            return {
              ...p,
              primarySectionNewPageOverride: nextOverride,
            };
          });
        }}
        onChangeDoubleSided={(enabled) => {
          setProjectConfig((p) => {
            const baseProf = resolveActiveProfile(p.profileId, customProfiles);
            const nextOverride =
              enabled === Boolean(baseProf.pagination.doubleSided) ? undefined : enabled;
            return {
              ...p,
              doubleSidedOverride: nextOverride,
            };
          });
        }}
        onExportProjectZip={handleExportProjectZip}
        onPrint={handlePrint}
        onClose={() => setExportModalOpen(false)}
        onExportSuccess={(msg) => showToast(msg)}
      />
      )}
      </Suspense>

      <SettingsModal
        open={settingsModalOpen}
        initialSnapshot={{
          editorSettings,
          theme,
          zoom,
          view,
          previewKind,
          numberedSections,
          focusMode,
          zenMode,
          leftOpen,
          rightOpen,
          activeStyleId,
          uiLocale: projectConfig.uiLocale,
          language: projectConfig.language,
          orthography: projectConfig.orthography,
          workMode: projectConfig.mode,
          profileId: projectConfig.profileId,
          citationStyle: projectConfig.citationStyle,
          methodology: projectConfig.methodology,
          apaPaperVariant: projectConfig.academicMeta.apaPaperVariant,
          apaPaperSizeOverride: projectConfig.apaPaperSizeOverride ?? 'A4',
          defaultAuthor: meta.author,
          defaultInstitution: projectConfig.academicMeta.institution,
        }}
        allProfiles={allProfiles}
        allCitationStyles={allCitationStyles}
        hasCentralFolder={Boolean(rootHandle)}
        fsSupported={typeof window !== 'undefined' && 'showDirectoryPicker' in window}
        onClose={() => setSettingsModalOpen(false)}
        onApply={(next, closeAfter) => {
          setEditorSettings(saveEditorSettings(next.editorSettings));
          setTheme(next.theme);
          setZoom(next.zoom);
          setView(next.view);
          setPreviewKind(next.previewKind);
          const prevNumbered = numberedSections;
          setNumberedSections(next.numberedSections);
          saveNumberedPreference(next.numberedSections);
          if (next.numberedSections !== prevNumbered) {
            pmRef.current?.normalizeHeadingNumbering();
          }
          setFocusMode(next.focusMode);
          setZenMode(next.zenMode);
          setLeftOpen(next.leftOpen);
          setRightOpen(next.rightOpen);
          setActiveStyleId(next.activeStyleId);
          setProjectConfig((p) => ({
            ...p,
            uiLocale: next.uiLocale,
            language: next.language,
            orthography: next.orthography,
            mode: next.workMode,
            profileId: next.profileId,
            primarySectionNewPageOverride:
              next.profileId !== p.profileId ? undefined : p.primarySectionNewPageOverride,
            doubleSidedOverride:
              next.profileId !== p.profileId ? undefined : p.doubleSidedOverride,
            citationStyle: next.citationStyle,
            methodology: next.methodology,
            apaPaperSizeOverride: next.apaPaperSizeOverride,
            academicMeta: {
              ...p.academicMeta,
              apaPaperVariant: next.apaPaperVariant,
              institution: next.defaultInstitution,
            },
          }));
          setMeta((m) => ({ ...m, author: next.defaultAuthor }));
          if (closeAfter) setSettingsModalOpen(false);
          showToast(
            next.uiLocale === 'en'
              ? 'Settings applied successfully'
              : 'Configurações aplicadas com sucesso'
          );
        }}
        onOpenFolder={handlePickCentralFolder}
        onOpenProfileModal={() => setProfileModalOpen(true)}
        onOpenCitationRulesModal={() => {
          setSettingsModalOpen(false);
          setCitationRulesModalOpen(true);
        }}
        onResetPanelWidths={() =>
          showToast(pickUi('Larguras de painel repostas', 'Panel widths reset'))
        }
        onClearAutosaveDraft={() => {
          clearDraftStorage();
          showToast(pickUi('Rascunho local limpo', 'Local draft cleared'));
        }}
        onFactoryReset={() => {
          localStorage.clear();
          saveCustomCitationStyles([]);
          setCustomCitationStyles([]);
          setCitationRulesRevision((r) => r + 1);
          setEditorSettings(loadEditorSettings());
          showToast(pickUi('Reposição de fábrica concluída', 'Factory reset completed'));
          setSettingsModalOpen(false);
        }}
      />
    </div>
    </UiLocaleProvider>
  );
}
